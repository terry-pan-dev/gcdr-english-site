// Sends the emails through the first provider that can take them.
import { resendMail, sesMail, type Mail, type SendMail } from "./mail";
import { MemberProblem } from "./service";
import type { Store } from "./store";

const DAY = 24 * 60 * 60;

export interface MailProvider {
  name: string;
  /** Emails that we send each day and month. Together, these are also the
   * total limit that stops an attack. */
  perDay: number;
  perMonth: number;
  send: SendMail;
}

/**
 * The next provider takes over when one reaches its limit or does not answer.
 * An email that fails still counts, because the provider possibly sent it.
 */
export const mailer =
  (store: Store, providers: MailProvider[]): SendMail =>
  async (mail: Mail) => {
    const now = new Date().toISOString();
    const end = Math.floor(Date.now() / 1000);
    // Counts each attempt, so that visitors at the same time cannot pass the limit
    const hasRoom = async ({ name, perDay, perMonth }: MailProvider) =>
      (await store.count(`mails#${name}#${now.slice(0, 10)}`, end + 2 * DAY)) <=
        perDay &&
      (await store.count(`mails#${name}#${now.slice(0, 7)}`, end + 32 * DAY)) <=
        perMonth;

    let failure: unknown;
    for (const provider of providers) {
      if (!(await hasRoom(provider))) continue;
      try {
        return await provider.send(mail);
      } catch (error) {
        console.error(`Email through ${provider.name} failed:`, error);
        failure = error;
      }
    }
    throw failure ?? new MemberProblem("busy");
  };

const FROM = "金岸法界 Gold Coast Dharma Realm <noreply@gcdr.org.au>";

/** The mailer of this stage. Null until it has a key (see ResendApiKey in
 * sst.config.ts). */
export function siteMailer(store: Store): SendMail | null {
  const { RESEND_API_KEY, SES_CONFIGURATION_SET } = process.env;
  if (!RESEND_API_KEY?.startsWith("re_")) return null;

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
  return mailer(store, providers);
}
