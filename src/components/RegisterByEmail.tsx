import { isChinese } from "@/i18n";

const EMAIL = "gcdr.australia@gmail.com";

/** The Chinese site has no Google Forms, because mainland China blocks them. People register by email. */
export function RegisterByEmail() {
  if (!isChinese) return null;
  return (
    <p className="type-body mt-6">
      報名請發電郵至{" "}
      <a href={`mailto:${EMAIL}`} className="type-link">
        {EMAIL}
      </a>
      。
    </p>
  );
}
