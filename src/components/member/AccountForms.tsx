import { useState, type FormEvent } from "react";
import { t } from "../../i18n";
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
        label={hasPassword || saved ? t.member.newPassword : t.member.password}
        help={t.member.newPasswordHelp}
        type="password"
        autoComplete="new-password"
        minLength={10}
        maxLength={200}
        required
        disabled={busy}
      />
      <ErrorText>{error}</ErrorText>
      {saved > 0 && !busy && !error && (
        <p role="status">{t.member.passwordSaved}</p>
      )}
      <SubmitButton disabled={busy}>
        {busy ? t.member.saving : t.member.savePassword}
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
        {t.member.logout}
      </TextButton>
    </>
  );
}
