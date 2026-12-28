// The bot check is the longest part, with about 2,000 characters
const MAX_LENGTH = 10_000;

/** The JSON object of a request, or null when it is too long or not correct. */
export async function readInput(
  request: Request,
): Promise<Record<string, unknown> | null> {
  if (Number(request.headers.get("content-length")) > MAX_LENGTH) return null;
  const text = await request.text();
  if (text.length > MAX_LENGTH) return null;
  try {
    const input = JSON.parse(text);
    return input && typeof input === "object" ? input : null;
  } catch {
    return null;
  }
}
