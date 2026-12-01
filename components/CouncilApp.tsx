"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/clientApi";
import { SessionConfig, SessionPublicView, PersonaId } from "@/lib/types";
import ConcernForm from "./ConcernForm";
import Landing from "./Landing";
import MeetingRoom from "./MeetingRoom";
import HistoryPanel from "./HistoryPanel";
import PrivateChat from "./PrivateChat";
import {Brand} from "./PersonaBadge";
import {checkedContext} from "@/lib/archiveSnapshot";
import type {HistoryEntry} from "@/lib/history";

/**
 * 화면 흐름: 랜딩 → 입력 4단계(한 화면씩) → 회의실.
 * 진행 중 세션은 React/서버 메모리. 직접 저장한 기록만 브라우저 보관함에 보관한다.
 */
export default function CouncilApp() {
  const [page,setPage]=useState<"home"|"archive"|"chat">("home");
  const [parentId,setParentId]=useState<string|undefined>();
  const [initialChecks,setInitialChecks]=useState<string[]>([]);
  const [chat,setChat]=useState<{persona?:PersonaId;context?:string}>({});
  const [session, setSession] = useState<SessionPublicView | null>(null);
  const [originalConfig,setOriginalConfig]=useState<SessionConfig|null>(null);
  const [started, setStarted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [configError,setConfigError]=useState<string|null>(null);
  const [mockMode, setMockMode] = useState<boolean | null>(null);

  useEffect(() => {
    api.config().then((r) => {setMockMode(r.mockMode ?? null);setConfigError(r.configError ?? (!r.ok ? r.error ?? "서버 설정을 확인할 수 없어요." : null));});
  }, []);

  async function handleSubmit(cfg: SessionConfig) {
    setSubmitting(true);
    setError(null);
    const r = await api.create(cfg);
    setSubmitting(false);
    if (!r.ok || !r.session) return setError(r.error ?? "회의를 시작하지 못했습니다.");
    setParentId(undefined);setInitialChecks([]);
    setOriginalConfig(cfg);
    setSession(r.session);
    window.scrollTo(0, 0);
  }

  function go(next: boolean) {
    setStarted(next);
    window.scrollTo(0, 0);
  }

  function navigate(p:"home"|"archive"|"chat"){setPage(p);window.scrollTo(0,0);}
  async function continueArchive(e:HistoryEntry,feedback:string){if(!e.snapshot)return "이 기록은 이어하기를 지원하지 않아요.";const r=await api.restore(e.snapshot,[checkedContext(e.snapshot),feedback].filter(Boolean).join("\n").slice(0,2000));if(!r.ok||!r.session)return r.error??"기록을 불러오지 못했어요.";setParentId(e.id);setInitialChecks(e.snapshot.checked);setOriginalConfig(e.snapshot.config);setSession(r.session);window.scrollTo(0,0);return null;}
  if(page==="chat")return <PrivateChat initialPersona={chat.persona} context={chat.context} mockMode={mockMode} onBack={()=>navigate("home")}/>;
  if (session) {
    return <MeetingRoom key={session.id} initial={session} parentId={parentId} initialChecks={initialChecks} onChat={(persona,context,view,checks)=>{setSession(view);setInitialChecks(checks);setChat({persona,context});navigate("chat");}} onNew={() => {setSession(null);setOriginalConfig(null);setPage("home");setStarted(true);window.scrollTo(0,0);}} onHome={() => { setSession(null); setOriginalConfig(null); setPage("home"); setStarted(false); window.scrollTo(0,0); }} onReplay={async()=>{if(!originalConfig)return "원래 회의 설정을 찾을 수 없어요.";const r=await api.create(originalConfig);if(!r.ok||!r.session)return r.error??"회의를 다시 시작하지 못했어요.";setParentId(undefined);setInitialChecks([]);setSession(r.session);window.scrollTo(0,0);return null;}} />;
  }

  if(page==="archive")return <main className="panel v13-page"><div className="v13-page-head"><Brand/><button className="btn" onClick={()=>navigate("home")}>← 메인으로</button></div><HistoryPanel full onContinue={continueArchive}/></main>;
  // 입력 화면은 랜딩을 다녀와도 적은 내용이 남도록 계속 마운트해 둔다.
  return (
    <>
      {configError&&<div role="alert" className="v8-config-error">⚠ {configError}</div>}
      {!started && <Landing mockMode={mockMode} onStart={() => go(true)} onArchive={()=>navigate("archive")} onChat={()=>{setChat({});navigate("chat");}} />}
      <div hidden={!started}>
        <ConcernForm onSubmit={handleSubmit} submitting={submitting} error={error} mockMode={mockMode} onExit={() => go(false)} />
      </div>
    </>
  );
}
