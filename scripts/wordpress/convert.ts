// Converts a post from the WordPress site (Elementor HTML) to the format of
// our posts: Markdown, with simple HTML where Markdown is not sufficient.
// No network and no AWS here, so it is easy to test.

import { JSDOM } from "jsdom";
import { cleanPostHtml, renderPostHtml } from "../../src/lib/post-html";

const OLD_HOST = "gcdrchinese.com";

const TEXT_BLOCKS = new Set(["P", "H1", "H2", "H3", "H4", "H5", "H6", "PRE"]);
const BLOCKS = new Set([
  ...TEXT_BLOCKS,
  ...["DIV", "SECTION", "ARTICLE", "FIGURE", "BLOCKQUOTE", "TABLE", "HR"],
  ...["UL", "OL", "LI", "MAIN", "HEADER", "FOOTER", "ASIDE", "VIDEO"],
  ...["AUDIO", "IFRAME", "OBJECT", "IMG", "FIGCAPTION"],
]);
const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "OBJECT", "SVG"]);
const INLINE: Record<string, string> = {
  STRONG: "strong",
  B: "strong",
  EM: "em",
  I: "em",
  U: "u",
  SUP: "sup",
  SUB: "sub",
};
const MEDIA_ADDRESS = /^https?:\/\/\S+\.(mp4|m4v|mp3)(#\S*)?$/i;
const IMAGE = /\.(jpe?g|png|gif|webp)$/i;

export interface Converted {
  content: string;
  text: string;
  // Files of the old site that the post shows or links to
  files: string[];
}

export interface ConvertOptions {
  // Gives the new address of a file or page of the old site
  resolve?: (url: string) => string;
}

const escapeHtml = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const squash = (text: string) => text.replace(/[\s\u00a0\u200b\ufeff]+/g, " ");

// Address without the parts that WordPress adds, always https
export function cleanUrl(raw: string): string {
  const value = raw.trim();
  if (!value || value.startsWith("#") || /^(mailto|tel):/i.test(value)) {
    return value;
  }
  let url: URL;
  try {
    url = new URL(value, `https://${OLD_HOST}`);
  } catch {
    return "";
  }
  if (!/^https?:$/.test(url.protocol)) return "";
  if (url.protocol === "http:") url.protocol = "https:";
  if (/^\?_=\d+$/.test(url.search)) url.search = "";
  return url.href;
}

export const isOldFile = (url: string) =>
  url.startsWith(`https://${OLD_HOST}/wp-content/uploads/`);

export function decodeText(html: string): string {
  return squash(JSDOM.fragment(html).textContent ?? "").trim();
}

export function convertPost(
  html: string,
  { resolve = (url) => url }: ConvertOptions = {},
): Converted {
  const files = new Set<string>();
  const blocks: string[] = [];
  const body = new JSDOM(html).window.document.body;

  const address = (raw: string | null | undefined) => {
    const url = cleanUrl(raw ?? "");
    if (isOldFile(url)) files.add(url);
    return url.startsWith(`https://${OLD_HOST}`) ? resolve(url) : url;
  };

  const isImageLink = (el: Element | null) =>
    el?.tagName === "A" && IMAGE.test(cleanUrl(el.getAttribute("href") ?? ""));

  // The largest version of an image that the old page knows
  const imageSource = (img: Element) => {
    const link = img.closest("a");
    if (link && isImageLink(link)) return link.getAttribute("href");
    const largest = (img.getAttribute("srcset") ?? "")
      .split(/,\s+/)
      .map((part) => part.trim().split(/\s+/))
      .map(([url, width]) => ({ url, width: parseInt(width ?? "", 10) || 0 }))
      .sort((a, b) => b.width - a.width)[0];
    return largest?.url || img.getAttribute("src");
  };

  const image = (raw: string | null, alt = "") => {
    const src = address(raw);
    if (!src || src.startsWith("data:")) return;
    // Many images have the file name as their description
    const useful = /\p{Script=Han}/u.test(alt) && !/\d{6}/.test(alt);
    blocks.push(
      `<figure><img src="${escapeHtml(src)}" alt="${useful ? escapeHtml(alt.trim()) : ""}" loading="lazy" /></figure>`,
    );
  };

  const media = (el: Element) => {
    const src = address(
      el.getAttribute("src") ??
        el.querySelector("source[src]")?.getAttribute("src"),
    );
    if (!src) return;
    const tag = el.tagName.toLowerCase();
    const poster = address(el.getAttribute("poster"));
    blocks.push(
      `<figure><${tag} src="${escapeHtml(src)}"${poster ? ` poster="${escapeHtml(poster)}"` : ""} controls preload="${poster || tag === "audio" ? "none" : "metadata"}"></${tag}></figure>`,
    );
  };

  const inline = (node: Node): string => {
    if (node.nodeType === 3) return escapeHtml(squash(node.nodeValue ?? ""));
    if (node.nodeType !== 1) return "";
    const el = node as Element;
    if (SKIP.has(el.tagName)) return "";
    if (el.tagName === "BR") return "<br>";
    const inner = [...el.childNodes].map(inline).join("");
    if (!squash(inner.replace(/<br>/g, "")).trim()) return inner;
    if (el.tagName === "A") {
      const href = address(el.getAttribute("href"));
      return href && !href.startsWith("#")
        ? `<a href="${escapeHtml(href)}">${inner.trim()}</a>`
        : inner;
    }
    const tag = INLINE[el.tagName];
    if (tag) return `<${tag}>${inner}</${tag}>`;
    // A block in a heading or paragraph, for example pasted HTML
    return BLOCKS.has(el.tagName) ? `<br>${inner}<br>` : inner;
  };

  const tidy = (value: string) =>
    value
      .replace(/<\/(strong|em|u)><\1>/g, "")
      .replace(/\s*<br>\s*/g, "<br>")
      .replace(/(<br>){3,}/g, "<br><br>")
      .replace(/^(\s|<br>)+|(\s|<br>)+$/g, "")
      // Remove line ends inside the first and last tag also
      .replace(/^(<(?:strong|em|u)>)(?:\s|<br>)+/, "$1")
      .replace(/(?:\s|<br>)+(<\/(?:strong|em|u)>)$/, "$1");

  // Uses plain Markdown when it gives exactly the same result
  const textBlock = (tag: string, inner: string) => {
    const value = tidy(inner);
    if (!value) return;
    // An address alone in a paragraph was a video that WordPress did not show
    const alone = MEDIA_ADDRESS.exec(value);
    if (alone) {
      const type = alone[1].toLowerCase() === "mp3" ? "audio" : "video";
      blocks.push(
        `<figure><${type} src="${escapeHtml(address(value))}" controls preload="metadata"></${type}></figure>`,
      );
      return;
    }
    const asHtml = `<${tag}>${value}</${tag}>`;
    const level = /^h(\d)$/.exec(tag)?.[1];
    const plain = value.replace(/&quot;/g, '"');
    const markdown = level ? `${"#".repeat(Number(level))} ${plain}` : plain;
    const same =
      renderPostHtml(markdown).trim() === cleanPostHtml(asHtml).trim();
    blocks.push(same ? markdown : asHtml);
  };

  const hasBlocks = (el: Element) =>
    [...el.querySelectorAll("*")].some((child) => BLOCKS.has(child.tagName));

  const walkChildren = (el: Element, tag: string) => {
    let run = "";
    const flush = () => {
      textBlock(tag, run);
      run = "";
    };
    for (const child of el.childNodes) {
      const childEl = child.nodeType === 1 ? (child as Element) : null;
      if (childEl && (BLOCKS.has(childEl.tagName) || hasBlocks(childEl))) {
        flush();
        walk(childEl);
      } else {
        run += inline(child);
      }
    }
    flush();
  };

  const walk = (el: Element): void => {
    if (SKIP.has(el.tagName)) return;
    if (el.tagName === "VIDEO" || el.tagName === "AUDIO") return media(el);
    if (el.tagName === "IMG") {
      return image(imageSource(el), el.getAttribute("alt") ?? "");
    }
    if (el.tagName === "IFRAME") {
      const src = address(el.getAttribute("src"));
      const name = decodeURIComponent(
        src.split("/").pop()?.replace(/\+/g, " ") ?? "",
      );
      if (src) {
        blocks.push(
          `<p><a href="${escapeHtml(src)}">${escapeHtml(name)}</a></p>`,
        );
      }
      return;
    }
    if (el.tagName === "HR") {
      blocks.push("<hr />");
      return;
    }
    if (el.classList.contains("elementor-carousel-image")) {
      const match = /url\((['"]?)(.+?)\1\)/.exec(
        el.getAttribute("style") ?? "",
      );
      return image(match?.[2] ?? null);
    }
    if (el.classList.contains("elementor-tab-title")) {
      return textBlock("h3", inline(el).replace(/<\/?a[^>]*>/g, ""));
    }
    if (
      /^(UL|OL)$/.test(el.tagName) &&
      !el.querySelector("img, video, audio")
    ) {
      const tag = el.tagName.toLowerCase();
      const items = [...el.children]
        .map((item) => tidy(inline(item)))
        .filter(Boolean);
      if (items.length) {
        blocks.push(
          `<${tag}>${items.map((item) => `<li>${item.replace(/^<br>|<br>$/g, "")}</li>`).join("")}</${tag}>`,
        );
      }
      return;
    }
    if (el.tagName === "BLOCKQUOTE") {
      const start = blocks.length;
      walkChildren(el, "p");
      const inside = blocks.splice(start);
      if (inside.length) {
        // Blank lines let Markdown inside the quote work
        blocks.push(`<blockquote>\n\n${inside.join("\n\n")}\n\n</blockquote>`);
      }
      return;
    }
    if (TEXT_BLOCKS.has(el.tagName)) {
      const onlyText = !el.querySelector("img, video, audio, iframe");
      // The page has its own h1 (the title)
      const tag =
        el.tagName === "H1"
          ? "h2"
          : el.tagName === "PRE"
            ? "p"
            : el.tagName.toLowerCase();
      if (!onlyText) return walkChildren(el, tag);
      const text =
        el.tagName === "PRE"
          ? inline(el).replace(/\r?\n/g, "<br>")
          : [...el.childNodes].map(inline).join("");
      return textBlock(tag, text);
    }
    walkChildren(el, "p");
  };

  walkChildren(body, "p");

  const content = blocks.join("\n\n");
  return {
    content,
    text: decodeText(renderPostHtml(content)),
    files: [...files],
  };
}

// Short text for the list. WordPress excerpts often contain a video address.
export function makeExcerpt(text: string, title: string, length = 110): string {
  const start = text.startsWith(title) ? text.slice(title.length).trim() : text;
  if (!start) return title;
  const letters = [...start];
  return letters.length > length
    ? `${letters.slice(0, length).join("").trim()}…`
    : start;
}
