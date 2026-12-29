import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memberAdmin } from "../lib/members/admin";
import { importOldSite, type ImportInput } from "../lib/members/import";
import { mantraService } from "../lib/members/mantra-service";
import type { Member } from "../lib/members/service";
import { memoryStore, type Store } from "../lib/members/store";

let store: Store;

const data = (): ImportInput => ({
  members: [
    { email: "ann@example.com", name: "Ann", status: "active" },
    { email: "ben@example.com", name: "ben@example.com", status: "pending" },
    { email: "cat1@example.com", name: "Cat", status: "active" },
    { email: "cat2@example.com", name: "Cat", status: "active" },
  ],
  counters: [
    {
      name: "Ann",
      total: 1000,
      first: "2026-01-05 10:00:00",
      last: "2027-01-10",
      daily: 100,
    },
    { name: "Cat", total: 50, first: "2026-02-01 08:00:00" },
  ],
  isLast: false,
  write: true,
});
const run = (change: Partial<ImportInput> = {}) =>
  importOldSite(store, { ...data(), ...change }, "admin-1");
const people = async () => (await mantra().admin("admin-1").list()).people;
const mantra = () => mantraService(store);
const person = async (name: string) =>
  (await people()).find((row) => row.name === name)!;
const memberOf = async (email: string) => {
  const address = await store.get(`email#${email}`);
  return (await store.get(String(address!.memberId))) as Member;
};

describe("import of the old site", () => {
  beforeEach(() => {
    // 10 January, 20:00 at the temple
    vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2027, 0, 10, 10) });
    store = memoryStore();
  });
  afterEach(() => vi.useRealTimers());

  it("shows the result without writing", async () => {
    const result = await run({ write: false });
    expect(result.members).toEqual({ added: 4, approved: 0, same: 0 });
    expect(result.counters).toMatchObject({ added: 2, total: 1050 });
    expect(await store.find("list", "members")).toHaveLength(0);
    expect(await people()).toHaveLength(0);
  });

  it("adds members and numbers, and changes nothing the second time", async () => {
    await run();
    expect(await person("Ann")).toMatchObject({
      total: 1000,
      since: "2026-01-05",
      isMember: true,
      auto: undefined,
    });
    // An email address is not a name for others to see
    expect((await memberOf("ben@example.com")).name).toBe("ben");

    const second = await run();
    expect(second.members).toEqual({ added: 0, approved: 0, same: 4 });
    expect(second.counters).toMatchObject({ added: 0, changed: 0, same: 2 });
    expect(await store.find("list", "members")).toHaveLength(4);
    expect(await people()).toHaveLength(2);
  });

  it("does not guess between two members with one name", async () => {
    const result = await run();
    expect(result.problems).toHaveLength(1);
    expect(await person("Cat")).toMatchObject({ total: 50, isMember: false });
  });

  it("connects a counter without an account to a member", async () => {
    await run();
    const cat = await memberOf("cat2@example.com");
    const memberId = cat.id.replace("member#", "");
    const { id } = await person("Cat");
    await mantra().report(cat, { count: 7, zone: "Australia/Brisbane" });
    const admin = mantra().admin("admin-1");
    await admin.change(id, { memberId });

    const cats = (await people()).filter(({ name }) => name === "Cat");
    expect(cats).toHaveLength(1);
    expect(cats[0]).toMatchObject({
      id: memberId,
      total: 57,
      since: "2026-02-01",
      isMember: true,
    });
    const actions = (await admin.history(memberId)).map((row) => row.action);
    expect(actions.sort()).toEqual(["connected", "imported", "report"]);

    // The next import finds the member, and does not add the numbers again
    const later = data();
    later.counters[1].total = 60;
    const result = await run(later);
    expect(result.counters).toMatchObject({ added: 0, changed: 1 });
    expect(result.problems).toHaveLength(0);
    expect((await person("Cat")).total).toBe(67);

    await expect(admin.change(memberId, { memberId })).rejects.toThrow(
      "account already",
    );
  });

  it("does not add the numbers two times when connecting starts again", async () => {
    await run();
    const { id } = await person("Cat");
    const cat = await memberOf("cat1@example.com");
    const memberId = cat.id.replace("member#", "");
    const admin = mantra().admin("admin-1");
    await expect(admin.change(id, { memberId: "nobody" })).rejects.toThrow(
      "does not exist",
    );

    const take = store.take;
    store.take = () => Promise.reject(new Error("No connection"));
    await expect(admin.change(id, { memberId })).rejects.toThrow();
    store.take = take;
    expect((await admin.change(id, { memberId })).total).toBe(50);
    expect((await people()).filter(({ name }) => name === "Cat")).toHaveLength(
      1,
    );
  });

  it("replaces the old total and keeps the numbers of the new site", async () => {
    await run();
    const ann = await memberOf("ann@example.com");
    await mantra().report(ann, { count: 7, zone: "Australia/Brisbane" });
    const later = data();
    later.counters[0].total = 1300;
    const result = await run(later);
    expect(result.counters).toMatchObject({ added: 0, changed: 1, same: 1 });
    expect((await person("Ann")).total).toBe(1307);
  });

  it("starts the automatic number once, after the last day of the old site", async () => {
    const first = await run({ isLast: true });
    expect(first.counters.automatic).toBe(1);
    expect((await run({ isLast: true })).counters.automatic).toBe(0);
    // The old site has the number of 10 January already
    expect((await person("Ann")).total).toBe(1000);
    vi.setSystemTime(Date.UTC(2027, 0, 12, 10));
    expect((await person("Ann")).total).toBe(1200);
  });

  it("keeps the account of a person who registered on the new site", async () => {
    const added = await memberAdmin(store, "admin-1").add({
      email: "ann@example.com",
      name: "Ann Lee",
    });
    await store.change(`member#${added.id}`, { status: "pending" });
    const result = await run();
    expect(result.members).toEqual({ added: 3, approved: 1, same: 0 });
    expect(await memberOf("ann@example.com")).toMatchObject({
      name: "Ann Lee",
      status: "active",
    });
    expect((await person("Ann")).isMember).toBe(true);

    // An admin blocked the person: the import does not change that
    await memberAdmin(store, "admin-1").change(added.id, {
      status: "disabled",
    });
    await run();
    expect((await memberOf("ann@example.com")).status).toBe("disabled");
  });

  it("refuses other data, and names the rows that are not correct", async () => {
    await expect(importOldSite(store, null, "admin-1")).rejects.toThrow();
    const result = await run({
      members: [{ email: "x", name: "X", status: "active" }],
      counters: [{ name: "Y", total: -1, first: "2026-01-01" }],
    });
    expect(result.problems).toHaveLength(2);
    expect(await store.find("list", "members")).toHaveLength(0);
  });
});
