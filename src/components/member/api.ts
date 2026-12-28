import { solveChallengeWorkers, type Challenge } from "altcha-lib";
import { t } from "../../i18n";
import type { MemberError } from "../../lib/members/service";

// Each error needs a text in both languages
const MESSAGES: Record<MemberError, string> = t.member.errors;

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
    throw new ApiError(
      MESSAGES[result?.error as MemberError] ?? t.member.errorUnknown,
    );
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
