// The people of 大悲咒共修 in the Members table: "counter#<id>" holds the
// numbers of a person, and "history#..." each change. The id is the id of the
// member, or a new one for a person without an account.
import { randomUUID } from "node:crypto";
import { AdminProblem } from "./problem";
import {
  countOfDay,
  dayAfter,
  GOAL,
  HOME_ZONE,
  isAutoOn,
  isDate,
  isZone,
  lastDayOf,
  MAX_COUNT,
  moveTo,
  report,
  setAuto,
  setTotal,
  today,
  totalOf,
  type AutoCount,
  type Count,
} from "./mantra";
import { cleanName, MemberProblem, type Member } from "./service";
import { seconds, type Item, type Store } from "./store";

const LIST = "counters";
const HISTORY = "mantra-history";
const HISTORY_LENGTH = 200;
const CHANGES_PER_HOUR = 30;
const MAX_TOTAL = 1_000_000_000;

interface Counter extends Item {
  /** Time of the last saved count or automatic count setting. */
  sort: string;
  name: string;
  zone: string;
  count: Count;
  since: string;
  /** Goes up with each change of the numbers, so that no change is lost */
  version: number;
  /** Not in the list for members. The numbers stay in the total. */
  hidden?: boolean;
  /** False for a person without an account */
  isMember: boolean;
  /** The totals of the old site that are in the numbers, by the key of the row */
  imported?: Record<string, number>;
}

/** A row of the old site (import.ts). */
export interface OldNumbers {
  key: string;
  name: string;
  isMember: boolean;
  total: number;
  first: string;
  last?: string;
  auto?: Omit<AutoCount, "from">;
  write: boolean;
}

/** A person as the members see it: no email. */
export interface PersonRow {
  id: string;
  name: string;
  today: number;
  total: number;
  since: string;
  last?: string;
  /** The website adds a number each day. The number is not for others. */
  isAuto: boolean;
}

export interface AdminPersonRow extends PersonRow {
  auto?: AutoCount;
  zone: string;
  hidden: boolean;
  isMember: boolean;
}

export interface Overview<Row = PersonRow> {
  goal: number;
  total: number;
  today: number;
  people: Row[];
}

export interface HistoryRow {
  id: string;
  time: string;
  personId: string;
  action: string;
  before: number;
  after: number;
  /** The day of the person, and the time zone */
  date: string;
  zone: string;
  detail?: string;
  reason?: string;
  admin?: string;
}

const PREFIX = "counter#";
const memberKey = (id: string) => `member#${id}`;

const isCount = (value: unknown, min: number, max: number): value is number =>
  Number.isInteger(value) && Number(value) >= min && Number(value) <= max;

// An empty value means no end date. Null: not a date.
const endDate = (value: unknown) =>
  value ? (isDate(value) ? value : null) : undefined;

// The numbers of now, also when nobody changed them for some days
const current = (counter: Counter): Counter => ({
  ...counter,
  count: moveTo(counter.count, today(counter.zone)),
});

const toRow = (counter: Counter): AdminPersonRow => {
  const { count, name, since, zone, hidden, isMember } = current(counter);
  return {
    id: counter.id.slice(PREFIX.length),
    name,
    today: countOfDay(count),
    total: totalOf(count),
    since,
    last: lastDayOf(count),
    isAuto: isAutoOn(count),
    auto: count.auto,
    zone,
    hidden: Boolean(hidden),
    isMember,
  };
};

/** The text for the history, for example "108 each day until 2026-12-31". */
const describeAuto = (auto: Count["auto"]) =>
  auto && `${auto.daily} each day${auto.until ? ` until ${auto.until}` : ""}`;

export function mantraService(store: Store) {
  const newCounter = (id: string, name: string, zone: string): Counter => ({
    id: PREFIX + id,
    list: LIST,
    sort: new Date().toISOString(),
    name,
    zone,
    count: { date: today(zone), saved: 0 },
    since: today(zone),
    version: 0,
    isMember: true,
  });

  const log = (
    before: Counter,
    after: Counter,
    entry: Pick<HistoryRow, "action" | "detail" | "reason" | "admin">,
  ) =>
    store.create({
      id: `history#${randomUUID()}`,
      list: HISTORY,
      memberId: memberKey(before.id.slice(PREFIX.length)),
      sort: new Date().toISOString(),
      before: totalOf(before.count),
      after: totalOf(after.count),
      date: after.count.date,
      zone: after.zone,
      ...entry,
    });

  // Reads, changes and saves. When another request was faster, it starts again.
  const update = async (
    read: () => Promise<Counter>,
    change: (counter: Counter) => Counter,
  ) => {
    for (let attempt = 0; attempt < 5; attempt++) {
      const saved = await read();
      const before = current(saved);
      const after = {
        ...change(before),
        sort: new Date().toISOString(),
        version: saved.version + 1,
      };
      const isSaved = await store.change(
        saved.id,
        {
          sort: after.sort,
          count: after.count,
          zone: after.zone,
          since: after.since,
          imported: after.imported,
          version: after.version,
        },
        saved.version,
      );
      if (isSaved) return { before, after };
    }
    throw new Error("Too many changes at the same time");
  };

  const readCounter = async (id: string) => {
    const counter = await store.get(PREFIX + id);
    if (!counter) throw new AdminProblem("This person does not exist.");
    return counter as Counter;
  };

  const readAll = async (fresh?: Counter) => {
    const items = (await store.find("list", LIST)) as Counter[];
    // The index can be a moment behind the table
    const others = items.filter((item) => item.id !== fresh?.id);
    return (fresh ? [...others, fresh] : others)
      .sort((a, b) => b.sort.localeCompare(a.sort) || a.id.localeCompare(b.id))
      .map(toRow);
  };

  const sum = <Row extends PersonRow>(
    rows: PersonRow[],
    people: Row[],
  ): Overview<Row> => ({
    goal: GOAL,
    total: rows.reduce((total, row) => total + row.total, 0),
    today: rows.reduce((total, row) => total + row.today, 0),
    people,
  });

  /** The page of members, and the automatic number of this member. */
  const overview = async (member: Member, changed?: Counter) => {
    const id = member.id.slice(memberKey("").length);
    const own =
      changed ?? ((await store.get(PREFIX + id)) as Counter | undefined);
    const rows = await readAll(own);
    const people = rows
      .filter((row) => !row.hidden || row.id === id)
      // Imports can be old, and automatic counts advance without a save.
      // Use the displayed day, then put today's counts before zeroes.
      // The stable sort keeps the save order from readAll for ties.
      .sort(
        (a, b) =>
          (b.last ?? "").localeCompare(a.last ?? "") ||
          Number(b.today > 0) - Number(a.today > 0),
      )
      .map(({ id, name, today, total, since, last, isAuto }) => ({
        id,
        name,
        today,
        total,
        since,
        last,
        isAuto,
      }));
    return { ...sum(rows, people), id, auto: own && toRow(own).auto };
  };

  const changeOwn = async (
    member: Member,
    zone: unknown,
    action: string,
    detail: string | undefined,
    change: (count: Count) => Count,
  ) => {
    const window = Math.floor(seconds() / 3600);
    const used = await store.count(
      `limit#mantra#${member.id}#${window}`,
      (window + 2) * 3600,
    );
    if (used > CHANGES_PER_HOUR) throw new MemberProblem("limit");

    const place = isZone(zone) ? zone : HOME_ZONE;
    const id = member.id.slice(memberKey("").length);
    const { before, after } = await update(
      async () => {
        const saved = await store.get(PREFIX + id);
        if (saved) return saved as Counter;
        const counter = newCounter(id, member.name, place);
        await store.create(counter);
        return readCounter(id);
      },
      (counter) => ({
        ...counter,
        zone: place,
        // The server knows the date. The browser gives the time zone only.
        count: change(moveTo(counter.count, today(place))),
      }),
    );
    await log(before, after, { action, detail });
    return overview(member, after);
  };

  /**
   * Gives the numbers of a person without an account to a member. The person
   * goes away only at the end, so after an error an admin can do it again: it
   * does not add the numbers two times.
   */
  const connect = async (personId: string, memberId: string, admin: string) => {
    const saved = await readCounter(personId);
    if (saved.isMember) {
      throw new AdminProblem("This person has an account already.");
    }
    const member = (await store.get(memberKey(memberId))) as Member | undefined;
    if (!member) throw new AdminProblem("This member does not exist.");

    const person = current(saved);
    const total = totalOf(person.count);
    await store.create({
      ...newCounter(memberId, member.name, person.zone),
      since: person.since,
    });
    const { before, after } = await update(
      () => readCounter(memberId),
      (counter) => {
        const { count } = counter;
        const added = counter.imported?.[saved.id] ?? 0;
        const { auto } = person.count;
        return {
          ...counter,
          since: person.since < counter.since ? person.since : counter.since,
          imported: {
            ...counter.imported,
            ...person.imported,
            [saved.id]: total,
          },
          count: {
            ...count,
            saved: Math.max(0, count.saved + total - added),
            last: [count.last, lastDayOf(person.count)]
              .filter((day) => day !== undefined)
              .sort()
              .at(-1),
            // The total has the number of today already
            auto:
              count.auto ??
              (auto && { ...auto, from: dayAfter(person.count.date) }),
          },
        };
      },
    );
    await log(before, after, {
      action: "connected",
      detail: person.name,
      admin,
    });

    // The next import of the old site changes the numbers of the member
    for (const key of Object.keys(person.imported ?? {})) {
      await store.change(`old-counter#${key}`, { personId: memberId });
    }
    for (const { id } of await store.find("memberId", memberKey(personId))) {
      await store.change(id, { memberId: memberKey(memberId) });
    }
    await store.take(saved.id);
    return toRow(after);
  };

  return {
    overview: (member: Member) => overview(member),

    /** The number of today. A second report replaces the first one. */
    async report(member: Member, input: { count?: unknown; zone?: unknown }) {
      const { count, zone } = input;
      if (!isCount(count, 0, MAX_COUNT)) throw new MemberProblem("count");
      return changeOwn(member, zone, "report", String(count), (now) =>
        report(now, count),
      );
    },

    /** Starts or changes the automatic number. Without `daily` it stops. */
    async setAuto(
      member: Member,
      input: { daily?: unknown; until?: unknown; zone?: unknown },
    ) {
      const { daily, zone } = input;
      if (daily === null) {
        return changeOwn(member, zone, "auto-stop", undefined, (now) =>
          setAuto(now, null),
        );
      }
      if (!isCount(daily, 1, MAX_COUNT)) throw new MemberProblem("count");
      const until = endDate(input.until);
      if (until === null) throw new MemberProblem("date");
      const auto = { daily, until };
      return changeOwn(
        member,
        zone,
        "auto",
        describeAuto({ ...auto, from: "" }),
        (now) => {
          if (until && until < now.date) throw new MemberProblem("date");
          return setAuto(now, auto);
        },
      );
    },

    /** What an admin can do. */
    admin: (admin: string) => ({
      async list(): Promise<Overview<AdminPersonRow>> {
        const rows = await readAll();
        rows.sort((a, b) => b.total - a.total);
        return sum(rows, rows);
      },

      async history(personId?: string): Promise<HistoryRow[]> {
        const items = personId
          ? (await store.find("memberId", memberKey(personId)))
              .filter((item) => item.id.startsWith("history#"))
              .slice(0, HISTORY_LENGTH)
          : await store.find("list", HISTORY, HISTORY_LENGTH);
        return items.map(({ list: _, sort, memberId, ...item }) => ({
          ...(item as unknown as HistoryRow),
          time: String(sort),
          personId: String(memberId).slice(memberKey("").length),
        }));
      },

      /**
       * Puts the total of the old site into the numbers of a person. A later
       * run replaces the earlier total, and keeps what the new site counted.
       */
      async importOld(id: string, old: OldNumbers) {
        const saved = (await store.get(PREFIX + id)) as Counter | undefined;
        const before = saved?.imported?.[old.key];
        const startsAuto = Boolean(old.auto && !saved?.count.auto);
        const type =
          before === undefined
            ? ("added" as const)
            : before === old.total && !startsAuto
              ? ("same" as const)
              : ("changed" as const);
        if (!old.write || type === "same") return { type, startsAuto };

        if (!saved) {
          await store.create({
            ...newCounter(id, old.name, HOME_ZONE),
            since: old.first,
            isMember: old.isMember,
          });
        }
        const result = await update(
          () => readCounter(id),
          (counter) => {
            const difference = old.total - (counter.imported?.[old.key] ?? 0);
            const { count } = counter;
            const next: Count = {
              ...count,
              saved: Math.max(0, count.saved + difference),
              last: [count.last, old.last]
                .filter((day) => day !== undefined)
                .sort()
                .at(-1),
            };
            if (old.auto && !count.auto) {
              // The old site counted the last day already
              const from =
                old.last && old.last >= count.date
                  ? dayAfter(old.last)
                  : count.date;
              next.auto = { ...old.auto, from };
            }
            return {
              ...counter,
              count: next,
              since: old.first < counter.since ? old.first : counter.since,
              imported: { ...counter.imported, [old.key]: old.total },
            };
          },
        );
        await log(result.before, result.after, { action: "imported", admin });
        return { type, startsAuto };
      },

      /** Adds a person without an account. */
      async add(input: { name?: unknown }) {
        const name = cleanName(input.name);
        if (!name) {
          throw new AdminProblem("The name needs 1 to 40 characters.");
        }
        const counter = {
          ...newCounter(randomUUID(), name, HOME_ZONE),
          isMember: false,
        };
        await store.create(counter);
        await log(counter, counter, { action: "added", admin });
        return toRow(counter);
      },

      async change(
        id: string,
        input: {
          total?: unknown;
          /** The total that the admin saw */
          oldTotal?: unknown;
          reason?: unknown;
          auto?: { daily?: unknown; until?: unknown } | null;
          hidden?: unknown;
          /** The id of the member who gets the numbers */
          memberId?: unknown;
        },
      ) {
        if (input.memberId !== undefined) {
          return connect(id, String(input.memberId), admin);
        }
        const reason = String(input.reason ?? "").trim();

        if (input.hidden !== undefined) {
          const counter = await readCounter(id);
          const hidden = input.hidden === true;
          await store.change(counter.id, { hidden });
          const action = hidden ? "hidden" : "shown";
          await log(current(counter), current(counter), { action, admin });
          return toRow({ ...counter, hidden });
        }

        if (!reason || reason.length > 200) {
          throw new AdminProblem("The reason needs 1 to 200 characters.");
        }

        if (input.total !== undefined) {
          const { total, oldTotal } = input;
          if (!isCount(total, 0, MAX_TOTAL)) {
            throw new AdminProblem("The total must be a whole number.");
          }
          const { before, after } = await update(
            () => readCounter(id),
            (counter) => {
              if (totalOf(counter.count) !== oldTotal) {
                throw new AdminProblem(
                  "This total changed a moment ago. Load the list again and check the number.",
                );
              }
              return { ...counter, count: setTotal(counter.count, total) };
            },
          );
          await log(before, after, { action: "corrected", reason, admin });
          return toRow(after);
        }

        if (input.auto === undefined) {
          throw new AdminProblem("There is nothing to change.");
        }
        const daily = input.auto?.daily;
        const until = endDate(input.auto?.until);
        if (input.auto && !isCount(daily, 1, MAX_COUNT)) {
          throw new AdminProblem(
            `The daily number must be from 1 to ${MAX_COUNT}.`,
          );
        }
        if (until === null) {
          throw new AdminProblem("The end date is not correct.");
        }
        const { before, after } = await update(
          () => readCounter(id),
          (counter) => {
            if (until && until < counter.count.date) {
              throw new AdminProblem("The end date is in the past.");
            }
            const auto = input.auto ? { daily: Number(daily), until } : null;
            return { ...counter, count: setAuto(counter.count, auto) };
          },
        );
        await log(before, after, {
          action: input.auto ? "auto" : "auto-stop",
          detail: describeAuto(after.count.auto),
          reason,
          admin,
        });
        return toRow(after);
      },
    }),
  };
}

export type MantraService = ReturnType<typeof mantraService>;
export type MemberOverview = Awaited<ReturnType<MantraService["overview"]>>;

/** Keeps the name in the list the same as the name of the member. */
export const renameCounter = (store: Store, id: string, name: string) =>
  store.change(PREFIX + id, { name });

/** The account is deleted: the numbers stay in the total, without the name. */
export const forgetCounter = (store: Store, id: string) =>
  store.change(PREFIX + id, {
    name: "Deleted member",
    hidden: true,
    isMember: false,
  });
