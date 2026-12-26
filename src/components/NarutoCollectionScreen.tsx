import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ArrowLeft, Check, Eye, Flame, Shield, Sparkles, Swords, Wind, Zap } from 'lucide-react';
import {
  animateNarutoRig,
  applyNarutoForm,
  buildNarutoHeroRig,
  type NarutoFormId,
} from '../game/narutoModel';
import type { HeroRig, StudioAnimMode } from '../game/characterModel';
import { detectSoftwareWebGL, scheduleAfterDraw } from '../game/threeUtils';
import type { Language, PlayerSave } from '../game/types';

interface NarutoCollectionScreenProps {
  lang: Language;
  save: PlayerSave;
  onBack: () => void;
  onEquipFullSet: (form: NarutoFormId) => void;
  onSelectForm: (form: NarutoFormId) => void;
  onToast: (msg: string) => void;
}

const NARUTO_ANIMS: Array<{
  id: StudioAnimMode;
  ar: string;
  en: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'naruto_idle', ar: 'وقفة النينجا', en: 'IDLE', icon: Shield },
  { id: 'naruto_walk', ar: 'مشية النينجا', en: 'WALK', icon: Wind },
  { id: 'naruto_run', ar: 'ركض كونوها', en: 'NINJA RUN', icon: Wind },
  { id: 'naruto_rasengan', ar: 'راسينغان', en: 'RASENGAN', icon: Zap },
  { id: 'naruto_sage', ar: 'طور الناسك', en: 'SAGE MODE', icon: Eye },
  { id: 'naruto_kurama', ar: 'ارتباط كوراما', en: 'KURAMA LINK', icon: Flame },
  { id: 'naruto_baryon', ar: 'طور باريون', en: 'BARYON MODE', icon: Sparkles },
  { id: 'naruto_victory', ar: 'الانتصار الأسطوري', en: 'VICTORY', icon: Swords },
];

const SET_PIECES = [
  { id: 'skin_naruto', slotAr: 'سكن', slotEn: 'SKIN', ar: 'ناروتو أوزوماكي — 4 تحولات', en: 'NARUTO — BARYON & NINE-TAILS', price: 5000 },
  { id: 'back_sage_scroll', slotAr: 'حقيبة ظهر', slotEn: 'BACK BLING', ar: 'لفافة الناسك الكبرى', en: 'SAGE SUMMONING SCROLL', price: 1100 },
  { id: 'pick_truth_staff', slotAr: 'فأس / عصا', slotEn: 'PICKAXE', ar: 'عصا الحكيم والراسينغان', en: 'RASENGAN SAGE STAFF', price: 1500 },
  { id: 'glider_kurama_wings', slotAr: 'مظلة', slotEn: 'GLIDER', ar: 'أجنحة كوراما الذهبية', en: 'KURAMA CHAKRA WINGS', price: 1300 },
  { id: 'emote_sage_awakening', slotAr: 'إيموت', slotEn: 'EMOTE', ar: 'إيقاظ طور الناسك', en: 'SAGE MODE AWAKENING', price: 1400 },
  { id: 'emote_kurama_link', slotAr: 'إيموت', slotEn: 'EMOTE', ar: 'ارتباط كوراما الأسطوري', en: 'KURAMA LINK AWAKENING', price: 2000 },
  { id: 'emote_baryon_awakening', slotAr: 'إيموت', slotEn: 'EMOTE', ar: 'إيقاظ طور باريون', en: 'BARYON MODE AWAKENING', price: 2500 },
  { id: 'wrap_kurama_flare', slotAr: 'مظهر سلاح', slotEn: 'WRAP', ar: 'لهب كوراما الذهبي', en: 'KURAMA CHAKRA FLARE', price: 800 },
];

export const NarutoCollectionScreen: React.FC<NarutoCollectionScreenProps> = ({
  lang,
  save,
  onBack,
  onEquipFullSet,
  onSelectForm,
  onToast,
}) => {
  const isAr = lang === 'ar';
  const initialForm: NarutoFormId =
    save.equipped.custom?.skinStyleVariant === 'naruto_baryon'
      ? 'naruto_baryon'
      : save.equipped.custom?.skinStyleVariant === 'naruto_kurama'
        ? 'naruto_kurama'
        : save.equipped.custom?.skinStyleVariant === 'naruto_sage'
          ? 'naruto_sage'
          : 'naruto_normal';

  const [form, setForm] = useState<NarutoFormId>(initialForm);
  const [anim, setAnim] = useState<StudioAnimMode>(
    initialForm === 'naruto_baryon' ? 'naruto_baryon' : 'naruto_idle',
  );
  const [cameraPreset, setCameraPreset] = useState<'full' | 'face' | 'back'>('full');
  const [flash, setFlash] = useState(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<HeroRig | null>(null);
  const stateRef = useRef({
    form,
    anim,
    cameraPreset,
    yaw: 0.25,
    dragging: false,
    lastX: 0,
  });

  stateRef.current.form = form;
  stateRef.current.anim = anim;
  stateRef.current.cameraPreset = cameraPreset;

  const isOwned = save.ownedCosmetics.includes('skin_naruto');

  const handleSelectTransformation = (target: NarutoFormId) => {
    setForm(target);
    onSelectForm(target);
    if (rigRef.current) applyNarutoForm(rigRef.current, target);
    setFlash(true);
    setTimeout(() => setFlash(false), 380);
    if (target === 'naruto_baryon') setAnim('naruto_baryon');
    else if (target === 'naruto_kurama') setAnim('naruto_kurama');
    else if (target === 'naruto_sage') setAnim('naruto_sage');
    else setAnim('naruto_idle');
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSw = detectSoftwareWebGL();
    const w = Math.max(280, container.clientWidth || 640);
    const h = Math.max(320, container.clientHeight || 560);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSw,
      alpha: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.setPixelRatio(isSw ? 1 : Math.min(window.devicePixelRatio || 1, 1.4));
    renderer.setSize(w, h);
    renderer.setClearColor(0x000000, 0);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 60);
    camera.position.set(0, 1.4, 4.9);
    camera.lookAt(0, 1.15, 0);

    // Dramatic Konoha Sunset + Kurama Chakra Studio Lighting
    scene.add(new THREE.HemisphereLight(0xfef3c7, 0x0f0a06, 1.2));
    const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.25);
    keyLight.position.set(3, 5, 5);
    scene.add(keyLight);
    const backRim = new THREE.PointLight(0xf59e0b, 20, 16);
    backRim.position.set(0, 3.2, -3.5);
    scene.add(backRim);
    const chakraAccent = new THREE.PointLight(0x38bdf8, 12, 14);
    chakraAccent.position.set(-2.5, 2.2, -1.5);
    scene.add(chakraAccent);

    // Hokage Stone Pedestal
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 1.45, 0.14, 40),
      new THREE.MeshStandardMaterial({ color: 0x18120c, metalness: 0.72, roughness: 0.32 }),
    );
    pedestal.position.y = -0.07;
    scene.add(pedestal);
    const ritualRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.28, 0.025, 10, 64),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    );
    ritualRing.rotation.x = Math.PI / 2;
    ritualRing.position.y = 0.01;
    scene.add(ritualRing);

    const rig = buildNarutoHeroRig({
      backblingId: 'back_sage_scroll',
      pickaxeId: 'pick_truth_staff',
      gliderId: 'glider_kurama_wings',
      custom: { skinStyleVariant: stateRef.current.form },
      showShadow: true,
    });
    rigRef.current = rig;
    scene.add(rig.group);
    if (!isSw) renderer.compile(scene, camera);

    const dom = renderer.domElement;
    const onDown = (e: PointerEvent) => {
      stateRef.current.dragging = true;
      stateRef.current.lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!stateRef.current.dragging) return;
      const dx = e.clientX - stateRef.current.lastX;
      stateRef.current.lastX = e.clientX;
      stateRef.current.yaw += dx * 0.012;
    };
    const onUp = () => {
      stateRef.current.dragging = false;
    };
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const nw = Math.max(240, container.clientWidth || 640);
      const nh = Math.max(260, container.clientHeight || 560);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(container);

    let frameId = 0;
    let disposed = false;
    const startTime = performance.now();

    const tick = () => {
      if (disposed) return;
      const t = (performance.now() - startTime) * 0.001;
      const st = stateRef.current;

      const isHuge = st.anim === 'naruto_kurama' || st.anim === 'naruto_victory';
      let targetZ = isHuge ? 6.8 : 4.9;
      let targetY = isHuge ? 1.9 : 1.38;
      let lookY = isHuge ? 1.55 : 1.15;

      if (st.cameraPreset === 'face') {
        targetZ = 1.65;
        targetY = 1.79;
        lookY = 1.78;
        st.yaw = THREE.MathUtils.lerp(st.yaw, 0, 0.08);
      } else if (st.cameraPreset === 'back') {
        st.yaw = THREE.MathUtils.lerp(st.yaw, Math.PI, 0.08);
        targetZ = 4.6;
        targetY = 1.45;
      }

      camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetZ, 0.08);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetY, 0.08);
      camera.lookAt(0, lookY, 0);

      rig.group.rotation.y = st.yaw;
      backRim.color.setHex(
        st.form === 'naruto_baryon'
          ? 0xef4444
          : st.form === 'naruto_kurama'
            ? 0xfbbf24
            : st.form === 'naruto_sage'
              ? 0xf97316
              : 0x38bdf8,
      );
      ritualRing.rotation.z = t * 0.35;

      animateNarutoRig(rig, t, {
        speed: st.anim === 'naruto_run' ? 12 : st.anim === 'naruto_walk' ? 4 : 0,
        grounded: true,
        lobbyIdle: true,
        studioAnim: st.anim,
      });

      renderer.render(scene, camera);
      if (isSw) {
        scheduleAfterDraw(renderer, tick, (id) => {
          frameId = id;
        });
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderer.dispose();
    };
  }, []);

  const accentHex =
    form === 'naruto_baryon'
      ? '#ef4444'
      : form === 'naruto_kurama'
        ? '#fbbf24'
        : form === 'naruto_sage'
          ? '#f97316'
          : '#38bdf8';

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#0c0704] text-white select-none font-sans">
      {/* Warm Konoha / Baryon / Nine-Tails Chakra Backdrop */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            form === 'naruto_baryon'
              ? 'radial-gradient(circle at 55% 40%, rgba(220,38,38,0.38), rgba(16,4,4,0.97) 72%)'
              : form === 'naruto_kurama'
                ? 'radial-gradient(circle at 55% 40%, rgba(245,158,11,0.34), rgba(15,8,3,0.96) 72%)'
                : form === 'naruto_sage'
                  ? 'radial-gradient(circle at 55% 40%, rgba(234,88,12,0.3), rgba(14,7,5,0.96) 72%)'
                  : 'radial-gradient(circle at 55% 40%, rgba(56,189,248,0.22), rgba(10,12,20,0.96) 72%)',
        }}
      />

      {/* Transformation Flash Burst */}
      {flash && (
        <div
          className="absolute inset-0 z-30 pointer-events-none animate-pulse"
          style={{
            background:
              form === 'naruto_baryon'
                ? 'radial-gradient(circle, rgba(239,68,68,0.72), transparent 68%)'
                : form === 'naruto_kurama'
                  ? 'radial-gradient(circle, rgba(254,240,138,0.72), transparent 68%)'
                  : 'radial-gradient(circle, rgba(251,146,60,0.6), transparent 68%)',
          }}
        />
      )}

      {/* Top Header Bar */}
      <div className="relative z-20 flex items-center justify-between px-4 sm:px-8 pt-4 pb-2">
        <button
          onClick={onBack}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-black/75 border border-amber-400/40 hover:border-amber-300 text-amber-100 text-xs sm:text-sm font-black transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isAr ? 'العودة للوبي' : 'BACK TO LOBBY'}</span>
        </button>

        <div className="text-center">
          <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/60 text-[10px] font-black tracking-[0.2em] text-amber-200 uppercase">
            <span>ULTRA SECRET MYTHIC</span>
            <span>•</span>
            <span>{isAr ? '4 تحولات أسطورية' : '4 TRANSFORMATIONS'}</span>
          </div>
          <h1 className="text-lg sm:text-2xl font-black tracking-wider mt-1 text-white drop-shadow-[0_2px_10px_rgba(245,158,11,0.7)]">
            {isAr ? 'ناروتو أوزوماكي — باريون وكوراما' : 'NARUTO UZUMAKI — BARYON & KURAMA'}
          </h1>
        </div>

        <button
          onClick={() => {
            onEquipFullSet(form);
            onToast(
              isAr
                ? `تم تجهيز ناروتو (${form === 'naruto_baryon' ? 'طور باريون' : form === 'naruto_kurama' ? 'ارتباط كوراما' : form === 'naruto_sage' ? 'طور الناسك' : 'العادي'}) والمجموعة بالكامل!`
                : `Equipped full Naruto set!`,
            );
          }}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 text-black text-xs sm:text-sm font-black shadow-[0_0_20px_rgba(245,158,11,0.5)] transition-all"
        >
          <Check className="w-4 h-4" />
          <span>{isOwned ? (isAr ? 'تجهيز المجموعة الكاملة' : 'EQUIP FULL SET') : (isAr ? 'معاينة وتجهيز' : 'EQUIP SET')}</span>
        </button>
      </div>

      {/* Main 3D Stage & Side Panels */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 h-[calc(100vh-84px)] px-4 sm:px-6 pb-4 gap-3">
        {/* Left Controls: 4 Transformations + Camera + Animations */}
        <div className="lg:col-span-3 flex flex-col justify-between gap-3 py-2 overflow-y-auto">
          <div className="p-3.5 rounded-2xl bg-black/75 border border-amber-400/35 space-y-2.5">
            <div className="text-[11px] font-black tracking-widest text-amber-300 uppercase">
              {isAr ? 'التحولات الأربعة (اضغط للتحول فوراً)' : '4 TRANSFORMATIONS'}
            </div>

            <div className="flex flex-col gap-2">
              <button
                onClick={() => handleSelectTransformation('naruto_normal')}
                className={`py-2 px-3 rounded-xl text-xs font-black border text-right flex items-center justify-between transition-all ${
                  form === 'naruto_normal'
                    ? 'bg-sky-500/25 border-sky-400 text-white shadow-[0_0_12px_rgba(56,189,248,0.45)]'
                    : 'bg-white/5 border-white/15 text-slate-300 hover:bg-white/10'
                }`}
              >
                <span>{isAr ? '1. ناروتو العادي' : '1. NORMAL NARUTO'}</span>
                <span className="text-[10px] text-sky-300">{isAr ? 'بدلة شيبودن' : 'SHINOBI'}</span>
              </button>

              <button
                onClick={() => handleSelectTransformation('naruto_sage')}
                className={`py-2 px-3 rounded-xl text-xs font-black border text-right flex items-center justify-between transition-all ${
                  form === 'naruto_sage'
                    ? 'bg-orange-600/30 border-orange-400 text-white shadow-[0_0_14px_rgba(249,115,22,0.5)]'
                    : 'bg-white/5 border-white/15 text-slate-300 hover:bg-white/10'
                }`}
              >
                <span>{isAr ? '2. طور الناسك' : '2. SAGE MODE'}</span>
                <span className="text-[10px] text-orange-300">{isAr ? 'عباءة + عيون الضفدع' : 'SENJUTSU'}</span>
              </button>

              <button
                onClick={() => handleSelectTransformation('naruto_kurama')}
                className={`py-2 px-3 rounded-xl text-xs font-black border text-right flex items-center justify-between transition-all ${
                  form === 'naruto_kurama'
                    ? 'bg-amber-500/30 border-amber-300 text-amber-100 shadow-[0_0_18px_rgba(251,191,36,0.6)]'
                    : 'bg-white/5 border-white/15 text-slate-300 hover:bg-white/10'
                }`}
              >
                <span>{isAr ? '3. ارتباط مع كوراما' : '3. KURAMA LINK MODE'}</span>
                <span className="text-[10px] text-yellow-300">{isAr ? 'كرات الحقيقة' : 'SIX PATHS'}</span>
              </button>

              <button
                onClick={() => handleSelectTransformation('naruto_baryon')}
                className={`py-2 px-3 rounded-xl text-xs font-black border text-right flex items-center justify-between transition-all ${
                  form === 'naruto_baryon'
                    ? 'bg-red-600/35 border-red-400 text-red-100 shadow-[0_0_20px_rgba(239,68,68,0.65)]'
                    : 'bg-white/5 border-white/15 text-slate-300 hover:bg-white/10'
                }`}
              >
                <span>{isAr ? '4. طور باريون' : '4. BARYON MODE'}</span>
                <span className="text-[10px] text-red-300">{isAr ? '9 ذيول قرمزية' : 'BARYON'}</span>
              </button>
            </div>

            <div className="pt-2 border-t border-white/10">
              <div className="text-[10px] font-bold text-slate-400 mb-1.5 uppercase">
                {isAr ? 'زوايا الكاميرا (اسحب للدوران 360°)' : 'CAMERA (DRAG 360°)'}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['full', isAr ? 'الكل' : 'FULL'],
                    ['face', isAr ? 'العيون' : 'EYES'],
                    ['back', isAr ? 'الذيول/الخلف' : 'BACK'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setCameraPreset(id)}
                    className={`py-1.5 rounded-lg text-[11px] font-bold border transition-all ${
                      cameraPreset === id
                        ? 'bg-amber-500 text-black border-amber-300'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Animations Grid */}
          <div className="p-3.5 rounded-2xl bg-black/75 border border-white/15 space-y-2">
            <div className="text-[11px] font-black tracking-widest text-amber-300 uppercase">
              {isAr ? 'الحركات وقدرات كوراما' : 'ANIMATIONS & KURAMA'}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {NARUTO_ANIMS.map((an) => {
                const Icon = an.icon;
                const active = anim === an.id;
                return (
                  <button
                    key={an.id}
                    onClick={() => {
                      setAnim(an.id);
                      if (an.id === 'naruto_sage' && form !== 'naruto_sage') {
                        handleSelectTransformation('naruto_sage');
                      } else if (an.id === 'naruto_kurama' && form !== 'naruto_kurama') {
                        handleSelectTransformation('naruto_kurama');
                      } else if (an.id === 'naruto_baryon' && form !== 'naruto_baryon') {
                        handleSelectTransformation('naruto_baryon');
                      }
                    }}
                    className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-bold border transition-all ${
                      active
                        ? 'bg-amber-500/30 border-amber-400 text-white shadow-[0_0_12px_rgba(245,158,11,0.45)]'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                    <span className="truncate">{isAr ? an.ar : an.en}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Center 3D Model Canvas */}
        <div className="lg:col-span-6 relative flex flex-col items-center justify-center min-h-[340px]">
          <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
          <div
            className="pointer-events-none absolute bottom-2 px-4 py-1 rounded-full bg-black/75 border text-[11px] font-bold"
            style={{ borderColor: accentHex, color: accentHex }}
          >
            {form === 'naruto_baryon'
              ? isAr
                ? 'طور باريون — الطاقة القرمزية القصوى مفعّلة'
                : 'BARYON MODE ACTIVE'
              : form === 'naruto_kurama'
                ? isAr
                  ? 'وضع ارتباط كوراما — الحكيم السادس وكرات الحقيقة'
                  : 'KURAMA LINK MODE ACTIVE'
                : form === 'naruto_sage'
                  ? isAr
                    ? 'طور الناسك — طاقة الطبيعة مفعّلة'
                    : 'SAGE MODE ACTIVE'
                  : isAr
                    ? 'اسحب بالماوس للدوران 360° • اختر أي تحول'
                    : 'DRAG TO ORBIT 360° • PICK ANY FORM'}
          </div>
        </div>

        {/* Right Panel: Forbidden Collection Items */}
        <div className="lg:col-span-3 flex flex-col gap-2 py-2 overflow-y-auto">
          <div className="p-3.5 rounded-2xl bg-black/75 border border-amber-400/35 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black tracking-widest text-amber-300 uppercase">
                {isAr ? 'مجموعة ناروتو الأسطورية' : 'NINE-TAILS COLLECTION'}
              </span>
              <span className="text-[10px] font-black px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200">
                {SET_PIECES.filter((p) => save.ownedCosmetics.includes(p.id)).length}/{SET_PIECES.length}
              </span>
            </div>

            <div className="space-y-1.5">
              {SET_PIECES.map((item) => {
                const owned = save.ownedCosmetics.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/10"
                  >
                    <div className="min-w-0">
                      <div className="text-[9.5px] font-black text-amber-300 uppercase">
                        {isAr ? item.slotAr : item.slotEn}
                      </div>
                      <div className="text-xs font-bold text-white truncate">
                        {isAr ? item.ar : item.en}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 text-[10px] font-black px-2 py-0.5 rounded ${
                        owned
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                          : 'bg-amber-500/15 text-amber-300 border border-amber-400/30'
                      }`}
                    >
                      {owned ? (isAr ? 'مملوك' : 'OWNED') : `${item.price}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
