import { beforeEach, describe, expect, it } from "vitest";
import { memberAdmin } from "../lib/members/admin";
import { memoryStore, type Store } from "../lib/members/store";

let store: Store;
let admin: ReturnType<typeof memberAdmin>;

describe("member admin", () => {
  beforeEach(() => {
    store = memoryStore();
    admin = memberAdmin(store, "admin-1");
  });

  it("adds an active member one time for each address", async () => {
    const member = await admin.add({ email: "A@example.com", name: " A  B " });
    expect(member).toMatchObject({
      email: "a@example.com",
      name: "A B",
      status: "active",
    });
    await expect(
      admin.add({ email: "a@example.com", name: "C" }),
    ).rejects.toThrow("exists already");
    expect(await admin.list()).toHaveLength(1);
  });

  it("never shows the password hash", async () => {
    const { id } = await admin.add({ email: "a@example.com", name: "A" });
    await store.change(`member#${id}`, { passwordHash: "secret" });
    const [row] = await admin.list();
    expect(row.hasPassword).toBe(true);
    expect(JSON.stringify(row)).not.toContain("secret");
  });

  it("ends the sessions of a member that it disables", async () => {
    const { id } = await admin.add({ email: "a@example.com", name: "A" });
    await store.create({
      id: "session#x",
      memberId: `member#${id}`,
      sort: "1",
    });
    await admin.change(id, { status: "disabled" });
    expect(await store.get("session#x")).toBeUndefined();
    expect(await admin.activity(id)).toContainEqual(
      expect.objectContaining({ action: "status-disabled", admin: "admin-1" }),
    );
  });

  it("refuses values that do not exist", async () => {
    const { id } = await admin.add({ email: "a@example.com", name: "A" });
    await expect(admin.change(id, { status: "admin" })).rejects.toThrow();
    await expect(admin.change(id, { name: "<b>" })).rejects.toThrow();
    await expect(admin.change("other", { name: "B" })).rejects.toThrow();
  });

  it("deletes the account and its address", async () => {
    const { id } = await admin.add({ email: "a@example.com", name: "A" });
    await admin.remove(id);
    expect(await admin.list()).toHaveLength(0);
    await admin.add({ email: "a@example.com", name: "A" });
    expect((await admin.activity(id)).map((row) => row.action)).toContain(
      "deleted",
    );
  });
});
