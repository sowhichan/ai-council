import type { ConversationMessage, PersonaId, SessionRecord } from './types';
import {repeatedQuestion} from './questionQuality';
import { quoteIn } from './argumentLedger';
export const QUESTION_PAUSE='결정에 필요한 질문이 있어 잠시 멈췄어요. 답하거나 건너뛰어도 돼요.';
export function replyTargetFor(messages:ConversationMessage[]):PersonaId|undefined {
 const last=messages.filter(m=>m.type!=='system').at(-1);
 if(last?.type!=='ai'||last.delivery?.move!=='challenge'||!last.delivery.argument?.targetQuote)return;
 const target=messages.find(m=>m.id===last.replyToMessageId);
 if(target?.type==='ai'&&target.speakerId!==last.speakerId&&target.speakerId!=='fortune_teller'&&quoteIn(target.content,last.delivery.argument.targetQuote))return target.speakerId;
}
export function pendingCouncilQuestion(messages:ConversationMessage[]) {
 const marker=messages.at(-1),m=messages.at(-2);
 if(marker?.type!=='system'||marker.content!==QUESTION_PAUSE||m?.type!=='ai'||!m.delivery?.argument?.question)return null;
 return {id:marker.id,speakerId:m.speakerId,text:m.delivery.argument.question};
}
export function shouldAskUser(s:Pick<SessionRecord,'messages'|'completedTurns'|'maxTurns'|'participants'>):boolean {
 if(s.completedTurns>=s.maxTurns||s.completedTurns<1)return false;
 const last=s.messages.at(-1);
 if(last?.type!=='ai'||last.speakerId==='fortune_teller'||last.delivery?.move!=='question'||!last.delivery.argument?.question||!quoteIn(last.content,last.delivery.argument.question))return false;
 if(repeatedQuestion(last.delivery.argument.question,s.messages.slice(0,-1)))return false;
 const segment=s.messages.slice(s.messages.findLastIndex(m=>m.type==='system'&&m.content.startsWith('저장한 회의에서 이어가는'))+1);
 const markers=segment.filter(m=>m.type==='system'&&m.content===QUESTION_PAUSE);
 if(markers.length>=2)return false;
 const since=s.messages.slice(s.messages.findLastIndex(m=>m.type==='system'&&m.content===QUESTION_PAUSE)+1);
 if(markers.length&&since.filter(m=>m.type==='ai').length<4)return false;
 return true;
}
