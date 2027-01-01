import { beforeEach, describe, expect, it, vi } from "vitest";
import { gunzipSync } from "node:zlib";
import { compress } from "../functions/api/compress";
import { mediaTypeOf } from "../lib/media-types";

const { verify, send } = vi.hoisted(() => {
  Object.assign(process.env, {
    COGNITO_USER_POOL_ID: "pool",
    BLOG_POSTS_TABLE: "posts",
    MEDIA_ASSETS_TABLE: "media",
    MEDIA_STORAGE_BUCKET: "bucket",
    AWS_REGION: "us-east-1",
    AWS_ACCESS_KEY_ID: "test",
    AWS_SECRET_ACCESS_KEY: "test",
  });
  return { verify: vi.fn(), send: vi.fn() };
});

vi.mock("aws-jwt-verify", () => ({
  CognitoJwtVerifier: { create: () => ({ verify }) },
}));
vi.mock("@aws-sdk/lib-dynamodb", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@aws-sdk/lib-dynamodb")>()),
  DynamoDBDocumentClient: { from: () => ({ send }) },
}));

import { handler } from "../functions/api/handler";

const call = async (method: string, path: string, body?: unknown) => {
  const result = await handler({
    requestContext: { http: { method, path } },
    headers: { authorization: "Bearer t" },
    body: body && JSON.stringify(body),
  });
  return { status: result.statusCode, body: JSON.parse(result.body) };
};

beforeEach(() => {
  verify.mockResolvedValue({ sub: "1", "cognito:groups": ["admin"] });
  send.mockReset().mockResolvedValue({});
});

describe("post list", () => {
  it("reads all parts of the table", async () => {
    const post = (id: string) => ({ id, publish: true, date: "2024-01-01" });
    send
      .mockResolvedValueOnce({
        Items: [post("a")],
        LastEvaluatedKey: { id: "a" },
      })
      .mockResolvedValueOnce({ Items: [post("b")] });
    const { body } = await call("GET", "/api/public/blogs");
    expect(body.blogs.map((b: { id: string }) => b.id)).toEqual(["a", "b"]);
    expect(send.mock.calls[1][0].input.ExclusiveStartKey).toEqual({ id: "a" });
  });
});

describe("size of the answers", () => {
  const answer = (body: string) => ({ statusCode: 200, headers: {}, body });
  const text = "text".repeat(1000);

  it("uses gzip for a large answer", () => {
    const result = compress(answer(text), "gzip, deflate, br");
    expect(result.headers["Content-Encoding"]).toBe("gzip");
    expect(result.isBase64Encoded).toBe(true);
    expect(gunzipSync(Buffer.from(result.body, "base64")).toString()).toBe(
      text,
    );
  });

  it("sends plain text when gzip has no gain or is not accepted", () => {
    expect(compress(answer("short"), "gzip").body).toBe("short");
    for (const accepted of [undefined, "br", "gzip;q=0", "gzip;q=0, br"]) {
      expect(compress(answer(text), accepted).body).toBe(text);
    }
  });

  it("sends only the fields that the dashboard list needs", async () => {
    send.mockImplementation(async ({ input }) =>
      input.Key
        ? {}
        : { Items: [{ id: "a", title: "A", seo: {}, s3Key: "k" }] },
    );
    const { body } = await call("GET", "/api/admin/blogs");
    expect(body.blogs).toEqual([{ id: "a", title: "A" }]);
  });
});

describe("admins", () => {
  it("refuses a user without the admin group", async () => {
    verify.mockResolvedValue({ sub: "2" });
    for (const method of ["GET", "POST"]) {
      expect((await call(method, "/api/admin/admins", {})).status).toBe(403);
    }
    expect(send).not.toHaveBeenCalled();
  });

  it("refuses a removed admin whose token is still valid", async () => {
    send.mockResolvedValueOnce({ Item: { id: "admin#1", removedAt: "x" } });
    expect((await call("GET", "/api/admin/blogs")).status).toBe(403);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("saves that an invited admin completed the setup", async () => {
    verify.mockResolvedValue({ sub: "3", "cognito:groups": ["admin"] });
    send.mockResolvedValueOnce({ Item: { id: "admin#3", sentAt: "x" } });
    await call("GET", "/api/admin/blogs");
    expect(send.mock.calls[1][0].input).toMatchObject({
      Key: { id: "admin#3" },
      UpdateExpression: "SET #f0 = :v0",
      ExpressionAttributeNames: { "#f0": "completedAt" },
    });
  });
});

describe("media upload", () => {
  const upload = (filename: unknown, size: unknown) =>
    call("POST", "/api/admin/media", { filename, size, type: "image" });

  it.each([
    ["page.html", 10],
    ["image.svg", 10],
    ["photo.jpg.html", 10],
    ["noextension", 10],
    ["constructor", 10],
    ["a.jpg", undefined],
    ["a.jpg", "10"],
    ["a.jpg", 0],
    ["a.jpg", 1024 * 1024 + 1],
    [undefined, 10],
  ])("refuses %j with size %j", async (filename, size) => {
    expect((await upload(filename, size)).status).toBe(400);
    // Only the check of the admin, and nothing is saved
    expect(send.mock.calls.map(([{ input }]) => input.Key)).toEqual([
      { id: "admin#1" },
    ]);
  });

  it("locks the type and the size in the upload link", async () => {
    const { status, body } = await upload("../大殿 1.JPG", 1234);
    expect(status).toBe(200);
    expect(body.contentType).toBe("image/jpeg");
    expect(body.media.s3Key).toMatch(/^media\/image\/[0-9a-f-]{36}\.jpg$/);
    const signed = new URL(body.uploadUrl).searchParams.get(
      "X-Amz-SignedHeaders",
    );
    expect(signed).toBe("content-length;content-type;host");
  });

  it("knows the permitted types", () => {
    expect(mediaTypeOf("a.mp4")?.mime).toBe("video/mp4");
    expect(mediaTypeOf("a.heic")).toBeNull();
  });
});
