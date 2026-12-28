import { resolve4, resolveMx } from "node:dns/promises";
import { isDisposableEmail } from "disposable-email-domains-js";

/** The address in its usual form, or null when it cannot be an address. */
export function cleanEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 &&
    /^[^\s@<>()[\]\\,;:"]{1,64}@([a-z0-9-]+\.)+[a-z0-9-]{2,}$/.test(email)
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

export interface LoginMail {
  to: string;
  link: string;
  code: string;
}

export type SendMail = (mail: LoginMail) => Promise<void>;

const mailText = ({ link, code }: LoginMail) => `您好：

請開啟以下連結，登入金岸法界網站：
${link}

或在登入頁面輸入驗證碼：${code}

連結與驗證碼 15 分鐘內有效，只能使用一次。
若您沒有要求登入，請忽略這封郵件，也不要把驗證碼告訴他人。

金岸法界 Gold Coast Dharma Realm`;

const mailHtml = ({ link, code }: LoginMail) => `<!doctype html>
<html lang="zh-Hant"><body style="font-family:sans-serif;font-size:16px;line-height:1.7;color:#1c1917">
<p>您好：</p>
<p>請按下面的按鈕，登入金岸法界網站：</p>
<p><a href="${link}" style="display:inline-block;padding:10px 24px;background:#2f3e2f;color:#fff;text-decoration:none;border-radius:4px">登入金岸法界</a></p>
<p>或在登入頁面輸入驗證碼：</p>
<p style="font-size:28px;letter-spacing:6px;font-weight:bold">${code}</p>
<p>連結與驗證碼 15 分鐘內有效，只能使用一次。<br>若您沒有要求登入，請忽略這封郵件，也不要把驗證碼告訴他人。</p>
<p>金岸法界 Gold Coast Dharma Realm</p>
</body></html>`;

export const resendMail =
  (apiKey: string, from: string): SendMail =>
  async (mail) => {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [mail.to],
        subject: `${mail.code} 是您的金岸法界登入驗證碼`,
        text: mailText(mail),
        html: mailHtml(mail),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    // The answer can contain the address of the member, so do not log it
    if (!response.ok) throw new Error(`Resend answered ${response.status}`);
  };
