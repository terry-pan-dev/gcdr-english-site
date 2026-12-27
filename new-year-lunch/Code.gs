// Standalone New Year lunch app. Keep the script private.
const SHEET_ID = "__PRIVATE_SHEET_ID__";
const TAB = "NY 2027 Lunch";
const EVENT = "2027-01-01";
const OPENING = Date.parse(EVENT + "T11:00:00+10:00");
const CUTOFF = OPENING - 22 * 3600000; // 1 pm the previous day, Brisbane
const CLOSE = OPENING - 14 * 3600000; // 9 pm the previous day
const LATE_LIMIT = 10;
// Keep the existing sheet headings compatible with earlier registrations.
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

function request_(sheet, p, now) {
  if (
    !p ||
    !["register", "availability", "lookup", "change", "cancel"].includes(
      p.action,
    )
  )
    return { error: "invalid" };
  const closed = now >= CLOSE;
  const late = now >= CUTOFF;
  const count = sheet.getLastRow() - FIRST + 1;
  const rows =
    count > 0 ? sheet.getRange(FIRST, 1, count, HEADER.length).getValues() : [];
  // B counts confirmed people. F tracks those still covered by the early booking.
  // Reductions release late places first. Never expose the full pool to clients.
  const used = rows.reduce((sum, r) => sum + Math.max(0, r[1] - r[5]), 0);
  const remaining = closed ? 0 : late ? Math.max(0, LATE_LIMIT - used) : 5;
  const availability = (places) => ({
    closed,
    late,
    available: Math.min(5, places),
  });
  if (p.action === "availability") return availability(remaining);
  const email = String(p.email || "")
    .trim()
    .toLowerCase();
  if (
    email.length > 254 ||
    !/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)
  )
    return { error: "invalid" };
  const i = rows.findIndex((r) => r[6] === email);
  const old = rows[i];
  const reply = (r, places) => ({
    ...availability(places),
    n: Number(r[1]),
    version: r[10] + "/" + r[3],
  });
  if (p.action === "lookup")
    return old ? reply(old, remaining) : { error: "missing" };
  if (closed) return { error: "closed", ...availability(0) };
  const creating = p.action === "register",
    cancel = p.action === "cancel";
  const n = cancel ? 0 : p.n;
  if (!Number.isInteger(n) || n < (cancel ? 0 : 1) || n > 5)
    return { error: "invalid" };
  const previous = old ? Number(old[1]) : 0;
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
    const state = reply(old, remaining);
    if (p.version !== state.version) return { error: "refresh" };
    if (n === previous) return state;
  }
  if (n > previous + remaining)
    return { error: "capacity", ...availability(remaining) };
  const base = late ? Math.min(n, old ? Number(old[5]) : 0) : n;
  const released = old ? Math.max(0, previous - old[5]) : 0;
  const row = old ? FIRST + i : FIRST + rows.length;
  if (row > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 100);
  const r = [
    old ? old[0] : p.name.trim(),
    n,
    0,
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
    "",
  ];
  const safe = r.slice();
  for (const j of [0, 6, 9])
    if (/^[=+@-]/.test(String(safe[j]))) safe[j] = "'" + safe[j];
  sheet.getRange(row, 4).clearDataValidations();
  sheet.getRange(row, 1, 1, r.length).setValues([safe]);
  return reply(r, late ? remaining + released - (n - base) : 5);
}
