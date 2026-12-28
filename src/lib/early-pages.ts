// Pages that a link must not load early. They are different for each visitor
// ("no-store"), so the browser would load them two times.
const NOT_EARLY = /^\/(admin|api|login|signup|account|guan-yin-mantra)(\/|$)/;

/** The address to load early for a link, or null if there is none. */
export function earlyPage(
  link: HTMLAnchorElement,
  here: Location = window.location,
): string | null {
  if (!link.href || link.hasAttribute("download")) return null;
  if (link.target && link.target !== "_self") return null;
  if ("astroReload" in link.dataset) return null;
  const url = new URL(link.href, here.href);
  if (url.origin !== here.origin || NOT_EARLY.test(url.pathname)) return null;
  // A file, such as a PDF, and not a page
  if (/\.\w+$/.test(url.pathname)) return null;
  if (url.pathname === here.pathname && url.search === here.search) return null;
  return url.origin + url.pathname + url.search;
}
