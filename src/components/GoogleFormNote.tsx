import { isChinese } from "@/i18n";

/** Mainland China blocks Google Forms, so the Chinese site gives a second way to register. */
export function GoogleFormNote({ email }: { email: string }) {
  if (!isChinese) return null;
  return (
    <p className="type-body mt-4">
      報名表使用 Google 表單，中國大陸無法直接開啟。如果您打不開，請發電郵至{" "}
      <a href={`mailto:${email}`} className="type-link">
        {email}
      </a>
      ，與道場聯繫。
    </p>
  );
}
