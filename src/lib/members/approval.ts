// Decides if a new member can start immediately or must wait for an admin, and
// tells the admin about it. The address in the email is proven at this point.
import { createHash } from "node:crypto";
import { SIGNATURE, type SendMail } from "./mail";
import { seconds, type Item, type Store } from "./store";

const HOUR = 60 * 60;
const DAY = 24 * HOUR;

/**
 * Why a new member waits for an admin:
 * name:   the name has a link, a long number or an advertisement
 * ip:     many new members from one network address
 * domain: many new members from one unusual email domain
 * rush:   many new members in total, so possibly an attack
 */
export type ReviewReason = "name" | "ip" | "domain" | "rush";

// Above these numbers of new members, the next ones wait for an admin
const MEMBERS_PER_IP = 5; // each day
const MEMBERS_PER_DOMAIN = 5; // each day
const MEMBERS_PER_HOUR = 10;
const MEMBERS_PER_DAY = 40;

// Emails for registrations, from all visitors together. This is less than the
// limits in mailer.ts, so an attack cannot use up the login emails.
const REGISTRATION_MAILS_PER_HOUR = 40;
const REGISTRATION_MAILS_PER_DAY = 150;
/** Above this number of registration emails in one hour, the bot check is
 * harder. */
const MANY_MAILS = 15;
const REGISTRATION_MAILS = "registration emails";

const sha = (text: string) => createHash("sha256").update(text).digest("hex");

const windowId = (name: string, period: number) =>
  `limit#${sha(name)}#${period}#${Math.floor(seconds() / period)}`;

/** Counts one more event, and returns the number in the present period. */
export const countEvent = (store: Store, name: string, period: number) =>
  store.count(
    windowId(name, period),
    (Math.floor(seconds() / period) + 1) * period + HOUR,
  );

/** False when registrations used up their emails. */
export async function hasRegistrationMail(store: Store): Promise<boolean> {
  return (
    (await countEvent(store, REGISTRATION_MAILS, HOUR)) <=
      REGISTRATION_MAILS_PER_HOUR &&
    (await countEvent(store, REGISTRATION_MAILS, DAY)) <=
      REGISTRATION_MAILS_PER_DAY
  );
}

/** True during a sudden increase of registrations, whatever their addresses. */
export async function isBusyHour(store: Store): Promise<boolean> {
  const used = await store.get(windowId(REGISTRATION_MAILS, HOUR));
  return Number(used?.count ?? 0) > MANY_MAILS;
}

// Many people use these services, so many members from one of them are normal
const USUAL_DOMAINS = new Set(
  `qq.com foxmail.com 163.com 126.com yeah.net 188.com sina.com sina.cn
  sohu.com 139.com 189.cn wo.cn aliyun.com tom.com 21cn.com
  gmail.com googlemail.com outlook.com hotmail.com live.com msn.com
  icloud.com me.com mac.com appleid.com proton.me protonmail.com aol.com
  yahoo.com yahoo.com.au yahoo.com.tw yahoo.com.hk yahoo.com.sg ymail.com
  outlook.com.au live.com.au bigpond.com bigpond.net.au optusnet.com.au
  iinet.net.au tpg.com.au hinet.net pchome.com.tw`.split(/\s+/),
);

/** "mail.example.com.au" and "example.com.au" are both "example.com.au". */
const mainDomain = (email: string) => {
  const parts = email.split("@")[1].split(".");
  const isShort = /^(com|net|org|edu|gov|co|ac|id)$/.test(parts.at(-2)!);
  return parts.slice(isShort ? -3 : -2).join(".");
};

const LINK =
  /https?:|www\.|@|\bt\.me\b|\.(com|cn|net|org|top|xyz|shop|vip|ru|io)\b/i;
const LONG_NUMBER = /\d{7,}/;
// Only words that are never a part of a usual name, in any language
const ADVERTISEMENT =
  /微信|薇信|加微|代[開开]|[發发]票|博彩|彩票|[賭赌][場场博]|[貸贷]款|casino|viagra|porn|bitcoin|crypto|forex/i;

export const isAdvertisement = (name: string) => {
  const text = name.normalize("NFKC");
  return [LINK, LONG_NUMBER, ADVERTISEMENT].some((rule) => rule.test(text));
};

/**
 * The reasons why this new member must wait. None: approve immediately.
 * The part of the email before the "@" never counts, because addresses such as
 * 123456789@qq.com are normal in China.
 */
export async function reviewReasons(
  store: Store,
  { email, name, ip }: { email: string; name: string; ip: string },
): Promise<ReviewReason[]> {
  const domain = mainDomain(email);
  const [fromIp, fromDomain, thisHour, today] = await Promise.all([
    countEvent(store, `members from ${ip}`, DAY),
    countEvent(store, `members at ${domain}`, DAY),
    countEvent(store, "members", HOUR),
    countEvent(store, "members", DAY),
  ]);
  const reasons: ReviewReason[] = [];
  if (isAdvertisement(name)) reasons.push("name");
  if (fromIp > MEMBERS_PER_IP) reasons.push("ip");
  if (fromDomain > MEMBERS_PER_DOMAIN && !USUAL_DOMAINS.has(domain)) {
    reasons.push("domain");
  }
  if (thisHour > MEMBERS_PER_HOUR || today > MEMBERS_PER_DAY) {
    reasons.push("rush");
  }
  return reasons;
}

const REVIEWER = "config#registration-admin";

/** The admin who gets the emails about waiting members. */
export interface Reviewer extends Item {
  adminId: string;
  email: string;
}

export const getReviewer = async (store: Store) =>
  (await store.get(REVIEWER)) as Reviewer | undefined;

/** Without an admin, nobody gets the emails. */
export async function setReviewer(
  store: Store,
  admin?: { id: string; email: string },
) {
  await store.take(REVIEWER);
  if (admin) {
    await store.create({
      id: REVIEWER,
      adminId: admin.id,
      email: admin.email,
    });
  }
}

const noticeId = () => `notice#${new Date().toISOString().slice(0, 10)}`;

/**
 * Tells the admin that members wait. At most one email each day until an admin
 * works on the list (reopenNotice), so that an attack cannot cause many emails.
 * Never throws, because the login of the member must continue.
 */
export async function notifyReviewer(
  store: Store,
  sendMail: SendMail,
  dashboardUrl: string,
) {
  const id = noticeId();
  try {
    const reviewer = await getReviewer(store);
    if (!reviewer) return;
    const isFirst = await store.create({ id, expiresAt: seconds() + 2 * DAY });
    if (!isFirst) return;
    await sendMail(noticeMail(reviewer.email, dashboardUrl));
  } catch (error) {
    console.error("Email to the admin failed:", error);
    // The next waiting member tries again
    await store.take(id).catch(() => {});
  }
}

/** An admin worked on the list, so the next waiting member causes an email. */
export const reopenNotice = (store: Store) => store.take(noticeId());

const button = (link: string, text: string) =>
  `<p><a href="${link}" style="display:inline-block;padding:10px 24px;background:#2f3e2f;color:#fff;text-decoration:none;border-radius:4px">${text}</a></p>`;

const page = (lang: string, body: string) => `<!doctype html>
<html lang="${lang}"><body style="font-family:sans-serif;font-size:16px;line-height:1.7;color:#1c1917">
${body}
<p>${SIGNATURE}</p>
</body></html>`;

// Without the names, because an attacker selects them
function noticeMail(to: string, dashboardUrl: string) {
  const intro =
    "A new member waits for approval. The automatic check was not sure about this registration.";
  const steps =
    'Open the dashboard, select "Members", and then "Waiting for approval". The list shows the reason. More members can wait there: you get no other email today until an admin approves, disables or deletes a waiting member.';
  return {
    to,
    subject: "A new member waits for approval",
    text: `Hello,\n\n${intro}\n\n${steps}\n\n${dashboardUrl}\n\n${SIGNATURE}`,
    html: page(
      "en",
      `<p>Hello,</p>\n<p>${intro}</p>\n<p>${steps}</p>\n${button(dashboardUrl, "Open the dashboard")}`,
    ),
  };
}

const APPROVED = {
  zh: {
    lang: "zh-Hant",
    subject: "您的金岸法界會員帳號已通過審核",
    hello: "您好：",
    intro: "您的會員帳號已通過審核，現在可以使用會員頁面。",
    button: "前往登入",
  },
  en: {
    lang: "en",
    subject: "Your account at Gold Coast Dharma Realm is approved",
    hello: "Hello,",
    intro: "Your account is approved. You can use the pages for members now.",
    button: "Go to the login page",
  },
};

export function approvedMail(
  to: string,
  language: keyof typeof APPROVED,
  siteUrl: string,
) {
  const text = APPROVED[language];
  const link = `${siteUrl}/login`;
  return {
    to,
    subject: text.subject,
    text: `${text.hello}\n\n${text.intro}\n${link}\n\n${SIGNATURE}`,
    html: page(
      text.lang,
      `<p>${text.hello}</p>\n<p>${text.intro}</p>\n${button(link, text.button)}`,
    ),
  };
}
