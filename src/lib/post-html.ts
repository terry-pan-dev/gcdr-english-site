// Converts post Markdown to HTML that is safe to show.
// The public post page and the editor preview both use this file, so the
// preview shows exactly what the site shows.

import { marked } from "marked";
import sanitizeHtml from "sanitize-html";

const options: sanitizeHtml.IOptions = {
  allowedTags: [
    ...["h1", "h2", "h3", "h4", "h5", "h6", "p", "div", "span", "br", "hr"],
    ...["strong", "b", "em", "i", "u", "s", "del", "mark", "small", "sub"],
    ...["sup", "a", "ul", "ol", "li", "blockquote", "cite", "pre", "code"],
    ...["table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption"],
    ...["figure", "figcaption", "img", "video", "audio", "source", "iframe"],
    // Pronunciation above Chinese characters
    ...["ruby", "rt", "rp", "rb"],
    // Old post components
    ...["quote", "callout"],
  ],
  allowedAttributes: {
    "*": ["lang", "title"],
    a: ["href", "target", "rel"],
    img: ["src", "alt", "width", "height", "loading"],
    video: ["src", "poster", "controls", "width", "height", "preload"],
    audio: ["src", "controls", "preload"],
    source: ["src", "type"],
    iframe: [
      ...["src", "width", "height", "allow", "allowfullscreen"],
      ...["frameborder", "referrerpolicy"],
    ],
    ol: ["start"],
    th: ["align", "colspan", "rowspan"],
    td: ["align", "colspan", "rowspan"],
    div: ["data-component", "data-type"],
    quote: ["author"],
    callout: ["type"],
  },
  allowedClasses: { div: ["video-wrapper"], code: ["language-*"] },
  allowedSchemes: ["https", "http", "mailto", "tel"],
  allowedSchemesAppliedToAttributes: ["href", "src", "poster", "cite"],
  allowProtocolRelative: false,
  allowedIframeHostnames: [
    "www.youtube.com",
    "www.youtube-nocookie.com",
    "player.vimeo.com",
  ],
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: attribs.target
        ? { ...attribs, target: "_blank", rel: "noopener noreferrer" }
        : attribs,
    }),
  },
};

export function cleanPostHtml(html: string): string {
  return sanitizeHtml(html, options);
}

export function renderPostHtml(markdown: string): string {
  const html = marked.parse(markdown, {
    gfm: true,
    breaks: false,
    async: false,
  });
  return cleanPostHtml(html);
}
