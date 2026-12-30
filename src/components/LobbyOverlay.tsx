import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  Gift,
  MessageSquare,
  Plus,
  RotateCcw,
  RotateCw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Star,
  UserCheck,
  Users,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { COSMETIC_MAP, GAME_MODES, getRankForPoints, PLAYER_CLASSES } from '../game/data';
import { t } from '../game/i18n';
import { PRIME_TIER_STYLE, type PrimeTierId } from '../game/primeApi';
import type { PartnerBadgePublic } from '../game/partnerApi';
import { GoldenYBadge } from './GoldenYBadge';
import { RankBadge } from './RankBadge';
import { squadVoice } from '../game/squadVoice';
import { PlayerClassId, PlayerSave, ScreenId } from '../game/types';

interface LobbyOverlayProps {
  save: PlayerSave;
  liveSquadCode?: string | null;
  liveSquadCount?: number;
  liveSquadMax?: number;
  maxPartySize?: number;
  onlineRoomsCount?: number;
  primeTierId?: PrimeTierId | null;
  partnerBadge?: PartnerBadgePublic | null;
  onStartMatch: () => void;
  onOpenModePicker: () => void;
  onOpenOnlineRooms?: () => void;
  onNavigate: (s: ScreenId) => void;
  onRotateHero: (delta: number) => void;
  onTriggerEmote: () => void;
  onInvitePartyBot: () => void;
  onRemovePartySlot: (id: string) => void;
  onSelectClass?: (classId: PlayerClassId) => void;
  onLoadPreset?: (presetId: string) => void;
  onSavePreset?: (name: string) => void;
  chatOpen?: boolean;
  onToggleChat?: () => void;
  onOpenSocialSquads?: () => void;
  activeSocialSquadTier?: 'poor' | 'rich' | null;
}

export const LobbyOverlay: React.FC<LobbyOverlayProps> = ({
  save,
  liveSquadCode,
  liveSquadCount = 0,
  liveSquadMax = 4,
  maxPartySize = 4,
  onlineRoomsCount = 0,
  primeTierId = null,
  partnerBadge = null,
  onStartMatch,
  onOpenModePicker,
  onOpenOnlineRooms,
  onNavigate,
  onRotateHero,
  onTriggerEmote,
  onInvitePartyBot,
  onRemovePartySlot,
  onSelectClass,
  onLoadPreset,
  onSavePreset,
  chatOpen = false,
  onToggleChat,
  onOpenSocialSquads,
  activeSocialSquadTier = null,
}) => {
  const lang = save.settings.language;
  const [newsIdx, setNewsIdx] = useState(0);
  const [cubeOpen, setCubeOpen] = useState(false);
  const [charFilter, setCharFilter] = useState<'all' | 'female' | 'male' | 'classic'>('all');
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  useEffect(() => squadVoice.subscribe((st) => setSpeakingMsgId(st.speakingMessageId)), []);
  const speakingMsg = speakingMsgId ? save.chatMessages.find((m) => m.id === speakingMsgId) ?? null : null;
  const newsList = save.newsOverrides;
  const activeNews = newsList[newsIdx % newsList.length];
  const activeMode = GAME_MODES.find((m) => m.id === save.selectedMode) ?? GAME_MODES[0];
  const activeClass = PLAYER_CLASSES.find((c) => c.id === save.equipped.classId) ?? PLAYER_CLASSES[0];
  const activeSkin = COSMETIC_MAP[save.equipped.skinId] ?? COSMETIC_MAP.skin_nova_vibe;
  const rank = getRankForPoints(save.rankPoints);
  const partyBots = save.partyMembers.filter((m) => m.id !== 'self');
  const filteredChars = PLAYER_CLASSES.filter((c) => {
    if (charFilter === 'female') return c.gender === 'female';
    if (charFilter === 'male') return c.gender === 'male';
    if (charFilter === 'classic') return !c.isActiveCharacter;
    return true;
  });

  return (
    <div className="pointer-events-none fixed inset-0 z-20 pt-[82px] sm:pt-[90px] flex flex-col justify-between yos-safe-bottom">
      {/* Center Character Nameplate & Flanking Squad + Buttons */}
      <div className="relative flex-1 w-full">
        {/* Nameplate floating above hero pedestal */}
        <div className="absolute top-2 sm:top-6 left-1/2 -translate-x-1/2 text-center pointer-events-auto">
          <div
            className={`inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-0.5 sm:py-1 rounded-lg bg-[#0d1118]/92 border shadow-lg ${
              primeTierId ? PRIME_TIER_STYLE[primeTierId].border : 'border-slate-400/25'
            }`}
          >
            <UserCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-sky-400" />
            <span className="font-bold text-[11px] sm:text-sm text-white">{save.displayName}</span>
            {partnerBadge && <GoldenYBadge badge={partnerBadge} lang={lang} size="xs" />}
            {primeTierId && (
              <button
                onClick={() => onNavigate('prime')}
                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[8.5px] sm:text-[10px] font-black tracking-wide ${PRIME_TIER_STYLE[primeTierId].badgeBg} ${PRIME_TIER_STYLE[primeTierId].badgeText}`}
              >
                <Crown className="w-2.5 h-2.5" />
                {primeTierId === 'god' ? 'GOD PRIME' : 'PRIME'}
              </button>
            )}
            <span className="inline-flex items-center gap-1 text-[10px] sm:text-xs font-num font-bold" style={{ color: rank.color }}>
              <RankBadge rank={rank.id} points={save.rankPoints} size={18} />
              <span>{rank.name[lang]}</span>
              {rank.id === 'grandmaster' && (
                <span
                  className="inline-flex items-center gap-0.5 text-amber-300 font-black"
                  title={lang === 'ar' ? `نجوم جراند ماستر: ${save.grandmasterStars ?? 0}` : `Grandmaster Stars: ${save.grandmasterStars ?? 0}`}
                >
                  <Star className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-amber-400 text-amber-300 drop-shadow-[0_0_6px_rgba(251,191,36,0.85)]" />
                  <span>{save.grandmasterStars ?? 0}</span>
                </span>
              )}
            </span>
          </div>
          <div className="hidden sm:block mt-1 text-[11px] font-semibold text-slate-300/90 drop-shadow">
            {save.isGuest ? t(lang, 'guestAccount') : save.displayName} · {t(lang, 'mouseVisibleBadge')}
          </div>
        </div>

        {/* Squad Pedestal + Buttons & Nameplates */}
        {[
          { idx: 0, posClass: 'top-[38%] sm:top-[41%] left-[14%] sm:left-[26%]' },
          { idx: 1, posClass: 'top-[38%] sm:top-[41%] right-[14%] sm:right-[26%]' },
          { idx: 2, posClass: 'top-[42%] sm:top-[45%] right-[2%] sm:right-[11%]' },
          ...(maxPartySize >= 5
            ? [{ idx: 3, posClass: 'top-[42%] sm:top-[45%] left-[2%] sm:left-[11%]' }]
            : []),
        ].map(({ idx, posClass }) => {
          const mate = partyBots[idx];
          const isRevive = mate?.id === 'owner_sq_simo';
          const isM10 = mate?.id === 'owner_sq_m10' || mate?.name?.toUpperCase() === 'M10';
          const isAssault =
            mate?.id === 'owner_sq_abu_refai' ||
            mate?.id === 'owner_sq_white444' ||
            isM10;
          if (mate) {
            const isSpeakingMate = Boolean(
              speakingMsg &&
                ((speakingMsg.memberId && speakingMsg.memberId === mate.id) || speakingMsg.sender === mate.name),
            );
            const bubbleBorder = isRevive
              ? 'border-emerald-400/80 shadow-[0_0_18px_rgba(52,211,153,0.32)]'
              : isM10 || mate.id === 'owner_sq_abu_refai'
                ? 'border-amber-400/85 shadow-[0_0_18px_rgba(251,191,36,0.38)]'
                : 'border-rose-400/80 shadow-[0_0_18px_rgba(244,63,94,0.32)]';
            return (
              <div key={mate.id} className={`absolute ${posClass} flex flex-col items-center pointer-events-none`}>
                {isSpeakingMate && speakingMsg && (
                  <div
                    dir={lang === 'ar' ? 'rtl' : 'ltr'}
                    className={`mb-2 max-w-[180px] sm:max-w-[230px] px-2.5 py-1.5 rounded-xl bg-[#090d16]/96 border text-[10px] sm:text-xs text-white leading-snug text-center animate-pop-in ${bubbleBorder}`}
                  >
                    <div className="flex items-center justify-center gap-1 mb-0.5 text-[9px] font-black text-amber-200">
                      <Volume2 className="w-3 h-3 animate-pulse shrink-0" />
                      <span>{mate.name}</span>
                    </div>
                    <div className="line-clamp-3 break-words">{speakingMsg.text}</div>
                  </div>
                )}
                <div
                  className={`pointer-events-auto flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-[#0d1118]/92 border shadow-lg transition-all ${
                    isSpeakingMate
                      ? `${bubbleBorder} scale-105`
                      : isRevive
                        ? 'border-emerald-400/65'
                        : isM10
                          ? 'border-amber-400/80'
                          : isAssault
                            ? 'border-rose-400/65'
                            : 'border-sky-400/45'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      isRevive ? 'bg-emerald-400' : isM10 ? 'bg-amber-400' : isAssault ? 'bg-rose-400' : 'bg-sky-400'
                    } ${isSpeakingMate ? 'animate-pulse' : ''}`}
                  />
                  <span className={`text-[10px] sm:text-xs font-extrabold whitespace-nowrap ${isM10 ? 'text-amber-200' : 'text-white'}`}>
                    {mate.name}
                  </span>
                  {(isRevive || isAssault) && (
                    <span
                      className={`text-[8px] sm:text-[9px] font-black px-1 py-0.5 rounded ${
                        isRevive
                          ? 'bg-emerald-500/25 text-emerald-200'
                          : isM10
                            ? 'bg-amber-500/30 text-amber-200'
                            : 'bg-rose-500/25 text-rose-200'
                      }`}
                    >
                      {isRevive
                        ? lang === 'ar'
                          ? 'رفايف'
                          : 'REV'
                        : isM10
                          ? lang === 'ar'
                            ? 'هجوم 60%'
                            : 'ATK 60%'
                          : lang === 'ar'
                            ? 'هجوم'
                            : 'ATK'}
                    </span>
                  )}
                  <button
                    onClick={() => onRemovePartySlot(mate.id)}
                    className="ms-0.5 text-[11px] font-bold text-slate-400 hover:text-rose-300 leading-none"
                    title={lang === 'ar' ? 'إزالة من الفريق' : 'Remove from squad'}
                  >
                    ×
                  </button>
                </div>
              </div>
            );
          }
          return (
            <button
              key={`empty_${idx}`}
              onClick={onInvitePartyBot}
              className={`pointer-events-auto flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#0d1118]/90 border border-slate-400/35 hover:border-amber-400 hover:scale-105 text-white transition-all absolute ${posClass}`}
              title={lang === 'ar' ? 'دعوة عضو للفريق' : 'Invite to Squad'}
            >
              <Plus className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          );
        })}

        {/* News Card (Top Start corner - aligned with Play Dock, compact to preserve 3D viewport) */}
        <div className="hidden sm:block pointer-events-auto absolute top-2.5 md:top-3 left-3 md:left-5 w-[224px] md:w-[242px] rounded-xl overflow-hidden bg-[#0b0f18]/95 border border-white/12 shadow-xl">
          <button
            onClick={() => onNavigate('news')}
            className="w-full text-start p-2.5 bg-gradient-to-br from-[#151d2b]/90 via-[#101622]/90 to-[#0b0e14]/90 hover:brightness-110 transition-all"
          >
            <div className="flex items-center justify-between text-[10px] font-bold mb-0.5">
              <span style={{ color: activeNews.accent }}>{activeNews.tag[lang]}</span>
              <span className="text-slate-400 font-num tabular-nums">{activeNews.date}</span>
            </div>
            <div className="font-extrabold text-xs text-white leading-snug line-clamp-1">
              {activeNews.title[lang]}
            </div>
          </button>
          <div className="flex items-center justify-between px-2.5 py-1 bg-[#090d14]/95 border-t border-white/10">
            <div className="flex gap-1">
              {newsList.map((n, idx) => (
                <button
                  key={n.id}
                  onClick={() => setNewsIdx(idx)}
                  className={`h-1 rounded-full transition-all ${
                    idx === newsIdx % newsList.length ? 'w-4 bg-amber-400' : 'w-1.5 bg-white/25'
                  }`}
                  aria-label={`News ${idx + 1}`}
                />
              ))}
            </div>
            <div className="flex gap-0.5">
              <button
                onClick={() => setNewsIdx((i) => (i - 1 + newsList.length) % newsList.length)}
                className="p-0.5 text-slate-300 hover:text-white"
              >
                <ChevronLeft className="w-3 h-3" />
              </button>
              <button
                onClick={() => setNewsIdx((i) => (i + 1) % newsList.length)}
                className="p-0.5 text-slate-300 hover:text-white"
              >
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Battle Royale Play Dock (Bottom-Left — Compact, Unclipped, Single Focal Anchor) */}
        <div className="pointer-events-auto absolute bottom-1.5 sm:bottom-4 left-1.5 sm:left-3 md:left-5 w-[156px] sm:w-[224px] md:w-[242px] rounded-xl sm:rounded-2xl p-2 sm:p-3 bg-[#0b0f18]/96 border border-white/12 shadow-2xl flex flex-col gap-1.5 sm:gap-2">
          {/* Compact Single-Line Brand + Mode Count */}
          <div className="flex items-center justify-between px-0.5 leading-none">
            <div className="font-display font-black text-[11px] sm:text-sm tracking-wide text-white whitespace-nowrap">
              YOSBROS <span className="text-amber-400">ROYALE</span>
            </div>
            <span className="hidden sm:inline font-num tabular-nums text-[10px] font-bold text-slate-400">
              {GAME_MODES.length} {lang === 'ar' ? 'طور' : 'Modes'}
            </span>
          </div>

          {/* Mode Selector Button (Unified — no duplicate bottom mode button) */}
          <button
            onClick={onOpenModePicker}
            className="w-full flex items-center justify-between gap-1.5 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg bg-white/6 border border-white/12 hover:border-amber-400/50 text-white font-bold text-[10px] sm:text-xs transition-all duration-150"
          >
            <span className="truncate">{activeMode.name[lang]}</span>
            <SlidersHorizontal className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400 shrink-0" />
          </button>

          {/* Compact Equipped Hero / Loadout Strip */}
          <button
            onClick={() => onNavigate('locker')}
            className="hidden sm:flex w-full items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 hover:border-sky-400/45 text-start transition-colors duration-150"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div
                className="w-5 h-5 rounded-md shrink-0 border border-white/25"
                style={{ background: `linear-gradient(135deg, ${activeSkin.primaryColor}, ${activeSkin.accentColor})` }}
              />
              <span className="text-[11px] font-bold text-slate-100 truncate">{activeSkin.name[lang]}</span>
            </div>
            <span className="text-[10px] font-num tabular-nums font-bold shrink-0" style={{ color: activeClass.color }}>
              Lv.{save.level}
            </span>
          </button>

          {/* Focal Anchor: Play CTA + Active Characters Cube */}
          <div className="flex items-stretch gap-1.5">
            <button
              onClick={onStartMatch}
              className="yos-btn-play flex-1 py-1.5 sm:py-2.5 rounded-lg sm:rounded-xl font-display font-black text-xs sm:text-base tracking-wide whitespace-nowrap"
            >
              {t(lang, 'playBtn')}
            </button>
            <button
              type="button"
              onClick={() => setCubeOpen(true)}
              title={lang === 'ar' ? 'الشخصيات النشيطة والتشكيلات' : 'Active Characters & Loadouts'}
              aria-label={lang === 'ar' ? 'الشخصيات النشيطة والتشكيلات' : 'Active Characters & Loadouts'}
              className="relative shrink-0 w-8 sm:w-11 rounded-lg sm:rounded-xl overflow-hidden bg-gradient-to-br from-[#2a1f4a] via-[#1b1530] to-[#0f101a] border border-amber-400/80 hover:border-amber-200 hover:scale-[1.03] active:scale-95 transition-all duration-150 shadow-[0_0_12px_rgba(250,204,21,0.3)]"
            >
              <img
                src="/assets/aistudio/image_15711c57.png"
                alt={lang === 'ar' ? 'مكعب الشخصيات النشيطة' : 'Active Characters Cube'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              {activeClass.isActiveCharacter && (
                <span
                  className="absolute bottom-0.5 end-0.5 w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full border border-black/80 flex items-center justify-center"
                  style={{ backgroundColor: activeClass.color }}
                >
                  <Zap className="w-1.5 h-1.5 sm:w-2 sm:h-2 text-[#090d16]" />
                </span>
              )}
            </button>
          </div>

          {/* Compact 2x2 Shortcut Grid (Zero Truncation, Clean Pro Alignment) */}
          <div className="grid grid-cols-2 gap-1 sm:gap-1.5">
            <button
              onClick={() => (onOpenOnlineRooms ? onOpenOnlineRooms() : onNavigate('squad'))}
              className={`flex items-center justify-center gap-1 px-1.5 py-1 sm:py-1.5 rounded-lg border text-[9px] sm:text-[10.5px] font-bold transition-colors duration-150 whitespace-nowrap overflow-hidden ${
                liveSquadCode
                  ? 'bg-emerald-500/18 border-emerald-400/45 text-emerald-200 hover:bg-emerald-500/28'
                  : 'bg-cyan-500/15 border-cyan-400/45 text-cyan-200 hover:bg-cyan-500/28'
              }`}
            >
              <Users className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
              <span className="truncate font-num tabular-nums">
                {liveSquadCode
                  ? `${liveSquadCode} (${liveSquadCount}/${liveSquadMax})`
                  : lang === 'ar'
                    ? onlineRoomsCount > 0
                      ? `رومات (${onlineRoomsCount})`
                      : 'رومات أونلاين'
                    : onlineRoomsCount > 0
                      ? `Rooms (${onlineRoomsCount})`
                      : 'Online Rooms'}
              </span>
            </button>

            <button
              onClick={() => onNavigate('luck_royale')}
              className="flex items-center justify-center gap-1 px-1.5 py-1 sm:py-1.5 rounded-lg bg-emerald-950/75 border border-emerald-400/45 hover:border-emerald-300 text-emerald-200 text-[9px] sm:text-[10.5px] font-extrabold transition-all duration-150 whitespace-nowrap overflow-hidden hover:brightness-110"
            >
              <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-300 shrink-0" />
              <span className="truncate">{lang === 'ar' ? 'عجلة الحظ' : 'Luck Royale'}</span>
            </button>

            <button
              onClick={() => onNavigate('itachi')}
              className="flex items-center justify-center gap-1 px-1.5 py-1 sm:py-1.5 rounded-lg bg-rose-950/75 border border-red-500/50 hover:border-red-300 text-red-100 text-[9px] sm:text-[10.5px] font-extrabold transition-all duration-150 whitespace-nowrap overflow-hidden hover:brightness-110"
            >
              <Crown className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-red-400 shrink-0" />
              <span className="truncate">{lang === 'ar' ? 'إيتاتشي' : 'Itachi'}</span>
            </button>

            <button
              onClick={() => onNavigate('naruto')}
              className="flex items-center justify-center gap-1 px-1.5 py-1 sm:py-1.5 rounded-lg bg-amber-950/75 border border-amber-400/50 hover:border-amber-200 text-amber-100 text-[9px] sm:text-[10.5px] font-extrabold transition-all duration-150 whitespace-nowrap overflow-hidden hover:brightness-110"
            >
              <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-300 shrink-0" />
              <span className="truncate">{lang === 'ar' ? 'ناروتو (4)' : 'Naruto (4)'}</span>
            </button>
          </div>
        </div>

        {/* Hero Controls (Center Bottom) */}
        <div className="pointer-events-auto absolute bottom-1.5 sm:bottom-5 left-1/2 -translate-x-1/2 flex items-center gap-0.5 sm:gap-2 px-1 sm:px-3 py-0.5 sm:py-1.5 rounded-lg sm:rounded-xl bg-[#0d1118]/90 border border-slate-400/25">
          <button
            onClick={() => onRotateHero(-0.55)}
            className="p-1 sm:p-1.5 rounded-md sm:rounded-lg hover:bg-white/15 text-slate-200"
            title="Rotate Left"
          >
            <RotateCcw className="w-3 h-3 sm:w-4 sm:h-4" />
          </button>
          <button
            onClick={onTriggerEmote}
            className="flex items-center gap-1 px-1.5 sm:px-3 py-0.5 sm:py-1 rounded-md sm:rounded-lg bg-slate-700/80 hover:bg-slate-600 text-[9.5px] sm:text-xs font-bold text-white"
          >
            <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400" />
            <span className="hidden sm:inline">{lang === 'ar' ? 'رقصة' : 'Emote'}</span>
          </button>
          <button
            onClick={() => onRotateHero(0.55)}
            className="p-1 sm:p-1.5 rounded-md sm:rounded-lg hover:bg-white/15 text-slate-200"
            title="Rotate Right"
          >
            <RotateCw className="w-3 h-3 sm:w-4 sm:h-4" />
          </button>
        </div>

        {/* Bottom-Right Party & Chat Shortcut */}
        <div className="pointer-events-auto absolute bottom-1.5 sm:bottom-5 right-1.5 sm:right-4 md:right-6 flex items-center gap-1 sm:gap-2">
          <button
            onClick={() => onNavigate('squad')}
            className="flex items-center gap-1 sm:gap-2 px-1.5 sm:px-3.5 py-1 sm:py-2 rounded-lg sm:rounded-xl yos-panel hover:border-sky-400/60 text-[9.5px] sm:text-xs font-bold text-white transition-colors"
          >
            <Users className="w-3 h-3 sm:w-4 sm:h-4 text-sky-400" />
            <span>
              {save.partyMembers.length}/{maxPartySize}
              <span className="hidden sm:inline"> · {t(lang, 'navSquad')}</span>
            </span>
          </button>
          {onOpenSocialSquads && (
            <button
              type="button"
              onClick={onOpenSocialSquads}
              className={`flex items-center gap-1 px-1.5 sm:px-3 py-1 sm:py-2 rounded-lg sm:rounded-xl border text-[9.5px] sm:text-xs font-bold transition-colors ${
                activeSocialSquadTier === 'rich'
                  ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                  : activeSocialSquadTier === 'poor'
                    ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                    : 'bg-[#161d29]/95 border-emerald-400/40 hover:border-amber-400 text-emerald-200'
              }`}
              title={lang === 'ar' ? 'سكوادات فقراء وأغنياء' : 'Poor & Rich Squads'}
            >
              {activeSocialSquadTier === 'rich' ? (
                <Crown className="w-3 h-3 sm:w-4 sm:h-4 text-amber-300" />
              ) : (
                <Gift className="w-3 h-3 sm:w-4 sm:h-4 text-emerald-300" />
              )}
              <span className="hidden sm:inline">
                {lang === 'ar' ? 'فقراء / أغنياء' : 'Poor & Rich'}
              </span>
            </button>
          )}
          <button
            onClick={() => (onToggleChat ? onToggleChat() : onNavigate('squad'))}
            className={`flex items-center gap-1 px-1.5 sm:px-3.5 py-1 sm:py-2 rounded-lg sm:rounded-xl border text-[9.5px] sm:text-xs font-bold text-white transition-colors ${
              chatOpen
                ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                : 'bg-[#161d29]/95 border-slate-400/30 hover:border-amber-400'
            }`}
          >
            <MessageSquare className="w-3 h-3 sm:w-4 sm:h-4 text-amber-400" />
            <span className="hidden sm:inline">{lang === 'ar' ? 'الدردشة' : 'Chat'}</span>
          </button>
        </div>
      </div>

      {/* Free Fire-Style Preset Cube & Active Characters Modal */}
      {cubeOpen && (
        <div
          className="pointer-events-auto fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-2.5 sm:p-5"
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          onClick={() => setCubeOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[88vh] rounded-2xl bg-[#0c111d] border-2 border-amber-400/55 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 px-4 py-3 bg-gradient-to-r from-[#24193f] via-[#13192a] to-[#0c111d] border-b border-amber-400/30">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/assets/aistudio/image_15711c57.png"
                  alt=""
                  className="w-10 h-10 rounded-lg border border-amber-400/70 object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm sm:text-base font-black text-amber-300 truncate">
                    {lang === 'ar' ? 'مكعب الشخصيات النشيطة والتشكيلات' : 'Active Characters & Loadout Cube'}
                  </div>
                  <div className="text-[11px] text-slate-300 truncate">
                    {lang === 'ar'
                      ? `المفعّل حاليًا: ${activeClass.name.ar} — ${activeClass.role.ar}`
                      : `Equipped: ${activeClass.name.en} — ${activeClass.role.en}`}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setCubeOpen(false)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Loadout Preset Slots */}
            <div className="px-4 py-2.5 bg-[#090d16] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-extrabold text-slate-400">
                  {lang === 'ar' ? 'التشكيلات السريعة:' : 'Quick Slots:'}
                </span>
                {save.presets.slice(0, 4).map((p, idx) => (
                  <button
                    key={p.id}
                    onClick={() => onLoadPreset?.(p.id)}
                    className="px-2.5 py-1 rounded-md bg-purple-500/20 hover:bg-purple-500/35 border border-purple-400/40 text-[11px] font-black text-purple-100"
                  >
                    {idx + 1} · {p.name}
                  </button>
                ))}
              </div>
              {onSavePreset && (
                <button
                  onClick={() => onSavePreset(`${activeClass.name[lang]} #${save.presets.length + 1}`)}
                  className="px-2.5 py-1 rounded-md bg-amber-400 text-[#0b0e14] text-[11px] font-black flex items-center gap-1 hover:brightness-110"
                >
                  <Save className="w-3 h-3" />
                  {lang === 'ar' ? 'حفظ الحالية' : 'Save Current'}
                </button>
              )}
            </div>

            {/* Gender / Active Character Filter Tabs */}
            <div className="px-4 py-2 bg-[#0d1322] border-b border-white/10 flex items-center gap-1.5 overflow-x-auto">
              {(
                [
                  ['all', lang === 'ar' ? `الكل (${PLAYER_CLASSES.length})` : `All (${PLAYER_CLASSES.length})`],
                  ['female', lang === 'ar' ? 'نشيطة · بنات (3)' : 'Active · Girls (3)'],
                  ['male', lang === 'ar' ? 'نشيطة · أولاد (3)' : 'Active · Boys (3)'],
                  ['classic', lang === 'ar' ? 'كلاسيكية (5)' : 'Classic (5)'],
                ] as const
              ).map(([fid, label]) => (
                <button
                  key={fid}
                  onClick={() => setCharFilter(fid)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold border shrink-0 transition-colors ${
                    charFilter === fid
                      ? 'bg-amber-400 text-[#0b0e14] border-amber-200'
                      : 'bg-white/6 text-slate-200 border-white/10 hover:bg-white/12'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Character Grid */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {filteredChars.map((c) => {
                const isSelected = save.equipped.classId === c.id;
                const genderBadge =
                  c.gender === 'female'
                    ? lang === 'ar'
                      ? 'بنت · نشيطة'
                      : 'Female · Active'
                    : c.gender === 'male'
                      ? lang === 'ar'
                        ? 'ولد · نشيط'
                        : 'Male · Active'
                      : lang === 'ar'
                        ? 'كلاسيك'
                        : 'Classic';
                return (
                  <button
                    key={c.id}
                    onClick={() => onSelectClass?.(c.id)}
                    className={`relative p-3 rounded-xl border text-start transition-all overflow-hidden flex flex-col gap-1.5 ${
                      isSelected
                        ? 'bg-[#172033] border-amber-400 ring-1 ring-amber-300/80 shadow-lg'
                        : 'bg-[#101624] border-white/12 hover:border-white/35'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className="w-8 h-8 rounded-lg flex items-center justify-center border border-white/20 shrink-0"
                          style={{ background: `radial-gradient(circle, ${c.color}66, #0a0f1c)` }}
                        >
                          {c.isActiveCharacter ? (
                            <Zap className="w-4 h-4 text-white" />
                          ) : (
                            <Star className="w-4 h-4 text-white" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-black text-xs sm:text-sm text-white truncate">{c.name[lang]}</div>
                          <span
                            className="inline-block text-[9.5px] font-extrabold px-1.5 py-0.5 rounded mt-0.5"
                            style={{
                              backgroundColor: `${c.color}28`,
                              color: c.color,
                            }}
                          >
                            {genderBadge}
                          </span>
                        </div>
                      </div>
                      {isSelected && (
                        <span className="w-5 h-5 rounded-md bg-amber-400 text-[#0b0e14] flex items-center justify-center shrink-0">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </span>
                      )}
                    </div>

                    {c.activeSkillName && (
                      <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-md bg-black/35 border border-white/10">
                        <span className="text-[10.5px] font-black text-amber-300 truncate">
                          {c.activeSkillName[lang]}
                        </span>
                        {c.cooldownSec && (
                          <span className="text-[9.5px] font-num font-bold text-cyan-300 shrink-0">
                            {c.cooldownSec}s
                          </span>
                        )}
                      </div>
                    )}

                    <p className="text-[10.5px] text-slate-300 leading-snug">{c.passive[lang]}</p>

                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {c.bonusHp > 0 && (
                        <span className="text-[9px] font-num font-bold px-1.5 py-0.5 rounded bg-emerald-500/18 text-emerald-300">
                          +{c.bonusHp} HP
                        </span>
                      )}
                      {c.bonusShield > 0 && (
                        <span className="text-[9px] font-num font-bold px-1.5 py-0.5 rounded bg-sky-500/18 text-sky-300">
                          +{c.bonusShield} SH
                        </span>
                      )}
                      {c.speedMult > 1.0 && (
                        <span className="text-[9px] font-num font-bold px-1.5 py-0.5 rounded bg-purple-500/18 text-purple-200">
                          +{Math.round((c.speedMult - 1) * 100)}% SPD
                        </span>
                      )}
                      {c.buildDiscount > 0 && (
                        <span className="text-[9px] font-num font-bold px-1.5 py-0.5 rounded bg-amber-500/18 text-amber-300">
                          -{c.buildDiscount} MAT
                        </span>
                      )}
                      {c.healBoost > 1.0 && (
                        <span className="text-[9px] font-num font-bold px-1.5 py-0.5 rounded bg-rose-500/18 text-rose-300">
                          +{Math.round((c.healBoost - 1) * 100)}% HEAL
                        </span>
                      )}
                    </div>
                    <div className="absolute inset-x-0 bottom-0 h-[3px]" style={{ backgroundColor: isSelected ? c.color : '#1e293b' }} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
