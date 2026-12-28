import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LoginMail } from "../lib/members/mail";
import { mailer } from "../lib/members/mailer";
import { memoryStore, type Store } from "../lib/members/store";

const mail: LoginMail = {
  to: "a@example.com",
  link: "https://example.com",
  code: "123456",
  language: "en",
};
let store: Store;
let sent: string[];

const provider = (name: string, perDay: number, perMonth = 100) => ({
  name,
  perDay,
  perMonth,
  send: vi.fn(async () => void sent.push(name)),
});

describe("mailer", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2027, 0, 1, 10) });
    vi.spyOn(console, "error").mockImplementation(() => {});
    store = memoryStore();
    sent = [];
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("uses the second provider at the limit of the day, then stops", async () => {
    const send = mailer(store, [provider("one", 2), provider("two", 1)]);
    for (let i = 0; i < 3; i++) await send(mail);
    expect(sent).toEqual(["one", "one", "two"]);
    await expect(send(mail)).rejects.toThrow("busy");

    vi.setSystemTime(Date.UTC(2027, 0, 2, 10));
    await send(mail);
    expect(sent.at(-1)).toBe("one");
  });

  it("uses the second provider at the limit of the month", async () => {
    const send = mailer(store, [provider("one", 9, 1), provider("two", 9)]);
    await send(mail);
    vi.setSystemTime(Date.UTC(2027, 0, 20));
    await send(mail);
    vi.setSystemTime(Date.UTC(2027, 1, 1));
    await send(mail);
    expect(sent).toEqual(["one", "two", "one"]);
  });

  it("uses the second provider when the first one fails", async () => {
    const one = provider("one", 9);
    one.send.mockRejectedValue(new Error("Resend answered 500"));
    await mailer(store, [one, provider("two", 9)])(mail);
    expect(sent).toEqual(["two"]);
    await expect(mailer(store, [one])(mail)).rejects.toThrow("500");
  });
});
