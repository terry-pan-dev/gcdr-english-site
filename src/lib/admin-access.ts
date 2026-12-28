// Shared rules for who can use the admin area and where login may redirect.

/** Cognito group that gives access to the dashboard and the admin API. */
export const ADMIN_GROUP = "admin";

export const DEFAULT_ADMIN_PATH = "/admin/dashboard";

/** True only when verified token claims contain the admin group. */
export function isAdminClaims(claims: Record<string, unknown>): boolean {
  const groups = claims["cognito:groups"];
  return Array.isArray(groups) && groups.includes(ADMIN_GROUP);
}

/**
 * Returns a path that is safe to open after login.
 * Only plain paths below /admin/ are allowed. All other values (other sites,
 * "javascript:" addresses, HTML) become the dashboard path.
 */
export function safeAdminRedirect(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_ADMIN_PATH;
  if (!/^\/admin(?:\/[A-Za-z0-9_-]+)+\/?$/.test(value)) {
    return DEFAULT_ADMIN_PATH;
  }
  // The login page itself is not a target. It would cause a redirect loop.
  return value.startsWith("/admin/login") ? DEFAULT_ADMIN_PATH : value;
}
