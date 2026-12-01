import type { ConversationMessage, PersonaId } from './types';
export const ISSUE_IDS = ['benefit','cost','feasibility','values','alternative','decision'] as const;
export type IssueId = typeof ISSUE_IDS[number];
export const ISSUE_LABEL: Record<IssueId,string> = {benefit:'얻는 것 · 놓치는 기회',cost:'시간 · 비용 · 위험',feasibility:'실행 가능성 · 확인할 사실',values:'감정 · 관계 · 가치관',alternative:'다른 선택지 · 되돌릴 방법',decision:'판단 기준 · 다음 행동'};
const order:Record<PersonaId,IssueId[]>={critic_t:['cost','feasibility','alternative','benefit','decision','values'],analyst_t:['benefit','feasibility','alternative','cost','decision','values'],empath_f:['values','cost','feasibility','alternative','decision','benefit'],optimist_f:['benefit','values','alternative','feasibility','decision','cost'],realist_t:['alternative','feasibility','decision','cost','benefit','values'],idealist_f:['values','decision','alternative','benefit','cost','feasibility'],fortune_teller:['values','benefit','alternative','decision','feasibility','cost']};
export function issueCoverage(messages:ConversationMessage[]) {
 const counts=Object.fromEntries(ISSUE_IDS.map(id=>[id,0])) as Record<IssueId,number>;
 for(const m of messages) if(m.type==='ai'&&m.speakerId!=='fortune_teller'&&m.delivery?.issue&&ISSUE_IDS.includes(m.delivery.issue)) counts[m.delivery.issue]++;
 return counts;
}
export function pickIssue(messages:ConversationMessage[],speaker:PersonaId):IssueId {
 const counts=issueCoverage(messages); const recent=messages.filter(m=>m.type==='ai'&&m.speakerId!=='fortune_teller').slice(-2);
 return [...order[speaker]].sort((a,b)=>counts[a]-counts[b] || Number(recent.some(m=>m.type==='ai'&&m.delivery?.issue===a))-Number(recent.some(m=>m.type==='ai'&&m.delivery?.issue===b)))[0];
}
