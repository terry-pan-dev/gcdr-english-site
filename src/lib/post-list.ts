// Lists of published posts: language, order, search and pages.
// No AWS here, so it is easy to test.

export type PostLocale = "en" | "zh";

export interface ListedPost {
  id: string;
  title: string;
  date: string;
  category: string;
  excerpt: string;
  publish?: boolean;
  pinned?: boolean;
  tags?: string[];
  locale?: string;
  legacyPath?: string;
}

// Posts from before the Chinese site have no language. They are English.
export const localeOf = (post: { locale?: string }): PostLocale =>
  post.locale === "zh" ? "zh" : "en";

export function isPublished(
  post: { publish?: boolean; date: string },
  now = new Date(),
): boolean {
  if (!post.publish) return false;
  const day = new Date(post.date);
  day.setHours(0, 0, 0, 0);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  return day <= today;
}

// Published posts of one language: pinned first, then the newest first
export function publishedPosts<T extends ListedPost>(
  posts: T[],
  locale: PostLocale,
  now?: Date,
): T[] {
  return posts
    .filter((post) => localeOf(post) === locale && isPublished(post, now))
    .sort(
      (a, b) =>
        Number(b.pinned ?? false) - Number(a.pinned ?? false) ||
        new Date(b.date).getTime() - new Date(a.date).getTime(),
    );
}

export interface Count {
  name: string;
  count: number;
}

function countNames(names: string[]): Count[] {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
}

export interface PageQuery {
  page?: number;
  pageSize?: number;
  category?: string;
  tag?: string;
  search?: string;
}

// One page of a list, with the categories and tags to filter it.
// `posts` must be the result of publishedPosts().
export function pageOfPosts<T extends ListedPost>(
  posts: T[],
  { page = 1, pageSize = 12, category, tag, search }: PageQuery,
) {
  const words = (search ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  const isIn = (post: T, name: string) =>
    post.category === name || (post.tags ?? []).includes(name);

  const mainNames = new Set(posts.map((post) => post.category));
  const categories = [...mainNames]
    .map((name) => ({
      name,
      count: posts.filter((post) => isIn(post, name)).length,
    }))
    .sort((a, b) => b.count - a.count);

  const inCategory = category
    ? posts.filter((post) => isIn(post, category))
    : posts;
  const tags = category
    ? countNames(
        inCategory
          .flatMap((post) => post.tags ?? [])
          .filter((name) => !mainNames.has(name)),
      )
    : [];

  const found = inCategory.filter((post) => {
    if (tag && !(post.tags ?? []).includes(tag)) return false;
    const text = [post.title, post.excerpt, post.category, ...(post.tags ?? [])]
      .join(" ")
      .toLowerCase();
    return words.every((word) => text.includes(word));
  });

  const pages = Math.max(1, Math.ceil(found.length / pageSize));
  const current = Math.min(Math.max(1, page), pages);
  return {
    blogs: found.slice((current - 1) * pageSize, current * pageSize),
    total: found.length,
    page: current,
    pages,
    categories,
    tags,
  };
}

// The posts next to a post. Chinese posts are often parts of a series, so
// their neighbours come from the same category.
export function neighboursOf<T extends ListedPost>(posts: T[], id: string) {
  const post = posts.find((item) => item.id === id);
  if (!post) return { previous: null, next: null };
  const series =
    localeOf(post) === "zh"
      ? posts.filter((item) => item.category === post.category)
      : posts;
  const index = series.indexOf(post);
  const short = (item?: T) =>
    item ? { id: item.id, title: item.title, excerpt: item.excerpt } : null;
  return { previous: short(series[index - 1]), next: short(series[index + 1]) };
}

// Path of a page on the old Chinese site, always in the same form
export function legacyPathOf(url: string): string {
  const { pathname } = new URL(url, "https://gcdrchinese.com");
  let path = pathname;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    // Not a valid address: use it as it is
  }
  return path.replace(/\/+$/, "") || "/";
}
