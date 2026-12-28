import { useState, type FormEvent } from "react";
import { t } from "../../i18n";
import { callApi } from "./api";
import { ErrorText, Field, SubmitButton, TextButton } from "./fields";
import { useAction } from "./useAction";

/** Hidden behind a button, because most members do not need a password. */
export function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const { busy, error, setError, run } = useAction();
  const isChange = hasPassword || saved;

  const show = (open: boolean) => {
    setIsOpen(open);
    setError("");
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    void run(async () => {
      await callApi("set-password", { password });
      setSaved(true);
      setIsOpen(false);
    });
  };

  if (!isOpen) {
    return (
      <>
        {saved && <p role="status">{t.member.passwordSaved}</p>}
        <TextButton onClick={() => show(true)}>
          {isChange ? t.member.changePassword : t.member.setPassword}
        </TextButton>
      </>
    );
  }
  return (
    <form
      method="post"
      onSubmit={submit}
      aria-busy={busy}
      className="space-y-5"
    >
      <Field
        id="password"
        label={isChange ? t.member.newPassword : t.member.password}
        help={t.member.newPasswordHelp}
        type="password"
        autoComplete="new-password"
        minLength={10}
        maxLength={200}
        required
        autoFocus
        disabled={busy}
      />
      <ErrorText>{error}</ErrorText>
      <SubmitButton disabled={busy}>
        {busy ? t.member.saving : t.member.savePassword}
      </SubmitButton>
      <TextButton disabled={busy} onClick={() => show(false)}>
        {t.member.cancel}
      </TextButton>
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
