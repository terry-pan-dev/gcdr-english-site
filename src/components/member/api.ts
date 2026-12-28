import { solveChallengeWorkers, type Challenge } from "altcha-lib";
import type { MemberError } from "../../lib/members/service";

const MESSAGES: Record<MemberError, string> = {
  bot: "安全檢查沒有通過，請再試一次。",
  email: "電子郵件地址不正確，請檢查。",
  mailbox: "這個電子郵件地址無法收信，請使用您常用的信箱。",
  name: "請輸入姓名（最多 40 個字）。",
  limit: "嘗試次數過多，請一小時後再試。",
  busy: "今天的郵件數量已達上限，請明天再試，或使用密碼登入。",
  code: "驗證碼或連結不正確，或已經過期。請重新索取郵件。",
  wrong: "電子郵件或密碼不正確。",
  disabled: "這個帳號已停用。如有疑問，請與道場聯繫。",
  password: "密碼長度須為 10 至 200 個字元。",
  again: "為了安全，請先登出，再用電子郵件登入一次，然後設定密碼。",
};

const UNKNOWN = "無法完成，請稍後再試。";

/** An error with a text for the member. */
export class ApiError extends Error {}

export async function callApi<T = object>(
  action: string,
  input: object = {},
): Promise<T> {
  const response = await fetch(`/api/member/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  }).catch(() => null);
  const result = await response?.json().catch(() => null);
  if (!response?.ok || !result) {
    throw new ApiError(MESSAGES[result?.error as MemberError] ?? UNKNOWN);
  }
  return result;
}

/**
 * The bot check: the browser solves a calculation. A person sees nothing, but
 * for a program that wants thousands of accounts it is slow.
 */
export async function solveBotCheck(): Promise<string> {
  try {
    const response = await fetch("/api/member/bot-check");
    const challenge = (await response.json()) as Challenge;
    const solution = await solveChallengeWorkers({
      challenge,
      concurrency: Math.min(4, navigator.hardwareConcurrency || 2),
      createWorker: () =>
        new Worker(new URL("./bot-worker.ts", import.meta.url), {
          type: "module",
        }),
    });
    if (solution) return btoa(JSON.stringify({ challenge, solution }));
  } catch (error) {
    console.error("Bot check:", error);
  }
  throw new ApiError(MESSAGES.bot);
}
