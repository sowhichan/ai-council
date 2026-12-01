"use client";

import { useState } from "react";
import { answeredQuestion } from "@/lib/questionQuality";
import { sharedChoices } from "@/lib/conclusionConsistency";
import { PERSONAS } from "@/lib/personas";
import { Conclusion, ConversationMessage } from "@/lib/types";
import Buddy from "./Buddy";
import { stripListNumber } from "@/lib/conclusionText";

function List({ items }: { items: string[] }) {
  if (items.length === 0) return <p className="text-sm text-ink-faint">(없음)</p>;
  return (
    <ul className="concl-list">
      {items.map((t, i) => (
        <li key={i}>{t}</li>
      ))}
    </ul>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="concl-block">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

interface Props {
  c: Conclusion;
  messages?: ConversationMessage[];
  symbolic?: boolean;
  /** 몇 번째 결론인지 (1부터) */
  round: number;
  /** 가장 최근 결론이면 펼쳐서 보여주고, 이전 결론은 접어둔다 */
  latest: boolean;
  /** "더 필요한 정보" 질문을 눌렀을 때 (이어서 토론 입력창에 채우기) */
  onPickQuestion?: (q: string) => void;
  checked?:string[];onChecked?:(value:string[])=>void;
}

function TentativeTag() {
  return <span className="tag tag-warn align-middle">잠정 결론</span>;
}

function Body({ c, messages = [], symbolic, onPickQuestion, checked: stored, onChecked }: Pick<Props, "c" | "messages" | "symbolic" | "onPickQuestion" | "checked" | "onChecked">) {
  const [wide] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 761px)").matches);
  const end = messages.findIndex(m => m.type === "moderator" && m.conclusion.createdAt === c.createdAt);
  const spoken = end < 0 ? messages : messages.slice(0, end);
  const preferences = sharedChoices(spoken, c.optionAnalysis.map(option => option.option));
  const [local,setLocal]=useState<string[]>([]);const all=stored??local;const setAll=onChecked??setLocal;const key=(i:number)=>`${c.createdAt}:${i}`;const checked=c.actionItems.map((_,i)=>i).filter(i=>all.includes(key(i)));
  return (
    <>
      <div className="concl-reco">
        <p className="k">추천 방향</p>
        <p className="v">{c.recommendation}</p>
        <p className="why">{c.reasoning}</p>
        {c.conditionsForChange[0] && <p className="v131-result-peek"><b>다시 판단할 조건</b> {c.conditionsForChange[0]}</p>}
        {c.actionItems[0] && <p className="v131-result-peek"><b>첫 행동</b> {stripListNumber(c.actionItems[0])}</p>}
      </div>

      {c.neededInfo.length > 0 && (
        <section className="concl-ask">
          <h3>결론을 더 분명하게 하려면 알려주세요</h3>
          <ul className="grid gap-2">
            {c.neededInfo.map((q, i) => (
              <li key={i}>
                {answeredQuestion(q, { concern: "", constraints: "", priorities: "", messages }) ? (
                  <p className="text-sm">{q} <span className="tag tag-line">답변됨</span></p>
                ) : onPickQuestion ? (
                  <button type="button" onClick={() => onPickQuestion(q)}>
                    <span className="flex-1">{q}</span>
                    <span>답하기 →</span>
                  </button>
                ) : (
                  <p className="text-sm leading-relaxed text-ink">· {q}</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <details className="v131-result-detail" open={wide}><summary>비교와 근거</summary>
      <Section title="핵심 쟁점"><List items={c.coreIssues} /></Section>

      {c.optionAnalysis.length > 0 && (
        <section>
          <h3 className="mb-2 px-1 text-[13px] font-semibold text-[#2c2a3f]">선택지별 이점과 위험</h3>
          <div className="concl-grid">
            {c.optionAnalysis.map((o, i) => (
              <div key={i} className="concl-block">
                <p className="sheet-title mb-3 text-[17px]">{o.option}{o.option===c.recommendedOption&&<span className="v7-recommended">추천</span>}</p>
                <p className="k-pro mb-1.5">이점</p>
                <List items={o.pros} />
                <p className="k-risk mb-1.5 mt-3">위험</p>
                <List items={o.risks} />
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="concl-grid">
        <Section title="합의된 점">
          <h4>공통으로 지지한 선택</h4>
          {preferences.length ? <ul className="concl-list">{preferences.map(({ option, sources }) => (
            <li key={option}>{option}<p className="v131-evidence">{sources.map(m => `${PERSONAS[m.speakerId].name} #${m.turnIndex}`).join(" · ")}</p></li>
          ))}</ul> : <p className="caption">두 명 이상이 명시적으로 지지한 선택을 확인하지 못했어요.</p>}
          <h4>공통 근거</h4>
          {c.agreements.length ? <List items={c.agreements}/> : <p className="caption">같은 이유를 명시적으로 지지한 발언을 확인하지 못했어요.</p>}
        </Section>
        <Section title="남은 의견 차이">{c.disagreements.length?<List items={c.disagreements}/>:<p className="text-sm text-ink-faint">기록에서 명확한 의견 차이를 확인하지 못했어요.</p>}</Section>
      </div>

      <Section title="추천이 달라지는 조건"><List items={c.conditionsForChange} /></Section>
      </details>

      <Section title="당장 할 수 있는 행동">
        <div>{c.actionItems.map((t,i)=><label key={i} className="c3-check"><input type="checkbox" checked={checked.includes(i)} onChange={e=>setAll(e.target.checked?[...all,key(i)]:all.filter(n=>n!==key(i)))}/><span>{stripListNumber(t)}</span></label>)}</div>
        <div className="v5-checkbar"><i style={{width:`${c.actionItems.length?checked.length/c.actionItems.length*100:0}%`}}/></div><p className="caption">{checked.length}/{c.actionItems.length} 완료 · 보관함 저장 시 체크 상태도 함께 저장돼요.</p>
      </Section>

      <p className="caption px-1 leading-relaxed">
        {symbolic && "루나의 해석은 오락용이라 추천 근거에서 제외했어요. "}추천은 참고용이며 최종 결정은 본인에게 있어요.
      </p>
    </>
  );
}

export default function ConclusionCard({ c, messages, symbolic, round, latest, onPickQuestion, checked, onChecked }: Props) {
  const title = `${round > 1 ? `${round}차 ` : ""}${c.tentative ? "잠정 결론" : "최종 결론"}`;

  if (!latest) {
    return (
      <details className="concl-old" data-theme="moderator">
        <summary className="text-sm">
          <span className="font-semibold text-[#2c2a3f]">이전 결론{round > 1 ? ` (${round}차)` : ""}</span>
          {c.tentative && <> <TentativeTag /></>}
          <span className="mt-1 block leading-relaxed text-ink-soft">{c.recommendation}</span>
        </summary>
        <div className="mt-4 grid gap-4">
          <Body c={c} messages={messages} symbolic={symbolic} />
        </div>
      </details>
    );
  }

  return (
    <article className="concl" data-theme="moderator" aria-label={title}>
      <header className="concl-head">
        <Buddy kind="moderator" mini happy />
        <div>
          <p className="caption font-semibold">진행자 · {c.tentative ? "지금까지의 정리" : "회의 정리"}</p>
          <h2 className="conclusion-title concl-title">
            {title}
          </h2>
          {c.tentative && (
            <p className="mt-1 text-xs leading-relaxed text-[#6d5206]">{c.neededInfo.length ? "아래 질문에 답하면 결론이 더 분명해질 수 있어요." : "추천이 달라지는 조건을 확인한 뒤 결정해 보세요."}</p>
          )}
        </div>
      </header>
      <Body c={c} messages={messages} symbolic={symbolic} onPickQuestion={onPickQuestion} checked={checked} onChecked={onChecked} />
    </article>
  );
}
