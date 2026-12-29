import { solveChallenge } from "altcha-lib";
import { deriveKey } from "altcha-lib/algorithms/pbkdf2";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { resolveMx, resolve4 } = vi.hoisted(() => ({
  resolveMx: vi.fn(),
  resolve4: vi.fn(),
}));
vi.mock("node:dns/promises", () => ({
  default: { resolveMx, resolve4 },
  resolveMx,
  resolve4,
}));

import {
  canReceiveEmail,
  cleanEmail,
  type LoginMail,
} from "../lib/members/mail";
import { sharedDomain } from "../lib/members/cookie";
import { readInput } from "../lib/members/input";
import { safeNext } from "../lib/members/next";
import { memberService } from "../lib/members/service";
import { memoryStore, type Store } from "../lib/members/store";

const ip = "192.0.2.1";
const visitor = { ip, country: "CN" };
let store: Store;
let mails: LoginMail[];
let members: ReturnType<typeof memberService>;

const solve = async () => {
  const challenge = await members.botCheck();
  const solution = await solveChallenge({ challenge, deriveKey });
  return btoa(JSON.stringify({ challenge, solution }));
};

const send = async (email: string, name?: string, from = ip) =>
  members.sendLogin({ email, name, bot: await solve(), ip: from });

const tokenOf = (mail: LoginMail) =>
  new URL(mail.link).searchParams.get("token");

const register = async (email = "a@example.com") => {
  await send(email, "Test");
  const { token } = await members.loginWithLink(
    tokenOf(mails.at(-1)!),
    visitor,
  );
  return token;
};

const statusOf = async (token: string) =>
  (await members.getSession(token))?.member.status;

describe("members", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2027, 0, 1, 10) });
    resolveMx.mockResolvedValue([{ exchange: "mail.example.com" }]);
    store = memoryStore();
    mails = [];
    members = memberService(
      store,
      async (mail) => void mails.push(mail),
      { url: "https://zh.example.com", language: "zh" },
      5,
    );
  });
  afterEach(() => vi.useRealTimers());

  it("creates a pending member only after the link in the email", async () => {
    await send("New@Example.com ", "Test");
    expect(mails[0].to).toBe("new@example.com");
    expect(await store.find("list", "members")).toHaveLength(0);

    const token = tokenOf(mails[0]);
    const login = await members.loginWithLink(token, visitor);
    expect(login.next).toBe("/guan-yin-mantra");
    expect(await statusOf(login.token)).toBe("pending");
    // One time only
    await expect(members.loginWithLink(token, visitor)).rejects.toThrow("code");
  });

  it("does not say or act on whether an address has an account", async () => {
    const answer = await send("nobody@example.com");
    expect(answer.request).toBeTruthy();
    expect(mails).toHaveLength(0);
    await expect(
      members.loginWithCode(answer.request, "123456", visitor),
    ).rejects.toThrow("code");
  });

  it("accepts the code only with the request of the same browser", async () => {
    const { request } = await send("a@example.com", "Test");
    const { code } = mails[0];
    await expect(members.loginWithCode("other", code, visitor)).rejects.toThrow(
      "code",
    );
    const login = await members.loginWithCode(request, ` ${code}`, visitor);
    expect(await statusOf(login.token)).toBe("pending");
  });

  it("stops after five wrong codes", async () => {
    const { request } = await send("a@example.com", "Test");
    const { code } = mails[0];
    const wrong = code === "000000" ? "000001" : "000000";
    for (let i = 0; i < 5; i++) {
      await expect(
        members.loginWithCode(request, wrong, visitor),
      ).rejects.toThrow("code");
    }
    await expect(members.loginWithCode(request, code, visitor)).rejects.toThrow(
      "limit",
    );
  });

  it("refuses a link after 15 minutes", async () => {
    await send("a@example.com", "Test");
    vi.setSystemTime(Date.now() + 16 * 60_000);
    await expect(
      members.loginWithLink(tokenOf(mails[0]), visitor),
    ).rejects.toThrow("code");
  });

  it("uses each bot check one time, and only its own", async () => {
    const bot = await solve();
    await members.sendLogin({ email: "a@example.com", bot, ip });
    await expect(
      members.sendLogin({ email: "a@example.com", bot, ip }),
    ).rejects.toThrow("bot");

    const foreign = memberService(
      memoryStore(),
      async () => {},
      { url: "", language: "zh" },
      5,
    );
    const challenge = await foreign.botCheck();
    const solution = await solveChallenge({ challenge, deriveKey });
    for (const bad of [
      undefined,
      "x",
      btoa("null"),
      btoa(JSON.stringify({ challenge, solution })),
    ]) {
      await expect(
        members.sendLogin({ email: "a@example.com", bot: bad, ip }),
      ).rejects.toThrow("bot");
    }
  });

  it("limits the emails to one address", async () => {
    for (let i = 0; i < 3; i++) await send("a@example.com", "Test", `ip ${i}`);
    await expect(send("a@example.com", "Test", "ip 4")).rejects.toThrow(
      "limit",
    );
    expect(mails).toHaveLength(3);
  });

  it("logs a disabled member out at once and refuses a new login", async () => {
    const token = await register();
    const { member } = (await members.getSession(token))!;
    await store.change(member.id, { status: "disabled" });
    expect(await members.getSession(token)).toBeNull();

    await send("a@example.com");
    await expect(
      members.loginWithLink(tokenOf(mails.at(-1)!), visitor),
    ).rejects.toThrow("disabled");
    const log = await store.find("list", "activity");
    expect(log).toContainEqual(
      expect.objectContaining({ action: "login-refused", ...visitor }),
    );
  });

  it("sets a password soon after a login by email", async () => {
    const token = await register();
    await send("a@example.com");
    const other = await members.loginWithLink(tokenOf(mails.at(-1)!), visitor);
    await expect(members.setPassword(token, "short", visitor)).rejects.toThrow(
      "password",
    );
    await members.setPassword(token, "correct horse", visitor);
    expect(await members.getSession(token)).not.toBeNull();
    expect(await members.getSession(other.token)).toBeNull();

    const login = async (password: string) =>
      members.loginWithPassword({
        email: "a@example.com",
        password,
        bot: await solve(),
        visitor,
      });
    await expect(login("wrong horse")).rejects.toThrow("wrong");
    const session = await login("correct horse");
    // A login with the old password is not enough to change it
    await expect(
      members.setPassword(session.token, "another horse", visitor),
    ).rejects.toThrow("again");
  });

  it("never accepts a password for a member without one", async () => {
    await register();
    for (const password of ["", "undefined"]) {
      await expect(
        members.loginWithPassword({
          email: "a@example.com",
          password,
          bot: await solve(),
          visitor,
        }),
      ).rejects.toThrow("wrong");
    }
  });

  it("logs out", async () => {
    const token = await register();
    await members.logout(token);
    expect(await members.getSession(token)).toBeNull();
  });
});

describe("member input", () => {
  it("accepts only real addresses", () => {
    expect(cleanEmail(" 123456@QQ.com ")).toBe("123456@qq.com");
    for (const bad of ["a", "a@b", "a@b.com, c@d.com", "<a@b.com>", 5, null]) {
      expect(cleanEmail(bad)).toBeNull();
    }
  });

  it("refuses temporary addresses and domains without email", async () => {
    resolveMx.mockResolvedValue([{ exchange: "mx" }]);
    expect(await canReceiveEmail("a@163.com")).toBe(true);
    expect(await canReceiveEmail("a@mailinator.com")).toBe(false);
    resolveMx.mockResolvedValue([{ exchange: "" }]);
    expect(await canReceiveEmail("a@example.org")).toBe(false);
    resolveMx.mockRejectedValue({ code: "ENOTFOUND" });
    resolve4.mockRejectedValue({ code: "ENOTFOUND" });
    expect(await canReceiveEmail("a@example.org")).toBe(false);
    resolveMx.mockRejectedValue({ code: "ETIMEOUT" });
    expect(await canReceiveEmail("a@example.org")).toBe(true);
  });

  it("opens only pages of this site after the login", () => {
    expect(safeNext("/account")).toBe("/account");
    for (const bad of ["//evil.com", "https://evil.com", "/\\evil.com", ""]) {
      expect(safeNext(bad)).toBe("/guan-yin-mantra");
    }
  });
});

describe("members of two sites", () => {
  it("shares the login between the domains of the temple only", () => {
    expect(sharedDomain("https://gcdr.org.au")).toBe("gcdr.org.au");
    expect(sharedDomain("https://cn.gcdr.org.au")).toBe("gcdr.org.au");
    expect(sharedDomain("https://notgcdr.org.au")).toBeUndefined();
    expect(sharedDomain("https://x.cloudfront.net")).toBeUndefined();
    expect(sharedDomain(undefined)).toBeUndefined();
  });

  it("uses one account and the language of the site", async () => {
    resolveMx.mockResolvedValue([{ exchange: "mail.example.com" }]);
    store = memoryStore();
    mails = [];
    const on = (language: "en" | "zh") =>
      memberService(
        store,
        async (mail) => void mails.push(mail),
        { url: `https://${language}.example.com`, language },
        5,
      );
    members = on("en");
    const token = await register();
    expect(mails[0].language).toBe("en");

    members = on("zh");
    expect(await members.getSession(token)).toMatchObject({
      member: { email: "a@example.com", language: "en" },
    });
    await register();
    expect(mails[1].language).toBe("zh");
    expect(await store.find("list", "members")).toHaveLength(1);
  });
});

describe("input of the member forms", () => {
  const read = (body: string) =>
    readInput(new Request("https://example.com", { method: "POST", body }));

  it("reads short JSON objects only", async () => {
    expect(await read('{"email":"a@example.com"}')).toEqual({
      email: "a@example.com",
    });
    for (const bad of ["", "{", "null", '"text"']) {
      expect(await read(bad)).toBeNull();
    }
    expect(await read(JSON.stringify({ name: "a".repeat(10_000) }))).toBeNull();
  });

  it("accepts usual email addresses only", () => {
    expect(cleanEmail(" A.b+c@Mail.example.com ")).toBe(
      "a.b+c@mail.example.com",
    );
    expect(cleanEmail("12345678@qq.com")).toBe("12345678@qq.com");
    const bad = [
      undefined,
      ["a@example.com"],
      "a",
      "a@example",
      "a@b@example.com",
      "<b>@example.com",
      "a\u0000@example.com",
      "a\u200b@example.com",
      "a@example.com\nBcc: b@example.com",
      `${"a".repeat(65)}@example.com`,
      `a@${"b.".repeat(130)}com`,
    ];
    for (const value of bad) expect(cleanEmail(value)).toBeNull();
  });
});
