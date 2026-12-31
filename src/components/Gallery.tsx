import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Expand,
  X,
} from "lucide-react";
import "../styles/gallery.css";
import { isChinese } from "@/i18n";
import { pageText } from "@/i18n/page-text";
import zh from "@/i18n/pages/Gallery";

const { tr } = pageText(isChinese ? zh : {});

export type Photo = {
  src: string;
  thumbnail: string;
  width: number;
  height: number;
  alt: string;
};

export type Album = {
  slug: string;
  title: string;
  photos: Photo[];
};

type GalleryPhoto = Photo & { category: string };
type Session = { photos: Photo[]; index: number; title: string };

const ALL_PHOTOS = tr("All photos");
const BATCH_SIZE = 12;

export function Gallery({
  photos,
  albums,
  hero,
  heroIndex,
}: {
  photos: GalleryPhoto[];
  albums: Album[];
  hero?: string;
  heroIndex: number;
}) {
  const [category, setCategory] = useState(ALL_PHOTOS);
  const [limit, setLimit] = useState(BATCH_SIZE);
  const [session, setSession] = useState<Session | null>(null);
  const lastBatchStart = useRef<number | null>(null);
  const tileButtons = useRef(new Map<number, HTMLButtonElement>());
  const categories = [
    ALL_PHOTOS,
    ...new Set(photos.map((photo) => photo.category)),
  ];
  const filtered =
    category === ALL_PHOTOS
      ? photos
      : photos.filter((photo) => photo.category === category);

  useEffect(() => {
    if (lastBatchStart.current === null) return;
    tileButtons.current.get(lastBatchStart.current)?.focus();
    lastBatchStart.current = null;
  }, [limit]);

  return (
    <main id="gallery" className="gallery">
      <header className="pt-nav pb-10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 mb-8">
          <h1 className="type-page-title mb-6">{tr("Gallery")}</h1>
          <p className="type-body">
            {tr(
              "Explore the monastery through photographs of its temples, gardens and ceremonies.",
            )}
          </p>
          <div className="gallery-jumps">
            {photos.length > 0 && (
              <a className="type-link" href="#gallery-photos">
                {tr("Browse photos ")}
                <ArrowDown size={16} aria-hidden="true" />
              </a>
            )}
            {albums.length > 0 && (
              <a className="type-link" href="#gallery-albums">
                {tr("Browse albums ")}
                <ArrowDownRight size={17} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
        {hero && heroIndex >= 0 && (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              className="gallery-hero-photo"
              aria-haspopup="dialog"
              onClick={() =>
                setSession({ photos, index: heroIndex, title: ALL_PHOTOS })
              }
            >
              <img
                src={hero}
                alt={photos[heroIndex].alt}
                fetchPriority="high"
                width={photos[heroIndex].width}
                height={photos[heroIndex].height}
              />
              <span className="gallery-expand">
                <Expand size={18} aria-hidden="true" />
              </span>
            </button>
          </div>
        )}
      </header>

      {photos.length > 0 && (
        <section
          className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 gallery-section"
          id="gallery-photos"
          aria-labelledby="gallery-photos-title"
        >
          <div className="gallery-section-head">
            <h2 className="type-section-title" id="gallery-photos-title">
              {tr("Around the monastery")}
            </h2>
            <p className="gallery-count" role="status">
              {tr("Showing ")}
              {Math.min(limit, filtered.length)}
              {tr(" of ")}
              {filtered.length} {tr("photos")}
            </p>
          </div>
          <div
            className="gallery-filters"
            role="group"
            aria-label={tr("Filter photographs")}
          >
            {categories.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={category === item}
                onClick={() => {
                  setCategory(item);
                  setLimit(BATCH_SIZE);
                }}
              >
                {item}
              </button>
            ))}
          </div>
          <ul className="gallery-grid">
            {filtered.slice(0, limit).map((photo, index) => (
              <li key={photo.src}>
                <button
                  type="button"
                  className="gallery-tile"
                  aria-haspopup="dialog"
                  ref={(button) => {
                    if (button) tileButtons.current.set(index, button);
                    else tileButtons.current.delete(index);
                  }}
                  onClick={() =>
                    setSession({ photos: filtered, index, title: category })
                  }
                >
                  <span className="gallery-tile-image">
                    <img
                      src={photo.thumbnail}
                      alt={photo.alt}
                      width={photo.width}
                      height={photo.height}
                      loading={index < 3 ? "eager" : "lazy"}
                      decoding="async"
                    />
                    <span className="gallery-expand">
                      <Expand size={16} aria-hidden="true" />
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {limit < filtered.length && (
            <div className="gallery-more">
              <button
                type="button"
                onClick={() => {
                  lastBatchStart.current = limit;
                  setLimit(limit + BATCH_SIZE);
                }}
              >
                {tr("Show more photos ")}
                <ArrowDown size={16} aria-hidden="true" />
              </button>
            </div>
          )}
        </section>
      )}

      {albums.length > 0 && (
        <section
          className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 gallery-section gallery-archive"
          id="gallery-albums"
          aria-labelledby="gallery-albums-title"
        >
          <div className="gallery-section-head">
            <h2 className="type-section-title" id="gallery-albums-title">
              {tr("Photo albums")}
            </h2>
          </div>
          <ul className="gallery-albums">
            {albums.map(({ slug, title, photos: albumPhotos }) => (
              <li key={slug}>
                <button
                  type="button"
                  className="gallery-album"
                  aria-haspopup="dialog"
                  onClick={() =>
                    setSession({ photos: albumPhotos, index: 0, title })
                  }
                >
                  <img
                    src={albumPhotos[0].thumbnail}
                    alt=""
                    width={albumPhotos[0].width}
                    height={albumPhotos[0].height}
                    loading="lazy"
                    decoding="async"
                  />
                  <span className="gallery-album-copy">
                    <span className="gallery-eyebrow">
                      {albumPhotos.length}{" "}
                      {albumPhotos.length === 1 ? tr("photo") : tr("photos")}
                    </span>
                    <span className="gallery-album-title">{title}</span>
                    <span className="gallery-album-link">
                      {tr("Open album ")}
                      <ArrowUpRight size={17} aria-hidden="true" />
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {session && (
        <Lightbox
          session={session}
          onClose={() => setSession(null)}
          onChange={(index) => setSession({ ...session, index })}
        />
      )}
    </main>
  );
}

function Lightbox({
  session,
  onClose,
  onChange,
}: {
  session: Session;
  onClose: () => void;
  onChange: (index: number) => void;
}) {
  const { photos, index, title } = session;
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const activeThumb = useRef<HTMLButtonElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const count = photos.length;
  const photo = photos[index];
  const go = (step: number) => onChange((index + step + count) % count);

  useEffect(() => {
    const modal = dialog.current;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    modal?.showModal();
    closeButton.current?.focus();
    document.body.style.overflow = "hidden";
    return () => {
      modal?.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, []);

  useEffect(() => {
    const track = strip.current;
    const thumb = activeThumb.current;
    if (track && thumb) {
      track.scrollLeft =
        thumb.offsetLeft - (track.clientWidth - thumb.offsetWidth) / 2;
    }
  }, [index]);

  return (
    <dialog
      ref={dialog}
      className="gallery-viewer"
      aria-label={title + tr(" photo viewer")}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        go(event.key === "ArrowLeft" ? -1 : 1);
      }}
    >
      <div className="gallery-viewer-layout">
        <header className="gallery-viewer-bar">
          <h2>{title}</h2>
          <button
            ref={closeButton}
            type="button"
            aria-label={tr("Close photo viewer")}
            onClick={onClose}
          >
            <X aria-hidden="true" />
          </button>
        </header>
        <div
          className="gallery-stage"
          onTouchStart={(event) => {
            const touch = event.touches[0];
            touchStart.current =
              event.touches.length === 1
                ? { x: touch.clientX, y: touch.clientY }
                : null;
          }}
          onTouchCancel={() => {
            touchStart.current = null;
          }}
          onTouchEnd={(event) => {
            const start = touchStart.current;
            touchStart.current = null;
            if (!start || event.touches.length) return;
            const touch = event.changedTouches[0];
            const dx = touch.clientX - start.x;
            if (
              Math.abs(dx) > 50 &&
              Math.abs(dx) > Math.abs(touch.clientY - start.y)
            )
              go(dx < 0 ? 1 : -1);
          }}
        >
          <img
            src={photo.src}
            alt={photo.alt}
            width={photo.width}
            height={photo.height}
          />
        </div>
        <div className="gallery-viewer-controls">
          {count > 1 && (
            <button
              type="button"
              aria-label={tr("Previous photo")}
              onClick={() => go(-1)}
            >
              <ChevronLeft aria-hidden="true" />
            </button>
          )}
          <p role="status">
            {index + 1} / {count}
          </p>
          {count > 1 && (
            <button
              type="button"
              aria-label={tr("Next photo")}
              onClick={() => go(1)}
            >
              <ChevronRight aria-hidden="true" />
            </button>
          )}
        </div>
        {count > 1 && (
          <div
            ref={strip}
            className="gallery-filmstrip"
            role="group"
            aria-label={tr("Photo thumbnails")}
          >
            {photos.map((item, i) => (
              <button
                key={item.src}
                type="button"
                ref={i === index ? activeThumb : undefined}
                aria-label={`${tr("Photo")} ${i + 1}: ${item.alt}`}
                aria-current={i === index ? "true" : undefined}
                tabIndex={i === index ? 0 : -1}
                onClick={() => onChange(i)}
                onKeyDown={(event) => {
                  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight")
                    return;
                  event.stopPropagation();
                  event.preventDefault();
                  const step = event.key === "ArrowLeft" ? -1 : 1;
                  const next = (index + step + count) % count;
                  strip.current
                    ?.querySelectorAll("button")
                    [next]?.focus({ preventScroll: true });
                  onChange(next);
                }}
              >
                <img
                  src={item.thumbnail}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </dialog>
  );
}

// Enhance links to full-size photos, keeping them usable before hydration.
export function PhotoViewer({
  photos,
  title,
  children,
}: {
  photos: Photo[];
  title: string;
  children: React.ReactNode;
}) {
  const [index, setIndex] = useState<number | null>(null);
  return (
    <div
      onClick={(event) => {
        if (
          event.button !== 0 ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          event.altKey ||
          !(event.target instanceof Element)
        )
          return;
        const href = event.target.closest("a")?.getAttribute("href");
        const match = photos.findIndex((photo) => photo.src === href);
        if (match < 0) return;
        event.preventDefault();
        setIndex(match);
      }}
    >
      {children}
      {index !== null && (
        <Lightbox
          session={{ photos, index, title }}
          onClose={() => setIndex(null)}
          onChange={setIndex}
        />
      )}
    </div>
  );
}
