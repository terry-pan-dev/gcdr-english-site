import type { IframeHTMLAttributes } from "react";
import { isChinese } from "@/i18n";

type Props = IframeHTMLAttributes<HTMLIFrameElement> & {
  videoId: string;
  start?: number;
  host?: "www.youtube.com" | "www.youtube-nocookie.com";
};

/**
 * A YouTube video. Mainland China blocks YouTube, and a blocked frame stays
 * empty, so the Chinese site shows a link and loads nothing from YouTube.
 */
export function VideoFrame({
  videoId,
  start,
  host = "www.youtube.com",
  title,
  ...frame
}: Props) {
  if (isChinese) {
    return (
      <a
        href={`https://www.youtube.com/watch?v=${videoId}${start ? `&t=${start}s` : ""}`}
        target="_blank"
        rel="noopener noreferrer"
        className={`${frame.className ?? ""} flex flex-col items-center justify-center gap-3 p-6 text-center bg-dark-bg text-dark-text`}
        style={frame.style}
      >
        <span className="text-lg">{title}</span>
        <span className="underline underline-offset-4">
          在 YouTube 觀看影片 →
        </span>
        <span className="text-sm opacity-80">中國大陸無法直接開啟 YouTube</span>
      </a>
    );
  }

  return (
    <iframe
      src={`https://${host}/embed/${videoId}${start ? `?start=${start}` : ""}`}
      title={title}
      {...frame}
    />
  );
}
