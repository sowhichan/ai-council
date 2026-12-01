import { getAiConfig, apiConfigError } from "@/lib/config";
import { isMockMode } from "@/lib/aiClient";
import { errorJson, readJson, sessionJson } from "@/lib/http";
import { createSessionSchema } from "@/lib/schema";
import { createSession } from "@/lib/sessionStore";


export async function POST(req: Request) {
  const parsed = createSessionSchema.safeParse(await readJson(req));
  if (!parsed.success) {
    return errorJson(parsed.error.issues[0]?.message ?? "입력값이 올바르지 않습니다.", 400);
  }
  const ai=getAiConfig();
  const configError=apiConfigError(ai);
  if(configError) return errorJson(configError, 503);
  const cfg = parsed.data;
  // 점술가가 없으면 출생 정보는 저장하지 않는다.
  const birthInfo = cfg.participants.includes("fortune_teller") ? cfg.birthInfo : null;
  const session = createSession({ ...cfg, birthInfo }, isMockMode(), true);
  return sessionJson(session, {}, 201);
}
