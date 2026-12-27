import React from 'react';

interface PantsIconProps {
  pantsId: string;
  className?: string;
}

interface IconPalette {
  base: string;
  shade: string;
  waist: string;
  accent: string;
  strap: string;
  wings?: boolean;
  slashes?: boolean;
  distressed?: boolean;
  greenLace?: boolean;
  triFlame?: boolean;
  camo?: boolean;
  sideDashes?: boolean;
  drawstring?: string;
  lowerFade?: string;
}

const PALETTES: Record<string, IconPalette> = {
  pants_angelic_cream: {
    base: '#efe8d5',
    shade: '#cfc4a7',
    waist: '#f7f2e4',
    accent: '#18181b',
    strap: '#18181b',
    slashes: true,
  },
  pants_angelic_green: {
    base: '#16181c',
    shade: '#0c0e11',
    waist: '#1f2329',
    accent: '#4ade80',
    strap: '#4ade80',
    wings: true,
    distressed: true,
    greenLace: true,
    drawstring: '#4ade80',
  },
  pants_crimson_blaze: {
    base: '#14151a',
    shade: '#0a0b0e',
    waist: '#1b1d24',
    accent: '#f97316',
    strap: '#ea580c',
    lowerFade: '#7f1d1d',
  },
  pants_volt_cargo: {
    base: '#17191d',
    shade: '#0d0e11',
    waist: '#202227',
    accent: '#d9f99d',
    strap: '#bef264',
    sideDashes: true,
  },
  pants_violet_phantom: {
    base: '#171822',
    shade: '#0e0f17',
    waist: '#3b2667',
    accent: '#8b5cf6',
    strap: '#7c3aed',
    sideDashes: true,
    lowerFade: '#4c1d95',
  },
  pants_ice_blue: {
    base: '#141821',
    shade: '#0b0e14',
    waist: '#0284c7',
    accent: '#38bdf8',
    strap: '#38bdf8',
    sideDashes: true,
  },
  pants_angelic_silver: {
    base: '#cbd0d8',
    shade: '#8d95a0',
    waist: '#dde1e7',
    accent: '#1e293b',
    strap: '#f8fafc',
    wings: true,
    distressed: true,
    drawstring: '#e2e8f0',
  },
  pants_angelic_tri: {
    base: '#141518',
    shade: '#090a0d',
    waist: '#1f2228',
    accent: '#ef4444',
    strap: '#3f3f46',
    wings: true,
    distressed: true,
    triFlame: true,
    drawstring: '#52525b',
  },
  pants_shadow_camo: {
    base: '#20242a',
    shade: '#101216',
    waist: '#181b20',
    accent: '#64748b',
    strap: '#475569',
    camo: true,
  },
};

export const PantsIcon: React.FC<PantsIconProps> = ({ pantsId, className = 'w-14 h-16' }) => {
  const p = PALETTES[pantsId];

  if (!p) {
    // Default skin pants icon
    return (
      <svg viewBox="0 0 80 96" className={className} fill="none" aria-hidden="true">
        <path
          d="M22 10H58L63 40L58 84H47L42 44H38L33 84H22L17 40L22 10Z"
          fill="#334155"
          stroke="#94a3b8"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <rect x="22" y="10" width="36" height="8" rx="2" fill="#475569" />
        <path d="M35 18L40 28L45 18" stroke="#cbd5e1" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  const gid = `pants_g_${pantsId}`;

  return (
    <svg viewBox="0 0 80 96" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.base} />
          <stop offset="65%" stopColor={p.shade} />
          <stop offset="100%" stopColor={p.lowerFade ?? p.shade} />
        </linearGradient>
      </defs>

      {/* Iconic Winged Angelic crest badge behind pants */}
      {p.wings && (
        <g opacity="0.9">
          <path
            d="M4 33 L18 22 L15 31 L27 20 L21 34 L12 37 L15 29 Z"
            fill="#cbd5e1"
            stroke="#f8fafc"
            strokeWidth="0.6"
          />
        </g>
      )}

      {/* Main tapered jogger pants silhouette */}
      <path
        d="M24 12 L56 12 L62 42 L57 86 L47 86 L42 44 L38 44 L33 86 L23 86 L18 42 Z"
        fill={`url(#${gid})`}
        stroke={pantsId === 'pants_angelic_cream' || pantsId === 'pants_angelic_silver' ? '#475569' : 'rgba(255,255,255,0.22)'}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />

      {/* Waistband */}
      <path d="M24 12 L56 12 L57 20 L23 20 Z" fill={p.waist} />
      <line x1="23.5" y1="15.5" x2="56.5" y2="15.5" stroke={p.accent} strokeWidth="2.2" />

      {/* Cream geometric black slashes */}
      {p.slashes && (
        <>
          <polygon points="56,22 44,32 58,42" fill="#18181b" />
          <polygon points="24,25 32,33 21,40" fill="#18181b" />
          <rect x="23" y="79" width="10" height="3" fill="#18181b" />
          <rect x="47" y="79" width="10" height="3" fill="#18181b" />
        </>
      )}

      {/* Smoky camo patches */}
      {p.camo && (
        <g opacity="0.55">
          <ellipse cx="32" cy="34" rx="7" ry="5" fill="#475569" />
          <ellipse cx="48" cy="40" rx="8" ry="6" fill="#0f172a" />
          <ellipse cx="29" cy="56" rx="5" ry="7" fill="#64748b" />
          <ellipse cx="52" cy="60" rx="6" ry="5" fill="#334155" />
        </g>
      )}

      {/* Distressed panels */}
      {p.distressed && (
        <g>
          <path d="M23 48 L33 44 L34 62 L24 60 Z" fill={pantsId === 'pants_angelic_silver' ? '#1e293b' : '#f1f5f9'} opacity="0.9" />
          <path d="M47 36 L58 32 L59 50 L48 52 Z" fill={pantsId === 'pants_angelic_silver' ? '#1e293b' : '#e2e8f0'} opacity="0.88" />
        </g>
      )}

      {/* Neon green zig-zag lacing */}
      {p.greenLace && (
        <path
          d="M54 50 L59 56 L53 62 L58 68 L52 74 L57 81"
          stroke="#4ade80"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* Red / green flame stripe panel on lower leg */}
      {p.triFlame && (
        <>
          <path d="M47 64 L57 60 L56 85 L47 85 Z" fill="#dc2626" />
          <path d="M53 70 L58 67 L57 85 L52 85 Z" fill="#22c55e" />
        </>
      )}

      {/* Side cargo dashes */}
      {p.sideDashes && (
        <g fill={p.accent}>
          <rect x="55" y="54" width="3" height="5" transform="skewY(-14)" />
          <rect x="55" y="64" width="3" height="5" transform="skewY(-14)" />
          <rect x="55" y="74" width="3" height="5" transform="skewY(-14)" />
        </g>
      )}

      {/* Hanging drawstrings & silver rings */}
      {p.drawstring && (
        <g>
          <path d="M35 18 C32 25 32 30 33 35" stroke={p.drawstring} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M45 18 C48 25 48 30 47 35" stroke={p.drawstring} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="33" cy="36.5" r="2.2" stroke="#e2e8f0" strokeWidth="1.2" fill="none" />
          <circle cx="47" cy="36.5" r="2.2" stroke="#e2e8f0" strokeWidth="1.2" fill="none" />
        </g>
      )}

      {/* Signature cargo U-straps on outer thighs */}
      <path d="M21 38 C16 46 18 54 24 49" stroke={p.strap} strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path d="M59 38 C64 46 62 54 56 49" stroke={p.strap} strokeWidth="2.4" strokeLinecap="round" fill="none" />

      {/* Center thigh pleat highlight creases */}
      <path d="M28 28 Q40 31 52 28" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
      <path d="M29 35 Q40 38 51 35" stroke="rgba(255,255,255,0.18)" strokeWidth="1.1" />
      <path d="M30 42 Q40 44 50 42" stroke="rgba(255,255,255,0.14)" strokeWidth="1.0" />

      {/* Ribbed ankle cuffs */}
      <rect x="23" y="81.5" width="10" height="4.5" rx="1" fill={p.accent} opacity="0.85" />
      <rect x="47" y="81.5" width="10" height="4.5" rx="1" fill={p.accent} opacity="0.85" />
    </svg>
  );
};
