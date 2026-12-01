import { PERSONAS } from "./personas";
import { pendingQuestionsFor } from "./promptBuilder";
import { getAiMessages } from "./sessionStore";
import { DebateDelivery, AiMessage, ConversationMessage, PersonaId, SessionRecord, UserMessage } from "./types";

/**
 * API 키 없이 전체 흐름을 확인하기 위한 mock 응답 생성기.
 * 실제 모델처럼 "직전 발언에 반응"하는 형태의 템플릿 문장을 만든다.
 */

const OPENERS: Record<PersonaId, string[]> = {
  critic_t: ["잠깐, 현실적으로 생각해 보자.", "이 선택에서 놓친 위험이 없는지 먼저 볼게."],
  empath_f: ["근데 네 마음은 괜찮겠어?", "이 결정이 너에게 너무 큰 부담이 되진 않을까?"],
  analyst_t: ["오히려 이게 좋은 기회일 수도 있어.", "가능성을 실제 계획으로 바꿔보자."],
  optimist_f: ["네가 진짜 원하는 게 뭔지 생각해 봐!", "작게라도 도전할 방법이 있을 거야."],
  realist_t: ["서로 다른 기준부터 비교해 보자.", "현실과 가능성을 함께 챙기는 방법이 있을까?"],
  idealist_f: ["네 마음과 현실을 같이 살펴보자.", "어떤 가치를 가장 지키고 싶은지 생각해 볼까?"],
  fortune_teller: ["흠~ 재미로 상징적인 관점만 보태볼게.", "운세가 아니라 새로운 비유로 생각을 넓혀 보자!"],
};
const REACTIONS: Record<PersonaId, (prev: string) => string> = {
  critic_t: p => `${p}의 말도 일리가 있어. 그런데 예상이 빗나가면 어떻게 할지 계획이 필요해.`,
  empath_f: p => `${p}의 의견은 이해해. 하지만 그 선택으로 마음이 지치거나 관계가 힘들어질 수도 있지 않을까?`,
  analyst_t: p => `${p}가 말한 위험은 작게 시험해 보면 줄일 수 있어. 어떤 조건에서 성공할 수 있는지 구체화해 보자.`,
  optimist_f: p => `${p}가 걱정하는 것도 중요해. 그렇지만 네가 정말 원하는 걸 포기할 필요는 없잖아!`,
  realist_t: p => `${p}의 관점을 다른 판단 기준과 비교해 보자. 둘 다 챙길 수 있는 단계적 대안이 있겠어.`,
  idealist_f: p => `${p}의 생각과 네가 중요하게 여기는 가치 사이에서 접점을 찾아보면 좋겠어.`,
  fortune_teller: p => `${p}의 이야기를 재미로 비유하면 씨앗을 고르는 순간 같아. 실제 사주 계산은 아니야.`,
};
const ADDITIONS: Record<PersonaId, string[]> = {
  critic_t: ["실패했을 때 되돌릴 수 있는지 먼저 확인해 봐.", "비용과 시간의 상한을 정해 두자."],
  empath_f: ["나중에 후회해도 스스로를 탓하지 않을 수 있는 선택일까?", "주변 사람들과의 관계에 어떤 변화가 생길지도 생각해 봐."],
  analyst_t: ["이번 주에 검증할 수 있는 작은 실험을 하나 정해 보자.", "기대하는 결과와 성공 조건을 적어 보면 좋겠어."],
  optimist_f: ["완벽한 준비보다 작은 시작이 용기를 줄 수 있어!", "너한테 의미 있는 경험부터 찾아보자."],
  realist_t: ["비교 기준에 우선순위를 매기면 결정이 쉬워져.", "두 선택지의 장점을 섞을 수 있는지도 살펴보자."],
  idealist_f: ["어떤 선택이 네 가치관과 가장 잘 맞을까?", "너의 마음을 지키면서 현실도 챙기는 방법을 찾아보자."],
  fortune_teller: ["이건 결론의 근거가 아니라 생각을 환기하는 재미용 비유야.", "상징보다 실제 상황과 네 판단이 더 중요해."],
};

function pick<T>(arr: T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length];
}

function lastRelevant(messages: ConversationMessage[], speakerId: PersonaId) {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.type === "user") return m;
    if (m.type === "ai" && m.speakerId !== speakerId) return m;
  }
  return null;
}

export function mockStatement(session: SessionRecord, speakerId: PersonaId) {
  const seed = session.completedTurns * 7 + speakerId.length;
  const sentences: string[] = [];
  const pending = pendingQuestionsFor(session.messages, speakerId);
  const prev = lastRelevant(session.messages, speakerId);
  let replyTo: string | null = null;

  if (pending.length > 0) {
    const q = pending[pending.length - 1];
    replyTo = q.id;
    sentences.push(`네가 물어본 "${truncate(q.content, 30)}"에 먼저 답하자면, 지금 정보로 단정하기보다 조건을 나눠 보자.`);
  } else if (prev && prev.type === "user") {
    replyTo = prev.id;
    sentences.push(userReaction(prev));
  } else if (prev && prev.type === "ai") {
    replyTo = prev.id;
    sentences.push(pick(OPENERS[speakerId], seed));
    sentences.push(REACTIONS[speakerId](PERSONAS[prev.speakerId].name));
  } else {
    sentences.push(pick(OPENERS[speakerId], seed));
    if (session.options.length > 0) {
      sentences.push(`"${truncate(session.options[0], 20)}"부터 살펴보면, 아직 판단 근거가 더 필요해 보여.`);
    } else {
      sentences.push(`"${truncate(session.concern, 25)}"라는 고민에서 가장 먼저 정해야 할 건 무엇을 기준으로 삼을지야.`);
    }
  }

  if (session.priorities && seed % 3 === 0) {
    sentences.push(`네가 말한 기준인 "${truncate(session.priorities, 20)}"에 비춰보면 더 그래.`);
  }
  sentences.push(pick(ADDITIONS[speakerId], seed + 1));

  return {
    speakerId,
    message: `[mock] ${sentences.join(" ")}`,
    replyToMessageId: replyTo,
    delivery: {
      move: !prev ? "opening" : pending ? "question" : speakerId === "critic_t" || speakerId === "empath_f" ? "challenge" : speakerId === "analyst_t" ? "alternative" : "support",
      mood: ({critic_t:"firm",empath_f:"concerned",analyst_t:"thoughtful",optimist_f:"bright",realist_t:"calm",idealist_f:"thoughtful",fortune_teller:"curious"} as const)[speakerId],
      position: `예시 · ${pick(ADDITIONS[speakerId], seed+1)}`,
      ready: false,
    } satisfies DebateDelivery,
  };
}

function userReaction(u: UserMessage): string {
  switch (u.interventionType) {
    case "rebuttal":
      return `네 반박("${truncate(u.content, 25)}")을 받아들이면, 앞선 주장은 조금 수정해야겠어.`;
    case "conclusion_feedback":
      return `결론에 대해 "${truncate(u.content, 25)}"라는 의견을 줬으니, 그 부분을 중심으로 다시 따져볼게.`;
    case "criteria_change":
      return `판단 기준이 "${truncate(u.content, 25)}"(으)로 바뀌었으니, 지금부터는 이 기준으로 다시 볼게.`;
    case "question":
      return `"${truncate(u.content, 25)}"라는 질문은 모두가 짚어봐야 할 지점이야.`;
    default:
      return `새로 알려준 정보("${truncate(u.content, 25)}")를 반영하면 판단이 조금 달라져.`;
  }
}

function truncate(s: string, n: number) {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n) + "…" : t;
}

export function mockConclusion(session: SessionRecord) {
  const ai = getAiMessages(session).filter((m: AiMessage) => m.speakerId !== "fortune_teller");
  const options = session.options.length > 0 ? session.options : ["현재 상태 유지", "변화 시도"];
  const latestCriteria = [...session.messages]
    .reverse()
    .find((m): m is UserMessage => m.type === "user" && m.interventionType === "criteria_change");
  const criteria = latestCriteria?.content || session.priorities || "";
  const feedback = [...session.messages]
    .reverse()
    .find((m): m is UserMessage => m.type === "user" && m.interventionType === "conclusion_feedback");
  const tentative = !criteria || !session.constraints || ai.length < 4;
  const neededInfo: string[] = [];
  if (tentative) {
    if (!criteria) neededInfo.push("이번 결정에서 가장 중요하게 생각하는 기준은 무엇인가요?");
    if (!session.constraints) neededInfo.push("시간·비용·주변 상황 중 바꿀 수 없는 제약이 있나요?");
    if (neededInfo.length === 0) neededInfo.push("각 선택지를 실제로 해봤을 때 가장 걱정되는 장면은 무엇인가요?");
  }

  return {
    coreIssues: [
      `"${truncate(session.concern, 40)}"에서 무엇을 최우선 기준으로 삼을 것인가`,
      "되돌리기 어려운 선택인지, 작게 시험해볼 수 있는지",
    ],
    optionAnalysis: options.map((o, i) => ({
      option: o,
      pros: [i === 0 ? "익숙하고 예측 가능함" : "새로운 기회와 성장 가능성"],
      risks: [i === 0 ? "변화의 기회를 놓칠 수 있음" : "초기 비용과 불확실성"],
    })),
    agreements: ["판단 기준을 먼저 명확히 해야 한다는 점", "작게 시험해보는 방식이 위험을 줄인다는 점"],
    disagreements: ["리스크를 얼마나 감수할 것인가 (위험 관리와 새로운 가능성 사이의 균형)"],
    recommendedOption: options[0],
    recommendation: options[0],
    reasoning: (criteria
      ? `사용자가 밝힌 기준("${truncate(criteria, 30)}")과 제약을 고려할 때, 되돌릴 수 있는 작은 단계로 정보를 더 얻는 것이 가장 위험이 적습니다. (mock 결론)`
      : "판단 기준이 명시되지 않아 일반적인 위험 최소화 관점에서 정리했습니다. (mock 결론)") +
      (feedback ? ` 이전 결론에 대한 의견("${truncate(feedback.content, 25)}")을 반영해 다시 정리했습니다.` : ""),
    conditionsForChange: ["시험 결과 예상보다 만족도가 높다면 더 적극적인 선택이 낫습니다.", "현실적 제약(시간·비용)이 더 커진다면 현 상태 유지가 낫습니다."],
    actionItems: ["판단 기준 3가지를 우선순위대로 적어보기", "이번 주 안에 비용이 적게 드는 작은 시험 하나 해보기"],
    neededInfo,
    tentative,
  };
}
