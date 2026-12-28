// Login and registration of members: by email first, with a password as the
// second option
import { useRef, useState, type FormEvent } from "react";
import { callApi, solveBotCheck } from "./api";
import { ErrorText, Field, SubmitButton, TextButton } from "./fields";
import { useAction } from "./useAction";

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
      label="電子郵件"
      type="email"
      autoComplete="email"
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
          {register && (
            <Field
              id="name"
              label="姓名"
              help="其他會員在共修頁面會看到這個名稱。"
              autoComplete="name"
              maxLength={40}
              required
              disabled={busy}
            />
          )}
          {emailField}
          <ErrorText>{error}</ErrorText>
          <SubmitButton disabled={busy}>
            {busy ? "正在寄送…" : register ? "註冊" : "寄送登入郵件"}
          </SubmitButton>
          {!register && (
            <TextButton disabled={busy} onClick={() => show("password")}>
              使用密碼登入
            </TextButton>
          )}
        </>
      )}

      {step === "code" && (
        <>
          <p role="status">
            {register
              ? `我們已寄信到 ${email}。請開啟郵件中的連結，或輸入郵件中的驗證碼。`
              : `如果 ${email} 是會員，很快就會收到郵件。請開啟郵件中的連結，或輸入郵件中的驗證碼。`}
          </p>
          <Field
            id="code"
            label="六位數驗證碼"
            help="沒有收到？請檢查垃圾郵件，並等候幾分鐘。"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\s*(\d\s*){6}"
            title="六位數字"
            required
            autoFocus
            disabled={busy}
          />
          <ErrorText>{error}</ErrorText>
          <SubmitButton disabled={busy}>
            {busy ? "正在登入…" : "登入"}
          </SubmitButton>
          <TextButton disabled={busy} onClick={() => show("email")}>
            更改電子郵件或重新寄送
          </TextButton>
        </>
      )}

      {step === "password" && (
        <>
          {emailField}
          <Field
            id="password"
            label="密碼"
            help="舊網站的密碼不能使用。還沒有新密碼？請先用電子郵件登入，再到會員頁面設定。"
            type="password"
            autoComplete="current-password"
            required
            disabled={busy}
          />
          <ErrorText>{error}</ErrorText>
          <SubmitButton disabled={busy}>
            {busy ? "正在登入…" : "登入"}
          </SubmitButton>
          <TextButton disabled={busy} onClick={() => show("email")}>
            使用電子郵件登入
          </TextButton>
        </>
      )}

      {/* Screen readers hear that the next page opens */}
      <span className="sr-only" role="status">
        {phase === "leaving" && "登入成功，正在開啟頁面"}
      </span>
    </form>
  );
}
