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
  expect(
    screen.getByRole("heading", { name: text.emailLogin.intro }),
  ).toBeVisible();
  expect(screen.queryByText(text.useEmail)).toBeNull();
  const steps = screen.getAllByRole("listitem");
  expect(steps).toHaveLength(3);
  expect(steps[1]).toHaveTextContent(text.sendEmail);
  expect(steps[2]).toHaveTextContent(text.code);
  expect(screen.getByText(text.emailLogin.noPassword)).toBeVisible();

  fireEvent.change(screen.getByLabelText(text.email), {
    target: { value: "member@example.com" },
  });
  fireEvent.click(screen.getByRole("button", { name: text.sendEmail }));
  expect(await screen.findByLabelText(text.code)).toBeVisible();
  expect(screen.queryByText(text.emailLogin.intro)).toBeNull();
  expect(screen.queryByText(text.emailLogin.previousMembers)).toBeNull();
});

it("shows the address to check and lets a member correct a typo", async () => {
  render(<LoginForm next="/account" />);
  const email = "membber@example.com";
  fireEvent.change(screen.getByLabelText(text.email), {
    target: { value: email },
  });
  fireEvent.click(screen.getByRole("button", { name: text.sendEmail }));

  expect(
    await screen.findByRole("heading", { name: text.emailLogin.missingEmail }),
  ).toBeVisible();
  const checks = screen.getAllByRole("listitem");
  expect(checks).toHaveLength(2);
  expect(checks[0]).toHaveTextContent(text.emailLogin.checkRegistration);
  expect(screen.getByRole("link", { name: text.toRegister })).toHaveAttribute(
    "href",
    "/signup",
  );
  expect(checks[1]).toHaveTextContent(text.emailLogin.checkAddress);
  expect(checks[1]).toHaveTextContent(email);
  expect(screen.getByText(text.emailLogin.checkSpam)).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: text.changeEmail }));
  expect(screen.getByLabelText(text.email)).toHaveValue(email);
  expect(screen.queryByText(text.emailLogin.missingEmail)).toBeNull();
});

it("keeps login instructions off the registration form", async () => {
  render(<LoginForm register next="/account" />);
  expect(screen.getByLabelText(text.name)).toBeVisible();
  expect(screen.queryByText(text.emailLogin.intro)).toBeNull();
  expect(screen.queryByText(text.emailLogin.previousMembers)).toBeNull();

  fireEvent.change(screen.getByLabelText(text.name), {
    target: { value: "Ann" },
  });
  fireEvent.change(screen.getByLabelText(text.email), {
    target: { value: "ann@example.com" },
  });
  fireEvent.click(screen.getByRole("button", { name: text.toRegister }));
  expect(await screen.findByText(text.codeHelp)).toBeVisible();
  expect(screen.queryByText(text.emailLogin.missingEmail)).toBeNull();
});
