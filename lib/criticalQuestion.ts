import type { SessionRecord, PersonaId } from './types';
import {repeatedQuestion} from './questionQuality';
import { decisionProfile } from './decisionProfile';
/** Local prompt hint, no extra API request and no invented answer. */
export function earlyCriticalQuestion(s:SessionRecord,speaker:PersonaId):string|null {
 if(speaker==='fortune_teller'||s.completedTurns<1||s.completedTurns>4||s.messages.some(m=>m.type==='system'&&m.content.includes('결정에 필요한 질문이 있어'))||s.messages.some(m=>m.type==='user'))return null;
 const text=[s.concern,...s.options,s.constraints,s.priorities].join(' ');
 const kind=decisionProfile(s).kind;
 const fresh=(q:string)=>repeatedQuestion(q,s.messages)?null:q;
 if(kind==='employment'&&/연봉|급여|월급/.test(text)&&!/\d[\d,.\s]*(?:만원|만 원|원|억|%)/.test(text))return fresh('두 회사의 실제 연봉이나 월 실수령액은 각각 얼마야?');
 if(kind==='relationship'&&/친구|연락|약속|서운/.test(text)&&!/이미.{0,15}(?:말했|얘기했|이야기했)|(?:말했|얘기했|이야기했).{0,15}(?:적|는데)|처음.{0,8}(?:말|대화)/.test(text))return fresh('전에 친구에게 서운하다고 직접 말해 본 적 있어?');
 if(kind==='education'&&/휴학/.test(text)&&!/한 학기.{0,18}(?:가능|불가)|학교.{0,15}(?:확인했|규정상)/.test(text))return fresh('학교에서 한 학기만 휴학하고 복학하는 것도 가능해?');
 return null;
}
