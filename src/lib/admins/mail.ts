import { SIGNATURE, type Mail } from "../members/mail";

export interface Invitation {
  to: string;
  password: string;
  invitedBy: string;
  loginUrl: string;
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

export function invitationMail(
  { to, password, invitedBy, loginUrl }: Invitation,
  hours: number,
): Mail {
  const intro = `${invitedBy} invites you to manage the website of Gold Coast Dharma Realm.`;
  const steps = [
    "Open the login page.",
    "Log in with this email address and the initial password.",
    "Set your own password.",
    "Connect an authenticator app on your phone, for example Google Authenticator or Microsoft Authenticator. Each login asks for its code.",
  ];
  const limit = `The initial password works one time, for ${hours} hours. After that time, ask ${invitedBy} for a new invitation.`;
  const ignore =
    "Do not forward this email. If you did not expect it, ignore it.";

  const html = `<!doctype html>
<html lang="en"><body style="font-family:sans-serif;font-size:16px;line-height:1.7;color:#1c1917">
<p>Hello,</p>
<p>${escapeHtml(intro)}</p>
<ol>${steps.map((step) => `<li>${step}</li>`).join("")}</ol>
<p>Email: <b>${escapeHtml(to)}</b><br>Initial password:</p>
<p style="font-size:22px;font-family:monospace;font-weight:bold">${escapeHtml(password)}</p>
<p><a href="${escapeHtml(loginUrl)}" style="display:inline-block;padding:10px 24px;background:#2f3e2f;color:#fff;text-decoration:none;border-radius:4px">Open the login page</a></p>
<p>${escapeHtml(limit)}<br>${ignore.replace("Do not", "<b>Do not</b>")}</p>
<p>${SIGNATURE}</p>
</body></html>`;

  const text = `Hello,

${intro}

${steps.map((step, i) => `${i + 1}. ${step}`).join("\n")}

Login page: ${loginUrl}
Email: ${to}
Initial password: ${password}

${limit}
${ignore}

${SIGNATURE}`;

  return {
    to,
    subject: "Your invitation to the dashboard of Gold Coast Dharma Realm",
    text,
    html,
  };
}
