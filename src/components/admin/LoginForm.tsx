import { useEffect, useRef, useState } from "react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { authApi } from "../../lib/admin-api";
import { configureAmplifyAsync } from "../../lib/amplify-config";
import { LOGIN_REDIRECT_KEY, safeAdminRedirect } from "../../lib/admin-access";

const NOT_ADMIN_MESSAGE =
  "This account does not have admin access. Ask an administrator to add it, then log in again.";
const REFUSED_MESSAGE =
  "The dashboard did not accept your last login. Please log in again.";
const NOT_CONFIGURED_MESSAGE =
  "Authentication system not configured. Please refresh the page.";
const NO_SESSION_MESSAGE =
  "Login succeeded but session not established. Please try again.";

/**
 * checking: the page looks for a session that is still valid
 * ready:    the user can type and submit
 * login:    the login request is in progress
 * opening:  the login is complete and the browser loads the dashboard
 */
type Phase = "checking" | "ready" | "login" | "opening";

const BUTTON_TEXT: Record<Phase, string> = {
  checking: "Login",
  ready: "Login",
  login: "Logging in...",
  opening: "Opening dashboard...",
};

export function LoginForm() {
  const [phase, setPhase] = useState<Phase>("checking");
  const [error, setError] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  // The form stays locked in this phase until the browser leaves the page.
  const openDashboard = () => {
    setPhase("opening");
    sessionStorage.setItem(LOGIN_REDIRECT_KEY, "true");
    // "replace" keeps the login page out of the browser's Back history.
    window.location.replace(safeAdminRedirect((window as any).__REDIRECT_TO__));
  };

  const showError = (message: string) => {
    setError(message);
    setPhase("ready");
  };

  useEffect(() => {
    const checkSession = async () => {
      const wasRefused =
        sessionStorage.getItem(LOGIN_REDIRECT_KEY) !== null &&
        new URLSearchParams(window.location.search).has("redirect");
      sessionStorage.removeItem(LOGIN_REDIRECT_KEY);

      if (!(await configureAmplifyAsync())) {
        setPhase("ready");
        return;
      }

      const session = await authApi.openAdminSession();
      if (session === "none") {
        setPhase("ready");
      } else if (session === "admin" && !wasRefused) {
        openDashboard();
      } else {
        // The server refuses this session, so a redirect would cause a loop.
        // Sign out, so that the next login gets a new token.
        await authApi.logout();
        showError(session === "admin" ? REFUSED_MESSAGE : NOT_ADMIN_MESSAGE);
      }
    };

    checkSession().catch((err) => {
      console.error("Auth check error:", err);
      setPhase("ready");
    });
  }, []);

  // A disabled input loses the focus. After an error, give it back.
  useEffect(() => {
    if (phase === "ready" && error) {
      formRef.current?.querySelector<HTMLInputElement>("#password")?.focus();
    }
  }, [phase, error]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (phase !== "ready") return;

    // Read the values before the inputs are disabled. The inputs are not
    // controlled, so text that the browser filled in early is not lost.
    const form = new FormData(e.currentTarget);
    setError("");
    setPhase("login");

    try {
      if (!(await configureAmplifyAsync())) {
        showError(NOT_CONFIGURED_MESSAGE);
        return;
      }

      const result = await authApi.login(
        String(form.get("email")),
        String(form.get("password")),
      );
      if (result.error) {
        showError(result.error);
        return;
      }

      const session = await authApi.openAdminSession();
      if (session === "admin") {
        openDashboard();
      } else if (session === "not-admin") {
        await authApi.logout();
        showError(NOT_ADMIN_MESSAGE);
      } else {
        showError(NO_SESSION_MESSAGE);
      }
    } catch (err: any) {
      showError(err.message || "Login failed");
    }
  };

  const busy = phase === "login" || phase === "opening";

  return (
    <div
      className="min-h-screen flex items-center justify-center"
      style={{ backgroundColor: "#EBE9CF" }}
    >
      <div
        className="w-full max-w-md p-8 bg-white rounded-lg shadow-lg"
        style={{ borderColor: "#c9a050", borderWidth: "2px" }}
      >
        <h1
          className="text-3xl font-bold mb-6 text-center"
          style={{ color: "#1c1917" }}
        >
          Admin Login
        </h1>
        {/* "post" keeps the password out of the address if the form is ever
            sent without JavaScript. */}
        <form
          ref={formRef}
          method="post"
          onSubmit={handleSubmit}
          aria-busy={busy}
          className="space-y-4"
        >
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium mb-2"
              style={{ color: "#1c1917" }}
            >
              Email
            </label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              disabled={busy}
              required
              placeholder="Enter your email"
            />
          </div>
          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium mb-2"
              style={{ color: "#1c1917" }}
            >
              Password
            </label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              disabled={busy}
              required
              placeholder="Enter your password"
            />
          </div>
          {error && (
            <div role="alert" className="text-red-600 text-sm">
              {error}
            </div>
          )}
          <Button
            type="submit"
            disabled={phase !== "ready"}
            className="w-full"
            style={{ backgroundColor: "#c9a050", color: "#1c1917" }}
          >
            {BUTTON_TEXT[phase]}
          </Button>
        </form>
      </div>
    </div>
  );
}
