import { describe, expect, it } from "vitest";
import { en } from "../i18n/en";
import { zh } from "../i18n/zh";

// Text that is correct without Chinese characters
const SAME_IN_BOTH = new Set<string>([]);

function flatten(value: unknown, path = ""): [string, unknown][] {
  return value !== null && typeof value === "object"
    ? Object.entries(value).flatMap(([key, child]) =>
        flatten(child, path ? `${path}.${key}` : key),
      )
    : [[path, value]];
}

describe("Chinese text", () => {
  const english = flatten(en);
  const chinese = flatten(zh);

  it("has the same keys as the English text", () => {
    expect(chinese.map(([key]) => key).sort()).toEqual(
      english.map(([key]) => key).sort(),
    );
  });

  it("is Chinese", () => {
    const notChinese = chinese
      .filter(([key, text]) => {
        return !SAME_IN_BOTH.has(key) && !/\p{Script=Han}/u.test(String(text));
      })
      .map(([key]) => key);
    expect(notChinese).toEqual([]);
  });
});
