import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  ScanCommand,
  GetCommand,
  PutCommand,
  DeleteCommand,
} from "@aws-sdk/lib-dynamodb";
import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { CognitoJwtVerifier } from "aws-jwt-verify";
import { v4 as uuidv4 } from "uuid";
import { isAdminClaims } from "../../lib/admin-access";
import { cognitoDirectory } from "../../lib/admins/directory";
import { acceptAdmin, adminService } from "../../lib/admins/service";
import { memberAdmin } from "../../lib/members/admin";
import { importOldSite } from "../../lib/members/import";
import { siteMailer } from "../../lib/members/mailer";
import { mantraService } from "../../lib/members/mantra-service";
import { AdminProblem } from "../../lib/members/problem";
import { dynamoStore } from "../../lib/members/store";
import { MAX_MEDIA_BYTES, mediaTypeOf } from "../../lib/media-types";
import {
  isPublished,
  localeOf,
  neighboursOf,
  pageOfPosts,
  publishedPosts,
  type ListedPost,
} from "../../lib/post-list";
import { compress } from "./compress";

const dynamoClient = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(dynamoClient);
const s3Client = new S3Client({});

const COGNITO_USER_POOL_ID = process.env.COGNITO_USER_POOL_ID;
const COGNITO_USER_POOL_CLIENT_ID = process.env.COGNITO_USER_POOL_CLIENT_ID;

// Create JWT verifier (cached)
let jwtVerifier: ReturnType<typeof CognitoJwtVerifier.create> | null = null;

const getJwtVerifier = () => {
  if (jwtVerifier) {
    return jwtVerifier;
  }

  if (!COGNITO_USER_POOL_ID) {
    throw new Error("COGNITO_USER_POOL_ID environment variable is not set");
  }

  jwtVerifier = CognitoJwtVerifier.create({
    userPoolId: COGNITO_USER_POOL_ID,
    tokenUse: "access",
    ...(COGNITO_USER_POOL_CLIENT_ID && {
      clientId: COGNITO_USER_POOL_CLIENT_ID,
    }),
  });

  return jwtVerifier;
};

// Reads all items of a table. One scan returns 1 MB at most, so it must be
// repeated until there is no next part.
async function scanAll(tableName: string): Promise<Record<string, any>[]> {
  const items: Record<string, any>[] = [];
  let ExclusiveStartKey: Record<string, any> | undefined;
  do {
    const page = await docClient.send(
      new ScanCommand({ TableName: tableName, ExclusiveStartKey }),
    );
    items.push(...(page.Items ?? []));
    ExclusiveStartKey = page.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return items;
}

// What the dashboard shows or uses of each post in its list. The editor reads
// the complete post.
const LIST_FIELDS = [
  "id",
  "locale",
  "title",
  "author",
  "date",
  "category",
  "excerpt",
  "pinned",
  "tags",
  "publish",
];

// Blog handlers
async function handleBlogList() {
  const tableName = process.env.BLOG_POSTS_TABLE;
  if (!tableName) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Table name not configured" }),
    };
  }

  const blogs = (await scanAll(tableName)).map((item) =>
    Object.fromEntries(LIST_FIELDS.map((field) => [field, item[field]])),
  );
  return {
    statusCode: 200,
    body: JSON.stringify({ blogs }),
  };
}

// The public pages use this list on each request, so keep it for a short time.
// An edit in the dashboard is visible after this time at the latest.
const LIST_CACHE_MS = 30_000;
let listCache: { time: number; items: ListedPost[] } | null = null;

async function cachedPosts(tableName: string): Promise<ListedPost[]> {
  if (!listCache || Date.now() - listCache.time > LIST_CACHE_MS) {
    const items = (await scanAll(tableName)) as ListedPost[];
    listCache = { time: Date.now(), items };
  }
  return listCache.items;
}

// Public blog list - returns only published blogs (no auth required)
// ?locale=zh   posts of the Chinese site (default: English)
// ?page=1      one page only, with total, categories and tags. Filters:
//              pageSize, category, tag, search
// ?legacyPath= the post that had this path on the old Chinese site
async function handlePublicBlogList(query: Record<string, string>) {
  const tableName = process.env.BLOG_POSTS_TABLE;
  if (!tableName) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Table name not configured" }),
    };
  }

  const items = await cachedPosts(tableName);
  const blogs = publishedPosts(items, localeOf(query));

  if (query.legacyPath) {
    const found = blogs.filter((post) => post.legacyPath === query.legacyPath);
    return { statusCode: 200, body: JSON.stringify({ blogs: found }) };
  }

  if (query.page) {
    const result = pageOfPosts(blogs, {
      page: Number.parseInt(query.page, 10) || 1,
      pageSize: Math.min(
        Math.max(Number.parseInt(query.pageSize, 10) || 12, 1),
        50,
      ),
      category: query.category,
      tag: query.tag,
      search: query.search?.slice(0, 100),
    });
    return { statusCode: 200, body: JSON.stringify(result) };
  }

  return { statusCode: 200, body: JSON.stringify({ blogs }) };
}

// Public blog get - returns single published blog (no auth required)
async function handlePublicBlogGet(id: string) {
  const tableName = process.env.BLOG_POSTS_TABLE;
  const bucketName = process.env.BLOG_STORAGE_BUCKET;

  if (!tableName || !bucketName) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Configuration missing" }),
    };
  }

  const command = new GetCommand({ TableName: tableName, Key: { id } });
  const result = await docClient.send(command);

  if (!result.Item) {
    return {
      statusCode: 404,
      body: JSON.stringify({ error: "Blog not found" }),
    };
  }

  // Only published blogs with a current or past date
  if (!isPublished(result.Item as ListedPost)) {
    return {
      statusCode: 404,
      body: JSON.stringify({ error: "Blog not found" }),
    };
  }

  // Get content from S3
  if (result.Item.s3Key) {
    try {
      const s3Command = new GetObjectCommand({
        Bucket: bucketName,
        Key: result.Item.s3Key,
      });
      const s3Result = await s3Client.send(s3Command);
      result.Item.content = (await s3Result.Body?.transformToString()) || "";
    } catch (_s3Error) {
      result.Item.content = "";
    }
  }

  const sameLocale = publishedPosts(
    await cachedPosts(tableName),
    localeOf(result.Item),
  );
  return {
    statusCode: 200,
    body: JSON.stringify({ ...result.Item, ...neighboursOf(sameLocale, id) }),
  };
}

async function handleBlogGet(id: string) {
  const tableName = process.env.BLOG_POSTS_TABLE;
  const bucketName = process.env.BLOG_STORAGE_BUCKET;

  if (!tableName || !bucketName) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Configuration missing" }),
    };
  }

  const command = new GetCommand({ TableName: tableName, Key: { id } });
  const result = await docClient.send(command);

  if (!result.Item) {
    return {
      statusCode: 404,
      body: JSON.stringify({ error: "Blog not found" }),
    };
  }

  // Get content from S3
  if (result.Item.s3Key) {
    try {
      const s3Command = new GetObjectCommand({
        Bucket: bucketName,
        Key: result.Item.s3Key,
      });
      const s3Result = await s3Client.send(s3Command);
      result.Item.content = (await s3Result.Body?.transformToString()) || "";
    } catch (_s3Error) {
      result.Item.content = "";
    }
  }

  return { statusCode: 200, body: JSON.stringify(result.Item) };
}

async function handleBlogCreate(body: any) {
  const tableName = process.env.BLOG_POSTS_TABLE;
  const bucketName = process.env.BLOG_STORAGE_BUCKET;

  if (!tableName || !bucketName) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Configuration missing" }),
    };
  }

  const {
    title,
    subtitle,
    author,
    date,
    category,
    excerpt,
    image,
    featured,
    pinned,
    tags,
    publish,
    seo,
    content,
  } = body;
  const locale = localeOf(body);

  if (!title || !author || !category || !excerpt || !content) {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: "Missing required fields" }),
    };
  }

  const blogId = uuidv4();
  const s3Key = `blogs/${blogId}.mdx`;
  const now = new Date().toISOString();

  // Save to S3
  await s3Client.send(
    new PutObjectCommand({
      Bucket: bucketName,
      Key: s3Key,
      Body: content,
      ContentType: "text/markdown",
    }),
  );

  // Save to DynamoDB
  const blogItem = {
    id: blogId,
    locale,
    title,
    subtitle: subtitle || "",
    author,
    date: date || now,
    category,
    excerpt,
    image: image || "",
    featured: featured || false,
    pinned: pinned || false,
    tags: tags || [],
    publish: publish || false,
    seo: seo || {},
    s3Key,
    createdAt: now,
    updatedAt: now,
  };

  await docClient.send(
    new PutCommand({ TableName: tableName, Item: blogItem }),
  );
  listCache = null;

  return { statusCode: 201, body: JSON.stringify(blogItem) };
}

async function handleBlogUpdate(id: string, body: any) {
  const tableName = process.env.BLOG_POSTS_TABLE;
  const bucketName = process.env.BLOG_STORAGE_BUCKET;

  if (!tableName || !bucketName) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Configuration missing" }),
    };
  }

  // Get existing
  const getCommand = new GetCommand({ TableName: tableName, Key: { id } });
  const existing = await docClient.send(getCommand);

  if (!existing.Item) {
    return {
      statusCode: 404,
      body: JSON.stringify({ error: "Blog not found" }),
    };
  }

  // Update S3 if content provided
  const s3Key = existing.Item.s3Key || `blogs/${id}.mdx`;
  if (body.content !== undefined) {
    await s3Client.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: s3Key,
        Body: body.content,
        ContentType: "text/markdown",
      }),
    );
  }

  // Update DynamoDB
  const updatedItem = {
    ...existing.Item,
    ...(body.locale !== undefined && { locale: localeOf(body) }),
    ...(body.title !== undefined && { title: body.title }),
    ...(body.subtitle !== undefined && { subtitle: body.subtitle }),
    ...(body.author !== undefined && { author: body.author }),
    ...(body.date !== undefined && { date: body.date }),
    ...(body.category !== undefined && { category: body.category }),
    ...(body.excerpt !== undefined && { excerpt: body.excerpt }),
    ...(body.image !== undefined && { image: body.image }),
    ...(body.featured !== undefined && { featured: body.featured }),
    ...(body.pinned !== undefined && { pinned: body.pinned }),
    ...(body.tags !== undefined && { tags: body.tags }),
    ...(body.publish !== undefined && { publish: body.publish }),
    ...(body.seo !== undefined && { seo: body.seo }),
    s3Key,
    updatedAt: new Date().toISOString(),
  };

  await docClient.send(
    new PutCommand({ TableName: tableName, Item: updatedItem }),
  );
  listCache = null;

  return { statusCode: 200, body: JSON.stringify(updatedItem) };
}

async function handleBlogDelete(id: string) {
  const tableName = process.env.BLOG_POSTS_TABLE;
  const bucketName = process.env.BLOG_STORAGE_BUCKET;

  if (!tableName || !bucketName) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Configuration missing" }),
    };
  }

  // Get to find S3 key
  const getCommand = new GetCommand({ TableName: tableName, Key: { id } });
  const existing = await docClient.send(getCommand);

  if (!existing.Item) {
    return {
      statusCode: 404,
      body: JSON.stringify({ error: "Blog not found" }),
    };
  }

  // Delete from S3
  if (existing.Item.s3Key) {
    try {
      await s3Client.send(
        new DeleteObjectCommand({
          Bucket: bucketName,
          Key: existing.Item.s3Key,
        }),
      );
    } catch (_s3Error) {
      // Continue even if S3 delete fails
    }
  }

  // Delete from DynamoDB
  await docClient.send(
    new DeleteCommand({ TableName: tableName, Key: { id } }),
  );

  listCache = null;

  return {
    statusCode: 200,
    body: JSON.stringify({ message: "Blog deleted successfully" }),
  };
}

// Media handlers
async function handleMediaList() {
  const tableName = process.env.MEDIA_ASSETS_TABLE;
  if (!tableName) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Table name not configured" }),
    };
  }

  const items = await scanAll(tableName);
  return {
    statusCode: 200,
    body: JSON.stringify({ media: items }),
  };
}

async function handleMediaUpload(body: any) {
  const tableName = process.env.MEDIA_ASSETS_TABLE;
  const bucketName = process.env.MEDIA_STORAGE_BUCKET;

  if (!tableName || !bucketName) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Configuration missing" }),
    };
  }

  const { filename, size } = body;
  if (typeof filename !== "string" || !filename) {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: "Filename is required" }),
    };
  }

  const media = mediaTypeOf(filename);
  if (!media) {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: `File type not permitted: ${filename}` }),
    };
  }

  if (!Number.isInteger(size) || size <= 0) {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: "File size is required" }),
    };
  }
  if (size > MAX_MEDIA_BYTES) {
    return {
      statusCode: 400,
      body: JSON.stringify({
        error: `File size exceeds the maximum limit of 1MB. File size: ${(size / (1024 * 1024)).toFixed(2)}MB`,
      }),
    };
  }

  const { type, mime: contentType, extension } = media;
  const mediaId = uuidv4();
  // The original name is kept in the table. The address uses only the id.
  const s3Key = `media/${type}/${mediaId}.${extension}`;

  // Generate presigned URL
  const putCommand = new PutObjectCommand({
    Bucket: bucketName,
    Key: s3Key,
    ContentType: contentType,
    ContentLength: size,
  });
  // Sign the type and the size, so that S3 refuses a different file
  const uploadUrl = await getSignedUrl(s3Client, putCommand, {
    expiresIn: 300,
    signableHeaders: new Set(["host", "content-type", "content-length"]),
  });

  const region = process.env.AWS_REGION || "ap-southeast-2";
  const publicUrl = `https://${bucketName}.s3.${region}.amazonaws.com/${s3Key}`;

  // Save metadata
  const mediaItem = {
    id: mediaId,
    filename,
    s3Key,
    url: publicUrl,
    type,
    size,
    uploadedAt: new Date().toISOString(),
  };

  await docClient.send(
    new PutCommand({ TableName: tableName, Item: mediaItem }),
  );

  return {
    statusCode: 200,
    body: JSON.stringify({ uploadUrl, contentType, media: mediaItem }),
  };
}

async function handleMediaDelete(id: string) {
  const tableName = process.env.MEDIA_ASSETS_TABLE;
  const bucketName = process.env.MEDIA_STORAGE_BUCKET;

  if (!tableName || !bucketName) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Configuration missing" }),
    };
  }

  // Get to find S3 key
  const getCommand = new GetCommand({ TableName: tableName, Key: { id } });
  const existing = await docClient.send(getCommand);

  if (!existing.Item) {
    return {
      statusCode: 404,
      body: JSON.stringify({ error: "Media not found" }),
    };
  }

  // Delete from S3
  if (existing.Item.s3Key) {
    try {
      await s3Client.send(
        new DeleteObjectCommand({
          Bucket: bucketName,
          Key: existing.Item.s3Key,
        }),
      );
    } catch (_s3Error) {
      // Continue even if S3 delete fails
    }
  }

  // Delete from DynamoDB
  await docClient.send(
    new DeleteCommand({ TableName: tableName, Key: { id } }),
  );

  return {
    statusCode: 200,
    body: JSON.stringify({ message: "Media deleted successfully" }),
  };
}

// Members of both sites
// GET    /api/admin/members                 all members
// GET    /api/admin/members/activity        what members and admins did
//        ?member=<id>                       the activity of one member
// POST   /api/admin/members                 add a member
// POST   /api/admin/members/import          the members of the old site
// PUT    /api/admin/members/:id             change the status or the name
// DELETE /api/admin/members/:id             delete the account
async function handleMembers(
  method: string,
  id: string | undefined,
  query: Record<string, string>,
  body: any,
  admin: string,
) {
  const store = dynamoStore(process.env.MEMBERS_TABLE!);
  const members = memberAdmin(store, admin, {
    sendMail: siteMailer(store),
    sites: {
      en: process.env.ENGLISH_SITE_URL!,
      zh: process.env.CHINESE_SITE_URL!,
    },
  });
  const answer = (data: object, statusCode = 200) => ({
    statusCode,
    body: JSON.stringify(data),
  });

  try {
    if (method === "GET" && id === "activity") {
      return answer({ activity: await members.activity(query.member) });
    }
    if (method === "GET" && !id) {
      return answer({ members: await members.list() });
    }
    if (method === "POST" && id === "import") {
      return answer(await importOldSite(store, body, admin));
    }
    if (method === "POST" && !id) return answer(await members.add(body), 201);
    if (method === "PUT" && id) return answer(await members.change(id, body));
    if (method === "DELETE" && id) {
      await members.remove(id);
      return answer({ message: "Member deleted" });
    }
    return answer({ error: "Method not allowed" }, 405);
  } catch (error) {
    if (error instanceof AdminProblem) {
      return answer({ error: error.message }, 400);
    }
    throw error;
  }
}

// The people of 大悲咒共修 and their numbers
// GET  /api/admin/mantra             the totals and all people
// GET  /api/admin/mantra/history     the changes, ?person=<id> for one person
// POST /api/admin/mantra             add a person without an account
// PUT  /api/admin/mantra/:id         correct the total, change the automatic
//                                    number, hide the person, or connect the
//                                    person to a member
async function handleMantra(
  method: string,
  id: string | undefined,
  query: Record<string, string>,
  body: any,
  admin: string,
) {
  const mantra = mantraService(dynamoStore(process.env.MEMBERS_TABLE!)).admin(
    admin,
  );
  const answer = (data: object, statusCode = 200) => ({
    statusCode,
    body: JSON.stringify(data),
  });

  try {
    if (method === "GET" && id === "history") {
      return answer({ history: await mantra.history(query.person) });
    }
    if (method === "GET" && !id) return answer(await mantra.list());
    if (method === "POST" && !id) return answer(await mantra.add(body), 201);
    if (method === "PUT" && id) return answer(await mantra.change(id, body));
    return answer({ error: "Method not allowed" }, 405);
  } catch (error) {
    if (error instanceof AdminProblem) {
      return answer({ error: error.message }, 400);
    }
    throw error;
  }
}

// The admins of the dashboard
// GET    /api/admin/admins        all admins and open invitations
// POST   /api/admin/admins        invite a person: { email }
// PUT    /api/admin/admins/:id    send the invitation again
// DELETE /api/admin/admins/:id    remove the admin or the invitation
// PUT    /api/admin/admins/reviewer  select who gets the emails about waiting
//                                 members: { id }, or {} for nobody
async function handleAdmins(
  method: string,
  id: string | undefined,
  body: any,
  adminId: string,
) {
  const store = dynamoStore(process.env.MEMBERS_TABLE!);
  const admins = adminService({
    directory: cognitoDirectory(COGNITO_USER_POOL_ID!),
    store,
    sendMail: siteMailer(store),
    loginUrl: process.env.ADMIN_LOGIN_URL!,
    adminId,
  });
  const answer = (data: object, statusCode = 200) => ({
    statusCode,
    body: JSON.stringify(data),
  });

  try {
    if (method === "GET" && !id) {
      return answer({ admins: await admins.list() });
    }
    if (method === "POST" && !id) return answer(await admins.invite(body), 201);
    if (method === "PUT" && id === "reviewer") {
      await admins.selectReviewer(body.id);
      return answer({ message: "Saved" });
    }
    if (method === "PUT" && id) return answer(await admins.resend(id));
    if (method === "DELETE" && id) {
      await admins.remove(id);
      return answer({ message: "Admin removed" });
    }
    return answer({ error: "Method not allowed" }, 405);
  } catch (error) {
    if (error instanceof AdminProblem) {
      return answer({ error: error.message }, 400);
    }
    throw error;
  }
}

// Helper function to verify Cognito access token using JWT verification
// This is faster and more efficient than GetUserCommand (no API call needed)
async function verifyCognitoToken(
  accessToken: string,
): Promise<{ email: string; sub: string; isAdmin: boolean } | null> {
  try {
    const verifier = getJwtVerifier();

    // Verify token locally (checks signature, expiration, issuer, audience)
    const payload = await verifier.verify(accessToken);

    // Extract user information from JWT payload
    const email =
      (payload.email as string) || (payload.username as string) || "";
    const sub = payload.sub as string;

    if (!sub) {
      return null;
    }

    return { email, sub, isAdmin: isAdminClaims(payload) };
  } catch (error: any) {
    // Handle specific error types
    if (error.name === "TokenExpiredError") {
      console.error("Token verification error: Token has expired");
    } else if (error.name === "TokenInvalidError") {
      console.error("Token verification error: Token is invalid");
    } else {
      console.error("Token verification error:", error.message || error);
    }
    return null;
  }
}

// Helper function to extract token from Authorization header
function extractToken(event: any): string | null {
  const authHeader =
    event.headers?.authorization || event.headers?.Authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  return authHeader.substring(7);
}

// Auth handler - now just returns success, actual auth happens client-side with Cognito
async function handleAuthLogin(_body: any) {
  // This endpoint is no longer needed for Cognito authentication
  // Authentication happens directly in the browser with Cognito
  // But we keep it for backward compatibility or can remove it
  return {
    statusCode: 200,
    body: JSON.stringify({
      message: "Use Cognito authentication directly from client",
    }),
  };
}

// Main handler
export async function handler(event: any) {
  const method =
    event.requestContext?.http?.method || event.httpMethod || "GET";
  const rawPath =
    event.requestContext?.http?.path || event.rawPath || event.path || "/";
  const body = event.body
    ? typeof event.body === "string"
      ? JSON.parse(event.body)
      : event.body
    : {};

  // CORS is handled automatically by Lambda Function URL (configured in sst.config.ts)
  // Do not add CORS headers manually as it causes duplicate headers
  // OPTIONS preflight requests are also handled automatically by Function URL

  try {
    // Public routes (no auth required)
    const isPublicRoute = rawPath.startsWith("/api/public/");

    let admin = "";
    let adminId = "";

    // Check authentication for protected routes (all routes except login and public routes)
    if (!rawPath.startsWith("/api/admin/auth/login") && !isPublicRoute) {
      const token = extractToken(event);
      if (!token) {
        return {
          statusCode: 401,
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ error: "Unauthorized: No token provided" }),
        };
      }

      const user = await verifyCognitoToken(token);
      if (!user) {
        return {
          statusCode: 401,
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ error: "Unauthorized: Invalid token" }),
        };
      }

      // A valid login is not sufficient. The user must be an admin.
      if (!user.isAdmin) {
        return {
          statusCode: 403,
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ error: "Forbidden: Admin access required" }),
        };
      }
      admin = user.email;
      adminId = user.sub;
      const members = dynamoStore(process.env.MEMBERS_TABLE!);
      if (!(await acceptAdmin(members, adminId))) {
        return {
          statusCode: 403,
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ error: "Your admin access was removed." }),
        };
      }
    }

    let result: { statusCode: number; body: string } | undefined;

    // Parse path to extract IDs
    // Path format: /api/admin/blogs/{id} or /api/admin/media/{id}
    const pathParts = rawPath.split("/").filter(Boolean);
    const id = pathParts[pathParts.length - 1];
    const isIdRoute =
      id && id !== "blogs" && id !== "media" && id !== "admin" && id !== "api";

    // Route based on path
    // Public routes (no auth required)
    if (rawPath.startsWith("/api/public/blogs")) {
      if (method === "GET" && isIdRoute) {
        result = await handlePublicBlogGet(id);
      } else if (method === "GET") {
        result = await handlePublicBlogList(event.queryStringParameters ?? {});
      } else {
        result = {
          statusCode: 405,
          body: JSON.stringify({ error: "Method not allowed" }),
        };
      }
    } else if (
      rawPath.startsWith("/api/admin/auth/login") &&
      method === "POST"
    ) {
      result = await handleAuthLogin(body);
    } else if (rawPath.startsWith("/api/admin/blogs")) {
      if (method === "GET" && isIdRoute) {
        result = await handleBlogGet(id);
      } else if (method === "GET") {
        result = await handleBlogList();
      } else if (method === "POST") {
        result = await handleBlogCreate(body);
      } else if (method === "PUT" && isIdRoute) {
        result = await handleBlogUpdate(id, body);
      } else if (method === "DELETE" && isIdRoute) {
        result = await handleBlogDelete(id);
      } else {
        result = {
          statusCode: 405,
          body: JSON.stringify({ error: "Method not allowed" }),
        };
      }
    } else if (/^\/api\/admin\/admins(\/|$)/.test(rawPath)) {
      result = await handleAdmins(method, pathParts[3], body, adminId);
    } else if (/^\/api\/admin\/members(\/|$)/.test(rawPath)) {
      result = await handleMembers(
        method,
        pathParts[3],
        event.queryStringParameters ?? {},
        body,
        admin,
      );
    } else if (/^\/api\/admin\/mantra(\/|$)/.test(rawPath)) {
      result = await handleMantra(
        method,
        pathParts[3],
        event.queryStringParameters ?? {},
        body,
        admin,
      );
    } else if (rawPath.startsWith("/api/admin/media")) {
      if (method === "GET") {
        result = await handleMediaList();
      } else if (method === "POST") {
        result = await handleMediaUpload(body);
      } else if (method === "DELETE" && isIdRoute) {
        result = await handleMediaDelete(id);
      } else {
        result = {
          statusCode: 405,
          body: JSON.stringify({ error: "Method not allowed" }),
        };
      }
    } else {
      result = {
        statusCode: 404,
        body: JSON.stringify({ error: "Not found" }),
      };
    }

    return compress(
      {
        statusCode: result.statusCode,
        headers: {
          "Content-Type": "application/json",
        },
        body: result.body,
      },
      event.headers?.["accept-encoding"],
    );
  } catch (error: any) {
    console.error("Error in API handler:", error);
    return {
      statusCode: 500,
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ error: error.message || "Internal server error" }),
    };
  }
}
