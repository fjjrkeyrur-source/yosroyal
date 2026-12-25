import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Crown,
  MessageSquare,
  Plus,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Star,
  UserCheck,
  Users,
} from 'lucide-react';
import { COSMETIC_MAP, GAME_MODES, getRankForPoints, PLAYER_CLASSES } from '../game/data';
import { t } from '../game/i18n';
import { PRIME_TIER_STYLE, type PrimeTierId } from '../game/primeApi';
import type { PartnerBadgePublic } from '../game/partnerApi';
import { GoldenYBadge } from './GoldenYBadge';
import { PlayerSave, ScreenId } from '../game/types';

interface LobbyOverlayProps {
  save: PlayerSave;
  liveSquadCode?: string | null;
  liveSquadCount?: number;
  primeTierId?: PrimeTierId | null;
  partnerBadge?: PartnerBadgePublic | null;
  onStartMatch: () => void;
  onOpenModePicker: () => void;
  onNavigate: (s: ScreenId) => void;
  onRotateHero: (delta: number) => void;
  onTriggerEmote: () => void;
  onInvitePartyBot: () => void;
  onRemovePartySlot: (id: string) => void;
}

export const LobbyOverlay: React.FC<LobbyOverlayProps> = ({
  save,
  liveSquadCode,
  liveSquadCount = 0,
  primeTierId = null,
  partnerBadge = null,
  onStartMatch,
  onOpenModePicker,
  onNavigate,
  onRotateHero,
  onTriggerEmote,
  onInvitePartyBot,
  onRemovePartySlot,
}) => {
  const lang = save.settings.language;
  const [newsIdx, setNewsIdx] = useState(0);
  const newsList = save.newsOverrides;
  const activeNews = newsList[newsIdx % newsList.length];
  const activeMode = GAME_MODES.find((m) => m.id === save.selectedMode) ?? GAME_MODES[0];
  const activeClass = PLAYER_CLASSES.find((c) => c.id === save.equipped.classId) ?? PLAYER_CLASSES[0];
  const activeSkin = COSMETIC_MAP[save.equipped.skinId] ?? COSMETIC_MAP.skin_nova_vibe;
  const rank = getRankForPoints(save.rankPoints);
  const partyBots = save.partyMembers.filter((m) => m.id !== 'self');

  return (
    <div className="pointer-events-none fixed inset-0 z-20 pt-11 sm:pt-14 flex flex-col justify-between yos-safe-bottom">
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

        {/* Squad Pedestal + Buttons */}
        <button
          onClick={partyBots[0] ? () => onRemovePartySlot(partyBots[0].id) : onInvitePartyBot}
          className="pointer-events-auto hidden md:flex items-center justify-center w-10 h-10 rounded-full bg-[#0d1118]/90 border border-slate-400/35 hover:border-amber-400 hover:scale-105 text-white transition-all absolute top-[44%] left-[31%]"
          title={partyBots[0] ? partyBots[0].name : lang === 'ar' ? 'دعوة عضو للفريق' : 'Invite to Squad'}
        >
          {partyBots[0] ? <span className="text-[11px] font-bold text-sky-300">×</span> : <Plus className="w-5 h-5" />}
        </button>

        <button
          onClick={partyBots[1] ? () => onRemovePartySlot(partyBots[1].id) : onInvitePartyBot}
          className="pointer-events-auto hidden md:flex items-center justify-center w-10 h-10 rounded-full bg-[#0d1118]/90 border border-slate-400/35 hover:border-amber-400 hover:scale-105 text-white transition-all absolute top-[44%] right-[31%]"
          title={partyBots[1] ? partyBots[1].name : lang === 'ar' ? 'دعوة عضو للفريق' : 'Invite to Squad'}
        >
          {partyBots[1] ? <span className="text-[11px] font-bold text-sky-300">×</span> : <Plus className="w-5 h-5" />}
        </button>

        <button
          onClick={partyBots[2] ? () => onRemovePartySlot(partyBots[2].id) : onInvitePartyBot}
          className="pointer-events-auto hidden lg:flex items-center justify-center w-10 h-10 rounded-full bg-[#0d1118]/90 border border-slate-400/35 hover:border-amber-400 hover:scale-105 text-white transition-all absolute top-[47%] right-[16%]"
          title={partyBots[2] ? partyBots[2].name : lang === 'ar' ? 'دعوة عضو للفريق' : 'Invite to Squad'}
        >
          {partyBots[2] ? <span className="text-[11px] font-bold text-sky-300">×</span> : <Plus className="w-5 h-5" />}
        </button>

        {/* News Card (Top Start corner - compact on phone, hidden on very short landscape) */}
        <div className="hidden sm:block pointer-events-auto absolute top-4 left-4 md:left-6 w-[230px] md:w-[270px] rounded-xl overflow-hidden yos-panel shadow-xl">
          <button
            onClick={() => onNavigate('news')}
            className="w-full text-start p-3 bg-gradient-to-br from-[#161e2b] via-[#111722] to-[#0b0e14] hover:brightness-110 transition-all"
          >
            <div className="flex items-center justify-between text-[11px] font-bold mb-1">
              <span style={{ color: activeNews.accent }}>{activeNews.tag[lang]}</span>
              <span className="text-slate-400 font-num">{activeNews.date}</span>
            </div>
            <div className="font-extrabold text-sm text-white leading-snug line-clamp-2">
              {activeNews.title[lang]}
            </div>
          </button>
          <div className="flex items-center justify-between px-3 py-1.5 bg-[#0b0f16]/95 border-t border-slate-400/15">
            <div className="flex gap-1.5">
              {newsList.map((n, idx) => (
                <button
                  key={n.id}
                  onClick={() => setNewsIdx(idx)}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === newsIdx % newsList.length ? 'w-5 bg-amber-400' : 'w-2 bg-white/25'
                  }`}
                  aria-label={`News ${idx + 1}`}
                />
              ))}
            </div>
            <div className="flex gap-1">
              <button
                onClick={() => setNewsIdx((i) => (i - 1 + newsList.length) % newsList.length)}
                className="p-0.5 text-slate-300 hover:text-white"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setNewsIdx((i) => (i + 1) % newsList.length)}
                className="p-0.5 text-slate-300 hover:text-white"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Battle Royale Play Panel (Bottom-Left) */}
        <div className="pointer-events-auto absolute bottom-1.5 sm:bottom-5 left-1.5 sm:left-4 md:left-6 w-[148px] sm:w-[245px] md:w-[270px] rounded-lg sm:rounded-2xl p-1.5 sm:p-4 yos-panel-strong shadow-2xl flex flex-col gap-1 sm:gap-3">
          <div className="text-center leading-none">
            <div className="font-display font-extrabold text-xs sm:text-2xl tracking-tight text-white">
              YOSBROS
            </div>
            <div className="font-display font-extrabold text-[10px] sm:text-xl tracking-wide text-amber-400 -mt-0.5">
              ROYALE
            </div>
          </div>

          {/* Mode Selector Button */}
          <button
            onClick={onOpenModePicker}
            className="w-full flex items-center justify-between gap-1 px-2 sm:px-3.5 py-1 sm:py-2.5 rounded-md sm:rounded-xl bg-gradient-to-r from-[#1e293b] to-[#334155] border border-amber-400/30 hover:border-amber-300 text-white font-bold text-[10px] sm:text-sm transition-all"
          >
            <span className="truncate">{activeMode.name[lang]}</span>
            <SlidersHorizontal className="w-3 h-3 sm:w-4 sm:h-4 text-amber-400 shrink-0" />
          </button>

          {/* Equipped Hero / Class Card */}
          <button
            onClick={() => onNavigate('locker')}
            className="hidden sm:flex w-full items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#161d29] border border-sky-400/30 hover:border-sky-300 text-start transition-colors"
          >
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-white truncate">{activeSkin.name[lang]}</div>
              <div className="text-[11px] font-semibold truncate" style={{ color: activeClass.color }}>
                {activeClass.name[lang]} · {t(lang, 'level')} {save.level}
              </div>
            </div>
            <div
              className="w-8 h-8 rounded-lg shrink-0 border border-white/25"
              style={{ background: `linear-gradient(135deg, ${activeSkin.primaryColor}, ${activeSkin.accentColor})` }}
            />
          </button>

          {/* BIG AMBER PLAY BUTTON */}
          <button
            onClick={onStartMatch}
            className="yos-btn-play w-full py-1.5 sm:py-3.5 rounded-md sm:rounded-xl font-display font-black text-xs sm:text-xl tracking-wide"
          >
            {t(lang, 'playBtn')}
          </button>

          {/* Live Online Squad Room Shortcut */}
          <button
            onClick={() => onNavigate('squad')}
            className={`w-full flex items-center justify-between gap-1 px-1.5 sm:px-3 py-0.5 sm:py-1.5 rounded-md sm:rounded-lg border text-[9px] sm:text-[11px] font-bold transition-colors ${
              liveSquadCode
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/30'
                : 'bg-cyan-500/15 border-cyan-400/35 text-cyan-200 hover:bg-cyan-500/25'
            }`}
          >
            <span className="flex items-center gap-1 truncate">
              <Users className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 shrink-0" />
              {liveSquadCode
                ? lang === 'ar'
                  ? `سكواد: ${liveSquadCode} (${liveSquadCount}/4)`
                  : `Squad: ${liveSquadCode} (${liveSquadCount}/4)`
                : lang === 'ar'
                  ? 'سكواد أونلاين'
                  : 'Online Squad'}
            </span>
          </button>

          {/* Quick Training / Mode Shortcut */}
          <button
            onClick={() => {
              onOpenModePicker();
            }}
            className="hidden sm:flex w-full items-center justify-center gap-1.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] font-bold text-sky-300 transition-colors"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>{t(lang, 'changeMode')} ({GAME_MODES.length})</span>
          </button>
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
              {save.partyMembers.length}/4
              <span className="hidden sm:inline"> · {t(lang, 'navSquad')}</span>
            </span>
          </button>
          <button
            onClick={() => onNavigate('squad')}
            className="flex items-center gap-1 px-1.5 sm:px-3.5 py-1 sm:py-2 rounded-lg sm:rounded-xl bg-[#161d29]/95 border border-slate-400/30 hover:border-amber-400 text-[9.5px] sm:text-xs font-bold text-white transition-colors"
          >
            <MessageSquare className="w-3 h-3 sm:w-4 sm:h-4 text-amber-400" />
            <span className="hidden sm:inline">{lang === 'ar' ? 'الدردشة' : 'Chat'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
