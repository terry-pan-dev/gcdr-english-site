// The member login for the pages and the API of the Chinese site
import type { AstroGlobal } from "astro";
import { resendMail } from "./mail";
import { memberService, SESSION_TIME, type MemberService } from "./service";
import { dynamoStore, memoryStore } from "./store";

const FROM = "金岸法界 Gold Coast Dharma Realm <noreply@gcdr.org.au>";

// The browser refuses a "__Host-" cookie that another subdomain sets. It needs
// HTTPS, so the local dev server uses a plain name.
export const SESSION_COOKIE = import.meta.env.PROD ? "__Host-member" : "member";

let service: MemberService | null | undefined;

/** Null until the site can send emails (see ResendApiKey in sst.config.ts). */
export function getMembers(): MemberService | null {
  if (service === undefined) service = createService();
  return service;
}

function createService() {
  if (import.meta.env.DEV) {
    // Nothing is saved, and the email goes to the terminal
    return memberService(
      memoryStore(),
      async (mail) => console.log("Login email:", mail),
      "http://localhost:4322",
    );
  }
  const { MEMBERS_TABLE, RESEND_API_KEY, MEMBER_SITE_URL } = process.env;
  if (!MEMBERS_TABLE || !MEMBER_SITE_URL || !RESEND_API_KEY?.startsWith("re_"))
    return null;
  return memberService(
    dynamoStore(MEMBERS_TABLE),
    resendMail(RESEND_API_KEY, FROM),
    MEMBER_SITE_URL,
  );
}

type Context = Pick<AstroGlobal, "cookies" | "request">;

export const sessionToken = ({ cookies }: Context) =>
  cookies.get(SESSION_COOKIE)?.value;

export const setSessionCookie = ({ cookies }: Context, token: string) =>
  cookies.set(SESSION_COOKIE, token, {
    path: "/",
    httpOnly: true,
    secure: import.meta.env.PROD,
    sameSite: "lax",
    maxAge: SESSION_TIME,
  });

export const removeSessionCookie = ({ cookies }: Context) =>
  cookies.delete(SESSION_COOKIE, { path: "/", secure: import.meta.env.PROD });

/** The logged-in member, or null. Reads the database. */
export const currentMember = async (context: Context) =>
  (await getMembers()?.getSession(sessionToken(context)))?.member ?? null;

// CloudFront sets this header and replaces a value from the visitor
// (sst.config.ts)
export const visitorIp = ({ request }: Context) =>
  request.headers.get("x-visitor-ip") ?? "unknown";
