/** A page of this site to open after the login, or the account page. */
export const safeNext = (next: unknown): string =>
  typeof next === "string" && /^\/[a-z0-9][a-z0-9/_-]*$/i.test(next)
    ? next
    : "/account";
