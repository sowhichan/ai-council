import { REJECT_MESSAGES, runConclude } from "@/lib/council";
import { errorJson, loadSession, sessionJson } from "@/lib/http";


/** 진행자 결론 생성. 이미 완료되었으면 기존 결론을 그대로 반환한다(한 번만 생성). */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const s = loadSession(id);
  if (s instanceof Response) return s;

  const outcome = await runConclude(s);
  switch (outcome.kind) {
    case "completed":
    case "already_completed":
      return sessionJson(s, { outcome: outcome.kind });
    case "rejected":
      return errorJson(REJECT_MESSAGES[outcome.reason] ?? outcome.reason, 409, s);
    case "failed":
      return errorJson(outcome.error, 502, s);
  }
}
