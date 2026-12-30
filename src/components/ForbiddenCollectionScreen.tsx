import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Crown,
  Eye,
  Image as ImageIcon,
  KeyRound,
  Lock,
  Palette,
  Play,
  Pause,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  animateHeroRig,
  createHeroRig,
  type HeroRig,
  type StudioAnimMode,
} from '../game/characterModel';

function disposeHierarchy(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => m && typeof m.dispose === 'function' && m.dispose());
    } else if (mat && typeof mat.dispose === 'function') {
      mat.dispose();
    }
  });
}
import type { PlayerEconomySnapshot } from '../game/primeApi';
import type { PlayerSave } from '../game/types';
import {
  yoskiroApi,
  YoskiroApiError,
  type YoskiroOverviewPayload,
  type YoskiroStyleId,
} from '../game/yoskiroApi';

interface ForbiddenCollectionScreenProps {
  save: PlayerSave;
  onEconomyUpdate: (snap: PlayerEconomySnapshot) => void;
  onCosmeticsUnlocked: (ids: string[]) => void;
  onEquipYoskiro: (styleVariant: YoskiroStyleId, skinId: 'skin_yoskiro' | 'skin_yoskiro_queen') => void;
  onSelectStyleVariant: (styleVariant: YoskiroStyleId) => void;
  onReplayIntro: () => void;
  onToast: (msg: string) => void;
  isTrialAccount?: boolean;
}

type DockTab = 'styles' | 'animations' | 'collection' | 'gallery' | 'unlock';
type CameraPreset = 'full' | 'front' | 'side' | 'back' | 'helmet' | 'armor';

const CAMERA_PRESETS: Record<
  CameraPreset,
  { yaw: number; pitch: number; dist: number; targetY: number; labelAr: string; labelEn: string }
> = {
  full: { yaw: 0.24, pitch: 0.14, dist: 3.7, targetY: 1.05, labelAr: 'كامل', labelEn: 'Full' },
  front: { yaw: 0, pitch: 0.1, dist: 3.25, targetY: 1.02, labelAr: 'أمام', labelEn: 'Front' },
  side: { yaw: Math.PI / 2, pitch: 0.1, dist: 3.35, targetY: 1.02, labelAr: 'جانب', labelEn: 'Side' },
  back: { yaw: Math.PI, pitch: 0.14, dist: 3.4, targetY: 1.06, labelAr: 'خلف', labelEn: 'Back' },
  helmet: { yaw: 0.14, pitch: 0.12, dist: 1.52, targetY: 1.66, labelAr: 'الخوذة', labelEn: 'Helmet' },
  armor: { yaw: -0.22, pitch: 0.12, dist: 1.95, targetY: 1.18, labelAr: 'الدرع', labelEn: 'Armor' },
};

const EXCLUSIVE_ANIMATIONS: Array<{ id: StudioAnimMode; ar: string; en: string }> = [
  { id: 'forbidden_idle', ar: 'وقفة محظورة', en: 'Forbidden Idle' },
  { id: 'royal_walk', ar: 'مشية ملكية', en: 'Royal Walk' },
  { id: 'divine_run', ar: 'جري إلهي', en: 'Divine Run' },
  { id: 'god_jump', ar: 'قفزة إلهية', en: 'God Jump' },
  { id: 'eternal_landing', ar: 'هبوط أبدي', en: 'Eternal Landing' },
  { id: 'kings_command', ar: 'أمر الملك (Y)', en: "King's Command" },
  { id: 'forbidden_victory', ar: 'انتصار محظور', en: 'Forbidden Victory' },
  { id: 'yoskiro_ascension', ar: 'صعود يوسكيرو', en: 'Yoskiro Ascension' },
  { id: 'super_ascend', ar: 'صعود خارق', en: 'Super Ascend' },
  { id: 'super_slash', ar: 'ضربة الأسطورة', en: 'Omega Slash' },
  { id: 'super_meteor', ar: 'هبوط النيزك', en: 'Meteor Slam' },
  { id: 'super_glitch', ar: 'انفجار بان', en: 'BAN Glitch' },
  { id: 'super_throne', ar: 'وقفة الإمبراطور', en: 'Imperial Throne' },
  { id: 'super_nova', ar: 'انفجار النوفا', en: 'Nova Burst' },
];

const GALLERY_ASSETS = [
  {
    id: 'loading',
    src: '/src/assets/images/yoskiro_loading_screen_1798117291998.jpg',
    ar: 'شاشة التحميل الرسمية',
    en: 'Official Loading Screen',
  },
  {
    id: 'front',
    src: '/src/assets/images/yoskiro_front_view_1798117292934.jpg',
    ar: 'المنظور الأمامي',
    en: 'Front View',
  },
  {
    id: 'side_back',
    src: '/src/assets/images/yoskiro_side_back_1798117294424.jpg',
    ar: 'المنظور الجانبي والخلفي',
    en: 'Side & Back Views',
  },
  {
    id: 'helmet',
    src: '/src/assets/images/yoskiro_helmet_closeup_1798117294537.jpg',
    ar: 'تفاصيل الخوذة المحظورة',
    en: 'Forbidden Helmet Close-Up',
  },
  {
    id: 'armor',
    src: '/src/assets/images/yoskiro_armor_closeup_1798117294369.jpg',
    ar: 'تفاصيل الدرع والقلب البلوري',
    en: 'Armor & Crystal Core Close-Up',
  },
  {
    id: 'four_styles',
    src: '/src/assets/images/yoskiro_four_styles_1798117296187.jpg',
    ar: 'الأنماط الإلهية الأربعة',
    en: 'Four Divine Styles Lineup',
  },
];

const STYLE_ACCENTS: Record<YoskiroStyleId, { bg: number; rim: number; key: number; ring: string }> = {
  yoskiro_forbidden: { bg: 0x070511, rim: 0xa855f7, key: 0xfde68a, ring: '#d4af37' },
  yoskiro_zero: { bg: 0x06101c, rim: 0x38bdf8, key: 0xe0f2fe, ring: '#38bdf8' },
  yoskiro_dark: { bg: 0x040308, rim: 0x9333ea, key: 0xc084fc, ring: '#9333ea' },
  yoskiro_emperor: { bg: 0x110e0a, rim: 0xfacc15, key: 0xffffff, ring: '#fde047' },
};

const FALLBACK_STYLES: Array<{
  id: YoskiroStyleId;
  nameAr: string;
  nameEn: string;
  color: string;
}> = [
  { id: 'yoskiro_forbidden', nameAr: 'الملك المحظور', nameEn: 'FORBIDDEN KING', color: '#a855f7' },
  { id: 'yoskiro_zero', nameAr: 'الصفر المطلق', nameEn: 'ABSOLUTE ZERO', color: '#38bdf8' },
  { id: 'yoskiro_dark', nameAr: 'الصعود المظلم', nameEn: 'DARK ASCENSION', color: '#7e22ce' },
  { id: 'yoskiro_emperor', nameAr: 'الإمبراطور الإلهي', nameEn: 'GOD EMPEROR', color: '#eab308' },
];

export const ForbiddenCollectionScreen: React.FC<ForbiddenCollectionScreenProps> = ({
  save,
  onEconomyUpdate,
  onCosmeticsUnlocked,
  onEquipYoskiro,
  onSelectStyleVariant,
  onReplayIntro,
  onToast,
  isTrialAccount = false,
}) => {
  const lang = save.settings.language;
  const initialStyle: YoskiroStyleId =
    save.equipped.custom?.skinStyleVariant === 'yoskiro_zero' ||
    save.equipped.custom?.skinStyleVariant === 'yoskiro_dark' ||
    save.equipped.custom?.skinStyleVariant === 'yoskiro_emperor'
      ? save.equipped.custom.skinStyleVariant
      : 'yoskiro_forbidden';

  const [overview, setOverview] = useState<YoskiroOverviewPayload | null>(null);
  const [selectedSkin, setSelectedSkin] = useState<'skin_yoskiro' | 'skin_yoskiro_queen'>(
    save.equipped.skinId === 'skin_yoskiro_queen' ? 'skin_yoskiro_queen' : 'skin_yoskiro',
  );
  const [selectedStyle, setSelectedStyle] = useState<YoskiroStyleId>(initialStyle);
  const [selectedAnim, setSelectedAnim] = useState<StudioAnimMode>('forbidden_idle');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('full');
  const [autoRotate, setAutoRotate] = useState(true);
  const [dockOpen, setDockOpen] = useState(true);
  const [dockTab, setDockTab] = useState<DockTab>('styles');
  const [lightboxSrc, setLightboxSrc] = useState<{ src: string; label: string } | null>(null);

  const [redeemInput, setRedeemInput] = useState('');
  const [redeemBusy, setRedeemBusy] = useState(false);
  const [redeemMsg, setRedeemMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [vaultBusy, setVaultBusy] = useState(false);
  const [vaultMsg, setVaultMsg] = useState<{ won: boolean; text: string } | null>(null);
  const [cooldownLeftSec, setCooldownLeftSec] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<HeroRig | null>(null);
  const stageGroupRef = useRef<THREE.Group | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const pedestalRingRef = useRef<THREE.Mesh | null>(null);
  const selectedAnimRef = useRef<StudioAnimMode>(selectedAnim);
  const autoRotateRef = useRef<boolean>(autoRotate);
  const targetCamRef = useRef({ ...CAMERA_PRESETS.full });
  const curCamRef = useRef({ ...CAMERA_PRESETS.full });
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    selectedAnimRef.current = selectedAnim;
  }, [selectedAnim]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  const loadOverview = useCallback(async () => {
    try {
      const data = await yoskiroApi.getOverview(save.id);
      setOverview(data);
    } catch {
      // Keep UI previewable even if backend hiccups
    }
  }, [save.id]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    const tick = () => {
      const nextMs = overview?.player.nextRollAtMs ?? 0;
      const left = Math.max(0, Math.ceil((nextMs - Date.now()) / 1000));
      setCooldownLeftSec(left);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [overview?.player.nextRollAtMs]);

  const ownsYoskiro = useMemo(() => {
    return (
      (!isTrialAccount && Boolean(overview?.player.ownsSkin)) ||
      save.ownedCosmetics.includes('skin_yoskiro') ||
      save.ownedCosmetics.includes('skin_yoskiro_queen')
    );
  }, [isTrialAccount, overview?.player.ownsSkin, save.ownedCosmetics]);

  const ownsSelectedSkin = useMemo(() => {
    return (
      save.ownedCosmetics.includes(selectedSkin) ||
      (!isTrialAccount && Boolean(overview?.player.ownedCosmeticIds?.includes(selectedSkin))) ||
      (selectedSkin === 'skin_yoskiro_queen' &&
        ((!isTrialAccount && Boolean(overview?.player.ownsSkin)) || save.ownedCosmetics.includes('skin_yoskiro')))
    );
  }, [isTrialAccount, overview?.player.ownedCosmeticIds, overview?.player.ownsSkin, save.ownedCosmetics, selectedSkin]);

  const applyCameraPreset = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    const p = CAMERA_PRESETS[preset];
    targetCamRef.current = { ...p };
    if (preset !== 'full') setAutoRotate(false);
  }, []);

  // Build isolated Three.js 3D Royal Showcase Scene
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(STYLE_ACCENTS.yoskiro_forbidden.bg);
    scene.fog = new THREE.FogExp2(0x070511, 0.065);
    sceneRef.current = scene;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 60);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;

    // Software WebGL guard
    let isSoftwareGl = false;
    try {
      const gl = renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        const rendererStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '').toLowerCase();
        isSoftwareGl = /swiftshader|llvmpipe|software/.test(rendererStr);
      }
    } catch {
      isSoftwareGl = false;
    }

    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Metallic reflections via RoomEnvironment + PMREMGenerator
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    // Lighting rig: warm key, cool fill, royal violet/gold rim
    const hemi = new THREE.HemisphereLight(0xd8b4fe, 0x0a0714, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfde68a, 2.1);
    keyLight.position.set(3.2, 5.2, 4.0);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 16;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);
    keyLightRef.current = keyLight;

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.85);
    fillLight.position.set(-4.0, 2.6, 2.8);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xa855f7, 2.4);
    rimLight.position.set(-1.5, 3.8, -4.2);
    scene.add(rimLight);
    rimLightRef.current = rimLight;

    // Royal Obsidian Pedestal
    const pedGroup = new THREE.Group();
    const baseGeo = new THREE.CylinderGeometry(1.18, 1.38, 0.16, 48);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x090710,
      metalness: 0.86,
      roughness: 0.22,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.08;
    baseMesh.receiveShadow = true;
    pedGroup.add(baseMesh);

    const trimRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.022, 12, 64),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        metalness: 0.96,
        roughness: 0.16,
        emissive: 0xa855f7,
        emissiveIntensity: 0.65,
      }),
    );
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = 0.008;
    pedGroup.add(trimRing);
    pedestalRingRef.current = trimRing;

    const innerDisc = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 1.12, 48),
      new THREE.MeshStandardMaterial({
        color: 0x1e1336,
        metalness: 0.72,
        roughness: 0.34,
        side: THREE.DoubleSide,
      }),
    );
    innerDisc.rotation.x = -Math.PI / 2;
    innerDisc.position.y = 0.003;
    pedGroup.add(innerDisc);

    // Floating royal backdrop arch rings
    const archMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      metalness: 0.94,
      roughness: 0.2,
      emissive: 0x7e22ce,
      emissiveIntensity: 0.55,
    });
    const archOuter = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.018, 10, 80), archMat);
    archOuter.position.set(0, 1.38, -1.65);
    pedGroup.add(archOuter);

    const archInner = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.012, 8, 64),
      new THREE.MeshStandardMaterial({
        color: 0xc084fc,
        emissive: 0xa855f7,
        emissiveIntensity: 1.1,
        metalness: 0.5,
        roughness: 0.2,
      }),
    );
    archInner.position.set(0, 1.38, -1.72);
    pedGroup.add(archInner);

    // Starlight / Crystal motes
    const moteCount = isSoftwareGl ? 32 : 70;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const r = 1.6 + Math.random() * 4.2;
      const a = Math.random() * Math.PI * 2;
      motePos[i * 3] = Math.cos(a) * r;
      motePos[i * 3 + 1] = 0.2 + Math.random() * 3.4;
      motePos[i * 3 + 2] = Math.sin(a) * r - 0.5;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xe9d5ff,
      size: 0.045,
      transparent: true,
      opacity: 0.72,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    // Ground plane
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(18, 48),
      new THREE.MeshStandardMaterial({ color: 0x05040b, metalness: 0.4, roughness: 0.72 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.16;
    floor.receiveShadow = true;
    scene.add(floor);
    scene.add(pedGroup);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);
    stageGroupRef.current = stageGroup;

    // Resize observer
    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // Orbit Drag controls
    const dom = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
      setAutoRotate(false);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      targetCamRef.current.yaw -= dx * 0.0085;
      targetCamRef.current.pitch = Math.max(
        -0.18,
        Math.min(0.62, targetCamRef.current.pitch + dy * 0.0055),
      );
    };
    const onPointerUp = () => {
      dragRef.current.active = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      targetCamRef.current.dist = Math.max(
        1.35,
        Math.min(5.2, targetCamRef.current.dist + e.deltaY * 0.002),
      );
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;

      if (autoRotateRef.current && !dragRef.current.active) {
        targetCamRef.current.yaw += dt * 0.28;
      }

      // Exponential camera damping
      const k = 1 - Math.exp(-7.5 * dt);
      const c = curCamRef.current;
      const tCam = targetCamRef.current;
      c.yaw += (tCam.yaw - c.yaw) * k;
      c.pitch += (tCam.pitch - c.pitch) * k;
      c.dist += (tCam.dist - c.dist) * k;
      c.targetY += (tCam.targetY - c.targetY) * k;

      const x = Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist;
      const y = c.targetY + Math.sin(c.pitch) * c.dist;
      const z = Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist;
      camera.position.set(x, y, z);
      camera.lookAt(0, c.targetY, 0);

      archOuter.rotation.z = elapsed * 0.09;
      archInner.rotation.z = -elapsed * 0.14;
      motes.rotation.y = elapsed * 0.03;

      if (rigRef.current) {
        const anim = selectedAnimRef.current;
        const speed =
          anim === 'divine_run' ? 7.5 : anim === 'royal_walk' ? 2.6 : 0;
        const grounded = anim !== 'god_jump';
        animateHeroRig(rigRef.current, elapsed, {
          speed,
          grounded,
          lobbyIdle: true,
          studioAnim: anim,
          lobbyEntranceAge: 99,
        });
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      if (rigRef.current) {
        disposeHierarchy(rigRef.current.group);
        rigRef.current = null;
      }
      disposeHierarchy(pedGroup);
      moteGeo.dispose();
      moteMat.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, []);

  // Swap YOSKIRO 3D rig whenever Divine Style changes
  useEffect(() => {
    const stageGroup = stageGroupRef.current;
    if (!stageGroup) return;

    if (rigRef.current) {
      stageGroup.remove(rigRef.current.group);
      disposeHierarchy(rigRef.current.group);
      rigRef.current = null;
    }

    const rig = createHeroRig({
      skinId: selectedSkin,
      backblingId: 'back_forbidden_heart',
      pickaxeId: 'pick_kings_judgment',
      gliderId: 'glider_throne_gods',
      wrapId: 'wrap_forbidden_matrix',
      showShadow: true,
      custom: { skinStyleVariant: selectedStyle },
    });
    stageGroup.add(rig.group);
    rigRef.current = rig;

    const palette = STYLE_ACCENTS[selectedStyle];
    if (sceneRef.current) {
      sceneRef.current.background = new THREE.Color(palette.bg);
      if (sceneRef.current.fog instanceof THREE.FogExp2) {
        sceneRef.current.fog.color.setHex(palette.bg);
      }
    }
    if (rimLightRef.current) rimLightRef.current.color.setHex(palette.rim);
    if (keyLightRef.current) keyLightRef.current.color.setHex(palette.key);
    if (pedestalRingRef.current?.material instanceof THREE.MeshStandardMaterial) {
      pedestalRingRef.current.material.emissive.set(palette.ring);
    }
  }, [selectedStyle, selectedSkin]);

  const handleStylePick = (styleId: YoskiroStyleId) => {
    setSelectedStyle(styleId);
    if (ownsYoskiro) {
      onSelectStyleVariant(styleId);
    }
  };

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = redeemInput.trim().toUpperCase();
    if (!code) return;
    setRedeemBusy(true);
    setRedeemMsg(null);
    try {
      const res = await yoskiroApi.redeemCode(save.id, code, save.displayName);
      setRedeemMsg({ ok: true, text: res.message[lang] });
      setRedeemInput('');
      if (res.economySnapshot) onEconomyUpdate(res.economySnapshot);
      onCosmeticsUnlocked(res.unlockedCosmeticIds);
      onToast(res.message[lang]);
      void loadOverview();
    } catch (err) {
      const msg =
        err instanceof YoskiroApiError
          ? err.localized[lang]
          : lang === 'ar'
            ? 'تعذّر التحقق من الكود.'
            : 'Could not verify code.';
      setRedeemMsg({ ok: false, text: msg });
    } finally {
      setRedeemBusy(false);
    }
  };

  const handleVaultRoll = async () => {
    setVaultBusy(true);
    setVaultMsg(null);
    try {
      const res = await yoskiroApi.openVaultTrial(save.id, save.displayName);
      setVaultMsg({ won: res.won, text: res.message[lang] });
      if (res.economySnapshot) onEconomyUpdate(res.economySnapshot);
      if (res.won && res.unlockedCosmeticIds.length > 0) {
        onCosmeticsUnlocked(res.unlockedCosmeticIds);
        onToast(res.message[lang]);
      }
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              ownerCount: res.ownerCount,
              totalVaultRolls: res.totalVaultRolls,
              player: {
                ...prev.player,
                ownsSkin: prev.player.ownsSkin || res.won,
                rollCount: prev.player.rollCount + 1,
                nextRollAtMs: res.nextRollAtMs,
              },
            }
          : prev,
      );
    } catch (err) {
      const msg =
        err instanceof YoskiroApiError
          ? err.localized[lang]
          : lang === 'ar'
            ? 'تعذّر فتح الصندوق الآن.'
            : 'Could not open vault right now.';
      setVaultMsg({ won: false, text: msg });
    } finally {
      setVaultBusy(false);
    }
  };

  const stylesToRender = overview?.styles?.length
    ? overview.styles.map((s) => ({
        id: s.id,
        name: s.name[lang],
        subtitle: s.subtitle[lang],
        color: s.accentColor,
        enabled: s.enabled !== false,
      }))
    : FALLBACK_STYLES.map((s) => ({
        id: s.id,
        name: lang === 'ar' ? s.nameAr : s.nameEn,
        subtitle: '',
        color: s.color,
        enabled: true,
      }));

  return (
    <div className="fixed inset-0 z-20 pt-11 sm:pt-14 bg-[#06040e] text-white overflow-hidden select-none">
      {/* Full-Viewport Live 3D Stage */}
      <div
        ref={containerRef}
        className="absolute inset-0 cursor-grab active:cursor-grabbing"
      />

      {/* Top Left Minimal Identity Badge + King/Queen Version Switch (NO backdrop-blur over WebGL) */}
      <div className="fixed top-14 sm:top-16 start-3 sm:start-6 z-30 max-w-[320px]">
        <div className="pointer-events-none">
          <div className="text-[10px] font-black tracking-[0.26em] text-amber-300 uppercase">
            ULTRA SECRET MYTHIC · 1 OF 1
          </div>
          <h1 className="font-display font-black text-2xl sm:text-4xl tracking-[0.1em] text-white leading-tight drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)]">
            YOSKIRO
          </h1>
          <div className="text-xs font-extrabold text-purple-200 tracking-wider">
            {selectedSkin === 'skin_yoskiro_queen'
              ? lang === 'ar'
                ? 'الملكة المحظورة — النسخة الأنثوية'
                : 'THE FORBIDDEN QUEEN'
              : lang === 'ar'
                ? 'الملك المحظور — المجموعة المحرّمة'
                : 'THE FORBIDDEN KING'}
          </div>
        </div>
        <div className="mt-2 inline-flex items-center gap-1 p-1 rounded-lg bg-[#0c0918]/95 border border-amber-400/40">
          <button
            type="button"
            onClick={() => setSelectedSkin('skin_yoskiro')}
            className={`px-2.5 py-1 rounded text-[11px] font-black transition-colors ${
              selectedSkin === 'skin_yoskiro'
                ? 'bg-amber-400 text-[#090710]'
                : 'text-slate-200 hover:text-white'
            }`}
          >
            {lang === 'ar' ? '👑 الملك (ولد)' : '👑 King'}
          </button>
          <button
            type="button"
            onClick={() => setSelectedSkin('skin_yoskiro_queen')}
            className={`px-2.5 py-1 rounded text-[11px] font-black transition-colors ${
              selectedSkin === 'skin_yoskiro_queen'
                ? 'bg-gradient-to-r from-purple-500 to-amber-400 text-[#090710]'
                : 'text-slate-200 hover:text-white'
            }`}
          >
            {lang === 'ar' ? '👸 الملكة (بنت)' : '👸 Queen'}
          </button>
        </div>
        <div className="pointer-events-none mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
          <span className="px-2 py-0.5 rounded bg-[#0c0918]/95 border border-amber-400/45 text-amber-200">
            {overview?.disclosure.vaultDropRatePercent ?? 0.01}% {lang === 'ar' ? 'معلنة بشفافية' : 'odds'}
          </span>
          <span className="px-2 py-0.5 rounded bg-[#0c0918]/95 border border-purple-400/45 text-purple-200">
            {lang === 'ar' ? `المالكون: ${overview?.ownerCount ?? 0}` : `Owners: ${overview?.ownerCount ?? 0}`}
          </span>
        </div>
      </div>

      {/* Top Right Quick Camera & Action Buttons (solid dark obsidian surface) */}
      <div className="fixed top-14 sm:top-16 end-3 sm:end-6 z-30 flex flex-col items-end gap-2">
        <div className="flex flex-wrap justify-end gap-1">
          {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((key) => {
            const active = cameraPreset === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => applyCameraPreset(key)}
                className={`px-2 py-1 rounded text-[10px] font-bold border transition-colors ${
                  active
                    ? 'bg-amber-400 text-[#090710] border-amber-300'
                    : 'bg-[#0c0918]/95 text-slate-200 border-white/15 hover:border-purple-400/60'
                }`}
              >
                {lang === 'ar' ? CAMERA_PRESETS[key].labelAr : CAMERA_PRESETS[key].labelEn}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className="px-2 py-1 rounded text-[10px] font-bold border bg-[#0c0918]/95 border-white/15 text-purple-200 hover:border-amber-300 flex items-center gap-1"
            title="360° Auto Rotate"
          >
            {autoRotate ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>360°</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onReplayIntro}
            className="px-2.5 py-1.5 rounded-lg bg-[#0d0919]/95 border border-purple-400/50 text-purple-100 hover:border-amber-300 text-[11px] font-bold flex items-center gap-1.5"
          >
            <Eye className="w-3.5 h-3.5 text-amber-300" />
            <span>{lang === 'ar' ? 'عرض المقدمة' : 'Replay Intro'}</span>
          </button>

          {ownsSelectedSkin ? (
            <button
              type="button"
              onClick={() => {
                onEquipYoskiro(selectedStyle, selectedSkin);
                onToast(
                  selectedSkin === 'skin_yoskiro_queen'
                    ? lang === 'ar'
                      ? '👸 تم تجهيز YOSKIRO — الملكة المحظورة!'
                      : '👸 Equipped YOSKIRO — The Forbidden Queen!'
                    : lang === 'ar'
                      ? '👑 تم تجهيز YOSKIRO — الملك المحظور!'
                      : '👑 Equipped YOSKIRO — The Forbidden King!',
                );
              }}
              className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-purple-500 text-[#090710] font-black text-[11px] flex items-center gap-1.5 shadow-lg"
            >
              <Check className="w-3.5 h-3.5" />
              <span>
                {save.equipped.skinId === selectedSkin
                  ? lang === 'ar'
                    ? 'مجهّز ✓'
                    : 'Equipped ✓'
                  : lang === 'ar'
                    ? selectedSkin === 'skin_yoskiro_queen'
                      ? 'تجهيز الملكة'
                      : 'تجهيز الملك'
                    : selectedSkin === 'skin_yoskiro_queen'
                      ? 'Equip Queen'
                      : 'Equip King'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setDockOpen(true);
                setDockTab('unlock');
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0d0919]/95 border border-amber-400/60 text-amber-200 font-bold text-[11px] flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'طرق الفتح' : 'Unlock Info'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Bottom Control Dock (solid obsidian surface, NO backdrop-blur) */}
      <div className="fixed bottom-0 inset-x-0 z-30 flex flex-col">
        {/* Dock Tab Bar + Collapse Handle */}
        <div className="flex items-center justify-between gap-2 px-3 sm:px-6 py-1.5 bg-[#0a0714] border-t border-amber-400/35">
          <div className="flex items-center gap-1 overflow-x-auto yos-scroll">
            {(
              [
                { id: 'styles', icon: Palette, ar: 'الأنماط (4)', en: '4 Styles' },
                { id: 'animations', icon: Sparkles, ar: 'الحركات (14)', en: '14 Anims' },
                { id: 'collection', icon: Crown, ar: `المجموعة (${overview?.collection?.length ?? 7})`, en: `Collection (${overview?.collection?.length ?? 7})` },
                { id: 'gallery', icon: ImageIcon, ar: 'المعرض', en: 'Gallery' },
                { id: 'unlock', icon: KeyRound, ar: 'الفتح والكود', en: 'Unlock & Vault' },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = dockOpen && dockTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setDockTab(tab.id);
                    setDockOpen(true);
                  }}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-amber-400 text-[#090710]'
                      : 'bg-white/5 text-slate-200 hover:bg-white/12'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? tab.ar : tab.en}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/8 hover:bg-white/15 text-[11px] font-bold text-amber-200"
          >
            {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{dockOpen ? (lang === 'ar' ? 'إخفاء' : 'Hide') : (lang === 'ar' ? 'إظهار' : 'Controls')}</span>
          </button>
        </div>

        {/* Dock Body */}
        {dockOpen && (
          <div className="bg-[#080610] border-t border-white/10 px-3 sm:px-6 py-3 max-h-[34vh] overflow-y-auto yos-scroll">
            {dockTab === 'styles' && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 max-w-6xl mx-auto">
                {stylesToRender.map((st) => {
                  const active = selectedStyle === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      disabled={!st.enabled}
                      onClick={() => handleStylePick(st.id)}
                      className={`p-3 rounded-xl border text-start transition-colors disabled:opacity-40 ${
                        active
                          ? 'bg-[#171029] border-amber-400 shadow-[0_0_16px_rgba(234,179,8,0.2)]'
                          : 'bg-[#0e0b19] border-white/10 hover:border-purple-400/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span
                          className="w-3 h-3 rounded-sm shrink-0 border border-white/30"
                          style={{ backgroundColor: st.color }}
                        />
                        {active && (
                          <span className="text-[10px] font-black text-amber-300">
                            {lang === 'ar' ? 'مُختار' : 'ACTIVE'}
                          </span>
                        )}
                      </div>
                      <div className="font-extrabold text-xs text-white truncate">{st.name}</div>
                      {st.subtitle && (
                        <div className="text-[10px] text-slate-300/80 mt-0.5 line-clamp-2">{st.subtitle}</div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {dockTab === 'animations' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 max-w-6xl mx-auto">
                {EXCLUSIVE_ANIMATIONS.map((an) => {
                  const active = selectedAnim === an.id;
                  return (
                    <button
                      key={an.id}
                      type="button"
                      onClick={() => setSelectedAnim(an.id)}
                      className={`px-2.5 py-2.5 rounded-xl border text-[11px] font-bold transition-colors ${
                        active
                          ? 'bg-purple-600 text-white border-amber-300'
                          : 'bg-[#0e0b19] text-slate-200 border-white/10 hover:border-purple-400/50'
                      }`}
                    >
                      {lang === 'ar' ? an.ar : an.en}
                    </button>
                  );
                })}
              </div>
            )}

            {dockTab === 'collection' && (
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2.5 max-w-6xl mx-auto">
                {(overview?.collection ?? []).map((item) => (
                  <div
                    key={item.id}
                    className={`p-2.5 rounded-xl border ${
                      item.owned
                        ? 'bg-[#141026] border-emerald-400/45'
                        : 'bg-[#0e0b19] border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-black mb-1">
                      <span className="uppercase" style={{ color: item.accentColor }}>
                        {item.slot}
                      </span>
                      <span className={item.owned ? 'text-emerald-300' : 'text-slate-400'}>
                        {item.owned ? (lang === 'ar' ? 'مملوك' : 'OWNED') : (lang === 'ar' ? 'مقفل' : 'LOCKED')}
                      </span>
                    </div>
                    <div className="font-bold text-xs text-white leading-snug">{item.name[lang]}</div>
                    <div className="text-[10px] text-slate-300/75 mt-1 line-clamp-2">{item.description[lang]}</div>
                  </div>
                ))}
              </div>
            )}

            {dockTab === 'gallery' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 max-w-6xl mx-auto">
                {GALLERY_ASSETS.map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setLightboxSrc({ src: img.src, label: img[lang] })}
                    className="group rounded-xl overflow-hidden border border-white/15 hover:border-amber-400 bg-[#0e0b19] text-start"
                  >
                    <div className="aspect-video w-full overflow-hidden bg-black">
                      <img
                        src={img.src}
                        alt={img[lang]}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    </div>
                    <div className="px-2 py-1.5 text-[10px] font-bold text-slate-200 truncate">
                      {img[lang]}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {dockTab === 'unlock' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 max-w-6xl mx-auto text-xs">
                {/* 1. Redeem Exclusive YKING Code */}
                <form
                  onSubmit={handleRedeem}
                  className="p-3 rounded-xl bg-[#0e0b19] border border-amber-400/35 space-y-2"
                >
                  <div className="font-extrabold text-amber-300 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'استرداد كود YKING الحصري' : 'Redeem Exclusive YKING Code'}</span>
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      value={redeemInput}
                      onChange={(e) => setRedeemInput(e.target.value)}
                      placeholder="YKING-XXXX-XXXX-XXXX"
                      className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-[#070510] border border-white/15 font-mono text-[11px] text-white uppercase outline-none focus:border-amber-400"
                    />
                    <button
                      type="submit"
                      disabled={redeemBusy}
                      className="px-3 py-2 rounded-lg bg-amber-400 text-[#090710] font-black text-[11px] disabled:opacity-50"
                    >
                      {redeemBusy ? '...' : lang === 'ar' ? 'استرداد' : 'Redeem'}
                    </button>
                  </div>
                  {redeemMsg && (
                    <div className={`text-[11px] font-bold ${redeemMsg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                      {redeemMsg.text}
                    </div>
                  )}
                </form>

                {/* 2. Transparent Optional 0.01% Vault Trial */}
                <div className="p-3 rounded-xl bg-[#0e0b19] border border-purple-400/35 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-extrabold text-purple-200 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-cyan-300" />
                      <span>{lang === 'ar' ? 'صندوق الفعالية الاختياري' : 'Optional Event Vault'}</span>
                    </div>
                    <span className="font-mono text-[11px] font-black text-amber-300">
                      {overview?.disclosure.vaultDropRatePercent ?? 0.01}%
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-300 leading-relaxed">
                    {lang === 'ar'
                      ? `الاحتمالية المعلنة بشفافية: ${overview?.disclosure.oddsFraction ?? '1 in 10,000'} — لا يُفرض أي شراء عشوائي ولا يمنح السكن أي أفضلية قتالية (Hitbox متوازن 0.42×1.92).`
                      : `Transparent odds: ${overview?.disclosure.oddsFraction ?? '1 in 10,000'} — no random purchase required and zero combat advantage (balanced 0.42×1.92 hitbox).`}
                  </p>
                  <button
                    type="button"
                    disabled={vaultBusy || cooldownLeftSec > 0}
                    onClick={handleVaultRoll}
                    className="w-full py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-[11px] flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${vaultBusy ? 'animate-spin' : ''}`} />
                    <span>
                      {cooldownLeftSec > 0
                        ? lang === 'ar'
                          ? `انتظر ${cooldownLeftSec} ث`
                          : `Cooldown ${cooldownLeftSec}s`
                        : lang === 'ar'
                          ? 'تجربة مجانية (0.01%)'
                          : 'Free Trial Roll (0.01%)'}
                    </span>
                  </button>
                  {vaultMsg && (
                    <div className={`text-[10px] font-bold ${vaultMsg.won ? 'text-amber-300' : 'text-slate-300'}`}>
                      {vaultMsg.text}
                    </div>
                  )}
                </div>

                {/* 3. Non-Random Unlock Paths */}
                <div className="p-3 rounded-xl bg-[#0e0b19] border border-white/15 space-y-1.5">
                  <div className="font-extrabold text-white mb-1">
                    {lang === 'ar' ? 'مسارات الفتح المباشرة (بدون عشوائية)' : 'Direct Unlock Paths (No RNG)'}
                  </div>
                  {(overview?.disclosure.alternativePaths ?? []).map((p) => (
                    <div key={p.id} className="text-[10px] text-slate-300 leading-snug">
                      <span className="font-bold text-amber-200">• {p.title[lang]}:</span> {p.detail[lang]}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Lightbox for Generated Reference Art */}
      {lightboxSrc && (
        <div
          className="fixed inset-0 z-[90] bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightboxSrc(null)}
        >
          <div
            className="relative max-w-5xl w-full rounded-2xl overflow-hidden border border-amber-400/50 bg-[#090710]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
              <span className="text-sm font-black text-amber-200">{lightboxSrc.label}</span>
              <button
                type="button"
                onClick={() => setLightboxSrc(null)}
                className="p-1 rounded-lg hover:bg-white/10 text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={lightboxSrc.src}
              alt={lightboxSrc.label}
              referrerPolicy="no-referrer"
              className="w-full max-h-[80vh] object-contain bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
};
