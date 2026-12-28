import { isChinese } from "../../i18n";

// The counter of 大悲咒共修 is only on the Chinese site
const START = isChinese ? "/guan-yin-mantra" : "/account";

/** The page of this site to open after the login. */
export const safeNext = (next: unknown): string =>
  typeof next === "string" &&
  next.length <= 200 &&
  /^\/[a-z0-9][a-z0-9/_-]*$/i.test(next)
    ? next
    : START;
