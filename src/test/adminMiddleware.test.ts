import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

/** Opens an address on one of the two sites. "page" means: no redirect. */
const open = async (locale: string, address: string, otherSite = "") => {
  vi.stubEnv("PUBLIC_SITE_LOCALE", locale);
  vi.stubEnv("PUBLIC_OTHER_SITE_URL", otherSite);
  const { onRequest } = await import("../middleware");
  const url = new URL(address, "https://site.example");
  const context = {
    url,
    request: new Request(url),
    locals: {},
    redirect: (location: string, status: number) =>
      new Response(null, { status, headers: { location } }),
  };
  const response = (await onRequest(
    context as never,
    (async () => new Response("page")) as never,
  )) as Response;
  return response.headers.get("location") ?? (await response.text());
};

it.each(["/admin", "/admin/login", "/admin/dashboard"])(
  "opens %s of the Chinese site on the English site",
  async (path) => {
    expect(await open("zh", path)).toBe(`https://gcdr.org.au${path}`);
  },
);

it("keeps the query, and stays on staging", async () => {
  const path = "/admin/login?redirect=%2Fadmin%2Fdashboard";
  expect(await open("zh", path, "https://staging.example")).toBe(
    `https://staging.example${path}`,
  );
});

it("shows the login page on the English site", async () => {
  expect(await open("", "/admin/login")).toBe("page");
});

it("does not redirect the other pages of the Chinese site", async () => {
  expect(await open("zh", "/login")).toBe("page");
});
