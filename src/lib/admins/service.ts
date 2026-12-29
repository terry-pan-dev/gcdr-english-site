// Invitations for the dashboard. Admins are in Cognito, not in the Members
// table. The table only keeps who invited whom ("admin#<id>").
import { randomInt } from "node:crypto";
import { canReceiveEmail, cleanEmail, type SendMail } from "../members/mail";
import { AdminProblem } from "../members/problem";
import type { Item, Store } from "../members/store";
import type { Directory, DirectoryUser } from "./directory";
import { invitationMail } from "./mail";

/** Cognito enforces it: temporaryPasswordValidityDays in sst.config.ts. */
const INVITATION_HOURS = 24;

/**
 * invited: the initial password still works
 * expired: the initial password does not work any more
 * no-2fa:  the person set a password, but did not complete a login with 2FA
 */
export type AdminStatus =
  | "invited"
  | "expired"
  | "no-2fa"
  | "active"
  | "disabled";

export interface AdminRow {
  id: string;
  email: string;
  status: AdminStatus;
  createdAt: string;
  /** None for an admin that someone added in the Cognito console. */
  invitedBy?: string;
  /** The time of the last invitation email. */
  sentAt?: string;
  isYou: boolean;
}

interface Invite extends Item {
  invitedBy: string;
  sentAt: string;
  completedAt?: string;
}

const key = (id: string) => `admin#${id}`;

const statusOf = (user: DirectoryUser, invite?: Invite): AdminStatus => {
  if (!user.enabled) return "disabled";
  if (user.hasInitialPassword) {
    const age = Date.now() - Date.parse(invite?.sentAt ?? user.createdAt);
    return age < INVITATION_HOURS * 3_600_000 ? "invited" : "expired";
  }
  return invite && !invite.completedAt ? "no-2fa" : "active";
};

// Without characters that look the same, such as 0 and O
const CHARACTERS = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Such as "Kp3x-m9Wd-Rt7a-uE4h". The "-" is the symbol that Cognito needs. */
export function initialPassword(): string {
  for (;;) {
    const password = Array.from({ length: 4 }, () =>
      Array.from(
        { length: 4 },
        () => CHARACTERS[randomInt(CHARACTERS.length)],
      ).join(""),
    ).join("-");
    if (/[a-z]/.test(password) && /[A-Z]/.test(password) && /\d/.test(password))
      return password;
  }
}

/**
 * Saves that an invited admin completed the setup. An access token proves it,
 * because Cognito gives none before the login with the authenticator app.
 */
export async function noteAdminLogin(store: Store, id: string) {
  const invite = await store.get(key(id));
  if (invite && !invite.completedAt) {
    await store.change(invite.id, { completedAt: new Date().toISOString() });
  }
}

interface Options {
  directory: Directory;
  store: Store;
  /** Null when this stage cannot send emails. */
  sendMail: SendMail | null;
  loginUrl: string;
  /** The Cognito id of the admin who makes the request. */
  adminId: string;
  canReceive?: typeof canReceiveEmail;
}

export function adminService({
  directory,
  store,
  sendMail,
  loginUrl,
  adminId,
  canReceive = canReceiveEmail,
}: Options) {
  const toRow = (user: DirectoryUser, invite?: Invite): AdminRow => ({
    id: user.id,
    email: user.email,
    status: statusOf(user, invite),
    createdAt: user.createdAt,
    invitedBy: invite?.invitedBy,
    sentAt: invite?.sentAt,
    isYou: user.id === adminId,
  });

  const inviteOf = async (id: string) =>
    (await store.get(key(id))) as Invite | undefined;

  // A token stays valid for up to 1 hour after an admin lost the access. That
  // person must not be able to invite a new admin.
  const usersForChange = async () => {
    const users = await directory.list();
    const you = users.find(({ id }) => id === adminId);
    if (!you?.enabled) {
      throw new AdminProblem("Your account has no admin access any more.");
    }
    return { users, you };
  };

  const openInvitation = async (id: string) => {
    const { users, you } = await usersForChange();
    const user = users.find((entry) => entry.id === id);
    if (!user) throw new AdminProblem("This invitation does not exist.");
    const invite = await inviteOf(id);
    if (["active", "disabled"].includes(statusOf(user, invite))) {
      throw new AdminProblem("This person completed the setup already.");
    }
    return { user, invite, you };
  };

  const send = async (to: string, password: string, invitedBy: string) => {
    if (!sendMail) throw new AdminProblem("This site cannot send emails yet.");
    try {
      await sendMail(
        invitationMail({ to, password, invitedBy, loginUrl }, INVITATION_HOURS),
      );
    } catch (error) {
      console.error("Invitation email failed:", error);
      throw new AdminProblem("The email was not sent. Please try again later.");
    }
  };

  return {
    async list(): Promise<AdminRow[]> {
      const users = await directory.list();
      const rows = await Promise.all(
        users.map(async (user) => toRow(user, await inviteOf(user.id))),
      );
      return rows.sort((a, b) => a.email.localeCompare(b.email));
    },

    async invite(input: { email?: unknown }): Promise<AdminRow> {
      const email = cleanEmail(input.email);
      if (!email) throw new AdminProblem("This is not an email address.");
      if (!(await canReceive(email))) {
        throw new AdminProblem("This address cannot receive email.");
      }
      const { you } = await usersForChange();

      const password = initialPassword();
      const user = await directory.create(email, password);
      const invite: Invite = {
        id: key(user.id),
        invitedBy: you.email,
        sentAt: new Date().toISOString(),
      };
      try {
        await store.create(invite);
        await send(email, password, you.email);
      } catch (error) {
        // Without the email nobody knows the password, so nothing must stay
        await directory.remove(user.id);
        await store.take(invite.id);
        throw error;
      }
      return toRow(user, invite);
    },

    /** Sends a new initial password. The old one stops. */
    async resend(id: string): Promise<AdminRow> {
      const { user, invite, you } = await openInvitation(id);
      const password = initialPassword();
      await directory.resetPassword(id, password);
      await send(user.email, password, you.email);

      const sent = {
        invitedBy: invite?.invitedBy ?? you.email,
        sentAt: new Date().toISOString(),
      };
      if (invite) await store.change(invite.id, sent);
      else await store.create({ id: key(id), ...sent });
      return toRow(
        { ...user, hasInitialPassword: true },
        { id: key(id), ...sent },
      );
    },

    /** Deletes the account of a person who did not complete the setup. */
    async cancel(id: string) {
      await openInvitation(id);
      await directory.remove(id);
      await store.take(key(id));
    },
  };
}
