import { fireEvent, render } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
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

it("shows the characters with the pinyin when the reader asks for them", () => {
  const { container, getByLabelText } = render(<MantraPractice />);
  expect(container.querySelector("ruby")).toBeNull();
  fireEvent.click(getByLabelText("Show Chinese characters"));
  expect(container.querySelector("ruby")?.textContent).toBe("南na");
  expect(container.querySelectorAll(".mp-chinese")).toHaveLength(87);
});
