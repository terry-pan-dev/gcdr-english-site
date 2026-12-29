// Copies the members of gcdrchinese.com and their numbers of 大悲咒共修. It is
// safe to run it again: it adds only what is new. An admin starts it in the
// dashboard, because the data must not go through the public repository.
import { createHash, randomUUID } from "node:crypto";
import { cleanEmail } from "./mail";
import { HOME_ZONE, isDate, MAX_COUNT, today } from "./mantra";
import { mantraService } from "./mantra-service";
import { AdminProblem } from "./problem";
import {
  ACTIVITY_TIME,
  cleanName,
  type Member,
  type MemberStatus,
} from "./service";
import { seconds, type Store } from "./store";

const STATUSES: MemberStatus[] = ["pending", "active", "disabled"];
const AT_ONCE = 10;
const MAX_ROWS = 2_000;

export interface OldMember {
  email: string;
  name: string;
  status: MemberStatus;
}

export interface OldCounter {
  /** The name on the old counter. Only this connects it with a member. */
  name: string;
  total: number;
  /** The first moment, for example "2026-01-31 10:20:30". With the name, it is
   * the key of the row in all runs. */
  first: string;
  /** The last day with a number, as 2026-12-31, at the temple */
  last?: string;
  /** The automatic number of each day, and its last day */
  daily?: number;
  until?: string;
}

export interface ImportInput {
  members: OldMember[];
  counters: OldCounter[];
  /** The last run: people use the new site now, so their automatic numbers
   * start here. In an earlier run, a day would count two times. */
  isLast: boolean;
  /** False: only shows what the import would do */
  write: boolean;
}

export interface ImportResult {
  members: { added: number; approved: number; same: number };
  counters: {
    added: number;
    changed: number;
    same: number;
    automatic: number;
    /** The sum of the old site, to compare with the number on its page */
    total: number;
  };
  /** Rows that need a person to look at them */
  problems: string[];
}

const usualName = (name: string) =>
  name.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();

async function inGroups<Row>(rows: Row[], work: (row: Row) => Promise<void>) {
  for (let i = 0; i < rows.length; i += AT_ONCE) {
    await Promise.all(rows.slice(i, i + AT_ONCE).map(work));
  }
}

/** A usable name. Some old names are an email address, which others must not see. */
const nameOf = (value: unknown, email: string) => {
  const name = String(value ?? "").trim();
  return (
    cleanName((name.includes("@") ? name.split("@")[0] : name).slice(0, 40)) ??
    cleanName(email.split("@")[0].slice(0, 40)) ??
    "Member"
  );
};

export async function importOldSite(
  store: Store,
  input: Partial<ImportInput> | null,
  admin: string,
): Promise<ImportResult> {
  const { members: oldMembers, counters: oldCounters } = input ?? {};
  if (
    !Array.isArray(oldMembers) ||
    !Array.isArray(oldCounters) ||
    oldMembers.length > MAX_ROWS ||
    oldCounters.length > MAX_ROWS
  ) {
    throw new AdminProblem("This is not the data of the old site.");
  }
  const write = input?.write === true;
  const isLast = input?.isLast === true;
  const result: ImportResult = {
    members: { added: 0, approved: 0, same: 0 },
    counters: { added: 0, changed: 0, same: 0, automatic: 0, total: 0 },
    problems: [],
  };

  // Null: two members have this name, so it does not say who it is
  const idOfName = new Map<string, string | null>();
  const seen = new Set<string>();

  const importMember = async (row: OldMember) => {
    const email = cleanEmail(row?.email);
    if (!email || !STATUSES.includes(row.status)) {
      result.problems.push(`Member not correct: ${row?.name || row?.email}`);
      return;
    }
    if (seen.has(email)) return;
    seen.add(email);

    const remember = (id: string) => {
      const name = usualName(String(row.name ?? ""));
      if (name) idOfName.set(name, idOfName.has(name) ? null : id);
    };

    const address = await store.get(`email#${email}`);
    if (address) {
      const id = String(address.memberId);
      remember(id);
      const member = (await store.get(id)) as Member | undefined;
      // This person registered on the new site too, and is known already
      if (member?.status === "pending" && row.status === "active") {
        result.members.approved++;
        if (write) {
          await store.change(id, { status: "active" });
          await log(id, "status-active", "Approved on the old site");
        }
      } else {
        result.members.same++;
      }
      return;
    }

    const now = new Date().toISOString();
    const member: Member = {
      id: `member#${randomUUID()}`,
      list: "members",
      sort: now,
      email,
      name: nameOf(row.name, email),
      status: row.status,
      createdAt: now,
    };
    remember(member.id);
    result.members.added++;
    if (!write) return;
    await store.create(member);
    if (!(await store.create({ id: `email#${email}`, memberId: member.id }))) {
      await store.take(member.id);
      throw new AdminProblem("Someone registered a moment ago. Start again.");
    }
    await log(member.id, "imported");
  };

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

  const mantra = mantraService(store).admin(admin);
  const keys = new Set<string>();

  const importCounter = async (row: OldCounter) => {
    const name = String(row?.name ?? "").trim();
    const isCorrect =
      name &&
      row.first &&
      Number.isSafeInteger(row.total) &&
      row.total >= 0 &&
      (row.last === undefined || isDate(row.last)) &&
      (row.until === undefined || isDate(row.until)) &&
      (row.daily === undefined ||
        (Number.isInteger(row.daily) &&
          row.daily >= 1 &&
          row.daily <= MAX_COUNT));
    if (!isCorrect) {
      result.problems.push(`Counter not correct: ${name}`);
      return;
    }
    const key = createHash("sha256")
      .update(`${name}\n${row.first}`)
      .digest("hex");
    if (keys.has(key)) {
      result.problems.push(`Counter is in the data two times: ${name}`);
      return;
    }
    keys.add(key);
    result.counters.total += row.total;

    const link = await store.get(`old-counter#${key}`);
    let personId = link && String(link.personId);
    if (!personId) {
      const memberId = idOfName.get(usualName(name));
      if (!memberId) {
        const why = memberId === null ? "Two members have" : "No member has";
        result.problems.push(
          `${why} the name "${name}". The counter comes without an account.`,
        );
      }
      personId = memberId ? memberId.replace("member#", "") : randomUUID();
      if (write) {
        await store.create({ id: `old-counter#${key}`, personId });
      }
    }

    const isOpen =
      isLast && row.daily && (!row.until || row.until >= today(HOME_ZONE));
    const change = await mantra.importOld(personId, {
      key,
      name: nameOf(name, "member"),
      isMember: Boolean(await isMemberId(personId)),
      total: row.total,
      first: String(row.first).slice(0, 10),
      last: row.last,
      auto: isOpen ? { daily: row.daily!, until: row.until } : undefined,
      write,
    });
    result.counters[change.type]++;
    if (change.startsAuto) result.counters.automatic++;
  };

  const newIds = new Set<string>();
  const isMemberId = async (id: string) =>
    newIds.has(id) || (await store.get(`member#${id}`)) !== undefined;

  await inGroups(oldMembers, importMember);
  for (const id of idOfName.values()) {
    if (id) newIds.add(id.replace("member#", ""));
  }
  // One at a time: two old counters can belong to one person
  for (const row of oldCounters) await importCounter(row);
  return result;
}
