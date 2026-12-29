import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { renderSVG } from "uqr";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import {
  authApi,
  PASSWORD_RULES,
  type LoginResult,
  type LoginStep,
} from "../../lib/admin-api";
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

/** A step after the password: a new password, or the code of the app. */
type NextStep = Exclude<LoginStep, { step: "done" }>;

/**
 * checking: the page looks for a session that is still valid
 * ready:    the user can type and submit
 * login:    the password or the code is being checked, or saved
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
  const [nextStep, setNextStep] = useState<NextStep | null>(null);
  const [error, setError] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  // For the step that replaces the initial password
  const [email, setEmail] = useState("");
  const initialPassword = useRef("");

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

  // A disabled input loses the focus. After an error, give it back. The first
  // input of the next step gets it when it appears.
  useEffect(() => {
    if (phase === "ready" && (error || nextStep)) {
      formRef.current
        ?.querySelector<HTMLInputElement>("#code, #new-password, #password")
        ?.focus();
    }
  }, [phase, error, nextStep]);

  const continueWith = async (result: LoginResult) => {
    if ("error" in result) {
      if (result.expired) setNextStep(null);
      showError(result.error);
      return;
    }
    if (result.step !== "done") {
      setNextStep(result);
      setPhase("ready");
      return;
    }

    const session = await authApi.openAdminSession();
    if (session === "admin") {
      openDashboard();
      return;
    }
    setNextStep(null);
    if (session === "not-admin") {
      await authApi.logout();
      showError(NOT_ADMIN_MESSAGE);
    } else {
      showError(NO_SESSION_MESSAGE);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (phase !== "ready") return;

    const { step } = nextStep ?? {};
    // Read the values before the inputs are disabled. The inputs are not
    // controlled, so text that the browser filled in early is not lost.
    const form = new FormData(e.currentTarget);
    if (step === "new-password") {
      const problem = newPasswordProblem(form, initialPassword.current);
      if (problem) {
        setError(problem);
        return;
      }
    }
    setError("");
    setPhase("login");

    try {
      if (!(await configureAmplifyAsync())) {
        showError(NOT_CONFIGURED_MESSAGE);
        return;
      }

      if (step === "new-password") {
        await continueWith(
          await authApi.setNewPassword(String(form.get("new-password"))),
        );
      } else if (step) {
        await continueWith(
          await authApi.confirmCode(
            // Some apps show the code as "123 456"
            String(form.get("code")).replace(/\s/g, ""),
          ),
        );
      } else {
        const password = String(form.get("password"));
        const address = String(form.get("email"));
        setEmail(address);
        initialPassword.current = password;
        await continueWith(await authApi.login(address, password));
      }
    } catch (err: any) {
      showError(err.message || "Login failed");
    }
  };

  const startAgain = () => {
    setNextStep(null);
    setError("");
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
          {/* The keys give each step its own inputs. Without them React uses
              the password input again, and the code input shows the password. */}
          {nextStep?.step === "new-password" ? (
            <NewPassword key="new" email={email} disabled={busy} />
          ) : nextStep ? (
            <Fragment key="code">
              {nextStep.step === "setup" && <SetupHelp {...nextStep} />}
              <div>
                <label
                  htmlFor="code"
                  className="block text-sm font-medium mb-2"
                  style={{ color: "#1c1917" }}
                >
                  6-digit code from your authenticator app
                </label>
                <Input
                  className="border-stone-300"
                  id="code"
                  name="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="\s*(\d\s*){6}"
                  title="6 digits"
                  disabled={busy}
                  required
                />
              </div>
            </Fragment>
          ) : (
            <Fragment key="password">
              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-medium mb-2"
                  style={{ color: "#1c1917" }}
                >
                  Email
                </label>
                <Input
                  className="border-stone-300"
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
                  className="border-stone-300"
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  disabled={busy}
                  required
                  placeholder="Enter your password"
                />
              </div>
            </Fragment>
          )}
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
            {nextStep?.step === "new-password" && phase !== "opening"
              ? busy
                ? "Saving..."
                : "Save password"
              : BUTTON_TEXT[phase]}
          </Button>
          {nextStep && (
            <button
              type="button"
              onClick={startAgain}
              disabled={busy}
              className="w-full text-sm underline disabled:opacity-50"
              style={{ color: "#1c1917" }}
            >
              Use a different account
            </button>
          )}
        </form>
      </div>
    </div>
  );
}

function newPasswordProblem(form: FormData, oldPassword: string) {
  const password = String(form.get("new-password"));
  if (password !== form.get("repeat-password")) {
    return "The two passwords are not the same.";
  }
  if (password === oldPassword) {
    return "Choose a password that is different from the initial password.";
  }
  return "";
}

function NewPassword({
  email,
  disabled,
}: {
  email: string;
  disabled: boolean;
}) {
  return (
    <div className="space-y-4" style={{ color: "#1c1917" }}>
      <p className="text-sm">
        Welcome. Replace the initial password from your email with your own
        password. The next step connects your authenticator app.
      </p>
      {/* Tells the password manager which account gets the new password */}
      <input
        type="text"
        name="email"
        autoComplete="username"
        value={email}
        readOnly
        hidden
      />
      <div>
        <label
          htmlFor="new-password"
          className="block text-sm font-medium mb-2"
        >
          New password
        </label>
        <Input
          className="border-stone-300"
          id="new-password"
          name="new-password"
          type="password"
          autoComplete="new-password"
          aria-describedby="password-rules"
          minLength={8}
          disabled={disabled}
          required
        />
        <p id="password-rules" className="mt-2 text-sm text-stone-600">
          {PASSWORD_RULES}
        </p>
      </div>
      <div>
        <label
          htmlFor="repeat-password"
          className="block text-sm font-medium mb-2"
        >
          Repeat the new password
        </label>
        <Input
          className="border-stone-300"
          id="repeat-password"
          name="repeat-password"
          type="password"
          autoComplete="new-password"
          disabled={disabled}
          required
        />
      </div>
    </div>
  );
}

function SetupHelp({ uri, secret }: { uri: string; secret: string }) {
  const image = useMemo(
    () => `data:image/svg+xml,${encodeURIComponent(renderSVG(uri))}`,
    [uri],
  );

  return (
    <div className="space-y-3 text-sm" style={{ color: "#1c1917" }}>
      <p>
        The dashboard needs a second step. Open an authenticator app on your
        phone (for example Google Authenticator, Microsoft Authenticator or
        1Password), add an account, and scan this image.
      </p>
      <img
        src={image}
        alt="QR code for your authenticator app"
        className="mx-auto size-48"
      />
      <p>
        If you cannot scan it, type this key in the app:{" "}
        <code className="break-all font-mono">{secret}</code>
      </p>
      <p>
        Keep this key private. The app then shows a new code every 30 seconds.
      </p>
    </div>
  );
}
