import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MantraCounter } from "../components/member/MantraCounter";
import { t } from "../i18n";
import type { MemberOverview } from "../lib/members/mantra-service";

const overview: MemberOverview = {
  id: "a",
  goal: 10_000_000,
  total: 0,
  today: 0,
  people: [],
  auto: undefined,
};

const count = () => screen.getByLabelText(t.mantra.reportCount);
const daily = () => screen.getByLabelText<HTMLInputElement>(t.mantra.autoCount);

describe("the form of 大悲咒共修", () => {
  it("shows one way at a time, and does not keep the typed number", () => {
    render(<MantraCounter initial={overview} name="Ann" />);
    expect(screen.getByText("Welcome, Ann")).toBeVisible();
    fireEvent.change(count(), {
      target: { value: "1080" },
    });
    expect(daily()).not.toBeVisible();

    fireEvent.click(screen.getByLabelText(t.mantra.auto));
    expect(count()).not.toBeVisible();
    expect(daily().value).toBe("");
  });

  it("opens the automatic number first when it is on", () => {
    const auto = { daily: 108, from: "2026-12-01" };
    render(<MantraCounter initial={{ ...overview, auto }} name="Ann" />);
    expect(daily().value).toBe("108");
  });

  it("marks the row of the member, and has a link to it", () => {
    const day = "2026-12-01";
    const row = { today: 1, total: 2, since: day, last: day, isAuto: false };
    const people = [
      { ...row, id: "b", name: "Ben", isAuto: true },
      { ...row, id: "a", name: "Ann" },
    ];
    render(<MantraCounter initial={{ ...overview, people }} name="Ann" />);
    const link = screen.getByRole("link", { name: t.mantra.findName });
    const marked = document.querySelector(link.getAttribute("href")!);
    expect(marked).toHaveTextContent("Ann (you) Manual");
    expect(screen.getByText("Ben").closest("tr")).toHaveTextContent("Auto");
    expect(screen.queryByText(t.mantra.notInList)).toBeNull();
  });

  it("says when the member is not in the list", () => {
    render(<MantraCounter initial={overview} name="Ann" />);
    expect(screen.getByText(t.mantra.notInList)).toBeVisible();
  });
});
