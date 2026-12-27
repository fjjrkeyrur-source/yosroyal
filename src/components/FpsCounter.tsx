import React, { useEffect, useRef } from 'react';
import { getGlobalTargetFps, getMeasuredEngineFps } from '../game/frameScheduler';

export const FpsCounter: React.FC = () => {
  const valueRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    let active = true;
    let timerId = 0;
    let rafId = 0;
    let fallbackFrames = 0;
    let windowStart = performance.now();

    const updateDom = (fps: number) => {
      const el = valueRef.current;
      if (!el) return;
      el.textContent = String(fps);
      el.style.color =
        fps >= 120 ? '#22d3ee' : fps >= 75 ? '#38bdf8' : fps >= 58 ? '#34d399' : fps >= 35 ? '#fbbf24' : '#fb7185';
    };

    const tick = () => {
      if (!active) return;
      const now = performance.now();
      const engineFps = getMeasuredEngineFps(now);
      if (engineFps !== null && engineFps > 0) {
        updateDom(engineFps);
        fallbackFrames = 0;
        windowStart = now;
        timerId = window.setTimeout(tick, 220);
        return;
      }

      // Fallback loop when no main 3D canvas is active: respects uncapped mode cleanly
      fallbackFrames++;
      const elapsed = now - windowStart;
      if (elapsed >= 250) {
        const fps = Math.max(0, Math.round((fallbackFrames * 1000) / elapsed));
        fallbackFrames = 0;
        windowStart = now;
        updateDom(fps);
      }

      const cap = getGlobalTargetFps();
      if (document.hidden || cap === 30 || cap === 60) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        timerId = window.setTimeout(tick, 0);
      }
    };

    timerId = window.setTimeout(tick, 120);
    return () => {
      active = false;
      window.clearTimeout(timerId);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      dir="ltr"
      aria-label="FPS"
      className="fixed bottom-2 right-2 z-[90] pointer-events-none select-none px-2 py-0.5 rounded bg-black/75 border border-white/15 font-mono text-[11px] font-bold leading-none tabular-nums flex items-center gap-1"
    >
      <span ref={valueRef} style={{ color: '#22d3ee' }}>
        --
      </span>
      <span className="text-[10px] text-slate-300">FPS</span>
    </div>
  );
};
