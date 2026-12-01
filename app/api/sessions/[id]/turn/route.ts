import { REJECT_MESSAGES, runTurn } from "@/lib/council";
import { errorJson, loadSession, sessionJson } from "@/lib/http";


/** AI 발언 하나를 생성한다. 다음 발언자는 서버가 결정한다. */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const s = loadSession(id);
  if (s instanceof Response) return s;

  const outcome = await runTurn(s);
  switch (outcome.kind) {
    case "committed":
      return sessionJson(s, { outcome: outcome.reachedMax ? "max_reached" : "committed" });
    case "discarded":
      return sessionJson(s, { outcome: "discarded" });
    case "rejected":
      return errorJson(REJECT_MESSAGES[outcome.reason] ?? outcome.reason, 409, s);
    case "failed":
      return errorJson(outcome.error, 502, s);
  }
}
