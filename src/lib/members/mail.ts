import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { resolve4, resolveMx } from "node:dns/promises";
import { isDisposableEmail } from "disposable-email-domains-js";

/** The address in its usual form, or null when it cannot be an address. */
export function cleanEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 &&
    /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@([a-z0-9-]{1,63}\.)+[a-z0-9-]{2,63}$/.test(
      email,
    )
    ? email
    : null;
}

const NO_RECORD = ["ENOTFOUND", "ENODATA"];

/** False for temporary email services and domains that receive no email. */
export async function canReceiveEmail(email: string): Promise<boolean> {
  if (isDisposableEmail(email)) return false;

  const domain = email.split("@")[1];
  try {
    // A domain that has the server "" or "." says that it takes no email
    return (await resolveMx(domain)).some(({ exchange }) =>
      Boolean(exchange.replace(".", "")),
    );
  } catch (error: any) {
    // A DNS server that does not answer is not the fault of the user
    if (!NO_RECORD.includes(error.code)) return true;
  }
  try {
    // Without a mail server record, email goes to the address of the domain
    return (await resolve4(domain)).length > 0;
  } catch (error: any) {
    return !NO_RECORD.includes(error.code);
  }
}

export type Language = "en" | "zh";

export interface LoginMail {
  to: string;
  link: string;
  code: string;
  language: Language;
}

/** An email that is ready to send */
export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export type SendMail<T = Mail> = (mail: T) => Promise<void>;

const TEXTS = {
  zh: {
    lang: "zh-Hant",
    subject: "是您的金岸法界登入驗證碼",
    hello: "您好：",
    link: "請開啟以下連結，登入金岸法界網站：",
    button: "登入金岸法界",
    code: "或在登入頁面輸入驗證碼：",
    limit: "連結與驗證碼 15 分鐘內有效，只能使用一次。",
    ignore: "若您沒有要求登入，請忽略這封郵件，也不要把驗證碼告訴他人。",
  },
  en: {
    lang: "en",
    subject: "is your login code for Gold Coast Dharma Realm",
    hello: "Hello,",
    link: "Open this link to log in to the website of Gold Coast Dharma Realm:",
    button: "Log in",
    code: "Or type this code on the login page:",
    limit: "The link and the code work one time, for 15 minutes.",
    ignore:
      "If you did not ask to log in, ignore this email, and do not give the code to anyone.",
  },
} satisfies Record<Language, Record<string, string>>;

export const SIGNATURE = "金岸法界 Gold Coast Dharma Realm";

const subjectOf = ({ code, language }: LoginMail) =>
  `${code} ${TEXTS[language].subject}`;

const mailText = ({ link, code, language }: LoginMail) => {
  const text = TEXTS[language];
  return `${text.hello}

${text.link}
${link}

${text.code} ${code}

${text.limit}
${text.ignore}

${SIGNATURE}`;
};

const mailHtml = ({ link, code, language }: LoginMail) => {
  const text = TEXTS[language];
  return `<!doctype html>
<html lang="${text.lang}"><body style="font-family:sans-serif;font-size:16px;line-height:1.7;color:#1c1917">
<p>${text.hello}</p>
<p>${text.link}</p>
<p><a href="${link}" style="display:inline-block;padding:10px 24px;background:#2f3e2f;color:#fff;text-decoration:none;border-radius:4px">${text.button}</a></p>
<p>${text.code}</p>
<p style="font-size:28px;letter-spacing:6px;font-weight:bold">${code}</p>
<p>${text.limit}<br>${text.ignore}</p>
<p>${SIGNATURE}</p>
</body></html>`;
};

export const loginMail = (mail: LoginMail): Mail => ({
  to: mail.to,
  subject: subjectOf(mail),
  text: mailText(mail),
  html: mailHtml(mail),
});

export const resendMail =
  (apiKey: string, from: string): SendMail =>
  async ({ to, subject, text, html }) => {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject, text, html }),
      signal: AbortSignal.timeout(10_000),
    });
    // The answer can contain the address of the person, so do not log it
    if (!response.ok) throw new Error(`Resend answered ${response.status}`);
  };

/** Amazon SES. The configuration set stops emails to bad addresses. */
export function sesMail(configurationSet: string, from: string): SendMail {
  const client = new SESv2Client({
    maxAttempts: 2,
    requestHandler: { requestTimeout: 10_000 },
  });
  const part = (Data: string) => ({ Data, Charset: "UTF-8" });
  return async ({ to, subject, text, html }) => {
    const command = new SendEmailCommand({
      FromEmailAddress: from,
      Destination: { ToAddresses: [to] },
      ConfigurationSetName: configurationSet,
      Content: {
        Simple: {
          Subject: part(subject),
          Body: { Text: part(text), Html: part(html) },
        },
      },
    });
    // The text of an error can contain the address, so keep only the name
    await client.send(command).catch((error) => {
      throw new Error(`Amazon SES answered ${error.name}`);
    });
  };
}
