import React, { useEffect, useState } from 'react';
import { Crown, FastForward } from 'lucide-react';
import type { Language } from '../game/types';

interface YoskiroLobbyIntroProps {
  lang: Language;
  isQueen?: boolean;
  onComplete: () => void;
}

export const YoskiroLobbyIntro: React.FC<YoskiroLobbyIntroProps> = ({ lang, isQueen, onComplete }) => {
  const [phase, setPhase] = useState<'portal' | 'title' | 'emblem' | 'exit'>('portal');

  useEffect(() => {
    const t1 = window.setTimeout(() => setPhase('title'), 900);
    const t2 = window.setTimeout(() => setPhase('emblem'), 2400);
    const t3 = window.setTimeout(() => setPhase('exit'), 3800);
    const t4 = window.setTimeout(() => onComplete(), 4400);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [onComplete]);

  return (
    <div
      className={`fixed inset-0 z-[95] flex items-center justify-center overflow-hidden bg-[#04030a] transition-opacity duration-500 ${
        phase === 'exit' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      onClick={onComplete}
    >
      {/* Subtle Loading Art Backdrop */}
      <img
        src="/src/assets/images/yoskiro_loading_screen_1798117291998.jpg"
        alt="YOSKIRO — The Forbidden King"
        referrerPolicy="no-referrer"
        className={`absolute inset-0 w-full h-full object-cover transition-transform duration-[4200ms] ease-out ${
          phase === 'portal' ? 'scale-110 opacity-30' : 'scale-100 opacity-50'
        }`}
      />

      {/* Obsidian Vignette */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(168,85,247,0.28),rgba(4,3,10,0.86)_62%,#030207_100%)]" />

      {/* Rotating Golden-Violet Energy Rings */}
      <div
        className="absolute w-[340px] h-[340px] sm:w-[540px] sm:h-[540px] rounded-full border border-amber-400/50 transition-transform duration-[3200ms]"
        style={{
          transform: phase === 'portal' ? 'scale(0.6) rotate(0deg)' : 'scale(1.05) rotate(120deg)',
          boxShadow: '0 0 80px rgba(168,85,247,0.45), inset 0 0 50px rgba(234,179,8,0.28)',
        }}
      />
      <div
        className="absolute w-[260px] h-[260px] sm:w-[410px] sm:h-[410px] rounded-full border-2 border-dashed border-purple-400/60 transition-transform duration-[3600ms]"
        style={{
          transform: phase === 'portal' ? 'scale(0.5) rotate(0deg)' : 'scale(1) rotate(-180deg)',
        }}
      />

      {/* Cosmic Portal Core */}
      <div
        className="absolute w-[180px] h-[180px] sm:w-[270px] sm:h-[270px] rounded-full transition-all duration-1000"
        style={{
          background:
            'radial-gradient(circle, rgba(250,204,21,0.35) 0%, rgba(168,85,247,0.42) 38%, rgba(4,3,10,0) 72%)',
          transform: phase === 'portal' ? 'scale(0.3)' : 'scale(1.45)',
        }}
      />

      {/* Center Cinematic Reveal */}
      <div className="relative z-10 flex flex-col items-center text-center px-6 select-none">
        {/* Rotating Crown Emblem */}
        <div
          className="mb-4 w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border border-amber-300/65 bg-[#090612]/90 flex items-center justify-center shadow-[0_0_50px_rgba(234,179,8,0.5)] transition-all duration-700"
          style={{
            transform: phase === 'portal' ? 'scale(0.4) rotateY(180deg)' : 'scale(1) rotateY(0deg)',
          }}
        >
          <Crown className="w-8 h-8 sm:w-10 sm:h-10 text-amber-300" />
        </div>

        {/* Title Reveal: YOSKIRO */}
        <div
          className={`transition-all duration-700 ${
            phase === 'title' || phase === 'emblem' || phase === 'exit'
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-6'
          }`}
        >
          <div className="text-[10px] sm:text-xs font-black tracking-[0.38em] text-amber-300 uppercase mb-1.5">
            ULTRA SECRET MYTHIC · ONE OF ONE LEGEND
          </div>
          <h1
            className="font-display font-black text-5xl sm:text-7xl tracking-[0.18em] text-transparent bg-clip-text bg-gradient-to-b from-amber-100 via-amber-300 to-purple-400"
            style={{ textShadow: '0 8px 40px rgba(168,85,247,0.55)' }}
          >
            YOSKIRO
          </h1>
          <div className="mt-1.5 text-xs sm:text-base font-extrabold tracking-[0.3em] text-purple-100 uppercase">
            {isQueen
              ? lang === 'ar'
                ? 'الملكة المحظورة'
                : 'THE FORBIDDEN QUEEN'
              : lang === 'ar'
                ? 'الملك المحظور'
                : 'THE FORBIDDEN KING'}
          </div>
        </div>

        {/* Emblem Reveal: YOSBROS ROYALE */}
        <div
          className={`mt-6 transition-all duration-700 ${
            phase === 'emblem' || phase === 'exit'
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-4'
          }`}
        >
          <div className="px-5 py-1.5 rounded-md border border-amber-400/50 bg-[#08050f]/92 text-amber-300 font-display font-black tracking-[0.28em] text-xs sm:text-sm">
            YOSBROS <span className="text-white">ROYALE</span>
          </div>
        </div>
      </div>

      {/* Skip Hint */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onComplete();
        }}
        className="absolute bottom-6 end-6 z-20 flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0d0919]/92 border border-amber-400/40 text-amber-100 text-xs font-bold hover:border-amber-300"
      >
        <FastForward className="w-3.5 h-3.5" />
        <span>{lang === 'ar' ? 'تخطي المقدمة' : 'Skip Intro'}</span>
      </button>
    </div>
  );
};
