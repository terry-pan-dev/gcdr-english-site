import { describe, expect, it } from "vitest";
import { earlyPage } from "../lib/early-pages";

const here = new URL("https://gcdr.org.au/about") as unknown as Location;

function link(href: string, attributes: Record<string, string> = {}) {
  const a = document.createElement("a");
  a.href = new URL(href, here.href).href;
  for (const [name, value] of Object.entries(attributes))
    a.setAttribute(name, value);
  return a;
}

describe("earlyPage", () => {
  it("gives the address of another page, without the part after #", () => {
    expect(earlyPage(link("/events#may"), here)).toBe(
      "https://gcdr.org.au/events",
    );
    expect(earlyPage(link("/all-posts?page=2"), here)).toBe(
      "https://gcdr.org.au/all-posts?page=2",
    );
  });

  it.each([
    "/login",
    "/login/confirm?token=a",
    "/signup",
    "/account",
    "/admin/dashboard",
    "/api/member/logout",
    "/guan-yin-mantra",
  ])("does not load %s early", (href) => {
    expect(earlyPage(link(href), here)).toBeNull();
  });

  it("does not load other sites, files, new windows or this page early", () => {
    expect(earlyPage(link("https://gcdrchinese.com/"), here)).toBeNull();
    expect(earlyPage(link("/assets/chant.pdf"), here)).toBeNull();
    expect(earlyPage(link("/visit", { target: "_blank" }), here)).toBeNull();
    expect(earlyPage(link("/visit", { download: "" }), here)).toBeNull();
    expect(earlyPage(link("/about#top"), here)).toBeNull();
  });

  it("loads a page early if only the start of its name is the same", () => {
    expect(earlyPage(link("/accounts-of-practice"), here)).not.toBeNull();
  });
});
