import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const { callApi } = vi.hoisted(() => ({ callApi: vi.fn() }));
vi.mock("../components/member/api", () => ({ callApi }));

import { PasswordForm } from "../components/member/AccountForms";
import { t } from "../i18n";

it("shows the password form only after a click, and hides it after the save", async () => {
  callApi.mockResolvedValue({});
  render(<PasswordForm hasPassword={false} />);
  expect(screen.queryByLabelText(t.member.password)).toBeNull();

  fireEvent.click(screen.getByText(t.member.setPassword));
  fireEvent.change(screen.getByLabelText(t.member.password), {
    target: { value: "a long password" },
  });
  fireEvent.click(screen.getByText(t.member.savePassword));

  await waitFor(() => screen.getByText(t.member.passwordSaved));
  expect(callApi).toHaveBeenCalledWith("set-password", {
    password: "a long password",
  });
  expect(screen.queryByLabelText(t.member.newPassword)).toBeNull();
  expect(screen.getByText(t.member.changePassword)).toBeVisible();
});
