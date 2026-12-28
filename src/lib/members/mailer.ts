// Sends the login emails through the first provider that can take them.
import type { LoginMail, SendMail } from "./mail";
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
  async (mail: LoginMail) => {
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
