import type { ArchiveSnapshot } from './archiveSnapshot';
/** Opt-in browser archive. No credentials, birthInfo, or active server session are persisted. */
export const HISTORY_KEY='ai-council-history-v1';
export interface HistoryEntry {id:string;title:string;createdAt:number;updatedAt:number;participants:number;turns:number;completed:boolean;mockMode:boolean;log:string;snapshot?:ArchiveSnapshot;category?:string;parentId?:string}
export type HistoryStorage=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
export function readHistory(storage:HistoryStorage):HistoryEntry[] {
 try {const parsed:unknown=JSON.parse(storage.getItem(HISTORY_KEY)??'[]');if(!Array.isArray(parsed))return [];
 return parsed.filter((v):v is HistoryEntry=>!!v&&typeof v.id==='string'&&typeof v.title==='string'&&typeof v.log==='string'&&Number.isFinite(v.updatedAt)&&Number.isFinite(v.createdAt)&&typeof v.participants==='number'&&typeof v.turns==='number'&&typeof v.completed==='boolean'&&typeof v.mockMode==='boolean').slice(0,30);
 } catch {return [];}
}
export function saveHistory(storage:HistoryStorage,entry:HistoryEntry) {
 const all=readHistory(storage),old=all.find(x=>x.id===entry.id);
 const next=[{...entry,title:old?.title??entry.title,createdAt:old?.createdAt??entry.createdAt},...all.filter(x=>x.id!==entry.id)];
 if(next.length>30)throw new Error('기록은 최대 30개까지 저장할 수 있어요. 기존 기록을 삭제하거나 TXT로 내려받아 주세요.');
 storage.setItem(HISTORY_KEY,JSON.stringify(next));return next;
}
export function renameHistory(storage:HistoryStorage,id:string,title:string){const next=readHistory(storage).map(e=>e.id===id?{...e,title:title.trim().slice(0,100)||e.title}:e);storage.setItem(HISTORY_KEY,JSON.stringify(next));return next;}
export function deleteHistory(storage:HistoryStorage,id?:string){if(!id){storage.removeItem(HISTORY_KEY);return [];}const next=readHistory(storage).filter(e=>e.id!==id);storage.setItem(HISTORY_KEY,JSON.stringify(next));return next;}
export function downloadLog(log:string){const url=URL.createObjectURL(new Blob(['\ufeff',log],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='ai-council-회의기록.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}

/** Short default title without a model call. The complete concern remains in the log. */
export function historyTitle(concern:string,options:string[]=[]):string {
 const joined=options.length>=2?options.slice(0,2).join(' vs '):concern.trim().replace(/\s+/g,' ');
 const sentence=joined.split(/(?<=[.!?。！？])\s/)[0]||joined;
 if(sentence.length<=56)return sentence;
 const cut=sentence.slice(0,55),space=cut.lastIndexOf(' ');
 return (space>32?cut.slice(0,space):cut)+'…';
}

export function updateHistoryChecks(storage:HistoryStorage,id:string,checked:string[]){const next=readHistory(storage).map(e=>e.id===id&&e.snapshot?{...e,snapshot:{...e.snapshot,checked}}:e);storage.setItem(HISTORY_KEY,JSON.stringify(next));return next;}
