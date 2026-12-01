import { generateConclusion, generateStatement } from "./aiClient";
import {
  addSystemMessage,
  pauseSession,
  commitAiTurn,
  commitConclusion,
  failConclude,
  recordTurnFailure,
  releaseTurnLock,
  tryAcquireTurnLock,
  tryStartConclude,
} from "./sessionStore";
import { pendingQuestionsFor } from "./promptBuilder";
import { debatePhase, latestIntervention } from "./debatePlan";
import { pickNextSpeaker } from "./turnEngine";
import { SessionRecord } from "./types";
import { replyTargetFor, shouldAskUser, QUESTION_PAUSE } from "./conversationFlow";

/**
 * HTTP와 무관한 토론 오케스트레이션. API 라우트와 테스트가 함께 사용한다.
 */

export type TurnOutcome =
  | { kind: "committed"; reachedMax: boolean }
  | { kind: "discarded" } // 사용자 개입 등으로 오래된 응답이 되어 버림
  | { kind: "rejected"; reason: string } // 지금은 발언을 시작할 수 없음
  | { kind: "failed"; error: string };

export async function runTurn(session: SessionRecord): Promise<TurnOutcome> {
  const lock = tryAcquireTurnLock(session);
  if (!lock.ok) return { kind: "rejected", reason: lock.reason! };
  const expectedVersion = lock.expectedVersion!;

  let committed = false;
  try {
    const speakerId = pickNextSpeaker({
      participants: session.participants,
      turnMode: session.turnMode,
      completedTurns: session.completedTurns,
      recentAiSpeakers: session.recentAiSpeakers,
      allAiSpeakers: session.messages.flatMap(m => m.type === "ai" ? [m.speakerId] : []),
      conversational: true,
      replyTarget: replyTargetFor(session.messages),
      phase: debatePhase(session.completedTurns,session.maxTurns,session.participants.length),
      afterUser: latestIntervention(session.messages)?.responses,
      pendingTargets: session.participants.flatMap(id => pendingQuestionsFor(session.messages, id).map(m => ({id, createdAt: m.createdAt}))).sort((a,b) => b.createdAt-a.createdAt).map(m => m.id),
    });
    session.currentSpeakerId = speakerId;
    session.revision += 1;

    const result = await generateStatement(
      session,
      speakerId,
      () => session.conversationVersion !== expectedVersion
    );

    if (!result.ok) {
      if (result.aborted) return { kind: "discarded" };
      recordTurnFailure(session, result.error);
      return { kind: "failed", error: result.error };
    }

    const commit = commitAiTurn(session, expectedVersion, {
      speakerId,
      content: result.data.message,
      replyToMessageId: result.data.replyToMessageId,
      delivery: result.data.delivery,
    });
    if (!commit.ok) return { kind: "discarded" };
    committed = true;
  } finally {
    releaseTurnLock(session);
  }

  // 최대 발언 수에 도달하면 바로 결론을 내지 않고 멈춘다.
  // 사용자가 "결론 내기" 또는 "한 바퀴 더 토론하기"를 고른다.
  if (committed && session.completedTurns >= session.maxTurns) {
    pauseSession(session);
    addSystemMessage(session, `최대 발언 수(${session.maxTurns}회)에 도달했어요. 결론을 내거나 토론을 더 이어갈 수 있어요.`);
    return { kind: "committed", reachedMax: true };
  }
  if(committed && shouldAskUser(session)) {
    pauseSession(session);
    addSystemMessage(session, QUESTION_PAUSE);
  }
  return { kind: "committed", reachedMax: false };
}

export type ConcludeOutcome =
  | { kind: "completed" }
  | { kind: "already_completed" }
  | { kind: "rejected"; reason: string }
  | { kind: "failed"; error: string };

export async function runConclude(session: SessionRecord): Promise<ConcludeOutcome> {
  const start = tryStartConclude(session);
  if (!start.ok) {
    if (start.reason === "already_completed") return { kind: "already_completed" };
    return { kind: "rejected", reason: start.reason! };
  }
  try {
    const result = await generateConclusion(session, stage => {session.conclusionStage=stage; session.revision += 1; session.updatedAt=Date.now();});
    if (!result.ok) {
      failConclude(session, result.error);
      return { kind: "failed", error: result.error };
    }
    commitConclusion(session, { ...result.data, createdAt: Date.now() });
    return { kind: "completed" };
  } catch (err) {
    failConclude(session, "결론 생성 중 알 수 없는 오류가 발생했습니다.");
    return { kind: "failed", error: String(err) };
  }
}

export const REJECT_MESSAGES: Record<string, string> = {
  not_running: "토론이 진행 중이 아닙니다.",
  turn_in_progress: "이미 다른 발언을 생성하고 있습니다.",
  concluding: "결론을 생성하는 중입니다.",
  max_turns_reached: "최대 발언 수에 도달했습니다.",
  already_concluding: "이미 결론을 생성하고 있습니다.",
  no_discussion_yet: "아직 토론 발언이 없어 결론을 낼 수 없습니다. 최소 한 번의 발언 후 시도해주세요.",
  not_available_now: "지금은 요청을 처리할 수 없습니다.",
  not_at_max: "아직 최대 발언 수에 도달하지 않았습니다.",
  extension_limit: "더 이상 토론을 연장할 수 없어요. 결론을 참고해 새 고민으로 시작해주세요.",
  not_completed: "결론이 나온 뒤에만 이어서 토론할 수 있습니다.",
};
