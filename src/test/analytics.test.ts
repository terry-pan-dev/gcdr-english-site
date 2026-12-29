import { afterEach, expect, it } from "vitest";
import { startAnalytics } from "../lib/analytics";

const tagSelector = 'script[src^="https://www.googletagmanager.com/gtag/js"]';

afterEach(() => {
  document.querySelectorAll(tagSelector).forEach((tag) => tag.remove());
  delete window.gtag;
  delete window.dataLayer;
});

it.each(["gcdr.org.au", "cn.gcdr.org.au"])(
  "configures the same GA4 stream once on %s",
  (host) => {
    startAnalytics(new URL(`https://${host}/post/example`));
    startAnalytics(new URL(`https://${host}/`));

    const tags = document.querySelectorAll<HTMLScriptElement>(tagSelector);
    expect(tags).toHaveLength(1);
    expect(tags[0].async).toBe(true);
    expect(new URL(tags[0].src).searchParams.get("id")).toBe("G-EKSJ63YJ8K");
    const commands = window.dataLayer.map((item: IArguments) =>
      Array.from(item),
    );
    expect(commands).toEqual([
      ["js", expect.any(Date)],
      ["config", "G-EKSJ63YJ8K"],
    ]);
  },
);

it.each([
  "http://localhost:4321/",
  "https://staging.cloudfront.net/blog",
  "https://cn.gcdr.org.au/login/confirm?token=example",
  "https://gcdr.org.au/login/confirm?token=example",
])("does not load Google Analytics on %s", (address) => {
  startAnalytics(new URL(address));
  expect(document.querySelector(tagSelector)).toBeNull();
  expect(window.dataLayer).toBeUndefined();
});
