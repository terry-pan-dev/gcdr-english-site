import { emailQuota } from "./email-quota.mjs";
import { createBook } from "./connected.mjs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
const dispatch = createBook({
  examples: process.argv[1]?.endsWith("/previews/run.mjs"),
});
const converter = fileURLToPath(new URL("./exchange.py", import.meta.url));
async function convert(action, input) {
  const child = spawn("python3", [converter, action], { timeout: 15000 });
  const chunks = [];
  let error = "";
  child.stderr.on("data", (chunk) => (error += chunk));
  child.stdout.on("data", (chunk) => chunks.push(chunk));
  child.stdin.on("error", () => {});
  const closed = new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("close", resolve);
  });
  child.stdin.end(input);
  if ((await closed) !== 0)
    throw Error(
      error.includes("ModuleNotFoundError")
        ? "The XLSX preview needs Python openpyxl."
        : "Use an exported workbook with the same columns and no formulas.",
    );
  return Buffer.concat(chunks);
}
export async function exchange(p) {
  if (p.action === "export")
    return convert(
      "export",
      JSON.stringify(
        dispatch("/preview-book", { action: "grid", first: p.first }),
      ),
    );
  const file = JSON.parse(await convert("import", p.bytes));
  const grid = dispatch("/preview-book", { action: "grid", first: file.first });
  const rows = {};
  for (const [name, def] of Object.entries(grid.schema)) {
    const [labels, ...values] = file.tables[name] || [];
    if (JSON.stringify(labels) !== JSON.stringify(def.columns))
      throw Error("Please keep all tabs and headers intact.");
    if (JSON.stringify(values) !== JSON.stringify(grid.data[name])) {
      if (name === "Kitchen") continue;
      rows[name] = values;
    }
  }
  return dispatch("/preview-book", {
    action: "edit",
    rows,
    session: file.session,
    revision: file.revision,
    first: file.first,
  });
}
export async function connectedRequest(req, res) {
  function send(status, data) {
    res.writeHead(status, {
      "Content-Type": Buffer.isBuffer(data)
        ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        : "application/json",
      "Cache-Control": "no-store",
    });
    res.end(Buffer.isBuffer(data) ? data : JSON.stringify(data));
  }
  const allowed = ["localhost", "127.0.0.1"].map(
    (h) => h + ":" + req.socket.localPort,
  );
  if (
    req.method !== "POST" ||
    !allowed.includes(req.headers.host) ||
    req.headers.origin !== "http://" + req.headers.host
  )
    return send(403, null);
  try {
    const parts = [];
    let length = 0;
    for await (const part of req) {
      length += part.length;
      if (length > 5000000)
        return send(413, { message: "This sample file is too large." });
      parts.push(part);
    }
    if (req.url === "/preview-import") return send(404, null);
    const payload = JSON.parse(Buffer.concat(parts));
    if (
      req.url === "/preview-book" &&
      ["edit", "export"].includes(payload.action)
    )
      return send(404, null);
    if (req.url === "/preview-book" && payload.action === "emailQuota")
      return send(200, await emailQuota());
    const result = dispatch(req.url, payload);
    send(200, result);
  } catch (error) {
    send(error.status || 400, { message: error.message });
  }
}

export function sampleSpreadsheet() {
  const { data, schema } = dispatch("/preview-book", { action: "grid" });
  const sheets = {};
  const fields = new Map(
    data["Applicant details"].map(([id, ...rest]) => [id, rest]),
  );
  for (const [key, name] of Object.entries({
    Registrations: "Registrations",
    Guests: "Overnight guests",
    "Day visitors": "Day visitors",
    "Visitor dates": "Day visitor dates",
    People: "People",
    "Specific dates": "People · Specific dates",
    "Dates away": "People · Dates away",
    Adjustments: "Adjustments",
    Events: "Events",
    Settings: "Settings",
  })) {
    sheets[name] = [schema[key].columns, ...data[key]].map((row, i) => {
      const cells = row.slice();
      if (
        [
          "Registrations",
          "Visitor dates",
          "Specific dates",
          "Dates away",
        ].includes(key)
      )
        cells.splice(1, 0, cells.pop());
      if (key === "Registrations")
        cells.push(
          ...(i
            ? fields.get(row[0])
            : schema["Applicant details"].columns.slice(1)),
        );
      return cells;
    });
  }
  return convert("sample", JSON.stringify(sheets));
}
