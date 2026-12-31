// Invitations for the dashboard. Admins are in Cognito, not in the Members
// table. The table only keeps who invited whom ("admin#<id>").
import { randomInt } from "node:crypto";
import { getReviewer, setReviewer } from "../members/approval";
import { canReceiveEmail, cleanEmail, type SendMail } from "../members/mail";
import { AdminProblem } from "../members/problem";
import { seconds, type Item, type Store } from "../members/store";
import type { Directory, DirectoryUser } from "./directory";
import { invitationMail } from "./mail";

/** Cognito enforces it: temporaryPasswordValidityDays in sst.config.ts. */
const INVITATION_HOURS = 24;

/** Longer than the 1 hour of an access token */
const REMOVED_TIME = 2 * 60 * 60;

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
  /** Gets the emails about new members that wait for approval. */
  isReviewer?: boolean;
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
 * False for an admin who was removed: their access token stays valid for up to
 * 1 hour. It also saves that an invited admin completed the setup. The token
 * proves it, because Cognito gives none before the login with the
 * authenticator app.
 */
export async function acceptAdmin(store: Store, id: string): Promise<boolean> {
  const record = await store.get(key(id));
  if (record?.removedAt) return false;
  if (record && !record.completedAt) {
    await store.change(record.id, { completedAt: new Date().toISOString() });
  }
  return true;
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
      const reviewer = await getReviewer(store);
      const rows = await Promise.all(
        users.map(async (user) => ({
          ...toRow(user, await inviteOf(user.id)),
          isReviewer: user.id === reviewer?.adminId,
        })),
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

    /** Selects who gets the emails about waiting members. No id: nobody. */
    async selectReviewer(id: unknown) {
      const { users } = await usersForChange();
      if (!id) return setReviewer(store);
      const user = users.find((entry) => entry.id === id);
      if (!user || statusOf(user, await inviteOf(user.id)) !== "active") {
        throw new AdminProblem("Select an admin who completed the setup.");
      }
      await setReviewer(store, user);
    },

    /** Deletes the account of an admin, or cancels an open invitation. */
    async remove(id: string) {
      // So that at least one admin always stays
      if (id === adminId) {
        throw new AdminProblem("You cannot remove your own account.");
      }
      const { users, you } = await usersForChange();
      if (!users.some((user) => user.id === id)) {
        throw new AdminProblem("This admin does not exist.");
      }
      // Stops the access token first (acceptAdmin)
      const old = await store.take(key(id));
      await store.create({
        id: key(id),
        removedAt: new Date().toISOString(),
        removedBy: you.email,
        expiresAt: seconds() + REMOVED_TIME,
      });
      try {
        await directory.remove(id);
      } catch (error) {
        await store.take(key(id));
        if (old) await store.create(old);
        throw error;
      }
      if ((await getReviewer(store))?.adminId === id) await setReviewer(store);
    },
  };
}
