import { PERSONAS } from "./personas";
import type { AiMessage, ConversationMessage, DebateDelivery, PersonaId } from "./types";

/** 참조 ID는 도구 인자에서만 사용하고 사용자에게 표시할 문장에서는 제거한다. */
export function cleanReferences(text: string, messages: ConversationMessage[]): string {
  const names = new Map(messages.map(m => [m.id, m.type === "ai" ? `${PERSONAS[m.speakerId].name}의 발언` : m.type === "user" ? "네가 말한 내용" : "앞선 이야기"]));
  return text.replace(/\[?\bm\d+\b\]?/gi, id => names.get(id.replace(/[\[\]]/g, "").toLowerCase()) ?? "앞선 이야기");
}
export const normalized = (text: string) => text.normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{S}]/gu, "");
/** 긴 문장이 거의 그대로 되풀이되는 경우만 검출. 공통 용어/정당한 동의는 허용. */
export function isRepeated(text: string, messages: ConversationMessage[]): boolean {
  const a = normalized(text);
  if (a.length < 8) return false;
  const grams = (s: string) => new Set(Array.from({length: Math.max(0, s.length-3)}, (_,i) => s.slice(i,i+4)));
  const ga = grams(a);
  return messages.some(m => {
    if (m.type !== "ai") return false;
    const b=normalized(m.content);
    if (a===b) return true;
    if (a.length<25 || b.length<25) return false;
    const gb=grams(b); let same=0; for(const g of ga) if(gb.has(g)) same++;
    if(2*same/(ga.size+gb.size) > .82) return true;
    const sentences=(t:string)=>t.split(/[.!?。！？\n]+/).map(normalized).filter(x=>x.length>=25);
    return sentences(text).some(x=>sentences(m.content).some(y=>{
      const gx=grams(x),gy=grams(y);let overlap=0;for(const g of gx)if(gy.has(g))overlap++;
      return 2*overlap/(gx.size+gy.size)>.88;
    }));
  });
}
export const MOVE_LABEL: Record<DebateDelivery["move"],string> = {opening:"첫 의견",challenge:"반박",support:"동의·보완",alternative:"새로운 대안",revise:"입장 수정",question:"질문",synthesis:"쟁점 정리"};
export const MOOD_ICON: Record<DebateDelivery["mood"],string> = {calm:"≈",firm:"!",concerned:"♡",bright:"✿",curious:"?",thoughtful:"✧"};
/** 모든 참여자가 말했고 최신 사용자 개입 이후 서로 다른 두 비점술 화자가 결론을 제안한 경우에만 안내. 자동 종료하지 않는다. */
export function canSuggestConclusion(messages: ConversationMessage[], participants: PersonaId[]): boolean {
  const ai = messages.filter(m=>m.type==="ai");
  if(!participants.every(id=>ai.some(m=>m.speakerId===id))) return false;
  // 지목된 질문이 아직 해당 캐릭터의 다음 발언으로 이어지지 않았으면 수렴 안내를 보류한다.
  if (messages.some((m,i)=>m.type==="user"&&m.targetPersonaId&&participants.includes(m.targetPersonaId)&&!messages.slice(i+1).some(a=>a.type==="ai"&&a.speakerId===m.targetPersonaId))) return false;
  const boundary=messages.findLastIndex(m=>m.type==="user"||m.type==="moderator");
  const latest=messages.slice(boundary+1).filter((m): m is AiMessage=>m.type==="ai"&&m.speakerId!=="fortune_teller").slice(-2);
  return latest.length===2 && latest[0].speakerId!==latest[1].speakerId && latest.every(m=>m.delivery?.ready===true);
}
