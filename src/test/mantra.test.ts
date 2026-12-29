import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memberAdmin } from "../lib/members/admin";
import {
  countOfDay,
  isDate,
  lastDayOf,
  moveTo,
  report,
  setAuto,
  setTotal,
  today,
  totalOf,
  type Count,
} from "../lib/members/mantra";
import { mantraService } from "../lib/members/mantra-service";
import type { Member } from "../lib/members/service";
import { memoryStore, type Store } from "../lib/members/store";

const start: Count = { date: "2026-12-30", saved: 1000 };

describe("numbers of a person", () => {
  it("replaces the number of the same day", () => {
    const count = report(report(start, 100), 30);
    expect(totalOf(count)).toBe(1030);
    expect(totalOf(moveTo(count, "2027-01-02"))).toBe(1030);
  });

  it("adds the automatic number each day, also across a year", () => {
    const count = setAuto(start, { daily: 10 });
    expect(totalOf(count)).toBe(1010);
    // 30, 31 December and 1, 2 January
    expect(totalOf(moveTo(count, "2027-01-02"))).toBe(1040);
    // The result is the same with a stop on each day
    const days = ["2026-12-31", "2027-01-01", "2027-01-02"];
    expect(totalOf(days.reduce(moveTo, count))).toBe(1040);
  });

  it("stops after the end date", () => {
    const count = setAuto(start, { daily: 10, until: "2026-12-31" });
    const later = moveTo(count, "2027-02-01");
    expect(totalOf(later)).toBe(1020);
    expect(countOfDay(later)).toBe(0);
    expect(lastDayOf(later)).toBe("2026-12-31");
  });

  it("does not count a day two times", () => {
    // Reported first, then automatic
    const both = setAuto(report(start, 100), { daily: 10 });
    expect(totalOf(both)).toBe(1100);
    expect(totalOf(moveTo(both, "2026-12-31"))).toBe(1110);
    // Automatic first, then reported
    const other = report(setAuto(start, { daily: 10 }), 100);
    expect(totalOf(other)).toBe(1100);
  });

  it("changes and stops the automatic number, and keeps the past days", () => {
    const old = moveTo(setAuto(start, { daily: 10 }), "2027-01-02");
    expect(totalOf(setAuto(old, { daily: 50 }))).toBe(1080);
    const stopped = setAuto(old, null);
    expect(totalOf(stopped)).toBe(1040);
    expect(totalOf(moveTo(stopped, "2027-01-09"))).toBe(1040);
  });

  it("never goes back a day", () => {
    const count = report(start, 5);
    expect(moveTo(count, "2026-12-29")).toBe(count);
  });

  it("sets the total of an admin, also below the number of the day", () => {
    const count = report(start, 100);
    expect(totalOf(setTotal(count, 5000))).toBe(5000);
    expect(countOfDay(setTotal(count, 5000))).toBe(100);
    expect(totalOf(report(setTotal(count, 40), 10))).toBe(10);
  });

  it("knows dates", () => {
    const now = new Date("2026-12-31T15:00:00Z");
    expect(today("Asia/Shanghai", now)).toBe("2026-12-31");
    expect(today("Australia/Brisbane", now)).toBe("2027-01-01");
    expect(isDate("2027-02-29")).toBe(false);
    expect(isDate("2028-02-29")).toBe(true);
  });
});

describe("mantra service", () => {
  let store: Store;
  let mantra: ReturnType<typeof mantraService>;
  const zone = "Asia/Shanghai";
  const member = (id: string) =>
    ({ id: `member#${id}`, name: `Name ${id}`, status: "active" }) as Member;

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-12-30T04:00:00Z") });
    store = memoryStore();
    mantra = mantraService(store);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows the counts of all people, without an email", async () => {
    await mantra.report(member("a"), { count: 10, zone });
    vi.advanceTimersByTime(1000);
    const page = await mantra.report(member("b"), { count: 20, zone });
    expect(page).toMatchObject({ total: 30, today: 30, id: "b" });
    expect(page.people.map(({ name }) => name)).toEqual(["Name b", "Name a"]);
    expect(Object.keys(page.people[0])).not.toContain("email");
  });

  it("shows the most recently updated count first, even after a reload", async () => {
    await mantra.report(member("a"), { count: 10, zone });
    vi.advanceTimersByTime(1000);
    await mantra.report(member("b"), { count: 100, zone });
    vi.advanceTimersByTime(1000);
    const page = await mantra.report(member("a"), { count: 5, zone });

    expect(page.people.map(({ id }) => id)).toEqual(["a", "b"]);
    expect((await mantra.overview(member("b"))).people).toEqual(page.people);
    const admin = await mantra.admin("admin-1").list();
    expect(admin.people.map(({ id }) => id)).toEqual(["b", "a"]);
  });

  it("orders imported counts by their latest day, even when imported later", async () => {
    const admin = mantra.admin("admin-1");
    await mantra.report(member("manual"), { count: 21, zone });
    for (const last of ["2026-12-30", "2026-12-29", "2025-11-11"]) {
      vi.advanceTimersByTime(1000);
      await admin.importOld(last, {
        key: last,
        name: last,
        isMember: false,
        total: 84,
        first: "2025-11-01",
        last,
        write: true,
      });
    }
    vi.advanceTimersByTime(1000);
    const guest = await admin.add({ name: "No counts yet" });

    const { people } = await mantra.overview(member("viewer"));
    expect(people.map(({ id }) => id)).toEqual([
      "manual",
      "2026-12-30",
      "2026-12-29",
      "2025-11-11",
      guest.id,
    ]);
  });

  it("moves an automatic count above older reports when the day changes", async () => {
    await mantra.setAuto(member("auto"), { daily: 5, zone });
    vi.advanceTimersByTime(1000);
    await mantra.report(member("manual"), { count: 100, zone });
    const list = async () => (await mantra.overview(member("viewer"))).people;
    expect((await list())[0].id).toBe("manual");

    vi.setSystemTime(new Date("2026-12-31T04:00:00Z"));
    expect(await list()).toMatchObject([
      { id: "auto", today: 5, last: "2026-12-31" },
      { id: "manual", today: 0, last: "2026-12-30" },
    ]);
  });

  it("refuses numbers and dates that are not correct", async () => {
    for (const count of [-1, 1.5, 1_001, "5", null, undefined, NaN]) {
      await expect(mantra.report(member("a"), { count })).rejects.toThrow(
        "count",
      );
    }
    await mantra.report(member("a"), { count: 1_000 });
    for (const until of ["2026-12-29", "2026-13-01", 5]) {
      await expect(
        mantra.setAuto(member("a"), { daily: 1, until, zone }),
      ).rejects.toThrow("date");
    }
  });

  it("adds automatic numbers when nobody opens the page", async () => {
    await mantra.setAuto(member("a"), { daily: 108, zone });
    vi.setSystemTime(new Date("2027-01-02T04:00:00Z"));
    expect((await mantra.overview(member("b"))).total).toBe(4 * 108);
  });

  it("shows who has an automatic number, but not the number", async () => {
    const until = "2026-12-31";
    await mantra.setAuto(member("a"), { daily: 108, until, zone });
    const person = async () => (await mantra.overview(member("b"))).people[0];
    expect((await person()).isAuto).toBe(true);
    expect(await person()).not.toHaveProperty("auto");
    vi.setSystemTime(new Date("2027-01-02T04:00:00Z"));
    expect((await person()).isAuto).toBe(false);
  });

  it("keeps all reports that come at the same time", async () => {
    const people = Array.from({ length: 10 }, (_, i) => member(String(i)));
    await Promise.all(
      people.map((person) => mantra.report(person, { count: 1, zone })),
    );
    await Promise.all([
      mantra.report(member("0"), { count: 5, zone }),
      mantra.setAuto(member("0"), { daily: 7, zone }),
    ]);
    const { total, auto } = await mantra.overview(member("0"));
    expect(auto?.daily).toBe(7);
    expect(total).toBe(9 + 5);
  });

  it("limits the changes of one member", async () => {
    for (let i = 0; i < 30; i++) {
      await mantra.report(member("a"), { count: i, zone });
    }
    await expect(
      mantra.report(member("a"), { count: 1, zone }),
    ).rejects.toThrow("limit");
  });

  it("lets an admin correct a total, and keeps the reason", async () => {
    await mantra.report(member("a"), { count: 10, zone });
    const admin = mantra.admin("admin-1");
    await expect(
      admin.change("a", { total: 500, oldTotal: 10 }),
    ).rejects.toThrow("reason");
    await expect(
      admin.change("a", { total: 500, oldTotal: 9, reason: "x" }),
    ).rejects.toThrow("changed a moment ago");

    const row = await admin.change("a", {
      total: 500,
      oldTotal: 10,
      reason: "Paper list",
    });
    expect(row).toMatchObject({ total: 500, today: 10 });
    expect((await mantra.overview(member("a"))).total).toBe(500);
    expect(await admin.history("a")).toContainEqual(
      expect.objectContaining({
        action: "corrected",
        before: 10,
        after: 500,
        reason: "Paper list",
        admin: "admin-1",
      }),
    );
  });

  it("hides a person, but keeps the numbers", async () => {
    const admin = mantra.admin("admin-1");
    const { id } = await admin.add({ name: "Guest" });
    await admin.change(id, { total: 70, oldTotal: 0, reason: "Paper" });
    await admin.change(id, { hidden: true });
    const page = await mantra.overview(member("a"));
    expect(page.people).toHaveLength(0);
    expect(page.total).toBe(70);
    expect((await admin.list()).people).toHaveLength(1);
  });

  it("follows the name of the member, and forgets it after a delete", async () => {
    const members = memberAdmin(store, "admin-1");
    const { id } = await members.add({ email: "a@example.com", name: "Old" });
    await mantra.report(member(id), { count: 10, zone });
    const people = async () => (await mantra.admin("admin-1").list()).people;

    await members.change(id, { name: "New" });
    expect(await people()).toMatchObject([{ name: "New", total: 10 }]);
    await members.remove(id);
    expect(await people()).toMatchObject([
      { name: "Deleted member", hidden: true, total: 10 },
    ]);
  });
});
