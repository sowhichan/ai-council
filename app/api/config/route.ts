import { getAiConfig, apiConfigError } from "@/lib/config";
import { json } from "@/lib/http";
import { connection } from "next/server";


export async function GET() {
  await connection(); // 빌드 시 정적 프리렌더 방지 (환경변수를 요청 시점에 읽음)
  const cfg=getAiConfig();
  const configError=apiConfigError(cfg);
  return json({ mockMode: cfg.mode === "mock", version: "v13.1", provider:cfg.provider, model:cfg.model, configError });
}
