import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Directory, DirectoryUser } from "../lib/admins/directory";
import {
  acceptAdmin,
  adminService,
  initialPassword,
} from "../lib/admins/service";
import { getReviewer } from "../lib/members/approval";
import type { Mail } from "../lib/members/mail";
import { AdminProblem } from "../lib/members/problem";
import { memoryStore, type Store } from "../lib/members/store";

let users: (DirectoryUser & { password?: string })[];
let store: Store;
let mails: Mail[];
const sendMail = vi.fn();

const directory: Directory = {
  list: async () => structuredClone(users),
  create: async (email, password) => {
    if (users.some((user) => user.email === email)) {
      throw new AdminProblem("An account with this email exists already.");
    }
    const user = {
      id: `id-${email}`,
      email,
      enabled: true,
      hasInitialPassword: true,
      createdAt: new Date().toISOString(),
      password,
    };
    users.push(user);
    return user;
  },
  resetPassword: async (id, password) => {
    const user = users.find((entry) => entry.id === id)!;
    Object.assign(user, { password, hasInitialPassword: true });
  },
  remove: async (id) => {
    users = users.filter((user) => user.id !== id);
  },
};

const serviceOf = (adminId: string) =>
  adminService({
    directory,
    store,
    sendMail,
    loginUrl: "https://example.com/admin/login",
    adminId,
    canReceive: async (email) => !email.endsWith("@nowhere.example"),
  });

const statusOf = async (email: string) =>
  (await serviceOf("boss").list()).find((row) => row.email === email)?.status;

const NEW = "new@example.com";

describe("admin invitations", () => {
  it("selects one active admin for the emails about waiting members", async () => {
    const service = serviceOf("boss");
    const { id } = await service.invite({ email: NEW });
    await expect(service.selectReviewer(id)).rejects.toThrow("setup");

    users.find((user) => user.id === id)!.hasInitialPassword = false;
    await acceptAdmin(store, id);
    await service.selectReviewer("boss");
    await service.selectReviewer(id);
    const reviewers = async () =>
      (await service.list()).filter((row) => row.isReviewer);
    expect((await reviewers()).map((row) => row.email)).toEqual([NEW]);

    // A removed admin gets no more emails
    await service.remove(id);
    expect(await getReviewer(store)).toBeUndefined();
  });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2027, 0, 1) });
    vi.spyOn(console, "error").mockImplementation(() => {});
    store = memoryStore();
    mails = [];
    sendMail.mockReset().mockImplementation(async (mail) => {
      mails.push(mail);
    });
    users = [
      {
        id: "boss",
        email: "boss@example.com",
        enabled: true,
        hasInitialPassword: false,
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ];
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("makes initial passwords that follow the rules of Cognito", () => {
    for (let i = 0; i < 200; i++) {
      expect(initialPassword()).toMatch(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[\w]{4}(-\w{4}){3}$/,
      );
    }
  });

  it("sends the password and the link, and shows who invited", async () => {
    const row = await serviceOf("boss").invite({ email: " New@Example.com " });
    expect(row).toMatchObject({
      email: NEW,
      status: "invited",
      invitedBy: "boss@example.com",
    });
    expect(JSON.stringify(row)).not.toContain(users[1].password);
    expect(mails).toHaveLength(1);
    expect(mails[0].to).toBe(NEW);
    for (const part of [mails[0].text, mails[0].html]) {
      expect(part).toContain(users[1].password);
      expect(part).toContain("https://example.com/admin/login");
    }
  });

  it("follows the setup: invited, no 2FA, active", async () => {
    const { id } = await serviceOf("boss").invite({ email: NEW });
    users[1].hasInitialPassword = false;
    expect(await statusOf(NEW)).toBe("no-2fa");
    expect(await acceptAdmin(store, id)).toBe(true);
    expect(await statusOf(NEW)).toBe("active");
  });

  it("expires after 24 hours, until someone sends it again", async () => {
    const { id } = await serviceOf("boss").invite({ email: NEW });
    const oldPassword = users[1].password!;
    vi.setSystemTime(Date.UTC(2027, 0, 2, 0, 1));
    expect(await statusOf(NEW)).toBe("expired");
    await serviceOf("boss").resend(id);
    expect(await statusOf(NEW)).toBe("invited");
    expect(users[1].password).not.toBe(oldPassword);
    expect(mails[1].text).toContain(users[1].password);
  });

  it("cancels an invitation, and then permits a new one", async () => {
    const { id } = await serviceOf("boss").invite({ email: NEW });
    await serviceOf("boss").remove(id);
    expect(users).toHaveLength(1);
    await serviceOf("boss").invite({ email: "other@example.com" });
    expect(await statusOf("other@example.com")).toBe("invited");
    await expect(serviceOf("boss").resend("boss")).rejects.toThrow("completed");
  });

  it("removes an active admin and stops the token at once", async () => {
    const { id } = await serviceOf("boss").invite({ email: NEW });
    users[1].hasInitialPassword = false;
    await acceptAdmin(store, id);
    await serviceOf("boss").remove(id);
    expect(users).toHaveLength(1);
    expect(await acceptAdmin(store, id)).toBe(false);
    expect(await acceptAdmin(store, "boss")).toBe(true);
  });

  it("never removes the own account", async () => {
    await expect(serviceOf("boss").remove("boss")).rejects.toThrow("your own");
    expect(users).toHaveLength(1);
  });

  it("keeps the access when Cognito does not delete the account", async () => {
    const { id } = await serviceOf("boss").invite({ email: NEW });
    vi.spyOn(directory, "remove").mockRejectedValueOnce(new Error("down"));
    await expect(serviceOf("boss").remove(id)).rejects.toThrow("down");
    expect(await acceptAdmin(store, id)).toBe(true);
    expect((await store.get(`admin#${id}`))?.invitedBy).toBe(
      "boss@example.com",
    );
  });

  it("keeps no account when the email fails", async () => {
    sendMail.mockRejectedValue(new Error("Resend answered 500"));
    await expect(serviceOf("boss").invite({ email: NEW })).rejects.toThrow(
      "not sent",
    );
    expect(users).toHaveLength(1);
    expect(await store.get(`admin#id-${NEW}`)).toBeUndefined();
  });

  it("refuses bad addresses and people who are admins already", async () => {
    const { invite } = serviceOf("boss");
    await expect(invite({ email: "x" })).rejects.toThrow("not an email");
    await expect(invite({ email: "a@nowhere.example" })).rejects.toThrow(
      "cannot receive",
    );
    await expect(invite({ email: "boss@example.com" })).rejects.toThrow(
      "exists already",
    );
    expect(mails).toHaveLength(0);
  });

  it("refuses an admin who lost the access", async () => {
    await expect(serviceOf("removed").invite({ email: NEW })).rejects.toThrow(
      "no admin access",
    );
    users[0].enabled = false;
    await expect(serviceOf("boss").invite({ email: NEW })).rejects.toThrow(
      "no admin access",
    );
    expect(users).toHaveLength(1);
  });
});
