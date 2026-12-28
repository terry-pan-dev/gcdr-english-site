// Names of the files of the old site in our media storage

const TYPES: Record<string, string> = {
  webp: "image/webp",
  pdf: "application/pdf",
  mp3: "audio/mpeg",
  mp4: "video/mp4",
  mkv: "video/x-matroska",
};

const extensionOf = (name: string) =>
  name.slice(name.lastIndexOf(".") + 1).toLowerCase();

// Images become WebP. Other files stay as they are.
export function mediaKeyOf(url: string): string {
  const path = decodeURIComponent(
    new URL(url).pathname.replace("/wp-content/uploads/", ""),
  );
  const isImage = ["jpg", "jpeg", "png", "gif", "heic"].includes(
    extensionOf(path),
  );
  return `media/wordpress/${path}${isImage ? ".webp" : ""}`;
}

export const mimeOf = (key: string) =>
  TYPES[extensionOf(key)] ?? "application/octet-stream";
