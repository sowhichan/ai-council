import { PERSONAS } from "@/lib/personas";
import { PersonaId, Stance } from "@/lib/types";
import Buddy from "./Buddy";

// 색상·캐릭터는 보조 수단일 뿐, 이름·역할·관점 텍스트를 항상 함께 표시한다.

export function stanceLabel(stance: Stance) {
  return stance === "T" ? "T 사고형" : stance === "F" ? "F 감정형" : "오락·상징";
}

export function StanceTag({ stance }: { stance: Stance }) {
  const cls = stance === "T" ? "tag-t" : stance === "F" ? "tag-f" : "tag-s";
  return <span className={`tag ${cls}`}>{stanceLabel(stance)}</span>;
}

export function PersonaLabel({ id, showRole = true }: { id: PersonaId; showRole?: boolean }) {
  const p = PERSONAS[id];
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span className="font-semibold text-ink">{p.name}</span>
      <StanceTag stance={p.stance} />
      {showRole && <span className="text-xs text-ink-faint">{p.role}</span>}
    </span>
  );
}

export function SymbolicNotice({ className = "" }: { className?: string }) {
  return <span className={`tag tag-s ${className}`}>오락적·상징적 해석</span>;
}

/** 작은 캐릭터 아바타 */
export function PersonaAvatar({ id, talking, className }: { id: PersonaId; talking?: boolean; className?: string }) {
  return <Buddy kind={id} mini happy={talking} talking={talking} className={className} />;
}

/** 브랜드 + MOCK 배지 */
export function Brand({ mockMode, onClick }: { mockMode?: boolean | null; onClick?: () => void }) {
  const inner = (
    <>
      <Buddy kind="scout" mini />
      AI 고민 회의실 <small className="v7-version">V13.1</small>
    </>
  );
  return (
    <>
      {onClick ? (
        <button type="button" className="brand bz" onClick={onClick} aria-label="AI 고민 회의실 첫 화면으로">
          {inner}
        </button>
      ) : (
        <span className="brand">{inner}</span>
      )}
      {mockMode && (
        <span className="tag tag-mock" title="API 키 없이 예시 응답으로 동작 중">
          MOCK 모드
        </span>
      )}
    </>
  );
}

export function ArrowIcon() {
  return (
    <span className="arrow" aria-hidden>
      <svg width="11" height="11" viewBox="0 0 11 11" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 9 9 2M3.5 2H9v5.5" />
      </svg>
    </span>
  );
}
