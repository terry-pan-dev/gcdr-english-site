import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { simulator } from "./simulator.mjs";
const sim = simulator();
const port = Number(process.env.PORT || 8773);
const form = readFileSync(
  new URL("Lunch.html", import.meta.url),
  "utf8",
).replace("__GCDR_ENDPOINT__", "/api");
const late = Date.parse("2026-12-31T12:00:00+10:00");
const page = (lateMode) =>
  form
    .replace("Date.now() >= cutoff", lateMode ? "true" : "false")
    .replace('"/api"', lateMode ? '"/late-api"' : '"/api"')
    .replace(
      "<main>",
      "<main><small>Fictional data only · " +
        (lateMode ? "Late requests" : "Before noon") +
        ' · <a href="' +
        (lateMode ? "/" : "/late") +
        '">Switch timing</a> · <a href="/kitchen" target="_blank">Test kitchen</a></small>',
    );
const table = `<!DOCTYPE html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Test kitchen</title><style>body{font:16px system-ui;color:#254a39;max-width:720px;margin:4vh auto;padding:15px}td,th,button{padding:10px;text-align:left}button{cursor:pointer}dialog{max-width:min(520px,85vw);border:0;border-radius:12px;color:inherit;padding:20px}dialog::backdrop{background:#17292077}textarea{font:inherit;line-height:1.45;width:100%;box-sizing:border-box;padding:12px;border:1px solid #bfcac1;border-radius:6px}dialog a,button{background:#eef2eb;color:#254a39;border:0;border-radius:6px;padding:10px;display:inline-block;font:inherit;margin:3px}dialog a{background:#345342;color:white;text-decoration:none}dialog p{overflow-wrap:anywhere}#close{float:right}#copyStatus{font-size:14px}td,th{padding:5px}table{width:100%}@media(max-width:500px){body{padding:6px;font-size:14px}td,th{padding:3px}button{padding:7px}}
</style>
<h1>Test kitchen</h1>Local simulation · Refresh after submitting the form. Google Sheets uses a dropdown for decisions.
<h2 id="total"></h2><table><thead><tr><th>Name<th>Confirmed<th>Pending<th>Decision</tr></thead><tbody></tbody></table>
<dialog aria-labelledby="draftTitle"><button id="close">Close</button>
<h2 id="draftTitle">Email applicant</h2>
<p>To <b id="recipient"></b></p><p>Subject <b id="subject"></b></p>
<textarea id="body" rows="10" readonly aria-label="Email message"></textarea>
<p>Check your sending account before pressing Send. Nothing has been sent.</p>
<a id="gmail" target="_blank" rel="noopener noreferrer">Open Gmail</a>
<button id="copy">Copy message</button><p role="status" id="copyStatus"></p>
</dialog>
<script>
const el=id=>document.getElementById(id),dialog=document.querySelector("dialog");
el("close").onclick=()=>dialog.close();
el("copy").onclick=async()=>{
 try{await navigator.clipboard.writeText(el("body").value);el("copyStatus").textContent="Message copied."}
 catch{el("body").focus();el("body").select();el("copyStatus").textContent="Message selected. Use Copy on your device."}
};
function showDraft(url){
 const params=new URL(url).searchParams;
 el("recipient").textContent=params.get("to");el("subject").textContent=params.get("su");
 el("body").value=params.get("body");el("gmail").href=url;el("copyStatus").textContent="";
 dialog.showModal();
}
async function render(){
 const rows=await(await fetch('/rows')).json();document.querySelector('tbody').replaceChildren();
 document.getElementById("total").textContent=rows.reduce((s,r)=>s+r.confirmed,0)+" confirmed lunches";
 rows.forEach((row,index)=>{
 const tr=document.querySelector('tbody').insertRow();
 for(const value of [row.name,row.confirmed,row.pending])tr.insertCell().textContent=value;
 const controls=tr.insertCell();if(row.pending)for(const value of ['Approve','Decline']){
 const button=document.createElement("button");button.textContent=value;button.onclick=async()=>{await fetch("/decide",{method:"POST",body:JSON.stringify({index,value})});render()};controls.append(button)}
 if(row.draft){const a=document.createElement("button");a.onclick=()=>showDraft(row.draft);a.textContent="Email applicant";controls.append(a)}
 });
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
        draft: sim.draft(row),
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
      if (path === "/decide" && ["Approve", "Decline"].includes(p.value)) {
        sim.rows[p.index][3] = p.value;
        return send({ ok: true });
      }
      if (path === "/api" || path === "/late-api")
        return send(sim.request(p, path === "/api" ? late - 1 : late));
    } catch {
      return send({ error: "invalid" });
    }
  }
  res.writeHead(404);
  res.end();
}).listen(port, "127.0.0.1");
