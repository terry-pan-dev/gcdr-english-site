// Login and registration of members: by email first, with a password as the
// second option
import { useRef, useState, type FormEvent } from "react";
import { fill, t } from "../../i18n";
import { callApi, solveBotCheck } from "./api";
import { ErrorText, Field, SubmitButton, TextButton } from "./fields";
import { useAction } from "./useAction";

const text = t.member;

interface Props {
  register?: boolean;
  /** The page to open after the login */
  next: string;
}

type Step = "email" | "code" | "password";

export function LoginForm({ register = false, next }: Props) {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [request, setRequest] = useState("");
  const { phase, busy, error, setError, run, open } = useAction();

  // The bot check starts when the visitor starts to type, so that it is
  // usually complete before the submit. Each result works one time.
  const botCheck = useRef<Promise<string> | null>(null);
  const startBotCheck = () => {
    if (!botCheck.current) {
      botCheck.current = solveBotCheck();
      botCheck.current.catch(() => {});
    }
    return botCheck.current;
  };
  const takeBotCheck = () => {
    const check = startBotCheck();
    botCheck.current = null;
    return check;
  };

  const show = (nextStep: Step) => {
    setError("");
    setStep(nextStep);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(async () => {
      if (step === "code") {
        const login = await callApi<{ next: string }>("code", {
          request,
          code: form.get("code"),
        });
        open(login.next);
        return;
      }

      const bot = await takeBotCheck();
      if (step === "password") {
        await callApi("password", {
          email,
          password: form.get("password"),
          bot,
        });
        open(next);
        return;
      }

      const sent = await callApi<{ request: string }>("send-email", {
        email,
        next,
        bot,
        ...(register && { name: form.get("name") }),
      });
      setRequest(sent.request);
      setStep("code");
    });
  };

  const emailField = (
    <Field
      id="email"
      label={text.email}
      type="email"
      autoComplete="email"
      maxLength={254}
      required
      disabled={busy}
      value={email}
      onChange={(event) => setEmail(event.target.value)}
    />
  );

  return (
    // "key" gives each step new inputs, so that no text goes to another step.
    // "post" keeps the text out of the address when JavaScript does not run.
    <form
      key={step}
      method="post"
      onSubmit={submit}
      onFocus={() => step !== "code" && void startBotCheck()}
      aria-busy={busy}
      className="space-y-5"
    >
      {step === "email" && (
        <>
          {register ? (
            <Field
              id="name"
              label={text.name}
              help={text.nameHelp}
              autoComplete="name"
              maxLength={40}
              required
              disabled={busy}
            />
          ) : (
            <section className="space-y-3">
              <h2 className="text-xl font-semibold">{text.useEmail}</h2>
              <p>{text.emailLogin.intro}</p>
              <ol className="list-decimal pl-6 space-y-1 marker:font-semibold">
                {text.emailLogin.steps.map((step) => (
                  <li key={step}>{fill(step, { button: text.sendEmail })}</li>
                ))}
              </ol>
              <p>{text.emailLogin.code}</p>
            </section>
          )}
          {emailField}
          <ErrorText>{error}</ErrorText>
          <SubmitButton disabled={busy}>
            {busy ? text.sending : register ? text.toRegister : text.sendEmail}
          </SubmitButton>
          {!register && (
            <>
              <section className="space-y-2 pl-4 border-l-2 border-[var(--accent)]">
                <h2 className="font-semibold">
                  {text.emailLogin.previousMembers}
                </h2>
                <p>{text.emailLogin.previousLogin}</p>
                <p>
                  <strong>{text.emailLogin.noPassword}</strong>{" "}
                  {text.emailLogin.optional}
                </p>
              </section>
              <TextButton disabled={busy} onClick={() => show("password")}>
                {text.usePassword}
              </TextButton>
            </>
          )}
        </>
      )}

      {step === "code" && (
        <>
          <p role="status" className="break-words">
            {fill(register ? text.sentRegister : text.sentLogin, { email })}
          </p>
          <Field
            id="code"
            label={text.code}
            help={register ? text.codeHelp : undefined}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={12}
            pattern="\s*(\d\s*){6}"
            title={text.codeTitle}
            required
            autoFocus
            disabled={busy}
          />
          <ErrorText>{error}</ErrorText>
          <SubmitButton disabled={busy}>
            {busy ? text.loggingIn : text.submitLogin}
          </SubmitButton>
          {!register && (
            <section className="space-y-2 pl-4 border-l-2 border-[var(--accent)]">
              <h2 className="font-semibold">{text.emailLogin.missingEmail}</h2>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  {text.emailLogin.checkRegistration}{" "}
                  <a href="/signup" className="underline underline-offset-4">
                    {text.toRegister}
                  </a>
                </li>
                <li>
                  {text.emailLogin.checkAddress}
                  <strong className="block break-words">{email}</strong>
                </li>
              </ul>
              <p>{text.emailLogin.checkSpam}</p>
            </section>
          )}
          <TextButton disabled={busy} onClick={() => show("email")}>
            {text.changeEmail}
          </TextButton>
        </>
      )}

      {step === "password" && (
        <>
          {emailField}
          <Field
            id="password"
            label={text.password}
            help={text.passwordHelp}
            type="password"
            autoComplete="current-password"
            maxLength={200}
            required
            disabled={busy}
          />
          <ErrorText>{error}</ErrorText>
          <SubmitButton disabled={busy}>
            {busy ? text.loggingIn : text.submitLogin}
          </SubmitButton>
          <TextButton disabled={busy} onClick={() => show("email")}>
            {text.useEmail}
          </TextButton>
        </>
      )}

      {/* Screen readers hear that the next page opens */}
      <span className="sr-only" role="status">
        {phase === "leaving" && text.opening}
      </span>
    </form>
  );
}
