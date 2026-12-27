import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { simulator } from "./simulator.mjs";
const browser = await chromium.launch();
try {
  const sim = simulator();
  let now = Date.parse("2026-12-31T12:59:00+10:00");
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
    if (req.url() === "https://example.org/api") {
      const payload = req.postDataJSON();
      const data = sim.request(payload, now);
      if (now < Date.parse("2026-12-31T13:00:00+10:00")) {
        if (payload.action === "availability")
          return route.fulfill({ json: { error: "invalid" } });
        return route.fulfill({
          json: {
            n: data.n,
            confirmed: data.n,
            version: data.version,
            closed: false,
          },
        });
      }
      return route.fulfill({ json: data });
    }
    return route.abort();
  });
  await p.clock.setFixedTime(now);
  await p.goto("https://example.org/");
  assert.equal(await p.locator("#retry").count(), 0);
  assert.equal(await p.locator("#guests option").count(), 5);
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
  assert.equal(await p.isVisible("#hint"), false);
  await p.click("#checkExisting");
  assert.equal(await p.isVisible("#existingNote"), false);
  assert.equal(await p.evaluate(() => document.activeElement.id), "email");
  assert.equal(await p.inputValue("#email"), "test@example.org");
  assert.equal(await p.locator("#forget").count(), 0);
  assert.equal(await p.isVisible("#hint"), true);
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  assert.equal(await p.getAttribute("#new", "aria-pressed"), "true");
  await p.click("#find");
  await p.fill("#email", "TEST@example.org");
  await p.click("#save");
  await p.click("#edit");
  await p.selectOption("#guests", "2");
  await p.click("#save");
  await p.waitForSelector("#edit");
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
  const add = (n, email) =>
    sim.request(
      {
        action: "register",
        name: "Guest",
        email,
        photo: "No photos",
        agree: true,
        n,
      },
      now,
    );
  add(5, "a@example.org");
  add(3, "b@example.org");
  await p.reload();
  await p.waitForFunction(() => document.querySelector("#guests").length === 2);
  assert.deepEqual(await p.locator("#guests option").allTextContents(), [
    "0",
    "1",
  ]);
  await p.selectOption("#guests", "1");
  assert.equal(await p.innerText("#total"), "Including you: 2");
  await p.fill("#full", "Guest");
  await p.fill("#email", "c@example.org");
  await p.check('[value="No photos"]');
  await p.check("#agree");
  add(1, "d@example.org");
  await p.click("#save");
  await p.waitForFunction(() => document.querySelector("#guests").length === 1);
  assert.equal(sim.rows.length, 4);
  await p.selectOption("#guests", "0");
  await p.click("#save");
  await p.waitForSelector("#summary");
  assert.equal(await p.innerText("#counts"), "1 confirmed");
  assert.equal(await p.isVisible("#new"), false);
  await p.reload();
  await p.waitForFunction(() =>
    document.querySelector("#notice").textContent.includes("fully booked"),
  );
  assert.match(await p.innerText("#notice"), /fully booked/);
  assert.equal(await p.isVisible("#form"), false);
  assert.equal(await p.isVisible("#new"), false);
  now = Date.parse("2026-12-31T21:00:00+10:00");
  await p.reload();
  await p.waitForFunction(() =>
    document.querySelector("#notice").textContent.includes("closed"),
  );
  assert.equal(await p.isVisible("#form"), false);
  assert.equal(await p.isVisible("#new"), false);
  assert.equal(await p.innerText("#find"), "Check booking");
  await p.click("#find");
  await p.fill("#email", "c@example.org");
  await p.click("#save");
  await p.waitForSelector("#summary");
  assert.equal(await p.isVisible("#edit"), false);
  console.log("Mobile browser checks passed.");
} finally {
  await browser.close();
}
