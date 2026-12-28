import { describe, expect, it } from "vitest";
import {
  isPublished,
  legacyPathOf,
  localeOf,
  neighboursOf,
  pageOfPosts,
  publishedPosts,
  type ListedPost,
} from "../lib/post-list";

const now = new Date("2026-12-28T12:00:00Z");

const post = (id: string, values: Partial<ListedPost> = {}): ListedPost => ({
  id,
  title: `Title ${id}`,
  date: "2026-12-01",
  category: "華嚴經",
  excerpt: "",
  publish: true,
  locale: "zh",
  ...values,
});

describe("published posts", () => {
  it("shows posts without a language on the English site only", () => {
    const old = post("old", { locale: undefined });
    expect(localeOf(old)).toBe("en");
    expect(publishedPosts([old, post("a")], "en", now)).toEqual([old]);
    expect(publishedPosts([old, post("a")], "zh", now)).toHaveLength(1);
  });

  it("does not show drafts and future posts", () => {
    expect(isPublished(post("a", { publish: false }), now)).toBe(false);
    expect(isPublished(post("a", { date: "2027-01-02" }), now)).toBe(false);
    expect(isPublished(post("a", { date: "2026-12-28" }), now)).toBe(true);
  });

  it("puts pinned posts first, then the newest", () => {
    const list = [
      post("old", { date: "2026-01-01" }),
      post("new", { date: "2026-12-02" }),
      post("pinned", { date: "2025-01-01", pinned: true }),
    ];
    expect(publishedPosts(list, "zh", now).map((p) => p.id)).toEqual([
      "pinned",
      "new",
      "old",
    ]);
  });
});

describe("a page of posts", () => {
  const list = [
    post("1", { tags: ["入法界品", "恆實法師"] }),
    post("2", { tags: ["十回向品"], title: "十回向品 Lecture" }),
    post("3", { category: "恆實法師" }),
  ];

  it("counts a post in each main category that it has", () => {
    expect(pageOfPosts(list, {}).categories).toEqual([
      { name: "華嚴經", count: 2 },
      { name: "恆實法師", count: 2 },
    ]);
  });

  it("filters by category, tag and search", () => {
    const ids = (query: Parameters<typeof pageOfPosts>[1]) =>
      pageOfPosts(list, query).blogs.map((p) => p.id);
    expect(ids({ category: "恆實法師" })).toEqual(["1", "3"]);
    expect(ids({ category: "華嚴經", tag: "十回向品" })).toEqual(["2"]);
    expect(ids({ search: "lecture 十回向" })).toEqual(["2"]);
    expect(ids({ search: "nothing" })).toEqual([]);
  });

  it("keeps the page number in the possible range", () => {
    const last = pageOfPosts(list, { page: 99, pageSize: 2 });
    expect(last).toMatchObject({ page: 2, pages: 2, total: 3 });
    expect(last.blogs).toHaveLength(1);
    expect(pageOfPosts([], { page: 3 })).toMatchObject({ page: 1, pages: 1 });
  });

  it("finds the next post of the same series", () => {
    expect(neighboursOf(list, "1")).toMatchObject({
      previous: null,
      next: { id: "2" },
    });
    expect(neighboursOf(list, "2").next).toBeNull();
  });
});

it("reads old addresses in one form", () => {
  expect(legacyPathOf("https://gcdrchinese.com/%e9%97%9c%e6%96%bc/")).toBe(
    "/關於",
  );
  expect(legacyPathOf("/a/b?x=1")).toBe("/a/b");
  expect(legacyPathOf("https://gcdrchinese.com/")).toBe("/");
});
