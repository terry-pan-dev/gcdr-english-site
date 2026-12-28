// The page behind the link in the login email. The member must press the
// button, because some email services open each link to examine it, and the
// link works only one time.
import { t } from "../../i18n";
import { callApi } from "./api";
import { ErrorText, SubmitButton } from "./fields";
import { useAction } from "./useAction";

export function ConfirmLogin({ token }: { token: string }) {
  const { busy, error, run, open } = useAction();

  return (
    <div className="space-y-5">
      <ErrorText>{error}</ErrorText>
      {error ? (
        <a href="/login" className="underline underline-offset-4">
          {t.member.backToLogin}
        </a>
      ) : (
        <SubmitButton
          type="button"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              const { next } = await callApi<{ next: string }>("link", {
                token,
              });
              open(next);
            })
          }
        >
          {busy ? t.member.loggingIn : t.member.submitLogin}
        </SubmitButton>
      )}
    </div>
  );
}
