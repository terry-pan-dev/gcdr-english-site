import { connectedRequest, sampleSpreadsheet } from "./workbook/server.mjs";
import { volunteerDemo } from "./volunteer-demo.mjs";
// Run from project root with node previews/run.mjs
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { build } from "astro";
if (!process.argv.includes("--serve-only"))
  await build({ configFile: "previews/astro.config.mjs" });
const connected = !process.argv.includes("--standalone");
createServer(async (req, res) => {
  const path = req.url.split("?")[0];
  if (connected && path.startsWith("/preview-"))
    return connectedRequest(req, res);
  if (
    path === "/preview-stay" ||
    path === "/preview-volunteer" ||
    path === "/preview-visitor"
  )
    return volunteerDemo(req, res);
  const page =
    /^\/(registration|retreat|lunch|volunteer|emails|overnight-guest-guide|day-attendee-guide)\/?$/.exec(
      path,
    );
  const file = page
    ? "/" + page[1] + "/index.html"
    : /^\/_astro\/[\w.-]+\.(js|css)$/.test(path)
      ? path
      : null;
  if (connected && path === "/spreadsheet.xlsx" && req.method === "GET") {
    try {
      if (
        !["127.0.0.1", "localhost"].some(
          (host) => req.headers.host === host + ":" + req.socket.localPort,
        )
      )
        throw Error();
      const file = await sampleSpreadsheet();
      res.writeHead(200, {
        "Cache-Control": "no-store",
        "Content-Disposition": 'attachment; filename="GCDR-sample.xlsx"',
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      res.end(file);
    } catch {
      res.writeHead(503);
      res.end(
        "Sample spreadsheet unavailable. Check the local openpyxl installation.",
      );
    }
    return;
  }
  const src =
    path === "/assets/logo.png"
      ? "public/assets/logo.png"
      : file
        ? "/tmp/gcdr-forms-preview" + file
        : null;
  if (!src) {
    res.writeHead(404);
    res.end();
    return;
  }
  try {
    const data = await readFile(src);
    res.writeHead(200, {
      "Content-Type": {
        js: "text/javascript",
        css: "text/css",
        html: "text/html; charset=utf-8",
        png: "image/png",
      }[src.split(".").pop()],
      "Cache-Control": "no-store",
    });
    res.end(
      connected &&
        page &&
        ["registration", "lunch", "volunteer"].includes(page[1])
        ? data.toString().replace(/<html\b/i, '<html data-connected="yes"')
        : data,
    );
  } catch {
    res.writeHead(404);
    res.end();
  }
}).listen(Number(process.env.PORT || 8768), "127.0.0.1");
