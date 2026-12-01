"use client";
import { useEffect, useRef, useState } from 'react';
import Buddy from './Buddy';

export default function ConclusionLoading({stage,notice,onRefresh}:{stage:"draft"|"review"|null;notice:string|null;onRefresh:()=>void}) {
 const dialog=useRef<HTMLDialogElement>(null);
 const [elapsed,setElapsed]=useState(0);
 useEffect(()=>{const el=dialog.current;el?.showModal();const start=Date.now();const timer=setInterval(()=>setElapsed(Math.floor((Date.now()-start)/1000)),500);return()=>{clearInterval(timer);el?.close();};},[]);
 return <dialog ref={dialog} className="v10-loading" aria-labelledby="v10-loading-title" onCancel={e=>e.preventDefault()}>
   <div className="v10-loading-inner">
    <Buddy kind="moderator" happy talking/>
    <div className="v10-loading-kicker">LITTLE COUNCIL · RESULT</div>
    <h2 id="v10-loading-title">친구들의 결론을 만들고 있어요</h2>
    <p role="status" aria-live="polite">{stage==='review'?'추가 검토 · 결론 검토 중':stage==='draft'?'토론 내용 정리 중':'진행 중인 발언을 마무리하고 있어요'}</p>
    <div className="v10-loading-track" role="progressbar" aria-label="결론 생성 중"><i/></div>
    <ol className="v10-loading-steps"><li data-active={stage==='draft'} data-complete={stage==='review'}>1. 의견 모으고 초안 작성</li><li data-active={stage==='review'}>2. 필요할 때만 추가 검토</li></ol>
    <small>경과 시간 {elapsed}초 · 완료 시간은 AI 응답에 따라 달라져요.</small>
    {elapsed>=30&&<small>AI 응답이나 추가 검토에 시간이 걸릴 수 있어요. 창을 닫거나 새로고침하지 않아도 됩니다.</small>}
    {notice&&<p className="v10-loading-notice">{notice}</p>}
    {elapsed>=15&&<button type="button" className="c3-tool" onClick={onRefresh}>진행 상태 확인</button>}
   </div>
 </dialog>;
}
