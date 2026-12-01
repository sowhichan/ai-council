import type { ConclusionOutput } from './schema';
import { normalized } from './debateQuality';
import { argumentMessages, proceduralAlternative } from './argumentLedger';
import type { ConversationMessage } from './types';

/** Recommendation is one decision, not two independently generated UI strings. */
export function decisionProblem(c:ConclusionOutput):string|null {
 const selected=c.recommendedOption;
 if(!selected||c.optionAnalysis.filter(o=>o.option===selected).length!==1)return '추천한 실제 선택지가 선택지 비교에 정확히 한 번 포함되어야 해.';
 if(proceduralAlternative(selected))return '준비·조건 협상·질문 같은 절차를 최종 선택으로 추천하지 말고 실제 선택을 추천해.';
 if(normalized(c.recommendation)!==normalized(selected))return 'recommendation과 recommendedOption을 같은 실제 선택지 이름으로 작성해. 특히 서로 다른 기간이나 선택을 섞지 말고 추천한 선택지의 장단점을 별도로 분석해.';
 return null;
}
/** Never silently choose a different option if the model cannot repair a contradiction. */
export function finalizeDecision(c:ConclusionOutput):ConclusionOutput {
 const problem=decisionProblem(c);
 if(problem)return {...c,recommendedOption:undefined,recommendation:'추천 보류 — 선택지와 근거를 다시 확인해 주세요.',reasoning:'추천 방향과 선택지 비교가 일치하지 않아 특정 선택지를 추천하지 않았어요. 아래 비교는 참고용이며, 추가 정보를 확인한 뒤 결론을 다시 요청해 주세요.',tentative:true,conditionsForChange:['선택지와 필요한 조건을 확인한 뒤 다시 판단할 수 있어요.'],actionItems:['각 선택지의 실제 조건과 가장 중요한 판단 기준을 확인해 보세요.'],neededInfo:c.neededInfo.length?c.neededInfo:['어떤 선택지와 조건을 다시 비교하면 좋을까요?']};
 return {...c,recommendation:c.recommendedOption!};
}

/** Latest explicit preferences are evidence of a shared choice, not a shared rationale. */
export function sharedChoices(messages: ConversationMessage[], options: string[]) {
  const speech = argumentMessages(messages);
  const latest = [...new Map(speech.filter(m => m.delivery?.argument).map(m => [m.speakerId, m])).values()];
  const groups = new Map<string, typeof latest>();
  for (const m of latest) {
    const note = m.delivery?.argument;
    if (note?.positionKind !== "favor" || !note.option) continue;
    const key = normalized(note.option);
    const exact = options.find(option => normalized(option) === key);
    const similar = options.filter(option => {
      const candidate = normalized(option);
      return Math.min(candidate.length, key.length) >= 5 && (candidate.includes(key) || key.includes(candidate));
    });
    const option = exact ?? (similar.length === 1 ? similar[0] : undefined);
    if (!option || !normalized(m.content).includes(key) && !normalized(m.content).includes(normalized(option))) continue;
    groups.set(option, [...(groups.get(option) ?? []), m]);
  }
  return [...groups].filter(([, sources]) => sources.length >= 2).map(([option, sources]) => ({ option, sources }));
}

/** Group agreement claims live in their evidence-backed section. */
export function recommendationReason(reasoning: string, fallback: string): string {
  const sentences = reasoning.match(/[^.!?。！？]+(?:[.!?。！？](?!\d)|$)/g) ?? [reasoning];
  return sentences.filter(s => !/합의|의견이\s*모였|(?:모두|전원|만장일치).{0,32}(?:지지|동의|선호)|공통으로.{0,22}(?:지지|동의)/.test(s)).join("").trim() || fallback;
}
