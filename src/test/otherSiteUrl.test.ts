import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

const otherSiteUrl = async (locale: string) => {
  vi.resetModules();
  vi.stubEnv("PUBLIC_SITE_LOCALE", locale);
  vi.stubEnv("PUBLIC_OTHER_SITE_URL", "");
  return (await import("../i18n")).otherSiteUrl;
};

it("links the live English site to the Chinese site", async () => {
  expect(await otherSiteUrl("")).toBe("https://cn.gcdr.org.au");
});

it("links the live Chinese site to the English site", async () => {
  expect(await otherSiteUrl("zh")).toBe("https://gcdr.org.au");
});

it("knows a staging site by the address of its other site", async () => {
  vi.stubEnv("PUBLIC_OTHER_SITE_URL", "");
  expect((await import("../i18n")).isStaging).toBe(false);
  vi.resetModules();
  vi.stubEnv("PUBLIC_OTHER_SITE_URL", "https://staging.example.com");
  expect((await import("../i18n")).isStaging).toBe(true);
});

it.each(["", "zh"])(
  "keeps shared paths and falls back for unpaired pages (%s)",
  async (locale) => {
    const home = await otherSiteUrl(locale);
    const { languageLink } = await import("../i18n/language-link");
    expect(languageLink("/visit/")).toBe(home + "/visit");
    expect(languageLink("/events/2026/amitabha")).toBe(
      home + "/events/2026/amitabha",
    );
    for (const route of [
      "/",
      "/about-gcdr",
      "/about-gcdr/[id]",
      "/all-posts",
      "/post/[slug]",
      "/[...old]",
      "/blog",
      "/login/confirm",
    ]) {
      expect(languageLink(route)).toBe(home);
    }
  },
);
