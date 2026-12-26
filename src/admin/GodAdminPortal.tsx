import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Award,
  Ban,
  BellRing,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crosshair,
  Crown,
  Dices,
  Eye,
  EyeOff,
  FileText,
  Gamepad2,
  Globe,
  Headphones,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Map as MapIcon,
  Menu,
  Server,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Swords,
  Target,
  Ticket,
  Trophy,
  UserCog,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  adminApi,
  AdminApiError,
  hasClientPerm,
  type AdminOverviewPayload,
  type SanitizedStaff,
} from './adminApi';
import { AdminCard, ConfirmActionModal, StatusBadge, type AdminLang, type ConfirmRequest } from './adminUi';
import { BattlePassSection, PlayersSection, ShopSection, XpControlSection } from './sections/CoreEconomySections';
import { GameModesSection, MapsSection, QuestsSection, RankedSection, WeaponsSection } from './sections/GameplaySections';
import {
  AnnouncementsSection,
  AntiCheatSection,
  AuditLogsSection,
  EventsSection,
  GlobalSettingsSection,
  MatchesSection,
  ServersSection,
  SquadsSocialSection,
  StaffRbacSection,
  SupportSection,
} from './sections/OpsSecuritySections';
import type { PlayerSave } from '../game/types';
import { SuperToolsSection, type SelfAdminAction } from './sections/SuperToolsSection';
import { BanManagementSection } from './sections/BanManagementSection';
import { PrimeEconomySection } from './sections/PrimeEconomySection';
import { PartnerCenterSection } from './sections/PartnerCenterSection';
import { MythicSkinCodeManagerSection } from './sections/MythicSkinCodeManagerSection';
import { YoskiroAdminSection } from './sections/YoskiroAdminSection';
import { HipHopAdminSection } from './sections/HipHopAdminSection';
import { Vault50AdminSection } from './sections/Vault50AdminSection';
import { LuckRoyaleAdminSection } from './sections/LuckRoyaleAdminSection';
export type { SelfAdminAction };

type AdminSectionId =
  | 'dashboard'
  | 'supertools'
  | 'prime'
  | 'partners'
  | 'skincodes'
  | 'yoskiro'
  | 'hiphop'
  | 'vault50'
  | 'luckroyale'
  | 'players'
  | 'xp'
  | 'battlepass'
  | 'shop'
  | 'weapons'
  | 'maps'
  | 'modes'
  | 'quests'
  | 'ranked'
  | 'matches'
  | 'squads'
  | 'events'
  | 'anticheat'
  | 'bans'
  | 'announcements'
  | 'support'
  | 'servers'
  | 'staff'
  | 'settings'
  | 'audit';

interface NavDef {
  id: AdminSectionId;
  perm: string;
  ar: string;
  en: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavDef[] = [
  { id: 'dashboard', perm: 'dashboard.read', ar: 'لوحة التحكم', en: 'Dashboard', icon: LayoutDashboard },
  { id: 'supertools', perm: 'dashboard.read', ar: 'أدوات فائقة', en: 'SUPER TOOLS', icon: Zap },
  { id: 'prime', perm: 'dashboard.read', ar: 'YOS PRIME والجواهر', en: 'PRIME & GEMS', icon: Crown },
  { id: 'partners', perm: 'dashboard.read', ar: 'مركز الشركاء (Y)', en: 'PARTNER CENTER', icon: Award },
  { id: 'skincodes', perm: 'dashboard.read', ar: 'أكواد السكنات الـ10', en: 'MYTHIC SKIN CODES', icon: KeyRound },
  { id: 'yoskiro', perm: 'dashboard.read', ar: 'YOSKIRO المحظور', en: 'YOSKIRO KING', icon: Crown },
  { id: 'hiphop', perm: 'dashboard.read', ar: 'YOS HIP HOP LEGEND', en: 'HIP HOP LEGEND', icon: Headphones },
  { id: 'vault50', perm: 'dashboard.read', ar: 'خزنة الـ50 سكن', en: 'VAULT 50 CODES', icon: KeyRound },
  { id: 'luckroyale', perm: 'dashboard.read', ar: 'YOS LUCK ROYALE', en: 'LUCK ROYALE MANAGER', icon: Dices },
  { id: 'players', perm: 'players.read', ar: 'اللاعبون', en: 'Players', icon: Users },
  { id: 'xp', perm: 'xp.read', ar: 'نقاط XP والمستوى', en: 'XP & Levels', icon: Sparkles },
  { id: 'battlepass', perm: 'battlepass.read', ar: 'تذكرة القتال', en: 'Battle Pass', icon: Ticket },
  { id: 'shop', perm: 'shop.read', ar: 'المتجر', en: 'Shop', icon: ShoppingBag },
  { id: 'weapons', perm: 'weapons.read', ar: 'الأسلحة', en: 'Weapons', icon: Crosshair },
  { id: 'maps', perm: 'maps.read', ar: 'محرر الخريطة', en: 'Map Editor', icon: MapIcon },
  { id: 'modes', perm: 'modes.read', ar: 'أوضاع اللعب', en: 'Game Modes', icon: Gamepad2 },
  { id: 'quests', perm: 'quests.read', ar: 'المهام', en: 'Quests', icon: Target },
  { id: 'ranked', perm: 'ranked.read', ar: 'التصنيف', en: 'Ranked', icon: Trophy },
  { id: 'matches', perm: 'matches.read', ar: 'المباريات', en: 'Match Control', icon: Swords },
  { id: 'squads', perm: 'squad.read', ar: 'الفرق والدردشة', en: 'Squad & Social', icon: Users },
  { id: 'events', perm: 'events.read', ar: 'الفعاليات', en: 'Events', icon: Calendar },
  { id: 'anticheat', perm: 'anticheat.read', ar: 'مكافحة الغش', en: 'Anti-Cheat', icon: ShieldAlert },
  { id: 'bans', perm: 'anticheat.read', ar: 'إدارة الحظر (BAN)', en: 'BAN MANAGEMENT', icon: Ban },
  { id: 'announcements', perm: 'announcements.read', ar: 'الإعلانات والأخبار', en: 'Announcements', icon: BellRing },
  { id: 'support', perm: 'support.read', ar: 'الدعم والبلاغات', en: 'Support & Reports', icon: LifeBuoy },
  { id: 'servers', perm: 'servers.read', ar: 'الخوادم', en: 'Servers', icon: Server },
  { id: 'staff', perm: 'dashboard.read', ar: 'المشرفون و2FA', en: 'Staff & MFA', icon: UserCog },
  { id: 'settings', perm: 'dashboard.read', ar: 'الإعدادات والأمان', en: 'Global Settings', icon: Settings },
  { id: 'audit', perm: 'audit.read', ar: 'سجل التدقيق', en: 'Audit Logs', icon: FileText },
];

export const GodAdminPortal: React.FC<{
  initialLang: AdminLang;
  playerSave?: PlayerSave;
  onMutateSelf?: (action: SelfAdminAction) => { ok: boolean; msgAr: string; msgEn: string };
  onExitToLobby: () => void;
  onLiveConfigMutated: () => void;
}> = ({ initialLang, playerSave, onMutateSelf, onExitToLobby, onLiveConfigMutated }) => {
  const [lang, setLang] = useState<AdminLang>(initialLang);
  const [checkingSession, setCheckingSession] = useState(true);
  const [staff, setStaff] = useState<SanitizedStaff | null>(null);
  const [idleTimeoutMin, setIdleTimeoutMin] = useState(15);
  const [idleRemainingSec, setIdleRemainingSec] = useState(15 * 60);

  // Login Form State (password only — never prefilled)
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [mfaChallengeToken, setMfaChallengeToken] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Shell State
  const [section, setSection] = useState<AdminSectionId>('supertools');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmReq, setConfirmReq] = useState<ConfirmRequest | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone: 'ok' | 'err' } | null>(null);
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [chartRange, setChartRange] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  const lastActivityRef = useRef<number>(Date.now());

  const notify = (msg: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ msg, tone });
    if (tone === 'ok') onLiveConfigMutated();
    window.setTimeout(() => setToast((cur) => (cur?.msg === msg ? null : cur)), 3200);
  };

  // Restore remember-me HttpOnly session if present
  useEffect(() => {
    adminApi
      .getSession()
      .then((res) => {
        setStaff(res.staff);
        setIdleTimeoutMin(res.idleTimeoutMinutes || 15);
        setIdleRemainingSec((res.idleTimeoutMinutes || 15) * 60);
      })
      .catch(() => {
        setStaff(null);
      })
      .finally(() => setCheckingSession(false));
  }, []);

  // Load dashboard overview when active & unlocked
  useEffect(() => {
    if (!staff || section !== 'dashboard') return;
    adminApi
      .getOverview()
      .then(setOverview)
      .catch((err) => {
        if (err instanceof AdminApiError && err.status === 401) {
          setStaff(null);
        }
      });
  }, [staff, section]);

  // Idle Inactivity Watchdog
  useEffect(() => {
    if (!staff) return;
    const resetTimer = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener('pointerdown', resetTimer);
    window.addEventListener('keydown', resetTimer);
    const id = window.setInterval(() => {
      const elapsedSec = Math.floor((Date.now() - lastActivityRef.current) / 1000);
      const limitSec = Math.max(60, idleTimeoutMin * 60);
      const left = Math.max(0, limitSec - elapsedSec);
      setIdleRemainingSec(left);
      if (left <= 0) {
        adminApi.logout().finally(() => {
          setStaff(null);
          setAuthError(
            lang === 'ar'
              ? 'انتهت الجلسة تلقائياً بسبب عدم النشاط.'
              : 'Session expired automatically due to inactivity.',
          );
        });
      }
    }, 1000);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('pointerdown', resetTimer);
      window.removeEventListener('keydown', resetTimer);
    };
  }, [staff, idleTimeoutMin, lang]);

  const visibleNav = useMemo(
    () => NAV_ITEMS.filter((item) => hasClientPerm(staff, item.perm)),
    [staff],
  );

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = mfaChallengeToken
        ? await adminApi.login({ challengeToken: mfaChallengeToken, mfaCode })
        : await adminApi.login({ password, rememberMe });

      if ('mfaRequired' in res && res.mfaRequired) {
        setMfaChallengeToken(res.challengeToken);
        setMfaCode('');
      } else if ('staff' in res) {
        setStaff(res.staff);
        setIdleTimeoutMin(res.idleTimeoutMinutes || 15);
        setIdleRemainingSec((res.idleTimeoutMinutes || 15) * 60);
        lastActivityRef.current = Date.now();
        setPassword('');
        setMfaChallengeToken(null);
      }
    } catch (err) {
      if (err instanceof AdminApiError) {
        if (err.code === 'TOO_MANY_LOGIN_ATTEMPTS') {
          setAuthError(
            lang === 'ar'
              ? `تم قفل تسجيل الدخول مؤقتاً بسبب تكرار المحاولات (${err.retryAfterSec ?? 900} ثانية).`
              : `Too many failed attempts. Locked for ${err.retryAfterSec ?? 900}s.`,
          );
        } else if (err.code === 'INVALID_MFA_CODE') {
          setAuthError(lang === 'ar' ? 'رمز التحقق الثنائي غير صحيح.' : 'Invalid 2FA verification code.');
        } else {
          setAuthError(
            lang === 'ar'
              ? `كلمة المرور غير صحيحة. المحاولات المتبقية: ${err.remainingAttempts ?? '-'}`
              : `Invalid password. Remaining attempts: ${err.remainingAttempts ?? '-'}`,
          );
        }
      } else {
        setAuthError(lang === 'ar' ? 'تعذر الاتصال بالخادم.' : 'Server connection error.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await adminApi.logout();
    setStaff(null);
    setOverview(null);
  };

  /* -------------------- AUTH CHECK LOADING -------------------- */
  if (checkingSession) {
    return (
      <div className="fixed inset-0 z-50 bg-[#07090f] flex items-center justify-center text-slate-300 text-sm">
        <div className="animate-pulse flex items-center gap-2 font-bold">
          <Crown className="w-5 h-5 text-purple-400" />
          <span>YOSBROS GOD ADMIN...</span>
        </div>
      </div>
    );
  }

  /* -------------------- 1. LOGIN SCREEN -------------------- */
  if (!staff) {
    return (
      <div
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        className="fixed inset-0 z-50 bg-[#05070c] overflow-y-auto flex items-center justify-center p-4"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(124,58,237,0.22),transparent_48%),radial-gradient(circle_at_80%_75%,rgba(59,130,246,0.18),transparent_45%)] pointer-events-none" />
        <div className="relative w-full max-w-md rounded-3xl bg-[#0d111a]/95 border border-purple-500/35 shadow-[0_24px_80px_rgba(0,0,0,0.8)] overflow-hidden">
          <div className="px-6 pt-6 pb-4 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center shadow-lg">
                <Crown className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="font-black text-base text-white tracking-wide">YOSBROS GOD ADMIN</h1>
                <p className="text-[11px] text-purple-300">
                  {lang === 'ar' ? 'مركز القيادة والسيطرة الفائق' : 'AAA Server Authority Console'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
              className="px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] font-bold text-slate-200"
            >
              {lang === 'ar' ? 'EN' : 'AR'}
            </button>
          </div>

          <form onSubmit={handleLoginSubmit} className="p-6 space-y-4 text-xs">
            {!mfaChallengeToken ? (
              <>
                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-200">
                    {lang === 'ar' ? 'كلمة المرور' : 'Password'}
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      className="w-full ps-3.5 pe-10 py-2.5 rounded-xl bg-[#07090f] border border-white/15 text-white focus:border-purple-400 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute top-2.5 end-3 text-slate-400 hover:text-white"
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <label className="flex items-center justify-between text-slate-300">
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    {lang === 'ar' ? 'تذكر الجلسة بأمان (HttpOnly Cookie)' : 'Remember session securely'}
                  </span>
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                </label>
              </>
            ) : (
              <div className="space-y-2">
                <div className="p-3 rounded-xl bg-purple-500/15 border border-purple-400/30 text-purple-200 flex items-center gap-2">
                  <KeyRound className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === 'ar'
                      ? 'أدخل رمز التحقق الثنائي (6 أرقام) من تطبيق المصادقة.'
                      : 'Enter your 6-digit 2FA authenticator code.'}
                  </span>
                </div>
                <input
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value)}
                  placeholder="000000"
                  maxLength={6}
                  required
                  className="w-full px-4 py-3 rounded-xl bg-[#07090f] border border-purple-400/40 text-center font-mono font-black text-lg tracking-[0.4em] text-white"
                />
              </div>
            )}

            {authError && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/35 text-rose-200 font-semibold">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:brightness-110 text-white font-black text-sm shadow-lg disabled:opacity-50"
            >
              {authBusy
                ? '...'
                : mfaChallengeToken
                  ? lang === 'ar'
                    ? 'تحقق ودخول'
                    : 'Verify 2FA'
                  : lang === 'ar'
                    ? 'تسجيل الدخول الإداري'
                    : 'Sign In to Super Admin'}
            </button>

            <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
              <button
                type="button"
                onClick={onExitToLobby}
                className="flex items-center gap-1 text-slate-300 hover:text-white font-bold"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {lang === 'ar' ? 'العودة إلى اللعبة' : 'Back to Lobby'}
              </button>
              <span>bcrypt + Rate-Limit + RBAC</span>
            </div>
          </form>
        </div>
      </div>
    );
  }

  /* -------------------- MAIN DASHBOARD & SECTION ROUTER -------------------- */
  const chartPoints = overview ? overview.charts[chartRange] : [];
  const maxPlayersPoint = Math.max(1, ...chartPoints.map((p) => p.players));
  const maxRevenuePoint = Math.max(1, ...chartPoints.map((p) => p.revenue));

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 bg-[#07090f] text-slate-100 flex overflow-hidden"
    >
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/70 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Collapsible Luxury Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 start-0 z-40 bg-[#0b0e17] border-e border-purple-500/20 flex flex-col transition-all duration-200 ${
          sidebarCollapsed ? 'w-20' : 'w-64'
        } ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full rtl:translate-x-full lg:translate-x-0'}`}
      >
        <div className="h-16 px-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center shrink-0 shadow-lg">
              <Crown className="w-5 h-5 text-white" />
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="font-black text-xs text-white truncate">YOSBROS GOD</div>
                <div className="text-[10px] text-purple-300 font-bold truncate">{staff.role}</div>
              </div>
            )}
          </div>
          <button
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="hidden lg:flex p-1.5 rounded-lg bg-white/6 hover:bg-white/12 text-slate-300"
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg bg-white/6 text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto yos-scroll p-2.5 space-y-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setSection(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                  active
                    ? 'bg-gradient-to-r from-purple-600/35 to-blue-600/25 border border-purple-400/45 text-white shadow'
                    : 'text-slate-300 hover:bg-white/6 hover:text-white border border-transparent'
                }`}
                title={item[lang]}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-purple-300' : 'text-slate-400'}`} />
                {!sidebarCollapsed && <span className="truncate">{item[lang]}</span>}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-2">
          <button
            onClick={onExitToLobby}
            className="w-full py-2 px-3 rounded-xl bg-white/6 hover:bg-white/12 text-xs font-bold text-slate-200 flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            {!sidebarCollapsed && <span>{lang === 'ar' ? 'العودة للعبة' : 'Back to Game'}</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 px-4 md:px-6 bg-[#0b0e17]/95 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-white/8 text-slate-200"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h2 className="font-black text-sm md:text-base text-white truncate">
                {NAV_ITEMS.find((n) => n.id === section)?.[lang]}
              </h2>
              <div className="text-[10px] text-slate-400">
                {staff.role}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            <div
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#07090f] border border-white/10 font-mono text-slate-300"
              title="Session Idle Timeout"
            >
              <Activity className="w-3.5 h-3.5 text-emerald-400" />
              <span>{formatCountdown(idleRemainingSec)}</span>
            </div>

            <button
              onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
              className="px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 font-bold flex items-center gap-1.5"
            >
              <Globe className="w-3.5 h-3.5 text-blue-300" />
              <span>{lang === 'ar' ? 'EN' : 'AR'}</span>
            </button>

            <button
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/30 text-rose-200 font-bold flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{lang === 'ar' ? 'خروج' : 'Logout'}</span>
            </button>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 overflow-y-auto yos-scroll p-4 md:p-6 space-y-6">
          {section === 'dashboard' && overview && (
            <div className="space-y-6">
              {/* Quick Control Actions (Not just stats) */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#1a0e36] via-[#0d1222] to-[#0c1d36] border border-purple-400/35 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-black text-white">
                  <Zap className="w-4 h-4 text-amber-300" />
                  <span>{lang === 'ar' ? 'تحكم مباشر سريع' : 'Direct Control Actions'}</span>
                </div>
                <div className="flex flex-wrap gap-2 text-[11px]">
                  <button onClick={() => setSection('supertools')} className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white font-black">
                    {lang === 'ar' ? 'فتح الأدوات الفائقة (20)' : 'Open SUPER TOOLS (20)'}
                  </button>
                  <button onClick={() => setSection('players')} className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold">
                    {lang === 'ar' ? 'إدارة اللاعبين' : 'Manage Players'}
                  </button>
                  <button onClick={() => setSection('shop')} className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold">
                    {lang === 'ar' ? 'إدارة المتجر' : 'Manage Shop'}
                  </button>
                  <button onClick={() => setSection('matches')} className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold">
                    {lang === 'ar' ? 'المباريات الخاصة' : 'Private Matches'}
                  </button>
                  <button onClick={() => setSection('announcements')} className="px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/35 text-amber-200 font-bold">
                    {lang === 'ar' ? 'إرسال إعلان' : 'Broadcast'}
                  </button>
                </div>
              </div>

              {/* 12 Executive KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3.5">
                {[
                  [lang === 'ar' ? 'إجمالي اللاعبين' : 'Total Players', overview.kpis.totalPlayers.toLocaleString(), 'text-white'],
                  [lang === 'ar' ? 'المتصلون الآن' : 'Online Now', overview.kpis.onlineNow.toLocaleString(), 'text-emerald-300'],
                  [lang === 'ar' ? 'جدد اليوم' : 'New Today', `+${overview.kpis.newPlayersToday}`, 'text-blue-300'],
                  [lang === 'ar' ? 'مباريات نشطة' : 'Active Matches', overview.kpis.activeMatches, 'text-purple-300'],
                  [lang === 'ar' ? 'مباريات مكتملة' : 'Completed Matches', overview.kpis.completedMatches.toLocaleString(), 'text-slate-200'],
                  [lang === 'ar' ? 'الخوادم السليمة' : 'Online Servers', `${overview.kpis.onlineServers}/${overview.kpis.totalServers}`, 'text-emerald-300'],
                  [lang === 'ar' ? 'إجمالي XP' : 'Total XP Earned', `${(overview.kpis.totalXpEarned / 1_000_000).toFixed(2)}M`, 'text-purple-300'],
                  [lang === 'ar' ? 'عملات YOS متداولة' : 'Coins Circulating', `${(overview.kpis.coinsCirculating / 1_000_000).toFixed(2)}M`, 'text-amber-300'],
                  [lang === 'ar' ? 'مبيعات المتجر' : 'Shop Sales (YOS)', overview.kpis.shopRevenueCoins.toLocaleString(), 'text-amber-300'],
                  [lang === 'ar' ? 'Battle Pass' : 'Battle Pass', `S${overview.kpis.battlePassSeason} ${overview.kpis.battlePassActive ? 'LIVE' : 'OFF'}`, 'text-blue-300'],
                  [lang === 'ar' ? 'بلاغات جديدة' : 'New Reports', overview.kpis.newReports, 'text-amber-300'],
                  [lang === 'ar' ? 'اشتباهات الغش' : 'Cheat Alerts', overview.kpis.cheatFlagsOpen, 'text-rose-300'],
                ].map(([label, val, color]) => (
                  <div
                    key={String(label)}
                    className="p-4 rounded-2xl bg-[#0d111a] border border-purple-500/20 shadow-lg"
                  >
                    <div className="text-[11px] text-slate-400">{label}</div>
                    <div className={`font-num font-black text-xl mt-1 ${color}`}>{val}</div>
                  </div>
                ))}
              </div>

              {/* Interactive Daily / Weekly / Monthly Chart + Server Health */}
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
                <AdminCard
                  title={lang === 'ar' ? 'مؤشرات النشاط والنمو (يومي / أسبوعي / شهري)' : 'Growth & Match Telemetry'}
                  className="xl:col-span-2"
                  right={
                    <div className="flex items-center gap-1 bg-[#07090f] p-1 rounded-xl border border-white/10 text-[11px]">
                      {(['daily', 'weekly', 'monthly'] as const).map((r) => (
                        <button
                          key={r}
                          onClick={() => setChartRange(r)}
                          className={`px-3 py-1 rounded-lg font-bold capitalize ${
                            chartRange === r ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  }
                >
                  <div className="space-y-4">
                    <div className="grid grid-cols-7 gap-2 items-end h-44 pt-4">
                      {chartPoints.map((pt) => {
                        const hPlayers = Math.max(12, Math.round((pt.players / maxPlayersPoint) * 100));
                        const hRev = Math.max(8, Math.round((pt.revenue / maxRevenuePoint) * 100));
                        return (
                          <div key={pt.label} className="flex flex-col items-center gap-1.5 h-full justify-end group">
                            <div className="w-full flex items-end justify-center gap-1 h-32">
                              <div
                                className="w-3 sm:w-4 rounded-t-md bg-gradient-to-t from-purple-700 to-purple-400 transition-all group-hover:brightness-125"
                                style={{ height: `${hPlayers}%` }}
                                title={`${pt.players} Players`}
                              />
                              <div
                                className="w-3 sm:w-4 rounded-t-md bg-gradient-to-t from-blue-700 to-cyan-400 transition-all group-hover:brightness-125"
                                style={{ height: `${hRev}%` }}
                                title={`${pt.revenue} YOS`}
                              />
                            </div>
                            <span className="text-[10px] font-bold text-slate-400">{pt.label}</span>
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex items-center gap-4 text-[11px] text-slate-300">
                      <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm bg-purple-400" />
                        {lang === 'ar' ? 'اللاعبون النشطون' : 'Active Players'}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm bg-cyan-400" />
                        {lang === 'ar' ? 'حركة العملات (YOS)' : 'Shop Volume (YOS)'}
                      </span>
                    </div>
                  </div>
                </AdminCard>

                <AdminCard title={lang === 'ar' ? 'صحة الخوادم الإقليمية' : 'Regional Server Status'}>
                  <div className="space-y-2.5 text-xs">
                    {overview.servers.map((srv) => (
                      <div key={srv.id} className="p-3 rounded-xl bg-[#07090f] border border-white/10 flex items-center justify-between">
                        <div>
                          <div className="font-bold text-white">{srv.name}</div>
                          <div className="text-[10px] text-slate-400">
                            {srv.playersOnline}/{srv.maxCapacity} · CPU {srv.cpuPercent}% · {srv.pingMs}ms
                          </div>
                        </div>
                        <StatusBadge
                          tone={srv.status === 'online' ? 'emerald' : srv.status === 'degraded' ? 'amber' : 'rose'}
                          label={srv.status.toUpperCase()}
                        />
                      </div>
                    ))}
                  </div>
                </AdminCard>
              </div>

              {/* Recent Audit Events */}
              <AdminCard title={lang === 'ar' ? 'آخر الأحداث الإدارية' : 'Recent Administrative Events'}>
                <div className="space-y-1.5 text-xs">
                  {overview.recentAuditLogs.map((a) => (
                    <div key={a.id} className="p-2.5 rounded-xl bg-[#07090f] border border-white/8 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-purple-300">[{a.action}]</span>{' '}
                        <span className="text-white font-semibold">{a.actorUsername}</span> →{' '}
                        <span className="text-blue-300">{a.targetAccount}</span>{' '}
                        <span className="text-slate-400">({a.reason})</span>
                      </div>
                      <span className="font-mono text-[10px] text-slate-400">
                        {a.timestamp.slice(0, 19).replace('T', ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              </AdminCard>
            </div>
          )}

          {section === 'supertools' && (
            <SuperToolsSection
              lang={lang}
              staff={staff}
              playerSave={playerSave}
              onMutateSelf={onMutateSelf}
              notify={notify}
              askConfirm={setConfirmReq}
            />
          )}
          {section === 'prime' && <PrimeEconomySection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'partners' && <PartnerCenterSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'skincodes' && <MythicSkinCodeManagerSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'yoskiro' && <YoskiroAdminSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'hiphop' && <HipHopAdminSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'vault50' && <Vault50AdminSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'luckroyale' && <LuckRoyaleAdminSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'players' && <PlayersSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'xp' && <XpControlSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'battlepass' && <BattlePassSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'shop' && <ShopSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'weapons' && <WeaponsSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'maps' && <MapsSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'modes' && <GameModesSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'quests' && <QuestsSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'ranked' && <RankedSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'matches' && <MatchesSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'squads' && <SquadsSocialSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'events' && <EventsSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'anticheat' && <AntiCheatSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'bans' && <BanManagementSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'announcements' && <AnnouncementsSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'support' && <SupportSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'servers' && <ServersSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
          {section === 'staff' && (
            <StaffRbacSection
              lang={lang}
              staff={staff}
              notify={notify}
              askConfirm={setConfirmReq}
              onStaffUpdated={setStaff}
            />
          )}
          {section === 'settings' && (
            <GlobalSettingsSection
              lang={lang}
              staff={staff}
              notify={notify}
              askConfirm={setConfirmReq}
              onStaffUpdated={setStaff}
            />
          )}
          {section === 'audit' && <AuditLogsSection lang={lang} staff={staff} notify={notify} askConfirm={setConfirmReq} />}
        </main>
      </div>

      {/* Custom Confirmation Modal */}
      <ConfirmActionModal
        request={confirmReq}
        lang={lang}
        onClose={() => setConfirmReq(null)}
      />

      {/* Feedback Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 end-5 z-[100] px-4 py-2.5 rounded-xl font-bold text-xs shadow-2xl border ${
            toast.tone === 'ok'
              ? 'bg-emerald-500 text-slate-950 border-emerald-300'
              : 'bg-rose-600 text-white border-rose-400'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
};
