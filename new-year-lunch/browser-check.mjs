import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { simulator } from "./simulator.mjs";
const browser = await chromium.launch();
try {
  const sim = simulator();
  let now = Date.parse("2026-12-31T11:59:00+10:00");
  const html = readFileSync(
    new URL("Lunch.html", import.meta.url),
    "utf8",
  ).replace("__GCDR_ENDPOINT__", "/api");
  const p = await browser.newPage({ viewport: { width: 360, height: 780 } });
  p.setDefaultTimeout(3000);
  p.on("pageerror", console.error);
  await p.route("**/*", (route) => {
    const req = route.request();
    if (req.url() === "https://example.org/")
      return route.fulfill({ contentType: "text/html", body: html });
    if (req.url() === "https://example.org/api")
      return route.fulfill({ json: sim.request(req.postDataJSON(), now) });
    return route.abort();
  });
  await p.clock.setFixedTime(now);
  await p.goto("https://example.org/");
  await p.fill("#full", "Test Guest");
  await p.fill("#email", "test@example.org");
  await p.check('[value="No photos"]');
  await p.check("#agree");
  await p.check("#remember");
  await p.click("#save");
  await p.waitForSelector("#summary");
  assert.equal(await p.innerText("#status"), "Lunch confirmed");
  now += 60000;
  await p.clock.setFixedTime(now);
  await p.reload();
  assert.equal(await p.getAttribute("#find", "aria-pressed"), "true");
  assert.equal(await p.inputValue("#email"), "test@example.org");
  await p.click("#new");
  assert.equal(await p.inputValue("#full"), "");
  assert.equal(await p.inputValue("#email"), "");
  assert.equal(await p.isVisible("#forget"), false);
  await p.click("#checkExisting");
  assert.equal(await p.isVisible("#existingNote"), false);
  assert.equal(await p.evaluate(() => document.activeElement.id), "email");
  assert.equal(await p.inputValue("#email"), "test@example.org");
  await p.click("#forget");
  assert.equal(await p.inputValue("#email"), "");
  await p.reload();
  assert.equal(await p.getAttribute("#new", "aria-pressed"), "true");
  await p.click("#find");
  await p.fill("#email", "TEST@example.org");
  await p.click("#save");
  await p.click("#edit");
  await p.selectOption("#guests", "2");
  await p.click("#save");
  await p.waitForSelector("#summary.pending");
  assert.equal(
    await p.innerText("#counts"),
    "1 confirmed · 2 awaiting approval",
  );
  sim.rows[0][3] = "Approve";
  assert.equal(await p.locator("#refresh").count(), 0);
  await p.evaluate(() => window.dispatchEvent(new Event("focus")));
  await p.waitForSelector("#summary:not(.pending)");
  assert.equal(await p.innerText("#counts"), "3 confirmed");
  await p.click("#lang");
  assert.equal(await p.innerText("#status"), "午餐已確認");
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.click("#edit");
  await p.selectOption("#guests", "4");
  await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  assert.equal(await p.inputValue("#guests"), "4");
  await p.click("#discard");
  assert.equal(await p.innerText("#counts"), "3 人已確認");
  await p.click("#edit");
  assert.equal(await p.inputValue("#guests"), "2");
  p.once("dialog", (dialog) => dialog.dismiss());
  await p.click("#cancel");
  assert.equal(await p.isVisible("#save"), true);
  assert.equal(sim.rows[0][4], 3);
  p.once("dialog", (dialog) => dialog.accept());
  await p.click("#cancel");
  await p.waitForSelector("#cancel", { state: "hidden" });
  assert.equal(await p.innerText("#status"), "午餐已取消");
  console.log("Mobile browser checks passed.");
} finally {
  await browser.close();
}
