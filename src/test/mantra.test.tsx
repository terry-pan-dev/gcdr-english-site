import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MantraPractice } from "../components/MantraPractice";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  Reflect.deleteProperty(navigator, "wakeLock");
});

it("returns to the top before replay and releases the wake lock on pause", async () => {
  vi.useFakeTimers();
  const release = vi.fn().mockResolvedValue(undefined);
  const request = vi.fn().mockResolvedValue({ release });
  Object.defineProperty(navigator, "wakeLock", {
    configurable: true,
    value: { request },
  });
  const { container, getByText } = render(<MantraPractice />);
  const audio = container.querySelector("audio")!;
  audio.pause = vi.fn();
  audio.play = vi.fn().mockResolvedValue(undefined);
  const reader = container.querySelector(".mp-column")!.parentElement!;
  reader.scrollTo = vi.fn();
  fireEvent.click(getByText("Begin another recitation"));
  expect(reader.scrollTo).toHaveBeenCalledWith(
    expect.objectContaining({ top: 0 }),
  );
  act(() => vi.advanceTimersByTime(499));
  expect(audio.play).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(1));
  expect(audio.play).toHaveBeenCalledTimes(1);
  await act(async () => {
    fireEvent.play(audio);
  });
  expect(request).toHaveBeenCalledWith("screen");
  fireEvent.pause(audio);
  expect(release).toHaveBeenCalledOnce();
});
