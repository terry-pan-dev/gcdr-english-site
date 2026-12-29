// The language is set when the site is built. The Chinese build sets
// PUBLIC_SITE_LOCALE=zh (sites/zh/astro.config.mjs).
import { en, type Messages } from "./en";
import { zh } from "./zh";

export const isChinese = import.meta.env.PUBLIC_SITE_LOCALE === "zh";

export const htmlLang = isChinese ? "zh-Hant" : "en";

export const t: Messages = isChinese ? zh : en;

// Address of the list of posts
export const postsHref = isChinese ? "/all-posts" : "/blog";

export function formatDate(date: Date | string): string {
  return isChinese
    ? new Date(date).toLocaleDateString("zh-Hant", {
        year: "numeric",
        month: "long",
        day: "numeric",
        // The dates have no time zone, so do not move them to a different day
        timeZone: "UTC",
      })
    : new Date(date).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      });
}

// Puts values in a text: fill("Page {page}", { page: 2 })
export const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (match, key) => String(values[key] ?? match));

// Only staging sets the address of the other site (sst.config.ts)
export const isStaging = Boolean(import.meta.env.PUBLIC_OTHER_SITE_URL);

// The site in the other language
export const otherSiteUrl: string =
  import.meta.env.PUBLIC_OTHER_SITE_URL ||
  (isChinese ? "https://gcdr.org.au" : "https://cn.gcdr.org.au");
