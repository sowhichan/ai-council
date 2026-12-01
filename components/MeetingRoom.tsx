"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { api, ApiResult } from "@/lib/clientApi";
import { canSuggestConclusion, MOVE_LABEL, MOOD_ICON } from "@/lib/debateQuality";
import { currentPositions, discoveredAlternatives, recentQuestions, POSITION_LABEL } from "@/lib/argumentLedger";
import { conclusionText } from "@/lib/conclusionText";
import { ISSUE_IDS, issueCoverage } from "@/lib/issueFocus";
import { debatePhase, PHASE_LABEL } from "@/lib/debatePlan";
import { withParticle } from "@/lib/korean";
import { PERSONAS } from "@/lib/personas";
import { MAX_EXTENSIONS, roundSize } from "@/lib/turnEngine";
import { ConversationMessage, PersonaId, SessionPublicView, UserInterventionType } from "@/lib/types";
import ConclusionCard from "./ConclusionCard";
import ConclusionLoading from "./ConclusionLoading";
import { decisionProfile } from "@/lib/decisionProfile";
import Buddy from "./Buddy";
import { historyTitle, saveHistory, downloadLog } from "@/lib/history";
import {makeSnapshot} from "@/lib/archiveSnapshot";
import { pendingCouncilQuestion } from "@/lib/conversationFlow";
import { Brand, PersonaAvatar, PersonaLabel, SymbolicNotice } from "./PersonaBadge";

const EMOTES: Record<PersonaId,string> = {critic_t:"!",empath_f:"♡",analyst_t:"↗",optimist_f:"✿",realist_t:"≈",idealist_f:"♥",fortune_teller:"✧"};
function PlayerIcon({kind}:{kind:"play"|"pause"|"skip"}) {
  return <svg viewBox="0 0 24 24" aria-hidden="true">{kind==="pause"?<><rect x="7" y="5" width="3.5" height="14" rx="1.5" fill="currentColor"/><rect x="13.5" y="5" width="3.5" height="14" rx="1.5" fill="currentColor"/></>:kind==="play"?<path d="M8 5.5 19 12 8 18.5Z" fill="currentColor" stroke="currentColor" strokeLinejoin="round"/>:<><path d="M5 6 15 12 5 18Z" fill="currentColor"/><path d="M18 6v12" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"/></>}</svg>;
}
function sparkle(e:React.MouseEvent) {
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("paused") || (e.target as Element).closest(".c3-motion-off"))return;
  const button=(e.target as Element).closest("button");if(!button||button.disabled)return;
  const r=button.getBoundingClientRect(),x=e.detail?e.clientX:r.x+r.width/2,y=e.detail?e.clientY:r.y+r.height/2;
  for(let i=0;i<5;i++){const particle=document.createElement("span");particle.className="c3-particle";particle.textContent=i%2?"·":"✦";particle.style.cssText=`left:${x}px;top:${y}px;--dx:${Math.cos(i*1.26)*35}px;--dy:${Math.sin(i*1.26)*35}px`;document.body.append(particle);setTimeout(()=>particle.remove(),650);}
}
const INTERVENTIONS: { value: UserInterventionType; label: string; placeholder: string }[] = [
  { value: "info", label: "추가 정보", placeholder: "토론에 반영할 정보를 알려주세요" },
  { value: "rebuttal", label: "반박", placeholder: "어떤 주장에 어떻게 반박하고 싶나요?" },
  { value: "question", label: "질문", placeholder: "페르소나에게 묻고 싶은 것을 적어주세요" },
  { value: "criteria_change", label: "기준 변경", placeholder: "새 판단 기준을 적어주세요" },
  { value: "conclude_now", label: "즉시 결론", placeholder: "(선택) 결론 전에 덧붙일 말" },
];

const INTERVENTION_LABEL = {
  ...Object.fromEntries(INTERVENTIONS.map((i) => [i.value, i.label])),
  conclusion_feedback: "결론에 대한 의견",
} as Record<UserInterventionType, string>;

const FIRST_WAIT_MS = 3000;
const readingMs = (text: string) => Math.min(18000, Math.max(6500, 2500 + text.length * 65));
const POLL_MS = 600;

interface Props {
  initial: SessionPublicView;
  onNew: () => void;
  onHome: () => void;
  onReplay: () => Promise<string|null>;
  parentId?:string;initialChecks?:string[];onChat:(persona:PersonaId,context:string,view:SessionPublicView,checked:string[])=>void;
}

export default function MeetingRoom({ initial, onNew, onHome, onReplay,parentId,initialChecks=[],onChat }: Props) {
  const [session, setSession] = useState<SessionPublicView>(initial);
  const [starting,setStarting]=useState(false);
  const [questionAnswer,setQuestionAnswer]=useState("");
  const [questionBusy,setQuestionBusy]=useState(false);
  const questionPanel=useRef<HTMLDialogElement>(null);
  const [checked,setChecked]=useState<string[]>(initialChecks);
  const [turnError, setTurnError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [remaining, setRemaining] = useState(FIRST_WAIT_MS);
  const [totalWait, setTotalWait] = useState(FIRST_WAIT_MS);
  const [localHold, setLocalHold] = useState(false);
  const holdRef = useRef(false);
  const waitRef = useRef(FIRST_WAIT_MS);
  const pausePending = useRef(false);
  const setWait = useCallback((ms: number) => {waitRef.current=ms;setRemaining(ms);setTotalWait(Math.max(1,ms));}, []);

  const [kind, setKind] = useState<UserInterventionType>("info");
  const [target, setTarget] = useState<PersonaId | "">("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [concluding, setConcluding] = useState(false);
  const concludeLock = useRef(false);
  const [feedback, setFeedback] = useState("");
  const [reopening, setReopening] = useState(false);
  const [answerPrompt, setAnswerPrompt] = useState("");
  const [feedbackPrompt, setFeedbackPrompt] = useState("");
  const [wide] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 761px)").matches);
  const [composeOpen, setComposeOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const feedbackDialog = useRef<HTMLDialogElement>(null);
  const composeDialog = useRef<HTMLDialogElement>(null);
  const sendLock = useRef(false);
  const reopenLock = useRef(false);
  const feedbackRef = useRef<HTMLTextAreaElement>(null);

  const sessionRef = useRef(session);
  const turnInFlight = useRef(false);
  const epoch = useRef(0); // 사용자 개입마다 증가 → 이전 요청의 오류 표시를 무시
  const threadRef = useRef<HTMLOListElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const [autoScroll,setAutoScroll]=useState(true);
  const [filter,setFilter]=useState<PersonaId|""|"user">("");
  const [replaying,setReplaying]=useState(false);
  const [likes,setLikes]=useState<string[]>([]);
  const [motion,setMotion]=useState(() => typeof document === "undefined" || !document.documentElement.classList.contains("paused"));
  const [toast,setToast]=useState("");
  useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(""),1800);return ()=>clearTimeout(t);},[toast]);
  function ask(id: PersonaId | "" = "", question = "") {
    setKind(id ? "question" : "info");
    setTarget(id);
    if (question && question !== answerPrompt) setText("");
    setAnswerPrompt(question);
    void holdForInput();
    if (window.matchMedia("(max-width: 760px)").matches) {
      setComposeOpen(true);
    } else {
      requestAnimationFrame(() => composerRef.current?.focus());
    }
  }
  function answerQuestion(question: string) { ask("", question); }
  useEffect(() => {
    const dialog = composeDialog.current;
    if (!composeOpen || !dialog) return;
    dialog.showModal();
    composerRef.current?.focus();
    return () => { if (dialog.open) dialog.close(); };
  }, [composeOpen]);
  useEffect(() => {
    const dialog = feedbackDialog.current;
    if (!feedbackOpen || !dialog) return;
    dialog.showModal();
    feedbackRef.current?.focus();
    return () => { if (dialog.open) dialog.close(); };
  }, [feedbackOpen]);
  function logText(){const lines=["AI Council · "+(session.mockMode?"MOCK 체험 기록":"회의 기록"),"고민: "+session.concern,...session.messages.map(m=>m.type==="ai"?`${PERSONAS[m.speakerId].name}: ${m.content}${m.delivery?` [${MOVE_LABEL[m.delivery.move]} · 입장: ${m.delivery.position}${m.delivery.issue?` · 쟁점: ${profile.criteria[m.delivery.issue]}${m.delivery.issueDetail?` (${m.delivery.issueDetail})`:""}`:""}]`:""}${m.delivery?.argument?`\n  ${m.delivery.argument.repeated?"반복 의심 주장":"주장"}: ${m.delivery.argument.claim}${m.delivery.argument.option?` · ${POSITION_LABEL[m.delivery.argument.positionKind]}: ${m.delivery.argument.option}`:""}${m.delivery.argument.targetQuote?` · 반응한 구절: ${m.delivery.argument.targetQuote}`:""}${m.delivery.argument.alternative?` · 새 대안: ${m.delivery.argument.alternative}`:""}${m.delivery.argument.question?` · 핵심 질문: ${m.delivery.argument.question}`:""}`:""}${likes.includes(m.id)?" [공감]":""}`:m.type==="moderator"?conclusionText(m.conclusion, session.messages):`${m.type==="user"?"나":"시스템"}: ${m.content}`)];return lines.join("\n\n");}
  function saveLog(){downloadLog(logText());setToast("TXT 파일을 내려받았어요.");}
  function saveArchive(){if(session.busy||concluding){setNotice("AI 응답이 끝난 뒤 저장해 주세요.");return;}try{const now=Date.now();saveHistory(localStorage,{id:session.id,title:historyTitle(session.concern,session.options),createdAt:now,updatedAt:now,participants:session.participants.length,turns:session.completedTurns,completed:session.status==='completed',mockMode:session.mockMode,log:logText(),snapshot:makeSnapshot(session,checked,parentId),category:profile.label,parentId});setToast("이 브라우저의 보관함에 저장했어요.");}catch(e){setNotice(e instanceof Error?e.message:"브라우저에 저장하지 못했어요. TXT 저장을 이용해 주세요.");}}

  async function copySummary(){
    const lines = [
      session.mockMode?"[MOCK 예시 결론]":"[회의 결론]",
      session.conclusion ? conclusionText(session.conclusion, session.messages) : "결론 없음",
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setToast("결론 요약을 복사했어요.");
    } catch {
      setToast("복사 권한을 확인해 주세요.");
    }
  }

  /** 응답 순서가 뒤바뀌어도 더 오래된 상태로 덮어쓰지 않는다. */
  const applyView = useCallback((v?: SessionPublicView) => {
    if (!v) return;
    if (v.revision >= sessionRef.current.revision) {
      sessionRef.current = v;
      setSession(v);
    }
  }, []);

  const profile=decisionProfile(session);
  const handle = useCallback(
    (r: ApiResult) => {
      applyView(r.session);
      return r;
    },
    [applyView]
  );

  async function beginMeeting(){if(starting||sessionRef.current.status!=="idle")return;setStarting(true);setNotice(null);try{const r=handle(await api.resume(session.id));if(!r.ok||r.session?.status!=="running"){setNotice(r.error??"회의 시작 실패");return;}holdRef.current=false;setLocalHold(false);setWait(0);}finally{setStarting(false);}}
  async function respondToCouncil(skip:boolean){const q=pendingCouncilQuestion(sessionRef.current.messages);if(!q||questionBusy||(!skip&&!questionAnswer.trim()))return;setQuestionBusy(true);setNotice(null);try{if(!skip){const r=handle(await api.message(session.id,{content:`Q. ${q.text}\nA. ${questionAnswer.trim()}`,interventionType:"info",targetPersonaId:null}));if(!r.ok){setNotice(r.error??"답변을 보내지 못했어요.");return;}setQuestionAnswer("");}const resumed=handle(await api.resume(session.id));if(!resumed.ok||resumed.session?.status!=="running"){setNotice(resumed.error??"회의를 재개하지 못했어요. 계속하기 버튼을 눌러 주세요.");return;}setQuestionAnswer("");holdRef.current=false;setLocalHold(false);setWait(0);}finally{setQuestionBusy(false);}}
  // 읽기 타이머는 API 응답이 도착한 뒤에만 동작하며, 생성 시간은 예측하지 않는다.
  useEffect(() => {
    if (session.status !== "running" || localHold || turnError || turnInFlight.current || session.completedTurns >= session.maxTurns) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      if (!holdRef.current && !turnInFlight.current) {
        waitRef.current = Math.max(0, waitRef.current - (now-last)*speed);
        setRemaining(waitRef.current);
      }
      last=now;
      if (waitRef.current > 0 || holdRef.current || turnInFlight.current || sessionRef.current.status !== "running") return;
      clearInterval(timer);
      void (async()=>{
        turnInFlight.current = true;
        const myEpoch = epoch.current;
        const before = sessionRef.current.completedTurns;
        const poll = setInterval(async () => handle(await api.get(sessionRef.current.id)), POLL_MS);
        try {
          const r = await api.turn(sessionRef.current.id);
          handle(r);
          const view=sessionRef.current;
          if (view.completedTurns > before) {
            const msg=[...view.messages].reverse().find(m=>m.type==="ai");
            setWait(readingMs(msg?.content ?? ""));
          } else setWait(FIRST_WAIT_MS);
          if (!r.ok && myEpoch === epoch.current) {
            if (r.status === 502 || r.status === 0) setTurnError(r.error ?? "발언 생성에 실패했습니다.");
            else if (r.status === 404) setTurnError(r.error ?? "세션을 찾을 수 없습니다.");
          }
          if (r.outcome === "discarded" && myEpoch === epoch.current) setNotice("이전 발언 요청은 새 정보 반영을 위해 취소되었어요.");
        } finally {clearInterval(poll);turnInFlight.current=false;setTick(t=>t+1);}
      })();
    },100);
    return ()=>clearInterval(timer);
  }, [session.status, session.completedTurns, session.maxTurns, localHold, turnError, tick, speed, handle, setWait]);

  function skipWait() {waitRef.current=0;setRemaining(0);}
  async function holdForInput() {
    if(sessionRef.current.status!=="running" || holdRef.current || pausePending.current) return;
    holdRef.current=true;setLocalHold(true);pausePending.current=true;
    try {const r=handle(await api.pause(sessionRef.current.id));if(!r.ok)setNotice(r.error??"일시정지 요청 실패. 자동 진행은 로컬에서 멈췄어요.");}
    finally {pausePending.current=false;}
  }

  useEffect(() => {
    if(autoScroll && threadRef.current) threadRef.current.scrollTop=threadRef.current.scrollHeight;
  }, [session.messages.length, session.conclusion,autoScroll,filter]);

  async function sendIntervention(e: React.FormEvent) {
    e.preventDefault();
    if (sendLock.current || (answerPrompt && !text.trim())) return;
    const draft = text.trim() || (kind === "conclude_now" ? "지금까지의 토론으로 결론을 내주세요." : "");
    if (!draft) return;
    const content = answerPrompt ? `Q. ${answerPrompt}\nA. ${draft}` : draft;
    sendLock.current = true;
    holdRef.current=true;setLocalHold(true);
    epoch.current += 1;
    setSending(true);
    setNotice(null);
    setTurnError(null);
    const r = handle(
      await api.message(session.id, {
        content,
        interventionType: kind,
        targetPersonaId: (kind === "question" || kind === "rebuttal") && target ? target : null,
      })
    );
    sendLock.current = false;
    setSending(false);
    if (!r.ok) return setNotice(r.error ?? "메시지를 보내지 못했습니다.");
    setAnswerPrompt("");
    setComposeOpen(false);
    setText("");setToast("친구들에게 의견을 전달했어요 ♡");setAutoScroll(true);
    if (kind === "conclude_now") {
      await conclude();
    } else {
      setNotice("메시지를 반영했어요. 토론은 일시정지되었고, '계속하기'를 누르면 이어집니다.");
    }
  }

  async function conclude() {
    if(concludeLock.current || sessionRef.current.status==="concluding" || sessionRef.current.status==="completed") return;
    concludeLock.current=true;
    holdRef.current=true;setLocalHold(true);
    epoch.current += 1;
    setConcluding(true);
    setNotice(null);
    let poll: ReturnType<typeof setInterval>|undefined;
    try {
      await api.pause(session.id).then(handle);
      // A paused turn may still be awaiting the remote model. Do not overlap requests.
      for (let i=0;i<200 && (turnInFlight.current || sessionRef.current.busy);i++) {
        await new Promise(r=>setTimeout(r,250));
        if(i%4===3)handle(await api.get(session.id));
      }
      if(turnInFlight.current || sessionRef.current.busy) {setNotice("앞선 발언이 아직 끝나지 않았어요. 잠시 후 결론 요청을 다시 눌러주세요.");return;}
      poll=setInterval(async()=>handle(await api.get(session.id)),POLL_MS);
      const r=handle(await api.conclude(session.id));
      if(!r.ok) {setNotice(r.error??"결론 생성에 실패했습니다.");handle(await api.get(session.id));}
    } finally {if(poll)clearInterval(poll);concludeLock.current=false;setConcluding(false);}
  }
  // Recover the server state if a response connection was interrupted mid-conclusion.
  useEffect(()=>{
    if(session.status!=="concluding"||concluding)return;
    const timer=setInterval(async()=>handle(await api.get(session.id)),POLL_MS*2);
    return()=>clearInterval(timer);
  },[session.status,session.id,concluding,handle]);

  async function togglePause() {
    if(pausePending.current)return;
    epoch.current += 1; setNotice(null);
    if (sessionRef.current.status === "running" && !holdRef.current) await holdForInput();
    else {
      setTurnError(null);pausePending.current=true;
      try { const r=sessionRef.current.status==="paused"?handle(await api.resume(session.id)):null;
        if(r && !r.ok){setNotice(r.error??"재개 실패");return;}
        holdRef.current=false;setLocalHold(false);if(waitRef.current===0)setWait(FIRST_WAIT_MS);
      } finally {pausePending.current=false;}
    }
  }

  /** 최대 발언 수 도달 후 "한 바퀴 더 토론하기" */
  async function extend() {
    epoch.current += 1;
    setNotice(null);
    setTurnError(null);
    const r = handle(await api.extend(session.id));
    if (!r.ok) setNotice(r.error ?? "토론을 연장하지 못했습니다.");
    else {holdRef.current=false;setLocalHold(false);setWait(FIRST_WAIT_MS);}
  }

  /** 결론에 의견을 남기고 이어서 토론하기 */
  async function reopen(e: React.FormEvent) {
    e.preventDefault();
    if (!feedback.trim() || reopenLock.current) return;
    const content = feedbackPrompt ? `Q. ${feedbackPrompt}\nA. ${feedback.trim()}` : feedback.trim();
    reopenLock.current = true;
    epoch.current += 1;
    setReopening(true);
    setNotice(null);
    setTurnError(null);
    const r = handle(await api.reopen(session.id, content));
    reopenLock.current = false;
    setReopening(false);
    if (!r.ok) return setNotice(r.error ?? "이어서 토론하지 못했습니다.");
    setFeedback("");
    setFeedbackPrompt("");
    setFeedbackOpen(false);
    holdRef.current=false;setLocalHold(false);setWait(FIRST_WAIT_MS);
  }

  /** 결론의 "더 필요한 정보" 질문을 눌러 답변 입력을 시작한다 */
  function pickQuestion(q = "") {
    if (q && q !== feedbackPrompt) setFeedback("");
    setFeedbackPrompt(q);
    if (window.matchMedia("(max-width: 760px)").matches) {
      setFeedbackOpen(true);
      return;
    }
    requestAnimationFrame(() => {
      const el = feedbackRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
      el.scrollIntoView({ block: "center" });
    });
  }

  async function exitHome(){if(!window.confirm("메인으로 돌아갈까요? 저장하지 않은 회의 기록은 사라져요."))return;await api.remove(session.id);onHome();}
  async function replay(){if(replaying||!window.confirm("같은 고민과 설정으로 새 회의를 시작할까요? 저장하지 않은 대화 기록은 사라져요."))return;setReplaying(true);const error=await onReplay();if(error){setNotice(error);setReplaying(false);}else await api.remove(session.id);}
  async function startNew() {
    if (!window.confirm("새 고민을 시작할까요? 저장하지 않은 회의 기록은 사라져요.")) return;
    epoch.current += 1;
    await api.remove(session.id);
    onNew();
  }

  const { status } = session;
  const done = status === "completed";
  const idle=status==="idle";
  const councilQuestion=status==="paused"?pendingCouncilQuestion(session.messages):null;
  const questionId=councilQuestion?.id;
  useEffect(()=>{const dialog=questionPanel.current;if(questionId&&dialog&&!dialog.open)dialog.showModal();return()=>{if(dialog?.open)dialog.close();};},[questionId]);
  useEffect(()=>{if(done)window.scrollTo({top:0,behavior:"auto"});},[done]);
  const isConcluding = status === "concluding" || concluding;
  const atMax = !done && !isConcluding && session.completedTurns >= session.maxTurns && !session.busy;
  const canExtend = session.extensions < MAX_EXTENSIONS;
  const nextRound = roundSize(session.participants.length);
  const moderatorIds = session.messages.filter((m) => m.type === "moderator").map((m) => m.id);
  const latestModeratorId = session.conclusion ? moderatorIds[moderatorIds.length - 1] : null;
  const generating = session.busy || turnInFlight.current;
  const lastAI = [...session.messages].reverse().find(m=>m.type==="ai");
  const speaker = session.busy && session.currentSpeakerId ? session.currentSpeakerId : (!done && !isConcluding && remaining > 0 ? lastAI?.speakerId ?? null : null);
  const suggestConclusion = ISSUE_IDS.every(id=>issueCoverage(session.messages)[id]>0) && !done && !atMax && !isConcluding && !generating && canSuggestConclusion(session.messages, session.participants);
  const waiting = !done && !atMax && !isConcluding && !generating && !turnError && (status === "running" || status === "paused");
  const pausedNow = idle || localHold || status === "paused";
  const seconds = Math.ceil(remaining / speed / 1000);

  const statusText =
    atMax ? "회의 길이 도달" :
    status === "running" ? (generating ? "답변 생성 중" : pausedNow ? "일시정지" : "읽는 시간") :
    status === "paused" ? (councilQuestion?"답변 기다리는 중":"일시정지") :
    status === "concluding" ? "결론 정리 중" :
    status === "completed" ? "회의 종료" :
    status === "error" ? "오류" : "대기";
  const progress = Math.round((session.completedTurns / session.maxTurns) * 100);

  const feedbackForm = (
              <form onSubmit={reopen} className="grid gap-2">
                <label htmlFor="feedback" className="label">
                  결론이 아쉽다면? 의견을 남기고 이어서 토론하기
                  <small>(+{nextRound}회)</small>
                </label>
                {feedbackPrompt && <div className="v131-answer-prompt"><p>{feedbackPrompt}</p><button type="button" className="btn btn-sm" onClick={() => setFeedbackPrompt("")}>질문 선택 해제</button></div>}
                <div className="sendrow">
                  <textarea
                    id="feedback"
                    ref={feedbackRef}
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    rows={feedback.includes("\n") ? 3 : 1}
                    maxLength={2000}
                    placeholder={feedbackPrompt ? "질문에 대한 답을 적어 주세요" : "예) 비용 문제를 더 따져봤으면 해요"}
                    className="field"
                  />
                  <button
                    type="submit"
                    disabled={replaying || reopening || !feedback.trim()}
                    className="cta cta-sm cta-plain shrink-0"
                    style={{ height: "auto", minHeight: 46 }}
                  >
                    이어서 토론
                  </button>
                </div>
              </form>
  );
  const interventionForm = (
    <form onSubmit={sendIntervention} className="dock-inner">
            <div className="c3-compose-head"><b>{answerPrompt ? "질문에 답하기" : kind === "question" && target ? `${PERSONAS[target].name}에게 질문` : "나도 한마디"}</b><span>입력하면 자동으로 일시정지</span></div>
            {answerPrompt && <div className="v131-answer-prompt"><p>{answerPrompt}</p><button type="button" className="btn btn-sm" onClick={() => setAnswerPrompt("")}>질문 선택 해제</button></div>}
            <div className="kinds" role="radiogroup" aria-label="개입 종류">
              {INTERVENTIONS.map((i) => (
                <button
                  type="button"
                  key={i.value}
                  role="radio"
                  aria-checked={kind === i.value}
                  onClick={() => {setKind(i.value);setAnswerPrompt("");void holdForInput();}}
                >
                  {i.label}
                </button>
              ))}
            </div>
            {(kind === "question" || kind === "rebuttal") && (
              <select value={target} onChange={(e) => setTarget(e.target.value as PersonaId | "")} className="field" aria-label="대상 페르소나" onFocus={holdForInput}>
                <option value="">{kind === "question" ? "모두에게 질문" : "대상 지정 안 함"}</option>
                {session.participants.map((id) => (
                  <option key={id} value={id}>{PERSONAS[id].name} ({PERSONAS[id].role})</option>
                ))}
              </select>
            )}
            <div className="sendrow">
              <textarea
                ref={composerRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={1}
                maxLength={2000}
                placeholder={answerPrompt ? "질문에 대한 답을 적어 주세요" : INTERVENTIONS.find((i) => i.value === kind)!.placeholder}
                className="field"
                aria-label="토론에 개입하기"
                onFocus={holdForInput}
                disabled={isConcluding}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                    e.preventDefault();
                    (e.currentTarget.form as HTMLFormElement).requestSubmit();
                  }
                }}
              />
              <button type="submit" disabled={sending || isConcluding || (!text.trim() && (kind !== "conclude_now" || !!answerPrompt))} className="c3-send shrink-0" style={{ height: "auto", minHeight: 46 }}>
                보내기
              </button>
            </div>

      <p className="caption">전달 후 계속하기를 누르면 토론을 이어가요.</p>
      {composeOpen && notice && <p role="alert" className="note">{notice}</p>}
    </form>
  );

  return (
    <div className={`panel panel-room c3-room ${motion?"":"c3-motion-off"}`} onClickCapture={sparkle}>
      {/* 상단 헤더 */}
      <header className="room-head">
        <div className="topbar">
          <Brand mockMode={session.mockMode} />
          <button onClick={exitHome} disabled={replaying||concluding} className="btn btn-sm ml-auto">메인</button><button onClick={startNew} disabled={replaying||concluding} className="btn btn-sm">새 고민 시작</button>
        </div>
      </header>
      <div className="c3-heading"><div><h1>우리만의 고민 회의실<span style={{color:"#a18acb"}}>.</span></h1><p>{session.mockMode?"예시 문장 기반 체험 · MOCK 모드":"친구들과 함께 답을 찾아가는 중"}</p></div><div className="flex flex-wrap items-center gap-2"><button type="button" className="c3-tool" aria-pressed={!motion} onClick={() => { document.documentElement.classList.toggle("paused", motion); setMotion(!motion); }}>{motion?"모션 끄기":"모션 켜기"}</button><span className="c3-live" data-running={status==="running"&&!pausedNow&&!atMax}>{statusText}</span></div></div>
      {!idle && !done && !isConcluding && <section className="pace-panel c3-player v10-player" aria-label="회의 속도">
          <div className="pace-top"><span className="pace-label">{idle?"회의 시작 전 · 배속을 설정해 주세요":councilQuestion?"친구가 답변을 기다리고 있어요":atMax?"회의를 더 이어갈까요?":generating?"AI 답변 생성 중 · 시간은 달라질 수 있어요":pausedNow?"일시정지 · 읽는 시간 보존":lastAI?`${lastAI.speakerId ? PERSONAS[lastAI.speakerId].name : "친구"}의 발언 읽는 시간` : "첫 발언까지"}</span><span className="pace-time">{waiting?`${seconds}초`:generating?"···":"—"}</span></div>
          {waiting && <div className={`hp-meter ${seconds<=2?"low":""}`} role="progressbar" aria-label="다음 발언까지 남은 시간" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(100*remaining/totalWait)}>{Array.from({length:12},(_,i)=><span key={i}><i style={{width:`${Math.min(100,Math.max(0,remaining/totalWait*1200-i*100))}%`}}/></span>)}</div>}
          <div className="pace-controls v10-player-controls"><button type="button" className="c3-roundbtn c3-play" aria-label={pausedNow?"계속하기":"일시정지"} title={pausedNow?"계속하기":"일시정지"} onClick={togglePause} disabled={idle || !!councilQuestion || atMax || sending || (status !== "running" && status !== "paused")}><PlayerIcon kind={pausedNow?"play":"pause"}/></button><button type="button" className="c3-roundbtn" aria-label="다음 발언" title="다음 발언" onClick={skipWait} disabled={!waiting||pausedNow||!!turnError}><PlayerIcon kind="skip"/></button><span className="v10-speed-caption">읽기 배속</span><div className="speed-set" aria-label="읽기 배속">{[0.5,1,1.5,2].map(n=><button type="button" key={n} aria-pressed={speed===n} onClick={()=>setSpeed(n)}>{n}×</button>)}</div><button type="button" className="c3-endbtn" onClick={conclude} disabled={idle||!!councilQuestion||isConcluding||session.completedTurns===0}>✧ 결론 요청</button></div><p className="pace-help">배속은 읽는 시간만 조절해요. AI 생성 속도는 달라지지 않아요.</p>
        </section>}
      {idle&&<section className="v11-ready"><Buddy kind="moderator" happy/><div><h2>친구들이 모두 모였어요!</h2><p>{session.participants.length}명 · {parentId ? `지난 ${initial.completedTurns}회 발언 · 이번에 ${initial.maxTurns - initial.completedTurns}회 추가` : `AI 발언 최대 ${session.maxTurns}회`} · {session.turnMode === "random" ? "대화 흐름에 따라" : "정해진 순서"}</p><p>준비가 되면 시작해 주세요. 아직 AI 발언 요청을 보내지 않았어요.</p><button className="c3-send" type="button" disabled={starting} onClick={beginMeeting}>{starting?'시작 중…':'▶ 회의 시작하기'}</button><div className="v131-ready-speed"><label htmlFor="ready-speed">읽기 배속</label><select id="ready-speed" value={speed} onChange={e => setSpeed(Number(e.target.value))}>{[0.5, 1, 1.5, 2].map(n => <option key={n} value={n}>{n}×</option>)}</select></div></div></section>}
      {councilQuestion&&!isConcluding&&<dialog ref={questionPanel} className="v13-question-dialog v11-question" aria-label="핵심 질문" onCancel={e=>e.preventDefault()}><b>❔ {withParticle(PERSONAS[councilQuestion.speakerId].name, "subject")} 궁금한 게 있대요!</b><p>{councilQuestion.text}</p><textarea className="field" rows={2} value={questionAnswer} maxLength={1700} onChange={e=>setQuestionAnswer(e.target.value)} placeholder="답을 알고 있다면 알려주세요"/><div className="v11-history-actions"><button className="btn" onClick={()=>void respondToCouncil(true)} disabled={questionBusy}>모르겠어 · 건너뛰기</button><button className="c3-send" onClick={()=>void respondToCouncil(false)} disabled={questionBusy||!questionAnswer.trim()}>답변하고 계속</button></div><small>답변은 선택이에요. 질문으로 인한 일시정지는 회의당 최대 두 번이에요.</small>{notice&&<p role="alert" className="note note-error">{notice}</p>}</dialog>}
      {isConcluding&&<ConclusionLoading stage={session.conclusionStage??null} notice={notice} onRefresh={()=>{void api.get(session.id).then(handle);}}/>}
      {done&&session.conclusion&&<section className="v5-results" aria-label="회의 결과"><div className="v5-celebrate"><Buddy kind="moderator" happy/><div><div className="v5-kicker">COUNCIL COMPLETE {session.mockMode?"· MOCK":""}</div><h2>오늘의 고민 회의, 완료! ✧</h2><p className="v5-sub">친구들이 나눈 이야기와 다음 행동을 한곳에서 확인해요.</p></div></div><div className="v5-metrics"><span>{session.participants.length}명의 친구</span><span>{session.completedTurns}번 AI 발언</span><span>{session.messages.filter(m=>m.type==="user").length}번 내 참여</span><span>♡ {likes.length}번 공감</span></div>{session.mockMode&&<p className="note">예시 문장으로 구성한 체험 결과예요. 실제 AI 판단이나 투표 결과가 아니에요.</p>}<div className="v131-result-save">{canExtend && <button type="button" className="btn" onClick={() => pickQuestion()}>의견 추가</button>}<button type="button" className="c3-send" onClick={saveArchive}>✧ 보관함 저장</button></div><ConclusionCard messages={session.messages} key={latestModeratorId??"result"} c={session.conclusion} round={moderatorIds.length} symbolic={session.participants.includes("fortune_teller")} latest onPickQuestion={canExtend?pickQuestion:undefined} checked={checked} onChecked={setChecked}/><h3 className="v5-section-title">친구들이 남긴 관점</h3><p className="v5-sub">첫 발언과 최근 발언을 비교해요. AI가 직접 남긴 입장 요약을 비교해요. 찬반 투표나 객관적 감정 측정은 아니에요.</p><div className="v5-perspectives">{session.participants.map(id=>{const msgs=session.messages.filter(m=>m.type==="ai"&&m.speakerId===id);const first=msgs[0],last=msgs.at(-1);return <details className="v5-perspective" key={id} style={{"--pc":PERSONAS[id].color} as CSSProperties}><summary><Buddy kind={id} mini/><span className="v5-person-text"><b>{PERSONAS[id].name} · {PERSONAS[id].role}</b><small>{msgs.length}번 발언 · {msgs.some(m=>m.type==="ai"&&m.delivery?.move==="revise")?"입장 수정 기록":msgs.length?"내용 보기":"아직 발언 없음"}</small></span></summary>{first?.type==="ai"?<><div className="v5-quote"><b>첫 발언</b>{first.delivery?.argument&&<small className="v13-final-position">{POSITION_LABEL[first.delivery.argument.positionKind]}{first.delivery.argument.option?` · ${first.delivery.argument.option}`:""}</small>}{first.delivery&&<span className="v6-position">{first.delivery.position}</span>}{first.content}</div>{msgs.length>1&&last?.type==="ai"&&<div className="v5-quote"><b>최근 발언</b>{last.delivery&&<span className="v6-position">{last.delivery.position}</span>}{last.content}</div>}</>:<p className="v5-sub">아직 의견을 내지 않았어요.</p>}{last?.type==="ai"&&last.delivery?.argument&&<p className="v13-final-position">최근 명시 입장: {POSITION_LABEL[last.delivery.argument.positionKind]}{last.delivery.argument.option?` · ${last.delivery.argument.option}`:""}</p>}<button type="button" className="btn btn-sm" onClick={()=>onChat(id,logText().slice(-18000),session,checked)}>♡ {withParticle(PERSONAS[id].name, "with")} 후속 대화</button></details>})}</div><div className="v5-actions"><button type="button" className="c3-send" onClick={replay} disabled={replaying||reopening}>{replaying?"준비 중…":"↻ 같은 설정으로 다시 회의하기"}</button><button type="button" className="c3-homebtn" onClick={startNew} disabled={replaying}>새 회의 시작하기</button><button type="button" className="c3-homebtn" onClick={exitHome} disabled={replaying}>메인으로 돌아가기</button><button type="button" className="c3-homebtn" onClick={copySummary}>결론 복사</button><button type="button" className="c3-homebtn" onClick={saveLog}>TXT 다운로드</button></div>{notice&&<p role="alert" className="v5-replay-error">{notice}</p>}<p className="v5-result-foot">다시 시작하거나 메인으로 돌아가기 전 필요한 기록을 저장해 주세요.</p></section>}
      {!idle && !done && <section className="v131-current" aria-label="현재 발언">
          <div className="c3-now" style={{"--pc":speaker?PERSONAS[speaker].color:"#c9b9f0"} as CSSProperties}><div className="c3-now-label"><i/>{generating&&speaker?PERSONAS[speaker].name+" · 생각 중":lastAI?PERSONAS[lastAI.speakerId].name+" · 최근 발언":"첫 발언을 준비 중"}</div><p>{generating&&speaker?"친구가 생각을 정리하고 있어요…":lastAI?.content??"친구들이 자리에 모였어요. 시작 버튼을 누르면 이야기할게요!"}</p></div>
        <div className="v131-current-actions">
          <button type="button" className="btn btn-sm" disabled={isConcluding} onClick={() => ask()}>내 발언</button>
          {lastAI && <button type="button" className="btn btn-sm" disabled={isConcluding} onClick={() => ask(lastAI.speakerId)}>{PERSONAS[lastAI.speakerId].name}에게 질문</button>}
          <small>{session.completedTurns}/{session.maxTurns} 발언</small>
        </div>
      </section>}
      <main className="c3-layout">
        <div className="c3-left">

        {/* 고민 요약 */}
        <details className="c3-agenda">
          <summary>오늘의 안건 · 자세히 보기</summary>
          <div className="mt-3 space-y-3 text-sm leading-relaxed text-ink-soft">
            <p className="whitespace-pre-wrap text-[15px] text-ink">{session.concern}</p>
            {session.options.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {session.options.map((o, i) => (
                  <span key={i} className="tag tag-line h-auto py-1 text-xs font-medium">선택지 {i + 1}: {o}</span>
                ))}
              </div>
            )}
            {(session.priorities || session.constraints || session.deadline) && (
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
                {session.priorities && <><dt className="text-ink-faint">판단 기준</dt><dd>{session.priorities}</dd></>}
                {session.constraints && <><dt className="text-ink-faint">제약</dt><dd>{session.constraints}</dd></>}
                {session.deadline && <><dt className="text-ink-faint">결정 기한</dt><dd>{session.deadline}</dd></>}
              </dl>
            )}
            <p className="caption">
              보관함에 직접 저장하지 않은 대화는 새로고침하면 사라질 수 있어요.
            </p>
          </div>
        </details>

        <details className="v131-roundtable" open={wide}><summary>캐릭터 원탁 보기</summary><section className="c3-stage" data-seats={session.participants.length} data-paused={pausedNow||atMax||done||!motion} aria-label="원탁 회의실">
          <div className="c3-stage-head"><b>우리의 작은 원탁</b><span>COUNCIL TABLE · {session.participants.length} MATES</span></div>
          <div className="c3-orbit">
            <div className="c3-table"><div className="c3-table-core"><span className="c3-symbol">✧</span><b>{done?"회의 완료":isConcluding?"결론 정리 중":atMax?"한 회의 완료":idle?"시작 대기 중":pausedNow?"잠시 쉬는 중":speaker?PERSONAS[speaker].name+"의 차례":"회의 준비 중"}</b><small>{session.completedTurns} / {session.maxTurns} 발언</small></div></div>
            {session.participants.map((id,i)=>{const a=session.participants.length===2?(-Math.PI*.85+i*Math.PI*.7):(-Math.PI/2+i*2*Math.PI/session.participants.length);const active=speaker===id&&!atMax&&!done;return <button type="button" key={id} className="c3-seat" data-persona={id} data-active={active} data-mood={active&&!generating?lastAI?.delivery?.mood:undefined} style={{"--x":`${50+39*Math.cos(a)}%`,"--y":`${45+32*Math.sin(a)}%`,"--pc":PERSONAS[id].color} as CSSProperties} onClick={()=>ask(id)} disabled={idle||done||isConcluding} aria-label={`${PERSONAS[id].name}에게 질문하기`}><span className="c3-avatar"><Buddy kind={id} happy={active&&!generating&&(lastAI?.delivery?.mood?lastAI.delivery.mood==="bright":PERSONAS[id].stance!=="T")}/><span className="c3-emote">{active&&!generating&&lastAI?.delivery?MOOD_ICON[lastAI.delivery.mood]:EMOTES[id]}</span></span><span className="c3-name">{PERSONAS[id].name}<small>{PERSONAS[id].role}</small></span></button>})}
            <button type="button" className="c3-user-seat" onClick={()=>ask()} disabled={idle||done||isConcluding}>✋ 나 · 발언하기</button>
          </div>
          <p className="c3-caption">회의 시작 후 친구를 누르면 바로 질문할 수 있어요.</p>

        </section></details>
        {suggestConclusion&&<div className="v6-ready"><span>✧ 친구들이 결론을 제안했어요. 더 이야기해도 좋아요.</span><button type="button" className="c3-endbtn" onClick={conclude}>결론 보기</button></div>}
        <div className="c3-progressline"><span>{atMax?"토론 완료":PHASE_LABEL[debatePhase(session.completedTurns,session.maxTurns,session.participants.length)]}</span><div className="progress" role="progressbar" aria-valuenow={session.completedTurns} aria-valuemin={0} aria-valuemax={session.maxTurns} aria-label="AI 발언 진행도"><div style={{width:`${progress}%`}}/></div><b>{session.completedTurns} / {session.maxTurns}</b></div>
        <details className="v131-issues" open={wide}><summary>핵심 쟁점과 입장 보기</summary><section className="v8-issues" aria-label="핵심 쟁점 추적"><div className="v8-issues-head"><b>✧ 우리가 이야기한 쟁점</b><small>{profile.label} · 발언 횟수</small></div><div className="v8-issue-grid">{ISSUE_IDS.map(id=>{const count=issueCoverage(session.messages)[id];const last=session.messages.findLast(m=>m.type==="ai"&&m.speakerId!=="fortune_teller"&&m.delivery?.issue===id);return <div key={id} className="v8-issue" data-covered={count>0}><span>{profile.criteria[id]}</span><b>{count?`${count}회`:"아직"}</b>{last?.type==="ai"&&last.delivery?.issueDetail&&<small>{last.delivery.issueDetail}</small>}</div>})}</div><p>횟수는 논의가 충분하거나 합의했다는 뜻은 아니에요. 루나의 상징적 발언은 집계에서 제외해요.</p></section>
        <section className="v9-ledger" aria-label="친구들의 현재 입장">
          <details><summary>✧ 친구들의 현재 입장</summary><p className="v9-note">AI가 각 발언에서 직접 정리한 입장이에요. 투표 결과나 확정된 판단은 아니에요.</p>
          <div className="v9-positions">{currentPositions(session.messages,session.participants).map(({id,last})=><div className="v9-person" key={id} style={{"--pc":PERSONAS[id].color} as CSSProperties}><b>{PERSONAS[id].name}</b><span>{last?.delivery?.argument?POSITION_LABEL[last.delivery.argument.positionKind]:last?"의견 제시":"아직"}</span><p>{last?.delivery?.argument?.option&&<strong>{last.delivery.argument.option} · </strong>}{last?.delivery?.position||"첫 발언 대기 중"}</p></div>)}</div></details>
          <details><summary>✦ 새로 나온 선택지</summary><p className="v9-note">발언에서 발견한 후보예요. 실제 가능 여부는 확인해야 해요.</p>{discoveredAlternatives(session.messages).length?discoveredAlternatives(session.messages).map(a=><p className="v9-item" key={a.id}>{PERSONAS[a.speakerId].name} · {a.text}</p>):<p className="v9-note">아직 기록된 새 선택지가 없어요.</p>}</details>
          <details open><summary>❔ 결정에 필요한 질문</summary><p className="v9-note">최근 추가 정보 이후 나온 질문이에요. 답변하기를 누르면 회의가 잠시 멈춰요.</p>{recentQuestions(session.messages).length?recentQuestions(session.messages).map(q=><div className="v9-item" key={q.id}>{PERSONAS[q.speakerId].name} · {q.text}{!done&&!isConcluding&&<button type="button" className="c3-tool" onClick={()=>answerQuestion(q.text)}>답변하기</button>}</div>):<p className="v9-note">아직 기록된 질문이 없어요.</p>}</details>
        </section></details>
        </div><div className="c3-right">
        <section className="c3-log"><div className="c3-log-head"><div><b>이야기 기록</b><small>친구들의 모든 발언이 여기에 남아요.</small></div><div className="flex gap-1"><button type="button" className="c3-tool" aria-pressed={autoScroll} onClick={()=>setAutoScroll(v=>!v)}>↓ 따라가기</button><button type="button" className="c3-tool" onClick={saveLog}>TXT</button><button type="button" className="c3-tool" onClick={saveArchive} disabled={idle||session.busy||isConcluding||!session.messages.length}>보관함 저장</button></div></div>
        <div className="v5-thread-filter"><label htmlFor="thread-filter">발언 모아보기</label><select id="thread-filter" value={filter} onChange={e=>setFilter(e.target.value as PersonaId|""|"user")}><option value="">모든 이야기</option>{session.participants.map(id=><option key={id} value={id}>{PERSONAS[id].name}</option>)}<option value="user">내 발언</option></select></div>
        {/* 대화 */}
        <ol ref={threadRef} className="thread" aria-label="토론 내용" onScroll={()=>{const el=threadRef.current;if(el&&autoScroll&&el.scrollHeight-el.clientHeight-el.scrollTop>45)setAutoScroll(false);}}>
          {session.messages.length===0&&<li className="caption text-center p-6">회의 시작 버튼을 누르면 첫 이야기가 시작돼요 ✧</li>}
          {session.messages.filter(m=>!(done&&m.id===latestModeratorId)&&(!filter||(filter==="user"?m.type==="user":m.type==="ai"&&m.speakerId===filter))).map((m) => (
            <MessageItem
              key={m.id}
              m={m}
              all={session.messages}
              round={m.type === "moderator" ? moderatorIds.indexOf(m.id) + 1 : 0}
              latest={m.id === latestModeratorId}
              onPickQuestion={done && canExtend ? pickQuestion : undefined}
              active={m.id===lastAI?.id&&!done}
              liked={likes.includes(m.id)}
              onLike={()=>setLikes(old=>old.includes(m.id)?old.filter(id=>id!==m.id):[...old,m.id])}
              onAsk={!idle&&!done&&!isConcluding?ask:undefined}
            />
          ))}
          {speaker && generating && (
            <li className="msg" data-theme={speaker}>
              <PersonaAvatar id={speaker} talking />
              <div className="bubble bubble-typing">
                <span className="dots" aria-hidden><i /><i /><i /></span>
                <PersonaLabel id={speaker} showRole={false} /> 님이 생각을 정리하고 있어요…
              </div>
            </li>
          )}
          {isConcluding && (
            <li className="msg" data-theme="moderator">
              <Buddy kind="moderator" mini happy talking />
              <div className="bubble bubble-typing">
                <span className="dots" aria-hidden><i /><i /><i /></span>
                진행자가 토론을 정리해 결론을 만들고 있어요…
              </div>
            </li>
          )}
        </ol></section>


        {turnError && (
          <div role="alert" className="note note-error flex flex-wrap items-center gap-2">
            <span>{turnError} (실패한 발언은 발언 수에 포함되지 않아요)</span>
            <button onClick={() => setTurnError(null)} className="btn btn-sm ml-auto">다시 시도</button>
          </div>
        )}
        {status === "error" && session.lastError && !turnError && (
          <div role="alert" className="note note-error flex flex-wrap items-center gap-2">
            <span>{session.lastError}</span>
            <button onClick={conclude} className="btn btn-sm ml-auto">결론 다시 생성</button>
          </div>
        )}
        {notice && <p className="note" role="status">{notice}</p>}


      {/* 하단 조작부 */}
      {!idle && !done && (
        <footer className="c3-compose">
          {composeOpen ? <dialog ref={composeDialog} className="v13-question-dialog v11-question v131-compose-sheet" aria-label="토론에 참여하기" onCancel={e => { e.preventDefault(); if (!sending) setComposeOpen(false); }}>
            <button type="button" className="btn btn-sm v131-compose-close" disabled={sending} onClick={() => setComposeOpen(false)}>닫기</button>
            {interventionForm}
          </dialog> : interventionForm}
          {atMax && <div className="dock-inner"><div className="dock-actions"><button type="button" onClick={extend} disabled={!canExtend} className="btn btn-wide">↻ {nextRound}회 더 토론하기</button><button type="button" onClick={conclude} disabled={isConcluding} className="c3-send">결론 보기 ✧</button></div></div>}
        </footer>
      )}
      {done && (
        <footer className="c3-compose">
          <div className="dock-inner">
            {canExtend ? (
              feedbackOpen ? <dialog className="v13-question-dialog v11-question v131-compose-sheet" aria-label="이어서 토론하기" ref={feedbackDialog} onCancel={e => { e.preventDefault(); if (!reopening) setFeedbackOpen(false); }}>
                <button type="button" className="btn btn-sm v131-compose-close" disabled={reopening} onClick={() => setFeedbackOpen(false)}>닫기</button>
                {feedbackForm}
                {notice && <p role="alert" className="note">{notice}</p>}
              </dialog> : feedbackForm
            ) : (
              <p className="hint">토론 연장 횟수({MAX_EXTENSIONS}회)를 모두 사용했어요.</p>
            )}

          </div>
        </footer>
      )}
      </div></main>{toast&&<div className="c3-toast" role="status">{toast}</div>}
    </div>
  );
}

interface MessageItemProps {
  m: ConversationMessage;
  all: ConversationMessage[];
  round: number;
  latest: boolean;
  onPickQuestion?: (q: string) => void;
  active?: boolean; liked?: boolean; onLike?:()=>void; onAsk?:(id:PersonaId)=>void;
}

function MessageItem({ m, all, round, latest, onPickQuestion, active, liked, onLike, onAsk }: MessageItemProps) {
  if (m.type === "moderator") {
    return (
      <li>
        <ConclusionCard messages={all} c={m.conclusion} round={round} latest={latest} onPickQuestion={onPickQuestion} />
      </li>
    );
  }
  if (m.type === "system") {
    return <li className="sysline">— {m.content} —</li>;
  }
  if (m.type === "user") {
    return (
      <li className="bubble-user">
        <p className="who">
          나 · {INTERVENTION_LABEL[m.interventionType]}
          {m.targetPersonaId && <> → {PERSONAS[m.targetPersonaId].name}에게</>}
        </p>
        <p className="body">{m.content}</p>
      </li>
    );
  }
  const target = m.replyToMessageId ? all.find((x) => x.id === m.replyToMessageId) : null;
  const targetName = !target
    ? null
    : target.type === "ai"
      ? PERSONAS[target.speakerId].name
      : target.type === "user"
        ? "사용자"
        : target.type === "moderator"
          ? "진행자 결론"
          : null;
  const isFT = m.speakerId === "fortune_teller";
  return (
    <li className={`msg ${active?"c3-current":""}`} data-theme={m.speakerId} style={{"--pc":PERSONAS[m.speakerId].color} as CSSProperties}>
      <PersonaAvatar id={m.speakerId} />
      <div className="bubble">
        <div className="bubble-head">
          <PersonaLabel id={m.speakerId} />
          {isFT && <SymbolicNotice />}
          <span className="turn">#{m.turnIndex}</span>
        </div>
        {(targetName||m.delivery)&&<div className="v6-reaction">{m.delivery&&<span className="v6-move" data-move={m.delivery.move}>{MOVE_LABEL[m.delivery.move]}</span>}{targetName&&<span>↪ {targetName}의 발언</span>}</div>}
        {m.delivery?.argument?.targetQuote&&targetName&&<p className="v9-target">{targetName}: “{m.delivery.argument.targetQuote}”</p>}
        <p className="body">{m.content}</p>
        <div className="c3-msg-actions"><button type="button" className="c3-react" aria-pressed={!!liked} onClick={onLike}>{liked?"♥":"♡"} 공감</button>{onAsk&&<button type="button" className="c3-react" onClick={()=>onAsk(m.speakerId)}>? 질문하기</button>}</div>
      </div>
    </li>
  );
}
