import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Crown,
  Download,
  Glasses,
  Headphones,
  KeyRound,
  Lock,
  Moon,
  Music,
  Palette,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import { yosAudio } from '../game/audio';
import {
  animateHeroRig,
  createHeroRig,
  setHeroRigWeapon,
  type HeroRig,
  type StudioAnimMode,
} from '../game/characterModel';
import {
  hiphopApi,
  HipHopApiError,
  type HipHopOverviewPayload,
  type HipHopStyleId,
} from '../game/hiphopApi';
import type { PlayerEconomySnapshot } from '../game/primeApi';
import { detectSoftwareWebGL, scheduleAfterDraw } from '../game/threeUtils';
import type { PlayerSave } from '../game/types';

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

interface HipHopCollectionScreenProps {
  save: PlayerSave;
  onEconomyUpdate: (snap: PlayerEconomySnapshot) => void;
  onCosmeticsUnlocked: (ids: string[]) => void;
  onEquipHipHop: (styleVariant: HipHopStyleId, equipFullSet?: boolean) => void;
  onSelectStyleVariant: (styleVariant: HipHopStyleId) => void;
  onToast: (msg: string) => void;
  isTrialAccount?: boolean;
}

type DockTab = 'styles' | 'animations' | 'collection' | 'redeem';
type CameraPreset = 'full' | 'front' | 'side' | 'back' | 'face' | 'upper' | 'boots';

const CAMERA_PRESETS: Record<
  CameraPreset,
  { yaw: number; pitch: number; dist: number; targetY: number; labelAr: string; labelEn: string }
> = {
  full: { yaw: 0.24, pitch: 0.14, dist: 3.75, targetY: 1.04, labelAr: 'كامل', labelEn: 'Full' },
  front: { yaw: 0, pitch: 0.1, dist: 3.3, targetY: 1.02, labelAr: 'أمام', labelEn: 'Front' },
  side: { yaw: Math.PI / 2, pitch: 0.1, dist: 3.38, targetY: 1.02, labelAr: 'جانب', labelEn: 'Side' },
  back: { yaw: Math.PI, pitch: 0.14, dist: 3.45, targetY: 1.08, labelAr: 'خلف', labelEn: 'Back' },
  face: { yaw: 0.12, pitch: 0.1, dist: 1.48, targetY: 1.72, labelAr: 'الوجه والقناع', labelEn: 'Face & Cap' },
  upper: { yaw: -0.18, pitch: 0.12, dist: 1.92, targetY: 1.28, labelAr: 'الملابس والسلاسل', labelEn: 'Outfit & Chains' },
  boots: { yaw: 0.35, pitch: 0.06, dist: 1.82, targetY: 0.38, labelAr: 'الحذاء', labelEn: 'Sneakers' },
};

const HIPHOP_ANIMATIONS: Array<{
  id: StudioAnimMode;
  ar: string;
  en: string;
  emoteId?: string;
  sfx?: () => void;
}> = [
  { id: 'hiphop_idle', ar: 'وقفة هيب هوب', en: 'HIP HOP IDLE' },
  { id: 'street_walk', ar: 'مشية الشارع', en: 'STREET WALK' },
  { id: 'legend_run', ar: 'جري الأسطورة', en: 'LEGEND RUN' },
  { id: 'style_jump', ar: 'قفزة الأناقة', en: 'STYLE JUMP' },
  { id: 'clean_landing', ar: 'هبوط نظيف', en: 'CLEAN LANDING' },
  { id: 'weapon_inspect', ar: 'تفقد السلاح', en: 'WEAPON INSPECT' },
  { id: 'yos_dance', ar: 'رقصة YOS الأسطورية', en: 'YOS DANCE', emoteId: 'emote_yos_legend_dance', sfx: () => yosAudio.playHipHopBeat() },
  { id: 'emote', ar: 'وقفة الملك (Y)', en: 'THE KING POSE', emoteId: 'emote_the_king_pose', sfx: () => yosAudio.playKingPoseDrop() },
  { id: 'king_victory', ar: 'احتفال الملك', en: 'KING VICTORY', sfx: () => yosAudio.playHipHopVictory() },
  { id: 'god_mode_transform', ar: 'تحوّل GOD MODE', en: 'GOD MODE TRANSFORM', sfx: () => yosAudio.playGodModeTransform() },
  { id: 'five_style_showcase', ar: 'استعراض 5 أشكال', en: 'FIVE STYLE SHOWCASE', sfx: () => yosAudio.playHipHopBeat() },
];

const STYLE_ACCENTS: Record<
  HipHopStyleId,
  { bg: number; fog: number; rim: number; key: number; ring: string; nameAr: string; nameEn: string; accent: string }
> = {
  hiphop_god: {
    bg: 0x090512,
    fog: 0x120822,
    rim: 0xfbbf24,
    key: 0xfef3c7,
    ring: '#fbbf24',
    nameAr: 'STYLE 1 — GOD MODE',
    nameEn: 'STYLE 1 — GOD MODE',
    accent: '#fbbf24',
  },
  hiphop_ice: {
    bg: 0x050b16,
    fog: 0x0a172c,
    rim: 0x38bdf8,
    key: 0xe0f2fe,
    ring: '#38bdf8',
    nameAr: 'STYLE 2 — ICE FLOW',
    nameEn: 'STYLE 2 — ICE FLOW',
    accent: '#38bdf8',
  },
  hiphop_fire: {
    bg: 0x120508,
    fog: 0x20090c,
    rim: 0xef4444,
    key: 0xfed7aa,
    ring: '#ef4444',
    nameAr: 'STYLE 3 — FIRE BEAT',
    nameEn: 'STYLE 3 — FIRE BEAT',
    accent: '#ef4444',
  },
  hiphop_toxic: {
    bg: 0x051008,
    fog: 0x091d10,
    rim: 0x22c55e,
    key: 0xdcfce7,
    ring: '#22c55e',
    nameAr: 'STYLE 4 — TOXIC VIBE',
    nameEn: 'STYLE 4 — TOXIC VIBE',
    accent: '#22c55e',
  },
  hiphop_chrome: {
    bg: 0x090a10,
    fog: 0x12141e,
    rim: 0xe2e8f0,
    key: 0xffffff,
    ring: '#e2e8f0',
    nameAr: 'STYLE 5 — CHROME SOUL',
    nameEn: 'STYLE 5 — CHROME SOUL',
    accent: '#e2e8f0',
  },
};

export const HipHopCollectionScreen: React.FC<HipHopCollectionScreenProps> = ({
  save,
  onEconomyUpdate,
  onCosmeticsUnlocked,
  onEquipHipHop,
  onSelectStyleVariant,
  onToast,
  isTrialAccount = false,
}) => {
  const lang = save.settings.language;
  const isAr = lang === 'ar';

  const initialStyle: HipHopStyleId =
    save.equipped.custom?.skinStyleVariant === 'hiphop_ice' ||
    save.equipped.custom?.skinStyleVariant === 'hiphop_fire' ||
    save.equipped.custom?.skinStyleVariant === 'hiphop_toxic' ||
    save.equipped.custom?.skinStyleVariant === 'hiphop_chrome'
      ? save.equipped.custom.skinStyleVariant
      : 'hiphop_god';

  const [overview, setOverview] = useState<HipHopOverviewPayload | null>(null);
  const [selectedStyle, setSelectedStyle] = useState<HipHopStyleId>(initialStyle);
  const [selectedAnim, setSelectedAnim] = useState<StudioAnimMode>('hiphop_idle');
  const [activeEmote, setActiveEmote] = useState<string | null>(null);
  const [previewSlotId, setPreviewSlotId] = useState<string>('skin_hiphop_legend');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('full');
  const [autoRotate, setAutoRotate] = useState(true);
  const [studioBg, setStudioBg] = useState<'lobby' | 'white'>('lobby');
  const [shadesOn, setShadesOn] = useState<boolean>(Boolean(save.equipped.custom?.hiphopShades));
  const [dockOpen, setDockOpen] = useState(true);
  const [dockTab, setDockTab] = useState<DockTab>('styles');

  const [redeemInput, setRedeemInput] = useState('');
  const [redeemBusy, setRedeemBusy] = useState(false);
  const [redeemMsg, setRedeemMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<HeroRig | null>(null);
  const stageGroupRef = useRef<THREE.Group | null>(null);
  const stagePropGroupRef = useRef<THREE.Group | null>(null);
  const motesRef = useRef<THREE.Points | null>(null);
  const floorRef = useRef<THREE.Mesh | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const fillLightRef = useRef<THREE.DirectionalLight | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const pedestalRingRef = useRef<THREE.Mesh | null>(null);

  const selectedAnimRef = useRef<StudioAnimMode>(selectedAnim);
  const activeEmoteRef = useRef<string | null>(activeEmote);
  const previewGlidingRef = useRef(false);
  const autoRotateRef = useRef<boolean>(autoRotate);
  const studioBgRef = useRef<'lobby' | 'white'>(studioBg);
  const shadesOnRef = useRef<boolean>(shadesOn);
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
    activeEmoteRef.current = activeEmote;
  }, [activeEmote]);

  useEffect(() => {
    previewGlidingRef.current = previewSlotId === 'glider_hiphop_board';
  }, [previewSlotId]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    studioBgRef.current = studioBg;
  }, [studioBg]);

  useEffect(() => {
    shadesOnRef.current = shadesOn;
    if (rigRef.current?.hiphopShadesGroup) {
      rigRef.current.hiphopShadesGroup.visible = shadesOn;
    }
  }, [shadesOn]);

  const loadOverview = useCallback(async () => {
    try {
      const data = await hiphopApi.getOverview(save.id);
      setOverview(data);
    } catch {
      // Allow showcase preview even if backend temporarily unreachable
    }
  }, [save.id]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const ownsHipHop = useMemo(() => {
    return (
      (!isTrialAccount && Boolean(overview?.player.ownsSkin)) ||
      save.ownedCosmetics.includes('skin_hiphop_legend')
    );
  }, [isTrialAccount, overview?.player.ownsSkin, save.ownedCosmetics]);

  const applyCameraPreset = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    const p = CAMERA_PRESETS[preset];
    targetCamRef.current = { ...p };
    if (preset !== 'full') setAutoRotate(false);
  }, []);

  // Build Isolated 3D Mythic Hip Hop Soundstage Scene
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(STYLE_ACCENTS.hiphop_god.bg);
    scene.fog = new THREE.FogExp2(STYLE_ACCENTS.hiphop_god.fog, 0.055);
    sceneRef.current = scene;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 70);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    const hemi = new THREE.HemisphereLight(0xd8b4fe, 0x090512, 0.95);
    scene.add(hemi);
    hemiLightRef.current = hemi;

    const keyLight = new THREE.DirectionalLight(0xfef3c7, 2.3);
    keyLight.position.set(3.2, 5.4, 4.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 18;
      keyLight.shadow.bias = -0.0004;
    }
    scene.add(keyLight);
    keyLightRef.current = keyLight;

    const fillLight = new THREE.DirectionalLight(0xa855f7, 1.25);
    fillLight.position.set(-4.2, 2.8, 3.0);
    scene.add(fillLight);
    fillLightRef.current = fillLight;

    const rimLight = new THREE.DirectionalLight(0xfbbf24, 2.5);
    rimLight.position.set(-1.4, 3.9, -4.4);
    scene.add(rimLight);
    rimLightRef.current = rimLight;

    // Mythic Hip Hop Soundstage Pedestal + Giant Speaker Stacks + Skyline
    const stagePropGroup = new THREE.Group();
    stagePropGroupRef.current = stagePropGroup;

    const baseMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.52, 0.16, 48),
      new THREE.MeshStandardMaterial({ color: 0x09070e, metalness: 0.88, roughness: 0.2 }),
    );
    baseMesh.position.y = -0.08;
    baseMesh.receiveShadow = true;
    stagePropGroup.add(baseMesh);

    const trimRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.32, 0.026, 12, 64),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        metalness: 0.95,
        roughness: 0.16,
        emissive: 0xfbbf24,
        emissiveIntensity: 0.75,
      }),
    );
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = 0.01;
    stagePropGroup.add(trimRing);
    pedestalRingRef.current = trimRing;

    // Musical Equalizer Bars behind platform
    const eqBars: THREE.Mesh[] = [];
    const goldBarMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const violetBarMat = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
    for (let i = 0; i < 14; i++) {
      const ang = -Math.PI * 0.82 + (i / 13) * Math.PI * 0.64;
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.8, 0.11),
        i % 2 === 0 ? goldBarMat : violetBarMat,
      );
      bar.position.set(Math.sin(ang) * 2.45, 0.3, Math.cos(ang) * 2.45 - 0.45);
      stagePropGroup.add(bar);
      eqBars.push(bar);
    }

    // Dual Giant Speaker Columns framing the Hero
    const woofers: THREE.Mesh[] = [];
    const cabMat = new THREE.MeshStandardMaterial({ color: 0x0a0812, metalness: 0.84, roughness: 0.25 });
    const speakerGoldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.94, roughness: 0.18 });
    for (const side of [-1, 1] as const) {
      const stack = new THREE.Group();
      stack.position.set(side * 2.95, -0.16, -2.1);
      stack.rotation.y = side * -0.42;

      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.08, 2.75, 0.86), cabMat);
      cab.position.y = 1.375;
      stack.add(cab);

      for (const wy of [0.68, 1.85]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.036, 10, 28), speakerGoldMat);
        ring.position.set(0, wy, 0.44);
        const cone = new THREE.Mesh(
          new THREE.CylinderGeometry(0.31, 0.14, 0.08, 20),
          new THREE.MeshStandardMaterial({ color: 0x161026, emissive: 0x9333ea, emissiveIntensity: 0.5 }),
        );
        cone.rotation.x = Math.PI / 2;
        cone.position.set(0, wy, 0.42);
        stack.add(ring, cone);
        woofers.push(cone);
      }
      stagePropGroup.add(stack);
    }

    // Distant Hip Hop City Skyline Silhouettes
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x110c1f, roughness: 0.5, metalness: 0.5 });
    const towerSpecs: Array<[number, number, number, number]> = [
      [-6.8, -8.5, 1.5, 7.2],
      [-4.6, -9.2, 1.4, 9.4],
      [-2.1, -9.8, 1.6, 8.1],
      [2.2, -9.8, 1.6, 8.8],
      [4.7, -9.0, 1.5, 9.8],
      [6.9, -8.4, 1.5, 6.9],
    ];
    towerSpecs.forEach(([tx, tz, tw, th], idx) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(tw, th, tw), towerMat);
      b.position.set(tx, th * 0.5 - 0.16, tz);
      const topTrim = new THREE.Mesh(
        new THREE.BoxGeometry(tw + 0.06, 0.12, tw + 0.06),
        idx % 2 === 0 ? goldBarMat : violetBarMat,
      );
      topTrim.position.set(tx, th - 0.45, tz);
      stagePropGroup.add(b, topTrim);
    });

    // Overhead Rotating Crown Rings
    const archOuter = new THREE.Mesh(
      new THREE.TorusGeometry(2.2, 0.022, 10, 72),
      new THREE.MeshStandardMaterial({
        color: 0xd4af37,
        metalness: 0.94,
        roughness: 0.2,
        emissive: 0xa855f7,
        emissiveIntensity: 0.55,
      }),
    );
    archOuter.position.set(0, 1.42, -1.75);
    const archInner = new THREE.Mesh(
      new THREE.TorusGeometry(1.72, 0.015, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    archInner.position.set(0, 1.42, -1.82);
    stagePropGroup.add(archOuter, archInner);

    // Floating Starlight Motes
    const moteCount = isSoftwareGl ? 30 : 75;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const r = 1.5 + Math.random() * 4.5;
      const a = Math.random() * Math.PI * 2;
      motePos[i * 3] = Math.cos(a) * r;
      motePos[i * 3 + 1] = 0.15 + Math.random() * 3.4;
      motePos[i * 3 + 2] = Math.sin(a) * r - 0.6;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const motes = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({ color: 0xfde68a, size: 0.048, transparent: true, opacity: 0.72 }),
    );
    scene.add(motes);
    motesRef.current = motes;

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(20, 48),
      new THREE.MeshStandardMaterial({ color: 0x05030b, metalness: 0.45, roughness: 0.65 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.16;
    floor.receiveShadow = true;
    scene.add(floor);
    floorRef.current = floor;
    scene.add(stagePropGroup);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);
    stageGroupRef.current = stageGroup;

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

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
        -0.16,
        Math.min(0.62, targetCamRef.current.pitch + dy * 0.0055),
      );
    };
    const onPointerUp = () => {
      dragRef.current.active = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      targetCamRef.current.dist = Math.max(
        1.25,
        Math.min(5.2, targetCamRef.current.dist + e.deltaY * 0.002),
      );
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const clock = new THREE.Clock();
    let rafId = 0;
    let disposed = false;

    const animate = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;

      if (autoRotateRef.current && !dragRef.current.active) {
        targetCamRef.current.yaw += dt * 0.3;
      }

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

      const beat = Math.pow(Math.max(0, Math.sin(elapsed * Math.PI * 1.8)), 4);
      archOuter.rotation.z = elapsed * 0.1;
      archInner.rotation.z = -elapsed * 0.16;
      motes.rotation.y = elapsed * 0.035;
      for (let i = 0; i < woofers.length; i++) {
        const s = 1 + beat * 0.14;
        woofers[i].scale.set(s, 1, s);
      }
      for (let i = 0; i < eqBars.length; i++) {
        const h = 0.35 + Math.abs(Math.sin(elapsed * 5.2 + i * 0.6)) * 0.9 + beat * 0.45;
        eqBars[i].scale.y = h;
        eqBars[i].position.y = -0.14 + h * 0.4;
      }

      if (rigRef.current) {
        const anim = selectedAnimRef.current;
        const speed = anim === 'legend_run' ? 14 : anim === 'street_walk' ? 5.5 : 0;
        const grounded = anim !== 'style_jump' && !previewGlidingRef.current;
        animateHeroRig(rigRef.current, elapsed, {
          speed,
          grounded,
          gliding: previewGlidingRef.current,
          lobbyIdle: true,
          emote: activeEmoteRef.current,
          studioAnim: anim,
          lobbyEntranceAge: 99,
        });
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        scheduleAfterDraw(renderer, animate, (id) => {
          rafId = id;
        });
      } else {
        rafId = window.requestAnimationFrame(animate);
      }
    };
    animate();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(rafId);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      if (rigRef.current) {
        disposeHierarchy(rigRef.current.group);
        rigRef.current = null;
      }
      disposeHierarchy(stagePropGroup);
      moteGeo.dispose();
      (motes.material as THREE.Material).dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, []);

  // Swap HeroRig whenever selectedStyle or previewSlotId changes
  useEffect(() => {
    const stageGroup = stageGroupRef.current;
    if (!stageGroup) return;

    if (rigRef.current) {
      stageGroup.remove(rigRef.current.group);
      disposeHierarchy(rigRef.current.group);
      rigRef.current = null;
    }

    const usePickaxe = previewSlotId === 'pick_yos_beatshot';
    const palette = STYLE_ACCENTS[selectedStyle];
    const rig = createHeroRig({
      skinId: 'skin_hiphop_legend',
      backblingId: 'back_yos_street_pack',
      pickaxeId: 'pick_yos_beatshot',
      gliderId: 'glider_hiphop_board',
      wrapId: 'wrap_yos_street_style',
      showShadow: true,
      custom: { skinStyleVariant: selectedStyle, hiphopShades: shadesOnRef.current },
    });
    setHeroRigWeapon(
      rig,
      usePickaxe ? 'melee' : 'ar',
      '#14141c',
      palette.accent,
    );
    if (rig.hiphopShadesGroup) {
      rig.hiphopShadesGroup.visible = shadesOnRef.current;
    }
    stageGroup.add(rig.group);
    rigRef.current = rig;
    if (pedestalRingRef.current?.material instanceof THREE.MeshStandardMaterial) {
      pedestalRingRef.current.material.emissive.set(palette.ring);
    }
  }, [selectedStyle, previewSlotId]);

  // Apply Animated Music Lobby vs White Studio Preview background & lighting
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const palette = STYLE_ACCENTS[selectedStyle];
    const isWhite = studioBg === 'white';

    if (stagePropGroupRef.current) {
      stagePropGroupRef.current.visible = !isWhite;
    }
    if (motesRef.current) {
      motesRef.current.visible = !isWhite;
    }
    if (floorRef.current) {
      floorRef.current.position.y = isWhite ? 0 : -0.16;
      if (floorRef.current.material instanceof THREE.MeshStandardMaterial) {
        if (isWhite) {
          floorRef.current.material.color.setHex(0xf3f4f8);
          floorRef.current.material.metalness = 0.02;
          floorRef.current.material.roughness = 0.92;
        } else {
          floorRef.current.material.color.setHex(0x05030b);
          floorRef.current.material.metalness = 0.45;
          floorRef.current.material.roughness = 0.65;
        }
        floorRef.current.material.needsUpdate = true;
      }
    }

    if (isWhite) {
      scene.background = new THREE.Color(0xf4f5f9);
      scene.fog = null;
      if (hemiLightRef.current) {
        hemiLightRef.current.color.setHex(0xffffff);
        hemiLightRef.current.groundColor.setHex(0xdbe2ee);
        hemiLightRef.current.intensity = 1.45;
      }
      if (keyLightRef.current) {
        keyLightRef.current.color.setHex(0xffffff);
        keyLightRef.current.intensity = 2.3;
      }
      if (fillLightRef.current) {
        fillLightRef.current.color.setHex(0xeef2ff);
        fillLightRef.current.intensity = 1.35;
      }
      if (rimLightRef.current) {
        rimLightRef.current.color.setHex(palette.rim);
        rimLightRef.current.intensity = 1.45;
      }
    } else {
      scene.background = new THREE.Color(palette.bg);
      scene.fog = new THREE.FogExp2(palette.fog, 0.055);
      if (hemiLightRef.current) {
        hemiLightRef.current.color.setHex(0xd8b4fe);
        hemiLightRef.current.groundColor.setHex(0x090512);
        hemiLightRef.current.intensity = 0.95;
      }
      if (keyLightRef.current) {
        keyLightRef.current.color.setHex(palette.key);
        keyLightRef.current.intensity = 2.3;
      }
      if (fillLightRef.current) {
        fillLightRef.current.color.setHex(0xa855f7);
        fillLightRef.current.intensity = 1.25;
      }
      if (rimLightRef.current) {
        rimLightRef.current.color.setHex(palette.rim);
        rimLightRef.current.intensity = 2.5;
      }
    }
  }, [selectedStyle, studioBg]);

  const handleStylePick = (styleId: HipHopStyleId) => {
    setSelectedStyle(styleId);
    if (styleId === 'hiphop_god') {
      yosAudio.playGodModeTransform();
    } else {
      yosAudio.playClick();
    }
    if (ownsHipHop) {
      onSelectStyleVariant(styleId);
    }
  };

  const handleExportGLB = () => {
    if (!rigRef.current) return;
    const exporter = new GLTFExporter();
    exporter.parse(
      rigRef.current.group,
      (res) => {
        if (!(res instanceof ArrayBuffer)) return;
        const blob = new Blob([res], { type: 'model/gltf-binary' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `yos_hiphop_legend_${selectedStyle}.glb`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        onToast(isAr ? 'تم تصدير المجسم بصيغة 3D .GLB!' : 'Exported 3D .GLB model!');
      },
      () => {},
      { binary: true },
    );
  };

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = redeemInput.trim().toUpperCase();
    if (!code) return;
    setRedeemBusy(true);
    setRedeemMsg(null);
    try {
      const res = await hiphopApi.redeemCode({
        code,
        playerId: save.id,
        displayName: save.displayName,
      });
      setRedeemMsg({ ok: true, text: res.message[lang] });
      setRedeemInput('');
      if (res.economySnapshot) onEconomyUpdate(res.economySnapshot);
      onCosmeticsUnlocked(res.unlockedCosmeticIds);
      yosAudio.playHipHopVictory();
      onToast(res.message[lang]);
      void loadOverview();
    } catch (err) {
      const msg =
        err instanceof HipHopApiError && err.localizedMessage
          ? err.localizedMessage[lang]
          : err instanceof Error
            ? err.message
            : isAr
              ? 'تعذّر التحقق من الكود.'
              : 'Could not verify code.';
      setRedeemMsg({ ok: false, text: msg });
    } finally {
      setRedeemBusy(false);
    }
  };

  const stylesList = useMemo(() => {
    const enabledSet = new Set(overview?.config.enabledStyles ?? Object.keys(STYLE_ACCENTS));
    if (overview?.styles?.length) {
      return overview.styles.map((s) => ({
        id: s.id,
        name: s.name[lang],
        subtitle: s.subtitle[lang],
        color: s.secondaryColor,
        enabled: enabledSet.has(s.id),
      }));
    }
    return (Object.keys(STYLE_ACCENTS) as HipHopStyleId[]).map((id) => ({
      id,
      name: isAr ? STYLE_ACCENTS[id].nameAr : STYLE_ACCENTS[id].nameEn,
      subtitle: '',
      color: STYLE_ACCENTS[id].accent,
      enabled: enabledSet.has(id),
    }));
  }, [isAr, lang, overview]);

  const collectionItems = useMemo(() => {
    if (overview?.collection?.length) {
      return overview.collection.map((c) => ({
        ...c,
        owned:
          save.ownedCosmetics.includes(c.id) ||
          (!isTrialAccount && Boolean(overview.player.ownedCosmeticIds.includes(c.id))),
      }));
    }
    return [
      { id: 'skin_hiphop_legend', slot: 'skin' as const, name: { ar: 'YOS HIP HOP LEGEND', en: 'YOS HIP HOP LEGEND' }, description: { ar: 'جاكيت جلد وهودي فاخر + بنطال Cargo + حذاء Legend + 5 أنماط', en: 'Luxury hooded leather jacket, cargo pants, Legend sneakers & 5 styles' }, accentColor: '#fbbf24' },
      { id: 'back_yos_street_pack', slot: 'backbling' as const, name: { ar: 'YOS STREET PACK', en: 'YOS STREET PACK' }, description: { ar: 'حقيبة فاخرة بشعار التاج و Y وإضاءة بنفسجية', en: 'Quilted leather pack with Crown, raised Y & glow' }, accentColor: '#a855f7' },
      { id: 'pick_yos_beatshot', slot: 'pickaxe' as const, name: { ar: 'YOS BEATSHOT', en: 'YOS BEATSHOT' }, description: { ar: 'ميكروفون موسيقي + حلقات EQ + شفرات قتالية', en: 'Gold/violet mic head, EQ rings & combat blades' }, accentColor: '#f59e0b' },
      { id: 'glider_hiphop_board', slot: 'glider' as const, name: { ar: 'HIP HOP BOARD', en: 'HIP HOP BOARD' }, description: { ar: 'لوح طيران مستقبلي بخطوط EQ ومحركات مضيئة', en: 'Futuristic hoverboard with glowing EQ rails & pods' }, accentColor: '#fde047' },
      { id: 'emote_yos_legend_dance', slot: 'emote' as const, name: { ar: 'YOS LEGEND DANCE', en: 'YOS LEGEND DANCE' }, description: { ar: 'رقصة Hip Hop احترافية متناسقة', en: 'Pro Hip Hop dance + custom beat' }, accentColor: '#c084fc' },
      { id: 'emote_the_king_pose', slot: 'emote' as const, name: { ar: 'THE KING POSE', en: 'THE KING POSE' }, description: { ar: 'تحية القبعة + ظهور شعار Y ذهبي', en: 'Cap salute + blazing golden Y emblem' }, accentColor: '#facc15' },
      { id: 'wrap_yos_street_style', slot: 'wrap' as const, name: { ar: 'YOS STREET STYLE', en: 'YOS STREET STYLE' }, description: { ar: 'غلاف سلاح أسود بخطوط ذهبية وشعار Y', en: 'Matte black wrap with gold trim & Y logo' }, accentColor: '#eab308' },
    ].map((c) => ({ ...c, owned: save.ownedCosmetics.includes(c.id) }));
  }, [isTrialAccount, overview, save.ownedCosmetics]);

  const handleSelectCollectionItem = (itemId: string) => {
    setPreviewSlotId(itemId);
    if (itemId === 'back_yos_street_pack') {
      applyCameraPreset('back');
      setSelectedAnim('hiphop_idle');
      setActiveEmote(null);
    } else if (itemId === 'pick_yos_beatshot') {
      applyCameraPreset('front');
      setSelectedAnim('weapon_inspect');
      setActiveEmote(null);
    } else if (itemId === 'glider_hiphop_board') {
      applyCameraPreset('full');
      setSelectedAnim('hiphop_idle');
      setActiveEmote(null);
    } else if (itemId === 'emote_yos_legend_dance') {
      applyCameraPreset('full');
      setSelectedAnim('yos_dance');
      setActiveEmote('emote_yos_legend_dance');
      yosAudio.playHipHopBeat();
    } else if (itemId === 'emote_the_king_pose') {
      applyCameraPreset('full');
      setSelectedAnim('emote');
      setActiveEmote('emote_the_king_pose');
      yosAudio.playKingPoseDrop();
    } else if (itemId === 'wrap_yos_street_style') {
      applyCameraPreset('upper');
      setSelectedAnim('weapon_inspect');
      setActiveEmote(null);
    } else {
      applyCameraPreset('full');
      setSelectedAnim('hiphop_idle');
      setActiveEmote(null);
    }
  };

  const isWhiteBg = studioBg === 'white';

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className={`fixed inset-0 z-20 pt-11 sm:pt-14 overflow-hidden select-none ${
        isWhiteBg ? 'bg-[#f4f5f9] text-slate-900' : 'bg-[#07040e] text-white'
      }`}
    >
      {/* Full-Viewport Live 3D Stage */}
      <div
        ref={containerRef}
        className="absolute inset-0 cursor-grab active:cursor-grabbing"
      />

      {/* Top Left Identity Badge + 1-Click 5-Style Switcher Pills */}
      <div className="fixed top-14 sm:top-16 start-3 sm:start-6 z-30 max-w-[340px]">
        <div className="pointer-events-none">
          <div className={`text-[10px] font-black tracking-[0.26em] uppercase ${isWhiteBg ? 'text-amber-700' : 'text-amber-300'}`}>
            ULTRA MYTHIC · REMASTERED EDITION
          </div>
          <h1
            className={`font-display font-black text-xl sm:text-3xl tracking-[0.06em] leading-tight ${
              isWhiteBg ? 'text-slate-950' : 'text-white drop-shadow-[0_4px_16px_rgba(0,0,0,0.95)]'
            }`}
          >
            YOS HIP HOP LEGEND
          </h1>
          <div className={`text-xs font-extrabold tracking-wider ${isWhiteBg ? 'text-purple-700' : 'text-purple-200'}`}>
            THE KING OF THE STREETS · {STYLE_ACCENTS[selectedStyle].nameEn}
          </div>
        </div>

        {/* 1-Click 5 Styles Strip */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {stylesList.map((st, idx) => {
            const active = selectedStyle === st.id;
            return (
              <button
                key={st.id}
                type="button"
                disabled={!st.enabled}
                onClick={() => handleStylePick(st.id)}
                className={`px-2 py-1 rounded-lg text-[10px] font-black border transition-colors flex items-center gap-1 disabled:opacity-35 ${
                  active
                    ? 'bg-amber-400 text-[#090710] border-amber-500 shadow'
                    : isWhiteBg
                      ? 'bg-white text-slate-800 border-slate-300 hover:border-amber-500 shadow-sm'
                      : 'bg-[#0c0918] text-slate-200 border-white/15 hover:border-amber-300'
                }`}
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: st.color }} />
                <span>#{idx + 1}</span>
              </button>
            );
          })}
        </div>

        <div className="pointer-events-none mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
          <span
            className={`px-2 py-0.5 rounded border ${
              isWhiteBg
                ? 'bg-white border-amber-500/50 text-amber-800 shadow-sm'
                : 'bg-[#0c0918] border-amber-400/45 text-amber-200'
            }`}
          >
            {isAr ? `المالكون: ${overview?.stats.totalOwners ?? 0}` : `Owners: ${overview?.stats.totalOwners ?? 0}`}
          </span>
          <span
            className={`px-2 py-0.5 rounded border ${
              isWhiteBg
                ? 'bg-white border-purple-500/45 text-purple-800 shadow-sm'
                : 'bg-[#0c0918] border-purple-400/45 text-purple-200'
            }`}
          >
            {isAr ? 'مؤثرات تجميلية 100% — بدون Pay-to-Win' : 'Cosmetic VFX Only · Balanced Hitbox'}
          </span>
        </div>
      </div>

      {/* Top Right Camera Presets, Studio Toggle, Shades Toggle, GLB Export & Equip Action */}
      <div className="fixed top-14 sm:top-16 end-3 sm:end-6 z-30 flex flex-col items-end gap-2">
        <div className="flex flex-wrap justify-end gap-1 max-w-[360px]">
          {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((key) => {
            const active = cameraPreset === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => applyCameraPreset(key)}
                className={`px-2 py-1 rounded text-[10px] font-bold border transition-colors ${
                  active
                    ? 'bg-amber-400 text-[#090710] border-amber-500'
                    : isWhiteBg
                      ? 'bg-white text-slate-800 border-slate-300 hover:border-purple-500 shadow-sm'
                      : 'bg-[#0c0918] text-slate-200 border-white/15 hover:border-purple-400/60'
                }`}
              >
                {isAr ? CAMERA_PRESETS[key].labelAr : CAMERA_PRESETS[key].labelEn}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className={`px-2 py-1 rounded text-[10px] font-bold border flex items-center gap-1 ${
              isWhiteBg
                ? 'bg-white border-slate-300 text-purple-800 hover:border-amber-500 shadow-sm'
                : 'bg-[#0c0918] border-white/15 text-purple-200 hover:border-amber-300'
            }`}
            title="360° Auto Rotate"
          >
            {autoRotate ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>360°</span>
          </button>
        </div>

        <div className="flex flex-wrap justify-end items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShadesOn((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 transition-colors ${
              shadesOn
                ? 'bg-purple-600 text-white border-purple-400'
                : isWhiteBg
                  ? 'bg-white border-slate-300 text-slate-800 hover:border-purple-500 shadow-sm'
                  : 'bg-[#0d0919] border-white/20 text-slate-200 hover:border-purple-400'
            }`}
          >
            <Glasses className="w-3.5 h-3.5" />
            <span>{isAr ? (shadesOn ? 'نظارات: مفعّل' : 'نظارات') : (shadesOn ? 'Shades: On' : 'Shades')}</span>
          </button>

          <button
            type="button"
            onClick={() => setStudioBg((v) => (v === 'lobby' ? 'white' : 'lobby'))}
            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 transition-colors ${
              isWhiteBg
                ? 'bg-slate-900 border-slate-800 text-amber-300 hover:bg-slate-800'
                : 'bg-[#0d0919] border-amber-400/50 text-amber-200 hover:border-amber-300'
            }`}
          >
            {isWhiteBg ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            <span>{isAr ? (isWhiteBg ? 'لوبي موسيقي' : 'خلفية بيضاء') : (isWhiteBg ? 'Music Lobby' : 'White BG')}</span>
          </button>

          <button
            type="button"
            onClick={handleExportGLB}
            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 ${
              isWhiteBg
                ? 'bg-white border-purple-400/60 text-purple-900 hover:border-amber-500 shadow-sm'
                : 'bg-[#0d0919] border-purple-400/50 text-purple-100 hover:border-amber-300'
            }`}
          >
            <Download className={`w-3.5 h-3.5 ${isWhiteBg ? 'text-amber-600' : 'text-amber-300'}`} />
            <span>GLB 3D</span>
          </button>

          {ownsHipHop ? (
            <button
              type="button"
              onClick={() => {
                onEquipHipHop(selectedStyle, true);
                onToast(
                  isAr
                    ? '🎧 تم تجهيز YOS HIP HOP LEGEND والمجموعة الكاملة!'
                    : '🎧 Equipped YOS HIP HOP LEGEND & Full Collection!',
                );
              }}
              className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-purple-500 text-[#090710] font-black text-[11px] flex items-center gap-1.5 shadow-lg"
            >
              <Check className="w-3.5 h-3.5" />
              <span>
                {save.equipped.skinId === 'skin_hiphop_legend'
                  ? isAr
                    ? 'مجهّز الآن ✓'
                    : 'Equipped ✓'
                  : isAr
                    ? 'تجهيز الأسطورة'
                    : 'Equip Legend'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setDockOpen(true);
                setDockTab('redeem');
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0d0919]/95 border border-amber-400/60 text-amber-200 font-bold text-[11px] flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{isAr ? 'كود الاسترداد' : 'Redeem Code'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Bottom Control Dock */}
      <div className="fixed bottom-0 inset-x-0 z-30 flex flex-col">
        <div className="flex items-center justify-between gap-2 px-3 sm:px-6 py-1.5 bg-[#0a0714] border-t border-amber-400/35">
          <div className="flex items-center gap-1 overflow-x-auto yos-scroll">
            {(
              [
                { id: 'styles', icon: Palette, ar: 'الأشكال الخمسة (5)', en: '5 Styles' },
                { id: 'animations', icon: Sparkles, ar: 'الحركات والرقصات (11)', en: 'Animations & Emotes' },
                { id: 'collection', icon: Headphones, ar: 'THE YOS HIP HOP COLLECTION (7)', en: 'THE YOS HIP HOP COLLECTION (7)' },
                { id: 'redeem', icon: KeyRound, ar: 'كود الاسترداد السري', en: 'Secret Redeem Code' },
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
                  <span>{isAr ? tab.ar : tab.en}</span>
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
            <span className="hidden sm:inline">{dockOpen ? (isAr ? 'إخفاء' : 'Hide') : (isAr ? 'إظهار' : 'Controls')}</span>
          </button>
        </div>

        {dockOpen && (
          <div className="bg-[#080610] border-t border-white/10 px-3 sm:px-6 py-3 max-h-[34vh] overflow-y-auto yos-scroll">
            {dockTab === 'styles' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 max-w-6xl mx-auto">
                {stylesList.map((st) => {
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
                          className="w-3.5 h-3.5 rounded-sm shrink-0 border border-white/30"
                          style={{ backgroundColor: st.color }}
                        />
                        {active && (
                          <span className="text-[10px] font-black text-amber-300">
                            {isAr ? 'نشط' : 'ACTIVE'}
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
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 max-w-6xl mx-auto">
                {HIPHOP_ANIMATIONS.map((an) => {
                  const active =
                    selectedAnim === an.id &&
                    (!an.emoteId || activeEmote === an.emoteId);
                  return (
                    <button
                      key={`${an.id}_${an.en}`}
                      type="button"
                      onClick={() => {
                        setSelectedAnim(an.id);
                        setActiveEmote(an.emoteId ?? null);
                        setPreviewSlotId('skin_hiphop_legend');
                        an.sfx?.();
                      }}
                      className={`px-2.5 py-2.5 rounded-xl border text-[11px] font-bold transition-colors flex items-center justify-center gap-1.5 ${
                        active
                          ? 'bg-gradient-to-r from-amber-400 to-purple-500 text-[#090710] border-amber-200 font-black'
                          : 'bg-[#0e0b19] text-slate-200 border-white/10 hover:border-purple-400/50'
                      }`}
                    >
                      {an.sfx && <Music className="w-3 h-3 shrink-0" />}
                      <span className="truncate">{isAr ? an.ar : an.en}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {dockTab === 'collection' && (
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2.5 max-w-6xl mx-auto">
                {collectionItems.map((item) => {
                  const selected = previewSlotId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectCollectionItem(item.id)}
                      className={`p-2.5 rounded-xl border text-start transition-colors ${
                        selected
                          ? 'bg-[#1a1230] border-amber-400 shadow'
                          : item.owned
                            ? 'bg-[#141026] border-emerald-400/45 hover:border-amber-300'
                            : 'bg-[#0e0b19] border-white/10 hover:border-purple-400/50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-black mb-1">
                        <span className="uppercase" style={{ color: item.accentColor }}>
                          {item.slot}
                        </span>
                        <span className={item.owned ? 'text-emerald-300' : 'text-slate-400'}>
                          {item.owned ? (isAr ? 'مملوك' : 'OWNED') : (isAr ? 'معاينة 3D' : '3D')}
                        </span>
                      </div>
                      <div className="font-bold text-xs text-white leading-snug">{item.name[lang]}</div>
                      <div className="text-[10px] text-slate-300/75 mt-1 line-clamp-2">{item.description[lang]}</div>
                    </button>
                  );
                })}
              </div>
            )}

            {dockTab === 'redeem' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 max-w-5xl mx-auto text-xs">
                <form
                  onSubmit={handleRedeem}
                  className="p-3 rounded-xl bg-[#0e0b19] border border-amber-400/40 space-y-2"
                >
                  <div className="font-extrabold text-amber-300 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{isAr ? 'استرداد كود YOS HIP HOP LEGEND السري' : 'Redeem Secret Hip Hop Code'}</span>
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      value={redeemInput}
                      onChange={(e) => setRedeemInput(e.target.value)}
                      placeholder="YHIPHOP-XXXX-XXXX-XXXX"
                      className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-[#070510] border border-white/15 font-mono text-[11px] text-white uppercase outline-none focus:border-amber-400"
                    />
                    <button
                      type="submit"
                      disabled={redeemBusy}
                      className="px-3.5 py-2 rounded-lg bg-amber-400 text-[#090710] font-black text-[11px] disabled:opacity-50 flex items-center gap-1"
                    >
                      {redeemBusy ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                      <span>{redeemBusy ? '...' : isAr ? 'استرداد' : 'Redeem'}</span>
                    </button>
                  </div>
                  {redeemMsg && (
                    <div className={`text-[11px] font-bold ${redeemMsg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                      {redeemMsg.text}
                    </div>
                  )}
                </form>

                <div className="p-3 rounded-xl bg-[#0e0b19] border border-purple-400/35 space-y-1.5">
                  <div className="font-extrabold text-purple-200 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
                    <span>{isAr ? 'نظام الحماية والأكواد الفريدة' : 'Server-Side Code Security'}</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {isAr
                      ? 'الاسم التجريبي للكود هو YOS-HIPHOP-LEGEND، ويقوم الخادم عند الإصدار بتوليد أكواد حقيقية فريدة بصيغة YHIPHOP-XXXX-XXXX-XXXX مرتبطة بحساب واحد ومحمية من التكرار.'
                      : 'Template name: YOS-HIPHOP-LEGEND. When issued, the server generates unique YHIPHOP-XXXX-XXXX-XXXX codes with duplicate protection, account locking, and full audit logging.'}
                  </p>
                  <div className="flex items-center gap-2 text-[10px] font-mono text-amber-200">
                    <Crown className="w-3.5 h-3.5" />
                    <span>{overview?.sampleCodeTemplate ?? 'YOS-HIPHOP-LEGEND'} → YHIPHOP-XXXX-XXXX-XXXX</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
