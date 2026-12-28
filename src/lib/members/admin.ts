// What an admin can do with the members of both sites. The dashboard calls
// it through /api/admin/members (src/functions/api/handler.ts).
import { randomUUID } from "node:crypto";
import { cleanEmail, type Language } from "./mail";
import { forgetCounter, renameCounter } from "./mantra-service";
import { AdminProblem } from "./problem";
import {
  ACTIVITY_TIME,
  cleanName,
  type Member,
  type MemberStatus,
} from "./service";
import { seconds, type Item, type Store } from "./store";

const STATUSES: MemberStatus[] = ["pending", "active", "disabled"];
const LOG_LENGTH = 200;

/** A member as the dashboard sees it: never with the password hash. */
export interface MemberRow {
  id: string;
  email: string;
  name: string;
  status: MemberStatus;
  createdAt: string;
  lastLoginAt?: string;
  hasPassword: boolean;
  /** The site where the member registered. None if an admin added them. */
  language?: Language;
}

export interface ActivityRow {
  id: string;
  time: string;
  memberId: string;
  action: string;
  ip?: string;
  /** A code, for example "CN" */
  country?: string;
  detail?: string;
  /** The admin who made the change */
  admin?: string;
}

const PREFIX = "member#";
const text = (value: unknown) => (value ? String(value) : undefined);

const toRow = (item: Item): MemberRow => {
  const member = item as Member;
  return {
    // The dashboard uses the id in addresses, so without the "#"
    id: member.id.slice(PREFIX.length),
    email: member.email,
    name: member.name,
    status: member.status,
    createdAt: member.createdAt,
    lastLoginAt: member.lastLoginAt,
    hasPassword: Boolean(member.passwordHash),
    language: member.language,
  };
};

export function memberAdmin(store: Store, admin: string) {
  const log = (memberId: string, action: string, detail?: string) =>
    store.create({
      id: `activity#${randomUUID()}`,
      list: "activity",
      sort: new Date().toISOString(),
      memberId,
      action,
      admin,
      ...(detail && { detail }),
      expiresAt: seconds() + ACTIVITY_TIME,
    });

  const getMember = async (id: string) => {
    const member = await store.get(PREFIX + id);
    if (!member) throw new AdminProblem("This member does not exist.");
    return member as Member;
  };

  const endSessions = async (memberId: string) => {
    for (const { id } of await store.find("memberId", memberId)) {
      if (id.startsWith("session#")) await store.take(id);
    }
  };

  return {
    list: async () => (await store.find("list", "members")).map(toRow),

    /** The newest activity of one member, or of all members. */
    async activity(id?: string): Promise<ActivityRow[]> {
      const items = id
        ? (await store.find("memberId", PREFIX + id))
            .filter((item) => item.id.startsWith("activity#"))
            .slice(0, LOG_LENGTH)
        : await store.find("list", "activity", LOG_LENGTH);
      return items.map((item) => ({
        id: item.id,
        time: String(item.sort),
        memberId: String(item.memberId).slice(PREFIX.length),
        action: String(item.action),
        ip: text(item.ip),
        country: text(item.country),
        detail: text(item.detail),
        admin: text(item.admin),
      }));
    },

    /** Adds a member who does not have to wait for the approval. */
    async add(input: { email?: unknown; name?: unknown }) {
      const email = cleanEmail(input.email);
      const name = cleanName(input.name);
      if (!email) throw new AdminProblem("This is not an email address.");
      if (!name) throw new AdminProblem("The name needs 1 to 40 characters.");

      const now = new Date().toISOString();
      const member: Member = {
        id: PREFIX + randomUUID(),
        list: "members",
        sort: now,
        email,
        name,
        status: "active",
        createdAt: now,
      };
      await store.create(member);
      if (
        !(await store.create({ id: `email#${email}`, memberId: member.id }))
      ) {
        await store.take(member.id);
        throw new AdminProblem("A member with this email exists already.");
      }
      await log(member.id, "added");
      return toRow(member);
    },

    async change(id: string, input: { status?: unknown; name?: unknown }) {
      const member = await getMember(id);
      const changes: Partial<Member> = {};

      if (input.name !== undefined) {
        const name = cleanName(input.name);
        if (!name) throw new AdminProblem("The name needs 1 to 40 characters.");
        if (name !== member.name) changes.name = name;
      }
      if (input.status !== undefined && input.status !== member.status) {
        if (!STATUSES.includes(input.status as MemberStatus)) {
          throw new AdminProblem("This status does not exist.");
        }
        changes.status = input.status as MemberStatus;
      }

      if (Object.keys(changes).length > 0) {
        await store.change(member.id, changes);
        if (changes.status === "disabled") await endSessions(member.id);
        if (changes.name) {
          await renameCounter(store, id, changes.name);
          await log(member.id, "renamed", `${member.name} → ${changes.name}`);
        }
        if (changes.status) {
          await log(member.id, `status-${changes.status}`);
        }
      }
      return toRow({ ...member, ...changes });
    },

    /** Deletes the account. The same person can register again. */
    async remove(id: string) {
      const member = await getMember(id);
      await endSessions(member.id);
      await store.take(`email#${member.email}`);
      await store.take(member.id);
      await forgetCounter(store, id);
      await log(member.id, "deleted");
    },
  };
}
