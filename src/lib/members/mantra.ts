// The numbers of 大悲咒共修, without a database. A day of a person has one
// number: the number that the person reported, or else the automatic number.
// Automatic numbers are calculated from the dates. There is no daily job, so a
// day cannot be missed or counted two times.

export const GOAL = 10_000_000;
export const MAX_COUNT = 1_000; // for one day
export const HOME_ZONE = "Australia/Brisbane";

export interface AutoCount {
  daily: number;
  /** The first and the last day, as 2026-12-31 */
  from: string;
  until?: string;
}

export interface Count {
  /** The day that is open. The person can still change its number. */
  date: string;
  /** The sum of all days before `date` */
  saved: number;
  /** The number that the person reported for `date` */
  reported?: number;
  auto?: AutoCount;
  /** The last day before `date` that has a number */
  last?: string;
}

const DAY = 24 * 60 * 60 * 1000;
const dayNumber = (date: string) => Date.parse(date) / DAY;
const dateOf = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);

export const dayAfter = (date: string) => dateOf(dayNumber(date) + 1);

export function isDate(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) &&
    dateOf(dayNumber(value)) === value
  );
}

export function isZone(value: unknown): value is string {
  try {
    new Intl.DateTimeFormat("en", { timeZone: String(value) });
    return typeof value === "string";
  } catch {
    return false;
  }
}

/** The date at this place now. */
export function today(zone: string, now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

const isAutoDay = (auto: AutoCount | undefined, date: string) =>
  auto !== undefined &&
  date >= auto.from &&
  (!auto.until || date <= auto.until);

/** False after the last day of the automatic number. */
export const isAutoOn = ({ auto, date }: Count) =>
  auto !== undefined && (!auto.until || date <= auto.until);

export const countOfDay = (count: Count) =>
  count.reported ?? (isAutoDay(count.auto, count.date) ? count.auto!.daily : 0);

export const totalOf = (count: Count) => count.saved + countOfDay(count);

export const lastDayOf = (count: Count) =>
  countOfDay(count) > 0 ? count.date : count.last;

/** Closes all days before `date`. A person who travels never goes back a day. */
export function moveTo(count: Count, date: string): Count {
  if (date <= count.date) return count;
  const { auto } = count;
  let saved = totalOf(count);
  let last = lastDayOf(count);

  if (auto) {
    // The full days between the open day and the new day
    const first = Math.max(dayNumber(count.date) + 1, dayNumber(auto.from));
    const end = Math.min(
      dayNumber(date) - 1,
      auto.until ? dayNumber(auto.until) : Infinity,
    );
    if (end >= first) {
      saved += (end - first + 1) * auto.daily;
      last = dateOf(end);
    }
  }
  return { date, saved, auto, last };
}

/** The number of the open day. It replaces the earlier number of that day. */
export const report = (count: Count, reported: number): Count => ({
  ...count,
  reported,
});

/** Starts, changes or stops the automatic number. A stop keeps the open day. */
export function setAuto(
  count: Count,
  auto: Omit<AutoCount, "from"> | null,
): Count {
  return auto
    ? { ...count, auto: { ...auto, from: count.date } }
    : { ...count, reported: countOfDay(count), auto: undefined };
}

/** A correction by an admin. */
export function setTotal(count: Count, total: number): Count {
  const day = countOfDay(count);
  return total >= day
    ? { ...count, saved: total - day }
    : { ...count, saved: 0, reported: total };
}
