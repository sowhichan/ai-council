import { getSession } from "./sessionStore";
import { SessionRecord, toPublicView } from "./types";

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function errorJson(message: string, status: number, session?: SessionRecord) {
  return json({ error: message, session: session ? toPublicView(session) : undefined }, status);
}

export function sessionJson(session: SessionRecord, extra: Record<string, unknown> = {}, status = 200) {
  return json({ session: toPublicView(session), ...extra }, status);
}

export function loadSession(id: string): SessionRecord | Response {
  const s = getSession(id);
  if (!s) return errorJson("세션을 찾을 수 없습니다. 서버가 재시작되었거나 새로고침으로 대화가 사라졌을 수 있습니다.", 404);
  return s;
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}
