import * as THREE from 'three';
import { createContactShadowTexture } from './threeUtils';
import type { CharacterCustomization, WeaponCategory } from './types';
import type { HeroRig, StudioAnimMode } from './characterModel';

export type MotawwerVariantId = 'motawwer_blue' | 'motawwer_crimson';

export interface MotawwerRigRefs {
  variant: MotawwerVariantId;
  eyeMat: THREE.MeshBasicMaterial;
  beastEyeMat: THREE.MeshBasicMaterial;
  flameFinMat: THREE.MeshStandardMaterial;
  shinAccentMat: THREE.MeshStandardMaterial;
  auraRing: THREE.Mesh;
  auraMat: THREE.MeshBasicMaterial;
  gliderWings: THREE.Group[];
  shoulderSpikesL: THREE.Group;
  shoulderSpikesR: THREE.Group;
  clawCloak: THREE.Group;
}

interface VariantPalette {
  id: MotawwerVariantId;
  collarBase: string;
  collarRim: string;
  collarSpike: string;
  clawColor: string;
  clawTipColor: string;
  beastEyeColor: string;
  visorFlameColor: string;
  hairStreakColor: string;
  hairStreakAlt: string;
  armSkinColor: string;
  tattooMain: string;
  tattooSub: string;
  beltColor: string;
  buckleColor: string;
  pantAccentMain: string;
  pantAccentGlow: string;
  shoeBase: string;
  shoeFinColor: string;
  shoeFinGlow: string;
  auraColor: string;
}

const PALETTES: Record<MotawwerVariantId, VariantPalette> = {
  motawwer_blue: {
    id: 'motawwer_blue',
    collarBase: '#0284c7',
    collarRim: '#0f172a',
    collarSpike: '#38bdf8',
    clawColor: '#0ea5e9',
    clawTipColor: '#e0f2fe',
    beastEyeColor: '#fb923c',
    visorFlameColor: '#f97316',
    hairStreakColor: '#f97316',
    hairStreakAlt: '#38bdf8',
    armSkinColor: '#dba27c',
    tattooMain: '#1f1d28',
    tattooSub: '#94a3b8',
    beltColor: '#0284c7',
    buckleColor: '#f97316',
    pantAccentMain: '#0ea5e9',
    pantAccentGlow: '#38bdf8',
    shoeBase: '#111827',
    shoeFinColor: '#38bdf8',
    shoeFinGlow: '#0ea5e9',
    auraColor: '#38bdf8',
  },
  motawwer_crimson: {
    id: 'motawwer_crimson',
    collarBase: '#4c1d95',
    collarRim: '#09090b',
    collarSpike: '#e11d48',
    clawColor: '#dc2626',
    clawTipColor: '#f97316',
    beastEyeColor: '#ef4444',
    visorFlameColor: '#ef4444',
    hairStreakColor: '#7c3aed',
    hairStreakAlt: '#ef4444',
    armSkinColor: '#dba27c',
    tattooMain: '#b91c1c',
    tattooSub: '#3b0764',
    beltColor: '#3f2e4d',
    buckleColor: '#cbd5e1',
    pantAccentMain: '#ea580c',
    pantAccentGlow: '#ef4444',
    shoeBase: '#271418',
    shoeFinColor: '#f97316',
    shoeFinGlow: '#ef4444',
    auraColor: '#ef4444',
  },
};

function resolveVariant(raw?: string): MotawwerVariantId {
  return raw === 'motawwer_crimson' ? 'motawwer_crimson' : 'motawwer_blue';
}

interface VariantTextures {
  torsoMap: THREE.CanvasTexture;
  leftArmMap: THREE.CanvasTexture;
  pantsMap: THREE.CanvasTexture;
  pantsBump: THREE.CanvasTexture;
  sneakerMap: THREE.CanvasTexture;
}

const texCache: Partial<Record<MotawwerVariantId, VariantTextures>> = {};

function buildTorsoTexture(p: VariantPalette): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Sunlit sculpted skin base
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#e8ad86');
  g.addColorStop(0.55, '#d99a73');
  g.addColorStop(1, '#c37e58');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Sculpted pectoral & six-pack abs shading
  ctx.fillStyle = 'rgba(120, 52, 24, 0.25)';
  ctx.beginPath();
  ctx.ellipse(196, 175, 56, 26, 0.08, 0, Math.PI * 2);
  ctx.ellipse(316, 175, 56, 26, -0.08, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(110, 48, 22, 0.34)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(256, 155);
  ctx.lineTo(256, 425);
  ctx.stroke();

  for (const ay of [265, 322, 378]) {
    ctx.beginPath();
    ctx.moveTo(212, ay);
    ctx.quadraticCurveTo(256, ay + 12, 300, ay);
    ctx.stroke();
  }

  // Right hip dark spiral tribal mark
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(148, 412, 30, 0.2, Math.PI * 1.9);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(148, 412, 15, 0, Math.PI * 1.6);
  ctx.stroke();

  // Jagged bio-flame/claw markings creeping across left side of chest & ribs
  ctx.fillStyle = p.tattooMain;
  ctx.beginPath();
  ctx.moveTo(512, 90);
  ctx.lineTo(310, 125);
  ctx.lineTo(372, 170);
  ctx.lineTo(278, 196);
  ctx.lineTo(368, 238);
  ctx.lineTo(295, 290);
  ctx.lineTo(395, 330);
  ctx.lineTo(340, 410);
  ctx.lineTo(512, 460);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = p.tattooSub;
  ctx.beginPath();
  ctx.moveTo(492, 125);
  ctx.lineTo(348, 152);
  ctx.lineTo(410, 192);
  ctx.lineTo(328, 224);
  ctx.lineTo(426, 275);
  ctx.lineTo(382, 355);
  ctx.lineTo(512, 395);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildLeftArmTexture(p: VariantPalette): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = p.tattooMain;
  ctx.fillRect(0, 0, size, size);

  // Jagged contrasting claw-flame纹 pattern down the sleeve
  ctx.fillStyle = p.tattooSub;
  for (let y = 10; y < size - 20; y += 36) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(140, y + 18);
    ctx.lineTo(95, y + 28);
    ctx.lineTo(256, y + 6);
    ctx.lineTo(185, y + 36);
    ctx.lineTo(0, y + 22);
    ctx.closePath();
    ctx.fill();
  }

  // Hot glow streak on upper bicep for crimson variant / cyan edge for blue
  ctx.fillStyle = p.id === 'motawwer_crimson' ? '#fb923c' : '#38bdf8';
  ctx.globalAlpha = 0.72;
  ctx.beginPath();
  ctx.moveTo(40, 28);
  ctx.lineTo(155, 62);
  ctx.lineTo(90, 94);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildPantsTextures(p: VariantPalette): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d')!;

  ctx.fillStyle = '#0f1116';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Diagonal glowing claw slash marks on mid-thigh and shin
  ctx.fillStyle = p.pantAccentMain;
  ctx.beginPath();
  ctx.moveTo(310, 175);
  ctx.lineTo(440, 152);
  ctx.lineTo(395, 194);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(335, 208);
  ctx.lineTo(432, 196);
  ctx.lineTo(390, 226);
  ctx.closePath();
  ctx.fill();

  // Sharp jagged claw streak at calf + diagonal wrap band at ankle
  ctx.fillStyle = p.pantAccentGlow;
  ctx.beginPath();
  ctx.moveTo(85, 315);
  ctx.lineTo(175, 270);
  ctx.lineTo(138, 365);
  ctx.lineTo(75, 348);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = p.pantAccentMain;
  ctx.beginPath();
  ctx.moveTo(0, 412);
  ctx.lineTo(512, 378);
  ctx.lineTo(512, 418);
  ctx.lineTo(0, 452);
  ctx.closePath();
  ctx.fill();

  for (let y = 0; y < size; y += 8) {
    const shade = 116 + Math.round(Math.sin(y * 0.24) * 16);
    bctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    bctx.fillRect(0, y, size, 4);
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;

  return { map, bump };
}

function buildSneakerTexture(p: VariantPalette): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = p.shoeBase;
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#090a0d';
  ctx.fillRect(0, 96, 256, 32);
  ctx.fillStyle = p.shoeFinColor;
  ctx.beginPath();
  ctx.moveTo(35, 92);
  ctx.lineTo(128, 32);
  ctx.lineTo(220, 68);
  ctx.lineTo(155, 98);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getTextures(p: VariantPalette): VariantTextures {
  const existing = texCache[p.id];
  if (existing) return existing;
  const pants = buildPantsTextures(p);
  const created: VariantTextures = {
    torsoMap: buildTorsoTexture(p),
    leftArmMap: buildLeftArmTexture(p),
    pantsMap: pants.map,
    pantsBump: pants.bump,
    sneakerMap: buildSneakerTexture(p),
  };
  texCache[p.id] = created;
  return created;
}

export function buildMotawwerHeroRig(opts: {
  skinId: string;
  backblingId?: string;
  gliderId?: string;
  customization?: CharacterCustomization;
}): HeroRig {
  const variant = resolveVariant(opts.customization?.skinStyleVariant);
  const p = PALETTES[variant];
  const tex = getTextures(p);
  const hitMaterials: THREE.MeshStandardMaterial[] = [];

  const group = new THREE.Group();

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 1.2),
    new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.012;
  group.add(shadowPlane);

  const auraMat = new THREE.MeshBasicMaterial({
    color: p.auraColor,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.58, 36), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.02;
  group.add(auraRing);

  const body = new THREE.Group();
  body.position.y = 1.02;
  group.add(body);

  const head = new THREE.Group();
  head.position.y = 0.88;
  body.add(head);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.32, 0.68, 0);
  body.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.32, 0.68, 0);
  body.add(rightArm);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.125, -0.02, 0);
  body.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.125, -0.02, 0);
  body.add(rightLeg);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.04, -0.58, 0.24);
  rightArm.add(weaponMount);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0.06, 0.06, 0.88);
  weaponMount.add(muzzlePoint);

  const backblingMount = new THREE.Group();
  backblingMount.position.set(0, 0.48, -0.22);
  body.add(backblingMount);

  // Materials
  const skinMat = new THREE.MeshStandardMaterial({ color: p.armSkinColor, roughness: 0.6, metalness: 0.04 });
  const torsoMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.torsoMap,
    roughness: 0.58,
    metalness: 0.06,
  });
  const leftArmMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.leftArmMap,
    roughness: 0.62,
    metalness: 0.08,
  });
  const collarBaseMat = new THREE.MeshStandardMaterial({ color: p.collarBase, roughness: 0.42, metalness: 0.28 });
  const collarRimMat = new THREE.MeshStandardMaterial({ color: p.collarRim, roughness: 0.38, metalness: 0.42 });
  const collarSpikeMat = new THREE.MeshStandardMaterial({
    color: p.collarSpike,
    emissive: p.collarBase,
    emissiveIntensity: 0.32,
    roughness: 0.3,
    metalness: 0.45,
  });
  const clawMat = new THREE.MeshStandardMaterial({
    color: p.clawColor,
    emissive: p.clawColor,
    emissiveIntensity: 0.28,
    roughness: 0.32,
    metalness: 0.36,
  });
  const clawTipMat = new THREE.MeshStandardMaterial({
    color: p.clawTipColor,
    emissive: p.clawColor,
    emissiveIntensity: 0.35,
    roughness: 0.22,
    metalness: 0.45,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.pantsMap,
    bumpMap: tex.pantsBump,
    bumpScale: 0.015,
    roughness: 0.82,
    metalness: 0.08,
  });
  const beltMat = new THREE.MeshStandardMaterial({ color: p.beltColor, roughness: 0.45, metalness: 0.25 });
  const buckleMat = new THREE.MeshStandardMaterial({ color: p.buckleColor, roughness: 0.24, metalness: 0.78 });
  const silverMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.2, metalness: 0.92 });
  const shinAccentMat = new THREE.MeshStandardMaterial({
    color: p.pantAccentGlow,
    emissive: p.pantAccentMain,
    emissiveIntensity: 0.72,
    roughness: 0.25,
    metalness: 0.2,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.sneakerMap,
    roughness: 0.42,
    metalness: 0.14,
  });
  const flameFinMat = new THREE.MeshStandardMaterial({
    color: p.shoeFinColor,
    emissive: p.shoeFinGlow,
    emissiveIntensity: 1.05,
    roughness: 0.22,
    metalness: 0.18,
  });
  hitMaterials.push(torsoMat, leftArmMat, collarBaseMat, pantsMat);

  // Pelvis (tagged so custom pants work seamlessly)
  const pelvis = new THREE.Mesh(
    new THREE.BoxGeometry(0.41, 0.24, 0.26),
    new THREE.MeshStandardMaterial({ color: '#0f1116', roughness: 0.82 }),
  );
  pelvis.position.y = 0.0;
  pelvis.userData.isPelvis = true;
  body.add(pelvis);

  // Sculpted athletic shirtless torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.248, 0.198, 0.65, 16), torsoMat);
  torso.position.y = 0.45;
  torso.scale.set(1.07, 1.0, 0.66);
  body.add(torso);

  // Belt, angled buckle & silver hanging hip chain
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.222, 0.224, 0.072, 16), beltMat);
  belt.position.y = 0.132;
  belt.scale.set(1.06, 1.0, 0.7);
  body.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.068, 0.036), buckleMat);
  buckle.position.set(-0.02, 0.128, 0.165);
  buckle.rotation.z = -0.26;
  body.add(buckle);

  const chainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.05, 0.12, 0.162),
    new THREE.Vector3(0.135, 0.02, 0.158),
    new THREE.Vector3(0.215, 0.085, 0.095),
  ]);
  const chain = new THREE.Mesh(new THREE.TubeGeometry(chainCurve, 12, 0.01, 6, false), silverMat);
  body.add(chain);

  // Monster Armored Collar / Breastplate Hood with glowing beast eyes
  const neckCollar = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.052, 8, 18), collarBaseMat);
  neckCollar.rotation.x = Math.PI / 2 + 0.18;
  neckCollar.position.set(0, 0.785, 0.01);
  body.add(neckCollar);

  // Front creature face plate on chest
  const maskPlate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.175, 0.09), collarRimMat);
  maskPlate.position.set(0, 0.69, 0.142);
  maskPlate.rotation.x = -0.18;
  body.add(maskPlate);

  const wingL = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.24, 5), collarBaseMat);
  wingL.position.set(-0.22, 0.73, 0.1);
  wingL.rotation.set(-0.2, 0.25, 1.12);
  body.add(wingL);

  const wingR = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.24, 5), collarBaseMat);
  wingR.position.set(0.22, 0.73, 0.1);
  wingR.rotation.set(-0.2, -0.25, -1.12);
  body.add(wingR);

  // Glowing beast eyes staring forward on chest armor
  const beastEyeMat = new THREE.MeshBasicMaterial({ color: p.beastEyeColor });
  for (const s of [-1, 1]) {
    const eyeSocket = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.054, 0.024), beastEyeMat);
    eyeSocket.position.set(s * 0.088, 0.695, 0.185);
    eyeSocket.rotation.z = s * 0.28;
    body.add(eyeSocket);

    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, 8, 8),
      new THREE.MeshBasicMaterial({ color: '#09090b' }),
    );
    pupil.position.set(s * 0.082, 0.695, 0.197);
    body.add(pupil);
  }

  // Dramatic spiked shoulder fins jutting up left & right
  const shoulderSpikesL = new THREE.Group();
  shoulderSpikesL.position.set(-0.22, 0.77, -0.02);
  const shoulderSpikesR = new THREE.Group();
  shoulderSpikesR.position.set(0.22, 0.77, -0.02);
  for (let i = 0; i < 3; i++) {
    const finL = new THREE.Mesh(new THREE.ConeGeometry(0.044 - i * 0.008, 0.28 - i * 0.04, 5), collarSpikeMat);
    finL.position.set(-0.04 - i * 0.035, 0.07 - i * 0.03, -i * 0.03);
    finL.rotation.set(-0.24, 0, 0.62 + i * 0.2);
    shoulderSpikesL.add(finL);

    const finR = new THREE.Mesh(new THREE.ConeGeometry(0.044 - i * 0.008, 0.28 - i * 0.04, 5), collarSpikeMat);
    finR.position.set(0.04 + i * 0.035, 0.07 - i * 0.03, -i * 0.03);
    finR.rotation.set(-0.24, 0, -0.62 - i * 0.2);
    shoulderSpikesR.add(finR);
  }
  body.add(shoulderSpikesL, shoulderSpikesR);

  // Clawed beast talons gripping chest & ribs (from side shoulder downward)
  for (let c = 0; c < 4; c++) {
    const clawCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.24, 0.64 - c * 0.055, 0.06),
      new THREE.Vector3(-0.15, 0.59 - c * 0.055, 0.16),
      new THREE.Vector3(-0.04 + c * 0.015, 0.55 - c * 0.055, 0.178),
    ]);
    const claw = new THREE.Mesh(new THREE.TubeGeometry(clawCurve, 10, 0.015, 6, false), clawMat);
    body.add(claw);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.055, 5), clawTipMat);
    tip.position.set(-0.02 + c * 0.015, 0.545 - c * 0.055, 0.176);
    tip.rotation.z = -1.35;
    body.add(tip);
  }

  // Trailing spiked back cloak tail behind left hip
  const clawCloak = new THREE.Group();
  clawCloak.position.set(0.14, 0.45, -0.16);
  const cloakFin = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.78, 5), collarRimMat);
  cloakFin.position.set(0.08, -0.32, -0.06);
  cloakFin.rotation.set(0.18, 0, 0.24);
  clawCloak.add(cloakFin);
  const cloakTrim = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.7, 5), clawMat);
  cloakTrim.position.set(0.12, -0.32, -0.05);
  cloakTrim.rotation.set(0.18, 0, 0.28);
  clawCloak.add(cloakTrim);
  body.add(clawCloak);

  // Head: Realistic tanned warrior face, spiky hair with dual colored bangs & glowing jagged eye mask
  const faceMesh = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 16), skinMat);
  faceMesh.position.set(0, 0.16, 0);
  head.add(faceMesh);

  // Nose & mouth hint
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.045, 5), skinMat);
  nose.position.set(0, 0.155, 0.175);
  nose.rotation.x = 0.35;
  head.add(nose);

  // Hair crown + spiky bangs with accent streaks
  const hairBlackMat = new THREE.MeshStandardMaterial({ color: '#11131a', roughness: 0.85, metalness: 0.08 });
  const streakMat1 = new THREE.MeshStandardMaterial({
    color: p.hairStreakColor,
    emissive: p.hairStreakColor,
    emissiveIntensity: 0.22,
    roughness: 0.65,
  });
  const streakMat2 = new THREE.MeshStandardMaterial({
    color: p.hairStreakAlt,
    emissive: p.hairStreakAlt,
    emissiveIntensity: 0.22,
    roughness: 0.65,
  });

  const hairDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.182, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairBlackMat,
  );
  hairDome.position.set(0, 0.21, -0.015);
  head.add(hairDome);

  for (let i = 0; i < 9; i++) {
    const angle = (i - 4) * 0.24;
    const isStreak1 = i === 5;
    const isStreak2 = i === 3;
    const mat = isStreak1 ? streakMat1 : isStreak2 ? streakMat2 : hairBlackMat;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.15 + (i % 3) * 0.03, 5), mat);
    spike.position.set(Math.sin(angle) * 0.12, 0.37, Math.cos(angle) * 0.08 - 0.01);
    spike.rotation.set(0.28 - Math.abs(angle) * 0.2, 0, -angle * 0.72);
    head.add(spike);
  }

  // Dark jagged eye mask + glowing fiery side wing flare
  const eyeMask = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.068, 0.06), collarRimMat);
  eyeMask.position.set(0, 0.19, 0.145);
  head.add(eyeMask);

  const eyeMat = new THREE.MeshBasicMaterial({ color: p.visorFlameColor });
  for (const s of [-1, 1]) {
    const eyeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.02, 0.02), eyeMat);
    eyeGlow.position.set(s * 0.065, 0.192, 0.175);
    eyeGlow.rotation.z = s * -0.18;
    head.add(eyeGlow);
  }

  // Signature jagged fiery wing flare jutting off right temple
  const wingFlareMat = new THREE.MeshBasicMaterial({ color: p.visorFlameColor });
  const flare = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.15, 4), wingFlareMat);
  flare.position.set(0.165, 0.235, 0.12);
  flare.rotation.set(-0.2, 0, -1.05);
  head.add(flare);

  // Arms: Right arm = bare sculpted skin + dark glove; Left arm = full tattooed beast sleeve + dark glove
  const gloveMat = new THREE.MeshStandardMaterial({ color: '#14151c', roughness: 0.72, metalness: 0.14 });
  for (const [arm, side] of [
    [leftArm, -1],
    [rightArm, 1],
  ] as const) {
    const isTattooed = side === 1; // rightArm of rig sits on viewer's right (the tattooed sleeve)
    const armMat = isTattooed ? leftArmMat : skinMat;

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.104, 12, 10), armMat);
    arm.add(shoulder);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.074, 0.34, 12), armMat);
    upper.position.set(side * 0.015, -0.17, 0);
    arm.add(upper);

    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.27, 12), armMat);
    fore.position.set(side * 0.022, -0.44, 0.02);
    arm.add(fore);

    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.105, 0.068), gloveMat);
    glove.position.set(side * 0.022, -0.635, 0.025);
    arm.add(glove);

    const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.028, 0.072), shinAccentMat);
    knuckle.position.set(side * 0.022, -0.635, 0.028);
    arm.add(knuckle);

    const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.038, 0.056), skinMat);
    fingers.position.set(side * 0.022, -0.7, 0.028);
    arm.add(fingers);
  }

  // Legs: Black tapered tactical joggers with glowing claw slashes + flame-winged sneakers below -0.755
  for (const [leg, side] of [
    [leftLeg, -1],
    [rightLeg, 1],
  ] as const) {
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.095, 0.44, 14), pantsMat);
    thigh.position.set(0, -0.22, 0);
    if (side === -1) thigh.rotation.y = Math.PI;
    leg.add(thigh);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.062, 0.34, 14), pantsMat);
    calf.position.set(0, -0.6, -0.01);
    if (side === -1) calf.rotation.y = Math.PI;
    leg.add(calf);

    // Glowing ankle accent band above -0.755 split
    const ankleBand = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.064, 0.048, 12), shinAccentMat);
    ankleBand.position.set(0, -0.72, -0.01);
    leg.add(ankleBand);

    // Footwear below -0.755: Futuristic chunky sneakers + glowing angled flame fins
    const sneaker = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.118, 0.288), shoeMat);
    sneaker.position.set(0, -0.89, 0.064);
    leg.add(sneaker);

    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.144, 0.04, 0.304),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.65 }),
    );
    sole.position.set(0, -0.946, 0.068);
    leg.add(sole);

    // Signature glowing heel/side wing fins flaring upward!
    const heelFin = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.17, 4), flameFinMat);
    heelFin.position.set(side * 0.072, -0.84, -0.03);
    heelFin.rotation.set(-0.55, 0, side * -0.42);
    leg.add(heelFin);
  }

  // Glider
  const gliderMesh = new THREE.Group();
  gliderMesh.position.set(0, 1.38, -0.08);
  gliderMesh.visible = false;
  const bar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 1.25, 8),
    new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.72, roughness: 0.32 }),
  );
  bar.rotation.z = Math.PI / 2;
  gliderMesh.add(bar);
  const gliderWings: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const wg = new THREE.Group();
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(1.16, 0.045, 0.56),
      new THREE.MeshStandardMaterial({
        color: p.collarBase,
        emissive: p.pantAccentMain,
        emissiveIntensity: 0.35,
        roughness: 0.32,
        metalness: 0.42,
      }),
    );
    wing.position.set(s * 0.62, 0.04, 0);
    wing.rotation.z = s * 0.1;
    wg.add(wing);
    gliderMesh.add(wg);
    gliderWings.push(wg);
  }
  body.add(gliderMesh);

  const motawwerRefs: MotawwerRigRefs = {
    variant,
    eyeMat,
    beastEyeMat,
    flameFinMat,
    shinAccentMat,
    auraRing,
    auraMat,
    gliderWings,
    shoulderSpikesL,
    shoulderSpikesR,
    clawCloak,
  };

  return {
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
    scarfL: null,
    scarfR: null,
    prevSpeed: 0,
    prevGrounded: true,
    landSquash: 0,
    capeAngle: 0,
    hairAngle: 0,
    defaultExpression: 'focused',
    blinkSeed: 0,
    isMotawwer: true,
    motawwerRefs,
  };
}

export function animateMotawwerRig(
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
    recoilKick?: number;
    studioAnim?: StudioAnimMode;
    inMatch?: boolean;
    aiming?: boolean;
  },
) {
  const refs = rig.motawwerRefs;
  if (!refs) return;

  if (!rig.kuramaGliderMount) {
    rig.gliderMesh.visible = Boolean(state.gliding);
  }

  const stance = state.stance ?? 'stand';
  const recoil = state.recoilKick ?? 0;
  const anim = state.studioAnim;
  const isRun = anim === 'run' || anim === 'sprint' || anim === 'legend_run' || state.speed >= 7.5;
  const isWalk = anim === 'walk' || anim === 'street_walk' || (state.speed > 0.6 && state.speed < 7.5);
  const hasWeapon = !state.gliding && rig.weaponMount.children.length > 1;
  const pulse = Math.sin(time * 5.2);

  refs.flameFinMat.emissiveIntensity = 1.05 + pulse * 0.28;
  refs.shinAccentMat.emissiveIntensity = 0.72 + Math.cos(time * 4.4) * 0.18;
  refs.auraRing.rotation.z = time * (isRun ? 2.4 : 0.9);
  refs.auraMat.opacity = state.inMatch ? 0.22 : 0.4 + pulse * 0.08;

  const cloakWind = isRun ? 0.36 : isWalk ? 0.16 : 0.04;
  refs.clawCloak.rotation.x = cloakWind + Math.sin(time * (isRun ? 9 : 2.8)) * 0.06;
  refs.shoulderSpikesL.rotation.z = Math.sin(time * 2.4) * 0.04;
  refs.shoulderSpikesR.rotation.z = -Math.sin(time * 2.4) * 0.04;

  if (state.gliding) {
    if (rig.kuramaGliderMount) {
      rig.body.position.y = 0.96 + Math.sin(time * 5.2) * 0.032;
      rig.body.rotation.x = 0.3 + Math.sin(time * 3.1) * 0.04;
      rig.body.rotation.z = Math.sin(time * 1.9) * 0.055;
      rig.head.rotation.set(-0.22, Math.sin(time * 1.6) * 0.06, 0);
      rig.leftArm.rotation.set(0.68, 0.24, -0.7);
      rig.rightArm.rotation.set(0.84, -0.24, 0.7);
      rig.leftLeg.rotation.set(-0.36, 0, -0.14);
      rig.rightLeg.rotation.set(0.46, 0, 0.12);
    } else {
      rig.body.position.y = 1.02 + Math.sin(time * 4) * 0.04;
      rig.body.rotation.x = 0.28;
      rig.body.rotation.z = 0;
      rig.head.rotation.set(-0.22, 0, 0);
      rig.leftArm.rotation.set(-2.45, 0, -0.32);
      rig.rightArm.rotation.set(-2.45, 0, 0.32);
      rig.leftLeg.rotation.set(0.18, 0, -0.08);
      rig.rightLeg.rotation.set(-0.14, 0, 0.08);
      const gf = Math.sin(time * 4.5) * 0.14;
      refs.gliderWings[0].rotation.z = gf;
      refs.gliderWings[1].rotation.z = -gf;
    }
  } else if (stance === 'swim') {
    const cycle = time * 6.5;
    rig.body.position.y = 0.68 + Math.sin(time * 3.5) * 0.04;
    rig.body.rotation.set(1.05, 0, 0);
    rig.head.rotation.set(-0.75, 0, 0);
    rig.leftArm.rotation.set(-1.3 + Math.sin(cycle) * 0.65, 0, -0.25);
    rig.rightArm.rotation.set(-1.3 - Math.sin(cycle) * 0.65, 0, 0.25);
    rig.leftLeg.rotation.set(Math.sin(cycle * 1.3) * 0.45, 0, 0);
    rig.rightLeg.rotation.set(-Math.sin(cycle * 1.3) * 0.45, 0, 0);
  } else if (stance === 'prone') {
    rig.body.position.y = 0.34;
    rig.body.rotation.set(1.32, 0, 0);
    rig.head.rotation.set(-0.92, 0, 0);
    rig.leftArm.rotation.set(-1.1, 0.2, -0.3);
    rig.rightArm.rotation.set(-1.1, -0.2, 0.3);
    rig.leftLeg.rotation.set(0.08, 0, -0.06);
    rig.rightLeg.rotation.set(-0.08, 0, 0.06);
  } else if (stance === 'slide') {
    rig.body.position.y = 0.56;
    rig.body.rotation.set(-0.34, 0, 0);
    rig.head.rotation.set(0.24, 0, 0);
    rig.leftArm.rotation.set(0.38, 0, -0.28);
    rig.rightArm.rotation.set(-0.95, -0.15, 0.2);
    rig.leftLeg.rotation.set(-1.15, 0, -0.1);
    rig.rightLeg.rotation.set(0.45, 0, 0.1);
  } else if (stance === 'crouch') {
    const cycle = time * 5.8;
    const step = state.speed > 0.4 ? Math.sin(cycle) * 0.35 : 0;
    rig.body.position.y = 0.72 + Math.abs(step) * 0.02;
    rig.body.rotation.set(0.18, 0, 0);
    rig.head.rotation.set(-0.1, 0, 0);
    rig.leftArm.rotation.set(0.18 - step * 0.4, 0.15, -0.12);
    rig.rightArm.rotation.set(-0.45 + step * 0.4, -0.15, 0.12);
    rig.leftLeg.rotation.set(-0.45 + step, 0, -0.06);
    rig.rightLeg.rotation.set(-0.35 - step, 0, 0.06);
  } else if (state.emote) {
    const beat = time * 6.2;
    rig.body.position.y = 1.02 + Math.abs(Math.sin(beat)) * 0.055;
    rig.body.rotation.set(0.04, 0, 0);
    rig.head.rotation.set(Math.sin(beat * 0.5) * 0.08, Math.sin(time * 2.1) * 0.16, 0);
    rig.leftArm.rotation.set(-0.82 + Math.sin(beat) * 0.42, 0.24, -0.32);
    rig.rightArm.rotation.set(-1.12 - Math.cos(beat) * 0.42, -0.24, 0.32);
    rig.leftLeg.rotation.set(Math.sin(beat) * 0.22, 0, -0.08);
    rig.rightLeg.rotation.set(-Math.sin(beat) * 0.22, 0, 0.08);
  } else if (isRun) {
    const cycle = time * 11.5;
    rig.body.position.y = 1.02 + Math.abs(Math.sin(cycle)) * 0.06;
    rig.body.rotation.set(0.14, 0, 0);
    rig.head.rotation.set(-0.08, 0, 0);
    rig.leftArm.rotation.set(-Math.sin(cycle) * 0.72, 0, -0.14);
    rig.rightArm.rotation.set(Math.sin(cycle) * 0.72, 0, 0.14);
    rig.leftLeg.rotation.set(Math.sin(cycle) * 0.82, 0, 0);
    rig.rightLeg.rotation.set(-Math.sin(cycle) * 0.82, 0, 0);
  } else if (isWalk) {
    const cycle = time * 6.8;
    rig.body.position.y = 1.02 + Math.abs(Math.sin(cycle)) * 0.026;
    rig.body.rotation.set(0.05, 0, 0);
    rig.head.rotation.set(0, Math.sin(time * 1.4) * 0.06, 0);
    rig.leftArm.rotation.set(-Math.sin(cycle) * 0.32, 0, -0.1);
    rig.rightArm.rotation.set(Math.sin(cycle) * 0.32, 0, 0.1);
    rig.leftLeg.rotation.set(Math.sin(cycle) * 0.44, 0, 0);
    rig.rightLeg.rotation.set(-Math.sin(cycle) * 0.44, 0, 0);
  } else {
    rig.body.position.y = 1.02 + Math.sin(time * 2.0) * 0.015;
    rig.body.rotation.set(0.01, 0, 0);
    rig.head.rotation.set(Math.sin(time * 1.0) * 0.02, Math.sin(time * 0.75) * 0.08, 0);
    rig.leftArm.rotation.set(-0.08, 0.08, -0.14);
    rig.rightArm.rotation.set(-0.08, -0.08, 0.14);
    rig.leftLeg.rotation.set(0.03, 0, -0.06);
    rig.rightLeg.rotation.set(-0.03, 0, 0.06);
  }

  if (hasWeapon && !state.gliding && stance !== 'swim') {
    rig.rightArm.rotation.set(
      -1.32 + (state.aimPitch ?? 0) * 0.7 - recoil * 0.28,
      -0.08,
      0.08,
    );
  }
}
