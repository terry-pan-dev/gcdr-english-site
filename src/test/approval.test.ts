import { solveChallenge } from "altcha-lib";
import { deriveKey } from "altcha-lib/algorithms/pbkdf2";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memberAdmin } from "../lib/members/admin";
import {
  isAdvertisement,
  notifyReviewer,
  reviewReasons,
  setReviewer,
} from "../lib/members/approval";
import type { LoginMail, Mail } from "../lib/members/mail";
import { memberService } from "../lib/members/service";
import { memoryStore, type Store } from "../lib/members/store";

vi.mock("node:dns/promises", () => {
  const resolveMx = async () => [{ exchange: "mail.example.com" }];
  return { default: { resolveMx }, resolveMx, resolve4: resolveMx };
});

const HOUR = 3_600_000;
const sites = { en: "https://en.example.com", zh: "https://zh.example.com" };
let store: Store;

const join = (email: string, ip: string, name = "王小明") =>
  reviewReasons(store, { email, name, ip });

/** Adds members from different addresses, not more than 10 in one hour. */
const joinSlowly = async (count: number, email: (i: number) => string) => {
  const all: string[] = [];
  for (let i = 0; i < count; i++) {
    if (i % 10 === 0) vi.setSystemTime(Date.now() + HOUR);
    all.push(...(await join(email(i), `192.0.2.${i}`)));
  }
  return all;
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2027, 0, 1) });
  vi.spyOn(console, "error").mockImplementation(() => {});
  store = memoryStore();
});
afterEach(() => vi.useRealTimers());

describe("automatic approval", () => {
  it("approves addresses with only digits", async () => {
    expect(await joinSlowly(20, (i) => `${812345670 + i}@qq.com`)).toEqual([]);
    expect(await joinSlowly(20, (i) => `1380013800${i}@163.com`)).toEqual([]);
  });

  it("accepts usual names and stops advertisements", () => {
    for (const name of [
      "王小明",
      "釋恆實",
      "蓮花居士",
      "Loan Nguyen",
      "Mary-Anne O'Neil",
      "J. R. Smith",
      "Dharma 88",
      "果明2024",
    ]) {
      expect(isAdvertisement(name), name).toBe(false);
    }
    for (const name of [
      "加微信 abc123",
      "代开发票",
      "www.example.org",
      "example.com点击",
      "https://x.y",
      "Best Casino",
      "联系13800138000",
      "１３８００１３８０００",
    ]) {
      expect(isAdvertisement(name), name).toBe(true);
    }
  });

  it("stops many members from one network address", async () => {
    for (let i = 0; i < 5; i++) {
      expect(await join(`a${i}@qq.com`, "192.0.2.1")).toEqual([]);
    }
    expect(await join("a6@qq.com", "192.0.2.1")).toEqual(["ip"]);
    expect(await join("a7@qq.com", "192.0.2.2")).toEqual([]);
  });

  it("stops many members from one unusual domain and its subdomains", async () => {
    const reasons = await joinSlowly(6, (i) => `a@m${i}.example.com.au`);
    expect(reasons).toEqual(["domain"]);
  });

  it("stops an attack from many network addresses", async () => {
    const reasons = [];
    for (let i = 0; i < 12; i++) {
      reasons.push(await join(`${i}@qq.com`, `192.0.2.${i}`));
    }
    expect(reasons.slice(0, 10).flat()).toEqual([]);
    expect(reasons.slice(10)).toEqual([["rush"], ["rush"]]);

    vi.setSystemTime(Date.now() + HOUR);
    expect(await join("late@qq.com", "192.0.2.99")).toEqual([]);
  });
});

describe("registrations during an attack", () => {
  let mails: LoginMail[];
  let members: ReturnType<typeof memberService>;
  const notifyAdmin = vi.fn(async () => {});

  const send = async (email: string, ip: string, name?: string) => {
    const challenge = await members.botCheck();
    const solution = await solveChallenge({ challenge, deriveKey });
    const bot = btoa(JSON.stringify({ challenge, solution }));
    await members.sendLogin({ email, name, bot, ip });
  };
  const confirm = (ip: string) =>
    members.loginWithLink(
      new URL(mails.at(-1)!.link).searchParams.get("token"),
      { ip },
    );

  beforeEach(() => {
    mails = [];
    notifyAdmin.mockClear();
    members = memberService(
      store,
      async (mail) => void mails.push(mail),
      { url: sites.zh, language: "zh" },
      2,
      notifyAdmin,
    );
  });

  it("keeps the login emails when registrations have none left", async () => {
    await send("old@qq.com", "ip", "Old");
    await confirm("ip");

    for (let i = 1; i < 40; i++) await send(`${i}@qq.com`, `ip ${i}`, "New");
    expect(mails).toHaveLength(40);
    await expect(send("41@qq.com", "ip 41", "New")).rejects.toThrow("full");
    // The answer must not show that this address has an account
    await expect(send("old@qq.com", "ip 42", "Old")).rejects.toThrow("full");

    await send("old@qq.com", "ip 43");
    expect(mails.at(-1)!.to).toBe("old@qq.com");
  });

  it("makes the bot check harder", async () => {
    const rounds = async () => {
      const challenge = await members.botCheck();
      const solution = await solveChallenge({ challenge, deriveKey });
      return Number(solution!.counter);
    };
    expect(await rounds()).toBeLessThan(4);
    for (let i = 0; i < 16; i++) await send(`${i}@qq.com`, `ip ${i}`, "New");
    expect(await rounds()).toBeGreaterThanOrEqual(6);
  });

  it("keeps the reason and tells the admin only about waiting members", async () => {
    await send("1@qq.com", "ip 1", "王小明");
    await confirm("ip 1");
    expect(notifyAdmin).not.toHaveBeenCalled();

    await send("2@qq.com", "ip 2", "加微信 abc");
    const { token } = await confirm("ip 2");
    expect(notifyAdmin).toHaveBeenCalledOnce();
    expect((await members.getSession(token))!.member).toMatchObject({
      status: "pending",
      review: ["name"],
    });
  });
});

describe("emails about waiting members", () => {
  let mails: Mail[];
  const sendMail = vi.fn();
  const notify = () => notifyReviewer(store, sendMail, "https://dash.example");
  const admin = () => memberAdmin(store, "admin-1", { sendMail, sites });

  const addWaiting = (id: string, language: "en" | "zh") =>
    store.create({
      id: `member#${id}`,
      list: "members",
      sort: "1",
      email: `${id}@qq.com`,
      name: id,
      status: "pending",
      review: ["rush"],
      language,
    });

  beforeEach(async () => {
    mails = [];
    sendMail.mockReset().mockImplementation(async (mail) => {
      mails.push(mail);
    });
    await setReviewer(store, { id: "boss", email: "boss@example.com" });
  });

  it("sends one email, and the next one after an admin worked", async () => {
    await notify();
    await notify();
    expect(mails.map((mail) => mail.to)).toEqual(["boss@example.com"]);

    await addWaiting("a", "zh");
    await admin().change("a", { status: "disabled" });
    await notify();
    expect(mails).toHaveLength(2);
  });

  it("sends nothing without a selected admin, and tries again after a fault", async () => {
    await setReviewer(store);
    await notify();
    expect(sendMail).not.toHaveBeenCalled();

    await setReviewer(store, { id: "boss", email: "boss@example.com" });
    sendMail.mockRejectedValueOnce(new Error("down"));
    await notify();
    await notify();
    expect(mails).toHaveLength(1);
  });

  it("tells the member about the approval in the correct language", async () => {
    await addWaiting("a", "zh");
    await addWaiting("b", "en");
    expect((await admin().list())[0].review).toEqual(["rush"]);

    const row = await admin().change("a", { status: "active" });
    expect(row).toMatchObject({ status: "active", isTold: true });
    expect(row.review).toBeUndefined();
    expect(mails[0].to).toBe("a@qq.com");
    expect(mails[0].text).toContain("https://zh.example.com/login");

    sendMail.mockRejectedValueOnce(new Error("down"));
    expect(await admin().change("b", { status: "active" })).toMatchObject({
      status: "active",
      isTold: false,
    });
  });

  it("sends no approval email when an admin enables a disabled member", async () => {
    await addWaiting("a", "zh");
    await admin().change("a", { status: "disabled" });
    await admin().change("a", { status: "active" });
    expect(mails).toHaveLength(0);
  });
});
