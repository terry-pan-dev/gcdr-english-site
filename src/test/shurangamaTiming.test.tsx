import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MantraPractice } from "../components/MantraPractice";
import cttb from "../data/ShurangamaCTTBTimings.json";
import alternate from "../data/ShurangamaAlternateTimings.json";
import { mantraLines } from "../data/MantraTextShurangama";

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each([
  ["cttb", cttb, 554],
  ["hua", alternate, 552],
] as const)(
  "follows the recorded Shurangama lines for %s",
  (recording, intervals, count) => {
    expect(intervals).toHaveLength(count);
    expect(
      intervals.every(
        ([a, b], i) => b > a && (i === 0 ? a >= 0 : a === intervals[i - 1][1]),
      ),
    ).toBe(true);
    expect(mantraLines.pinyin).toHaveLength(554);
    expect(mantraLines.phonetic).toHaveLength(554);
    localStorage.setItem("mantra-selected", "shurangama");
    localStorage.setItem("mantra-recording", recording);
    localStorage.setItem("mantra-speed", "0.75");
    const { container, getByLabelText } = render(<MantraPractice />);
    const audio = container.querySelector("audio")!;
    Object.defineProperties(audio, {
      readyState: { value: 1 },
      duration: { value: intervals[count - 1][1] / 0.75 },
    });
    fireEvent.loadedMetadata(audio);
    expect(audio.src).toContain(
      recording === "cttb" ? "CTTB-smooth-75" : "alternate-smooth-75",
    );
    expect(getByLabelText("Follow recitation")).toBeChecked();
    const highlight = getByLabelText("Highlight current line");
    for (const i of [0, 187, 232, 363, 434, count - 1, 9]) {
      act(() => {
        audio.currentTime = (intervals[i][0] + intervals[i][1]) / 2 / 0.75;
        fireEvent.timeUpdate(audio);
      });
      expect(
        container
          .querySelector('[aria-current="true"]')
          ?.closest("[data-row]")
          ?.getAttribute("data-row"),
      ).toBe(String(i));
    }
    fireEvent.click(highlight);
    expect(container.querySelector('[aria-current="true"]')).toBeNull();
  },
);

it.each([
  ["cttb", cttb, "CTTB"],
  ["hua", alternate, "alternate"],
] as const)(
  "plays five-line Shurangama sections and the recorded ending for %s",
  async (recording, intervals, file) => {
    localStorage.setItem("mantra-selected", "shurangama");
    localStorage.setItem("mantra-recording", recording);
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(""));
    const samples = new Float32Array(1000000);
    vi.stubGlobal(
      "OfflineAudioContext",
      class {
        async decodeAudioData() {
          return {
            sampleRate: 1000,
            numberOfChannels: 1,
            length: samples.length,
            getChannelData: () => samples,
          };
        }
      },
    );
    const clips: Blob[] = [];
    vi.stubGlobal(
      "URL",
      class extends URL {
        static createObjectURL(blob: Blob) {
          clips.push(blob);
          return "blob:clip";
        }
        static revokeObjectURL() {}
      },
    );
    const { container, getByText } = render(<MantraPractice />);
    container.querySelector<HTMLElement>(".mp-reader")!.scrollTo = vi.fn();
    fireEvent.click(getByText("Line by line"));
    const groups = container.querySelectorAll(".mp-group");
    expect(groups).toHaveLength(111);
    expect(groups[0]).toHaveTextContent("Lines 1–5");
    expect(groups[110]).toHaveTextContent("Lines 551–554");
    expect(container.querySelectorAll("button.mp-line")).toHaveLength(
      intervals.length,
    );
    for (const [target, start, end] of [
      [groups[0].querySelector("button")!, 0, 4],
      [groups[110].querySelector("button")!, 550, intervals.length - 1],
      [container.querySelector('[data-row="5"] button.mp-line')!, 5, 5],
    ] as const) {
      await act(async () => {
        fireEvent.click(target);
      });
      expect(fetch).toHaveBeenCalledWith(
        "/assets/audio/shurangama_mantra_" + file + ".mp3",
      );
      const frames =
        Math.round(intervals[end][1] * 1000) -
        Math.round(intervals[start][0] * 1000);
      expect(clips.pop()?.size).toBe(44 + frames * 2);
    }
  },
);

it("remembers section ticks separately for each mantra and allows unchecking", () => {
  localStorage.setItem("practice-mode", "lines");
  localStorage.setItem("mantra-selected", "greatCompassion");
  const first = render(<MantraPractice />);
  fireEvent.click(first.getByLabelText("Lines 1–6 memorised"));
  first.unmount();

  localStorage.setItem("mantra-selected", "shurangama");
  const other = render(<MantraPractice />);
  expect(
    other.container.querySelector('[aria-label="Lines 1–5 memorised"]'),
  ).not.toBeChecked();
  other.unmount();

  localStorage.setItem("mantra-selected", "greatCompassion");
  localStorage.setItem("practice-line-recording", "master-hua");
  const restored = render(<MantraPractice />);
  const checkbox = restored.getByLabelText("Lines 1–6 memorised");
  expect(checkbox).toBeChecked();
  Object.defineProperty(Element.prototype, "scrollIntoView", {
    configurable: true,
    value: vi.fn(),
  });
  try {
    fireEvent.keyDown(restored.getByLabelText("Jump to section"), {
      key: "Enter",
    });
    const item = restored.getByRole("option", {
      name: /Lines 1–6\s*memorised/,
    });
    expect(item.querySelector("svg")).toBeTruthy();
    fireEvent.keyDown(item, { key: "Escape" });
  } finally {
    Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  }
  fireEvent.click(checkbox);
  restored.unmount();
  expect(
    render(<MantraPractice />).getByLabelText("Lines 1–6 memorised"),
  ).not.toBeChecked();
});

it.each(["full", "lines"])(
  "shows the Master Hua reminder only when selected in %s mode",
  (mode) => {
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    localStorage.setItem("mantra-selected", "greatCompassion");
    localStorage.setItem("practice-mode", mode);
    const { container, getByLabelText, queryByText } = render(
      <MantraPractice />,
    );
    const audio = container.querySelector("audio")!;
    const reminder = /Please listen to Venerable Master Hua/;
    expect(queryByText(reminder)).toBeNull();
    fireEvent.click(getByLabelText("Master Hua"));
    if (mode === "full")
      expect(audio.src).toContain("great_compassion_mantra_Master_Hua.mp3");
    expect(queryByText(reminder)).toBeInTheDocument();
    fireEvent.click(getByLabelText("CTTB"));
    expect(audio.src).toContain("great_compassion_mantra_HQ.mp3");
    expect(queryByText(reminder)).toBeNull();
  },
);

it.each([1, 0.75, 0.5])("skips the Master Hua lead-in at %sx", (speed) => {
  localStorage.setItem("mantra-selected", "greatCompassion");
  localStorage.setItem("practice-full-recording", "master-hua");
  localStorage.setItem("mantra-speed", String(speed));
  const { container } = render(<MantraPractice />);
  const audio = container.querySelector("audio")!;
  Object.defineProperties(audio, {
    readyState: { value: 1 },
    duration: { value: 300 / speed },
  });
  fireEvent.loadedMetadata(audio);
  expect(audio.currentTime).toBeCloseTo(5.35 / speed);
  audio.currentTime = audio.duration;
  fireEvent.ended(audio);
  expect(audio.currentTime).toBeCloseTo(5.35 / speed);
});

it("lists Pinyin first and remembers a visitor's Recitation choice", () => {
  const first = render(<MantraPractice />);
  const pinyin = first.getByLabelText("Pinyin");
  const recitation = first.getByLabelText("Recitation");
  expect(pinyin).toBeChecked();
  expect(
    pinyin.compareDocumentPosition(recitation) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  fireEvent.click(recitation);
  first.unmount();
  expect(render(<MantraPractice />).getByLabelText("Recitation")).toBeChecked();
});
