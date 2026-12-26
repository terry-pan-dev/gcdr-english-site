// Standalone New Year lunch app. Keep the script private.
const SHEET_ID = "__PRIVATE_SHEET_ID__";
const TAB = "NY 2027 Lunch";
const EVENT = "2027-01-01";
const OPENING = Date.parse(EVENT + "T11:00:00+10:00");
const CUTOFF = OPENING - 23 * 3600000; // noon on the previous day in Brisbane
const HEADER = [
  "Name",
  "Confirmed",
  "Awaiting",
  "Decision",
  "Requested",
  "Previously confirmed",
  "Email",
  "Photo preference",
  "Updated (Brisbane)",
  "Notes",
  "Revision",
  "Email message (copy)",
];
const FIRST = 7;

// Only the decision and lunch counts go into the draft. No notes or contact
// information in the body. The formula reads the recipient from the same row.
function draft_(requested, base, decision) {
  if (requested <= base || !["Approve", "Decline"].includes(decision))
    return "";
  const yes = decision === "Approve";
  const people = (n) => n + (n === 1 ? " person" : " people");
  const subject = yes ? "Lunch confirmed" : "Lunch request update";
  const text = yes
    ? "Your lunch is confirmed for " +
      people(requested) +
      ". Lunch is served at 11 am."
    : base
      ? "We’re sorry we can’t provide the " +
        (requested - base === 1 ? "extra lunch" : "extra lunches") +
        " requested. Your original lunch booking for " +
        people(base) +
        " is still confirmed. Lunch is served at 11 am."
      : "We’re sorry we can’t provide lunch for your group on this occasion. You’re very welcome to join us for the recitation.";
  const zh = yes
    ? "已為您確認 " + requested + " 人的午餐。午餐於上午十一時開始。"
    : base
      ? "很抱歉，未能安排額外的午餐。原先確認的 " +
        base +
        " 人午餐仍然有效。午餐於上午十一時開始。"
      : "很抱歉，這次未能為您安排午餐。仍歡迎您前來參加共修。";
  const body = [
    "Thank you for registering for lunch during the New Year’s Day Shurangama Mantra Recitation.",
    "",
    text,
    "",
    "感謝您登記參加元旦楞嚴咒共修的午餐。",
    zh,
    "",
    "With gratitude,",
    "Gold Coast Dharma Realm",
  ].join("\r\n");
  return { subject: subject + " · 1 January 2027", body };
}
function awaiting_(row, n, base) {
  if (n <= base) return "=0";
  return `=IF(OR(D${row}="Approve",D${row}="Decline"),HYPERLINK("https://mail.google.com/mail/?view=cm&fs=1&to="&ENCODEURL(G${row})&"&su="&ENCODEURL(IF(D${row}="Approve","Lunch confirmed","Lunch request update")&" · 1 January 2027")&"&body="&ENCODEURL(L${row}),"Email applicant"),E${row}-B${row})`;
}
function message_(row, n, base) {
  if (n <= base) return "";
  const body = (decision) =>
    draft_(n, base, decision)
      .body.replace(/"/g, '""')
      .replace(/\r\n/g, '"&CHAR(10)&"');
  return `=IF(D${row}="Approve","${body("Approve")}",IF(D${row}="Decline","${body("Decline")}",""))`;
}

function doGet() {
  return HtmlService.createHtmlOutputFromFile("Lunch")
    .setTitle("Lunch registration | GCDR")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}
function kitchenTab_() {
  const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(TAB);
  if (!sheet)
    throw Error(
      "Missing NY 2027 Lunch tab. Check which spreadsheet you selected.",
    );
  if (
    sheet.getRange(6, 1, 1, HEADER.length).getValues()[0].join("|") !==
    HEADER.join("|")
  )
    throw Error(
      "The headings in row 6 differ from the expected lunch sheet. No changes made.",
    );
  return sheet;
}
// Run from the standalone editor. No registrations or spreadsheet identifiers are logged.
function checkConnection() {
  kitchenTab_();
  console.log("Connected to NY 2027 Lunch. Headings match. No changes made.");
}

function doPost(e) {
  const p = JSON.parse(e.postData.contents);
  return ContentService.createTextOutput(JSON.stringify(lunch(p))).setMimeType(
    ContentService.MimeType.JSON,
  );
}
function lunch(p) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) return { error: "busy" };
  try {
    let sheet;
    try {
      sheet = kitchenTab_();
    } catch {
      return { error: "setup" };
    }
    return request_(sheet, p, Date.now());
  } finally {
    try {
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }
  }
}

function allocation_(requested, base, decision) {
  const confirmed = decision === "Approve" ? requested : base;
  const pending = decision === "Decline" ? 0 : requested - confirmed;
  return { confirmed, pending, declined: requested - confirmed - pending };
}
function request_(sheet, p, now) {
  if (!p || !["register", "lookup", "change", "cancel"].includes(p.action))
    return { error: "invalid" };
  const email = String(p.email || "")
    .trim()
    .toLowerCase();
  if (
    email.length > 254 ||
    !/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)
  )
    return { error: "invalid" };
  const count = sheet.getLastRow() - FIRST + 1;
  const rows =
    count > 0 ? sheet.getRange(FIRST, 1, count, HEADER.length).getValues() : [];
  const i = rows.findIndex((r) => r[6] === email);
  const old = rows[i];
  const reply = (r) => {
    const [, , , decision, n, base, , , , , rev] = r;
    return {
      n,
      version: rev + "/" + decision,
      ...allocation_(n, base, decision),
      closed: now >= OPENING,
    };
  };
  if (p.action === "lookup") return old ? reply(old) : { error: "missing" };
  if (now >= OPENING) return { error: "closed" };
  const creating = p.action === "register",
    cancel = p.action === "cancel";
  const n = cancel ? 0 : p.n;
  if (!Number.isInteger(n) || n < (cancel ? 0 : 1) || n > 5)
    return { error: "invalid" };
  let base = 0;
  if (creating) {
    if (
      typeof p.name !== "string" ||
      !p.name.trim() ||
      p.name.length > 100 ||
      /[\x00-\x1f]/.test(p.name) ||
      !["Allowed", "Group only", "No photos"].includes(p.photo) ||
      p.agree !== true
    )
      return { error: "invalid" };
    if (old) return { error: "duplicate" };
  } else {
    if (!old) return { error: "missing" };
    const state = reply(old);
    if (p.version !== state.version) return { error: "refresh" };
    if (n === old[4]) return state;
    base = Math.min(n, state.confirmed);
  }
  if (now < CUTOFF) base = n;
  const row = old ? FIRST + i : FIRST + rows.length;
  if (row > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 100);
  const r = [
    old ? old[0] : p.name.trim(),
    "=IF(D" + row + '="Approve",E' + row + ",F" + row + ")",
    awaiting_(row, n, base),
    "",
    n,
    base,
    old ? old[6] : email,
    old ? old[7] : p.photo,
    Utilities.formatDate(
      new Date(now),
      "Australia/Brisbane",
      "dd MMM yyyy HH:mm",
    ),
    old ? old[9] : "",
    old ? Number(old[10]) + 1 : 1,
    message_(row, n, base),
  ];
  const safe = r.slice();
  for (const j of [0, 6, 9])
    if (/^[=+@-]/.test(String(safe[j]))) safe[j] = "'" + safe[j];
  const pending = n > base;
  const decision = sheet.getRange(row, 4);
  decision.clearDataValidations();
  if (pending)
    decision.setDataValidation(
      SpreadsheetApp.newDataValidation()
        .requireValueInList(["Approve", "Decline"], true)
        .setAllowInvalid(false)
        .build(),
    );
  decision.setBackground(pending ? "#e2effa" : "#ffffff");
  sheet.getRange(row, 1, 1, r.length).setValues([safe]);
  return reply(r);
}
