import { useId } from "react";
import type { PersonaId } from "@/lib/types";

/**
 * 작은 조언자 캐릭터 (SVG).
 * 페르소나마다 몸 색·머리 장식·소품이 다르다. 진행자(moderator)와 안내 마스코트(scout)도 같은 틀을 쓴다.
 * 표정·모션은 globals.css의 .buddy 규칙이 담당한다.
 */
export type BuddyKind = PersonaId | "moderator" | "scout";

type Palette = [string, string, string, string];

const BODY: Record<BuddyKind, Palette> = {
  idealist_f: ["#ffffff", "#f7f6f6", "#e9ebe6", "#d6dfd6"],
  analyst_t: ["#ffffff", "#f5f4fa", "#e2def3", "#c9c3ea"],
  realist_t: ["#ffffff", "#f7f4f6", "#ebe0ea", "#d8c6e2"],
  critic_t: ["#ffffff", "#f6f4fa", "#e6dff2", "#cfc4e8"],
  optimist_f: ["#ffffff", "#f7f5f6", "#eae0ea", "#d5c8e4"],
  empath_f: ["#ffffff", "#faf5f7", "#f1e2ea", "#e6cbdc"],
  fortune_teller: ["#ffffff", "#f5f3fb", "#e3dcf5", "#c8bcec"],
  moderator: ["#f7fdff", "#d5eef6", "#b2dbee", "#9ac4ea"],
  scout: ["#f7fdff", "#d5eef6", "#b2dbee", "#9ac4ea"],
};

const TUFT: Record<BuddyKind, string | null> = {
  idealist_f: "#bfe9b4",
  analyst_t: "#eeeaf8",
  realist_t: null,
  critic_t: null,
  optimist_f: "#f3d95c",
  empath_f: "#ffb9cd",
  fortune_teller: null,
  moderator: "#bdeedd",
  scout: "#bdeedd",
};

function Gem({ x, y, rot, c }: { x: number; y: number; rot: number; c: [string, string, string] }) {
  return (
    <g className="acc">
      <g transform={`translate(${x} ${y}) rotate(${rot})`}>
        <polygon points="0,-21 17,0 0,0" fill={c[1]} />
        <polygon points="0,-21 -17,0 0,0" fill={c[0]} />
        <polygon points="-17,0 0,21 0,0" fill={c[1]} />
        <polygon points="17,0 0,21 0,0" fill={c[2]} />
        <polygon points="0,-21 6,-6 0,0 -6,-6" fill="#fff" opacity=".35" />
      </g>
    </g>
  );
}

const SPARK = "M0 -11 Q 1.6 -1.6 11 0 Q 1.6 1.6 0 11 Q -1.6 1.6 -11 0 Q -1.6 -1.6 0 -11 Z";

/** 몸 뒤에 그려지는 소품 */
function Back({ kind }: { kind: BuddyKind }) {
  if (kind === "critic_t") {
    // 반론의 지휘봉
    return (
      <g className="acc">
        <line x1="26" y1="150" x2="84" y2="14" stroke="#f5f0d9" strokeWidth="3.2" strokeLinecap="round" />
        <line x1="26" y1="150" x2="84" y2="14" stroke="#d9d0a8" strokeWidth="1" strokeLinecap="round" opacity=".6" />
        <path d={SPARK} transform="translate(85 12) scale(.62)" fill="#f3e58a" />
      </g>
    );
  }
  return null;
}

/** 몸 앞에 그려지는 소품 */
function Front({ kind, id }: { kind: BuddyKind; id: string }) {
  switch (kind) {
    case "idealist_f": // 새싹빛 보석
      return <Gem x={20} y={82} rot={-8} c={["#c9f3cf", "#8fdcaa", "#6cc592"]} />;
    case "optimist_f": // 햇살빛 보석
      return <Gem x={200} y={86} rot={12} c={["#f9e27a", "#f0c63a", "#d9a51f"]} />;
    case "analyst_t": // 논리의 궤도
      return (
        <g className="acc">
          <g transform="translate(192 56) rotate(-38)">
            <ellipse rx="18" ry="12" fill="none" stroke="#7f6fe0" strokeWidth="8" />
            <ellipse rx="18" ry="12" fill="none" stroke="#b9adf8" strokeWidth="3" transform="translate(-1.5 -2.5)" />
            <ellipse rx="10" ry="5.5" fill="#f1e48c" opacity=".85" />
          </g>
        </g>
      );
    case "realist_t": // 현장 모자
      return (
        <g className="acc acc-fixed">
          <g transform="rotate(-7 110 44)">
            <path d="M76 46 C 76 8, 146 8, 146 46 Z" fill={`url(#cap-${id})`} />
            <ellipse cx="96" cy="26" rx="12" ry="6" fill="#fff" opacity=".35" transform="rotate(-28 96 26)" />
            <path d="M70 45 C 90 36, 138 36, 164 47 C 150 56, 92 56, 70 45 Z" fill="#7d6bd6" />
            <path d="M70 45 C 90 38, 138 38, 164 47" fill="none" stroke="#b4a7f4" strokeWidth="2" />
          </g>
        </g>
      );
    case "critic_t": // 작은 뿔
      return (
        <g className="acc acc-fixed">
          <path d="M64 58 C 54 44, 58 30, 68 24 C 68 36, 76 44, 86 46 Z" fill={`url(#cap-${id})`} />
          <path d="M156 58 C 166 44, 162 30, 152 24 C 152 36, 144 44, 134 46 Z" fill="#8573dc" />
          <path d="M65 40 C 63 34, 65 29, 68 26" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity=".55" />
        </g>
      );
    case "empath_f": // 마음
      return (
        <g className="acc">
          <g transform="translate(24 76) rotate(-14) scale(1.25)">
            <path d="M0 9 C -18 -3, -10 -19, 0 -9 C 10 -19, 18 -3, 0 9 Z" fill="#ff8fb0" />
            <path d="M0 9 C -18 -3, -10 -19, 0 -9 Z" fill="#ffb3c9" />
            <ellipse cx="-6" cy="-8" rx="3.2" ry="2" fill="#fff" opacity=".7" transform="rotate(-30 -6 -8)" />
          </g>
        </g>
      );
    case "fortune_teller": // 별 고깔
      return (
        <>
          <g className="acc acc-fixed">
            <g transform="rotate(-6 110 44)">
              <path d="M74 48 C 88 30, 104 6, 126 -14 C 128 10, 138 32, 150 48 Z" fill={`url(#cap-${id})`} />
              <path d="M112 2 C 116 -4, 121 -9, 126 -14" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".4" />
              <path d="M66 47 C 88 37, 140 37, 168 49 C 152 59, 90 59, 66 47 Z" fill="#6f5bd0" />
              <path d="M66 47 C 88 39, 140 39, 168 49" fill="none" stroke="#b4a7f4" strokeWidth="2" />
              <path d={SPARK} transform="translate(114 30) scale(.8)" fill="#f6e27a" />
            </g>
          </g>
          <g className="acc">
            <path d={SPARK} transform="translate(196 74)" fill="#f6e27a" />
            <path d={SPARK} transform="translate(180 50) scale(.45)" fill="#fff3b0" />
          </g>
        </>
      );
    case "moderator": // 나침반 별
      return (
        <g className="acc">
          <g transform="translate(194 60)">
            <circle r="15" fill="#fff" opacity=".85" />
            <circle r="15" fill="none" stroke="#6f93ee" strokeWidth="3" />
            <path d={SPARK} transform="scale(.95)" fill="#2b62f0" />
            <path d="M0 -10.5 Q 1.5 -1.5 0 0 Q -1.5 -1.5 0 -10.5 Z" fill="#f0c63a" />
          </g>
        </g>
      );
    default:
      return null;
  }
}

interface Props {
  kind: BuddyKind;
  className?: string;
  /** 웃는 표정으로 고정 */
  happy?: boolean;
  /** 선택 화면에서 미선택 시 중립 입 모양 */
  neutral?: boolean;
  /** 제자리에서 통통 뛴다 (발언 중) */
  talking?: boolean;
  /** 눈동자가 커서를 따라간다 */
  gaze?: boolean;
  /** 작은 아바타: 그림자와 둥실 모션을 뺀다 */
  mini?: boolean;
  /** 스크린리더용 이름. 없으면 장식으로 취급한다 */
  label?: string;
}

const BODY_PATH = "M34 122 C 34 66, 64 36, 110 36 C 156 36, 186 66, 186 122 C 186 154, 152 168, 110 168 C 68 168, 34 154, 34 122 Z";

export default function Buddy({ kind, className = "", happy, neutral, talking, gaze, mini, label }: Props) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const body = BODY[kind];
  const tuft = TUFT[kind];
  const cls = ["buddy", mini && "buddy-mini", happy && "is-happy", talking && "is-talking", className].filter(Boolean).join(" ");

  return (
    <span className={cls} data-gaze={gaze ? "" : undefined}>
      <svg viewBox="0 0 220 210" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
        <defs>
          <radialGradient id={`body-${id}`} cx="40%" cy="26%" r="85%">
            <stop offset="0" stopColor={body[0]} />
            <stop offset=".5" stopColor={body[1]} />
            <stop offset=".82" stopColor={body[2]} />
            <stop offset="1" stopColor={body[3]} />
          </radialGradient>
          <linearGradient id={`rim-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset=".55" stopColor={body[3]} stopOpacity="0" />
            <stop offset="1" stopColor={body[3]} stopOpacity=".85" />
          </linearGradient>
          <linearGradient id={`cap-${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#b8abf6" />
            <stop offset="1" stopColor="#8573dc" />
          </linearGradient>
          <filter id={`blur-${id}`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
          <filter id={`soft-${id}`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" />
          </filter>
          <filter id={`drop-${id}`} x="-20%" y="-20%" width="140%" height="150%">
            <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#5a4fa0" floodOpacity=".18" />
          </filter>
        </defs>

        <ellipse className="ground" cx="110" cy="194" rx="58" ry="8" fill="#6a60a8" opacity=".13" filter={`url(#blur-${id})`} />

        <g className="bob">
          <g className="hop">
            <Back kind={kind} />
            <g filter={`url(#drop-${id})`}>
              <ellipse cx="35" cy="124" rx="11" ry="19" fill={`url(#body-${id})`} />
              <ellipse cx="185" cy="124" rx="11" ry="19" fill={body[2]} />
              <path d={BODY_PATH} fill={`url(#body-${id})`} />
            </g>
            <path d={BODY_PATH} fill={`url(#rim-${id})`} />
            <ellipse cx="80" cy="64" rx="27" ry="13" fill="#fff" opacity=".9" filter={`url(#soft-${id})`} transform="rotate(-28 80 64)" />
            <ellipse cx="150" cy="150" rx="22" ry="6" fill="#fff" opacity=".5" filter={`url(#soft-${id})`} transform="rotate(-14 150 150)" />
            {tuft && (
              <>
                <path d="M103 39 C 97 26, 110 19, 120 28 C 119 35, 112 40, 103 39 Z" fill={tuft} />
                <path d="M105 37 C 104 30, 110 26, 116 28" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" opacity=".7" />
              </>
            )}

            <ellipse cx="68" cy="126" rx="10" ry="6" fill="#ff9fb2" opacity=".85" filter={`url(#soft-${id})`} />
            <ellipse cx="154" cy="126" rx="10" ry="6" fill="#ff9fb2" opacity=".85" filter={`url(#soft-${id})`} />

            <g className="gaze">
              <g className="eyes-open">
                <g className="blink">
                  <circle cx="87" cy="108" r="8.5" fill="#1a1430" />
                  <circle cx="134" cy="108" r="8.5" fill="#1a1430" />
                  <circle cx="89.5" cy="105" r="2.8" fill="#fff" />
                  <circle cx="136.5" cy="105" r="2.8" fill="#fff" />
                  <circle cx="84.5" cy="111.5" r="1.2" fill="#8f86c8" />
                  <circle cx="131.5" cy="111.5" r="1.2" fill="#8f86c8" />
                </g>
              </g>
              <g className="eyes-happy" fill="none" stroke="#1a1430" strokeWidth="4.5" strokeLinecap="round">
                <path d="M79 111 Q 87 99 95 111" />
                <path d="M126 111 Q 134 99 142 111" />
              </g>
              <path className="mouth-smile" d={neutral ? "M104 130 Q 110.5 131 117 130" : "M101 127 Q 110.5 137 120 127"} fill="none" stroke="#6d2747" strokeWidth="3.6" strokeLinecap="round" />
              <path className="mouth-open" d="M100 126 Q 110.5 144 121 126 Z" fill="#6d2747" stroke="#6d2747" strokeWidth="3" strokeLinejoin="round" />
            </g>
            <Front kind={kind} id={id} />
          </g>
        </g>
      </svg>
    </span>
  );
}
