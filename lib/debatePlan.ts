import type { ConversationMessage, PersonaId } from './types';
export type DebatePhase = 'opening' | 'debate' | 'alternatives' | 'synthesis';
export const PHASE_LABEL: Record<DebatePhase,string> = {opening:'초기 입장',debate:'상호 논쟁',alternatives:'대안 검증',synthesis:'쟁점 정리'};
const critics: PersonaId[] = ['critic_t','empath_f'];
const advocates: PersonaId[] = ['analyst_t','optimist_f'];
const mediators: PersonaId[] = ['realist_t','idealist_f'];
export function opposing(a: PersonaId,b: PersonaId) {return (critics.includes(a)&&advocates.includes(b))||(advocates.includes(a)&&critics.includes(b));}
export function debatePhase(completed:number,max:number,participants:number):DebatePhase {
  if(completed < participants) return 'opening';
  const remaining=max-completed;
  if(remaining<=Math.min(2,Math.max(1,Math.floor((max-participants)/3)))) return 'synthesis';
  if(remaining<=Math.max(3,Math.ceil((max-participants)/2))) return 'alternatives';
  return 'debate';
}
export function latestIntervention(messages:ConversationMessage[]) {
  const index=messages.findLastIndex(m=>m.type==='user');
  if(index<0) return null;
  const message=messages[index];
  if(message.type!=='user') return null;
  const responses=messages.slice(index+1).flatMap(m=>m.type==='ai'?[m.speakerId]:[]);
  return {message,responses};
}
export function contextualWeight(id:PersonaId,phase:DebatePhase,last:PersonaId|undefined,afterUser:PersonaId[]|undefined):number {
  if(afterUser && afterUser.length<2) {
    if(id==='fortune_teller') return 0.05;
    if(afterUser.length===1 && opposing(id,afterUser[0])) return 12;
    if(critics.includes(id)||advocates.includes(id)) return 8;
    return 1;
  }
  if(phase==='synthesis') return mediators.includes(id)?12:id==='fortune_teller'?0.15:1;
  if(phase==='alternatives') return id==='analyst_t'||id==='realist_t'?7:id==='fortune_teller'?0.3:1;
  if(last && opposing(id,last)) return 9;
  return 1;
}
export function reactionTarget(messages:ConversationMessage[],speaker:PersonaId,phase:DebatePhase) {
  const recent=latestIntervention(messages);
  const pending=messages.findLastIndex(m=>m.type==='user'&&m.targetPersonaId===speaker);
  const own=messages.findLastIndex(m=>m.type==='ai'&&m.speakerId===speaker);
  if(pending>own) return messages[pending];
  if(recent && recent.responses.length<2) return recent.message;
  const last=messages.findLast(m=>m.type==='ai');
  if(last?.type==='ai' && last.delivery?.move==='challenge' && last.delivery.argument?.targetQuote && messages.some(m=>m.type==='ai'&&m.id===last.replyToMessageId&&m.speakerId===speaker)) return last;
  const ai=messages.filter(m=>m.type==='ai'&&m.speakerId!==speaker&&m.speakerId!=='fortune_teller');
  if(phase==='opening'||phase==='debate') return ai.findLast(m=>m.type==='ai'&&opposing(speaker,m.speakerId))??ai.at(-1);
  return ai.at(-1);
}
export const ROLE_TASK:Record<PersonaId,string>={
 critic_t:'가장 위험한 선택의 허점을 공격해. 손실·비용·검증되지 않은 전제에 집중하고, 조건이 충족되지 않으면 어떤 선택을 반대하는지 명시해. 해결책을 모두가 말한 작은 실험으로 돌리지 마.',
 empath_f:'관계와 정서적 비용을 대변해. 상대가 무시한 관계의 경계나 실제 갈등 상황을 짚어. 사용자 감정을 단정하지 말고 안정과 보호가 필요한 조건을 밝혀.',
 analyst_t:'기회비용과 실현 가능한 이익으로 도전의 가치를 변호해. 비판가가 과대평가한 위험이나 놓친 이득을 구체적으로 짚고 실행 전략을 제시해. 무조건 안전한 선택으로 물러서지 마.',
 optimist_f:'사용자의 자율성과 원하는 삶을 적극 대변해. 도전하지 않을 때의 후회나 잃을 기회를 짚고, 위험만 고려하는 주장에 이의를 제기해. 막연한 응원은 금지.',
 realist_t:'실제로 충돌하는 기준 두 개를 비교해 선택의 경계 조건 또는 제3안을 제안해. 앞선 제3안이 있다면 새 검증 기준을 붙여. 논쟁이 없으면 억지 합의나 차이를 만들지 마.',
 idealist_f:'안정·자율·관계 등 서로 충돌하는 가치에서 사용자가 직접 선택할 수 있는 기준이나 대화 방식을 제시해. 정서적 위험을 나열하는 코코와 달리 가치의 조율에 집중해.',
 fortune_teller:'오락적 관점 한 가지를 짧게 던져. 비유는 최대 한 번, 별자리·수정구슬·그림자 같은 상투어와 미래 예언은 금지. 다른 친구처럼 위험 분석이나 실행계획을 반복하지 마.'
};
