"use client";

import { useEffect, useRef } from "react";

/**
 * 화면 전체에 걸친 가벼운 모션.
 * - 커서를 따라오는 링
 * - [data-gaze] 캐릭터의 눈동자가 커서를 바라봄
 * - [data-scout] 마스코트가 커서 쪽으로 살짝 따라옴
 * <html class="paused"> 이거나 '동작 줄이기' 설정이면 멈춘다.
 */
export default function MotionLayer() {
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ring = ringRef.current;
    if (!ring) return;
    const root = document.documentElement;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!fine) return;

    const ptr = { x: innerWidth / 2, y: innerHeight / 2, seen: false };
    const rp = { x: ptr.x, y: ptr.y };
    const sp = { x: 0, y: 0 };
    let dirty = false;
    let running = false;
    let raf = 0;

    const loop = () => {
      if (reduce.matches || root.classList.contains("paused")) {
        running = false;
        return;
      }
      running = true;

      rp.x += (ptr.x - rp.x) * 0.2;
      rp.y += (ptr.y - rp.y) * 0.2;
      ring.style.transform = `translate3d(${rp.x}px, ${rp.y}px, 0)`;

      let scoutMoving = false;
      const scout = document.querySelector<HTMLElement>("[data-scout]");
      if (scout && scout.offsetParent) {
        const r = scout.getBoundingClientRect();
        const hx = r.left + r.width / 2 - sp.x;
        const hy = r.top + r.height / 2 - sp.y;
        const tx = Math.max(-30, Math.min(30, (ptr.x - hx) * 0.12));
        const ty = Math.max(-18, Math.min(18, (ptr.y - hy) * 0.12));
        sp.x += (tx - sp.x) * 0.06;
        sp.y += (ty - sp.y) * 0.06;
        scout.style.transform = `translate3d(${sp.x}px, ${sp.y}px, 0) rotate(${sp.x * 0.08}deg)`;
        scoutMoving = Math.abs(tx - sp.x) + Math.abs(ty - sp.y) > 0.2;
      } else {
        sp.x = 0;
        sp.y = 0;
      }

      if (dirty) {
        dirty = false;
        document.querySelectorAll<HTMLElement>(".buddy[data-gaze]").forEach((g) => {
          const r = g.getBoundingClientRect();
          if (!r.width) return;
          const dx = ptr.x - (r.left + r.width / 2);
          const dy = ptr.y - (r.top + r.height / 2);
          const d = Math.hypot(dx, dy) || 1;
          const k = Math.min(1, d / 260) * 5;
          g.style.setProperty("--ex", `${((dx / d) * k).toFixed(2)}px`);
          g.style.setProperty("--ey", `${((dy / d) * k).toFixed(2)}px`);
        });
      }

      const ringMoving = Math.abs(ptr.x - rp.x) + Math.abs(ptr.y - rp.y) > 0.2;
      if (ringMoving || scoutMoving || dirty) raf = requestAnimationFrame(loop);
      else running = false;
    };

    const onMove = (e: PointerEvent) => {
      if (reduce.matches || root.classList.contains("paused") || e.pointerType === "touch") return;
      ptr.x = e.clientX;
      ptr.y = e.clientY;
      dirty = true;
      if (!ptr.seen && fine) {
        ptr.seen = true;
        rp.x = ptr.x;
        rp.y = ptr.y;
        ring.classList.add("on");
      }
      const t = e.target as Element | null;
      ring.classList.toggle("big", !!t?.closest?.(".bz, .pick, a, button, label, summary"));
      if (!running) loop();
    };
    const onLeave = () => {
      ring.classList.remove("on");
      ptr.seen = false;
    };

    addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => {
      removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(raf);
    };
  }, []);

  return <div ref={ringRef} className="cursor-ring" aria-hidden />;
}
