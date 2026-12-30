import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Check, KeyRound, Lock, Pause, Play, Search, ShieldCheck } from 'lucide-react';
import { animateHeroRig, createHeroRig, type HeroRig, type StudioAnimMode } from '../game/characterModel';
import type { PlayerEconomySnapshot } from '../game/primeApi';
import type { PlayerSave } from '../game/types';
import { vault50Api, Vault50ApiError } from '../game/vault50Api';
import {
  VAULT50_DIVISIONS,
  VAULT_50_SKINS,
  type Vault50Division,
  type Vault50SkinDef,
} from '../game/vault50Catalog';

interface Vault50ScreenProps {
  save: PlayerSave;
  onEconomyUpdate: (snap: PlayerEconomySnapshot) => void;
  onCosmeticsUnlocked: (ids: string[]) => void;
  onEquipSkin: (skinId: string) => void;
  onToast: (msg: string) => void;
  isTrialAccount?: boolean;
}

function disposeHierarchy(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry && typeof mesh.geometry.dispose === 'function') mesh.geometry.dispose();
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => m && typeof m.dispose === 'function' && m.dispose());
    } else if (mat && typeof mat.dispose === 'function') {
      mat.dispose();
    }
  });
}

type CamView = 'full' | 'back' | 'helmet';
const CAM_VIEWS: Record<CamView, { yaw: number; pitch: number; dist: number; targetY: number }> = {
  full: { yaw: 0.25, pitch: 0.14, dist: 3.55, targetY: 1.04 },
  back: { yaw: Math.PI, pitch: 0.16, dist: 3.3, targetY: 1.08 },
  helmet: { yaw: 0.16, pitch: 0.1, dist: 1.65, targetY: 1.58 },
};

const SUPER_ANIMS: Array<{ id: StudioAnimMode; ar: string; en: string }> = [
  { id: 'super_ascend', ar: 'صعود خارق', en: 'Ascend' },
  { id: 'super_slash', ar: 'ضربة الأسطورة', en: 'Slash' },
  { id: 'super_meteor', ar: 'هبوط النيزك', en: 'Meteor' },
  { id: 'super_glitch', ar: 'انفجار بان', en: 'BAN Glitch' },
  { id: 'super_throne', ar: 'وقفة الإمبراطور', en: 'Throne' },
  { id: 'super_nova', ar: 'انفجار النوفا', en: 'Nova' },
  { id: 'idle', ar: 'عادي', en: 'Idle' },
];

export const Vault50Screen: React.FC<Vault50ScreenProps> = ({
  save,
  onEconomyUpdate,
  onCosmeticsUnlocked,
  onEquipSkin,
  onToast,
  isTrialAccount = false,
}) => {
  const lang = save.settings.language;
  const [selectedId, setSelectedId] = useState<string>(VAULT_50_SKINS[0].id);
  const [division, setDivision] = useState<'all' | Vault50Division>('all');
  const [query, setQuery] = useState('');
  const [serverOwned, setServerOwned] = useState<string[]>([]);
  const [redeemInput, setRedeemInput] = useState('');
  const [redeemBusy, setRedeemBusy] = useState(false);
  const [redeemMsg, setRedeemMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [camView, setCamView] = useState<CamView>('full');
  const [selectedAnim, setSelectedAnim] = useState<StudioAnimMode>('super_ascend');

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const stageGroupRef = useRef<THREE.Group | null>(null);
  const rigRef = useRef<HeroRig | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const autoRotateRef = useRef(autoRotate);
  const selectedAnimRef = useRef<StudioAnimMode>(selectedAnim);
  const targetCamRef = useRef({ ...CAM_VIEWS.full });
  const curCamRef = useRef({ ...CAM_VIEWS.full });
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    selectedAnimRef.current = selectedAnim;
  }, [selectedAnim]);

  const loadCatalog = useCallback(async () => {
    try {
      const res = await vault50Api.getCatalog(save.id);
      setServerOwned(res.skins.filter((s) => s.owned).map((s) => s.id));
    } catch {
      // Fallback to local save ownership
    }
  }, [save.id]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const ownedSet = useMemo(() => {
    if (isTrialAccount) return new Set<string>(save.ownedCosmetics);
    return new Set<string>([...serverOwned, ...save.ownedCosmetics]);
  }, [isTrialAccount, serverOwned, save.ownedCosmetics]);

  const filteredSkins = useMemo<Vault50SkinDef[]>(() => {
    const q = query.trim().toLowerCase();
    return VAULT_50_SKINS.filter((s) => {
      if (division !== 'all' && s.division !== division) return false;
      if (!q) return true;
      return (
        s.name.en.toLowerCase().includes(q) ||
        s.name.ar.toLowerCase().includes(q) ||
        s.codeLabel.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q)
      );
    });
  }, [division, query]);

  const selectedSkin = useMemo(() => {
    return VAULT_50_SKINS.find((s) => s.id === selectedId) ?? VAULT_50_SKINS[0];
  }, [selectedId]);

  const ownedCount = useMemo(
    () => VAULT_50_SKINS.filter((s) => ownedSet.has(s.id)).length,
    [ownedSet],
  );

  // Initialize isolated Three.js preview canvas
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070811);
    scene.fog = new THREE.FogExp2(0x070811, 0.06);

    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 50);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;

    let isSoftwareGl = false;
    try {
      const gl = renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        const s = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '').toLowerCase();
        isSoftwareGl = /swiftshader|llvmpipe|software/.test(s);
      }
    } catch {
      isSoftwareGl = false;
    }
    renderer.shadowMap.enabled = !isSoftwareGl;
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = new RoomEnvironment();
    const envTex = pmrem.fromScene(env, 0.04);
    scene.environment = envTex.texture;
    env.dispose();

    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x090814, 0.9));
    const key = new THREE.DirectionalLight(0xfffbeb, 2.0);
    key.position.set(3, 5, 4);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x818cf8, 2.3);
    rim.position.set(-2, 3.6, -4);
    scene.add(rim);
    rimLightRef.current = rim;

    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(1.12, 1.32, 0.14, 48),
      new THREE.MeshStandardMaterial({ color: 0x0c0f1a, metalness: 0.85, roughness: 0.25 }),
    );
    ped.position.y = -0.07;
    scene.add(ped);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.12, 0.02, 10, 64),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        metalness: 0.9,
        roughness: 0.2,
        emissive: 0x6366f1,
        emissiveIntensity: 0.55,
      }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ring);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);
    stageGroupRef.current = stageGroup;

    const ro = new ResizeObserver(() => {
      if (!host) return;
      const cw = Math.max(1, host.clientWidth);
      const ch = Math.max(1, host.clientHeight);
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch);
    });
    ro.observe(host);

    const dom = renderer.domElement;
    const onDown = (e: PointerEvent) => {
      dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
      setAutoRotate(false);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      targetCamRef.current.yaw -= dx * 0.0085;
      targetCamRef.current.pitch = Math.max(-0.12, Math.min(0.55, targetCamRef.current.pitch + dy * 0.005));
    };
    const onUp = () => {
      dragRef.current.active = false;
    };
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const clock = new THREE.Clock();
    let rafId = 0;
    const loop = () => {
      rafId = window.requestAnimationFrame(loop);
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.elapsedTime;
      if (autoRotateRef.current && !dragRef.current.active) {
        targetCamRef.current.yaw += dt * 0.35;
      }
      const k = 1 - Math.exp(-8 * dt);
      const c = curCamRef.current;
      const tc = targetCamRef.current;
      c.yaw += (tc.yaw - c.yaw) * k;
      c.pitch += (tc.pitch - c.pitch) * k;
      c.dist += (tc.dist - c.dist) * k;
      c.targetY += (tc.targetY - c.targetY) * k;
      camera.position.set(
        Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist,
        c.targetY + Math.sin(c.pitch) * c.dist,
        Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist,
      );
      camera.lookAt(0, c.targetY, 0);
      if (rigRef.current) {
        const anim = selectedAnimRef.current;
        animateHeroRig(rigRef.current, t, {
          speed: 0,
          grounded: anim !== 'super_ascend' && anim !== 'super_meteor' && anim !== 'super_nova',
          lobbyIdle: true,
          studioAnim: anim === 'idle' ? undefined : anim,
          lobbyEntranceAge: 99,
        });
      }
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (rigRef.current) {
        disposeHierarchy(rigRef.current.group);
        rigRef.current = null;
      }
      ped.geometry.dispose();
      ring.geometry.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, []);

  // Swap live 3D rig whenever selected skin changes
  useEffect(() => {
    const sg = stageGroupRef.current;
    if (!sg) return;
    if (rigRef.current) {
      sg.remove(rigRef.current.group);
      disposeHierarchy(rigRef.current.group);
      rigRef.current = null;
    }
    const rig = createHeroRig({
      skinId: selectedSkin.id,
      showShadow: true,
    });
    sg.add(rig.group);
    rigRef.current = rig;
    if (rimLightRef.current) rimLightRef.current.color.set(selectedSkin.accent);
  }, [selectedSkin]);

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = redeemInput.trim().toUpperCase();
    if (!code) return;
    setRedeemBusy(true);
    setRedeemMsg(null);
    try {
      const res = await vault50Api.redeemCode(save.id, code, save.displayName);
      onEconomyUpdate(res.economySnapshot);
      onCosmeticsUnlocked([res.unlockedCosmeticId]);
      setServerOwned((prev) => Array.from(new Set([...prev, res.unlockedCosmeticId])));
      setSelectedId(res.unlockedCosmeticId);
      setRedeemInput('');
      setRedeemMsg({ ok: true, text: res.message[lang] });
      onToast(res.message[lang]);
    } catch (err) {
      const msg =
        err instanceof Vault50ApiError
          ? err.localized[lang]
          : lang === 'ar'
            ? 'تعذر التحقق من الكود.'
            : 'Redeem failed.';
      setRedeemMsg({ ok: false, text: msg });
    } finally {
      setRedeemBusy(false);
    }
  };

  const setView = (v: CamView) => {
    setCamView(v);
    targetCamRef.current = { ...CAM_VIEWS[v] };
    if (v !== 'full') setAutoRotate(false);
  };

  const isOwned = ownedSet.has(selectedSkin.id);

  return (
    <div className="fixed inset-0 z-20 pt-11 sm:pt-14 bg-[#070811] text-white flex flex-col lg:flex-row overflow-hidden">
      {/* Left / Main 3D Live Preview Stage */}
      <div className="relative flex-1 min-h-[38vh] lg:min-h-0">
        <div ref={canvasHostRef} className="absolute inset-0 cursor-grab active:cursor-grabbing" />

        {/* Selected Skin Overlay Badge (opaque obsidian, NO backdrop-blur) */}
        <div className="pointer-events-none absolute top-3 start-3 sm:top-4 sm:start-5 z-10 max-w-xs">
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#0c0f1d] border border-amber-400/50 text-[10px] font-black text-amber-300 tracking-wider">
            <Lock className="w-3 h-3" />
            <span>
              {lang === 'ar'
                ? `${selectedSkin.codeLabel} · غير منزّل — للأكواد فقط`
                : `${selectedSkin.codeLabel} · UNRELEASED CODE ONLY`}
            </span>
          </div>
          <h2 className="mt-1.5 font-display font-black text-xl sm:text-3xl leading-tight drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)]">
            {selectedSkin.name[lang]}
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-200/90 mt-1 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
            {selectedSkin.description[lang]}
          </p>
        </div>

        {/* Camera Presets */}
        <div className="absolute top-3 end-3 sm:top-4 sm:end-5 z-10 flex items-center gap-1">
          {(['full', 'back', 'helmet'] as CamView[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={`px-2 py-1 rounded text-[10px] font-bold border ${
                camView === v
                  ? 'bg-amber-400 text-[#090710] border-amber-300'
                  : 'bg-[#0c0f1d] text-slate-200 border-white/15'
              }`}
            >
              {v === 'full' ? (lang === 'ar' ? 'كامل' : 'Full') : v === 'back' ? (lang === 'ar' ? 'خلف' : 'Back') : (lang === 'ar' ? 'الخوذة' : 'Helm')}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setAutoRotate((a) => !a)}
            className="px-2 py-1 rounded text-[10px] font-bold border bg-[#0c0f1d] text-amber-200 border-white/15 flex items-center gap-1"
          >
            {autoRotate ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>360°</span>
          </button>
        </div>

        {/* Action Button & Super Animations Bar */}
        <div className="absolute bottom-3 inset-x-3 sm:bottom-4 sm:inset-x-5 z-10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {isOwned ? (
              <button
                type="button"
                onClick={() => {
                  onEquipSkin(selectedSkin.id);
                  onToast(
                    lang === 'ar'
                      ? `تم تجهيز ${selectedSkin.name.ar}!`
                      : `Equipped ${selectedSkin.name.en}!`,
                  );
                }}
                className="px-4 py-2 rounded-xl bg-amber-400 text-[#090710] font-black text-xs flex items-center gap-1.5 shadow-xl"
              >
                <Check className="w-4 h-4" />
                <span>
                  {save.equipped.skinId === selectedSkin.id
                    ? lang === 'ar' ? 'مجهّز الآن ✓' : 'Equipped ✓'
                    : lang === 'ar' ? 'تجهيز السكن' : 'Equip Skin'}
                </span>
              </button>
            ) : (
              <div className="px-3.5 py-2 rounded-xl bg-[#0c0f1d] border border-amber-400/45 text-amber-200 text-xs font-bold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-amber-300" />
                <span>
                  {lang === 'ar'
                    ? 'يُفتح حصرياً بكود YVLT (غير متوفر في المتجر)'
                    : 'Code-only vault item (not in Shop)'}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 overflow-x-auto yos-scroll max-w-full">
            {SUPER_ANIMS.map((an) => {
              const active = selectedAnim === an.id;
              return (
                <button
                  key={an.id}
                  type="button"
                  onClick={() => setSelectedAnim(an.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[10px] font-black whitespace-nowrap shrink-0 border transition-colors ${
                    active
                      ? 'bg-rose-500 text-white border-amber-300'
                      : 'bg-[#0c0f1d] text-slate-200 border-white/15 hover:border-amber-400/60'
                  }`}
                >
                  {lang === 'ar' ? an.ar : an.en}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Panel: Redeem Box + Search + 50 Skins Grid */}
      <aside className="w-full lg:w-[440px] xl:w-[490px] bg-[#0a0d18] border-t lg:border-t-0 lg:border-s border-amber-400/25 flex flex-col max-h-[56vh] lg:max-h-full">
        {/* Header + Redeem Form */}
        <div className="p-3.5 border-b border-white/10 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-black text-sm text-amber-300">
                {lang === 'ar' ? 'خزنة الـ50 سكن أسطوري (للأكواد فقط)' : 'VAULT 50 — Unreleased Code-Only Skins'}
              </h3>
              <p className="text-[10px] text-slate-400">
                {lang === 'ar'
                  ? `تم فتح ${ownedCount} من أصل 50 سكن حصري غير منزّل في المتجر.`
                  : `${ownedCount} / 50 unreleased legendary skins unlocked.`}
              </p>
            </div>
            <span className="px-2 py-1 rounded-md bg-amber-400/15 border border-amber-400/40 font-mono text-xs font-black text-amber-300">
              {ownedCount}/50
            </span>
          </div>

          <form onSubmit={handleRedeem} className="flex gap-1.5">
            <div className="relative flex-1 min-w-0">
              <KeyRound className="w-3.5 h-3.5 text-amber-300 absolute top-2.5 start-2.5 pointer-events-none" />
              <input
                value={redeemInput}
                onChange={(e) => setRedeemInput(e.target.value)}
                placeholder="YVLT-XXXX-XXXX-XXXX"
                className="w-full ps-8 pe-2.5 py-2 rounded-lg bg-[#060811] border border-white/15 font-mono text-[11px] text-white uppercase outline-none focus:border-amber-400"
              />
            </div>
            <button
              type="submit"
              disabled={redeemBusy}
              className="px-3.5 py-2 rounded-lg bg-amber-400 text-[#090710] font-black text-xs disabled:opacity-50"
            >
              {redeemBusy ? '...' : lang === 'ar' ? 'استرداد' : 'Redeem'}
            </button>
          </form>
          {redeemMsg && (
            <div className={`text-[11px] font-bold ${redeemMsg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
              {redeemMsg.text}
            </div>
          )}

          {/* Search & Division Filter */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute top-2 start-2.5 pointer-events-none" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === 'ar' ? 'ابحث باسم السكن أو الرقم (VAULT 01...)' : 'Search skin name or VAULT 01...'}
              className="w-full ps-8 pe-3 py-1.5 rounded-lg bg-[#060811] border border-white/10 text-[11px] text-white outline-none focus:border-purple-400"
            />
          </div>

          <div className="flex gap-1 overflow-x-auto yos-scroll pb-0.5">
            <button
              type="button"
              onClick={() => setDivision('all')}
              className={`px-2 py-1 rounded text-[10px] font-bold whitespace-nowrap shrink-0 border ${
                division === 'all'
                  ? 'bg-white text-[#090710] border-white'
                  : 'bg-[#060811] text-slate-300 border-white/10'
              }`}
            >
              {lang === 'ar' ? 'الكل (50)' : 'All (50)'}
            </button>
            {VAULT50_DIVISIONS.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDivision(d.id)}
                className={`px-2 py-1 rounded text-[10px] font-bold whitespace-nowrap shrink-0 border ${
                  division === d.id
                    ? 'bg-amber-400 text-[#090710] border-amber-300'
                    : 'bg-[#060811] text-slate-300 border-white/10'
                }`}
              >
                {lang === 'ar' ? d.ar : d.en}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable 50-Skin Grid */}
        <div className="flex-1 overflow-y-auto yos-scroll p-3 grid grid-cols-2 gap-2">
          {filteredSkins.map((s) => {
            const active = s.id === selectedSkin.id;
            const owned = ownedSet.has(s.id);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedId(s.id)}
                className={`p-2.5 rounded-xl border text-start transition-colors ${
                  active
                    ? 'bg-[#171c33] border-amber-400'
                    : 'bg-[#0e1222] border-white/10 hover:border-purple-400/50'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="font-mono text-[9.5px] font-black text-amber-300">
                    {s.codeLabel}
                  </span>
                  {owned ? (
                    <span className="text-[9px] font-black text-emerald-300">
                      {lang === 'ar' ? 'مفتوح' : 'OWNED'}
                    </span>
                  ) : (
                    <Lock className="w-3 h-3 text-slate-400" />
                  )}
                </div>
                <div className="font-extrabold text-[11px] text-white leading-snug line-clamp-2">
                  {s.name[lang]}
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    <span className="w-3 h-3 rounded-sm border border-white/25" style={{ backgroundColor: s.primary }} />
                    <span className="w-3 h-3 rounded-sm border border-white/25" style={{ backgroundColor: s.secondary }} />
                    <span className="w-3 h-3 rounded-sm border border-white/25" style={{ backgroundColor: s.accent }} />
                  </div>
                  <span className="text-[9px] font-bold text-slate-400 uppercase">{s.backAddon.replace('_', ' ')}</span>
                </div>
              </button>
            );
          })}
        </div>
      </aside>
    </div>
  );
};
