import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ArrowLeft, Check, Eye, Flame, Repeat, Shield, Sparkles, Swords, Wind } from 'lucide-react';
import {
  animateItachiRig,
  applyItachiForm,
  buildItachiHeroRig,
  type ItachiFormId,
} from '../game/itachiModel';
import type { HeroRig, StudioAnimMode } from '../game/characterModel';
import { detectSoftwareWebGL, scheduleAfterDraw } from '../game/threeUtils';
import type { Language, PlayerSave } from '../game/types';

interface ItachiCollectionScreenProps {
  lang: Language;
  save: PlayerSave;
  onBack: () => void;
  onEquipFullSet: (form: ItachiFormId) => void;
  onSelectForm: (form: ItachiFormId) => void;
  onToast: (msg: string) => void;
}

const ITACHI_ANIMS: Array<{ id: StudioAnimMode; ar: string; en: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'itachi_idle', ar: 'وقفة هادئة', en: 'IDLE', icon: Shield },
  { id: 'itachi_crow_walk', ar: 'مشية الغراب', en: 'CROW WALK', icon: Wind },
  { id: 'itachi_shadow_run', ar: 'ركض الظل', en: 'SHADOW RUN', icon: Wind },
  { id: 'itachi_sharingan', ar: 'مانجيكيو شارينغان', en: 'MANGEKYO', icon: Eye },
  { id: 'itachi_crows', ar: 'الغربان السوداء', en: 'BLACK CROWS', icon: Sparkles },
  { id: 'itachi_genjutsu', ar: 'جينجوتسو', en: 'GENJUTSU', icon: Eye },
  { id: 'itachi_susanoo', ar: 'سوسانو العملاق', en: 'SUSANOO', icon: Flame },
  { id: 'itachi_victory', ar: 'الانتصار الأسطوري', en: 'VICTORY', icon: Swords },
];

const SET_PIECES = [
  { id: 'skin_itachi', slotAr: 'سكن', slotEn: 'SKIN', ar: 'إيتاتشي — إله الشارينغان', en: 'ITACHI — SHARINGAN GOD', price: 5000 },
  { id: 'back_crow_spirit', slotAr: 'حقيبة ظهر', slotEn: 'BACK BLING', ar: 'روح الغراب', en: 'CROW SPIRIT', price: 1000 },
  { id: 'pick_totsuka_blade', slotAr: 'فأس / سيف', slotEn: 'PICKAXE', ar: 'سيف توتسوكا', en: 'TOTSUKA BLADE', price: 1500 },
  { id: 'glider_crow_storm', slotAr: 'مظلة', slotEn: 'GLIDER', ar: 'عاصفة الغربان', en: 'CROW STORM', price: 1200 },
  { id: 'emote_mangekyo_awakening', slotAr: 'إيموت', slotEn: 'EMOTE', ar: 'إيقاظ المانجيكيو', en: 'MANGEKYO AWAKENING', price: 1400 },
  { id: 'emote_susanoo_awakening', slotAr: 'إيموت', slotEn: 'EMOTE', ar: 'إيقاظ السوسانو', en: 'SUSANOO AWAKENING', price: 2000 },
  { id: 'wrap_akatsuki_flame', slotAr: 'مظهر سلاح', slotEn: 'WRAP', ar: 'لهب الأكاتسوكي', en: 'AKATSUKI FLAME', price: 800 },
];

export const ItachiCollectionScreen: React.FC<ItachiCollectionScreenProps> = ({
  lang,
  save,
  onBack,
  onEquipFullSet,
  onSelectForm,
  onToast,
}) => {
  const isAr = lang === 'ar';
  const initialForm: ItachiFormId =
    save.equipped.custom?.skinStyleVariant === 'itachi_white' ? 'itachi_white' : 'itachi_black';

  const [form, setForm] = useState<ItachiFormId>(initialForm);
  const [anim, setAnim] = useState<StudioAnimMode>('itachi_idle');
  const [cameraPreset, setCameraPreset] = useState<'full' | 'sharingan' | 'back'>('full');
  const [flash, setFlash] = useState(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<HeroRig | null>(null);
  const stateRef = useRef({
    form,
    anim,
    cameraPreset,
    yaw: 0.16,
    dragging: false,
    lastX: 0,
  });

  stateRef.current.form = form;
  stateRef.current.anim = anim;
  stateRef.current.cameraPreset = cameraPreset;

  const isOwned = save.ownedCosmetics.includes('skin_itachi');

  const handleToggleForm = (nextForm?: ItachiFormId) => {
    const target: ItachiFormId = nextForm ?? (form === 'itachi_black' ? 'itachi_white' : 'itachi_black');
    if (target === form) return;
    setFlash(true);
    setForm(target);
    onSelectForm(target);
    if (rigRef.current) {
      applyItachiForm(rigRef.current, target);
    }
    setAnim('itachi_transform');
    window.setTimeout(() => setFlash(false), 380);
    window.setTimeout(() => {
      setAnim((cur) => (cur === 'itachi_transform' ? 'itachi_sharingan' : cur));
    }, 950);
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
    renderer.toneMappingExposure = 1.22;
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

    // Dramatic Japanese Night Blood-Moon Lighting
    scene.add(new THREE.HemisphereLight(0xfecaca, 0x09040a, 1.15));
    const keyLight = new THREE.DirectionalLight(0xfff1f2, 2.2);
    keyLight.position.set(3, 5, 5);
    scene.add(keyLight);
    const moonBackLight = new THREE.PointLight(0xef4444, 22, 16);
    moonBackLight.position.set(0, 3.2, -3.5);
    scene.add(moonBackLight);
    const susanooLight = new THREE.PointLight(0xa855f7, 14, 14);
    susanooLight.position.set(-2.5, 2.2, -1.5);
    scene.add(susanooLight);

    // Crimson Ritual Pedestal Ring
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 1.45, 0.14, 40),
      new THREE.MeshStandardMaterial({ color: 0x09060a, metalness: 0.85, roughness: 0.25 }),
    );
    pedestal.position.y = -0.07;
    scene.add(pedestal);
    const ritualRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.28, 0.025, 10, 64),
      new THREE.MeshBasicMaterial({ color: 0xdc2626 }),
    );
    ritualRing.rotation.x = Math.PI / 2;
    ritualRing.position.y = 0.01;
    scene.add(ritualRing);

    const rig = buildItachiHeroRig({
      backblingId: 'back_crow_spirit',
      pickaxeId: 'pick_totsuka_blade',
      gliderId: 'glider_crow_storm',
      custom: { skinStyleVariant: stateRef.current.form },
      showShadow: true,
    });
    rigRef.current = rig;
    scene.add(rig.group);
    if (!isSw) renderer.compile(scene, camera);

    // Pointer Drag for 360° Rotation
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

      // Update camera preset smoothly
      let targetZ = st.anim === 'itachi_susanoo' || st.anim === 'itachi_victory' ? 6.6 : 4.9;
      let targetY = st.anim === 'itachi_susanoo' || st.anim === 'itachi_victory' ? 1.85 : 1.38;
      let lookY = st.anim === 'itachi_susanoo' || st.anim === 'itachi_victory' ? 1.55 : 1.15;

      if (st.cameraPreset === 'sharingan') {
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
      moonBackLight.color.setHex(st.form === 'itachi_white' ? 0xe2e8f0 : 0xef4444);
      ritualRing.rotation.z = t * 0.35;

      animateItachiRig(rig, t, {
        speed: st.anim === 'itachi_shadow_run' ? 12 : st.anim === 'itachi_crow_walk' ? 4 : 0,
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

  return (
    <div
      className="fixed inset-0 z-50 bg-[#050307] text-white flex flex-col overflow-hidden"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Dramatic Blood Moon / Reference Backdrop */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <img
          src="/assets/aistudio/image_78a89b8a.png"
          alt=""
          className="w-full h-full object-cover opacity-22"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              form === 'itachi_white'
                ? 'radial-gradient(circle at 50% 38%, rgba(226,232,240,0.28) 0%, rgba(15,23,42,0.82) 52%, rgba(5,3,7,0.98) 100%)'
                : 'radial-gradient(circle at 50% 38%, rgba(220,38,38,0.34) 0%, rgba(24,4,12,0.84) 52%, rgba(5,3,7,0.98) 100%)',
          }}
        />
        {/* Giant Japanese Night Moon Circle behind Itachi */}
        <div
          className="absolute left-1/2 top-[34%] -translate-x-1/2 -translate-y-1/2 w-[340px] h-[340px] sm:w-[460px] sm:h-[460px] rounded-full transition-all duration-500"
          style={{
            background:
              form === 'itachi_white'
                ? 'radial-gradient(circle, #f8fafc 0%, #cbd5e1 62%, transparent 72%)'
                : 'radial-gradient(circle, #ef4444 0%, #991b1b 60%, transparent 72%)',
            opacity: 0.42,
            boxShadow:
              form === 'itachi_white'
                ? '0 0 120px rgba(248,250,252,0.45)'
                : '0 0 120px rgba(239,68,68,0.55)',
          }}
        />
        {flash && (
          <div className="absolute inset-0 bg-white/45 mix-blend-screen transition-opacity duration-300" />
        )}
      </div>

      {/* Header */}
      <header className="relative z-20 flex items-center justify-between px-4 sm:px-6 py-3 bg-black/75 border-b border-red-500/35 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBack}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display font-black text-base sm:text-xl tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-red-400 via-white to-red-500 truncate">
                {isAr ? 'إيتاتشي — إله الشارينغان' : 'ITACHI — THE SHARINGAN GOD'}
              </h1>
              <span className="hidden sm:inline-block px-2 py-0.5 rounded bg-red-600/35 border border-red-400/70 text-[10px] font-black text-red-200">
                ULTRA SECRET MYTHIC
              </span>
            </div>
            <div className="text-[11px] text-slate-300 truncate">
              {isAr ? 'المجموعة المحرّمة • تحوّل الأسود والأبيض • الشارينغان • السوسانو' : 'THE FORBIDDEN COLLECTION • BLACK & WHITE • SHARINGAN • SUSANOO'}
            </div>
          </div>
        </div>

        <button
          onClick={() => {
            onEquipFullSet(form);
            onToast(
              isAr
                ? `تم تجهيز مجموعة إيتاتشي (${form === 'itachi_white' ? 'الأبيض' : 'الأسود'}) بالكامل!`
                : `Equipped full Itachi set (${form === 'itachi_white' ? 'White' : 'Black'})!`,
            );
          }}
          className="px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 via-rose-500 to-amber-500 hover:brightness-110 text-white font-black text-xs sm:text-sm flex items-center gap-1.5 shadow-[0_0_24px_rgba(220,38,38,0.55)] shrink-0"
        >
          <Check className="w-4 h-4" />
          <span>{isOwned ? (isAr ? 'تجهيز المجموعة الكاملة' : 'EQUIP FULL SET') : (isAr ? 'معاينة وتجهيز' : 'EQUIP SET')}</span>
        </button>
      </header>

      {/* Main Content */}
      <div className="relative z-10 flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* LEFT: Form Transformation + Camera + Animations */}
        <div className="lg:w-72 shrink-0 p-3 sm:p-4 bg-black/55 border-e border-red-500/20 flex flex-col gap-3 overflow-y-auto yos-scroll">
          {/* BLACK ⇄ WHITE FORM SWITCHER */}
          <div className="p-3 rounded-xl bg-black/70 border border-red-500/35 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-black text-red-300">
              <span>{isAr ? 'التحوّل الثنائي' : 'TWO FORMS'}</span>
              <Repeat className="w-3.5 h-3.5" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleToggleForm('itachi_black')}
                className={`py-2 px-2 rounded-lg text-[11px] font-black border transition-all ${
                  form === 'itachi_black'
                    ? 'bg-gradient-to-b from-red-700 to-black border-red-400 text-white shadow-[0_0_16px_rgba(220,38,38,0.5)]'
                    : 'bg-white/5 border-white/15 text-slate-300'
                }`}
              >
                {isAr ? 'إيتاتشي الأسود' : 'BLACK'}
              </button>
              <button
                onClick={() => handleToggleForm('itachi_white')}
                className={`py-2 px-2 rounded-lg text-[11px] font-black border transition-all ${
                  form === 'itachi_white'
                    ? 'bg-gradient-to-b from-white to-slate-300 border-white text-slate-950 shadow-[0_0_16px_rgba(255,255,255,0.55)]'
                    : 'bg-white/5 border-white/15 text-slate-300'
                }`}
              >
                {isAr ? 'إيتاتشي الأبيض' : 'WHITE'}
              </button>
            </div>
            <button
              onClick={() => handleToggleForm()}
              className="w-full py-1.5 rounded-lg bg-red-600/25 hover:bg-red-600/40 border border-red-400/50 text-[10px] font-black text-red-200"
            >
              {isAr ? '⇄ تحوّل سينمائي الآن' : '⇄ TRANSFORM NOW'}
            </button>
          </div>

          {/* CAMERA PRESETS */}
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'full', ar: '360° كامل', en: '360° FULL' },
                { id: 'sharingan', ar: 'الشارينغان', en: 'EYES' },
                { id: 'back', ar: 'المعطف', en: 'BACK' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                onClick={() => setCameraPreset(p.id)}
                className={`py-1.5 rounded-lg text-[10px] font-black border ${
                  cameraPreset === p.id
                    ? 'bg-red-600 border-red-300 text-white'
                    : 'bg-black/60 border-white/15 text-slate-300'
                }`}
              >
                {p[lang]}
              </button>
            ))}
          </div>

          {/* SPECIAL ANIMATIONS */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-black text-red-300 px-1">
              {isAr ? 'الحركات والقوى الخاصة' : 'SPECIAL ANIMATIONS'}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {ITACHI_ANIMS.map(({ id, ar, en, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setAnim(id)}
                  className={`p-2 rounded-lg text-start border text-[10px] font-black flex items-center gap-1.5 transition-all ${
                    anim === id
                      ? 'bg-gradient-to-r from-red-600/80 to-purple-700/80 border-red-300 text-white'
                      : 'bg-black/60 border-white/10 text-slate-300 hover:border-red-400/50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0 text-red-300" />
                  <span className="truncate">{isAr ? ar : en}</span>
                </button>
              ))}
            </div>
          </div>

          {/* MANGEKYO VISION NOTE */}
          <div className="p-2.5 rounded-xl bg-red-950/40 border border-red-500/35 text-[10px] leading-relaxed text-red-100/90">
            <strong className="text-red-300 block mb-0.5">
              {isAr ? 'قدرة MANGEKYO VISION (متوازنة)' : 'MANGEKYO VISION (Balanced)'}
            </strong>
            {isAr
              ? 'توهج عيون الشارينغان مع مؤشر تكتيكي محدود للخصوم المرئيين فقط لفترة قصيرة ووقت انتظار واضح — لا تكشف خلف الجدران.'
              : 'Glowing Sharingan eyes pulse a brief tactical indicator on visible foes only — never through walls or auto-aim.'}
          </div>
        </div>

        {/* CENTER: OPEN 3D INTERACTIVE 360° STAGE */}
        <div className="flex-1 relative min-h-[340px]">
          <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/75 border border-white/15 text-[10px] font-bold text-slate-300 pointer-events-none">
            {isAr ? 'اسحب للتدوير 360°' : 'Drag to Rotate 360°'}
          </div>
        </div>

        {/* RIGHT: FORBIDDEN COLLECTION SET PIECES */}
        <div className="lg:w-72 shrink-0 p-3 sm:p-4 bg-black/55 border-s border-red-500/20 flex flex-col gap-2 overflow-y-auto yos-scroll">
          <div className="text-[11px] font-black text-red-300 px-1">
            {isAr ? 'قطع المجموعة الحصرية' : 'EXCLUSIVE COSMETIC SET'}
          </div>
          {SET_PIECES.map((piece) => {
            const owned = save.ownedCosmetics.includes(piece.id);
            return (
              <div
                key={piece.id}
                className="p-2.5 rounded-xl bg-black/70 border border-red-500/30 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-[9px] font-black text-amber-300">
                    {isAr ? piece.slotAr : piece.slotEn}
                  </div>
                  <div className="text-xs font-black text-white truncate">
                    {isAr ? piece.ar : piece.en}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-black shrink-0 ${
                    owned ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/50' : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {owned ? (isAr ? 'مملوك' : 'OWNED') : `${piece.price}`}
                </span>
              </div>
            );
          })}
          {/* Reference Poster Preview Card */}
          <div className="mt-auto rounded-xl overflow-hidden border border-red-500/35">
            <img
              src="/assets/aistudio/image_78a89b8a.png"
              alt="Itachi Reference"
              className="w-full h-36 object-cover"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
