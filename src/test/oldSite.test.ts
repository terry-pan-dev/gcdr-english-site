import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  downloadFile,
  MissingFile,
  readPosts,
  type WpPost,
} from "../../scripts/wordpress/old-site";

let requests: URL[] = [];
let answer: (url: URL) => Response;

const list = (items: object[], pages = 1) =>
  Response.json(items, { headers: { "x-wp-totalpages": String(pages) } });

const post = (id: number, title: string, featured_media = 0): WpPost => ({
  id,
  date: "2026-01-01T00:00:00",
  link: `https://old.example/${id}/`,
  title: { rendered: title },
  content: { rendered: "" },
  categories: [],
  featured_media,
});

const saved = {
  since: "2026-12-28T11:55:00",
  posts: [post(3, "c", 30), post(1, "a")],
  media: [{ id: 30, source_url: "https://old.example/30.jpg" }],
};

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
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("asks the old site only for the changes", async () => {
  answer = () => list([]);
  expect(await run(readPosts(saved))).toEqual({
    posts: saved.posts,
    media: saved.media,
  });
  expect(requests).toHaveLength(1);
  expect(requests[0].searchParams.get("modified_after")).toBe(saved.since);
});

it("adds new posts, replaces changed ones, and reads only new images", async () => {
  answer = (url) => {
    if (url.pathname.endsWith("/media")) {
      return list([{ id: 40, source_url: "https://old.example/40.jpg" }]);
    }
    return url.searchParams.get("page") === "1"
      ? list([post(4, "d", 40)], 2)
      : list([post(3, "new", 30)], 2);
  };
  const { posts, media } = await run(readPosts(saved));
  expect(posts.map((p) => p.title.rendered)).toEqual(["d", "new", "a"]);
  expect(media.map((m) => m.id)).toEqual([40, 30]);
  expect(requests).toHaveLength(3);
  expect(requests[2].searchParams.get("include")).toBe("40");
});

it("stops after the second error", async () => {
  answer = () => new Response("", { status: 503 });
  await expect(run(readPosts(saved))).rejects.toThrow(/later/);
  expect(requests).toHaveLength(2);
});

it("does not ask again for a file that is not there", async () => {
  answer = () => new Response("", { status: 404 });
  await expect(run(downloadFile("https://old.example/a.jpg"))).rejects.toThrow(
    MissingFile,
  );
  expect(requests).toHaveLength(1);
});
