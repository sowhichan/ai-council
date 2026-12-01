import { describe, it, expect } from "vitest";
import { pickNextSpeaker } from "../turnEngine";
import { cleanReferences, isRepeated, canSuggestConclusion } from "../debateQuality";
import type { AiMessage, PersonaId, UserMessage } from "../types";
const people: PersonaId[] = ["critic_t","empath_f","analyst_t","optimist_f","realist_t","idealist_f","fortune_teller"];
const ai = (id: PersonaId, n: number, content = "예산이 부족하면 먼저 재정 계획과 실행 기준을 구체적으로 세워야 해."): AiMessage => ({id:`m${n}`,type:"ai",speakerId:id,content,replyToMessageId:null,turnIndex:n,createdAt:n,delivery:{move:"synthesis",mood:"calm",position:"재정 계획 먼저",ready:true}});
const user: UserMessage = {id:"m9",type:"user",content:"6개월 생활비",interventionType:"info",targetPersonaId:null,createdAt:9};
describe("V6 토론 품질",()=>{
 it("랜덤 첫 바퀴는 모든 참여자가 한 번씩 말하고 최근 발언자를 제외한다",()=>{for(let n=2;n<=7;n++){for(let run=0;run<50;run++){const p=people.slice(0,n),history:PersonaId[]=[];for(let t=0;t<21;t++){const next=pickNextSpeaker({participants:p,turnMode:"random",completedTurns:t,recentAiSpeakers:history.slice(-2),allAiSpeakers:history});expect(history.slice(-Math.min(2,n-1))).not.toContain(next);history.push(next);}expect(new Set(history.slice(0,n)).size).toBe(n);const counts=p.map(id=>history.filter(x=>x===id).length);expect(Math.max(...counts)-Math.min(...counts)).toBeLessThanOrEqual(1);}}});
 it("지목 질문은 적격 후보 안에서 우선하고 순차 순서를 유지한다",()=>{const input={participants:people,completedTurns:0,recentAiSpeakers:[],allAiSpeakers:[],pendingTargets:["optimist_f" as PersonaId]};expect(pickNextSpeaker({...input,turnMode:"random"})).toBe("optimist_f");expect(pickNextSpeaker({...input,turnMode:"sequential"})).toBe("critic_t");});
 it("내부 ID 제거, 실제 반응 대상은 보존",()=>{expect(cleanReferences("m9에서 말한 조건과 [m1]을 검토하자",[user,ai("critic_t",1)])).toBe("네가 말한 내용에서 말한 조건과 팩트의 발언을 검토하자");});
 it("거의 같은 문장만 반복 검출하고 새로운 주장 허용",()=>{const m=ai("critic_t",1);expect(isRepeated(m.content+"!",[m])).toBe(true);expect(isRepeated("팀원과 이번 주에 기능 하나를 구현하고 이용자 세 명의 반응을 확인해 보자.",[m])).toBe(false);});
 it("모두 발언한 뒤 두 명의 준비 신호가 있어야 제안하며 새 개입 이후 초기화",()=>{const msgs=people.map((id,i)=>ai(id,i+1));expect(canSuggestConclusion(msgs,people)).toBe(true);expect(canSuggestConclusion(msgs.slice(0,3),people)).toBe(false);expect(canSuggestConclusion([...msgs,user],people)).toBe(false);});
});
