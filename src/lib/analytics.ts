const measurementId = "G-EKSJ63YJ8K";
const liveHosts = ["gcdr.org.au", "cn.gcdr.org.au"];

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function startAnalytics(url: URL) {
  // Keep staging visits and one-time login links out of Analytics.
  if (!liveHosts.includes(url.hostname) || url.searchParams.has("token"))
    return;
  if (window.gtag) return;

  window.dataLayer ??= [];
  window.gtag = function () {
    // eslint-disable-next-line prefer-rest-params -- Google expects an arguments object.
    window.dataLayer.push(arguments);
  };
  window.gtag("js", new Date());
  window.gtag("config", measurementId);

  // The page must still work where Google is unavailable.
  const tag = document.createElement("script");
  tag.async = true;
  tag.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  document.head.append(tag);
}
