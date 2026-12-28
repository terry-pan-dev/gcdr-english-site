// The member login for the pages and the API of both sites
import type { AstroGlobal } from "astro";
import { isChinese } from "../../i18n";
import { sharedDomain } from "./cookie";
import { resendMail } from "./mail";
import { memberService, SESSION_TIME, type MemberService } from "./service";
import { dynamoStore, memoryStore } from "./store";

const FROM = "金岸法界 Gold Coast Dharma Realm <noreply@gcdr.org.au>";

const { MEMBERS_TABLE, RESEND_API_KEY, MEMBER_SITE_URL } = process.env;
const language = isChinese ? "zh" : "en";

// A login on gcdr.org.au is also a login on cn.gcdr.org.au, and the reverse.
// "__Secure-" needs HTTPS, so the local dev server uses a plain name.
const SESSION_COOKIE = import.meta.env.PROD ? "__Secure-member" : "member";
const cookiePlace = {
  path: "/",
  secure: import.meta.env.PROD,
  domain: sharedDomain(MEMBER_SITE_URL),
};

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
      { url: `http://localhost:${isChinese ? 4322 : 4321}`, language },
    );
  }
  if (!MEMBERS_TABLE || !MEMBER_SITE_URL || !RESEND_API_KEY?.startsWith("re_"))
    return null;
  return memberService(
    dynamoStore(MEMBERS_TABLE),
    resendMail(RESEND_API_KEY, FROM),
    { url: MEMBER_SITE_URL, language },
  );
}

type Context = Pick<AstroGlobal, "cookies" | "request">;

export const sessionToken = ({ cookies }: Context) =>
  cookies.get(SESSION_COOKIE)?.value;

export const setSessionCookie = ({ cookies }: Context, token: string) =>
  cookies.set(SESSION_COOKIE, token, {
    ...cookiePlace,
    httpOnly: true,
    sameSite: "lax",
    maxAge: SESSION_TIME,
  });

export const removeSessionCookie = ({ cookies }: Context) =>
  cookies.delete(SESSION_COOKIE, cookiePlace);

/** The logged-in member, or null. Reads the database. */
export const currentMember = async (context: Context) =>
  (await getMembers()?.getSession(sessionToken(context)))?.member ?? null;

// CloudFront sets this header and replaces a value from the visitor
// (sst.config.ts)
export const visitorIp = ({ request }: Context) =>
  request.headers.get("x-visitor-ip") ?? "unknown";
