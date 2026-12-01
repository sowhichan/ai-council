"use client";

import { useState } from "react";
import { PERSONAS, PERSONA_LIST } from "@/lib/personas";
import { PersonaId } from "@/lib/types";
import Buddy from "./Buddy";
import HistoryPanel from "./HistoryPanel";
import { ArrowIcon, stanceLabel } from "./PersonaBadge";

/** 첫 화면에 세우는 대표 페르소나 5명 (좌→우) */
const FEATURED: PersonaId[] = ["critic_t", "empath_f", "analyst_t", "optimist_f", "realist_t"];

interface Props {
  mockMode: boolean | null;
  onStart: () => void;
  onArchive: () => void;
  onChat: () => void;
}

export default function Landing({ mockMode, onStart,onArchive,onChat }: Props) {
  const [paused, setPaused] = useState(() => typeof document !== "undefined" && document.documentElement.classList.contains("paused"));
  const [hello, setHello] = useState<PersonaId | null>(null);
  const others = PERSONA_LIST.filter((p) => !FEATURED.includes(p.id)).map((p) => p.name);

  function togglePause() {
    const next = !paused;
    setPaused(next);
    document.documentElement.classList.toggle("paused", next);
  }

  function sayHello(id: PersonaId) {
    setHello(null);
    requestAnimationFrame(() => setHello(id));
    setTimeout(() => setHello((h) => (h === id ? null : h)), 1100);
  }

  return (
    <main className="panel panel-landing">
      <section className="hero">
        <div>
          <p className="v131-brand-label">AI 고민 회의실 · V13.1</p>
          <h1 className="display">
            고민은 크게.
            <span>결론은 조금 더 현명하게.</span>
          </h1>
          <p className="lede">
            고민을 적으면 서로 다른 관점의 AI 페르소나들이 서로의 말에 반응하며 토론하고, 진행자가 하나의 결론으로 정리해 드려요.
          </p>
        </div>
        <div className="hero-side v131-hero-actions">
          <div className="scout" data-scout aria-hidden>
            <Buddy kind="scout" gaze />
            <i className="spark" />
          </div>
          <button type="button" className="cta" onClick={onStart}>
            회의 시작하기
            <ArrowIcon />
          </button>
          <div className="v13-hero-links"><button className="btn btn-sm" onClick={onChat}>♡ 둘만의 대화</button><button className="btn btn-sm" onClick={onArchive}>✧ 보관함</button></div>
        </div>
      </section>

      <div className="meta">
        <p>
          작은 조언자들, 서로 다른 관점.<span>올려두거나 눌러서 인사해 보세요.</span>
        </p>
        <button type="button" className="pause" onClick={togglePause} aria-pressed={paused}>
          {paused ? (
            <svg width="9" height="11" viewBox="0 0 9 11" fill="none" stroke="currentColor" strokeLinejoin="round" aria-hidden>
              <path d="M1 1v9l7-4.5z" />
            </svg>
          ) : (
            <svg width="9" height="11" viewBox="0 0 9 11" fill="none" stroke="currentColor" aria-hidden>
              <rect x=".5" y=".5" width="2.6" height="10" rx=".6" />
              <rect x="5.9" y=".5" width="2.6" height="10" rx=".6" />
            </svg>
          )}
          {paused ? "모션 재생" : "모션 일시정지"}
        </button>
      </div>

      <ul className="deck" aria-label="대표 페르소나">
        {FEATURED.map((id) => {
          const p = PERSONAS[id];
          return (
            <li
              key={id}
              className={`card bz ${hello === id ? "hello" : ""}`}
              data-theme={id}
              tabIndex={0}
              onClick={() => sayHello(id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  sayHello(id);
                }
              }}
            >
              <Buddy kind={id} gaze />
              <div className="copy">
                <span className="tag">{stanceLabel(p.stance)}</span>
                <h2>{p.name}</h2>
                <strong className="persona-role">{p.role}</strong>
                <p>{p.description}</p>
              </div>
            </li>
          );
        })}
      </ul>

      <HistoryPanel onArchive={onArchive}/>
      <p className="foot">
        이 밖에도 {others.join(" · ")}까지, 모두 {PERSONA_LIST.length}명의 페르소나가 기다리고 있어요.
        <br />
        직접 저장한 회의만 이 브라우저에 보관돼요. 회원가입은 필요 없어요.
        {mockMode && (
          <>
            <br />
            <span className="tag tag-mock mr-1.5 align-middle">MOCK 모드</span>
            API 키가 설정되지 않아 예시 응답(mock)으로 동작합니다. 실제 AI 토론은 서버 환경변수를 설정해주세요.
          </>
        )}
      </p>
    </main>
  );
}
