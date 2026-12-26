// Local sandbox. One set of records backs both the grid and the public-form previews.
import { randomUUID } from "node:crypto";
import { stayRequest } from "../stay-demo.mjs";

const day = 86400000,
  base = Date.UTC(2026, 11, 5);
export const iso = (i) => new Date(base + i * day).toISOString().slice(0, 10);
const idx = (d) => (Date.parse(d) - base) / day;
const stamp = () => new Date().toISOString();
const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
const source = readFileSync(
  new URL("../../src/data/events.ts", import.meta.url),
  "utf8",
);
const { events, formatDateRange } = await import(
  "data:text/javascript;base64," +
    Buffer.from(stripTypeScriptTypes(source)).toString("base64")
);
const catalogue = events.map((e) => [
  e.id,
  e.title + " · " + formatDateRange(e, { showYear: true }),
  e.start,
  e.end ?? e.start,
]);
const overnight = events.filter(
  (e) => e.registration?.overnight || (e.end && /retreat/i.test(e.title)),
);
export const retreats = overnight.map(
  (e) => catalogue.find((row) => row[0] === e.id)[1],
);
const sampleEvent = "amitabha-retreat-2026";
const visitorEvent = events
  .filter((e) => e.registration?.lunch)
  .map((e) => e.id);
const personKey = (s) =>
  s.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
function requireValue(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
const validDate = (d) =>
  typeof d === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(idx(d)) &&
  iso(idx(d)) === d;
const number = (n, signed = false) =>
  Number.isSafeInteger(n) && (signed || n >= 0);
const has = (id, table) => table.some((r) => r[0] === id);
const profiles = {
  email: "Email",
  phone: "Phone",
  dharma: "Dharma name",
  address: "Address",
  nationality: "Nationality",
  occupation: "Occupation",
  health: "Health and special needs",
  contact: "Emergency contact and relationship",
  emergency: "Emergency phone",
  emergencyEmail: "Emergency email",
  practice: "Buddhist background",
  refuge: "Refuge",
  five: "Five Precepts",
  bodhi: "Bodhisattva Precepts",
  remarks: "Remarks",
};
const mealChoices = ["", "B", "L", "D", "BL", "BD", "LD", "BLD"];
const schema = {};
function tab(name, header, help, add = false, locked = [0], choices = {}) {
  schema[name] = { columns: header.split("|"), help, add, locked, choices };
}
tab(
  "Kitchen",
  "Date|Total lunch portions|Pending portions|Lunch|Dinner|Pack|Brekky|Late cancellations|Check",
  "Pack is already included. Change the date to review another fortnight.",
  false,
  [0, 1, 2, 3, 4, 5, 6, 7, 8],
);
tab(
  "Adjustments",
  "ID|From|Until|Lunch|Dinner|Pack|Brekky|Note",
  "Use negative numbers for fewer meals. Leave Until blank for one day. Pack changes the number to set aside.",
  true,
);
tab(
  "Registrations",
  "Group|Retreat|Decision|Email sent|Arrival|Time in|Departure|Time out|Submitted|Service agreed|Fee agreed|Photo reference|Applicant",
  "One decision per group. Use 24-hour times. Mark email sent only after contacting the applicant.",
  false,
  [0, 1, 8, 9, 10, 12],
  { 2: ["Pending", "Approved", "Declined"], 3: ["No", "Yes"] },
);
tab(
  "Guests",
  "Group|Name|Gender|Birth date|Arrival meals|Between|Departure meals|Photo consent|Role",
  "B = breakfast, L = lunch, D = dinner. Blank means no meals.",
  false,
  [0, 8],
  {
    2: ["Female", "Male", "Other"],
    4: mealChoices,
    5: mealChoices,
    6: mealChoices,
    7: ["Photos permitted", "Group photos only", "No photos"],
  },
);
tab(
  "Applicant details",
  ["Group", ...Object.values(profiles)].join("|"),
  "Private test records. Use fictional details only.",
);
tab(
  "Day visitors",
  "Booking|Name|Email|Event|Guests|Photo consent|Submitted|Changed|Language",
  "The number of guests excludes the contact. Change the group size on the lunch form, or edit individual dates on Visitor dates.",
  false,
  [0, 3, 4, 6, 7, 8],
  { 5: ["Photos permitted", "Group photos only", "No photos"] },
);
tab(
  "Visitor dates",
  "Booking|Date|Confirmed|Pending|Declined|Late cancellations|Decision|Name",
  "Each count includes the contact. Set Decision to Approve or Decline to resolve only the pending quantity.",
  true,
  [7],
  { 6: ["", "Approve", "Decline", "Cancel"] },
);
tab(
  "People",
  "ID|Name|Group|From|Until|Regular days|Stay from|Stay until|Stay meals|Gender",
  "Use Mon, Wed for multiple regular days. A blank end means ongoing. Dharma Masters have daily lunch only.",
  true,
  [0],
  {
    2: ["Dharma Masters", "Volunteers"],
    8: mealChoices,
    9: ["", "Male", "Female", "Other"],
  },
);
tab(
  "Specific dates",
  "Person ID|Date|Extra lunch|Guests|Name",
  "Yes adds a one-off lunch. No adds guests to an existing lunch. Each volunteer counts once per day.",
  true,
  [4],
  { 2: ["Yes", "No"] },
);
tab(
  "Dates away",
  "Person ID|From|Until|Name",
  "All meals pause for the named person over the inclusive range. Blank Until means one day.",
  true,
  [3],
);
tab(
  "Events",
  "Event ID|Event|Start|End",
  "Event dates come from the sample event catalogue.",
  false,
  [0, 1, 2, 3],
);
tab(
  "Settings",
  "Setting|Value",
  "Use 24-hour Brisbane times. Changes apply to new requests. The packing time also updates existing totals. Private fields expire the selected number of days after the later of retreat end and departure.",
);
const consent = schema.Guests.choices[7];

function empty() {
  const t = Object.fromEntries(Object.keys(schema).map((n) => [n, []]));
  t.Events = structuredClone(catalogue);
  t.Settings = [
    ["Pack after", "11:00"],
    ["Lunch cutoff", "12:00"],
    ["Days before", 1],
    ["Private field retention (days)", 90],
    ["Review late lunch requests", "Yes"],
    ["Organiser notification addresses", ""],
  ];
  return t;
}
const clock = (t) =>
  t
    ? (+t.slice(0, 2) % 12 || 12) +
      t.slice(2) +
      (+t.slice(0, 2) < 12 ? " am" : " pm")
    : "";
const hhmm = (t) => {
  if (!t) return "";
  const [h, m] = t.split(":");
  return (
    String((+h % 12) + (t.endsWith("pm") ? 12 : 0)).padStart(2, "0") +
    ":" +
    m.slice(0, 2)
  );
};
const time = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const minutes = (t) => +t.slice(0, 2) * 60 + +t.slice(3);
const packTime = (t) => minutes(t.Settings[0][1]);
const makeID = () => randomUUID().slice(0, 12);
function replace(t, tab, id, rows) {
  const i = t[tab].findIndex((r) => r[0] === id);
  t[tab] = t[tab].filter((r) => r[0] !== id);
  t[tab].splice(i < 0 ? t[tab].length : i, 0, ...rows);
}
function putStay(t, s) {
  const id = s.id,
    prior = t.Registrations.find((r) => r[0] === id);
  replace(t, "Registrations", id, [
    [
      id,
      retreats[s.event],
      s.status || "Pending",
      s.sent ? "Yes" : "No",
      iso(s.from),
      hhmm(s.time),
      iso(s.to),
      hhmm(s.leave),
      prior?.[8] ?? stamp(),
      "Yes",
      "Yes",
      prior?.[11] ?? "Browser only",
      s.guests[0][0],
    ],
  ]);
  replace(
    t,
    "Guests",
    id,
    s.guests.map(([n, g, d, ...rest], i) => [
      id,
      n,
      g,
      new Date(d + " UTC").toISOString().slice(0, 10),
      ...rest,
      i ? "Guest" : "Applicant",
    ]),
  );
  replace(t, "Applicant details", id, [
    [id, ...Object.keys(profiles).map((k) => s[k] || "")],
  ]);
}
function stays(t) {
  return t.Registrations.map(
    ([
      id,
      event,
      status,
      sent,
      a,
      h,
      b,
      l,
      submitted,
      service,
      fee,
      photoRef,
    ]) => {
      const profile = t["Applicant details"].find((r) => r[0] === id);
      const guests = t.Guests.filter((r) => r[0] === id)
        .sort((x, y) => x[8].localeCompare(y[8]))
        .map(([, n, g, d, m, f, z, c]) => [
          n,
          g,
          new Date(d).toLocaleDateString("en-AU", {
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          }),
          m,
          f,
          z,
          c,
        ]);
      return {
        id,
        event: retreats.indexOf(event),
        status: status === "Pending" ? "" : status,
        sent: sent === "Yes",
        from: idx(a),
        to: idx(b),
        time: clock(h),
        leave: clock(l),
        submitted,
        photoRef,
        service,
        fee,
        guests,
        ...Object.fromEntries(
          Object.keys(profiles).map((key, i) => [key, profile[i + 1]]),
        ),
      };
    },
  );
}
function visitors(t) {
  return t["Day visitors"].map(
    ([
      id,
      name,
      email,
      event,
      guests,
      photo,
      submitted,
      changed,
      language,
    ]) => ({
      id,
      name,
      email,
      event,
      n: guests + 1,
      photo,
      submitted,
      changed,
      language,
      rows: t["Visitor dates"]
        .filter((r) => r[0] === id)
        .map(([, d, confirmed, pending, declined, late]) => ({
          date: Date.parse(d),
          confirmed,
          pending,
          declined,
          late,
        })),
    }),
  );
}
function person(t, [id, name, group, start, end, repeat, a, b, m, gender]) {
  const away = t["Dates away"]
    .filter((r) => r[0] === id)
    .map(([, d, e]) => [idx(d), idx(e || d)]);
  const specific = t["Specific dates"].filter((r) => r[0] === id);
  return {
    id,
    name,
    group,
    from: idx(start),
    until: end ? idx(end) : null,
    weekly: repeat ? repeat.split(",").map((d) => days.indexOf(d.trim())) : [],
    away,
    extra: specific.filter((r) => r[2] === "Yes").map((r) => idx(r[1])),
    guests: Object.fromEntries(
      specific.filter((r) => r[3]).map((r) => [r[1], r[3]]),
    ),
    stay: a
      ? {
          gender: gender || "",
          from: idx(a),
          until: b ? idx(b) : null,
          meals: [3, 0, 1].filter((k, j) => m.includes("BLD"[j])),
        }
      : null,
  };
}
function putPerson(t, p) {
  const id = p.id || makeID(),
    s = p.stay;
  replace(t, "People", id, [
    [
      id,
      p.name,
      p.group,
      iso(p.from ?? 0),
      p.until == null ? "" : iso(p.until),
      (p.weekly || []).map((k) => days[k]).join(", "),
      s ? iso(s.from) : "",
      s?.until == null ? "" : iso(s.until),
      s
        ? [3, 0, 1]
            .map((k, j) => (s.meals.includes(k) ? "BLD"[j] : ""))
            .join("")
        : "",
      s?.gender || "",
    ],
  ]);
  const dates = (p.extra || []).map(iso);
  replace(
    t,
    "Specific dates",
    id,
    [...new Set([...dates, ...Object.keys(p.guests || {})])].map((d) => [
      id,
      d,
      dates.includes(d) ? "Yes" : "No",
      p.guests?.[d] ?? 0,
      p.name,
    ]),
  );
  replace(
    t,
    "Dates away",
    id,
    p.away.map(([a, b]) => [id, iso(a), a === b ? "" : iso(b), p.name]),
  );
}
function volunteerPlan(p) {
  return {
    id: p.id,
    displayName: p.name,
    weekly: p.weekly.map((k) => (k + 6) % 7),
    dates: p.extra.map(iso),
    start: iso(p.from),
    end: p.until === null ? "" : iso(p.until),
    stay: p.stay,
    guests: p.guests,
    away: p.away.map(([a, b]) => [iso(a), a === b ? "" : iso(b)]),
  };
}
function schedule(p, i, k) {
  if (p.away.some(([a, b]) => a <= i && i <= b)) return false;
  const within = (s) => s.from <= i && (s.until == null || i <= s.until);
  if (p.group === "Dharma Masters") return k === 0 && within(p);
  if (p.stay && within(p.stay) && p.stay.meals.includes(k)) return true;
  return (
    k === 0 &&
    (p.extra.includes(i) ||
      (within(p) && p.weekly.includes(new Date(base + i * day).getUTCDay())))
  );
}
function state(t) {
  const people = t.People.map((r) => person(t, r));
  return {
    people,
    stays: stays(t),
    visitors: visitors(t),
    edits: t.Adjustments.map(([id, start, end, ...v]) => ({
      id,
      from: idx(start),
      to: idx(end || start),
      v: v.slice(0, 4),
      note: v[4],
    })),
    pack: packTime(t),
  };
}
function summary(s, i) {
  const d = iso(i),
    m = [0, 0, 0, 0];
  let pending = 0,
    late = 0,
    check = "";
  for (const p of s.people)
    for (const k of [0, 1, 3])
      if (schedule(p, i, k)) m[k] += 1 + (k === 0 ? p.guests[d] || 0 : 0);
  for (const v of s.visitors)
    for (const r of v.rows)
      if (r.date === base + i * day) {
        m[0] += r.confirmed;
        pending += r.pending;
        late += r.late;
      }
  for (const app of s.stays)
    if (i >= app.from && i <= app.to)
      for (const g of app.guests) {
        const meals = g[i === app.from ? 3 : i === app.to ? 5 : 4];
        if (!app.status)
          pending += Number(meals.includes("L")) + Number(meals.includes("D"));
        if (app.status !== "Approved") continue;
        for (const k of [0, 1, 3]) if (meals.includes("LD B"[k])) m[k]++;
        if (i === app.from && meals.includes("D")) {
          if (!app.time) check = "Confirm arrival";
          else if (minutes(hhmm(app.time)) > s.pack) m[2]++;
        }
      }
  for (const e of s.edits)
    if (i >= e.from && i <= e.to) e.v.forEach((n, j) => (m[j] += n));
  if (Math.min(...m) < 0 || m[2] > m[1]) check = "Check quantities";
  return [d, m[0] + m[1], pending, m[0], m[1], m[2], m[3], late, check];
}
// These are fields in the temporary preview only. The photo is a reference,
// never the file itself. A production storage adapter must handle file deletion.
const privateFields = [
  "email",
  "phone",
  "address",
  "health",
  "contact",
  "emergency",
  "emergencyEmail",
];
const privateColumns = privateFields.map(
  (name) => Object.keys(profiles).indexOf(name) + 1,
);
function expiry(t, row) {
  const event = t.Events.find((e) => e[1] === row[1]);
  return iso(Math.max(idx(event[3]), idx(row[6])) + t.Settings[3][1]);
}
function validate(t, cleared = new Set()) {
  const bad = (msg) => requireValue(false, msg);
  for (const [name, rows] of Object.entries(t)) {
    const seen = new Set();
    for (const r of rows) {
      requireValue(
        Array.isArray(r) &&
          r.length === schema[name].columns.length &&
          r.every((x) => typeof x === "string" || number(x, true)),
        name + " has an invalid row.",
      );
      for (const [j, list] of Object.entries(schema[name].choices))
        requireValue(
          list.includes(r[j]),
          name + " · check " + schema[name].columns[j],
        );
      if (!r[0] && ["People", "Adjustments"].includes(name)) r[0] = makeID();
      const key = ["Specific dates", "Visitor dates"].includes(name)
        ? JSON.stringify(r.slice(0, 2))
        : r[0];
      if (!["Guests", "Dates away"].includes(name))
        requireValue(!seen.has(key), name + " has a duplicate record.");
      seen.add(key);
    }
  }
  const range = (a, b) => validDate(a) && (!b || (validDate(b) && a <= b));
  requireValue(
    time(t.Settings[0][1]) &&
      time(t.Settings[1][1]) &&
      number(t.Settings[2][1]) &&
      t.Settings[2][1] <= 30 &&
      number(t.Settings[3][1]) &&
      t.Settings[3][1] >= 1 &&
      t.Settings[3][1] <= 3650,
    "Check the Brisbane settings and use 1 to 3650 whole days for retention.",
  );
  const unique = new Set();
  for (const [, n, g, a, b, w, f, u, m] of t.People) {
    requireValue(
      typeof n === "string" &&
        n.trim() &&
        range(a, b) &&
        (!w || w.split(",").every((k) => days.includes(k.trim()))),
      "Check the name, dates and regular days in People.",
    );
    requireValue(
      !unique.has(personKey(n)),
      "Please use a distinct name for each person.",
    );
    unique.add(personKey(n));
    requireValue(
      ((!f && !u && !m) || (range(f, u) && m)) &&
        !(g === "Dharma Masters" && (w || f)),
      "Check the stay and meal choices. Dharma Masters receive daily lunch only.",
    );
  }
  for (const row of [...t["Dates away"], ...t["Specific dates"]]) {
    const p = t.People.find((r) => r[0] === row[0]);
    requireValue(p, "Choose an existing person ID.");
    row[row.length - 1] = p[1];
    if (row.length === 4)
      requireValue(range(row[1], row[2]), "Check the dates away.");
    else
      requireValue(
        p[2] === "Volunteers" && validDate(row[1]) && number(row[3]),
        "Check the volunteer, lunch date and guest count.",
      );
  }
  for (const r of t.Adjustments)
    requireValue(
      range(r[1], r[2]) &&
        idx(r[2] || r[1]) - idx(r[1]) <= 3660 &&
        r.slice(3, 7).every((n) => number(n, true)),
      "Use whole numbers and a valid adjustment range.",
    );
  for (const r of t.Registrations) {
    const guest = t.Guests.find((g) => g[0] === r[0] && g[8] === "Applicant");
    requireValue(
      guest &&
        has(r[0], t["Applicant details"]) &&
        retreats.includes(r[1]) &&
        validDate(r[4]) &&
        validDate(r[6]) &&
        r[4] < r[6] &&
        (!r[5] || time(r[5])) &&
        (!r[7] || time(r[7])),
      "Check the application. A stay must include at least one night.",
    );
    r[12] = guest[1];
    if (r[2] === "Pending") r[3] = "No";
  }
  for (const g of t.Guests)
    requireValue(
      has(g[0], t.Registrations) && g[1].trim() && validDate(g[3]),
      "Check guest name and birth date.",
    );
  for (const r of t["Applicant details"]) {
    if (cleared.has(r[0])) {
      requireValue(
        privateColumns.every((c) => r[c] === ""),
        "Private fields for this application have expired.",
      );
      continue;
    }
    requireValue(
      typeof r[1] === "string" &&
        r[1].includes("@") &&
        String(r[2]).trim() &&
        String(r[11]).trim(),
      "Please include the applicant email, phone and practice description.",
    );
  }
  for (const v of t["Day visitors"])
    requireValue(
      v[1].trim() && v[2].includes("@"),
      "Enter a contact name and email.",
    );
  for (const r of t["Visitor dates"]) {
    const v = t["Day visitors"].find((v) => v[0] === r[0]);
    const event = v && t.Events.find((e) => e[0] === v[3]);
    requireValue(
      event &&
        validDate(r[1]) &&
        r[1] >= event[2] &&
        r[1] <= event[3] &&
        r.slice(2, 6).every((x) => number(x)) &&
        r[2] + r[3] <= 5,
      "Check the booking ID, event dates and portions (up to five people).",
    );
    if (r[6] === "Approve") {
      r[2] += r[3];
      r[3] = 0;
    }
    if (r[6] === "Decline") {
      r[4] += r[3];
      r[3] = 0;
    }
    if (r[6] === "Cancel") {
      r[2] = r[3] = 0;
    }
    r[6] = "";
    r[7] = v[1];
  }
  const s = state(t);
  for (const p of s.people)
    for (const d of Object.keys(p.guests)) {
      const i = idx(d);
      requireValue(
        schedule({ ...p, away: [] }, i, 0),
        "Select a volunteer lunch for " +
          p.name +
          " on " +
          d +
          " before adding guests.",
      );
    }
  for (const e of s.edits)
    for (let i = e.from; i <= e.to; i++)
      if (summary(s, i)[8] === "Check quantities")
        bad(
          "Check adjustments for " +
            iso(i) +
            ". Portions cannot be negative or packed dinners greater than dinner.",
        );
}
function seed(examples) {
  const t = empty();
  for (let n = 1; n <= 10; n++)
    putPerson(t, {
      id: "M" + n,
      name: "Dharma Master " + n,
      group: "Dharma Masters",
      from: 0,
      away: [],
    });
  putPerson(t, {
    id: "V1",
    name: "Alex Chen",
    group: "Volunteers",
    weekly: [1, 3, 6],
    extra: [0, 1],
    guests: { [iso(0)]: 2 },
    stay: { from: 1, until: 4, meals: [0, 1, 3] },
    away: [[3, 3]],
  });
  t.Adjustments.push(["J1", iso(0), "", -1, 0, 0, 0, "JMS away for lunch"]);
  putStay(t, {
    id: "A01",
    event: overnight.findIndex((e) => e.id === sampleEvent),
    from: 0,
    to: 6,
    time: "2:30 pm",
    leave: "1:00 pm",
    email: "anna@example.com",
    phone: "0491 570 006",
    contact: "Sam Lin · Brother",
    emergency: "0491 570 009",
    address: "1 Example Street",
    nationality: "Australian",
    occupation: "Retired",
    practice: "Weekly meditation",
    remarks: "Arriving together",
    guests: [
      [
        "Anna Lin",
        "Female",
        "14 May 1982",
        "D",
        "BLD",
        "BL",
        "Group photos only",
      ],
      ["Leo Lin", "Male", "20 July 2004", "D", "LD", "L", "No photos"],
    ],
  });
  if (examples) {
    const template = state(t).stays[0];
    for (const [id, key, name, gender, status] of [
      ["A02", sampleEvent, "Ben Wu", "Male", "Approved"],
      ["A03", "amitabha-retreat-2027", "Mei Chan", "Female", ""],
      ["A04", "guan-yin-english-2026", "Li Tan", "Female", "Approved"],
    ]) {
      const event = overnight.findIndex((e) => e.id === key);
      if (event < 0) continue;
      const e = overnight[event];
      putStay(t, {
        ...template,
        id,
        event,
        status,
        sent: Boolean(status),
        from: idx(e.start) + (id === "A02" ? 1 : 0),
        to: idx(e.end),
        email: id + "@example.org",
        remarks: "",
        guests: [[name, gender, "5 June 1985", "D", "BLD", "BL", "No photos"]],
      });
    }
  }
  t["Day visitors"].push([
    "D01",
    "Sarah Chen",
    "sarah@example.com",
    sampleEvent,
    2,
    consent[1],
    stamp(),
    stamp(),
    "English",
  ]);
  t["Visitor dates"].push(
    ["D01", iso(0), 0, 3, 0, 0, "", "Sarah Chen"],
    ["D01", iso(1), 3, 0, 0, 0, "", "Sarah Chen"],
  );
  validate(t);
  return t;
}
const changes = (old, current) =>
  JSON.stringify(old) !== JSON.stringify(current);
function sheetChanges(t, rows) {
  // Decisions submitted on a sheet and the application page share the same rules.
  for (const [name, incoming] of Object.entries(rows)) {
    const def = schema[name],
      previous = t[name];
    requireValue(
      def && name !== "Kitchen" && Array.isArray(incoming),
      "Unknown sheet.",
    );
    const idKey = (r) =>
      JSON.stringify(
        name === "Guests"
          ? r.slice(0, 1).concat(r[8])
          : name === "Visitor dates"
            ? r.slice(0, 2)
            : r[0],
      );
    const original = new Map(previous.map((r) => [idKey(r), r]));
    if (!def.add)
      requireValue(
        incoming.length === previous.length,
        "Edit existing " + name + " rows only.",
      );
    for (const r of incoming) {
      const old = original.get(idKey(r));
      if (["People", "Adjustments"].includes(name) && r[0])
        requireValue(old, "Keep existing IDs unchanged. Leave new IDs blank.");
      if (!def.add || (name === "Visitor dates" && old)) {
        requireValue(
          old && def.locked.every((j) => old[j] === r[j]),
          "Please leave the reference columns in " + name + " unchanged.",
        );
      }
      if (name === "Registrations" && old[2] !== r[2]) r[3] = "No";
      if (name === "Day visitors" && changes(old, r)) r[7] = stamp();
    }
    if (name === "Settings")
      requireValue(
        incoming.every((r, i) => r[0] === previous[i][0]),
        "Keep the settings in order.",
      );
    if (name === "Guests") {
      const groups = (list) => list.map((r) => r[0] + ":" + r[8]).sort();
      requireValue(
        !changes(groups(previous), groups(incoming)),
        "Keep guests with their original application.",
      );
    }
    t[name] = incoming;
  }
}
export function createBook({ today = () => iso(0), examples = false } = {}) {
  const cleared = new Set();
  // Notes stay out of both spreadsheet snapshots and applicant responses.
  const notes = new Map();
  let tables = seed(examples),
    revision = 1;
  const session = randomUUID();
  const versions = new Map(),
    links = new Map();
  function read(t) {
    const s = state(t);
    for (const item of [...s.people, ...s.stays, ...s.visitors])
      item.version = versions.get(item.id) || 1;
    return s;
  }
  function clearExpired() {
    const date = today();
    for (const row of tables.Registrations) {
      const id = row[0];
      if (cleared.has(id) || date < expiry(tables, row)) continue;
      const profile = tables["Applicant details"].find((r) => r[0] === id);
      for (const col of privateColumns) profile[col] = "";
      row[11] = "";
      cleared.add(id);
      versions.set(id, (versions.get(id) || 1) + 1);
      revision++;
    }
  }
  function dispatch(path, p) {
    clearExpired();
    const s = read(tables);
    const t = structuredClone(tables);
    const conflict = () =>
      requireValue(false, "The data changed. Refresh before saving.", 409);
    const guard = () => {
      if (p.revision !== revision || p.session !== session) conflict();
    };
    const snapshot = () => {
      const data = read(tables);
      for (const [i, app] of data.stays.entries()) {
        app.organiserNote = notes.get(app.id) || "";
        app.cleared = cleared.has(app.id);
        app.expires = expiry(tables, tables.Registrations[i]);
      }
      return {
        ...data,
        revision,
        session,
        retention: tables.Settings[3][1],
        events: tables.Events,
        retreats,
        reviewLate: tables.Settings[4][1] === "Yes",
        notifications: tables.Settings[5][1],
      };
    };
    const first = p.first || iso(0);
    const grid = () => {
      requireValue(validDate(first), "Choose a start date.");
      const data = structuredClone(tables),
        current = read(tables);
      data.Kitchen = Array.from({ length: 14 }, (_, i) =>
        summary(current, idx(first) + i),
      );
      return { schema, data, revision, session, first };
    };
    let result;
    if (path === "/preview-book") {
      if (p.action === "grid") return grid();
      if (p.action === "dashboard") return snapshot();
      if (p.action === "settings")
        return {
          reviewLate: t.Settings[4][1] === "Yes",
          cutoff: minutes(t.Settings[1][1]),
          before: t.Settings[2][1],
        };
      guard();
      if (p.action === "note") {
        requireValue(
          has(p.id, t.Registrations) &&
            typeof p.text === "string" &&
            p.text.length <= 4000,
          "Check the application and note length.",
        );
        const note = p.text.trim();
        if (note) notes.set(p.id, note);
        else notes.delete(p.id);
        revision++;
        return snapshot();
      }
      if (p.action === "bulk") {
        requireValue(
          Array.isArray(p.ids) &&
            p.ids.length &&
            new Set(p.ids).size === p.ids.length &&
            ["Approved", "Declined", "Pending", "sent", "unsent"].includes(
              p.change,
            ),
          "Choose applications and a change.",
        );
        for (const id of p.ids) {
          const row = t.Registrations.find((r) => r[0] === id);
          if (!row) conflict();
          if (["sent", "unsent"].includes(p.change)) {
            requireValue(
              row[2] !== "Pending",
              "Please decide pending applications before changing email status.",
            );
            row[3] = p.change === "sent" ? "Yes" : "No";
          } else if (row[2] !== p.change) {
            row[2] = p.change;
            row[3] = "No";
          }
        }
      } else if (p.action === "retention") {
        if (p.packTime !== undefined) {
          requireValue(
            time(p.packTime) &&
              typeof p.reviewLate === "boolean" &&
              typeof p.notifications === "string",
            "Check settings.",
          );
          const emails = p.notifications
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean);
          requireValue(
            emails.every((x) => /^[^@\s,]+@[^@\s,]+\.[^@\s,]+$/.test(x)),
            "Check the notification email addresses.",
          );
          t.Settings[0][1] = p.packTime;
          t.Settings[4][1] = p.reviewLate ? "Yes" : "No";
          t.Settings[5][1] = [...new Set(emails)].join(", ");
        }
        requireValue(
          number(p.days) && p.days >= 1 && p.days <= 3650,
          "Choose 1 to 3650 days.",
        );
        t.Settings[3][1] = p.days;
      } else if (p.action === "visitorMeals") {
        requireValue(has(p.id, t["Day visitors"]), "Unknown booking.");
        for (const [date, qty] of Object.entries(p.counts)) {
          const row = t["Visitor dates"].find(
            (r) => r[0] === p.id && r[1] === date,
          );
          requireValue(
            number(qty) && !row?.[3],
            "Review pending requests first.",
          );
          if (row) row[2] = qty;
          else if (qty)
            t["Visitor dates"].push([p.id, date, qty, 0, 0, 0, "", ""]);
        }
      } else if (p.action === "edit") sheetChanges(t, structuredClone(p.rows));
      else if (p.action === "plan") {
        const previous = s.people.find((x) => x.id === p.person.id);
        if (p.person.id && !previous) conflict();
        putPerson(t, { ...previous, ...p.person });
      } else if (p.action === "adjust") {
        t.Adjustments = p.edits.map((e) => [
          e.id || makeID(),
          iso(e.from),
          e.from === e.to ? "" : iso(e.to),
          ...e.v,
          e.note,
        ]);
      } else requireValue(false, "Unknown action.");
      result = () => (p.action === "edit" ? grid() : snapshot());
    } else if (path === "/preview-stay") {
      if (p.action === "list") return s.stays;
      const app = stayRequest(
        p,
        (code, item) => {
          if (code === 409) conflict();
          requireValue(code === 200, "Check stay details.");
          return item;
        },
        new Map(s.stays.map((x) => [x.id, x])),
      );
      if (p.action === "apply") {
        const eventId = p.record.eventId ?? "amitabha-retreat-2027";
        app.event = overnight.findIndex(
          (e) => e.id === eventId && e.registration?.overnight,
        );
        requireValue(
          app.event >= 0,
          "Select a retreat accepting applications.",
        );
      }
      putStay(t, app);
      result = () => read(tables).stays.find((x) => x.id === app.id);
    } else if (path === "/preview-volunteer") {
      const volunteers = s.people.filter((x) => x.group === "Volunteers");
      if (p.action === "kitchen") return volunteers.map(volunteerPlan);
      requireValue(p.name?.trim() && p.last?.trim(), "Enter both names.");
      const name = p.name.trim() + " " + p.last.trim();
      const old = volunteers.find((x) => personKey(x.name) === personKey(name));
      if (!p.plan)
        return old ? { ...volunteerPlan(old), version: old.version } : null;
      if (p.version !== (old?.version ?? 0)) conflict();
      if (p.plan.id && old?.id !== p.plan.id) conflict();
      const plan = p.plan,
        id = old?.id ?? makeID();
      requireValue(
        validDate(plan.start) &&
          plan.dates.every(validDate) &&
          plan.weekly.every((n) => number(n) && n < 7) &&
          plan.away.every(([a, b]) => validDate(a) && (!b || validDate(b))),
        "Check lunch dates.",
      );
      putPerson(t, {
        ...old,
        id,
        name,
        group: "Volunteers",
        from: idx(plan.start),
        extra: plan.dates.map(idx),
        weekly: plan.weekly.map((n) => (n + 1) % 7),
        guests: plan.guests,
        away: plan.away.map(([a, b]) => [idx(a), idx(b || a)]),
      });
      result = () => ({
        ...volunteerPlan(read(tables).people.find((x) => x.id === id)),
        version: versions.get(id),
      });
    } else if (path === "/preview-visitor") {
      if (p.action === "visitors") return s.visitors;
      const link = links.get(p.manage);
      const old = s.visitors.find((x) => x.id === (p.id || link?.id));
      if (p.id && !old) conflict();
      if (p.action === "status" || (p.action === "book" && p.id))
        requireValue(old && link?.id === old.id, "Invalid preview link.", 404);
      if (p.action === "status")
        return { ...old, manage: p.manage, scenario: link.scenario };
      let id = p.id;
      if (p.action === "decide") {
        if (!old || p.version !== old.version) conflict();
        const row = t["Visitor dates"].find(
          (r) => r[0] === id && idx(r[1]) === (p.date - base) / day,
        );
        if (!row?.[3]) conflict();
        row[6] = p.approve ? "Approve" : "Decline";
      } else {
        requireValue(
          p.action === "book" &&
            Array.isArray(p.dates) &&
            number(p.n) &&
            p.n >= 1 &&
            p.n <= 5,
          "Check lunch request.",
        );
        if (old && old.version !== p.version) conflict();
        id = old?.id || randomUUID();
        const event = t.Events.find((x) => x[0] === (old?.event || p.event));
        requireValue(
          event &&
            visitorEvent.includes(event[0]) &&
            Number.isInteger(p.now) &&
            p.dates.every((d) => Number.isSafeInteger(d) && d % day === 0) &&
            (old || p.dates.length),
          "Check event and dates.",
        );
        const late = (d) =>
          p.now >=
          d -
            day * t.Settings[2][1] +
            (minutes(t.Settings[1][1]) - 600) * 60000;
        const dates = new Set(p.dates);
        const rows = [
          ...new Set([...(old?.rows || []).map((r) => r.date), ...dates]),
        ].map((d) => {
          const prev = old?.rows.find((r) => r.date === d);
          const total = dates.has(d) ? p.n : 0;
          let confirmed = total,
            pending = 0,
            declined = 0;
          if (
            prev &&
            total &&
            total === old.n &&
            prev.confirmed + prev.pending + prev.declined > 0
          )
            ({ confirmed, pending, declined } = prev);
          else if (late(d) && t.Settings[4][1] === "Yes") {
            confirmed = Math.min(prev?.confirmed || 0, total);
            pending = total - confirmed;
          }
          const cancelled =
            (prev?.late || 0) +
            (late(d) ? Math.max(0, (prev?.confirmed || 0) - total) : 0);
          return [
            id,
            new Date(d).toISOString().slice(0, 10),
            confirmed,
            pending,
            declined,
            cancelled,
            "",
            old?.name || p.name,
          ];
        });
        replace(t, "Day visitors", id, [
          [
            id,
            old?.name || p.name,
            old?.email || p.email,
            event[0],
            p.n - 1,
            old?.photo || consent[p.photo],
            old?.submitted || stamp(),
            stamp(),
            p.zh ? "中文" : "English",
          ],
        ]);
        replace(t, "Visitor dates", id, rows);
      }
      result = () => {
        const v = read(tables).visitors.find((x) => x.id === id);
        if (p.action === "decide") return v;
        const manage = old ? p.manage : randomUUID();
        const scenario =
          link?.scenario ??
          visitorEvent.indexOf(v.event) +
            (p.now === Date.UTC(2026, 11, 5, 2) ? 0 : visitorEvent.length);
        links.set(manage, { id, scenario });
        return { ...v, manage, scenario };
      };
    } else requireValue(false, "Unknown preview.");
    for (const v of t["Day visitors"]) {
      const rows = (src) => src["Visitor dates"].filter((r) => r[0] === v[0]);
      if (changes(rows(tables), rows(t))) v[7] = stamp();
    }
    for (const r of t.Registrations)
      if (cleared.has(r[0]))
        requireValue(!r[11], "This photo reference has expired.");
    validate(t, cleared);
    const after = state(t);
    for (const key of ["people", "visitors", "stays"])
      for (const item of after[key]) {
        const prev = s[key].find((x) => x.id === item.id);
        if (!prev) versions.set(item.id, 1);
        else if (changes({ ...prev, version: undefined }, item))
          versions.set(item.id, prev.version + 1);
      }
    tables = t;
    revision++;
    clearExpired();
    return result();
  }
  return dispatch;
}
