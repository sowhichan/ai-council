import { REJECT_MESSAGES } from "@/lib/council";
import { errorJson, loadSession, readJson, sessionJson } from "@/lib/http";
import { reopenSchema } from "@/lib/schema";
import { reopenAfterConclusion } from "@/lib/sessionStore";

/** 결론에 의견을 남기고 이어서 토론하기 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const s = loadSession(id);
  if (s instanceof Response) return s;
  const parsed = reopenSchema.safeParse(await readJson(req));
  if (!parsed.success) {
    return errorJson(parsed.error.issues[0]?.message ?? "의견이 올바르지 않습니다.", 400, s);
  }
  const r = reopenAfterConclusion(s, parsed.data.content);
  if (!r.ok) return errorJson(REJECT_MESSAGES[r.reason] ?? r.reason, 409, s);
  return sessionJson(s, { added: r.added });
}
