import assert from "node:assert/strict";
import { simulator } from "./simulator.mjs";
const { rows, request } = simulator();
const cutoff = Date.parse("2026-12-31T13:00:00+10:00");
const close = Date.parse("2026-12-31T21:00:00+10:00");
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
    cutoff + 1,
  );
for (const n of [0, 6, 1.5, "2"])
  assert.equal(request({ ...sample, n }, cutoff).error, "invalid");
assert.equal(request({ ...sample, agree: false }, cutoff).error, "invalid");
const initial = request(sample, cutoff - 1);
assert.equal(initial.n, 2);
assert.equal(initial.late, false);
assert.deepEqual(Object.keys(initial).sort(), [
  "available",
  "closed",
  "late",
  "n",
  "version",
]);
assert.equal(
  request({ ...sample, email: lookup.email }, cutoff).error,
  "duplicate",
);
const availability = () => request({ action: "availability" }, cutoff);
assert.deepEqual(availability(), { available: 5, closed: false, late: true });
const add = (name, n, time = cutoff) =>
  request({ ...sample, email: name + "@example.org", n }, time);
assert.equal(add("a", 5).n, 5);
assert.equal(add("b", 3).n, 3);
assert.equal(availability().available, 2);
assert.equal(add("c", 3).error, "capacity");
assert.equal(change(initial, 5).error, "capacity");
const increased = change(initial, 4);
assert.equal(increased.n, 4);
assert.equal(availability().available, 0);
assert.equal(change(initial, 0).error, "refresh");
assert.equal(add("c", 1).error, "capacity");
assert.equal(rows.length, 3);
const reduced = change(increased, 3);
assert.equal(availability().available, 1);
assert.equal(change(reduced, 0).n, 0);
assert.equal(availability().available, 2);
assert.equal(add("c", 2, close - 1).n, 2);
assert.equal(
  rows.reduce((sum, r) => sum + r[1], 0),
  10,
);
assert.equal(add("d", 1, close).error, "closed");
assert.equal(request(lookup, close).closed, true);
for (const action of ["cancel", "change"])
  assert.equal(
    request({ ...lookup, action, n: 1, version: initial.version }, close).error,
    "closed",
  );
console.log("Lunch capacity, timing, edits, privacy and cancellations passed.");
