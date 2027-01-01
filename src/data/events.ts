// Single source of truth for the GCDR events schedule.
// Any page that needs event info should import from here.
//
// Dates are ISO strings ("YYYY-MM-DD"). Display text such as "2 – 9 May"
// is generated from them, so the dates only ever need to be edited in one place.
// For a single-day event, leave out `end`.
//
// NOTE FOR ANYONE EDITING THIS SITE, INCLUDING AI ASSISTANTS:
// Never type an event's date, year or weekday as plain text into a page or component.
// Look the event up here by id and use the helpers below, so that changing a date in
// this one file updates every page that mentions the event:
//
//   const event = getEvent("amitabha-retreat-2026");
//   formatDateRange(event)                      ->  "5 – 11 December"
//   formatDateRange(event, { showYear: true })  ->  "5 – 11 December 2026"
//   formatLongDateRange(event)                  ->  "Saturday 5 December to Friday 11 December 2026"
//
// To change a date, edit `start` / `end` on the event below. If an event does not exist
// here yet, add it here first, then reference it by id. Times (`time`, `sessions`),
// links and notes for an event also live here and should be read from here too.
//
// To link an event to its own info page, set `href`. The schedule then shows the same
// "More information" link for every event that has one. Registration details belong
// on the event page itself, not here.
//
// Write the titles, times and notes in English. The Chinese text is in
// src/i18n/pages/events.ts, and a test finds each text that is not there.

import { isChinese } from "@/i18n";
import { pageText } from "@/i18n/page-text";
import zh from "@/i18n/pages/events";

const { tr } = pageText(isChinese ? zh : {});

export type Session = {
  time: string;
  label: string;
};

export type ScheduleEvent = {
  id: string;
  start: string; // first day, "YYYY-MM-DD"
  end?: string; // last day, "YYYY-MM-DD" (defaults to start)
  time?: string | string[];
  title: string;
  note?: string;
  zoomLink?: string;
  href?: string; // the event's own info page, e.g. "/events/2026/amitabha"
  sessions?: Session[];
  // Registration preview. Enabled forms are available without a separate opening date.
  registration?: { lunch?: boolean; overnight?: boolean };
};

export type MonthGroup = {
  key: string; // "YYYY-MM"
  label: string; // "February"
  events: ScheduleEvent[];
};

export type YearGroup = {
  year: string; // "2026"
  months: MonthGroup[];
};

const schedule: ScheduleEvent[] = [
  {
    id: "medicine-buddha-blessing-2026",
    start: "2026-02-16",
    time: "6:30 – 7:15 PM",
    title: "Medicine Buddha Blessing Ceremony & Candle Lighting",
  },
  {
    id: "lunar-new-year-eve-2026",
    start: "2026-02-16",
    time: "7:30 – 9:00 PM",
    title: "Lunar New Year Eve Performance",
  },
  {
    id: "medicine-buddha-repentance-2026",
    start: "2026-02-17",
    time: ["8:00 – 10:15 AM", "1:30 – 3:00 PM"],
    title: "Medicine Buddha Repentance",
  },
  {
    id: "kids-camp-2026",
    start: "2026-04-18",
    end: "2026-04-19",
    time: "Sat 3:00 PM – Sun 2:00 PM",
    title: "Gold Coast Dharma Realm Kids Camp",
    note: "Theme: Building Things Together. Ages 3–15. RSVP: gcdrkids@proton.me",
  },
  {
    id: "emperor-liang-2026",
    start: "2026-05-02",
    end: "2026-05-09",
    title: "Emperor Liang Jeweled Repentance",
    zoomLink:
      "https://drba-org.zoom.us/j/127598942?pwd=TYVEVfe6uBDy8WNaxawM1r0i66OBRc.1?pwd=TYVEVfe6uBDy8WNaxawM1r0i66OBRc.1",
    sessions: [
      { time: "8:00 – 10:15 AM", label: "Emperor Liang Jeweled Repentance" },
      {
        time: "1:00 – 3:30 PM",
        label: "Emperor Liang Jeweled Repentance & Transference of Merits",
      },
      { time: "7:00 – 8:00 PM", label: "Dharma Talks" },
    ],
  },
  {
    id: "three-refuges-five-precepts-2026",
    start: "2026-05-05",
    time: "6:30 – 8:00 PM",
    title: "Three Refuges & Five Precepts Transmission Ceremony",
  },
  {
    id: "shurangama-retreat-2026",
    start: "2026-05-11",
    end: "2026-05-17",
    title: "Shurangama Mantra Recitation Retreat",
    zoomLink:
      "https://drba-org.zoom.us/j/127598942?pwd=TYVEVfe6uBDy8WNaxawM1r0i66OBRc.1?pwd=TYVEVfe6uBDy8WNaxawM1r0i66OBRc.1",
  },
  {
    id: "buddha-birthday-2026",
    start: "2026-05-24",
    time: "8:00 – 10:00 AM",
    title: "Shakyamuni Buddha's Birthday Celebration",
  },
  {
    id: "flower-garland-2026",
    start: "2026-06-13",
    end: "2026-07-11",
    title: "Flower Garland Sutra Recitation",
    note: "Schedule details to be confirmed.",
  },
  {
    id: "guan-yin-chinese-2026",
    start: "2026-07-26",
    end: "2026-08-01",
    time: ["8:00 – 9:30 AM", "1:30 – 3:30 PM"],
    title: "Guan Yin Retreat (Chinese)",
  },
  {
    id: "meditation-retreat-2026",
    start: "2026-08-07",
    end: "2026-08-16",
    title:
      "10-Day Meditation Retreat (In Cantonese with Mandarin and English Translation)",
  },
  {
    id: "ullambana-2026",
    start: "2026-08-22",
    time: "8:00 – 9:30 AM",
    title: "Celebration of Ullambana",
  },
  {
    id: "earth-store-2026",
    start: "2026-08-23",
    end: "2026-09-08",
    title: "Earth Store Sutra Recitation",
  },
  {
    id: "guan-yin-english-2026",
    start: "2026-10-24",
    end: "2026-10-31",
    title: "Guan Yin Recitation Retreat (English)",
    note: "Evening sessions (7:00 – 8:30 PM, 25 – 30 October) are broadcast online.",
    zoomLink:
      "https://drba-org.zoom.us/j/127598942?pwd=TYVEVfe6uBDy8WNaxawM1r0i66OBRc.1",
    href: "/events/2026/guan-yin-english",
  },
  {
    id: "amitabha-retreat-2026",
    registration: { overnight: true },
    start: "2026-12-05",
    end: "2026-12-11",
    time: ["8:00 – 10:00 AM", "1:30 – 3:30 PM"],
    title: "Amitabha Buddha Recitation Retreat",
    href: "/events/2026/amitabha",
  },
  {
    id: "shurangama-12-hour-2027",
    registration: { lunch: true },
    start: "2027-01-01",
    time: "8:00 AM – 8:00 PM",
    href: "/events/2027/new-year-shurangama",
    title:
      "Making Wishes and Ringing the Bell: 12-Hour Shurangama Mantra Recitation",
  },
  {
    id: "medicine-buddha-blessing-2027",
    start: "2027-02-05",
    time: "6:00 – 6:45 PM",
    title: "Medicine Buddha Blessing Ceremony & Candle Lighting",
  },
  {
    id: "lunar-new-year-eve-2027",
    start: "2027-02-05",
    time: "7:00 – 8:30 PM",
    title: "Lunar New Year Eve Performance",
  },
  {
    id: "medicine-buddha-repentance-2027",
    start: "2027-02-06",
    time: ["8:00 – 10:15 AM", "1:30 – 3:00 PM"],
    title: "Medicine Buddha Repentance",
  },
  {
    id: "lotus-sutra-retreat-2027",
    start: "2027-03-20",
    end: "2027-03-26",
    time: "7:00 AM – 7:00 PM",
    title: "Lotus Sutra Recitation Retreat",
  },
  {
    id: "shurangama-retreat-2027",
    start: "2027-04-10",
    end: "2027-04-16",
    time: "8:00 AM – 8:00 PM",
    title: "Shurangama Mantra Recitation Retreat",
  },
  {
    id: "three-refuges-five-precepts-2027",
    start: "2027-04-17",
    time: "2:00 – 4:00 PM",
    title: "Transmission of the Three Refuges & Five Precepts",
  },
  {
    id: "guan-yin-hall-ground-breaking-2027",
    start: "2027-04-18",
    time: "8:00 – 10:00 AM",
    title: "Groundbreaking Ceremony for the Guan Yin Hall",
    href: "/guan-yin-hall",
  },
  {
    id: "emperor-liang-2027",
    start: "2027-04-19",
    end: "2027-04-26",
    time: ["8:00 – 10:15 AM", "1:30 – 3:45 PM"],
    title: "Emperor Liang Jeweled Repentance",
  },
  {
    id: "buddha-birthday-2027",
    start: "2027-05-08",
    time: "8:00 – 10:00 AM",
    title: "Shakyamuni Buddha's Birthday Celebration / Bathing Buddha Festival",
  },
  {
    id: "avatamsaka-retreat-2027",
    start: "2027-06-12",
    end: "2027-06-30",
    title: "19-Day Avatamsaka Sutra Recitation Retreat",
  },
  {
    id: "chan-retreat-2027",
    start: "2027-07-31",
    end: "2027-08-06",
    title: "7-Day Chan Meditation Retreat",
  },
  {
    id: "ullambana-2027",
    start: "2027-08-14",
    time: "8:00 – 10:00 AM",
    title: "Celebration of Ullambana",
  },
  {
    id: "earth-store-2027",
    start: "2027-08-14",
    end: "2027-08-30",
    title: "49-Book Earth Store Sutra Recitation Retreat",
  },
  {
    id: "guan-yin-english-2027",
    start: "2027-10-18",
    end: "2027-10-24",
    title: "Guan Yin Recitation Retreat (English)",
  },
  {
    id: "amitabha-retreat-2027",
    registration: { overnight: true, lunch: true },
    start: "2027-12-12",
    end: "2027-12-18",
    time: ["8:00 – 10:00 AM", "1:30 – 3:30 PM"],
    title: "Amitabha Buddha Recitation Retreat",
  },
  {
    id: "shurangama-12-hour-2028",
    start: "2028-01-01",
    time: "8:00 AM – 8:00 PM",
    title:
      "Making Wishes and Ringing the Bell: 12-Hour Shurangama Mantra Recitation",
  },
];

const translate = <T extends string | string[] | undefined>(text: T): T =>
  (Array.isArray(text) ? text.map(tr) : text && tr(text)) as T;

export const events: ScheduleEvent[] = schedule.map((event) => ({
  ...event,
  title: tr(event.title),
  time: translate(event.time),
  note: translate(event.note),
  sessions: event.sessions?.map(({ time, label }) => ({
    time: tr(time),
    label: tr(label),
  })),
}));

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const TIME_ZONE = "Australia/Brisbane";

/** Today's date in Brisbane as "YYYY-MM-DD" (the en-CA locale produces this format). */
export const getToday = (): string =>
  new Date().toLocaleDateString("en-CA", { timeZone: TIME_ZONE });

const endOf = (e: ScheduleEvent) => e.end ?? e.start;

/** An event is past once its last day has finished, so it stays visible all through its final day. */
export const isPast = (e: ScheduleEvent, today: string): boolean =>
  endOf(e) < today;

export const getUpcomingEvents = (
  list: ScheduleEvent[] = events,
  today: string = getToday(),
): ScheduleEvent[] => list.filter((e) => !isPast(e, today));

/** Looks up one event by id. Throws if the id is missing, so a renamed or deleted event fails the build instead of showing a blank date. */
export function getEvent(id: string): ScheduleEvent {
  const event = events.find((e) => e.id === id);
  if (!event) {
    throw new Error(`Event "${id}" was not found in src/data/events.ts`);
  }
  return event;
}

// Dates are parsed and formatted in UTC so the visitor's time zone can never shift the day.
const format = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(isChinese ? "zh-TW" : "en-AU", {
    ...options,
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));

const fullDate = (iso: string, showYear: boolean) =>
  format(iso, {
    day: "numeric",
    month: "long",
    ...(showYear ? { year: "numeric" } : {}),
  });

/**
 * "16 February", "2 – 9 May", "13 June – 11 July".
 * Pass { showYear: true } for "5 – 11 December 2026". A range that crosses into a new year always shows both years.
 */
export function formatDateRange(
  e: ScheduleEvent,
  { showYear = false }: { showYear?: boolean } = {},
): string {
  const start = e.start;
  const end = endOf(e);

  if (start === end) return fullDate(start, showYear);

  // 12月5日至11日, 6月13日至7月11日. The year comes first, and only one time.
  if (isChinese) {
    const crossesYear = start.slice(0, 4) !== end.slice(0, 4);
    const lastDay =
      start.slice(0, 7) === end.slice(0, 7)
        ? format(end, { day: "numeric" })
        : fullDate(end, crossesYear);
    return `${fullDate(start, showYear || crossesYear)}至${lastDay}`;
  }

  if (start.slice(0, 4) !== end.slice(0, 4)) {
    return `${fullDate(start, true)} – ${fullDate(end, true)}`;
  }

  if (start.slice(0, 7) === end.slice(0, 7)) {
    return `${format(start, { day: "numeric" })} – ${fullDate(end, showYear)}`;
  }

  return `${fullDate(start, false)} – ${fullDate(end, showYear)}`;
}

const withWeekday = (iso: string, showYear: boolean) =>
  isChinese
    ? `${fullDate(iso, showYear)}（${format(iso, { weekday: "long" })}）`
    : `${format(iso, { weekday: "long" })} ${fullDate(iso, showYear)}`;

/** "Saturday 5 December to Friday 11 December 2026", or "Saturday 5 December 2026" for a single day. */
export function formatLongDateRange(e: ScheduleEvent): string {
  const start = e.start;
  const end = endOf(e);

  if (start === end) return withWeekday(start, true);

  const crossesYear = start.slice(0, 4) !== end.slice(0, 4);
  if (isChinese) {
    return `${withWeekday(start, true)}至${withWeekday(end, crossesYear)}`;
  }
  return `${withWeekday(start, crossesYear)} to ${withWeekday(end, true)}`;
}

/** Sorts events by start date, then groups them by start year and start month. */
export function groupByYear(list: ScheduleEvent[]): YearGroup[] {
  const sorted = [...list].sort((a, b) => a.start.localeCompare(b.start));
  const years: YearGroup[] = [];

  for (const e of sorted) {
    const year = e.start.slice(0, 4);
    const monthKey = e.start.slice(0, 7);

    let yearGroup = years[years.length - 1];
    if (!yearGroup || yearGroup.year !== year) {
      yearGroup = { year, months: [] };
      years.push(yearGroup);
    }

    let month = yearGroup.months[yearGroup.months.length - 1];
    if (!month || month.key !== monthKey) {
      month = {
        key: monthKey,
        label: format(e.start, { month: "long" }),
        events: [],
      };
      yearGroup.months.push(month);
    }

    month.events.push(e);
  }

  return years;
}
