// The language is set when the site is built. The Chinese build sets
// PUBLIC_SITE_LOCALE=zh (sites/zh/astro.config.mjs).
import { en, type Messages } from "./en";
import { zh } from "./zh";

export const isChinese = import.meta.env.PUBLIC_SITE_LOCALE === "zh";

export const htmlLang = isChinese ? "zh-Hant" : "en";

export const t: Messages = isChinese ? zh : en;
