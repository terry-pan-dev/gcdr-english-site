import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { createBook, iso } from "./workbook/connected.mjs";
const files = async (file) => readFile(new URL(file, import.meta.url), "utf8");
const base = "/preview-book",
  vol = "/preview-volunteer",
  visit = "/preview-visitor",
  stay = "/preview-stay";
function backend() {
  const run = createBook();
  const call = (path, p) => structuredClone(run(path, structuredClone(p)));
  const grid = (first) => call(base, { action: "grid", first });
  const save = (g, ...names) =>
    call(base, {
      ...g,
      action: "edit",
      rows: Object.fromEntries(names.map((n) => [n, g.data[n]])),
    });
  return { call, grid, save };
}
const wait = () => new Promise((r) => setTimeout(r, 25));
async function page(call, file, url) {
  const html = (await files(file))
    .replace("<html ", "<html data-connected='yes' ")
    .replace(
      "/*EVENTS*/[]",
      JSON.stringify([
        {
          id: "shurangama-12-hour-2027",
          title: "New year",
          start: "2027-01-01",
        },
        {
          id: "amitabha-retreat-2027",
          title: "Test",
          start: "2027-12-12",
          end: "2027-12-18",
        },
      ]),
    );
  const { window: w } = new JSDOM(html, {
    url: "http://localhost:8770/" + url,
    runScripts: "dangerously",
    beforeParse(w) {
      w.scrollTo = () => {};
      w.fetch = async (path, opts) => {
        try {
          const result = call(path, JSON.parse(opts.body));
          return { ok: true, json: () => result };
        } catch (e) {
          return { ok: false, json: () => ({ message: e.message }) };
        }
      };
      w.HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
      };
      w.HTMLDialogElement.prototype.close = function () {
        this.open = false;
      };
    },
  });
  await wait();
  return w;
}
test("Organiser, workbook, dated guests, recurring stays, absences and adjustments agree", async () => {
  const { call, grid, save } = backend();
  const w = await page(call, "registration.html", "registration/");
  const q = (s) => w.document.querySelector(s);
  function verify() {
    const g = grid();
    g.data.Kitchen.forEach((row, i) => {
      const m = w.meals(i);
      assert.deepEqual(
        [m.total, m.pending, m.l, m.d, m.p, m.b],
        row.slice(1, 7),
        row[0],
      );
    });
  }
  verify();
  assert.deepEqual(grid().data.Kitchen[0].slice(1, 7), [12, 5, 12, 0, 0, 0]);
  w.openGroup("volunteer");
  w.editVolunteer(0);
  q("#guestRows input[type=number]").value = 4;
  await q("#popup form").onsubmit({ preventDefault() {} });
  assert.equal(grid().data["Specific dates"][0][3], 4);
  verify();
  w.adjust();
  q("#v0").value = "3";
  q("#note").value = "Test";
  await q("#popup form").onsubmit({ preventDefault() {} });
  assert.equal(grid().data.Adjustments.at(-1)[7], "Test");
  verify();
  const g = grid();
  g.data.People[10][7] = "";
  g.data["Dates away"].push(["M1", iso(1), iso(2), ""]);
  g.data["Specific dates"][0][3] = 1;
  save(g, "People", "Dates away", "Specific dates");
  await w.loadBook();
  verify();
  const plan = call(vol, { name: "Alex", last: "Chen" });
  assert.equal(plan.guests[iso(0)], 1);
  assert.equal(plan.stay.until, null);
  plan.dates.push(iso(10));
  plan.guests[iso(10)] = 3;
  call(vol, { name: "Alex", last: "Chen", plan, version: plan.version });
  await w.loadBook();
  verify();
  assert.equal(w.meals(10).rows[3][0], 4);
  assert.throws(() => save(g, "People"), /changed/);
  assert.throws(
    () =>
      call(vol, { name: "Alex", last: "Chen", plan, version: plan.version }),
    /changed/,
  );
  w.close();
});
test("Multi-date booking, partial approval, private preview link, contact correction and cancellation", async () => {
  const { call, grid, save } = backend();
  const w = await page(call, "lunch.html", "lunch/#mixed");
  const el = (id) => w.document.getElementById(id);
  el("full").value = "Visitor Test";
  el("email").value = "test@example.com";
  el("guests").value = "2";
  el("agree").checked = true;
  el("consent").querySelector("input").checked = true;
  el("all").click();
  await w.document.querySelector("form").onsubmit({ preventDefault() {} });
  assert.equal(el("error").textContent, "");
  const g = grid("2027-12-12");
  const row = g.data["Visitor dates"][2];
  assert.deepEqual(row.slice(2, 4), [0, 3]);
  assert.equal(g.data["Visitor dates"][3][2], 3);
  row[6] = "Approve";
  g.data["Day visitors"][1][1] = "Visitor Name";
  save(g, "Visitor dates", "Day visitors");
  const manage = el("myLink").href.split("booking=")[1];
  const reopen = await page(call, "lunch.html", "lunch/#booking=" + manage);
  const q = (s) => reopen.document.querySelector(s);
  assert.equal(q("#full").value, "Visitor Name");
  q("#back").click();
  q("#guests").value = "3";
  await q("form").onsubmit({ preventDefault() {} });
  const data = call(visit, { action: "status", manage });
  assert.equal(data.rows[0].confirmed, 3);
  assert.equal(data.rows[0].pending, 1);
  const k = await page(call, "registration.html", "registration/");
  k.review();
  await k.decide(k.eval("queue.findIndex(r=>r.id!=='D01'&&!r.status)"), false);
  assert.equal(grid().data["Visitor dates"][2][4], 1);
  reopen.dispatchEvent(new reopen.Event("focus"));
  await wait();
  q("#back").click();
  await q("#confirmCancel").onclick();
  assert.equal(grid().data["Visitor dates"][2][5], 3);
  for (const win of [reopen, w, k]) win.close();
});
test("Application changes cross from organiser to workbook and back, including contact details and individual meal choices", async () => {
  const { call, grid, save } = backend();
  const w = await page(call, "registration.html", "registration/");
  await w.setStay(0, "Approved");
  await w.markSent(0, true);
  const g = grid();
  assert.deepEqual(g.data.Registrations[0].slice(2, 4), ["Approved", "Yes"]);
  assert.equal(g.data.Kitchen[0][5], 2);
  g.data["Applicant details"][0][1] = "corrected@example.org";
  g.data.Guests[1][4] = "L";
  g.data.Settings[0][1] = "15:00";
  save(g, "Applicant details", "Guests", "Settings");
  await w.loadBook();
  w.openStay(0);
  assert.match(
    w.document.querySelector("#application").textContent,
    /corrected@example.org/,
  );
  assert.equal(w.meals(0).p, 0);
  assert.deepEqual([...w.meals(0).rows[1]], [1, 1, 0, 0]);
  const app = call(stay, { action: "list" })[0];
  app.from = app.to;
  assert.throws(() => call(stay, { action: "update", record: app }));
  const copy = { ...app, from: 5, to: 8 };
  const saved = call(stay, { action: "apply", record: copy });
  assert.equal(saved.status, "");
  assert.equal(grid().data.Registrations.length, 2);
  assert.equal(grid().data.Guests.length, 4);
  w.close();
});
test("Grid edits and grouped registration details work in the browser", async () => {
  const { call, grid } = backend();
  const w = await page(call, "workbook/connected.html", "workbook/");
  const q = (s) => w.document.querySelector(s);
  const open = (name) =>
    [...w.document.querySelectorAll("nav button")]
      .find((b) => b.textContent === name)
      .click();
  open("Registration details");
  assert.match(q("#record").textContent, /Leo Lin/);
  open("Adjustments");
  const field = q('[aria-label="Lunch row 1"]');
  field.value = "2";
  field.dispatchEvent(new w.Event("input"));
  q("#save").click();
  await wait();
  assert.equal(grid().data.Adjustments[0][3], 2);
  w.close();
});

test("Adding rows retains one supporting sheet selector and counts records beyond 100", async () => {
  const { call, grid, save } = backend();
  const g = grid();
  for (let j = 0; j < 125; j++)
    g.data.Adjustments.push(["", iso(1), "", 1, 0, 0, 0, "Additional " + j]);
  const baseline = g.data.Kitchen[1][1];
  const saved = save(g, "Adjustments");
  assert.equal(saved.data.Kitchen[1][1], baseline + 125);
  const w = await page(call, "workbook/connected.html", "workbook/");
  const q = (s) => w.document.querySelector(s);
  const choose = (name) =>
    [...w.document.querySelectorAll("nav button")]
      .find((b) => b.textContent === name)
      .click();
  choose("Adjustments");
  for (let n = 0; n < 2; n++) {
    q("#add").click();
    assert.equal(w.document.querySelectorAll("#tabs select").length, 1);
  }
  const field = q('[aria-label="Lunch row 128"]');
  field.value = "7";
  field.dispatchEvent(new w.Event("input"));
  q("#save").click();
  await wait();
  assert.equal(grid().data.Kitchen[0][1], g.data.Kitchen[0][1] + 7);
  assert.equal(grid().data.Adjustments.length, 128);
  const dashboard = await page(call, "registration.html", "registration/");
  assert.equal(dashboard.meals(1).total, baseline + 125);
  assert.equal(dashboard.meals(0).total, grid().data.Kitchen[0][1]);
  dashboard.close();
  w.close();
});
test("Organiser note survives decisions but is absent from workbook and public responses", async () => {
  const { call, grid } = backend();
  const w = await page(call, "registration.html", "registration/");
  const q = (selector) => w.document.querySelector(selector);
  w.openStay(0);
  const save = async (text) => {
    q(".organiser-note button").click();
    q("#organiserNote").value = text;
    await q("#noteForm").onsubmit({
      preventDefault() {},
      currentTarget: q("#noteForm"),
    });
  };
  await save("Room <B> reserved");
  assert.equal(q(".organiser-note p").textContent, "Room <B> reserved");
  assert.equal(q("#currentStatus").textContent, "Pending");
  await w.setStay(0, "Approved");
  await w.markSent(0, true);
  await save("Room <B> confirmed");
  assert.equal(q("#currentStatus").textContent, "Confirmed");
  assert.ok(!JSON.stringify(grid()).includes("Room <B>"));
  assert.ok(
    !JSON.stringify(call(stay, { action: "list" })).includes("Room <B>"),
  );
  assert.equal(
    call(base, { action: "dashboard" }).stays[0].organiserNote,
    "Room <B> confirmed",
  );
  await save("");
  assert.equal(q(".organiser-note p"), null);
  w.close();
});
test("Health, applicant and emergency contacts and photo references expire together without changing meals", () => {
  let today = iso(0);
  const run = createBook({ today: () => today });
  const grid = () => run(base, { action: "grid" });
  const edit = (g, rows) =>
    run(base, {
      revision: g.revision,
      session: g.session,
      action: "edit",
      rows,
    });
  const g = grid(),
    rows = g.data;
  rows.Registrations[0][2] = "Approved";
  rows.Registrations[0][6] = iso(8);
  rows.Registrations[0][11] = "sample reference";
  for (const c of [4, 7, 10]) rows["Applicant details"][0][c] = "test only";
  const saved = edit(g, {
    "Applicant details": rows["Applicant details"],
    Registrations: rows.Registrations,
  });
  today = iso(97);
  assert.equal(grid().data["Applicant details"][0][7], "test only");
  today = iso(98);
  const expired = grid();
  for (const c of [1, 2, 4, 7, 8, 9, 10])
    assert.equal(expired.data["Applicant details"][0][c], "");
  assert.equal(expired.data.Registrations[0][11], "");
  assert.deepEqual(expired.data.Kitchen, saved.data.Kitchen);
  assert.throws(() => edit(saved, {}), /changed/);
  assert.throws(
    () => edit(expired, { "Applicant details": rows["Applicant details"] }),
    /expired/,
  );
  const short = createBook({ today: () => iso(0) });
  const setup = short(base, { action: "grid" });
  setup.data.Settings[3][1] = 7;
  setup.data.Registrations[0][6] = iso(4);
  short(base, {
    action: "edit",
    session: setup.session,
    revision: setup.revision,
    rows: {
      Settings: setup.data.Settings,
      Registrations: setup.data.Registrations,
    },
  });
  assert.equal(short(base, { action: "dashboard" }).stays[0].expires, iso(13));
});
test("Settings and visitor dates work without workbook editing", async () => {
  const { call, grid } = backend();
  const w = await page(call, "registration.html", "registration/");
  const q = (s) => w.document.querySelector(s);
  q("#preferences").click();
  q("#keepDays").value = "100";
  q("#popup .primary").click();
  await wait();
  assert.equal(grid().data.Settings[3][1], 100);
  const before = w.meals(1).l;
  w.visitorMeals("D01");
  assert.ok(q("#popup input").disabled);
  q('#popup input[name="2026-12-06"]').value = "4";
  q("#popup .primary").click();
  await wait();
  assert.equal(grid().data["Visitor dates"][1][2], 4);
  assert.equal(w.meals(1).l, before + 1);
  w.close();
});
test("Event groups, past toggle, bulk decisions, occupancy, settings and event days", async () => {
  const { call, grid } = backend();
  const app = call(stay, { action: "list" })[0];
  call(stay, {
    action: "apply",
    record: { ...app, from: 372, to: 374, eventId: "amitabha-retreat-2027" },
  });
  const w = await page(call, "registration.html", "registration/");
  const q = (s) => w.document.querySelector(s);
  const count = (s) => w.document.querySelectorAll(s).length;
  assert.equal(count("#future tr.event-day"), 7);
  w.mode(true);
  assert.ok(q("#future button.event-day"));
  q("#preferences").click();
  assert.equal(q("#keepDays").value, "90");
  q("#notify").value = "a@example.org,b@example.org";
  q("#lateMode").value = "auto";
  q("#packTime").value = "16:00";
  q("#popup .primary").click();
  await wait();
  assert.equal(call(base, { action: "settings" }).reviewLate, false);
  assert.equal(
    call(base, { action: "dashboard" }).notifications,
    "a@example.org, b@example.org",
  );
  q("#rTab").click();
  assert.equal(count("#results h3"), 2);
  const options = count("#retreat option");
  q("#past").click();
  assert.ok(count("#retreat option") > options);
  w.confirm = () => true;
  for (const change of ["Approved", "sent"]) {
    q("#selectMany").click();
    q("#allPicked").click();
    q("#bulkAction").value = change;
    await w.applyBulk();
  }
  assert.ok(
    grid().data.Registrations.every(
      (row) => row[2] === "Approved" && row[3] === "Yes",
    ),
  );
  assert.equal(w.meals(0).p, 0);
  assert.equal(w.sleepers(0).length, 2);
  assert.equal(w.sleepers(1).length, 3);
  assert.equal(w.sleepers(3).length, 2);
  assert.equal(w.sleepers(6).length, 0);
  assert.match(w.sleepers(372)[0].info, /Partial/);
  w.bedNames(0, "Male");
  assert.match(q("#popup").textContent, /Leo Lin/);
  q("#popup").close();
  w.openGroup("volunteer");
  w.editVolunteer(0);
  q("#stayGender").value = "Female";
  await q("#popup form").onsubmit({ preventDefault() {} });
  assert.equal(w.bedGroup(1, "Female").length, 2);
  w.close();
  const lunch = await page(call, "lunch.html", "lunch/#mixed");
  const el = (id) => lunch.document.getElementById(id);
  el("full").value = "Visitor Test";
  el("email").value = "test@example.com";
  el("agree").checked = true;
  el("consent").querySelector("input").checked = true;
  el("all").click();
  await lunch.document.querySelector("form").onsubmit({ preventDefault() {} });
  assert.deepEqual(grid().data["Visitor dates"][2].slice(2, 4), [1, 0]);
  lunch.close();
});
test("Notification list, application age and optional overnight column", async () => {
  const { call } = backend();
  const w = await page(call, "registration.html", "registration/");
  const q = (s) => w.document.querySelector(s);
  assert.equal(w.ageAtApplication("3 May 1982", "2026-05-02T13:59:00Z"), 43);
  assert.equal(w.ageAtApplication("3 May 1982", "2026-05-02T14:00:00Z"), 44);
  q("#preferences").click();
  q("#notify").value = "first@example.org";
  q("#addNotify").click();
  assert.equal(q("#notifyList span").textContent, "first@example.org");
  q("#popup .primary").click();
  await wait();
  q("#preferences").click();
  q("#notifyList button").click();
  q("#popup .primary").click();
  await wait();
  assert.equal(call(base, { action: "dashboard" }).notifications, "");
  q("#rTab").click();
  assert.match(q("#nights").textContent, /Other/);
  w.moveBeds(7);
  assert.doesNotMatch(q("#nights").textContent, /Other/);
  w.openStay(0);
  assert.doesNotMatch(q("#application").textContent, /Age \d+ on arrival/);
  w.close();
});
test("Email allowance is independent of the organiser and unsaved settings", async () => {
  const { emailQuota } = await import("./workbook/email-quota.mjs");
  const { call } = backend();
  const env = { GCDR_TEST_SES_PROFILE: "sample", GCDR_TEST_SES_REGION: "test" };
  let quota = await emailQuota({});
  const w = await page(
    (path, p) => (p.action === "emailQuota" ? quota : call(path, p)),
    "registration.html",
    "registration/",
  );
  const q = (s) => w.document.querySelector(s);
  q("#preferences").click();
  await wait();
  assert.match(q("#quotaStatus").textContent, /No sending account/);
  q("#notify").value = "sample@example.org";
  for (const used of [40, 100, 101]) {
    quota = await emailQuota(env, async () => ({
      stdout: JSON.stringify({ Max24HourSend: 100, SentLast24Hours: used }),
    }));
    q("#checkQuota").click();
    await wait();
    assert.match(
      q("#quotaStatus").textContent,
      used === 40 ? /^60 recipients/ : /^0 recipients/,
    );
  }
  assert.equal(q("#notify").value, "sample@example.org");
  assert.equal(call(base, { action: "dashboard" }).notifications, "");
  w.close();
});
