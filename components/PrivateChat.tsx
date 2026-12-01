"use client";

import { useEffect, useRef, useState } from "react";
import { PERSONA_LIST, PERSONAS } from "@/lib/personas";
import { withParticle } from "@/lib/korean";
import { downloadLog } from "@/lib/history";
import type { PersonaId } from "@/lib/types";
import Buddy from "./Buddy";
import { Brand } from "./PersonaBadge";

type ChatMessage = { role: "user" | "assistant"; content: string };

export default function PrivateChat({ initialPersona, context = "", onBack, mockMode }: {
  initialPersona?: PersonaId;
  context?: string;
  onBack: () => void;
  mockMode: boolean | null;
}) {
  const [persona, setPersona] = useState(initialPersona);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const composing = useRef(false);
  const thread = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const friend = persona ? PERSONAS[persona] : undefined;

  useEffect(() => {
    const el = thread.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy, error]);

  async function requestReply(next: ChatMessage[]) {
    if (!persona || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ personaId: persona, context, messages: next.slice(-31) }),
      });
      const data = await res.json();
      if (!res.ok || typeof data.reply !== "string" || !data.reply.trim()) {
        throw new Error(data.error ?? "답변을 받지 못했어요.");
      }
      setMessages([...next, { role: "assistant", content: data.reply }]);
    } catch (err) {
      setError(err instanceof Error && !(err instanceof SyntaxError) ? err.message : "답변을 받지 못했어요.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function send(e: React.FormEvent) {
    e.preventDefault();
    if (!persona || !text.trim() || lock.current || error) return;
    const next: ChatMessage[] = [...messages, { role: "user", content: text.trim() }];
    setMessages(next);
    setText("");
    void requestReply(next);
  }

  function leave(changeFriend = false) {
    if (messages.length && !window.confirm(changeFriend
      ? "새 친구를 선택하면 현재 대화가 초기화돼요. 계속할까요?"
      : "1대1 대화는 자동 저장되지 않아요. 나갈까요?")) return;
    if (!changeFriend) return onBack();
    setPersona(undefined);
    setMessages([]);
    setText("");
    setError("");
  }

  return (
    <main className="panel v13-page v131-chat">
      <div className="v13-page-head"><Brand/><button className="btn" onClick={() => leave()} disabled={busy}>← 돌아가기</button></div>
      <h1 className="display">둘만의 대화{!friend && <span>친구 한 명과 이야기해요.</span>}</h1>
      {mockMode && <p className="note">MOCK 체험 모드</p>}
      {context && <p className="note">이전 회의 내용을 참고하는 후속 대화예요. 원래 회의 기록은 바뀌지 않아요.</p>}
      {!friend ? (
        <div className="v13-chat-choices">{PERSONA_LIST.map(p => (
          <button className="v13-chat-choice" key={p.id} onClick={() => setPersona(p.id)}>
            <Buddy kind={p.id} mini/><b>{p.name}</b><small>{p.role}</small>
          </button>
        ))}</div>
      ) : (
        <>
          <div className="v13-chat-heading">
            <Buddy kind={friend.id} mini happy/>
            <div><h2>{friend.name} · {friend.role}</h2><p>{friend.description}</p></div>
            <button className="btn btn-sm" disabled={busy} onClick={() => leave(true)}>친구 바꾸기</button>
          </div>
          {friend.id === "fortune_teller" && <p className="caption">루나의 해석은 재미로 살펴보는 상징이에요.</p>}
          <div ref={thread} className="v13-chat-thread" data-empty={!messages.length} role="log" aria-label="1대1 대화">
            {!messages.length && <div className="v131-chat-starter">
              <p>먼저 말을 걸어 보세요.</p>
              <button className="btn btn-sm" onClick={() => {
                setText("내 고민을 정리하려면 무엇부터 생각해 볼까?");
                input.current?.focus();
              }}>예시 질문 넣기</button>
            </div>}
            {messages.map((m, i) => (
              <div className={m.role === "user" ? "v13-chat-user" : "v13-chat-ai"} key={i}>
                <b>{m.role === "user" ? "나" : friend.name}</b><p>{m.content}</p>
              </div>
            ))}
            {busy && <p className="v131-typing" role="status">{withParticle(friend.name, "subject")} 생각하고 있어요<span aria-hidden="true">…</span></p>}
            {error && <div className="v131-chat-error"><p role="alert">{error}</p><button className="btn btn-sm" onClick={() => void requestReply(messages)}>다시 시도</button></div>}
          </div>
          <form onSubmit={send} className="v13-chat-form">
            <textarea ref={input} className="field" aria-label="대화 입력" aria-describedby="chat-keys"
              value={text} onChange={e => setText(e.target.value)} enterKeyHint="send" rows={2} maxLength={2000}
              onCompositionStart={() => { composing.current = true; }}
              onCompositionEnd={() => { composing.current = false; }}
              onKeyDown={e => {
                if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || composing.current || e.keyCode === 229) return;
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }}
              placeholder="무슨 이야기를 나눠볼까요?"/>
            <button className="c3-send" disabled={busy || !!error || !text.trim()}>{busy ? "답변 중…" : "보내기"}</button>
            <p id="chat-keys" className="caption">Enter 전송 · Shift+Enter 줄바꿈</p>
          </form>
          <button className="btn btn-sm" disabled={!messages.length} onClick={() => downloadLog(
            "AI Council · 1대1 대화\n\n" + messages.map(m => `${m.role === "user" ? "나" : friend.name}: ${m.content}`).join("\n\n")
          )}>TXT 다운로드</button>
          <p className="caption">최근 대화 최대 31개 메시지를 AI에 전달해요. 자동 저장하지 않아요.</p>
        </>
      )}
    </main>
  );
}
