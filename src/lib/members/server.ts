// The member login for the pages and the API of both sites
import type { AstroGlobal } from "astro";
import { isChinese } from "../../i18n";
import { sharedDomain } from "./cookie";
import { resendMail, sesMail } from "./mail";
import { mailer, type MailProvider } from "./mailer";
import { mantraService, type MantraService } from "./mantra-service";
import {
  memberService,
  SESSION_TIME,
  type MemberService,
  type Site,
  type Visitor,
} from "./service";
import { dynamoStore, memoryStore, type Store } from "./store";

const FROM = "金岸法界 Gold Coast Dharma Realm <noreply@gcdr.org.au>";

const {
  MEMBERS_TABLE,
  RESEND_API_KEY,
  SES_CONFIGURATION_SET,
  MEMBER_SITE_URL,
} = process.env;
const language = isChinese ? "zh" : "en";

// A login on gcdr.org.au is also a login on cn.gcdr.org.au, and the reverse.
// "__Secure-" needs HTTPS, so the local dev server uses a plain name.
const SESSION_COOKIE = import.meta.env.PROD ? "__Secure-member" : "member";
const cookiePlace = {
  path: "/",
  secure: import.meta.env.PROD,
  domain: sharedDomain(MEMBER_SITE_URL),
};

interface Services {
  members: MemberService;
  mantra: MantraService;
}

let services: Services | null | undefined;

/** Null until the site can send emails (see ResendApiKey in sst.config.ts). */
export function getMembers(): MemberService | null {
  return getServices()?.members ?? null;
}

/** The counter of 大悲咒共修. Null together with getMembers(). */
export const getMantra = () => getServices()?.mantra ?? null;

function getServices() {
  if (services === undefined) services = createServices();
  return services;
}

function createServices(): Services | null {
  const create = (
    store: Store,
    sendMail: Parameters<typeof memberService>[1],
    site: Site,
  ) => ({
    members: memberService(store, sendMail, site),
    mantra: mantraService(store),
  });

  if (import.meta.env.DEV) {
    // Nothing is saved, and the email goes to the terminal
    return create(
      memoryStore(),
      async (mail) => console.log("Login email:", mail),
      { url: `http://localhost:${isChinese ? 4322 : 4321}`, language },
    );
  }
  if (!MEMBERS_TABLE || !MEMBER_SITE_URL || !RESEND_API_KEY?.startsWith("re_"))
    return null;

  const providers: MailProvider[] = [
    {
      name: "resend",
      // A little less than its free plan: 100 a day and 3,000 a month
      perDay: 90,
      perMonth: 2_900,
      send: resendMail(RESEND_API_KEY, FROM),
    },
  ];
  // Only in production. Emails cost US$0.16 for each 1,000.
  if (SES_CONFIGURATION_SET) {
    providers.push({
      name: "ses",
      perDay: 400,
      perMonth: 5_000,
      send: sesMail(SES_CONFIGURATION_SET, FROM),
    });
  }
  const store = dynamoStore(MEMBERS_TABLE);
  return create(store, mailer(store, providers), {
    url: MEMBER_SITE_URL,
    language,
  });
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

// CloudFront sets these headers and replaces values from the visitor
// (sst.config.ts). It adds the country only for /api/member/*.
export const visitorOf = ({ request }: Context): Visitor => ({
  ip: request.headers.get("x-visitor-ip") ?? "unknown",
  country: request.headers.get("cloudfront-viewer-country") ?? undefined,
});
