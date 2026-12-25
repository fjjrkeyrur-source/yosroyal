import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Gift,
  KeyRound,
  Lock,
  RotateCw,
  Search,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  animateHeroRig,
  createHeroRig,
  type HeroRig,
  type StudioAnimMode,
} from '../game/characterModel';
import { yosAudio } from '../game/audio';
import { hiphopApi, HipHopApiError } from '../game/hiphopApi';
import type { PlayerEconomySnapshot } from '../game/primeApi';
import {
  skinCodeApi,
  SkinCodeApiError,
  type MythicSkinCatalogItem,
} from '../game/skinCodeApi';
import type { PlayerSave } from '../game/types';

interface SkinRedeemCenterScreenProps {
  save: PlayerSave;
  onEconomyUpdate: (snap: PlayerEconomySnapshot) => void;
  onCosmeticsUnlocked: (ids: string[]) => void;
  onEquipSkin: (skinId: string) => void;
  onToast: (msg: string) => void;
}

type ViewPreset = 'front' | 'side' | 'back';

const ANIM_OPTIONS: Array<{ id: StudioAnimMode; ar: string; en: string }> = [
  { id: 'idle', ar: 'وقوف', en: 'Idle' },
  { id: 'walk', ar: 'مشي', en: 'Walk' },
  { id: 'run', ar: 'ركض', en: 'Run' },
  { id: 'jump', ar: 'قفز', en: 'Jump' },
  { id: 'land', ar: 'هبوط', en: 'Land' },
  { id: 'victory', ar: 'احتفال', en: 'Victory' },
];

export const SkinRedeemCenterScreen: React.FC<SkinRedeemCenterScreenProps> = ({
  save,
  onEconomyUpdate,
  onCosmeticsUnlocked,
  onEquipSkin,
  onToast,
}) => {
  const lang = save.settings.language;
  const isAr = lang === 'ar';

  const [skins, setSkins] = useState<MythicSkinCatalogItem[]>([]);
  const [selectedSkinId, setSelectedSkinId] = useState<string>('skin_skeleton_god');
  const [codeInput, setCodeInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [viewPreset, setViewPreset] = useState<ViewPreset>('front');
  const [animMode, setAnimMode] = useState<StudioAnimMode>('idle');
  const [feedback, setFeedback] = useState<{
    tone: 'ok' | 'err' | 'warn';
    label: string;
    message: string;
    skinId?: string;
  } | null>(null);
  const [lookupMeta, setLookupMeta] = useState<{
    status: string;
    codeLabel: string;
    expiresAt: string;
    usesUsed: number;
    maxUses: number;
  } | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<HeroRig | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rotYRef = useRef<number>(0);
  const autoRotateRef = useRef<boolean>(true);
  const animModeRef = useRef<StudioAnimMode>('idle');
  const dragRef = useRef<{ active: boolean; x: number }>({ active: false, x: 0 });
  const keyLightRef = useRef<THREE.PointLight | null>(null);

  autoRotateRef.current = autoRotate;
  animModeRef.current = animMode;

  const loadCatalog = useCallback(async () => {
    try {
      const res = await skinCodeApi.getCatalog(save.id);
      setSkins(res.skins);
      if (res.skins.length > 0 && !res.skins.some((s) => s.id === selectedSkinId)) {
        setSelectedSkinId(res.skins[0].id);
      }
    } catch {
      // silent retry
    }
  }, [save.id, selectedSkinId]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const selectedSkin = useMemo(
    () => skins.find((s) => s.id === selectedSkinId) ?? skins[0] ?? null,
    [skins, selectedSkinId],
  );

  const isOwned = (skinId: string) => {
    if (save.ownedCosmetics.includes(skinId)) return true;
    return Boolean(skins.find((s) => s.id === skinId)?.owned);
  };

  // Mount Three.js 360° Preview Stage
  useEffect(() => {
    const container = stageRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      34,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      60,
    );
    camera.position.set(0, 1.55, 5.1);
    camera.lookAt(0, 1.15, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 400, container.clientHeight || 420);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight('#d8e7ff', '#161124', 1.4);
    scene.add(hemi);

    const key = new THREE.DirectionalLight('#fff8eb', 2.4);
    key.position.set(3.5, 6, 4.5);
    scene.add(key);

    const rim = new THREE.DirectionalLight('#c084fc', 1.8);
    rim.position.set(-4, 3.2, -3.5);
    scene.add(rim);

    const accentLight = new THREE.PointLight('#a855f7', 5.5, 14);
    accentLight.position.set(0, 1.8, 2.2);
    scene.add(accentLight);
    keyLightRef.current = accentLight;

    // Pedestal
    const pedGeo = new THREE.CylinderGeometry(1.35, 1.55, 0.22, 48);
    const pedMat = new THREE.MeshStandardMaterial({
      color: '#110f1b',
      metalness: 0.78,
      roughness: 0.28,
    });
    const ped = new THREE.Mesh(pedGeo, pedMat);
    ped.position.y = -0.11;
    scene.add(ped);

    const ringGeo = new THREE.TorusGeometry(1.36, 0.032, 16, 64);
    const ringMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ring);

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    const clock = new THREE.Clock();
    let raf = 0;

    const tick = () => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      if (autoRotateRef.current && !dragRef.current.active) {
        rotYRef.current += dt * 0.55;
      }
      if (rigRef.current) {
        rigRef.current.group.rotation.y = rotYRef.current;
        const mode = animModeRef.current;
        const speed = mode === 'run' ? 8.5 : mode === 'walk' ? 4.2 : 0;
        const grounded = mode !== 'jump';
        animateHeroRig(rigRef.current, elapsed, {
          speed,
          grounded,
          lobbyIdle: mode === 'idle',
          recoilKick: 0,
          studioAnim: mode,
          aimPitch: 0,
        });
      }
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.dispose();
      sceneRef.current = null;
      rigRef.current = null;
    };
  }, []);

  // Swap 3D skin rig whenever selectedSkinId changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (rigRef.current) {
      scene.remove(rigRef.current.group);
      rigRef.current = null;
    }
    const rig = createHeroRig({
      skinId: selectedSkinId,
      pickaxeId: save.equipped.pickaxeId,
      backblingId: save.equipped.backblingId,
      gliderId: save.equipped.gliderId,
      wrapId: save.equipped.wrapId,
      showShadow: true,
    });
    rig.group.position.set(0, 0.02, 0);
    rig.group.rotation.y = rotYRef.current;
    scene.add(rig.group);
    rigRef.current = rig;

    if (keyLightRef.current && selectedSkin) {
      keyLightRef.current.color.set(selectedSkin.accentColor);
    }
  }, [selectedSkinId, selectedSkin, save.equipped.pickaxeId, save.equipped.backblingId, save.equipped.gliderId, save.equipped.wrapId]);

  const applyViewPreset = (preset: ViewPreset) => {
    setViewPreset(preset);
    setAutoRotate(false);
    rotYRef.current = preset === 'front' ? 0 : preset === 'side' ? Math.PI / 2 : Math.PI;
  };

  const handleCopy = async () => {
    const val = codeInput.trim();
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      setCopied(true);
      onToast(isAr ? 'تم نسخ الكود.' : 'Code copied.');
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      onToast(val);
    }
  };

  const handleLookup = async () => {
    const clean = codeInput.trim().toUpperCase();
    if (!clean) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await skinCodeApi.lookup(clean, save.id);
      if (res.skin) {
        setSelectedSkinId(res.skin.id);
      }
      setLookupMeta({
        status: res.status,
        codeLabel: res.codeLabel,
        expiresAt: res.expiresAt,
        usesUsed: res.usesUsed,
        maxUses: res.maxUses,
      });
      setFeedback({
        tone: res.status === 'ACTIVE' ? 'ok' : 'warn',
        label: res.status,
        message:
          res.status === 'ACTIVE'
            ? isAr
              ? 'الكود صالح وجاهز للاسترداد!'
              : 'Code is active and ready to redeem!'
            : res.status === 'REDEEMED'
              ? isAr
                ? 'ALREADY USED: الكود مستخدم مسبقًا.'
                : 'ALREADY USED: This code has already been redeemed.'
              : res.status === 'EXPIRED'
                ? isAr
                  ? 'EXPIRED: انتهت صلاحية الكود.'
                  : 'EXPIRED: This code has expired.'
                : res.status === 'WRONG_OWNER'
                  ? isAr
                    ? 'هذا الكود مخصص لحساب لاعب آخر.'
                    : 'This code belongs to another account.'
                  : res.status,
        skinId: res.skin?.id,
      });
    } catch (err) {
      setLookupMeta(null);
      if (err instanceof SkinCodeApiError) {
        setFeedback({
          tone: 'err',
          label: err.label,
          message: err.localized[lang],
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRedeem = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = codeInput.trim().toUpperCase();
    if (!clean) return;
    setBusy(true);
    setFeedback(null);
    try {
      if (clean.startsWith('YHIPHOP-') || clean === 'YOS-HIPHOP-LEGEND') {
        try {
          const hhRes = await hiphopApi.redeemCode({
            code: clean,
            playerId: save.id,
            displayName: save.displayName,
          });
          setSelectedSkinId('skin_hiphop_legend');
          if (hhRes.economySnapshot) onEconomyUpdate(hhRes.economySnapshot);
          onCosmeticsUnlocked(hhRes.unlockedCosmeticIds);
          yosAudio.playHipHopVictory();
          setFeedback({
            tone: 'ok',
            label: 'YOS HIP HOP LEGEND',
            message: hhRes.message[lang],
            skinId: 'skin_hiphop_legend',
          });
          onToast(hhRes.message[lang]);
          await loadCatalog();
          return;
        } catch (hhErr) {
          const msg =
            hhErr instanceof HipHopApiError && hhErr.localizedMessage
              ? hhErr.localizedMessage[lang]
              : isAr
                ? 'تعذّر استرداد كود YOS HIP HOP.'
                : 'Could not redeem YOS HIP HOP code.';
          setFeedback({
            tone: 'err',
            label: hhErr instanceof HipHopApiError ? hhErr.code : 'INVALID CODE',
            message: msg,
          });
          onToast(msg);
          return;
        }
      }

      const res = await skinCodeApi.redeem(save.id, clean, save.displayName);
      setSelectedSkinId(res.skin.id);
      onEconomyUpdate(res.economySnapshot);
      onCosmeticsUnlocked([res.unlockedCosmeticId]);
      setLookupMeta({
        status: 'REDEEMED',
        codeLabel: res.codeLabel,
        expiresAt: '',
        usesUsed: 1,
        maxUses: 1,
      });
      setFeedback({
        tone: 'ok',
        label: 'SUCCESS',
        message: res.message[lang],
        skinId: res.skin.id,
      });
      onToast(isAr ? `تم فتح ${res.skin.name.ar}!` : `Unlocked ${res.skin.name.en}!`);
      await loadCatalog();
    } catch (err) {
      if (err instanceof SkinCodeApiError) {
        if (err.skin) setSelectedSkinId(err.skin.id);
        setFeedback({
          tone: err.code === 'ALREADY_OWNED' ? 'warn' : 'err',
          label: err.label,
          message: err.localized[lang],
          skinId: err.skin?.id,
        });
        onToast(err.localized[lang]);
      } else {
        setFeedback({
          tone: 'err',
          label: 'INVALID CODE',
          message: isAr ? 'INVALID CODE: تعذر الاتصال بالخادم.' : 'INVALID CODE: Network error.',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-20 pt-12 sm:pt-16 pb-2 sm:pb-5 px-2 sm:px-4 md:px-6 flex flex-col pointer-events-none"
    >
      <div className="pointer-events-auto flex-1 max-w-6xl w-full mx-auto rounded-2xl overflow-hidden bg-gradient-to-br from-[#0b0812]/97 via-[#08060c]/98 to-[#130c24]/97 border border-amber-400/40 shadow-[0_24px_80px_rgba(0,0,0,0.88)] flex flex-col">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 border-b border-amber-400/25 bg-gradient-to-r from-amber-500/15 via-purple-700/20 to-black/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 via-yellow-500 to-purple-600 flex items-center justify-center shadow-lg shrink-0">
              <KeyRound className="w-5 h-5 text-[#0a0812]" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display font-black text-base sm:text-xl text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-yellow-400 to-purple-300 truncate">
                YOS SKIN REDEEM CENTER
              </h1>
              <p className="text-[10.5px] sm:text-xs text-amber-100/80 truncate">
                {isAr
                  ? 'مجموعة الـ 10 سكنات الأسطورية الحصرية — استرد الكود وافتح السكن مباشرة في خزانتك'
                  : '10 Exclusive Mythic Skins Collection — Redeem your unique code straight into your Locker'}
              </p>
            </div>
          </div>
          <div className="text-[11px] font-black text-amber-200 px-3 py-1 rounded-xl bg-amber-500/15 border border-amber-400/35">
            {skins.filter((s) => isOwned(s.id)).length} / {skins.length || 10}{' '}
            {isAr ? 'مفتوحة' : 'OWNED'}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto yos-scroll p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* LEFT: 3D Skin Preview Stage (360° + Presets + Animations) */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div className="relative rounded-2xl overflow-hidden border border-purple-400/35 bg-[radial-gradient(circle_at_50%_30%,rgba(124,58,237,0.3),rgba(9,7,16,0.96)_70%)] min-h-[300px] sm:min-h-[390px] flex flex-col">
              {/* Top Overlay Badge */}
              {selectedSkin && (
                <div className="absolute top-3 start-3 z-10 flex flex-col gap-1 pointer-events-none">
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-amber-400 text-[#0b0812] text-[10px] font-black">
                      {selectedSkin.codeLabel}
                    </span>
                    <span
                      className="px-2 py-0.5 rounded text-[10px] font-black uppercase text-white border"
                      style={{
                        borderColor: `${selectedSkin.accentColor}99`,
                        backgroundColor: `${selectedSkin.accentColor}30`,
                      }}
                    >
                      {selectedSkin.rarity}
                    </span>
                  </div>
                  <div className="font-black text-sm sm:text-lg text-white drop-shadow">
                    {selectedSkin.name[lang]}
                  </div>
                </div>
              )}

              {/* Ownership Chip */}
              {selectedSkin && (
                <div className="absolute top-3 end-3 z-10">
                  {isOwned(selectedSkin.id) ? (
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-[10.5px] font-black flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {isAr ? 'موجود في حسابك' : 'OWNED'}
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-lg bg-black/55 border border-white/20 text-slate-200 text-[10.5px] font-black flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5 text-amber-300" />
                      {isAr ? 'مغلق بكود' : 'LOCKED'}
                    </span>
                  )}
                </div>
              )}

              {/* Interactive Three.js Canvas */}
              <div
                ref={stageRef}
                onPointerDown={(e) => {
                  dragRef.current = { active: true, x: e.clientX };
                  setAutoRotate(false);
                }}
                onPointerMove={(e) => {
                  if (!dragRef.current.active) return;
                  const dx = e.clientX - dragRef.current.x;
                  dragRef.current.x = e.clientX;
                  rotYRef.current += dx * 0.012;
                }}
                onPointerUp={() => {
                  dragRef.current.active = false;
                }}
                onPointerLeave={() => {
                  dragRef.current.active = false;
                }}
                className="flex-1 w-full cursor-grab active:cursor-grabbing select-none touch-none min-h-[280px] sm:min-h-[360px]"
              />

              {/* Bottom Controls: View Presets + Animation Modes */}
              <div className="relative z-10 px-3 py-2 bg-black/60 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
                <div className="flex items-center gap-1">
                  {([
                    { id: 'front', ar: 'أمام', en: 'Front' },
                    { id: 'side', ar: 'جانب', en: 'Side' },
                    { id: 'back', ar: 'خلف', en: 'Back' },
                  ] as const).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => applyViewPreset(v.id)}
                      className={`px-2 py-1 rounded-lg font-bold ${
                        viewPreset === v.id && !autoRotate
                          ? 'bg-amber-400 text-black'
                          : 'bg-white/10 text-slate-200 hover:bg-white/20'
                      }`}
                    >
                      {isAr ? v.ar : v.en}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setAutoRotate((a) => !a)}
                    className={`px-2 py-1 rounded-lg font-bold flex items-center gap-1 ${
                      autoRotate ? 'bg-purple-600 text-white' : 'bg-white/10 text-slate-200'
                    }`}
                  >
                    <RotateCw className="w-3 h-3" />
                    360°
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  {ANIM_OPTIONS.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setAnimMode(a.id)}
                      className={`px-2 py-1 rounded-lg font-bold ${
                        animMode === a.id
                          ? 'bg-purple-500 text-white'
                          : 'bg-white/10 text-slate-300 hover:bg-white/20'
                      }`}
                    >
                      {isAr ? a.ar : a.en}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 10 Skins Selector Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {skins.map((s) => {
                const active = s.id === selectedSkinId;
                const owned = isOwned(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedSkinId(s.id)}
                    className={`p-2 rounded-xl border text-start transition relative overflow-hidden ${
                      active
                        ? 'bg-gradient-to-br from-amber-500/20 to-purple-700/25 border-amber-300 shadow-lg'
                        : 'bg-white/[0.04] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div
                      className="h-1.5 w-full rounded-full mb-1.5"
                      style={{
                        background: `linear-gradient(90deg, ${s.primaryColor}, ${s.accentColor}, ${s.glowColor})`,
                      }}
                    />
                    <div className="flex items-center justify-between gap-1 text-[9.5px] font-black">
                      <span className="text-amber-300">{s.codeLabel}</span>
                      {owned && <CheckCircle2 className="w-3 h-3 text-emerald-300 shrink-0" />}
                    </div>
                    <div className="text-[10.5px] font-bold text-white truncate mt-0.5">
                      {s.name.en.split('—')[0].trim()}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT: Redeem Input Form, Status & Skin Details */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <form
              onSubmit={handleRedeem}
              className="p-4 sm:p-5 rounded-2xl bg-[#110c1e] border border-amber-400/40 space-y-3"
            >
              <div className="font-black text-sm text-amber-300 flex items-center gap-2">
                <Gift className="w-4 h-4" />
                {isAr ? 'أدخل كود السكن الأسطوري' : 'Enter Mythic Skin Code'}
              </div>

              <div className="space-y-2">
                <input
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  placeholder="YMYTH-XXXX-XXXX-XXXX"
                  className="w-full px-3.5 py-3 rounded-xl bg-black/75 border border-purple-400/40 text-amber-200 font-mono font-black text-sm tracking-wider uppercase outline-none focus:border-amber-300"
                />
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="submit"
                    disabled={busy || !codeInput.trim()}
                    className="col-span-2 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-400 text-[#0c0a09] font-black text-xs sm:text-sm hover:brightness-110 disabled:opacity-45"
                  >
                    {busy ? '...' : 'REDEEM'}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopy}
                    disabled={!codeInput.trim()}
                    className="py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs flex items-center justify-center gap-1 disabled:opacity-40"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                    COPY
                  </button>
                </div>
                <button
                  type="button"
                  disabled={busy || !codeInput.trim()}
                  onClick={() => void handleLookup()}
                  className="w-full py-2 rounded-xl bg-purple-600/25 hover:bg-purple-600/40 border border-purple-400/35 text-purple-100 font-bold text-xs flex items-center justify-center gap-1.5 disabled:opacity-40"
                >
                  <Search className="w-3.5 h-3.5" />
                  {isAr ? 'معاينة حالة الكود والسكن' : 'Preview Code & Skin Status'}
                </button>
              </div>

              {feedback && (
                <div
                  className={`p-3 rounded-xl border text-xs font-bold flex items-start gap-2 ${
                    feedback.tone === 'ok'
                      ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
                      : feedback.tone === 'warn'
                        ? 'bg-amber-500/15 border-amber-400/45 text-amber-200'
                        : 'bg-rose-500/15 border-rose-400/45 text-rose-200'
                  }`}
                >
                  {feedback.tone === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : feedback.tone === 'warn' ? (
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-0.5">
                    <div className="font-black text-[11px] uppercase tracking-wider">{feedback.label}</div>
                    <div>{feedback.message}</div>
                  </div>
                </div>
              )}

              {lookupMeta && (
                <div className="grid grid-cols-2 gap-2 text-[11px] p-2.5 rounded-xl bg-black/50 border border-white/10">
                  <div>
                    <span className="text-slate-400">{isAr ? 'الحالة:' : 'Status:'}</span>{' '}
                    <strong className="text-amber-300 uppercase">{lookupMeta.status}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400">{isAr ? 'الاستخدام:' : 'Uses:'}</span>{' '}
                    <strong className="text-white font-mono">
                      {lookupMeta.usesUsed}/{lookupMeta.maxUses}
                    </strong>
                  </div>
                  {lookupMeta.expiresAt && (
                    <div className="col-span-2 text-slate-300 font-mono text-[10.5px]">
                      {isAr ? 'الانتهاء:' : 'Expires:'} {lookupMeta.expiresAt.slice(0, 16).replace('T', ' ')}
                    </div>
                  )}
                </div>
              )}
            </form>

            {/* Selected Skin Details */}
            {selectedSkin && (
              <div
                className="p-4 rounded-2xl bg-[#0e0b16] border space-y-3"
                style={{ borderColor: `${selectedSkin.accentColor}66` }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-black text-sm text-white flex items-center gap-1.5">
                      <Crown className="w-4 h-4 text-amber-300" />
                      {selectedSkin.name[lang]}
                    </div>
                    <div className="text-[11px] text-purple-200 mt-0.5">{selectedSkin.subtitle[lang]}</div>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{selectedSkin.description[lang]}</p>

                <div className="flex flex-wrap gap-1.5">
                  {selectedSkin.highlights.map((h) => (
                    <span
                      key={h.en}
                      className="px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-[10.5px] font-bold text-slate-200 flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3" style={{ color: selectedSkin.accentColor }} />
                      {h[lang]}
                    </span>
                  ))}
                </div>

                {isOwned(selectedSkin.id) && (
                  <button
                    type="button"
                    onClick={() => {
                      onEquipSkin(selectedSkin.id);
                      onToast(
                        isAr
                          ? `تم تجهيز ${selectedSkin.name.ar} في خزانتك!`
                          : `Equipped ${selectedSkin.name.en}!`,
                      );
                    }}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-black text-xs hover:brightness-110"
                  >
                    {save.equipped.skinId === selectedSkin.id
                      ? isAr
                        ? 'مُجهّز حالياً ✓'
                        : 'CURRENTLY EQUIPPED ✓'
                      : isAr
                        ? 'تجهيز السكن في الخزانة'
                        : 'EQUIP IN LOCKER'}
                  </button>
                )}
              </div>
            )}

            <div className="p-3.5 rounded-2xl bg-black/45 border border-white/10 text-[11px] text-slate-300 space-y-1">
              <div className="font-black text-amber-200">
                {isAr ? 'ملاحظات الأمان الرسمية:' : 'Official Security Rules:'}
              </div>
              <div>
                {isAr
                  ? '• كل كود يتم توليده فعلياً من الخادم ويُمنع استخدامه مرتين.'
                  : '• Every code is cryptographically generated server-side and cannot be reused.'}
              </div>
              <div>
                {isAr
                  ? '• الأكواد المخصصة للشركاء تصل في رسائل منفصلة داخل YOS PARTNER MAIL.'
                  : '• Partner codes arrive as separate individual messages in YOS PARTNER MAIL.'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
