const START = "/guan-yin-mantra";

/** The page of this site to open after the login. */
export const safeNext = (next: unknown): string =>
  typeof next === "string" &&
  next.length <= 200 &&
  /^\/[a-z0-9][a-z0-9/_-]*$/i.test(next)
    ? next
    : START;
