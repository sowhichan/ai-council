import { MAX_EXTENSIONS, roundSize } from "./turnEngine";
import {
  AiMessage,
  Conclusion,
  ModeratorMessage,
  PersonaId,
  SessionConfig,
  SessionRecord,
  SessionStatus,
  SystemMessage,
  UserInterventionType,
  UserMessage,
} from "./types";

/**
 * 세션은 "현재 프로세스의 메모리"에만 보관한다 (요구사항 8번: DB/localStorage 사용 안 함).
 * 서버 프로세스가 재시작되면 모든 세션이 사라진다. MVP 범위에서 의도된 동작이다.
 *
 * Next.js dev 서버는 모듈을 여러 번 리로드할 수 있으므로, HMR 중에도 Map이
 * 유지되도록 globalThis에 캐싱해둔다 (운영 배포에서는 단일 프로세스 가정).
 */
declare global {
  var __aiCouncilSessions: Map<string, SessionRecord> | undefined;
}

function getStore(): Map<string, SessionRecord> {
  if (!globalThis.__aiCouncilSessions) {
    globalThis.__aiCouncilSessions = new Map();
  }
  return globalThis.__aiCouncilSessions;
}

// 메시지 id는 세션별로 "m1, m2, ..." 짧은 라벨을 사용한다.
// (UUID 대신 짧은 라벨을 쓰는 이유: 모델이 replyToMessageId를 정확히
//  다시 적어내야 하는데, 짧고 눈에 보이는 라벨이 훨씬 오류가 적다.)
const messageSeq = new WeakMap<SessionRecord, number>();

function nextMessageId(session: SessionRecord): string {
  const n = (messageSeq.get(session) ?? 0) + 1;
  messageSeq.set(session, n);
  return `m${n}`;
}

export function createSession(
  config: SessionConfig,
  mockMode: boolean,
  waitForStart = false
): SessionRecord {
  const id = crypto.randomUUID();
  const now = Date.now();
  const session: SessionRecord = {
    id,
    conversationVersion: 0,
    // 웹 회의실은 명시적인 시작 요청 전까지 대기한다.
    status: waitForStart ? "idle" : "running",
    concern: config.concern,
    options: config.options,
    priorities: config.priorities,
    constraints: config.constraints,
    deadline: config.deadline,
    participants: config.participants,
    turnMode: config.turnMode,
    maxTurns: config.maxTurns,
    birthInfo: config.birthInfo,
    completedTurns: 0,
    recentAiSpeakers: [],
    extensions: 0,
    messages: [],
    conclusion: null,
    conclusionStage: null,
    mockMode,
    lastError: null,
    turnInFlight: false,
    concludeInFlight: false,
    currentSpeakerId: null,
    createdAt: now,
    updatedAt: now,
    revision: 0,
  };
  messageSeq.set(session, 0);
  getStore().set(id, session);
  return session;
}

export function getSession(id: string): SessionRecord | undefined {
  return getStore().get(id);
}

export function deleteSession(id: string): void {
  getStore().delete(id);
}

function touch(session: SessionRecord) {
  session.updatedAt = Date.now();
  session.revision += 1;
}

/** 임의의 변이(메시지 추가 등)는 버전을 1 증가시킨다. */
function bumpVersion(session: SessionRecord) {
  session.conversationVersion += 1;
  touch(session);
}

export function setStatus(session: SessionRecord, status: SessionStatus) {
  session.status = status;
  touch(session);
}

export function pauseSession(session: SessionRecord): boolean {
  if (session.status !== "running") return false;
  setStatus(session, "paused");
  return true;
}

export function resumeSession(session: SessionRecord): boolean {
  if (session.status !== "paused" && session.status !== "idle") return false;
  // 최대 발언 수에 도달한 상태에서는 "계속하기" 대신 연장(extendTurns)을 사용한다
  if (session.completedTurns >= session.maxTurns) return false;
  setStatus(session, "running");
  return true;
}

/** 지금 새 AI 발언 요청을 시작할 수 있는지(락 획득 포함) 원자적으로 확인한다. */
export function tryAcquireTurnLock(session: SessionRecord): {
  ok: boolean;
  reason?: string;
  expectedVersion?: number;
} {
  if (session.status !== "running") {
    return { ok: false, reason: "not_running" };
  }
  if (session.turnInFlight) {
    return { ok: false, reason: "turn_in_progress" };
  }
  if (session.concludeInFlight) {
    return { ok: false, reason: "concluding" };
  }
  if (session.completedTurns >= session.maxTurns) {
    return { ok: false, reason: "max_turns_reached" };
  }
  session.turnInFlight = true;
  touch(session);
  return { ok: true, expectedVersion: session.conversationVersion };
}

export function releaseTurnLock(session: SessionRecord) {
  session.turnInFlight = false;
  session.currentSpeakerId = null;
  touch(session);
}

export interface CommitAiTurnInput {
  speakerId: PersonaId;
  content: string;
  replyToMessageId: string | null;
  delivery?: AiMessage["delivery"];
}

export type CommitAiTurnResult =
  | { ok: true; message: AiMessage }
  | { ok: false; reason: "stale" };

/**
 * AI 발언 결과를 커밋한다. 요청 시작 시 캡처해둔 expectedVersion과
 * 현재 버전이 다르면(그 사이 사용자 개입 등으로 상태가 바뀐 경우)
 * 결과를 버리고 stale을 반환한다 (요구사항: 오래된 응답 무효화).
 */
export function commitAiTurn(
  session: SessionRecord,
  expectedVersion: number,
  input: CommitAiTurnInput
): CommitAiTurnResult {
  if (session.conversationVersion !== expectedVersion) {
    return { ok: false, reason: "stale" };
  }
  const message: AiMessage = {
    id: nextMessageId(session),
    type: "ai",
    speakerId: input.speakerId,
    content: input.content,
    replyToMessageId: input.replyToMessageId,
    delivery: input.delivery,
    turnIndex: session.completedTurns + 1,
    createdAt: Date.now(),
  };
  session.messages.push(message);
  session.completedTurns += 1;
  session.recentAiSpeakers = [...session.recentAiSpeakers, input.speakerId].slice(
    -2
  );
  session.lastError = null;
  bumpVersion(session);
  return { ok: true, message };
}

export function recordTurnFailure(session: SessionRecord, errorMessage: string) {
  session.lastError = errorMessage;
  touch(session);
}

export function addUserMessage(
  session: SessionRecord,
  content: string,
  interventionType: UserInterventionType,
  targetPersonaId: PersonaId | null
): { ok: true; message: UserMessage } | { ok: false; reason: string } {
  if (session.status === "concluding" || session.status === "completed") {
    return { ok: false, reason: "not_available_now" };
  }
  const message: UserMessage = {
    id: nextMessageId(session),
    type: "user",
    content,
    interventionType,
    targetPersonaId,
    createdAt: Date.now(),
  };
  session.messages.push(message);
  // 사용자가 메시지를 보내면 자동 진행을 일시정지하고, 진행 중이던
  // (아직 커밋되지 않은) 발언 요청은 버전 불일치로 자동 무효화된다.
  if (session.status === "running") {
    session.status = "paused";
  }
  if (session.status === "error") {
    session.status = "paused";
  }
  if (session.status === "idle") {
    session.status = "paused";
  }
  session.lastError = null;
  bumpVersion(session);
  return { ok: true, message };
}

export function addSystemMessage(
  session: SessionRecord,
  content: string
): SystemMessage {
  const message: SystemMessage = {
    id: nextMessageId(session),
    type: "system",
    content,
    createdAt: Date.now(),
  };
  session.messages.push(message);
  touch(session);
  return message;
}

export function tryStartConclude(session: SessionRecord): {
  ok: boolean;
  reason?: string;
} {
  if (session.status === "completed") {
    return { ok: false, reason: "already_completed" };
  }
  if (session.status === "concluding" || session.concludeInFlight) {
    return { ok: false, reason: "already_concluding" };
  }
  if (session.turnInFlight) {
    return { ok: false, reason: "turn_in_progress" };
  }
  if (session.messages.filter((m) => m.type === "ai").length === 0) {
    return { ok: false, reason: "no_discussion_yet" };
  }
  session.status = "concluding";
  session.concludeInFlight = true;
  session.conclusionStage = "draft";
  touch(session);
  return { ok: true };
}

export function commitConclusion(session: SessionRecord, conclusion: Conclusion) {
  const message: ModeratorMessage = {
    id: nextMessageId(session),
    type: "moderator",
    conclusion,
    createdAt: Date.now(),
  };
  session.messages.push(message);
  session.conclusion = conclusion;
  session.status = "completed";
  session.concludeInFlight = false;
  session.conclusionStage = null;
  session.lastError = null;
  bumpVersion(session);
}

export function failConclude(session: SessionRecord, errorMessage: string) {
  session.concludeInFlight = false;
  session.conclusionStage = null;
  session.status = "error";
  session.lastError = errorMessage;
  touch(session);
}

export function getAiMessages(session: SessionRecord): AiMessage[] {
  return session.messages.filter((m): m is AiMessage => m.type === "ai");
}

export function listAllSessionIds(): string[] {
  return Array.from(getStore().keys());
}

export type ExtendResult = { ok: true; added: number } | { ok: false; reason: string };

function applyExtension(session: SessionRecord): number {
  const add = roundSize(session.participants.length);
  // 결론을 일찍 낸 뒤 이어가는 경우 남아 있던 발언 수를 줄이지 않는다
  const before = session.maxTurns;
  session.maxTurns = Math.max(session.maxTurns, session.completedTurns + add);
  session.extensions += 1;
  return session.maxTurns - before;
}

/** 최대 발언 수 도달 후 "한 바퀴 더 토론하기" */
export function extendTurns(session: SessionRecord): ExtendResult {
  if (session.status === "completed" || session.status === "concluding" || session.concludeInFlight) {
    return { ok: false, reason: "not_available_now" };
  }
  if (session.completedTurns < session.maxTurns) return { ok: false, reason: "not_at_max" };
  if (session.extensions >= MAX_EXTENSIONS) return { ok: false, reason: "extension_limit" };
  const added = applyExtension(session);
  session.status = "running";
  session.lastError = null;
  addSystemMessage(session, `토론을 ${added}회 더 이어갑니다.`);
  bumpVersion(session);
  return { ok: true, added };
}

/** 결론을 본 뒤 의견을 남기고 이어서 토론하기 */
export function reopenAfterConclusion(session: SessionRecord, feedback: string): ExtendResult {
  if (session.status !== "completed" || session.concludeInFlight || session.turnInFlight) {
    return { ok: false, reason: "not_completed" };
  }
  if (session.extensions >= MAX_EXTENSIONS) return { ok: false, reason: "extension_limit" };
  const message: UserMessage = {
    id: nextMessageId(session),
    type: "user",
    content: feedback,
    interventionType: "conclusion_feedback",
    targetPersonaId: null,
    createdAt: Date.now(),
  };
  session.messages.push(message);
  // 이전 결론은 대화 기록(진행자 메시지)에 남고, 현재 결론만 비운다
  session.conclusion = null;
  const added = applyExtension(session);
  session.status = "running";
  session.lastError = null;
  bumpVersion(session);
  return { ok: true, added };
}

/** Fork a saved conversation; prior conclusions remain immutable in the new thread. */
export function restoreSession(config:SessionConfig,messages:import('./types').ConversationMessage[],mockMode:boolean,feedback:string):SessionRecord {
 const s=createSession({...config,birthInfo:null},mockMode,true);
 s.messages=structuredClone(messages);
 const ai=getAiMessages(s);s.completedTurns=ai.length;s.recentAiSpeakers=ai.slice(-2).map(m=>m.speakerId);
 s.maxTurns=s.completedTurns+roundSize(s.participants.length);
 messageSeq.set(s,Math.max(0,...s.messages.map(m=>/^m\d+$/.test(m.id)?Number(m.id.slice(1)):0)));
 if(feedback.trim()){addUserMessage(s,feedback.trim(),'conclusion_feedback',null);}
 addSystemMessage(s,'저장한 회의에서 이어가는 새 회의예요. 이전 결론은 기록에 남아 있어요.');
 s.status='idle';return s;
}
