import React, { useState } from 'react';
import { Award, Calendar, CheckCircle2, Code2, Sparkles, Video, X } from 'lucide-react';
import { PARTNER_LEVEL_META, type PartnerBadgePublic } from '../game/partnerApi';
import type { Language } from '../game/types';

interface GoldenYBadgeProps {
  badge: PartnerBadgePublic;
  lang: Language;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showLabel?: boolean;
}

const SIZE_MAP = {
  xs: { outer: 'w-4 h-4', letter: 'text-[9px]', ring: 'border' },
  sm: { outer: 'w-5 h-5', letter: 'text-[11px]', ring: 'border-[1.5px]' },
  md: { outer: 'w-7 h-7', letter: 'text-sm', ring: 'border-2' },
  lg: { outer: 'w-14 h-14', letter: 'text-2xl', ring: 'border-[3px]' },
};

/**
 * Official 3D luxury Gold & Black "Y GOLD PARTNER" circular badge with animated sheen.
 * Clicking opens the verified partner details card (approval date, rank, type, achievements).
 */
export const GoldenYBadge: React.FC<GoldenYBadgeProps> = ({ badge, lang, size = 'sm', showLabel = false }) => {
  const [open, setOpen] = useState(false);
  if (!badge.verified) return null;
  const s = SIZE_MAP[size];
  const levelMeta = PARTNER_LEVEL_META[badge.levelId] ?? PARTNER_LEVEL_META.partner;

  return (
    <span className="relative inline-flex items-center align-middle">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        title={`${badge.badgeName} — ${levelMeta.label}`}
        className="group inline-flex items-center gap-1.5 rounded-full focus:outline-none focus:ring-2 focus:ring-amber-300/80"
      >
        <span
          className={`relative ${s.outer} rounded-full ${s.ring} border-amber-200 flex items-center justify-center overflow-hidden shrink-0 transition-transform group-hover:scale-110`}
          style={{
            background: 'radial-gradient(circle at 30% 25%, #fde68a 0%, #eab308 32%, #422006 68%, #09070a 100%)',
            boxShadow:
              '0 2px 10px rgba(234,179,8,0.55), inset 0 1.5px 3px rgba(254,249,195,0.85), inset 0 -2px 4px rgba(0,0,0,0.85)',
          }}
        >
          {/* Animated metallic sheen sweep */}
          <span
            className="pointer-events-none absolute -inset-1 opacity-75 animate-pulse"
            style={{
              background: 'linear-gradient(125deg, transparent 28%, rgba(254,249,195,0.72) 50%, transparent 72%)',
            }}
          />
          <span
            className={`relative z-10 font-display font-black ${s.letter} leading-none select-none`}
            style={{
              color: '#fef08a',
              textShadow: '0 1px 2px #000, 0 0 8px rgba(250,204,21,0.9)',
            }}
          >
            Y
          </span>
        </span>
        {showLabel && (
          <span className="text-[10px] sm:text-xs font-black tracking-wide text-amber-300 whitespace-nowrap">
            Y GOLD PARTNER
          </span>
        )}
      </button>

      {open && (
        <div
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={(e) => {
            e.stopPropagation();
            setOpen(false);
          }}
        >
          <div
            className="relative w-full max-w-sm rounded-2xl overflow-hidden bg-gradient-to-b from-[#171024] via-[#0c0b10] to-[#08070a] border-2 border-amber-400/70 shadow-[0_24px_80px_rgba(234,179,8,0.28)] text-start"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute top-3 end-3 p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="p-5 border-b border-amber-400/25 flex items-center gap-3.5 bg-gradient-to-r from-amber-500/15 via-purple-600/15 to-transparent">
              <div
                className="w-16 h-16 rounded-full border-[3px] border-amber-200 flex items-center justify-center shrink-0 relative overflow-hidden"
                style={{
                  background: 'radial-gradient(circle at 30% 25%, #fde68a 0%, #eab308 35%, #422006 70%, #09070a 100%)',
                  boxShadow:
                    '0 4px 24px rgba(234,179,8,0.65), inset 0 2px 4px rgba(254,249,195,0.9), inset 0 -3px 6px rgba(0,0,0,0.9)',
                }}
              >
                <span
                  className="font-display font-black text-3xl leading-none"
                  style={{ color: '#fef08a', textShadow: '0 2px 4px #000, 0 0 12px rgba(250,204,21,1)' }}
                >
                  Y
                </span>
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-black text-base text-white truncate">{badge.displayName}</span>
                  <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
                </div>
                <div className="text-[11px] font-black text-amber-300 tracking-wider">Y GOLD PARTNER</div>
                <div className={`inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded text-[10px] font-bold border ${levelMeta.bg} ${levelMeta.border} ${levelMeta.color}`}>
                  <Award className="w-3 h-3" />
                  {levelMeta.label}
                </div>
              </div>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                  <div className="text-[10px] text-slate-400">
                    {lang === 'ar' ? 'نوع الشراكة' : 'Partner Type'}
                  </div>
                  <div className="mt-0.5 font-bold text-white flex items-center gap-1">
                    {badge.partnerType === 'developer' ? (
                      <>
                        <Code2 className="w-3.5 h-3.5 text-purple-300" />
                        {lang === 'ar' ? 'مطور ألعاب' : 'Game Dev'}
                      </>
                    ) : (
                      <>
                        <Video className="w-3.5 h-3.5 text-amber-300" />
                        {lang === 'ar' ? 'صانع محتوى' : 'Creator'}
                      </>
                    )}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                  <div className="text-[10px] text-slate-400">
                    {lang === 'ar' ? 'تاريخ الاعتماد' : 'Approved On'}
                  </div>
                  <div className="mt-0.5 font-mono font-bold text-amber-200 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {badge.grantedAt.slice(0, 10)}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-white/5 border border-amber-400/20 space-y-1.5">
                <div className="text-[10px] font-bold text-amber-300 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  {lang === 'ar' ? 'إنجازات الشريك' : 'Partner Achievements'}
                </div>
                {badge.achievements.slice(0, 4).map((ach, i) => (
                  <div key={i} className="text-[11px] text-slate-200 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                    <span>{ach[lang]}</span>
                  </div>
                ))}
              </div>

              <div className="text-center font-mono text-[10px] text-slate-400">
                Partner ID: {badge.partnerId}
              </div>
            </div>
          </div>
        </div>
      )}
    </span>
  );
};
