import { gzipSync } from "node:zlib";

interface ApiResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
  isBase64Encoded?: boolean;
}

// A smaller text fits in one network packet, so gzip gives no gain
const MIN_BYTES = 1400;

/**
 * Makes a large answer small for clients that accept gzip. The function URL
 * does not do this, and far from the server the size decides the speed: in
 * Australia, 800 KB from us-east-1 needed 5 seconds.
 */
export function compress(
  response: ApiResponse,
  acceptEncoding?: string,
): ApiResponse {
  const headers = { ...response.headers, Vary: "Accept-Encoding" };
  const isAccepted = /\bgzip\b(?!\s*;\s*q=0(\.0*)?\s*(,|$))/i.test(
    acceptEncoding ?? "",
  );
  if (!isAccepted || Buffer.byteLength(response.body) < MIN_BYTES) {
    return { ...response, headers };
  }
  return {
    statusCode: response.statusCode,
    headers: { ...headers, "Content-Encoding": "gzip" },
    body: gzipSync(response.body).toString("base64"),
    isBase64Encoded: true,
  };
}
