import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const file = process.argv[2];
if (!file) throw new Error("Supply the path to great-compassion-reviewed.json");
const input = JSON.parse(readFileSync(file, "utf8"));
const draft = JSON.parse(
  readFileSync(new URL("./draft.json", import.meta.url), "utf8"),
);
const master = input.recording === "great_compassion_mantra_Master_Hua.mp3";
const duration = master ? 273.946 : draft.starts.at(-1);
const count = draft.pinyin.length;
if (!Array.isArray(input)) {
  if (!master) assert.equal(input.recording, draft.recording);
  assert.deepEqual(
    [...input.reviewedLines].sort((a, b) => a - b),
    Array.from({ length: count }, (_, i) => i + 1),
    "Every line must be reviewed",
  );
}
const data = Array.isArray(input) ? input : input.intervals;
assert.equal(count, 87);
assert.equal(draft.phonetic.length, count);
assert(
  Array.isArray(data) && data.length === count,
  "Expected 87 reviewed intervals",
);
for (const [i, pair] of data.entries()) {
  assert(
    Array.isArray(pair) && pair.length === 2 && pair.every(Number.isFinite),
    "Invalid interval on line " + (i + 1),
  );
  const [start, end] = pair;
  assert(
    start >= 0 && end - start >= 0.07999 && end <= duration,
    "Out of range on line " + (i + 1),
  );
  if (i)
    assert.equal(
      start,
      data[i - 1][1],
      "Gap or overlap before line " + (i + 1),
    );
}
const url = new URL(
  master
    ? "../../src/data/GreatCompassionMasterHuaTimings.json"
    : "../../src/data/GreatCompassionTimings.json",
  import.meta.url,
);
const previous = JSON.parse(readFileSync(url, "utf8"));
writeFileSync(
  url,
  "[\n" +
    data.map(([a, b]) => "  [" + a + ", " + b + "]").join(",\n") +
    "\n]\n",
);
console.log(
  "Validated and imported",
  count,
  "lines,",
  data.filter(([t], i) => t !== previous[i][0]).length,
  "adjusted starts",
);
