// 서버 전용 설정. 클라이언트 컴포넌트에서 import 하지 않는다.

export interface AiConfig {
  mode: "live" | "mock";
  apiKey: string | null;
  provider: "openai" | "anthropic";
  model: string;
  mockDelayMs: number;
  mockFailRate: number;
}

const DEFAULT_MODEL = "claude-sonnet-5";

export function getAiConfig(): AiConfig {
  const openaiKey=process.env.OPENAI_API_KEY?.trim() || null;
  const anthropicKey=process.env.ANTHROPIC_API_KEY?.trim() || null;
  const chosen=process.env.AI_PROVIDER?.trim().toLowerCase();
  const provider: "openai" | "anthropic"=chosen==="anthropic" ? "anthropic" : chosen==="openai" || openaiKey || !anthropicKey ? "openai" : "anthropic";
  const apiKey=provider==="openai"?openaiKey:anthropicKey;
  const forced = process.env.AI_MODE?.trim().toLowerCase();
  // V7은 실제 모드가 기본. 키가 없더라도 조용히 mock으로 전환하지 않는다.
  const mode: "live" | "mock" =
    forced === "mock" ? "mock" : "live";
  return {
    mode,
    apiKey,
    provider,
    model: provider==="openai" ? (process.env.OPENAI_MODEL?.trim() || "gpt-4.1-mini") : (process.env.CLAUDE_MODEL?.trim() || DEFAULT_MODEL),
    mockDelayMs: Number(process.env.MOCK_DELAY_MS ?? 900) || 0,
    mockFailRate: Math.min(1, Math.max(0, Number(process.env.MOCK_FAIL_RATE ?? 0) || 0)),
  };
}

/** 키 자체는 절대로 반환하지 않는다. 형식 검사는 인증 성공을 보장하지 않는다. */
export function apiConfigError(cfg = getAiConfig()): string | null {
 if(cfg.mode === "mock") return null;
 if(!cfg.apiKey) return "API 키가 비어 있어요. 기존 .env.local 파일을 복사하고 서버를 다시 실행해주세요.";
 if(!/^[\x21-\x7e]+$/.test(cfg.apiKey) || !cfg.apiKey.startsWith("sk-") || cfg.apiKey.length < 20 || /placeholder|your[_-]?api|example|dummy/i.test(cfg.apiKey)) return "API 키 형식이 올바르지 않아요. 예시 문구나 한글·공백 대신 발급된 키 전체를 .env.local에 저장해주세요.";
 return null;
}
