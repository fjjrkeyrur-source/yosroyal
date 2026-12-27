import React from 'react';
import type { RankTierId } from '../game/types';

export interface RankBadgeProps {
  rank: RankTierId;
  /** Optional RP points to automatically render sub-tier pips/stars/chevrons/stripes (I–IV). */
  points?: number;
  /** Optional explicit visual tier (1..4). */
  subTier?: number;
  size?: number;
  className?: string;
}

function resolveSubTier(rank: RankTierId, points?: number, explicit?: number): number {
  if (typeof explicit === 'number') return Math.max(1, Math.min(4, explicit));
  if (typeof points !== 'number') {
    if (rank === 'bronze') return 3;
    if (rank === 'silver') return 3;
    if (rank === 'gold') return 4;
    if (rank === 'platinum') return 4;
    if (rank === 'diamond') return 3;
    return 4;
  }
  const span = (min: number, max: number, divs: number) => {
    const ratio = Math.max(0, Math.min(0.999, (points - min) / Math.max(1, max - min)));
    return Math.min(divs, Math.floor(ratio * divs) + 1);
  };
  switch (rank) {
    case 'bronze':
      return span(0, 300, 2) + 1; // 2 or 3 diagonal stripes (matching sheet)
    case 'silver':
      return span(300, 700, 3); // 1, 2, or 3 chevrons
    case 'gold':
      return span(700, 1200, 4); // 1..4 diamonds
    case 'platinum':
      return span(1200, 1800, 4); // 1..3 stars, 4 = winged star
    case 'diamond':
      return span(1800, 2600, 3); // 1..3 vertical stars
    default:
      return 4;
  }
}

const STAR_PATH = (cx: number, cy: number, r: number): string => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.44;
    pts.push(`${(cx + Math.cos(ang) * rad).toFixed(2)},${(cy + Math.sin(ang) * rad).toFixed(2)}`);
  }
  return `M${pts.join('L')}Z`;
};

const DIAMOND_PATH = (cx: number, cy: number, r: number): string =>
  `M${cx},${cy - r} L${cx + r},${cy} L${cx},${cy + r} L${cx - r},${cy} Z`;

export const RankBadge: React.FC<RankBadgeProps> = ({
  rank,
  points,
  subTier,
  size = 32,
  className = '',
}) => {
  const tier = resolveSubTier(rank, points, subTier);
  const uid = `${rank}_${tier}`;

  // 1. BRONZE — Warm brown vertical ribbon with dark espresso center & diagonal white stripes
  if (rank === 'bronze') {
    const stripeCount = tier >= 3 ? 3 : 2;
    const startY = stripeCount === 3 ? 21 : 25;
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={`shrink-0 drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)] ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`brzSide_${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9c5b22" />
            <stop offset="50%" stopColor="#7a4214" />
            <stop offset="100%" stopColor="#4f290a" />
          </linearGradient>
          <linearGradient id={`brzCore_${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#261306" />
            <stop offset="100%" stopColor="#0f0702" />
          </linearGradient>
        </defs>
        <rect x="8" y="8" width="48" height="48" rx="4" fill={`url(#brzSide_${uid})`} />
        <rect x="19" y="8" width="26" height="48" fill={`url(#brzCore_${uid})`} />
        <rect x="8" y="8" width="48" height="48" rx="4" stroke="#c88342" strokeWidth="1.5" strokeOpacity="0.65" />
        <rect x="19" y="8" width="2" height="48" fill="#d9944e" fillOpacity="0.35" />
        <rect x="43" y="8" width="2" height="48" fill="#d9944e" fillOpacity="0.35" />
        {Array.from({ length: stripeCount }).map((_, i) => {
          const y = startY + i * 9.5;
          return (
            <polygon
              key={i}
              points={`22,${y + 5} 42,${y - 4.5} 42,${y + 1} 22,${y + 10.5}`}
              fill="#f8fafc"
            />
          );
        })}
      </svg>
    );
  }

  // 2. SILVER — Metallic silver-slate hexagonal shield with stacked ice-blue/white chevrons
  if (rank === 'silver') {
    const chevrons = Math.min(3, Math.max(1, tier));
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={`shrink-0 drop-shadow-[0_2px_5px_rgba(0,0,0,0.45)] ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`slvOuter_${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f1f5f9" />
            <stop offset="50%" stopColor="#b0bac9" />
            <stop offset="100%" stopColor="#64748b" />
          </linearGradient>
          <linearGradient id={`slvInner_${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e293b" />
            <stop offset="65%" stopColor="#475569" />
            <stop offset="100%" stopColor="#94a3b8" />
          </linearGradient>
        </defs>
        {/* Outer pointed roof ridge */}
        <polygon points="32,6 54,19 54,46 32,59 10,46 10,19" fill={`url(#slvOuter_${uid})`} />
        <polygon points="32,6 54,19 54,46 32,59 10,46 10,19" stroke="#e2e8f0" strokeWidth="1.4" />
        {/* Side bevel facets */}
        <polygon points="10,19 16,22 16,44 10,46" fill="#e2e8f0" fillOpacity="0.6" />
        <polygon points="54,19 48,22 48,44 54,46" fill="#475569" fillOpacity="0.55" />
        {/* Dark slate recessed center */}
        <polygon points="32,12 46,20 46,42 32,52 18,42 18,20" fill={`url(#slvInner_${uid})`} />
        {/* Top metallic chevron rim */}
        <polyline points="11,18.5 32,6.5 53,18.5" stroke="#475569" strokeWidth="2.4" fill="none" strokeLinejoin="round" />
        <polyline points="11,17 32,5 53,17" stroke="#f8fafc" strokeWidth="1.6" fill="none" strokeLinejoin="round" />
        {/* Stacked chevrons */}
        {Array.from({ length: chevrons }).map((_, i) => {
          const cy = 22 + i * 9 + (3 - chevrons) * 3.5;
          return (
            <polygon
              key={i}
              points={`21,${cy} 32,${cy + 6.5} 43,${cy} 43,${cy + 5.5} 32,${cy + 12} 21,${cy + 5.5}`}
              fill={i % 2 === 0 ? '#f8fafc' : '#cbd5e1'}
            />
          );
        })}
      </svg>
    );
  }

  // 3. GOLD — Rich gold-amber banner with dark espresso center & 1–4 white diamond pips
  if (rank === 'gold') {
    const count = Math.min(4, Math.max(1, tier));
    const pips: Array<[number, number]> =
      count === 4
        ? [[32, 23], [24.5, 30.5], [39.5, 30.5], [32, 38]]
        : count === 3
          ? [[32, 24], [24.5, 32], [39.5, 32]]
          : count === 2
            ? [[25, 29], [39, 29]]
            : [[32, 29]];
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={`shrink-0 drop-shadow-[0_2px_6px_rgba(245,158,11,0.45)] ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`gldBand_${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="45%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#92400e" />
          </linearGradient>
          <linearGradient id={`gldCore_${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2c1604" />
            <stop offset="100%" stopColor="#140902" />
          </linearGradient>
        </defs>
        {/* Outer gold banner */}
        <polygon points="10,11 54,11 54,46 32,58 10,46" fill={`url(#gldBand_${uid})`} />
        <polygon points="10,11 54,11 54,46 32,58 10,46" stroke="#fef08a" strokeWidth="1.2" strokeOpacity="0.8" />
        {/* Inner side vertical trim strips */}
        <polygon points="15,12 19,12 19,44 15,42" fill="#b45309" />
        <polygon points="45,12 49,12 49,42 45,44" fill="#d97706" />
        {/* Dark core */}
        <polygon points="20,12 44,12 44,41 32,49 20,41" fill={`url(#gldCore_${uid})`} />
        {/* Top metallic crossbar */}
        <rect x="8" y="8" width="48" height="4.5" rx="2" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.9" />
        {/* Crisp white diamond pips */}
        {pips.map(([px, py], idx) => (
          <path key={idx} d={DIAMOND_PATH(px, py, count === 4 ? 5.2 : 5.8)} fill="#fffbeb" />
        ))}
      </svg>
    );
  }

  // 4. PLATINUM — Icy-blue/lavender notched banner shield with dark core & stars / winged star
  if (rank === 'platinum') {
    const isWinged = tier >= 4;
    const starCount = Math.min(3, Math.max(1, tier));
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={`shrink-0 drop-shadow-[0_2px_6px_rgba(99,102,241,0.45)] ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`pltRim_${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#c7d2fe" />
            <stop offset="50%" stopColor="#818cf8" />
            <stop offset="100%" stopColor="#4f6bb8" />
          </linearGradient>
          <linearGradient id={`pltCore_${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1d120b" />
            <stop offset="100%" stopColor="#311f16" />
          </linearGradient>
        </defs>
        {/* Outer notched wings + swallowtail ribbon */}
        <polygon points="8,11 56,11 56,28 60,32 56,36 56,57 32,48 8,57 8,36 4,32 8,28" fill={`url(#pltRim_${uid})`} />
        <polygon points="12,12 18,12 18,46 12,50" fill="#e0e7ff" fillOpacity="0.45" />
        <polygon points="46,12 52,12 52,50 46,46" fill="#6366f1" fillOpacity="0.45" />
        {/* Dark core */}
        <polygon points="20,12 44,12 44,41 32,47 20,41" fill={`url(#pltCore_${uid})`} />
        {/* Top metallic bar */}
        <rect x="6" y="8" width="52" height="5" rx="2" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1" />
        <rect x="13" y="6" width="5" height="9" rx="1" fill="#f1f5f9" stroke="#64748b" strokeWidth="0.7" />
        <rect x="46" y="6" width="5" height="9" rx="1" fill="#f1f5f9" stroke="#64748b" strokeWidth="0.7" />
        {isWinged ? (
          <>
            <path d="M32 30 L10 18 L14 27 L27 33 Z" fill="#fffbeb" />
            <path d="M32 30 L54 18 L50 27 L37 33 Z" fill="#fffbeb" />
            <path d={STAR_PATH(32, 31, 7.2)} fill="#fef9c3" stroke="#d97706" strokeWidth="0.7" />
          </>
        ) : (
          Array.from({ length: starCount }).map((_, i) => {
            const cy = starCount === 3 ? 20 + i * 10 : starCount === 2 ? 23 + i * 11 : 28;
            return <path key={i} d={STAR_PATH(32, cy, 5.4)} fill="#fffbeb" />;
          })
        )}
      </svg>
    );
  }

  // 5. DIAMOND & ELITE — Vibrant royal-purple spiked shield with white stars (Diamond) or Winged Star (Elite)
  if (rank === 'diamond' || rank === 'elite') {
    const isWinged = rank === 'elite';
    const starCount = Math.min(3, Math.max(1, tier));
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={`shrink-0 drop-shadow-[0_2px_7px_rgba(168,85,247,0.6)] ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`dmdOuter_${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#d8b4fe" />
            <stop offset="40%" stopColor="#9333ea" />
            <stop offset="100%" stopColor="#581c87" />
          </linearGradient>
          <linearGradient id={`dmdCore_${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4c1d95" />
            <stop offset="100%" stopColor="#2e1065" />
          </linearGradient>
        </defs>
        {/* Jagged side spike wings */}
        <polygon points="3,20 14,15 14,43 8,36 10,30" fill="#a855f7" />
        <polygon points="61,20 50,15 50,43 56,36 54,30" fill="#9333ea" />
        {/* Main faceted purple shield */}
        <polygon points="12,12 52,12 52,47 32,59 12,47" fill={`url(#dmdOuter_${uid})`} stroke="#e9d5ff" strokeWidth="1.2" />
        {/* Crown notch top */}
        <polygon points="24,12 27,7 32,10 37,7 40,12" fill="#f3e8ff" fillOpacity="0.88" />
        {/* Inner deep violet panel */}
        <polygon points="20,13 44,13 44,44 32,52 20,44" fill={`url(#dmdCore_${uid})`} />
        <rect x="16" y="13" width="2.5" height="31" fill="#e879f9" fillOpacity="0.55" />
        <rect x="45.5" y="13" width="2.5" height="31" fill="#e879f9" fillOpacity="0.55" />
        {isWinged ? (
          <>
            <path d="M32 30 L8 17 L13 26 L26 33 Z" fill="#ffffff" />
            <path d="M32 30 L56 17 L51 26 L38 33 Z" fill="#ffffff" />
            <path d="M29 31 L14 27 L25 35 Z" fill="#f3e8ff" />
            <path d="M35 31 L50 27 L39 35 Z" fill="#f3e8ff" />
            <path d={STAR_PATH(32, 31, 7.2)} fill="#ffffff" />
          </>
        ) : (
          Array.from({ length: starCount }).map((_, i) => {
            const cy = starCount === 3 ? 21 + i * 10.5 : starCount === 2 ? 25 + i * 11 : 30;
            return <path key={i} d={STAR_PATH(32, cy, 5.6)} fill="#ffffff" />;
          })
        )}
      </svg>
    );
  }

  // 6. CHAMPION — Fiery crimson-red crest with sweeping white eagle/phoenix wings (Heroic emblem!)
  if (rank === 'champion') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={`shrink-0 drop-shadow-[0_2px_8px_rgba(239,68,68,0.65)] ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`chmMain_${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ef4444" />
            <stop offset="55%" stopColor="#b91c1c" />
            <stop offset="100%" stopColor="#7f1d1d" />
          </linearGradient>
        </defs>
        {/* Outer dark-crimson blades */}
        <polygon points="4,22 16,18 16,45 9,38" fill="#7f1d1d" />
        <polygon points="60,22 48,18 48,45 55,38" fill="#7f1d1d" />
        {/* Main crimson crest */}
        <polygon points="15,15 49,15 49,47 32,58 15,47" fill={`url(#chmMain_${uid})`} stroke="#fca5a5" strokeWidth="1.2" />
        {/* Top curved silver crown horns */}
        <path d="M22 15 Q24 8 32 11 Q40 8 42 15 Z" fill="#e2e8f0" />
        {/* Sweeping white soaring phoenix/eagle */}
        <path
          d="M32 22 L35 26 L56 16 L49 27 L41 31 L47 35 L36 36 L34 45 L32 48 L30 45 L28 36 L17 35 L23 31 L15 27 L8 16 L29 26 Z"
          fill="#ffffff"
        />
        <polygon points="32,20 34,25 32,27 30,25" fill="#fef3c7" />
      </svg>
    );
  }

  // 7. LEGEND — Blazing crimson-and-gold sovereign winged shield
  if (rank === 'legend') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={`shrink-0 drop-shadow-[0_2px_9px_rgba(245,158,11,0.72)] ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`lgdRim_${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="50%" stopColor="#f97316" />
            <stop offset="100%" stopColor="#b91c1c" />
          </linearGradient>
          <linearGradient id={`lgdCore_${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#991b1b" />
            <stop offset="100%" stopColor="#450a0a" />
          </linearGradient>
        </defs>
        <polygon points="4,15 15,18 15,44 7,34" fill="#facc15" />
        <polygon points="60,15 49,18 49,44 57,34" fill="#facc15" />
        <polygon points="12,11 22,15 32,6 42,15 52,11 52,46 32,59 12,46" fill={`url(#lgdRim_${uid})`} stroke="#fef08a" strokeWidth="1.4" />
        <polygon points="18,16 32,12 46,16 46,43 32,52 18,43" fill={`url(#lgdCore_${uid})`} />
        <path
          d="M32 18 L36 28 L52 18 L43 34 L36 37 L32 47 L28 37 L21 34 L12 18 L28 28 Z"
          fill="#fef08a"
        />
        <path d={DIAMOND_PATH(32, 31, 6)} fill="#ffffff" />
      </svg>
    );
  }

  // 8. GRANDMASTER — Apex blazing gold-amber crowned shield with radiant white burst!
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={`shrink-0 drop-shadow-[0_2px_10px_rgba(251,191,36,0.85)] ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`gmOuter_${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="40%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#92400e" />
        </linearGradient>
        <linearGradient id={`gmInner_${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fbbf24" />
          <stop offset="55%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#451a03" />
        </linearGradient>
      </defs>
      {/* Swept golden crest spikes flanking shield */}
      <polygon points="4,13 15,17 16,45 8,37" fill={`url(#gmOuter_${uid})`} />
      <polygon points="60,13 49,17 48,45 56,37" fill={`url(#gmOuter_${uid})`} />
      <polygon points="9,9 19,16 14,24" fill="#fde047" />
      <polygon points="55,9 45,16 50,24" fill="#fde047" />
      {/* Main Grandmaster golden shield */}
      <polygon points="12,12 52,12 52,47 32,60 12,47" fill={`url(#gmOuter_${uid})`} stroke="#fef9c3" strokeWidth="1.5" />
      <polygon points="17,15 47,15 47,44 32,54 17,44" fill={`url(#gmInner_${uid})`} />
      {/* Radiant white crown-burst emblem */}
      <path
        d="M32 10 L37 28 L53 16 L43 35 L32 49 L21 35 L11 16 L27 28 Z"
        fill="#fffbeb"
      />
      <path
        d="M32 17 L35 28 L44 23 L38 35 L32 43 L26 35 L20 23 L29 28 Z"
        fill="#ffffff"
      />
      <path d={DIAMOND_PATH(32, 31, 4.5)} fill="#fef08a" />
    </svg>
  );
};
