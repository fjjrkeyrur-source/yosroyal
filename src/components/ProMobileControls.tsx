import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crosshair,
  Eye,
  Flame,
  Hand,
  HeartPulse,
  Home,
  Layers,
  Lock,
  RotateCw,
  Shield,
  Square,
  TrendingUp,
  Unlock,
} from 'lucide-react';
import { WEAPON_MAP } from '../game/data';
import type { BuildPieceType, HudSnapshot, Language } from '../game/types';

interface ProMobileControlsProps {
  hud: HudSnapshot;
  lang: Language;
  leftHanded: boolean;
  adsActive: boolean;
  sprintLocked: boolean;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onMobileMove: (mx: number, my: number) => void;
  onMobileRotateCamera?: (dx: number, dy: number) => void;
  onMobileFreeLookDelta?: (dx: number, dy: number) => void;
  onMobileFreeLookEnd?: () => void;
  onMobileFireHeld?: (held: boolean) => void;
  onMobileFire: () => void;
  onMobileJump: () => void;
  onMobileInteract: () => void;
  onMobileSprint?: (active: boolean) => void;
  onMobileCrouch?: () => void;
  onMobileProne?: () => void;
  onMobileReload?: () => void;
  onMobileAdsToggle?: () => void;
  onSelectSlot?: (slot: number) => void;
  onSelectBuildPiece?: (piece: BuildPieceType) => void;
  onToggleBuild: () => void;
  onToggleEdit: () => void;
  onDeployGlooWall?: () => void;
}

const JOYSTICK_RADIUS = 38;
const SPRINT_THRESHOLD_Y = -0.82;

export const ProMobileControls: React.FC<ProMobileControlsProps> = ({
  hud,
  lang,
  leftHanded,
  adsActive,
  sprintLocked,
  onMobileMove,
  onMobileRotateCamera,
  onMobileFreeLookDelta,
  onMobileFreeLookEnd,
  onMobileFireHeld,
  onMobileFire,
  onMobileJump,
  onMobileInteract,
  onMobileSprint,
  onMobileCrouch,
  onMobileProne,
  onMobileReload,
  onMobileAdsToggle,
  onSelectSlot,
  onSelectBuildPiece,
  onToggleBuild,
  onToggleEdit,
  onDeployGlooWall,
}) => {
  // Joystick state (multi-touch safe via pointerId)
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const joyCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const manualSprintLock = useRef<boolean>(false);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);

  // Camera swipe look zone (multi-touch safe via pointerId)
  const lookPointerId = useRef<number | null>(null);
  const lookLastPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const freeLookPointerId = useRef<number | null>(null);
  const freeLookLastPos = useRef<{ x: number; y: number } | null>(null);
  const [freeLookVisual, setFreeLookVisual] = useState(false);

  // Fire hold + simultaneous drag-to-aim tracking
  const firePointerId = useRef<number | null>(null);
  const fireLastPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const clawFirePointerId = useRef<number | null>(null);
  const clawLastPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [firingVisual, setFiringVisual] = useState(false);

  const canBuild =
    hud.modeId !== 'zero_build' &&
    hud.modeId !== 'ltm' &&
    hud.modeId !== 'sniper_arena' &&
    hud.modeId !== 'gun_game' &&
    hud.modeId !== 'one_shot' &&
    hud.modeId !== 'sniper_battle';
  const hasInteractPrompt = Boolean(hud.interactPrompt || hud.revivePrompt || hud.inVehicle);

  // Find healing / shield slot if present in inventory
  const healSlotIdx = hud.inventory.findIndex((item) => {
    const def = WEAPON_MAP[item.weaponId];
    return def && (def.category === 'heal' || def.category === 'shield');
  });

  // Safety cleanup if HUD unmounts while holding controls
  useEffect(() => {
    return () => {
      onMobileMove(0, 0);
      onMobileFireHeld?.(false);
    };
  }, [onMobileMove, onMobileFireHeld]);

  // Keep auto-run moving forward if manual sprint lock is active and thumb isn't holding stick
  useEffect(() => {
    manualSprintLock.current = sprintLocked;
  }, [sprintLocked]);

  // --- Joystick handlers ---
  const updateJoystick = useCallback(
    (clientX: number, clientY: number) => {
      const dx = clientX - joyCenter.current.x;
      const dy = clientY - joyCenter.current.y;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(JOYSTICK_RADIUS, dist);
      const angle = Math.atan2(dy, dx);
      const kx = Math.cos(angle) * clamped;
      const ky = Math.sin(angle) * clamped;

      setKnobOffset({ x: kx, y: ky });

      const nx = kx / JOYSTICK_RADIUS;
      const ny = ky / JOYSTICK_RADIUS;
      const mag = Math.hypot(nx, ny);
      if (mag < 0.14) {
        onMobileMove(0, 0);
        return;
      }
      onMobileMove(nx, ny);

      if (ny <= SPRINT_THRESHOLD_Y && Math.abs(nx) < 0.45) {
        onMobileSprint?.(true);
      } else if (ny > 0.35 && sprintLocked) {
        manualSprintLock.current = false;
        onMobileSprint?.(false);
      }
    },
    [onMobileMove, onMobileSprint, sprintLocked],
  );

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerId.current !== null) return;
    const rect = joyBaseRef.current?.getBoundingClientRect();
    if (!rect) return;
    joyPointerId.current = e.pointerId;
    joyCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    e.currentTarget.setPointerCapture(e.pointerId);
    setJoyActive(true);
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    e.stopPropagation();
    joyPointerId.current = null;
    setJoyActive(false);
    setKnobOffset({ x: 0, y: 0 });
    if (manualSprintLock.current) {
      // Keep running forward smoothly while auto-sprint lock is toggled ON
      onMobileMove(0, -1);
    } else {
      onMobileMove(0, 0);
      if (sprintLocked) onMobileSprint?.(false);
    }
  };

  // --- Camera Look Swipe Zone ---
  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    lookPointerId.current = e.pointerId;
    lookLastPos.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    const dx = e.clientX - lookLastPos.current.x;
    const dy = e.clientY - lookLastPos.current.y;
    lookLastPos.current = { x: e.clientX, y: e.clientY };
    onMobileRotateCamera?.(dx, dy);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    lookPointerId.current = null;
  };

  // --- Free-Look Eye Peek (360° look around without steering movement) ---
  const handleFreeLookDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (freeLookPointerId.current !== null) return;
    freeLookPointerId.current = e.pointerId;
    freeLookLastPos.current = { x: e.clientX, y: e.clientY };
    setFreeLookVisual(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleFreeLookMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== freeLookPointerId.current || !freeLookLastPos.current) return;
    e.stopPropagation();
    const dx = e.clientX - freeLookLastPos.current.x;
    const dy = e.clientY - freeLookLastPos.current.y;
    freeLookLastPos.current = { x: e.clientX, y: e.clientY };
    onMobileFreeLookDelta?.(dx, dy);
  };

  const handleFreeLookUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== freeLookPointerId.current) return;
    e.stopPropagation();
    freeLookPointerId.current = null;
    freeLookLastPos.current = null;
    setFreeLookVisual(false);
    onMobileFreeLookEnd?.();
  };

  // --- Fire + Drag-to-Aim trigger helpers ---
  const startFire = (
    e: React.PointerEvent<HTMLButtonElement>,
    ref: React.MutableRefObject<number | null>,
    lastPosRef: React.MutableRefObject<{ x: number; y: number }>,
  ) => {
    e.stopPropagation();
    if (ref.current !== null) return;
    ref.current = e.pointerId;
    lastPosRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
    setFiringVisual(true);
    if (onMobileFireHeld) {
      onMobileFireHeld(true);
    } else {
      onMobileFire();
    }
  };

  const moveFire = (
    e: React.PointerEvent<HTMLButtonElement>,
    ref: React.MutableRefObject<number | null>,
    lastPosRef: React.MutableRefObject<{ x: number; y: number }>,
  ) => {
    if (e.pointerId !== ref.current) return;
    e.stopPropagation();
    const dx = e.clientX - lastPosRef.current.x;
    const dy = e.clientY - lastPosRef.current.y;
    lastPosRef.current = { x: e.clientX, y: e.clientY };
    if (dx !== 0 || dy !== 0) {
      onMobileRotateCamera?.(dx, dy);
    }
  };

  const stopFire = (e: React.PointerEvent<HTMLButtonElement>, ref: React.MutableRefObject<number | null>) => {
    if (e.pointerId !== ref.current) return;
    e.stopPropagation();
    ref.current = null;
    if (firePointerId.current === null && clawFirePointerId.current === null) {
      setFiringVisual(false);
      onMobileFireHeld?.(false);
    }
  };

  const toggleManualSprintLock = () => {
    const next = !sprintLocked;
    manualSprintLock.current = next;
    onMobileSprint?.(next);
    if (!joyActive) {
      onMobileMove(0, next ? -1 : 0);
    }
  };

  const handleQuickBuildPiece = (piece: BuildPieceType) => {
    if (!canBuild) return;
    if (hud.buildMode && hud.selectedBuildPiece === piece) {
      onToggleBuild();
      return;
    }
    if (onSelectBuildPiece) {
      onSelectBuildPiece(piece);
    } else {
      onToggleBuild();
    }
  };

  const handleQuickHeal = () => {
    if (healSlotIdx >= 0 && onSelectSlot) {
      onSelectSlot(healSlotIdx);
    } else {
      onMobileInteract();
    }
  };

  if (hud.phase === 'paused' || hud.phase === 'victory' || hud.phase === 'defeated' || hud.codeTerminalOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-30 pointer-events-none select-none touch-none" dir="ltr">
      {/* Full Camera Swipe Orbit Pad (behind HUD buttons) */}
      <div
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        className={`pointer-events-auto touch-none fixed top-14 bottom-16 ${
          leftHanded ? 'left-0 right-[36%]' : 'left-[36%] right-0'
        }`}
        aria-label="Camera Look Area"
      />

      {/* Free Fire-style Free-Look Eye Peek Button */}
      {onMobileFreeLookDelta && (
        <button
          type="button"
          onPointerDown={handleFreeLookDown}
          onPointerMove={handleFreeLookMove}
          onPointerUp={handleFreeLookUp}
          onPointerCancel={handleFreeLookUp}
          className={`pointer-events-auto touch-none fixed top-14 z-40 w-9 h-9 rounded-full border flex items-center justify-center transition-colors ${
            leftHanded ? 'left-[33%]' : 'right-[33%]'
          } ${
            freeLookVisual
              ? 'bg-sky-400/90 text-[#0b0e14] border-white scale-105'
              : 'bg-black/40 text-white/90 border-white/45'
          }`}
          aria-label="Free Look"
          title={lang === 'ar' ? 'نظرة حرة 360°' : 'Free Look 360°'}
        >
          <Eye className="w-4 h-4" />
        </button>
      )}

      {/* LEFT THUMB CLUSTER (or Right when leftHanded): Claw Fire + Quick Slot/Backpack + Auto-Run Lock + Smooth Joystick */}
      <div
        className={`fixed bottom-2.5 ${
          leftHanded ? 'right-2.5 items-end' : 'left-2.5 items-start'
        } pointer-events-none flex flex-col gap-2 yos-safe-bottom`}
      >
        {/* Top Row: Secondary Claw Fire (for 3/4 finger grip) + Backpack / Quick Weapon Toggle */}
        <div className={`pointer-events-auto flex items-center gap-2 ${leftHanded ? 'flex-row-reverse' : ''}`}>
          <button
            onPointerDown={(e) => startFire(e, clawFirePointerId, clawLastPos)}
            onPointerMove={(e) => moveFire(e, clawFirePointerId, clawLastPos)}
            onPointerUp={(e) => stopFire(e, clawFirePointerId)}
            onPointerCancel={(e) => stopFire(e, clawFirePointerId)}
            className={`w-13 h-13 sm:w-14 sm:h-14 rounded-full border-2 flex items-center justify-center transition-transform ${
              firingVisual
                ? 'bg-amber-400/95 text-[#0b0e14] border-yellow-100 scale-95 shadow-[0_0_16px_rgba(251,191,36,0.75)]'
                : 'bg-black/40 text-white border-white/55'
            }`}
            aria-label="Secondary Fire"
          >
            <Flame className="w-6 h-6" />
          </button>

          <button
            onClick={() => {
              if (onSelectSlot) {
                const nextSlot = (hud.activeSlot + 1) % Math.max(1, hud.inventory.length);
                onSelectSlot(nextSlot);
              }
            }}
            className="w-10 h-10 rounded-full bg-black/55 border border-white/45 text-white flex items-center justify-center active:scale-90"
            aria-label="Next Weapon"
            title={lang === 'ar' ? 'تبديل السلاح' : 'Switch Weapon'}
          >
            <Briefcase className="w-4 h-4" />
          </button>
        </div>

        {/* Auto-Sprint Lock Circle ("ركض تلقائي") */}
        <div className={`pointer-events-auto flex ${leftHanded ? 'justify-end' : 'justify-start'} ps-3`}>
          <button
            onClick={toggleManualSprintLock}
            className={`w-11 h-11 rounded-full border flex flex-col items-center justify-center transition-all active:scale-90 ${
              sprintLocked
                ? 'bg-amber-400 text-[#0b0e14] border-yellow-100 shadow-[0_0_12px_rgba(251,191,36,0.65)]'
                : 'bg-black/55 text-white border-white/45'
            }`}
            aria-label="Auto Run"
            title={lang === 'ar' ? 'ركض تلقائي' : 'Auto Run'}
          >
            {sprintLocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            <span className="text-[7px] font-black leading-none mt-0.5">
              {lang === 'ar' ? 'تلقائي' : 'RUN'}
            </span>
          </button>
        </div>

        {/* Bottom Row: Analog Joystick + Quick Medkit/Interact Circle */}
        <div className={`pointer-events-auto flex items-end gap-2 ${leftHanded ? 'flex-row-reverse' : ''}`}>
          <div
            ref={joyBaseRef}
            onPointerDown={handleJoyDown}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyUp}
            onPointerCancel={handleJoyUp}
            className={`relative w-[92px] h-[92px] sm:w-[104px] sm:h-[104px] rounded-full border-2 touch-none flex items-center justify-center transition-colors ${
              joyActive
                ? sprintLocked
                  ? 'bg-amber-500/20 border-amber-300/80 shadow-[0_0_18px_rgba(245,158,11,0.35)]'
                  : 'bg-sky-500/20 border-white/75 shadow-[0_0_16px_rgba(255,255,255,0.2)]'
                : 'bg-black/45 border-white/45'
            }`}
          >
            {/* Cardinal directional arrows matching pro HUD */}
            <ChevronUp className="absolute top-1 w-3 h-3 text-white/60 pointer-events-none" />
            <ChevronDown className="absolute bottom-1 w-3 h-3 text-white/60 pointer-events-none" />
            <ChevronLeft className="absolute left-1 w-3 h-3 text-white/60 pointer-events-none" />
            <ChevronRight className="absolute right-1 w-3 h-3 text-white/60 pointer-events-none" />

            {/* Analog Thumbstick Knob */}
            <div
              style={{ transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)` }}
              className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full border-2 flex items-center justify-center shadow-lg transition-colors ${
                sprintLocked
                  ? 'bg-amber-400 border-yellow-100'
                  : joyActive
                    ? 'bg-white/45 border-white'
                    : 'bg-black/45 border-white/70'
              }`}
            >
              <div className="w-3 h-3 rounded-full bg-white/85" />
            </div>
          </div>

          {/* Quick Heal / Medkit OR Active Interact Prompt */}
          {hasInteractPrompt ? (
            <button
              onClick={onMobileInteract}
              className="h-10 px-2.5 rounded-full bg-amber-400 text-[#0b0e14] border-2 border-yellow-100 font-black text-[10px] flex items-center gap-1 shadow-[0_0_14px_rgba(251,191,36,0.6)] active:scale-95"
            >
              <Hand className="w-3.5 h-3.5" />
              <span>{hud.inVehicle ? (lang === 'ar' ? 'خروج' : 'EXIT') : hud.revivePrompt ? (lang === 'ar' ? 'إحياء' : 'REV') : 'F'}</span>
            </button>
          ) : (
            <button
              onClick={handleQuickHeal}
              className="w-10 h-10 rounded-full bg-black/55 border border-white/45 text-white flex items-center justify-center active:scale-90"
              aria-label="Quick Heal"
              title={lang === 'ar' ? 'علاج سريع / تفاعل' : 'Quick Heal / Interact'}
            >
              <HeartPulse className="w-4 h-4 text-emerald-300" />
            </button>
          )}
        </div>
      </div>

      {/* RIGHT THUMB CLUSTER (or Left when leftHanded): 4 Build Circles + ADS + Drag-Aim Fire + Jump + Crouch + Prone + Reload */}
      <div
        className={`fixed bottom-2.5 ${
          leftHanded ? 'left-2.5 items-start' : 'right-2.5 items-end'
        } pointer-events-none flex flex-col gap-1.5 yos-safe-bottom`}
      >
        {/* Top Row: 4 Quick Circular Build Pieces (Wall, Floor, Ramp, Roof) + Edit */}
        {canBuild && (
          <div className="pointer-events-auto flex items-center gap-1.5">
            {hud.buildMode && (
              <button
                onClick={onToggleEdit}
                className={`w-9 h-9 rounded-full border text-[9px] font-black flex items-center justify-center active:scale-90 ${
                  hud.editMode
                    ? 'bg-amber-400 text-[#0b0e14] border-yellow-100'
                    : 'bg-black/60 text-amber-300 border-amber-400/55'
                }`}
                aria-label="Edit Build"
              >
                {lang === 'ar' ? 'عدل' : 'ED'}
              </button>
            )}
            {(
              [
                ['wall', Square, lang === 'ar' ? 'جدار' : 'Wall'],
                ['floor', Layers, lang === 'ar' ? 'أرض' : 'Floor'],
                ['ramp', TrendingUp, lang === 'ar' ? 'سلم' : 'Ramp'],
                ['roof', Home, lang === 'ar' ? 'سقف' : 'Roof'],
              ] as const
            ).map(([piece, Icon, label]) => {
              const selected = hud.buildMode && hud.selectedBuildPiece === piece;
              return (
                <button
                  key={piece}
                  onClick={() => handleQuickBuildPiece(piece)}
                  className={`w-10 h-10 rounded-full border flex items-center justify-center transition-transform active:scale-90 ${
                    selected
                      ? 'bg-sky-400 text-[#0b0e14] border-white shadow-[0_0_12px_rgba(56,189,248,0.65)] scale-105'
                      : 'bg-black/55 text-white border-white/45'
                  }`}
                  aria-label={label}
                  title={label}
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}
          </div>
        )}

        {/* Middle Combat Row: Primary Fire (with Drag-to-Aim) + ADS Scope + Jump */}
        <div className={`pointer-events-auto flex items-center gap-2 ${leftHanded ? 'flex-row-reverse' : ''}`}>
          {/* Primary Hold-to-Fire + Drag-to-Aim Pad */}
          <button
            onPointerDown={(e) => startFire(e, firePointerId, fireLastPos)}
            onPointerMove={(e) => moveFire(e, firePointerId, fireLastPos)}
            onPointerUp={(e) => stopFire(e, firePointerId)}
            onPointerCancel={(e) => stopFire(e, firePointerId)}
            className={`w-[62px] h-[62px] sm:w-[68px] sm:h-[68px] rounded-full border-2 flex items-center justify-center shadow-2xl transition-transform ${
              firingVisual
                ? 'bg-amber-400 text-[#0b0e14] border-yellow-100 scale-95 shadow-[0_0_24px_rgba(251,191,36,0.85)]'
                : 'bg-black/45 text-white border-white/65'
            }`}
            aria-label="Fire"
          >
            <Flame className="w-7 h-7 stroke-[2.2]" />
          </button>

          {/* ADS Scope + Jump Column */}
          <div className="flex flex-col items-center gap-1.5">
            <button
              onClick={onMobileAdsToggle}
              className={`w-11 h-11 rounded-full border flex items-center justify-center active:scale-90 ${
                adsActive
                  ? 'bg-sky-400 text-[#0b0e14] border-white shadow-[0_0_14px_rgba(56,189,248,0.7)]'
                  : 'bg-black/55 text-white border-white/50'
              }`}
              aria-label="Aim Down Sights"
            >
              <Crosshair className="w-5 h-5" />
            </button>
            <button
              onClick={onMobileJump}
              className="w-11 h-11 rounded-full bg-black/55 border border-white/55 text-white flex items-center justify-center active:scale-90"
              aria-label="Jump"
            >
              {hud.phase === 'bus' ? (
                <span className="text-[9px] font-black">{lang === 'ar' ? 'اقفز' : 'DROP'}</span>
              ) : (
                <ArrowUp className="w-5 h-5" />
              )}
            </button>
          </div>

          {/* Instant Gloo Wall / جدار جلو button */}
          {onDeployGlooWall && (hud.phase === 'active' || hud.phase === 'waiting') && !hud.inVehicle && (
            <button
              onClick={onDeployGlooWall}
              disabled={(hud.glooWalls ?? 0) <= 0 || (hud.glooCooldown ?? 0) > 0}
              className={`relative w-12 h-12 rounded-full border-2 flex flex-col items-center justify-center transition-transform active:scale-90 ${
                (hud.glooWalls ?? 0) > 0
                  ? 'bg-sky-500/85 border-cyan-100 text-white shadow-[0_0_18px_rgba(56,189,248,0.75)]'
                  : 'bg-black/55 border-white/30 text-white/40 opacity-60'
              }`}
              aria-label={lang === 'ar' ? 'جدار جلو' : 'Gloo Wall'}
              title={lang === 'ar' ? 'جدار جلو' : 'Gloo Wall'}
            >
              <Shield className="w-5 h-5 stroke-[2.4]" />
              <span className="font-num text-[9px] font-black leading-none -mt-0.5">{hud.glooWalls ?? 0}</span>
            </button>
          )}
        </div>

        {/* Bottom Ergonomic Stance & Reload Row: Reload/Rotate + Crouch/Slide + Prone */}
        <div className={`pointer-events-auto flex items-center gap-1.5 ${leftHanded ? 'flex-row-reverse' : ''}`}>
          {/* Reload / Rotate Build */}
          <button
            onClick={onMobileReload}
            className="w-10 h-10 rounded-full bg-black/55 border border-white/45 text-white flex items-center justify-center active:scale-90"
            aria-label="Reload"
          >
            {hud.isReloading ? (
              <span className="font-num text-[9px] font-black text-amber-300">
                {Math.round(hud.reloadProgress * 100)}%
              </span>
            ) : (
              <RotateCw className="w-4 h-4" />
            )}
          </button>

          {/* Crouch / Slide */}
          <button
            onClick={onMobileCrouch}
            className={`w-10 h-10 rounded-full border flex items-center justify-center active:scale-90 ${
              hud.stance === 'crouch' || hud.stance === 'slide'
                ? 'bg-emerald-400 text-[#0b0e14] border-emerald-100 shadow'
                : 'bg-black/55 text-white border-white/45'
            }`}
            aria-label="Crouch"
          >
            {hud.stance === 'crouch' || hud.stance === 'slide' ? (
              <Shield className="w-4 h-4" />
            ) : (
              <ArrowDown className="w-4 h-4" />
            )}
          </button>

          {/* Prone */}
          <button
            onClick={onMobileProne ?? onMobileCrouch}
            className={`w-10 h-10 rounded-full border flex items-center justify-center active:scale-90 ${
              hud.stance === 'prone'
                ? 'bg-amber-400 text-[#0b0e14] border-yellow-100 shadow'
                : 'bg-black/55 text-white border-white/45'
            }`}
            aria-label="Prone"
            title={lang === 'ar' ? 'انبطاح' : 'Prone'}
          >
            <span className="text-[8px] font-black leading-none">{lang === 'ar' ? 'انبطاح' : 'PRN'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
