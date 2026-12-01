// 서버 전용. 호출 결과는 기존 aiClient의 Zod 검증을 통과해야만 저장된다.
import type { BuiltPrompt } from './promptBuilder';

export class OpenAIRequestError extends Error {
  constructor(readonly status: number) { super(`OpenAI request failed (${status})`); }
}
export class OpenAIOutputError extends Error {
  constructor(readonly kind: "truncated" | "filtered" | "missing_tool" | "invalid_json") { super(`OpenAI output: ${kind}`); }
}
export class OpenAINetworkError extends Error {
  constructor(readonly kind: "timeout" | "network") { super(`OpenAI transport: ${kind}`); }
}
export async function callOpenAITool(
  apiKey: string, model: string, prompt: BuiltPrompt, name: string,
  description: string, parameters: Record<string, unknown>, maxTokens: number,
): Promise<unknown> {
  let response: Response;
  try { response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(45_000),
    cache: 'no-store',
    body: JSON.stringify({
      model, store: false,
      messages: [{ role: 'developer', content: prompt.system }, { role: 'user', content: prompt.user }],
      tools: [{ type: 'function', function: { name, description, parameters, strict: false } }],
      tool_choice: { type: 'function', function: { name } },
      parallel_tool_calls: false, max_completion_tokens: maxTokens,
    }),
  }); } catch (error) {
    throw new OpenAINetworkError(error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError') ? 'timeout' : 'network');
  }
  if (!response.ok) throw new OpenAIRequestError(response.status);
  const data = await response.json().catch(() => { throw new OpenAIOutputError("invalid_json"); }) as { choices?: Array<{ finish_reason?: string; message?: { tool_calls?: Array<{ type?: string; function?: { name?: string; arguments?: string } }> } }> };
  const choice = data?.choices?.[0];
  if (choice?.finish_reason === 'length') throw new OpenAIOutputError('truncated');
  if (choice?.finish_reason === 'content_filter') throw new OpenAIOutputError('filtered');
  const call = choice?.message?.tool_calls?.find(t => t.type === 'function' && t.function?.name === name);
  if (typeof call?.function?.arguments !== 'string') throw new OpenAIOutputError('missing_tool');
  try { return JSON.parse(call.function.arguments); } catch { throw new OpenAIOutputError('invalid_json'); }
}
