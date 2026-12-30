import * as THREE from 'three';
import type { CharacterCustomization } from './types';
import type { HeroRig, StudioAnimMode } from './characterModel';
import { animateWhite444Rig, buildWhite444HeroRig } from './white444Model';

interface CosmicVfxHandles {
  auraOuter: THREE.Mesh;
  auraInner: THREE.Mesh;
  dustPoints: THREE.Points;
  dustSeeds: Float32Array;
  shardsGroup: THREE.Group;
  petGroup: THREE.Group;
  petCloud: THREE.Group;
  petFlame: THREE.Mesh;
  grenadeMats: THREE.MeshStandardMaterial[];
  holoMat: THREE.MeshBasicMaterial;
  rimLightPurple: THREE.PointLight | null;
  rimLightCyan: THREE.PointLight | null;
}

const cosmicVfxMap = new WeakMap<HeroRig, CosmicVfxHandles>();

let cachedCosmicAbsTex: THREE.CanvasTexture | null = null;
let cachedCosmicArmTex: THREE.CanvasTexture | null = null;
let cachedCosmicPantsTex: THREE.CanvasTexture | null = null;
let cachedStarSpriteTex: THREE.CanvasTexture | null = null;

function getStarSpriteTexture(): THREE.CanvasTexture {
  if (cachedStarSpriteTex) return cachedStarSpriteTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(186,230,253,0.92)');
  g.addColorStop(0.65, 'rgba(168,85,247,0.35)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedStarSpriteTex = tex;
  return tex;
}

function getCosmicAbsTexture(): THREE.CanvasTexture {
  if (cachedCosmicAbsTex) return cachedCosmicAbsTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#090712';
  ctx.fillRect(0, 0, 256, 256);

  // Smooth cosmic galaxy rim luminescence behind sculpted abs (zero zigzags)
  const glow = ctx.createRadialGradient(128, 128, 20, 128, 128, 140);
  glow.addColorStop(0, 'rgba(124, 58, 237, 0.5)');
  glow.addColorStop(0.55, 'rgba(56, 189, 248, 0.24)');
  glow.addColorStop(1, 'rgba(9, 7, 18, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 256, 256);

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 2; col++) {
      const px = col === 0 ? 54 : 134;
      const py = 58 + row * 52;
      const g = ctx.createLinearGradient(px, py, px + 68, py + 42);
      g.addColorStop(0, '#18142b');
      g.addColorStop(1, '#090812');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(px, py, 68, 42, 10);
      ctx.fill();

      ctx.strokeStyle = row === 0 ? 'rgba(125,211,252,0.72)' : 'rgba(192,132,252,0.68)';
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
  }

  // Fine pinpoint stardust glints
  for (let i = 0; i < 42; i++) {
    const sx = (i * 67 + 19) % 256;
    const sy = (i * 113 + 29) % 256;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(125,211,252,0.85)' : 'rgba(245,208,254,0.8)';
    ctx.beginPath();
    ctx.arc(sx, sy, i % 4 === 0 ? 1.8 : 1.0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedCosmicAbsTex = tex;
  return tex;
}

function getCosmicArmTexture(): THREE.CanvasTexture {
  if (cachedCosmicArmTex) return cachedCosmicArmTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Smooth obsidian-to-cosmic nebula vertical blend (NO waves / NO zigzags!)
  const baseGrad = ctx.createLinearGradient(0, 0, 0, 256);
  baseGrad.addColorStop(0, '#6d28d9');
  baseGrad.addColorStop(0.28, '#2e1065');
  baseGrad.addColorStop(0.55, '#110b22');
  baseGrad.addColorStop(0.82, '#090710');
  baseGrad.addColorStop(1, '#07060d');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Smooth soft cosmic cyan-violet sheen near deltoid/upper bicep
  const softAura = ctx.createRadialGradient(128, 36, 8, 128, 52, 130);
  softAura.addColorStop(0, 'rgba(196, 181, 253, 0.55)');
  softAura.addColorStop(0.45, 'rgba(56, 189, 248, 0.28)');
  softAura.addColorStop(1, 'rgba(17, 11, 34, 0)');
  ctx.fillStyle = softAura;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle pinpoint galaxy stars only (zero wavy lines)
  for (let i = 0; i < 64; i++) {
    const sx = (i * 59 + 17) % 256;
    const sy = (i * 101 + 13) % 256;
    const alpha = Math.max(0.15, 0.9 - sy / 280);
    ctx.fillStyle =
      i % 3 === 0
        ? `rgba(125, 211, 252, ${alpha})`
        : `rgba(243, 232, 255, ${alpha})`;
    ctx.beginPath();
    ctx.arc(sx, sy, i % 5 === 0 ? 1.8 : 1.0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedCosmicArmTex = tex;
  return tex;
}

function getCosmicPantsTexture(): THREE.CanvasTexture {
  if (cachedCosmicPantsTex) return cachedCosmicPantsTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0d0d14';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle dark cosmic rim + clean electric blue highlight streak along side pocket
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(1, 'rgba(139, 92, 246, 0.16)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(46, 24);
  ctx.lineTo(36, 74);
  ctx.lineTo(54, 80);
  ctx.lineTo(42, 134);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedCosmicPantsTex = tex;
  return tex;
}

export function buildCosmicBunnyHeroRig(opts: {
  pickaxeId?: string;
  backblingId?: string;
  gliderId?: string;
  showShadow?: boolean;
  isBot?: boolean;
  isPartyMember?: boolean;
  custom?: CharacterCustomization;
}): HeroRig {
  // Exact White444 muscular body & proportions
  const rig = buildWhite444HeroRig({
    ...opts,
    custom: { ...(opts.custom ?? {}), skinStyleVariant: 'white444_violet' },
  });

  const refs = rig.white444Refs;
  if (refs) {
    // Keep Cosmic Bunny colors unchanged (obsidian black + deep purple + electric cyan)
    refs.eyeMat.color.setHex(0x7dd3fc);

    refs.earInnerMat.color.setHex(0x9333ea);
    refs.earInnerMat.emissive.setHex(0x7c3aed);
    refs.earInnerMat.emissiveIntensity = 1.45;

    refs.scarfMat.map = null;
    refs.scarfMat.color.setHex(0x7c3aed);
    refs.scarfMat.emissive.setHex(0x4c1d95);
    refs.scarfMat.emissiveIntensity = 0.78;
    refs.scarfMat.needsUpdate = true;

    refs.absMat.map = getCosmicAbsTexture();
    refs.absMat.emissive.setHex(0x6d28d9);
    refs.absMat.emissiveIntensity = 0.45;
    refs.absMat.needsUpdate = true;

    // Smooth galaxy nebula arms (no zigzags/waves!)
    refs.armMat.map = getCosmicArmTexture();
    refs.armMat.emissive.setHex(0x5b21b6);
    refs.armMat.emissiveIntensity = 0.52;
    refs.armMat.needsUpdate = true;

    refs.armBandMat.color.setHex(0x38bdf8);
    refs.armBandMat.emissive.setHex(0x0ea5e9);
    refs.armBandMat.emissiveIntensity = 1.15;

    refs.beltGlowMat.color.setHex(0x38bdf8);
    refs.beltGlowMat.emissive.setHex(0x0ea5e9);
    refs.beltGlowMat.emissiveIntensity = 1.35;

    refs.ribbonMat.color.setHex(0x38bdf8);
    refs.ribbonMat.emissive.setHex(0x7c3aed);
    refs.ribbonMat.emissiveIntensity = 1.05;

    refs.shinMat.color.setHex(0x130c24);
    refs.shinMat.emissive.setHex(0x6d28d9);
    refs.shinMat.emissiveIntensity = 0.38;

    // Clean sleek obsidian hands matching reference artwork
    refs.handMat.color.setHex(0x141220);
    refs.handMat.emissive.setHex(0x4c1d95);
    refs.handMat.emissiveIntensity = 0.35;

    refs.auraMat.color.setHex(0x38bdf8);
    refs.auraMat.opacity = 0.55;
  }

  // Upgrade pants material with subtle cosmic lightning tint
  const cosmicPantsMat = new THREE.MeshStandardMaterial({
    map: getCosmicPantsTexture(),
    emissiveMap: getCosmicPantsTexture(),
    emissive: new THREE.Color(0x0284c7),
    emissiveIntensity: 0.28,
    roughness: 0.68,
    metalness: 0.12,
  });
  rig.hitMaterials.forEach((m) => {
    if (m.roughness >= 0.7) {
      m.map = cosmicPantsMat.map;
      m.emissiveMap = cosmicPantsMat.emissiveMap;
      m.emissive.setHex(0x0ea5e9);
      m.emissiveIntensity = 0.25;
      m.needsUpdate = true;
    }
  });

  // ===== LUXURY COSMIC DETAILS & VFX ON WHITE444 RIG =====
  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x0b0914,
    roughness: 0.34,
    metalness: 0.52,
  });
  const cyanGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const eyeGlowMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
  const holoMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });

  // 1. 3 Glowing Cyan Plasma Grenades along the chest bandolier
  const grenadeMats: THREE.MeshStandardMaterial[] = [];
  const grenadeCoords: Array<[number, number, number]> = [
    [0.09, 0.51, 0.215],
    [0.0, 0.43, 0.22],
    [-0.09, 0.35, 0.215],
  ];
  for (const [gx, gy, gz] of grenadeCoords) {
    const g = new THREE.Group();
    g.position.set(gx, gy, gz);
    g.rotation.z = 0.58;
    const bodyShell = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.078, 14), obsidianMat);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.85,
      roughness: 0.15,
    });
    grenadeMats.push(coreMat);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.038, 14), coreMat);
    g.add(bodyShell, core);
    rig.body.add(g);
  }

  // 2. Left-arm Holographic Cyan Cuff Panel
  const holoPanel = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.055, 0.016), holoMat);
  holoPanel.position.set(-0.088, -0.12, 0.02);
  holoPanel.rotation.y = Math.PI / 2;
  rig.leftArm.add(holoPanel);

  // 3. Floating Baby Cosmic Bunny Companion on Nebula Cloud (left shoulder)
  const petGroup = new THREE.Group();
  petGroup.position.set(-0.46, 0.88, -0.02);
  rig.body.add(petGroup);

  const petCloud = new THREE.Group();
  const cloudMats = [
    new THREE.MeshBasicMaterial({ color: 0x7c3aed, transparent: true, opacity: 0.52 }),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.44 }),
    new THREE.MeshBasicMaterial({ color: 0xe879f9, transparent: true, opacity: 0.36 }),
  ];
  const puffs: Array<[number, number, number, number, number]> = [
    [0, -0.09, 0, 0.125, 0],
    [-0.085, -0.1, 0.03, 0.09, 1],
    [0.085, -0.085, -0.03, 0.095, 2],
    [0.02, -0.11, 0.075, 0.08, 1],
  ];
  for (const [cx, cy, cz, cr, mi] of puffs) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(cr, 12, 10), cloudMats[mi]);
    puff.scale.set(1.25, 0.62, 1.15);
    puff.position.set(cx, cy, cz);
    petCloud.add(puff);
  }
  petGroup.add(petCloud);

  const pBody = new THREE.Mesh(new THREE.SphereGeometry(0.076, 12, 10), obsidianMat);
  pBody.scale.set(0.95, 1.05, 0.9);
  const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), obsidianMat);
  pHead.position.y = 0.095;
  petGroup.add(pBody, pHead);

  for (const side of [-1, 1]) {
    const pEye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), eyeGlowMat);
    pEye.position.set(side * 0.032, 0.098, 0.082);
    const pEar = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.15, 0.018), obsidianMat);
    pEar.position.set(side * 0.038, 0.215, -0.01);
    pEar.rotation.z = side * -0.22;
    const pEarInner = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.115, 0.01), cyanGlowMat);
    pEarInner.position.set(side * 0.038, 0.215, 0.003);
    pEarInner.rotation.z = side * -0.22;
    petGroup.add(pEye, pEar, pEarInner);
  }

  const petFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.036, 0.13, 7),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9 }),
  );
  petFlame.position.set(-0.07, 0.21, -0.04);
  petFlame.rotation.z = 0.32;
  petGroup.add(petFlame);

  // 4. Dual Luxury Floor Cosmic Portal Rings
  const auraOuter = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.78, 48),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  auraOuter.rotation.x = -Math.PI / 2;
  auraOuter.position.y = 0.03;
  rig.group.add(auraOuter);

  const auraInner = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.58, 48),
    new THREE.MeshBasicMaterial({
      color: 0x9333ea,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  auraInner.rotation.x = -Math.PI / 2;
  auraInner.position.y = 0.025;
  rig.group.add(auraInner);

  // 5. Rising Luxury Cosmic Stardust Particles (48 additive points)
  const dustCount = 48;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustSeeds = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const angle = (i / dustCount) * Math.PI * 2 * 3.1;
    const radius = 0.35 + ((i * 37) % 100) / 160;
    const y = ((i * 53) % 100) / 50;
    dustPositions[i * 3] = Math.cos(angle) * radius;
    dustPositions[i * 3 + 1] = y;
    dustPositions[i * 3 + 2] = Math.sin(angle) * radius;
    dustSeeds[i * 3] = angle;
    dustSeeds[i * 3 + 1] = radius;
    dustSeeds[i * 3 + 2] = 0.35 + ((i * 19) % 10) * 0.04;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    map: getStarSpriteTexture(),
    size: 0.14,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: 0xc4b5fd,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  rig.group.add(dustPoints);

  // 6. Orbiting Faceted Cosmic Diamond Shards
  const shardsGroup = new THREE.Group();
  shardsGroup.position.y = 1.05;
  const shardMatCyan = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
  });
  const shardMatViolet = new THREE.MeshBasicMaterial({
    color: 0xc084fc,
    transparent: true,
    opacity: 0.85,
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = 0.68 + (i % 2) * 0.14;
    const shard = new THREE.Mesh(
      new THREE.OctahedronGeometry(i % 2 === 0 ? 0.032 : 0.022, 0),
      i % 2 === 0 ? shardMatCyan : shardMatViolet,
    );
    shard.position.set(Math.cos(a) * r, -0.35 + (i % 4) * 0.35, Math.sin(a) * r);
    shardsGroup.add(shard);
  }
  rig.group.add(shardsGroup);

  // 7. Dedicated Cosmic Rim Lights on main Hero only (party/bot clones reuse stage lighting for 400 FPS)
  let rimLightPurple: THREE.PointLight | null = null;
  let rimLightCyan: THREE.PointLight | null = null;
  if (!opts.isPartyMember && !opts.isBot) {
    rimLightPurple = new THREE.PointLight(0xa855f7, 2.2, 4.0);
    rimLightPurple.position.set(-0.75, 1.65, -0.55);
    rig.group.add(rimLightPurple);

    rimLightCyan = new THREE.PointLight(0x38bdf8, 1.75, 3.8);
    rimLightCyan.position.set(0.7, 1.45, 0.75);
    rig.group.add(rimLightCyan);
  }

  const finalRig: HeroRig = {
    ...rig,
    isWhite444: false,
    isCosmicBunny: true,
  };

  cosmicVfxMap.set(finalRig, {
    auraOuter,
    auraInner,
    dustPoints,
    dustSeeds,
    shardsGroup,
    petGroup,
    petCloud,
    petFlame,
    grenadeMats,
    holoMat,
    rimLightPurple,
    rimLightCyan,
  });

  return finalRig;
}

export function animateCosmicBunnyRig(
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
  animateWhite444Rig(rig, time, state);

  const vfx = cosmicVfxMap.get(rig);
  if (!vfx) return;

  // Dual floor cosmic portal rotation & pulse
  vfx.auraOuter.rotation.z = time * 0.85;
  vfx.auraInner.rotation.z = -time * 1.15;

  // Rising cosmic stardust animation
  const posAttr = vfx.dustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  const count = arr.length / 3;
  for (let i = 0; i < count; i++) {
    const baseAngle = vfx.dustSeeds[i * 3];
    const radius = vfx.dustSeeds[i * 3 + 1];
    const speed = vfx.dustSeeds[i * 3 + 2];
    const y = (time * speed + i * 0.27) % 2.25;
    const angle = baseAngle + time * 0.45 + y * 0.5;
    arr[i * 3] = Math.cos(angle) * radius;
    arr[i * 3 + 1] = y;
    arr[i * 3 + 2] = Math.sin(angle) * radius;
  }
  posAttr.needsUpdate = true;

  // Orbiting diamond shards (zero-GC loop)
  vfx.shardsGroup.rotation.y = time * 0.65;
  const shardChildren = vfx.shardsGroup.children;
  for (let idx = 0; idx < shardChildren.length; idx++) {
    const child = shardChildren[idx];
    child.rotation.x = time * 1.5 + idx;
    child.rotation.y = time * 1.2 + idx;
  }

  // Floating baby bunny cloud companion
  vfx.petGroup.position.y = 0.88 + Math.sin(time * 2.6) * 0.045;
  vfx.petGroup.rotation.y = Math.sin(time * 1.2) * 0.14;
  vfx.petCloud.rotation.y = time * 1.05;
  vfx.petFlame.scale.setScalar(0.88 + Math.sin(time * 9.5) * 0.16);

  // Grenades, holo cuff & rim light pulse
  const pulse = 1.65 + Math.sin(time * 4.2) * 0.45;
  for (let i = 0; i < vfx.grenadeMats.length; i++) {
    vfx.grenadeMats[i].emissiveIntensity = pulse;
  }
  vfx.holoMat.opacity = 0.72 + Math.sin(time * 5.5) * 0.18;
  if (vfx.rimLightPurple) {
    vfx.rimLightPurple.intensity = state.inMatch ? 1.35 : 2.1 + Math.sin(time * 2.4) * 0.35;
  }
  if (vfx.rimLightCyan) {
    vfx.rimLightCyan.intensity = state.inMatch ? 1.1 : 1.65 + Math.cos(time * 2.4) * 0.25;
  }
}
