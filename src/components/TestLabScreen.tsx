import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Crosshair,
  Flame,
  Play,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  User,
  Zap,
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
  COSMETICS,
  PLAYER_CLASSES,
  RARITY_COLORS,
  WEAPON_MAP,
  WEAPONS,
} from '../game/data';
import type {
  CosmeticItem,
  Language,
  MythicAbilityType,
  PlayerClassDef,
  PlayerClassId,
  PlayerSave,
  Rarity,
  WeaponCategory,
  WeaponDef,
} from '../game/types';

interface TestLabScreenProps {
  save: PlayerSave;
  onEquipClass: (classId: PlayerClassId) => void;
  onEquipSkin: (skinId: string) => void;
  onLaunchLiveTraining: (opts: { testWeaponId: string; classId: PlayerClassId; skinId?: string }) => void;
  onToast: (msg: string) => void;
}

type LabTab = 'weapons' | 'characters' | 'abilities';
type CameraPreset = 'range' | 'hero' | 'weapon';

interface DummyState {
  id: number;
  labelAr: string;
  labelEn: string;
  distLabel: string;
  baseX: number;
  baseZ: number;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  hitFlash: number;
  freezeTimer: number;
  burnTimer: number;
  burnTickAccum: number;
  alive: boolean;
  respawnTimer: number;
}

interface ProjectedDummy {
  id: number;
  label: string;
  distLabel: string;
  sx: number;
  sy: number;
  visible: boolean;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  freeze: boolean;
  burn: boolean;
  alive: boolean;
  selected: boolean;
}

interface FloatingHit {
  id: number;
  text: string;
  sx: number;
  sy: number;
  color: string;
  headshot: boolean;
  createdAt: number;
}

interface ActiveFx {
  obj: THREE.Object3D;
  life: number;
  maxLife: number;
  vx?: number;
  vy?: number;
  vz?: number;
  expand?: number;
  homingHero?: boolean;
}

const WEAPON_FILTER_ITEMS: Array<{ id: 'all' | 'mythic' | WeaponCategory; ar: string; en: string }> = [
  { id: 'all', ar: 'الكل', en: 'All' },
  { id: 'mythic', ar: 'ميثيك', en: 'Mythic' },
  { id: 'ar', ar: 'هجومي', en: 'AR' },
  { id: 'shotgun', ar: 'شوزن', en: 'Shotgun' },
  { id: 'smg', ar: 'رشاش', en: 'SMG' },
  { id: 'sniper', ar: 'قناصة', en: 'Sniper' },
  { id: 'pistol', ar: 'مسدس', en: 'Pistol' },
  { id: 'explosive', ar: 'متفجر', en: 'Explosive' },
  { id: 'mobility', ar: 'حركة', en: 'Mobility' },
  { id: 'melee', ar: 'قريب', en: 'Melee' },
];

const RARITY_FILTER_ITEMS: Array<{ id: 'all' | Rarity; ar: string; en: string }> = [
  { id: 'all', ar: 'الكل', en: 'All' },
  { id: 'mythic', ar: 'خرافي', en: 'Mythic' },
  { id: 'exclusive', ar: 'حصري', en: 'Exclusive' },
  { id: 'legendary', ar: 'أسطوري', en: 'Legendary' },
  { id: 'epic', ar: 'ملحمي', en: 'Epic' },
  { id: 'rare', ar: 'نادر', en: 'Rare' },
];

const STANCE_OPTIONS: Array<{ id: StudioAnimMode; ar: string; en: string }> = [
  { id: 'idle', ar: 'وقوف', en: 'Idle' },
  { id: 'aim', ar: 'تصويب', en: 'Aim' },
  { id: 'run', ar: 'ركض', en: 'Run' },
  { id: 'reload', ar: 'تعبئة', en: 'Reload' },
  { id: 'victory', ar: 'احتفال', en: 'Victory' },
];

const ABILITY_META: Record<MythicAbilityType, { color: string; ar: string; en: string }> = {
  chain_lightning: { color: '#38bdf8', ar: 'صاعقة متسلسلة', en: 'Chain Lightning' },
  freeze_slow: { color: '#67e8f9', ar: 'تجميد جليدي', en: 'Deep Freeze' },
  solar_burn: { color: '#fb923c', ar: 'حريق العنقاء', en: 'Solar Burn' },
  lifesteal: { color: '#f43f5e', ar: 'امتصاص الحياة', en: 'Lifesteal' },
  vortex_pull: { color: '#a855f7', ar: 'الثقب الأسود', en: 'Singularity Pull' },
  blink_strike: { color: '#c084fc', ar: 'ومضة الصدمة', en: 'Blink Shockwave' },
  shield_breaker: { color: '#22d3ee', ar: 'كاسر الدروع', en: 'Shield Breaker' },
  pierce_builds: { color: '#facc15', ar: 'اختراق البناء', en: 'Build Piercer' },
  time_slow: { color: '#60a5fa', ar: 'إبطاء الزمن', en: 'Chrono Slow' },
};

function makeInitialDummies(withShield: boolean): DummyState[] {
  return [
    {
      id: 0,
      labelAr: 'قريب',
      labelEn: 'Close',
      distLabel: '8m',
      baseX: -2.2,
      baseZ: -5.8,
      x: -2.2,
      z: -5.8,
      hp: 100,
      maxHp: 100,
      shield: withShield ? 100 : 0,
      maxShield: 100,
      hitFlash: 0,
      freezeTimer: 0,
      burnTimer: 0,
      burnTickAccum: 0,
      alive: true,
      respawnTimer: 0,
    },
    {
      id: 1,
      labelAr: 'متوسط',
      labelEn: 'Mid',
      distLabel: '18m',
      baseX: 0.4,
      baseZ: -11.5,
      x: 0.4,
      z: -11.5,
      hp: 100,
      maxHp: 100,
      shield: withShield ? 100 : 0,
      maxShield: 100,
      hitFlash: 0,
      freezeTimer: 0,
      burnTimer: 0,
      burnTickAccum: 0,
      alive: true,
      respawnTimer: 0,
    },
    {
      id: 2,
      labelAr: 'بعيد',
      labelEn: 'Far',
      distLabel: '30m',
      baseX: 3.1,
      baseZ: -16.8,
      x: 3.1,
      z: -16.8,
      hp: 100,
      maxHp: 100,
      shield: withShield ? 100 : 0,
      maxShield: 100,
      hitFlash: 0,
      freezeTimer: 0,
      burnTimer: 0,
      burnTickAccum: 0,
      alive: true,
      respawnTimer: 0,
    },
  ];
}

function buildDummyMesh(accentHex: string): { group: THREE.Group; bodyMat: THREE.MeshStandardMaterial; headMat: THREE.MeshStandardMaterial; ring: THREE.Mesh } {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.42,
    metalness: 0.55,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    emissive: accentHex,
    emissiveIntensity: 0.12,
    roughness: 0.35,
    metalness: 0.4,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 0.18, 24), new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5, metalness: 0.65 }));
  base.position.y = 0.09;
  group.add(base);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 0.84, 32),
    new THREE.MeshBasicMaterial({ color: accentHex, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  group.add(ring);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.05, 0.42), bodyMat);
  torso.position.y = 1.15;
  torso.castShadow = true;
  group.add(torso);

  const chestPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.45, 0.46),
    new THREE.MeshStandardMaterial({ color: '#334155', emissive: accentHex, emissiveIntensity: 0.22, roughness: 0.35, metalness: 0.65 }),
  );
  chestPlate.position.y = 1.32;
  group.add(chestPlate);

  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.68, 12), bodyMat);
  legs.position.y = 0.42;
  group.add(legs);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 16), headMat);
  head.position.y = 1.98;
  head.castShadow = true;
  group.add(head);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.1, 0.18),
    new THREE.MeshBasicMaterial({ color: accentHex }),
  );
  visor.position.set(0, 2.0, 0.2);
  group.add(visor);

  return { group, bodyMat, headMat, ring };
}

function makeLightningLine(from: THREE.Vector3, to: THREE.Vector3, color: string): THREE.Line {
  const pts: THREE.Vector3[] = [];
  const segs = 7;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = new THREE.Vector3().lerpVectors(from, to, t);
    if (i > 0 && i < segs) {
      p.x += (Math.random() - 0.5) * 0.6;
      p.y += (Math.random() - 0.5) * 0.55;
      p.z += (Math.random() - 0.5) * 0.5;
    }
    pts.push(p);
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1 });
  return new THREE.Line(geo, mat);
}

export const TestLabScreen: React.FC<TestLabScreenProps> = ({
  save,
  onEquipClass,
  onEquipSkin,
  onLaunchLiveTraining,
  onToast,
}) => {
  const lang: Language = save.settings.language;
  const isAr = lang === 'ar';

  const [tab, setTab] = useState<LabTab>('weapons');
  const [weaponFilter, setWeaponFilter] = useState<'all' | 'mythic' | WeaponCategory>('all');
  const [weaponQuery, setWeaponQuery] = useState('');
  const [selectedWeaponId, setSelectedWeaponId] = useState<string>('storm_caller_mythic');

  const [rarityFilter, setRarityFilter] = useState<'all' | Rarity>('all');
  const [skinQuery, setSkinQuery] = useState('');
  const [selectedSkinId, setSelectedSkinId] = useState<string>(save.equipped.skinId);

  const [selectedClassId, setSelectedClassId] = useState<PlayerClassId>(save.equipped.classId);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('range');
  const [stance, setStance] = useState<StudioAnimMode>('aim');
  const [withShield, setWithShield] = useState<boolean>(true);
  const [selectedDummyIdx, setSelectedDummyIdx] = useState<number>(1);
  const [webglFailed, setWebglFailed] = useState<boolean>(false);

  // Live telemetry stats
  const [totalDamage, setTotalDamage] = useState<number>(0);
  const [shotsFired, setShotsFired] = useState<number>(0);
  const [headshots, setHeadshots] = useState<number>(0);
  const [dps, setDps] = useState<number>(0);
  const [lastTtkMs, setLastTtkMs] = useState<number | null>(null);
  const [heroHp, setHeroHp] = useState<number>(100);
  const [heroShield, setHeroShield] = useState<number>(50);
  const [projectedDummies, setProjectedDummies] = useState<ProjectedDummy[]>([]);
  const [floatingHits, setFloatingHits] = useState<FloatingHit[]>([]);
  const [activeAbilityNote, setActiveAbilityNote] = useState<string | null>(null);
  const [magAmmo, setMagAmmo] = useState<number>(WEAPON_MAP.storm_caller_mythic?.magSize ?? 36);
  const [isReloading, setIsReloading] = useState<boolean>(false);

  const selectedWeapon: WeaponDef = WEAPON_MAP[selectedWeaponId] ?? WEAPONS[0];
  const selectedClass: PlayerClassDef = PLAYER_CLASSES.find((c) => c.id === selectedClassId) ?? PLAYER_CLASSES[0];
  const allSkins = useMemo<CosmeticItem[]>(
    () =>
      COSMETICS.filter(
        (c) =>
          c.slot === 'skin' &&
          ((c.source !== 'code_only' && !c.unreleased) || save.ownedCosmetics.includes(c.id)),
      ),
    [save.ownedCosmetics],
  );
  const selectedSkin = useMemo(
    () => allSkins.find((s) => s.id === selectedSkinId) ?? allSkins[0],
    [allSkins, selectedSkinId],
  );
  const abilityWeapons = useMemo(
    () => WEAPONS.filter((w) => Boolean(w.specialAbility)),
    [],
  );

  const filteredWeapons = useMemo(() => {
    const q = weaponQuery.trim().toLowerCase();
    return WEAPONS.filter((w) => {
      if (w.category === 'heal' || w.category === 'shield') return false;
      if (weaponFilter === 'mythic' && w.rarity !== 'mythic') return false;
      if (weaponFilter !== 'all' && weaponFilter !== 'mythic' && w.category !== weaponFilter) return false;
      if (q && !w.name.ar.toLowerCase().includes(q) && !w.name.en.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [weaponFilter, weaponQuery]);

  const filteredSkins = useMemo(() => {
    const q = skinQuery.trim().toLowerCase();
    return allSkins.filter((s) => {
      if (rarityFilter !== 'all' && s.rarity !== rarityFilter) return false;
      if (q && !s.name.ar.toLowerCase().includes(q) && !s.name.en.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allSkins, rarityFilter, skinQuery]);

  // Refs for Three.js engine loop
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const heroRigRef = useRef<HeroRig | null>(null);
  const dummyMeshesRef = useRef<Array<{ group: THREE.Group; bodyMat: THREE.MeshStandardMaterial; headMat: THREE.MeshStandardMaterial; ring: THREE.Mesh }>>([]);
  const coverWallRef = useRef<THREE.Mesh | null>(null);
  const muzzleLightRef = useRef<THREE.PointLight | null>(null);
  const fxListRef = useRef<ActiveFx[]>([]);
  const dummiesRef = useRef<DummyState[]>(makeInitialDummies(true));
  const hitLogRef = useRef<Array<{ t: number; dmg: number }>>([]);
  const combatStartRef = useRef<number | null>(null);
  const heroRecoilRef = useRef<number>(0);
  const muzzleFlashRef = useRef<number>(0);
  const orbitYawRef = useRef<number>(0.28);
  const orbitDistBonusRef = useRef<number>(0);
  const draggingRef = useRef<{ active: boolean; lastX: number; moved: boolean }>({ active: false, lastX: 0, moved: false });
  const floatingIdRef = useRef<number>(1);
  const cameraPresetRef = useRef<CameraPreset>('range');
  const stanceRef = useRef<StudioAnimMode>('aim');
  const selectedDummyIdxRef = useRef<number>(1);
  const langRef = useRef<Language>(lang);
  const timeSlowRef = useRef<number>(0);
  const reloadTimerRef = useRef<number | null>(null);
  const burstTimerRef = useRef<number[]>([]);

  cameraPresetRef.current = cameraPreset;
  stanceRef.current = stance;
  selectedDummyIdxRef.current = selectedDummyIdx;
  langRef.current = lang;

  // Reset ammo when switching weapon
  useEffect(() => {
    if (reloadTimerRef.current !== null) {
      window.clearTimeout(reloadTimerRef.current);
      reloadTimerRef.current = null;
    }
    setIsReloading(false);
    setMagAmmo(Math.max(1, selectedWeapon.magSize));
    if (heroRigRef.current) {
      setHeroRigWeapon(heroRigRef.current, selectedWeapon.category, selectedWeapon.color, selectedWeapon.color);
    }
    if (coverWallRef.current) {
      coverWallRef.current.visible = selectedWeapon.specialAbility === 'pierce_builds';
    }
  }, [selectedWeapon]);

  // Reset hero HP/Shield preview when changing class
  useEffect(() => {
    setHeroHp(100 + selectedClass.bonusHp);
    setHeroShield(50 + selectedClass.bonusShield);
  }, [selectedClass]);

  // Spawn floating hit popup
  const pushFloatingHit = useCallback((worldPos: THREE.Vector3, text: string, color: string, headshot: boolean) => {
    const cam = cameraRef.current;
    const host = canvasHostRef.current;
    if (!cam || !host) return;
    const v = worldPos.clone().project(cam);
    if (v.z < -1 || v.z > 1) return;
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    const sx = (v.x * 0.5 + 0.5) * w + (Math.random() - 0.5) * 20;
    const sy = (-v.y * 0.5 + 0.5) * h;
    const id = floatingIdRef.current++;
    const now = performance.now();
    setFloatingHits((prev) => [...prev.slice(-10), { id, text, sx, sy, color, headshot, createdAt: now }]);
    window.setTimeout(() => {
      setFloatingHits((prev) => prev.filter((item) => item.id !== id));
    }, 850);
  }, []);

  const addFx = useCallback((fx: ActiveFx) => {
    const scene = sceneRef.current;
    if (!scene) return;
    scene.add(fx.obj);
    fxListRef.current.push(fx);
  }, []);

  const spawnBurst = useCallback(
    (pos: THREE.Vector3, colorHex: string, count = 8) => {
      for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.11, 0.11),
          new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 }),
        );
        m.position.copy(pos);
        addFx({
          obj: m,
          life: 0.42 + Math.random() * 0.25,
          maxLife: 0.65,
          vx: (Math.random() - 0.5) * 6.2,
          vy: 1.8 + Math.random() * 4.5,
          vz: (Math.random() - 0.5) * 6.2,
        });
      }
    },
    [addFx],
  );

  const spawnTracer = useCallback(
    (from: THREE.Vector3, to: THREE.Vector3, colorHex: string, thickness = 0.045) => {
      const diff = new THREE.Vector3().subVectors(to, from);
      const len = Math.max(0.1, diff.length());
      const geo = new THREE.CylinderGeometry(thickness, thickness * 0.6, len, 6);
      geo.rotateX(Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(from).addScaledVector(diff, 0.5);
      mesh.lookAt(to);
      addFx({ obj: mesh, life: 0.18, maxLife: 0.18 });
    },
    [addFx],
  );

  const spawnRing = useCallback(
    (pos: THREE.Vector3, colorHex: string, scaleSpeed = 8, life = 0.55) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.65, 32),
        new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pos.x, Math.max(0.08, pos.y), pos.z);
      addFx({ obj: ring, life, maxLife: life, expand: scaleSpeed });
    },
    [addFx],
  );

  const applyDamageToDummy = useCallback(
    (dummyIdx: number, rawDamage: number, headshot: boolean, labelColor: string, noteOverride?: string) => {
      const d = dummiesRef.current[dummyIdx];
      if (!d || !d.alive) return;
      const now = performance.now();
      if (combatStartRef.current === null) combatStartRef.current = now;

      let rem = Math.round(rawDamage);
      if (d.shield > 0) {
        const absorb = Math.min(d.shield, rem);
        d.shield -= absorb;
        rem -= absorb;
      }
      if (rem > 0) {
        d.hp = Math.max(0, d.hp - rem);
      }
      d.hitFlash = 0.16;

      hitLogRef.current.push({ t: now, dmg: Math.round(rawDamage) });
      const cutoff = now - 3000;
      hitLogRef.current = hitLogRef.current.filter((e) => e.t >= cutoff);
      const sum3 = hitLogRef.current.reduce((s, e) => s + e.dmg, 0);
      setDps(Math.round(sum3 / 3));
      setTotalDamage((prev) => prev + Math.round(rawDamage));

      const worldHit = new THREE.Vector3(d.x, headshot ? 2.15 : 1.5, d.z);
      pushFloatingHit(worldHit, noteOverride ?? `${Math.round(rawDamage)}${headshot ? '!' : ''}`, labelColor, headshot);

      if (d.hp <= 0) {
        d.alive = false;
        d.respawnTimer = 2.0;
        const elapsedMs = Math.max(50, Math.round(now - combatStartRef.current));
        setLastTtkMs(elapsedMs);
        combatStartRef.current = null;
        spawnBurst(new THREE.Vector3(d.x, 1.3, d.z), '#facc15', 14);
      }
    },
    [pushFloatingHit, spawnBurst],
  );

  const handleResetDummies = useCallback(
    (shieldOverride?: boolean) => {
      const useShield = shieldOverride ?? withShield;
      dummiesRef.current = makeInitialDummies(useShield);
      hitLogRef.current = [];
      combatStartRef.current = null;
      setTotalDamage(0);
      setShotsFired(0);
      setHeadshots(0);
      setDps(0);
      setLastTtkMs(null);
      setActiveAbilityNote(null);
      setFloatingHits([]);
      setHeroHp(100 + selectedClass.bonusHp);
      setHeroShield(50 + selectedClass.bonusShield);
    },
    [withShield, selectedClass],
  );

  const handleReload = useCallback(() => {
    if (isReloading || selectedWeapon.category === 'melee') return;
    setIsReloading(true);
    setStance('reload');
    yosAudio.playClick();
    const reloadScale = selectedClass.id === 'assault' ? 0.9 : 1;
    const ms = Math.max(250, Math.round(selectedWeapon.reloadTime * reloadScale * 1000));
    reloadTimerRef.current = window.setTimeout(() => {
      setMagAmmo(Math.max(1, selectedWeapon.magSize));
      setIsReloading(false);
      setStance('aim');
      reloadTimerRef.current = null;
    }, ms);
  }, [isReloading, selectedWeapon, selectedClass]);

  const fireShot = useCallback(
    (opts?: { headshot?: boolean; dummyIdx?: number; forceAbility?: boolean; weaponOverride?: WeaponDef }) => {
      const w = opts?.weaponOverride ?? selectedWeapon;
      const targetIdx = opts?.dummyIdx ?? selectedDummyIdxRef.current;
      let dummy = dummiesRef.current[targetIdx];
      if (!dummy || !dummy.alive) {
        dummy = dummiesRef.current.find((d) => d.alive) ?? dummiesRef.current[0];
        if (!dummy.alive) {
          dummy.alive = true;
          dummy.hp = dummy.maxHp;
          dummy.shield = withShield ? dummy.maxShield : 0;
        }
      }
      const dIdx = dummy.id;
      const isHead = Boolean(opts?.headshot);

      if (!opts?.weaponOverride && w.category !== 'melee' && !opts?.forceAbility) {
        if (magAmmo <= 0) {
          handleReload();
          return;
        }
        setMagAmmo((m) => Math.max(0, m - 1));
      }

      yosAudio.unlock();
      yosAudio.playWeapon(w.category);
      yosAudio.playHit(isHead);
      heroRecoilRef.current = 1.0;
      muzzleFlashRef.current = 0.08;
      setShotsFired((s) => s + 1);
      if (isHead) setHeadshots((h) => h + 1);

      const muzzlePos = new THREE.Vector3(0.42, 1.48, 0.72);
      const rig = heroRigRef.current;
      if (rig) {
        rig.muzzlePoint.getWorldPosition(muzzlePos);
      }
      const targetPos = new THREE.Vector3(dummy.x, isHead ? 1.98 : 1.32, dummy.z);

      spawnTracer(muzzlePos, targetPos, w.color, w.specialAbility === 'pierce_builds' ? 0.075 : 0.045);
      spawnBurst(targetPos, isHead ? '#fde047' : w.color, isHead ? 12 : 7);

      const dmg = Math.round(w.damage * (isHead ? w.headshotMult : 1));
      applyDamageToDummy(dIdx, dmg, isHead, isHead ? '#fde047' : w.color);

      // Trigger real visual & gameplay special ability effects
      const ab = w.specialAbility;
      if (ab) {
        const meta = ABILITY_META[ab];
        setActiveAbilityNote(isAr ? meta.ar : meta.en);
        switch (ab) {
          case 'chain_lightning': {
            const others = dummiesRef.current.filter((d) => d.id !== dIdx && d.alive);
            let prev = targetPos.clone();
            for (const o of others) {
              const oPos = new THREE.Vector3(o.x, 1.35, o.z);
              const line = makeLightningLine(prev, oPos, '#38bdf8');
              addFx({ obj: line, life: 0.34, maxLife: 0.34 });
              applyDamageToDummy(o.id, Math.round(dmg * 0.45), false, '#38bdf8', `⚡ ${Math.round(dmg * 0.45)}`);
              prev = oPos;
            }
            break;
          }
          case 'freeze_slow': {
            dummy.freezeTimer = 3.0;
            spawnRing(new THREE.Vector3(dummy.x, 0.1, dummy.z), '#67e8f9', 5.5, 0.65);
            break;
          }
          case 'solar_burn': {
            dummy.burnTimer = 4.0;
            dummy.burnTickAccum = 0.45;
            spawnRing(new THREE.Vector3(dummy.x, 0.1, dummy.z), '#fb923c', 5.0, 0.6);
            spawnBurst(targetPos, '#fb923c', 12);
            break;
          }
          case 'lifesteal': {
            const healVal = Math.max(8, Math.round(dmg * 0.35));
            setHeroHp((hp) => Math.min(100 + selectedClass.bonusHp, hp + healVal));
            for (let i = 0; i < 4; i++) {
              const orb = new THREE.Mesh(
                new THREE.SphereGeometry(0.11, 10, 10),
                new THREE.MeshBasicMaterial({ color: '#f43f5e', transparent: true, opacity: 0.95 }),
              );
              orb.position.copy(targetPos).add(new THREE.Vector3((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.6, 0));
              addFx({ obj: orb, life: 0.55, maxLife: 0.55, homingHero: true });
            }
            pushFloatingHit(new THREE.Vector3(0, 2.25, 0.8), `+${healVal} HP`, '#4ade80', false);
            break;
          }
          case 'vortex_pull': {
            const vortex = new THREE.Mesh(
              new THREE.SphereGeometry(0.8, 20, 16),
              new THREE.MeshBasicMaterial({ color: '#a855f7', transparent: true, opacity: 0.72, wireframe: true }),
            );
            vortex.position.set(dummy.x, 1.2, dummy.z);
            addFx({ obj: vortex, life: 0.9, maxLife: 0.9, expand: 3.5 });
            for (const o of dummiesRef.current) {
              o.x = THREE.MathUtils.lerp(o.x, dummy.x, 0.45);
              o.z = THREE.MathUtils.lerp(o.z, dummy.z, 0.45);
              if (o.id !== dIdx && o.alive) {
                applyDamageToDummy(o.id, Math.round(dmg * 0.4), false, '#c084fc');
              }
            }
            break;
          }
          case 'blink_strike': {
            spawnRing(new THREE.Vector3(0, 0.12, 0), '#c084fc', 12, 0.55);
            spawnRing(new THREE.Vector3(dummy.x, 0.12, dummy.z), '#c084fc', 8, 0.55);
            for (const o of dummiesRef.current) {
              if (o.id !== dIdx && o.alive) {
                applyDamageToDummy(o.id, Math.round(dmg * 0.55), false, '#c084fc');
              }
            }
            break;
          }
          case 'shield_breaker': {
            spawnRing(new THREE.Vector3(dummy.x, 0.15, dummy.z), '#22d3ee', 9.0, 0.55);
            if (dummy.shield > 0) {
              const extra = Math.min(dummy.shield, 45);
              dummy.shield -= extra;
              pushFloatingHit(new THREE.Vector3(dummy.x, 2.35, dummy.z), `EMP -${extra}`, '#22d3ee', true);
            }
            break;
          }
          case 'pierce_builds': {
            if (coverWallRef.current) {
              coverWallRef.current.visible = true;
            }
            spawnRing(new THREE.Vector3(dummy.x, 1.3, dummy.z + 1.4), '#facc15', 4.5, 0.45);
            break;
          }
          case 'time_slow': {
            timeSlowRef.current = 3.0;
            spawnRing(new THREE.Vector3(0, 0.15, -8), '#60a5fa', 16, 1.1);
            break;
          }
        }
      }
    },
    [
      selectedWeapon,
      magAmmo,
      handleReload,
      spawnTracer,
      spawnBurst,
      spawnRing,
      applyDamageToDummy,
      addFx,
      isAr,
      selectedClass.bonusHp,
      pushFloatingHit,
      withShield,
    ],
  );

  const fireBurst = useCallback(() => {
    burstTimerRef.current.forEach((t) => window.clearTimeout(t));
    burstTimerRef.current = [];
    const interval = Math.max(95, Math.min(260, Math.round(1000 / Math.max(1.5, selectedWeapon.fireRate))));
    for (let i = 0; i < 5; i++) {
      const id = window.setTimeout(() => {
        fireShot({ headshot: i === 2 });
      }, i * interval);
      burstTimerRef.current.push(id);
    }
  }, [fireShot, selectedWeapon.fireRate]);

  const testClassPulse = useCallback(() => {
    const heal = Math.round(45 * selectedClass.healBoost);
    setHeroHp((h) => Math.min(100 + selectedClass.bonusHp, h + heal));
    setHeroShield((s) => Math.min(100 + selectedClass.bonusShield, s + 25));
    spawnRing(new THREE.Vector3(0, 0.14, 0), selectedClass.color, 6.5, 0.6);
    pushFloatingHit(new THREE.Vector3(0, 2.2, 0.4), `+${heal} HP / +25 SH`, selectedClass.color, false);
    yosAudio.playChest();
    setActiveAbilityNote(isAr ? `تجربة فئة ${selectedClass.name.ar}` : `Tested ${selectedClass.name.en} Class`);
  }, [selectedClass, spawnRing, pushFloatingHit, isAr]);

  // Mount Three.js 3D Lab Viewport
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch {
      setWebglFailed(true);
      return;
    }

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    const onContextRestored = () => {
      setWebglFailed(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(Math.max(1, host.clientWidth), Math.max(1, host.clientHeight));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#090d14');
    scene.fog = new THREE.FogExp2('#090d14', 0.022);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      46,
      Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight),
      0.1,
      120,
    );
    cameraRef.current = camera;

    // Three-point studio lighting + subtle fill
    const hemi = new THREE.HemisphereLight('#c7d9ff', '#111827', 0.9);
    scene.add(hemi);

    const key = new THREE.DirectionalLight('#fff4e0', 1.9);
    key.position.set(7, 12, 8);
    scene.add(key);

    const rim = new THREE.DirectionalLight('#38bdf8', 1.35);
    rim.position.set(-8, 7, -10);
    scene.add(rim);

    const muzzleLight = new THREE.PointLight('#fbbf24', 0, 14);
    muzzleLight.position.set(0.4, 1.5, 0.8);
    scene.add(muzzleLight);
    muzzleLightRef.current = muzzleLight;

    // Tactical lab floor & distance range grid
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80),
      new THREE.MeshStandardMaterial({ color: '#0e141f', roughness: 0.65, metalness: 0.35 }),
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const grid = new THREE.GridHelper(60, 30, '#233047', '#162030');
    grid.position.y = 0.01;
    scene.add(grid);

    // Hero podium ring
    const podium = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.65, 0.14, 36),
      new THREE.MeshStandardMaterial({ color: '#141c2b', roughness: 0.4, metalness: 0.7 }),
    );
    podium.position.set(0, 0.07, 0);
    scene.add(podium);

    const podiumRing = new THREE.Mesh(
      new THREE.RingGeometry(1.42, 1.52, 48),
      new THREE.MeshBasicMaterial({ color: '#f59e0b', side: THREE.DoubleSide, transparent: true, opacity: 0.75 }),
    );
    podiumRing.rotation.x = -Math.PI / 2;
    podiumRing.position.set(0, 0.15, 0);
    scene.add(podiumRing);

    // Range lane markers
    for (const zMark of [-5.8, -11.5, -16.8]) {
      const strip = new THREE.Mesh(
        new THREE.PlaneGeometry(11, 0.08),
        new THREE.MeshBasicMaterial({ color: '#334155', transparent: true, opacity: 0.6 }),
      );
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(0, 0.02, zMark);
      scene.add(strip);
    }

    // Translucent build wall in front of mid dummy for Pierce Builds ability demo
    const coverWall = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 2.6, 0.22),
      new THREE.MeshStandardMaterial({
        color: '#facc15',
        emissive: '#f59e0b',
        emissiveIntensity: 0.2,
        transparent: true,
        opacity: 0.34,
        roughness: 0.25,
        metalness: 0.4,
      }),
    );
    coverWall.position.set(0.4, 1.3, -9.6);
    coverWall.visible = selectedWeapon.specialAbility === 'pierce_builds';
    scene.add(coverWall);
    coverWallRef.current = coverWall;

    // 3 Training Dummies
    const dummyAccents = ['#38bdf8', '#f59e0b', '#f43f5e'];
    dummyMeshesRef.current = dummiesRef.current.map((d, idx) => {
      const built = buildDummyMesh(dummyAccents[idx % dummyAccents.length]);
      built.group.position.set(d.x, 0, d.z);
      built.group.userData = { dummyIdx: idx };
      scene.add(built.group);
      return built;
    });

    // Resize observer
    const onResize = () => {
      if (!host) return;
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(host);

    // Raycaster for direct clicking on dummies
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const onPointerDown = (e: PointerEvent) => {
      draggingRef.current = { active: true, lastX: e.clientX, moved: false };
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!draggingRef.current.active) return;
      const dx = e.clientX - draggingRef.current.lastX;
      draggingRef.current.lastX = e.clientX;
      if (Math.abs(dx) > 2) draggingRef.current.moved = true;
      orbitYawRef.current += dx * 0.008;
    };
    const onPointerUp = (e: PointerEvent) => {
      const wasDrag = draggingRef.current.moved;
      draggingRef.current.active = false;
      if (wasDrag) return;
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const targets = dummyMeshesRef.current.map((dm) => dm.group);
      const hits = raycaster.intersectObjects(targets, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && obj.userData.dummyIdx === undefined) {
          obj = obj.parent;
        }
        if (obj && typeof obj.userData.dummyIdx === 'number') {
          setSelectedDummyIdx(obj.userData.dummyIdx);
          const isHeadHit = hits[0].point.y > 1.72;
          fireShot({ dummyIdx: obj.userData.dummyIdx, headshot: isHeadHit });
        }
      }
    };
    const onWheel = (e: WheelEvent) => {
      orbitDistBonusRef.current = THREE.MathUtils.clamp(orbitDistBonusRef.current + e.deltaY * 0.008, -2.5, 5.5);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let projAccum = 0;
    const targetCamPos = new THREE.Vector3();
    const targetLook = new THREE.Vector3();
    const curLook = new THREE.Vector3(0, 1.3, -4);

    const loop = (now: number) => {
      rafId = requestAnimationFrame(loop);
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (timeSlowRef.current > 0) timeSlowRef.current = Math.max(0, timeSlowRef.current - rawDt);
      const dt = timeSlowRef.current > 0 ? rawDt * 0.38 : rawDt;
      elapsed += dt;

      // Update camera smoothly based on active preset & orbit
      const yaw = orbitYawRef.current;
      const zoom = orbitDistBonusRef.current;
      if (cameraPresetRef.current === 'hero') {
        const d = 4.6 + zoom * 0.4;
        targetCamPos.set(Math.sin(yaw) * d, 1.85, Math.cos(yaw) * d);
        targetLook.set(0, 1.2, 0);
      } else if (cameraPresetRef.current === 'weapon') {
        const d = 2.8 + zoom * 0.25;
        targetCamPos.set(Math.sin(yaw + 0.55) * d, 1.5, Math.cos(yaw + 0.55) * d);
        targetLook.set(0.35, 1.25, 0.25);
      } else {
        const d = 7.6 + zoom * 0.55;
        targetCamPos.set(2.8 + Math.sin(yaw) * d * 0.55, 3.35, 4.4 + Math.cos(yaw) * d * 0.45);
        targetLook.set(0.2, 1.25, -7.2);
      }
      camera.position.lerp(targetCamPos, Math.min(1, rawDt * 6.5));
      curLook.lerp(targetLook, Math.min(1, rawDt * 6.5));
      camera.lookAt(curLook);

      // Animate Hero Rig
      heroRecoilRef.current = Math.max(0, heroRecoilRef.current - rawDt * 6.5);
      if (heroRigRef.current) {
        const dummyTarget = dummiesRef.current[selectedDummyIdxRef.current] ?? dummiesRef.current[1];
        const aimAngle =
          cameraPresetRef.current === 'range'
            ? Math.atan2(dummyTarget.x - 0, dummyTarget.z - 0)
            : Math.sin(elapsed * 0.4) * 0.08;
        heroRigRef.current.group.rotation.y = THREE.MathUtils.lerp(
          heroRigRef.current.group.rotation.y,
          aimAngle,
          Math.min(1, rawDt * 8),
        );
        animateHeroRig(heroRigRef.current, elapsed, {
          speed: stanceRef.current === 'run' ? 8.5 : 0,
          grounded: true,
          lobbyIdle: stanceRef.current === 'idle',
          recoilKick: heroRecoilRef.current,
          studioAnim: stanceRef.current,
          aimPitch: 0,
        });
      }

      if (muzzleFlashRef.current > 0) {
        muzzleFlashRef.current = Math.max(0, muzzleFlashRef.current - rawDt);
        muzzleLight.intensity = 7.5 * (muzzleFlashRef.current / 0.08);
      } else {
        muzzleLight.intensity = 0;
      }

      // Animate dummies & DoT / freeze / respawn
      for (let i = 0; i < dummiesRef.current.length; i++) {
        const d = dummiesRef.current[i];
        const dm = dummyMeshesRef.current[i];
        if (!dm) continue;

        if (!d.alive) {
          d.respawnTimer -= rawDt;
          if (d.respawnTimer <= 0) {
            d.alive = true;
            d.hp = d.maxHp;
            d.shield = withShield ? d.maxShield : 0;
            d.x = d.baseX;
            d.z = d.baseZ;
            d.freezeTimer = 0;
            d.burnTimer = 0;
          }
        } else {
          // Gentle return toward base position after vortex pull
          d.x = THREE.MathUtils.lerp(d.x, d.baseX, rawDt * 0.8);
          d.z = THREE.MathUtils.lerp(d.z, d.baseZ, rawDt * 0.8);

          if (d.freezeTimer > 0) d.freezeTimer = Math.max(0, d.freezeTimer - rawDt);
          if (d.burnTimer > 0) {
            d.burnTimer = Math.max(0, d.burnTimer - rawDt);
            d.burnTickAccum -= rawDt;
            if (d.burnTickAccum <= 0) {
              d.burnTickAccum = 0.5;
              const burnDmg = 9;
              let rem = burnDmg;
              if (d.shield > 0) {
                const abs = Math.min(d.shield, rem);
                d.shield -= abs;
                rem -= abs;
              }
              d.hp = Math.max(0, d.hp - rem);
              d.hitFlash = 0.09;
              setTotalDamage((prev) => prev + burnDmg);
              pushFloatingHit(new THREE.Vector3(d.x, 2.25, d.z), `🔥 ${burnDmg}`, '#fb923c', false);
              if (d.hp <= 0) {
                d.alive = false;
                d.respawnTimer = 2.0;
              }
            }
          }
        }

        dm.group.visible = d.alive;
        dm.group.position.set(d.x, 0, d.z);
        dm.group.rotation.y = Math.sin(elapsed * 0.7 + i * 1.4) * (d.freezeTimer > 0 ? 0.02 : 0.08);
        if (d.hitFlash > 0) {
          d.hitFlash = Math.max(0, d.hitFlash - rawDt);
          dm.bodyMat.emissive.set('#ffffff');
          dm.bodyMat.emissiveIntensity = 0.55;
        } else if (d.freezeTimer > 0) {
          dm.bodyMat.emissive.set('#38bdf8');
          dm.bodyMat.emissiveIntensity = 0.45;
        } else if (d.burnTimer > 0) {
          dm.bodyMat.emissive.set('#f97316');
          dm.bodyMat.emissiveIntensity = 0.45;
        } else {
          dm.bodyMat.emissive.set('#000000');
          dm.bodyMat.emissiveIntensity = 0;
        }
        (dm.ring.material as THREE.MeshBasicMaterial).opacity =
          i === selectedDummyIdxRef.current ? 0.95 : 0.35;
      }

      // Animate FX particles, tracers, rings, and lifesteal orbs
      for (let i = fxListRef.current.length - 1; i >= 0; i--) {
        const fx = fxListRef.current[i];
        fx.life -= rawDt;
        if (fx.life <= 0) {
          scene.remove(fx.obj);
          fxListRef.current.splice(i, 1);
          continue;
        }
        const ratio = Math.max(0, fx.life / fx.maxLife);
        if (fx.homingHero) {
          fx.obj.position.lerp(new THREE.Vector3(0, 1.35, 0), Math.min(1, rawDt * 7.5));
        } else {
          if (fx.vx !== undefined) fx.obj.position.x += fx.vx * rawDt;
          if (fx.vy !== undefined) {
            fx.obj.position.y += fx.vy * rawDt;
            fx.vy -= 12 * rawDt;
          }
          if (fx.vz !== undefined) fx.obj.position.z += fx.vz * rawDt;
        }
        if (fx.expand) {
          const s = 1 + (1 - ratio) * fx.expand;
          fx.obj.scale.set(s, s, s);
        }
        if ((fx.obj as THREE.Mesh).material) {
          const mat = (fx.obj as THREE.Mesh).material as THREE.Material & { opacity?: number };
          if (typeof mat.opacity === 'number') mat.opacity = ratio;
        }
      }

      renderer.render(scene, camera);

      // Throttled DOM projection for dummy HP overlays (~20Hz)
      projAccum += rawDt;
      if (projAccum >= 0.05) {
        projAccum = 0;
        const w = Math.max(1, host.clientWidth);
        const h = Math.max(1, host.clientHeight);
        const projected: ProjectedDummy[] = dummiesRef.current.map((d, idx) => {
          const v = new THREE.Vector3(d.x, 2.52, d.z).project(camera);
          return {
            id: d.id,
            label: langRef.current === 'ar' ? d.labelAr : d.labelEn,
            distLabel: d.distLabel,
            sx: (v.x * 0.5 + 0.5) * w,
            sy: (-v.y * 0.5 + 0.5) * h,
            visible: v.z > -1 && v.z < 1 && d.alive,
            hp: Math.round(d.hp),
            maxHp: d.maxHp,
            shield: Math.round(d.shield),
            maxShield: d.maxShield,
            freeze: d.freezeTimer > 0,
            burn: d.burnTimer > 0,
            alive: d.alive,
            selected: idx === selectedDummyIdxRef.current,
          };
        });
        setProjectedDummies(projected);
      }
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      burstTimerRef.current.forEach((t) => window.clearTimeout(t));
      if (reloadTimerRef.current !== null) window.clearTimeout(reloadTimerRef.current);
      renderer.dispose();
    };
    // Intentionally mounted once; state changes sync via dedicated effects below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Build / swap 3D Hero Rig when selected skin changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (heroRigRef.current) {
      scene.remove(heroRigRef.current.group);
    }
    const rig = createHeroRig({
      skinId: selectedSkinId,
      pickaxeId: save.equipped.pickaxeId,
      backblingId: save.equipped.backblingId,
      gliderId: save.equipped.gliderId,
      wrapId: save.equipped.wrapId,
      showShadow: true,
      custom: save.equipped.custom,
    });
    rig.group.position.set(0, 0.14, 0);
    setHeroRigWeapon(rig, selectedWeapon.category, selectedWeapon.color, selectedWeapon.color);
    scene.add(rig.group);
    heroRigRef.current = rig;
  }, [
    selectedSkinId,
    save.equipped.pickaxeId,
    save.equipped.backblingId,
    save.equipped.gliderId,
    save.equipped.wrapId,
    save.equipped.custom,
    selectedWeapon.category,
    selectedWeapon.color,
  ]);

  const theoreticalDps = Math.round(selectedWeapon.damage * selectedWeapon.fireRate);
  const ownsSelectedSkin = save.ownedCosmetics.includes(selectedSkinId);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-x-0 bottom-0 top-[46px] sm:top-[58px] z-20 flex flex-col lg:flex-row bg-[#090d14] text-slate-100 overflow-hidden"
    >
      {/* DOMINANT 3D TEST LAB STAGE */}
      <div className="relative flex-1 min-h-[42vh] lg:min-h-0 overflow-hidden select-none">
        {!webglFailed ? (
          <div ref={canvasHostRef} className="absolute inset-0 w-full h-full cursor-crosshair" />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0d1420] text-slate-300 gap-2 p-6 text-center">
            <Crosshair className="w-8 h-8 text-amber-400" />
            <div className="text-sm font-bold">
              {isAr ? 'معاينة ثلاثية الأبعاد غير متاحة على هذا الجهاز' : '3D preview unavailable on this device'}
            </div>
            <div className="text-xs text-slate-400">
              {isAr ? 'يمكنك تجربة الإحصائيات والقدرات والانتقال مباشرة لساحة التدريب الحية.' : 'You can still inspect stats, test abilities, and launch Live Training.'}
            </div>
          </div>
        )}

        {/* Projected Semantic Dummy HP/Shield Bars */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {projectedDummies.map(
            (d) =>
              d.visible && (
                <div
                  key={d.id}
                  style={{ left: `${d.sx}px`, top: `${d.sy}px`, transform: 'translate(-50%, -100%)' }}
                  className="absolute w-24 text-center"
                >
                  <div className="text-[10px] font-semibold text-slate-200 drop-shadow mb-0.5 whitespace-nowrap">
                    {d.label} · <span className="font-num tabular-nums">{d.distLabel}</span>
                    {d.freeze ? ' ❄' : ''}
                    {d.burn ? ' 🔥' : ''}
                  </div>
                  {d.maxShield > 0 && d.shield > 0 && (
                    <div className="h-1.5 w-full bg-slate-900/90 rounded-sm overflow-hidden mb-0.5 border border-white/10">
                      <div
                        className="h-full bg-sky-400 transition-all duration-150"
                        style={{ width: `${Math.min(100, (d.shield / d.maxShield) * 100)}%` }}
                      />
                    </div>
                  )}
                  <div
                    className={`h-1.5 w-full bg-slate-900/90 rounded-sm overflow-hidden border ${
                      d.selected ? 'border-amber-400' : 'border-white/15'
                    }`}
                  >
                    <div
                      className="h-full bg-emerald-400 transition-all duration-150"
                      style={{ width: `${Math.min(100, (d.hp / d.maxHp) * 100)}%` }}
                    />
                  </div>
                </div>
              ),
          )}

          {/* Floating Damage Popups */}
          {floatingHits.map((fh) => (
            <div
              key={fh.id}
              style={{
                left: `${fh.sx}px`,
                top: `${fh.sy}px`,
                color: fh.color,
                transform: 'translate(-50%, -50%)',
              }}
              className={`absolute font-num tabular-nums font-black drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] transition-opacity ${
                fh.headshot ? 'text-lg' : 'text-sm'
              }`}
            >
              {fh.text}
            </div>
          ))}
        </div>

        {/* Top Stage Title + Camera Focus Segmented Control */}
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-3 pointer-events-none">
          <div className="pointer-events-auto bg-black/55 backdrop-blur-sm border border-white/10 rounded-lg px-3 py-2">
            <h1 className="text-sm sm:text-base font-bold text-white leading-tight">
              {isAr ? 'مختبر التجربة قبل المباراة' : 'Pre-Match Test Lab'}
            </h1>
            <div className="text-[11px] text-slate-300 mt-0.5 flex items-center gap-1.5 flex-wrap">
              <span>{selectedWeapon.name[lang]}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedSkin.name[lang]}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedClass.name[lang]}</span>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1 p-1 bg-black/55 backdrop-blur-sm border border-white/10 rounded-lg">
            {(
              [
                ['range', isAr ? 'الرماية' : 'Range'],
                ['hero', isAr ? 'الشخصية' : 'Hero'],
                ['weapon', isAr ? 'السلاح' : 'Weapon'],
              ] as Array<[CameraPreset, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setCameraPreset(id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  cameraPreset === id ? 'bg-amber-400 text-slate-950' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Live Telemetry Strip (Clean unboxed tabular figures) */}
        <div className="absolute start-3 bottom-16 sm:bottom-20 bg-black/55 backdrop-blur-sm border border-white/10 rounded-lg px-3 py-2 flex items-center gap-4 text-[11px]">
          <div>
            <div className="text-slate-400">{isAr ? 'الضرر الكلي' : 'Damage'}</div>
            <div className="font-num tabular-nums font-bold text-white text-sm">{totalDamage}</div>
          </div>
          <div>
            <div className="text-slate-400">DPS</div>
            <div className="font-num tabular-nums font-bold text-amber-300 text-sm">{dps}</div>
          </div>
          <div>
            <div className="text-slate-400">{isAr ? 'طلقات / رأس' : 'Hits / HS'}</div>
            <div className="font-num tabular-nums font-bold text-slate-100 text-sm">
              {shotsFired} / {headshots}
            </div>
          </div>
          <div>
            <div className="text-slate-400">TTK</div>
            <div className="font-num tabular-nums font-bold text-sky-300 text-sm">
              {lastTtkMs !== null ? `${lastTtkMs}ms` : '--'}
            </div>
          </div>
        </div>

        {/* Active Ability Toast Note */}
        {activeAbilityNote && (
          <div className="pointer-events-none absolute end-3 bottom-16 sm:bottom-20 bg-black/65 backdrop-blur-sm border border-amber-400/35 rounded-lg px-3 py-1.5 text-xs font-semibold text-amber-200">
            {activeAbilityNote}
          </div>
        )}

        {/* Bottom Primary Interactive Firing Bar */}
        <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => fireShot({ headshot: false })}
              className="px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>{isAr ? 'إطلاق طلقة' : 'Fire Shot'}</span>
            </button>
            <button
              type="button"
              onClick={fireBurst}
              className="px-3 py-2 rounded-lg bg-white/12 hover:bg-white/20 border border-white/15 text-white font-semibold text-xs whitespace-nowrap shrink-0 transition-colors"
            >
              {isAr ? 'رشقة ×5' : 'Burst ×5'}
            </button>
            <button
              type="button"
              onClick={() => fireShot({ headshot: true })}
              className="px-3 py-2 rounded-lg bg-white/12 hover:bg-white/20 border border-white/15 text-amber-200 font-semibold text-xs whitespace-nowrap shrink-0 transition-colors"
            >
              {isAr ? 'ضربة رأس' : 'Headshot'}
            </button>
            {selectedWeapon.specialAbility && (
              <button
                type="button"
                onClick={() => fireShot({ headshot: false, forceAbility: true })}
                className="px-3 py-2 rounded-lg bg-sky-500/25 hover:bg-sky-500/40 border border-sky-400/45 text-sky-100 font-semibold text-xs flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{isAr ? 'تفعيل القدرة' : 'Trigger Ability'}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {selectedWeapon.category !== 'melee' && (
              <button
                type="button"
                onClick={handleReload}
                className="px-2.5 py-2 rounded-lg bg-black/60 hover:bg-black/80 border border-white/15 text-slate-200 text-xs font-num tabular-nums whitespace-nowrap shrink-0"
              >
                {isReloading
                  ? isAr
                    ? 'جاري التعبئة...'
                    : 'Reloading...'
                  : `${magAmmo} / ${selectedWeapon.magSize}`}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const next = !withShield;
                setWithShield(next);
                handleResetDummies(next);
              }}
              className="px-2.5 py-2 rounded-lg bg-black/60 hover:bg-black/80 border border-white/15 text-slate-200 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              {withShield ? (isAr ? 'درع: مفعّل' : 'Shield: On') : isAr ? 'درع: متوقف' : 'Shield: Off'}
            </button>
            <button
              type="button"
              onClick={() => handleResetDummies()}
              className="p-2 rounded-lg bg-black/60 hover:bg-black/80 border border-white/15 text-slate-200"
              title={isAr ? 'إعادة تعيين الأهداف' : 'Reset Dummies'}
              aria-label={isAr ? 'إعادة تعيين الأهداف' : 'Reset Dummies'}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* RIGHT / END INSPECTOR WORKBENCH */}
      <aside className="w-full lg:w-[400px] xl:w-[430px] h-[52vh] lg:h-full bg-[#0e141f] border-t lg:border-t-0 lg:border-s border-slate-400/15 flex flex-col shrink-0">
        {/* Workbench Tabs */}
        <div className="grid grid-cols-3 gap-1 p-2 border-b border-slate-400/15 shrink-0">
          {(
            [
              ['weapons', isAr ? 'الأسلحة' : 'Weapons', Crosshair],
              ['characters', isAr ? 'الشخصيات' : 'Characters', User],
              ['abilities', isAr ? 'الفئات والقدرات' : 'Abilities', Sparkles],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`py-2 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                  active ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-white/8'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto yos-scroll p-4 space-y-4">
          {tab === 'weapons' && (
            <>
              {/* Selected Weapon Spec Panel */}
              <div className="pb-4 border-b border-slate-400/15 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-slate-400">
                      {RARITY_COLORS[selectedWeapon.rarity][isAr ? 'labelAr' : 'labelEn']} · {selectedWeapon.category.toUpperCase()}
                    </div>
                    <h2 className="text-base font-bold text-white mt-0.5">{selectedWeapon.name[lang]}</h2>
                  </div>
                  <div className="text-end font-num tabular-nums">
                    <div className="text-[11px] text-slate-400">{isAr ? 'ضرر/ثانية نظري' : 'Base DPS'}</div>
                    <div className="text-lg font-bold text-amber-300">{theoreticalDps}</div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-y-2.5 gap-x-3 text-xs">
                  <div>
                    <div className="text-slate-400 text-[11px]">{isAr ? 'الضرر' : 'Damage'}</div>
                    <div className="font-num tabular-nums font-bold text-white">{selectedWeapon.damage}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-[11px]">{isAr ? 'ضربة الرأس' : 'Headshot'}</div>
                    <div className="font-num tabular-nums font-bold text-amber-300">
                      {Math.round(selectedWeapon.damage * selectedWeapon.headshotMult)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-[11px]">{isAr ? 'معدل الإطلاق' : 'Fire Rate'}</div>
                    <div className="font-num tabular-nums font-bold text-white">{selectedWeapon.fireRate}/s</div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-[11px]">{isAr ? 'المخزن' : 'Mag'}</div>
                    <div className="font-num tabular-nums font-bold text-white">{selectedWeapon.magSize}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-[11px]">{isAr ? 'إعادة التعبئة' : 'Reload'}</div>
                    <div className="font-num tabular-nums font-bold text-white">{selectedWeapon.reloadTime}s</div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-[11px]">{isAr ? 'المدى' : 'Range'}</div>
                    <div className="font-num tabular-nums font-bold text-white">{selectedWeapon.range}m</div>
                  </div>
                </div>

                {selectedWeapon.specialAbility && selectedWeapon.abilityName && (
                  <div className="pt-2 border-t border-slate-400/15 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-sky-300">{selectedWeapon.abilityName[lang]}</div>
                      {selectedWeapon.abilityDesc && (
                        <div className="text-[11px] text-slate-300 mt-0.5">{selectedWeapon.abilityDesc[lang]}</div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => fireShot({ headshot: false, forceAbility: true })}
                      className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 text-sky-200 text-[11px] font-semibold whitespace-nowrap shrink-0"
                    >
                      {isAr ? 'اختبار' : 'Test'}
                    </button>
                  </div>
                )}
              </div>

              {/* Search & Category Filter */}
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                  <input
                    type="text"
                    value={weaponQuery}
                    onChange={(e) => setWeaponQuery(e.target.value)}
                    placeholder={isAr ? 'ابحث عن سلاح...' : 'Search weapons...'}
                    className="w-full ps-8 pe-3 py-2 rounded-lg bg-white/6 border border-white/10 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400/60"
                  />
                </div>
                <div className="flex items-center gap-1 overflow-x-auto yos-scroll pb-1">
                  {WEAPON_FILTER_ITEMS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setWeaponFilter(f.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        weaponFilter === f.id ? 'bg-white text-slate-950' : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {f[lang]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Weapon List */}
              <div className="space-y-1.5">
                {filteredWeapons.map((w) => {
                  const active = w.id === selectedWeaponId;
                  const rarity = RARITY_COLORS[w.rarity];
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setSelectedWeaponId(w.id)}
                      className={`w-full px-3 py-2.5 rounded-lg border text-start flex items-center justify-between gap-2 transition-colors ${
                        active
                          ? 'bg-amber-400/12 border-amber-400/60 text-white'
                          : 'bg-white/4 border-white/8 hover:bg-white/8 text-slate-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{w.name[lang]}</div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          <span style={{ color: rarity.hex }}>{rarity[isAr ? 'labelAr' : 'labelEn']}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{w.damage} DMG</span>
                          {w.specialAbility ? (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span className="text-sky-300">{ABILITY_META[w.specialAbility][isAr ? 'ar' : 'en']}</span>
                            </>
                          ) : null}
                        </div>
                      </div>
                      <span className="font-num tabular-nums text-[11px] text-slate-300 shrink-0">
                        {Math.round(w.damage * w.fireRate)} DPS
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'characters' && (
            <>
              {/* Previewed Skin Details & Controls */}
              <div className="pb-4 border-b border-slate-400/15 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-slate-400">
                      {RARITY_COLORS[selectedSkin.rarity][isAr ? 'labelAr' : 'labelEn']} · {ownsSelectedSkin ? (isAr ? 'مملوك' : 'Owned') : isAr ? 'معاينة' : 'Preview'}
                    </div>
                    <h2 className="text-base font-bold text-white mt-0.5">{selectedSkin.name[lang]}</h2>
                    <p className="text-[11px] text-slate-300 mt-1">{selectedSkin.description[lang]}</p>
                  </div>
                </div>

                {/* Animation Stance Controls */}
                <div>
                  <div className="text-[11px] text-slate-400 mb-1.5">{isAr ? 'حركة العرض' : 'Animation'}</div>
                  <div className="flex items-center gap-1 flex-wrap">
                    {STANCE_OPTIONS.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setStance(st.id)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
                          stance === st.id ? 'bg-amber-400 text-slate-950' : 'bg-white/6 text-slate-300 hover:bg-white/12'
                        }`}
                      >
                        {st[lang]}
                      </button>
                    ))}
                  </div>
                </div>

                {ownsSelectedSkin && (
                  <button
                    type="button"
                    onClick={() => {
                      onEquipSkin(selectedSkin.id);
                      onToast(isAr ? `تم تجهيز ${selectedSkin.name.ar}` : `Equipped ${selectedSkin.name.en}`);
                    }}
                    className="w-full py-2 rounded-lg bg-white/10 hover:bg-white/18 border border-white/15 text-xs font-bold text-white transition-colors"
                  >
                    {save.equipped.skinId === selectedSkin.id
                      ? isAr
                        ? 'مُجهّزة حاليًا'
                        : 'Currently Equipped'
                      : isAr
                        ? 'تجهيز هذه الشخصية'
                        : 'Equip Character'}
                  </button>
                )}
              </div>

              {/* Search & Rarity Filter */}
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                  <input
                    type="text"
                    value={skinQuery}
                    onChange={(e) => setSkinQuery(e.target.value)}
                    placeholder={isAr ? 'ابحث عن شخصية أو سكن...' : 'Search characters...'}
                    className="w-full ps-8 pe-3 py-2 rounded-lg bg-white/6 border border-white/10 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400/60"
                  />
                </div>
                <div className="flex items-center gap-1 overflow-x-auto yos-scroll pb-1">
                  {RARITY_FILTER_ITEMS.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRarityFilter(r.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        rarityFilter === r.id ? 'bg-white text-slate-950' : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {r[lang]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Skin Grid */}
              <div className="grid grid-cols-2 gap-2">
                {filteredSkins.map((s) => {
                  const active = s.id === selectedSkinId;
                  const owned = save.ownedCosmetics.includes(s.id);
                  const rar = RARITY_COLORS[s.rarity];
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setSelectedSkinId(s.id);
                        setCameraPreset('hero');
                      }}
                      className={`p-2.5 rounded-lg border text-start transition-colors ${
                        active
                          ? 'bg-amber-400/12 border-amber-400/60'
                          : 'bg-white/4 border-white/8 hover:bg-white/8'
                      }`}
                    >
                      <div className="h-2 w-8 rounded-full mb-2" style={{ background: `linear-gradient(90deg, ${s.primaryColor}, ${s.accentColor})` }} />
                      <div className="text-xs font-bold text-white truncate">{s.name[lang]}</div>
                      <div className="text-[10.5px] text-slate-400 mt-0.5 truncate">
                        <span style={{ color: rar.hex }}>{rar[isAr ? 'labelAr' : 'labelEn']}</span>
                        {owned ? (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="text-emerald-300">{isAr ? 'مملوك' : 'Owned'}</span>
                          </>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'abilities' && (
            <>
              {/* Hero Class Selector & Stat Comparison */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-white">{isAr ? 'فئات اللاعبين والمهارات' : 'Player Classes'}</h2>
                  <button
                    type="button"
                    onClick={testClassPulse}
                    className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/18 border border-white/15 text-[11px] font-semibold text-slate-100 whitespace-nowrap"
                  >
                    {isAr ? 'تجربة التأثير' : 'Test Effect'}
                  </button>
                </div>

                {/* Live Class HP / Shield readout */}
                <div className="grid grid-cols-2 gap-2 text-xs pb-2 border-b border-slate-400/15">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">{isAr ? 'صحة المحاكاة' : 'Sim HP'}</span>
                    <span className="font-num tabular-nums font-bold text-emerald-300">
                      {heroHp} / {100 + selectedClass.bonusHp}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">{isAr ? 'درع المحاكاة' : 'Sim Shield'}</span>
                    <span className="font-num tabular-nums font-bold text-sky-300">
                      {heroShield} / {100 + selectedClass.bonusShield}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {PLAYER_CLASSES.map((c) => {
                    const active = c.id === selectedClassId;
                    const equipped = save.equipped.classId === c.id;
                    return (
                      <div
                        key={c.id}
                        className={`p-3 rounded-lg border transition-colors ${
                          active ? 'bg-white/8 border-amber-400/60' : 'bg-white/4 border-white/8'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedClassId(c.id)}
                            className="text-start flex-1 min-w-0"
                          >
                            <div className="text-xs font-bold text-white flex items-center gap-1.5">
                              <span>{c.name[lang]}</span>
                              <span className="text-[11px] font-normal text-slate-400">· {c.role[lang]}</span>
                            </div>
                            <div className="text-[11px] text-slate-300 mt-1">{c.passive[lang]}</div>
                            <div className="text-[10.5px] font-num tabular-nums text-slate-400 mt-1.5 flex items-center gap-2 flex-wrap">
                              <span>+{c.bonusHp} HP</span>
                              <span>+{c.bonusShield} SH</span>
                              <span>{Math.round(c.speedMult * 100)}% SPD</span>
                              {c.buildDiscount > 0 && <span>-{c.buildDiscount} MATS</span>}
                              {c.healBoost > 1 && <span>+{Math.round((c.healBoost - 1) * 100)}% HEAL</span>}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedClassId(c.id);
                              onEquipClass(c.id);
                              onToast(isAr ? `تم اختيار فئة ${c.name.ar}` : `Selected ${c.name.en} class`);
                            }}
                            className={`px-2.5 py-1.5 rounded-md text-[11px] font-bold whitespace-nowrap shrink-0 ${
                              equipped
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-white/10 hover:bg-white/20 text-white'
                            }`}
                          >
                            {equipped ? (isAr ? 'مُفعّلة' : 'Active') : isAr ? 'اختيار' : 'Select'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Mythic & Special Weapon Abilities Live Showcase */}
              <div className="pt-3 border-t border-slate-400/15 space-y-2">
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-amber-400" />
                  <span>{isAr ? 'اختبار القدرات الخاصة للأسلحة' : 'Special Weapon Abilities'}</span>
                </h3>
                <div className="space-y-1.5">
                  {abilityWeapons.map((w) => {
                    const meta = w.specialAbility ? ABILITY_META[w.specialAbility] : null;
                    return (
                      <div
                        key={w.id}
                        className="p-2.5 rounded-lg bg-white/4 border border-white/8 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {w.abilityName ? w.abilityName[lang] : meta?.[lang]}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate mt-0.5">{w.name[lang]}</div>
                          {w.abilityDesc && (
                            <div className="text-[10.5px] text-slate-300 mt-0.5">{w.abilityDesc[lang]}</div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedWeaponId(w.id);
                            setCameraPreset('range');
                            fireShot({ headshot: false, forceAbility: true, weaponOverride: w });
                          }}
                          className="px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-amber-400 hover:text-slate-950 border border-white/15 text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors"
                        >
                          {isAr ? 'تجربة' : 'Fire'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Sticky Bottom CTA: Equip & Jump into Live Training Range */}
        <div className="p-3 border-t border-slate-400/15 bg-[#0b1019] shrink-0 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="truncate flex items-center gap-1">
              <Shield className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              {selectedClass.name[lang]} · {selectedWeapon.name[lang]}
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              onLaunchLiveTraining({
                testWeaponId: selectedWeapon.id,
                classId: selectedClass.id,
                skinId: ownsSelectedSkin ? selectedSkin.id : undefined,
              })
            }
            className="w-full py-2.5 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>{isAr ? 'تجربة في ساحة التدريب الحية' : 'Test in Live Training Range'}</span>
          </button>
        </div>
      </aside>
    </div>
  );
};
