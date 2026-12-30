import * as THREE from 'three';
import { createContactShadowTexture } from './threeUtils';
import type { HeroRig, StudioAnimMode } from './characterModel';
import type { CharacterCustomization, WeaponCategory } from './types';

interface CrimsonEclipseVfxHandles {
  auraRing: THREE.Mesh;
  auraOuter: THREE.Mesh;
  auraMat: THREE.MeshBasicMaterial;
  emberPoints: THREE.Points;
  emberSeeds: Float32Array;
  chestFlameMat: THREE.MeshStandardMaterial;
  eyeCoreMat: THREE.MeshBasicMaterial;
  flameShardMeshes: THREE.Mesh[];
  gliderWings: THREE.Group[];
  rimLightCrimson: THREE.PointLight | null;
}

const crimsonVfxMap = new WeakMap<HeroRig, CrimsonEclipseVfxHandles>();

let cachedSuitTex: THREE.CanvasTexture | null = null;
let cachedBackTex: THREE.CanvasTexture | null = null;
let cachedSleeveTex: THREE.CanvasTexture | null = null;
let cachedPantsTex: THREE.CanvasTexture | null = null;
let cachedFabricBumpTex: THREE.CanvasTexture | null = null;
let cachedEmberSpriteTex: THREE.CanvasTexture | null = null;

function getFabricBumpTex(): THREE.CanvasTexture {
  if (cachedFabricBumpTex) return cachedFabricBumpTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, 64, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  cachedFabricBumpTex = tex;
  return tex;
}

function getEmberSpriteTex(): THREE.CanvasTexture {
  if (cachedEmberSpriteTex) return cachedEmberSpriteTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0, 'rgba(255, 244, 214, 1)');
  g.addColorStop(0.26, 'rgba(255, 72, 48, 0.95)');
  g.addColorStop(0.65, 'rgba(220, 38, 38, 0.42)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedEmberSpriteTex = tex;
  return tex;
}

function getSuitFrontTexture(): THREE.CanvasTexture {
  if (cachedSuitTex) return cachedSuitTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Obsidian matte-satin jacket base
  const bg = ctx.createLinearGradient(0, 0, 512, 512);
  bg.addColorStop(0, '#171923');
  bg.addColorStop(0.5, '#101219');
  bg.addColorStop(1, '#0b0c12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle diagonal asymmetrical lapel seam
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.32)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(155, 18);
  ctx.lineTo(295, 275);
  ctx.lineTo(210, 485);
  ctx.stroke();

  // Sharp white tactical rim highlights along jacket sides
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(28, 34);
  ctx.lineTo(54, 465);
  ctx.stroke();

  // Fiery jagged Crimson-Orange-Gold magma flame slash on viewer-right chest (+x)
  const flameGlow = ctx.createRadialGradient(345, 210, 18, 345, 210, 170);
  flameGlow.addColorStop(0, 'rgba(255, 145, 40, 0.85)');
  flameGlow.addColorStop(0.45, 'rgba(239, 35, 35, 0.65)');
  flameGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = flameGlow;
  ctx.fillRect(160, 30, 340, 360);

  const flameGrad = ctx.createLinearGradient(250, 70, 430, 340);
  flameGrad.addColorStop(0, '#ff1e2d');
  flameGrad.addColorStop(0.48, '#f97316');
  flameGrad.addColorStop(0.85, '#dc2626');
  flameGrad.addColorStop(1, '#7f1d1d');

  ctx.fillStyle = flameGrad;
  ctx.beginPath();
  ctx.moveTo(255, 86);
  ctx.lineTo(322, 118);
  ctx.lineTo(356, 68);
  ctx.lineTo(372, 146);
  ctx.lineTo(445, 124);
  ctx.lineTo(395, 196);
  ctx.lineTo(468, 224);
  ctx.lineTo(382, 265);
  ctx.lineTo(426, 336);
  ctx.lineTo(336, 298);
  ctx.lineTo(318, 362);
  ctx.lineTo(258, 286);
  ctx.lineTo(212, 292);
  ctx.lineTo(266, 220);
  ctx.lineTo(220, 165);
  ctx.lineTo(278, 152);
  ctx.closePath();
  ctx.fill();

  // Molten amber inner flame veins
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(278, 148);
  ctx.lineTo(342, 194);
  ctx.lineTo(398, 178);
  ctx.moveTo(312, 226);
  ctx.lineTo(366, 295);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedSuitTex = tex;
  return tex;
}

function getSuitBackTexture(): THREE.CanvasTexture {
  if (cachedBackTex) return cachedBackTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0e1017';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle crimson spine seam + white shoulder trim
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(28, 20);
  ctx.lineTo(54, 232);
  ctx.moveTo(228, 20);
  ctx.lineTo(202, 232);
  ctx.stroke();

  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(128, 28);
  ctx.lineTo(128, 210);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedBackTex = tex;
  return tex;
}

function getSleeveTexture(): THREE.CanvasTexture {
  if (cachedSleeveTex) return cachedSleeveTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#101219';
  ctx.fillRect(0, 0, 256, 256);

  // Crisp white upper-shoulder edge stripe matching image
  ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
  ctx.fillRect(10, 0, 14, 118);

  // Crimson criss-cross martial forearm wraps near lower sleeve (y = 148..246)
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 7;
  for (let y = 146; y <= 232; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y + 20);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(256, y);
    ctx.lineTo(0, y + 20);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedSleeveTex = tex;
  return tex;
}

function getPantsTexture(): THREE.CanvasTexture {
  if (cachedPantsTex) return cachedPantsTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0d0f15';
  ctx.fillRect(0, 0, 256, 256);

  // Crisp white cel-style side highlight stripe along black combat trousers
  const rim = ctx.createLinearGradient(0, 0, 32, 0);
  rim.addColorStop(0, 'rgba(248, 250, 252, 0.92)');
  rim.addColorStop(1, 'rgba(248, 250, 252, 0)');
  ctx.fillStyle = rim;
  ctx.fillRect(0, 10, 28, 240);

  // Subtle crimson ankle flame edge near bottom hem
  ctx.fillStyle = 'rgba(239, 35, 35, 0.5)';
  ctx.beginPath();
  ctx.moveTo(0, 256);
  ctx.lineTo(42, 224);
  ctx.lineTo(84, 248);
  ctx.lineTo(132, 218);
  ctx.lineTo(192, 250);
  ctx.lineTo(256, 230);
  ctx.lineTo(256, 256);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedPantsTex = tex;
  return tex;
}

function buildFourPointStar(mat: THREE.Material, scale = 1): THREE.Group {
  const star = new THREE.Group();
  const bladeV = new THREE.Mesh(new THREE.OctahedronGeometry(0.022 * scale, 0), mat);
  bladeV.scale.set(0.32, 1.55, 0.28);
  const bladeH = new THREE.Mesh(new THREE.OctahedronGeometry(0.022 * scale, 0), mat);
  bladeH.scale.set(1.55, 0.32, 0.28);
  const center = new THREE.Mesh(new THREE.OctahedronGeometry(0.012 * scale, 0), mat);
  star.add(bladeV, bladeH, center);
  return star;
}

export function buildCrimsonEclipseHeroRig(opts: {
  pickaxeId?: string;
  backblingId?: string;
  gliderId?: string;
  showShadow?: boolean;
  isBot?: boolean;
  isPartyMember?: boolean;
  custom?: CharacterCustomization;
}): HeroRig {
  const bumpTex = getFabricBumpTex();
  const suitFrontTex = getSuitFrontTexture();
  const suitBackTex = getSuitBackTexture();
  const sleeveTex = getSleeveTexture();
  const pantsTex = getPantsTexture();

  const group = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 1.02; // Exact White444 skeletal height
  group.add(body);

  // Calibrated PBR Materials
  const obsidianClothMat = new THREE.MeshStandardMaterial({
    color: 0x11131a,
    bumpMap: bumpTex,
    bumpScale: 0.008,
    roughness: 0.58,
    metalness: 0.14,
  });
  const backJacketMat = new THREE.MeshStandardMaterial({
    map: suitBackTex,
    bumpMap: bumpTex,
    bumpScale: 0.008,
    roughness: 0.56,
    metalness: 0.16,
  });
  const chestPlateMat = new THREE.MeshStandardMaterial({
    map: suitFrontTex,
    emissiveMap: suitFrontTex,
    emissive: new THREE.Color(0xdc2626),
    emissiveIntensity: 0.42,
    roughness: 0.46,
    metalness: 0.22,
  });
  const chestFlameMat = new THREE.MeshStandardMaterial({
    color: 0xff2a1f,
    emissive: new THREE.Color(0xff241c),
    emissiveIntensity: 1.55,
    roughness: 0.22,
    metalness: 0.18,
  });
  const collarRedMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: new THREE.Color(0x991b1b),
    emissiveIntensity: 0.35,
    roughness: 0.48,
    side: THREE.DoubleSide,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    map: sleeveTex,
    bumpMap: bumpTex,
    bumpScale: 0.007,
    roughness: 0.54,
    metalness: 0.14,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    map: pantsTex,
    bumpMap: bumpTex,
    bumpScale: 0.009,
    roughness: 0.64,
    metalness: 0.12,
  });
  const whiteTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.38,
    metalness: 0.15,
  });
  const silverStarMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: new THREE.Color(0x64748b),
    emissiveIntensity: 0.22,
    roughness: 0.18,
    metalness: 0.9,
  });
  const goldAccentMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: new THREE.Color(0xb45309),
    emissiveIntensity: 0.25,
    roughness: 0.22,
    metalness: 0.85,
  });
  const redWrapMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: new THREE.Color(0x7f1d1d),
    emissiveIntensity: 0.28,
    roughness: 0.5,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x101116,
    roughness: 0.48,
    metalness: 0.2,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc88f61,
    roughness: 0.58,
    metalness: 0.05,
  });
  const maskMat = new THREE.MeshStandardMaterial({
    color: 0x0b090c,
    roughness: 0.62,
    metalness: 0.1,
  });
  const hairWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.42,
    metalness: 0.12,
  });
  const hairCrimsonMat = new THREE.MeshStandardMaterial({
    color: 0xef233c,
    emissive: new THREE.Color(0xb91c1c),
    emissiveIntensity: 0.55,
    roughness: 0.38,
  });
  const eyeCoreMat = new THREE.MeshBasicMaterial({ color: 0xff1e2d });
  const eyeHotMat = new THREE.MeshBasicMaterial({ color: 0xffb3b3 });
  const redBootMat = new THREE.MeshStandardMaterial({
    color: 0xef1f24,
    emissive: new THREE.Color(0x991b1b),
    emissiveIntensity: 0.32,
    roughness: 0.34,
    metalness: 0.22,
  });
  const blackSoleMat = new THREE.MeshStandardMaterial({
    color: 0x0d0e14,
    roughness: 0.42,
    metalness: 0.28,
  });

  const hitMaterials: THREE.MeshStandardMaterial[] = [
    maskMat,
    obsidianClothMat,
    chestPlateMat,
    sleeveMat,
    pantsMat,
  ];

  // Ground contact shadow flush at y = 0.012
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.68, 1.68),
    new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      opacity: opts.showShadow === false ? 0 : 0.68,
      depthWrite: false,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.012;
  group.add(shadowPlane);

  // Dual crimson-obsidian floor aura rings
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.46,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.72, 40), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.032;
  group.add(auraRing);

  const auraOuter = new THREE.Mesh(
    new THREE.TorusGeometry(0.84, 0.014, 8, 42),
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  auraOuter.rotation.x = Math.PI / 2;
  auraOuter.position.y = 0.028;
  group.add(auraOuter);

  // 1. SLEEK BLACK COMBAT TROUSERS & SCARLET FLAME BOOTS (Exact White444 Leg Pivots)
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.132, 0, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.098, 0.32, 8, 14), pantsMat);
    thigh.position.y = -0.25;
    thigh.castShadow = true;
    leg.add(thigh);

    // Silver 4-point star hip badge on character's left thigh (+x side)
    if (side === 1) {
      const hipStar = buildFourPointStar(silverStarMat, 1.15);
      hipStar.position.set(0.055, -0.13, 0.092);
      hipStar.rotation.y = 0.35;
      leg.add(hipStar);
    }

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.074, 0.3, 8, 14), pantsMat);
    shin.position.y = -0.64;
    shin.castShadow = true;
    leg.add(shin);

    // Crisp ankle cuff + subtle crimson flare
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.068, 0.085, 12), obsidianClothMat);
    cuff.position.y = -0.845;
    leg.add(cuff);

    const ankleTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.079, 0.074, 0.024, 12), redBootMat);
    ankleTrim.position.y = -0.88;
    leg.add(ankleTrim);

    // Scarlet-Red Flame-Sculpted Boots with Black Wave-Claw Soles (flush at y = -1.02)
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.046, 0.285), blackSoleMat);
    sole.position.set(0, -0.997, 0.048);
    const bootUpper = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.098, 0.255), redBootMat);
    bootUpper.position.set(0, -0.935, 0.042);
    const toeCap = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.11, 6), redBootMat);
    toeCap.rotation.x = Math.PI * 0.5;
    toeCap.scale.set(1.0, 1.0, 0.72);
    toeCap.position.set(0, -0.952, 0.182);
    const blackClawTrim = new THREE.Mesh(new THREE.BoxGeometry(0.146, 0.042, 0.14), blackSoleMat);
    blackClawTrim.position.set(0, -0.972, 0.055);
    blackClawTrim.rotation.x = -0.14;
    const bootTongue = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.09, 5), redBootMat);
    bootTongue.position.set(0, -0.865, 0.082);
    bootTongue.rotation.x = -0.22;
    const sideFin = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.085, 4), redBootMat);
    sideFin.position.set(side * 0.068, -0.89, -0.02);
    sideFin.rotation.z = side * -0.45;
    sideFin.rotation.x = -0.35;
    leg.add(sole, bootUpper, toeCap, blackClawTrim, bootTongue, sideFin);

    return leg;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  body.add(leftLeg, rightLeg);

  // 2. TAILORED HIGH-COLLAR OBSIDIAN MARTIAL SUIT & CRIMSON MAGMA CHEST BLAZE
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.194, 0.204, 0.21, 16), pantsMat);
  pelvis.position.set(0, 0.03, 0);
  pelvis.scale.set(1.06, 1, 0.72);
  pelvis.userData.isPelvis = true;
  body.add(pelvis);

  // Asymmetrical flared jacket skirt flaps over waist
  const flapL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.19, 0.28), obsidianClothMat);
  flapL.position.set(-0.11, 0.09, 0.01);
  flapL.rotation.z = -0.12;
  const flapR = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.17, 0.28), obsidianClothMat);
  flapR.position.set(0.11, 0.105, 0.01);
  flapR.rotation.z = 0.12;
  const waistRedAccent = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.024, 0.035), collarRedMat);
  waistRedAccent.position.set(0.08, 0.14, 0.148);
  body.add(flapL, flapR, waistRedAccent);

  const lowerTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.205, 0.34, 20), backJacketMat);
  lowerTorso.position.set(0, 0.3, 0);
  lowerTorso.scale.set(1.08, 1, 0.76);
  body.add(lowerTorso);

  const upperTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.244, 0.228, 0.28, 20), backJacketMat);
  upperTorso.position.set(0, 0.56, 0);
  upperTorso.scale.set(1.11, 1, 0.78);
  body.add(upperTorso);

  // Tailored Front Jacket Chest Facade (textured with diagonal lapel + magma emblem)
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.48, 0.065), chestPlateMat);
  chestPlate.position.set(0, 0.43, 0.155);
  chestPlate.scale.set(1.0, 1.0, 0.92);
  body.add(chestPlate);

  // 3D Sculpted Blazing Magma Flame Blades on Viewer-Right Chest (+x)
  const flameShardMeshes: THREE.Mesh[] = [];
  const shardSpecs: Array<{ pos: [number, number, number]; rot: [number, number, number]; scale: [number, number, number] }> = [
    { pos: [0.095, 0.48, 0.198], rot: [0.1, 0.15, -0.45], scale: [0.85, 1.85, 0.42] },
    { pos: [0.135, 0.41, 0.195], rot: [0.08, 0.22, -0.82], scale: [0.75, 1.65, 0.38] },
    { pos: [0.075, 0.35, 0.196], rot: [0.12, 0.08, -0.25], scale: [0.7, 1.45, 0.35] },
    { pos: [0.165, 0.53, 0.184], rot: [0.05, 0.25, -0.62], scale: [0.65, 1.35, 0.35] },
    { pos: [0.175, 0.32, 0.155], rot: [0.1, 0.55, -0.95], scale: [0.6, 1.25, 0.34] },
  ];
  for (let i = 0; i < shardSpecs.length; i++) {
    const sp = shardSpecs[i];
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), chestFlameMat);
    shard.position.set(...sp.pos);
    shard.rotation.set(...sp.rot);
    shard.scale.set(...sp.scale);
    body.add(shard);
    flameShardMeshes.push(shard);
  }

  // Metallic Silver 4-Point Star Brooch on Right Chest Lapel (viewer-left, -x)
  const chestStar = buildFourPointStar(silverStarMat, 1.4);
  chestStar.position.set(-0.085, 0.58, 0.195);
  chestStar.rotation.z = 0.18;
  body.add(chestStar);

  // High-Popped Tactical Stand Collar with Crimson Inner Trim & White Tips
  const collarOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.162, 0.148, 0.135, 18, 1, true, Math.PI * 0.2, Math.PI * 1.6),
    obsidianClothMat,
  );
  collarOuter.position.set(0, 0.745, -0.005);
  collarOuter.rotation.y = Math.PI;
  const collarInner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.156, 0.143, 0.132, 18, 1, true, Math.PI * 0.2, Math.PI * 1.6),
    collarRedMat,
  );
  collarInner.position.set(0, 0.745, -0.005);
  collarInner.rotation.y = Math.PI;
  for (const s of [-1, 1] as const) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.025, 0.045), whiteTrimMat);
    tip.position.set(s * 0.09, 0.805, 0.11);
    tip.rotation.z = s * 0.35;
    body.add(tip);
  }
  body.add(collarOuter, collarInner);

  // Shoulder Yoke + Crisp White Shoulder Trim Stripes
  const shoulderYoke = new THREE.Mesh(new THREE.CapsuleGeometry(0.114, 0.35, 8, 14), obsidianClothMat);
  shoulderYoke.rotation.z = Math.PI / 2;
  shoulderYoke.position.set(0, 0.62, -0.006);
  shoulderYoke.scale.set(1, 1, 1.1);
  body.add(shoulderYoke);

  // 3. FITTED OBSIDIAN SLEEVES, CRIMSON FOREARM WRAPS & FINGERLESS GLOVES (Exact White444 Arm Pivots)
  const buildArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.292, 0.61, 0);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.096, 12, 12), sleeveMat);
    arm.add(shoulderCap);

    // Crisp white shoulder edge accent
    const shoulderTrim = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.14, 0.048), whiteTrimMat);
    shoulderTrim.position.set(side * 0.088, -0.03, 0.01);
    arm.add(shoulderTrim);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.076, 0.24, 12), sleeveMat);
    upperArm.position.y = -0.12;
    upperArm.castShadow = true;
    arm.add(upperArm);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.064, 0.23, 12), sleeveMat);
    forearm.position.y = -0.33;
    forearm.castShadow = true;
    arm.add(forearm);

    // Sculpted crimson forearm wrap bands
    for (let w = 0; w < 2; w++) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.068 - w * 0.004, 0.009, 6, 14), redWrapMat);
      band.rotation.x = Math.PI / 2 + (w === 0 ? 0.22 : -0.22);
      band.position.y = -0.36 - w * 0.055;
      arm.add(band);
    }

    // Fingerless Black Tactical Gloves + Natural Fingers
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.048, 0.065, 10), gloveMat);
    wrist.position.y = -0.455;
    arm.add(wrist);

    const hand = new THREE.Group();
    hand.position.set(0, -0.525, 0.01);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.078, 0.04), gloveMat);
    hand.add(palm);

    for (let f = 0; f < 4; f++) {
      const fx = (f - 1.5) * 0.017;
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.044, 4, 6), skinMat);
      finger.position.set(fx, -0.056, 0.005);
      hand.add(finger);
    }
    arm.add(hand);

    return arm;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  body.add(leftArm, rightArm);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(-0.008, -0.522, 0.024);
  rightArm.add(weaponMount);
  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.12, 0.72);
  weaponMount.add(muzzlePoint);

  // 4. BLACK STEALTH MASK HEAD, SINGLE GLOWING RED EYE & SWEPT WHITE ANIME HAIR
  const head = new THREE.Group();
  head.position.set(0, 0.79, 0);
  body.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.156, 20, 18), maskMat);
  skull.position.y = 0.115;
  skull.scale.set(0.9, 1.05, 0.94);
  skull.castShadow = true;
  head.add(skull);

  // Single Glowing Crimson Optic on viewer-right side (+x = 0.050)
  const eyeSocket = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), eyeCoreMat);
  eyeSocket.position.set(0.048, 0.122, 0.138);
  eyeSocket.scale.set(1.05, 0.88, 0.45);
  const eyePinpoint = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), eyeHotMat);
  eyePinpoint.position.set(0.048, 0.122, 0.148);
  eyePinpoint.scale.set(1.0, 1.0, 0.4);
  head.add(eyeSocket, eyePinpoint);

  // Messy Silver-White Anime Hair Crown & Swept Bangs (covering viewer-left eye!)
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.162, 16, 14), hairWhiteMat);
  hairCap.position.set(-0.012, 0.155, -0.015);
  hairCap.scale.set(1.02, 0.96, 1.04);
  head.add(hairCap);

  const hairSpikes: Array<{
    pos: [number, number, number];
    rot: [number, number, number];
    r: number;
    h: number;
    crimson?: boolean;
  }> = [
    // Swept bangs hanging diagonally across viewer-left face (-x)
    { pos: [-0.072, 0.158, 0.125], rot: [0.62, -0.25, 0.35], r: 0.056, h: 0.195 },
    { pos: [-0.032, 0.168, 0.136], rot: [0.55, -0.1, 0.42], r: 0.05, h: 0.185 },
    { pos: [-0.105, 0.145, 0.095], rot: [0.45, -0.45, 0.55], r: 0.046, h: 0.165 },
    // Crimson hair fringe locks framing the single glowing red eye!
    { pos: [-0.045, 0.118, 0.148], rot: [0.78, 0.12, 0.52], r: 0.022, h: 0.115, crimson: true },
    { pos: [0.008, 0.132, 0.148], rot: [0.72, 0.28, 0.32], r: 0.02, h: 0.105, crimson: true },
    // Spiky upper white crown & messy top tufts
    { pos: [-0.06, 0.268, 0.045], rot: [0.15, 0, 0.32], r: 0.048, h: 0.155 },
    { pos: [0.015, 0.28, 0.035], rot: [-0.05, 0, -0.12], r: 0.052, h: 0.165 },
    { pos: [0.085, 0.248, 0.032], rot: [0.12, 0.2, -0.48], r: 0.045, h: 0.145 },
    { pos: [-0.02, 0.245, -0.075], rot: [-0.65, 0, 0.15], r: 0.052, h: 0.16 },
    { pos: [0.065, 0.228, -0.085], rot: [-0.75, 0.25, -0.25], r: 0.048, h: 0.15 },
    { pos: [-0.11, 0.205, -0.045], rot: [-0.35, -0.35, 0.65], r: 0.044, h: 0.14 },
    // Small crimson crest tip at crown back
    { pos: [0.04, 0.295, -0.02], rot: [-0.25, 0, -0.22], r: 0.018, h: 0.075, crimson: true },
  ];
  for (let i = 0; i < hairSpikes.length; i++) {
    const hs = hairSpikes[i];
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(hs.r, hs.h, 6),
      hs.crimson ? hairCrimsonMat : hairWhiteMat,
    );
    cone.position.set(...hs.pos);
    cone.rotation.set(...hs.rot);
    head.add(cone);
  }

  // Silver & Gold Temple/Ear Ornament on right side (+x)
  const templeCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), silverStarMat);
  templeCrest.position.set(0.142, 0.145, 0.055);
  templeCrest.scale.set(0.45, 1.35, 0.9);
  const earPin = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.046, 0.02), goldAccentMat);
  earPin.position.set(0.148, 0.105, 0.035);
  earPin.rotation.z = -0.25;
  head.add(templeCrest, earPin);

  // Back Bling Mount
  const backblingMount = new THREE.Group();
  backblingMount.position.set(0, 0.47, -0.195);
  body.add(backblingMount);

  // Crimson Eclipse Glider Wings
  const gliderMesh = new THREE.Group();
  gliderMesh.position.set(0, 2.38, -0.1);
  gliderMesh.visible = false;
  const gliderWings: THREE.Group[] = [];
  for (const side of [-1, 1] as const) {
    const wg = new THREE.Group();
    const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.042, 0.32), obsidianClothMat);
    wingBlade.position.set(side * 0.54, 0, -0.05);
    wingBlade.rotation.z = side * -0.14;
    const wingEdge = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.022, 0.075), chestFlameMat);
    wingEdge.position.set(side * 0.54, 0, 0.12);
    wingEdge.rotation.z = side * -0.14;
    wg.add(wingBlade, wingEdge);
    gliderMesh.add(wg);
    gliderWings.push(wg);
  }
  group.add(gliderMesh);

  // Lightweight Rising Crimson-Gold Ember Particles (32 additive points)
  const emberCount = 32;
  const emberPositions = new Float32Array(emberCount * 3);
  const emberSeeds = new Float32Array(emberCount * 3);
  for (let i = 0; i < emberCount; i++) {
    const angle = (i / emberCount) * Math.PI * 2 * 2.7;
    const radius = 0.34 + ((i * 41) % 100) / 170;
    const y = ((i * 59) % 100) / 48;
    emberPositions[i * 3] = Math.cos(angle) * radius;
    emberPositions[i * 3 + 1] = y;
    emberPositions[i * 3 + 2] = Math.sin(angle) * radius;
    emberSeeds[i * 3] = angle;
    emberSeeds[i * 3 + 1] = radius;
    emberSeeds[i * 3 + 2] = 0.4 + ((i * 17) % 10) * 0.045;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
  const emberPoints = new THREE.Points(
    emberGeo,
    new THREE.PointsMaterial({
      map: getEmberSpriteTex(),
      size: 0.125,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xff5a36,
    }),
  );
  group.add(emberPoints);

  // Single Crimson Rim PointLight ONLY on main Hero (0 extra lights on bots/squadmates for 400 FPS)
  let rimLightCrimson: THREE.PointLight | null = null;
  if (!opts.isPartyMember && !opts.isBot) {
    rimLightCrimson = new THREE.PointLight(0xff2a2a, 1.95, 3.8);
    rimLightCrimson.position.set(0.65, 1.55, 0.72);
    group.add(rimLightCrimson);
  }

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
    scarfL: null,
    scarfR: null,
    prevSpeed: 0,
    prevGrounded: true,
    landSquash: 0,
    capeAngle: 0,
    hairAngle: 0,
    defaultExpression: 'focused',
    blinkSeed: 0,
    isCrimsonEclipse: true,
  };

  crimsonVfxMap.set(rig, {
    auraRing,
    auraOuter,
    auraMat,
    emberPoints,
    emberSeeds,
    chestFlameMat,
    eyeCoreMat,
    flameShardMeshes,
    gliderWings,
    rimLightCrimson,
  });

  return rig;
}

export function animateCrimsonEclipseRig(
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
  const vfx = crimsonVfxMap.get(rig);
  if (!vfx) return;

  rig.gliderMesh.visible = Boolean(state.gliding);
  const stance = state.stance ?? 'stand';
  const recoil = state.recoilKick ?? 0;
  const anim = state.studioAnim;

  const isRun =
    anim === 'run' || anim === 'sprint' || anim === 'legend_run' || state.speed >= 7.5;
  const isWalk =
    anim === 'walk' || anim === 'street_walk' || (state.speed > 0.6 && state.speed < 7.5);
  const hasWeapon = !state.gliding && rig.weaponMount.children.length > 1;

  // Aura rings + chest flame pulse + rising embers
  vfx.auraRing.rotation.z = time * (isRun ? 2.1 : 0.78);
  vfx.auraOuter.rotation.z = -time * (isRun ? 1.5 : 0.55);
  vfx.auraMat.opacity = state.inMatch ? 0.28 : 0.44 + Math.sin(time * 3.2) * 0.1;

  const flamePulse = 1.38 + Math.sin(time * 4.4) * 0.34;
  vfx.chestFlameMat.emissiveIntensity = flamePulse;
  if (vfx.rimLightCrimson) {
    vfx.rimLightCrimson.intensity = state.inMatch ? 1.2 : 1.9 + Math.sin(time * 3.0) * 0.28;
  }

  for (let i = 0; i < vfx.flameShardMeshes.length; i++) {
    const s = 1 + Math.sin(time * 5.2 + i * 1.1) * 0.06;
    vfx.flameShardMeshes[i].scale.y = (i === 0 ? 1.85 : i === 1 ? 1.65 : i === 2 ? 1.45 : i === 3 ? 1.35 : 1.25) * s;
  }

  const posAttr = vfx.emberPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  const count = arr.length / 3;
  for (let i = 0; i < count; i++) {
    const baseAngle = vfx.emberSeeds[i * 3];
    const radius = vfx.emberSeeds[i * 3 + 1];
    const speed = vfx.emberSeeds[i * 3 + 2];
    const y = (time * speed + i * 0.29) % 2.15;
    const angle = baseAngle + time * 0.42 + y * 0.45;
    arr[i * 3] = Math.cos(angle) * radius;
    arr[i * 3 + 1] = y;
    arr[i * 3 + 2] = Math.sin(angle) * radius;
  }
  posAttr.needsUpdate = true;

  // Exact White444 agile combat locomotion & idle kinematics
  if (state.gliding) {
    rig.body.position.y = 1.02 + Math.sin(time * 4) * 0.04;
    rig.body.rotation.x = 0.28;
    rig.head.rotation.set(-0.22, 0, 0);
    rig.leftArm.rotation.set(-2.45, 0, -0.32);
    rig.rightArm.rotation.set(-2.45, 0, 0.32);
    rig.leftLeg.rotation.set(0.18, 0, -0.08);
    rig.rightLeg.rotation.set(-0.14, 0, 0.08);
    const gf = Math.sin(time * 4.5) * 0.14;
    vfx.gliderWings[0].rotation.z = gf;
    vfx.gliderWings[1].rotation.z = -gf;
  } else if (stance === 'swim') {
    const kick = Math.sin(time * 7);
    rig.body.position.y = 0.65 + Math.sin(time * 3) * 0.04;
    rig.body.rotation.set(1.25, 0, 0);
    rig.head.rotation.set(-0.7, 0, 0);
    rig.leftArm.rotation.set(-2.2 + kick * 0.5, 0, -0.2);
    rig.rightArm.rotation.set(-2.2 - kick * 0.5, 0, 0.2);
    rig.leftLeg.rotation.set(kick * 0.35, 0, -0.05);
    rig.rightLeg.rotation.set(-kick * 0.35, 0, 0.05);
  } else if (stance === 'prone') {
    rig.body.position.y = 0.26;
    rig.body.rotation.set(1.38, 0, 0);
    rig.head.rotation.set(-0.95, 0, 0);
    rig.leftArm.rotation.set(-1.35, 0, -0.22);
    rig.rightArm.rotation.set(-1.35, 0, 0.22);
    rig.leftLeg.rotation.set(0.08, 0, -0.08);
    rig.rightLeg.rotation.set(0.08, 0, 0.08);
  } else if (!state.grounded || anim === 'jump' || anim === 'style_jump') {
    rig.body.position.y = 1.04;
    rig.body.rotation.set(0.1, 0, 0);
    rig.head.rotation.set(0.05, 0, 0);
    rig.leftArm.rotation.set(-0.72, 0, -0.34);
    rig.rightArm.rotation.set(-0.56, 0, 0.32);
    rig.leftLeg.rotation.set(-0.46, 0, -0.08);
    rig.rightLeg.rotation.set(0.32, 0, 0.08);
  } else if (stance === 'slide' || anim === 'slide') {
    rig.body.position.y = 0.72;
    rig.body.rotation.set(-0.32, 0, 0);
    rig.head.rotation.set(0.24, 0, 0);
    rig.leftArm.rotation.set(0.45, 0, -0.35);
    rig.rightArm.rotation.set(-0.85 - recoil, 0.2, 0.16);
    rig.leftLeg.rotation.set(-1.05, 0, -0.1);
    rig.rightLeg.rotation.set(0.55, 0, 0.1);
  } else if (stance === 'crouch' || anim === 'crouch') {
    const moveOsc = state.speed > 0.5 ? Math.sin(time * 9) * 0.25 : 0;
    rig.body.position.y = 0.84;
    rig.body.rotation.set(0.18, 0, 0);
    rig.head.rotation.set(-0.12, 0, 0);
    rig.leftArm.rotation.set(-0.52 + moveOsc * 0.4, 0, -0.14);
    rig.rightArm.rotation.set(-0.98 - recoil, 0.15, 0.12);
    rig.leftLeg.rotation.set(-0.52 + moveOsc, 0, -0.08);
    rig.rightLeg.rotation.set(-0.38 - moveOsc, 0, 0.08);
  } else if (isRun) {
    const cyc = time * 11.5;
    const s = Math.sin(cyc);
    rig.body.position.y = 1.02 + Math.abs(Math.cos(cyc)) * 0.055;
    rig.body.rotation.set(0.16, s * 0.05, 0);
    rig.head.rotation.set(-0.12, 0, 0);
    rig.leftLeg.rotation.set(s * 0.78, 0, -0.04);
    rig.rightLeg.rotation.set(-s * 0.78, 0, 0.04);
    if (hasWeapon) {
      rig.leftArm.rotation.set(-0.62 - s * 0.25, 0.22, -0.12);
      rig.rightArm.rotation.set(-1.05 - recoil, 0.12, 0.08);
    } else {
      rig.leftArm.rotation.set(-s * 0.68, 0, -0.14);
      rig.rightArm.rotation.set(s * 0.68, 0, 0.14);
    }
  } else if (isWalk) {
    const cyc = time * 7.2;
    const s = Math.sin(cyc);
    rig.body.position.y = 1.02 + Math.abs(Math.cos(cyc)) * 0.025;
    rig.body.rotation.set(0.05, s * 0.03, 0);
    rig.head.rotation.set(-0.04, 0, 0);
    rig.leftLeg.rotation.set(s * 0.45, 0, -0.03);
    rig.rightLeg.rotation.set(-s * 0.45, 0, 0.03);
    if (hasWeapon) {
      rig.leftArm.rotation.set(-0.48 - s * 0.15, 0.2, -0.1);
      rig.rightArm.rotation.set(-0.96 - recoil, 0.1, 0.08);
    } else {
      rig.leftArm.rotation.set(-s * 0.42, 0, -0.1);
      rig.rightArm.rotation.set(s * 0.42, 0, 0.1);
    }
  } else {
    // Signature White444 Confident Assassin Stance
    const br = Math.sin(time * 2.1);
    rig.body.position.y = 1.02 + br * 0.012;
    rig.body.rotation.set(0.02, -0.08, 0);
    rig.head.rotation.set(br * 0.02, 0.08, 0);
    rig.leftLeg.rotation.set(0.04, 0, -0.065);
    rig.rightLeg.rotation.set(-0.05, 0, 0.065);
    if (hasWeapon || state.aiming || anim === 'aim') {
      rig.leftArm.rotation.set(-0.68, 0.34, -0.14);
      rig.rightArm.rotation.set(-1.12 - recoil + (state.aimPitch ?? 0), -0.06, 0.08);
    } else {
      rig.leftArm.rotation.set(0.06 + br * 0.02, 0.08, -0.14);
      rig.rightArm.rotation.set(-0.08 - br * 0.02, -0.08, 0.14);
    }
  }
}
