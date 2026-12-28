import { fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MantraPractice } from "../components/MantraPractice";
import {
  greatCompassionChinese,
  mantraLines as greatCompassion,
} from "../data/MantraTextGreatCompassion";
import {
  mantraLines as shurangama,
  shurangamaChinese,
} from "../data/MantraTextShurangama";

beforeEach(() => localStorage.clear());
afterEach(() => vi.doUnmock("@/i18n"));

it.each([
  ["Great Compassion", greatCompassionChinese, greatCompassion, 87],
  ["Shurangama", shurangamaChinese, shurangama, 554],
] as const)(
  "has one character for each syllable of the %s Mantra",
  (_, chinese, readings, total) => {
    expect(chinese).toHaveLength(total);
    for (const reading of [readings.pinyin, readings.phonetic]) {
      expect(reading).toHaveLength(total);
      chinese.forEach((line, i) => {
        expect(line, `line ${i + 1}`).toMatch(/^\p{Script=Han}+$/u);
        expect([...line], `line ${i + 1}`).toHaveLength(
          reading[i].trim().split(" ").length,
        );
      });
    }
  },
);

it("keeps the characters off the English site", () => {
  const { container, queryByLabelText } = render(<MantraPractice />);
  expect(container.querySelector(".mp-line span")?.textContent).toBe(
    "na mo he la da nuo duo la ye ye",
  );
  expect(container.querySelector("ruby")).toBeNull();
  expect(queryByLabelText("Show Chinese characters")).toBeNull();
});

it("shows the characters above the pinyin on the Chinese site", async () => {
  vi.resetModules();
  vi.doMock("@/i18n", async (original) => ({
    ...(await original<typeof import("@/i18n")>()),
    isChinese: true,
  }));
  const { MantraPractice: Chinese } =
    await import("../components/MantraPractice");
  const { container, getByLabelText } = render(<Chinese />);
  expect(container.querySelector("ruby")?.textContent).toBe("南na");
  expect(container.querySelectorAll(".mp-chinese")).toHaveLength(87);
  fireEvent.click(getByLabelText("顯示漢字"));
  expect(container.querySelector("ruby")).toBeNull();
});
