const DOMAIN = "gcdr.org.au";

/**
 * The domain for a cookie that gcdr.org.au and its subdomains share. Undefined
 * for another address (staging), where a cookie is for one site only.
 */
export function sharedDomain(siteUrl: string | undefined): string | undefined {
  const host = siteUrl && new URL(siteUrl).hostname;
  return host === DOMAIN || host?.endsWith(`.${DOMAIN}`) ? DOMAIN : undefined;
}
