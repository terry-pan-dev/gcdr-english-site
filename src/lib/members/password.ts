import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

// Each check uses 32 MB of memory and about 0.1 s, so that stolen hashes are
// expensive to guess
const COST = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, 32, COST, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return ["scrypt", salt.toString("base64"), key.toString("base64")].join(":");
}

/** Without a hash the check takes the same time and always fails. */
export async function isPassword(
  password: string,
  hash: string | undefined,
): Promise<boolean> {
  const [, salt = "", key = ""] = (hash ?? "").split(":");
  const expected = Buffer.from(key, "base64");
  const actual = await derive(password, Buffer.from(salt, "base64"));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
