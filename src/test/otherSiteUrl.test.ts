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

// Change this test when the new Chinese site opens
it("links the live English site to the old Chinese site", async () => {
  expect(await otherSiteUrl("")).toBe("https://gcdrchinese.com");
});

it("links the live Chinese site to the English site", async () => {
  expect(await otherSiteUrl("zh")).toBe("https://gcdr.org.au");
});
