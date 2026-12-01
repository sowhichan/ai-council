import { describe, expect, it } from "vitest";
import { sharedChoices, recommendationReason } from "../conclusionConsistency";
import { openQuestions, repeatedQuestion } from "../questionQuality";
import { withParticle } from "../korean";
import type { AiMessage, ConversationMessage, PersonaId } from "../types";

function turn(speakerId: PersonaId, turnIndex: number, option: string, positionKind: "favor" | "conditional" = "favor"): AiMessage {
  return {
    id: `m${turnIndex}`, type: "ai", speakerId, turnIndex, createdAt: 0, replyToMessageId: null,
    content: `${option} 쪽부터 해 보자.`,
    delivery: {
      mood: "calm", move: "opening", position: option, ready: false,
      argument: { positionKind, option, claim: "실행 방법을 비교하자", targetQuote: "", alternative: "", question: "" },
    },
  };
}

describe("V13.1 Korean UI and evidence", () => {
  it("inflects all seven display names", () => {
    const names = ["팩트", "코코", "로직", "모모", "밸런", "온유", "루나"];
    expect(names.map(name => withParticle(name, "subject"))).toEqual(["팩트가", "코코가", "로직이", "모모가", "밸런이", "온유가", "루나가"]);
    expect(withParticle("밸런", "with")).toBe("밸런과");
  });

  it("uses current explicit preferences and retains source turn numbers", () => {
    const messages = [turn("critic_t", 1, "다회용 컵 대여"), turn("optimist_f", 2, "개인 컵 할인"),
      turn("optimist_f", 3, "다회용 컵 대여"), turn("realist_t", 4, "다회용 컵 대여", "conditional"),
      turn("fortune_teller", 5, "다회용 컵 대여")];
    const output = sharedChoices(messages, ["다회용 컵 대여를 먼저 시험", "개인 컵 할인"]);
    expect(output).toHaveLength(1);
    expect(output[0].sources.map(m => m.turnIndex)).toEqual([1, 3]);
    expect(recommendationReason("관리 부담을 먼저 확인해요. 모두 대여에 합의했습니다.", "대안 비교")).toBe("관리 부담을 먼저 확인해요.");
  });

  it("filters paraphrased factual questions while keeping unanswered topics", () => {
    const messages: ConversationMessage[] = [{...turn("critic_t", 1, "다회용 컵 대여"), content: "팀 예산은 어느 정도인가요?"}];
    expect(repeatedQuestion("책정 예산 한도는 얼마야?", messages)).toBe(true);
    expect(openQuestions(["예산 규모는 어느 정도예요?", "축제 기간과 대여 가능한 컵 수량은 어떻게 되나요?", "행사 기간은 며칠이에요?"], {
      concern: "교내 행사를 준비해요.",
      constraints: "첫날 100개만 대여할 수 있어요. 예산은 10만원이에요.",
      priorities: "",
      messages,
    })).toEqual(["축제는 며칠 동안 열리나요?"]);
  });
});
