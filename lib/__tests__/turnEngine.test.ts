import { describe, expect, it } from "vitest";
import { pickNextSpeaker } from "../turnEngine";
import { PersonaId } from "../types";

const ALL: PersonaId[] = ["empath_f", "analyst_t", "realist_t", "idealist_f", "critic_t", "optimist_f", "fortune_teller"];

describe("랜덤 모드", () => {
  it("직전 두 AI 발언자를 제외한다 (1000회 반복)", () => {
    for (let i = 0; i < 1000; i++) {
      const recent: PersonaId[] = ["critic_t", "analyst_t"];
      const next = pickNextSpeaker({ participants: ALL, turnMode: "random", completedTurns: 5, recentAiSpeakers: recent });
      expect(recent).not.toContain(next);
      expect(ALL).toContain(next);
    }
  });

  it("남은 후보 전원이 선택될 수 있다 (무작위성)", () => {
    const seen = new Set<PersonaId>();
    for (let i = 0; i < 2000; i++) {
      seen.add(pickNextSpeaker({ participants: ALL, turnMode: "random", completedTurns: 3, recentAiSpeakers: ["empath_f", "realist_t"] }));
    }
    expect(seen.size).toBe(5);
  });

  it("긴 시뮬레이션에서 연속 3회 내 같은 화자가 반복되지 않는다", () => {
    const recent: PersonaId[] = [];
    const history: PersonaId[] = [];
    for (let t = 0; t < 500; t++) {
      const s = pickNextSpeaker({ participants: ALL, turnMode: "random", completedTurns: t, recentAiSpeakers: recent.slice(-2) });
      history.push(s);
      recent.push(s);
    }
    for (let i = 2; i < history.length; i++) {
      expect(history[i]).not.toBe(history[i - 1]);
      expect(history[i]).not.toBe(history[i - 2]);
    }
  });

  it("참여자가 2명이면 교대로 발언한다", () => {
    const p: PersonaId[] = ["empath_f", "critic_t"];
    const recent: PersonaId[] = [];
    const history: PersonaId[] = [];
    for (let t = 0; t < 20; t++) {
      const s = pickNextSpeaker({ participants: p, turnMode: "random", completedTurns: t, recentAiSpeakers: recent.slice(-2) });
      history.push(s);
      recent.push(s);
    }
    for (let i = 1; i < history.length; i++) expect(history[i]).not.toBe(history[i - 1]);
  });

  it("참여자가 1명이면 같은 페르소나가 계속 발언한다", () => {
    for (let t = 0; t < 10; t++) {
      expect(
        pickNextSpeaker({ participants: ["realist_t"], turnMode: "random", completedTurns: t, recentAiSpeakers: ["realist_t", "realist_t"] })
      ).toBe("realist_t");
    }
  });

  it("참여자가 3명이면 직전 2명 제외 후 남은 1명이 확정된다", () => {
    const p: PersonaId[] = ["empath_f", "critic_t", "optimist_f"];
    expect(pickNextSpeaker({ participants: p, turnMode: "random", completedTurns: 2, recentAiSpeakers: ["empath_f", "critic_t"] })).toBe("optimist_f");
  });
});

describe("순차 모드", () => {
  it("선택된 순서를 반복한다", () => {
    const p: PersonaId[] = ["critic_t", "empath_f", "analyst_t"];
    const got = Array.from({ length: 7 }, (_, t) =>
      pickNextSpeaker({ participants: p, turnMode: "sequential", completedTurns: t, recentAiSpeakers: [] })
    );
    expect(got).toEqual(["critic_t", "empath_f", "analyst_t", "critic_t", "empath_f", "analyst_t", "critic_t"]);
  });

  it("실패로 completedTurns가 늘지 않으면 같은 화자가 다시 시도한다", () => {
    const p: PersonaId[] = ["critic_t", "empath_f"];
    const a = pickNextSpeaker({ participants: p, turnMode: "sequential", completedTurns: 1, recentAiSpeakers: ["critic_t"] });
    const b = pickNextSpeaker({ participants: p, turnMode: "sequential", completedTurns: 1, recentAiSpeakers: ["critic_t"] });
    expect(a).toBe("empath_f");
    expect(b).toBe("empath_f");
  });
});
