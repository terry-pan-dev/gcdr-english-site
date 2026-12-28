import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { renderSVG } from "uqr";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { authApi, type LoginResult, type LoginStep } from "../../lib/admin-api";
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

/** The second step of the login: the code of the authenticator app. */
type CodeStep = Exclude<LoginStep, { step: "done" }>;

/**
 * checking: the page looks for a session that is still valid
 * ready:    the user can type and submit
 * login:    the password or the code is being checked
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
  const [codeStep, setCodeStep] = useState<CodeStep | null>(null);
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

  // A disabled input loses the focus. After an error, give it back. The code
  // input gets it when it appears.
  useEffect(() => {
    if (phase === "ready" && (error || codeStep)) {
      formRef.current
        ?.querySelector<HTMLInputElement>("#code, #password")
        ?.focus();
    }
  }, [phase, error, codeStep]);

  const continueWith = async (result: LoginResult) => {
    if ("error" in result) {
      if (result.expired) setCodeStep(null);
      showError(result.error);
      return;
    }
    if (result.step !== "done") {
      setCodeStep(result);
      setPhase("ready");
      return;
    }

    const session = await authApi.openAdminSession();
    if (session === "admin") {
      openDashboard();
      return;
    }
    setCodeStep(null);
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

      await continueWith(
        codeStep
          ? await authApi.confirmCode(
              // Some apps show the code as "123 456"
              String(form.get("code")).replace(/\s/g, ""),
            )
          : await authApi.login(
              String(form.get("email")),
              String(form.get("password")),
            ),
      );
    } catch (err: any) {
      showError(err.message || "Login failed");
    }
  };

  const startAgain = () => {
    setCodeStep(null);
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
          {codeStep ? (
            <Fragment key="code">
              {codeStep.step === "setup" && <SetupHelp {...codeStep} />}
              <div>
                <label
                  htmlFor="code"
                  className="block text-sm font-medium mb-2"
                  style={{ color: "#1c1917" }}
                >
                  6-digit code from your authenticator app
                </label>
                <Input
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
            {BUTTON_TEXT[phase]}
          </Button>
          {codeStep && (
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

function SetupHelp({ uri, secret }: { uri: string; secret: string }) {
  const image = useMemo(
    () => `data:image/svg+xml,${encodeURIComponent(renderSVG(uri))}`,
    [uri],
  );

  return (
    <div className="space-y-3 text-sm" style={{ color: "#1c1917" }}>
      <p>
        The dashboard now needs a second step. Open an authenticator app on your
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
