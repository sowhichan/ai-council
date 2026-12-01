"use client";

import { PersonaId, SessionConfig, SessionPublicView, UserInterventionType } from "./types";

export interface ApiResult {
  ok: boolean;
  status: number;
  session?: SessionPublicView;
  error?: string;
  outcome?: string;
}

async function call(path: string, init?: RequestInit): Promise<ApiResult> {
  try {
    const res = await fetch(path, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
      cache: "no-store",
    });
    if (res.status === 204) return { ok: true, status: 204 };
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, ...data };
  } catch {
    return { ok: false, status: 0, error: "서버에 연결할 수 없습니다. 네트워크를 확인해주세요." };
  }
}

export const api = {
  config: () => call("/api/config") as Promise<ApiResult & { mockMode?: boolean; configError?: string | null }>,
  create: (cfg: SessionConfig) => call("/api/sessions", { method: "POST", body: JSON.stringify(cfg) }),
  restore: (snapshot: import("./archiveSnapshot").ArchiveSnapshot, feedback:string) => call("/api/sessions/restore",{method:"POST",body:JSON.stringify({...snapshot,feedback})}),
  get: (id: string) => call(`/api/sessions/${id}`),
  remove: (id: string) => call(`/api/sessions/${id}`, { method: "DELETE" }),
  turn: (id: string) => call(`/api/sessions/${id}/turn`, { method: "POST" }),
  pause: (id: string) => call(`/api/sessions/${id}/pause`, { method: "POST" }),
  resume: (id: string) => call(`/api/sessions/${id}/resume`, { method: "POST" }),
  conclude: (id: string) => call(`/api/sessions/${id}/conclude`, { method: "POST" }),
  extend: (id: string) => call(`/api/sessions/${id}/extend`, { method: "POST" }),
  reopen: (id: string, content: string) =>
    call(`/api/sessions/${id}/reopen`, { method: "POST", body: JSON.stringify({ content }) }),
  message: (
    id: string,
    body: { content: string; interventionType: UserInterventionType; targetPersonaId: PersonaId | null }
  ) => call(`/api/sessions/${id}/message`, { method: "POST", body: JSON.stringify(body) }),
};
