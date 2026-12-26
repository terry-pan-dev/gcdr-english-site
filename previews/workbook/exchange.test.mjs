import { test } from "node:test";
import assert from "node:assert/strict";
import { exchange, sampleSpreadsheet } from "./server.mjs";
import { spawn } from "node:child_process";
async function edit(bytes, script) {
  const child = spawn("python3", [
    "-c",
    `import io,sys,openpyxl
w=openpyxl.load_workbook(io.BytesIO(sys.stdin.buffer.read()))
${script}
w.save(sys.stdout.buffer)`,
  ]);
  const result = [];
  child.stdout.on("data", (b) => result.push(b));
  const done = new Promise((resolve) => child.on("close", resolve));
  child.stdin.end(bytes);
  assert.equal(await done, 0);
  return Buffer.concat(result);
}
test("Import Excel changes once and reject stale copies or invalid data atomically", async () => {
  const original = await exchange({ action: "export" });
  const incoming = await edit(
    original,
    `w["Registrations"]["C5"]="Approved"
w["Guests"]["E6"]="LD"
w["Specific dates"]["D5"]=3
w["Visitor dates"]["G5"]="Approve"
w["Adjustments"]["D5"]=-2
for i in range(125):
    w["Adjustments"].append(["","2026-12-10","",1,0,0,0,"Test "+str(i)])
w["Applicant details"]["B5"]="new@example.org"
w["Dates away"].append(["M1","2026-12-06","",""])`,
  );
  const result = await exchange({ action: "import", bytes: incoming });
  assert.deepEqual(result.data.Kitchen[0].slice(1, 7), [18, 0, 16, 2, 2, 0]);
  assert.equal(result.data.Adjustments.length,126);
  assert.equal(result.data.Kitchen[5][3],137);
  assert.equal(result.data["Applicant details"][0][1], "new@example.org");
  assert.equal(result.data["Dates away"].at(-1)[3], "Dharma Master 1");
  await assert.rejects(
    exchange({ action: "import", bytes: original }),
    /changed/,
  );
  const next = await exchange({ action: "export" });
  const bad = await edit(
    next,
    `w["Guests"]["E6"]="D"
w["Registrations"]["G5"]="2026-12-05"`,
  );
  await assert.rejects(exchange({ action: "import", bytes: bad }), /one night/);
  const restored = await exchange({ action: "import", bytes: next });
  assert.deepEqual(restored.data, result.data);
});

test("Sample download opens with combined applicant details and 90-day default", async () => {
  await edit(await sampleSpreadsheet(), `
assert 'Applicant details' not in w.sheetnames
assert w['Registrations']['B1'].value == 'Applicant'
assert 'Nationality' in [c.value for c in w['Registrations'][1]]
assert w['Settings']['B5'].value == 90
assert 'Time zone' not in [row[0].value for row in w['Settings']]
assert 'People · Dates away' in w.sheetnames
`);
});
