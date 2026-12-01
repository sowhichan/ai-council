import type { Conclusion, ConversationMessage } from './types';
import { sharedChoices } from './conclusionConsistency';
import { PERSONAS } from './personas';
export const stripListNumber=(t:string)=>t.replace(/^(?:\s*\d+[.)]\s*)+/u, "").trim()||t;
export function conclusionText(c: Conclusion, messages: ConversationMessage[] = []): string {
  const end = messages.findIndex(m => m.type === "moderator" && m.conclusion.createdAt === c.createdAt);
  const choices = sharedChoices(end < 0 ? messages : messages.slice(0, end), c.optionAnalysis.map(o => o.option));
  const common = choices.map(({ option, sources }) => `${option} (${sources.map(m => `${PERSONAS[m.speakerId].name} #${m.turnIndex}`).join(" · ")})`);
  const list=(name:string,items:string[])=>`${name}\n${items.length?items.map((t,i)=>`${i+1}. ${stripListNumber(t)}`).join('\n'):'(없음)'}`;
  return [c.tentative?'[잠정 결론]':'[회의 결론]',`추천 방향: ${c.recommendation}`,`추천 이유: ${c.reasoning}`,list('핵심 쟁점',c.coreIssues),'선택지 비교\n'+c.optionAnalysis.map(o=>`■ ${o.option}${o.option===c.recommendedOption?' (추천)':''}\n${list('장점',o.pros)}\n${list('위험',o.risks)}`).join('\n\n'),list('공통으로 지지한 선택', common),list('공통 근거',c.agreements.length?c.agreements:['공통으로 지지한 근거를 충분히 확인하지 못함']),list('남은 의견 차이',c.disagreements.length?c.disagreements:['명확한 의견 차이를 기록에서 확인하지 못함']),list('추천이 달라지는 조건',c.conditionsForChange),list('실행 체크리스트',c.actionItems),list('추가 확인할 정보',c.neededInfo)].join('\n\n');
}
