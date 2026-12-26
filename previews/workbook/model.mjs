// Fictional Brisbane calendar dates, stored as spreadsheet dates without a time zone.
const dec = (n) => Date.UTC(2027, 11, n) / 86400000 + 25569;
const start = dec(11);
const choices = ["None", "B", "L", "D", "BL", "BD", "LD", "BLD"];
const sheets = {};
function sheet(
  name,
  subtitle,
  labels,
  widths,
  rows,
  dates = [],
  inputs = [],
  lists = {},
) {
  const columns = labels.split("|");
  sheets[name] = { subtitle, columns, widths, rows, dates, inputs, lists };
  return rows;
}
const kitchen = sheet(
  "Kitchen",
  "Fourteen days   /   Confirmed lunch portions include dinner. Pack is already counted.",
  "Date|Total lunch portions|Pending portions|Lunch|Dinner|Pack|Brekky|Late cancellations|Check",
  [20, 19, 16, 11, 11, 10, 11, 16, 24],
  [],
  [0],
);
sheet(
  "Adjustments",
  "Enter a positive or negative number. Leave Until blank for one day. Pack only changes how many dinners to set aside.",
  "From|Until|Lunch|Dinner|Pack|Brekky|Note",
  [17, 17, 11, 11, 11, 11, 43],
  [
    [start, null, 3, 0, 0, 0, "Friends visiting"],
    [start, start + 1, -2, 0, 0, 0, "JMS away for lunch"],
    [start + 2, null, 1, 1, 1, 0, "One guest staying for dinner"],
  ],
  [0, 1],
  [0, 1, 2, 3, 4, 5, 6],
);
sheet(
  "Applications",
  "One decision per group. After sending the email manually, mark it sent. Use the retreat filter when reviewing applications.",
  "Group|Applicant|Retreat|Decision|Email sent|Next step|Arrival|Time in|Departure|Time out",
  [12, 22, 26, 15, 14, 22, 16, 13, 16, 13],
  [
    [
      "A01",
      "Anna Lin",
      "Amitabha · Dec 2027",
      "Approved",
      "Yes",
      null,
      start,
      14 / 24,
      start + 7,
      13 / 24,
    ],
    [
      "A02",
      "Robin Ho",
      "Amitabha · Dec 2027",
      "Pending",
      "No",
      null,
      start + 1,
      null,
      start + 3,
      null,
    ],
    [
      "A03",
      "Jane Yu",
      "Amitabha · Dec 2027",
      "Approved",
      "No",
      null,
      start + 2,
      null,
      start + 5,
      10 / 24,
    ],
    [
      "A04",
      "Sam Wu",
      "Amitabha · Dec 2027",
      "Declined",
      "No",
      null,
      start + 1,
      10 / 24,
      start + 3,
      null,
    ],
  ],
  [6, 8],
  [3, 4, 6, 7, 8, 9],
  { 3: ["Pending", "Approved", "Declined"], 4: ["Yes", "No"] },
);
sheet(
  "Guests",
  "One row per guest. B = breakfast, L = lunch, D = dinner. Arrival and departure meals replace the usual meals on those dates.",
  "Group|Guest|Arrival meals|Days between|Departure meals|Decision|Arrival|Time in|Departure",
  [12, 23, 18, 18, 19, 15, 16, 13, 16],
  [
    ["A01", "Anna Lin", "D", "BLD", "BL"],
    ["A01", "Leo Lin", "D", "LD", "L"],
    ["A02", "Robin Ho", "LD", "BLD", "B"],
    ["A03", "Jane Yu", "D", "BLD", "B"],
    ["A04", "Sam Wu", "BLD", "BLD", "BLD"],
  ],
  [6, 8],
  [2, 3, 4],
  { 2: choices, 3: choices, 4: choices },
);
sheet(
  "Day visitors",
  "One row per booking date. Counts include guests. Approving a late increase moves only the extra portions into confirmed.",
  "Lunch date|Name|Confirmed|Requested extra|Decision|Late cancellations|Booking|Counted|Pending",
  [18, 22, 15, 17, 16, 18, 13, 13, 13],
  [
    [start, "Sarah Chen", 0, 3, "Pending", 0, "D01"],
    [start + 1, "Sarah Chen", 3, 0, "Confirmed", 0, "D01"],
    [start, "Mike Chan", 2, 1, "Pending", 0, "D02"],
    [start + 1, "Terry Wong", 0, 0, "Cancelled", 2, "D03"],
    [start + 3, "William Wang", 1, 0, "Confirmed", 0, "D04"],
  ],
  [0],
  [4],
  { 4: ["Confirmed", "Pending", "Approved", "Declined", "Cancelled"] },
);
const plans = sheet(
  "People",
  "One plan per person or date range. For one visit use the same start and end. Add extra guests and days away in Adjustments.",
  "Name|Group|From|Until|Repeat|Lunch|Dinner|Brekky",
  [24, 22, 18, 18, 15, 12, 12, 12],
  [],
  [2, 3],
  [0, 1, 2, 3, 4, 5, 6, 7],
  {
    1: ["Dharma Masters", "Volunteers"],
    4: ["Daily", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  },
);
for (let i = 1; i <= 10; i++)
  plans.push([
    "Dharma Master " + i,
    "Dharma Masters",
    start,
    null,
    "Daily",
    1,
    0,
    0,
  ]);
plans.push(
  ["Alex Chan", "Volunteers", start, null, "Sat", 1, 0, 0],
  ["Bella Lin", "Volunteers", start + 1, start + 1, "Daily", 1, 0, 0],
  ["Chris Lee", "Volunteers", start, start + 3, "Daily", 1, 1, 1],
);
sheet(
  "Settings",
  "Sample only. The kitchen uses the first date and packing time below. Online submissions and email delivery are disconnected.",
  "Setting|Value|How it works",
  [30, 26, 82],
  [
    ["First kitchen date", start, "Change this to view another fortnight."],
    [
      "Pack after",
      11 / 24,
      "Provisional. A later arrival with dinner selected needs a packed dinner.",
    ],
    [
      "Lunch cutoff",
      12 / 24,
      "Provisional. Late requests are recorded on Day visitors.",
    ],
    ["Days before", 1, "The preview uses noon on the preceding day."],
    ["Time zone", "Australia/Brisbane", "Use local Brisbane dates and times."],
    [
      "Workbook",
      "Fictional sample",
      "Blue text indicates inputs. Insert new rows within the relevant Excel table.",
    ],
    [
      "Photo storage",
      "Undecided",
      "No photos, private links, medical records or credentials are included.",
    ],
  ],
  [],
  [1],
);
// The formula checker needs cell ranges. The Excel writer converts these
// whole data ranges to the corresponding extensible table references.
const lastRow = (name) => 4 + sheets[name].rows.length;
for (const name of [
  "Applications",
  "Guests",
  "Day visitors",
  "People",
  "Adjustments",
]) {
  const { rows } = sheets[name];
  for (let i = 5; i <= lastRow(name); i++) {
    const row = rows[i - 5];
    if (name === "Applications")
      row[5] =
        "=IF(A" +
        i +
        '="","",IF(D' +
        i +
        '="Pending","Review",IF(E' +
        i +
        '="Yes","Complete",IF(D' +
        i +
        '="Approved","Send approval","Send decline"))))';
    if (name === "Guests")
      for (const [j, k] of [4, 7, 8, 9].entries()) {
        const last = lastRow("Applications");
        const ref =
          "VLOOKUP(A" + i + ",Applications!$A$5:$J$" + last + "," + k + ",0)";
        row[5 + j] =
          "=IF(A" +
          i +
          '="","",' +
          (k === 8
            ? "IF(COUNTIFS(Applications!$A$5:$A$" +
              last +
              ",A" +
              i +
              ",Applications!$H$5:$H$" +
              last +
              ',"<>")=0,"Check",' +
              ref +
              ")"
            : ref) +
          ")";
      }
    if (name === "Day visitors") {
      row[7] =
        "=IF(A" +
        i +
        '="","",IF(E' +
        i +
        '="Cancelled",0,C' +
        i +
        "+IF(E" +
        i +
        '="Approved",D' +
        i +
        ",0)))";
      row[8] = "=IF(E" + i + '="Pending",D' + i + ",0)";
    }
  }
}
const range = (s, c) => "'" + s + "'!$" + c + "$5:$" + c + "$" + lastRow(s);
function sum(s, c, ...args) {
  const terms = args
    .map(([col, condition]) => range(s, col) + "," + condition)
    .join(",");
  return c
    ? "SUMIFS(" + range(s, c) + "," + terms + ")"
    : "COUNTIFS(" + terms + ")";
}
for (let i = 5; i < 19; i++) {
  const d = "A" + i,
    until = (s, c, from, extra = []) =>
      ['">="&' + d, '""']
        .map((cond) =>
          sum(
            s,
            c,
            [from, cond === '""' && from === "A" ? d : '"<="&' + d],
            [from === "A" ? "B" : "D", cond],
            ...extra,
          ),
        )
        .join("+");
  const weekday =
    "CHOOSE(WEEKDAY(" + d + '),"Sun","Mon","Tue","Wed","Thu","Fri","Sat")';
  const people = (c) =>
    ['"Daily"', weekday]
      .map((repeat) => until("People", c, "C", [["E", repeat]]))
      .join("+");
  const visits = (c) => sum("Day visitors", c, ["A", d]);
  const stay = (meal, state = "Approved", arrivalOnly = false, time = null) => {
    const match = ["F", '"' + state + '"'],
      first = ["G", d],
      last = ["I", d],
      has = (c) => [c, '"*' + meal + '*"'];
    const count = (...args) => sum("Guests", null, match, ...args);
    const arrival = count(first, has("C"), ...(time ? [["H", time]] : []));
    return arrivalOnly
      ? arrival
      : [
          arrival,
          count(["G", '"<"&' + d], ["I", '">"&' + d], has("D")),
          count(last, has("E")),
        ].join("+");
  };
  const meal = (code, col, adj) =>
    "=" +
    [
      stay(code),
      people(col),
      until("Adjustments", adj, "A"),
      ...(code === "L" ? [visits("H")] : []),
    ].join("+");
  kitchen.push([
    "=Settings!$B$5+" + (i - 5),
    "=D" + i + "+E" + i,
    "=" + [stay("L", "Pending"), stay("D", "Pending"), visits("I")].join("+"),
    meal("L", "F", "C"),
    meal("D", "G", "D"),
    "=" +
      stay("D", "Approved", true, '">"&Settings!$B$6') +
      "+" +
      until("Adjustments", "E", "A"),
    meal("B", "H", "F"),
    "=" + visits("F"),
    "=IF(OR(MIN(D" +
      i +
      ":G" +
      i +
      ")<0,F" +
      i +
      ">E" +
      i +
      '),"Check quantities",IF(' +
      stay("D", "Approved", true, '"Check"') +
      '>0,"Confirm arrival",""))',
  ]);
}
export default sheets;
