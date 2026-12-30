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
  lobby8kMode?: boolean;
  onToggle8kMode?: () => void;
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
  onOpenAccountShop?: () => void;
  accountShopActive?: boolean;
  activeTrialAccountLabel?: string | null;
  onExitTrialAccount?: () => void;
}

function formatCompactGems(amount: number, infinite: boolean): string {
  if (infinite) return '∞';
  const abs = Math.abs(amount);
  if (abs >= 1_000_000_000_000) return `${(amount / 1_000_000_000_000).toFixed(abs % 1_000_000_000_000 === 0 ? 0 : 1)}T`;
  if (abs >= 1_000_000_000) return `${(amount / 1_000_000_000).toFixed(abs % 1_000_000_000 === 0 ? 0 : 1)}B`;
  if (abs >= 1_000_000) return `${(amount / 1_000_000).toFixed(abs % 1_000_000 === 0 ? 0 : 1)}M`;
  return amount.toLocaleString();
}

function formatCompactCoins(amount: number): string {
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(amount % 1_000_000 === 0 ? 0 : 1)}M`;
  if (amount >= 100_000) return `${(amount / 1_000).toFixed(0)}K`;
  return amount.toLocaleString();
}

export const LobbyTopBar: React.FC<LobbyTopBarProps> = ({
  save,
  activeScreen,
  cloudSignedIn,
  cloudStatus = 'idle',
  yosGems = 0,
  yosGemsInfinite = false,
  primeTierId = null,
  partnerBadge = null,
  showPartnersTab = false,
  pendingGiftsCount = 0,
  gemPulse = false,
  isFullscreen = false,
  lobby8kMode = true,
  onToggle8kMode,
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
  onOpenAccountShop,
  accountShopActive = false,
  activeTrialAccountLabel = null,
  onExitTrialAccount,
}) => {
  const lang: Language = save.settings.language;
  const unreadCount = save.notifications.filter((n) => !n.read).length;
  const nextXp = xpForLevel(save.level);
  const xpPct = Math.min(100, Math.round((save.xp / nextXp) * 100));

  const navItems: Array<{ id: ScreenId; label: string; badge?: number; accent?: 'luck' | 'cube' | 'cosmic' | 'crimson' }> = [
    { id: 'lobby', label: t(lang, 'navPlay') },
    { id: 'crimson_eclipse', label: lang === 'ar' ? 'الكسوف القرمزي' : 'CRIMSON ECLIPSE', accent: 'crimson' },
    { id: 'cosmic_bunny', label: lang === 'ar' ? 'أرنب الكوزموس' : 'COSMIC BUNNY', accent: 'cosmic' },
    { id: 'luck_royale', label: lang === 'ar' ? 'عجلة الحظ' : 'LUCK ROYALE', accent: 'luck' },
    { id: 'prime', label: 'PRIME' },
    { id: 'gifts', label: lang === 'ar' ? 'الهدايا' : 'Gifts', badge: pendingGiftsCount > 0 ? pendingGiftsCount : undefined },
    ...((showPartnersTab || partnerBadge) ? [{ id: 'partners' as ScreenId, label: lang === 'ar' ? 'الشركاء' : 'Partners' }] : []),
    { id: 'battlepass', label: t(lang, 'navSeason') },
    { id: 'tournaments', label: lang === 'ar' ? 'البطولات' : 'Tournaments' },
    { id: 'magic_cube', label: lang === 'ar' ? 'ماجيك كيوب' : 'Magic Cube', accent: 'cube' },
    { id: 'locker', label: t(lang, 'navLocker') },
    { id: 'hiphop', label: lang === 'ar' ? 'الهيب هوب' : 'HIP HOP' },
    { id: 'yoskiro', label: lang === 'ar' ? 'YOSKIRO' : 'YOSKIRO' },
    { id: 'vault50', label: lang === 'ar' ? 'خزنة 50' : 'Vault 50' },
    { id: 'redeem', label: lang === 'ar' ? 'الأكواد' : 'Redeem' },
    { id: 'lab', label: lang === 'ar' ? 'المختبر' : 'Lab' },
    { id: 'events', label: t(lang, 'navEvents') },
    { id: 'squad', label: t(lang, 'navSquad') },
    { id: 'guild', label: lang === 'ar' ? 'النقابة' : 'Guild' },
    { id: 'quests', label: t(lang, 'navQuests') },
    { id: 'ranked', label: t(lang, 'navRanked') },
    { id: 'profile', label: t(lang, 'navCareer') },
  ];

  const exactGemsTitle = `${formatYosGems(yosGems, yosGemsInfinite)} YOS GEMS`;

  return (
    <header className="relative z-30 flex flex-col bg-[#0a0f18]/96 border-b border-white/10 shadow-[0_6px_24px_rgba(0,0,0,0.45)] yos-safe-top">
      {/* Tier 1: Brand, Unified Wallet & Level Strip, Compact Utility Dock */}
      <div className="flex items-center justify-between gap-2 px-2 sm:px-4 md:px-5 h-11 sm:h-12 min-w-0">
        {/* Start: Brand + Unified Stats Dock */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            onClick={() => onNavigate('lobby')}
            className="flex items-center gap-1.5 shrink-0 py-1 group"
            title="YOSBROS ROYALE"
          >
            <img
              src="/icon.png"
              alt="YOSBROS ROYALE"
              className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg object-cover border border-amber-400/70 shadow-[0_0_12px_rgba(251,191,36,0.35)] group-hover:scale-105 transition-transform"
            />
            <span className="font-display font-black text-xs sm:text-sm md:text-base tracking-wide text-amber-400 whitespace-nowrap">
              YOS<span className="text-white">BROS</span>
            </span>
          </button>

          {/* Unified Currency & Level Capsule */}
          <div className="flex items-center h-8 rounded-xl bg-white/[0.045] border border-white/10 divide-x divide-white/10 rtl:divide-x-reverse overflow-hidden shrink-0">
            {/* Gems */}
            <button
              onClick={() => onNavigate('prime')}
              className={`flex items-center gap-1.5 px-2 sm:px-2.5 h-full hover:bg-purple-500/15 transition-all ${
                gemPulse ? 'bg-purple-500/25 shadow-[inset_0_0_14px_rgba(168,85,247,0.45)]' : ''
              }`}
              title={exactGemsTitle}
            >
              <Gem className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              <span className="font-num font-extrabold text-[11px] sm:text-xs text-cyan-50 tabular-nums whitespace-nowrap">
                {formatCompactGems(yosGems, yosGemsInfinite)}
              </span>
              {primeTierId && <Crown className="w-3 h-3 text-amber-300 shrink-0" />}
            </button>

            {/* Coins */}
            <button
              onClick={() => onNavigate('battlepass')}
              className="flex items-center gap-1.5 px-2 sm:px-2.5 h-full hover:bg-amber-500/15 transition-colors"
              title={`${save.yosCoins.toLocaleString()} ${t(lang, 'coins')}`}
            >
              <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="font-num font-extrabold text-[11px] sm:text-xs text-amber-50 tabular-nums whitespace-nowrap">
                {formatCompactCoins(save.yosCoins)}
              </span>
            </button>

            {/* Level + XP */}
            <button
              onClick={() => onNavigate('profile')}
              className="hidden sm:flex items-center gap-2 px-2.5 h-full hover:bg-sky-500/15 transition-colors"
              title={`${t(lang, 'level')} ${save.level} · ${xpPct}%`}
            >
              <span className="font-num font-black text-[11px] sm:text-xs text-sky-200 tabular-nums whitespace-nowrap">
                Lv.{save.level}
              </span>
              <div className="w-10 h-1.5 bg-black/50 rounded-full overflow-hidden border border-white/5">
                <div className="h-full bg-gradient-to-r from-sky-400 to-cyan-300" style={{ width: `${xpPct}%` }} />
              </div>
            </button>
          </div>

          {partnerBadge && (
            <div className="hidden md:flex shrink-0">
              <GoldenYBadge badge={partnerBadge} lang={lang} size="sm" />
            </div>
          )}
        </div>

        {/* End: Trial Exit + Cloud/Auth + Grouped Utility Icon Dock */}
        <div className="flex items-center gap-1.5 shrink-0">
          {activeTrialAccountLabel && onExitTrialAccount && (
            <button
              type="button"
              onClick={onExitTrialAccount}
              className="flex items-center gap-1 h-8 px-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 border border-rose-300/70 text-white text-[11px] font-black whitespace-nowrap shrink-0 shadow-[0_0_12px_rgba(244,63,94,0.35)] transition-colors"
              title={lang === 'ar' ? `خروج من ${activeTrialAccountLabel} والعودة لحسابك` : `Exit ${activeTrialAccountLabel}`}
              aria-label={lang === 'ar' ? 'خروج من حساب التجربة' : 'Exit Trial Account'}
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'ar' ? 'خروج' : 'Exit'}</span>
            </button>
          )}

          {/* Compact Cloud / Sign-in / Sign-out group */}
          {cloudSignedIn ? (
            <div className="flex items-center h-8 rounded-xl bg-white/[0.045] border border-white/10 p-0.5 gap-0.5">
              <button
                onClick={onSaveNow}
                disabled={cloudStatus === 'saving'}
                className={`h-7 px-2 rounded-lg flex items-center gap-1.5 text-[11px] font-bold transition-colors ${
                  cloudStatus === 'saved'
                    ? 'text-emerald-300 hover:bg-emerald-500/15'
                    : cloudStatus === 'error'
                      ? 'text-rose-300 hover:bg-rose-500/15'
                      : 'text-sky-200 hover:bg-sky-500/15'
                }`}
                title={
                  cloudStatus === 'saving'
                    ? lang === 'ar' ? 'جاري الحفظ السحابي...' : 'Saving to cloud...'
                    : cloudStatus === 'saved'
                      ? lang === 'ar' ? 'تم الحفظ السحابي' : 'Saved to cloud'
                      : lang === 'ar' ? 'حفظ سحابي الآن' : 'Save to cloud'
                }
              >
                {cloudStatus === 'saving' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : cloudStatus === 'saved' ? (
                  <Cloud className="w-3.5 h-3.5" />
                ) : (
                  <CloudUpload className="w-3.5 h-3.5" />
                )}
                <span className="hidden xl:inline">
                  {cloudStatus === 'saving'
                    ? lang === 'ar' ? 'حفظ...' : 'Saving'
                    : cloudStatus === 'saved'
                      ? lang === 'ar' ? 'محفوظ' : 'Saved'
                      : lang === 'ar' ? 'حفظ' : 'Save'}
                </span>
              </button>
              {onSignOut && (
                <button
                  onClick={onSignOut}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-rose-300/90 hover:text-rose-200 hover:bg-rose-500/20 transition-colors"
                  title={lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}
                  aria-label={lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : (
            onGoogleSignIn && (
              <button
                onClick={onGoogleSignIn}
                className="flex items-center gap-1.5 h-8 px-2.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/45 text-sky-100 text-[11px] font-bold transition-colors"
                title={lang === 'ar' ? 'تسجيل الدخول وحفظ التقدم' : 'Sign In & Save Progress'}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{lang === 'ar' ? 'دخول' : 'Sign In'}</span>
              </button>
            )
          )}

          {/* Unified Utility Icon Dock */}
          <div className="flex items-center h-8 rounded-xl bg-white/[0.045] border border-white/10 p-0.5 gap-0.5">
            {onToggle8kMode && (
              <button
                onClick={onToggle8kMode}
                className={`h-7 px-2 rounded-lg flex items-center justify-center font-num text-[10px] font-black tracking-tight transition-colors ${
                  lobby8kMode
                    ? 'bg-gradient-to-r from-cyan-400 to-amber-300 text-[#090d16] shadow-[0_0_10px_rgba(34,211,238,0.45)]'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
                aria-label="8K Display Mode"
                title={
                  lobby8kMode
                    ? lang === 'ar'
                      ? 'وضع شاشة 8K الفائقة مفعّل'
                      : '8K Ultra Display ON'
                    : lang === 'ar'
                      ? 'تفعيل وضع شاشة 8K'
                      : 'Enable 8K Ultra Display'
                }
              >
                8K
              </button>
            )}
            {onToggleFullscreen && (
              <button
                onClick={onToggleFullscreen}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-sky-300/90 hover:text-white hover:bg-white/10 transition-colors"
                aria-label="Fullscreen"
                title={lang === 'ar' ? 'ملء الشاشة' : 'Fullscreen'}
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
            )}

            <button
              onClick={onOpenNotifications}
              className="relative w-7 h-7 rounded-lg flex items-center justify-center text-slate-200 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Notifications"
              title={lang === 'ar' ? 'الإشعارات' : 'Notifications'}
            >
              <Bell className="w-3.5 h-3.5" />
              {unreadCount > 0 && (
                <span className="absolute top-0 end-0 min-w-[14px] h-[14px] px-0.5 rounded-full bg-amber-400 text-[9px] font-num font-black flex items-center justify-center text-[#0b0e14] ring-1 ring-[#0a0f18]">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>

            <button
              onClick={onToggleLang}
              className="hidden sm:flex h-7 px-2 rounded-lg items-center gap-1 text-[10px] font-black text-slate-200 hover:text-white hover:bg-white/10 transition-colors"
              title={lang === 'ar' ? 'تغيير اللغة' : 'Switch Language'}
            >
              <Globe className="w-3 h-3 text-slate-300" />
              <span>{lang === 'ar' ? 'EN' : 'ع'}</span>
            </button>

            <button
              onClick={onToggleMute}
              className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white/10 transition-colors"
              aria-label="Audio"
              title={save.settings.muted ? (lang === 'ar' ? 'تشغيل الصوت' : 'Unmute') : (lang === 'ar' ? 'كتم الصوت' : 'Mute')}
            >
              {save.settings.muted ? (
                <VolumeX className="w-3.5 h-3.5 text-rose-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-sky-300" />
              )}
            </button>

            <button
              onClick={() => onNavigate('admin')}
              className={`hidden sm:flex w-7 h-7 rounded-lg items-center justify-center transition-colors ${
                activeScreen === 'admin'
                  ? 'bg-amber-400 text-[#0b0e14]'
                  : 'text-amber-300/90 hover:text-amber-200 hover:bg-white/10'
              }`}
              title={t(lang, 'navAdmin')}
            >
              <Shield className="w-3.5 h-3.5" />
            </button>

            {onOpenAccountShop && (
              <button
                type="button"
                onClick={onOpenAccountShop}
                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                  accountShopActive || activeTrialAccountLabel
                    ? 'bg-amber-400 text-[#0b0e14]'
                    : 'text-amber-200 hover:bg-amber-500/20'
                }`}
                title={lang === 'ar' ? 'حسابات تجربة (فقير / متوسط / خارق / أسطوري / أوجي)' : 'Trial Accounts'}
                aria-label={lang === 'ar' ? 'حسابات تجربة' : 'Trial Accounts'}
              >
                <User className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              onClick={() => onNavigate('settings')}
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                activeScreen === 'settings'
                  ? 'bg-white text-[#0b0e14]'
                  : 'text-slate-200 hover:text-white hover:bg-white/10'
              }`}
              title={t(lang, 'navSettings')}
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Tier 2: Full-Width Clean Navigation Strip (Hidden Scrollbar) */}
      <nav className="flex items-center gap-1 px-2 sm:px-4 md:px-5 h-8 sm:h-9 border-t border-white/[0.06] bg-black/20 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {navItems.map((item) => {
          const active = activeScreen === item.id;
          const isLuck = item.accent === 'luck';
          const isCube = item.accent === 'cube';
          const isCosmic = item.accent === 'cosmic';
          const isCrimson = item.accent === 'crimson';
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`relative h-6 sm:h-7 px-2.5 sm:px-3 rounded-lg text-[10.5px] sm:text-xs font-bold whitespace-nowrap shrink-0 transition-all flex items-center gap-1.5 ${
                active
                  ? isCrimson
                    ? 'bg-gradient-to-r from-rose-500 to-amber-500 text-[#120508] shadow-[0_0_16px_rgba(239,68,68,0.55)]'
                    : isCosmic
                      ? 'bg-gradient-to-r from-cyan-400 to-purple-500 text-[#090516] shadow-[0_0_16px_rgba(56,189,248,0.55)]'
                      : isLuck
                        ? 'bg-emerald-400 text-[#03120a] shadow-[0_0_14px_rgba(16,185,129,0.45)]'
                        : isCube
                          ? 'bg-sky-400 text-[#041322] shadow-[0_0_14px_rgba(56,189,248,0.45)]'
                          : 'bg-amber-400 text-[#0b0e14] shadow-[0_0_14px_rgba(251,191,36,0.35)]'
                  : isCrimson
                    ? 'text-rose-200 bg-rose-500/20 border border-rose-400/45 hover:bg-rose-500/35 hover:text-white'
                    : isCosmic
                      ? 'text-cyan-200 bg-purple-500/20 border border-cyan-400/45 hover:bg-purple-500/35 hover:text-white'
                      : isLuck
                        ? 'text-emerald-300 hover:bg-emerald-500/15 hover:text-emerald-200'
                        : isCube
                          ? 'text-sky-300 hover:bg-sky-500/15 hover:text-sky-200'
                          : 'text-slate-300/90 hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              <span>{item.label}</span>
              {item.badge !== undefined && (
                <span className="px-1 py-0.2 rounded-full bg-rose-500 text-white text-[9px] font-num font-black leading-none">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}

        {onOpenOnlineRooms && (
          <button
            onClick={onOpenOnlineRooms}
            className="h-6 sm:h-7 px-2.5 sm:px-3 rounded-lg text-[10.5px] sm:text-xs font-bold whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 bg-cyan-500/15 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/25 hover:text-white ms-auto"
          >
            <Globe className="w-3 h-3 shrink-0" />
            <span>{lang === 'ar' ? 'رومات أونلاين' : 'Rooms'}</span>
            {onlineRoomsCount > 0 && (
              <span className="px-1 rounded-full bg-emerald-400 text-[#03120a] text-[9px] font-num font-black leading-tight">
                {onlineRoomsCount}
              </span>
            )}
          </button>
        )}
      </nav>
    </header>
  );
};
