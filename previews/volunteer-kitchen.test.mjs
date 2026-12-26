import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { volunteerDemo } from "./volunteer-demo.mjs";

test("Kitchen includes volunteer guests, recurring days, dates away and cancellations", async () => {
  async function post(body) {
    const req = Object.assign([body], {
      method: "POST",
      socket: { localPort: 8768 },
      headers: {
        origin: "http://localhost:8768",
        host: "localhost:8768",
        "content-type": "application/json",
      },
      setEncoding() {},
    });
    let result, status;
    await volunteerDemo(req, {
      writeHead(n) {
        status = n;
      },
      end(data) {
        result = JSON.parse(data);
      },
    });
    assert.equal(status, 200);
    return result;
  }
  const html = await readFile(
    new URL("./registration.html", import.meta.url),
    "utf8",
  );
  const { window: w } = new JSDOM(html, { runScripts: "dangerously" });
  w.fetch = async (_, opts) => ({ ok: true, json: () => post(opts.body) });
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  const meals = () => w.eval("[0,1,2,3].map(i=>meals(i).total)");
  const base = Array.from(meals());
  const save = async (version, plan) => {
    await post(
      JSON.stringify({ name: "Test", last: "Volunteer", version, plan }),
    );
    await w.refreshVolunteers();
    assert.ok(w.document.querySelector("#syncWarning").hidden);
  };
  const blank = { dates: [], weekly: [], away: [], start: "2026-12-06" };
  await save(0, {
    ...blank,
    weekly: [5, 6, 0, 1],
    dates: ["2026-12-06"],
    away: [["2026-12-07", ""]],
    guests: { "2026-12-06": 2 },
  });
  assert.deepEqual(
    Array.from(meals()),
    base.map((n, i) => n + [0, 3, 0, 1][i]),
  );
  w.roster(1);
  assert.match(
    w.document.querySelector("#names").textContent,
    /Test Volunteer3/,
  );
  w.openGroup("volunteer");
  assert.match(
    w.document.querySelector("#planList").textContent,
    /Test Volunteer.*2 guests .*3 lunches/,
  );
  await save(1, blank);
  assert.deepEqual(Array.from(meals()), base);
  w.close();
});

test("Organiser can include guests for a manual volunteer lunch", async () => {
  const { window: w } = new JSDOM(
    await readFile(new URL("./registration.html", import.meta.url), "utf8"),
    { runScripts: "dangerously" },
  );
  const el = (id) => w.document.getElementById(id);
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  const before = w.eval("meals(0).total");
  w.openGroup("volunteer");
  w.editVolunteer(-1);
  el("volName").value = "Manual";
  w.document.querySelector('#regularDays input[value="6"]').checked = true;
  el("addGuest").click();
  el("guestRows").querySelector("input").value = "2026-12-05";
  el("guestRows").querySelector("input[type=number]").value = 2;
  el("popup")
    .querySelector("form")
    .onsubmit({ preventDefault() {} });
  assert.equal(w.eval("meals(0).total"), before + 3);
  assert.match(el("planList").textContent, /Manual.*2 guests .*3 lunches/);
  w.close();
});
