// Reads the old Chinese site with as little load as possible. Its server gives
// errors to all visitors after a few page views in one minute. So:
//
// - one request at a time, with a pause after each one
// - each answer is saved in .import-cache, and is not read again. The next run
//   continues where the last one stopped, and asks only for later changes
// - after a slow or failed answer: one more try after 5 minutes, then stop

import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const SITE = "https://gcdrchinese.com";
const CACHE = ".import-cache";
const PAGE_PAUSE = 60_000;
const FILE_PAUSE = 3_000;
const SLOW = 30_000;
const RETRY_PAUSE = 5 * 60_000;

export class MissingFile extends Error {}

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

async function save(name: string, data: Buffer | string) {
  const path = join(CACHE, name);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, data);
}

const readSaved = async <T>(name: string): Promise<T | undefined> => {
  const path = join(CACHE, name);
  return existsSync(path)
    ? (JSON.parse(await readFile(path, "utf8")) as T)
    : undefined;
};

async function readPages<T>(
  path: string,
  perPage: number,
  onPage: (items: T[], page: number, pages: number) => Promise<void>,
  firstPage = 1,
  maxPages = Infinity,
) {
  const end = firstPage + maxPages;
  for (
    let page = firstPage, pages = page;
    page <= pages && page < end;
    page++
  ) {
    const url = `${SITE}/wp-json/wp/v2/${path}&per_page=${perPage}&page=${page}`;
    const result = await request(url, SLOW, async (response) => ({
      pages: Number(response.headers.get("x-wp-totalpages")) || 1,
      items: (await response.json()) as T[],
    }));
    pages = result.pages;
    console.log(`Read ${path.split("?")[0]}, page ${page} of ${pages}`);
    await onPage(result.items, page, pages);
    await wait(PAGE_PAUSE);
  }
}

interface Item {
  id: number;
}

interface Saved<T> {
  items: T[];
  // Changes before this time are in the list. The old site uses UTC.
  since: string;
  // Older items that are not read yet. Not set when all are read.
  firstRead?: { page: number; pages: number };
}

// The saved items, with the new versions in place of the old ones
export function mergeItems<T extends Item>(saved: T[], changed: T[]): T[] {
  const items = new Map(saved.map((item) => [item.id, item]));
  for (const item of changed) items.set(item.id, item);
  return [...items.values()];
}

// Ten minutes earlier, because the clocks of the two computers can differ
const now = () => new Date(Date.now() - 10 * 60_000).toISOString().slice(0, 19);

// The saved items of a list, what changed on the old site since then, and the
// next `morePages` pages of older items. The newest items come first.
export async function readNewestFirst<T extends Item>(
  type: string,
  fields: string[],
  perPage: number,
  morePages: number,
): Promise<{ items: T[]; complete: boolean }> {
  const name = `${type}.json`;
  const path = `${type}?_fields=${["id", ...fields].join(",")}&orderby=id&order=desc`;
  const saved = await readSaved<Saved<T>>(name);
  const list = saved
    ? await readChanges(name, path, perPage, saved)
    : { items: [], since: now(), firstRead: { page: 0, pages: 1 } };

  // A new item moves older ones to a later page. Then some items are read two
  // times, but none is missed.
  const { firstRead } = list;
  if (firstRead) {
    await readPages<T>(
      path,
      perPage,
      async (items, page, pages) => {
        list.items = mergeItems(list.items, items);
        list.firstRead = page < pages ? { page, pages } : undefined;
        await save(name, JSON.stringify(list));
      },
      firstRead.page + 1,
      morePages,
    );
  }
  return { items: list.items, complete: !list.firstRead };
}

// Items with these ids. Each one is read one time.
export async function readByIds<T extends Item>(
  type: string,
  fields: string[],
  ids: number[],
): Promise<T[]> {
  const name = `${type}.json`;
  const saved = (await readSaved<{ items: T[]; asked: number[] }>(name)) ?? {
    items: [],
    asked: [],
  };
  const known = new Set(saved.asked);
  const wanted = [...new Set(ids)].filter((id) => !known.has(id));
  for (let i = 0; i < wanted.length; i += 100) {
    const group = wanted.slice(i, i + 100);
    await readPages<T>(
      `${type}?_fields=${["id", ...fields].join(",")}&include=${group.join(",")}`,
      100,
      async (items) => {
        saved.items.push(...items);
      },
    );
    saved.asked.push(...group);
    await save(name, JSON.stringify(saved));
  }
  return saved.items;
}

async function readChanges<T extends Item>(
  name: string,
  path: string,
  perPage: number,
  saved: Saved<T>,
): Promise<Saved<T>> {
  const since = now();
  const changed: T[] = [];
  await readPages<T>(
    `${path}&modified_after=${saved.since}`,
    perPage,
    async (items) => {
      changed.push(...items);
    },
  );
  console.log(`${name}: ${changed.length} changed since ${saved.since}`);
  const list = { ...saved, items: mergeItems(saved.items, changed), since };
  // Only now, so that a stop between the pages does not hide a change
  await save(name, JSON.stringify(list));
  return list;
}

// A short list that is read again in each run
export async function readList<T>(path: string): Promise<T[]> {
  const list: T[] = [];
  await readPages<T>(path, 100, async (items) => {
    list.push(...items);
  });
  return list;
}

// A file after `convert`. The result is saved, so the file is read one time.
export async function readFileOnce(
  url: string,
  key: string,
  convert: (original: Buffer) => Promise<Buffer>,
): Promise<Buffer> {
  const name = join("files", key);
  if (existsSync(join(CACHE, name))) return readFile(join(CACHE, name));

  const original = await request(url, 180_000, async (response) =>
    Buffer.from(await response.arrayBuffer()),
  );
  const result = await convert(original);
  await save(name, result);
  await wait(FILE_PAUSE);
  return result;
}
