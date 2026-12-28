// Reads the old Chinese site with as little load as possible. Its server gives
// errors to all visitors after a few page views in one minute. So:
//
// - saved/posts.json.gz holds all posts of 2026-12-28. Only what changed after
//   that time is read from the old site.
// - one request at a time, with a pause after each one
// - after a slow or failed answer: one more try after 5 minutes, then stop

import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";

const SITE = "https://gcdrchinese.com";
const PAGE_PAUSE = 60_000;
const FILE_PAUSE = 10_000;
const SLOW = 30_000;
const RETRY_PAUSE = 5 * 60_000;

export class MissingFile extends Error {}

export interface WpPost {
  id: number;
  date: string;
  link: string;
  title: { rendered: string };
  content: { rendered: string };
  categories: number[];
  featured_media: number;
}

export interface WpMedia {
  id: number;
  source_url: string;
}

export interface SavedPosts {
  /** Changes after this time are not in the lists. In UTC. */
  since: string;
  posts: WpPost[];
  media: WpMedia[];
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function request<T>(
  url: string,
  limit: number,
  read: (response: Response) => Promise<T>,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(limit) });
      if (response.status === 404) throw new MissingFile(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      // An answer can stop in the middle, so read all of it here
      return await read(response);
    } catch (error) {
      if (error instanceof MissingFile) throw error;
      console.warn(`${url}: ${error}`);
      if (attempt === 2) {
        throw new Error("The old site is slow or down. Run this again later.");
      }
      await wait(RETRY_PAUSE);
    }
  }
}

/** All pages of a list. The path must contain a "?". */
export async function readList<T>(path: string, perPage = 100): Promise<T[]> {
  const list: T[] = [];
  for (let page = 1, pages = 1; page <= pages; page++) {
    const url = `${SITE}/wp-json/wp/v2/${path}&per_page=${perPage}&page=${page}`;
    const result = await request(url, SLOW, async (response) => ({
      pages: Number(response.headers.get("x-wp-totalpages")) || 1,
      items: (await response.json()) as T[],
    }));
    pages = result.pages;
    console.log(`Read ${path.split("?")[0]}, page ${page} of ${pages}`);
    list.push(...result.items);
    await wait(PAGE_PAUSE);
  }
  return list;
}

// The saved items, with the new versions in place of the old ones
function mergeItems<T extends { id: number }>(saved: T[], changed: T[]): T[] {
  const items = new Map(saved.map((item) => [item.id, item]));
  for (const item of changed) items.set(item.id, item);
  return [...items.values()].sort((a, b) => b.id - a.id);
}

export const readSavedPosts = async (): Promise<SavedPosts> =>
  JSON.parse(
    gunzipSync(
      await readFile(new URL("./saved/posts.json.gz", import.meta.url)),
    ).toString(),
  );

/** The saved posts and what changed on the old site, the newest post first. */
export async function readPosts(saved: SavedPosts) {
  const changed = await readList<WpPost>(
    `posts?_fields=id,date,link,title,content,categories,featured_media&modified_after=${saved.since}`,
    24,
  );
  console.log(`Posts that changed after ${saved.since}: ${changed.length}`);
  const posts = mergeItems(saved.posts, changed);

  const known = new Set(saved.media.map(({ id }) => id));
  const newMedia = [
    ...new Set(changed.map((post) => post.featured_media)),
  ].filter((id) => id && !known.has(id));
  const media = newMedia.length
    ? await readList<WpMedia>(
        `media?_fields=id,source_url&include=${newMedia.join(",")}`,
      )
    : [];
  return { posts, media: mergeItems(saved.media, media) };
}

export async function downloadFile(url: string): Promise<Buffer> {
  const file = await request(url, 180_000, async (response) =>
    Buffer.from(await response.arrayBuffer()),
  );
  await wait(FILE_PAUSE);
  return file;
}
