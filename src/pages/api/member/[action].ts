// The login of members, for both sites.
import type { APIContext, APIRoute } from "astro";
import { readInput } from "../../../lib/members/input";
import {
  currentMember,
  getMantra,
  getMembers,
  removeSessionCookie,
  sessionToken,
  setSessionCookie,
  visitorOf,
} from "../../../lib/members/server";
import {
  MemberProblem,
  type MemberService,
  type Visitor,
} from "../../../lib/members/service";

export const prerender = false;

const answer = (body: object, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });

type Input = Record<string, unknown>;
type Action = (
  members: MemberService,
  input: Input,
  context: APIContext,
  visitor: Visitor,
) => Promise<object>;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const approvedMember = async (context: APIContext) => {
  const member = await currentMember(context);
  if (member?.status !== "active") throw new MemberProblem("approval");
  return member;
};

const actions: Record<string, Action> = {
  async "send-email"(members, { email, name, next, bot }, _context, { ip }) {
    // The time of the answer must not show if an email was sent
    const [result] = await Promise.allSettled([
      members.sendLogin({ email, name, next, bot, ip }),
      wait(import.meta.env.DEV ? 0 : 1500),
    ]);
    if (result.status === "rejected") throw result.reason;
    return result.value;
  },
  async link(members, { token }, context, visitor) {
    const login = await members.loginWithLink(token, visitor);
    setSessionCookie(context, login.token);
    return { next: login.next };
  },
  async code(members, { request, code }, context, visitor) {
    const login = await members.loginWithCode(request, code, visitor);
    setSessionCookie(context, login.token);
    return { next: login.next };
  },
  async password(members, { email, password, bot }, context, visitor) {
    const login = await members.loginWithPassword({
      email,
      password,
      bot,
      visitor,
    });
    setSessionCookie(context, login.token);
    return {};
  },
  async "set-password"(members, { password }, context, visitor) {
    await members.setPassword(sessionToken(context), password, visitor);
    return {};
  },
  async "mantra-report"(_members, { count, zone }, context) {
    const member = await approvedMember(context);
    return getMantra()!.report(member, { count, zone });
  },
  async "mantra-auto"(_members, { daily, until, zone }, context) {
    const member = await approvedMember(context);
    return getMantra()!.setAuto(member, { daily, until, zone });
  },
  async logout(members, _input, context) {
    await members.logout(sessionToken(context));
    removeSessionCookie(context);
    return {};
  },
};

export const GET: APIRoute = async ({ params }) => {
  const members = getMembers();
  if (!members || params.action !== "bot-check") {
    return answer({ error: "missing" }, 404);
  }
  return answer(await members.botCheck());
};

export const POST: APIRoute = async (context) => {
  const { params, request } = context;
  const members = getMembers();
  const action = Object.hasOwn(actions, params.action!)
    ? actions[params.action!]
    : undefined;
  if (!members || !action) return answer({ error: "missing" }, 404);

  // A form on another site cannot send this type, so it cannot act for a member
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return answer({ error: "type" }, 415);
  }
  const input = await readInput(request);
  if (!input) return answer({ error: "input" }, 400);

  try {
    return answer(await action(members, input, context, visitorOf(context)));
  } catch (error) {
    if (error instanceof MemberProblem) {
      return answer({ error: error.code }, 400);
    }
    console.error("Member API:", error);
    return answer({ error: "server" }, 500);
  }
};
