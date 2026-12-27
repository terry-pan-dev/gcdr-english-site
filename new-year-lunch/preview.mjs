import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { simulator } from "./simulator.mjs";
const sim = simulator();
const port = Number(process.env.PORT || 8773);
const form = readFileSync(
  new URL("Lunch.html", import.meta.url),
  "utf8",
).replace("__GCDR_ENDPOINT__", "/api");
const late = Date.parse("2026-12-31T13:00:00+10:00");
const page = (lateMode) =>
  form
    .replaceAll("Date.now()", String(lateMode ? late : late - 60000))
    .replace('"/api"', lateMode ? '"/late-api"' : '"/api"')
    .replace(
      "<main>",
      "<main><small>Fictional data only · " +
        (lateMode ? "Limited places" : "Before 1 pm") +
        ' · <a href="' +
        (lateMode ? "/" : "/late") +
        '">Switch timing</a> · <a href="/kitchen" target="_blank">Test kitchen</a></small>',
    );
const table = `<!DOCTYPE html><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Test kitchen</title><style>body{font:16px system-ui;color:#254a39;max-width:720px;margin:4vh auto;padding:15px}td,th{padding:10px;text-align:left}</style>
<h1>Test kitchen</h1>Local simulation · Refresh after submitting the form.
<h2 id="total"></h2><table><thead><tr><th>Name<th>Confirmed</tr></thead><tbody></tbody></table>
<script>
async function render(){
 const rows=await(await fetch('/rows')).json();document.querySelector('tbody').replaceChildren();
 document.getElementById("total").textContent=rows.reduce((s,r)=>s+r.n,0)+" confirmed lunches";
 for(const row of rows){
 const tr=document.querySelector('tbody').insertRow();
 for(const value of [row.name,row.n])tr.insertCell().textContent=value;
 }
}
render();window.onfocus=render;
</script>`;
createServer(async (req, res) => {
  const path = req.url;
  const send = (v, type = "application/json") => {
    res.setHeader("Content-Type", type + ";charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.end(type === "application/json" ? JSON.stringify(v) : v);
  };
  if (!["localhost:" + port, "127.0.0.1:" + port].includes(req.headers.host)) {
    res.writeHead(403);
    return res.end();
  }
  if (path === "/setup")
    return send(
      readFileSync(new URL("setup.html", import.meta.url), "utf8"),
      "text/html",
    );
  if (["/Code.gs", "/Lunch.html"].includes(path))
    return send(
      readFileSync(new URL(path.slice(1), import.meta.url), "utf8"),
      "text/plain",
    );
  if (path === "/" || path === "/late")
    return send(page(path === "/late"), "text/html");
  if (path === "/kitchen") return send(table, "text/html");
  if (path === "/rows")
    return send(
      sim.rows.map((row) => ({
        name: row[0],
        ...sim.request({ action: "lookup", email: row[6] }, late),
      })),
    );
  if (
    req.method === "POST" &&
    req.headers.origin === "http://" + req.headers.host
  ) {
    try {
      let body = "";
      for await (const part of req) {
        body += part;
        if (body.length > 4096) throw Error();
      }
      const p = JSON.parse(body);
      if (path === "/api" || path === "/late-api")
        return send(sim.request(p, path === "/api" ? late - 1 : late));
    } catch {
      return send({ error: "invalid" });
    }
  }
  res.writeHead(404);
  res.end();
}).listen(port, "127.0.0.1");
