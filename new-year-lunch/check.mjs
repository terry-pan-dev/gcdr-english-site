import assert from "node:assert/strict";
import { simulator } from "./simulator.mjs";
const { rows, request } = simulator();
const noon = Date.parse("2026-12-31T12:00:00+10:00");
const start = Date.parse("2027-01-01T11:00:00+10:00");
const sample = {
  action: "register",
  name: "Test",
  email: "test@example.org",
  photo: "No photos",
  agree: true,
  n: 2,
};
const lookup = { action: "lookup", email: "TEST@example.org" };
const change = (state, n) =>
  request(
    { ...lookup, version: state.version, action: n ? "change" : "cancel", n },
    noon + 1,
  );
for (const n of [0, 6, 1.5, "2"])
  assert.equal(request({ ...sample, n }, noon).error, "invalid");
assert.equal(request({ ...sample, agree: false }, noon).error, "invalid");
const initial = request(sample, noon - 1);
assert.equal(initial.confirmed, 2);
assert.deepEqual(request(lookup, noon), initial);
assert.equal(
  request({ ...sample, email: lookup.email }, noon).error,
  "duplicate",
);
assert.deepEqual(Object.keys(initial).sort(), [
  "closed",
  "confirmed",
  "declined",
  "n",
  "pending",
  "version",
]);
const increased = change(initial, 4);
assert.equal(increased.confirmed, 2);
assert.equal(increased.pending, 2);
rows[0][3] = "Decline";
assert.equal(request(lookup, noon).declined, 2);
assert.equal(change(increased, 0).error, "refresh");
rows[0][3] = "Approve";
const approved = request(lookup, noon);
assert.equal(approved.confirmed, 4);
assert.equal(approved.pending, 0);
const reduced = change(approved, 3);
assert.equal(reduced.confirmed, 3);
assert.equal(change(reduced, 0).confirmed, 0);
assert.equal(rows.length, 1);
assert.equal(
  request({ ...sample, email: "late@example.org" }, noon).pending,
  2,
);
assert.equal(
  request({ ...sample, email: "latest@example.org" }, start - 1).pending,
  2,
);
assert.equal(
  request({ ...sample, email: "closed@example.org" }, start).error,
  "closed",
);
assert.equal(request(lookup, start).closed, true);
console.log(
  "New Year registration, edits, late decisions, privacy and cancellation passed.",
);

const sim = simulator();
const email = "test+newyear@example.org";
const original = sim.request({ ...sample, email }, noon - 1);
const row = sim.rows[0];
assert.equal(sim.draft(row), "");
sim.request({ action: "change", email, n: 3, version: original.version }, noon);
assert.equal(sim.draft(row), "");
const updated = sim.rows[0];
assert.ok(updated[2].includes('HYPERLINK("https://mail.google.com/mail/'));
assert.ok(updated[2].includes("ENCODEURL(L7)"));
assert.ok(updated[11].includes("still confirmed"));
assert.match(updated[2], /ENCODEURL\(G7\)/);
assert.equal(sim.draft(updated), "");
updated[3] = "Approve";
const mail = new URL(sim.draft(updated));
assert.equal(mail.searchParams.get("to"), email);
assert.match(mail.searchParams.get("body"), /3 people/);
updated[3] = "Decline";
assert.match(
  new URL(sim.draft(updated)).searchParams.get("body"),
  /2 people is still confirmed/,
);
const declined = sim.request({ action: "lookup", email }, noon);
sim.request({ action: "cancel", email, version: declined.version }, noon);
assert.equal(sim.draft(sim.rows[0]), "");
sim.request({ ...sample, email: "visitor@example.org", n: 1 }, noon);
sim.rows[1][3] = "Decline";
assert.match(
  new URL(sim.draft(sim.rows[1])).searchParams.get("body"),
  /can’t provide lunch/,
);
sim.rows[1][3] = "Approve";
assert.match(
  new URL(sim.draft(sim.rows[1])).searchParams.get("body"),
  /1 person\./,
);
console.log("Manual decision email checks passed.");
