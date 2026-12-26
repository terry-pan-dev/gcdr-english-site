import model from "./model.mjs";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
const { HyperFormula } = createRequire(import.meta.url)("hyperformula");
const hf = HyperFormula.buildFromSheets(
  Object.fromEntries(
    Object.entries(model).map(([n, s]) => [
      n,
      [[], [], [], s.columns, ...s.rows],
    ]),
  ),
  { licenseKey: "gpl-v3" },
);
for (const [i, s] of Object.values(model).entries()) {
  s.values = hf.getSheetValues(i).slice(4);
  assert.ok(s.values.flat().every((v) => v === null || typeof v !== "object"));
}
const data = JSON.stringify(model);
const totals = () =>
  hf
    .getSheetValues(0)
    .slice(4)
    .map((r) => r.slice(1));
const change = (name, row, col, value) =>
  hf.setCellContents(
    { sheet: hf.getSheetId(name), row: row - 1, col: col - 1 },
    [[value]],
  );
assert.deepEqual(totals()[0], [18, 4, 15, 3, 2, 1, 0, ""]);
assert.deepEqual(totals()[1], [18, 2, 15, 3, 0, 2, 2, ""]);
assert.equal(totals()[2][7], "Confirm arrival");
change("Day visitors", 7, 5, "Approved");
assert.deepEqual(totals()[0].slice(0, 2), [19, 3]);
change("Day visitors", 5, 5, "Declined");
assert.deepEqual(totals()[0].slice(0, 2), [19, 0]);
change("Applications", 6, 4, "Approved");
assert.deepEqual(totals()[1].slice(0, 2), [20, 0]);
change("Applications", 5, 8, 11 / 24);
assert.equal(totals()[0][4], 0);
change("Adjustments", 5, 5, 1);
assert.equal(totals()[0][4], 1);
assert.equal(totals()[0][0], 19);
change("Adjustments", 5, 3, -2);
assert.equal(totals()[0][0], 14);
assert.equal(totals()[1][0], 20);
writeFileSync(process.argv[2], data);
