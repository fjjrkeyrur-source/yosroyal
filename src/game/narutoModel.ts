import * as THREE from 'three';
import { createContactShadowTexture } from './threeUtils';
import type { CharacterCustomization, WeaponCategory } from './types';
import type { HeroRig, StudioAnimMode } from './characterModel';

export type NarutoFormId =
  | 'naruto_normal'
  | 'naruto_sage'
  | 'naruto_kurama'
  | 'naruto_baryon';

export interface NarutoRigRefs {
  form: NarutoFormId;
  leftEyeMat: THREE.MeshBasicMaterial;
  rightEyeMat: THREE.MeshBasicMaterial;
  normalEyeTex: THREE.CanvasTexture;
  sageEyeTex: THREE.CanvasTexture;
  kuramaEyeTex: THREE.CanvasTexture;
  baryonEyeTex: THREE.CanvasTexture;
  sageEyeMarkL: THREE.Mesh;
  sageEyeMarkR: THREE.Mesh;
  baryonEyeMarkL: THREE.Mesh;
  baryonEyeMarkR: THREE.Mesh;
  whiskerMats: THREE.MeshBasicMaterial[];
  jacketMat: THREE.MeshStandardMaterial;
  jacketAccentMat: THREE.MeshStandardMaterial;
  collarMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  hairGlowMat: THREE.MeshStandardMaterial;
  sageCloakGroup: THREE.Group;
  sageCloakPanels: THREE.Group[];
  kuramaShroudGroup: THREE.Group;
  kuramaTails: THREE.Group[];
  magatamaRing: THREE.Group;
  kuramaAvatarGroup: THREE.Group;
  kuramaAvatarHead: THREE.Group;
  kuramaAvatarTails: THREE.Group[];
  kuramaAvatarMat: THREE.MeshStandardMaterial;
  kuramaAvatarScale: number;
  rasenganGroup: THREE.Group;
  rasenganCore: THREE.Mesh;
  rasenganShellA: THREE.Mesh;
  rasenganShellB: THREE.Mesh;
  auraRing: THREE.Mesh;
  auraMat: THREE.MeshBasicMaterial;
  headbandTailL: THREE.Mesh;
  headbandTailR: THREE.Mesh;
  headbandBandMesh: THREE.Mesh;
  headbandPlateMesh: THREE.Mesh;
  headbandClothMat: THREE.MeshStandardMaterial;
  headbandPlateMat: THREE.MeshStandardMaterial;
  ankleMat: THREE.MeshStandardMaterial;
  bootLeatherMat: THREE.MeshStandardMaterial;
  gloveWrapMats: THREE.MeshStandardMaterial[];
  sleeveUpperMats: THREE.MeshStandardMaterial[];
  sleeveForearmMats: THREE.MeshStandardMaterial[];
  zipperMesh: THREE.Mesh;
  backCrestMesh: THREE.Mesh;
  bellySealMesh: THREE.Mesh;
  magatamaBeadMats: THREE.MeshStandardMaterial[];
  kuramaHorns: THREE.Mesh[];
  kuramaCoatGroup: THREE.Group;
  kuramaCoatPanels: THREE.Group[];
  baryonCloakGroup: THREE.Group;
  baryonCoatPanels: THREE.Group[];
  baryonTails: THREE.Group[];
  baryonStripesGroup: THREE.Group;
  baryonRightBandages: THREE.Group;
  truthOrbsGroup: THREE.Group;
  truthOrbs: THREE.Mesh[];
  truthOrbBases: Array<[number, number, number]>;
  truthRodLeft: THREE.Mesh;
  truthRodRight: THREE.Mesh;
  shoulderCrests: THREE.Group[];
  kuramaMats: THREE.MeshStandardMaterial[];
  sageScrollGroup?: THREE.Group;
  kuramaGliderWings?: THREE.Group[];
}

interface NarutoTextures {
  normalEyeTex: THREE.CanvasTexture;
  sageEyeTex: THREE.CanvasTexture;
  kuramaEyeTex: THREE.CanvasTexture;
  baryonEyeTex: THREE.CanvasTexture;
  konohaPlateTex: THREE.CanvasTexture;
  sageCloakTex: THREE.CanvasTexture;
  kuramaCoatTex: THREE.CanvasTexture;
  uzumakiCrestTex: THREE.CanvasTexture;
  clothBumpTex: THREE.CanvasTexture;
}

let cachedNarutoTextures: NarutoTextures | null = null;

function getNarutoTextures(): NarutoTextures {
  if (cachedNarutoTextures) return cachedNarutoTextures;

  // 1. Azure Blue Normal Eye Texture / Sage / Kurama / Baryon
  const makeEyeCanvas = (mode: 'normal' | 'sage' | 'kurama' | 'baryon') => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(128, 128, 14, 128, 128, 122);
    if (mode === 'normal') {
      g.addColorStop(0, '#38bdf8');
      g.addColorStop(0.55, '#0284c7');
      g.addColorStop(0.9, '#0c4a6e');
      g.addColorStop(1, '#082f49');
    } else if (mode === 'sage') {
      g.addColorStop(0, '#fef08a');
      g.addColorStop(0.6, '#f59e0b');
      g.addColorStop(0.9, '#b45309');
      g.addColorStop(1, '#451a03');
    } else if (mode === 'baryon') {
      g.addColorStop(0, '#fb923c');
      g.addColorStop(0.45, '#ef4444');
      g.addColorStop(0.85, '#b91c1c');
      g.addColorStop(1, '#450a0a');
    } else {
      g.addColorStop(0, '#fde047');
      g.addColorStop(0.52, '#f97316');
      g.addColorStop(0.88, '#dc2626');
      g.addColorStop(1, '#450a0a');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(128, 128, 122, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 128, 117, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#050507';
    if (mode === 'normal') {
      ctx.beginPath();
      ctx.arc(128, 128, 36, 0, Math.PI * 2);
      ctx.fill();
    } else if (mode === 'sage') {
      // Iconic horizontal frog Sage bar pupil
      ctx.beginPath();
      ctx.roundRect(42, 108, 172, 40, 14);
      ctx.fill();
    } else if (mode === 'baryon') {
      // Sharp Kurama crimson fox slit pupil
      ctx.beginPath();
      ctx.ellipse(128, 128, 22, 92, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Crossed Kurama + Sage pupil
      ctx.beginPath();
      ctx.roundRect(40, 110, 176, 36, 12);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(128, 128, 22, 86, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp specular eye catchlight
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(92, 88, 18, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const normalEyeTex = makeEyeCanvas('normal');
  const sageEyeTex = makeEyeCanvas('sage');
  const kuramaEyeTex = makeEyeCanvas('kurama');
  const baryonEyeTex = makeEyeCanvas('baryon');

  // 2. Brushed Steel Konoha Leaf Village Headband Plate
  const hCanvas = document.createElement('canvas');
  hCanvas.width = 256;
  hCanvas.height = 96;
  const hCtx = hCanvas.getContext('2d')!;
  const hg = hCtx.createLinearGradient(0, 0, 256, 96);
  hg.addColorStop(0, '#94a3b8');
  hg.addColorStop(0.5, '#e2e8f0');
  hg.addColorStop(1, '#64748b');
  hCtx.fillStyle = hg;
  hCtx.fillRect(0, 0, 256, 96);
  hCtx.fillStyle = '#334155';
  for (const [rx, ry] of [
    [16, 16],
    [240, 16],
    [16, 80],
    [240, 80],
  ]) {
    hCtx.beginPath();
    hCtx.arc(rx, ry, 5, 0, Math.PI * 2);
    hCtx.fill();
  }
  // Intact Hidden Leaf spiral crest (heroic Konoha symbol)
  hCtx.strokeStyle = '#0f172a';
  hCtx.lineWidth = 4.5;
  hCtx.beginPath();
  hCtx.arc(128, 50, 20, 0.25, Math.PI * 1.9);
  hCtx.stroke();
  hCtx.beginPath();
  hCtx.arc(128, 50, 9, 0.4, Math.PI * 1.6);
  hCtx.stroke();
  hCtx.beginPath();
  hCtx.moveTo(148, 38);
  hCtx.lineTo(166, 26);
  hCtx.lineTo(155, 48);
  hCtx.stroke();
  hCtx.beginPath();
  hCtx.moveTo(108, 56);
  hCtx.lineTo(94, 64);
  hCtx.stroke();
  const konohaPlateTex = new THREE.CanvasTexture(hCanvas);
  konohaPlateTex.colorSpace = THREE.SRGBColorSpace;

  // 3. Red & Black Flame Sage Cloak Fabric Texture
  const sCanvas = document.createElement('canvas');
  sCanvas.width = 512;
  sCanvas.height = 512;
  const sCtx = sCanvas.getContext('2d')!;
  sCtx.fillStyle = '#b91c1c';
  sCtx.fillRect(0, 0, 512, 512);
  // Iconic black flames rising cleanly from hem
  sCtx.fillStyle = '#0b0c10';
  sCtx.beginPath();
  sCtx.moveTo(0, 512);
  for (let x = 0; x <= 512; x += 64) {
    sCtx.quadraticCurveTo(x + 16, 370, x + 32, 310);
    sCtx.quadraticCurveTo(x + 48, 370, x + 64, 512);
  }
  sCtx.closePath();
  sCtx.fill();
  // Gold hem accent trim
  sCtx.strokeStyle = '#facc15';
  sCtx.lineWidth = 4;
  sCtx.stroke();
  const sageCloakTex = new THREE.CanvasTexture(sCanvas);
  sageCloakTex.colorSpace = THREE.SRGBColorSpace;
  sageCloakTex.wrapS = THREE.RepeatWrapping;
  sageCloakTex.wrapT = THREE.RepeatWrapping;

  // 4. Glowing Golden Kurama Link Chakra Cloak Texture
  const kCanvas = document.createElement('canvas');
  kCanvas.width = 512;
  kCanvas.height = 512;
  const kCtx = kCanvas.getContext('2d')!;
  const kg = kCtx.createLinearGradient(0, 0, 0, 512);
  kg.addColorStop(0, '#fef08a');
  kg.addColorStop(0.5, '#f59e0b');
  kg.addColorStop(1, '#ea580c');
  kCtx.fillStyle = kg;
  kCtx.fillRect(0, 0, 512, 512);
  // Dark obsidian Kurama seal markings & swirling energy seals
  kCtx.strokeStyle = '#111827';
  kCtx.lineWidth = 10;
  for (let i = 0; i < 6; i++) {
    kCtx.beginPath();
    kCtx.arc(85 + (i % 3) * 170, 120 + Math.floor(i / 3) * 240, 38, 0.2, Math.PI * 1.65);
    kCtx.stroke();
  }
  kCtx.fillStyle = '#09090b';
  kCtx.fillRect(236, 0, 40, 512);
  const kuramaCoatTex = new THREE.CanvasTexture(kCanvas);
  kuramaCoatTex.colorSpace = THREE.SRGBColorSpace;
  kuramaCoatTex.wrapS = THREE.RepeatWrapping;
  kuramaCoatTex.wrapT = THREE.RepeatWrapping;

  // 5. Uzumaki Red Swirl Back Emblem
  const uCanvas = document.createElement('canvas');
  uCanvas.width = 128;
  uCanvas.height = 128;
  const uCtx = uCanvas.getContext('2d')!;
  uCtx.clearRect(0, 0, 128, 128);
  uCtx.strokeStyle = '#dc2626';
  uCtx.lineWidth = 9;
  uCtx.beginPath();
  for (let t = 0; t < Math.PI * 5; t += 0.15) {
    const r = t * 3.1;
    const px = 64 + Math.cos(t) * r;
    const py = 64 + Math.sin(t) * r;
    if (t === 0) uCtx.moveTo(px, py);
    else uCtx.lineTo(px, py);
  }
  uCtx.stroke();
  const uzumakiCrestTex = new THREE.CanvasTexture(uCanvas);
  uzumakiCrestTex.colorSpace = THREE.SRGBColorSpace;

  // 6. Micro-Weave Cloth Bump Map
  const bmCanvas = document.createElement('canvas');
  bmCanvas.width = 128;
  bmCanvas.height = 128;
  const bmCtx = bmCanvas.getContext('2d')!;
  bmCtx.fillStyle = '#808080';
  bmCtx.fillRect(0, 0, 128, 128);
  bmCtx.fillStyle = '#929292';
  for (let y = 0; y < 128; y += 4) {
    for (let x = y % 8 === 0 ? 0 : 2; x < 128; x += 4) {
      bmCtx.fillRect(x, y, 2, 2);
    }
  }
  const clothBumpTex = new THREE.CanvasTexture(bmCanvas);
  clothBumpTex.wrapS = THREE.RepeatWrapping;
  clothBumpTex.wrapT = THREE.RepeatWrapping;
  clothBumpTex.repeat.set(6, 6);

  cachedNarutoTextures = {
    normalEyeTex,
    sageEyeTex,
    kuramaEyeTex,
    baryonEyeTex,
    konohaPlateTex,
    sageCloakTex,
    kuramaCoatTex,
    uzumakiCrestTex,
    clothBumpTex,
  };
  return cachedNarutoTextures;
}

function buildKuramaAvatar(): {
  kuramaAvatarGroup: THREE.Group;
  kuramaAvatarHead: THREE.Group;
  kuramaAvatarTails: THREE.Group[];
  kuramaAvatarMat: THREE.MeshStandardMaterial;
} {
  const kuramaAvatarGroup = new THREE.Group();
  kuramaAvatarGroup.position.set(0, 0.15, -1.25);
  kuramaAvatarGroup.scale.setScalar(0.001);
  kuramaAvatarGroup.visible = false;

  const kuramaAvatarMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.75,
    transparent: true,
    opacity: 0.44,
    roughness: 0.16,
    metalness: 0.25,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const darkEdgeMat = new THREE.MeshBasicMaterial({
    color: 0xfffbeb,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });

  const eyeGlowMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });

  // Radiant Nine-Tails Fox Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.68, 2.0, 8), kuramaAvatarMat);
  torso.position.y = 1.55;
  kuramaAvatarGroup.add(torso);

  // Fox Head & Swept Long Ears
  const kuramaAvatarHead = new THREE.Group();
  kuramaAvatarHead.position.set(0, 2.85, 0.18);
  const cranium = new THREE.Mesh(new THREE.DodecahedronGeometry(0.66, 0), kuramaAvatarMat);
  cranium.scale.set(1.05, 0.92, 1.15);
  kuramaAvatarHead.add(cranium);

  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.78, 5), kuramaAvatarMat);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, -0.06, 0.72);
  kuramaAvatarHead.add(snout);

  for (const s of [-1, 1] as const) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.25, 5), kuramaAvatarMat);
    ear.position.set(s * 0.44, 0.78, -0.35);
    ear.rotation.set(-0.62, 0, s * -0.32);
    const earEdge = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.2, 4), darkEdgeMat);
    earEdge.position.copy(ear.position);
    earEdge.rotation.copy(ear.rotation);
    kuramaAvatarHead.add(ear, earEdge);

    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.12), eyeGlowMat);
    eye.position.set(s * 0.24, 0.12, 0.58);
    eye.rotation.z = s * 0.26;
    kuramaAvatarHead.add(eye);
  }
  kuramaAvatarGroup.add(kuramaAvatarHead);

  // Chakra Claws Framing Naruto
  for (const s of [-1, 1] as const) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 1.65, 6), kuramaAvatarMat);
    arm.position.set(s * 1.28, 1.9, 0.32);
    arm.rotation.set(-0.45, 0, s * -0.35);
    kuramaAvatarGroup.add(arm);
  }

  // 9 Colossal Swirling Golden Tails
  const kuramaAvatarTails: THREE.Group[] = [];
  for (let i = 0; i < 9; i++) {
    const spread = (i / 8 - 0.5) * 2.35;
    const tPivot = new THREE.Group();
    tPivot.position.set(0, 0.85, -0.45);
    tPivot.rotation.set(0.35 + Math.abs(spread) * 0.12, spread * 0.45, -spread * 0.58);

    const segA = new THREE.Mesh(new THREE.ConeGeometry(0.26, 2.3, 6), kuramaAvatarMat);
    segA.position.set(0, 1.15, -0.45);
    segA.rotation.x = -0.35;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.15, 6), darkEdgeMat);
    tip.position.set(0, 2.3, -0.95);
    tip.rotation.x = Math.PI - 0.45;
    tPivot.add(segA, tip);
    kuramaAvatarGroup.add(tPivot);
    kuramaAvatarTails.push(tPivot);
  }

  return { kuramaAvatarGroup, kuramaAvatarHead, kuramaAvatarTails, kuramaAvatarMat };
}

export function applyNarutoForm(rig: HeroRig, form: NarutoFormId) {
  const refs = rig.narutoRefs;
  if (!refs) return;
  refs.form = form;

  const isSage = form === 'naruto_sage';
  const isKurama = form === 'naruto_kurama';
  const isBaryon = form === 'naruto_baryon';

  // 1. Eye Texture & Sage/Baryon Eye Markings + Whisker Intensity
  const nextEye = isBaryon
    ? refs.baryonEyeTex
    : isKurama
      ? refs.kuramaEyeTex
      : isSage
        ? refs.sageEyeTex
        : refs.normalEyeTex;
  if (refs.leftEyeMat.map !== nextEye) {
    refs.leftEyeMat.map = nextEye;
    refs.rightEyeMat.map = nextEye;
    refs.leftEyeMat.needsUpdate = true;
    refs.rightEyeMat.needsUpdate = true;
  }
  refs.sageEyeMarkL.visible = isSage;
  refs.sageEyeMarkR.visible = isSage;
  refs.baryonEyeMarkL.visible = isBaryon;
  refs.baryonEyeMarkR.visible = isBaryon;
  refs.whiskerMats.forEach((wm) => {
    wm.color.setHex(isKurama || isBaryon ? 0x09090d : 0x6b2c1a);
  });

  // 2. Outfit Materials (Normal / Sage / Six-Paths Kurama / Baryon Mode)
  if (isBaryon) {
    refs.skinMat.color.setHex(0xf1cfb8);
    refs.skinMat.emissive.setHex(0x7c2d12);
    refs.skinMat.emissiveIntensity = 0.04;

    // Bright Golden-Blonde Bare Hokage Hair + Crimson/Amber Fox-Ear Rim
    refs.hairMat.color.setHex(0xfef08a);
    refs.hairMat.emissive.setHex(0xf59e0b);
    refs.hairMat.emissiveIntensity = 0.68;

    // Hokage Orange Zip Jacket + Charcoal-Black Pants + Black Boots
    refs.jacketMat.map = null;
    refs.jacketMat.color.setHex(0xea580c);
    refs.jacketMat.emissive.setHex(0x7c2d12);
    refs.jacketMat.emissiveIntensity = 0.1;

    refs.jacketAccentMat.color.setHex(0xea580c);
    refs.jacketAccentMat.emissive.setHex(0x7c2d12);
    refs.jacketAccentMat.emissiveIntensity = 0.08;

    refs.collarMat.color.setHex(0xdc2626);
    refs.collarMat.emissive.setHex(0xea580c);
    refs.collarMat.emissiveIntensity = 0.55;

    refs.pantsMat.color.setHex(0x18181b);
    refs.pantsMat.emissive.setHex(0x000000);
    refs.pantsMat.emissiveIntensity = 0;

    refs.sleeveUpperMats.forEach((m) => {
      m.color.setHex(0xea580c);
      m.emissive.setHex(0x7c2d12);
      m.emissiveIntensity = 0.08;
    });
    refs.sleeveForearmMats.forEach((m) => {
      m.color.setHex(0xea580c);
      m.emissive.setHex(0x7c2d12);
      m.emissiveIntensity = 0.08;
    });
    refs.gloveWrapMats.forEach((m) => {
      m.color.setHex(0x18181b);
      m.emissive.setHex(0x000000);
      m.emissiveIntensity = 0;
    });

    refs.ankleMat.color.setHex(0x111827);
    refs.ankleMat.emissive.setHex(0x000000);
    refs.ankleMat.emissiveIntensity = 0;
    refs.bootLeatherMat.color.setHex(0x0f0f13);
    refs.bootLeatherMat.emissive.setHex(0x000000);
    refs.bootLeatherMat.emissiveIntensity = 0;

    refs.auraMat.color.setHex(0xef4444);
  } else if (isKurama) {
    // Natural warm skin + bold whiskers (matches reference artwork)
    refs.skinMat.color.setHex(0xf1cfb8);
    refs.skinMat.emissive.setHex(0xf59e0b);
    refs.skinMat.emissiveIntensity = 0.06;

    // Bright glowing golden hair + twin Kurama horn spikes
    refs.hairMat.color.setHex(0xfef08a);
    refs.hairMat.emissive.setHex(0xfbbf24);
    refs.hairMat.emissiveIntensity = 0.92;

    // Glowing golden chakra headband + golden plate
    refs.headbandClothMat.color.setHex(0xfde047);
    refs.headbandClothMat.emissive.setHex(0xf59e0b);
    refs.headbandClothMat.emissiveIntensity = 0.72;
    refs.headbandPlateMat.color.setHex(0xfef08a);
    refs.headbandPlateMat.emissive.setHex(0xd97706);
    refs.headbandPlateMat.emissiveIntensity = 0.35;

    // Pitch-black inner bodysuit (chest, belly, pants, fingerless gloves) with subtle golden rim warmth
    refs.jacketMat.map = null;
    refs.jacketMat.color.setHex(0x0b0b0f);
    refs.jacketMat.emissive.setHex(0x451a03);
    refs.jacketMat.emissiveIntensity = 0.14;

    refs.jacketAccentMat.color.setHex(0x09090d);
    refs.jacketAccentMat.emissive.setHex(0x451a03);
    refs.jacketAccentMat.emissiveIntensity = 0.12;

    refs.collarMat.color.setHex(0xfde047);
    refs.collarMat.emissive.setHex(0xf59e0b);
    refs.collarMat.emissiveIntensity = 0.75;

    refs.pantsMat.color.setHex(0x0b0b0f);
    refs.pantsMat.emissive.setHex(0x451a03);
    refs.pantsMat.emissiveIntensity = 0.14;

    // Golden chakra sleeves + black fingerless forearm/wrist cuffs
    refs.sleeveUpperMats.forEach((m) => {
      m.color.setHex(0xfef08a);
      m.emissive.setHex(0xf59e0b);
      m.emissiveIntensity = 0.78;
    });
    refs.sleeveForearmMats.forEach((m) => {
      m.color.setHex(0xfde047);
      m.emissive.setHex(0xf59e0b);
      m.emissiveIntensity = 0.76;
    });
    refs.gloveWrapMats.forEach((m) => {
      m.color.setHex(0x0b0b0f);
      m.emissive.setHex(0x451a03);
      m.emissiveIntensity = 0.18;
    });

    // Golden chakra shinobi boots & wraps
    refs.ankleMat.color.setHex(0xfef08a);
    refs.ankleMat.emissive.setHex(0xf59e0b);
    refs.ankleMat.emissiveIntensity = 0.72;
    refs.bootLeatherMat.color.setHex(0xfde047);
    refs.bootLeatherMat.emissive.setHex(0xd97706);
    refs.bootLeatherMat.emissiveIntensity = 0.58;

    // Glowing gold Magatama necklace + belly ring
    refs.magatamaBeadMats.forEach((bm) => {
      bm.color.setHex(0xfef08a);
      bm.emissive.setHex(0xf59e0b);
      bm.emissiveIntensity = 1.05;
    });

    refs.auraMat.color.setHex(0xfbbf24);
  } else {
    refs.skinMat.color.setHex(0xf1cfb8);
    refs.skinMat.emissive.setHex(0x000000);
    refs.skinMat.emissiveIntensity = 0;

    refs.hairMat.color.setHex(0xfacc15);
    refs.hairMat.emissive.setHex(0x000000);
    refs.hairMat.emissiveIntensity = 0;

    refs.headbandClothMat.color.setHex(0x0f172a);
    refs.headbandClothMat.emissive.setHex(0x000000);
    refs.headbandClothMat.emissiveIntensity = 0;
    refs.headbandPlateMat.color.setHex(0xffffff);
    refs.headbandPlateMat.emissive.setHex(0x000000);
    refs.headbandPlateMat.emissiveIntensity = 0;

    refs.jacketMat.map = null;
    refs.jacketMat.color.setHex(0xf97316);
    refs.jacketMat.emissive.setHex(0x000000);
    refs.jacketMat.emissiveIntensity = 0;

    refs.jacketAccentMat.color.setHex(0x111827);
    refs.jacketAccentMat.emissive.setHex(0x000000);
    refs.jacketAccentMat.emissiveIntensity = 0;

    refs.collarMat.color.setHex(0x111827);
    refs.collarMat.emissive.setHex(0x000000);
    refs.collarMat.emissiveIntensity = 0;

    refs.pantsMat.color.setHex(0xf97316);
    refs.pantsMat.emissive.setHex(0x000000);
    refs.pantsMat.emissiveIntensity = 0;

    refs.sleeveUpperMats.forEach((m) => {
      m.color.setHex(0x111827);
      m.emissive.setHex(0x000000);
      m.emissiveIntensity = 0;
    });
    refs.sleeveForearmMats.forEach((m) => {
      m.color.setHex(0xf97316);
      m.emissive.setHex(0x000000);
      m.emissiveIntensity = 0;
    });
    refs.gloveWrapMats.forEach((m) => {
      m.color.setHex(0x111827);
      m.emissive.setHex(0x000000);
      m.emissiveIntensity = 0;
    });

    refs.ankleMat.color.setHex(0x111827);
    refs.ankleMat.emissive.setHex(0x000000);
    refs.ankleMat.emissiveIntensity = 0;
    refs.bootLeatherMat.color.setHex(0x1e1b24);
    refs.bootLeatherMat.emissive.setHex(0x000000);
    refs.bootLeatherMat.emissiveIntensity = 0;

    refs.auraMat.color.setHex(isSage ? 0xfb923c : 0x38bdf8);
  }
  refs.jacketMat.needsUpdate = true;

  // 3. Toggle Forms: Headband, Sage Cloak, Kurama Six-Paths Coat, Baryon Cloak & 9 Crimson Tails
  refs.headbandBandMesh.visible = !isBaryon;
  refs.headbandPlateMesh.visible = !isBaryon;
  refs.headbandTailL.visible = !isBaryon;
  refs.headbandTailR.visible = !isBaryon;

  refs.sageCloakGroup.visible = isSage;
  refs.kuramaCoatGroup.visible = isKurama;
  refs.baryonCloakGroup.visible = isBaryon;
  refs.baryonStripesGroup.visible = isBaryon;
  refs.baryonRightBandages.visible = isBaryon;
  refs.truthOrbsGroup.visible = isKurama;
  refs.magatamaRing.visible = isKurama;
  refs.bellySealMesh.visible = isKurama;
  refs.zipperMesh.visible = !isKurama;
  refs.backCrestMesh.visible = !isKurama && !isBaryon;
  refs.kuramaHorns.forEach((h) => {
    h.visible = isKurama || isBaryon;
  });
  refs.truthRodLeft.visible = isKurama;
  refs.truthRodRight.visible = isKurama;
  refs.shoulderCrests.forEach((sc) => {
    sc.visible = isKurama;
  });
  if (refs.sageScrollGroup) {
    refs.sageScrollGroup.visible = !isKurama && !isBaryon;
  }
  refs.kuramaShroudGroup.visible = false;
}

export function buildNarutoHeroRig(opts: {
  pickaxeId?: string;
  backblingId?: string;
  gliderId?: string;
  showShadow?: boolean;
  custom?: CharacterCustomization;
}): HeroRig {
  const tex = getNarutoTextures();
  const custom = opts.custom ?? {};
  const form: NarutoFormId =
    custom.skinStyleVariant === 'naruto_baryon'
      ? 'naruto_baryon'
      : custom.skinStyleVariant === 'naruto_kurama'
        ? 'naruto_kurama'
        : custom.skinStyleVariant === 'naruto_sage'
          ? 'naruto_sage'
          : 'naruto_normal';

  const group = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 1.02;
  group.add(body);

  // Materials
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1cfb8, roughness: 0.54, metalness: 0.02 });
  const jacketMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    bumpMap: tex.clothBumpTex,
    bumpScale: 0.008,
    roughness: 0.62,
    metalness: 0.08,
  });
  const jacketAccentMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    bumpMap: tex.clothBumpTex,
    bumpScale: 0.008,
    roughness: 0.72,
    metalness: 0.12,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.68,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    bumpMap: tex.clothBumpTex,
    bumpScale: 0.008,
    roughness: 0.68,
    metalness: 0.06,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.44,
    metalness: 0.12,
  });
  const hairGlowMat = hairMat;
  const headbandClothMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    bumpMap: tex.clothBumpTex,
    bumpScale: 0.008,
    roughness: 0.68,
  });
  const headbandPlateMat = new THREE.MeshStandardMaterial({
    map: tex.konohaPlateTex,
    roughness: 0.22,
    metalness: 0.9,
  });
  const bandageMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x1e1b24, roughness: 0.48, metalness: 0.24 });
  const ankleMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65, metalness: 0.1 });
  const bootLeatherMat = new THREE.MeshStandardMaterial({ color: 0x1e1b24, roughness: 0.45, metalness: 0.2 });
  const sageCloakMat = new THREE.MeshStandardMaterial({
    map: tex.sageCloakTex,
    bumpMap: tex.clothBumpTex,
    bumpScale: 0.01,
    roughness: 0.56,
    side: THREE.DoubleSide,
  });
  const sageInnerMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.7, side: THREE.DoubleSide });
  const hitMaterials: THREE.MeshStandardMaterial[] = [skinMat, jacketMat, jacketAccentMat, pantsMat, hairMat];

  // Ground Shadow Flush at y = 0.012
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.72, 1.72),
    new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      opacity: opts.showShadow === false ? 0 : 0.7,
      depthWrite: false,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.012;
  group.add(shadowPlane);

  // 1. ATHLETIC SHINOBI LEGS & SANDALS (flush at y = 0!)
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.135, 0, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.098, 0.32, 8, 14), pantsMat);
    thigh.position.y = -0.25;
    thigh.castShadow = true;
    leg.add(thigh);

    if (side === 1) {
      const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.099, 0.088, 14), bandageMat);
      wrap.position.y = -0.24;
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.13, 0.095), leatherMat);
      pouch.position.set(0.098, -0.24, 0);
      leg.add(wrap, pouch);
    }

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.3, 8, 14), pantsMat);
    shin.position.y = -0.64;
    shin.castShadow = true;
    leg.add(shin);

    const ankleBand = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.074, 0.14, 14), ankleMat);
    ankleBand.position.y = -0.835;
    leg.add(ankleBand);

    // Open-Toe Shinobi Sandals (switch to Golden Chakra Boots in Kurama Mode!)
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.038, 0.265), bootLeatherMat);
    sole.position.set(0, -1.001, 0.052);
    const heel = new THREE.Mesh(new THREE.BoxGeometry(0.126, 0.09, 0.135), bootLeatherMat);
    heel.position.set(0, -0.945, -0.015);
    const arch = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.045, 0.085), bootLeatherMat);
    arch.position.set(0, -0.955, 0.07);
    const toes = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.038, 0.065), skinMat);
    toes.position.set(0, -0.966, 0.15);
    leg.add(sole, heel, arch, toes);

    return leg;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  body.add(leftLeg, rightLeg);

  // 2. PELVIS & TRACK JACKET TORSO (Orange + Black Yoke + Zipper + Uzumaki Swirl)
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.202, 0.21, 16), pantsMat);
  pelvis.position.set(0, 0.03, 0);
  pelvis.scale.set(1.06, 1, 0.72);
  pelvis.userData.isPelvis = true;
  body.add(pelvis);

  const beltBand = new THREE.Mesh(new THREE.CylinderGeometry(0.206, 0.206, 0.055, 18), jacketAccentMat);
  beltBand.position.set(0, 0.115, 0);
  beltBand.scale.set(1.06, 1, 0.74);
  body.add(beltBand);

  // Lower orange jacket body
  const lowerJacket = new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.212, 0.34, 20), jacketMat);
  lowerJacket.position.set(0, 0.29, 0);
  lowerJacket.scale.set(1.08, 1, 0.77);
  body.add(lowerJacket);

  // Iconic Black Shippuden Upper Chest/Shoulder Panel
  const upperJacket = new THREE.Mesh(new THREE.CylinderGeometry(0.236, 0.228, 0.26, 20), jacketAccentMat);
  upperJacket.position.set(0, 0.54, 0);
  upperJacket.scale.set(1.09, 1, 0.78);
  body.add(upperJacket);

  const shoulderYoke = new THREE.Mesh(new THREE.CapsuleGeometry(0.114, 0.33, 8, 14), jacketAccentMat);
  shoulderYoke.rotation.z = Math.PI / 2;
  shoulderYoke.position.set(0, 0.61, -0.008);
  shoulderYoke.scale.set(1, 1, 1.12);
  body.add(shoulderYoke);

  // Center Zipper Strip (hidden in Kurama Six-Paths black inner suit)
  const zipperMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.25 });
  const zipperMesh = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.52, 0.016), zipperMat);
  zipperMesh.position.set(0, 0.4, 0.178);
  body.add(zipperMesh);

  // Uzumaki Red Swirl Back Emblem (hidden under Kurama golden coat)
  const backCrestMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.16, 0.16),
    new THREE.MeshBasicMaterial({ map: tex.uzumakiCrestTex, transparent: true }),
  );
  backCrestMesh.position.set(0, 0.5, -0.184);
  backCrestMesh.rotation.y = Math.PI;
  body.add(backCrestMesh);

  // Glowing Golden Oval Belly Seal Ring (Signature Kurama Six-Paths chest/belly emblem!)
  const bellySealMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.056, 0.013, 10, 24),
    new THREE.MeshBasicMaterial({ color: 0xfef08a }),
  );
  bellySealMesh.scale.set(0.84, 1.24, 1);
  bellySealMesh.position.set(0, 0.255, 0.178);
  bellySealMesh.visible = form === 'naruto_kurama';
  body.add(bellySealMesh);

  // Standing Shinobi Collar
  const jacketCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.168, 0.155, 0.125, 20, 1, true, 0.45, Math.PI * 2 - 0.9),
    collarMat,
  );
  jacketCollar.position.set(0, 0.695, -0.006);
  jacketCollar.scale.set(1.04, 1, 0.86);
  body.add(jacketCollar);

  // 3. SIX-PATHS MAGATAMA COLLAR RING (6 Glowing Golden Beads on Black Chest!)
  const magatamaRing = new THREE.Group();
  magatamaRing.position.set(0, 0.615, 0.014);
  const magatamaBeadMats: THREE.MeshStandardMaterial[] = [];
  for (let m = 0; m < 6; m++) {
    const a = (m / 5 - 0.5) * Math.PI * 0.78;
    const bm = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.05,
      roughness: 0.2,
      metalness: 0.55,
    });
    magatamaBeadMats.push(bm);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), bm);
    bead.scale.set(0.85, 1.38, 0.75);
    bead.position.set(Math.sin(a) * 0.152, -Math.cos(a) * 0.045, Math.cos(a) * 0.178);
    bead.rotation.z = -a * 0.55;
    magatamaRing.add(bead);
  }
  magatamaRing.visible = form === 'naruto_kurama';
  body.add(magatamaRing);

  // 4. SAGE MODE FLAME OVERCOAT (Visible in Sage Form!)
  const sageCloakGroup = new THREE.Group();
  const sageCloakPanels: THREE.Group[] = [];
  const makeSagePanel = (thetaStart: number, thetaLen: number) => {
    const piv = new THREE.Group();
    piv.position.set(0, 0.64, -0.005);
    const outer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.245, 0.36, 1.08, 14, 1, true, thetaStart, thetaLen),
      sageCloakMat,
    );
    outer.position.y = -0.54;
    outer.scale.set(1.12, 1, 0.85);
    const inner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.238, 0.352, 1.07, 14, 1, true, thetaStart, thetaLen),
      sageInnerMat,
    );
    inner.position.y = -0.54;
    inner.scale.set(1.11, 1, 0.84);
    piv.add(outer, inner);
    sageCloakGroup.add(piv);
    sageCloakPanels.push(piv);
  };
  makeSagePanel(Math.PI * 0.66, Math.PI * 0.68); // Back
  makeSagePanel(Math.PI * 0.2, Math.PI * 0.48); // Right
  makeSagePanel(-Math.PI * 0.68, Math.PI * 0.48); // Left
  const sageCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.19, 0.16, 20, 1, true, 0.45, Math.PI * 2 - 0.9),
    sageCloakMat,
  );
  sageCollar.position.set(0, 0.72, -0.01);
  sageCollar.scale.set(1.08, 1, 0.88);
  sageCloakGroup.add(sageCollar);
  sageCloakGroup.visible = form === 'naruto_sage';
  body.add(sageCloakGroup);

  // 4B. SIX-PATHS KURAMA OPEN GOLDEN CHAKRA COAT + FLAME COATTAILS (Matches Reference!)
  const kuramaCoatGroup = new THREE.Group();
  const kuramaCoatPanels: THREE.Group[] = [];
  const kuramaGoldCoatMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.82,
    roughness: 0.28,
    metalness: 0.15,
    side: THREE.DoubleSide,
  });
  const kuramaCoatInnerMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0xb45309,
    emissiveIntensity: 0.45,
    roughness: 0.4,
    side: THREE.DoubleSide,
  });

  const makeKuramaCoatPanel = (thetaStart: number, thetaLen: number, length = 0.76) => {
    const piv = new THREE.Group();
    piv.position.set(0, 0.64, -0.005);
    const outer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.246, 0.315, length, 14, 1, true, thetaStart, thetaLen),
      kuramaGoldCoatMat,
    );
    outer.position.y = -length * 0.5;
    outer.scale.set(1.12, 1, 0.82);
    const inner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.308, length - 0.01, 14, 1, true, thetaStart, thetaLen),
      kuramaCoatInnerMat,
    );
    inner.position.y = -length * 0.5;
    inner.scale.set(1.11, 1, 0.81);
    piv.add(outer, inner);
    kuramaCoatGroup.add(piv);
    kuramaCoatPanels.push(piv);
  };
  // Wide open front gap (exposes black chest/belly seal + Magatama beads!) + flowing back/side flame coat
  makeKuramaCoatPanel(Math.PI * 0.66, Math.PI * 0.68, 0.78); // Back
  makeKuramaCoatPanel(Math.PI * 0.24, Math.PI * 0.44, 0.74); // Right front lapel
  makeKuramaCoatPanel(-Math.PI * 0.68, Math.PI * 0.44, 0.74); // Left front lapel

  // High popped golden Kurama collar
  const kuramaPopCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.205, 0.185, 0.155, 20, 1, true, 0.42, Math.PI * 2 - 0.84),
    kuramaGoldCoatMat,
  );
  kuramaPopCollar.position.set(0, 0.715, -0.01);
  kuramaPopCollar.scale.set(1.08, 1, 0.88);
  kuramaCoatGroup.add(kuramaPopCollar);

  // Flame jagged spikes trailing off coat sides/back hem
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * 0.55 + (i / 5) * Math.PI * 0.9;
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 5), kuramaGoldCoatMat);
    sp.position.set(Math.sin(a) * 0.29, -0.04, Math.cos(a) * 0.24);
    sp.rotation.set(-0.35, 0, Math.sin(a) * 0.35);
    kuramaCoatGroup.add(sp);
  }

  // 7 Floating Pitch-Black Truth-Seeking Orbs (Gudodama) in Dorsal Arc Behind Naruto!
  const truthOrbsGroup = new THREE.Group();
  const truthOrbMat = new THREE.MeshStandardMaterial({
    color: 0x050507,
    emissive: 0x18181b,
    emissiveIntensity: 0.28,
    roughness: 0.18,
    metalness: 0.72,
  });
  const truthOrbBases: Array<[number, number, number]> = [
    [-0.36, 0.98, -0.28],
    [0.0, 1.15, -0.31],
    [0.36, 0.98, -0.28],
    [-0.48, 0.64, -0.25],
    [0.48, 0.64, -0.25],
    [-0.39, 0.28, -0.26],
    [0.39, 0.28, -0.26],
  ];
  const truthOrbs: THREE.Mesh[] = truthOrbBases.map(([ox, oy, oz]) => {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 16), truthOrbMat);
    orb.position.set(ox, oy, oz);
    truthOrbsGroup.add(orb);
    return orb;
  });
  truthOrbsGroup.visible = form === 'naruto_kurama';
  body.add(truthOrbsGroup);

  kuramaCoatGroup.visible = form === 'naruto_kurama';
  body.add(kuramaCoatGroup);

  // 4C. BARYON MODE CRIMSON-ORANGE CHAKRA CLOAK, HOKAGE STRIPES & 9 RADIANT FOX-FLAME TAILS!
  const baryonStripesGroup = new THREE.Group();
  const baryonStripeMat = new THREE.MeshBasicMaterial({ color: 0x09090d });
  for (let bs = 0; bs < 2; bs++) {
    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.224, 0.219, 0.024, 20, 1, true),
      baryonStripeMat,
    );
    stripe.position.set(0, 0.165 + bs * 0.052, 0);
    stripe.scale.set(1.09, 1, 0.78);
    baryonStripesGroup.add(stripe);
  }
  baryonStripesGroup.visible = form === 'naruto_baryon';
  body.add(baryonStripesGroup);

  const baryonCloakGroup = new THREE.Group();
  const baryonCoatPanels: THREE.Group[] = [];
  const baryonCloakMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xea580c,
    emissiveIntensity: 0.92,
    roughness: 0.26,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const baryonRimMat = new THREE.MeshStandardMaterial({
    color: 0xffedd5,
    emissive: 0xfb923c,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    side: THREE.DoubleSide,
  });

  // Crimson Popped High Collar + Shoulder Shawl Mantle
  const baryonCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.215, 0.19, 0.175, 20, 1, true, 0.42, Math.PI * 2 - 0.84),
    baryonCloakMat,
  );
  baryonCollar.position.set(0, 0.715, -0.01);
  baryonCollar.scale.set(1.1, 1, 0.9);
  baryonCloakGroup.add(baryonCollar);

  const baryonMantle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.34, 0.24, 20, 1, true),
    baryonCloakMat,
  );
  baryonMantle.position.set(0, 0.56, -0.01);
  baryonMantle.scale.set(1.16, 1, 0.88);
  baryonCloakGroup.add(baryonMantle);

  // Iconic Center Black Spiral Clasp & Radiating Chakra Lines on Chest
  const claspKnot = new THREE.Mesh(
    new THREE.TorusGeometry(0.036, 0.011, 8, 20),
    new THREE.MeshBasicMaterial({ color: 0x09090d }),
  );
  claspKnot.position.set(0, 0.555, 0.228);
  baryonCloakGroup.add(claspKnot);
  for (const side of [-1, 1] as const) {
    for (let ln = 0; ln < 2; ln++) {
      const ray = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.012, 0.012),
        new THREE.MeshBasicMaterial({ color: 0x09090d }),
      );
      ray.position.set(side * 0.095, 0.545 - ln * 0.035, 0.215 - ln * 0.012);
      ray.rotation.set(0, side * -0.35, side * (-0.32 - ln * 0.16));
      baryonCloakGroup.add(ray);
    }
  }

  // Sweeping Long Baryon Cloak Panels hanging past knees
  const makeBaryonPanel = (thetaStart: number, thetaLen: number, length = 1.25) => {
    const piv = new THREE.Group();
    piv.position.set(0, 0.58, -0.01);
    const outer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.52, length, 14, 1, true, thetaStart, thetaLen),
      baryonCloakMat,
    );
    outer.position.y = -length * 0.5;
    outer.scale.set(1.15, 1, 0.86);
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.274, 0.512, length - 0.02, 14, 1, true, thetaStart, thetaLen),
      baryonRimMat,
    );
    rim.position.y = -length * 0.5;
    rim.scale.set(1.14, 1, 0.85);
    piv.add(outer, rim);
    baryonCloakGroup.add(piv);
    baryonCoatPanels.push(piv);
  };
  makeBaryonPanel(Math.PI * 0.18, Math.PI * 0.36, 1.26); // Sweeping Right Cape Wing
  makeBaryonPanel(-Math.PI * 0.54, Math.PI * 0.36, 1.26); // Sweeping Left Cape Wing

  // 9 Colossal Baryon Crimson-Orange Chakra Tails with Luminous White-Hot Tips!
  const baryonTailMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xea580c,
    emissiveIntensity: 1.45,
    transparent: true,
    opacity: 0.92,
    roughness: 0.18,
  });
  const baryonWhiteTipMat = new THREE.MeshStandardMaterial({
    color: 0xfff7ed,
    emissive: 0xfdba74,
    emissiveIntensity: 1.65,
    transparent: true,
    opacity: 0.94,
    roughness: 0.15,
  });
  const baryonTails: THREE.Group[] = [];
  const baryonTailAngles: Array<{ rx: number; ry: number; rz: number; y: number; scale: number }> = [
    // 4 High Upper Fan Tails curving dramatically above shoulders (just like reference photo!)
    { rx: -0.2, ry: -0.35, rz: 0.88, y: 0.52, scale: 1.15 },
    { rx: -0.26, ry: -0.15, rz: 0.38, y: 0.58, scale: 1.22 },
    { rx: -0.26, ry: 0.15, rz: -0.38, y: 0.58, scale: 1.22 },
    { rx: -0.2, ry: 0.35, rz: -0.88, y: 0.52, scale: 1.15 },
    // 5 Lower Sweeping Tails fanning downward behind legs
    { rx: 0.42, ry: -0.28, rz: 2.38, y: 0.25, scale: 1.18 },
    { rx: 0.38, ry: -0.14, rz: 2.75, y: 0.22, scale: 1.12 },
    { rx: 0.45, ry: 0, rz: Math.PI, y: 0.2, scale: 1.08 },
    { rx: 0.38, ry: 0.14, rz: -2.75, y: 0.22, scale: 1.12 },
    { rx: 0.42, ry: 0.28, rz: -2.38, y: 0.25, scale: 1.18 },
  ];
  baryonTailAngles.forEach((spec) => {
    const tp = new THREE.Group();
    tp.position.set(0, spec.y, -0.2);
    tp.rotation.set(spec.rx, spec.ry, spec.rz);
    tp.userData = { baseRx: spec.rx, baseRz: spec.rz };

    const core = new THREE.Mesh(new THREE.ConeGeometry(0.145 * spec.scale, 1.05 * spec.scale, 7), baryonTailMat);
    core.position.set(0, 0.52 * spec.scale, -0.05);
    core.scale.set(1.25, 1, 0.48);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11 * spec.scale, 0.48 * spec.scale, 7), baryonWhiteTipMat);
    tip.position.set(0, 1.08 * spec.scale, -0.09);
    tip.scale.set(1.15, 1, 0.45);
    tp.add(core, tip);
    baryonCloakGroup.add(tp);
    baryonTails.push(tp);
  });

  baryonCloakGroup.visible = form === 'naruto_baryon';
  body.add(baryonCloakGroup);

  // 5. KURAMA CHAKRA SHROUD & 9 SWAYING GOLDEN TAILS (Used during Awakening Emote!)
  const kuramaShroudGroup = new THREE.Group();
  const kuramaMats: THREE.MeshStandardMaterial[] = [];
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.9,
    transparent: true,
    opacity: 0.78,
    roughness: 0.15,
    depthWrite: false,
  });
  kuramaMats.push(tailMat);

  const shroudShell = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.27, 0.56, 8, 14),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    }),
  );
  shroudShell.position.set(0, 0.42, 0);
  shroudShell.scale.set(1.12, 1.05, 0.85);
  kuramaShroudGroup.add(shroudShell);

  const kuramaTails: THREE.Group[] = [];
  for (let i = 0; i < 9; i++) {
    const spread = (i / 8 - 0.5) * 2.2;
    const tp = new THREE.Group();
    tp.position.set(0, 0.12, -0.18);
    tp.rotation.set(0.35, spread * 0.35, -spread * 0.55);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.95, 7), tailMat);
    flame.position.set(0, 0.48, -0.12);
    flame.rotation.x = -0.35;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.45, 7), tailMat);
    tip.position.set(0, 0.98, -0.32);
    tip.rotation.x = Math.PI - 0.45;
    tp.add(flame, tip);
    kuramaShroudGroup.add(tp);
    kuramaTails.push(tp);
  }
  kuramaShroudGroup.visible = false;
  body.add(kuramaShroudGroup);

  // 6. ARMS & HANDS + SHOULDER SEAL RINGS + TRUTH-SEEKING CHAKRA RODS + RASENGAN
  const sleeveUpperMats: THREE.MeshStandardMaterial[] = [];
  const sleeveForearmMats: THREE.MeshStandardMaterial[] = [];
  const gloveWrapMats: THREE.MeshStandardMaterial[] = [];
  const shoulderRingMat = new THREE.MeshBasicMaterial({ color: 0x09090d });
  const shoulderDotMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  const shoulderCrests: THREE.Group[] = [];

  const buildArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.275, 0.59, 0);

    const uMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      bumpMap: tex.clothBumpTex,
      bumpScale: 0.008,
      roughness: 0.55,
      metalness: 0.12,
    });
    const fMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      bumpMap: tex.clothBumpTex,
      bumpScale: 0.008,
      roughness: 0.55,
      metalness: 0.1,
    });
    const gMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.72,
      metalness: 0.12,
    });
    sleeveUpperMats.push(uMat);
    sleeveForearmMats.push(fMat);
    gloveWrapMats.push(gMat);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.098, 12, 12), uMat);
    arm.add(shoulderCap);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.078, 0.24, 12), uMat);
    upperArm.position.y = -0.12;
    upperArm.castShadow = true;
    arm.add(upperArm);

    // Signature Black Shoulder Seal Ring Emblem (visible on golden Kurama coat sleeve!)
    const shoulderCrest = new THREE.Group();
    shoulderCrest.position.set(side * 0.096, -0.04, 0);
    shoulderCrest.rotation.y = side * (Math.PI / 2);
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.014, 8, 20), shoulderRingMat);
    const innerDot = new THREE.Mesh(new THREE.CircleGeometry(0.02, 14), shoulderDotMat);
    innerDot.position.z = 0.002;
    shoulderCrest.add(outerRing, innerDot);
    shoulderCrest.visible = form === 'naruto_kurama';
    arm.add(shoulderCrest);
    shoulderCrests.push(shoulderCrest);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.072, 0.22, 12), fMat);
    forearm.position.y = -0.33;
    forearm.castShadow = true;
    arm.add(forearm);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.062, 0.065, 12), gMat);
    cuff.position.y = -0.44;
    arm.add(cuff);

    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.075, 10), gMat);
    wrist.position.y = -0.47;
    arm.add(wrist);

    const hand = new THREE.Group();
    hand.position.set(0, -0.525, 0.01);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.038), skinMat);
    hand.add(palm);

    for (let f = 0; f < 4; f++) {
      const fx = (f - 1.5) * 0.017;
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.045, 4, 6), skinMat);
      finger.position.set(fx, -0.056, 0.005);
      hand.add(finger);
    }
    arm.add(hand);

    return arm;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  body.add(leftArm, rightArm);

  // Hashirama White Bandage Wrap on Right Forearm & Hand (Visible in Baryon Mode!)
  const baryonRightBandages = new THREE.Group();
  const rBandWrap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.044, 0.14, 12),
    bandageMat,
  );
  rBandWrap.position.set(0, -0.46, 0.005);
  const rHandWrap = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.088, 0.046), bandageMat);
  rHandWrap.position.set(0, -0.528, 0.01);
  const rFingerWrap = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.052, 0.03), bandageMat);
  rFingerWrap.position.set(0, -0.585, 0.014);
  baryonRightBandages.add(rBandWrap, rHandWrap, rFingerWrap);
  baryonRightBandages.visible = form === 'naruto_baryon';
  rightArm.add(baryonRightBandages);

  // Twin Pitch-Black Truth-Seeking Chakra Rods Held in Both Hands!
  const rodMat = new THREE.MeshStandardMaterial({
    color: 0x050507,
    emissive: 0x18181b,
    emissiveIntensity: 0.22,
    roughness: 0.2,
    metalness: 0.78,
  });
  const truthRodLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 1.48, 12), rodMat);
  truthRodLeft.position.set(-0.018, -0.532, 0.028);
  truthRodLeft.rotation.set(0.28, 0.15, -0.98);
  truthRodLeft.visible = form === 'naruto_kurama';
  leftArm.add(truthRodLeft);

  const truthRodRight = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 1.48, 12), rodMat);
  truthRodRight.position.set(0.018, -0.532, 0.028);
  truthRodRight.rotation.set(-0.26, -0.1, 0.82);
  truthRodRight.visible = form === 'naruto_kurama';
  rightArm.add(truthRodRight);

  // Glowing Swirling Rasengan Sphere mounted cleanly above right palm
  const rasenganGroup = new THREE.Group();
  rasenganGroup.position.set(0, -0.62, 0.09);
  rasenganGroup.visible = false;
  const rasenganCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.115, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe }),
  );
  const rasenganShellA = new THREE.Mesh(
    new THREE.TorusGeometry(0.175, 0.016, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 }),
  );
  const rasenganShellB = new THREE.Mesh(
    new THREE.TorusGeometry(0.205, 0.012, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.72 }),
  );
  rasenganShellB.rotation.x = Math.PI / 2;
  rasenganGroup.add(rasenganCore, rasenganShellA, rasenganShellB);
  rightArm.add(rasenganGroup);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(-0.008, -0.522, 0.024);
  rightArm.add(weaponMount);
  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.12, 0.72);
  weaponMount.add(muzzlePoint);

  // 7. NARUTO HEAD, WHISKERS, 3-MODE EYES, SAGE PIGMENT, KONOHA HEADBAND & SPIKY HAIR
  const head = new THREE.Group();
  head.position.set(0, 0.78, 0);
  body.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.084, 0.16, 12), skinMat);
  neck.position.y = -0.07;
  head.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.162, 24, 24), skinMat);
  skull.position.y = 0.095;
  skull.scale.set(0.88, 1.0, 0.94);
  head.add(skull);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.126, 18, 16), skinMat);
  jaw.position.set(0, 0.028, 0.024);
  jaw.scale.set(0.82, 0.88, 0.84);
  head.add(jaw);

  for (const s of [-1, 1] as const) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), skinMat);
    ear.scale.set(0.55, 1.15, 0.72);
    ear.position.set(s * 0.142, 0.08, -0.005);
    head.add(ear);
  }

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.042, 5), skinMat);
  nose.position.set(0, 0.072, 0.148);
  nose.rotation.x = 0.35;
  head.add(nose);

  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.048, 0.008, 0.012),
    new THREE.MeshBasicMaterial({ color: 0x854d3d }),
  );
  mouth.position.set(0, 0.022, 0.132);
  head.add(mouth);

  // Iconic 3 Cheek Whiskers per Side
  const whiskerMats: THREE.MeshBasicMaterial[] = [];
  for (const s of [-1, 1] as const) {
    const wm = new THREE.MeshBasicMaterial({ color: 0x6b2c1a });
    whiskerMats.push(wm);
    for (let w = 0; w < 3; w++) {
      const wh = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.0045, 0.006), wm);
      wh.position.set(s * 0.088, 0.068 - w * 0.014, 0.128);
      wh.rotation.set(0.08, s * 0.48, s * (-0.08 + w * 0.06));
      head.add(wh);
    }
  }

  // Eye Sockets + White Sclera + Dynamic 4-Mode Iris + Sage/Baryon Eye Markings!
  const leftEyeMat = new THREE.MeshBasicMaterial({ map: tex.normalEyeTex });
  const rightEyeMat = new THREE.MeshBasicMaterial({ map: tex.normalEyeTex });
  const scleraMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const lashMat = new THREE.MeshBasicMaterial({ color: 0x09090d });
  const sagePigmentMat = new THREE.MeshBasicMaterial({ color: 0xd9480f });
  const baryonEyelinerMat = new THREE.MeshBasicMaterial({ color: 0x09090d });

  const makeEye = (side: -1 | 1, irisMat: THREE.MeshBasicMaterial) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.052, 0.095, 0.145);
    eyeGroup.rotation.y = side * 0.24;

    const sageMark = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.032), sagePigmentMat);
    sageMark.position.set(side * 0.006, 0.004, -0.001);
    sageMark.rotation.z = side * 0.14;
    sageMark.visible = form === 'naruto_sage';
    eyeGroup.add(sageMark);

    // Bold Black Upward Fox-Eyeliner Mark (Baryon Mode signature!)
    const baryonMark = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.056, 0.004), baryonEyelinerMat);
    baryonMark.position.set(side * 0.025, 0.024, 0.001);
    baryonMark.rotation.z = side * -0.22;
    baryonMark.visible = form === 'naruto_baryon';
    eyeGroup.add(baryonMark);

    const sclera = new THREE.Mesh(new THREE.PlaneGeometry(0.044, 0.022), scleraMat);
    eyeGroup.add(sclera);

    const iris = new THREE.Mesh(new THREE.CircleGeometry(0.013, 18), irisMat);
    iris.position.z = 0.002;
    eyeGroup.add(iris);

    const upperLash = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.0055, 0.005), lashMat);
    upperLash.position.set(0, 0.011, 0.003);
    upperLash.rotation.z = side * 0.1;
    eyeGroup.add(upperLash);

    head.add(eyeGroup);
    return { sageMark, baryonMark };
  };
  const leftEyeParts = makeEye(-1, leftEyeMat);
  const rightEyeParts = makeEye(1, rightEyeMat);
  const sageEyeMarkL = leftEyeParts.sageMark;
  const sageEyeMarkR = rightEyeParts.sageMark;
  const baryonEyeMarkL = leftEyeParts.baryonMark;
  const baryonEyeMarkR = rightEyeParts.baryonMark;

  const browGeo = new THREE.BoxGeometry(0.05, 0.009, 0.012);
  const browL = new THREE.Mesh(browGeo, hairMat);
  browL.position.set(-0.054, 0.125, 0.143);
  browL.rotation.set(0, -0.2, -0.14);
  const browR = new THREE.Mesh(browGeo, hairMat);
  browR.position.set(0.054, 0.125, 0.143);
  browR.rotation.set(0, 0.2, 0.14);
  head.add(browL, browR);

  // Konoha Shinobi Headband + Curved Steel Plate (hidden in Baryon Hokage form)
  const headbandBandMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.148, 0.054, 24), headbandClothMat);
  headbandBandMesh.position.set(0, 0.168, -0.002);
  headbandBandMesh.scale.set(0.9, 1, 0.98);
  head.add(headbandBandMesh);

  const headbandPlateMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.151, 0.151, 0.046, 14, 1, true, -0.44, 0.88),
    headbandPlateMat,
  );
  headbandPlateMesh.position.set(0, 0.168, 0.002);
  headbandPlateMesh.scale.set(0.9, 1, 0.98);
  head.add(headbandPlateMesh);

  const tailGeo = new THREE.BoxGeometry(0.036, 0.24, 0.009);
  const headbandTailL = new THREE.Mesh(tailGeo, headbandClothMat);
  headbandTailL.position.set(-0.028, 0.08, -0.185);
  headbandTailL.rotation.set(0.42, 0, -0.16);
  const headbandTailR = new THREE.Mesh(tailGeo, headbandClothMat);
  headbandTailR.position.set(0.028, 0.08, -0.185);
  headbandTailR.rotation.set(0.38, 0, 0.16);
  head.add(headbandTailL, headbandTailR);

  // Iconic Spiky Blonde Anime Hair
  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.166, 20, 20, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat,
  );
  hairCrown.position.set(0, 0.125, -0.006);
  hairCrown.scale.set(0.92, 1.0, 0.99);
  head.add(hairCrown);

  // Crown + Back + Temple Spikes (Naruto's signature wild spiky silhouette!)
  const spikeSpecs: Array<[number, number, number, number, number, number, number]> = [
    [0, 0.295, 0.03, 0.18, 0.15, 0, 0],
    [-0.085, 0.27, 0.06, 0.16, 0.18, 0, 0.42],
    [0.085, 0.27, 0.06, 0.16, 0.18, 0, -0.42],
    [-0.145, 0.22, -0.01, 0.16, -0.15, 0, 0.85],
    [0.145, 0.22, -0.01, 0.16, -0.15, 0, -0.85],
    [-0.11, 0.23, -0.11, 0.17, -0.68, 0, 0.52],
    [0.11, 0.23, -0.11, 0.17, -0.68, 0, -0.52],
    [0, 0.24, -0.145, 0.18, -0.82, 0, 0],
    [-0.06, 0.15, -0.175, 0.15, -1.1, 0, 0.25],
    [0.06, 0.15, -0.175, 0.15, -1.1, 0, -0.25],
  ];
  for (const [sx, sy, sz, h, rx, ry, rz] of spikeSpecs) {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.044, h, 6), hairMat);
    sp.position.set(sx, sy, sz);
    sp.rotation.set(rx, ry, rz);
    head.add(sp);
  }
  // Forehead temple bangs
  for (const s of [-1, 1] as const) {
    const bang = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.11, 6), hairMat);
    bang.position.set(s * 0.082, 0.14, 0.132);
    bang.rotation.set(0.22, 0, s * -0.35 + Math.PI);
    head.add(bang);
  }

  // Twin Tall Kurama Horn Hair Spikes (Iconic in Six-Paths Kurama & Baryon Modes!)
  const kuramaHorns: THREE.Mesh[] = [];
  for (const s of [-1, 1] as const) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.25, 6), hairMat);
    horn.position.set(s * 0.105, 0.305, 0.015);
    horn.rotation.set(0.08, 0, s * -0.42);
    horn.visible = form === 'naruto_kurama' || form === 'naruto_baryon';
    head.add(horn);
    kuramaHorns.push(horn);
  }

  // 8. FLOOR AURA RING
  const auraMat = new THREE.MeshBasicMaterial({
    color:
      form === 'naruto_baryon'
        ? 0xef4444
        : form === 'naruto_kurama'
          ? 0xfbbf24
          : form === 'naruto_sage'
            ? 0xfb923c
            : 0x38bdf8,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraRing = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.02, 10, 48), auraMat);
  auraRing.rotation.x = Math.PI / 2;
  auraRing.position.set(0, 0.04, 0);
  group.add(auraRing);

  // 9. COLOSSAL TRANSLUCENT GOLDEN KURAMA FOX AVATAR
  const { kuramaAvatarGroup, kuramaAvatarHead, kuramaAvatarTails, kuramaAvatarMat } =
    buildKuramaAvatar();
  group.add(kuramaAvatarGroup);

  // 10. BACK BLING MOUNT (+ Giant Sage Summoning Scroll!)
  const backblingMount = new THREE.Group();
  backblingMount.position.set(0, 0.45, -0.22);
  body.add(backblingMount);

  let sageScrollGroup: THREE.Group | undefined;
  if (opts.backblingId === 'back_sage_scroll') {
    sageScrollGroup = new THREE.Group();
    sageScrollGroup.rotation.z = -0.36;
    const cylinder = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.72, 16),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.52 }),
    );
    const bandCenter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.118, 0.118, 0.18, 16),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 }),
    );
    const capGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.055, 16);
    const capMat = new THREE.MeshStandardMaterial({ color: 0x09090b, metalness: 0.45, roughness: 0.4 });
    const capTop = new THREE.Mesh(capGeo, capMat);
    capTop.position.y = 0.36;
    const capBot = new THREE.Mesh(capGeo, capMat);
    capBot.position.y = -0.36;
    sageScrollGroup.add(cylinder, bandCenter, capTop, capBot);
    backblingMount.add(sageScrollGroup);
  }

  // 11. GLIDER MOUNT (Kurama Chakra Wings)
  const gliderMesh = new THREE.Group();
  gliderMesh.position.set(0, 2.38, -0.1);
  gliderMesh.visible = false;
  const kuramaGliderWings: THREE.Group[] = [];
  for (const side of [-1, 1] as const) {
    const wg = new THREE.Group();
    for (let f = 0; f < 5; f++) {
      const feather = new THREE.Mesh(
        new THREE.BoxGeometry(0.32 + f * 0.14, 0.04, 0.24),
        new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.9,
          transparent: true,
          opacity: 0.85,
        }),
      );
      feather.position.set(side * (0.38 + f * 0.26), -f * 0.06, -f * 0.08);
      feather.rotation.z = side * (-0.12 - f * 0.05);
      wg.add(feather);
    }
    gliderMesh.add(wg);
    kuramaGliderWings.push(wg);
  }
  group.add(gliderMesh);

  const narutoRefs: NarutoRigRefs = {
    form,
    leftEyeMat,
    rightEyeMat,
    normalEyeTex: tex.normalEyeTex,
    sageEyeTex: tex.sageEyeTex,
    kuramaEyeTex: tex.kuramaEyeTex,
    baryonEyeTex: tex.baryonEyeTex,
    sageEyeMarkL,
    sageEyeMarkR,
    baryonEyeMarkL,
    baryonEyeMarkR,
    whiskerMats,
    jacketMat,
    jacketAccentMat,
    collarMat,
    pantsMat,
    skinMat,
    hairMat,
    hairGlowMat,
    sageCloakGroup,
    sageCloakPanels,
    kuramaShroudGroup,
    kuramaTails,
    magatamaRing,
    kuramaAvatarGroup,
    kuramaAvatarHead,
    kuramaAvatarTails,
    kuramaAvatarMat,
    kuramaAvatarScale: 0.001,
    rasenganGroup,
    rasenganCore,
    rasenganShellA,
    rasenganShellB,
    auraRing,
    auraMat,
    headbandTailL,
    headbandTailR,
    headbandBandMesh,
    headbandPlateMesh,
    headbandClothMat,
    headbandPlateMat,
    ankleMat,
    bootLeatherMat,
    gloveWrapMats,
    sleeveUpperMats,
    sleeveForearmMats,
    zipperMesh,
    backCrestMesh,
    bellySealMesh,
    magatamaBeadMats,
    kuramaHorns,
    kuramaCoatGroup,
    kuramaCoatPanels,
    baryonCloakGroup,
    baryonCoatPanels,
    baryonTails,
    baryonStripesGroup,
    baryonRightBandages,
    truthOrbsGroup,
    truthOrbs,
    truthOrbBases,
    truthRodLeft,
    truthRodRight,
    shoulderCrests,
    kuramaMats,
    sageScrollGroup,
    kuramaGliderWings,
  };

  const rig: HeroRig = {
    group,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponMount,
    weaponCategory: 'ar' as WeaponCategory,
    gliderMesh,
    backblingMount,
    hitMaterials,
    shadowPlane,
    muzzlePoint,
    face: null,
    capePivot: null,
    hairTailPivot: null,
    orbitGroup: null,
    scarfL: headbandTailL,
    scarfR: headbandTailR,
    prevSpeed: 0,
    prevGrounded: true,
    landSquash: 0,
    capeAngle: 0,
    hairAngle: 0,
    defaultExpression: 'focused',
    blinkSeed: 0,
    isNaruto: true,
    narutoRefs,
  };

  applyNarutoForm(rig, form);
  return rig;
}

export function animateNarutoRig(
  rig: HeroRig,
  time: number,
  state: {
    speed: number;
    grounded: boolean;
    gliding?: boolean;
    emote?: string | null;
    aimPitch?: number;
    lobbyIdle?: boolean;
    stance?: string;
    studioAnim?: StudioAnimMode;
    inMatch?: boolean;
    aiming?: boolean;
  },
) {
  const refs = rig.narutoRefs;
  if (!refs) return;

  rig.gliderMesh.visible = Boolean(state.gliding);
  const anim = state.studioAnim;

  const isBaryonPose =
    anim === 'naruto_baryon' ||
    state.emote === 'emote_baryon_awakening' ||
    (refs.form === 'naruto_baryon' &&
      !anim &&
      !state.emote &&
      state.speed < 0.6 &&
      Boolean(state.lobbyIdle));
  const isKuramaAwaken =
    anim === 'naruto_kurama' ||
    anim === 'naruto_victory' ||
    anim === 'victory' ||
    state.emote === 'emote_kurama_link';
  const showKuramaGuardian = isKuramaAwaken || Boolean(state.inMatch);
  const isSagePose = anim === 'naruto_sage' || state.emote === 'emote_sage_awakening';
  const isRasengan = anim === 'naruto_rasengan' || isKuramaAwaken;
  const isRun =
    anim === 'naruto_run' || anim === 'run' || anim === 'sprint' || state.speed >= 7.5;
  const isWalk =
    anim === 'naruto_walk' || anim === 'walk' || (state.speed > 0.6 && state.speed < 7.5);
  const hasWeapon = !state.gliding && rig.weaponMount.children.length > 1;

  // Spin Rasengan in hand
  refs.rasenganGroup.visible = isRasengan;
  if (isRasengan) {
    const pulse = 1 + Math.sin(time * 16) * 0.1;
    refs.rasenganGroup.scale.setScalar(pulse);
    refs.rasenganShellA.rotation.z = time * 14;
    refs.rasenganShellA.rotation.y = time * 9;
    refs.rasenganShellB.rotation.x = time * 12;
  }

  // Aura ring
  refs.auraRing.rotation.z = time * (isBaryonPose ? 2.8 : isKuramaAwaken ? 2.4 : isSagePose ? 1.4 : 0.65);
  refs.auraRing.scale.setScalar(isBaryonPose ? 1.38 : isKuramaAwaken ? 1.42 : isSagePose ? 1.18 : 0.92);
  refs.auraMat.opacity = isBaryonPose ? 0.72 : isKuramaAwaken ? 0.78 : isSagePose ? 0.62 : 0.28;

  // Body & Limb Poses
  if (isBaryonPose) {
    // Calm Composed Hokage Baryon Stance (Right bandaged hand raised in front of chest, matching reference!)
    rig.body.position.y = 1.02 + Math.sin(time * 1.9) * 0.018;
    rig.body.rotation.x = 0.02;
    rig.head.rotation.set(-0.02, Math.sin(time * 0.8) * 0.06, 0);
    rig.leftArm.rotation.set(0.08, 0.05, -0.14);
    rig.rightArm.rotation.set(-1.12, 0.34, 0.16);
    rig.leftLeg.rotation.set(0.05, 0, -0.05);
    rig.rightLeg.rotation.set(-0.05, 0, 0.05);
  } else if (isKuramaAwaken) {
    rig.body.position.y = 1.02 + Math.sin(time * 2.5) * 0.03;
    rig.body.rotation.x = 0.04;
    rig.head.rotation.set(-0.08, Math.sin(time * 1.1) * 0.1, 0);
    rig.leftArm.rotation.set(-0.55, 0.22, -0.28);
    rig.rightArm.rotation.set(-1.15, -0.15, 0.22);
    rig.leftLeg.rotation.set(0.14, 0, -0.08);
    rig.rightLeg.rotation.set(-0.14, 0, 0.08);
  } else if (isRasengan || isSagePose) {
    rig.body.position.y = 1.02 + Math.sin(time * 2.2) * 0.018;
    rig.body.rotation.x = 0.08;
    rig.head.rotation.set(-0.05, Math.sin(time * 1.3) * 0.08, 0);
    rig.leftArm.rotation.set(-0.62, 0.45, 0.12);
    rig.rightArm.rotation.set(-1.18, -0.18, 0.16);
    rig.leftLeg.rotation.set(0.18, 0, -0.06);
    rig.rightLeg.rotation.set(-0.18, 0, 0.06);
  } else if (isRun) {
    // Classic Iconic Naruto Leaf-Village Ninja Lean-Forward Run!
    const cycle = time * 12;
    rig.body.position.y = 1.02 + Math.abs(Math.sin(cycle)) * 0.07;
    rig.body.rotation.x = 0.34;
    rig.head.rotation.set(-0.28, 0, 0);
    rig.leftArm.rotation.set(1.08, 0, -0.22);
    rig.rightArm.rotation.set(1.08, 0, 0.22);
    rig.leftLeg.rotation.set(Math.sin(cycle) * 0.85, 0, 0);
    rig.rightLeg.rotation.set(-Math.sin(cycle) * 0.85, 0, 0);
  } else if (isWalk) {
    const cycle = time * 6.8;
    rig.body.position.y = 1.02 + Math.abs(Math.sin(cycle)) * 0.028;
    rig.body.rotation.x = 0.05;
    rig.head.rotation.set(0, Math.sin(time * 1.4) * 0.06, 0);
    rig.leftArm.rotation.set(-Math.sin(cycle) * 0.3, 0, -0.08);
    rig.rightArm.rotation.set(Math.sin(cycle) * 0.3, 0, 0.08);
    rig.leftLeg.rotation.set(Math.sin(cycle) * 0.44, 0, 0);
    rig.rightLeg.rotation.set(-Math.sin(cycle) * 0.44, 0, 0);
  } else {
    // Heroic Confident Naruto Stance
    rig.body.position.y = 1.02 + Math.sin(time * 2.0) * 0.015;
    rig.body.rotation.x = 0;
    rig.head.rotation.set(Math.sin(time * 0.9) * 0.025, Math.sin(time * 0.75) * 0.08, 0);
    rig.leftArm.rotation.set(0.08, 0.05, -0.14);
    rig.rightArm.rotation.set(-0.12, -0.05, 0.14);
    rig.leftLeg.rotation.set(0.06, 0, -0.05);
    rig.rightLeg.rotation.set(-0.06, 0, 0.05);
  }
  if (!isKuramaAwaken && !isBaryonPose && !isRasengan && hasWeapon) {
    rig.rightArm.rotation.set(-1.32 + (state.aimPitch ?? 0) * 0.7, -0.08, 0.08);
  }

  // Cloth, Coat & Headband Sway
  const wind = isRun ? 0.38 : isWalk ? 0.14 : 0.05;
  const flutter = Math.sin(time * (isRun ? 9 : 3.4)) * (isRun ? 0.08 : 0.025);
  refs.sageCloakPanels.forEach((p, idx) => {
    p.rotation.x = idx === 0 ? wind + Math.abs(flutter) : wind * 0.4 + flutter * 0.35;
  });
  refs.kuramaCoatPanels.forEach((p, idx) => {
    p.rotation.x = idx === 0 ? wind + Math.abs(flutter) * 1.15 : wind * 0.35 + flutter * 0.4;
  });
  refs.baryonCoatPanels.forEach((p, idx) => {
    p.rotation.x = wind * 0.35 + Math.sin(time * 3.1 + idx) * 0.04;
  });
  if (refs.baryonCloakGroup.visible) {
    refs.baryonTails.forEach((tail, idx) => {
      const baseRx = Number(tail.userData.baseRx ?? 0);
      const baseRz = Number(tail.userData.baseRz ?? 0);
      tail.rotation.x = baseRx + Math.sin(time * 3.4 + idx * 0.65) * 0.09 + wind * 0.45;
      tail.rotation.z = baseRz + Math.cos(time * 2.8 + idx * 0.5) * 0.07;
    });
  }
  refs.headbandTailL.rotation.x = 0.42 + wind + flutter;
  refs.headbandTailR.rotation.x = 0.38 + wind - flutter * 0.8;

  // Floating Truth-Seeking Orbs Gentle Orbit & Levitation
  if (refs.truthOrbsGroup.visible) {
    refs.truthOrbs.forEach((orb, idx) => {
      const [bx, by, bz] = refs.truthOrbBases[idx];
      orb.position.set(
        bx + Math.sin(time * 1.8 + idx * 1.1) * 0.028,
        by + Math.cos(time * 2.4 + idx * 0.85) * 0.036,
        bz + Math.sin(time * 1.5 + idx * 0.7) * 0.022,
      );
    });
  }

  // Hide Right Truth-Seeking Rod if holding an equipped gun/pickaxe in match
  const hasEquippedHandItem = rig.weaponMount.children.length > 1 || isRasengan;
  refs.truthRodRight.visible = refs.form === 'naruto_kurama' && !hasEquippedHandItem;
  refs.truthRodLeft.visible = refs.form === 'naruto_kurama';

  // 9 Glowing Golden Kurama Tails during Awakening Emote
  refs.kuramaShroudGroup.visible = isKuramaAwaken;
  if (refs.kuramaShroudGroup.visible) {
    refs.kuramaTails.forEach((tail, idx) => {
      const spread = (idx / 8 - 0.5) * 2.2;
      tail.rotation.x = 0.35 + Math.sin(time * 3.8 + idx * 0.7) * 0.14;
      tail.rotation.z = -spread * 0.55 + Math.cos(time * 3.1 + idx * 0.5) * 0.1;
    });
  }

  // Colossal Translucent Kurama Avatar Awakening behind Naruto (Auto-summoned in match + full Emote!)
  const inMatchCombat = Boolean(state.inMatch) && !isKuramaAwaken;
  const targetKurama = showKuramaGuardian ? (inMatchCombat ? 0.84 : 1.0) : 0.001;
  refs.kuramaAvatarScale = THREE.MathUtils.lerp(refs.kuramaAvatarScale, targetKurama, 0.09);
  refs.kuramaAvatarGroup.visible = refs.kuramaAvatarScale > 0.02;
  if (refs.kuramaAvatarGroup.visible) {
    refs.kuramaAvatarGroup.scale.setScalar(refs.kuramaAvatarScale);
    refs.kuramaAvatarGroup.position.y = (inMatchCombat ? 0.45 : 0.15) + Math.sin(time * 2.1) * 0.09;
    refs.kuramaAvatarGroup.position.z = inMatchCombat ? -1.45 : -1.25;
    refs.kuramaAvatarMat.opacity = state.aiming ? 0.14 : inMatchCombat ? 0.34 : 0.44;
    if (refs.form === 'naruto_baryon') {
      refs.kuramaAvatarMat.color.setHex(0xef4444);
      refs.kuramaAvatarMat.emissive.setHex(0xea580c);
    } else {
      refs.kuramaAvatarMat.color.setHex(0xfbbf24);
      refs.kuramaAvatarMat.emissive.setHex(0xf59e0b);
    }
    refs.kuramaAvatarHead.rotation.y = Math.sin(time * 1.3) * 0.12;
    refs.kuramaAvatarMat.emissiveIntensity = 1.55 + Math.sin(time * 5.2) * 0.35;
    refs.kuramaAvatarTails.forEach((tail, idx) => {
      const spread = (idx / 8 - 0.5) * 2.35;
      tail.rotation.x = 0.35 + Math.sin(time * 3.0 + idx * 0.55) * 0.12;
      tail.rotation.z = -spread * 0.58 + Math.cos(time * 2.6 + idx * 0.45) * 0.09;
    });
  }

  if (state.gliding && refs.kuramaGliderWings) {
    const gf = Math.sin(time * 4.5) * 0.14;
    refs.kuramaGliderWings[0].rotation.z = gf;
    refs.kuramaGliderWings[1].rotation.z = -gf;
  }
}
