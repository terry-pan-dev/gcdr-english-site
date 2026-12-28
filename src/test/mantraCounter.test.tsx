import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MantraCounter } from "../components/member/MantraCounter";
import type { MemberOverview } from "../lib/members/mantra-service";

const overview: MemberOverview = {
  id: "a",
  goal: 10_000_000,
  total: 0,
  today: 0,
  people: [],
  auto: undefined,
};

describe("the form of 大悲咒共修", () => {
  it("shows one way at a time, and does not keep the typed number", () => {
    render(<MantraCounter initial={overview} />);
    fireEvent.change(screen.getByLabelText("今天的遍數"), {
      target: { value: "1080" },
    });
    expect(screen.queryByLabelText("每天的遍數")).toBeNull();

    fireEvent.click(screen.getByLabelText("每日自動計數"));
    expect(screen.queryByLabelText("今天的遍數")).toBeNull();
    expect(screen.getByLabelText<HTMLInputElement>("每天的遍數").value).toBe(
      "",
    );
  });

  it("opens the automatic number first when it is on", () => {
    const auto = { daily: 108, from: "2026-12-01" };
    render(<MantraCounter initial={{ ...overview, auto }} />);
    expect(screen.getByLabelText<HTMLInputElement>("每天的遍數").value).toBe(
      "108",
    );
  });
});
