import { useState, type FormEvent } from "react";
import { callApi } from "./api";
import { ErrorText, Field, SubmitButton, TextButton } from "./fields";
import { useAction } from "./useAction";

export function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const [saved, setSaved] = useState(0);
  const { busy, error, run } = useAction();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    void run(async () => {
      await callApi("set-password", { password });
      setSaved((count) => count + 1);
    });
  };

  return (
    // The key empties the input after the password is saved
    <form
      key={saved}
      method="post"
      onSubmit={submit}
      aria-busy={busy}
      className="space-y-5"
    >
      <Field
        id="password"
        label={hasPassword || saved ? "新密碼" : "密碼"}
        help="至少 10 個字元。設定後，其他裝置需要重新登入。"
        type="password"
        autoComplete="new-password"
        minLength={10}
        maxLength={200}
        required
        disabled={busy}
      />
      <ErrorText>{error}</ErrorText>
      {saved > 0 && !busy && !error && <p role="status">密碼已儲存。</p>}
      <SubmitButton disabled={busy}>
        {busy ? "正在儲存…" : "儲存密碼"}
      </SubmitButton>
    </form>
  );
}

export function LogoutButton() {
  const { busy, error, run, open } = useAction();
  return (
    <>
      <ErrorText>{error}</ErrorText>
      <TextButton
        disabled={busy}
        onClick={() =>
          void run(async () => {
            await callApi("logout");
            open("/login");
          })
        }
      >
        登出
      </TextButton>
    </>
  );
}
