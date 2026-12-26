import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { stayRequest } from "./stay-demo.mjs";

const html = await readFile(
  new URL("registration.html", import.meta.url),
  "utf8",
);
function kitchen() {
  const { window: w } = new JSDOM(html, { runScripts: "dangerously" });
  w.scrollTo = () => {};
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  w.fetch = async (_, opts) =>
    stayRequest(JSON.parse(opts.body), (code, value) => ({
      ok: code === 200,
      json: () => structuredClone(value),
    }));
  return w;
}
test("Guest rows need dates and breakdown amounts show the selected meal group", () => {
  const w = kitchen(),
    q = (s) => w.document.querySelector(s);
  w.editVolunteer(-1);
  q("#addGuest").click();
  q("#addGuest").click();
  assert.equal(q("#guestRows").children.length, 1);
  q("#guestRows input").value = "2026-12-06";
  q("#addGuest").click();
  assert.equal(q("#guestRows").children.length, 2);
  q("#popup").close();
  q('[aria-label^="Volunteers, lunch"]').click();
  assert.match(q("#names details[open]").textContent, /Each volunteer's total/);
  q("#popup").close();
  q('[aria-label^="Overnight guests, total"]').click();
  assert.equal(w.document.querySelectorAll("#names details[open]").length, 2);
  q("#popup").close();
  q('[aria-label^="Overnight guests, packed"]').click();
  assert.match(q("#popup").textContent, /Arrival/);
  w.close();
});
test("Overnight approval counts individual meals and packed dinners once", async () => {
  const w = kitchen();
  const from = w.eval("index('2027-12-11')");
  const record = {
    address: "Example Street",
    nationality: "Australian",
    occupation: "Retired",
    from,
    to: from + 2,
    time: "1:00 pm",
    leave: "",
    guests: [
      ["Sample Guest", "Female", "1 May 1970", "D", "BLD", "BL", "No photos"],
      ["Guest Two", "Male", "3 June 1986", "LD", "L", "L", "Group photos only"],
    ],
  };
  const submit = (r) =>
    stayRequest({ action: "apply", record: r }, (code, result) => ({
      code,
      result,
    }));
  assert.equal(submit({ ...record, to: from }).code, 400);
  for (const field of ["address", "nationality", "occupation"])
    assert.equal(submit({ ...record, [field]: " " }).code, 400);
  const { result } = submit(record);
  await w.syncStays();
  const j = w.eval("stays.length-1");
  const meals = (i) => Array.from(w.meals(from + i).rows[1]);
  assert.deepEqual(meals(0), [0, 0, 0, 0]);
  assert.equal(w.meals(from).pending, 3);
  w.document.querySelector("#hero details").open = true;
  await w.setStay(j, "Approved");
  assert.match(
    w.document.querySelector("#hero h2").textContent,
    /11 December 2027/,
  );
  assert.equal(
    w.document.querySelector(".breakdown tr:nth-child(3) td:nth-child(2)")
      .textContent,
    "3",
  );
  assert.equal(
    w.document.querySelector("#future tr.selected td:nth-child(2)").textContent,
    w.document.querySelector("#hero .big").textContent,
  );
  w.selectDay(from + 1);
  assert.equal(w.document.querySelector("#hero details").open, true);
  w.document.querySelector("#hero details").open = false;
  w.selectDay(from);
  assert.equal(w.document.querySelector("#hero details").open, false);
  assert.equal(
    w.firstMealDay({
      ...record,
      guests: [["Test", "Other", "1 June 1990", "", "LD", "B"]],
    }),
    from + 1,
  );
  assert.deepEqual(meals(0), [1, 2, 2, 0]);
  assert.deepEqual(meals(1), [2, 1, 0, 1]);
  assert.deepEqual(meals(2), [2, 0, 0, 1]);
  assert.match(
    w.document.querySelector("#application").textContent,
    /Email needed/,
  );
  await w.markSent(j, true);
  const second = kitchen();
  await second.syncStays();
  assert.equal(second.eval("stays.at(-1).sent"), true);
  assert.equal(second.eval("stays.at(-1).id"), result.id);
  await second.setStay(j, "Declined");
  await w.syncStays();
  assert.deepEqual(meals(0), [0, 0, 0, 0]);
  second.close();
  w.close();
});
