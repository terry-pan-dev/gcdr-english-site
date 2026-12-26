import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { visitorRequest } from "./visitor-demo.mjs";

test("A mixed booking, approval, late increase, decline and cancellation update Kitchen", async () => {
  const load = (name) => readFile(new URL(name, import.meta.url), "utf8");
  const event = { start: "2027-12-12", end: "2027-12-18", title: "Test" };
  const { window: v } = new JSDOM(
    (await load("lunch.html")).replace(
      "/*EVENTS*/[]",
      JSON.stringify([event, event]),
    ),
    { url: "http://localhost:8768/lunch/#mixed", runScripts: "dangerously" },
  );
  const { window: k } = new JSDOM(await load("registration.html"), {
    runScripts: "dangerously",
  });
  k.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  v.scrollTo = () => {};
  k.fetch = v.fetch = async (_, opts) =>
    visitorRequest(JSON.parse(opts.body), (code, value) => ({
      ok: code === 200,
      json: () => structuredClone(value),
    }));
  const el = (id) => v.document.getElementById(id);
  const submit = () =>
    v.document.querySelector("form").onsubmit({ preventDefault() {} });
  assert.match(el("preview").textContent, /11 Dec 2027 at noon/);
  el("scenario").selectedIndex = 1;
  el("scenario").onchange();
  assert.match(el("preview").textContent, /5 Dec 2026 at noon/);
  assert.equal(v.document.querySelector("#choices .late"), null);
  el("scenario").selectedIndex = 3;
  el("scenario").onchange();
  assert.equal(v.document.querySelectorAll("#choices .late").length, 1);
  el("full").value = "Guest Test";
  el("email").value = "test@example.com";
  el("guests").value = "2";
  el("agree").checked = true;
  el("consent").querySelector("input").checked = true;
  el("all").click();
  const i = k.eval("index('2027-12-12')");
  const totals = () => [
    k.meals(i).total,
    k.meals(i).pending,
    k.meals(i + 1).total,
  ];
  const [a, b, c] = totals();
  await submit();
  await k.syncVisitors();
  assert.equal(el("error").textContent, "");
  assert.deepEqual(totals(), [a, b + 3, c + 3]);
  const review = async (ok) => {
    k.review(i);
    await k.decide(k.eval("queue.findIndex(r=>r.id&&!r.status)"), ok);
  };
  k.document.querySelector("#hero details").open = true;
  await review(true);
  assert.equal(k.document.querySelector("#hero details").open, true);
  assert.match(
    k.document.querySelector("#hero h2").textContent,
    /12 December 2027/,
  );
  assert.equal(
    Number(k.document.querySelector("#hero .big").textContent),
    a + 3,
  );
  assert.equal(
    Number(
      k.document.querySelector("#future tr.selected td:nth-child(2)")
        .textContent,
    ),
    a + 3,
  );
  assert.equal(
    k.document.querySelector(".breakdown tr:nth-child(4) td:nth-child(3)")
      .textContent,
    "3",
  );
  assert.deepEqual(totals(), [a + 3, b, c + 3]);
  el("back").click();
  el("guests").value = "3";
  await submit();
  await k.syncVisitors();
  assert.deepEqual(totals(), [a + 3, b + 1, c + 4]);
  await review(false);
  assert.deepEqual(totals(), [a + 3, b, c + 4]);
  el("back").click();
  await el("confirmCancel").onclick();
  await k.syncVisitors();
  assert.deepEqual(totals(), [a, b, c]);
  v.close();
  k.close();
});
