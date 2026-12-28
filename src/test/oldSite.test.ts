import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  readByIds,
  readFileOnce,
  readNewestFirst,
} from "../../scripts/wordpress/old-site";

const start = process.cwd();
let requests: URL[] = [];
let answer: (url: URL) => Response;

const page = (items: { id: number; title?: string }[], pages: number) =>
  Response.json(items, { headers: { "x-wp-totalpages": String(pages) } });

// Runs the pauses without waiting
async function run<T>(action: Promise<T>): Promise<T> {
  let done = false;
  const result = action.finally(() => (done = true));
  result.catch(() => {});
  while (!done) {
    await vi.advanceTimersByTimeAsync(60_000);
    await new Promise((next) => setImmediate(next));
  }
  return result;
}

beforeEach(() => {
  process.chdir(mkdtempSync(join(tmpdir(), "old-site-")));
  vi.useFakeTimers({ toFake: ["setTimeout", "Date"] });
  vi.spyOn(console, "log").mockReturnValue();
  vi.spyOn(console, "warn").mockReturnValue();
  requests = [];
  vi.stubGlobal("fetch", async (url: string) => {
    requests.push(new URL(url));
    return answer(new URL(url));
  });
});

afterEach(() => {
  process.chdir(start);
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const pageOf = (url: URL) => Number(url.searchParams.get("page"));

const read = (pages: number) =>
  run(readNewestFirst("posts", ["title"], 2, pages));

it("reads the newest posts first, and older ones in later runs", async () => {
  answer = () => page([{ id: 6 }, { id: 5 }], 3);
  expect(await read(1)).toEqual({
    items: [{ id: 6 }, { id: 5 }],
    complete: false,
  });
  expect(requests.map(pageOf)).toEqual([1]);

  // The old site stops at page 3
  answer = (url) => {
    if (url.searchParams.has("modified_after")) return page([], 0);
    if (pageOf(url) === 3) return new Response("", { status: 503 });
    return page([{ id: 4 }, { id: 3 }], 3);
  };
  await expect(read(5)).rejects.toThrow(/later/);

  requests = [];
  answer = (url) =>
    url.searchParams.has("modified_after")
      ? page([{ id: 5, title: "new" }], 1)
      : page([{ id: 2 }], 3);
  const { items, complete } = await read(5);
  expect(complete).toBe(true);
  expect(items).toEqual([
    { id: 6 },
    { id: 5, title: "new" },
    { id: 4 },
    { id: 3 },
    { id: 2 },
  ]);
  expect(requests.map(pageOf)).toEqual([1, 3]);

  // All posts are saved: one request for the changes is sufficient
  requests = [];
  answer = () => page([], 0);
  expect((await read(5)).items).toHaveLength(5);
  expect(requests).toHaveLength(1);
});

it("reads each id one time", async () => {
  answer = () => page([{ id: 1 }], 1);
  const ids = (list: number[]) => run(readByIds("media", ["source_url"], list));
  await ids([1, 1, 2]);
  await ids([1, 2]);
  expect(requests.map((url) => url.searchParams.get("include"))).toEqual([
    "1,2",
  ]);
});

it("reads a file one time", async () => {
  answer = () => new Response("photo");
  const read = () =>
    run(
      readFileOnce("https://old.example/a.jpg", "a.webp", async (file) =>
        Buffer.concat([file, Buffer.from("!")]),
      ),
    );
  expect((await read()).toString()).toBe("photo!");
  expect((await read()).toString()).toBe("photo!");
  expect(requests).toHaveLength(1);
});
