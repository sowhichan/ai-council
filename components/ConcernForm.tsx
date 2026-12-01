"use client";

import { useRef, useState } from "react";
import { DEFAULT_PARTICIPANTS, PERSONAS, PERSONA_LIST, PRESETS } from "@/lib/personas";
import { withParticle } from "@/lib/korean";
import { Calendar, MaxTurns, PersonaId, SessionConfig, TurnMode } from "@/lib/types";
import Buddy, { BuddyKind } from "./Buddy";
import DateSelect from "./DateSelect";
import { ArrowIcon, Brand, PersonaAvatar, StanceTag, SymbolicNotice } from "./PersonaBadge";

interface Props {
  onSubmit: (cfg: SessionConfig) => Promise<void>;
  submitting: boolean;
  error: string | null;
  mockMode: boolean | null;
  /** 첫 화면(랜딩)으로 돌아가기 */
  onExit: () => void;
}

type Step = 1 | 2 | 3 | 4;

const STEPS: { n: Step; name: string; guide: BuddyKind; title: string; sub: string; lede: string }[] = [
  { n: 1, name: "페르소나", guide: "empath_f", title: "오늘의 고민 메이트", sub: "누구와 이야기할까?", lede: "추천 조합을 고르거나 직접 선택해 봐. 최소 2명부터 최대 7명까지 함께할 수 있어." },
  { n: 2, name: "고민", guide: "moderator", title: "어떤 고민인가요?", sub: "편하게 적어주세요.", lede: "고민을 적으면 서로 다른 친구들이 의견을 나누고, 함께 해결 방향을 찾아요." },
  { n: 3, name: "상세", guide: "analyst_t", title: "조금 더 알려주시면", sub: "토론이 구체적이에요.", lede: "모두 선택 입력이에요. 선택지, 판단 기준, 제약을 알려주세요." },
  { n: 4, name: "설정", guide: "optimist_f", title: "마지막으로", sub: "회의 방식을 정해요.", lede: "발언 순서와 길이를 고르고 회의를 시작하세요. 언제든 의견을 보탤 수 있어요." },
];

const TURN_NOTE: Record<MaxTurns, string> = { 7: "가볍게", 14: "충분히", 21: "깊이 있게" };

export default function ConcernForm({ onSubmit, submitting, error, mockMode, onExit }: Props) {
  const [step, setStep] = useState<Step>(1);
  const [concern, setConcern] = useState("");
  const [options, setOptions] = useState<string[]>([]);
  const [priorities, setPriorities] = useState("");
  const [constraints, setConstraints] = useState("");
  const [deadline, setDeadline] = useState("");
  const [participants, setParticipants] = useState<PersonaId[]>(DEFAULT_PARTICIPANTS);
  const [maxTurns, setMaxTurns] = useState<MaxTurns>(14);
  const [turnMode, setTurnMode] = useState<TurnMode>("random");
  const [preset, setPreset] = useState("balance");
  function applyPreset(id: string) {
    setPreset(id); setLocalError(null);
    const item = PRESETS.find((p) => p.id === id);
    if (item) setParticipants([...item.participants]);
  }
  const [picked, setPicked] = useState<PersonaId | null>(null);
  const drag = useRef<{ id: PersonaId; x: number; y: number; dx:number; dy:number; width:number; ghost?:HTMLElement } | null>(null);
  function clearDrag() {
    drag.current?.ghost?.remove(); drag.current=null;
    document.querySelectorAll('.v2-order li').forEach(el=>el.classList.remove('drop-target','drag-source'));
  }
  function movePersona(id: PersonaId, dest: PersonaId) {
    if (id === dest) {setPicked(null);return;}
    setParticipants(prev => { const next = [...prev]; const from = next.indexOf(id), to = next.indexOf(dest); if (from < 0 || to < 0) return prev; next.splice(from, 1); next.splice(to, 0, id); return next; });
    setPreset("custom"); setPicked(null);
  }
  function pickOrder(id: PersonaId) {
    if (picked && picked !== id) movePersona(picked, id);
    else setPicked(picked === id ? null : id);
  }
  const [birthDate, setBirthDate] = useState("");
  const [birthTime, setBirthTime] = useState("");
  const [timeUnknown, setTimeUnknown] = useState(false);
  const [calendar, setCalendar] = useState<Calendar>("solar");
  const [localError, setLocalError] = useState<string | null>(null);

  const hasFT = participants.includes("fortune_teller");
  const meta = STEPS[step - 1];

  function togglePersona(id: PersonaId) {
    setPreset("custom");
    setLocalError(null);
    setParticipants((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));
  }

  /** 현재 단계에서 다음으로 넘어가도 되는지 확인한다 */
  function check(at: Step): string | null {
    if (at === 2 && !concern.trim()) return "고민 내용을 입력해주세요.";
    if (at === 1 && participants.length < 2) return "친구를 최소 두 명 선택해주세요.";
    return null;
  }

  function goto(next: Step) {
    setLocalError(null);
    setStep(next);
    window.scrollTo(0, 0);
  }

  function back() {
    if (step === 1) return onExit();
    goto((step - 1) as Step);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);
    const problem = check(step);
    if (problem) return setLocalError(problem);
    if (step < 4) return goto((step + 1) as Step);

    // 마지막 단계: 앞 단계 조건을 한 번 더 확인한 뒤 회의를 만든다
    for (const s of [1, 2] as Step[]) {
      const p = check(s);
      if (p) {
        goto(s);
        return setLocalError(p);
      }
    }
    const cleanOptions = options.map((o) => o.trim()).filter(Boolean);
    await onSubmit({
      concern: concern.trim(),
      options: cleanOptions,
      priorities: priorities.trim(),
      constraints: constraints.trim(),
      deadline: deadline || null,
      participants,
      turnMode,
      maxTurns,
      birthInfo:
        hasFT && birthDate
          ? { date: birthDate, time: timeUnknown || !birthTime ? null : birthTime, timeUnknown: timeUnknown || !birthTime, calendar }
          : null,
    });
  }

  const shownError = localError ?? (step === 4 ? error : null);

  return (
    <form
      onSubmit={handleSubmit}
      className="panel v131-setup" data-step={step}
      noValidate
      onKeyDown={(e) => {
        // 한 줄 입력에서 Enter로 단계가 넘어가 버리지 않게 한다
        if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") e.preventDefault();
      }}
    >
      <div className="topbar">
        <Brand mockMode={mockMode} onClick={onExit} />
        <ol className="steps" aria-label="입력 단계">
          {STEPS.map((s) => {
            const done = s.n < step;
            return (
              <li key={s.n}>
                <button
                  type="button"
                  className={done ? "is-done" : ""}
                  aria-current={s.n === step ? "step" : undefined}
                  disabled={!done}
                  onClick={() => goto(s.n)}
                  aria-label={done ? `${s.n}단계로 돌아가기 · ${s.name}` : `${s.n}단계 ${s.name}`}
                >
                  <i>{s.n}</i>
                  <span>{s.name}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="step" key={step}>
        <section className="hero">
          <div>
            <p className="v131-step-label">{step}/{STEPS.length}단계 · {meta.name}</p>
            <h1 className="display display-sm">
              {meta.title}
              <span>{meta.sub}</span>
            </h1>
            <p className="lede">{meta.lede}</p>
          </div>
          <div className="hero-side">
            <Buddy kind={meta.guide} gaze className="guide" />
          </div>
        </section>

        {/* ── 2. 고민 ── */}
        {step === 2 && (
          <div className="cols">
            <section className="sheet">
              <label htmlFor="concern" className="label">
                고민 내용 <span className="text-[#c4427a]">*</span>
              </label>
              <textarea
                id="concern"
                value={concern}
                onChange={(e) => setConcern(e.target.value)}
                rows={8}
                maxLength={3000}
                placeholder="예) 지금 회사를 계속 다닐지, 대학원 진학을 할지 고민이에요."
                className="field field-lg mt-3"
                required
              />
              <p className="caption mt-2 text-right tabular-nums">{concern.length} / 3000</p>
            </section>
            <details className="sheet sheet-themed v131-writing-tips" data-theme="moderator">
              <summary className="sheet-title">이렇게 적으면 좋아요</summary>
              <ul className="tips">
                <li><i>1</i>지금 어떤 상황인지</li>
                <li><i>2</i>무엇과 무엇 사이에서 망설이는지</li>
                <li><i>3</i>결정을 어렵게 만드는 이유</li>
              </ul>
              <p className="hint mt-4">직접 저장한 회의만 이 브라우저에 보관돼요. 저장하지 않은 대화는 새로고침하면 사라질 수 있어요.</p>
            </details>
          </div>
        )}

        {/* ── 3. 선택 입력 ── */}
        {step === 3 && (
          <div className="cols cols-even">
            <section className="sheet space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="label">
                  비교할 선택지 <small>({options.length}/5)</small>
                </span>
                <button type="button" onClick={() => setOptions((o) => [...o, ""])} disabled={options.length >= 5} className="btn btn-sm addbtn">
                  + 추가
                </button>
              </div>
              <p className="hint">최대 5개까지 비교할 수 있어요. 길게 적기보다 짧고 분명하게 적으면 좋아요.</p>
              {options.length === 0 && <p className="hint">비교하고 싶은 선택지가 있다면 추가해 주세요. 없어도 괜찮아요.</p>}
              {options.map((o, i) => (
                <div key={i} className="optionrow">
                  <span className="optionindex" aria-hidden>{i + 1}</span>
                  <input
                    value={o}
                    onChange={(e) => setOptions((arr) => arr.map((x, j) => (j === i ? e.target.value : x)))}
                    placeholder={`선택지 ${i + 1}`}
                    maxLength={200}
                    className="field"
                    aria-label={`선택지 ${i + 1}`}
                  />
                  <button
                    type="button"
                    onClick={() => setOptions((arr) => arr.filter((_, j) => j !== i))}
                    className="btn shrink-0 optionremove"
                    aria-label={`선택지 ${i + 1} 삭제`}
                  >
                    삭제
                  </button>
                </div>
              ))}
            </section>
            <section className="sheet space-y-5">
              <div className="space-y-2">
                <label htmlFor="priorities" className="label">가장 중요한 판단 기준</label>
                <input id="priorities" value={priorities} onChange={(e) => setPriorities(e.target.value)} maxLength={500} placeholder="예) 장기적인 커리어 성장" className="field" />
              </div>
              <div className="space-y-2">
                <label htmlFor="constraints" className="label">현실적인 제약</label>
                <input id="constraints" value={constraints} onChange={(e) => setConstraints(e.target.value)} maxLength={1000} placeholder="예) 모아둔 돈이 6개월치 생활비 정도" className="field" />
              </div>
              <DateSelect id="deadline" label="결정 기한" value={deadline} onChange={setDeadline} range="future" years={3} />
            </section>
          </div>
        )}

        {/* ── 1. 페르소나 ── */}
        {step === 1 && (
          <fieldset>
            <div className="preset-grid" aria-label="추천 조합">
              {[...PRESETS, { id: "custom", name: "커스텀", description: "나만의 조합", participants: [] }].map((p) => (
                <button key={p.id} type="button" aria-pressed={preset === p.id} className={`preset-choice ${preset === p.id ? "is-on" : ""}`} onClick={() => applyPreset(p.id)}>
                  <b>{p.name}</b><small>{p.description}</small>{p.participants.length > 0 && <span className="v131-preset-mates" aria-label={p.participants.map(id => PERSONAS[id].name).join(", ")}>{p.participants.map(id => <PersonaAvatar id={id} key={id}/>)}</span>}<span>{p.id === "custom" ? "최소 2명" : p.participants.length + "명"}</span>
                </button>
              ))}
            </div>
            <div className="meta">
              <legend className="contents">
                <p>참여 페르소나 ({participants.length}/7)</p>
              </legend>
              <div className="flex gap-3">
                <button type="button" className="link" onClick={() => { applyPreset("all"); }}>전체 선택</button>
                <button type="button" className="link" onClick={() => { setPreset("custom"); setParticipants([]); }}>전체 해제</button>
              </div>
            </div>
            <div className="picks">
              {PERSONA_LIST.map((p) => {
                const on = participants.includes(p.id);
                return (
                  <label key={p.id} className={`pick bz ${on ? "is-on" : ""}`} data-theme={p.id}>
                    <input type="checkbox" checked={on} onChange={() => togglePersona(p.id)} className="sr-only" />
                    <span className="check" aria-hidden>
                      <svg width="12" height="10" viewBox="0 0 12 10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1.5 5.2 4.6 8.2 10.5 1.8" />
                      </svg>
                    </span>
                    <Buddy kind={p.id} gaze happy={on} neutral={!on} />
                    <span className="tags">
                      <StanceTag stance={p.stance} />
                      {p.isFortuneTeller && <SymbolicNotice />}
                    </span>
                    <h3>{p.name}</h3>
                    <b className="persona-role">{p.role}</b>
                    <p>{p.description}</p>
                    <p className="persona-quote">“{p.catchphrase}”</p>
                  </label>
                );
              })}
            </div>
            <p className="hint mt-4" aria-live="polite">{participants.length < 2 ? "최소 2명의 친구를 선택해야 회의를 열 수 있어요." : `${participants.length}명의 고민 메이트가 준비됐어요!`}</p>
          </fieldset>
        )}

        {/* ── 4. 토론 설정 ── */}
        {step === 4 && (
          <div className="cols cols-even">
            <div className="grid gap-[18px]">
              <fieldset className="sheet">
                <legend className="label float-left mb-3 w-full">발언 순서</legend>
                <div className="seg seg-2 clear-both">
                  <label className={turnMode === "random" ? "is-on" : ""}><input type="radio" name="turnMode" className="sr-only" checked={turnMode === "random"} onChange={() => {setTurnMode("random");setPicked(null);}} /><b>대화 흐름에 따라</b>의견과 반박을 따라가요</label>
                  <label className={turnMode === "sequential" ? "is-on" : ""}><input type="radio" name="turnMode" className="sr-only" checked={turnMode === "sequential"} onChange={() => {setTurnMode("sequential");setPicked(null);}} /><b>정해진 순서</b>직접 순서를 정해요</label>
                </div>
                {turnMode === "sequential" && <>
                  <p className="hint mt-3">친구 카드를 잡고 원하는 위치에 놓아주세요. 또는 카드를 한 번 누르고 옮길 위치를 누르세요.</p>
                  <ol className="speaker-order v2-order">{participants.map((id, i) => <li key={id} data-order-id={id}>
                    <button type="button" className={`order-card ${picked === id ? "picked" : ""}`} aria-pressed={picked === id} aria-label={`${i+1}번 ${PERSONAS[id].name}, 순서 이동`} onPointerDown={e=>{if(e.button!==0)return;const r=e.currentTarget.getBoundingClientRect();drag.current={id,x:e.clientX,y:e.clientY,dx:e.clientX-r.left,dy:e.clientY-r.top,width:r.width};e.currentTarget.setPointerCapture(e.pointerId);}} onPointerMove={e=>{const d=drag.current;if(!d)return;document.querySelectorAll('.v2-order li').forEach(el=>el.classList.remove('drop-target'));if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<=6&&!d.ghost)return;if(!d.ghost){const ghost=e.currentTarget.cloneNode(true) as HTMLElement;ghost.classList.add('v5-drag-ghost');ghost.setAttribute('aria-hidden','true');ghost.tabIndex=-1;ghost.style.width=d.width+'px';e.currentTarget.closest('li')?.classList.add('drag-source');document.body.append(ghost);d.ghost=ghost;}d.ghost.style.left=(e.clientX-d.dx)+'px';d.ghost.style.top=(e.clientY-d.dy)+'px';document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-order-id]')?.classList.add('drop-target');}} onPointerCancel={clearDrag} onLostPointerCapture={clearDrag} onPointerUp={e=>{const d=drag.current;if(!d)return;const moved=!!d.ghost||Math.hypot(e.clientX-d.x,e.clientY-d.y)>6;const dest=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-order-id]')?.dataset.orderId as PersonaId|undefined;clearDrag();if(moved){if(dest)movePersona(id,dest);}else pickOrder(id);}} onClick={e=>{if(e.detail===0)pickOrder(id);}}>
                      <span className="order-num">{i+1}</span><PersonaAvatar id={id} className="order-avatar"/><span className="order-name"><b>{PERSONAS[id].name}</b><small>{PERSONAS[id].role}</small></span><span className="grip" aria-hidden>⠿</span>
                    </button></li>)}</ol>
                  <div className="v5-order-tools"><button type="button" className="btn btn-sm" onClick={()=>{setParticipants(old=>{const next=[...old];for(let i=next.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[next[i],next[j]]=[next[j],next[i]];}return next;});setPreset('custom');setPicked(null);}}>⤨ 순서 섞기</button><button type="button" className="btn btn-sm" disabled={!picked} onClick={()=>setPicked(null)}>선택 해제</button></div>
                  <p className="hint" aria-live="polite">{picked ? `${withParticle(PERSONAS[picked].name, "object")} 놓을 위치를 선택하세요.` : "위에서 아래 순서로 돌아가며 이야기해요."}</p>
                </>}
                <p className="hint mt-3">대화 흐름에 따라 진행하면 먼저 모두에게 발언 기회를 주고, 이후에는 반박에 대한 답변과 토론 맥락을 우선해요. 발언 수는 달라질 수 있어요. 정해진 순서에서는 지정한 차례를 유지해요.</p>
              </fieldset>
              <fieldset className="sheet">
                <legend className="label float-left mb-3 w-full">회의 길이</legend>
                <div className="seg seg-3 clear-both">
                  {([7, 14, 21] as MaxTurns[]).map((n) => (
                    <label key={n} className={maxTurns === n ? "is-on" : ""}>
                      <input type="radio" name="maxTurns" className="sr-only" checked={maxTurns === n} onChange={() => setMaxTurns(n)} />
                      <b>{TURN_NOTE[n]}</b>
                      AI 발언 최대 {n}회
                    </label>
                  ))}
                </div>
                <p className="hint mt-3">모든 친구의 발언을 합쳐 최대 {maxTurns}번 대화해요. 한 사람당 {maxTurns}번이 아니에요. 언제든 일찍 결론을 요청하거나 회의를 연장할 수 있어요.</p>
              </fieldset>

              {hasFT && (
                <fieldset className="sheet sheet-themed space-y-4" data-theme="fortune_teller">
                  <legend className="float-left flex w-full items-center gap-3">
                    <PersonaAvatar id="fortune_teller" className="w-11 shrink-0" />
                    <span className="sheet-title">점술가용 출생 정보 <small className="text-xs font-normal text-ink-soft">(선택)</small></span>
                  </legend>
                  <p className="hint clear-both text-[#3f3c58]">
                    오락적·상징적 해석에만 쓰이며 실제 사주 계산은 하지 않아요. 입력하지 않아도 토론을 시작할 수 있어요.
                    다른 페르소나와 결론 생성에는 전달되지 않아요.
                  </p>
                  <DateSelect key={calendar} id="bdate" label="생년월일" value={birthDate} onChange={setBirthDate} range="past" years={100} lunar={calendar === "lunar"} />
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label htmlFor="btime" className="label">출생 시간</label>
                      <input id="btime" type="time" value={birthTime} disabled={timeUnknown} onChange={(e) => setBirthTime(e.target.value)} className="field" />
                      <label className="flex cursor-pointer items-center gap-1.5 text-xs text-ink-soft">
                        <input type="checkbox" checked={timeUnknown} onChange={(e) => setTimeUnknown(e.target.checked)} className="accent-[#1f4fe0]" /> 모름
                      </label>
                    </div>
                    <div className="space-y-2">
                      <span className="label">양력 / 음력</span>
                      <div className="seg seg-2 seg-compact">
                        {(["solar", "lunar"] as Calendar[]).map((c) => (
                          <label key={c} className={calendar === c ? "is-on" : ""}>
                            <input type="radio" name="calendar" className="sr-only" checked={calendar === c} onChange={() => {
                              setCalendar(c);
                              // 음력은 30일까지만 있으므로 31일이 선택돼 있었다면 비운다
                              if (c === "lunar" && birthDate.endsWith("-31")) setBirthDate("");
                            }} />
                            {c === "solar" ? "양력" : "음력"}
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>
                </fieldset>
              )}
            </div>

            <aside className="sheet sheet-white space-y-4">
              <h2 className="sheet-title">이렇게 회의를 열어요</h2>
              <p className="v131-setup-summary">{participants.length}명 · 최대 {maxTurns}회 · {turnMode === "random" ? "대화 흐름에 따라" : "정해진 순서"}</p>
              <div>
                <p className="label">고민</p>
                <p className="mt-1.5 line-clamp-4 whitespace-pre-wrap text-sm leading-relaxed text-ink-soft">{concern.trim() || "(아직 적지 않았어요)"}</p>
              </div>
              <div>
                <p className="label">
                  참여 페르소나 <small>{participants.length}명</small>
                </p>
                <ul className="roster mt-2">
                  {participants.map((id) => (
                    <li key={id} data-theme={id}>
                      <PersonaAvatar id={id} />
                      {PERSONAS[id].name}
                    </li>
                  ))}
                </ul>
              </div>
              <p className="hint">
                {turnMode === "random" ? "토론 맥락과 반박 대상을 고려해 발언자를 정해요." : "지정한 순서대로 반복 발언해요."} 토론 중에는 추가 정보·반박·질문으로 언제든 끼어들 수 있어요.
              </p>
            </aside>
          </div>
        )}

        {shownError && (
          <p role="alert" className="note note-error mt-6">{shownError}</p>
        )}

        <div className="navrow">
          <button type="button" className="btn" onClick={back}>
            ← {step === 1 ? "처음으로" : "이전"}
          </button>
          <span className="caption v131-nav-count" aria-live="polite">{step === 1 ? `${participants.length}명 선택` : `${step} / ${STEPS.length}`}</span>
          {step === 3 && !options.some(option => option.trim()) && !priorities.trim() && !constraints.trim() && !deadline && <button type="button" className="btn v131-skip" onClick={() => { setStep(4); window.scrollTo(0, 0); }}>건너뛰기</button>}
          <button type="submit" className="cta" disabled={submitting || (step === 1 && participants.length < 2)}>
            {step < 4 ? "다음" : submitting ? "회의실 준비 중…" : "회의실 입장하기"}
            <ArrowIcon />
          </button>
        </div>
      </div>
    </form>
  );
}
