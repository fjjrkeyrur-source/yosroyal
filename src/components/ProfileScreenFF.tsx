import React, { useMemo, useState } from 'react';
import {
  Award,
  Check,
  Cloud,
  Copy,
  Crown,
  Edit3,
  Flame,
  Gem,
  Settings,
  Shield,
  SlidersHorizontal,
  Star,
  Swords,
  ThumbsUp,
  Trophy,
  UserCheck,
  X,
} from 'lucide-react';
import { COSMETIC_MAP, getRankForPoints, PLAYER_CLASSES, RARITY_COLORS, WEAPONS, xpForLevel } from '../game/data';
import { t } from '../game/i18n';
import { formatYosGems, PRIME_TIER_STYLE, type PlayerEconomySnapshot } from '../game/primeApi';
import type { PartnerBadgePublic } from '../game/partnerApi';
import { GoldenYBadge } from './GoldenYBadge';
import { RankBadge } from './RankBadge';
import { GuildState, PlayerSave, WeaponCategory } from '../game/types';
import { DEFAULT_GUILD_STATE } from './GuildScreen';

type ProfileTab = 'battle' | 'stats' | 'account';

const DEFAULT_SHOWCASE_IDS = [
  'shotgun_comet_legend',
  'smg_shadow_pulse',
  'ar_astral_mythic',
  'future_smg',
  'vampire_smg_mythic',
  'temporal_pistol',
  'pistol_flare_uncommon',
];

const WEAPON_SHORT_CODE: Record<string, string> = {
  shotgun_comet_legend: 'M1014',
  shotgun_nova_rare: 'SPAS12',
  time_shotgun: 'M1887',
  phoenix_shotgun_mythic: 'M1887 EVO',
  smg_shadow_pulse: 'MP5',
  future_smg: 'UMP',
  vampire_smg_mythic: 'MP40',
  smg_volt_uncommon: 'P90',
  temporal_pistol: 'M500',
  pistol_flare_uncommon: 'G18',
  ar_astral_mythic: 'SCAR-X',
  chrono_rifle: 'AK-47',
  storm_caller_mythic: 'M4A1 EVO',
  ar_nova_energy: 'GROZA',
  ar_pulse_rare: 'FAMAS',
  ar_nebula_common: 'M4A1',
  sniper_void_mythic: 'AWM',
  sniper_zenith_epic: 'KAR98K',
  sniper_frost_precision: 'M82B',
  frost_scythe_mythic: 'VSK-94',
  energy_crossbow: 'CROSSBOW',
  explosive_orion_epic: 'M79',
  blackhole_launcher_mythic: 'RPG-X',
};

const WeaponSilhouetteSvg: React.FC<{ category: WeaponCategory; accent: string }> = ({ category, accent }) => {
  if (category === 'shotgun') {
    return (
      <svg viewBox="0 0 180 48" className="w-full h-11 drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)]" aria-hidden="true">
        <defs>
          <linearGradient id={`wg-${category}-${accent.replace('#', '')}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#1e293b" />
            <stop offset="55%" stopColor={accent} />
            <stop offset="100%" stopColor="#f8fafc" />
          </linearGradient>
        </defs>
        <path
          d="M12 29 L38 22 L52 17 L166 17 L166 22 L114 22 L114 27 L82 27 L72 34 L56 34 L52 29 L24 39 L10 37 Z"
          fill={`url(#wg-${category}-${accent.replace('#', '')})`}
          stroke="#090d16"
          strokeWidth="1.5"
        />
        <rect x="76" y="21" width="38" height="5" fill="#0f172a" opacity="0.7" />
      </svg>
    );
  }
  if (category === 'smg') {
    return (
      <svg viewBox="0 0 180 48" className="w-full h-11 drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)]" aria-hidden="true">
        <path
          d="M22 20 L48 16 L124 16 L128 20 L158 20 L158 24 L124 24 L112 28 L104 42 L95 42 L97 27 L64 27 L58 39 L48 39 L51 27 L24 31 Z"
          fill={accent}
          stroke="#090d16"
          strokeWidth="1.5"
        />
        <rect x="64" y="13" width="30" height="4" fill="#e2e8f0" opacity="0.85" />
      </svg>
    );
  }
  if (category === 'pistol') {
    return (
      <svg viewBox="0 0 180 48" className="w-full h-11 drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)]" aria-hidden="true">
        <path
          d="M46 16 L132 16 L136 22 L84 22 L76 41 L60 41 L66 24 L46 24 Z"
          fill={accent}
          stroke="#090d16"
          strokeWidth="1.5"
        />
        <rect x="52" y="13" width="54" height="4" fill="#0f172a" opacity="0.75" />
      </svg>
    );
  }
  if (category === 'sniper') {
    return (
      <svg viewBox="0 0 180 48" className="w-full h-11 drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)]" aria-hidden="true">
        <path
          d="M8 25 L48 19 L172 19 L172 23 L114 23 L102 28 L76 28 L68 38 L58 38 L56 28 L14 35 Z"
          fill={accent}
          stroke="#090d16"
          strokeWidth="1.5"
        />
        <rect x="62" y="11" width="46" height="6" rx="1" fill="#e2e8f0" stroke="#090d16" strokeWidth="1" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 180 48" className="w-full h-11 drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)]" aria-hidden="true">
      <path
        d="M14 24 L46 18 L128 18 L136 20 L168 20 L168 24 L132 24 L118 28 L108 42 L98 42 L101 28 L68 28 L62 40 L52 40 L55 27 L16 33 Z"
        fill={accent}
        stroke="#090d16"
        strokeWidth="1.5"
      />
      <rect x="66" y="14" width="38" height="4" fill="#f8fafc" opacity="0.8" />
    </svg>
  );
};

export const ProfileScreen: React.FC<{
  save: PlayerSave;
  cloudUserEmail: string | null;
  cloudPhotoUrl: string | null;
  cloudStatus: 'idle' | 'saving' | 'saved' | 'error';
  lastCloudSaveAt: string | null;
  onUpdateName: (name: string) => void;
  onGoogleSignIn: () => void;
  onCloudSignOut: () => void;
  onManualCloudSave: () => void;
  onLoadFromCloud: () => void;
  primeSnapshot?: PlayerEconomySnapshot | null;
  partnerBadge?: PartnerBadgePublic | null;
  onOpenPrime?: () => void;
  onOpenPartners?: () => void;
  onLikeProfile?: () => void;
  onUpdateBio?: (bio: string) => void;
  onUpdateShowcaseWeapons?: (ids: string[]) => void;
  onOpenGuild?: () => void;
  onToast?: (msg: string) => void;
}> = ({
  save,
  cloudUserEmail,
  cloudPhotoUrl,
  cloudStatus,
  lastCloudSaveAt,
  onUpdateName,
  onGoogleSignIn,
  onCloudSignOut,
  onManualCloudSave,
  onLoadFromCloud,
  primeSnapshot = null,
  partnerBadge = null,
  onOpenPrime,
  onOpenPartners,
  onLikeProfile,
  onUpdateBio,
  onUpdateShowcaseWeapons,
  onOpenGuild,
  onToast,
}) => {
  const lang = save.settings.language;
  const [tab, setTab] = useState<ProfileTab>('battle');
  const [nameInput, setNameInput] = useState(save.displayName);
  const [bioInput, setBioInput] = useState(
    save.profileBio ?? (lang === 'ar' ? 'العربية · أسطورة الباتل رويال' : 'Arabia · Battle Royale Veteran'),
  );
  const [copiedUid, setCopiedUid] = useState(false);
  const [likedFlash, setLikedFlash] = useState(false);
  const [editingSlotIdx, setEditingSlotIdx] = useState<number | null>(null);

  const rank = getRankForPoints(save.rankPoints);
  const nextXp = xpForLevel(save.level);
  const accuracy =
    save.stats.shotsFired > 0 ? Math.round((save.stats.shotsHit / save.stats.shotsFired) * 100) : 0;
  const activeTierId =
    primeSnapshot?.membership?.status === 'active' ? primeSnapshot.membership.tierId : null;
  const tierStyle = activeTierId ? PRIME_TIER_STYLE[activeTierId] : null;
  const equippedSkin = COSMETIC_MAP[save.equipped.skinId] ?? COSMETIC_MAP.skin_nova_vibe;
  const activeClass = PLAYER_CLASSES.find((c) => c.id === save.equipped.classId) ?? PLAYER_CLASSES[0];
  const guild: GuildState = { ...DEFAULT_GUILD_STATE, ...(save.guild ?? {}) };

  const baseLikes = save.profileLikes ?? 3691;
  const heroicCount = Math.max(1, (save.grandmasterStars ?? 0) + Math.floor(save.stats.wins / 3) + (rank.id === 'grandmaster' ? 19 : 5));
  const combatRole =
    save.stats.headshots >= 25 && accuracy >= 35
      ? lang === 'ar'
        ? 'قنّاص'
        : 'SHARPSHOOTER'
      : save.stats.buildsPlaced >= 60
        ? lang === 'ar'
          ? 'مهندس'
          : 'BUILDER'
        : lang === 'ar'
          ? 'مهاجم'
          : 'RUSHER';

  const showcaseWeapons = useMemo(() => {
    const ids = save.showcaseWeaponIds && save.showcaseWeaponIds.length > 0 ? save.showcaseWeaponIds : DEFAULT_SHOWCASE_IDS;
    return ids
      .slice(0, 7)
      .map((id) => WEAPONS.find((w) => w.id === id))
      .filter((w): w is NonNullable<typeof w> => Boolean(w));
  }, [save.showcaseWeaponIds]);

  const selectableWeapons = useMemo(
    () => WEAPONS.filter((w) => !['melee', 'heal', 'shield', 'mobility'].includes(w.category)),
    [],
  );

  const handleCopyUid = () => {
    navigator.clipboard?.writeText(save.id).catch(() => {});
    setCopiedUid(true);
    onToast?.(lang === 'ar' ? `تم نسخ UID: ${save.id}` : `Copied UID: ${save.id}`);
    window.setTimeout(() => setCopiedUid(false), 1800);
  };

  const handleLikeClick = () => {
    onLikeProfile?.();
    setLikedFlash(true);
    window.setTimeout(() => setLikedFlash(false), 450);
  };

  const handleSwapWeapon = (weaponId: string) => {
    if (editingSlotIdx === null) return;
    const current = [...showcaseWeapons.map((w) => w.id)];
    current[editingSlotIdx] = weaponId;
    onUpdateShowcaseWeapons?.(current);
    setEditingSlotIdx(null);
    onToast?.(lang === 'ar' ? 'تم تحديث عرض الأسلحة' : 'Weapon showcase updated');
  };

  const highestBpTier = Math.max(
    save.level,
    (save.claimedSeason3FreeTiers?.length ?? 0) + (save.claimedSeason3PremiumTiers?.length ?? 0) + 42,
  );

  const levelBadges = [
    { label: 'BP S3', val: `Lv.${Math.min(999, highestBpTier)}`, color: '#e2e8f0' },
    { label: 'BR', val: `Lv.${Math.min(999, Math.max(95, save.level))}`, color: '#38bdf8' },
    { label: 'CS', val: `Lv.${Math.min(999, Math.max(73, save.stats.wins + 73))}`, color: '#c084fc' },
    { label: 'ELIM', val: `Lv.${Math.min(999, Math.max(127, save.stats.eliminations + 127))}`, color: '#fb923c' },
    { label: 'MASTERY', val: `Lv.${Math.min(999, Math.max(132, save.stats.headshots + 132))}`, color: '#facc15' },
  ];

  return (
    <div className="fixed inset-0 z-20 pt-12 sm:pt-16 pb-2 sm:pb-5 px-2 sm:px-4 md:px-6 flex flex-col pointer-events-none">
      <div
        className={`pointer-events-auto flex-1 max-w-6xl w-full mx-auto rounded-xl bg-[#070b14]/96 border shadow-[0_24px_70px_rgba(0,0,0,0.88)] flex flex-col overflow-hidden ${
          tierStyle ? `border-2 ${tierStyle.border}` : 'border-amber-400/25'
        }`}
      >
        <div className="flex-1 overflow-y-auto yos-scroll p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-[1fr_310px] gap-4 items-start">
          {/* LEFT / MAIN FREE FIRE PROFILE CARD (Screenshot 2 left side) */}
          <div className="flex flex-col rounded-lg overflow-hidden border border-white/12 bg-[#0c111d]">
            {/* GOLD-AND-OBSIDIAN BANNER HEADER */}
            <div className="relative">
              {/* Top Black-Gold Diagonal Strip */}
              <div className="flex items-center justify-between px-4 py-2 bg-[#080b12] border-b border-amber-400/40 relative overflow-hidden">
                <div
                  className="pointer-events-none absolute inset-y-0 start-0 w-36 bg-gradient-to-r from-amber-400 to-yellow-500 opacity-90"
                  style={{ clipPath: 'polygon(0 0, 82% 0, 100% 100%, 0 100%)' }}
                />
                <div className="relative z-10 flex items-center gap-2 font-display font-black italic tracking-wider text-sm text-[#080b12]">
                  <span>FREE FIRE</span>
                  <span className="text-[10px] not-italic bg-[#080b12] text-amber-300 px-1.5 py-0.5 rounded-xs">
                    YOSBROS
                  </span>
                </div>
                <div className="relative z-10 flex items-center gap-2">
                  {onOpenGuild && (
                    <button
                      onClick={onOpenGuild}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/45 text-[11px] font-black text-amber-300"
                    >
                      <Flame className="w-3.5 h-3.5" />
                      <span>{guild.name}</span>
                    </button>
                  )}
                  <button
                    onClick={() => setTab(tab === 'account' ? 'battle' : 'account')}
                    title={lang === 'ar' ? 'إعدادات الحساب' : 'Edit Profile & Account'}
                    className="p-1.5 rounded bg-white/10 hover:bg-amber-400/20 text-white hover:text-amber-300 transition-colors"
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Light Alabaster Nameplate Band + Yellow-Gold Avatar Corner */}
              <div className="relative flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-gradient-to-r from-[#facc15] via-[#f1f5f9] to-[#e2e8f0] text-[#0b0f18]">
                {/* Left Yellow Diagonal Accent under Avatar */}
                <div
                  className="pointer-events-none absolute inset-y-0 start-0 w-44 bg-gradient-to-br from-[#facc15] to-[#eab308]"
                  style={{ clipPath: 'polygon(0 0, 100% 0, 82% 100%, 0 100%)' }}
                />

                {/* Avatar + Level + Nameplate */}
                <div className="relative z-10 flex items-center gap-3.5 min-w-0">
                  <div className="relative shrink-0">
                    <div
                      className={`w-16 h-16 sm:w-18 sm:h-18 rounded bg-[#0b0f18] p-0.5 border-2 shadow-lg overflow-hidden flex items-center justify-center ${
                        tierStyle ? tierStyle.border : 'border-[#0b0f18]'
                      }`}
                    >
                      {cloudPhotoUrl ? (
                        <img
                          src={cloudPhotoUrl}
                          alt={save.displayName}
                          className="w-full h-full object-cover rounded-xs"
                        />
                      ) : (
                        <div
                          className="w-full h-full flex items-center justify-center font-display font-black text-2xl text-white"
                          style={{
                            background: `linear-gradient(135deg, ${equippedSkin.primaryColor}, ${equippedSkin.accentColor})`,
                          }}
                        >
                          {save.displayName.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div className="mt-1 flex items-center justify-between px-1 bg-[#0b0f18] text-amber-300 font-num tabular-nums font-black text-[11px] rounded-xs">
                      <span>Lv.{save.level}</span>
                      <Crown className="w-3 h-3 text-amber-400" />
                    </div>
                  </div>

                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h2 className="font-display font-black text-lg sm:text-xl text-[#090d16] truncate">
                        {save.displayName}
                      </h2>
                      {partnerBadge && <GoldenYBadge badge={partnerBadge} lang={lang} size="sm" />}
                      {activeTierId && tierStyle && (
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs text-[9px] font-black tracking-wide ${tierStyle.badgeBg} ${tierStyle.badgeText}`}
                        >
                          <Crown className="w-2.5 h-2.5" />
                          {tierStyle.label}
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-bold text-slate-700 truncate max-w-xs">
                      {save.profileBio ??
                        (lang === 'ar' ? 'العربية · أسطورة الباتل رويال' : 'Arabia · Battle Royale Veteran')}
                    </div>
                    <div className="flex items-center gap-2 text-[10px] font-bold text-slate-600">
                      <Shield className="w-3 h-3 text-amber-600" />
                      <span>{guild.name}</span>
                      <span>·</span>
                      <span className="font-num tabular-nums">
                        {save.xp}/{nextXp} XP
                      </span>
                    </div>
                  </div>
                </div>

                {/* Likes Button & Copyable UID */}
                <div className="relative z-10 flex flex-col items-end gap-1.5 ms-auto">
                  <button
                    onClick={handleLikeClick}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded bg-[#0b0f18] text-white hover:bg-[#162033] transition-transform ${
                      likedFlash ? 'scale-110' : 'active:scale-95'
                    }`}
                  >
                    <ThumbsUp className="w-4 h-4 text-amber-400 fill-amber-400" />
                    <span className="font-num tabular-nums font-black text-sm">{baseLikes.toLocaleString()}</span>
                  </button>
                  <button
                    onClick={handleCopyUid}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#0b0f18]/90 text-slate-200 hover:text-amber-300 text-[11px] font-num tabular-nums font-bold"
                  >
                    <span>UID: {save.id}</span>
                    {copiedUid ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  </button>
                </div>
              </div>

              {/* PROFILE INNER TABS */}
              <div className="flex items-center justify-between gap-2 px-4 py-2 bg-[#0a0f1a] border-y border-white/10">
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'battle', label: lang === 'ar' ? 'ملف المعركة' : 'BATTLE ROYALE' },
                      { id: 'stats', label: lang === 'ar' ? 'الإحصائيات والسجل' : 'STATS & LOGS' },
                      { id: 'account', label: lang === 'ar' ? 'الحساب والسحابة' : 'ACCOUNT & CLOUD' },
                    ] as Array<{ id: ProfileTab; label: string }>
                  ).map((item) => {
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => setTab(item.id)}
                        className={`px-3 py-1.5 rounded text-[11px] font-black tracking-wide transition-colors ${
                          active
                            ? 'bg-amber-400 text-[#090d16]'
                            : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
                {onOpenPartners && partnerBadge && (
                  <button
                    onClick={onOpenPartners}
                    className="px-2.5 py-1 rounded bg-amber-500/15 border border-amber-400/45 text-[11px] font-black text-amber-200"
                  >
                    {lang === 'ar' ? 'برنامج الشركاء' : 'Partners'}
                  </button>
                )}
              </div>
            </div>

            {/* TAB 1: BATTLE ROYALE CORE (Screenshot 2 center card) */}
            {tab === 'battle' && (
              <div className="p-4 sm:p-5 space-y-4">
                {/* Rank, Heroic Emblem & Combat Role Strip */}
                <div className="grid grid-cols-3 gap-2.5 text-center bg-gradient-to-b from-[#131b2c] to-[#0a0f1b] border border-white/10 rounded p-3.5">
                  <div className="flex flex-col items-center justify-center gap-1">
                    <RankBadge rank={rank.id} points={save.rankPoints} size={46} />
                    <div className="font-num tabular-nums font-black text-base text-white">{save.rankPoints}</div>
                    <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: rank.color }}>
                      {rank.name[lang]} · S3
                    </div>
                  </div>

                  <div className="flex flex-col items-center justify-center gap-1 border-x border-white/10 px-2">
                    <div className="relative w-12 h-12 flex items-center justify-center">
                      <Shield className="w-11 h-11 text-rose-500 fill-rose-600/30" />
                      <span className="absolute font-num tabular-nums font-black text-sm text-amber-300">
                        {heroicCount}
                      </span>
                    </div>
                    <div className="text-[10px] font-black text-slate-200 uppercase tracking-wider">
                      {lang === 'ar' ? 'وسام البطولة' : 'HEROIC EMBLEM'}
                    </div>
                    <div className="text-[10px] font-num tabular-nums text-amber-400 font-bold">
                      ★ {save.grandmasterStars ?? 0} {lang === 'ar' ? 'نجمة' : 'STARS'}
                    </div>
                  </div>

                  <div className="flex flex-col items-center justify-center gap-1">
                    <div className="relative w-12 h-12 flex items-center justify-center">
                      <Swords className="w-10 h-10 text-amber-400" />
                    </div>
                    <div className="font-num tabular-nums font-black text-sm text-white">
                      {save.stats.eliminations}
                    </div>
                    <div className="text-[10px] font-black text-rose-300 uppercase tracking-wider">{combatRole}</div>
                  </div>
                </div>

                {/* Golden Veteran Winged Ribbons ("5 YEARS OLD" / "YOS LEGEND" style) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div
                    className="relative flex items-center justify-center gap-2 py-2 px-4 border border-amber-400/60 bg-gradient-to-r from-[#291b03] via-[#926207]/60 to-[#291b03] shadow-[0_0_20px_rgba(250,204,21,0.18)]"
                    style={{ clipPath: 'polygon(6% 0, 94% 0, 100% 50%, 94% 100%, 6% 100%, 0 50%)' }}
                  >
                    <Award className="w-4 h-4 text-amber-300 shrink-0" />
                    <span className="font-display font-black text-xs tracking-widest text-amber-100 uppercase">
                      {lang === 'ar' ? 'أسطورة 5 سنوات · YOS' : '5 YEARS OLD · YOS VETERAN'}
                    </span>
                  </div>
                  <div
                    className="relative flex items-center justify-center gap-2 py-2 px-4 border border-amber-400/60 bg-gradient-to-r from-[#291b03] via-[#926207]/60 to-[#291b03] shadow-[0_0_20px_rgba(250,204,21,0.18)]"
                    style={{ clipPath: 'polygon(6% 0, 94% 0, 100% 50%, 94% 100%, 6% 100%, 0 50%)' }}
                  >
                    <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
                    <span className="font-display font-black text-xs tracking-widest text-amber-100 uppercase">
                      {activeTierId
                        ? tierStyle?.label
                        : lang === 'ar'
                          ? 'بطل الموسم الثالث · 4 YEARS OLD'
                          : '4 YEARS OLD · S3 CHAMPION'}
                    </span>
                  </div>
                </div>

                {/* Milestone Badges Row (Lv.42 / Lv.95 / Lv.73 / Lv.127 / Lv.132 style) */}
                <div className="bg-[#090d16] border border-white/10 rounded p-3">
                  <div className="grid grid-cols-5 gap-2 text-center">
                    {levelBadges.map((b) => (
                      <div key={b.label} className="flex flex-col items-center gap-1 p-1.5 rounded bg-white/4 border border-white/8">
                        <Star className="w-5 h-5" style={{ color: b.color }} />
                        <span className="font-num tabular-nums text-[11px] font-black text-white">{b.val}</span>
                        <span className="text-[9px] text-slate-400 font-bold">{b.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Active Loadout + YOS PRIME Membership Compact Strip */}
                <div
                  className={`p-3.5 rounded border flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r ${
                    tierStyle
                      ? `${tierStyle.glow} bg-[#120d1f] ${tierStyle.border}`
                      : 'from-[#12192a] to-[#0a0f1b] border-amber-400/30'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-black text-amber-300">
                      <Crown className="w-4 h-4" />
                      <span>
                        {activeTierId && tierStyle
                          ? tierStyle.label
                          : lang === 'ar'
                            ? 'عضوية YOS PRIME والمحفظة'
                            : 'YOS PRIME & GEMS WALLET'}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-cyan-300 font-num tabular-nums inline-flex items-center gap-1">
                        <Gem className="w-3.5 h-3.5" />
                        {formatYosGems(primeSnapshot?.wallet.balance ?? 0, primeSnapshot?.wallet.infinite)}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-300 flex flex-wrap items-center gap-2">
                      <span>{equippedSkin.name[lang]}</span>
                      <span>·</span>
                      <span style={{ color: activeClass.color }}>{activeClass.name[lang]}</span>
                      {activeTierId && primeSnapshot?.membership && (
                        <>
                          <span>·</span>
                          <span className="text-emerald-300 font-num tabular-nums">
                            {primeSnapshot.daysRemaining}d
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  {onOpenPrime && (
                    <button
                      onClick={onOpenPrime}
                      className="px-3.5 py-2 rounded bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-slate-950 text-xs font-black hover:brightness-110"
                    >
                      {activeTierId
                        ? lang === 'ar'
                          ? 'إدارة PRIME'
                          : 'Manage PRIME'
                        : lang === 'ar'
                          ? 'اشترك في PRIME'
                          : 'JOIN PRIME'}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: STATS & REWARD LOGS */}
            {tab === 'stats' && (
              <div className="p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[
                    [lang === 'ar' ? 'المباريات' : 'Matches', save.stats.matchesPlayed],
                    [lang === 'ar' ? 'الانتصارات' : 'Wins', save.stats.wins],
                    [t(lang, 'elims'), save.stats.eliminations],
                    [t(lang, 'headshots'), save.stats.headshots],
                    [lang === 'ar' ? 'دقة التصويب' : 'Accuracy', `${accuracy}%`],
                    [lang === 'ar' ? 'مبانٍ' : 'Builds', save.stats.buildsPlaced],
                    [lang === 'ar' ? 'تعديلات' : 'Edits', save.stats.editsMade],
                    [lang === 'ar' ? 'أفضل تدريب' : 'Best Training', save.stats.trainingBestScore],
                  ].map(([label, val]) => (
                    <div key={String(label)} className="p-3 rounded bg-white/5 border border-white/10">
                      <div className="text-[10px] text-slate-400 font-bold">{label}</div>
                      <div className="font-num tabular-nums font-black text-xl text-white mt-0.5">{val}</div>
                    </div>
                  ))}
                </div>

                <div className="p-3.5 rounded bg-[#090d16] border border-white/10 space-y-2">
                  <div className="text-xs font-black text-amber-300 uppercase tracking-wider">
                    {lang === 'ar' ? 'سجل المكافآت والتقدم' : 'Reward History'}
                  </div>
                  <div className="space-y-1.5 max-h-52 overflow-y-auto yos-scroll">
                    {save.rewardLog.map((rw) => (
                      <div
                        key={rw.id}
                        className="flex items-center justify-between text-xs py-1.5 border-b border-white/6"
                      >
                        <span className="text-slate-200">{rw.text[lang]}</span>
                        <span className="font-num tabular-nums font-bold text-amber-300 shrink-0">
                          {rw.xp > 0 ? `+${rw.xp} XP ` : ''}
                          {rw.coins !== 0 ? `${rw.coins > 0 ? '+' : ''}${rw.coins} YOS` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: ACCOUNT, BIO & CLOUD SAVE */}
            {tab === 'account' && (
              <div className="p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div className="p-4 rounded bg-white/5 border border-white/10 space-y-3">
                    <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{lang === 'ar' ? 'تعديل اسم اللاعب والوصف' : 'Player Name & Profile Bio'}</span>
                    </div>
                    <div className="flex gap-2">
                      <input
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        className="flex-1 px-3 py-1.5 rounded bg-black/50 border border-white/15 text-xs text-white"
                      />
                      <button
                        onClick={() => nameInput.trim() && onUpdateName(nameInput.trim().slice(0, 18))}
                        className="px-4 py-1.5 rounded bg-amber-400 text-[#090d16] text-xs font-black"
                      >
                        {lang === 'ar' ? 'حفظ' : 'Save'}
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <input
                        value={bioInput}
                        onChange={(e) => setBioInput(e.target.value)}
                        className="flex-1 px-3 py-1.5 rounded bg-black/50 border border-white/15 text-xs text-white"
                      />
                      <button
                        onClick={() => {
                          onUpdateBio?.(bioInput.trim().slice(0, 48));
                          onToast?.(lang === 'ar' ? 'تم تحديث الوصف' : 'Profile bio updated');
                        }}
                        className="px-4 py-1.5 rounded bg-sky-400 text-[#090d16] text-xs font-black"
                      >
                        {lang === 'ar' ? 'تحديث' : 'Update'}
                      </button>
                    </div>
                  </div>

                  <div className="p-4 rounded bg-white/5 border border-sky-400/25 space-y-3">
                    <div className="flex items-center justify-between text-xs font-black text-sky-300">
                      <span className="flex items-center gap-1.5">
                        <Cloud className="w-3.5 h-3.5" />
                        {lang === 'ar' ? 'الحفظ السحابي وتسجيل الدخول' : 'Cloud Save & Account Login'}
                      </span>
                      {cloudUserEmail && (
                        <span
                          className={
                            cloudStatus === 'saved'
                              ? 'text-emerald-300'
                              : cloudStatus === 'error'
                                ? 'text-rose-300'
                                : 'text-sky-300'
                          }
                        >
                          {cloudStatus === 'saving'
                            ? lang === 'ar'
                              ? 'جاري الحفظ...'
                              : 'Saving...'
                            : cloudStatus === 'saved'
                              ? lang === 'ar'
                                ? 'محفوظ سحابياً'
                                : 'Synced'
                              : cloudStatus === 'error'
                                ? lang === 'ar'
                                  ? 'خطأ بالحفظ'
                                  : 'Save Error'
                                : lang === 'ar'
                                  ? 'متصل'
                                  : 'Connected'}
                        </span>
                      )}
                    </div>

                    {cloudUserEmail ? (
                      <div className="space-y-2.5">
                        <div className="text-[11px] text-slate-300 truncate">
                          <UserCheck className="w-3.5 h-3.5 inline me-1 text-emerald-400" />
                          {save.displayName} · {lang === 'ar' ? 'حساب سحابي مربوط' : 'Linked Cloud Account'}
                          {lastCloudSaveAt && (
                            <span className="ms-2 text-slate-400 font-num">{lastCloudSaveAt.slice(11, 19)}</span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            disabled={cloudStatus === 'saving'}
                            onClick={onManualCloudSave}
                            className="px-3.5 py-1.5 rounded bg-emerald-400 hover:bg-emerald-300 text-[#0b131e] text-xs font-black disabled:opacity-50"
                          >
                            {lang === 'ar' ? 'حفظ الآن' : 'Save Now'}
                          </button>
                          <button
                            disabled={cloudStatus === 'saving'}
                            onClick={onLoadFromCloud}
                            className="px-3.5 py-1.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-200 text-xs font-bold disabled:opacity-50"
                          >
                            {lang === 'ar' ? 'استرجاع من السحابة' : 'Load Cloud Save'}
                          </button>
                          <button
                            onClick={onCloudSignOut}
                            className="px-3.5 py-1.5 rounded bg-rose-500/20 border border-rose-400/35 text-rose-200 text-xs font-bold ms-auto"
                          >
                            {lang === 'ar' ? 'تسجيل خروج' : 'Sign Out'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-300">
                          {lang === 'ar'
                            ? 'سجّل الدخول بحساب Google لحفظ مستواك وعملاتك وسكناتك تلقائيًا.'
                            : 'Sign in with Google to save level, coins, skins, and stats across devices.'}
                        </span>
                        <button
                          onClick={onGoogleSignIn}
                          className="px-4 py-2 rounded bg-amber-400 hover:bg-amber-300 text-[#090d16] text-xs font-black shrink-0"
                        >
                          {lang === 'ar' ? 'تسجيل الدخول بـ Google' : 'Sign in with Google'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT SHOWCASE COLUMN: WEAPON SKINS SHOWCASE (Screenshot 2 right side) */}
          <aside className="rounded-lg border border-white/12 bg-[#0a0f1b] p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <div>
                <div className="text-xs font-black tracking-wider text-amber-300 uppercase">
                  {lang === 'ar' ? 'معرض الأسلحة المفضلة' : 'WEAPON SHOWCASE'}
                </div>
                <div className="text-[10px] text-slate-400">
                  {lang === 'ar' ? 'اضغط على أي سلاح للتبديل' : 'Tap any slot to swap weapon'}
                </div>
              </div>
              <SlidersHorizontal className="w-4 h-4 text-slate-400" />
            </div>

            {editingSlotIdx !== null && (
              <div className="p-2.5 rounded bg-[#0e1729] border border-amber-400/50 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-black text-amber-300">
                  <span>{lang === 'ar' ? `اختر سلاحاً للخانة #${editingSlotIdx + 1}` : `Pick weapon for slot #${editingSlotIdx + 1}`}</span>
                  <button onClick={() => setEditingSlotIdx(null)} className="text-slate-400 hover:text-white">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="max-h-40 overflow-y-auto yos-scroll space-y-1">
                  {selectableWeapons.map((w) => {
                    const rc = RARITY_COLORS[w.rarity];
                    return (
                      <button
                        key={w.id}
                        onClick={() => handleSwapWeapon(w.id)}
                        className="w-full text-start px-2 py-1.5 rounded bg-black/45 hover:bg-white/10 border border-white/8 flex items-center justify-between gap-2 text-[11px]"
                      >
                        <span className="font-bold text-white truncate">{w.name[lang]}</span>
                        <span className="font-num text-[10px] font-black shrink-0" style={{ color: rc.hex }}>
                          {WEAPON_SHORT_CODE[w.id] ?? w.category.toUpperCase()}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              {showcaseWeapons.map((weapon, idx) => {
                const rc = RARITY_COLORS[weapon.rarity];
                const code = WEAPON_SHORT_CODE[weapon.id] ?? weapon.category.toUpperCase();
                return (
                  <button
                    key={`${weapon.id}_${idx}`}
                    onClick={() => setEditingSlotIdx(editingSlotIdx === idx ? null : idx)}
                    className="w-full group flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-gradient-to-r from-[#11192a] via-[#0d1422] to-[#080c15] border border-white/8 hover:border-amber-400/55 transition-all"
                  >
                    <div className="flex-1 min-w-0">
                      <WeaponSilhouetteSvg category={weapon.category} accent={rc.hex} />
                    </div>
                    <div className="text-end shrink-0 w-20">
                      <div className="font-display font-black text-xs text-white group-hover:text-amber-300 transition-colors">
                        {code}
                      </div>
                      <div className="text-[9px] font-bold truncate" style={{ color: rc.hex }}>
                        {weapon.name[lang]}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
