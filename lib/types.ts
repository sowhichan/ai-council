import type { ArgumentNote, AgreementEvidence } from "./argumentLedger";
import type { IssueId } from "./issueFocus";
// 핵심 도메인 타입 정의
// 이 파일은 서버(API 라우트)와 클라이언트(화면)가 함께 import 하므로
// Node 전용 API(fs, process 등)를 사용하지 않는다.

export type PersonaId =
  | "empath_f"
  | "analyst_t"
  | "realist_t"
  | "idealist_f"
  | "critic_t"
  | "optimist_f"
  | "fortune_teller";

export type Stance = "T" | "F" | "SYMBOLIC";

export interface Persona {
  id: PersonaId;
  /** 화면에 보이는 이름 */
  name: string;
  /** 역할(짧은 설명) */
  role: string;
  /** T/F 관점. 점술가는 SYMBOLIC(오락·상징적 해석)으로 별도 표기 */
  stance: Stance;
  /** 입력 화면 카드에 보여줄 한 줄 소개 */
  description: string;
  /** 이 페르소나가 항상 지켜야 하는 발언 스타일/관점 지침 (모델 프롬프트에 포함) */
  behaviorPrompt: string;
  catchphrase: string;
  values: string;
  style: string;
  color: string;
  isFortuneTeller?: boolean;
}

export type TurnMode = "sequential" | "random";
export type MaxTurns = 7 | 14 | 21;

export type SessionStatus =
  | "idle"
  | "running"
  | "paused"
  | "concluding"
  | "completed"
  | "error";

export type Calendar = "solar" | "lunar";

export interface BirthInfo {
  date: string; // YYYY-MM-DD
  time: string | null; // HH:mm, null이면 모름
  timeUnknown: boolean;
  calendar: Calendar;
}

export type UserInterventionType =
  | "info" // 추가 정보 전달
  | "rebuttal" // 특정 주장에 반박
  | "question" // 특정 페르소나에게 질문
  | "criteria_change" // 판단 기준 변경
  | "conclude_now" // 즉시 결론 요청
  | "conclusion_feedback"; // 결론을 본 뒤 남긴 의견 (이어서 토론하기)

export type DebateMove = "opening" | "challenge" | "support" | "alternative" | "revise" | "question" | "synthesis";
export type DebateMood = "calm" | "firm" | "concerned" | "bright" | "curious" | "thoughtful";
/** 모델이 직접 반환한 발언 의도. 찬반 투표나 객관적 감정 측정값이 아님. */
export interface DebateDelivery {
  move: DebateMove;
  mood: DebateMood;
  position: string;
  ready: boolean;
  issue?: IssueId;
  issueDetail?: string;
  argument?: ArgumentNote;
}

export interface AiMessage {
  id: string;
  type: "ai";
  speakerId: PersonaId;
  content: string;
  replyToMessageId: string | null;
  delivery?: DebateDelivery;
  turnIndex: number; // 이 발언이 몇 번째 "성공한 AI 발언"인지 (1부터)
  createdAt: number;
}

export interface UserMessage {
  id: string;
  type: "user";
  content: string;
  interventionType: UserInterventionType;
  targetPersonaId: PersonaId | null;
  createdAt: number;
}

export interface SystemMessage {
  id: string;
  type: "system";
  content: string;
  createdAt: number;
}

/** 진행자 결론. 이어서 토론하면 대화 기록에 남아 이후 발언과 다음 결론의 맥락이 된다. */
export interface ModeratorMessage {
  id: string;
  type: "moderator";
  conclusion: Conclusion;
  createdAt: number;
}

export type ConversationMessage = AiMessage | UserMessage | SystemMessage | ModeratorMessage;

export interface OptionAnalysis {
  option: string;
  pros: string[];
  risks: string[];
}

export interface Conclusion {
  coreIssues: string[];
  optionAnalysis: OptionAnalysis[];
  agreements: string[];
  agreementEvidence?: AgreementEvidence[];
  disagreements: string[];
  recommendation: string;
  recommendedOption?: string;
  reasoning: string;
  conditionsForChange: string[];
  actionItems: string[];
  /** 결론을 더 분명하게 하려면 사용자가 알려주면 좋은 정보 (질문 형태, 0~3개) */
  neededInfo: string[];
  tentative: boolean;
  createdAt: number;
}

export interface SessionConfig {
  concern: string;
  options: string[]; // 0~5개
  priorities: string; // 가장 중요한 판단 기준
  constraints: string; // 현실적인 제약
  deadline: string | null; // 결정 기한 (YYYY-MM-DD)
  participants: PersonaId[];
  turnMode: TurnMode;
  /** 입력 시에는 7/14/21 중 선택, 이후 연장되면 늘어난다 */
  maxTurns: number;
  birthInfo: BirthInfo | null; // 점술가가 선택된 경우에만 의미 있음
}

/** 서버 메모리에 보관되는 세션 전체 상태 (동시성 제어용 내부 필드 포함) */
export interface SessionRecord extends SessionConfig {
  id: string;
  conversationVersion: number;
  status: SessionStatus;
  completedTurns: number;
  recentAiSpeakers: PersonaId[]; // 최근 성공한 AI 발언자, 최대 2개 보관
  /** 토론을 연장한 횟수 (최대 도달 후 더 토론 + 결론 후 이어서 토론) */
  extensions: number;
  messages: ConversationMessage[];
  conclusion: Conclusion | null;
  conclusionStage?: "draft" | "review" | null;
  mockMode: boolean;
  lastError: string | null;
  /** 동시에 두 개의 발언 요청이 진행되지 않도록 막는 락 */
  turnInFlight: boolean;
  /** 결론 생성 중 중복 호출을 막는 락 */
  concludeInFlight: boolean;
  /** 현재 발언을 생성 중인 페르소나 (없으면 null) */
  currentSpeakerId: PersonaId | null;
  createdAt: number;
  updatedAt: number;
  /** 모든 상태 변경마다 1씩 증가 (클라이언트가 응답 순서 역전을 감지하는 데 사용) */
  revision: number;
}

/** 클라이언트로 내려주는 공개 뷰 (내부 락 필드 제외) */
export interface SessionPublicView {
  id: string;
  conversationVersion: number;
  status: SessionStatus;
  concern: string;
  options: string[];
  priorities: string;
  constraints: string;
  deadline: string | null;
  participants: PersonaId[];
  turnMode: TurnMode;
  maxTurns: number;
  completedTurns: number;
  recentAiSpeakers: PersonaId[];
  extensions: number;
  messages: ConversationMessage[];
  conclusion: Conclusion | null;
  conclusionStage?: "draft" | "review" | null;
  birthInfo: BirthInfo | null;
  mockMode: boolean;
  lastError: string | null;
  /** 현재 AI 발언/결론 생성이 서버에서 진행 중인지 */
  busy: boolean;
  currentSpeakerId: PersonaId | null;
  revision: number;
}

export function toPublicView(session: SessionRecord): SessionPublicView {
  return {
    id: session.id,
    conversationVersion: session.conversationVersion,
    status: session.status,
    concern: session.concern,
    options: session.options,
    priorities: session.priorities,
    constraints: session.constraints,
    deadline: session.deadline,
    participants: session.participants,
    turnMode: session.turnMode,
    maxTurns: session.maxTurns,
    completedTurns: session.completedTurns,
    recentAiSpeakers: session.recentAiSpeakers,
    extensions: session.extensions,
    messages: session.messages,
    conclusion: session.conclusion,
    conclusionStage: session.conclusionStage ?? null,
    birthInfo: session.birthInfo,
    mockMode: session.mockMode,
    lastError: session.lastError,
    busy: session.turnInFlight || session.concludeInFlight,
    currentSpeakerId: session.currentSpeakerId,
    revision: session.revision,
  };
}
