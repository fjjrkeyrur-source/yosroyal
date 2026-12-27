import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Flame,
  Gift,
  MapPin,
  Plus,
  Settings,
  Shield,
  Swords,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { GuildState, PlayerSave } from '../game/types';

type GuildTab = 'overview' | 'members' | 'rewards' | 'wars';

export const DEFAULT_GUILD_STATE: GuildState = {
  id: '3045046491',
  name: 'AXOLATOR',
  tag: 'YOS',
  division: '79 · Division - GUILD',
  region: 'Arabia · MENA',
  level: 5,
  xp: 41322,
  xpTarget: 157400,
  notice: 'Welcome! Play daily matches & Guild Wars to hit Lv.6!',
  memberCount: 29,
  maxMembers: 40,
  weeklyActivityPoints: 1195,
  claimedRewards: [],
  warReady: false,
};

const ACTIVITY_MILESTONES = [
  { points: 400, coins: 600, xp: 250, labelAr: 'صندوق التجنيد', labelEn: 'Recruit Crate' },
  { points: 800, coins: 1200, xp: 500, labelAr: 'إمدادات النخبة', labelEn: 'Elite Supply' },
  { points: 1195, coins: 2200, xp: 900, labelAr: 'شارة الحريق', labelEn: 'Blaze Honor' },
  { points: 2000, coins: 4000, xp: 1500, labelAr: 'غنائم النقابة', labelEn: 'Guild Treasury' },
];

export const GuildScreen: React.FC<{
  save: PlayerSave;
  onUpdateGuild: (nextGuild: GuildState, reward?: { coins: number; xp: number; label: string }) => void;
  onOpenSquad: () => void;
  onLaunchGuildWar: () => void;
  onToast: (msg: string) => void;
}> = ({ save, onUpdateGuild, onOpenSquad, onLaunchGuildWar, onToast }) => {
  const lang = save.settings.language;
  const guild: GuildState = useMemo(() => ({ ...DEFAULT_GUILD_STATE, ...(save.guild ?? {}) }), [save.guild]);
  const [tab, setTab] = useState<GuildTab>('overview');
  const [copiedId, setCopiedId] = useState(false);
  const [editingGuild, setEditingGuild] = useState(false);
  const [nameDraft, setNameDraft] = useState(guild.name);
  const [regionDraft, setRegionDraft] = useState(guild.region);
  const [noticeDraft, setNoticeDraft] = useState(guild.notice);

  const onlineFriends = save.friends.filter((f) => f.status !== 'offline' && !f.isBlocked);
  const membersList = useMemo(() => {
    const base = [
      {
        id: save.id,
        name: save.displayName,
        role: lang === 'ar' ? 'قائد النقابة' : 'Guild Leader',
        level: save.level,
        points: Math.max(480, Math.round(guild.weeklyActivityPoints * 0.42)),
        online: true,
        accent: '#facc15',
      },
      ...save.friends
        .filter((f) => !f.isBlocked)
        .slice(0, 6)
        .map((f, idx) => ({
          id: f.id,
          name: f.name,
          role:
            idx === 0
              ? lang === 'ar'
                ? 'نائب القائد'
                : 'Acting Officer'
              : idx < 3
                ? lang === 'ar'
                  ? 'نخبة'
                  : 'Elder'
                : lang === 'ar'
                  ? 'عضو'
                  : 'Member',
          level: f.level,
          points: Math.max(95, 420 - idx * 54),
          online: f.status !== 'offline',
          accent: idx === 0 ? '#f97316' : idx === 1 ? '#38bdf8' : '#a855f7',
        })),
    ];
    return base.sort((a, b) => b.points - a.points);
  }, [save.id, save.displayName, save.level, save.friends, guild.weeklyActivityPoints, lang]);

  const onlineCount = Math.max(9, onlineFriends.length + 1);
  const xpPct = Math.min(100, Math.max(4, Math.round((guild.xp / guild.xpTarget) * 100)));

  const todayKey = new Date().toISOString().slice(0, 10);
  const giftClaimedToday = guild.lastGiftClaimAt === todayKey;

  const handleCopyId = () => {
    navigator.clipboard?.writeText(guild.id).catch(() => {});
    setCopiedId(true);
    onToast(lang === 'ar' ? `تم نسخ رقم النقابة: ${guild.id}` : `Copied Guild ID: ${guild.id}`);
    window.setTimeout(() => setCopiedId(false), 1800);
  };

  const handleSaveGuildSettings = () => {
    const cleanName = nameDraft.trim().slice(0, 18) || guild.name;
    const cleanRegion = regionDraft.trim().slice(0, 24) || guild.region;
    const cleanNotice = noticeDraft.trim().slice(0, 90) || guild.notice;
    onUpdateGuild({
      ...guild,
      name: cleanName,
      region: cleanRegion,
      notice: cleanNotice,
    });
    setEditingGuild(false);
    onToast(lang === 'ar' ? 'تم تحديث بيانات النقابة' : 'Guild details updated');
  };

  const handleClaimDailyGift = () => {
    if (giftClaimedToday) {
      onToast(lang === 'ar' ? 'تم استلام صندوق اليوم بالفعل!' : 'Daily Guild Gift already claimed!');
      return;
    }
    const nextXp = guild.xp + 1200;
    const leveledUp = nextXp >= guild.xpTarget;
    onUpdateGuild(
      {
        ...guild,
        lastGiftClaimAt: todayKey,
        weeklyActivityPoints: guild.weeklyActivityPoints + 60,
        xp: leveledUp ? nextXp - guild.xpTarget : nextXp,
        level: leveledUp ? guild.level + 1 : guild.level,
      },
      {
        coins: 900,
        xp: 350,
        label: lang === 'ar' ? 'صندوق هدايا النقابة اليومي' : 'Daily Guild Gift Crate',
      },
    );
    onToast(lang === 'ar' ? 'تم استلام +900 عملة و +60 نشاط للنقابة!' : 'Claimed +900 YOS & +60 Guild Activity!');
  };

  const handleClaimMilestone = (milestone: (typeof ACTIVITY_MILESTONES)[number]) => {
    if (guild.claimedRewards.includes(milestone.points) || guild.weeklyActivityPoints < milestone.points) return;
    const nextXp = guild.xp + 1800;
    const leveledUp = nextXp >= guild.xpTarget;
    onUpdateGuild(
      {
        ...guild,
        claimedRewards: [...guild.claimedRewards, milestone.points],
        xp: leveledUp ? nextXp - guild.xpTarget : nextXp,
        level: leveledUp ? guild.level + 1 : guild.level,
      },
      {
        coins: milestone.coins,
        xp: milestone.xp,
        label: `${guild.name} · ${lang === 'ar' ? milestone.labelAr : milestone.labelEn}`,
      },
    );
    onToast(
      lang === 'ar'
        ? `تم استلام مكافأة النقابة: +${milestone.coins} YOS`
        : `Claimed Guild Reward: +${milestone.coins} YOS`,
    );
  };

  const handleToggleWarReady = () => {
    const nextReady = !guild.warReady;
    onUpdateGuild({
      ...guild,
      warReady: nextReady,
      weeklyActivityPoints: nextReady ? guild.weeklyActivityPoints + 25 : guild.weeklyActivityPoints,
    });
    onToast(
      nextReady
        ? lang === 'ar'
          ? 'تم تسجيل استعدادك لحرب النقابة (+25 نشاط)'
          : 'Marked ready for Guild Wars (+25 activity)'
        : lang === 'ar'
          ? 'تم إلغاء الاستعداد لحرب النقابة'
          : 'Guild War ready status cleared',
    );
  };

  const navItems: Array<{ id: GuildTab; label: string; sub?: string }> = [
    { id: 'overview', label: lang === 'ar' ? 'نظرة عامة' : 'OVERVIEW' },
    {
      id: 'members',
      label: lang === 'ar' ? 'الأعضاء المتصلون' : 'MEMBERS ONLINE',
      sub: `${onlineCount}`,
    },
    { id: 'rewards', label: lang === 'ar' ? 'مكافآت النشاط' : 'ACTIVITY REWARDS' },
    {
      id: 'wars',
      label: lang === 'ar' ? 'حروب النقابة' : 'GUILD WARS',
      sub: '19:00 - 23:00',
    },
  ];

  return (
    <div className="fixed inset-0 z-20 pt-12 sm:pt-16 pb-2 sm:pb-5 px-2 sm:px-4 md:px-6 flex flex-col pointer-events-none">
      <div className="pointer-events-auto flex-1 max-w-6xl w-full mx-auto rounded-xl bg-[#070b13]/96 border border-slate-400/20 shadow-[0_24px_70px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden relative">
        {/* Atmospheric obsidian + cobalt ember backdrop */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 62%, rgba(2,132,199,0.22), transparent 52%), radial-gradient(circle at 50% 24%, rgba(220,38,38,0.12), transparent 44%), linear-gradient(180deg, rgba(15,23,42,0.7) 0%, rgba(5,8,15,0.96) 100%)',
          }}
        />

        {/* Top NOTICE bar (Screenshot 1 top-left) */}
        <div className="relative z-10 flex items-center justify-between gap-3 px-4 py-2 bg-black/75 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-[11px] font-black tracking-widest uppercase text-amber-400 shrink-0">
              {lang === 'ar' ? 'إشعار' : 'NOTICE'}
            </span>
            <span className="w-px h-3.5 bg-amber-400/50 shrink-0" />
            <span className="text-xs font-semibold text-slate-200 truncate">{guild.notice}</span>
          </div>
          <button
            onClick={() => {
              setNameDraft(guild.name);
              setRegionDraft(guild.region);
              setNoticeDraft(guild.notice);
              setEditingGuild((v) => !v);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-white/8 hover:bg-amber-400/20 border border-white/15 hover:border-amber-400/50 text-[11px] font-bold text-slate-200 shrink-0 transition-colors"
          >
            <Settings className="w-3.5 h-3.5 text-amber-400" />
            <span>{lang === 'ar' ? 'تخصيص النقابة' : 'Manage'}</span>
          </button>
        </div>

        {/* Main 3-Column Free Fire Guild Stage */}
        <div className="relative z-10 flex-1 overflow-y-auto yos-scroll p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-[200px_1fr_290px] gap-4 items-stretch">
          {/* LEFT NAVIGATION RAIL */}
          <aside className="flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              {navItems.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setTab(item.id)}
                    style={{
                      clipPath: 'polygon(0 0, 100% 0, 94% 100%, 0 100%)',
                    }}
                    className={`w-full text-start px-3.5 py-2.5 transition-all flex items-center justify-between gap-2 border-s-4 ${
                      active
                        ? 'bg-gradient-to-r from-[#facc15] to-[#eab308] border-white text-[#090d16] shadow-[0_6px_22px_rgba(250,204,21,0.35)]'
                        : 'bg-[#0e1522]/85 hover:bg-[#172136] border-slate-600/40 text-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-black tracking-wide uppercase truncate">{item.label}</div>
                      {item.sub && (
                        <div
                          className={`text-[10px] font-num tabular-nums font-bold mt-0.5 ${
                            active ? 'text-[#1e1b08]' : 'text-slate-400'
                          }`}
                        >
                          {item.id === 'members'
                            ? `${lang === 'ar' ? 'متصل الآن' : 'Online'} · ${item.sub}`
                            : item.sub}
                        </div>
                      )}
                    </div>
                    {item.id === 'members' && (
                      <Users className={`w-4 h-4 shrink-0 ${active ? 'text-[#090d16]' : 'text-sky-400'}`} />
                    )}
                    {item.id === 'wars' && (
                      <Swords className={`w-4 h-4 shrink-0 ${active ? 'text-[#090d16]' : 'text-rose-400'}`} />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Guild Daily Gift Chest & Squad Invite CTA */}
            <div className="space-y-2 pt-2">
              <button
                onClick={handleClaimDailyGift}
                className={`w-full p-2.5 rounded border text-start flex items-center gap-2.5 transition-all ${
                  giftClaimedToday
                    ? 'bg-white/5 border-white/10 text-slate-400'
                    : 'bg-gradient-to-r from-amber-500/20 to-orange-500/10 border-amber-400/55 hover:border-amber-300 text-amber-200 shadow-[0_0_20px_rgba(245,158,11,0.18)]'
                }`}
              >
                <div className="w-9 h-9 rounded bg-black/50 border border-amber-400/40 flex items-center justify-center shrink-0">
                  <Gift className={`w-5 h-5 ${giftClaimedToday ? 'text-slate-500' : 'text-amber-300'}`} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-black truncate">
                    {lang === 'ar' ? 'هدية النقابة' : 'Guild Gift Box'}
                  </div>
                  <div className="text-[10px] font-bold text-slate-300 truncate">
                    {giftClaimedToday
                      ? lang === 'ar'
                        ? 'تم الاستلام اليوم'
                        : 'Claimed today'
                      : lang === 'ar'
                        ? 'استلم +900 عملة الآن'
                        : 'Claim +900 YOS now'}
                  </div>
                </div>
              </button>

              <button
                onClick={onOpenSquad}
                className="w-full px-3 py-2 rounded bg-[#101827] hover:bg-[#172236] border border-sky-400/30 text-sky-200 text-xs font-bold flex items-center justify-between"
              >
                <span>{lang === 'ar' ? 'غرفة الفريق والأصدقاء' : 'Squad & Friends'}</span>
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </aside>

          {/* CENTER STAGE: OVERVIEW SHIELD OR ACTIVE SUB-VIEW */}
          <main className="flex flex-col justify-center">
            {editingGuild && (
              <div className="mb-3 p-3.5 rounded-lg bg-[#0d1526]/95 border border-amber-400/45 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-amber-300">
                    {lang === 'ar' ? 'إعدادات النقابة' : 'Guild Settings'}
                  </span>
                  <button onClick={() => setEditingGuild(false)} className="text-slate-400 hover:text-white">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder={lang === 'ar' ? 'اسم النقابة' : 'Guild Name'}
                    className="px-2.5 py-1.5 rounded bg-black/50 border border-white/15 text-xs text-white"
                  />
                  <input
                    value={regionDraft}
                    onChange={(e) => setRegionDraft(e.target.value)}
                    placeholder={lang === 'ar' ? 'المنطقة' : 'Region'}
                    className="px-2.5 py-1.5 rounded bg-black/50 border border-white/15 text-xs text-white"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    value={noticeDraft}
                    onChange={(e) => setNoticeDraft(e.target.value)}
                    placeholder={lang === 'ar' ? 'رسالة إشعار النقابة' : 'Guild Notice'}
                    className="flex-1 px-2.5 py-1.5 rounded bg-black/50 border border-white/15 text-xs text-white"
                  />
                  <button
                    onClick={handleSaveGuildSettings}
                    className="px-4 py-1.5 rounded bg-amber-400 text-[#090d16] text-xs font-black shrink-0"
                  >
                    {lang === 'ar' ? 'حفظ' : 'Save'}
                  </button>
                </div>
              </div>
            )}

            {tab === 'overview' && (
              <div className="relative flex flex-col items-center justify-center py-2">
                {/* Shield Card matching Screenshot 1 */}
                <div
                  className="relative w-full max-w-md px-5 pt-4 pb-8 rounded-t-xl border border-slate-300/20 shadow-[0_20px_60px_rgba(2,132,199,0.3)] flex flex-col items-center text-center"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(30,41,59,0.88) 0%, rgba(15,23,42,0.94) 68%, rgba(3,105,161,0.58) 100%)',
                    clipPath: 'polygon(0 0, 100% 0, 100% 87%, 50% 100%, 0 87%)',
                  }}
                >
                  {/* Top Gear + Division Banner */}
                  <div className="w-full flex items-center justify-between mb-2">
                    <button
                      onClick={() => setEditingGuild((v) => !v)}
                      title={lang === 'ar' ? 'تعديل النقابة' : 'Guild Settings'}
                      className="w-7 h-7 rounded bg-black/45 border border-white/15 flex items-center justify-center text-slate-300 hover:text-amber-300"
                    >
                      <Settings className="w-3.5 h-3.5" />
                    </button>
                    <div className="flex items-center gap-1.5 px-3 py-1 bg-gradient-to-r from-purple-900/70 via-indigo-900/80 to-amber-700/50 border border-amber-400/45 text-[11px] font-black text-amber-200 tracking-wide">
                      <Shield className="w-3.5 h-3.5 text-amber-400" />
                      <span>{guild.division}</span>
                    </div>
                    <span className="w-7" />
                  </div>

                  {/* Custom Flaming Crest Emblem inside Metallic Shield */}
                  <div className="relative my-2 flex items-center justify-center">
                    <svg
                      viewBox="0 0 180 190"
                      className="w-36 h-38 sm:w-40 sm:h-42 drop-shadow-[0_12px_26px_rgba(239,68,68,0.45)]"
                      aria-hidden="true"
                    >
                      <defs>
                        <linearGradient id="guildShieldOuter" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#e2e8f0" />
                          <stop offset="50%" stopColor="#94a3b8" />
                          <stop offset="100%" stopColor="#475569" />
                        </linearGradient>
                        <linearGradient id="guildShieldInner" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#1e293b" />
                          <stop offset="100%" stopColor="#090d16" />
                        </linearGradient>
                        <linearGradient id="guildFlame" x1="0.5" y1="1" x2="0.5" y2="0">
                          <stop offset="0%" stopColor="#dc2626" />
                          <stop offset="50%" stopColor="#f97316" />
                          <stop offset="100%" stopColor="#fde047" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M90 12 L152 34 L144 128 L90 174 L36 128 L28 34 Z"
                        fill="url(#guildShieldOuter)"
                        stroke="#0f172a"
                        strokeWidth="4"
                      />
                      <path
                        d="M90 22 L141 41 L134 122 L90 162 L46 122 L39 41 Z"
                        fill="url(#guildShieldInner)"
                      />
                      {/* Flaming Crest */}
                      <path
                        d="M90 148 C56 138 42 104 54 74 C60 88 67 84 68 62 C78 72 86 50 86 28 C108 50 112 72 108 86 C116 80 122 66 124 54 C138 86 126 136 90 148 Z"
                        fill="url(#guildFlame)"
                        stroke="#1e0a0a"
                        strokeWidth="3"
                      />
                      {/* Cyber Eyes inside the flame */}
                      <path d="M67 98 L84 106 L69 111 Z" fill="#22d3ee" />
                      <path d="M113 98 L96 106 L111 111 Z" fill="#22d3ee" />
                      <path d="M107 66 L119 66 L113 78 Z" fill="#090d16" opacity="0.65" />
                    </svg>
                  </div>

                  {/* Guild Name + Copyable Guild ID */}
                  <div className="flex items-center gap-2 mt-1">
                    <Flame className="w-4 h-4 text-amber-400" />
                    <h2 className="font-display font-black text-2xl tracking-wider text-white uppercase">
                      {guild.name}
                    </h2>
                  </div>
                  <button
                    onClick={handleCopyId}
                    className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-num tabular-nums text-slate-300 hover:text-amber-300 transition-colors"
                  >
                    <span>GUILD ID {guild.id}</span>
                    {copiedId ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  </button>

                  {/* Members Count & Region */}
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-200">
                    <button
                      onClick={() => setTab('members')}
                      className="flex items-center gap-1.5 px-2.5 py-1 bg-black/45 border border-white/15 hover:border-amber-400/50 transition-colors"
                    >
                      <Users className="w-3.5 h-3.5 text-slate-300" />
                      <span className="font-num tabular-nums font-black">
                        {guild.memberCount}/{guild.maxMembers}
                      </span>
                      <Plus className="w-3.5 h-3.5 bg-white text-[#090d16] rounded-xs p-0.5" />
                    </button>
                    <div className="flex items-center gap-1 text-slate-300 font-semibold">
                      <MapPin className="w-3.5 h-3.5 text-sky-400" />
                      <span>{guild.region}</span>
                    </div>
                  </div>

                  {/* Guild XP Bar & Glowing Lv. 5 */}
                  <div className="w-full max-w-xs mt-4 space-y-1.5">
                    <div className="flex items-center justify-center gap-1.5 text-[11px] font-num tabular-nums font-black">
                      <Crown className="w-3.5 h-3.5 text-amber-400" />
                      <span className="text-orange-400">{guild.xp.toLocaleString()}</span>
                      <span className="text-slate-400">/ {guild.xpTarget.toLocaleString()}</span>
                    </div>
                    <div className="h-2.5 w-full bg-[#090d16]/90 border border-slate-400/25 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-red-500 via-orange-400 to-amber-300 transition-all duration-300"
                        style={{ width: `${xpPct}%` }}
                      />
                    </div>
                    <div className="pt-1 font-display font-black text-2xl tracking-wide text-amber-300 drop-shadow-[0_0_12px_rgba(250,204,21,0.55)] font-num tabular-nums">
                      Lv. {guild.level}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'members' && (
              <div className="bg-[#0d1424]/92 border border-white/15 rounded-lg p-4 space-y-3 h-full">
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                  <div>
                    <h3 className="text-sm font-black text-white">
                      {lang === 'ar' ? 'أعضاء النقابة المتصلون' : 'Guild Roster & Online Members'}
                    </h3>
                    <p className="text-[11px] text-slate-400 font-num tabular-nums">
                      {onlineCount} {lang === 'ar' ? 'متصل الآن' : 'online'} · {guild.memberCount}/{guild.maxMembers}
                    </p>
                  </div>
                  <button
                    onClick={onOpenSquad}
                    className="px-3 py-1.5 rounded bg-amber-400 text-[#090d16] text-xs font-black hover:brightness-105"
                  >
                    {lang === 'ar' ? 'دعوة للسكواد' : 'Invite Squad'}
                  </button>
                </div>
                <div className="space-y-2 max-h-80 overflow-y-auto yos-scroll">
                  {membersList.map((m, idx) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-3 px-3 py-2.5 rounded bg-white/5 border border-white/8"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-num tabular-nums text-xs font-black text-amber-400 w-5">
                          #{idx + 1}
                        </span>
                        <div
                          className="w-8 h-8 rounded flex items-center justify-center border border-white/20 shrink-0"
                          style={{ backgroundColor: `${m.accent}25` }}
                        >
                          <UserCheck className="w-4 h-4" style={{ color: m.accent }} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-black text-white truncate">{m.name}</div>
                          <div className="text-[10px] text-slate-400 font-num tabular-nums">
                            {m.role} · Lv.{m.level} ·{' '}
                            <span className={m.online ? 'text-emerald-400' : 'text-slate-500'}>
                              {m.online ? (lang === 'ar' ? 'متصل' : 'Online') : lang === 'ar' ? 'غير متصل' : 'Offline'}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="text-end shrink-0">
                        <div className="font-num tabular-nums text-xs font-black text-amber-300">{m.points}</div>
                        <div className="text-[9px] text-slate-400 uppercase">{lang === 'ar' ? 'نشاط' : 'PTS'}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'rewards' && (
              <div className="bg-[#0d1424]/92 border border-white/15 rounded-lg p-4 space-y-3 h-full">
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                  <div>
                    <h3 className="text-sm font-black text-white">
                      {lang === 'ar' ? 'مكافآت نشاط النقابة الأسبوعي' : 'Weekly Guild Activity Rewards'}
                    </h3>
                    <p className="text-[11px] text-slate-400 font-num tabular-nums">
                      {lang === 'ar' ? 'نقاط النشاط الحالية:' : 'Current Activity:'}{' '}
                      <span className="text-amber-300 font-black">{guild.weeklyActivityPoints}</span>
                    </p>
                  </div>
                  <Trophy className="w-5 h-5 text-amber-400" />
                </div>
                <div className="space-y-2.5">
                  {ACTIVITY_MILESTONES.map((ms) => {
                    const claimed = guild.claimedRewards.includes(ms.points);
                    const unlocked = guild.weeklyActivityPoints >= ms.points;
                    return (
                      <div
                        key={ms.points}
                        className={`flex items-center justify-between gap-3 p-3 rounded border ${
                          unlocked ? 'bg-amber-400/10 border-amber-400/40' : 'bg-white/4 border-white/10'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-black text-white">
                            {lang === 'ar' ? ms.labelAr : ms.labelEn}
                          </div>
                          <div className="text-[11px] text-slate-300 font-num tabular-nums">
                            {ms.points} PTS · +{ms.coins} YOS · +{ms.xp} XP
                          </div>
                        </div>
                        <button
                          disabled={claimed || !unlocked}
                          onClick={() => handleClaimMilestone(ms)}
                          className={`px-3.5 py-1.5 rounded text-xs font-black transition-all ${
                            claimed
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                              : unlocked
                                ? 'bg-amber-400 hover:bg-amber-300 text-[#090d16]'
                                : 'bg-white/10 text-slate-400 opacity-60 cursor-not-allowed'
                          }`}
                        >
                          {claimed
                            ? lang === 'ar'
                              ? 'مُستلم'
                              : 'Claimed'
                            : unlocked
                              ? lang === 'ar'
                                ? 'استلام'
                                : 'Claim'
                              : lang === 'ar'
                                ? 'مقفل'
                                : 'Locked'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'wars' && (
              <div className="bg-[#0d1424]/92 border border-rose-500/30 rounded-lg p-5 space-y-4 flex flex-col justify-between h-full">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-rose-400 text-xs font-black uppercase tracking-wider">
                    <Swords className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'حروب النقابة · 19:00 - 23:00' : 'GUILD WARS · 19:00 - 23:00'}</span>
                  </div>
                  <h3 className="text-xl font-display font-black text-white">
                    {lang === 'ar'
                      ? `قُد نقابة ${guild.name} نحو صدارة الترتيب`
                      : `Lead ${guild.name} into Guild Wars Combat`}
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {lang === 'ar'
                      ? 'خُض مواجهات كلاش سكواد أو فرق السكواد مع أعضاء نقابتك لكسب نقاط نشاط أسبوعية ورفع مستوى النقابة وفتح مكافآت النخبة.'
                      : 'Queue Clash Squad or Squad Battle Royale with your clanmates to earn Weekly Activity Points and level up your Guild.'}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 text-center">
                  <div className="p-3 rounded bg-black/45 border border-white/10">
                    <div className="text-[10px] text-slate-400">{lang === 'ar' ? 'ترتيب الشعبة' : 'Division Rank'}</div>
                    <div className="font-num tabular-nums text-lg font-black text-amber-300 mt-0.5">#79</div>
                  </div>
                  <div className="p-3 rounded bg-black/45 border border-white/10">
                    <div className="text-[10px] text-slate-400">{lang === 'ar' ? 'نقاط الحرب الأسبوعية' : 'War Activity'}</div>
                    <div className="font-num tabular-nums text-lg font-black text-sky-300 mt-0.5">
                      {guild.weeklyActivityPoints}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    onClick={handleToggleWarReady}
                    className={`flex-1 py-2.5 px-4 rounded font-black text-xs border transition-all ${
                      guild.warReady
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-white/8 border-white/20 text-white hover:border-amber-400/50'
                    }`}
                  >
                    {guild.warReady
                      ? lang === 'ar'
                        ? 'جاهز للحرب ✓'
                        : 'Ready for War ✓'
                      : lang === 'ar'
                        ? 'تأكيد الجاهزية (+25 نشاط)'
                        : 'Confirm Ready (+25 PTS)'}
                  </button>
                  <button
                    onClick={onLaunchGuildWar}
                    className="flex-1 py-2.5 px-4 rounded bg-gradient-to-r from-amber-400 to-orange-500 text-[#090d16] font-black text-xs shadow-lg hover:brightness-110"
                  >
                    {lang === 'ar' ? 'دخول حرب النقابة الآن' : 'Enter Guild War Match'}
                  </button>
                </div>
              </div>
            )}
          </main>

          {/* RIGHT PANEL: ACTIVITY LEADERBOARD & GUILD WEEKLY ACTIVITY (Screenshot 1 right) */}
          <aside className="flex flex-col gap-3">
            {/* Activity Leaderboard Header */}
            <div className="flex items-center justify-between px-3 py-2 bg-gradient-to-r from-[#172136] to-[#0f172a] border-s-4 border-amber-400">
              <div>
                <div className="text-[11px] font-black tracking-wider text-white uppercase">
                  {lang === 'ar' ? 'لوحة متصدري النشاط' : 'ACTIVITY LEADERBOARD'}
                </div>
                <div className="text-[10px] text-amber-300 font-bold">
                  {lang === 'ar' ? 'الموسم التنافسي' : 'Season Active'}
                </div>
              </div>
              <Trophy className="w-4 h-4 text-amber-400" />
            </div>

            {/* GUILD WEEKLY ACTIVITY Box */}
            <div className="flex-1 bg-[#0b1220]/90 border border-white/15 p-3 flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="text-[11px] font-black tracking-wider text-amber-300 uppercase">
                  {lang === 'ar' ? 'النشاط الأسبوعي للنقابة' : 'GUILD WEEKLY ACTIVITY'}
                </span>
                <span className="text-[10px] font-num tabular-nums text-slate-400">
                  Lv.{guild.level}
                </span>
              </div>

              <div className="flex items-center gap-3">
                {/* Left Vertical Points Plaque */}
                <div className="w-20 shrink-0 py-3 px-2 rounded bg-gradient-to-b from-[#1a2947] to-[#0e1729] border border-amber-400/40 flex flex-col items-center text-center">
                  <Crown className="w-5 h-5 text-amber-300 mb-1" />
                  <div className="font-num tabular-nums font-black text-xl text-amber-300 leading-none">
                    {guild.weeklyActivityPoints}
                  </div>
                  <div className="text-[9.5px] text-slate-300 font-bold leading-tight mt-1">
                    {lang === 'ar' ? 'نقاط النشاط' : 'Activity Points'}
                  </div>
                </div>

                {/* Contributor Rows */}
                <div className="flex-1 space-y-1.5 min-w-0">
                  {membersList.slice(0, 4).map((m, idx) => (
                    <div
                      key={m.id}
                      className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded border text-xs ${
                        idx === 0
                          ? 'bg-amber-400/12 border-amber-400/45 text-white'
                          : 'bg-white/5 border-white/10 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-5 h-5 rounded text-[10px] font-num font-black flex items-center justify-center shrink-0 border border-white/20"
                          style={{ backgroundColor: `${m.accent}35`, color: '#fff' }}
                        >
                          {m.name.slice(0, 1).toUpperCase()}
                        </span>
                        <span className="truncate font-bold text-[11px]">{m.name}</span>
                      </div>
                      <span className="font-num tabular-nums text-[11px] font-black text-amber-300 shrink-0">
                        {m.points}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Next Activity Milestone Quick Progress */}
              <div className="mt-auto pt-2 border-t border-white/10 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] text-slate-300 font-bold">
                  <span>{lang === 'ar' ? 'تقدم المكافآت الأسبوعية' : 'Weekly Reward Track'}</span>
                  <span className="font-num tabular-nums text-amber-300">{guild.weeklyActivityPoints} / 2000</span>
                </div>
                <div className="h-2 bg-black/60 border border-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-yellow-300"
                    style={{ width: `${Math.min(100, Math.round((guild.weeklyActivityPoints / 2000) * 100))}%` }}
                  />
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
