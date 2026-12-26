// Optional local test adapter. Only use an explicitly configured sender profile.
// Never accept a profile, region or credentials from a browser request.
import { execFile } from "node:child_process";
import { promisify } from "node:util";

export async function emailQuota(env = process.env, run = promisify(execFile)) {
  const profile = env.GCDR_TEST_SES_PROFILE;
  const region = env.GCDR_TEST_SES_REGION;
  if (!profile || !region) return { connected: false };
  try {
    const { stdout } = await run(
      "aws",
      [
        "ses",
        "get-send-quota",
        "--region",
        region,
        "--profile",
        profile,
        "--output",
        "json",
        "--no-cli-pager",
      ],
      { timeout: 8000 },
    );
    const { Max24HourSend: limit, SentLast24Hours: used } = JSON.parse(stdout);
    if (
      !Number.isSafeInteger(limit) ||
      limit < -1 ||
      !Number.isSafeInteger(used) ||
      used < 0
    )
      throw Error();
    return {
      connected: true,
      unlimited: limit === -1,
      remaining: limit === -1 ? null : Math.max(0, limit - used),
    };
  } catch {
    throw new Error("Could not check the sending allowance.");
  }
}
