import React, { useEffect, useState } from 'react';
import {
  ArrowUpCircle,
  Calendar,
  Check,
  Clock,
  Crown,
  Flame,
  Gem,
  Gift,
  HelpCircle,
  History,
  Info,
  Layers,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Ticket,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import tokenEmblemImg from '../assets/images/yos_luck_token_emblem_1798288714879.jpg';
import evoVaultBannerImg from '../assets/images/yos_evo_vault_banner_1798288714798.jpg';
import neonArenaBannerImg from '../assets/images/yos_luck_bg_neon_1798288714403.jpg';
import timeCollapseBannerImg from '../assets/images/yos_event_time_collapse_1798288715308.jpg';
import {
  RARITY_META,
  type EvoVaultItem,
  type ExchangeCatalogItem,
  type LuckEventView,
  type LuckHistoryEntry,
  type LuckMission,
  type LuckPlayerProfile,
  type LuckRarity,
  type LuckWheelView,
  type MagicCubeCatalogItem,
} from '../game/luckyRoyaleApi';
import { COSMETIC_MAP } from '../game/data';
import { LuckHeroShowcase3D } from './LuckHeroShowcase3D';
import type { Language } from '../game/types';

function formatCountdown(endIso: string): string {
  const diff = Math.max(0, new Date(endIso).getTime() - Date.now());
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff % 86400000) / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  return `${d}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
}

function getSlotIcon(slot: string): string {
  switch (slot) {
    case 'skin': return '♛';
    case 'emote': return '✦';
    case 'glider': return '◈';
    case 'pickaxe': return '⚔';
    case 'backbling': return '❖';
    case 'wrap': return '◆';
    case 'evo_mat': return '▲';
    case 'ticket': return '▣';
    default: return '⬢';
  }
}

export const TokenIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <img
    src={tokenEmblemImg}
    alt="YOS Token"
    referrerPolicy="no-referrer"
    className={`${className} rounded-full object-cover border border-amber-400/60 shrink-0`}
  />
);

export const MagicCubeIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 64 64" className={`${className} shrink-0 drop-shadow-[0_0_10px_rgba(56,189,248,0.8)]`} aria-hidden="true">
    <defs>
      <linearGradient id="mcTop" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#e0f2fe" />
        <stop offset="55%" stopColor="#38bdf8" />
        <stop offset="100%" stopColor="#0284c7" />
      </linearGradient>
      <linearGradient id="mcLeft" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#0ea5e9" />
        <stop offset="100%" stopColor="#1e3a8a" />
      </linearGradient>
      <linearGradient id="mcRight" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#7dd3fc" />
        <stop offset="100%" stopColor="#0369a1" />
      </linearGradient>
    </defs>
    {/* Outer glowing cube silhouette */}
    <polygon points="32,6 56,19 32,32 8,19" fill="url(#mcTop)" stroke="#bae6fd" strokeWidth="1.5" />
    <polygon points="8,19 32,32 32,58 8,45" fill="url(#mcLeft)" stroke="#38bdf8" strokeWidth="1.5" />
    <polygon points="56,19 32,32 32,58 56,45" fill="url(#mcRight)" stroke="#7dd3fc" strokeWidth="1.5" />
    {/* Rubik grid cuts + radiant inner core */}
    <line x1="20" y1="12.5" x2="44" y2="25.5" stroke="#082f49" strokeOpacity="0.65" strokeWidth="1.3" />
    <line x1="44" y1="12.5" x2="20" y2="25.5" stroke="#082f49" strokeOpacity="0.65" strokeWidth="1.3" />
    <line x1="20" y1="25.5" x2="20" y2="51.5" stroke="#082f49" strokeOpacity="0.65" strokeWidth="1.3" />
    <line x1="44" y1="25.5" x2="44" y2="51.5" stroke="#082f49" strokeOpacity="0.65" strokeWidth="1.3" />
    <line x1="8" y1="32" x2="32" y2="45" stroke="#082f49" strokeOpacity="0.65" strokeWidth="1.3" />
    <line x1="56" y1="32" x2="32" y2="45" stroke="#082f49" strokeOpacity="0.65" strokeWidth="1.3" />
    <polygon points="32,16 39,19.5 32,23 25,19.5" fill="#ffffff" fillOpacity="0.85" />
  </svg>
);

export const CubeFragmentIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 48 48" className={`${className} shrink-0 drop-shadow-[0_0_8px_rgba(56,189,248,0.75)]`} aria-hidden="true">
    <polygon points="24,4 40,18 28,44 10,28" fill="#0284c7" stroke="#bae6fd" strokeWidth="1.6" />
    <polygon points="24,4 40,18 24,25 14,16" fill="#7dd3fc" />
    <polygon points="14,16 24,25 28,44 10,28" fill="#0369a1" />
    <polygon points="24,13 31,19 24,24 19,18" fill="#e0f2fe" fillOpacity="0.9" />
  </svg>
);

// ---------------------------------------------------------------------------
// PURCHASE CONFIRMATION MODAL
// ---------------------------------------------------------------------------
export const PurchaseConfirmModal: React.FC<{
  lang: Language;
  mode: 'single' | 'ten_plus_one';
  priceGems: number;
  wheelTitle: string;
  onConfirm: (dontAskAgain: boolean) => void;
  onCancel: () => void;
}> = ({ lang, mode, priceGems, wheelTitle, onConfirm, onCancel }) => {
  const [dontAsk, setDontAsk] = useState(false);
  return (
    <div className="fixed inset-0 z-[70] bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-amber-400/50 bg-[#0d1412] shadow-[0_0_60px_rgba(34,197,94,0.28)] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-[#13221c] to-[#0d1412] border-b border-emerald-400/25">
          <h3 className="font-display font-black text-sm tracking-wide text-amber-300">
            {lang === 'ar' ? 'تأكيد السحب' : 'PURCHASE CONFIRMATION'}
          </h3>
          <button onClick={onCancel} className="p-1 rounded-lg hover:bg-white/10 text-slate-300">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 text-center space-y-5">
          <div className="mx-auto w-24 h-24 rounded-2xl bg-gradient-to-br from-emerald-500/25 via-[#0f1c16] to-amber-500/20 border border-emerald-400/40 flex items-center justify-center shadow-[0_0_30px_rgba(34,197,94,0.3)]">
            <TokenIcon className="w-16 h-16" />
          </div>
          <div className="space-y-1">
            <div className="text-base font-extrabold text-white">
              {mode === 'ten_plus_one'
                ? lang === 'ar'
                  ? 'هل تريد تأكيد 10+1 سحبات؟'
                  : 'Confirm to spin 10+1 times?'
                : lang === 'ar'
                  ? 'هل تريد تأكيد سحب واحد؟'
                  : 'Confirm to spin 1 time?'}
            </div>
            <div className="text-xs text-emerald-300/90">{wheelTitle}</div>
          </div>
          <button
            onClick={() => onConfirm(dontAsk)}
            className="w-full py-3 px-6 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:brightness-110 text-slate-950 font-black text-base flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(250,204,21,0.35)] transition-transform active:scale-[0.98]"
          >
            <Gem className="w-5 h-5 text-sky-900" />
            <span className="font-num">{priceGems.toLocaleString()}</span>
          </button>
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dontAsk}
              onChange={(e) => setDontAsk(e.target.checked)}
              className="rounded border-slate-500 bg-black/40 accent-emerald-400"
            />
            <span>{lang === 'ar' ? 'لا تذكّرني مجدداً' : "Don't remind me again"}</span>
          </label>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// GOLDEN LOW-POLY CRYSTAL "CONGRATULATIONS" BANNER (MATCHES REFERENCE)
// ---------------------------------------------------------------------------
const RARE_SPLASH_TIERS = new Set<string>([
  'rare',
  'epic',
  'legendary',
  'mythic',
  'evo',
  'ultra_mythic',
]);

const CongratsCrystalBanner: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <div
    className={`relative w-full flex items-center justify-center overflow-visible ${
      compact ? 'h-16 sm:h-[72px]' : 'h-24 sm:h-32 md:h-36'
    }`}
  >
    {/* Full-width golden glow ribbon stretching edge-to-edge */}
    <div
      className={`absolute inset-x-0 ${compact ? 'h-12 sm:h-14' : 'h-20 sm:h-24 md:h-28'} ${
        compact ? '' : 'animate-congrats-ribbon'
      }`}
      style={{
        background:
          'linear-gradient(90deg, rgba(161,98,7,0) 0%, rgba(217,119,6,0.52) 18%, rgba(245,158,11,0.72) 50%, rgba(217,119,6,0.52) 82%, rgba(161,98,7,0) 100%)',
        borderTop: '2px solid rgba(254, 240, 138, 0.85)',
        borderBottom: '2px solid rgba(254, 240, 138, 0.85)',
        boxShadow: '0 0 38px rgba(245, 158, 11, 0.55)',
      }}
    />

    {/* Diagonal shard glow behind center prism */}
    {!compact && (
      <svg
        viewBox="0 0 800 220"
        className="pointer-events-none absolute w-[680px] sm:w-[820px] max-w-[98vw] h-auto opacity-80"
        aria-hidden="true"
      >
        <polygon points="390,10 315,110 355,110" fill="#facc15" fillOpacity="0.45" />
        <polygon points="410,10 485,110 445,110" fill="#f59e0b" fillOpacity="0.38" />
        <polygon points="240,195 360,112 315,112" fill="#f59e0b" fillOpacity="0.35" />
        <polygon points="560,195 440,112 485,112" fill="#fbbf24" fillOpacity="0.35" />
        <circle cx="290" cy="48" r="3" fill="#fef9c3" />
        <circle cx="520" cy="54" r="2.5" fill="#fde047" />
        <circle cx="430" cy="184" r="3" fill="#fef08a" />
        <circle cx="330" cy="176" r="2" fill="#fef9c3" />
        <circle cx="600" cy="145" r="2.5" fill="#fde047" />
        <circle cx="205" cy="148" r="2.5" fill="#fef08a" />
      </svg>
    )}

    {/* Center faceted low-poly golden trapezoid prism */}
    <svg
      viewBox="0 0 700 132"
      preserveAspectRatio="none"
      className={`relative z-10 ${
        compact
          ? 'w-[92%] max-w-[560px] h-14 sm:h-[62px]'
          : 'w-[92vw] max-w-[780px] h-[88px] sm:h-[112px] md:h-[128px] animate-congrats-prism'
      } drop-shadow-[0_4px_24px_rgba(245,158,11,0.75)]`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="cgGoldEdge" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="50%" stopColor="#fef9c3" />
          <stop offset="100%" stopColor="#fde047" />
        </linearGradient>
      </defs>
      {/* Base trapezoid body */}
      <polygon points="56,2 644,2 698,130 2,130" fill="#f59e0b" />
      {/* Sharp low-poly crystal facets matching reference */}
      <polygon points="56,2 195,2 130,78 2,130" fill="#facc15" />
      <polygon points="56,2 130,78 38,68" fill="#fef08a" fillOpacity="0.65" />
      <polygon points="130,78 2,130 175,130" fill="#ea580c" fillOpacity="0.58" />
      <polygon points="195,2 130,78 265,98" fill="#fbbf24" />
      <polygon points="195,2 350,2 265,98" fill="#f59e0b" />
      <polygon points="130,78 265,98 175,130" fill="#facc15" />
      <polygon points="350,2 440,86 265,98" fill="#fde047" fillOpacity="0.88" />
      <polygon points="265,98 440,86 385,130 175,130" fill="#d97706" fillOpacity="0.72" />
      <polygon points="350,2 515,2 440,86" fill="#fbbf24" />
      <polygon points="515,2 590,74 440,86" fill="#f59e0b" />
      <polygon points="440,86 590,74 545,130 385,130" fill="#facc15" />
      <polygon points="515,2 644,2 590,74" fill="#fde047" />
      <polygon points="644,2 698,130 590,74" fill="#ea580c" fillOpacity="0.72" />
      <polygon points="590,74 698,130 545,130" fill="#fbbf24" />
      {/* Subtle diagonal glass sheen highlight */}
      <polygon points="180,2 238,2 182,130 132,130" fill="#ffffff" fillOpacity="0.16" />
      {/* Crisp glowing top & bottom bevel lines */}
      <line x1="56" y1="2" x2="644" y2="2" stroke="url(#cgGoldEdge)" strokeWidth="3.5" />
      <line x1="2" y1="130" x2="698" y2="130" stroke="url(#cgGoldEdge)" strokeWidth="3.5" />
    </svg>

    {/* Crisp bold italic white CONGRATULATIONS lettering */}
    <span
      className={`absolute z-20 select-none font-display font-black uppercase text-white whitespace-nowrap ${
        compact
          ? 'text-2xl sm:text-3xl tracking-[0.08em] -skew-x-10'
          : 'text-3xl sm:text-5xl md:text-[62px] tracking-[0.09em] animate-congrats-text'
      }`}
      style={{
        textShadow:
          '0 3px 0 rgba(180,83,9,0.75), 0 6px 20px rgba(120,53,15,0.65), 0 0 18px rgba(255,255,255,0.35)',
        transform: 'skewX(-10deg)',
      }}
    >
      CONGRATULATIONS
    </span>
  </div>
);

// ---------------------------------------------------------------------------
// CONGRATULATIONS CELEBRATION MODAL (SINGLE & 10+1 GRID)
// ---------------------------------------------------------------------------
export const CongratulationsModal: React.FC<{
  lang: Language;
  results: LuckHistoryEntry[];
  totalTokensEarned: number;
  singlePriceGems: number;
  tenPriceGems: number;
  wheelMode: 'single' | 'ten_plus_one' | 'free';
  onConfirm: () => void;
  onEquip: (cosmeticId: string, slot: LuckHistoryEntry['slot']) => void;
  onShare: (item: LuckHistoryEntry) => void;
  onNextSpin: (mode: 'single' | 'ten_plus_one') => void;
}> = ({
  lang,
  results,
  totalTokensEarned,
  singlePriceGems,
  tenPriceGems,
  wheelMode,
  onConfirm,
  onEquip,
  onShare,
  onNextSpin,
}) => {
  const isMulti = results.length > 1;
  const bestItem = [...results].sort((a, b) => {
    const order = { common: 1, uncommon: 2, rare: 3, epic: 4, legendary: 5, mythic: 6, evo: 7, ultra_mythic: 8 };
    return (order[b.rarity] || 0) - (order[a.rarity] || 0);
  })[0];
  const isRareOrHigher = Boolean(bestItem && RARE_SPLASH_TIERS.has(bestItem.rarity));
  const [showSplash, setShowSplash] = useState(isRareOrHigher);

  useEffect(() => {
    if (!showSplash) return;
    const id = window.setTimeout(() => setShowSplash(false), 1850);
    return () => window.clearTimeout(id);
  }, [showSplash]);

  const rMeta = RARITY_META[bestItem?.rarity || 'common'];
  const bestCosmetic = bestItem?.cosmeticId ? COSMETIC_MAP[bestItem.cosmeticId] : null;
  const equippableBest = results.find(
    (r) =>
      r.cosmeticId &&
      ['skin', 'emote', 'glider', 'pickaxe', 'backbling', 'wrap'].includes(r.slot) &&
      !r.wasDuplicate,
  ) || results.find((r) => r.cosmeticId && ['skin', 'emote', 'glider', 'pickaxe', 'backbling', 'wrap'].includes(r.slot));

  // STAGE 1: Dramatic Full-Width Golden Crystal "CONGRATULATIONS" Splash for Rare+ Wheel Drops
  if (showSplash) {
    return (
      <button
        type="button"
        onClick={() => setShowSplash(false)}
        aria-label="CONGRATULATIONS"
        className="fixed inset-0 z-[85] bg-black/80 flex flex-col items-center justify-center p-0 cursor-pointer border-0"
      >
        <CongratsCrystalBanner />
        <div
          className="mt-6 text-xs sm:text-sm font-black tracking-[0.2em] uppercase"
          style={{ color: rMeta.color, textShadow: `0 0 14px ${rMeta.glow}` }}
        >
          {rMeta[lang]} · {bestItem?.rewardName[lang]}
        </div>
        <div className="mt-3 text-[11px] font-semibold text-amber-200/75">
          {lang === 'ar' ? 'اضغط للمتابعة' : 'Tap to continue'}
        </div>
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-[80] bg-black/85 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div
        className="w-full max-w-4xl rounded-3xl overflow-hidden border border-amber-400/50 bg-[#080f0d] relative"
        style={{ boxShadow: `0 0 80px ${rMeta.glow}` }}
      >
        {/* Top Golden Crystal Banner Header */}
        <div className="relative pt-4 pb-3 text-center bg-gradient-to-b from-amber-500/20 via-amber-500/5 to-transparent border-b border-amber-400/30">
          <CongratsCrystalBanner compact />
          <div className="mt-2 text-xs font-bold text-amber-200/95 flex items-center justify-center gap-3">
            <span>{isMulti ? (lang === 'ar' ? `${results.length} جوائز` : `${results.length} REWARDS`) : rMeta[lang]}</span>
            {totalTokensEarned > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5 text-amber-300 font-num">
                  <TokenIcon className="w-4 h-4" />
                  +{totalTokensEarned} {lang === 'ar' ? 'رموز' : 'TOKENS'}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Reward Body */}
        <div className="p-5 sm:p-7">
          {!isMulti && bestItem ? (
            <div className="flex flex-col md:flex-row items-center gap-6 justify-center">
              <div
                className="w-56 h-56 rounded-2xl border-2 flex flex-col items-center justify-center relative overflow-hidden shrink-0"
                style={{
                  borderColor: rMeta.color,
                  background: `radial-gradient(circle at 50% 40%, ${rMeta.bg}, #060b09 80%)`,
                  boxShadow: `0 0 42px ${rMeta.glow}`,
                }}
              >
                <span className="text-7xl select-none flex items-center justify-center" style={{ color: rMeta.color }}>
                  {bestItem.slot === 'token' ? (
                    <TokenIcon className="w-24 h-24" />
                  ) : bestItem.slot === 'magic_cube' ? (
                    <MagicCubeIcon className="w-28 h-28" />
                  ) : bestItem.slot === 'cube_fragment' ? (
                    <CubeFragmentIcon className="w-24 h-24" />
                  ) : (
                    getSlotIcon(bestItem.slot)
                  )}
                </span>
                {bestItem.amount > 1 && (
                  <span className="mt-2 font-num text-xl font-black text-white">×{bestItem.amount}</span>
                )}
              </div>

              <div className="text-center md:text-start space-y-3 max-w-sm">
                <div className="text-xs font-black tracking-widest" style={{ color: rMeta.color }}>
                  {rMeta[lang]} · {bestItem.slot.toUpperCase().replace('_', ' ')}
                </div>
                <h2 className="text-2xl sm:text-3xl font-display font-black text-white">
                  {bestItem.rewardName[lang]}
                </h2>
                {bestCosmetic && (
                  <p className="text-sm text-slate-300 leading-relaxed">{bestCosmetic.description[lang]}</p>
                )}
                {bestItem.slot === 'magic_cube' && (
                  <div className="p-3 rounded-xl bg-sky-500/15 border border-sky-400/45 text-xs text-sky-100 flex items-center gap-2">
                    <MagicCubeIcon className="w-6 h-6" />
                    <span>
                      {lang === 'ar'
                        ? 'اذهب إلى تبويب «ماجيك كيوب» لاستبداله فوراً بأي حزمة حصرية!'
                        : 'Open the Magic Cube Store tab to redeem any exclusive bundle for 1 Magic Cube!'}
                    </span>
                  </div>
                )}
                {bestItem.slot === 'cube_fragment' && (
                  <div className="p-3 rounded-xl bg-sky-500/15 border border-sky-400/45 text-xs text-sky-100 flex items-center gap-2">
                    <CubeFragmentIcon className="w-5 h-5" />
                    <span>
                      {lang === 'ar'
                        ? 'اجمع 100 جزء مكعب لتحويلها إلى 1 ماجيك كيوب كامل!'
                        : 'Collect 100 Cube Fragments to craft 1 full Magic Cube!'}
                    </span>
                  </div>
                )}
                {bestItem.wasDuplicate && (
                  <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/40 text-xs text-amber-200 flex items-center gap-2">
                    <TokenIcon className="w-5 h-5" />
                    <span>
                      {lang === 'ar'
                        ? `عنصر مكرر — تم تحويله إلى +${bestItem.tokensEarned} رمز YOS للاستبدال!`
                        : `Duplicate converted to +${bestItem.tokensEarned} YOS Tokens!`}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {results.map((rw) => {
                const rm = RARITY_META[rw.rarity] || RARITY_META.common;
                const isHigh = ['legendary', 'mythic', 'ultra_mythic', 'evo'].includes(rw.rarity);
                return (
                  <div
                    key={rw.id}
                    className={`rounded-xl p-2.5 border text-center flex flex-col items-center justify-between gap-1.5 min-h-[118px] relative ${
                      isHigh ? 'scale-[1.03]' : ''
                    }`}
                    style={{
                      borderColor: rm.color,
                      background: `radial-gradient(circle at 50% 35%, ${rm.bg}, #070d0b 85%)`,
                      boxShadow: isHigh ? `0 0 22px ${rm.glow}` : undefined,
                    }}
                  >
                    <div className="text-[10px] font-black tracking-wide" style={{ color: rm.color }}>
                      {rm.en}
                    </div>
                    <div className="text-3xl leading-none flex items-center justify-center">
                      {rw.slot === 'token' ? (
                        <TokenIcon className="w-10 h-10" />
                      ) : rw.slot === 'magic_cube' ? (
                        <MagicCubeIcon className="w-11 h-11" />
                      ) : rw.slot === 'cube_fragment' ? (
                        <CubeFragmentIcon className="w-10 h-10" />
                      ) : (
                        getSlotIcon(rw.slot)
                      )}
                    </div>
                    <div className="w-full">
                      <div className="text-[11px] font-extrabold text-white truncate">{rw.rewardName[lang]}</div>
                      <div className="text-[10px] font-num font-bold text-emerald-300">
                        {rw.wasDuplicate
                          ? `DUP +${rw.tokensEarned}T`
                          : rw.tokensEarned > 0
                            ? `+${rw.tokensEarned} Tokens`
                            : `×${rw.amount}`}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Action Buttons */}
          <div className="mt-7 pt-5 border-t border-white/10 flex flex-wrap items-center justify-center gap-3">
            {equippableBest && equippableBest.cosmeticId && (
              <button
                onClick={() => onEquip(equippableBest.cosmeticId!, equippableBest.slot)}
                className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Check className="w-4 h-4" />
                <span>{lang === 'ar' ? 'تجهيز (EQUIP)' : 'EQUIP'}</span>
              </button>
            )}
            <button
              onClick={() => onShare(bestItem)}
              className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Share2 className="w-4 h-4" />
              <span>{lang === 'ar' ? 'مشاركة' : 'SHARE'}</span>
            </button>
            <button
              onClick={() => onNextSpin(wheelMode === 'ten_plus_one' ? 'ten_plus_one' : 'single')}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:brightness-110 text-slate-950 font-black text-sm flex items-center gap-2 whitespace-nowrap"
            >
              <Gem className="w-4 h-4 text-sky-900" />
              <span>
                {wheelMode === 'ten_plus_one'
                  ? `10+1 SPINS (${tenPriceGems})`
                  : `NEXT SPIN (${singlePriceGems})`}
              </span>
            </button>
            <button
              onClick={onConfirm}
              className="px-7 py-2.5 rounded-xl bg-slate-200 hover:bg-white text-slate-950 font-black text-sm whitespace-nowrap"
            >
              {lang === 'ar' ? 'تأكيد (OK)' : 'CONFIRM'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// TRANSPARENT ODDS / PROBABILITIES TABLE MODAL
// ---------------------------------------------------------------------------
export const OddsTableModal: React.FC<{
  lang: Language;
  wheel: LuckWheelView;
  duplicateTokenValues: Record<LuckRarity, number>;
  onClose: () => void;
}> = ({ lang, wheel, duplicateTokenValues, onClose }) => {
  const byRarity = wheel.rewards.reduce<Record<string, number>>((acc, r) => {
    acc[r.rarity] = Number(((acc[r.rarity] || 0) + r.probabilityPercent).toFixed(2));
    return acc;
  }, {});

  return (
    <div className="fixed inset-0 z-[75] bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[88vh] rounded-2xl border border-emerald-400/40 bg-[#08100d] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-emerald-400/25 bg-[#0d1914]">
          <div className="flex items-center gap-2 font-black text-white text-sm">
            <Info className="w-4 h-4 text-emerald-400" />
            <span>{lang === 'ar' ? `جدول الاحتمالات الشفافة — ${wheel.title.ar}` : `Drop Odds — ${wheel.title.en}`}</span>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-white/10 text-slate-300">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto yos-scroll p-5 space-y-5 text-xs">
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-emerald-100 leading-relaxed">
            <div className="font-black text-emerald-300 mb-1 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>{lang === 'ar' ? 'شفافية كاملة — تحديد النتيجة من الخادم' : '100% Transparent · Server-Authoritative RNG'}</span>
            </div>
            <p>
              {lang === 'ar'
                ? `يتم اختيار كل جائزة مباشرة على الخادم قبل بدء حركة العجلة باستخدام أوزان حقيقية معلنة. ضمان الجائزة الكبرى (Pity): كل ${wheel.pityGuaranteedAt} سحبة تحصل تلقائياً على عنصر من ندرة ${RARITY_META[wheel.pityTargetRarity].ar} أو أعلى.`
                : `Every spin result is computed server-side before the animation starts using the disclosed weights below. Guarantee rule: every ${wheel.pityGuaranteedAt} spins guarantees at least ${RARITY_META[wheel.pityTargetRarity].en} tier.`}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {Object.entries(byRarity).map(([rar, pct]) => {
              const rm = RARITY_META[rar as LuckRarity];
              return (
                <div key={rar} className="p-2.5 rounded-xl border bg-black/30" style={{ borderColor: `${rm.color}55` }}>
                  <div className="font-black text-[10px]" style={{ color: rm.color }}>{rm[lang]}</div>
                  <div className="font-num text-base font-black text-white mt-0.5">{pct}%</div>
                  <div className="text-[10px] text-slate-400">
                    {lang === 'ar' ? `تكرار: ${duplicateTokenValues[rar as LuckRarity]} رمز` : `Dup: ${duplicateTokenValues[rar as LuckRarity]} Tok`}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="bg-white/5 text-slate-300 border-b border-white/10">
                  <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'الجائزة' : 'Reward'}</th>
                  <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'الندرة' : 'Rarity'}</th>
                  <th className="py-2.5 px-3 text-end">{lang === 'ar' ? 'الوزن' : 'Weight'}</th>
                  <th className="py-2.5 px-3 text-end">{lang === 'ar' ? 'الاحتمال الفعلي' : 'True Odds'}</th>
                  <th className="py-2.5 px-3 text-end">{lang === 'ar' ? 'قيمة التكرار' : 'Dup Tokens'}</th>
                </tr>
              </thead>
              <tbody>
                {wheel.rewards.map((rw) => {
                  const rm = RARITY_META[rw.rarity];
                  return (
                    <tr key={rw.id} className="border-b border-white/5 hover:bg-white/5">
                      <td className="py-2 px-3 font-bold text-white">{rw.name[lang]}</td>
                      <td className="py-2 px-3 font-black" style={{ color: rm.color }}>{rm[lang]}</td>
                      <td className="py-2 px-3 text-end font-num text-slate-300">{rw.weight}</td>
                      <td className="py-2 px-3 text-end font-num font-black text-emerald-300">{rw.probabilityPercent}%</td>
                      <td className="py-2 px-3 text-end font-num text-amber-300">{rw.duplicateTokens}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// EXCHANGE CENTER VIEW
// ---------------------------------------------------------------------------
export const ExchangeStoreView: React.FC<{
  lang: Language;
  catalog: ExchangeCatalogItem[];
  profile: LuckPlayerProfile;
  ownedCosmetics: string[];
  busyId: string | null;
  onExchange: (item: ExchangeCatalogItem) => void;
}> = ({ lang, catalog, profile, ownedCosmetics, busyId, onExchange }) => {
  const [filter, setFilter] = useState<'all' | 'skin' | 'emote' | 'gear' | 'materials'>('all');
  const ownedSet = new Set([...ownedCosmetics, ...profile.inventory.cosmeticIds]);

  const filtered = catalog.filter((item) => {
    if (filter === 'all') return true;
    if (filter === 'skin') return item.slot === 'skin';
    if (filter === 'emote') return item.slot === 'emote';
    if (filter === 'gear') return ['backbling', 'glider', 'pickaxe', 'wrap'].includes(item.slot);
    return item.slot === 'evo_mat' || item.slot === 'ticket';
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl border border-amber-400/35 bg-gradient-to-r from-[#131e18] to-[#0a110f]">
        <div className="flex items-center gap-3">
          <TokenIcon className="w-12 h-12" />
          <div>
            <div className="text-xs font-bold text-amber-300">{lang === 'ar' ? 'مركز استبدال رموز YOS' : 'EXCHANGE CENTER'}</div>
            <div className="text-2xl font-num font-black text-white">{profile.exchangeTokens.toLocaleString()} {lang === 'ar' ? 'رمز' : 'Tokens'}</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 bg-black/40 p-1 rounded-xl">
          {[
            ['all', lang === 'ar' ? 'الكل' : 'All'],
            ['skin', lang === 'ar' ? 'سكنات' : 'Skins'],
            ['emote', lang === 'ar' ? 'رقصات' : 'Emotes'],
            ['gear', lang === 'ar' ? 'معدات' : 'Gear'],
            ['materials', lang === 'ar' ? 'مواد EVO' : 'EVO & Tickets'],
          ].map(([id, label]) => (
            <button
              key={id}
              onClick={() => setFilter(id as typeof filter)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                filter === id ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filtered.map((item) => {
          const rm = RARITY_META[item.rarity];
          const owned = Boolean(item.rewardType === 'cosmetic' && item.cosmeticId && ownedSet.has(item.cosmeticId));
          const canAfford = profile.exchangeTokens >= item.tokenPrice;
          return (
            <div
              key={item.id}
              className="rounded-2xl border bg-[#0b1310] p-4 flex flex-col justify-between gap-4 transition-transform hover:-translate-y-0.5"
              style={{ borderColor: `${rm.color}55` }}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-[11px] font-black">
                  <span style={{ color: rm.color }}>{rm[lang]}</span>
                  <span className="text-slate-400">{item.slot.toUpperCase()}</span>
                </div>
                <div
                  className="h-28 rounded-xl flex items-center justify-center text-5xl"
                  style={{ background: `radial-gradient(circle, ${rm.bg}, #060a08 82%)` }}
                >
                  {item.slot === 'evo_mat' ? (
                    <Zap className="w-12 h-12 text-emerald-300" />
                  ) : item.slot === 'ticket' ? (
                    <Ticket className="w-12 h-12 text-sky-300" />
                  ) : (
                    <span style={{ color: rm.color }}>{getSlotIcon(item.slot)}</span>
                  )}
                </div>
                <div>
                  <div className="font-extrabold text-sm text-white">{item.name[lang]}</div>
                  <div className="text-xs text-slate-400 mt-1 line-clamp-2">{item.description[lang]}</div>
                </div>
              </div>

              <button
                disabled={owned || !canAfford || busyId === item.id}
                onClick={() => onExchange(item)}
                className={`w-full py-2.5 px-4 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-colors ${
                  owned
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 cursor-default'
                    : canAfford
                      ? 'bg-gradient-to-r from-amber-400 to-yellow-500 hover:brightness-110 text-slate-950'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                {owned ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'مملوك' : 'OWNED'}</span>
                  </>
                ) : (
                  <>
                    <TokenIcon className="w-4 h-4" />
                    <span className="font-num">{item.tokenPrice}</span>
                    <span>{busyId === item.id ? '...' : lang === 'ar' ? 'استبدال' : 'EXCHANGE'}</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// MAGIC CUBE STORE & FRAGMENT CRAFTING VIEW (FREE FIRE STYLE)
// ---------------------------------------------------------------------------
export const MagicCubeStoreView: React.FC<{
  lang: Language;
  catalog: MagicCubeCatalogItem[];
  profile: LuckPlayerProfile;
  ownedCosmetics: string[];
  busyId: string | null;
  onCraftCube: (count: number) => void;
  onRedeemCube: (item: MagicCubeCatalogItem) => void;
  onEquipSkin: (cosmeticId: string) => void;
  onOpenDiamondWheel: () => void;
}> = ({
  lang,
  catalog,
  profile,
  ownedCosmetics,
  busyId,
  onCraftCube,
  onRedeemCube,
  onEquipSkin,
  onOpenDiamondWheel,
}) => {
  const isAr = lang === 'ar';
  const [filter, setFilter] = useState<'all' | 'available' | 'owned'>('all');
  const ownedSet = new Set([...ownedCosmetics, ...profile.inventory.cosmeticIds]);
  const magicCubes = profile.magicCubes ?? 0;
  const cubeFragments = profile.cubeFragments ?? 0;
  const craftableCount = Math.floor(cubeFragments / 100);
  const progressIntoCurrent = cubeFragments >= 100 ? 100 : cubeFragments;
  const neededToNext = Math.max(0, 100 - (cubeFragments % 100 === 0 && cubeFragments > 0 ? 100 : cubeFragments % 100));

  const filtered = catalog.filter((item) => {
    const owned = ownedSet.has(item.cosmeticId);
    if (filter === 'available') return !owned;
    if (filter === 'owned') return owned;
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Top Showcase: Magic Cube Vault + 100-Fragment Crafter */}
      <div className="rounded-2xl border border-sky-400/45 bg-gradient-to-br from-[#071828] via-[#0a1322] to-[#060c14] p-5 shadow-[0_0_50px_rgba(56,189,248,0.16)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          {/* Left: Magic Cube Balance */}
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-sky-400/25 via-cyan-500/15 to-blue-900/30 border border-sky-300/50 flex items-center justify-center shrink-0">
              <MagicCubeIcon className="w-14 h-14" />
            </div>
            <div className="space-y-1">
              <div className="text-[11px] font-black tracking-widest text-sky-300 uppercase">
                {isAr ? 'متجر الماجيك كيوب الحصري' : 'MAGIC CUBE EXCHANGE'}
              </div>
              <div className="flex items-baseline gap-2.5">
                <span className="text-3xl font-num font-black text-white">{magicCubes}</span>
                <span className="text-sm font-bold text-sky-200">
                  {isAr ? 'ماجيك كيوب متاح' : 'Magic Cube(s)'}
                </span>
              </div>
              <p className="text-xs text-slate-300 max-w-md leading-relaxed">
                {isAr
                  ? 'كل حزمة أسطورية في المتجر تُستبدل بـ 1 ماجيك كيوب فقط — احصل عليه مباشرة من السحبات أو بدمج 100 جزء مكعب.'
                  : 'Redeem any exclusive bundle below for 1 Magic Cube — drop a full cube from spins or craft 1 from 100 Cube Fragments.'}
              </p>
            </div>
          </div>

          {/* Right: Cube Fragments -> Magic Cube Converter */}
          <div className="lg:min-w-[360px] rounded-xl border border-sky-400/30 bg-black/45 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CubeFragmentIcon className="w-6 h-6" />
                <div>
                  <div className="text-xs font-black text-sky-200">
                    {isAr ? 'أجزاء المكعب (Cube Fragments)' : 'Cube Fragments'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {craftableCount > 0
                      ? isAr
                        ? `جاهز لدمج ${craftableCount} ماجيك كيوب!`
                        : `Ready to craft ${craftableCount} Magic Cube(s)!`
                      : isAr
                        ? `متبقي ${neededToNext} جزء لصنع المكعب التالي`
                        : `${neededToNext} more fragments to craft 1 Cube`}
                  </div>
                </div>
              </div>
              <div className="text-lg font-num font-black text-sky-300">
                {cubeFragments} <span className="text-xs text-slate-400">/ 100</span>
              </div>
            </div>

            <div className="h-2 rounded-full bg-slate-900 border border-sky-400/20 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-500 via-cyan-300 to-blue-400 transition-all duration-300"
                style={{ width: `${Math.min(100, progressIntoCurrent)}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                disabled={craftableCount < 1 || busyId === 'mc_craft'}
                onClick={() => onCraftCube(1)}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition-colors ${
                  craftableCount >= 1
                    ? 'bg-gradient-to-r from-sky-400 to-cyan-300 hover:brightness-110 text-slate-950'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <MagicCubeIcon className="w-4 h-4" />
                <span>
                  {busyId === 'mc_craft'
                    ? '...'
                    : isAr
                      ? 'دمج 100 جزء ← 1 كيوب'
                      : 'CRAFT 1 CUBE (100)'}
                </span>
              </button>

              {craftableCount >= 2 && (
                <button
                  disabled={busyId === 'mc_craft'}
                  onClick={() => onCraftCube(craftableCount)}
                  className="py-2 px-3 rounded-lg bg-sky-500/25 border border-sky-400/50 hover:bg-sky-500/35 text-sky-200 text-xs font-black"
                >
                  {isAr ? `دمج الكل (×${craftableCount})` : `CRAFT ALL (×${craftableCount})`}
                </button>
              )}

              <button
                onClick={onOpenDiamondWheel}
                className="py-2 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold"
              >
                {isAr ? 'دايموند رويال' : 'Diamond Royale'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm font-black text-white">
          {isAr ? `الحزم المتاحة (${filtered.length})` : `Available Bundles (${filtered.length})`}
        </div>
        <div className="flex items-center gap-1.5 bg-black/45 p-1 rounded-xl border border-white/10">
          {[
            ['all', isAr ? 'الكل' : 'All'],
            ['available', isAr ? 'غير مملوك' : 'Unowned'],
            ['owned', isAr ? 'المملوكة' : 'Owned'],
          ].map(([id, label]) => (
            <button
              key={id}
              onClick={() => setFilter(id as typeof filter)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                filter === id ? 'bg-sky-400 text-slate-950 font-black' : 'text-slate-300 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Bundles Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filtered.map((item) => {
          const rm = RARITY_META[item.rarity] || RARITY_META.mythic;
          const owned = ownedSet.has(item.cosmeticId);
          const cost = Math.max(1, item.cubeCost);
          const canRedeem = !owned && magicCubes >= cost;
          const cosmetic = COSMETIC_MAP[item.cosmeticId];
          const primary = cosmetic?.primaryColor || item.accentColor;
          const secondary = cosmetic?.secondaryColor || '#0f172a';

          return (
            <div
              key={item.id}
              className="rounded-2xl border bg-[#08101a] p-4 flex flex-col justify-between gap-4 transition-transform hover:-translate-y-0.5"
              style={{ borderColor: owned ? '#22c55e66' : `${item.accentColor || '#38bdf8'}55` }}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-[11px] font-black">
                  <span style={{ color: rm.color }}>{rm[lang]}</span>
                  {item.featuredTag && <span className="text-sky-300">{item.featuredTag[lang]}</span>}
                </div>

                {/* Bundle Swatch Card */}
                <div
                  className="h-32 rounded-xl relative overflow-hidden flex flex-col items-center justify-center border border-white/10"
                  style={{
                    background: `radial-gradient(circle at 50% 30%, ${primary}44, ${secondary}dd 75%, #050910 100%)`,
                  }}
                >
                  <span className="text-5xl drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)]" style={{ color: rm.color }}>
                    {getSlotIcon(item.slot)}
                  </span>
                  <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-num font-black text-sky-200">
                    <MagicCubeIcon className="w-4 h-4" />
                    <span>{cost}</span>
                  </div>
                </div>

                <div>
                  <div className="font-extrabold text-sm text-white">{item.name[lang]}</div>
                  <div className="text-xs text-slate-400 mt-1 line-clamp-2">{item.description[lang]}</div>
                </div>
              </div>

              {owned ? (
                <button
                  onClick={() => onEquipSkin(item.cosmeticId)}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 border border-emerald-400/45 text-xs font-black flex items-center justify-center gap-2 transition-colors"
                >
                  <Check className="w-4 h-4" />
                  <span>{isAr ? 'مملوك · تجهيز الآن' : 'OWNED · EQUIP'}</span>
                </button>
              ) : (
                <button
                  disabled={!canRedeem || busyId === item.id}
                  onClick={() => onRedeemCube(item)}
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-colors ${
                    canRedeem
                      ? 'bg-gradient-to-r from-sky-400 via-cyan-300 to-blue-400 hover:brightness-110 text-slate-950 shadow-[0_4px_18px_rgba(56,189,248,0.35)]'
                      : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <MagicCubeIcon className="w-4 h-4" />
                  <span>
                    {busyId === item.id
                      ? '...'
                      : canRedeem
                        ? isAr
                          ? `استبدال (${cost} ماجيك كيوب)`
                          : `EXCHANGE (${cost} CUBE)`
                        : isAr
                          ? `يتطلب ${cost} ماجيك كيوب`
                          : `NEEDS ${cost} MAGIC CUBE`}
                  </span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// EVO VAULT 3D VIEW
// ---------------------------------------------------------------------------
export const EvoVaultView: React.FC<{
  lang: Language;
  evoItems: EvoVaultItem[];
  profile: LuckPlayerProfile;
  busyId: string | null;
  lowFx?: boolean;
  onUpgrade: (evoId: string) => void;
}> = ({ lang, evoItems, profile, busyId, lowFx, onUpgrade }) => {
  const [selectedId, setSelectedId] = useState(evoItems[0]?.id || '');
  const active = evoItems.find((x) => x.id === selectedId) || evoItems[0];
  if (!active) return null;

  const curLevel = profile.inventory.evoLevels[active.id] ?? 1;
  const nextTier = active.levels.find((l) => l.level === curLevel + 1);
  const canUpgrade = Boolean(
    nextTier && profile.evoMaterials >= nextTier.evoMatCost && profile.exchangeTokens >= nextTier.tokenCost,
  );

  return (
    <div className="space-y-5">
      <div className="relative rounded-2xl overflow-hidden border border-emerald-400/40 h-32 sm:h-40">
        <img
          src={evoVaultBannerImg}
          alt="EVO Vault"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/50 to-transparent flex items-center justify-between px-6">
          <div>
            <div className="text-xs font-black text-emerald-300 tracking-wider">EVO VAULT · 7 TIERS</div>
            <h2 className="text-2xl sm:text-3xl font-display font-black text-white mt-0.5">
              {lang === 'ar' ? 'خزنة التطوير الأسطورية' : 'EVO Evolution Chamber'}
            </h2>
          </div>
          <div className="text-end space-y-1">
            <div className="text-xs font-num font-black text-emerald-300">▲ {profile.evoMaterials} {lang === 'ar' ? 'بلورة EVO' : 'EVO Crystals'}</div>
            <div className="text-xs font-num font-black text-amber-300 inline-flex items-center gap-1.5">
              <TokenIcon className="w-4 h-4" />
              {profile.exchangeTokens} {lang === 'ar' ? 'رمز' : 'Tokens'}
            </div>
          </div>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto yos-scroll pb-1">
        {evoItems.map((ev) => {
          const lv = profile.inventory.evoLevels[ev.id] ?? 1;
          const isSel = ev.id === active.id;
          return (
            <button
              key={ev.id}
              onClick={() => setSelectedId(ev.id)}
              className={`px-4 py-2.5 rounded-xl border text-start shrink-0 transition-all ${
                isSel
                  ? 'bg-emerald-500/20 border-emerald-400 text-white'
                  : 'bg-[#0b1310] border-white/10 text-slate-300 hover:border-emerald-400/50'
              }`}
            >
              <div className="text-xs font-black whitespace-nowrap">{ev.name[lang]}</div>
              <div className="text-[11px] font-num text-emerald-300">Lv.{lv}/{ev.maxLevel}</div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 rounded-2xl border border-emerald-400/30 bg-[#070f0c] h-[360px] lg:h-[460px] relative overflow-hidden">
          <LuckHeroShowcase3D
            skinId={active.previewSkinId}
            accentColor={active.accentColor}
            animMode={curLevel >= 6 ? 'emote' : 'victory'}
            lowFx={lowFx}
          />
          <div className="absolute bottom-3 left-3 right-3 p-3 rounded-xl bg-black/75 border border-white/10 flex items-center justify-between">
            <div>
              <div className="text-sm font-black text-white">{active.name[lang]}</div>
              <div className="text-xs text-emerald-300 font-num">Lv.{curLevel} / {active.maxLevel}</div>
            </div>
            <span className="text-xs font-black text-amber-300">
              {active.itemKind === 'evo_weapon' ? (lang === 'ar' ? 'سلاح EVO' : 'EVO WEAPON') : (lang === 'ar' ? 'سكن EVO' : 'EVO SKIN')}
            </span>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {active.levels.map((lv) => {
              const unlocked = lv.level <= curLevel;
              const isNext = lv.level === curLevel + 1;
              return (
                <div
                  key={lv.level}
                  className={`p-3.5 rounded-xl border transition-colors ${
                    unlocked
                      ? 'bg-emerald-500/12 border-emerald-400/50'
                      : isNext
                        ? 'bg-amber-500/10 border-amber-400/55'
                        : 'bg-[#0a120f] border-white/10 opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-black">
                    <span className={unlocked ? 'text-emerald-300' : 'text-white'}>{lv.title[lang]}</span>
                    {unlocked ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <span className="font-num text-amber-300">▲{lv.evoMatCost} · {lv.tokenCost}T</span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-300 mt-1">{lv.perks[lang]}</p>
                </div>
              );
            })}
          </div>

          <button
            disabled={!canUpgrade || busyId === active.id}
            onClick={() => onUpgrade(active.id)}
            className={`w-full py-3.5 rounded-xl font-black text-sm flex items-center justify-center gap-2 transition-colors ${
              !nextTier
                ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                : canUpgrade
                  ? 'bg-gradient-to-r from-emerald-400 to-cyan-400 hover:brightness-110 text-slate-950'
                  : 'bg-slate-800 text-slate-400 cursor-not-allowed'
            }`}
          >
            <ArrowUpCircle className="w-5 h-5" />
            <span>
              {!nextTier
                ? lang === 'ar'
                  ? 'وصلت للمستوى الأقصى (MAX Lv.7)'
                  : 'MAX LEVEL REACHED (Lv.7)'
                : lang === 'ar'
                  ? `ترقية إلى المستوى ${nextTier.level} (▲${nextTier.evoMatCost} بلورة + ${nextTier.tokenCost} رمز)`
                  : `EVOLVE TO Lv.${nextTier.level} (▲${nextTier.evoMatCost} Crystals + ${nextTier.tokenCost} Tokens)`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// SPECIAL EVENTS VIEW
// ---------------------------------------------------------------------------
export const SpecialEventsView: React.FC<{
  lang: Language;
  events: LuckEventView[];
  onOpenWheel: (wheelId: string) => void;
}> = ({ lang, events, onOpenWheel }) => {
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const bannerFor = (key: LuckEventView['bannerKey']) => {
    if (key === 'evo_vault') return evoVaultBannerImg;
    if (key === 'time_collapse') return timeCollapseBannerImg;
    return neonArenaBannerImg;
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      {events.map((evt) => (
        <div
          key={evt.id}
          className="rounded-2xl overflow-hidden border bg-[#0b1310] flex flex-col justify-between"
          style={{ borderColor: `${evt.accentColor}66` }}
        >
          <div className="relative h-40 overflow-hidden">
            <img
              src={bannerFor(evt.bannerKey)}
              alt={evt.title[lang]}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0b1310] via-black/45 to-transparent p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-black">
                <span style={{ color: evt.isLive ? '#4ade80' : '#fb7185' }}>
                  {evt.isLive ? (lang === 'ar' ? 'نشطة الآن' : 'LIVE') : (lang === 'ar' ? 'منتهية' : 'ENDED')}
                </span>
                <span className="inline-flex items-center gap-1 font-num text-amber-200">
                  <Clock className="w-3.5 h-3.5" />
                  {formatCountdown(evt.endDate)}
                </span>
              </div>
              <div>
                <h3 className="text-xl font-display font-black text-white">{evt.title[lang]}</h3>
                <div className="text-xs text-slate-200">{evt.subtitle[lang]}</div>
              </div>
            </div>
          </div>

          <div className="p-4 space-y-3">
            <p className="text-xs text-slate-300 leading-relaxed">{evt.description[lang]}</p>
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>{evt.conditions[lang]}</span>
              {evt.discountPercent > 0 && (
                <span className="font-num font-black text-amber-300">-{evt.discountPercent}%</span>
              )}
            </div>
            <button
              onClick={() => onOpenWheel(evt.wheelId)}
              className="w-full py-2.5 rounded-xl font-black text-xs text-slate-950 transition-transform active:scale-[0.98]"
              style={{ background: evt.accentColor }}
            >
              {lang === 'ar' ? 'ادخل عجلة الفعالية' : 'OPEN EVENT WHEEL'}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

// ---------------------------------------------------------------------------
// DAILY FREE REWARDS & MISSIONS VIEW
// ---------------------------------------------------------------------------
export const DailyFreeView: React.FC<{
  lang: Language;
  profile: LuckPlayerProfile;
  missions: LuckMission[];
  busyKey: string | null;
  onClaimDaily: (kind: 'login' | 'weekly' | 'mission', missionId?: string) => void;
  onGoFreeSpin: () => void;
}> = ({ lang, profile, missions, busyKey, onClaimDaily, onGoFreeSpin }) => (
  <div className="space-y-6">
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="p-5 rounded-2xl border border-emerald-400/45 bg-gradient-to-br from-emerald-500/15 to-[#09120e] space-y-3">
        <Zap className="w-8 h-8 text-emerald-300" />
        <h3 className="font-black text-lg text-white">{lang === 'ar' ? 'سحبة يومية مجانية' : 'Free Daily Spin'}</h3>
        <p className="text-xs text-slate-300">
          {lang === 'ar' ? 'سحبة مجانية حقيقية كل 24 ساعة على أي عجلة مؤهلة.' : '1 genuine free spin every 24 hours on eligible wheels.'}
        </p>
        <button
          onClick={onGoFreeSpin}
          className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs"
        >
          {profile.dailyFreeSpinAvailable
            ? lang === 'ar' ? 'استخدم السحبة المجانية الآن' : 'USE FREE SPIN NOW'
            : lang === 'ar' ? `التذاكر المتاحة: ${profile.freeTickets}` : `Tickets Available: ${profile.freeTickets}`}
        </button>
      </div>

      <div className="p-5 rounded-2xl border border-amber-400/45 bg-gradient-to-br from-amber-500/15 to-[#09120e] space-y-3">
        <Gift className="w-8 h-8 text-amber-300" />
        <h3 className="font-black text-lg text-white">{lang === 'ar' ? 'هدية الدخول اليومية' : 'Daily Login Gift'}</h3>
        <p className="text-xs text-slate-300">
          {lang === 'ar' ? `سلسلة الدخول: ${profile.loginStreak}/7 أيام · رموز + تذكرة + بلورة EVO.` : `Streak: ${profile.loginStreak}/7 days · Tokens + Ticket + EVO Crystal.`}
        </p>
        <button
          disabled={!profile.dailyLoginAvailable || busyKey === 'login'}
          onClick={() => onClaimDaily('login')}
          className={`w-full py-2.5 rounded-xl font-black text-xs ${
            profile.dailyLoginAvailable
              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
          }`}
        >
          {profile.dailyLoginAvailable ? (lang === 'ar' ? 'استلام الهدية' : 'CLAIM GIFT') : (lang === 'ar' ? 'تم الاستلام اليوم' : 'CLAIMED TODAY')}
        </button>
      </div>

      <div className="p-5 rounded-2xl border border-purple-400/45 bg-gradient-to-br from-purple-500/15 to-[#09120e] space-y-3">
        <Calendar className="w-8 h-8 text-purple-300" />
        <h3 className="font-black text-lg text-white">{lang === 'ar' ? 'صندوق المكافأة الأسبوعية' : 'Weekly Bonus Crate'}</h3>
        <p className="text-xs text-slate-300">
          {lang === 'ar' ? '35 رمز YOS + 3 تذاكر سحب + 3 بلورات EVO كل أسبوع!' : '35 YOS Tokens + 3 Tickets + 3 EVO Crystals weekly.'}
        </p>
        <button
          disabled={!profile.weeklyRewardAvailable || busyKey === 'weekly'}
          onClick={() => onClaimDaily('weekly')}
          className={`w-full py-2.5 rounded-xl font-black text-xs ${
            profile.weeklyRewardAvailable
              ? 'bg-purple-400 hover:bg-purple-300 text-slate-950'
              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
          }`}
        >
          {profile.weeklyRewardAvailable ? (lang === 'ar' ? 'استلام الصندوق الأسبوعي' : 'CLAIM WEEKLY') : (lang === 'ar' ? 'تم الاستلام هذا الأسبوع' : 'CLAIMED THIS WEEK')}
        </button>
      </div>
    </div>

    <div className="rounded-2xl border border-white/10 bg-[#0b1310] p-5 space-y-3">
      <div className="flex items-center gap-2 font-black text-sm text-white">
        <Flame className="w-4 h-4 text-amber-400" />
        <span>{lang === 'ar' ? 'مهام السحب اليومية' : 'Bonus Spin Missions'}</span>
      </div>
      <div className="space-y-2.5">
        {missions.map((m) => {
          const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
          const ready = m.progress >= m.target && !m.claimed;
          return (
            <div key={m.id} className="p-3.5 rounded-xl bg-black/35 border border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex-1 min-w-[200px] space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-white">{m.title[lang]}</span>
                  <span className="font-num text-emerald-300">{m.progress}/{m.target}</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-emerald-400 transition-all" style={{ width: `${pct}%` }} />
                </div>
                <div className="text-[11px] text-amber-300 font-num">
                  +{m.rewardTokens} {lang === 'ar' ? 'رمز' : 'Tokens'} {m.rewardTickets > 0 ? `· +${m.rewardTickets} ${lang === 'ar' ? 'تذكرة' : 'Tickets'}` : ''}
                </div>
              </div>
              <button
                disabled={!ready || busyKey === m.id}
                onClick={() => onClaimDaily('mission', m.id)}
                className={`px-4 py-2 rounded-xl text-xs font-black ${
                  m.claimed
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : ready
                      ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                      : 'bg-slate-800 text-slate-500'
                }`}
              >
                {m.claimed ? (lang === 'ar' ? 'تم' : 'CLAIMED') : (lang === 'ar' ? 'استلام' : 'CLAIM')}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  </div>
);

// ---------------------------------------------------------------------------
// LUCK ROYALE PROFILE & STATS VIEW
// ---------------------------------------------------------------------------
export const LuckProfileView: React.FC<{
  lang: Language;
  profile: LuckPlayerProfile;
}> = ({ lang, profile }) => (
  <div className="space-y-6">
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      {[
        [lang === 'ar' ? 'إجمالي السحبات' : 'Total Spins', profile.totalSpins, 'text-white'],
        [lang === 'ar' ? 'إجمالي الجوائز' : 'Total Rewards', profile.totalRewards, 'text-emerald-300'],
        [lang === 'ar' ? 'عناصر ميثيك / EVO' : 'Mythic / EVO Won', profile.mythicItemsWon, 'text-pink-300'],
        [lang === 'ar' ? 'عناصر أسطورية' : 'Legendary Won', profile.legendaryItemsWon, 'text-amber-300'],
        [lang === 'ar' ? 'الجوائز المكررة' : 'Duplicates', profile.duplicateRewards, 'text-sky-300'],
        [lang === 'ar' ? 'رموز الاستبدال' : 'Exchange Tokens', profile.exchangeTokens, 'text-yellow-300'],
      ].map(([label, val, cls]) => (
        <div key={String(label)} className="p-4 rounded-2xl border border-white/10 bg-[#0b1310]">
          <div className="text-[11px] text-slate-400 font-bold">{label}</div>
          <div className={`text-2xl font-num font-black mt-1 ${cls}`}>{Number(val).toLocaleString()}</div>
        </div>
      ))}
    </div>

    {profile.bestReward && (
      <div className="p-4 rounded-2xl border border-amber-400/45 bg-gradient-to-r from-amber-500/15 via-[#0b1310] to-emerald-500/10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Trophy className="w-8 h-8 text-amber-300 shrink-0" />
          <div>
            <div className="text-xs font-black text-amber-300">{lang === 'ar' ? 'أفضل جائزة حصلت عليها' : 'BEST REWARD WON'}</div>
            <div className="text-lg font-black text-white">{profile.bestReward.rewardName[lang]}</div>
            <div className="text-xs text-slate-400">{RARITY_META[profile.bestReward.rarity][lang]} · {profile.bestReward.wheelTitle[lang]}</div>
          </div>
        </div>
        <Star className="w-6 h-6 text-amber-400 fill-amber-400 shrink-0" />
      </div>
    )}

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="rounded-2xl border border-white/10 bg-[#0b1310] p-4 space-y-3">
        <div className="flex items-center gap-2 font-black text-sm text-white">
          <History className="w-4 h-4 text-emerald-400" />
          <span>{lang === 'ar' ? 'أحدث الجوائز' : 'Recent Wins'}</span>
        </div>
        <div className="space-y-2 max-h-80 overflow-y-auto yos-scroll">
          {profile.recentWins.length === 0 ? (
            <div className="text-xs text-slate-400 py-8 text-center">
              {lang === 'ar' ? 'لا توجد سحبات بعد — جرّب حظك الآن!' : 'No spins yet — spin the wheel to start collecting!'}
            </div>
          ) : (
            profile.recentWins.map((h) => (
              <div key={h.id} className="p-2.5 rounded-xl bg-black/35 border border-white/5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">{h.rewardName[lang]}</div>
                  <div className="text-[10px] text-slate-400">
                    <span style={{ color: RARITY_META[h.rarity].color }}>{RARITY_META[h.rarity][lang]}</span> · {h.wheelTitle[lang]}
                  </div>
                </div>
                <div className="text-end shrink-0 font-num">
                  {h.tokensEarned > 0 ? (
                    <span className="text-amber-300 font-black">+{h.tokensEarned}T</span>
                  ) : (
                    <span className="text-emerald-300 font-bold">×{h.amount}</span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#0b1310] p-4 space-y-3">
        <div className="flex items-center gap-2 font-black text-sm text-white">
          <Layers className="w-4 h-4 text-amber-400" />
          <span>{lang === 'ar' ? 'سجل عمليات الرموز والتذاكر' : 'Token & Ticket Ledger'}</span>
        </div>
        <div className="space-y-2 max-h-80 overflow-y-auto yos-scroll">
          {profile.exchangeTransactions.length === 0 ? (
            <div className="text-xs text-slate-400 py-8 text-center">
              {lang === 'ar' ? 'لا توجد عمليات بعد.' : 'No transactions recorded yet.'}
            </div>
          ) : (
            profile.exchangeTransactions.map((tx) => (
              <div key={tx.id} className="p-2.5 rounded-xl bg-black/35 border border-white/5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-slate-200 truncate">{tx.description[lang]}</div>
                  <div className="text-[10px] font-num text-slate-400">{tx.createdAt.slice(0, 16).replace('T', ' ')}</div>
                </div>
                <div className="font-num font-black shrink-0 text-end">
                  {tx.tokensDelta !== 0 && (
                    <div className={tx.tokensDelta > 0 ? 'text-emerald-300' : 'text-rose-300'}>
                      {tx.tokensDelta > 0 ? '+' : ''}{tx.tokensDelta}T
                    </div>
                  )}
                  {tx.ticketsDelta !== 0 && (
                    <div className="text-sky-300 text-[10px]">
                      {tx.ticketsDelta > 0 ? '+' : ''}{tx.ticketsDelta} TKT
                    </div>
                  )}
                  {Boolean(tx.magicCubesDelta) && (
                    <div className="text-cyan-300 text-[10px]">
                      {(tx.magicCubesDelta || 0) > 0 ? '+' : ''}{tx.magicCubesDelta} CUBE
                    </div>
                  )}
                  {Boolean(tx.cubeFragmentsDelta) && (
                    <div className="text-sky-200 text-[10px]">
                      {(tx.cubeFragmentsDelta || 0) > 0 ? '+' : ''}{tx.cubeFragmentsDelta} FRAG
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  </div>
);

export { Crown, HelpCircle, Sparkles };
