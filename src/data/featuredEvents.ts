// Content for the FeaturedEvent card (home page and events page).
//
// Dates, links and times are NOT stored here. Each entry points to an event in
// src/data/events.ts by id, and the dates come from there. Never type a date in this file.
//
// HOW IT WORKS
// The card shows the first entry below (ordered by the event's start date) whose event has
// not finished yet. An event stays featured through its last day and drops off the day after.
// If every featured event is in the past, the card is hidden.
//
// TO FEATURE A NEW EVENT
// 1. Make sure the event exists in src/data/events.ts.
// 2. Add one entry to `featuredEvents` below. Order does not matter.
//
// OPTIONAL FIELDS (leave them out and that line, and its divider, is simply not shown):
// subtitle, tagline, ledBy, href, linkText, imageClassName

import type { ImageMetadata } from "astro";
import amitabhaImage from "@/assets/Amituofo.webp";
import guanYinImage from "@/assets/GuanYinRetreat.webp";
import shurangamaBellImage from "@/assets/ShurangamaBell.webp";
import shurangamaBellMobileImage from "@/assets/ShurangamaBellMobile.webp";
import { getEvent, getToday, isPast, type ScheduleEvent } from "@/data/events";
import { isChinese } from "@/i18n";
import { pageText } from "@/i18n/page-text";
import zh from "@/i18n/pages/featuredEvents";

const { tr } = pageText(isChinese ? zh : {});

export type FeaturedEventContent = {
  /** Must match an event id in src/data/events.ts */
  eventId: string;
  /** Small label above the title, e.g. "Featured Retreat" */
  label: string;
  title: string;
  /** Italic line directly under the title, e.g. a Chinese name or secondary title */
  subtitle?: string;
  /** Chinese title name, use instead of subtitle so it isn't in italics */
  chineseTitle?: string;
  /** Italic line under the dates */
  tagline?: string;
  description: string;
  /** Names only. The card adds "Led by " in front. */
  ledBy?: string;
  image: ImageMetadata;
  mobileImage?: ImageMetadata;
  imageAlt: string;
  /** Tailwind classes for cropping, e.g. "object-[center_45%]" */
  imageClassName?: string;
  /** Defaults to the event's own href in events.ts */
  href?: string;
  /** Defaults to "View event" */
  linkText?: string;
};

export const featuredEvents: FeaturedEventContent[] = [
  {
    eventId: "guan-yin-english-2026",
    label: tr("Upcoming Retreat"),
    title: tr("Listen to the Heart"),
    subtitle: tr("Guan Yin Meditation Retreat"),
    tagline: tr("When was the last time we really listened?"),
    description: tr(
      "Slow down and explore the practice of deep listening. Listen to the body, the heart, the natural world, and the stillness within. A week of meditation, reflection, nature and Buddhist teachings at Gold Coast Dharma Realm.",
    ),
    ledBy: tr("Rev. Heng Sure, Ven. Jin Chuan, Ven. Jin Wei & other monastics"),
    image: guanYinImage,
    imageAlt: tr("Guan Yin Bodhisattva at Gold Coast Dharma Realm"),
    imageClassName: "object-[center_20%] md:object-[center_30%]",
    linkText: tr("View retreat"),
  },
  {
    eventId: "amitabha-retreat-2026",
    label: tr("Upcoming Retreat"),
    title: tr("Amitabha Recitation Retreat"),
    chineseTitle: "彌陀七法會",
    //tagline: "A traditional week of recitation and cultivation",
    description: tr(
      "Seven days devoted to reciting Na Mo Amituofo with the monastic community, with a Dharma talk each evening. Chanting in Chinese, with English translation for Dharma talks. Join in person or live on Zoom.",
    ),
    ledBy: tr("Dharma Master Heng Yang"),
    image: amitabhaImage,
    imageAlt: tr("Amitabha Buddha statue at Gold Coast Dharma Realm"),
    imageClassName: "object-[center_25%]",
    linkText: tr("View retreat"),
  },
  {
    eventId: "shurangama-12-hour-2027",
    label: tr("New Year's Day Event"),
    title: tr("Making Wishes and Ringing the Bell"),
    subtitle: tr("12-Hour Shurangama Mantra Recitation"),
    description: tr(
      "Everyone is welcome to join us on New Year's Day. Come and ring the Shurangama Bell and make a wish for the new year, or join twelve hours of Shurangama Mantra recitation, praying for world peace and for the Buddha's teachings to remain in the world.",
    ),
    image: shurangamaBellImage,
    mobileImage: shurangamaBellMobileImage,
    imageAlt: tr("Ringing the Shurangama Bell at Gold Coast Dharma Realm"),
    linkText: tr("View event"),
  },
];

export type FeaturedSelection = {
  content: FeaturedEventContent;
  event: ScheduleEvent;
};

/**
 * Returns the featured event to show on the given day ("YYYY-MM-DD", Brisbane time),
 * or null if every featured event has finished.
 */
export function getFeaturedEvent(
  today: string = getToday(),
): FeaturedSelection | null {
  const candidates = featuredEvents
    .map((content) => ({ content, event: getEvent(content.eventId) }))
    .filter(({ event }) => !isPast(event, today))
    .sort((a, b) => a.event.start.localeCompare(b.event.start));

  return candidates[0] ?? null;
}
