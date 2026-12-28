import { describe, expect, it } from "vitest";
import { cleanPostHtml, renderPostHtml } from "../lib/post-html";

describe("renderPostHtml", () => {
  it.each([
    ["script", "<script>alert(1)</script>"],
    ["event handler", '<img src="/a.png" onerror="alert(1)">'],
    ["javascript link", '<a href="javascript:alert(1)">x</a>'],
    ["Markdown javascript link", "[x](javascript:alert(1))"],
    ["data link", '<a href="data:text/html,<b>x">x</a>'],
    ["other iframe", '<iframe src="https://example.com/login"></iframe>'],
    ["iframe HTML", '<iframe srcdoc="<b>x</b>"></iframe>'],
    ["svg", '<svg onload="alert(1)"></svg>'],
    ["form", '<form action="https://example.com"><input name="p"></form>'],
    ["style", '<p style="position:fixed;inset:0">x</p>'],
    ["page class", '<div class="fixed inset-0">x</div>'],
    ["base", '<base href="https://example.com/">'],
  ])("removes: %s", (_name, source) => {
    expect(renderPostHtml(source)).not.toMatch(
      /script|onerror|onload|data:|srcdoc|example\.com|<svg|<form|<input|style=|class=|<base/i,
    );
  });

  it("keeps what posts use", () => {
    const html = [
      "<ruby>法<rt>fǎ</rt></ruby>",
      '<iframe src="https://www.youtube.com/embed/x" allowfullscreen></iframe>',
      '<audio controls><source src="https://a.org/a.mp3" type="audio/mpeg"></audio>',
      '<video src="https://a.org/金剛經 1.mp4" controls></video>',
      '<div class="video-wrapper"></div>',
    ];
    for (const part of html) {
      const text = cleanPostHtml(part);
      expect(text).toMatch(/<(ruby|iframe|audio|video|div)/);
    }
    expect(cleanPostHtml(html[0])).toBe(html[0]);
    expect(cleanPostHtml(html[1])).toContain("youtube.com/embed/x");
    expect(cleanPostHtml(html[4])).toContain("video-wrapper");
    expect(renderPostHtml("## 標題\n\n**a** [b](/blog)")).toBe(
      '<h2>標題</h2>\n<p><strong>a</strong> <a href="/blog">b</a></p>\n',
    );
  });

  it("protects links that open a new tab", () => {
    expect(cleanPostHtml('<a href="https://a.org" target="x">a</a>')).toBe(
      '<a href="https://a.org" target="_blank" rel="noopener noreferrer">a</a>',
    );
  });
});
