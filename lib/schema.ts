import { ISSUE_IDS } from "./issueFocus";
import { z } from "zod";
import { PERSONAS } from "./personas";
import { PersonaId } from "./types";

const PERSONA_IDS = Object.keys(PERSONAS) as [PersonaId, ...PersonaId[]];

// ───────── 모델 출력 스키마 ─────────
const MOVES = ["opening", "challenge", "support", "alternative", "revise", "question", "synthesis"] as const;
const MOODS = ["calm", "firm", "concerned", "bright", "curious", "thoughtful"] as const;
const argumentSchema=z.object({repeated:z.boolean().optional(),claim:z.string().trim().min(1).max(100),option:z.string().trim().max(100),positionKind:z.enum(['favor','oppose','conditional','undecided','symbolic']),targetQuote:z.string().trim().max(150),alternative:z.string().trim().max(150),question:z.string().trim().max(150)});
export const deliverySchema = z.object({
  argument:argumentSchema.optional(),
  move: z.enum(MOVES), mood: z.enum(MOODS), position: z.string().trim().min(1).max(100), ready: z.boolean(), issue: z.enum(ISSUE_IDS).optional(), issueDetail: z.string().trim().min(1).max(80).optional(),
});

/**
 * AI 발언 출력 스키마. 서버가 지정한 화자와 현재 존재하는 메시지 id를
 * 기준으로 매 요청마다 동적으로 만든다.
 */
export function makeStatementSchema(
  expectedSpeakerId: PersonaId,
  existingMessageIds: string[]
) {
  const idSet = new Set(existingMessageIds);
  return z.object({
    speakerId: z.literal(expectedSpeakerId, {
      message: `speakerId는 반드시 ${expectedSpeakerId} 이어야 합니다.`,
    }),
    message: z
      .string()
      .trim()
      .min(5, "발언이 너무 짧습니다.")
      .max(1200, "발언이 너무 깁니다."),
    delivery: deliverySchema.optional(),
    replyToMessageId: z
      .string()
      .nullable()
      .refine((v) => v === null || idSet.has(v), {
        message: "replyToMessageId는 null 또는 기존 메시지 id여야 합니다.",
      }),
  });
}

export type StatementOutput = z.infer<ReturnType<typeof makeStatementSchema>>;

const nonEmptyStr = z.string().trim().min(1);

export const conclusionSchema = z.object({
  coreIssues: z.array(nonEmptyStr).min(1).max(6),
  optionAnalysis: z
    .array(
      z.object({
        option: nonEmptyStr,
        pros: z.array(nonEmptyStr).max(6),
        risks: z.array(nonEmptyStr).max(6),
      })
    )
    .max(6),
  agreements: z.array(nonEmptyStr).max(6),
  agreementEvidence:z.array(z.object({text:nonEmptyStr,messageIds:z.array(nonEmptyStr).max(12),quotes:z.array(z.object({messageId:nonEmptyStr,quote:nonEmptyStr})).max(12).optional()})).max(6).optional(),
  disagreements: z.array(nonEmptyStr).max(6),
  recommendation: nonEmptyStr,
  recommendedOption: nonEmptyStr.optional(),
  reasoning: nonEmptyStr,
  conditionsForChange: z.array(nonEmptyStr).min(1).max(6),
  actionItems: z.array(nonEmptyStr).min(1).max(6),
  neededInfo: z.array(nonEmptyStr).max(3),
  tentative: z.boolean(),
});

export type ConclusionOutput = z.infer<typeof conclusionSchema>;

/** Anthropic tool input_schema (JSON Schema) — 모델이 이 형태로 출력하도록 강제 */
export function statementToolSchema(
  expectedSpeakerId: PersonaId,
  existingMessageIds: string[]
) {
  return {
    type: "object" as const,
    properties: {
      speakerId: {
        type: "string",
        enum: [expectedSpeakerId],
        description: "반드시 지정된 화자 id",
      },
      message: {
        type: "string",
        description: "친근한 한국어 반말 1~2문장, 보통 30~90자, 최대 150자. 내부 ID 금지",
      },
      delivery: {type: "object", properties: {
        move: {type: "string", enum: [...MOVES]}, mood: {type: "string", enum: [...MOODS]},
        position: {type: "string", description: "이 발언에서 직접 드러낸 현재 입장/조건 100자 이내. 판단 유보도 가능"},
        ready: {type: "boolean", description: "실질적 논점이 충분히 검토되어 결론을 제안할 수 있는가"},
        issue: {type:"string", enum:[...ISSUE_IDS], description:"실제 발언에서 다룬 핵심 쟁점 분류"},
        issueDetail: {type:"string", description:"실제로 다룬 구체적 쟁점, 1~40자. 내부 ID 금지"},
        argument:{type:"object",properties:{claim:{type:"string",description:"이번에 새로 추가한 핵심 주장 한 개, 100자 이내"},option:{type:"string",description:"입장 대상 선택지, 없으면 빈 문자열"},positionKind:{type:"string",enum:["favor","oppose","conditional","undecided","symbolic"]},targetQuote:{type:"string",description:"replyToMessageId 상대의 실제 원문에서 그대로 인용한 짧은 구절, 없으면 빈 문자열"},alternative:{type:"string",description:"이번 발언 원문에 그대로 들어 있는 새로운 선택지 구절. 없으면 빈 문자열"},question:{type:"string",description:"이번 발언 원문에 그대로 들어 있는 결정에 필요한 질문, 물음표로 끝나야 함. 없으면 빈 문자열"}},required:["claim","option","positionKind","targetQuote","alternative","question"],additionalProperties:false},
      }, required: ["move", "mood", "position", "ready", "issue", "issueDetail", "argument"], additionalProperties: false},
      replyToMessageId: {
        type: ["string", "null"],
        ...(existingMessageIds.length > 0
          ? { enum: [...existingMessageIds, null] }
          : { enum: [null] }),
        description: "주로 반응하는 메시지 id. 없으면 null",
      },
    },
    required: ["speakerId", "message", "replyToMessageId", "delivery"],
  };
}

const strArr = { type: "array", items: { type: "string" } };

export const conclusionToolSchema = {
  type: "object" as const,
  properties: {
    coreIssues: { ...strArr, description: "핵심 쟁점" },
    optionAnalysis: {
      type: "array",
      description: "선택지별 이점과 위험. 선택지가 없으면 논의된 방향들로 작성",
      items: {
        type: "object",
        properties: {
          option: { type: "string" },
          pros: strArr,
          risks: strArr,
        },
        required: ["option", "pros", "risks"],
      },
    },
    agreements: { ...strArr, description: "합의된 점. agreementEvidence와 일치" },
    agreementEvidence:{type:"array",description:"실제로 같은 주장을 명시적으로 지지한 서로 다른 비점술 캐릭터 2명 이상의 원문 메시지 ID. 근거 없으면 빈 배열",items:{type:"object",properties:{text:{type:"string",description:"합의 내용, 이름과 ID 제외"},messageIds:strArr,quotes:{type:"array",items:{type:"object",properties:{messageId:{type:"string"},quote:{type:"string",description:"같은 주장에 명시적으로 동의한 원문의 정확한 연속 구절"}},required:["messageId","quote"]}}},required:["text","messageIds","quotes"]}},
    disagreements: { ...strArr, description: "남은 의견 차이" },
    recommendation: { type: "string", description: "recommendedOption과 정확히 동일한 선택지 이름. 설명은 reasoning에 작성" },
    recommendedOption: {type:"string",description:"추천하는 선택지의 optionAnalysis.option과 정확히 일치하는 이름"},
    reasoning: { type: "string", description: "추천 이유 (사용자 우선순위·제약 기준)" },
    conditionsForChange: { ...strArr, description: "추천이 달라지는 조건" },
    actionItems: { ...strArr, description: "구체적인 실행 행동 1~6개, 보통 4~6개" },
    neededInfo: {
      ...strArr,
      description: "결론을 더 분명하게 하려면 사용자에게 물어볼 질문 0~3개. 잠정 결론이면 반드시 1개 이상",
    },
    tentative: { type: "boolean", description: "정보 부족으로 잠정 결론이면 true" },
  },
  required: [
    "coreIssues",
    "optionAnalysis",
    "agreements",
    "agreementEvidence",
    "disagreements",
    "recommendation",
    "recommendedOption",
    "reasoning",
    "conditionsForChange",
    "actionItems",
    "neededInfo",
    "tentative",
  ],
};

// ───────── API 입력 스키마 ─────────

const birthInfoSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "생년월일 형식이 올바르지 않습니다."),
    time: z
      .string()
      .regex(/^\d{2}:\d{2}$/)
      .nullable(),
    timeUnknown: z.boolean(),
    calendar: z.enum(["solar", "lunar"]),
  })
  .nullable();

export const createSessionSchema = z.object({
  concern: z.string().trim().min(1, "고민 내용을 입력해주세요.").max(3000),
  options: z.array(z.string().trim().min(1).max(200)).max(5).default([]),
  priorities: z.string().trim().max(500).default(""),
  constraints: z.string().trim().max(1000).default(""),
  deadline: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .default(null),
  participants: z
    .array(z.enum(PERSONA_IDS))
    .min(2, "페르소나를 두 명 이상 선택해주세요.")
    .max(7, "최대 일곱 명까지 선택할 수 있어요.")
    .refine((arr) => new Set(arr).size === arr.length, "중복된 페르소나가 있습니다."),
  turnMode: z.enum(["sequential", "random"]).default("random"),
  maxTurns: z
    .union([z.literal(7), z.literal(14), z.literal(21)])
    .default(14),
  birthInfo: birthInfoSchema.default(null),
});

export const userMessageSchema = z.object({
  content: z.string().trim().min(1, "메시지를 입력해주세요.").max(2000),
  interventionType: z.enum([
    "info",
    "rebuttal",
    "question",
    "criteria_change",
    "conclude_now",
  ]),
  targetPersonaId: z.enum(PERSONA_IDS).nullable().default(null),
});

export const reopenSchema = z.object({
  content: z.string().trim().min(1, "결론에 대한 의견을 입력해주세요.").max(2000),
});
