"use client";
import {useEffect,useState} from 'react';
import {readHistory,renameHistory,deleteHistory,downloadLog,updateHistoryChecks,type HistoryEntry} from '@/lib/history';
import { roundSize } from '@/lib/turnEngine';
import {actionKey} from '@/lib/archiveSnapshot';
export default function HistoryPanel({full=false,onArchive,onContinue}:{full?:boolean;onArchive?:()=>void;onContinue?:(e:HistoryEntry,feedback:string)=>Promise<string|null>}){
 const [entries,setEntries]=useState<HistoryEntry[]>([]),[selected,setSelected]=useState<string|null>(null),[error,setError]=useState('');
 const [expanded,setExpanded]=useState(true),[query,setQuery]=useState(''),[category,setCategory]=useState(''),[continuing,setContinuing]=useState<string|null>(null),[feedback,setFeedback]=useState('');const [busy,setBusy]=useState(false);
 useEffect(()=>{try{setEntries(readHistory(window.localStorage));}catch{setError('브라우저 저장소를 사용할 수 없어요.');}},[]);
 const visible=full?entries.filter(e=>(!category||(e.category??'기타')===category)&&`${e.title} ${e.log}`.toLowerCase().includes(query.toLowerCase())):entries.slice(0,3);
 function remove(id?:string){if(!window.confirm(id?'이 기록을 삭제할까요?':'저장된 모든 회의 기록을 삭제할까요?'))return;try{setEntries(deleteHistory(localStorage,id));if(!id||id===selected)setSelected(null);setError('');}catch{setError('삭제하지 못했어요.');}}
 function rename(e:HistoryEntry){const title=window.prompt('회의 기록 제목',e.title);if(!title?.trim())return;try{setEntries(renameHistory(localStorage,e.id,title));setError('');}catch{setError('제목을 수정하지 못했어요.');}}
 async function resume(e:HistoryEntry){if(busy||!onContinue)return;setBusy(true);setError('');try{const err=await onContinue(e,feedback.trim());if(err)setError(err);}finally{setBusy(false);}}
 return <section className={`v11-history v12-history ${full?'v13-full-archive':''}`} aria-label="지난 회의 기록">
  <div className="v11-history-head"><div><h2>✧ {full?'나의 회의 보관함':'지난 회의 기록'}</h2><p>직접 저장한 기록 · {entries.length}/30개</p></div><div className="v12-history-head-actions">{!full&&<button className="btn btn-sm" onClick={()=>setExpanded(x=>!x)} aria-expanded={expanded}>{expanded?'접기 ↑':'펼치기 ↓'}</button>}{full&&entries.length>0&&<button className="btn btn-sm" onClick={()=>remove()}>전체 삭제</button>}{!full&&<button className="btn btn-sm" onClick={onArchive}>보관함 열기 →</button>}</div></div>
  {error&&<p role="alert" className="note note-error">{error}</p>}
  {expanded&&<><p className="caption v12-history-privacy">이 브라우저에만 저장돼요. 다른 기기와 동기화되지 않아요. 공용 기기에서는 저장에 주의해 주세요.</p>
  {full&&<div className="v13-search"><input className="field" value={query} onChange={e=>setQuery(e.target.value)} placeholder="제목 또는 회의 내용 검색" aria-label="회의 검색"/><select className="field" aria-label="고민 유형" value={category} onChange={e=>setCategory(e.target.value)}><option value="">모든 유형</option>{[...new Set(entries.map(e=>e.category??'기타'))].map(c=><option key={c}>{c}</option>)}</select></div>}
  {!visible.length&&<p className="v11-empty">{entries.length?'검색 결과가 없어요.':'아직 저장한 회의가 없어요.'}</p>}
  {visible.map(e=>{const last=e.snapshot?.messages.findLast(m=>m.type==='moderator');const c=last?.type==='moderator'?last.conclusion:null;return <article className="v11-history-item" key={e.id}>
   <button type="button" className="v11-history-title" title={e.title} onClick={()=>setSelected(old=>old===e.id?null:e.id)} aria-expanded={selected===e.id}><b>{e.title}</b><small>{new Date(e.updatedAt).toLocaleString('ko-KR')} · {e.category??'기타'} · {e.participants}명 · {e.turns}회 · {e.completed?'결론 완료':'중간 기록'}{e.mockMode?' · MOCK':''}{e.parentId?' · 이어진 회의':''}</small></button>
   {c&&<p className="v13-archive-reco">지난 결론 · {c.recommendation}</p>}
   <div className="v11-history-actions"><button className="c3-tool" onClick={()=>setSelected(old=>old===e.id?null:e.id)}>{selected===e.id?'닫기':'다시 보기'}</button>{e.snapshot&&onContinue&&<button className="c3-send" disabled={busy} onClick={()=>{setContinuing(old=>old===e.id?null:e.id);setFeedback('');}}>회의 이어하기</button>}<details className="v131-archive-more"><summary className="c3-tool">더보기</summary><div><button className="c3-tool" onClick={()=>rename(e)}>제목 수정</button><button className="c3-tool" onClick={()=>downloadLog(e.log)}>TXT</button><button className="c3-tool" onClick={()=>remove(e.id)}>삭제</button></div></details></div>
   {!e.snapshot&&full&&<p className="caption">이전 버전의 TXT 기록은 열람만 가능해요. 지원되는 버전에서 새로 저장하면 이어하기를 지원해요.</p>}
   {continuing===e.id&&<div className="v13-continuation"><label htmlFor="archive-feedback">지난 회의 이후 달라진 점 (선택)</label><p className="caption">지난 {e.turns}회 발언을 불러와 {roundSize(e.participants)}회 더 진행해요.</p><textarea id="archive-feedback" className="field" rows={3} maxLength={1800} value={feedback} onChange={ev=>setFeedback(ev.target.value)} placeholder="예: 부모님과 다시 이야기했어."/><button className="c3-send" disabled={busy} onClick={()=>void resume(e)}>{busy?'불러오는 중…':'새 회의로 이어가기'}</button><p className="caption">이전 기록과 결론은 그대로 보존돼요.</p></div>}
   {selected===e.id&&<>{c&&e.snapshot&&<div className="v13-archive-checks"><b>지난 실행 체크리스트</b>{c.actionItems.map((t,i)=>{const k=actionKey(c.createdAt,i);return <label className="c3-check" key={k}><input type="checkbox" checked={e.snapshot!.checked.includes(k)} onChange={ev=>{try{const checked=ev.target.checked?[...e.snapshot!.checked,k]:e.snapshot!.checked.filter(x=>x!==k);setEntries(updateHistoryChecks(localStorage,e.id,checked));}catch{setError('체크 상태를 저장하지 못했어요.');}}}/><span>{t}</span></label>})}</div>}<details className="v131-archive-log"><summary>전체 회의 기록</summary><div className="v11-history-log">{e.log}</div></details></>}
  </article>;})}</>}
 </section>;
}
