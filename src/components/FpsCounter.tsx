import React, { useEffect, useRef } from 'react';

export const FpsCounter: React.FC = () => {
  const valueRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    let frames = 0;
    let windowStart = performance.now();
    let active = true;

    const tick = (now: number) => {
      if (!active) return;
      frames++;
      const elapsed = now - windowStart;
      if (elapsed >= 250) {
        const fps = Math.max(0, Math.round((frames * 1000) / elapsed));
        frames = 0;
        windowStart = now;
        const el = valueRef.current;
        if (el) {
          el.textContent = String(fps);
          el.style.color = fps >= 90 ? '#22d3ee' : fps >= 58 ? '#34d399' : fps >= 35 ? '#fbbf24' : '#fb7185';
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      active = false;
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      dir="ltr"
      aria-label="FPS"
      className="fixed bottom-2 right-2 z-[90] pointer-events-none select-none px-2 py-0.5 rounded bg-black/75 border border-white/15 font-mono text-[11px] font-bold leading-none tabular-nums flex items-center gap-1"
    >
      <span ref={valueRef} style={{ color: '#34d399' }}>
        --
      </span>
      <span className="text-[10px] text-slate-300">FPS</span>
    </div>
  );
};
