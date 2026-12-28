// File types that the media library accepts. The server is the authority.
// SVG and HTML are not permitted, because they can contain scripts.

const MEDIA_TYPES: Record<string, { type: "image" | "video"; mime: string }> = {
  jpg: { type: "image", mime: "image/jpeg" },
  jpeg: { type: "image", mime: "image/jpeg" },
  png: { type: "image", mime: "image/png" },
  gif: { type: "image", mime: "image/gif" },
  webp: { type: "image", mime: "image/webp" },
  avif: { type: "image", mime: "image/avif" },
  mp4: { type: "video", mime: "video/mp4" },
  webm: { type: "video", mime: "video/webm" },
  mov: { type: "video", mime: "video/quicktime" },
};

export const MAX_MEDIA_BYTES = 1024 * 1024; // 1MB

/** Value for the "accept" attribute of a file input. */
export const MEDIA_ACCEPT = Object.keys(MEDIA_TYPES)
  .map((extension) => `.${extension}`)
  .join(",");

/** Returns the media type of a file name, or null if it is not permitted. */
export function mediaTypeOf(filename: string) {
  const extension = filename.toLowerCase().split(".").pop() ?? "";
  return Object.hasOwn(MEDIA_TYPES, extension)
    ? { extension, ...MEDIA_TYPES[extension] }
    : null;
}
