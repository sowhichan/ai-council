import { REJECT_MESSAGES } from "@/lib/council";
import { errorJson, loadSession, sessionJson } from "@/lib/http";
import { extendTurns } from "@/lib/sessionStore";

/** 최대 발언 수 도달 후 "한 바퀴 더 토론하기" */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const s = loadSession(id);
  if (s instanceof Response) return s;
  const r = extendTurns(s);
  if (!r.ok) return errorJson(REJECT_MESSAGES[r.reason] ?? r.reason, 409, s);
  return sessionJson(s, { added: r.added });
}
