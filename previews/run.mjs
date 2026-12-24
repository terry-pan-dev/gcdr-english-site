import { volunteerDemo } from "./volunteer-demo.mjs";
// Run from project root with node previews/run.mjs
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { build } from "astro";
if (!process.argv.includes("--serve-only"))
  await build({ configFile: "previews/astro.config.mjs" });
createServer(async (req, res) => {
  const path = req.url.split("?")[0];
  if (path === "/preview-volunteer") return volunteerDemo(req, res);
  const page =
    /^\/(registration|retreat|lunch|volunteer|emails|overnight-guest-guide|day-attendee-guide)\/?$/.exec(
      path,
    );
  const file = page
    ? "/" + page[1] + "/index.html"
    : /^\/_astro\/[\w.-]+\.(js|css)$/.test(path)
      ? path
      : null;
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
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
}).listen(Number(process.env.PORT || 8768), "127.0.0.1");
