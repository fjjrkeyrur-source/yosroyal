import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Boxes,
  CloudSun,
  Crosshair,
  Eye,
  EyeOff,
  Feather,
  Flame,
  HeartPulse,
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  Navigation,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Skull,
  Sparkles,
  Swords,
  Target,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { DEFAULT_DEV_PANEL_CONFIG, devPanelApi } from '../admin/devPanelApi';
import { MYTHIC_WEAPON_IDS, WEAPON_MAP } from '../game/data';
import type { WeatherPreset } from '../game/threeUtils';
import type { DevPanelConfig, GameModeId, Language } from '../game/types';

export interface SecretRedPanelActions {
  onFullHeal?: () => void;
  onMaxMaterials?: () => void;
  onGiveMythicLoadout?: () => void;
  onGiveMythicWeapon?: (weaponId: string) => void;
  onTeleportForward?: () => void;
  onTeleportToZone?: () => void;
  onSpawnBots?: (count: number) => void;
  onClearTestBots?: () => void;
  onEliminateNearest?: () => void;
  onEliminateVisible?: () => void;
  onSetWeather?: (preset: WeatherPreset) => void;
}

interface SecretRedPanelProps {
  lang: Language;
  eligible: boolean;
  isPlaying: boolean;
  currentModeId: GameModeId;
  devAllowedInCurrentMode: boolean;
  cloudEmail?: string | null;
  authenticated: boolean;
  devConfig: DevPanelConfig;
  onAuthChange: (authed: boolean) => void;
  onConfigChange: (next: DevPanelConfig) => void;
  onSpawnTestBots: () => void;
  actions?: SecretRedPanelActions;
  embedded?: boolean;
}

type PanelTab = 'esp' | 'combat' | 'movement' | 'world' | 'security';

const COLOR_SWATCHES = ['#ef4444', '#facc15', '#22d3ee', '#10b981', '#a855f7', '#ec4899', '#f97316', '#ffffff'];

const WEATHER_OPTIONS: Array<{ id: WeatherPreset; ar: string; en: string }> = [
  { id: 'golden', ar: 'نهار ذهبي', en: 'Golden' },
  { id: 'dusk', ar: 'غروب', en: 'Dusk' },
  { id: 'night', ar: 'ليل', en: 'Night' },
  { id: 'snow', ar: 'ثلج', en: 'Snow' },
  { id: 'overcast_rain', ar: 'مطر', en: 'Rain' },
  { id: 'thunderstorm', ar: 'عاصفة رعدية', en: 'Storm' },
  { id: 'sandstorm', ar: 'عاصفة رملية', en: 'Sand' },
  { id: 'reality_collapse', ar: 'انهيار الواقع', en: 'Rift' },
];

const ACTIVE_BOOL_KEYS: Array<keyof DevPanelConfig> = [
  'espEnabled',
  'espTracers',
  'lootEsp',
  'aimbotEnabled',
  'aimbotAutoFire',
  'sssMode',
  'kiprMode',
  'rapidFire',
  'noRecoil',
  'wallbang',
  'flyEnabled',
  'noClip',
  'godMode',
  'infiniteAmmo',
  'infMats',
  'instantShieldRegen',
  'autoEnterMatch',
  'autoPlayEnabled',
];

interface ToggleTileProps {
  label: string;
  sub?: string;
  active: boolean;
  accent?: 'red' | 'amber' | 'cyan' | 'emerald' | 'purple';
  onToggle: () => void;
}

const ToggleTile: React.FC<ToggleTileProps> = ({ label, sub, active, accent = 'red', onToggle }) => {
  const activeBorder =
    accent === 'amber'
      ? 'border-amber-400/70 bg-amber-500/15'
      : accent === 'cyan'
      ? 'border-cyan-400/70 bg-cyan-500/15'
      : accent === 'emerald'
      ? 'border-emerald-400/70 bg-emerald-500/15'
      : accent === 'purple'
      ? 'border-purple-400/70 bg-purple-500/15'
      : 'border-red-400/75 bg-red-600/20';

  const switchBg =
    accent === 'amber'
      ? 'bg-amber-400'
      : accent === 'cyan'
      ? 'bg-cyan-400'
      : accent === 'emerald'
      ? 'bg-emerald-400'
      : accent === 'purple'
      ? 'bg-purple-400'
      : 'bg-red-500';

  return (
    <button
      type="button"
      onClick={onToggle}
      className={`group w-full p-2.5 rounded-xl border text-start flex items-center justify-between gap-2 transition active:scale-[0.98] ${
        active ? `${activeBorder} text-white` : 'border-white/10 bg-black/35 text-red-100/75 hover:border-red-400/40 hover:bg-white/[0.04]'
      }`}
    >
      <div className="min-w-0">
        <div className="text-[11.5px] font-bold leading-tight truncate">{label}</div>
        {sub && <div className="text-[9.5px] text-white/55 truncate mt-0.5">{sub}</div>}
      </div>
      <span
        className={`relative w-9 h-5 rounded-full shrink-0 transition-colors ${
          active ? switchBg : 'bg-white/15'
        }`}
      >
        <span
          className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${
            active ? 'left-[18px]' : 'left-0.5'
          }`}
        />
      </span>
    </button>
  );
};

interface SliderRowProps {
  label: string;
  valueText: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (val: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({ label, valueText, min, max, step, value, onChange }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-[11px] font-bold">
      <span className="text-red-100/90">{label}</span>
      <span className="font-num px-1.5 py-0.5 rounded bg-black/55 border border-red-500/30 text-amber-300 text-[10px]">
        {valueText}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full h-1.5 rounded-lg appearance-none bg-white/15 accent-red-500 cursor-pointer"
    />
  </div>
);

export const SecretRedPanel: React.FC<SecretRedPanelProps> = ({
  lang,
  eligible,
  isPlaying,
  cloudEmail,
  authenticated,
  devConfig,
  onAuthChange,
  onConfigChange,
  onSpawnTestBots,
  actions,
  embedded = false,
}) => {
  const isAr = lang === 'ar';
  const [open, setOpen] = useState(embedded);
  const [buttonHidden, setButtonHidden] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem('yosbros_dev_btn_ui_v1');
      if (raw) return Boolean(JSON.parse(raw).hidden);
    } catch {}
    return false;
  });
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    try {
      const raw = localStorage.getItem('yosbros_dev_btn_ui_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return {
            x: Math.max(10, Math.min((typeof window !== 'undefined' ? window.innerWidth : 1280) - 64, parsed.x)),
            y: Math.max(10, Math.min((typeof window !== 'undefined' ? window.innerHeight : 720) - 64, parsed.y)),
          };
        }
      }
    } catch {}
    return {
      x: typeof window !== 'undefined' ? Math.max(16, window.innerWidth - 78) : 24,
      y: 92,
    };
  });

  const [tab, setTab] = useState<PanelTab>('esp');
  const [search, setSearch] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authMsg, setAuthMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [authorizedBy, setAuthorizedBy] = useState<string>('');
  const [mustChangePwd, setMustChangePwd] = useState<boolean>(false);
  const [allowedEmails, setAllowedEmails] = useState<string[]>([]);
  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [pwdMsg, setPwdMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [newEmail, setNewEmail] = useState('');

  const dragRef = useRef<{
    dragging: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ dragging: false, moved: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  useEffect(() => {
    const onResize = () => {
      setPos((p) => ({
        x: Math.max(10, Math.min(window.innerWidth - 64, p.x)),
        y: Math.max(10, Math.min(window.innerHeight - 64, p.y)),
      }));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('yosbros_dev_btn_ui_v1', JSON.stringify({ x: pos.x, y: pos.y, hidden: buttonHidden }));
    } catch {}
  }, [pos.x, pos.y, buttonHidden]);

  useEffect(() => {
    if (!authenticated || authorizedBy) return;
    let cancelled = false;
    devPanelApi.getSession().then((sess) => {
      if (cancelled || !sess?.authenticated) return;
      setAuthorizedBy(sess.authorizedBy);
      setMustChangePwd(sess.mustChangePassword);
      setAllowedEmails(sess.allowedEmails ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, [authenticated, authorizedBy]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.code === 'KeyR' && eligible) {
        e.preventDefault();
        setButtonHidden((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [eligible]);

  const activeCount = useMemo(() => {
    let c = ACTIVE_BOOL_KEYS.filter((k) => Boolean(devConfig[k])).length;
    if ((devConfig.speedMult ?? 1) > 1.05) c++;
    if ((devConfig.highJumpMult ?? 1) > 1.05) c++;
    if ((devConfig.fireRateMult ?? 1) > 1.05) c++;
    if ((devConfig.damageMult ?? 1) > 1.05) c++;
    return c;
  }, [devConfig]);

  if (!eligible) return null;

  const q = search.trim().toLowerCase();
  const matches = (...terms: string[]) => !q || terms.some((t) => t.toLowerCase().includes(q));

  const patch = (partial: Partial<DevPanelConfig>) => {
    onConfigChange({ ...devConfig, ...partial });
  };

  const toggle = (key: keyof DevPanelConfig) => {
    onConfigChange({ ...devConfig, [key]: !devConfig[key] });
  };

  const applyPreset = (preset: 'legit' | 'rage' | 'kipr_god' | 'sniper' | 'reset') => {
    if (preset === 'reset') {
      onConfigChange({ ...DEFAULT_DEV_PANEL_CONFIG });
      return;
    }
    if (preset === 'legit') {
      onConfigChange({
        ...DEFAULT_DEV_PANEL_CONFIG,
        espEnabled: true,
        espBoxes: true,
        espBoxStyle: 'corners',
        espNames: true,
        espDistance: true,
        espHealth: true,
        espShield: true,
        espSkeleton: false,
        espTracers: false,
        espMaxRange: 140,
        aimbotEnabled: true,
        aimbotFov: 95,
        aimbotSmooth: 0.45,
        aimbotBone: 'chest',
        noRecoil: true,
      });
      return;
    }
    if (preset === 'sniper') {
      onConfigChange({
        ...DEFAULT_DEV_PANEL_CONFIG,
        espEnabled: true,
        espBoxes: true,
        espBoxStyle: 'corners',
        espNames: true,
        espDistance: true,
        espHealth: true,
        espShield: true,
        espSkeleton: true,
        espTracers: true,
        espMaxRange: 450,
        aimbotEnabled: true,
        aimbotFov: 190,
        aimbotSmooth: 0.92,
        aimbotBone: 'head',
        noRecoil: true,
        damageMult: 2.0,
        infiniteAmmo: true,
      });
      return;
    }
    if (preset === 'rage') {
      onConfigChange({
        ...DEFAULT_DEV_PANEL_CONFIG,
        espEnabled: true,
        espBoxes: true,
        espBoxStyle: 'corners',
        espNames: true,
        espDistance: true,
        espHealth: true,
        espShield: true,
        espSkeleton: true,
        espTracers: true,
        espMaxRange: 360,
        lootEsp: true,
        aimbotEnabled: true,
        aimbotFov: 260,
        aimbotSmooth: 1.0,
        aimbotBone: 'head',
        aimbotAutoFire: true,
        sssMode: true,
        rapidFire: true,
        fireRateMult: 2.5,
        damageMult: 3.5,
        noRecoil: true,
        wallbang: true,
        infiniteAmmo: true,
      });
      return;
    }
    // kipr_god
    onConfigChange({
      ...DEFAULT_DEV_PANEL_CONFIG,
      espEnabled: true,
      espBoxes: true,
      espBoxStyle: 'corners',
      espNames: true,
      espDistance: true,
      espHealth: true,
      espShield: true,
      espSkeleton: true,
      espTracers: true,
      espMaxRange: 450,
      lootEsp: true,
      itemInfo: true,
      aimbotEnabled: true,
      aimbotFov: 280,
      aimbotSmooth: 1.0,
      aimbotBone: 'head',
      sssMode: true,
      kiprMode: true,
      rapidFire: true,
      fireRateMult: 3.0,
      damageMult: 4.0,
      noRecoil: true,
      wallbang: true,
      flyEnabled: true,
      noClip: true,
      speedMult: 2.4,
      highJumpMult: 2.0,
      godMode: true,
      infiniteAmmo: true,
      infMats: true,
      instantShieldRegen: true,
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      dragging: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 6) dragRef.current.moved = true;
    setPos({
      x: Math.max(10, Math.min(window.innerWidth - 64, dragRef.current.origX + dx)),
      y: Math.max(10, Math.min(window.innerHeight - 64, dragRef.current.origY + dy)),
    });
  };

  const handlePointerUp = () => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.dragging = false;
    if (!wasMoved) setOpen((prev) => !prev);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthMsg(null);
    try {
      const res = await devPanelApi.login(password, cloudEmail);
      setAuthorizedBy(res.authorizedBy);
      setMustChangePwd(res.mustChangePassword);
      setAllowedEmails(res.allowedEmails ?? []);
      if (res.savedConfig) {
        onConfigChange({ ...DEFAULT_DEV_PANEL_CONFIG, ...res.savedConfig });
      }
      onAuthChange(true);
      setPassword('');
      setAuthMsg({
        ok: true,
        text: isAr ? 'تم تسجيل الدخول والتحقق بنجاح!' : 'Authenticated successfully!',
      });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'LOGIN_FAILED';
      const msg =
        code === 'ACCOUNT_NOT_AUTHORIZED'
          ? isAr
            ? 'هذا الحساب غير مصرح له بالدخول.'
            : 'This account is not authorized.'
          : code === 'TOO_MANY_ATTEMPTS'
          ? isAr
            ? 'محاولات كثيرة. انتظر قليلاً.'
            : 'Too many attempts. Please wait.'
          : isAr
          ? 'كلمة المرور غير صحيحة.'
          : 'Invalid passcode.';
      setAuthMsg({ ok: false, text: msg });
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await devPanelApi.logout();
    onAuthChange(false);
    onConfigChange({ ...DEFAULT_DEV_PANEL_CONFIG });
    setAuthMsg(null);
    setOpen(false);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg(null);
    try {
      await devPanelApi.changePassword(curPwd, newPwd);
      setMustChangePwd(false);
      setCurPwd('');
      setNewPwd('');
      setPwdMsg({
        ok: true,
        text: isAr ? 'تم تغيير كلمة المرور وتشفيرها بنجاح!' : 'Password updated & encrypted successfully!',
      });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'ERROR';
      const text =
        code === 'CURRENT_PASSWORD_INCORRECT'
          ? isAr
            ? 'كلمة المرور الحالية غير صحيحة.'
            : 'Current password is incorrect.'
          : code === 'PASSWORD_TOO_WEAK_OR_DEFAULT'
          ? isAr
            ? 'أدخل كلمة مرور جديدة قوية (6 أحرف على الأقل وغير 555).'
            : 'Use at least 6 characters and do not reuse 555.'
          : isAr
          ? 'تعذّر تحديث كلمة المرور.'
          : 'Could not update password.';
      setPwdMsg({ ok: false, text });
    }
  };

  const handleUpdateEmail = async (action: 'add' | 'remove', targetEmail: string) => {
    try {
      const res = await devPanelApi.updateAllowedEmails(action, targetEmail);
      setAllowedEmails(res.allowedEmails);
      if (action === 'add') setNewEmail('');
    } catch {}
  };

  return (
    <>
      {/* Draggable Floating Red Trigger */}
      {!embedded &&
        (!buttonHidden ? (
          <div
            style={{ left: pos.x, top: pos.y }}
            className="fixed z-50 flex flex-col items-center gap-1 select-none touch-none"
          >
            <button
              type="button"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              title={isAr ? 'قائمة الهكر المطوّرة (اسحب للتحريك)' : 'Upgraded Red Menu (Drag to move)'}
              className="relative w-11 h-11 sm:w-13 sm:h-13 rounded-full bg-gradient-to-br from-red-600 to-rose-800 hover:from-red-500 hover:to-rose-700 backdrop-blur-md border-2 border-red-300/85 text-white flex items-center justify-center shadow-[0_0_24px_rgba(239,68,68,0.85)] transition-transform active:scale-95 cursor-grab active:cursor-grabbing"
            >
              <Zap className="w-5 h-5 sm:w-6 sm:h-6 text-yellow-200 fill-yellow-200 drop-shadow-[0_0_8px_rgba(254,240,138,0.9)]" />
              {authenticated && activeCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-black font-num text-[10px] font-black flex items-center justify-center border border-black/50 shadow">
                  {activeCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setButtonHidden(true);
                setOpen(false);
              }}
              title={isAr ? 'إخفاء الزر (Alt+R للاستعادة)' : 'Hide Button (Alt+R to restore)'}
              className="px-1.5 py-0.5 rounded-full bg-black/75 border border-red-400/40 text-[9px] font-bold text-red-200 hover:bg-red-950/90 flex items-center gap-0.5"
            >
              <EyeOff className="w-2.5 h-2.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setButtonHidden(false)}
            title={isAr ? 'إظهار قائمة الهكر' : 'Show Red Menu'}
            className="fixed right-0 top-20 sm:top-24 z-50 px-1.5 py-2 rounded-l-lg bg-red-700/80 hover:bg-red-600 border border-r-0 border-red-300/60 text-white shadow-[0_0_14px_rgba(239,68,68,0.65)]"
          >
            <Zap className="w-3.5 h-3.5 text-yellow-200" />
          </button>
        ))}

      {/* Main Panel */}
      {(embedded || open) && (
        <div
          className={
            embedded
              ? 'w-full'
              : 'fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-sm'
          }
        >
          <div
            className={
              embedded
                ? 'w-full rounded-xl bg-[#0d0407]/95 border border-red-500/45 text-white overflow-hidden flex flex-col'
                : 'w-full max-w-lg sm:max-w-2xl rounded-2xl bg-[#0d0407]/95 border border-red-500/55 shadow-[0_0_48px_rgba(220,38,38,0.45)] text-white overflow-hidden flex flex-col max-h-[86vh] sm:max-h-[90vh]'
            }
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 bg-gradient-to-r from-[#2c060e] via-[#1a050b] to-[#2c060e] border-b border-red-500/35">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-red-600 to-rose-700 border border-red-300/75 flex items-center justify-center shadow-[0_0_16px_rgba(239,68,68,0.75)] shrink-0">
                  <Zap className="w-4 h-4 text-yellow-200 fill-yellow-200" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-black text-xs sm:text-sm tracking-wider text-red-50 truncate">
                      YOSBROS RED HUB <span className="text-amber-300">v2.0</span>
                    </h3>
                    {authenticated && (
                      <span className="px-1.5 py-0.5 rounded bg-red-500/25 border border-red-400/50 font-num text-[9.5px] font-black text-amber-200 shrink-0">
                        {activeCount} ON
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-red-200/80 flex items-center gap-1.5 truncate">
                    {authenticated ? (
                      <>
                        <ShieldCheck className="w-3 h-3 text-emerald-400 shrink-0" />
                        <span className="truncate">{authorizedBy || 'Verified'}</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3 h-3 text-amber-300 shrink-0" />
                        <span>{isAr ? 'يتطلب التحقق من الصلاحية' : 'Authorization Required'}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {authenticated && (
                  <button
                    type="button"
                    onClick={() => applyPreset('reset')}
                    title={isAr ? 'إعادة ضبط الكل' : 'Reset all'}
                    className="px-2 py-1.5 rounded-lg bg-white/10 hover:bg-amber-500/30 text-amber-200 text-[11px] font-bold flex items-center gap-1 transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{isAr ? 'تصفير' : 'Reset'}</span>
                  </button>
                )}
                {authenticated && (
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="px-2.5 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-600 text-red-200 hover:text-white text-[11px] font-bold flex items-center gap-1 transition"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{isAr ? 'خروج' : 'Logout'}</span>
                  </button>
                )}
                {!embedded && (
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-red-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {!authenticated ? (
              <form onSubmit={handleLogin} className="p-5 sm:p-6 space-y-4">
                <div className="p-3.5 rounded-xl bg-red-950/50 border border-red-500/30 flex items-start gap-2.5 text-xs text-red-100">
                  <ShieldAlert className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-red-200 mb-0.5">
                      {isAr ? 'منطقة المطورين السرية — الإصدار 2.0' : 'Restricted Red Hub v2.0'}
                    </div>
                    <p className="text-red-200/80 text-[11px]">
                      {isAr
                        ? 'أدخل كلمة المرور لفتح جميع الأدوات المطورة: ESP المتقدم، القتال، الحركة، العالم، والبروفايلات السريعة.'
                        : 'Enter your passcode to unlock advanced ESP, combat multipliers, movement tools, world actions, and quick presets.'}
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-red-200 mb-1.5">
                    {isAr ? 'كلمة المرور' : 'Passcode'}
                  </label>
                  <div className="relative flex items-center">
                    <KeyRound className="w-4 h-4 text-red-400 absolute start-3 pointer-events-none" />
                    <input
                      type={showPwd ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={isAr ? 'أدخل كلمة مرور القائمة السرية...' : 'Enter secret passcode...'}
                      autoFocus
                      className="w-full ps-9 pe-10 py-2.5 rounded-xl bg-[#090205] border border-red-500/40 focus:border-red-400 outline-none text-sm text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((v) => !v)}
                      className="absolute end-2.5 p-1 text-red-300 hover:text-white"
                    >
                      {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {authMsg && (
                  <div
                    className={`p-2.5 rounded-xl text-xs font-bold border ${
                      authMsg.ok
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                        : 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                    }`}
                  >
                    {authMsg.text}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authLoading || !password}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 disabled:opacity-50 font-black text-sm tracking-wider shadow-[0_0_20px_rgba(239,68,68,0.5)] transition"
                >
                  {authLoading ? '...' : isAr ? 'دخول القائمة المطورة' : 'UNLOCK HUB'}
                </button>
              </form>
            ) : (
              <div className="flex-1 overflow-y-auto yos-scroll p-2.5 sm:p-4 space-y-3">
                {/* Security Warning */}
                {mustChangePwd && (
                  <div className="p-2.5 rounded-xl bg-amber-500/20 border border-amber-400/60 text-amber-100 text-[11px] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                      <span>
                        {isAr
                          ? 'تحذير: كلمة المرور الافتراضية (555) مفعّلة. غيّرها قبل النشر.'
                          : 'Default password (555) is active. Change it before publishing.'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('security')}
                      className="px-2 py-1 rounded-lg bg-amber-400 text-black font-black text-[10px] shrink-0"
                    >
                      {isAr ? 'تغيير' : 'Change'}
                    </button>
                  </div>
                )}

                {/* Quick Presets Bar */}
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'legit' as const, label: isAr ? 'خفيف' : 'LEGIT', cls: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/25' },
                      { id: 'sniper' as const, label: isAr ? 'سنايبر' : 'SNIPER', cls: 'border-cyan-400/40 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/25' },
                      { id: 'rage' as const, label: isAr ? 'عنيف' : 'RAGE', cls: 'border-orange-400/45 bg-orange-500/15 text-orange-200 hover:bg-orange-500/30' },
                      { id: 'kipr_god' as const, label: 'KIPR GOD', cls: 'border-amber-300/60 bg-gradient-to-r from-red-600/35 to-amber-500/25 text-amber-100 hover:from-red-600/50 hover:to-amber-500/40' },
                    ]
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPreset(p.id)}
                      className={`py-1.5 px-2 rounded-lg border text-[10.5px] font-black tracking-wide transition active:scale-95 ${p.cls}`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {/* KIPR Master Card */}
                <button
                  type="button"
                  onClick={() => toggle('kiprMode')}
                  className={`w-full p-2.5 sm:p-3 rounded-xl border text-start flex items-center justify-between gap-3 transition active:scale-[0.99] ${
                    devConfig.kiprMode
                      ? 'bg-gradient-to-r from-red-600/45 via-rose-600/40 to-amber-500/35 border-yellow-300 shadow-[0_0_22px_rgba(244,63,94,0.45)]'
                      : 'bg-black/45 border-red-500/35 hover:border-red-400/70'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-black text-amber-200 flex items-center gap-1.5">
                      <Flame className="w-4 h-4 text-orange-400 fill-orange-400 shrink-0" />
                      <span className="truncate">
                        {isAr ? 'خاصية KIPR — طيران + تبديل سريع + هيدشوت للجميع' : 'KIPR MODE — Fly + Fast Swap + Auto All-Headshot'}
                      </span>
                    </div>
                    <div className="text-[10px] text-red-100/80 mt-0.5 truncate">
                      {isAr
                        ? 'ميزة شاملة: طيران (Space/C) + تدوير فوري للأسلحة + ضرب جميع الأعداء بالرأس معاً'
                        : 'Free flight (Space/C) + instant weapon cycling + simultaneous all-enemy headshots'}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[10.5px] font-black shrink-0 ${
                      devConfig.kiprMode ? 'bg-gradient-to-r from-yellow-400 to-orange-400 text-black' : 'bg-white/10 text-red-200'
                    }`}
                  >
                    {devConfig.kiprMode ? 'ON' : 'OFF'}
                  </span>
                </button>

                {/* AUTO ENTER & AUTO PLAY Master Card */}
                <div className="rounded-xl border border-cyan-400/35 bg-black/45 p-2 space-y-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const nextOn = !(devConfig.autoEnterMatch && devConfig.autoPlayEnabled);
                      onConfigChange({
                        ...devConfig,
                        autoEnterMatch: nextOn,
                        autoPlayEnabled: nextOn,
                      });
                    }}
                    className={`w-full p-2 rounded-lg border text-start flex items-center justify-between gap-2.5 transition active:scale-[0.99] ${
                      devConfig.autoEnterMatch && devConfig.autoPlayEnabled
                        ? 'bg-gradient-to-r from-cyan-600/40 via-emerald-600/35 to-sky-500/30 border-cyan-300 shadow-[0_0_18px_rgba(34,211,238,0.35)]'
                        : 'bg-white/5 border-cyan-500/25 hover:border-cyan-400/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[11.5px] font-black text-cyan-200 flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                        <span className="truncate">
                          {isAr ? 'دخول ولعب تلقائي كامل' : 'AUTO ENTER + AUTO PLAY'}
                        </span>
                      </div>
                      <div className="text-[9.5px] text-cyan-100/75 mt-0.5 truncate">
                        {isAr
                          ? 'يدخل المباراة تلقائياً وينزل ويبحث عن الأعداء ويصوّب ويطلق ويعيد الدخول'
                          : 'Auto-queues matches, drops, rotates, seeks enemies, aims, fires & re-queues'}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-black shrink-0 ${
                        devConfig.autoEnterMatch && devConfig.autoPlayEnabled
                          ? 'bg-gradient-to-r from-cyan-300 to-emerald-300 text-black'
                          : 'bg-white/10 text-cyan-200'
                      }`}
                    >
                      {devConfig.autoEnterMatch && devConfig.autoPlayEnabled ? 'ON' : 'OFF'}
                    </span>
                  </button>
                  <div className="grid grid-cols-2 gap-1.5">
                    <ToggleTile
                      label={isAr ? 'دخول تلقائي' : 'Auto Enter'}
                      sub={isAr ? 'من اللوبي وبعد كل قيم' : 'Lobby & post-match'}
                      active={Boolean(devConfig.autoEnterMatch)}
                      accent="cyan"
                      onToggle={() => toggle('autoEnterMatch')}
                    />
                    <ToggleTile
                      label={isAr ? 'لعب تلقائي' : 'Auto Play'}
                      sub={isAr ? 'نزول وحركة وإيم وإطلاق' : 'Drop, move, aim & fire'}
                      active={Boolean(devConfig.autoPlayEnabled)}
                      accent="emerald"
                      onToggle={() => toggle('autoPlayEnabled')}
                    />
                  </div>
                </div>

                {/* Navigation Tabs + Search */}
                <div className="flex flex-col gap-2">
                  <div className="grid grid-cols-5 gap-1 bg-black/45 p-1 rounded-xl border border-red-500/25">
                    {[
                      { id: 'esp' as const, label: isAr ? 'رؤية' : 'ESP', icon: Bot },
                      { id: 'combat' as const, label: isAr ? 'قتال' : 'Combat', icon: Crosshair },
                      { id: 'movement' as const, label: isAr ? 'حركة' : 'Move', icon: Feather },
                      { id: 'world' as const, label: isAr ? 'عالم' : 'World', icon: Boxes },
                      { id: 'security' as const, label: isAr ? 'أمان' : 'Sec', icon: Lock },
                    ].map((item) => {
                      const Icon = item.icon;
                      const active = tab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setTab(item.id)}
                          className={`py-2 px-1 rounded-lg text-[10.5px] font-black flex flex-col sm:flex-row items-center justify-center gap-1 transition ${
                            active ? 'bg-red-600 text-white shadow' : 'text-red-200/75 hover:bg-white/5'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {tab !== 'security' && (
                    <div className="relative flex items-center">
                      <Search className="w-3.5 h-3.5 text-red-300/70 absolute start-2.5 pointer-events-none" />
                      <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder={isAr ? 'ابحث عن ميزة (ESP, طيران, ضرر, طقس...)' : 'Search features (ESP, fly, damage, weather...)'}
                        className="w-full ps-8 pe-8 py-1.5 rounded-lg bg-black/45 border border-white/10 focus:border-red-400/60 outline-none text-[11px] text-white placeholder:text-white/35"
                      />
                      {search && (
                        <button
                          type="button"
                          onClick={() => setSearch('')}
                          className="absolute end-2 text-white/50 hover:text-white"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* TAB 1: ESP / VISION */}
                {tab === 'esp' && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      {matches('esp', 'master', 'رؤية', 'تفعيل') && (
                        <ToggleTile
                          label={isAr ? 'تفعيل ESP الرئيسي' : 'ESP Master'}
                          sub={isAr ? 'كشف الأعداء خلف الجدران' : 'Reveal enemies globally'}
                          active={devConfig.espEnabled}
                          accent="emerald"
                          onToggle={() => toggle('espEnabled')}
                        />
                      )}
                      {matches('tracers', 'snaplines', 'خطوط') && (
                        <ToggleTile
                          label={isAr ? 'خطوط التتبع (Tracers)' : 'Snapline Tracers'}
                          sub={isAr ? 'خط من أسفل الشاشة للهدف' : 'Lines to enemy feet'}
                          active={devConfig.espTracers}
                          accent="amber"
                          onToggle={() => toggle('espTracers')}
                        />
                      )}
                      {matches('boxes', 'صناديق', 'مربعات') && (
                        <ToggleTile
                          label={isAr ? 'صناديق الأعداء' : 'Enemy Boxes'}
                          active={devConfig.espBoxes}
                          onToggle={() => toggle('espBoxes')}
                        />
                      )}
                      {matches('skeleton', 'هيكل') && (
                        <ToggleTile
                          label={isAr ? 'الهيكل العظمي' : 'Skeleton'}
                          active={devConfig.espSkeleton}
                          onToggle={() => toggle('espSkeleton')}
                        />
                      )}
                      {matches('names', 'أسماء') && (
                        <ToggleTile
                          label={isAr ? 'الأسماء' : 'Names'}
                          active={devConfig.espNames}
                          onToggle={() => toggle('espNames')}
                        />
                      )}
                      {matches('distance', 'مسافة') && (
                        <ToggleTile
                          label={isAr ? 'المسافة (متر)' : 'Distance (m)'}
                          active={devConfig.espDistance}
                          onToggle={() => toggle('espDistance')}
                        />
                      )}
                      {matches('health', 'صحة', 'دم') && (
                        <ToggleTile
                          label={isAr ? 'شريط الصحة' : 'Health Bar'}
                          active={devConfig.espHealth}
                          accent="emerald"
                          onToggle={() => toggle('espHealth')}
                        />
                      )}
                      {matches('shield', 'درع') && (
                        <ToggleTile
                          label={isAr ? 'شريط الدرع' : 'Shield Bar'}
                          active={devConfig.espShield}
                          accent="cyan"
                          onToggle={() => toggle('espShield')}
                        />
                      )}
                      {matches('loot', 'لوت', 'صناديق غنائم') && (
                        <ToggleTile
                          label={isAr ? 'رؤية اللوت والصناديق' : 'Loot ESP'}
                          active={devConfig.lootEsp}
                          accent="cyan"
                          onToggle={() => toggle('lootEsp')}
                        />
                      )}
                      {matches('info', 'معلومات') && (
                        <ToggleTile
                          label={isAr ? 'معلومات العناصر' : 'Item Info'}
                          active={devConfig.itemInfo}
                          accent="cyan"
                          onToggle={() => toggle('itemInfo')}
                        />
                      )}
                    </div>

                    {/* Box Style & Range */}
                    <div className="p-3 rounded-xl bg-black/40 border border-red-500/25 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-red-100">
                          {isAr ? 'نمط الصندوق' : 'Box Style'}
                        </span>
                        <div className="flex gap-1 bg-black/50 p-0.5 rounded-lg border border-white/10">
                          {(['corners', 'full'] as const).map((style) => (
                            <button
                              key={style}
                              type="button"
                              onClick={() => patch({ espBoxStyle: style })}
                              className={`px-2.5 py-1 rounded text-[10px] font-black uppercase transition ${
                                devConfig.espBoxStyle === style ? 'bg-red-600 text-white' : 'text-red-200/70'
                              }`}
                            >
                              {style === 'corners' ? (isAr ? 'زوايا' : 'Corners') : isAr ? 'كامل' : 'Full'}
                            </button>
                          ))}
                        </div>
                      </div>
                      <SliderRow
                        label={isAr ? 'مدى الرؤية الأقصى (ممتاز للسنايبر)' : 'ESP Max Range (Great for Sniper)'}
                        valueText={`${devConfig.espMaxRange} m`}
                        min={50}
                        max={450}
                        step={10}
                        value={devConfig.espMaxRange}
                        onChange={(v) => patch({ espMaxRange: v })}
                      />
                    </div>

                    {/* Color Swatches */}
                    <div className="p-3 rounded-xl bg-black/40 border border-red-500/25 space-y-2.5">
                      <div className="text-[11px] font-black text-red-200 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                        {isAr ? 'ألوان الكشف' : 'ESP Colors'}
                      </div>
                      {(
                        [
                          ['botColor', isAr ? 'لون الأعداء' : 'Enemy Color'],
                          ['targetColor', isAr ? 'لون الهدف المقفول' : 'Locked Target'],
                          ['lootColor', isAr ? 'لون اللوت والصناديق' : 'Loot Color'],
                        ] as Array<['botColor' | 'targetColor' | 'lootColor', string]>
                      ).map(([ckey, label]) => (
                        <div key={ckey} className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-red-100/90">{label}</span>
                          <div className="flex items-center gap-1.5">
                            {COLOR_SWATCHES.map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                onClick={() => patch({ [ckey]: hex })}
                                style={{ backgroundColor: hex }}
                                className={`w-4.5 h-4.5 rounded-full border-2 transition ${
                                  devConfig[ckey] === hex ? 'border-white scale-115 shadow' : 'border-black/60 opacity-75'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* TAB 2: COMBAT / AIMBOT */}
                {tab === 'combat' && (
                  <div className="space-y-2.5">
                    {matches('sss', 'headshot', 'هيدشوت') && (
                      <button
                        type="button"
                        onClick={() => toggle('sssMode')}
                        className={`w-full p-2.5 rounded-xl border text-start flex items-center justify-between gap-3 transition ${
                          devConfig.sssMode
                            ? 'bg-gradient-to-r from-amber-500/35 via-red-600/40 to-rose-600/35 border-yellow-300 shadow-[0_0_18px_rgba(250,204,21,0.3)]'
                            : 'bg-black/45 border-red-500/30 hover:border-red-400/60'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-black text-yellow-200 flex items-center gap-1.5">
                            <Target className="w-4 h-4 text-yellow-300 shrink-0" />
                            <span>{isAr ? 'ميزة SSS — أي طلقة تجيب هيدشوت!' : 'SSS Mode — Hit Anywhere = Headshot'}</span>
                          </div>
                          <div className="text-[10px] text-red-100/75 mt-0.5 truncate">
                            {isAr ? 'يحوّل كل طلقة إلى إصابة رأس مباشرة على أقرب عدو' : 'Snaps every fired shot directly to the nearest enemy head'}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-black shrink-0 ${
                            devConfig.sssMode ? 'bg-yellow-400 text-black' : 'bg-white/10 text-red-200'
                          }`}
                        >
                          {devConfig.sssMode ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      {matches('aim', 'تصويب', 'ايم') && (
                        <ToggleTile
                          label={isAr ? 'تفعيل Aimbot' : 'Aim Assist'}
                          active={devConfig.aimbotEnabled}
                          accent="amber"
                          onToggle={() => toggle('aimbotEnabled')}
                        />
                      )}
                      {matches('fov', 'دائرة') && (
                        <ToggleTile
                          label={isAr ? 'دائرة FOV' : 'Show FOV Circle'}
                          active={devConfig.aimbotShowFov}
                          onToggle={() => toggle('aimbotShowFov')}
                        />
                      )}
                      {matches('auto', 'تلقائي', 'إطلاق') && (
                        <ToggleTile
                          label={isAr ? 'إطلاق تلقائي' : 'Auto-Fire'}
                          active={devConfig.aimbotAutoFire}
                          accent="amber"
                          onToggle={() => toggle('aimbotAutoFire')}
                        />
                      )}
                      {matches('rapid', 'سريع', 'اطلاق') && (
                        <ToggleTile
                          label={isAr ? 'إطلاق فائق السرعة' : 'Rapid Fire'}
                          active={devConfig.rapidFire}
                          accent="amber"
                          onToggle={() => toggle('rapidFire')}
                        />
                      )}
                      {matches('recoil', 'ارتداد', 'انتشار') && (
                        <ToggleTile
                          label={isAr ? 'بدون ارتداد أو انتشار' : 'No Recoil / Spread'}
                          active={devConfig.noRecoil}
                          accent="emerald"
                          onToggle={() => toggle('noRecoil')}
                        />
                      )}
                      {matches('wallbang', 'جدار', 'اختراق') && (
                        <ToggleTile
                          label={isAr ? 'اختراق الجدران المبنية' : 'Wallbang Builds'}
                          active={devConfig.wallbang}
                          accent="purple"
                          onToggle={() => toggle('wallbang')}
                        />
                      )}
                    </div>

                    <div className="p-3 rounded-xl bg-black/40 border border-red-500/25 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-red-100">
                          {isAr ? 'نقطة التصويب' : 'Target Bone'}
                        </span>
                        <div className="flex gap-1 bg-black/50 p-0.5 rounded-lg border border-white/10">
                          {(['head', 'chest'] as const).map((bone) => (
                            <button
                              key={bone}
                              type="button"
                              onClick={() => patch({ aimbotBone: bone })}
                              className={`px-3 py-1 rounded text-[10px] font-black uppercase transition ${
                                devConfig.aimbotBone === bone ? 'bg-red-600 text-white' : 'text-red-200/70'
                              }`}
                            >
                              {bone === 'head' ? (isAr ? 'رأس' : 'Head') : isAr ? 'صدر' : 'Chest'}
                            </button>
                          ))}
                        </div>
                      </div>

                      <SliderRow
                        label={isAr ? 'نصف قطر FOV' : 'FOV Radius'}
                        valueText={`${devConfig.aimbotFov} px`}
                        min={40}
                        max={280}
                        step={5}
                        value={devConfig.aimbotFov}
                        onChange={(v) => patch({ aimbotFov: v })}
                      />
                      <SliderRow
                        label={isAr ? 'قوة التوجيه / السلاسة' : 'Snap Strength'}
                        valueText={`${Math.round(devConfig.aimbotSmooth * 100)}%`}
                        min={15}
                        max={100}
                        step={5}
                        value={Math.round(devConfig.aimbotSmooth * 100)}
                        onChange={(v) => patch({ aimbotSmooth: v / 100 })}
                      />
                      <SliderRow
                        label={isAr ? 'مضاعف سرعة الإطلاق' : 'Fire Rate Multiplier'}
                        valueText={`${(devConfig.fireRateMult ?? 1).toFixed(1)}x`}
                        min={1}
                        max={4}
                        step={0.1}
                        value={devConfig.fireRateMult ?? 1}
                        onChange={(v) => patch({ fireRateMult: v })}
                      />
                      <SliderRow
                        label={isAr ? 'مضاعف الضرر' : 'Damage Multiplier'}
                        valueText={`${(devConfig.damageMult ?? 1).toFixed(1)}x`}
                        min={1}
                        max={5}
                        step={0.1}
                        value={devConfig.damageMult ?? 1}
                        onChange={(v) => patch({ damageMult: v })}
                      />
                    </div>
                  </div>
                )}

                {/* TAB 3: MOVEMENT & SURVIVAL */}
                {tab === 'movement' && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      {matches('fly', 'طيران') && (
                        <ToggleTile
                          label={isAr ? 'الطيران الحر' : 'Fly Mode'}
                          sub="Space / C"
                          active={devConfig.flyEnabled}
                          accent="cyan"
                          onToggle={() => toggle('flyEnabled')}
                        />
                      )}
                      {matches('noclip', 'clip', 'اختراق', 'جدران') && (
                        <ToggleTile
                          label={isAr ? 'اختراق الجدران (No Clip)' : 'No Clip'}
                          sub={isAr ? 'المرور عبر العوائق' : 'Phase through obstacles'}
                          active={devConfig.noClip}
                          accent="purple"
                          onToggle={() => toggle('noClip')}
                        />
                      )}
                      {matches('god', 'حماية', 'دم') && (
                        <ToggleTile
                          label={isAr ? 'وضع الخلود (God Mode)' : 'God Mode'}
                          sub={isAr ? 'لا تتلقى أي ضرر' : 'Zero incoming damage'}
                          active={devConfig.godMode}
                          accent="emerald"
                          onToggle={() => toggle('godMode')}
                        />
                      )}
                      {matches('regen', 'تجدد', 'درع') && (
                        <ToggleTile
                          label={isAr ? 'تجدد فوري للصحة والدرع' : 'Auto HP/Shield Regen'}
                          active={devConfig.instantShieldRegen}
                          accent="emerald"
                          onToggle={() => toggle('instantShieldRegen')}
                        />
                      )}
                      {matches('ammo', 'ذخيرة') && (
                        <ToggleTile
                          label={isAr ? 'ذخيرة لا نهائية' : 'Infinite Ammo'}
                          active={devConfig.infiniteAmmo}
                          accent="amber"
                          onToggle={() => toggle('infiniteAmmo')}
                        />
                      )}
                      {matches('mats', 'موارد', 'بناء') && (
                        <ToggleTile
                          label={isAr ? 'موارد بناء لا نهائية' : 'Infinite Materials'}
                          active={devConfig.infMats}
                          accent="amber"
                          onToggle={() => toggle('infMats')}
                        />
                      )}
                    </div>

                    <div className="p-3 rounded-xl bg-black/40 border border-red-500/25 space-y-3">
                      <SliderRow
                        label={isAr ? 'مضاعف السرعة' : 'Speed Multiplier'}
                        valueText={`${(devConfig.speedMult ?? 1).toFixed(1)}x`}
                        min={1}
                        max={3}
                        step={0.1}
                        value={devConfig.speedMult ?? 1}
                        onChange={(v) => patch({ speedMult: v })}
                      />
                      <SliderRow
                        label={isAr ? 'مضاعف القفز العالي' : 'High Jump Multiplier'}
                        valueText={`${(devConfig.highJumpMult ?? 1).toFixed(1)}x`}
                        min={1}
                        max={3}
                        step={0.1}
                        value={devConfig.highJumpMult ?? 1}
                        onChange={(v) => patch({ highJumpMult: v })}
                      />
                    </div>
                  </div>
                )}

                {/* TAB 4: WORLD & INSTANT ACTIONS */}
                {tab === 'world' && (
                  <div className="space-y-3">
                    {!isPlaying && (
                      <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-100 text-[11px] font-bold">
                        {isAr ? 'ابدأ مباراة لتفعيل أزرار العالم والانتقال والإسقاط.' : 'Enter a match to trigger live world actions.'}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={!isPlaying}
                        onClick={() => actions?.onFullHeal?.()}
                        className="p-2.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 text-emerald-100 text-[11.5px] font-black flex items-center gap-2 transition active:scale-95"
                      >
                        <HeartPulse className="w-4 h-4 shrink-0" />
                        <span>{isAr ? 'دم + درع كامل' : 'Full HP & Shield'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={!isPlaying}
                        onClick={() => actions?.onMaxMaterials?.()}
                        className="p-2.5 rounded-xl border border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 text-amber-100 text-[11.5px] font-black flex items-center gap-2 transition active:scale-95"
                      >
                        <Boxes className="w-4 h-4 shrink-0" />
                        <span>{isAr ? '999 جميع الموارد' : 'Max Mats (999)'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={!isPlaying}
                        onClick={() => actions?.onGiveMythicLoadout?.()}
                        className="p-2.5 rounded-xl border border-purple-400/45 bg-purple-500/20 hover:bg-purple-500/30 disabled:opacity-40 text-purple-100 text-[11.5px] font-black flex items-center gap-2 transition active:scale-95"
                      >
                        <Swords className="w-4 h-4 shrink-0" />
                        <span>{isAr ? 'عتاد أسطوري ميثيك' : 'Mythic Loadout'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={!isPlaying}
                        onClick={() => actions?.onTeleportForward?.()}
                        className="p-2.5 rounded-xl border border-rose-400/45 bg-rose-500/20 hover:bg-rose-500/30 disabled:opacity-40 text-rose-100 text-[11.5px] font-black flex items-center gap-2 transition active:scale-95"
                      >
                        <Navigation className="w-4 h-4 shrink-0" />
                        <span>{isAr ? 'انتقال للأمام 25م' : 'Blink Forward 25m'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={!isPlaying}
                        onClick={() => actions?.onTeleportToZone?.()}
                        className="p-2.5 rounded-xl border border-cyan-400/45 bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-40 text-cyan-100 text-[11.5px] font-black flex items-center gap-2 transition active:scale-95"
                      >
                        <MapPin className="w-4 h-4 shrink-0" />
                        <span>{isAr ? 'الانتقال لقلب الزون' : 'TP to Zone Center'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={!isPlaying}
                        onClick={() => (actions?.onSpawnBots ? actions.onSpawnBots(3) : onSpawnTestBots())}
                        className="p-2.5 rounded-xl border border-red-400/45 bg-red-600/25 hover:bg-red-600/40 disabled:opacity-40 text-red-100 text-[11.5px] font-black flex items-center gap-2 transition active:scale-95"
                      >
                        <Bot className="w-4 h-4 shrink-0" />
                        <span>{isAr ? '+3 بوتات اختبار' : '+3 Test Bots'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={!isPlaying}
                        onClick={() => actions?.onEliminateNearest?.()}
                        className="p-2.5 rounded-xl border border-orange-400/45 bg-orange-500/20 hover:bg-orange-500/35 disabled:opacity-40 text-orange-100 text-[11.5px] font-black flex items-center gap-2 transition active:scale-95"
                      >
                        <Crosshair className="w-4 h-4 shrink-0" />
                        <span>{isAr ? 'إقصاء أقرب عدو' : 'Kill Nearest'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={!isPlaying}
                        onClick={() => actions?.onEliminateVisible?.()}
                        className="p-2.5 rounded-xl border border-red-500/60 bg-red-700/30 hover:bg-red-600/50 disabled:opacity-40 text-white text-[11.5px] font-black flex items-center gap-2 transition active:scale-95"
                      >
                        <Skull className="w-4 h-4 shrink-0" />
                        <span>{isAr ? 'تصفية الأعداء (12)' : 'Wipe Wave (12)'}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={!isPlaying}
                      onClick={() => actions?.onClearTestBots?.()}
                      className="w-full py-1.5 rounded-lg border border-white/15 bg-black/40 hover:bg-white/10 disabled:opacity-40 text-red-200 text-[11px] font-bold flex items-center justify-center gap-1.5 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'حذف بوتات الاختبار' : 'Clear Spawned Test Bots'}</span>
                    </button>

                    {/* Mythic Weapons Arsenal Picker */}
                    <div className="p-3 rounded-xl bg-gradient-to-br from-[#2a0a3d]/70 via-[#1d0710]/80 to-[#3a1f05]/65 border border-amber-300/45 space-y-2">
                      <div className="text-[11px] font-black text-amber-200 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                        <span>{isAr ? 'أسلحة الميثيك الأسطورية (بقدرات خاصة)' : 'Mythic Weapons (Special Abilities)'}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {MYTHIC_WEAPON_IDS.map((wid) => {
                          const w = WEAPON_MAP[wid];
                          if (!w) return null;
                          return (
                            <button
                              key={wid}
                              type="button"
                              disabled={!isPlaying}
                              onClick={() => actions?.onGiveMythicWeapon?.(wid)}
                              className="p-2 rounded-lg bg-black/45 hover:bg-amber-500/25 disabled:opacity-40 border border-amber-300/30 text-start transition active:scale-95"
                            >
                              <div className="text-[10.5px] font-black text-amber-100 truncate">
                                ★ {w.name[lang]}
                              </div>
                              {w.abilityName && (
                                <div className="text-[9px] font-bold text-amber-300/90 truncate mt-0.5">
                                  {w.abilityName[lang]}
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Weather Control */}
                    <div className="p-3 rounded-xl bg-black/40 border border-red-500/25 space-y-2">
                      <div className="text-[11px] font-black text-red-200 flex items-center gap-1.5">
                        <CloudSun className="w-3.5 h-3.5 text-amber-300" />
                        <span>{isAr ? 'التحكم المباشر بالطقس' : 'Live Weather Override'}</span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {WEATHER_OPTIONS.map((w) => (
                          <button
                            key={w.id}
                            type="button"
                            disabled={!isPlaying}
                            onClick={() => actions?.onSetWeather?.(w.id)}
                            className="py-1.5 px-1 rounded-lg bg-white/5 hover:bg-red-600/40 disabled:opacity-40 border border-white/10 text-[10px] font-bold text-red-100 transition truncate"
                          >
                            {isAr ? w.ar : w.en}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 5: SECURITY */}
                {tab === 'security' && (
                  <div className="space-y-3">
                    <form
                      onSubmit={handleChangePassword}
                      className="p-3.5 rounded-xl bg-black/40 border border-red-500/30 space-y-2.5"
                    >
                      <div className="text-xs font-black text-red-200">
                        {isAr ? 'تغيير كلمة المرور (Scrypt Hash)' : 'Change Passcode (Scrypt Hash)'}
                      </div>
                      <input
                        type="password"
                        value={curPwd}
                        onChange={(e) => setCurPwd(e.target.value)}
                        placeholder={isAr ? 'كلمة المرور الحالية' : 'Current passcode'}
                        className="w-full px-3 py-2 rounded-lg bg-[#090205] border border-white/15 text-xs text-white"
                      />
                      <input
                        type="password"
                        value={newPwd}
                        onChange={(e) => setNewPwd(e.target.value)}
                        placeholder={isAr ? 'كلمة مرور جديدة (6 أحرف على الأقل)' : 'New passcode (min 6 chars)'}
                        className="w-full px-3 py-2 rounded-lg bg-[#090205] border border-white/15 text-xs text-white"
                      />
                      {pwdMsg && (
                        <div
                          className={`p-2 rounded-lg text-xs font-bold ${
                            pwdMsg.ok ? 'bg-emerald-500/20 text-emerald-200' : 'bg-rose-500/20 text-rose-200'
                          }`}
                        >
                          {pwdMsg.text}
                        </div>
                      )}
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-black text-white"
                      >
                        {isAr ? 'تحديث وتشفير كلمة المرور' : 'Update & Encrypt Passcode'}
                      </button>
                    </form>

                    <div className="p-3.5 rounded-xl bg-black/40 border border-red-500/30 space-y-2.5">
                      <div className="text-xs font-black text-red-200">
                        {isAr ? 'الحسابات المصرح لها' : 'Authorized Accounts'}
                      </div>
                      <div className="flex gap-2">
                        <input
                          value={newEmail}
                          onChange={(e) => setNewEmail(e.target.value)}
                          placeholder="admin@example.com"
                          className="flex-1 px-3 py-1.5 rounded-lg bg-[#090205] border border-white/15 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleUpdateEmail('add', newEmail)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-black text-white flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          {isAr ? 'إضافة' : 'Add'}
                        </button>
                      </div>
                      <div className="space-y-1 max-h-28 overflow-y-auto yos-scroll">
                        {allowedEmails.map((em) => (
                          <div
                            key={em}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/5 text-xs"
                          >
                            <span className="truncate text-red-100">{em}</span>
                            <button
                              type="button"
                              onClick={() => handleUpdateEmail('remove', em)}
                              className="p-1 text-rose-300 hover:text-rose-100"
                              title="Remove"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
