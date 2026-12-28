import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { login, logout, openAdminSession } = vi.hoisted(() => ({
  login: vi.fn(),
  logout: vi.fn(),
  openAdminSession: vi.fn(),
}));

vi.mock("../lib/admin-api", () => ({
  authApi: { login, logout, openAdminSession },
}));
vi.mock("../lib/amplify-config", () => ({
  configureAmplifyAsync: async () => true,
}));

import { LoginForm } from "../components/admin/LoginForm";
import { LOGIN_REDIRECT_KEY } from "../lib/admin-access";

const replace = vi.fn();
const email = () => screen.getByLabelText<HTMLInputElement>("Email");
const password = () => screen.getByLabelText<HTMLInputElement>("Password");
const button = () => screen.getByRole<HTMLButtonElement>("button");

const openPage = (search = "") =>
  vi.stubGlobal("location", { search, replace });

const submit = async () => {
  await waitFor(() => expect(button().disabled).toBe(false));
  fireEvent.change(email(), { target: { value: "a@example.com" } });
  fireEvent.change(password(), { target: { value: "secret" } });
  fireEvent.click(button());
};

const expectLocked = (text: string) => {
  expect(button().textContent).toBe(text);
  expect(button().disabled).toBe(true);
  expect(email().disabled).toBe(true);
  expect(password().disabled).toBe(true);
};

describe("LoginForm", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    sessionStorage.clear();
    openAdminSession.mockResolvedValue("none");
    openPage();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("locks the form from submit until the dashboard opens", async () => {
    let finish = (_: object) => {};
    login.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    render(<LoginForm />);
    await submit();
    expectLocked("Logging in...");
    expect(login).toHaveBeenCalledWith("a@example.com", "secret");

    openAdminSession.mockResolvedValue("admin");
    finish({ data: {} });
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/admin/dashboard"),
    );
    expectLocked("Opening dashboard...");
  });

  it("unlocks the form and keeps the text after a wrong password", async () => {
    login.mockResolvedValue({ error: "Incorrect email or password" });
    render(<LoginForm />);
    await submit();
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Incorrect email or password",
    );
    expect(button().disabled).toBe(false);
    expect(email().value).toBe("a@example.com");
    expect(document.activeElement).toBe(password());
  });

  it("signs out a user without the admin role", async () => {
    login.mockResolvedValue({ data: {} });
    render(<LoginForm />);
    await waitFor(() => expect(button().disabled).toBe(false));
    openAdminSession.mockResolvedValue("not-admin");
    await submit();
    await screen.findByText(/does not have admin access/);
    expect(logout).toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it("opens the dashboard when a session exists", async () => {
    openAdminSession.mockResolvedValue("admin");
    openPage("?redirect=/admin/dashboard");
    render(<LoginForm />);
    await waitFor(() => expect(replace).toHaveBeenCalledTimes(1));
  });

  it("does not loop when the server refused the session", async () => {
    openAdminSession.mockResolvedValue("admin");
    openPage("?redirect=/admin/dashboard");
    sessionStorage.setItem(LOGIN_REDIRECT_KEY, "true");
    render(<LoginForm />);
    await screen.findByText(/did not accept your last login/);
    expect(replace).not.toHaveBeenCalled();
    expect(logout).toHaveBeenCalled();
  });
});
