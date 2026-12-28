import React from 'react';
import {
  Bell,
  Cloud,
  CloudUpload,
  Coins,
  Crown,
  Gem,
  Globe,
  Loader2,
  LogIn,
  LogOut,
  Maximize2,
  Minimize2,
  Settings,
  Shield,
  Volume2,
  VolumeX,
  User,
} from 'lucide-react';
import { t } from '../game/i18n';
import { xpForLevel } from '../game/data';
import { formatYosGems, type PrimeTierId } from '../game/primeApi';
import type { PartnerBadgePublic } from '../game/partnerApi';
import { GoldenYBadge } from './GoldenYBadge';
import { Language, PlayerSave, ScreenId } from '../game/types';

interface LobbyTopBarProps {
  save: PlayerSave;
  activeScreen: ScreenId;
  cloudSignedIn?: boolean;
  cloudEmail?: string | null;
  cloudStatus?: 'idle' | 'saving' | 'saved' | 'error';
  yosGems?: number;
  yosGemsInfinite?: boolean;
  primeTierId?: PrimeTierId | null;
  partnerBadge?: PartnerBadgePublic | null;
  showPartnersTab?: boolean;
  pendingGiftsCount?: number;
  gemPulse?: boolean;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onGoogleSignIn?: () => void;
  onSignOut?: () => void;
  onSaveNow?: () => void;
  onNavigate: (s: ScreenId) => void;
  onToggleLang: () => void;
  onToggleMute: () => void;
  onOpenNotifications: () => void;
  onOpenOnlineRooms?: () => void;
  onlineRoomsCount?: number;
}

export const LobbyTopBar: React.FC<LobbyTopBarProps> = ({
  save,
  activeScreen,
  cloudSignedIn,
  cloudEmail,
  cloudStatus = 'idle',
  yosGems = 0,
  yosGemsInfinite = false,
  primeTierId = null,
  partnerBadge = null,
  showPartnersTab = false,
  pendingGiftsCount = 0,
  gemPulse = false,
  isFullscreen = false,
  onToggleFullscreen,
  onGoogleSignIn,
  onSignOut,
  onSaveNow,
  onNavigate,
  onToggleLang,
  onToggleMute,
  onOpenNotifications,
  onOpenOnlineRooms,
  onlineRoomsCount = 0,
}) => {
  const lang: Language = save.settings.language;
  const unreadCount = save.notifications.filter((n) => !n.read).length;
  const nextXp = xpForLevel(save.level);
  const xpPct = Math.min(100, Math.round((save.xp / nextXp) * 100));

  const navItems: Array<{ id: ScreenId; label: string; badge?: number; accent?: 'luck' | 'cube' }> = [
    { id: 'lobby', label: t(lang, 'navPlay') },
    { id: 'luck_royale', label: lang === 'ar' ? 'عجلة الحظ' : 'LUCK ROYALE', accent: 'luck' },
    { id: 'prime', label: 'PRIME' },
    { id: 'gifts', label: lang === 'ar' ? 'مركز الهدايا' : 'Gift Center', badge: pendingGiftsCount > 0 ? pendingGiftsCount : undefined },
    ...((showPartnersTab || partnerBadge) ? [{ id: 'partners' as ScreenId, label: lang === 'ar' ? 'الشركاء' : 'Partners' }] : []),
    { id: 'battlepass', label: t(lang, 'navSeason') },
    { id: 'tournaments', label: lang === 'ar' ? 'البطولات' : 'Tournaments' },
    { id: 'magic_cube', label: lang === 'ar' ? 'متجر ماجيك كيوب' : 'Magic Cube Store', accent: 'cube' },
    { id: 'locker', label: t(lang, 'navLocker') },
    { id: 'hiphop', label: lang === 'ar' ? 'الهيب هوب' : 'HIP HOP' },
    { id: 'yoskiro', label: lang === 'ar' ? 'الملك YOSKIRO' : 'YOSKIRO' },
    { id: 'vault50', label: lang === 'ar' ? 'خزنة 50' : 'Vault 50' },
    { id: 'redeem', label: lang === 'ar' ? 'أكواد السكنات' : 'Redeem' },
    { id: 'lab', label: lang === 'ar' ? 'المختبر' : 'Lab' },
    { id: 'events', label: t(lang, 'navEvents') },
    { id: 'squad', label: t(lang, 'navSquad') },
    { id: 'guild', label: lang === 'ar' ? 'النقابة' : 'Guild' },
    { id: 'quests', label: t(lang, 'navQuests') },
    { id: 'ranked', label: t(lang, 'navRanked') },
    { id: 'profile', label: t(lang, 'navCareer') },
  ];

  return (
    <header className="relative z-30 flex items-center justify-between gap-1 sm:gap-3 px-1.5 sm:px-4 md:px-6 py-1 sm:py-2.5 bg-[#0d1118]/92 border-b border-slate-400/20 yos-safe-top">
      {/* Navigation Links */}
      <div className="flex items-center gap-0.5 sm:gap-2 overflow-x-auto yos-scroll no-wrap min-w-0">
        <button
          onClick={() => onNavigate('lobby')}
          className="flex items-center gap-1.5 shrink-0 px-1 sm:px-2 py-0.5 sm:py-1 text-left group"
          title="YOSBROS ROYALE"
        >
          <img
            src="/icon.png"
            alt="YOSBROS ROYALE"
            className="w-5 h-5 sm:w-6 sm:h-6 rounded-md object-cover border border-amber-400/60 shadow-sm group-hover:scale-105 transition-transform"
          />
          <span className="font-display font-extrabold text-[11px] sm:text-sm md:text-base tracking-wide text-amber-400 whitespace-nowrap">
            YOS<span className="text-slate-100">BROS</span>
          </span>
        </button>

        <nav className="flex items-center gap-0.5 sm:gap-1">
          {navItems.map((item) => {
            const active = activeScreen === item.id;
            const isLuck = item.accent === 'luck';
            const isCube = item.accent === 'cube';
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`relative px-1.5 sm:px-3 py-0.5 sm:py-1.5 rounded-md sm:rounded-lg text-[9.5px] sm:text-xs md:text-sm font-bold whitespace-nowrap shrink-0 transition-colors flex items-center gap-1 ${
                  active
                    ? isLuck
                      ? 'bg-emerald-400 text-[#03120a] shadow-[0_0_16px_rgba(16,185,129,0.55)]'
                      : isCube
                        ? 'bg-sky-400 text-[#041322] shadow-[0_0_16px_rgba(56,189,248,0.55)]'
                        : 'bg-amber-400 text-[#0b0e14] shadow-sm'
                    : isLuck
                      ? 'bg-emerald-500/15 border border-emerald-400/45 text-emerald-300 hover:bg-emerald-500/25 hover:text-emerald-200'
                      : isCube
                        ? 'bg-sky-500/15 border border-sky-400/45 text-sky-300 hover:bg-sky-500/25 hover:text-sky-200'
                        : 'text-slate-200/90 hover:text-white hover:bg-white/10'
                }`}
              >
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span className="px-1 py-0.2 rounded-full bg-rose-500 text-white text-[9px] font-num font-black leading-none animate-pulse">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
          {onOpenOnlineRooms && (
            <button
              onClick={onOpenOnlineRooms}
              className="relative px-1.5 sm:px-3 py-0.5 sm:py-1.5 rounded-md sm:rounded-lg text-[9.5px] sm:text-xs md:text-sm font-bold whitespace-nowrap shrink-0 transition-colors flex items-center gap-1 bg-cyan-500/18 border border-cyan-400/55 text-cyan-200 hover:bg-cyan-500/30 hover:text-white"
            >
              <Globe className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span>{lang === 'ar' ? 'رومات أونلاين' : 'Online Rooms'}</span>
              {onlineRoomsCount > 0 && (
                <span className="px-1 rounded-full bg-emerald-400 text-[#03120a] text-[9px] font-num font-black leading-tight">
                  {onlineRoomsCount}
                </span>
              )}
            </button>
          )}
        </nav>
      </div>

      {/* Right / End Zone: Currency, Level, Utility Buttons */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        {/* YOS GEMS Balance Chip */}
        <button
          onClick={() => onNavigate('prime')}
          className={`flex items-center gap-1 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-md sm:rounded-lg bg-gradient-to-r from-[#1c0f38] to-[#0e1b38] border border-purple-400/55 hover:border-cyan-300 transition-all ${
            gemPulse ? 'scale-110 shadow-[0_0_20px_rgba(168,85,247,0.8)]' : ''
          }`}
          title="YOS GEMS"
        >
          <Gem className="w-3 h-3 sm:w-4 sm:h-4 text-cyan-300" />
          <span className="font-num font-bold text-[9.5px] sm:text-sm text-purple-100">
            {formatYosGems(yosGems, yosGemsInfinite)}
          </span>
          {primeTierId && <Crown className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-300" />}
        </button>

        {partnerBadge && (
          <GoldenYBadge badge={partnerBadge} lang={lang} size="sm" />
        )}

        {/* Coins */}
        <button
          onClick={() => onNavigate('battlepass')}
          className="flex items-center gap-1 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-md sm:rounded-lg bg-[#161d29] border border-amber-400/35 hover:border-amber-300 transition-colors"
          title={t(lang, 'coins')}
        >
          <Coins className="w-3 h-3 sm:w-4 sm:h-4 text-amber-400" />
          <span className="font-num font-bold text-[9.5px] sm:text-sm text-white">
            {save.yosCoins.toLocaleString()}
          </span>
        </button>

        {/* Level Badge */}
        <button
          onClick={() => onNavigate('profile')}
          className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#161d29] border border-sky-400/35 hover:border-sky-300 transition-colors"
          title={`${t(lang, 'level')} ${save.level}`}
        >
          <div className="flex flex-col items-end leading-none">
            <span className="font-num font-extrabold text-sm text-white">{save.level}</span>
            <div className="w-12 h-1 bg-black/50 rounded-full overflow-hidden mt-0.5">
              <div className="h-full bg-sky-400" style={{ width: `${xpPct}%` }} />
            </div>
          </div>
          <User className="w-4 h-4 text-sky-300" />
        </button>

        {/* Cloud Save / Login / Logout Buttons */}
        {cloudSignedIn ? (
          <div className="flex items-center gap-1">
            <button
              onClick={onSaveNow}
              disabled={cloudStatus === 'saving'}
              className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold transition-colors ${
                cloudStatus === 'saved'
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                  : cloudStatus === 'error'
                    ? 'bg-rose-500/20 border-rose-400/40 text-rose-200'
                    : 'bg-[#161d29] border-sky-400/35 hover:border-sky-300 text-sky-200'
              }`}
              title={cloudSignedIn ? save.displayName : (lang === 'ar' ? 'حفظ سحابي' : 'Cloud Save')}
            >
              {cloudStatus === 'saving' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : cloudStatus === 'saved' ? (
                <Cloud className="w-3.5 h-3.5" />
              ) : (
                <CloudUpload className="w-3.5 h-3.5" />
              )}
              <span>
                {cloudStatus === 'saving'
                  ? lang === 'ar' ? 'جاري...' : 'Saving'
                  : cloudStatus === 'saved'
                    ? lang === 'ar' ? 'تم الحفظ' : 'Saved'
                    : lang === 'ar' ? 'حفظ' : 'Save'}
              </span>
            </button>
            {onSignOut && (
              <button
                onClick={onSignOut}
                className="flex items-center gap-1 px-1.5 sm:px-2.5 py-1 rounded-md sm:rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/45 text-rose-200 text-[10px] sm:text-xs font-bold transition-colors"
                title={lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}
                aria-label={lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">{lang === 'ar' ? 'تسجيل خروج' : 'Sign Out'}</span>
              </button>
            )}
          </div>
        ) : (
          onGoogleSignIn && (
            <button
              onClick={onGoogleSignIn}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/45 text-sky-200 text-xs font-bold transition-colors"
              title={lang === 'ar' ? 'تسجيل الدخول وحفظ التقدم' : 'Sign In & Save Progress'}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'تسجيل دخول' : 'Sign In'}</span>
            </button>
          )
        )}

        {/* Utility Icons */}
        {onToggleFullscreen && (
          <button
            onClick={onToggleFullscreen}
            className="p-1 sm:p-1.5 rounded-md sm:rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-300 transition-colors"
            aria-label="Fullscreen"
            title={lang === 'ar' ? 'ملء الشاشة' : 'Fullscreen'}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
          </button>
        )}

        <button
          onClick={onOpenNotifications}
          className="relative p-1 sm:p-1.5 rounded-md sm:rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
          aria-label="Notifications"
        >
          <Bell className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -end-1 min-w-[14px] h-3.5 px-1 rounded-full bg-amber-500 text-[9px] font-num font-bold flex items-center justify-center text-[#0b0e14]">
              {unreadCount}
            </span>
          )}
        </button>

        <button
          onClick={onToggleLang}
          className="hidden sm:flex items-center gap-1 px-2 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-white transition-colors"
          title="Language"
        >
          <Globe className="w-3.5 h-3.5" />
          <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
        </button>

        <button
          onClick={onToggleMute}
          className="p-1 sm:p-1.5 rounded-md sm:rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
          aria-label="Audio"
        >
          {save.settings.muted ? <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-300" />}
        </button>

        <button
          onClick={() => onNavigate('admin')}
          className={`hidden sm:flex p-1.5 rounded-lg transition-colors ${
            activeScreen === 'admin' ? 'bg-amber-400 text-[#0b0e14]' : 'bg-white/10 hover:bg-white/20 text-amber-300'
          }`}
          title={t(lang, 'navAdmin')}
        >
          <Shield className="w-4 h-4" />
        </button>

        <button
          onClick={() => onNavigate('settings')}
          className={`p-1 sm:p-1.5 rounded-md sm:rounded-lg transition-colors ${
            activeScreen === 'settings' ? 'bg-white text-[#0b0e14]' : 'bg-white/10 hover:bg-white/20 text-white'
          }`}
          title={t(lang, 'navSettings')}
        >
          <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </button>
      </div>
    </header>
  );
};
