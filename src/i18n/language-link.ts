import { otherSiteUrl } from "./index";

// Shared static routes use the same path in both builds. Dynamic routes
// (posts, building details and the catch-all) have no paired translation.
export function languageLink(routePattern: string) {
  const path = routePattern.replace(/\/+$/, "");
  if (
    !path ||
    path.includes("[") ||
    ["/about-gcdr", "/all-posts", "/blog", "/login/confirm"].includes(path)
  ) {
    return otherSiteUrl;
  }
  return new URL(path, otherSiteUrl).href;
}
