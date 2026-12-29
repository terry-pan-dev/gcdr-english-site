import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { LoginForm } from "../components/member/LoginForm";
import { t } from "../i18n";

vi.mock("../components/member/api", () => ({
  solveBotCheck: async () => "check",
  callApi: async () => ({ request: "login" }),
}));

const text = t.member;

it("explains email login until the member requests a code", async () => {
  render(<LoginForm next="/account" />);
  expect(screen.getByText(text.emailLogin.intro)).toBeVisible();
  expect(screen.getByRole("list")).toHaveTextContent(text.sendEmail);
  expect(screen.getByText(text.emailLogin.noPassword)).toBeVisible();

  fireEvent.change(screen.getByLabelText(text.email), {
    target: { value: "member@example.com" },
  });
  fireEvent.click(screen.getByRole("button", { name: text.sendEmail }));
  expect(await screen.findByLabelText(text.code)).toBeVisible();
  expect(screen.queryByText(text.emailLogin.intro)).toBeNull();
  expect(screen.queryByText(text.emailLogin.previousMembers)).toBeNull();
});

it("keeps login instructions off the registration form", () => {
  render(<LoginForm register next="/account" />);
  expect(screen.getByLabelText(text.name)).toBeVisible();
  expect(screen.queryByText(text.emailLogin.intro)).toBeNull();
  expect(screen.queryByText(text.emailLogin.previousMembers)).toBeNull();
});
