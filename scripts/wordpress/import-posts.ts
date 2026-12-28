// Copies the posts of the old Chinese site (WordPress) to our posts.
//
//   pnpm run import:posts                  Read and convert only, change nothing
//   sst shell --stage sirius -- pnpm run import:posts --write
//
// It is safe to run it again: members use the old site until the new one opens,
// so it gets new posts each day. A run adds new posts and updates changed ones.
// It does not see posts that were deleted on the old site.
// The newest posts come first. Each run also reads IMPORT_PAGES (default 3) more
// pages of 24 older posts, until it has all of them.
// It never changes a post that was edited in the dashboard after its import.
// Only public posts are read. No WordPress login is necessary.

import { createHash } from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  PutCommand,
  ScanCommand,
} from "@aws-sdk/lib-dynamodb";
import {
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import sharp from "sharp";
import { Resource } from "sst";
import { legacyPathOf } from "../../src/lib/post-list";
import { cleanUrl, convertPost, decodeText, makeExcerpt } from "./convert";
import { categoriesOf, type WpCategory } from "./categories";
import { mediaKeyOf, mimeOf } from "./media";
import {
  MissingFile,
  readByIds,
  readFileOnce,
  readList,
  readNewestFirst,
} from "./old-site";

const AUTHOR = "金岸法界";
const write = process.argv.includes("--write");
// Two pages of our list (/all-posts) are one page here
const POSTS_PER_PAGE = 24;
const morePages = Number(process.env.IMPORT_PAGES ?? 3);

interface WpPost {
  id: number;
  date: string;
  link: string;
  title: { rendered: string };
  content: { rendered: string };
  categories: number[];
  featured_media: number;
}

interface WpMedia {
  id: number;
  source_url: string;
}

async function inGroups<T>(
  items: T[],
  size: number,
  action: (item: T) => Promise<void>,
) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: size }, async () => {
      for (let item = queue.shift(); item; item = queue.shift()) {
        await action(item);
      }
    }),
  );
}

function connect() {
  const names = Resource as unknown as Record<string, { name: string }>;
  const table = names.BlogPosts.name;
  const posts = names.BlogStorage.name;
  const media = names.MediaStorage.name;
  const region = process.env.AWS_REGION;
  if (!region) throw new Error("AWS_REGION is not set");
  const s3 = new S3Client({ region });
  const db = DynamoDBDocumentClient.from(new DynamoDBClient({ region }));
  return { table, posts, media, region, s3, db };
}

type Aws = ReturnType<typeof connect>;

async function existingPosts({ db, table }: Aws) {
  const found = new Map<string, Record<string, any>>();
  let ExclusiveStartKey: Record<string, any> | undefined;
  do {
    const page = await db.send(
      new ScanCommand({ TableName: table, ExclusiveStartKey }),
    );
    for (const item of page.Items ?? []) found.set(item.id, item);
    ExclusiveStartKey = page.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return found;
}

async function existingFiles({ s3, media }: Aws) {
  const keys = new Set<string>();
  let ContinuationToken: string | undefined;
  do {
    const page = await s3.send(
      new ListObjectsV2Command({
        Bucket: media,
        Prefix: "media/wordpress/",
        ContinuationToken,
      }),
    );
    for (const { Key } of page.Contents ?? []) if (Key) keys.add(Key);
    ContinuationToken = page.NextContinuationToken;
  } while (ContinuationToken);
  return keys;
}

async function copyFile({ s3, media }: Aws, url: string, key: string) {
  // rotate() uses the direction from the photo data. That data, which can hold
  // the place of a photo, is not copied to the new file.
  const Body = await readFileOnce(url, key, async (original) =>
    key.endsWith(".webp")
      ? sharp(original, { animated: true, failOn: "none" })
          .rotate()
          .resize({ width: 1400, withoutEnlargement: true })
          .webp({ quality: 80 })
          .toBuffer()
      : original,
  );
  await s3.send(
    new PutObjectCommand({
      Bucket: media,
      Key: key,
      Body,
      ContentType: mimeOf(key),
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
}

async function main() {
  console.log(write ? "Write mode" : "Dry run: nothing is changed");
  const aws = write ? connect() : undefined;

  const categories = await readList<WpCategory>(
    "categories?_fields=id,name,parent",
  );
  const { items: posts, complete } = await readNewestFirst<WpPost>(
    "posts",
    ["date", "link", "title", "content", "categories", "featured_media"],
    POSTS_PER_PAGE,
    morePages,
  );
  posts.sort((a, b) => b.id - a.id);
  const media = await readByIds<WpMedia>(
    "media",
    ["source_url"],
    posts.map((post) => post.featured_media).filter(Boolean),
  );
  console.log(
    `Posts: ${posts.length}${complete ? " (all)" : ", older ones come in the next runs"}`,
  );

  const images = new Map(media.map((m) => [m.id, cleanUrl(m.source_url)]));
  const postIds = new Map(posts.map((p) => [legacyPathOf(p.link), p.id]));
  const failed = new Set<string>();

  const newFileUrl = (url: string) =>
    aws
      ? `https://${aws.media}.s3.${aws.region}.amazonaws.com/${encodeURI(mediaKeyOf(url))}`
      : `/${encodeURI(mediaKeyOf(url))}`;

  const resolve = (url: string) => {
    if (failed.has(url)) return url;
    if (url.includes("/wp-content/uploads/")) return newFileUrl(url);
    const id = postIds.get(legacyPathOf(url));
    if (id) return `/post/wp-${id}`;
    return legacyPathOf(url) === "/" ? "/" : url;
  };

  const convert = (post: WpPost) => {
    const title = decodeText(post.title.rendered);
    const { content, text, files } = convertPost(post.content.rendered, {
      resolve,
    });
    const image = images.get(post.featured_media) ?? "";
    const item = {
      id: `wp-${post.id}`,
      locale: "zh",
      title,
      subtitle: "",
      author: AUTHOR,
      // Local time of the monastery, so that the day is the day of the old site
      date: `${post.date}.000Z`,
      ...categoriesOf(post.categories, categories),
      excerpt: makeExcerpt(text, title),
      image: image && resolve(image),
      featured: false,
      pinned: false,
      publish: true,
      seo: {},
      legacyPath: legacyPathOf(post.link),
    };
    return { item, content, files: image ? [...files, image] : files };
  };

  const oldFiles = new Set(posts.flatMap((post) => convert(post).files));
  console.log(`Files that the posts use: ${oldFiles.size}`);

  if (aws) {
    const present = await existingFiles(aws);
    const missing = [...oldFiles].filter(
      (url) => !present.has(mediaKeyOf(url)),
    );
    console.log(`Files to copy: ${missing.length}`);
    await inGroups(missing, 1, async (url) => {
      try {
        await copyFile(aws, url, mediaKeyOf(url));
      } catch (error) {
        // Not a fault of this file: stop, and continue in the next run
        if (!(error instanceof MissingFile)) throw error;
        // The post keeps the old address of this file
        failed.add(url);
        console.warn(`Not on the old site: ${url}`);
      }
    });
  }

  const existing = aws ? await existingPosts(aws) : new Map();
  const counts = { added: 0, updated: 0, same: 0, edited: 0 };

  await inGroups(posts, 8, async (post) => {
    const { item, content } = convert(post);
    const importHash = createHash("sha256")
      .update(JSON.stringify([item, content]))
      .digest("hex");
    const old = existing.get(item.id);

    if (old?.importHash === importHash) {
      counts.same++;
      return;
    }
    if (old && old.updatedAt !== old.importedAt) {
      counts.edited++;
      console.log(`Edited in the dashboard, not changed: ${item.id}`);
      return;
    }
    if (old) counts.updated++;
    else counts.added++;
    if (!aws) return;

    const now = new Date().toISOString();
    const s3Key = `blogs/${item.id}.mdx`;
    await aws.s3.send(
      new PutObjectCommand({
        Bucket: aws.posts,
        Key: s3Key,
        Body: content,
        ContentType: "text/markdown",
      }),
    );
    await aws.db.send(
      new PutCommand({
        TableName: aws.table,
        Item: {
          ...item,
          s3Key,
          importHash,
          importedAt: now,
          createdAt: old?.createdAt ?? now,
          updatedAt: now,
        },
      }),
    );
  });

  console.log(
    `${write ? "Done" : "Would do"}: ${counts.added} added, ${counts.updated} updated, ${counts.same} without change, ${counts.edited} edited in the dashboard, ${failed.size} files not copied`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
