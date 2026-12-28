import React, { useEffect, useRef, useState } from 'react';
import {
  Blocks,
  Compass,
  Crosshair,
  Flame,
  Hammer,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  Move,
  OctagonX,
  RotateCcw,
  Shield,
  Sparkles,
  Timer,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import {
  PRO_BUILDER_COMBOS,
  PRO_BUILDER_MOVES,
  type AutoPushTelemetry,
  type ProBuilderAdminPolicy,
  type ProBuilderComboId,
  type ProBuilderConfig,
  type ProBuilderMoveId,
  type ProBuilderStats,
} from '../game/proBuilderTypes';
import type { BuildEditMode, GameModeId, Language } from '../game/types';

interface ProBuilderPanelProps {
  lang: Language;
  isPlaying: boolean;
  currentModeId: GameModeId;
  buildAllowed: boolean;
  config: ProBuilderConfig;
  policy: ProBuilderAdminPolicy;
  stats: ProBuilderStats;
  onConfigChange: (next: ProBuilderConfig) => void;
  onExecuteMove: (moveId: ProBuilderMoveId) => void;
  onExecuteCombo: (comboId: ProBuilderComboId) => void;
  onEditShape: (shape: BuildEditMode) => void;
  onSmartDefense: () => void;
  onPieceControl: () => void;
  onRepairNearest: () => void;
  onResetNearest: () => void;
  autoPushTelemetry: AutoPushTelemetry;
  onToggleAutoPush: () => void;
  onEmergencyCancelPush: () => void;
  showSecretTab?: boolean;
  secretDevNode?: React.ReactNode;
}

type BuilderTab = 'push' | 'controls' | 'moves' | 'combos' | 'edit' | 'dev';

const PUSH_STATUS_LABELS: Record<AutoPushTelemetry['status'], { ar: string; en: string; color: string }> = {
  idle: { ar: 'خامل', en: 'IDLE', color: 'text-slate-400' },
  no_target: { ar: 'يبحث عن خصم...', en: 'SCANNING...', color: 'text-amber-300' },
  showcase: { ar: 'استعراض بناء حر', en: 'FREESTYLE SHOW', color: 'text-fuchsia-300' },
  safe_approach: { ar: 'اقتراب آمن', en: 'SAFE APPROACH', color: 'text-cyan-300' },
  zone_rotate: { ar: 'دوران آمن للزون', en: 'ZONE ROTATE', color: 'text-sky-300' },
  tunneling: { ar: 'نفق حماية للزون', en: 'PRO TUNNEL', color: 'text-emerald-300' },
  detouring: { ar: 'تجاوز عائق', en: 'DETOURING', color: 'text-amber-300' },
  ramp_rush: { ar: 'هجوم السلم', en: 'RAMP RUSH', color: 'text-orange-300' },
  high_ground: { ar: 'صعود HIGH GROUND', en: 'HIGH GROUND', color: 'text-emerald-300' },
  retaking: { ar: 'استعادة علو خارقة', en: 'RETAKING!', color: 'text-amber-300' },
  piece_control: { ar: 'سيطرة على القطع', en: 'PIECE CONTROL', color: 'text-purple-300' },
  breaching: { ar: 'اختراق / نافذة!', en: 'BREACHING!', color: 'text-fuchsia-300' },
  looting: { ar: 'لوت وإنقاذ تلقائي', en: 'AUTO LOOT', color: 'text-yellow-300' },
  healing: { ar: 'بوكس وعلاج فوري', en: 'BOX & HEAL', color: 'text-emerald-300' },
  farming: { ar: 'تجميع مواد', en: 'FARMING', color: 'text-lime-300' },
  defending: { ar: 'دفاع تلقائي!', en: 'DEFENDING!', color: 'text-rose-300' },
  stopped_range: { ar: 'وصل لمسافة القتال', en: 'IN RANGE', color: 'text-emerald-300' },
};

const PUSH_TOGGLES: Array<{ key: keyof ProBuilderConfig; ar: string; en: string }> = [
  { key: 'godAutoMode', ar: 'GOD AUTO — سرعة وقوة خارقة (بناء فوري + إيم رأس)', en: 'GOD AUTO (TAS Speed + Headshot)' },
  { key: 'autoHeadshotAim', ar: 'Auto Headshot — تثبيت إيم 3D على الرأس', en: 'Auto 3D Headshot Lock' },
  { key: 'autoBreach', ar: 'Auto Breach — فتح نافذة / كسر جدار العدو', en: 'Auto Breach & Window Peek' },
  { key: 'autoBoxHeal', ar: 'Auto Box Heal — إغلاق بوكس كامل قبل العلاج', en: 'Auto Box & Heal' },
  { key: 'autoLoot', ar: 'Auto Loot & Revive — صناديق ودروبات وإنعاش', en: 'Auto Loot & Revive' },
  { key: 'autoFullMatch', ar: 'Full Match AI — تحكم كامل بالقيم (قفز/قتال/زون)', en: 'Full Match AI (Full Control)' },
  { key: 'autoWalk', ar: 'Auto Walk — مشي تلقائي', en: 'Auto Walk' },
  { key: 'autoSprint', ar: 'Auto Sprint — ركض تلقائي', en: 'Auto Sprint' },
  { key: 'autoJump', ar: 'Auto Jump — قفز فوق العوائق وإطلاق', en: 'Auto Jump & Jump-Shot' },
  { key: 'autoBuild', ar: 'Auto Build — بناء دفاعي/جسر/إنقاذ تلقائي', en: 'Auto Build (Assist/Bridge/Catch)' },
  { key: 'auto90s', ar: 'Auto 90s — صعود 90 تلقائي', en: 'Auto 90s' },
  { key: 'autoRetakes', ar: 'Auto Retake — استعادة العلو', en: 'Auto Retake' },
  { key: 'autoHighGround', ar: 'Auto High Ground — تفوّق علوي', en: 'Auto High Ground' },
  { key: 'smartPathfinding', ar: 'Smart Pathfinding — تجنب العوائق', en: 'Smart Pathfinding' },
];

const TOGGLE_ITEMS: Array<{ key: keyof ProBuilderConfig; ar: string; en: string }> = [
  { key: 'autoBuild', ar: 'AUTO BUILD — بناء تلقائي', en: 'AUTO BUILD' },
  { key: 'turboBuild', ar: 'TURBO BUILD — بناء متتابع فائق', en: 'TURBO BUILD' },
  { key: 'instantEdit', ar: 'INSTANT EDIT — تعديل فوري', en: 'INSTANT EDIT' },
  { key: 'autoEdit', ar: 'AUTO EDIT — تعديل تلقائي', en: 'AUTO EDIT' },
  { key: 'auto90s', ar: 'AUTO 90s — تسريع الـ 90', en: 'AUTO 90s' },
  { key: 'autoRetakes', ar: 'AUTO RETAKES — استعادة العلو', en: 'AUTO RETAKES' },
  { key: 'autoBox', ar: 'AUTO BOX — صندوق حماية فوري', en: 'AUTO BOX' },
  { key: 'autoTunnel', ar: 'AUTO TUNNEL — أنفاق حماية', en: 'AUTO TUNNEL' },
  { key: 'pieceControl', ar: 'PIECE CONTROL — سيطرة ذكية', en: 'PIECE CONTROL' },
  { key: 'smartDefense', ar: 'SMART DEFENSE — دفاع تلقائي عند الضرر', en: 'SMART DEFENSE' },
  { key: 'smartBuild', ar: 'SMART BUILD — اختيار تلقائي للقطعة', en: 'SMART BUILD' },
  { key: 'autoReset', ar: 'AUTO RESET — إعادة إغلاق الجدران', en: 'AUTO RESET' },
  { key: 'buildAssist', ar: 'BUILD ASSIST — مساعد وضع القطع', en: 'BUILD ASSIST' },
];

export const ProBuilderPanel: React.FC<ProBuilderPanelProps> = ({
  lang,
  isPlaying,
  currentModeId,
  buildAllowed,
  config,
  policy,
  stats,
  onConfigChange,
  onExecuteMove,
  onExecuteCombo,
  onEditShape,
  onSmartDefense,
  onPieceControl,
  onRepairNearest,
  onResetNearest,
  autoPushTelemetry,
  onToggleAutoPush,
  onEmergencyCancelPush,
  showSecretTab = false,
  secretDevNode,
}) => {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<BuilderTab>('push');
  const [buttonHidden, setButtonHidden] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.code === 'KeyR') {
        e.preventDefault();
        setButtonHidden((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    try {
      const raw = localStorage.getItem('yosbros_pro_builder_btn_pos_v1');
      if (raw) {
        const p = JSON.parse(raw);
        if (typeof p.x === 'number' && typeof p.y === 'number') {
          return {
            x: Math.max(10, Math.min((typeof window !== 'undefined' ? window.innerWidth : 1280) - 62, p.x)),
            y: Math.max(10, Math.min((typeof window !== 'undefined' ? window.innerHeight : 720) - 62, p.y)),
          };
        }
      }
    } catch {}
    return {
      x: typeof window !== 'undefined' ? Math.max(14, window.innerWidth - 68) : 24,
      y: 162,
    };
  });

  const dragRef = useRef<{
    dragging: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ dragging: false, moved: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  const [winRect, setWinRect] = useState<{ x: number; y: number; w: number; h: number }>(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
    const defW = Math.min(vw - 24, vw < 640 ? 330 : 410);
    const defH = Math.min(vh - 64, Math.round(vh * 0.78));
    try {
      const raw = localStorage.getItem('yosbros_hub_window_v1');
      if (raw) {
        const p = JSON.parse(raw);
        if (typeof p.w === 'number' && typeof p.h === 'number') {
          const w = Math.max(260, Math.min(vw - 12, p.w));
          const h = Math.max(200, Math.min(vh - 12, p.h));
          const x = Math.max(6, Math.min(vw - Math.min(w, vw - 12) - 6, typeof p.x === 'number' ? p.x : vw - w - 16));
          const y = Math.max(6, Math.min(vh - Math.min(h, vh - 12) - 6, typeof p.y === 'number' ? p.y : 56));
          return { x, y, w, h };
        }
      }
    } catch {}
    return { x: Math.max(6, vw - defW - 16), y: Math.min(vh - defH - 8, 52), w: defW, h: defH };
  });

  const winActionRef = useRef<{
    mode: 'none' | 'drag' | 'resize';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  }>({ mode: 'none', startX: 0, startY: 0, origX: 0, origY: 0, origW: 0, origH: 0 });

  useEffect(() => {
    const onResize = () => {
      setPos((p) => ({
        x: Math.max(10, Math.min(window.innerWidth - 62, p.x)),
        y: Math.max(10, Math.min(window.innerHeight - 62, p.y)),
      }));
      setWinRect((r) => {
        const w = Math.max(260, Math.min(window.innerWidth - 12, r.w));
        const h = Math.max(200, Math.min(window.innerHeight - 12, r.h));
        return {
          w,
          h,
          x: Math.max(6, Math.min(window.innerWidth - w - 6, r.x)),
          y: Math.max(6, Math.min(window.innerHeight - h - 6, r.y)),
        };
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('yosbros_pro_builder_btn_pos_v1', JSON.stringify(pos));
    } catch {}
  }, [pos]);

  useEffect(() => {
    try {
      localStorage.setItem('yosbros_hub_window_v1', JSON.stringify(winRect));
    } catch {}
  }, [winRect]);

  const startWinDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button,input,select,textarea')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    winActionRef.current = {
      mode: 'drag',
      startX: e.clientX,
      startY: e.clientY,
      origX: winRect.x,
      origY: winRect.y,
      origW: winRect.w,
      origH: winRect.h,
    };
  };

  const startWinResize = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    winActionRef.current = {
      mode: 'resize',
      startX: e.clientX,
      startY: e.clientY,
      origX: winRect.x,
      origY: winRect.y,
      origW: winRect.w,
      origH: winRect.h,
    };
  };

  const onWinPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const act = winActionRef.current;
    if (act.mode === 'none') return;
    const dx = e.clientX - act.startX;
    const dy = e.clientY - act.startY;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (act.mode === 'drag') {
      setWinRect((r) => ({
        ...r,
        x: Math.max(6, Math.min(vw - r.w - 6, act.origX + dx)),
        y: Math.max(6, Math.min(vh - Math.min(r.h, 60) - 6, act.origY + dy)),
      }));
    } else if (act.mode === 'resize') {
      const signX = lang === 'ar' ? -1 : 1;
      const maxW = lang === 'ar' ? act.origX + act.origW - 6 : vw - act.origX - 6;
      const nextW = Math.max(260, Math.min(Math.max(260, maxW), act.origW + dx * signX));
      const nextH = Math.max(200, Math.min(vh - act.origY - 6, act.origH + dy));
      const nextX = lang === 'ar' ? Math.max(6, act.origX + (act.origW - nextW)) : act.origX;
      setWinRect({ x: nextX, y: act.origY, w: nextW, h: nextH });
    }
  };

  const stopWinAction = (e: React.PointerEvent<HTMLElement>) => {
    if (winActionRef.current.mode === 'none') return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    winActionRef.current.mode = 'none';
  };

  const stepResize = (delta: number) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setWinRect((r) => {
      const w = Math.max(260, Math.min(vw - 12, r.w + delta));
      const h = Math.max(200, Math.min(vh - 12, r.h + delta * 1.15));
      return {
        w,
        h,
        x: Math.max(6, Math.min(vw - w - 6, r.x)),
        y: Math.max(6, Math.min(vh - h - 6, r.y)),
      };
    });
  };

  if (!policy.globalEnabled) return null;

  const isPublicCompetitive = ['classic', 'solo', 'duo', 'trio', 'squad', 'ranked', 'tdm'].includes(currentModeId);
  const effectiveMaxBuild = Math.max(1, Math.min(5, policy.maxBuildSpeed));
  const effectiveMaxEdit = Math.max(1, Math.min(5, policy.maxEditSpeed));
  const favCombo = PRO_BUILDER_COMBOS.find((c) => c.id === config.favoriteCombo) ?? PRO_BUILDER_COMBOS[0];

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
    if (Math.hypot(dx, dy) > 5) dragRef.current.moved = true;
    setPos({
      x: Math.max(8, Math.min(window.innerWidth - 58, dragRef.current.origX + dx)),
      y: Math.max(8, Math.min(window.innerHeight - 58, dragRef.current.origY + dy)),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current.dragging) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    const wasDrag = dragRef.current.moved;
    dragRef.current.dragging = false;
    if (!wasDrag) setOpen((v) => !v);
  };

  const toggleKey = (key: keyof ProBuilderConfig) => {
    onConfigChange({ ...config, [key]: !config[key] });
  };

  const activateUltraGodAll = () => {
    onConfigChange({
      ...config,
      enabled: true,
      godAutoMode: true,
      autoPushEnabled: true,
      autoFullMatch: true,
      autoHeadshotAim: true,
      autoBreach: true,
      autoBoxHeal: true,
      autoLoot: true,
      autoWalk: true,
      autoSprint: true,
      autoJump: true,
      autoBuild: true,
      turboBuild: true,
      instantEdit: true,
      autoEdit: true,
      auto90s: true,
      autoRetakes: true,
      autoBox: true,
      autoTunnel: true,
      pieceControl: true,
      smartDefense: true,
      smartBuild: true,
      autoReset: true,
      buildAssist: true,
      autoHighGround: true,
      smartPathfinding: true,
      buildSpeed: 5,
      editSpeed: 5,
      pushDistance: 120,
      stopDistance: 10,
    });
  };

  return (
    <>
      {/* ONE Unified Draggable Floating Red Circular Button */}
      {!buttonHidden ? (
        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          style={{ left: `${pos.x}px`, top: `${pos.y}px`, touchAction: 'none' }}
          title="YOSBROS PRO HUB"
          aria-label="YOSBROS PRO HUB"
          className={`fixed z-[65] w-10 h-10 sm:w-13 sm:h-13 rounded-full border-2 flex items-center justify-center shadow-[0_0_20px_rgba(239,68,68,0.8)] transition-transform active:scale-95 select-none cursor-grab active:cursor-grabbing ${
            config.autoPushEnabled
              ? 'bg-gradient-to-br from-emerald-500 via-teal-600 to-red-700 border-emerald-200 text-white animate-pulse'
              : 'bg-gradient-to-br from-red-600 via-rose-600 to-red-800 border-red-300 text-white'
          }`}
        >
          <Flame className="w-4 h-4 sm:w-6 sm:h-6 text-yellow-200 drop-shadow" />
          <span
            className={`absolute -top-0.5 -end-0.5 w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 rounded-full border border-[#12040a] ${
              config.autoPushEnabled
                ? 'bg-emerald-400'
                : config.enabled
                  ? 'bg-amber-300'
                  : 'bg-slate-400'
            }`}
          />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setButtonHidden(false)}
          title={lang === 'ar' ? 'إظهار الزر الأحمر' : 'Show Red Hub Button'}
          className="fixed right-0 top-20 sm:top-24 z-[65] px-1 py-1.5 sm:px-1.5 sm:py-2 rounded-l-lg bg-red-700/80 hover:bg-red-600 border border-r-0 border-red-300/60 text-white shadow-[0_0_14px_rgba(239,68,68,0.65)]"
        >
          <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-yellow-200" />
        </button>
      )}

      {/* Movable & Resizable Unified Floating Hub Modal */}
      {open && (
        <div
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          style={{ left: winRect.x, top: winRect.y, width: winRect.w, height: winRect.h }}
          className="fixed z-[75] rounded-xl sm:rounded-2xl bg-[#0e060b]/92 backdrop-blur-md border border-red-500/50 shadow-[0_20px_70px_rgba(0,0,0,0.88)] flex flex-col overflow-hidden text-[11px] sm:text-xs"
        >
          {/* Draggable Header */}
          <div
            onPointerDown={startWinDrag}
            onPointerMove={onWinPointerMove}
            onPointerUp={stopWinAction}
            onPointerCancel={stopWinAction}
            title={lang === 'ar' ? 'اسحب الشريط لتحريك القائمة' : 'Drag header to move panel'}
            className="px-2.5 sm:px-3.5 py-2 sm:py-2.5 bg-gradient-to-r from-[#2c0912] via-[#1b070e] to-[#260b16] border-b border-red-500/25 flex items-center justify-between gap-1.5 shrink-0 cursor-grab active:cursor-grabbing select-none touch-none"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-red-600 flex items-center justify-center shadow-lg shrink-0">
                <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-yellow-200" />
              </div>
              <div className="min-w-0">
                <div className="font-black text-white text-[10.5px] sm:text-[12.5px] tracking-wide truncate flex items-center gap-1">
                  <Move className="w-3 h-3 text-red-300/75 shrink-0" />
                  <span className="truncate">YOSBROS HUB</span>
                </div>
                <div className="flex items-center gap-1.5 text-[9.5px]">
                  <span
                    className={`font-bold ${
                      !buildAllowed
                        ? 'text-rose-300'
                        : config.enabled
                          ? 'text-emerald-300'
                          : 'text-slate-400'
                    }`}
                  >
                    {!buildAllowed
                      ? lang === 'ar'
                        ? `مقفول في ${currentModeId.toUpperCase()}`
                        : `Locked in ${currentModeId.toUpperCase()}`
                      : config.enabled
                        ? lang === 'ar'
                          ? isPublicCompetitive
                            ? 'نشط (سرعة عادلة)'
                            : 'نشط (وضع خارق كامل)'
                          : isPublicCompetitive
                            ? 'ON (Fair Cap)'
                            : 'ON (Full Power)'
                        : lang === 'ar'
                          ? 'متوقف'
                          : 'OFF'}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => stepResize(-60)}
                title={lang === 'ar' ? 'تصغير' : 'Shrink'}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-100"
              >
                <Minimize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => stepResize(60)}
                title={lang === 'ar' ? 'تكبير' : 'Enlarge'}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-100"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onConfigChange({ ...config, enabled: !config.enabled })}
                className={`px-2 py-1 rounded-lg font-black text-[10px] border ${
                  config.enabled
                    ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                    : 'bg-white/10 text-slate-300 border-white/15'
                }`}
              >
                {config.enabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {!buildAllowed && (
            <div className="mx-3 mt-2.5 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-100 text-[11px] font-bold flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0 text-amber-300" />
              <span>
                {lang === 'ar'
                  ? 'البناء اليدوي مقفول في هذا الطور، لكن الكومبو (10 Combos) متاح ويعمل في جميع الأطوار.'
                  : 'Manual building is disabled in this mode, but all 10 Combos are unlocked in every mode.'}
              </span>
            </div>
          )}

          {/* Quick Action Bar (Favorite Combo + Auto Push + Hide Red Button) */}
          <div className="px-2 sm:px-3 py-1.5 sm:py-2 border-b border-white/10 bg-[#180810] flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              disabled={!isPlaying || !config.enabled}
              onClick={() => onExecuteCombo(favCombo.id)}
              className="flex-1 py-1 sm:py-1.5 px-2 sm:px-2.5 rounded-lg bg-red-600/85 hover:bg-red-500 text-white text-[9.5px] sm:text-[10px] font-black flex items-center justify-center gap-1 disabled:opacity-40 truncate"
            >
              <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-yellow-300 shrink-0" />
              <span className="truncate">{favCombo.label}</span>
            </button>
            <button
              type="button"
              onClick={config.autoPushEnabled ? onEmergencyCancelPush : onToggleAutoPush}
              className={`py-1 sm:py-1.5 px-2 sm:px-2.5 rounded-lg text-[9.5px] sm:text-[10px] font-black flex items-center gap-1 shrink-0 border ${
                config.autoPushEnabled
                  ? 'bg-emerald-500 text-slate-950 border-emerald-200'
                  : 'bg-white/10 text-rose-100 border-rose-400/40 hover:bg-red-600/60'
              }`}
            >
              {config.autoPushEnabled ? <OctagonX className="w-3 h-3 sm:w-3.5 sm:h-3.5" /> : <Crosshair className="w-3 h-3 sm:w-3.5 sm:h-3.5" />}
              <span>{config.autoPushEnabled ? (lang === 'ar' ? 'إيقاف' : 'STOP') : 'PUSH'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setButtonHidden(true);
                setOpen(false);
              }}
              title={lang === 'ar' ? 'إخفاء الزر (Alt+R للاستعادة)' : 'Hide Button (Alt+R)'}
              className="py-1 sm:py-1.5 px-2 rounded-lg bg-white/8 hover:bg-white/15 text-slate-300 text-[9.5px] sm:text-[10px] font-bold shrink-0"
            >
              {lang === 'ar' ? 'إخفاء' : 'Hide'}
            </button>
          </div>

          {/* Unified Tabs */}
          <div className={`grid ${showSecretTab ? 'grid-cols-6' : 'grid-cols-5'} gap-1 p-1.5 sm:p-2 border-b border-white/10 bg-[#14070d] shrink-0`}>
            {(
              [
                ['push', lang === 'ar' ? 'هجوم' : 'Push'],
                ['controls', lang === 'ar' ? 'تحكم' : 'Ctrl'],
                ['moves', lang === 'ar' ? 'حركات' : 'Moves'],
                ['combos', lang === 'ar' ? 'كومبو' : 'Combo'],
                ['edit', lang === 'ar' ? 'تعديل' : 'Edit'],
                ...(showSecretTab ? ([['dev', lang === 'ar' ? 'سري' : 'DEV']] as const) : []),
              ] as Array<[BuilderTab, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`py-1 sm:py-1.5 rounded-md sm:rounded-lg text-[9px] sm:text-[9.5px] font-black transition ${
                  tab === id
                    ? id === 'dev'
                      ? 'bg-amber-400 text-slate-950 shadow'
                      : 'bg-red-600 text-white shadow'
                    : 'bg-white/6 text-slate-300 hover:bg-white/12'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto yos-scroll p-2 sm:p-3 space-y-2 sm:space-y-3">
            {tab === 'dev' && secretDevNode && <div>{secretDevNode}</div>}
            {tab === 'push' && (
              <>
                {/* 1-TAP ULTRA GOD AUTO ACTIVATOR */}
                <button
                  type="button"
                  disabled={!isPlaying}
                  onClick={activateUltraGodAll}
                  className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-600 hover:brightness-110 border border-yellow-200/80 text-slate-950 font-black text-[11px] flex items-center justify-center gap-1.5 shadow-[0_0_22px_rgba(251,191,36,0.45)] active:scale-[0.98] disabled:opacity-45"
                >
                  <Zap className="w-4 h-4 fill-slate-950" />
                  <span>
                    {lang === 'ar'
                      ? 'تفعيل اللعب والبناء التلقائي الخارق (الكل ON)'
                      : 'ACTIVATE ULTRA GOD AUTO (ALL ON)'}
                  </span>
                </button>

                {/* Master AUTO PUSH + EMERGENCY CANCEL */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!isPlaying}
                    onClick={onToggleAutoPush}
                    className={`py-2.5 px-3 rounded-xl border font-black text-[11px] flex items-center justify-center gap-1.5 transition disabled:opacity-45 ${
                      config.autoPushEnabled
                        ? 'bg-emerald-500 text-slate-950 border-emerald-200 shadow-[0_0_18px_rgba(16,185,129,0.5)]'
                        : 'bg-red-600/30 text-white border-red-400/55 hover:bg-red-600/50'
                    }`}
                  >
                    <Crosshair className="w-4 h-4" />
                    <span>{config.autoPushEnabled ? 'AUTO PUSH: ON' : 'AUTO PUSH: OFF'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onEmergencyCancelPush}
                    className="py-2.5 px-3 rounded-xl bg-rose-700 hover:bg-rose-600 border border-rose-300/65 text-white font-black text-[11px] flex items-center justify-center gap-1.5 active:scale-95"
                  >
                    <OctagonX className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'إيقاف فوري' : 'CANCEL'}</span>
                  </button>
                </div>

                {/* Live Enemy Detection & Tactical Telemetry */}
                <div className="p-3 rounded-xl bg-white/5 border border-red-500/25 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-amber-300 flex items-center gap-1.5">
                      <Compass className="w-3.5 h-3.5" />
                      {lang === 'ar' ? 'رادار الهجوم الذكي' : 'SMART PUSH RADAR'}
                    </span>
                    <span className={`text-[10px] font-black ${PUSH_STATUS_LABELS[autoPushTelemetry.status].color}`}>
                      {PUSH_STATUS_LABELS[autoPushTelemetry.status][lang]}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                    <div className="p-1.5 rounded-lg bg-black/35">
                      <div className="text-slate-400">{lang === 'ar' ? 'الهدف' : 'Target'}</div>
                      <div className="font-bold text-white truncate">{autoPushTelemetry.targetName ?? '--'}</div>
                    </div>
                    <div className="p-1.5 rounded-lg bg-black/35">
                      <div className="text-slate-400">{lang === 'ar' ? 'المسافة' : 'Dist'}</div>
                      <div className="font-num font-black text-cyan-300">
                        {autoPushTelemetry.distance !== null ? `${autoPushTelemetry.distance}m` : '--'}
                      </div>
                    </div>
                    <div className="p-1.5 rounded-lg bg-black/35">
                      <div className="text-slate-400">{lang === 'ar' ? 'فرق العلو' : 'Height Δ'}</div>
                      <div
                        className={`font-num font-black ${
                          (autoPushTelemetry.heightDelta ?? 0) >= 2.5 ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {autoPushTelemetry.heightDelta !== null
                          ? `${autoPushTelemetry.heightDelta > 0 ? '+' : ''}${autoPushTelemetry.heightDelta}m`
                          : '--'}
                      </div>
                    </div>
                  </div>
                  {(autoPushTelemetry.enemyBoxed || autoPushTelemetry.pathBlocked || autoPushTelemetry.highGroundAchieved) && (
                    <div className="flex flex-wrap gap-1.5 text-[9px] font-black">
                      {autoPushTelemetry.highGroundAchieved && (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 flex items-center gap-1">
                          <TrendingUp className="w-3 h-3" /> HIGH GROUND
                        </span>
                      )}
                      {autoPushTelemetry.enemyBoxed && (
                        <span className="px-2 py-0.5 rounded bg-purple-500/20 border border-purple-400/40 text-purple-200">
                          BOXED
                        </span>
                      )}
                      {autoPushTelemetry.pathBlocked && (
                        <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200">
                          OBSTACLE
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Distance & Speed Sliders */}
                <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-2.5">
                  <label className="block space-y-1">
                    <div className="flex justify-between text-[11px] font-bold">
                      <span className="text-cyan-200">{lang === 'ar' ? 'مسافة الاكتشاف (Push Distance)' : 'Push Distance'}</span>
                      <span className="font-num text-cyan-300">{config.pushDistance} m</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={120}
                      value={config.pushDistance}
                      onChange={(e) => onConfigChange({ ...config, pushDistance: Number(e.target.value) })}
                      className="w-full accent-cyan-400"
                    />
                  </label>
                  <label className="block space-y-1">
                    <div className="flex justify-between text-[11px] font-bold">
                      <span className="text-amber-200">{lang === 'ar' ? 'مسافة التوقف للبناء (Stop Distance)' : 'Stop Distance'}</span>
                      <span className="font-num text-amber-300">{config.stopDistance} m</span>
                    </div>
                    <input
                      type="range"
                      min={6}
                      max={24}
                      value={config.stopDistance}
                      onChange={(e) => onConfigChange({ ...config, stopDistance: Number(e.target.value) })}
                      className="w-full accent-amber-400"
                    />
                  </label>
                  <label className="block space-y-1">
                    <div className="flex justify-between text-[11px] font-bold">
                      <span className="text-red-200">{lang === 'ar' ? 'سرعة البناء (Build Speed)' : 'Build Speed'}</span>
                      <span className="font-num text-red-300">
                        {Math.min(config.buildSpeed, effectiveMaxBuild)} / {effectiveMaxBuild}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={effectiveMaxBuild}
                      value={Math.min(config.buildSpeed, effectiveMaxBuild)}
                      onChange={(e) => onConfigChange({ ...config, buildSpeed: Number(e.target.value) })}
                      className="w-full accent-red-500"
                    />
                  </label>
                </div>

                {/* Pro Mode Toggles */}
                <div className="grid grid-cols-1 gap-1.5">
                  {PUSH_TOGGLES.map((item) => {
                    const active = Boolean(config[item.key]);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => toggleKey(item.key)}
                        className={`px-3 py-2 rounded-xl border flex items-center justify-between text-[11px] font-bold transition ${
                          active
                            ? 'bg-emerald-600/20 border-emerald-400/45 text-white'
                            : 'bg-white/4 border-white/10 text-slate-300 hover:bg-white/8'
                        }`}
                      >
                        <span className="truncate">{item[lang]}</span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black shrink-0 ${
                            active ? 'bg-emerald-400 text-slate-950' : 'bg-white/10 text-slate-400'
                          }`}
                        >
                          {active ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {tab === 'controls' && (
              <>
                {/* Speed Sliders */}
                <div className="p-3 rounded-xl bg-white/5 border border-red-500/20 space-y-2.5">
                  <label className="block space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-red-200">
                        {lang === 'ar' ? 'سرعة البناء (BUILD SPEED)' : 'BUILD SPEED'}
                      </span>
                      <span className="font-num text-amber-300">
                        {Math.min(config.buildSpeed, effectiveMaxBuild)} / {effectiveMaxBuild}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={effectiveMaxBuild}
                      value={Math.min(config.buildSpeed, effectiveMaxBuild)}
                      onChange={(e) => onConfigChange({ ...config, buildSpeed: Number(e.target.value) })}
                      className="w-full accent-red-500"
                    />
                  </label>
                  <label className="block space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-cyan-200">
                        {lang === 'ar' ? 'سرعة التعديل (EDIT SPEED)' : 'EDIT SPEED'}
                      </span>
                      <span className="font-num text-cyan-300">
                        {Math.min(config.editSpeed, effectiveMaxEdit)} / {effectiveMaxEdit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={effectiveMaxEdit}
                      value={Math.min(config.editSpeed, effectiveMaxEdit)}
                      onChange={(e) => onConfigChange({ ...config, editSpeed: Number(e.target.value) })}
                      className="w-full accent-cyan-400"
                    />
                  </label>
                </div>

                {/* All 13 ON/OFF Switches */}
                <div className="grid grid-cols-1 gap-1.5">
                  {TOGGLE_ITEMS.map((item) => {
                    const active = Boolean(config[item.key]);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => toggleKey(item.key)}
                        className={`px-3 py-2 rounded-xl border flex items-center justify-between text-[11px] font-bold transition ${
                          active
                            ? 'bg-red-600/25 border-red-400/55 text-white'
                            : 'bg-white/4 border-white/10 text-slate-300 hover:bg-white/8'
                        }`}
                      >
                        <span className="truncate">{item[lang]}</span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black shrink-0 ${
                            active ? 'bg-emerald-400 text-slate-950' : 'bg-white/10 text-slate-400'
                          }`}
                        >
                          {active ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {tab === 'moves' && (
              <div className="grid grid-cols-2 gap-2">
                {PRO_BUILDER_MOVES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    disabled={!isPlaying || !buildAllowed || !config.enabled}
                    onClick={() => onExecuteMove(m.id)}
                    className="p-2.5 rounded-xl bg-white/6 hover:bg-red-600/30 border border-white/10 hover:border-red-400/55 text-start transition disabled:opacity-40"
                  >
                    <div className="font-black text-[10px] text-red-300 flex items-center justify-between gap-1">
                      <span className="truncate">{m.label}</span>
                      <span className="text-[9px] text-slate-400 font-num">{m.pieces}p</span>
                    </div>
                    <div className="text-[10px] text-white/90 font-semibold truncate mt-0.5">{m[lang]}</div>
                  </button>
                ))}
              </div>
            )}

            {tab === 'combos' && (
              <div className="space-y-2">
                {PRO_BUILDER_COMBOS.map((combo, idx) => {
                  const isFav = config.favoriteCombo === combo.id;
                  return (
                    <div
                      key={combo.id}
                      className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        disabled={!isPlaying || !config.enabled || !policy.globalEnabled}
                        onClick={() => onExecuteCombo(combo.id)}
                        className="flex-1 text-start min-w-0 disabled:opacity-40"
                      >
                        <div className="font-black text-[11px] flex items-center gap-1.5" style={{ color: combo.accent }}>
                          <span className="font-num">{idx + 1}.</span>
                          <span className="truncate">{combo.label}</span>
                        </div>
                        <div className="text-[10px] text-slate-300 truncate">{combo[lang]}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onConfigChange({ ...config, favoriteCombo: combo.id })}
                        className={`px-2 py-1 rounded-lg text-[9px] font-black shrink-0 border ${
                          isFav
                            ? 'bg-amber-400 text-slate-950 border-amber-200'
                            : 'bg-white/8 text-slate-300 border-white/10 hover:bg-white/15'
                        }`}
                        title={lang === 'ar' ? 'تثبيت كزر سريع' : 'Pin Quick Button'}
                      >
                        {isFav ? '★' : '☆'}
                      </button>
                      <button
                        type="button"
                        disabled={!isPlaying || !config.enabled || !policy.globalEnabled}
                        onClick={() => onExecuteCombo(combo.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10px] font-black shrink-0 disabled:opacity-40"
                      >
                        <Zap className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {tab === 'edit' && (
              <div className="space-y-3">
                {/* Instant Defense & Piece Control */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!isPlaying || !buildAllowed}
                    onClick={onSmartDefense}
                    className="p-2.5 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/45 text-emerald-200 font-black text-[10px] flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    <Shield className="w-4 h-4" />
                    {lang === 'ar' ? 'دفاع ذكي فوري' : 'SMART DEFENSE'}
                  </button>
                  <button
                    type="button"
                    disabled={!isPlaying || !buildAllowed}
                    onClick={onPieceControl}
                    className="p-2.5 rounded-xl bg-purple-600/25 hover:bg-purple-600/40 border border-purple-400/45 text-purple-200 font-black text-[10px] flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    <Layers className="w-4 h-4" />
                    {lang === 'ar' ? 'سيطرة على القطع' : 'PIECE CONTROL'}
                  </button>
                  <button
                    type="button"
                    disabled={!isPlaying || !buildAllowed}
                    onClick={onRepairNearest}
                    className="p-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-white font-bold text-[10px] flex items-center justify-center gap-1 disabled:opacity-40"
                  >
                    <Hammer className="w-3.5 h-3.5 text-amber-300" />
                    {lang === 'ar' ? 'إصلاح القطعة' : 'Repair'}
                  </button>
                  <button
                    type="button"
                    disabled={!isPlaying || !buildAllowed}
                    onClick={onResetNearest}
                    className="p-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-white font-bold text-[10px] flex items-center justify-center gap-1 disabled:opacity-40"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-cyan-300" />
                    {lang === 'ar' ? 'Reset Edit' : 'Reset Edit'}
                  </button>
                </div>

                {/* Instant Edit Shapes */}
                <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-2">
                  <div className="font-black text-[11px] text-cyan-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    {lang === 'ar' ? 'تحرير فوري للقطعة الأقرب' : 'Instant Shape Edit'}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['window', lang === 'ar' ? 'نافذة' : 'Window'],
                        ['door', lang === 'ar' ? 'باب' : 'Door'],
                        ['half', lang === 'ar' ? 'نصف جدار' : 'Half'],
                        ['arch', lang === 'ar' ? 'قوس' : 'Arch'],
                        ['solid', lang === 'ar' ? 'إعادة كاملة' : 'Solid'],
                      ] as Array<[BuildEditMode, string]>
                    ).map(([shape, label]) => (
                      <button
                        key={shape}
                        type="button"
                        disabled={!isPlaying || !buildAllowed}
                        onClick={() => onEditShape(shape)}
                        className="py-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/35 text-cyan-100 font-bold text-[10px] disabled:opacity-40"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Personal Training / Usage Stats */}
                <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-2">
                  <div className="font-black text-[11px] text-amber-300 flex items-center gap-1.5">
                    <Timer className="w-3.5 h-3.5" />
                    {lang === 'ar' ? 'إحصائيات وتوقيتات التدريب' : 'Training Benchmarks'}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[10px]">
                    <div className="p-2 rounded-lg bg-black/30">
                      <div className="text-slate-400">{lang === 'ar' ? 'حركات منفذة' : 'Moves Executed'}</div>
                      <div className="font-num font-black text-white text-sm">{stats.movesExecuted}</div>
                    </div>
                    <div className="p-2 rounded-lg bg-black/30">
                      <div className="text-slate-400">{lang === 'ar' ? 'قطع بُنيت آلياً' : 'Pro Pieces'}</div>
                      <div className="font-num font-black text-amber-300 text-sm">{stats.piecesPlaced}</div>
                    </div>
                    <div className="p-2 rounded-lg bg-black/30">
                      <div className="text-slate-400">{lang === 'ar' ? 'تعديلات فورية' : 'Pro Edits'}</div>
                      <div className="font-num font-black text-cyan-300 text-sm">{stats.editsMade}</div>
                    </div>
                    <div className="p-2 rounded-lg bg-black/30">
                      <div className="text-slate-400">{lang === 'ar' ? 'أفضل 90s' : 'Best 90s'}</div>
                      <div className="font-num font-black text-emerald-300 text-sm">
                        {stats.best90sMs !== null ? `${stats.best90sMs} ms` : '--'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Corner Drag-to-Resize Handle */}
          <button
            type="button"
            onPointerDown={startWinResize}
            onPointerMove={onWinPointerMove}
            onPointerUp={stopWinAction}
            onPointerCancel={stopWinAction}
            aria-label={lang === 'ar' ? 'اسحب لتغيير الحجم' : 'Drag to resize'}
            title={lang === 'ar' ? 'اسحب لتكبير أو تصغير القائمة' : 'Drag to resize panel'}
            className={`absolute bottom-0 ${
              lang === 'ar' ? 'left-0 cursor-nesw-resize' : 'right-0 cursor-nwse-resize'
            } w-6 h-6 flex items-end justify-center p-1 touch-none text-red-300/80 hover:text-amber-300`}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className={lang === 'ar' ? '-scale-x-100' : ''}>
              <path d="M11 3L3 11M11 7L7 11M11 11H11.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      )}
    </>
  );
};
