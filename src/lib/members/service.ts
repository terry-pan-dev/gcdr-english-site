// Registration and login of members, shared by the English and Chinese sites. Dashboard users are
// not here: they are in Cognito, so a member can never become an admin.
import { createHash, randomBytes, randomInt, randomUUID } from "node:crypto";
import { createChallenge, verifySolution } from "altcha-lib";
import { deriveKey } from "altcha-lib/algorithms/pbkdf2";
import {
  countEvent,
  hasRegistrationMail,
  isBusyHour,
  reviewReasons,
  type ReviewReason,
} from "./approval";
import {
  canReceiveEmail,
  cleanEmail,
  type Language,
  type LoginMail,
  type SendMail,
} from "./mail";
import { safeNext } from "./next";
import { hashPassword, isPassword } from "./password";
import { seconds, type Item, type Store } from "./store";

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const LOGIN_TIME = 15 * MINUTE;
export const SESSION_TIME = 30 * DAY;
export const ACTIVITY_TIME = 90 * DAY;

const CODE_TRIES = 5;
const EMAILS_PER_ADDRESS = 3; // each hour
const EMAILS_PER_VISITOR = 10; // each hour
const PASSWORD_TRIES = 5; // each hour, for one member and one visitor
const PASSWORD_TRIES_PER_VISITOR = 20; // each hour
const PASSWORD_TRIES_PER_MEMBER = 50; // each day, from all visitors

export const MIN_PASSWORD = 10;
const MAX_PASSWORD = 200;

/** Where a request comes from. The country is a code, for example "CN". */
export interface Visitor {
  ip: string;
  country?: string;
}

/** pending: waits for an admin (approval.ts). disabled: an admin closed the account. */
export type MemberStatus = "pending" | "active" | "disabled";

export interface Member extends Item {
  email: string;
  name: string;
  status: MemberStatus;
  /** The site where the member registered. None if an admin added them. */
  language?: Language;
  passwordHash?: string;
  /** Why the member had to wait for an admin. */
  review?: ReviewReason[];
  createdAt: string;
  lastLoginAt?: string;
}

/** The site that a visitor uses. Both sites have the same members. */
export interface Site {
  url: string;
  language: Language;
}

export interface Session extends Item {
  memberId: string;
  /** How the member logged in. */
  method: "email" | "password";
  createdAt: number;
}

export type MemberError =
  | "bot" // the bot check failed or was used before
  | "email" // not an email address
  | "mailbox" // a temporary address, or a domain without email
  | "name"
  | "limit" // too many tries
  | "busy" // the daily number of emails is used up
  | "full" // the number of emails for registrations is used up
  | "code" // wrong or old code or link
  | "wrong" // wrong email or password
  | "disabled"
  | "password" // too short or too long
  | "count" // not a permitted number
  | "date" // not a date, or a date in the past
  | "approval" // the member is not logged in, or waits for an admin
  | "again"; // a new login by email is necessary first

/** An error that the page explains to the visitor. */
export class MemberProblem extends Error {
  constructor(public code: MemberError) {
    super(code);
  }
}

/** The name in its usual form, or null when it is not a usable name. */
export function cleanName(value: unknown): string | null {
  const name = String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
  return name && name.length <= 40 && !/[\p{Cc}\p{Cf}<>]/u.test(name)
    ? name
    : null;
}

const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const secret = () => randomBytes(32).toString("base64url");

// About 1 to 5 seconds of work for the browser, and more on an old phone
const BOT_WORK = 2_000;
// During a sudden increase of registrations, each browser must work more
const BUSY_FACTOR = 3;

export function memberService(
  store: Store,
  sendMail: SendMail<LoginMail>,
  site: Site,
  botWork = BOT_WORK,
  /** Tells an admin that a new member waits. Must not throw. */
  notifyAdmin: () => Promise<void> = async () => {},
) {
  // The key that signs the bot checks. The first request makes it.
  let botKey: string | undefined;
  const getBotKey = async () => {
    if (!botKey) {
      await store.create({ id: "config#bot-key", value: secret() });
      const saved = await store.get("config#bot-key");
      botKey = String(saved!.value);
    }
    return botKey;
  };

  const limit = async (name: string, max: number, period: number) => {
    if ((await countEvent(store, name, period)) > max) {
      throw new MemberProblem("limit");
    }
  };

  const log = (
    memberId: string,
    action: string,
    { ip, country }: Visitor,
    detail?: string,
  ) =>
    store.create({
      id: `activity#${randomUUID()}`,
      list: "activity",
      sort: new Date().toISOString(),
      memberId,
      action,
      ip,
      ...(country && { country }),
      ...(detail && { detail }),
      expiresAt: seconds() + ACTIVITY_TIME,
    });

  const checkBot = async (payload: unknown) => {
    const problem = new MemberProblem("bot");
    let data;
    try {
      data = JSON.parse(Buffer.from(String(payload), "base64").toString());
    } catch {
      throw problem;
    }
    const key = await getBotKey();
    const result = await verifySolution({
      challenge: data?.challenge,
      solution: data?.solution,
      deriveKey,
      hmacSignatureSecret: key,
      hmacKeySignatureSecret: key,
    }).catch(() => null);
    // The signature covers the time limit, but the time limit is optional there
    const end = Number(data?.challenge?.parameters?.expiresAt);
    if (!result?.verified || !end) throw problem;

    // Each solution works one time
    const isNew = await store.create({
      id: `bot#${sha(String(data.challenge.signature))}`,
      expiresAt: end + HOUR,
    });
    if (!isNew) throw problem;
  };

  const findMember = async (email: string) => {
    const address = await store.get(`email#${email}`);
    return address
      ? ((await store.get(String(address.memberId))) as Member | undefined)
      : undefined;
  };

  const startSession = async (
    member: Member,
    method: Session["method"],
    visitor: Visitor,
  ) => {
    if (member.status === "disabled") {
      await log(member.id, "login-refused", visitor);
      throw new MemberProblem("disabled");
    }
    const token = secret();
    await store.create({
      id: `session#${sha(token)}`,
      memberId: member.id,
      sort: new Date().toISOString(),
      method,
      createdAt: seconds(),
      expiresAt: seconds() + SESSION_TIME,
    });
    await store.change(member.id, { lastLoginAt: new Date().toISOString() });
    await log(member.id, "login", visitor, method);
    return token;
  };

  const createMember = async (
    email: string,
    name: string,
    visitor: Visitor,
  ) => {
    const review = await reviewReasons(store, { email, name, ip: visitor.ip });
    const now = new Date().toISOString();
    const member: Member = {
      id: `member#${randomUUID()}`,
      list: "members",
      sort: now,
      email,
      name,
      status: review.length > 0 ? "pending" : "active",
      ...(review.length > 0 && { review }),
      language: site.language,
      createdAt: now,
    };
    // The member comes first, so that an address never names a missing member
    await store.create(member);
    if (!(await store.create({ id: `email#${email}`, memberId: member.id }))) {
      // Another link for the same address was used at the same time
      await store.take(member.id);
      return (await findMember(email))!;
    }
    await log(member.id, "register", visitor);
    if (review.length > 0) await notifyAdmin();
    return member;
  };

  const finishLogin = async (loginId: string, visitor: Visitor) => {
    const login = await store.take(loginId);
    if (!login) throw new MemberProblem("code");

    const email = String(login.email);
    const member =
      (await findMember(email)) ??
      (login.name
        ? await createMember(email, String(login.name), visitor)
        : undefined);
    if (!member) throw new MemberProblem("code");

    return {
      token: await startSession(member, "email", visitor),
      next: safeNext(login.next),
    };
  };

  return {
    async botCheck() {
      const key = await getBotKey();
      const work = botWork * ((await isBusyHour(store)) ? BUSY_FACTOR : 1);
      return createChallenge({
        algorithm: "PBKDF2/SHA-256",
        cost: 5_000,
        counter: randomInt(work, 2 * work),
        deriveKey,
        expiresAt: seconds() + 20 * MINUTE,
        hmacSignatureSecret: key,
        hmacKeySignatureSecret: key,
      });
    },

    /**
     * Sends an email with a link and a code. With a name it is a registration.
     * The answer never says if the address has an account. Returns the key that
     * the browser must send with the code.
     */
    async sendLogin(input: {
      email: unknown;
      name?: unknown;
      next?: unknown;
      bot: unknown;
      ip: string;
    }): Promise<{ request: string }> {
      const email = cleanEmail(input.email);
      if (!email) throw new MemberProblem("email");

      const name = input.name === undefined ? undefined : cleanName(input.name);
      if (name === null) throw new MemberProblem("name");

      await checkBot(input.bot);
      await limit(`emails from ${input.ip}`, EMAILS_PER_VISITOR, HOUR);
      await limit(`emails to ${email}`, EMAILS_PER_ADDRESS, HOUR);
      if (name && !(await canReceiveEmail(email))) {
        throw new MemberProblem("mailbox");
      }
      // Before the search for the member, so that the answer does not show if
      // the address has an account
      if (name && !(await hasRegistrationMail(store))) {
        throw new MemberProblem("full");
      }

      const request = secret();
      const member = await findMember(email);
      if (!name && !member) return { request };

      const token = secret();
      const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
      const loginId = `login#${sha(token)}`;
      const expiresAt = seconds() + LOGIN_TIME;
      await store.create({
        id: loginId,
        email,
        name,
        next: safeNext(input.next),
        expiresAt,
      });
      await store.create({
        id: `request#${sha(request)}`,
        loginId,
        codeHash: sha(`${request} ${code}`),
        expiresAt,
      });
      await sendMail({
        to: email,
        link: `${site.url}/login/confirm?token=${token}`,
        code,
        language: site.language,
      });
      return { request };
    },

    loginWithLink: (token: unknown, visitor: Visitor) =>
      finishLogin(`login#${sha(String(token))}`, visitor),

    async loginWithCode(request: unknown, code: unknown, visitor: Visitor) {
      const id = `request#${sha(String(request))}`;
      const saved = await store.get(id);
      if (!saved) throw new MemberProblem("code");
      const tries = await store.count(`tries#${id}`, Number(saved.expiresAt));
      if (tries > CODE_TRIES) throw new MemberProblem("limit");
      const digits = String(code).replace(/\s/g, "");
      if (sha(`${String(request)} ${digits}`) !== saved.codeHash) {
        throw new MemberProblem("code");
      }
      return finishLogin(String(saved.loginId), visitor);
    },

    async loginWithPassword(input: {
      email: unknown;
      password: unknown;
      bot: unknown;
      visitor: Visitor;
    }) {
      const email = cleanEmail(input.email);
      if (!email) throw new MemberProblem("email");
      await checkBot(input.bot);
      const { visitor } = input;
      const { ip } = visitor;
      await limit(`passwords from ${ip}`, PASSWORD_TRIES_PER_VISITOR, HOUR);
      await limit(`password ${ip} ${email}`, PASSWORD_TRIES, HOUR);
      await limit(`password ${email}`, PASSWORD_TRIES_PER_MEMBER, DAY);

      const password = String(input.password).slice(0, MAX_PASSWORD);
      const member = await findMember(email);
      if (!(await isPassword(password, member?.passwordHash)) || !member) {
        if (member) await log(member.id, "password-wrong", visitor);
        throw new MemberProblem("wrong");
      }
      return { token: await startSession(member, "password", visitor) };
    },

    /** The member of a session. Reads the status each time. */
    async getSession(token: string | undefined) {
      if (!token) return null;
      const session = (await store.get(`session#${sha(token)}`)) as
        | Session
        | undefined;
      if (!session) return null;
      const member = (await store.get(session.memberId)) as Member | undefined;
      if (!member || member.status === "disabled") return null;
      return { session, member };
    },

    async logout(token: string | undefined) {
      if (token) await store.take(`session#${sha(token)}`);
    },

    /** Only soon after a login by email, which proves who the member is. */
    async setPassword(
      token: string | undefined,
      input: unknown,
      visitor: Visitor,
    ) {
      const current = await this.getSession(token);
      if (
        !current ||
        current.session.method !== "email" ||
        current.session.createdAt < seconds() - 30 * MINUTE
      ) {
        throw new MemberProblem("again");
      }
      const password = String(input ?? "");
      if (password.length < MIN_PASSWORD || password.length > MAX_PASSWORD) {
        throw new MemberProblem("password");
      }

      const { member, session } = current;
      await store.change(member.id, {
        passwordHash: await hashPassword(password),
      });
      // The other devices must log in again
      for (const item of await store.find("memberId", member.id)) {
        if (item.id.startsWith("session#") && item.id !== session.id) {
          await store.take(item.id);
        }
      }
      await log(member.id, "password-set", visitor);
    },
  };
}

export type MemberService = ReturnType<typeof memberService>;
