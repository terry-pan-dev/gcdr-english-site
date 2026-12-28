import { beforeEach, describe, expect, it, vi } from "vitest";
import { isAdminClaims, safeAdminRedirect } from "../lib/admin-access";

const { verify, send } = vi.hoisted(() => {
  process.env.COGNITO_USER_POOL_ID = "pool";
  process.env.BLOG_POSTS_TABLE = "posts";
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

const call = (method: string, path: string, token?: string) =>
  handler({
    requestContext: { http: { method, path } },
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });

describe("safeAdminRedirect", () => {
  it("keeps admin paths", () => {
    expect(safeAdminRedirect("/admin/dashboard")).toBe("/admin/dashboard");
    expect(safeAdminRedirect("/admin/posts/12")).toBe("/admin/posts/12");
  });

  it.each([
    null,
    undefined,
    "",
    "https://example.com",
    "//example.com",
    "/\\example.com",
    "/admin/../post/x",
    "/admin//example.com",
    "javascript:alert(1)",
    "</SCRIPT><b>",
    "/admin/<b>",
    "/admin/login",
    "/administrator",
    "/admin/dashboard\n",
  ])("replaces %j with the dashboard", (value) => {
    expect(safeAdminRedirect(value)).toBe("/admin/dashboard");
  });
});

describe("isAdminClaims", () => {
  it("needs the exact group in a list", () => {
    expect(isAdminClaims({ "cognito:groups": ["admin"] })).toBe(true);
    expect(isAdminClaims({ "cognito:groups": ["member"] })).toBe(false);
    expect(isAdminClaims({ "cognito:groups": "administrators" })).toBe(false);
    expect(isAdminClaims({ "custom:role": "admin" })).toBe(false);
    expect(isAdminClaims({})).toBe(false);
  });
});

describe("admin API access", () => {
  beforeEach(() => {
    verify.mockReset();
    send.mockReset().mockResolvedValue({ Items: [] });
  });

  const adminRoutes: [string, string][] = [
    ["GET", "/api/admin/blogs"],
    ["POST", "/api/admin/blogs"],
    ["PUT", "/api/admin/blogs/1"],
    ["DELETE", "/api/admin/blogs/1"],
    ["GET", "/api/admin/media"],
    ["POST", "/api/admin/media"],
    ["DELETE", "/api/admin/media/1"],
  ];

  it.each(adminRoutes)("refuses a non-admin user: %s %s", async (m, path) => {
    verify.mockResolvedValue({ sub: "1", "cognito:groups": ["member"] });
    expect((await call(m, path, "t")).statusCode).toBe(403);
    expect(send).not.toHaveBeenCalled();
  });

  it("refuses requests without a valid token", async () => {
    expect((await call("GET", "/api/admin/blogs")).statusCode).toBe(401);
    verify.mockRejectedValue(new Error("bad token"));
    expect((await call("GET", "/api/admin/blogs", "t")).statusCode).toBe(401);
    expect(send).not.toHaveBeenCalled();
  });

  it("permits an admin", async () => {
    verify.mockResolvedValue({ sub: "1", "cognito:groups": ["admin"] });
    expect((await call("GET", "/api/admin/blogs", "t")).statusCode).toBe(200);
  });

  it("keeps the public list open", async () => {
    expect((await call("GET", "/api/public/blogs")).statusCode).toBe(200);
  });
});
