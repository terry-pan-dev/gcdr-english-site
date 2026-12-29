import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { login, confirmCode, setNewPassword, logout, openAdminSession } =
  vi.hoisted(() => ({
    login: vi.fn(),
    confirmCode: vi.fn(),
    setNewPassword: vi.fn(),
    logout: vi.fn(),
    openAdminSession: vi.fn(),
  }));

vi.mock("../lib/admin-api", () => ({
  PASSWORD_RULES: "The rules",
  authApi: { login, confirmCode, setNewPassword, logout, openAdminSession },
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
    finish({ step: "done" });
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

  const submitCode = async (code: string) => {
    fireEvent.change(await screen.findByLabelText(/6-digit code/), {
      target: { value: code },
    });
    fireEvent.click(screen.getByRole("button", { name: "Login" }));
  };

  it("asks for the code after the password", async () => {
    login.mockResolvedValue({ step: "code" });
    confirmCode.mockResolvedValueOnce({ error: "This code is not correct." });
    render(<LoginForm />);
    await submit();
    const code = await screen.findByLabelText<HTMLInputElement>(/6-digit code/);
    expect(code.value).toBe("");
    await submitCode("123 456");
    expect((await screen.findByRole("alert")).textContent).toContain(
      "not correct",
    );
    expect(confirmCode).toHaveBeenCalledWith("123456");
    expect(replace).not.toHaveBeenCalled();

    openAdminSession.mockResolvedValue("admin");
    confirmCode.mockResolvedValue({ step: "done" });
    await submitCode("654321");
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/admin/dashboard"),
    );
  });

  it("shows the key when the user has no authenticator app yet", async () => {
    login.mockResolvedValue({
      step: "setup",
      uri: "otpauth://totp/GCDR:a@example.com?secret=ABCDEF",
      secret: "ABCDEF",
    });
    render(<LoginForm />);
    await submit();
    expect(await screen.findByText("ABCDEF")).toBeTruthy();
    expect(screen.getByRole("img").getAttribute("src")).toContain("svg");
  });

  it("replaces the initial password, then asks for the setup", async () => {
    login.mockResolvedValue({ step: "new-password" });
    render(<LoginForm />);
    await submit();

    const save = async (first: string, second: string) => {
      fireEvent.change(await screen.findByLabelText("New password"), {
        target: { value: first },
      });
      fireEvent.change(screen.getByLabelText("Repeat the new password"), {
        target: { value: second },
      });
      fireEvent.click(screen.getByRole("button", { name: "Save password" }));
    };
    await save("Own-pass-1", "Own-pass-2");
    expect(screen.getByRole("alert").textContent).toContain("not the same");
    await save("secret", "secret");
    expect(screen.getByRole("alert").textContent).toContain("different");
    expect(setNewPassword).not.toHaveBeenCalled();

    setNewPassword.mockResolvedValueOnce({ error: "The rules" });
    await save("own-pass-1", "own-pass-1");
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe("The rules"),
    );

    setNewPassword.mockResolvedValue({
      step: "setup",
      uri: "otpauth://totp/GCDR:a@example.com?secret=ABCDEF",
      secret: "ABCDEF",
    });
    await save("Own-pass-1", "Own-pass-1");
    expect(await screen.findByText("ABCDEF")).toBeTruthy();
    expect(setNewPassword).toHaveBeenLastCalledWith("Own-pass-1");
  });

  it("goes back to the password when the login took too long", async () => {
    login.mockResolvedValue({ step: "code" });
    confirmCode.mockResolvedValue({ error: "Took too long", expired: true });
    render(<LoginForm />);
    await submit();
    await submitCode("123456");
    await screen.findByText("Took too long");
    expect(password()).toBeTruthy();
  });

  it("signs out a user without the admin role", async () => {
    login.mockResolvedValue({ step: "done" });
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
