import type { SessionConfig, SessionPublicView, ConversationMessage } from './types';
export interface ArchiveSnapshot {config:SessionConfig;messages:ConversationMessage[];mockMode:boolean;checked:string[];parentId?:string}
export function makeSnapshot(s:SessionPublicView,checked:string[]=[],parentId?:string):ArchiveSnapshot {
 return {config:{concern:s.concern,options:s.options,priorities:s.priorities,constraints:s.constraints,deadline:s.deadline,participants:s.participants,turnMode:s.turnMode,maxTurns:s.maxTurns<=7?7:s.maxTurns<=14?14:21,birthInfo:null},messages:s.messages, mockMode:s.mockMode,checked,parentId};
}
export function actionKey(createdAt:number,index:number){return `${createdAt}:${index}`;}
export function checkedContext(snapshot:ArchiveSnapshot):string {
 const last=snapshot.messages.findLast(m=>m.type==='moderator');
 if(last?.type!=='moderator')return '';
 const done=last.conclusion.actionItems.filter((_,i)=>snapshot.checked.includes(actionKey(last.conclusion.createdAt,i)));
 return done.length?'사용자가 완료로 표시한 이전 실행 항목: '+done.join(' / '):'';
}
