import React, { useEffect, useState } from 'react';
import {
  Car,
  CheckCircle2,
  Clock,
  CloudRain,
  Crosshair,
  Crown,
  Delete,
  Eye,
  Fuel,
  Gamepad2,
  Heart,
  HelpCircle,
  KeyRound,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Plus,
  Settings,
  Shield,
  Skull,
  Smile,
  Sparkles,
  Star,
  Sun,
  Sunset,
  Target,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { ISLAND_POIS, RARITY_COLORS, WEAPON_MAP } from '../game/data';
import { getBakedMinimapDataUrl } from '../game/threeUtils';
import { ProMobileControls } from './ProMobileControls';
import { t } from '../game/i18n';
import {
  BuildMaterial,
  BuildPieceType,
  DevPanelConfig,
  GameModeId,
  HudSnapshot,
  Language,
  MatchResultSummary,
} from '../game/types';

interface MatchHudProps {
  hud: HudSnapshot;
  lang: Language;
  playerName?: string;
  leftHanded: boolean;
  showHint: boolean;
  summary: MatchResultSummary | null;
  muted?: boolean;
  onToggleMute?: () => void;
  onDrop: () => void;
  onSkipWaiting?: () => void;
  onPause: () => void;
  onResume: () => void;
  onLeave: () => void;
  onPlayAgain: () => void;
  onSpectate: () => void;
  onCycleSpectate?: (dir: 1 | -1) => void;
  onSelectSlot: (slot: number) => void;
  onSelectBuildPiece: (p: BuildPieceType) => void;
  onSelectBuildMat: (m: BuildMaterial) => void;
  onToggleBuild: () => void;
  onToggleEdit: () => void;
  onRepairBuild?: () => void;
  onResetEdit?: () => void;
  onDeployGlooWall?: () => void;
  onFinishTraining: () => void;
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
  onMobileAdsToggle?: () => boolean | void;
  onMobilePing?: () => void;
  onMobileEmote?: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onSubmitTrainingCode: (code: string) => void;
  onCloseTrainingTerminal: () => void;
  devConfig?: DevPanelConfig;
}

const getHudMapSpan = (modeId: string): number => {
  if (modeId === 'classic' || modeId === 'squad') return 1140;
  if (modeId === 'solo' || modeId === 'duo' || modeId === 'trio' || modeId === 'zero_build') return 740;
  if (modeId === 'training' || modeId === 'box_fights' || modeId === 'duel_2v2') return 320;
  if (modeId === 'gun_game') return 360;
  if (modeId === 'cyber_wars') return 420;
  if (modeId === 'headshot_only') return 380;
  if (modeId === 'one_shot') return 480;
  if (modeId === 'sniper_battle') return 840;
  if (modeId === 'blitz_royale') return 560;
  if (modeId === 'chrono_tactical') return 540;
  return 620;
};

const mapWorldPt = (x: number, z: number, size: number, span = 1140) => {
  const scale = size / span;
  return {
    cx: size / 2 + x * scale,
    cy: size / 2 + z * scale,
  };
};

const MAP_GRID_COLS = ['B', 'C', 'D', 'E', 'F', 'G', 'H'];
const MAP_GRID_ROWS = ['J', 'K', 'L', 'M', 'N', 'O', 'P'];

const StaticMapTerrain = React.memo(
  ({
    size,
    full,
    lang,
    span,
    modeId,
  }: {
    size: number;
    full: boolean;
    lang: Language;
    span: number;
    modeId: GameModeId;
  }) => {
    const isMega = span >= 1000;
    const bakedUrl = React.useMemo(() => getBakedMinimapDataUrl(modeId, span), [modeId, span]);
    const megaCityPt = mapWorldPt(198, -32, size, span);
    const auroraPt = mapWorldPt(32, -228, size, span);
    const solarisPt = mapWorldPt(98, 212, size, span);
    const emeraldPt = mapWorldPt(0, -395, size, span);
    const ironvalePt = mapWorldPt(-405, 16, size, span);
    const titanPt = mapWorldPt(235, 345, size, span);
    const bridgeStart = mapWorldPt(-118, 94, size, span);
    const bridgeEnd = mapWorldPt(-182, 146, size, span);
    const coralBrStart = mapWorldPt(292, 198, size, span);
    const coralBrEnd = mapWorldPt(355, 232, size, span);
    const peakPt = mapWorldPt(0, 0, size, span);
    const ringRadiusPx = (154 / span) * size;
    const outerRingRadiusPx = (335 / span) * size;

    return (
      <>
        {bakedUrl ? (
          <image href={bakedUrl} x={0} y={0} width={size} height={size} preserveAspectRatio="none" />
        ) : (
          <rect x={0} y={0} width={size} height={size} fill="#0a5380" />
        )}

        {/* Bermuda-inspired crisp white-concrete highways & connecting island bridges */}
        {isMega && (
          <>
            <circle
              cx={size / 2}
              cy={size / 2}
              r={ringRadiusPx}
              fill="none"
              stroke="#eef2f6"
              strokeWidth={full ? 2.8 : 1.4}
              strokeOpacity={0.86}
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={outerRingRadiusPx}
              fill="none"
              stroke="#eef2f6"
              strokeWidth={full ? 3.2 : 1.5}
              strokeOpacity={0.8}
            />
            {/* Radial expressways connecting Peak & outer landmarks */}
            <g stroke="#e8edf2" strokeWidth={full ? 2.4 : 1.2} strokeOpacity={0.82} strokeLinecap="round">
              <line x1={peakPt.cx} y1={peakPt.cy} x2={megaCityPt.cx} y2={megaCityPt.cy} />
              <line x1={auroraPt.cx} y1={auroraPt.cy} x2={emeraldPt.cx} y2={emeraldPt.cy} />
              <line x1={peakPt.cx} y1={peakPt.cy} x2={ironvalePt.cx} y2={ironvalePt.cy} />
              <line x1={solarisPt.cx} y1={solarisPt.cy} x2={titanPt.cx} y2={titanPt.cy} />
              <line x1={peakPt.cx} y1={peakPt.cy} x2={solarisPt.cx} y2={solarisPt.cy} />
            </g>
            {/* Iconic white coastal bridges linking Royal Island & Coral Isles */}
            <line
              x1={bridgeStart.cx}
              y1={bridgeStart.cy}
              x2={bridgeEnd.cx}
              y2={bridgeEnd.cy}
              stroke="#475569"
              strokeWidth={full ? 6.0 : 3.2}
              strokeLinecap="round"
            />
            <line
              x1={bridgeStart.cx}
              y1={bridgeStart.cy}
              x2={bridgeEnd.cx}
              y2={bridgeEnd.cy}
              stroke="#fef08a"
              strokeWidth={full ? 3.4 : 1.8}
              strokeLinecap="round"
            />
            <line
              x1={coralBrStart.cx}
              y1={coralBrStart.cy}
              x2={coralBrEnd.cx}
              y2={coralBrEnd.cy}
              stroke="#334155"
              strokeWidth={full ? 6.0 : 3.2}
              strokeLinecap="round"
            />
            <line
              x1={coralBrStart.cx}
              y1={coralBrStart.cy}
              x2={coralBrEnd.cx}
              y2={coralBrEnd.cy}
              stroke="#ffffff"
              strokeWidth={full ? 3.4 : 1.8}
              strokeLinecap="round"
            />
          </>
        )}

        {/* Tactical Grid Overlay (B-H / J-P) on Full Map */}
        {full && (
          <g pointerEvents="none">
            {MAP_GRID_COLS.map((letter, idx) => {
              const x = ((idx + 1) / (MAP_GRID_COLS.length + 1)) * size;
              return (
                <g key={letter}>
                  <line x1={x} y1={0} x2={x} y2={size} stroke="rgba(255,255,255,0.16)" strokeWidth={1} />
                  <text
                    x={x}
                    y={13}
                    textAnchor="middle"
                    fill="rgba(255,255,255,0.72)"
                    fontSize={9}
                    fontWeight="800"
                    stroke="rgba(5,20,38,0.65)"
                    strokeWidth={2}
                    paintOrder="stroke"
                  >
                    {letter}
                  </text>
                </g>
              );
            })}
            {MAP_GRID_ROWS.map((letter, idx) => {
              const y = ((idx + 1) / (MAP_GRID_ROWS.length + 1)) * size;
              return (
                <g key={letter}>
                  <line x1={0} y1={y} x2={size} y2={y} stroke="rgba(255,255,255,0.16)" strokeWidth={1} />
                  <text
                    x={10}
                    y={y + 3}
                    textAnchor="middle"
                    fill="rgba(255,255,255,0.72)"
                    fontSize={9}
                    fontWeight="800"
                    stroke="rgba(5,20,38,0.65)"
                    strokeWidth={2}
                    paintOrder="stroke"
                  >
                    {letter}
                  </text>
                </g>
              );
            })}
          </g>
        )}

        {full &&
          isMega &&
          ISLAND_POIS.map((poi) => {
            const p = mapWorldPt(poi.x, poi.z, size, span);
            const isPeak = poi.name.en === 'PEAK';
            return (
              <text
                key={poi.name.en}
                x={p.cx}
                y={p.cy}
                textAnchor="middle"
                fill={isPeak ? '#fef08a' : '#ffffff'}
                stroke="#071a2b"
                strokeWidth={isPeak ? 3.5 : 2.8}
                paintOrder="stroke"
                fontSize={isPeak ? 11 : 8.5}
                fontWeight="900"
              >
                {poi.name[lang]}
              </text>
            );
          })}
      </>
    );
  },
);

export const MatchHud: React.FC<MatchHudProps> = ({
  hud,
  lang,
  playerName = 'YOU',
  leftHanded,
  showHint,
  summary,
  muted = false,
  onToggleMute,
  onDrop,
  onSkipWaiting,
  onPause,
  onResume,
  onLeave,
  onPlayAgain,
  onSpectate,
  onCycleSpectate,
  onSelectSlot,
  onSelectBuildPiece,
  onSelectBuildMat,
  onToggleBuild,
  onToggleEdit,
  onRepairBuild,
  onResetEdit,
  onDeployGlooWall,
  onFinishTraining,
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
  onMobilePing,
  onMobileEmote,
  isFullscreen = false,
  onToggleFullscreen,
  onSubmitTrainingCode,
  onCloseTrainingTerminal,
  devConfig,
}) => {
  const [mapOpen, setMapOpen] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [showCodeHints, setShowCodeHints] = useState(false);
  const [adsActive, setAdsActive] = useState(false);
  const [sprintLocked, setSprintLocked] = useState(false);
  const [hideChampBanner, setHideChampBanner] = useState(false);
  useEffect(() => {
    if (!hud.tournamentWinnerName) setHideChampBanner(false);
  }, [hud.tournamentWinnerName]);
  const [touchMode, setTouchMode] = useState<'auto' | 'on' | 'off'>('auto');
  const [isSmallOrTouch, setIsSmallOrTouch] = useState(() =>
    typeof window !== 'undefined'
      ? window.innerWidth < 1024 || navigator.maxTouchPoints > 0
      : false,
  );

  useEffect(() => {
    const check = () => {
      setIsSmallOrTouch(window.innerWidth < 1024 || navigator.maxTouchPoints > 0);
    };
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const showTouchControls = touchMode === 'on' || (touchMode === 'auto' && isSmallOrTouch);
  const isCompactPhone = typeof window !== 'undefined' && window.innerWidth < 768;

  useEffect(() => {
    if (!hud.codeTerminalOpen) {
      setCodeInput('');
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        setCodeInput((prev) => (prev.length < 6 ? prev + e.key : prev));
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        setCodeInput((prev) => prev.slice(0, -1));
      } else if (e.key === 'Enter' && codeInput.length === 6) {
        e.preventDefault();
        onSubmitTrainingCode(codeInput);
        setCodeInput('');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.codeTerminalOpen, codeInput, onSubmitTrainingCode]);

  const hudMapSpan = getHudMapSpan(hud.modeId);
  const worldToMap = (x: number, z: number, size: number) => mapWorldPt(x, z, size, hudMapSpan);

  const renderMapSvg = (size: number, full = false) => {
    const playerPt = worldToMap(hud.playerX, hud.playerZ, size);
    const stormCenter = worldToMap(hud.stormCenterX, hud.stormCenterZ, size);
    const stormR = (hud.stormRadius / hudMapSpan) * size;
    const nextR = (hud.nextStormRadius / hudMapSpan) * size;

    return (
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="bg-[#0a5380] rounded-xl block">
        <StaticMapTerrain size={size} full={full} lang={lang} span={hudMapSpan} modeId={hud.modeId} />

        {/* Storm Circle */}
        {hud.modeId !== 'training' &&
          hud.modeId !== 'creative' &&
          hud.modeId !== 'tdm' &&
          hud.modeId !== 'sniper_arena' &&
          hud.modeId !== 'gun_game' && (
          <>
            <circle
              cx={stormCenter.cx}
              cy={stormCenter.cy}
              r={stormR}
              fill="none"
              stroke="#fb923c"
              strokeWidth={2.5}
            />
            <circle
              cx={stormCenter.cx}
              cy={stormCenter.cy}
              r={nextR}
              fill="none"
              stroke="#f8fafc"
              strokeDasharray="4 4"
              strokeWidth={1.5}
            />
          </>
        )}

        {/* Entities */}
        {hud.minimapEntities.map((e, i) => {
          const p = worldToMap(e.x, e.z, size);
          if (e.type === 'player') {
            return <circle key={i} cx={p.cx} cy={p.cy} r={full ? 6 : 4} fill="#fbbf24" stroke="#0b0e14" strokeWidth={1.5} />;
          }
          if (e.type === 'teammate') {
            return <circle key={i} cx={p.cx} cy={p.cy} r={3.5} fill="#38bdf8" />;
          }
          if (e.type === 'enemy') {
            return <circle key={i} cx={p.cx} cy={p.cy} r={3} fill="#ef4444" />;
          }
          if (e.type === 'chest') {
            return <rect key={i} x={p.cx - 2.5} y={p.cy - 2.5} width={5} height={5} fill="#fbbf24" />;
          }
          if (e.type === 'airdrop') {
            return (
              <polygon
                key={i}
                points={`${p.cx},${p.cy - 5} ${p.cx + 5},${p.cy} ${p.cx},${p.cy + 5} ${p.cx - 5},${p.cy}`}
                fill="#facc15"
                stroke="#0284c7"
                strokeWidth={1.2}
              />
            );
          }
          if (e.type === 'reboot') {
            return (
              <circle
                key={i}
                cx={p.cx}
                cy={p.cy}
                r={full ? 5.5 : 4}
                fill="#38bdf8"
                stroke="#e0f2fe"
                strokeWidth={1.5}
              />
            );
          }
          if (e.type === 'token') {
            return (
              <circle
                key={i}
                cx={p.cx}
                cy={p.cy}
                r={full ? 3.3 : 2.2}
                fill="#facc15"
                stroke="#78350f"
                strokeWidth={0.9}
              />
            );
          }
          if (e.type === 'vehicle') {
            return (
              <polygon
                key={i}
                points={`${p.cx},${p.cy - 4} ${p.cx + 4},${p.cy} ${p.cx},${p.cy + 4} ${p.cx - 4},${p.cy}`}
                fill="#38bdf8"
                stroke="#0b0e14"
                strokeWidth={0.8}
              />
            );
          }
          if (e.type === 'terminal') {
            return (
              <rect
                key={i}
                x={p.cx - 4}
                y={p.cy - 4}
                width={8}
                height={8}
                rx={2}
                fill="#ec4899"
                stroke="#ffffff"
                strokeWidth={1.2}
              />
            );
          }
          return <circle key={i} cx={p.cx} cy={p.cy} r={4.5} fill="#f59e0b" stroke="#fff" strokeWidth={1} />;
        })}
        {/* Player marker always on top */}
        <circle cx={playerPt.cx} cy={playerPt.cy} r={full ? 6 : 4} fill="#fbbf24" stroke="#0b0e14" strokeWidth={1.5} />
      </svg>
    );
  };

  const weatherLabel =
    hud.weatherPreset === 'overcast_rain'
      ? t(lang, 'weatherRain')
      : hud.weatherPreset === 'thunderstorm'
        ? lang === 'ar' ? 'عاصفة رعدية' : 'Thunderstorm'
        : hud.weatherPreset === 'sandstorm'
          ? lang === 'ar' ? 'عاصفة رملية' : 'Sandstorm'
          : hud.weatherPreset === 'snow'
            ? lang === 'ar' ? 'ثلوج الصقيع' : 'Snowfall'
            : hud.weatherPreset === 'reality_collapse'
              ? lang === 'ar' ? 'انهيار الواقع' : 'Reality Collapse'
              : hud.weatherPreset === 'dusk'
                ? t(lang, 'weatherDusk')
                : hud.weatherPreset === 'night'
                  ? t(lang, 'weatherNight')
                  : t(lang, 'weatherGolden');

  const stanceLabel =
    hud.stance === 'crouch'
      ? t(lang, 'stanceCrouch')
      : hud.stance === 'prone'
        ? t(lang, 'stanceProne')
        : hud.stance === 'slide'
          ? t(lang, 'stanceSlide')
          : hud.stance === 'swim'
            ? t(lang, 'stanceSwim')
            : t(lang, 'stanceStand');

  const isTraining = hud.modeId === 'training';
  const trainingAcc =
    hud.trainingShots > 0 ? Math.round((hud.trainingHits / hud.trainingShots) * 100) : 0;

  // Live compass heading: yaw = 0 faces North (-Z = 0°), yaw = -PI/2 faces East (+X = 90°)
  const headingDeg = Math.round((((-hud.playerYaw * 180) / Math.PI) % 360 + 360) % 360) % 360;
  const compassDirs = [
    { deg: 0, en: 'N', ar: 'ش' },
    { deg: 45, en: 'NE', ar: 'ش.ق' },
    { deg: 90, en: 'E', ar: 'ق' },
    { deg: 135, en: 'SE', ar: 'ج.ق' },
    { deg: 180, en: 'S', ar: 'ج' },
    { deg: 225, en: 'SW', ar: 'ج.غ' },
    { deg: 270, en: 'W', ar: 'غ' },
    { deg: 315, en: 'NW', ar: 'ش.غ' },
  ];
  const cardinalLabel =
    compassDirs[Math.round(headingDeg / 45) % 8][lang];
  const distToStormCenter = Math.round(
    Math.hypot(hud.playerX - hud.stormCenterX, hud.playerZ - hud.stormCenterZ),
  );
  const safeZoneDist = Math.max(0, distToStormCenter - Math.round(hud.nextStormRadius));

  return (
    <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
      {/* Storm Vignette */}
      {hud.inStorm && (
        <div className="absolute inset-0 border-[10px] border-purple-500/60 bg-purple-900/15" />
      )}

      {/* Underwater Camera Tint, Depth & Oxygen Indicator */}
      {(hud.isUnderwater || (hud.stance === 'swim' && (hud.oxygen ?? 100) < 99)) && (
        <>
          {hud.isUnderwater && (
            <div className="absolute inset-0 bg-cyan-950/38 border-[10px] border-cyan-500/35 pointer-events-none" />
          )}
          <div className="fixed top-24 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-xl bg-slate-950/80 border border-cyan-400/50 text-cyan-100 flex items-center gap-3 text-xs font-bold shadow-lg">
            <span>{lang === 'ar' ? `تحت الماء ${hud.waterDepth ?? 0}م` : `Underwater ${hud.waterDepth ?? 0}m`}</span>
            <div className="w-24 h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${(hud.oxygen ?? 100) < 30 ? 'bg-rose-500' : 'bg-cyan-400'}`}
                style={{ width: `${Math.max(0, Math.min(100, hud.oxygen ?? 100))}%` }}
              />
            </div>
            <span className="font-num w-9 text-right">{hud.oxygen ?? 100}%</span>
          </div>
        </>
      )}

      {/* Secret Red Dev Panel: ESP / Skeleton / Tracers / Corner Boxes / Shield / Loot */}
      {hud.devAllowedInCurrentMode && devConfig && hud.espEntities.length > 0 && (
        <div className="fixed inset-0 pointer-events-none">
          {/* Snapline Tracers SVG Overlay */}
          {devConfig.espEnabled && devConfig.espTracers && (
            <svg className="fixed inset-0 w-full h-full">
              {hud.espEntities.map((ent) => {
                if (ent.kind === 'loot' || ent.isTeammate) return null;
                const strokeCol = ent.isTarget ? devConfig.targetColor : devConfig.botColor;
                const originX = typeof window !== 'undefined' ? window.innerWidth / 2 : 640;
                const originY = typeof window !== 'undefined' ? window.innerHeight - 16 : 700;
                return (
                  <line
                    key={`tr_${ent.id}`}
                    x1={originX}
                    y1={originY}
                    x2={ent.x + ent.w / 2}
                    y2={ent.y + ent.h}
                    stroke={strokeCol}
                    strokeWidth={ent.isTarget ? 1.8 : 1.1}
                    strokeOpacity={ent.isTarget ? 0.92 : 0.55}
                    strokeDasharray={ent.isTarget ? undefined : '4 3'}
                  />
                );
              })}
            </svg>
          )}

          {/* Skeleton SVG Overlay */}
          {devConfig.espEnabled && devConfig.espSkeleton && (
            <svg className="fixed inset-0 w-full h-full">
              {hud.espEntities.map((ent) => {
                if (ent.kind !== 'bot' || !ent.skeletonPoints || ent.skeletonPoints.length < 7) return null;
                const [head, neck, pelvis, lHand, rHand, lFoot, rFoot] = ent.skeletonPoints;
                const strokeCol = ent.isTarget ? devConfig.targetColor : devConfig.botColor;
                const links: Array<[typeof head, typeof head]> = [
                  [head, neck],
                  [neck, pelvis],
                  [neck, lHand],
                  [neck, rHand],
                  [pelvis, lFoot],
                  [pelvis, rFoot],
                ];
                return (
                  <g key={`skel_${ent.id}`}>
                    <circle cx={head.x} cy={head.y} r={3.5} fill="none" stroke={strokeCol} strokeWidth={1.6} />
                    {links.map(([a, b], idx) => (
                      <line
                        key={idx}
                        x1={a.x}
                        y1={a.y}
                        x2={b.x}
                        y2={b.y}
                        stroke={strokeCol}
                        strokeWidth={1.6}
                        strokeOpacity={0.9}
                      />
                    ))}
                  </g>
                );
              })}
            </svg>
          )}

          {/* Boxes, Corner Brackets, Names, Distance, Health, Shield & Loot Info */}
          {hud.espEntities.map((ent) => {
            if (ent.kind === 'loot') {
              if (!devConfig.lootEsp) return null;
              return (
                <div
                  key={`esp_${ent.id}`}
                  style={{ left: `${ent.x + ent.w / 2}px`, top: `${ent.y}px` }}
                  className="fixed -translate-x-1/2 -translate-y-full pointer-events-none flex flex-col items-center"
                >
                  <div
                    style={{ borderColor: devConfig.lootColor, color: devConfig.lootColor }}
                    className="px-2 py-0.5 rounded bg-black/75 border text-[10px] font-black whitespace-nowrap shadow"
                  >
                    {ent.name} {devConfig.espDistance ? `(${ent.dist}m)` : ''}
                  </div>
                  {devConfig.itemInfo && ent.itemInfo && (
                    <div className="mt-0.5 px-1.5 py-0.5 rounded bg-black/70 text-[9px] text-white/90 whitespace-nowrap">
                      {ent.itemInfo}
                    </div>
                  )}
                </div>
              );
            }

            if (!devConfig.espEnabled) return null;
            const col = ent.isTarget ? devConfig.targetColor : devConfig.botColor;
            const hpPct = Math.max(0, Math.min(100, (ent.hp / Math.max(1, ent.maxHp)) * 100));
            const shPct = Math.max(0, Math.min(100, ent.shield));
            const cornerLen = Math.max(6, Math.min(14, Math.round(Math.min(ent.w, ent.h) * 0.28)));
            return (
              <div
                key={`esp_${ent.id}`}
                style={{ left: `${ent.x}px`, top: `${ent.y}px`, width: `${ent.w}px`, height: `${ent.h}px` }}
                className="fixed pointer-events-none"
              >
                {devConfig.espBoxes &&
                  (devConfig.espBoxStyle === 'corners' ? (
                    <>
                      <span style={{ borderColor: col, width: cornerLen, height: cornerLen }} className="absolute top-0 left-0 border-t-2 border-l-2" />
                      <span style={{ borderColor: col, width: cornerLen, height: cornerLen }} className="absolute top-0 right-0 border-t-2 border-r-2" />
                      <span style={{ borderColor: col, width: cornerLen, height: cornerLen }} className="absolute bottom-0 left-0 border-b-2 border-l-2" />
                      <span style={{ borderColor: col, width: cornerLen, height: cornerLen }} className="absolute bottom-0 right-0 border-b-2 border-r-2" />
                    </>
                  ) : (
                    <div
                      style={{ borderColor: col }}
                      className="w-full h-full border-2 rounded-sm shadow-[0_0_8px_rgba(0,0,0,0.65)]"
                    />
                  ))}
                {(devConfig.espNames || devConfig.espDistance) && (
                  <div
                    style={{ color: col }}
                    className="absolute -top-5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-black whitespace-nowrap flex items-center gap-1"
                  >
                    {ent.isTarget && <span className="inline-block w-1.5 h-1.5 rounded-full bg-yellow-300" />}
                    <span>
                      {devConfig.espNames ? ent.name : ''}
                      {devConfig.espNames && devConfig.espDistance ? ' · ' : ''}
                      {devConfig.espDistance ? `${ent.dist}m` : ''}
                    </span>
                  </div>
                )}
                {devConfig.espHealth && (
                  <div className="absolute -left-2 top-0 bottom-0 w-1.5 bg-black/75 rounded-full overflow-hidden flex flex-col justify-end">
                    <div
                      style={{ height: `${hpPct}%` }}
                      className={hpPct > 50 ? 'bg-emerald-400' : hpPct > 25 ? 'bg-amber-400' : 'bg-rose-500'}
                    />
                  </div>
                )}
                {devConfig.espShield && shPct > 0 && (
                  <div className="absolute -left-4 top-0 bottom-0 w-1 bg-black/75 rounded-full overflow-hidden flex flex-col justify-end">
                    <div style={{ height: `${shPct}%` }} className="bg-cyan-400" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Aim Assist FOV Circle & Locked Indicator */}
      {hud.phase === 'active' && hud.aimbotShowFov && (
        <div
          className="fixed -translate-x-1/2 -translate-y-1/2 rounded-full border border-red-400/55 pointer-events-none"
          style={{
            left: `${hud.crosshairX}px`,
            top: `${hud.crosshairY}px`,
            width: `${hud.aimbotFovPx * 2}px`,
            height: `${hud.aimbotFovPx * 2}px`,
          }}
        >
          {hud.aimbotLockedName && (
            <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-red-600/85 text-[10px] font-black text-white whitespace-nowrap">
              LOCK: {hud.aimbotLockedName}
            </div>
          )}
        </div>
      )}

      {/* Visible Free-Cursor Reticle (Free Fire crisp split-ring combat crosshair) */}
      {(hud.phase === 'active' || hud.phase === 'waiting') && (
        <div
          className="fixed w-9 h-9 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex items-center justify-center"
          style={{ left: `${hud.crosshairX}px`, top: `${hud.crosshairY}px` }}
        >
          <svg
            viewBox="0 0 36 36"
            className={`w-full h-full transition-transform duration-100 ${
              hud.aimingTarget ? 'scale-110' : 'scale-100'
            }`}
            fill="none"
          >
            {/* Left & Right split arcs matching Free Fire shotgun/combat reticle */}
            <path
              d="M11.5 6.5 A13 13 0 0 0 11.5 29.5"
              stroke={hud.aimingTarget ? '#ef4444' : hud.buildMode ? '#67e8f9' : 'rgba(255,255,255,0.88)'}
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <path
              d="M24.5 6.5 A13 13 0 0 1 24.5 29.5"
              stroke={hud.aimingTarget ? '#ef4444' : hud.buildMode ? '#67e8f9' : 'rgba(255,255,255,0.88)'}
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <circle
              cx="18"
              cy="18"
              r={hud.aimingTarget ? '2.2' : '1.8'}
              fill={hud.aimingTarget ? '#ef4444' : hud.buildMode ? '#67e8f9' : '#ffffff'}
            />
          </svg>
        </div>
      )}

      {/* Floating Damage & XP Numbers */}
      {hud.hitNumbers.map((hn) => (
        <div
          key={hn.id}
          className={`fixed font-num font-black animate-hit-num pointer-events-none ${
            hn.xp
              ? 'text-yellow-300 text-xl drop-shadow-[0_2px_6px_rgba(250,204,21,0.55)] -translate-x-1/2'
              : hn.headshot
                ? 'text-yellow-300 text-2xl'
                : hn.label
                  ? 'text-rose-300 text-xs sm:text-sm -translate-x-1/2 drop-shadow'
                  : hn.shield
                    ? 'text-cyan-300 text-xl'
                    : 'text-white text-lg'
          }`}
          style={{ left: `${hn.screenX}px`, top: `${hn.screenY - 22}px` }}
        >
          {hn.label ?? `${hn.damage}${hn.headshot ? '!' : ''}`}
        </div>
      ))}

      {/* Top Row Status */}
      {showTouchControls ? (
        <div className="flex items-start justify-between px-2 pt-1.5 sm:px-3 sm:pt-2.5 gap-1.5 yos-safe-top">
          {/* Top-Left (or Right in leftHanded): Compact Numbered Squad Bars */}
          <div className={`pointer-events-auto flex flex-col gap-1 ${leftHanded ? 'order-3 items-end' : 'order-1 items-start'}`}>
            {[
              {
                num: 1,
                name: playerName,
                hp: Math.max(0, Math.min(100, Math.round((hud.hp / Math.max(1, hud.maxHp)) * 100))),
                color: '#0ea5e9',
                alive: hud.hp > 0,
                downed: false,
                role: undefined as 'revive' | 'assault' | undefined,
                tokens: hud.ffTokens ?? 0,
              },
              ...hud.teammates.slice(0, 4).map((tm, idx) => ({
                num: idx + 2,
                name: tm.name,
                hp: Math.max(0, Math.min(100, Math.round(tm.hp))),
                color: tm.role === 'revive' ? '#10b981' : tm.role === 'assault' ? '#ef4444' : idx === 0 ? '#eab308' : idx === 1 ? '#a855f7' : '#22c55e',
                alive: tm.alive,
                downed: tm.downed,
                role: tm.role,
                tokens: tm.tokens ?? 0,
              })),
            ].map((member) => (
              <div key={member.num} className="flex items-center gap-1 bg-[#090d16]/72 rounded px-1 py-0.5 border border-white/10">
                <span
                  className="w-4 h-4 rounded-[3px] flex items-center justify-center text-[9px] font-num font-black text-white shrink-0"
                  style={{ backgroundColor: member.color }}
                >
                  {member.num}
                </span>
                <div className="w-[74px] sm:w-[96px] leading-none">
                  <div
                    className={`flex items-center justify-between gap-1 text-[8.5px] sm:text-[9.5px] font-extrabold mb-0.5 ${
                      member.downed ? 'text-amber-300' : member.alive ? 'text-white' : 'text-white/40 line-through'
                    }`}
                  >
                    <span className="truncate">{member.name}</span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {(hud.reviveTokenCost ?? 0) > 0 && (
                        <span
                          className={`text-[7px] font-num font-black px-0.5 rounded ${
                            member.tokens >= (hud.reviveTokenCost ?? 400)
                              ? 'bg-emerald-500/25 text-emerald-200'
                              : 'bg-amber-500/20 text-amber-200'
                          }`}
                        >
                          {member.tokens}
                        </span>
                      )}
                      {member.role && (
                        <span
                          className={`text-[7px] font-black px-0.5 rounded ${
                            member.role === 'revive' ? 'bg-emerald-500/30 text-emerald-200' : 'bg-rose-500/30 text-rose-200'
                          }`}
                        >
                          {member.role === 'revive' ? (lang === 'ar' ? 'رفايف' : 'REV') : (lang === 'ar' ? 'هجوم' : 'ATK')}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="w-full h-1 bg-slate-700/80 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all ${member.downed ? 'bg-amber-400' : 'bg-[#76d338]'}`}
                      style={{ width: `${member.alive ? member.hp : 0}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
            <div className="px-1.5 py-0.5 rounded bg-black/40 border border-white/10 text-[8.5px] font-bold text-slate-200 flex items-center gap-1 max-w-[104px]">
              <MapIcon className="w-2.5 h-2.5 text-sky-400 shrink-0" />
              <span className="truncate">{hud.zoneName[lang]}</span>
            </div>
          </div>

          {/* Top-Center: Slim Transparent Compass Ribbon + Micro Status */}
          <div className="order-2 flex flex-col items-center gap-1">
            {hud.phase === 'active' && (
              <div className="relative w-40 sm:w-72 h-5 sm:h-6 rounded-md bg-[#090d16]/68 border border-white/12 overflow-hidden flex items-center justify-center">
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-0 h-0 border-x-[3.5px] border-x-transparent border-t-[4.5px] border-t-amber-300" />
                <div className="relative w-full h-full">
                  {compassDirs.map((mark) => {
                    let diff = mark.deg - headingDeg;
                    if (diff > 180) diff -= 360;
                    if (diff < -180) diff += 360;
                    if (Math.abs(diff) > 78) return null;
                    const pct = 50 + (diff / 78) * 48;
                    const isMajor = mark.deg % 90 === 0;
                    return (
                      <div
                        key={mark.en}
                        style={{ left: `${pct}%` }}
                        className="absolute top-0.5 -translate-x-1/2 flex flex-col items-center leading-none"
                      >
                        <span
                          className={`text-[9px] sm:text-[10px] font-black ${
                            mark.deg === 0
                              ? 'text-amber-300'
                              : isMajor
                                ? 'text-white'
                                : 'text-slate-300/85'
                          }`}
                        >
                          {lang === 'ar' ? mark.ar : mark.en}
                        </span>
                        <span className="text-[7px] font-num text-slate-300/80">{mark.deg}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {(hud.modeId === 'tdm' || hud.modeId === 'sniper_arena' || hud.modeId === 'gun_game') && (
              <div className="flex items-center gap-2.5 px-3 py-0.5 rounded-lg bg-[#0d1118]/85 border border-white/15 font-num font-black text-xs sm:text-sm">
                <span className="text-sky-400">{hud.tdmScoreBlue}</span>
                <span className="text-[10px] text-slate-300">/ {hud.tdmTargetScore}</span>
                <span className="text-rose-400">{hud.tdmScoreRed}</span>
              </div>
            )}

            {(hud.modeId === 'headshot_only' || hud.isTournamentMatch) && (
              <div className="flex flex-wrap items-center justify-center gap-1">
                {hud.modeId === 'headshot_only' && (
                  <div className="px-2 py-0.5 rounded bg-rose-950/90 border border-rose-400/50 text-[9px] font-black text-rose-200">
                    {lang === 'ar' ? '💀 هيدشوت فقط' : '💀 HEADSHOT ONLY'}
                  </div>
                )}
                {hud.isTournamentMatch && (
                  <div className="px-2 py-0.5 rounded bg-amber-950/90 border border-amber-400/50 text-[9px] font-black text-amber-200">
                    {lang === 'ar' ? '🏆 بطولة • ∞ بناء' : '🏆 TOURNEY • ∞ BUILD'}
                  </div>
                )}
              </div>
            )}

            {isTraining && (
              <div className="pointer-events-auto flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#0d1118]/88 border border-sky-400/40 text-[10px] font-bold">
                <span className="flex items-center gap-1 text-amber-400 font-num">
                  <Target className="w-3 h-3" /> {hud.trainingScore}
                </span>
                <span className="text-sky-300 font-num">{trainingAcc}%</span>
                <button
                  onClick={onFinishTraining}
                  className="px-2 py-0.5 rounded bg-amber-400 text-[#0b0e14] font-black"
                >
                  {lang === 'ar' ? 'خروج' : 'Exit'}
                </button>
              </div>
            )}

            {(hud.flyEnabled || hud.sssEnabled || hud.kiprEnabled) && (
              <div className="flex items-center gap-1">
                {hud.kiprEnabled && (
                  <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-red-600 to-amber-500 text-[9px] font-black text-white shadow">KIPR</span>
                )}
                {hud.flyEnabled && (
                  <span className="px-2 py-0.5 rounded-full bg-red-600/85 text-[9px] font-black text-white">FLY</span>
                )}
                {hud.sssEnabled && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-400 text-[9px] font-black text-black">SSS</span>
                )}
              </div>
            )}
          </div>

          {/* Top-Right (or Left in leftHanded): Utility Micro Circles + Square Minimap + Stats */}
          <div className={`pointer-events-auto flex items-start gap-1.5 ${leftHanded ? 'order-1 flex-row-reverse' : 'order-3'}`}>
            {/* Micro circular utility buttons beside minimap */}
            <div className="flex flex-col items-end gap-1">
              <div className="flex items-center gap-1">
                {onMobilePing && (
                  <button
                    onClick={onMobilePing}
                    className="w-8 h-8 rounded-full bg-[#090d16]/76 border border-white/25 text-white flex items-center justify-center active:scale-90"
                    aria-label="Ping"
                    title={lang === 'ar' ? 'تحديد علامة' : 'Ping'}
                  >
                    <MapPin className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  onClick={onPause}
                  className="w-8 h-8 rounded-full bg-black/70 border border-white/25 text-white flex items-center justify-center active:scale-90"
                  aria-label="Settings"
                  title={t(lang, 'pause')}
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-1">
                {onToggleFullscreen && (
                  <button
                    onClick={onToggleFullscreen}
                    className="w-7 h-7 rounded-full bg-black/70 border border-sky-400/40 text-sky-300 flex items-center justify-center active:scale-90"
                    aria-label="Fullscreen"
                    title={lang === 'ar' ? 'ملء الشاشة' : 'Fullscreen'}
                  >
                    {isFullscreen ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
                  </button>
                )}
                {onToggleMute && (
                  <button
                    onClick={onToggleMute}
                    className="w-7 h-7 rounded-full bg-black/70 border border-white/25 text-white flex items-center justify-center active:scale-90"
                    aria-label="Mute"
                  >
                    {muted ? <VolumeX className="w-3 h-3 text-rose-400" /> : <Volume2 className="w-3 h-3 text-slate-100" />}
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1">
                {onMobileEmote && (
                  <button
                    onClick={onMobileEmote}
                    className="w-7 h-7 rounded-full bg-black/70 border border-white/25 text-amber-300 flex items-center justify-center active:scale-90"
                    aria-label="Emote"
                    title={lang === 'ar' ? 'رقصة' : 'Emote'}
                  >
                    <Smile className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  onClick={() => setMapOpen(true)}
                  className="w-7 h-7 rounded-full bg-black/70 border border-white/25 text-white flex items-center justify-center active:scale-90"
                  aria-label="Full Map"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Compact Square Minimap + Stats Strip Directly Under */}
            <div className="flex flex-col items-center gap-1">
              <button
                onClick={() => setMapOpen(true)}
                className="rounded-lg overflow-hidden border border-white/35 shadow-lg hover:border-amber-400 transition-colors"
                title={t(lang, 'fullMap')}
              >
                {renderMapSvg(isCompactPhone ? 68 : 88, false)}
              </button>
              <div className="flex items-center gap-1.5 px-1.5 py-0.5 rounded bg-black/45 border border-white/10 text-[9px] font-num font-black text-white">
                <span className={`flex items-center gap-0.5 ${hud.inStorm ? 'text-rose-400' : 'text-slate-100'}`}>
                  <Clock className="w-2.5 h-2.5 text-slate-300" />
                  {hud.stormTimer}s
                </span>
                <span className="flex items-center gap-0.5 text-sky-300">
                  <Users className="w-2.5 h-2.5" />
                  {hud.aliveCount}
                </span>
                <span className="flex items-center gap-0.5 text-rose-300">
                  <Crosshair className="w-2.5 h-2.5" />
                  {hud.eliminations}
                </span>
                {(hud.reviveTokenCost ?? 0) > 0 && (
                  <span
                    className={`flex items-center gap-0.5 ${
                      (hud.ffTokens ?? 0) >= (hud.reviveTokenCost ?? 400) ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                    title={lang === 'ar' ? 'توكن الإنعاش' : 'FF Tokens'}
                  >
                    <span className="w-2 h-2 rounded-full bg-yellow-400 inline-block" />
                    {hud.ffTokens ?? 0}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-start justify-between p-2 sm:p-4 gap-1.5 sm:gap-3 yos-safe-top">
          {/* Minimap + Zone + Weather */}
          <div className={`pointer-events-auto flex flex-col gap-1 ${leftHanded ? 'order-3' : 'order-1'}`}>
            <button
              onClick={() => setMapOpen(true)}
              className="rounded-lg sm:rounded-xl overflow-hidden border-2 border-slate-400/35 shadow-lg hover:border-amber-400 transition-colors"
              title={t(lang, 'fullMap')}
            >
              {renderMapSvg(isCompactPhone ? 72 : 116, false)}
            </button>
            <div className="px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-md sm:rounded-lg bg-[#0d1118]/90 border border-slate-400/20 text-[9px] sm:text-[11px] font-bold text-white flex items-center justify-between gap-1">
              <span className="truncate max-w-[58px] sm:max-w-[92px]">{hud.zoneName[lang]}</span>
              <MapIcon className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-sky-400 shrink-0" />
            </div>
            <div className="hidden sm:flex px-2.5 py-1 rounded-lg bg-[#0d1118]/85 border border-slate-400/15 text-[10px] font-semibold text-slate-200 items-center justify-between gap-1.5">
              <span className="flex items-center gap-1 truncate">
                {hud.weatherPreset === 'overcast_rain' || hud.weatherPreset === 'thunderstorm' ? (
                  <CloudRain className="w-3 h-3 text-sky-300 shrink-0" />
                ) : hud.weatherPreset === 'dusk' ? (
                  <Sunset className="w-3 h-3 text-orange-400 shrink-0" />
                ) : hud.weatherPreset === 'night' || hud.weatherPreset === 'reality_collapse' ? (
                  <Moon className="w-3 h-3 text-purple-300 shrink-0" />
                ) : (
                  <Sun className="w-3 h-3 text-amber-400 shrink-0" />
                )}
                <span className="truncate">{weatherLabel}</span>
              </span>
              <span className="font-num text-[9px] text-amber-300 font-bold">
                {cardinalLabel} {headingDeg}°
              </span>
            </div>
          </div>

          {/* Center Match / Compass / Storm / TDM / Training Info */}
          <div className="order-2 flex flex-col items-center gap-1 sm:gap-1.5">
            {hud.phase === 'active' && (
              <div className="relative w-36 sm:w-72 h-5 sm:h-7 rounded-md sm:rounded-lg bg-[#0d1118]/90 border border-slate-400/25 overflow-hidden flex items-center justify-center shadow">
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-0 h-0 border-x-4 border-x-transparent border-t-[5px] border-t-amber-400" />
                <div className="relative w-full h-full">
                  {compassDirs.map((mark) => {
                    let diff = mark.deg - headingDeg;
                    if (diff > 180) diff -= 360;
                    if (diff < -180) diff += 360;
                    if (Math.abs(diff) > 78) return null;
                    const pct = 50 + (diff / 78) * 48;
                    const isMajor = mark.deg % 90 === 0;
                    return (
                      <div
                        key={mark.en}
                        style={{ left: `${pct}%` }}
                        className="absolute top-1 -translate-x-1/2 flex flex-col items-center leading-none"
                      >
                        <span
                          className={`text-[10px] font-black ${
                            mark.deg === 0
                              ? 'text-amber-300'
                              : isMajor
                                ? 'text-white'
                                : 'text-slate-400'
                          }`}
                        >
                          {lang === 'ar' ? mark.ar : mark.en}
                        </span>
                        <span className="w-px h-1 bg-slate-500/70 mt-0.5" />
                      </div>
                    );
                  })}
                </div>
                <span className="absolute end-1.5 bottom-0.5 font-num text-[9px] font-bold text-sky-300">
                  {headingDeg}°
                </span>
              </div>
            )}

            {(hud.modeId === 'tdm' || hud.modeId === 'sniper_arena' || hud.modeId === 'gun_game') && (
              <div className="flex items-center gap-4 px-5 py-2 rounded-xl bg-[#0d1118]/90 border border-slate-400/25 font-num font-black text-lg">
                <span className="text-sky-400">{hud.tdmScoreBlue}</span>
                <span className="text-xs text-slate-300">/ {hud.tdmTargetScore}</span>
                <span className="text-rose-400">{hud.tdmScoreRed}</span>
              </div>
            )}

            {(hud.modeId === 'headshot_only' || hud.isTournamentMatch) && (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {hud.modeId === 'headshot_only' && (
                  <div className="px-3 py-1 rounded-lg bg-rose-950/90 border border-rose-400/50 text-[11px] font-black text-rose-200 shadow">
                    {lang === 'ar' ? '💀 طلقة رأس فقط — الجسد لا يُحسب' : '💀 HEADSHOT ONLY — Body Shots = 0'}
                  </div>
                )}
                {hud.isTournamentMatch && (
                  <div className="px-3 py-1 rounded-lg bg-amber-950/90 border border-amber-400/50 text-[11px] font-black text-amber-200 shadow">
                    {lang === 'ar' ? '🏆 بطولة المحترفين • ∞ بناء لا نهائي' : '🏆 PRO TOURNAMENT • ∞ INFINITE BUILD'}
                  </div>
                )}
              </div>
            )}

            {isTraining && (
              <div className="pointer-events-auto flex flex-col items-center gap-1.5">
                <div className="flex flex-wrap items-center justify-center gap-3 px-4 py-2 rounded-xl bg-[#0d1118]/90 border border-sky-400/40 text-xs font-bold">
                  <span className="flex items-center gap-1 text-amber-400 font-num">
                    <Target className="w-3.5 h-3.5" /> {hud.trainingScore}
                  </span>
                  <span className="text-sky-300 font-num">{trainingAcc}%</span>
                  <span className="text-white font-num">
                    ∞ {String(Math.floor(hud.trainingTimer / 60)).padStart(2, '0')}:
                    {String(hud.trainingTimer % 60).padStart(2, '0')}
                  </span>
                  <button
                    onClick={onFinishTraining}
                    className="px-3 py-1 rounded-lg bg-amber-400 text-[#0b0e14] font-black"
                  >
                    {lang === 'ar' ? 'إنهاء التدريب والخروج' : 'Exit Training'}
                  </button>
                </div>
                {hud.activeTrainingCodes.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {hud.activeTrainingCodes.includes('colored_100xp') && (
                      <span className="px-2.5 py-0.5 rounded-md bg-pink-500/25 border border-pink-400/60 text-[10px] font-extrabold text-pink-200">
                        {lang === 'ar' ? 'بلدات ملونة ×100 XP' : 'Colored Builds ×100 XP'}
                      </span>
                    )}
                    {hud.activeTrainingCodes.includes('mythic_arsenal') && (
                      <span className="px-2.5 py-0.5 rounded-md bg-amber-500/25 border border-amber-400/60 text-[10px] font-extrabold text-amber-200">
                        {lang === 'ar' ? 'عتاد أسطوري + سرعة' : 'Mythic + Speed'}
                      </span>
                    )}
                    {hud.activeTrainingCodes.includes('low_grav_ammo') && (
                      <span className="px-2.5 py-0.5 rounded-md bg-sky-500/25 border border-sky-400/60 text-[10px] font-extrabold text-sky-200">
                        {lang === 'ar' ? 'جاذبية منخفضة + ذخيرة لا نهائية' : 'Low Grav + Inf Ammo'}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            {!isTraining &&
              hud.phase !== 'waiting' &&
              hud.modeId !== 'creative' &&
              hud.modeId !== 'tdm' &&
              hud.modeId !== 'sniper_arena' &&
              hud.modeId !== 'gun_game' && (
              <div className="flex items-center gap-3 px-4 py-1.5 rounded-xl bg-[#0d1118]/90 border border-slate-400/25 text-xs font-bold">
                <span className="flex items-center gap-1 text-white font-num">
                  <Users className="w-3.5 h-3.5 text-sky-400" />
                  {hud.aliveCount} {t(lang, 'alive')}
                </span>
                <span className="flex items-center gap-1 text-white font-num">
                  <Skull className="w-3.5 h-3.5 text-rose-400" />
                  {hud.eliminations}
                </span>
                <span className={`font-num ${hud.inStorm ? 'text-rose-400' : 'text-slate-300'}`}>
                  {hud.inStorm ? t(lang, 'inStorm') : `${hud.stormShrinking ? t(lang, 'stormClosing') : t(lang, 'stormNext')} · ${hud.stormTimer}s`}
                </span>
                {safeZoneDist > 8 && (
                  <span className="font-num text-amber-300">
                    · {safeZoneDist}m
                  </span>
                )}
                {(hud.reviveTokenCost ?? 0) > 0 && (
                  <span
                    className={`flex items-center gap-1 font-num font-black ${
                      (hud.ffTokens ?? 0) >= (hud.reviveTokenCost ?? 400) ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                    title={lang === 'ar' ? 'توكن آلة الإنعاش' : 'Revive Machine Tokens'}
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 border border-amber-700 inline-block" />
                    {hud.ffTokens ?? 0}/{hud.reviveTokenCost}
                  </span>
                )}
              </div>
            )}

            {hud.bonusXp > 0 && (
              <div className="px-3 py-1 rounded-lg bg-[#0d1118]/90 border border-amber-400/50 text-amber-300 text-xs font-num font-black">
                +{hud.bonusXp} XP
              </div>
            )}

            {hud.teammates.length > 0 && (
              <div className="flex gap-2">
                {hud.teammates.map((m) => (
                  <div key={m.name} className={`px-2.5 py-1 rounded-lg bg-[#0d1118]/85 border text-[10px] font-bold ${
                    m.role === 'revive' ? 'border-emerald-400/50' : m.role === 'assault' ? 'border-rose-400/50' : 'border-sky-400/30'
                  }`}>
                    <div className={`flex items-center gap-1.5 ${m.downed ? 'text-amber-300' : m.alive ? 'text-sky-200' : 'text-white/40 line-through'}`}>
                      <span>{m.name}</span>
                      {(hud.reviveTokenCost ?? 0) > 0 && (
                        <span
                          className={`text-[8.5px] font-num font-black px-1 rounded ${
                            (m.tokens ?? 0) >= (hud.reviveTokenCost ?? 400)
                              ? 'bg-emerald-500/25 text-emerald-200'
                              : 'bg-amber-500/20 text-amber-200'
                          }`}
                        >
                          {m.tokens ?? 0}
                        </span>
                      )}
                      {m.role && (
                        <span className={`text-[8.5px] font-black px-1 rounded ${
                          m.role === 'revive' ? 'bg-emerald-500/30 text-emerald-200' : 'bg-rose-500/30 text-rose-200'
                        }`}>
                          {m.role === 'revive' ? (lang === 'ar' ? 'رفايف' : 'REV') : (lang === 'ar' ? 'هجوم' : 'ATK')}
                        </span>
                      )}
                    </div>
                    <div className="w-16 h-1 bg-black/50 rounded-full overflow-hidden mt-0.5">
                      <div className={`h-full ${m.downed ? 'bg-amber-400' : m.role === 'revive' ? 'bg-emerald-400' : m.role === 'assault' ? 'bg-rose-400' : 'bg-emerald-400'}`} style={{ width: `${m.alive ? m.hp : 0}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {(hud.flyEnabled || hud.sssEnabled || hud.kiprEnabled) && (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {hud.kiprEnabled && (
                  <div className="px-3 py-0.5 rounded-full bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 border border-yellow-200/80 text-[10px] font-black text-white shadow">
                    {lang === 'ar'
                      ? '🔥 KIPR مفعّل: طيران + تبديل سريع + هيدشوت للجميع'
                      : '🔥 KIPR ON: FLY + FAST SWAP + ALL-HEADSHOT'}
                  </div>
                )}
                {hud.flyEnabled && (
                  <div className="px-3 py-0.5 rounded-full bg-red-600/85 border border-red-300/70 text-[10px] font-black text-white shadow">
                    {lang === 'ar' ? '⚡ الطيران مفعّل (Space صعود / C هبوط)' : '⚡ FLY MODE ON (Space Up / C Down)'}
                  </div>
                )}
                {hud.sssEnabled && (
                  <div className="px-3 py-0.5 rounded-full bg-amber-500/90 border border-yellow-200 text-[10px] font-black text-black shadow">
                    {lang === 'ar' ? '⚡ SSS: هيدشوت تلقائي مفعّل' : '⚡ SSS HEADSHOT ON'}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Pause, Fullscreen & Kill Feed */}
          <div className={`flex flex-col items-end gap-1.5 sm:gap-2 ${leftHanded ? 'order-1' : 'order-3'}`}>
            <div className="pointer-events-auto flex items-center gap-1.5">
              {onToggleFullscreen && (
                <button
                  onClick={onToggleFullscreen}
                  className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-[#0d1118]/90 border border-slate-400/25 hover:border-sky-400 text-sky-300"
                  aria-label="Fullscreen"
                  title={lang === 'ar' ? 'ملء الشاشة' : 'Fullscreen'}
                >
                  {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
                </button>
              )}
              <button
                onClick={onPause}
                className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-[#0d1118]/90 border border-slate-400/25 hover:border-amber-400 text-white"
                aria-label="Pause"
              >
                <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </div>
            <div className="hidden sm:flex flex-col items-end gap-1">
              {hud.killFeed.map((kf) => (
                <div key={kf.id} className="px-2.5 py-1 rounded bg-[#0d1118]/85 border border-slate-400/15 text-[10px] font-bold text-slate-200">
                  <span className="text-sky-300">{kf.killer}</span>
                  {' → '}
                  <span className="text-rose-300">{kf.victim}</span>
                  {kf.headshot && <span className="text-amber-300 ms-1">HS</span>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Waiting Arena / Spawn Island Warm-Up HUD */}
      {hud.phase === 'waiting' && (
        <div className="fixed top-12 sm:top-16 left-1/2 -translate-x-1/2 z-40 pointer-events-auto flex flex-col items-center gap-1.5 w-[min(92vw,390px)]">
          <div className="w-full rounded-xl bg-[#0d1118]/92 border border-sky-400/40 shadow-2xl px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="min-w-0 flex flex-col">
              <span className="text-[11px] sm:text-xs font-black text-sky-300 truncate">
                {lang === 'ar' ? 'ساحة الانتظار · إحماء ما قبل القيم' : 'Waiting Island · Match Warm-Up'}
              </span>
              <div className="flex items-center gap-2.5 mt-0.5 text-[10px] sm:text-[11px] font-bold text-slate-300">
                <span className="flex items-center gap-1 font-num tabular-nums text-white">
                  <Users className="w-3 h-3 text-sky-400" />
                  {hud.waitingJoinedPlayers} / {hud.totalPlayers}
                </span>
                <span className="text-slate-400">·</span>
                <span className="truncate">
                  {lang === 'ar' ? 'جرّب أسلحتك وحركتك' : 'Test aim & movement'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="px-2.5 py-1 rounded-lg bg-slate-900/90 border border-amber-400/45 text-center">
                <div className="font-num tabular-nums font-black text-base sm:text-lg leading-none text-amber-300">
                  00:{String(Math.max(0, hud.waitingTimer)).padStart(2, '0')}
                </div>
              </div>
              {onSkipWaiting && (
                <button
                  onClick={onSkipWaiting}
                  className="yos-btn-play px-3 py-2 rounded-lg font-display font-black text-xs sm:text-sm whitespace-nowrap shadow-lg active:scale-95 transition-transform"
                >
                  {lang === 'ar' ? 'ادخل القيم' : 'Deploy'}
                </button>
              )}
            </div>
          </div>
          <div className="w-full h-1 rounded-full bg-slate-900/80 overflow-hidden border border-white/10">
            <div
              className="h-full bg-gradient-to-r from-sky-400 to-amber-400 transition-all duration-300"
              style={{
                width: `${Math.max(
                  0,
                  Math.min(100, ((hud.waitingMaxTimer - hud.waitingTimer) / Math.max(1, hud.waitingMaxTimer)) * 100),
                )}%`,
              }}
            />
          </div>
          {!showTouchControls && (
            <div className="px-2.5 py-0.5 rounded bg-[#0d1118]/80 border border-white/10 text-[10px] font-bold text-slate-300">
              {lang === 'ar' ? 'اضغط Enter لبدء القيم فوراً' : 'Press Enter to start match immediately'}
            </div>
          )}
        </div>
      )}

      {/* Sky Shuttle Drop Banner */}
      {hud.phase === 'bus' && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 pointer-events-auto flex flex-col items-center gap-2">
          <div className="px-5 py-2 rounded-xl bg-[#0d1118]/92 border border-amber-400/60 text-sm font-extrabold text-amber-300">
            {t(lang, 'jumpNow')}
          </div>
          <button onClick={onDrop} className="yos-btn-play px-8 py-3 rounded-xl font-display font-black text-lg">
            {lang === 'ar' ? 'اقفز الآن!' : 'DROP NOW!'}
          </button>
        </div>
      )}

      {/* Interact / Revive Prompt */}
      {hud.interactPrompt && (
        <div className="fixed top-[60%] left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-lg bg-[#0d1118]/92 border border-amber-400/60 text-xs font-extrabold text-amber-300">
          {hud.interactPrompt[lang]}
        </div>
      )}
      {hud.revivePrompt && (
        <div className="fixed top-[60%] left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-lg bg-emerald-950/92 border border-emerald-400 text-xs font-extrabold text-emerald-300">
          {lang === 'ar' ? `إحياء ${hud.revivePrompt.name} (F)` : `Revive ${hud.revivePrompt.name} (F)`} · {Math.round(hud.revivePrompt.progress * 100)}%
        </div>
      )}

      {/* Vehicle Speedometer & Fuel HUD */}
      {hud.inVehicle && hud.vehicleName && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 flex items-center gap-4 px-4 py-2 rounded-xl bg-[#0d1118]/92 border border-sky-400/40 shadow-xl">
          <div className="flex items-center gap-2">
            <Car className="w-4 h-4 text-sky-400" />
            <span className="text-xs font-extrabold text-white">{hud.vehicleName[lang]}</span>
          </div>
          <div className="font-num font-black text-base text-amber-400">
            {hud.vehicleSpeedKmh} <span className="text-[10px] text-slate-300">km/h</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Fuel className="w-3.5 h-3.5 text-emerald-400" />
            <div className="w-16 h-2 bg-black/60 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-all"
                style={{ width: `${Math.max(0, Math.min(100, hud.vehicleFuel))}%` }}
              />
            </div>
          </div>
          <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-bold text-slate-200">
            {t(lang, 'exitVehicle')}
          </span>
        </div>
      )}

      {/* Bottom HUD: Clean Centered Pro Mobile Hotbar + Health/Shield Bars OR Desktop Split HUD */}
      {showTouchControls ? (
        <div className="pointer-events-none fixed bottom-1.5 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1 yos-safe-bottom max-w-[60vw]">
          {/* Compact Build Materials / Edit strip only when Build Mode active */}
          {hud.buildMode &&
            hud.modeId !== 'zero_build' &&
            hud.modeId !== 'ltm' &&
            hud.modeId !== 'sniper_arena' &&
            hud.modeId !== 'gun_game' &&
            hud.modeId !== 'one_shot' &&
            hud.modeId !== 'sniper_battle' && (
              <div className="pointer-events-auto flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-[#0d1118]/90 border border-sky-400/35 text-[9.5px] font-bold">
                {(
                  [
                    ['wood', t(lang, 'wood'), hud.mats.wood, '#d97706'],
                    ['stone', t(lang, 'stone'), hud.mats.stone, '#94a3b8'],
                    ['metal', t(lang, 'metal'), hud.mats.metal, '#38bdf8'],
                  ] as const
                ).map(([mat, label, count, color]) => {
                  const isInfMats = Boolean(hud.isTournamentMatch || hud.modeId === 'creative' || hud.modeId === 'training');
                  return (
                    <button
                      key={mat}
                      onClick={() => onSelectBuildMat(mat)}
                      className={`px-1.5 py-0.5 rounded font-num border ${
                        hud.selectedBuildMaterial === mat ? 'border-amber-400 bg-white/15' : 'border-transparent'
                      }`}
                      style={{ color }}
                    >
                      {label[0]}:{isInfMats ? '∞' : count}
                    </button>
                  );
                })}
                {onRepairBuild && (
                  <button
                    onClick={onRepairBuild}
                    className="px-1.5 py-0.5 rounded bg-emerald-500/25 text-emerald-200"
                  >
                    {lang === 'ar' ? 'إصلاح' : 'Rep'}
                  </button>
                )}
                {onResetEdit && (
                  <button
                    onClick={onResetEdit}
                    className="px-1.5 py-0.5 rounded bg-cyan-500/25 text-cyan-200"
                  >
                    {lang === 'ar' ? 'ضبط' : 'Rst'}
                  </button>
                )}
              </div>
            )}

          {/* Crisp Ammo Counter & Active Mythic Ability Badge Above Centered Hotbar */}
          {(() => {
            const activeItem = hud.inventory[hud.activeSlot];
            const activeDef = activeItem ? WEAPON_MAP[activeItem.weaponId] : null;
            if (!activeItem || !activeDef) return null;
            return (
              <div className="flex flex-col items-center gap-1">
                {activeDef.rarity === 'mythic' && activeDef.abilityName && (
                  <div className="px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-500/85 via-yellow-400/90 to-orange-500/85 text-black font-black text-[9.5px] shadow-[0_0_14px_rgba(250,204,21,0.55)] whitespace-nowrap">
                    {activeDef.abilityName[lang]}
                  </div>
                )}
                {activeDef.category !== 'melee' && (
                  <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-black/35 text-white font-num font-black text-xs sm:text-sm tracking-wide">
                    {hud.isReloading ? (
                      <span className="text-amber-300 text-[11px]">{Math.round(hud.reloadProgress * 100)}%</span>
                    ) : (
                      <>
                        <span>{activeItem.ammoInMag}</span>
                        <span className="text-slate-300/80">|</span>
                        <span className="text-slate-300/90 text-[11px]">{activeItem.reserveAmmo}</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Centered Square Weapon Slots (tapping weapon slot exits Build Mode seamlessly) */}
          <div className="pointer-events-auto flex items-center justify-center gap-1">
            {hud.inventory.map((item, idx) => {
              const def = WEAPON_MAP[item.weaponId];
              if (!def) return null;
              const rc = RARITY_COLORS[def.rarity];
              const active = !hud.buildMode && hud.activeSlot === idx;
              return (
                <button
                  key={`${item.weaponId}_${idx}`}
                  onClick={() => onSelectSlot(idx)}
                  className={`relative w-9 h-9 sm:w-12 sm:h-12 rounded-md sm:rounded-lg border-2 flex flex-col items-center justify-center transition-transform shrink-0 ${
                    active ? 'scale-105 -translate-y-0.5 shadow-lg' : 'opacity-90'
                  }`}
                  style={{
                    backgroundColor: rc.bg,
                    borderColor: active ? '#ffffff' : rc.border,
                  }}
                >
                  <span className="text-[8.5px] sm:text-[10px] font-black text-white leading-tight truncate max-w-[32px] sm:max-w-[44px]">
                    {def.name[lang].split(' ')[0]}
                  </span>
                  {def.category !== 'melee' && (
                    <span className="font-num text-[8px] sm:text-[9px] font-black text-white/95 leading-none mt-0.5">
                      {item.ammoInMag}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Slim Shield & HP Bars Directly Below Weapon Slots */}
          <div className="w-[214px] sm:w-[270px] space-y-0.5">
            <div className="flex items-center gap-1">
              <Shield className="w-3 h-3 text-sky-400 shrink-0" />
              <div className="relative flex-1 h-3 sm:h-3.5 bg-slate-900/75 rounded-[3px] overflow-hidden border border-white/15">
                <div
                  className="h-full bg-[#3898ff] transition-all"
                  style={{ width: `${Math.max(0, Math.min(100, (hud.shield / Math.max(1, hud.maxShield)) * 100))}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-start px-1.5 font-num font-black text-[9px] text-white drop-shadow">
                  {hud.shield} | {hud.maxShield}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Plus className="w-3 h-3 text-emerald-400 shrink-0 stroke-[3]" />
              <div className="relative flex-1 h-3 sm:h-3.5 bg-slate-900/75 rounded-[3px] overflow-hidden border border-white/15">
                <div
                  className="h-full bg-[#6bd02b] transition-all"
                  style={{ width: `${Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100))}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-start px-1.5 font-num font-black text-[9px] text-white drop-shadow">
                  {hud.hp} | {hud.maxHp}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="fixed bottom-1.5 sm:bottom-3 inset-x-2 sm:inset-x-4 md:inset-x-6 flex flex-col gap-1 sm:gap-2 yos-safe-bottom">
          {showHint && hud.phase === 'active' && (
            <div className="hidden md:block text-center text-[11px] font-semibold text-slate-200/85 drop-shadow">
              {t(lang, 'controlsHint')}
            </div>
          )}

          <div className="flex flex-nowrap sm:flex-wrap items-end justify-between gap-2 sm:gap-3">
            {/* Health, Shield & Stance */}
            <div className="w-32 sm:w-64 p-1.5 sm:p-2.5 rounded-lg sm:rounded-xl bg-[#0d1118]/90 border border-slate-400/20 space-y-1 sm:space-y-1.5 shrink-0">
              <div className="hidden sm:flex items-center justify-between text-[10px] font-bold text-slate-300">
                <span className="px-1.5 py-0.5 rounded bg-white/10 text-sky-300 uppercase tracking-wide">
                  {stanceLabel}
                </span>
                {hud.isReloading && (
                  <span className="text-amber-400 font-num">
                    {Math.round(hud.reloadProgress * 100)}%
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 sm:gap-2">
                <Shield className="w-3 h-3 sm:w-4 sm:h-4 text-sky-400 shrink-0" />
                <div className="flex-1 h-1.5 sm:h-2.5 bg-black/55 rounded-full overflow-hidden">
                  <div className="h-full bg-sky-400 transition-all" style={{ width: `${(hud.shield / hud.maxShield) * 100}%` }} />
                </div>
                <span className="font-num font-bold text-[10px] sm:text-xs text-sky-300 w-5 sm:w-7 text-end">{hud.shield}</span>
              </div>
              <div className="flex items-center gap-1 sm:gap-2">
                <Heart className="w-3 h-3 sm:w-4 sm:h-4 text-emerald-400 shrink-0" />
                <div className="flex-1 h-2 sm:h-3 bg-black/55 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-400 transition-all" style={{ width: `${(hud.hp / hud.maxHp) * 100}%` }} />
                </div>
                <span className="font-num font-bold text-[10px] sm:text-xs text-emerald-300 w-5 sm:w-7 text-end">{hud.hp}</span>
              </div>
            </div>

            {/* Weapons Inventory & Build Toolbar */}
            <div className="pointer-events-auto flex flex-col items-end gap-1.5">
              {/* Materials + Build Mode Controls */}
              {hud.modeId !== 'zero_build' &&
                hud.modeId !== 'ltm' &&
                hud.modeId !== 'sniper_arena' &&
                hud.modeId !== 'gun_game' &&
                hud.modeId !== 'one_shot' &&
                hud.modeId !== 'sniper_battle' && (
                <div className="flex flex-wrap items-center gap-1.5 px-2 py-1 rounded-lg bg-[#0d1118]/90 border border-slate-400/20 text-[11px] font-bold">
                  {(
                    [
                      ['wood', t(lang, 'wood'), hud.mats.wood, '#d97706'],
                      ['stone', t(lang, 'stone'), hud.mats.stone, '#94a3b8'],
                      ['metal', t(lang, 'metal'), hud.mats.metal, '#38bdf8'],
                    ] as const
                  ).map(([mat, label, count, color]) => {
                    const isInfMats = Boolean(hud.isTournamentMatch || hud.modeId === 'creative' || hud.modeId === 'training');
                    return (
                      <button
                        key={mat}
                        onClick={() => onSelectBuildMat(mat)}
                        className={`px-2 py-0.5 rounded font-num border ${
                          hud.selectedBuildMaterial === mat ? 'border-amber-400 bg-white/15' : 'border-transparent'
                        }`}
                        style={{ color }}
                      >
                        {label} {isInfMats ? '∞' : count}
                      </button>
                    );
                  })}
                  <button
                    onClick={onToggleBuild}
                    className={`px-2.5 py-0.5 rounded ${
                      hud.buildMode ? 'bg-sky-400 text-[#0b0e14]' : 'bg-white/10 text-white'
                    }`}
                  >
                    <Wrench className="w-3 h-3 inline me-1" />
                    B
                  </button>
                  <button
                    onClick={onToggleEdit}
                    className={`px-2.5 py-0.5 rounded ${
                      hud.editMode ? 'bg-amber-400 text-[#0b0e14]' : 'bg-white/10 text-white'
                    }`}
                  >
                    {lang === 'ar' ? 'تعديل G' : 'Edit G'}
                  </button>
                  {onRepairBuild && (
                    <button
                      onClick={onRepairBuild}
                      className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/35"
                      title={lang === 'ar' ? 'إصلاح البناء (H)' : 'Repair Build (H)'}
                    >
                      {lang === 'ar' ? 'إصلاح H' : 'Repair H'}
                    </button>
                  )}
                  {onResetEdit && (
                    <button
                      onClick={onResetEdit}
                      className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/35"
                      title={lang === 'ar' ? 'إعادة ضبط التعديل (U)' : 'Reset Edit (U)'}
                    >
                      {lang === 'ar' ? 'إعادة U' : 'Reset U'}
                    </button>
                  )}
                </div>
              )}

              {/* Build pieces when active */}
              {hud.buildMode ? (
                <div className="flex gap-1 sm:gap-1.5">
                  {(
                    [
                      ['wall', t(lang, 'wall'), 'Z'],
                      ['floor', t(lang, 'floor'), 'X'],
                      ['ramp', t(lang, 'ramp'), 'C'],
                      ['roof', t(lang, 'roof'), 'V'],
                    ] as const
                  ).map(([piece, label, key]) => (
                    <button
                      key={piece}
                      onClick={() => onSelectBuildPiece(piece)}
                      className={`px-2 sm:px-3 py-1 sm:py-2 rounded-lg sm:rounded-xl border text-[10px] sm:text-xs font-bold ${
                        hud.selectedBuildPiece === piece
                          ? 'bg-sky-500/30 border-sky-300 text-white'
                          : 'bg-[#0d1118]/90 border-slate-400/20 text-slate-200'
                      }`}
                    >
                      <div className="hidden sm:block text-[10px] text-amber-400">{key}</div>
                      <div>{label}</div>
                    </button>
                  ))}
                </div>
              ) : (
                /* Weapon Slots + Active Mythic Ability Banner */
                <div className="flex flex-col items-end gap-1.5">
                  {(() => {
                    const activeItem = hud.inventory[hud.activeSlot];
                    const activeDef = activeItem ? WEAPON_MAP[activeItem.weaponId] : null;
                    if (!activeDef || activeDef.rarity !== 'mythic' || !activeDef.abilityName) return null;
                    return (
                      <div className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#2e1065]/95 via-[#78350f]/95 to-[#451a03]/95 border border-amber-300/80 shadow-[0_0_18px_rgba(250,204,21,0.4)] flex items-center gap-2 text-[11px]">
                        <span className="px-1.5 py-0.5 rounded bg-amber-400 text-black font-black text-[9.5px] tracking-wider uppercase">
                          MYTHIC
                        </span>
                        <span className="font-black text-amber-200">{activeDef.abilityName[lang]}</span>
                        {activeDef.abilityDesc && (
                          <span className="hidden md:inline text-[10px] text-amber-100/85">
                            — {activeDef.abilityDesc[lang]}
                          </span>
                        )}
                      </div>
                    );
                  })()}
                  <div className="flex gap-1 sm:gap-1.5 overflow-x-auto max-w-[60vw] sm:max-w-none">
                    {hud.inventory.map((item, idx) => {
                      const def = WEAPON_MAP[item.weaponId];
                      if (!def) return null;
                      const rc = RARITY_COLORS[def.rarity];
                      const active = hud.activeSlot === idx;
                      const isMythic = def.rarity === 'mythic';
                      return (
                        <button
                          key={`${item.weaponId}_${idx}`}
                          onClick={() => onSelectSlot(idx)}
                          className={`relative w-11 sm:w-20 p-1 sm:p-1.5 rounded-lg sm:rounded-xl border-2 text-start transition-transform shrink-0 ${
                            active ? 'scale-105 -translate-y-0.5 sm:-translate-y-1 shadow-lg' : 'opacity-85'
                          }`}
                          style={{
                            backgroundColor: rc.bg,
                            borderColor: active ? '#facc15' : rc.border,
                            boxShadow: isMythic ? '0 0 12px rgba(250,204,21,0.35)' : undefined,
                          }}
                        >
                          <div className="flex justify-between text-[8px] sm:text-[10px] font-num font-bold text-white/80">
                            <span>{idx + 1}{isMythic ? ' ★' : ''}</span>
                            {def.category !== 'melee' && <span>{item.ammoInMag}</span>}
                          </div>
                          <div className="text-[8px] sm:text-[10px] font-extrabold text-white truncate mt-0.5 sm:mt-1">
                            {def.name[lang].split(' ')[0]}
                          </div>
                        </button>
                      );
                    })}
                    {onDeployGlooWall && !hud.inVehicle && (
                      <button
                        onClick={onDeployGlooWall}
                        disabled={(hud.glooWalls ?? 0) <= 0 || (hud.glooCooldown ?? 0) > 0}
                        className={`relative w-12 sm:w-20 p-1 sm:p-1.5 rounded-lg sm:rounded-xl border-2 text-start transition-transform shrink-0 ${
                          (hud.glooWalls ?? 0) > 0
                            ? 'bg-gradient-to-br from-sky-500/85 via-cyan-600/85 to-blue-800/90 border-cyan-200 hover:scale-105 shadow-[0_0_16px_rgba(56,189,248,0.5)] cursor-pointer'
                            : 'bg-slate-900/75 border-slate-600/60 opacity-55 cursor-not-allowed'
                        }`}
                        title={lang === 'ar' ? 'جدار جلو (Y / 6)' : 'Gloo Wall (Y / 6)'}
                      >
                        <div className="flex justify-between items-center text-[8px] sm:text-[10px] font-num font-black text-cyan-100">
                          <span>Y</span>
                          <span className="px-1 rounded bg-black/35 text-white">{hud.glooWalls ?? 0}</span>
                        </div>
                        <div className="text-[8px] sm:text-[10px] font-extrabold text-white truncate mt-0.5 sm:mt-1 flex items-center gap-0.5">
                          <Shield className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-cyan-100 shrink-0" />
                          <span>{lang === 'ar' ? 'جلو' : 'Gloo'}</span>
                        </div>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Pro Multi-Touch Mobile Controls */}
      {showTouchControls && (
        <ProMobileControls
          hud={hud}
          lang={lang}
          leftHanded={leftHanded}
          adsActive={adsActive}
          sprintLocked={sprintLocked}
          isFullscreen={isFullscreen}
          onToggleFullscreen={onToggleFullscreen}
          onMobileMove={onMobileMove}
          onMobileRotateCamera={onMobileRotateCamera}
          onMobileFreeLookDelta={onMobileFreeLookDelta}
          onMobileFreeLookEnd={onMobileFreeLookEnd}
          onMobileFireHeld={onMobileFireHeld}
          onMobileFire={onMobileFire}
          onMobileJump={onMobileJump}
          onMobileInteract={onMobileInteract}
          onMobileSprint={(active) => {
            setSprintLocked(active);
            onMobileSprint?.(active);
          }}
          onMobileCrouch={onMobileCrouch}
          onMobileProne={onMobileProne}
          onMobileReload={onMobileReload}
          onMobileAdsToggle={() => {
            const next = onMobileAdsToggle ? onMobileAdsToggle() : !adsActive;
            setAdsActive(typeof next === 'boolean' ? next : !adsActive);
          }}
          onSelectSlot={onSelectSlot}
          onSelectBuildPiece={onSelectBuildPiece}
          onToggleBuild={onToggleBuild}
          onToggleEdit={onToggleEdit}
          onDeployGlooWall={onDeployGlooWall}
        />
      )}

      {/* Training 6-Digit Code Terminal Modal */}
      {hud.codeTerminalOpen && (
        <div className="pointer-events-auto fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl yos-panel-strong p-5 space-y-4 animate-pop-in border border-sky-400/40">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-sky-400" />
                <div>
                  <h3 className="font-display font-black text-base text-white">
                    {lang === 'ar' ? 'منصة الأكواد التكتيكية' : 'Training Code Terminal'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {lang === 'ar' ? 'أدخل كوداً مكوناً من 6 أرقام لتفعيل الميزة' : 'Enter a 6-digit secret code to activate'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setShowCodeHints((s) => !s)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-amber-300"
                  title={lang === 'ar' ? 'عرض الأكواد' : 'Show Codes'}
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
                <button
                  onClick={onCloseTrainingTerminal}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* 6-Digit Display Boxes */}
            <div className="grid grid-cols-6 gap-2 dir-ltr" dir="ltr">
              {Array.from({ length: 6 }).map((_, idx) => {
                const char = codeInput[idx] ?? '';
                const focused = idx === codeInput.length;
                return (
                  <div
                    key={idx}
                    className={`h-13 rounded-xl border-2 flex items-center justify-center font-num font-black text-2xl transition-colors ${
                      char
                        ? 'bg-sky-500/15 border-sky-400 text-white'
                        : focused
                          ? 'bg-[#161d29] border-amber-400/70 text-slate-500'
                          : 'bg-[#0b0e14] border-slate-600/50 text-slate-600'
                    }`}
                  >
                    {char || '•'}
                  </div>
                );
              })}
            </div>

            {/* Feedback Banner */}
            {hud.codeFeedback && (
              <div
                className={`px-3 py-2 rounded-xl text-xs font-bold border ${
                  hud.codeFeedback.ok
                    ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                    : 'bg-rose-500/15 border-rose-400/50 text-rose-200'
                }`}
              >
                {hud.codeFeedback.text[lang]}
              </div>
            )}

            {/* Numeric Keypad */}
            <div className="grid grid-cols-3 gap-2" dir="ltr">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  onClick={() => setCodeInput((prev) => (prev.length < 6 ? prev + digit : prev))}
                  className="h-11 rounded-xl bg-[#161d29] hover:bg-slate-700 border border-slate-600/40 font-num font-black text-lg text-white transition-colors"
                >
                  {digit}
                </button>
              ))}
              <button
                onClick={() => setCodeInput('')}
                className="h-11 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-xs font-extrabold text-rose-200"
              >
                {lang === 'ar' ? 'مسح' : 'Clear'}
              </button>
              <button
                onClick={() => setCodeInput((prev) => (prev.length < 6 ? prev + '0' : prev))}
                className="h-11 rounded-xl bg-[#161d29] hover:bg-slate-700 border border-slate-600/40 font-num font-black text-lg text-white transition-colors"
              >
                0
              </button>
              <button
                onClick={() => setCodeInput((prev) => prev.slice(0, -1))}
                className="h-11 rounded-xl bg-[#161d29] hover:bg-slate-700 border border-slate-600/40 flex items-center justify-center text-slate-200"
                aria-label="Backspace"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>

            <button
              disabled={codeInput.length !== 6}
              onClick={() => {
                if (codeInput.length === 6) {
                  onSubmitTrainingCode(codeInput);
                  setCodeInput('');
                }
              }}
              className={`w-full py-3 rounded-xl font-display font-black text-base transition-all ${
                codeInput.length === 6
                  ? 'yos-btn-play'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              {lang === 'ar' ? 'تفعيل الكود' : 'ACTIVATE CODE'}
            </button>

            {/* 3 Codes Status & Optional Reveal */}
            <div className="space-y-1.5 pt-1 border-t border-slate-700/60">
              {(
                [
                  {
                    id: 'colored_100xp',
                    code: '100777',
                    title: lang === 'ar' ? 'بلدات ملونة + دبل 100 XP' : 'Colored Builds + 100x XP',
                    color: '#ec4899',
                  },
                  {
                    id: 'mythic_arsenal',
                    code: '888999',
                    title: lang === 'ar' ? 'عتاد أسطوري + موارد 9999 + سرعة' : 'Mythic Arsenal + 9999 Mats + Speed',
                    color: '#f59e0b',
                  },
                  {
                    id: 'low_grav_ammo',
                    code: '555333',
                    title: lang === 'ar' ? 'جاذبية منخفضة + ذخيرة لا نهائية' : 'Low Gravity + Infinite Ammo',
                    color: '#38bdf8',
                  },
                ] as const
              ).map((entry) => {
                const active = hud.activeTrainingCodes.includes(entry.id);
                return (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#0b0e14]/80 border border-slate-700/60 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      {active ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: entry.color }} />
                      )}
                      <span className={active ? 'font-bold text-white' : 'text-slate-300'}>{entry.title}</span>
                    </div>
                    {showCodeHints || active ? (
                      <button
                        onClick={() => setCodeInput(entry.code)}
                        className="font-num font-black px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-amber-300"
                      >
                        {entry.code}
                      </button>
                    ) : (
                      <span className="font-num text-[11px] text-slate-500">••••••</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Full World Map Modal */}
      {mapOpen && (
        <div className="pointer-events-auto fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="rounded-2xl yos-panel-strong p-4 space-y-3 animate-pop-in max-w-[95vw]">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="font-extrabold text-base text-white">{t(lang, 'fullMap')}</h3>
                <div className="text-[11px] text-sky-300 font-bold">
                  {hud.zoneName[lang]} · {cardinalLabel} ({headingDeg}°)
                </div>
              </div>
              <button onClick={() => setMapOpen(false)} className="p-1.5 rounded-lg bg-white/10 text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderMapSvg(Math.min(460, Math.max(260, window.innerWidth - 70)), true)}
            <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] font-bold text-slate-200 pt-1">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
                {lang === 'ar' ? 'أنت' : 'You'}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" />
                {lang === 'ar' ? 'الزملاء / مركبات' : 'Squad / Vehicles'}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-300 inline-block" />
                {lang === 'ar' ? 'صناديق الغنائم' : 'Loot Chests'}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-400 border border-sky-100 inline-block" />
                {lang === 'ar' ? 'آلة إنعاش' : 'Revival Machine'}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 border border-amber-800 inline-block" />
                {lang === 'ar' ? 'توكن الإنعاش' : 'FF Token'}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full border-2 border-orange-400 inline-block" />
                {lang === 'ar' ? 'دائرة العاصفة' : 'Storm Ring'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {hud.phase === 'paused' && (
        <div className="pointer-events-auto fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-2.5 sm:p-4">
          <div className="w-full max-w-[270px] sm:max-w-sm rounded-xl sm:rounded-2xl yos-panel-strong p-3 sm:p-6 text-center space-y-2 sm:space-y-3.5 animate-pop-in">
            <h2 className="font-extrabold text-base sm:text-2xl text-white">{t(lang, 'pause')}</h2>
            <button onClick={onResume} className="yos-btn-play w-full py-2 sm:py-3 rounded-lg sm:rounded-xl font-black text-xs sm:text-base">
              {t(lang, 'resume')}
            </button>
            {onToggleFullscreen && (
              <button
                onClick={onToggleFullscreen}
                className="w-full py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-sky-500/20 border border-sky-400/40 hover:bg-sky-500/30 text-sky-200 font-bold text-[11px] sm:text-sm flex items-center justify-center gap-1.5 sm:gap-2"
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
                <span>
                  {isFullscreen
                    ? lang === 'ar' ? 'خروج من ملء الشاشة' : 'Exit Fullscreen'
                    : lang === 'ar' ? 'تفعيل ملء الشاشة' : 'Enter Fullscreen'}
                </span>
              </button>
            )}
            <button
              onClick={() =>
                setTouchMode((m) => (m === 'auto' ? 'on' : m === 'on' ? 'off' : 'auto'))
              }
              className="w-full py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 sm:gap-2"
            >
              <Gamepad2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300" />
              <span>
                {lang === 'ar' ? 'تحكم الهاتف: ' : 'Touch Controls: '}
                {touchMode === 'auto'
                  ? lang === 'ar' ? 'تلقائي' : 'Auto'
                  : touchMode === 'on'
                    ? lang === 'ar' ? 'مفعّل دائماً' : 'Always On'
                    : lang === 'ar' ? 'مغلق' : 'Off'}
              </span>
            </button>
            <button onClick={onLeave} className="w-full py-1.5 sm:py-2.5 rounded-lg sm:rounded-xl bg-white/10 hover:bg-rose-500/30 text-white font-bold text-[11px] sm:text-sm">
              {t(lang, 'leaveMatch')}
            </button>
          </div>
        </div>
      )}

      {/* Legendary Tournament Spectate Champion Overlay */}
      {hud.phase === 'spectating' && hud.tournamentWinnerName && (
        <>
          {/* Falling Metallic Confetti */}
          <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
            {Array.from({ length: 28 }).map((_, i) => {
              const colors = ['#facc15', '#fef08a', '#38bdf8', '#f43f5e', '#c084fc', '#ffffff'];
              const left = ((i * 37) % 100) + (i % 3) * 0.4;
              const delay = (i * 0.23) % 4.5;
              const dur = 3.2 + (i % 5) * 0.55;
              const w = i % 2 === 0 ? 10 : 7;
              const h = i % 3 === 0 ? 14 : 8;
              return (
                <span
                  key={i}
                  className="absolute top-0 rounded-[2px]"
                  style={{
                    left: `${left}%`,
                    width: `${w}px`,
                    height: `${h}px`,
                    backgroundColor: colors[i % colors.length],
                    animation: `tourneyConfettiFall ${dur}s linear ${delay}s infinite`,
                    boxShadow: '0 0 8px rgba(250,204,21,0.55)',
                  }}
                />
              );
            })}
          </div>

          {!hideChampBanner && (
            <div className="pointer-events-none fixed top-14 sm:top-16 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center w-[92vw] max-w-2xl">
              {/* Golden Halo Sunburst Rays */}
              <div
                className="pointer-events-none absolute -top-24 w-72 h-72 sm:w-96 sm:h-96 rounded-full opacity-25 animate-tourney-rays"
                style={{
                  background:
                    'repeating-conic-gradient(from 0deg, rgba(250,204,21,0.6) 0deg 10deg, transparent 10deg 28deg)',
                  maskImage: 'radial-gradient(circle, black 10%, transparent 70%)',
                  WebkitMaskImage: 'radial-gradient(circle, black 10%, transparent 70%)',
                }}
              />
              <div className="relative animate-tourney-slam flex flex-col items-center text-center px-6 sm:px-10 py-5 sm:py-6 rounded-3xl bg-gradient-to-b from-[#1e1404]/95 via-[#120d1b]/95 to-[#090b12]/96 border-2 border-yellow-400/85 animate-tourney-gold-pulse">
                <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-yellow-400/20 border border-yellow-300/60 text-yellow-200 text-[10px] sm:text-xs font-black tracking-[0.18em] uppercase mb-2">
                  <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                  <span>{lang === 'ar' ? 'نهائي البطولة • البطل الأسطوري' : 'GRAND FINALS • WORLD CHAMPION'}</span>
                  <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                </div>
                <div className="relative flex items-center justify-center mb-1.5">
                  <Crown className="w-11 h-11 sm:w-14 sm:h-14 text-yellow-300 drop-shadow-[0_0_22px_rgba(250,204,21,0.95)] animate-yos-float" />
                </div>
                <h2 className="font-display font-black text-3xl sm:text-5xl tracking-tight tourney-shimmer-text drop-shadow-[0_4px_24px_rgba(245,158,11,0.55)]">
                  {hud.tournamentWinnerName}
                </h2>
                <p className="text-xs sm:text-sm font-bold text-amber-100/90 mt-1">
                  {lang === 'ar'
                    ? 'تُوِّج باللقب وسط المعركة الأسطورية!'
                    : 'CROWNED SUPREME CHAMPION OF THE ARENA!'}
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[11px] font-num font-black">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-200">
                    HP {hud.spectatingHp ?? 0}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-sky-500/20 border border-sky-400/50 text-sky-200">
                    SH {hud.spectatingShield ?? 0}
                  </span>
                  {hud.spectatingWeapon && (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-300/50 text-amber-100">
                      {hud.spectatingWeapon}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Spectating Bar (Live Spectate + Revival Machine Progress) */}
      {hud.phase === 'spectating' && (
        <div className="pointer-events-auto fixed bottom-6 sm:bottom-10 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-2 px-3 max-w-[96vw]">
          {hud.spectatingReviveStatus && (() => {
            const rs = hud.spectatingReviveStatus;
            const isCollecting = rs.stage === 'collecting_tokens';
            const isReviving = rs.stage === 'reviving';
            const pct = isReviving
              ? Math.max(10, Math.round(rs.progress * 100))
              : isCollecting
                ? Math.max(8, Math.min(100, Math.round((rs.tokens / Math.max(1, rs.tokenCost)) * 100)))
                : 68;
            return (
              <div
                className={`px-4 py-2 rounded-xl shadow-xl text-center space-y-1.5 min-w-[260px] border ${
                  isReviving
                    ? 'bg-emerald-950/92 border-emerald-400/60'
                    : isCollecting
                      ? 'bg-amber-950/92 border-amber-400/60'
                      : 'bg-sky-950/92 border-cyan-400/60'
                }`}
                dir={lang === 'ar' ? 'rtl' : 'ltr'}
              >
                <div
                  className={`text-xs sm:text-sm font-black ${
                    isReviving ? 'text-emerald-200' : isCollecting ? 'text-amber-200' : 'text-cyan-200'
                  }`}
                >
                  {isReviving
                    ? lang === 'ar'
                      ? `${rs.reviverName} ينعشك الآن عند آلة الإنعاش (-${rs.tokenCost} توكن • ${Math.round(rs.progress * 100)}%)`
                      : `${rs.reviverName} reviving you at Revival Machine (-${rs.tokenCost} tokens • ${Math.round(rs.progress * 100)}%)`
                    : isCollecting
                      ? lang === 'ar'
                        ? `${rs.reviverName} يجمع التوكن لإنعاشك (${rs.tokens} / ${rs.tokenCost} توكن • ${rs.distanceM}م)`
                        : `${rs.reviverName} collecting FF Tokens (${rs.tokens}/${rs.tokenCost} • ${rs.distanceM}m)`
                      : lang === 'ar'
                        ? `${rs.reviverName} معه ${rs.tokens} توكن ومتجه إلى آلة الإنعاش (${rs.distanceM}م)`
                        : `${rs.reviverName} has ${rs.tokens} tokens — heading to Revival Machine (${rs.distanceM}m)`}
                </div>
                <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-100 bg-gradient-to-r ${
                      isReviving
                        ? 'from-emerald-400 to-cyan-400'
                        : isCollecting
                          ? 'from-amber-400 to-yellow-300'
                          : 'from-cyan-400 to-sky-400'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })()}
          <div className={`px-3 sm:px-5 py-2.5 rounded-2xl yos-panel-strong border flex flex-wrap items-center justify-center gap-2 sm:gap-3 shadow-2xl ${hud.tournamentWinnerName ? 'border-yellow-400/75 shadow-[0_0_28px_rgba(250,204,21,0.3)]' : 'border-cyan-400/40'}`}>
            {onCycleSpectate && !hud.tournamentWinnerName && (
              <button
                onClick={() => onCycleSpectate(-1)}
                className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-black"
                aria-label={lang === 'ar' ? 'السابق' : 'Prev'}
              >
                ◀
              </button>
            )}
            <div className="flex items-center gap-2">
              {hud.tournamentWinnerName ? (
                <Trophy className="w-4 h-4 text-yellow-300 shrink-0" />
              ) : (
                <Eye className="w-4 h-4 text-sky-400 shrink-0" />
              )}
              <div className="text-start leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-300 text-[9px] font-black">
                    {lang === 'ar' ? 'مشاهدة' : 'SPECTATE'}
                  </span>
                  <span className="text-xs sm:text-sm font-black text-white">{hud.tournamentWinnerName ?? hud.spectatingName ?? '--'}</span>
                  {hud.isTournamentMatch && (
                    <span className="px-1.5 py-0.5 rounded bg-yellow-400/20 border border-yellow-400/50 text-yellow-300 text-[9px] font-black">
                      {hud.tournamentWinnerName ? (lang === 'ar' ? 'البطل' : 'CHAMP') : 'PRO AI'}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-[10px] font-num font-bold text-slate-300">
                  <span className="text-emerald-300">HP {hud.spectatingHp ?? 0}</span>
                  <span className="text-sky-300">SH {hud.spectatingShield ?? 0}</span>
                  {hud.spectatingWeapon && <span className="hidden sm:inline text-amber-200">{hud.spectatingWeapon}</span>}
                </div>
              </div>
            </div>
            {onCycleSpectate && !hud.tournamentWinnerName && (
              <button
                onClick={() => onCycleSpectate(1)}
                className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-black"
                aria-label={lang === 'ar' ? 'التالي' : 'Next'}
              >
                ▶
              </button>
            )}
            {hud.tournamentWinnerName ? (
              <button
                onClick={() => setHideChampBanner((v) => !v)}
                className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-amber-200 text-xs font-black"
              >
                {hideChampBanner
                  ? (lang === 'ar' ? 'إظهار التتويج' : 'Show Banner')
                  : (lang === 'ar' ? 'مشاهدة البطل' : 'Watch 3D')}
              </button>
            ) : (
              <span className="px-2 py-1 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[10px] font-num font-black">
                {hud.aliveCount} {lang === 'ar' ? 'حي' : 'ALIVE'}
              </span>
            )}
            {hud.isTournamentSpectate && (
              <button
                onClick={onPlayAgain}
                className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-cyan-400 to-sky-400 hover:brightness-110 text-[#07121e] text-xs font-black"
              >
                {lang === 'ar' ? 'إعادة البطولة' : 'Replay'}
              </button>
            )}
            <button onClick={onLeave} className="px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0b0e14] text-xs font-black">
              {t(lang, 'backToLobby')}
            </button>
          </div>
        </div>
      )}

      {/* Victory Royale / Legendary Tournament Champion / Defeat Results Modal */}
      {(hud.phase === 'victory' || hud.phase === 'defeated') && summary && (
        hud.phase === 'victory' && summary.won && hud.isTournamentMatch ? (
          <div className="pointer-events-auto fixed inset-0 z-50 bg-gradient-to-b from-[#0b0618]/55 via-[#0b0e14]/38 to-[#07090f]/75 flex items-center justify-center p-4 overflow-hidden">
            {/* Falling Metallic Confetti */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              {Array.from({ length: 34 }).map((_, i) => {
                const colors = ['#facc15', '#fef08a', '#38bdf8', '#f43f5e', '#c084fc', '#4ade80'];
                const left = ((i * 29) % 100) + (i % 4) * 0.35;
                const delay = (i * 0.19) % 4.0;
                const dur = 2.8 + (i % 5) * 0.5;
                return (
                  <span
                    key={i}
                    className="absolute top-0 rounded-[2px]"
                    style={{
                      left: `${left}%`,
                      width: `${i % 2 === 0 ? 11 : 7}px`,
                      height: `${i % 3 === 0 ? 15 : 9}px`,
                      backgroundColor: colors[i % colors.length],
                      animation: `tourneyConfettiFall ${dur}s linear ${delay}s infinite`,
                      boxShadow: '0 0 10px rgba(250,204,21,0.65)',
                    }}
                  />
                );
              })}
            </div>

            {/* Golden Halo Rotating Rays */}
            <div
              className="pointer-events-none absolute w-[520px] h-[520px] sm:w-[700px] sm:h-[700px] rounded-full opacity-28 animate-tourney-rays"
              style={{
                background:
                  'repeating-conic-gradient(from 0deg, rgba(250,204,21,0.65) 0deg 9deg, transparent 9deg 26deg)',
                maskImage: 'radial-gradient(circle, black 12%, transparent 68%)',
                WebkitMaskImage: 'radial-gradient(circle, black 12%, transparent 68%)',
              }}
            />

            <div className="relative w-full max-w-xl rounded-3xl bg-gradient-to-b from-[#1e1406]/95 via-[#11121e]/95 to-[#090c14]/97 p-6 sm:p-8 text-center space-y-5 animate-tourney-slam border-2 border-yellow-400/90 animate-tourney-gold-pulse">
              <div className="flex flex-col items-center gap-1.5">
                <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-yellow-400/20 border border-yellow-300/65 text-yellow-200 text-[10px] sm:text-xs font-black tracking-[0.2em] uppercase">
                  <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                  <span>{lang === 'ar' ? 'التتويج الأسطوري • المركز #1' : 'GRAND FINALS • RANK #1'}</span>
                  <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                </div>

                <div className="relative mt-2 flex items-center justify-center">
                  <div className="absolute w-24 h-24 rounded-full bg-yellow-400/30 blur-2xl" />
                  <Trophy className="relative w-16 h-16 sm:w-20 sm:h-20 text-yellow-300 drop-shadow-[0_0_26px_rgba(250,204,21,0.95)] animate-yos-float" />
                  <Crown className="absolute -top-5 w-8 h-8 text-amber-200 drop-shadow-[0_0_16px_rgba(250,204,21,0.95)]" />
                </div>

                <h2 className="font-display font-black text-3xl sm:text-5xl tracking-tight tourney-shimmer-text drop-shadow-[0_6px_24px_rgba(245,158,11,0.5)]">
                  {lang === 'ar' ? 'بطل البطولة الأسطوري!' : 'TOURNAMENT CHAMPION!'}
                </h2>
                <p className="text-xs sm:text-sm font-bold text-amber-100/90">
                  {lang === 'ar'
                    ? 'سحقت جميع المحترفين وتُوِّجت بالكأس الذهبية!'
                    : 'You defeated every pro and claimed the Golden Cup!'}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:gap-3 text-xs">
                <div className="p-3 sm:p-3.5 rounded-2xl bg-gradient-to-b from-yellow-400/18 to-white/5 border border-yellow-400/40">
                  <div className="text-amber-200/85 font-bold">{t(lang, 'elims')}</div>
                  <div className="font-num font-black text-2xl sm:text-3xl text-white mt-0.5">{summary.eliminations}</div>
                </div>
                <div className="p-3 sm:p-3.5 rounded-2xl bg-gradient-to-b from-yellow-400/18 to-white/5 border border-yellow-400/40">
                  <div className="text-amber-200/85 font-bold">{t(lang, 'damage')}</div>
                  <div className="font-num font-black text-2xl sm:text-3xl text-white mt-0.5">{summary.damageDealt}</div>
                </div>
                <div className="p-3 sm:p-3.5 rounded-2xl bg-gradient-to-b from-yellow-400/18 to-white/5 border border-yellow-400/40">
                  <div className="text-amber-200/85 font-bold">{t(lang, 'headshots')}</div>
                  <div className="font-num font-black text-2xl sm:text-3xl text-white mt-0.5">{summary.headshots}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-5 px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-500/20 via-yellow-400/30 to-amber-500/20 border border-yellow-300/60 font-num font-black text-sm sm:text-base">
                <span className="text-sky-200">+{summary.xpEarned} XP</span>
                <span className="text-yellow-300">+{summary.coinsEarned} YOS</span>
                <span className={summary.rankDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                  {summary.rankDelta >= 0 ? '+' : ''}
                  {summary.rankDelta} RP
                </span>
              </div>

              {(summary.grandmasterStarEarned ?? 0) !== 0 && (
                <div
                  className={`inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-xl border text-xs sm:text-sm font-black ${
                    (summary.grandmasterStarEarned ?? 0) > 0
                      ? 'bg-amber-400/20 border-amber-300/60 text-amber-200'
                      : 'bg-rose-500/20 border-rose-400/60 text-rose-200'
                  }`}
                >
                  <Star
                    className={`w-4 h-4 ${
                      (summary.grandmasterStarEarned ?? 0) > 0
                        ? 'fill-amber-400 text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.9)]'
                        : 'text-rose-400'
                    }`}
                  />
                  <span>
                    {(summary.grandmasterStarEarned ?? 0) > 0
                      ? lang === 'ar'
                        ? `+${summary.grandmasterStarEarned} نجمة جراند ماستر (الإجمالي: ${summary.totalGrandmasterStars ?? 0})`
                        : `+${summary.grandmasterStarEarned} Grandmaster ${(summary.grandmasterStarEarned ?? 0) === 1 ? 'Star' : 'Stars'} (Total: ${summary.totalGrandmasterStars ?? 0})`
                      : lang === 'ar'
                        ? `${summary.grandmasterStarEarned} نجمة جراند ماستر (الإجمالي: ${summary.totalGrandmasterStars ?? 0})`
                        : `${summary.grandmasterStarEarned} Grandmaster Star (Total: ${summary.totalGrandmasterStars ?? 0})`}
                  </span>
                </div>
              )}

              {summary.leveledUp && (
                <div className="text-xs sm:text-sm font-black text-emerald-300 tracking-wide">
                  {lang === 'ar' ? `ترقية أسطورية! وصلت للمستوى ${summary.newLevel}` : `LEGENDARY LEVEL UP! Level ${summary.newLevel}`}
                </div>
              )}

              <div className="flex flex-wrap gap-3 justify-center pt-1">
                <button
                  onClick={onPlayAgain}
                  className="yos-btn-play px-7 py-3 rounded-2xl text-sm sm:text-base font-black shadow-[0_0_24px_rgba(250,204,21,0.5)]"
                >
                  {lang === 'ar' ? 'بطولة جديدة' : 'New Tournament'}
                </button>
                <button
                  onClick={onLeave}
                  className="px-6 py-3 rounded-2xl bg-white/12 hover:bg-white/22 border border-white/20 text-white text-sm sm:text-base font-black"
                >
                  {t(lang, 'backToLobby')}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="pointer-events-auto fixed inset-0 z-50 bg-[#0b0e14]/85 flex items-center justify-center p-4">
            <div className="w-full max-w-lg rounded-2xl yos-panel-strong p-6 text-center space-y-5 animate-pop-in border-2 border-amber-400/60">
              <div className="flex flex-col items-center gap-1">
                {summary.won ? (
                  <Trophy className="w-12 h-12 text-amber-400 animate-yos-float" />
                ) : (
                  <Skull className="w-12 h-12 text-rose-400" />
                )}
                <h2 className={`font-display font-black text-3xl ${summary.won ? 'text-amber-400' : 'text-white'}`}>
                  {summary.won ? t(lang, 'victoryTitle') : t(lang, 'defeatTitle')}
                </h2>
                <p className="text-sm text-slate-300">
                  {summary.won ? t(lang, 'victorySub') : `${t(lang, 'defeatSub')} #${summary.placement} / ${summary.totalPlayers}`}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-white/6">
                  <div className="text-slate-300">{t(lang, 'elims')}</div>
                  <div className="font-num font-black text-xl text-white">{summary.eliminations}</div>
                </div>
                <div className="p-3 rounded-xl bg-white/6">
                  <div className="text-slate-300">{t(lang, 'damage')}</div>
                  <div className="font-num font-black text-xl text-white">{summary.damageDealt}</div>
                </div>
                <div className="p-3 rounded-xl bg-white/6">
                  <div className="text-slate-300">{summary.isTraining ? (lang === 'ar' ? 'الدقة' : 'Accuracy') : t(lang, 'headshots')}</div>
                  <div className="font-num font-black text-xl text-white">
                    {summary.isTraining ? `${summary.trainingAccuracy ?? 0}%` : summary.headshots}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-center gap-4 px-4 py-2.5 rounded-xl bg-amber-400/15 border border-amber-400/40 font-num font-black text-sm">
                <span className="text-sky-300">+{summary.xpEarned} XP</span>
                <span className="text-amber-300">+{summary.coinsEarned} YOS</span>
                {!summary.isTraining && (
                  <span className={summary.rankDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                    {summary.rankDelta >= 0 ? '+' : ''}
                    {summary.rankDelta} RP
                  </span>
                )}
              </div>

              {(summary.grandmasterStarEarned ?? 0) !== 0 && (
                <div
                  className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-black ${
                    (summary.grandmasterStarEarned ?? 0) > 0
                      ? 'bg-amber-400/20 border-amber-300/60 text-amber-200'
                      : 'bg-rose-500/20 border-rose-400/60 text-rose-200'
                  }`}
                >
                  <Star
                    className={`w-4 h-4 ${
                      (summary.grandmasterStarEarned ?? 0) > 0
                        ? 'fill-amber-400 text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.9)]'
                        : 'text-rose-400'
                    }`}
                  />
                  <span>
                    {(summary.grandmasterStarEarned ?? 0) > 0
                      ? lang === 'ar'
                        ? `+${summary.grandmasterStarEarned} نجمة جراند ماستر (الإجمالي: ${summary.totalGrandmasterStars ?? 0})`
                        : `+${summary.grandmasterStarEarned} Grandmaster ${(summary.grandmasterStarEarned ?? 0) === 1 ? 'Star' : 'Stars'} (Total: ${summary.totalGrandmasterStars ?? 0})`
                      : lang === 'ar'
                        ? `${summary.grandmasterStarEarned} نجمة جراند ماستر (الإجمالي: ${summary.totalGrandmasterStars ?? 0})`
                        : `${summary.grandmasterStarEarned} Grandmaster Star (Total: ${summary.totalGrandmasterStars ?? 0})`}
                  </span>
                </div>
              )}

              {summary.leveledUp && (
                <div className="text-xs font-extrabold text-emerald-300">
                  {lang === 'ar' ? `ترقية! أصبحت الآن المستوى ${summary.newLevel}` : `Level Up! Now Level ${summary.newLevel}`}
                </div>
              )}

              <div className="flex flex-wrap gap-2.5 justify-center">
                {!summary.won && !summary.isTraining && (
                  <button
                    onClick={onSpectate}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-[#04131f] text-xs font-black shadow-lg"
                  >
                    <Eye className="w-4 h-4" />
                    {t(lang, 'spectate')}
                  </button>
                )}
                <button onClick={onPlayAgain} className="yos-btn-play px-6 py-2.5 rounded-xl text-sm font-black">
                  {t(lang, 'playAgain')}
                </button>
                <button onClick={onLeave} className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-bold">
                  {t(lang, 'backToLobby')}
                </button>
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );
};
