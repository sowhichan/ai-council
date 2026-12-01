"use client";

import { useState, useSyncExternalStore } from "react";

/**
 * 년/월/일 드롭다운으로 날짜를 고르는 입력.
 * 달력보다 먼 과거(예: 생년월일)를 고르기 쉽고, 모바일에서는 휠 선택기로 열린다.
 * 값은 "YYYY-MM-DD" 또는 "" (미선택)으로 내보낸다.
 */

interface Props {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  /** 오늘 기준 선택 가능한 범위 */
  range: "past" | "future";
  /** past: 오늘로부터 몇 년 전까지 / future: 몇 년 후까지 */
  years: number;
  /** 음력이면 한 달을 최대 30일로 본다 */
  lunar?: boolean;
}

const pad = (n: number) => String(n).padStart(2, "0");

// 서버(빌드 시점)와 브라우저의 "오늘"이 달라 생기는 하이드레이션 불일치를 막기 위해
// 오늘 날짜는 브라우저에서만 읽는다.
const subscribe = () => () => {};
const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
function useToday(): { y: number; m: number; d: number } | null {
  const s = useSyncExternalStore(subscribe, todayStr, () => null);
  if (!s) return null;
  const [y, m, d] = s.split("-").map(Number);
  return { y, m, d };
}

function daysIn(y: number, m: number, lunar: boolean) {
  if (lunar) return 30;
  return new Date(y, m, 0).getDate();
}

const selectCls =
  "field min-w-0 flex-1";

export default function DateSelect({ id, label, value, onChange, range, years, lunar = false }: Props) {
  const today = useToday();
  const [parts, setParts] = useState(() => {
    const [y, m, d] = value ? value.split("-").map(Number) : [0, 0, 0];
    return { y, m, d: lunar && d > 30 ? 0 : d };
  });

  // 선택 가능한 경계 (past: 오늘까지, future: 오늘부터)
  const min = today && range === "future" ? today : null;
  const max = today && range === "past" ? today : null;

  const yearList: number[] = [];
  if (today) {
    if (range === "past") for (let y = today.y; y >= today.y - years; y--) yearList.push(y);
    else for (let y = today.y; y <= today.y + years; y++) yearList.push(y);
  }

  const monthOk = (y: number, m: number) =>
    !(min && y === min.y && m < min.m) && !(max && y === max.y && m > max.m);
  const dayOk = (y: number, m: number, d: number) =>
    d <= daysIn(y, m, lunar) &&
    !(min && y === min.y && m === min.m && d < min.d) &&
    !(max && y === max.y && m === max.m && d > max.d);

  function update(next: { y: number; m: number; d: number }) {
    // 년/월을 바꿔 기존 월·일이 범위를 벗어나면 비운다 (예: 2월 30일)
    if (next.y && next.m && !monthOk(next.y, next.m)) next = { ...next, m: 0, d: 0 };
    if (next.y && next.m && next.d && !dayOk(next.y, next.m, next.d)) next = { ...next, d: 0 };
    setParts(next);
    onChange(next.y && next.m && next.d ? `${next.y}-${pad(next.m)}-${pad(next.d)}` : "");
  }

  const months = Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => !parts.y || monthOk(parts.y, m));
  const days =
    parts.y && parts.m
      ? Array.from({ length: 31 }, (_, i) => i + 1).filter((d) => dayOk(parts.y, parts.m, d))
      : Array.from({ length: lunar ? 30 : 31 }, (_, i) => i + 1);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span id={`${id}-label`} className="label">{label}</span>
        {(parts.y || parts.m || parts.d) ? (
          <button
            type="button"
            onClick={() => update({ y: 0, m: 0, d: 0 })}
            className="link"
            aria-label={`${label} 지우기`}
          >
            지우기
          </button>
        ) : null}
      </div>
      <div className="flex gap-2" role="group" aria-labelledby={`${id}-label`}>
        <select
          id={id}
          aria-label={`${label} 년`}
          value={parts.y || ""}
          disabled={!today}
          onChange={(e) => update({ ...parts, y: Number(e.target.value) })}
          className={`${selectCls} flex-[1.4]`}
        >
          <option value="">년</option>
          {yearList.map((y) => <option key={y} value={y}>{y}년</option>)}
        </select>
        <select
          aria-label={`${label} 월`}
          value={parts.m || ""}
          disabled={!today}
          onChange={(e) => update({ ...parts, m: Number(e.target.value) })}
          className={selectCls}
        >
          <option value="">월</option>
          {months.map((m) => <option key={m} value={m}>{m}월</option>)}
        </select>
        <select
          aria-label={`${label} 일`}
          value={parts.d || ""}
          disabled={!today}
          onChange={(e) => update({ ...parts, d: Number(e.target.value) })}
          className={selectCls}
        >
          <option value="">일</option>
          {days.map((d) => <option key={d} value={d}>{d}일</option>)}
        </select>
      </div>
    </div>
  );
}
