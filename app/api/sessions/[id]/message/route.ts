import { REJECT_MESSAGES } from "@/lib/council";
import { errorJson, loadSession, readJson, sessionJson } from "@/lib/http";
import { userMessageSchema } from "@/lib/schema";
import { addUserMessage } from "@/lib/sessionStore";


/** 사용자 개입. 자동 진행을 일시정지하고 진행 중인 발언 요청을 무효화한다. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const s = loadSession(id);
  if (s instanceof Response) return s;

  const parsed = userMessageSchema.safeParse(await readJson(req));
  if (!parsed.success) {
    return errorJson(parsed.error.issues[0]?.message ?? "메시지가 올바르지 않습니다.", 400, s);
  }
  const { content, interventionType, targetPersonaId } = parsed.data;
  if (targetPersonaId && !s.participants.includes(targetPersonaId)) {
    return errorJson("토론에 참여하지 않는 페르소나입니다.", 400, s);
  }
  const r = addUserMessage(s, content, interventionType, targetPersonaId);
  if (!r.ok) return errorJson(REJECT_MESSAGES[r.reason] ?? r.reason, 409, s);
  return sessionJson(s);
}
