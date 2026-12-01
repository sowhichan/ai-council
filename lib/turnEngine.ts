import { PersonaId, TurnMode } from "./types";
import { contextualWeight, type DebatePhase } from "./debatePlan";

export interface SpeakerSelectionInput {
  participants: PersonaId[];
  turnMode: TurnMode;
  /** 성공한 AI 발언 수. 실패/취소된 발언은 포함되지 않는다. */
  completedTurns: number;
  /** 최근 성공한 AI 발언자 (오래된 것 → 최신 순). 사용자 메시지는 포함되지 않는다. */
  recentAiSpeakers: PersonaId[];
  /** 전체 성공 발언 이력. 최초 한 바퀴와 이후 발언 균형을 보장한다. */
  allAiSpeakers?: PersonaId[];
  /** 아직 답하지 않은 사용자 지목 질문 (최신 우선). */
  pendingTargets?: PersonaId[];
  phase?: DebatePhase;
  afterUser?: PersonaId[];
  /** V11: 실제 반박 대상 재발언 및 맥락 우선. */
  replyTarget?: PersonaId;
  conversational?: boolean;
}

/**
 * 다음 발언자를 결정한다. 순수 함수이며 rng를 주입받아 테스트할 수 있다.
 *
 * 순차 모드: 선택된 순서를 반복한다. 위치는 completedTurns로 결정되므로
 *   실패한 발언은 자연스럽게 같은 화자가 다시 시도하게 된다.
 * 랜덤 모드: 직접 질문 우선 → 최근 발언자 제외 → 발언 수가 적은 그룹 → 맥락 및 단계 가중치.
 *   - 참여자 2명: 직전 1명만 제외 → 교대 발언
 *   - 참여자 1명: 제외 없음 → 같은 페르소나가 계속 발언
 */
export function pickNextSpeaker(
  input: SpeakerSelectionInput,
  rng: () => number = Math.random
): PersonaId {
  const { participants, turnMode, completedTurns, recentAiSpeakers } = input;
  if (participants.length === 0) {
    throw new Error("참여 페르소나가 없습니다.");
  }

  if (turnMode === "sequential") {
    return participants[completedTurns % participants.length];
  }

  // 직접 질문은 랜덤 모드에서 즉시 답한다. 이후 일반 발언은 균형을 복구한다.
  const direct = input.pendingTargets?.find(p => participants.includes(p));
  if (direct) return direct;
  if (input.conversational && input.allAiSpeakers) {
    const history = input.allAiSpeakers;
    const last = history.at(-1);
    const counts = new Map(participants.map(p => [p, history.filter(x=>x===p).length]));
    const unseen = participants.filter(p=>!counts.get(p));
    const phase=input.phase??"opening";
    const minimum=Math.min(...counts.values());
    const pair=history.slice(-4);
    const loop=pair.length===4&&pair[0]===pair[2]&&pair[1]===pair[3];
    const fresh=!!input.afterUser&&input.afterUser.length<2;
    // 첫 의견을 전원에게 보장; 직접 지목 질문만 앞설 수 있다.
    if(!unseen.length && !fresh && phase!=="synthesis" && !loop && input.replyTarget && input.replyTarget!==last && participants.includes(input.replyTarget) && counts.get(input.replyTarget)!<=minimum+1) return input.replyTarget;
    let pool=unseen.length?unseen:participants.filter(p=>p!==last&&counts.get(p)!<=minimum+1);
    if(loop && pool.some(p=>!pair.includes(p)))pool=pool.filter(p=>!pair.includes(p));
    if(!pool.length)pool=participants.filter(p=>p!==last);
    if(!pool.length)pool=participants;
    const weights=pool.map(p=>contextualWeight(p,phase,last,input.afterUser)*(counts.get(p)===minimum?2:1)/(1+history.slice(-3).filter(x=>x===p).length));
    let draw=rng()*weights.reduce((a,b)=>a+b,0);
    for(let i=0;i<pool.length;i++){draw-=weights[i];if(draw<0)return pool[i];}
    return pool.at(-1)!;
  }
  const excludeCount = Math.min(2, participants.length - 1);
  const excluded = new Set(
    excludeCount > 0 ? recentAiSpeakers.slice(-excludeCount) : []
  );
  let candidates = participants.filter((p) => !excluded.has(p));
  // 방어 코드: recentAiSpeakers에 참여자 외 id가 섞여 있어도 후보가 비지 않게 한다.
  if (candidates.length === 0) candidates = participants;

  if (input.allAiSpeakers) {
    const counts = new Map(participants.map(p => [p, 0]));
    for (const id of input.allAiSpeakers) if (counts.has(id)) counts.set(id, counts.get(id)! + 1);
    const minimum = Math.min(...candidates.map(p => counts.get(p)!));
    candidates = candidates.filter(p => counts.get(p) === minimum);
  }
  const last = recentAiSpeakers.at(-1);
  if(input.afterUser && input.afterUser.length<2) {
    const ranked=candidates.map(id=>({id,w:contextualWeight(id,input.phase??'opening',last,input.afterUser)}));
    const best=Math.max(...ranked.map(x=>x.w));
    candidates=ranked.filter(x=>x.w===best).map(x=>x.id);
  }
  const weights = candidates.map(id => input.allAiSpeakers ? contextualWeight(id,input.phase??'opening',last,input.afterUser) : 1);
  let draw = rng() * weights.reduce((sum, w) => sum + w, 0);
  for (let i=0;i<candidates.length;i++) { draw -= weights[i]; if (draw < 0) return candidates[i]; }
  return candidates[candidates.length-1];
}

export function remainingTurns(completedTurns: number, maxTurns: number): number {
  return Math.max(0, maxTurns - completedTurns);
}

/** 한 번 연장할 때 늘어나는 발언 수: 참여자 전원이 한 번씩 (최소 3회) */
export function roundSize(participantCount: number): number {
  return Math.max(3, participantCount);
}

/** 토론 연장 가능 횟수 (비용과 끝없는 반복을 막기 위한 상한) */
export const MAX_EXTENSIONS = 4;
