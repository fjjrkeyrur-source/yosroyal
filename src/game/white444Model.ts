import * as THREE from 'three';
import { createContactShadowTexture } from './threeUtils';
import type { CharacterCustomization, WeaponCategory } from './types';
import type { HeroRig, StudioAnimMode } from './characterModel';

export type White444VariantId =
  | 'white444_crimson'
  | 'white444_violet'
  | 'white444_toxic'
  | 'white444_frost';

export interface White444VariantPalette {
  id: White444VariantId;
  scarfHex: number;
  scarfUseCheckered: boolean;
  scarfEmissive: number;
  glowHex: number;
  earInnerHex: number;
  earInnerEmissive: number;
  earInnerIntensity: number;
  eyeHex: number;
  armBandHex: number;
  beltHex: number;
  ribbonHex: number;
  shinHex: number;
  shinEmissiveIntensity: number;
  handHex: number;
  handEmissive: number;
  handEmissiveIntensity: number;
}

export const WHITE444_PALETTES: Record<White444VariantId, White444VariantPalette> = {
  white444_crimson: {
    id: 'white444_crimson',
    scarfHex: 0xef1c1c,
    scarfUseCheckered: false,
    scarfEmissive: 0x450a0a,
    glowHex: 0xff4500,
    earInnerHex: 0xff5a1f,
    earInnerEmissive: 0xff3300,
    earInnerIntensity: 1.5,
    eyeHex: 0xff6b1a,
    armBandHex: 0xf59e0b,
    beltHex: 0xff4500,
    ribbonHex: 0xff3b0f,
    shinHex: 0x16181f,
    shinEmissiveIntensity: 0,
    handHex: 0xff5500,
    handEmissive: 0xff3300,
    handEmissiveIntensity: 1.25,
  },
  white444_violet: {
    id: 'white444_violet',
    scarfHex: 0x8b2cf5,
    scarfUseCheckered: false,
    scarfEmissive: 0x3b0764,
    glowHex: 0xb048ff,
    earInnerHex: 0xe9d5ff,
    earInnerEmissive: 0xa855f7,
    earInnerIntensity: 1.6,
    eyeHex: 0xf3e8ff,
    armBandHex: 0xeab308,
    beltHex: 0x9333ea,
    ribbonHex: 0xa855f7,
    shinHex: 0x6d28d9,
    shinEmissiveIntensity: 0.48,
    handHex: 0xd8b4fe,
    handEmissive: 0x9333ea,
    handEmissiveIntensity: 1.15,
  },
  white444_toxic: {
    id: 'white444_toxic',
    scarfHex: 0xeeff1f,
    scarfUseCheckered: false,
    scarfEmissive: 0x3f6212,
    glowHex: 0xd9ff00,
    earInnerHex: 0xeeff00,
    earInnerEmissive: 0xbef264,
    earInnerIntensity: 1.4,
    eyeHex: 0xeaff00,
    armBandHex: 0xeaff00,
    beltHex: 0xd9ff00,
    ribbonHex: 0xeaff00,
    shinHex: 0x16181f,
    shinEmissiveIntensity: 0,
    handHex: 0x181a20,
    handEmissive: 0x3f6212,
    handEmissiveIntensity: 0.15,
  },
  white444_frost: {
    id: 'white444_frost',
    scarfHex: 0xffffff,
    scarfUseCheckered: true,
    scarfEmissive: 0x1e293b,
    glowHex: 0x38bdf8,
    earInnerHex: 0x0f172a,
    earInnerEmissive: 0x0284c7,
    earInnerIntensity: 0.65,
    eyeHex: 0x38bdf8,
    armBandHex: 0x0ea5e9,
    beltHex: 0x38bdf8,
    ribbonHex: 0x38bdf8,
    shinHex: 0x16181f,
    shinEmissiveIntensity: 0,
    handHex: 0x0ea5e9,
    handEmissive: 0x0284c7,
    handEmissiveIntensity: 1.0,
  },
};

export interface White444RigRefs {
  variant: White444VariantId;
  earL: THREE.Group;
  earR: THREE.Group;
  earInnerMat: THREE.MeshStandardMaterial;
  eyeMat: THREE.MeshBasicMaterial;
  scarfMat: THREE.MeshStandardMaterial;
  scarfTailA: THREE.Mesh;
  scarfTailB: THREE.Mesh;
  absMat: THREE.MeshStandardMaterial;
  armMat: THREE.MeshStandardMaterial;
  armBandMat: THREE.MeshStandardMaterial;
  beltGlowMat: THREE.MeshStandardMaterial;
  ribbonMat: THREE.MeshStandardMaterial;
  ribbonL: THREE.Mesh;
  ribbonR: THREE.Mesh;
  shinMat: THREE.MeshStandardMaterial;
  handMat: THREE.MeshStandardMaterial;
  auraRing: THREE.Mesh;
  auraMat: THREE.MeshBasicMaterial;
  gliderWings: THREE.Group[];
  absTextures: Record<White444VariantId, THREE.CanvasTexture>;
  armTextures: Record<White444VariantId, THREE.CanvasTexture>;
  checkeredScarfTex: THREE.CanvasTexture;
}

interface White444TexBundle {
  absTextures: Record<White444VariantId, THREE.CanvasTexture>;
  armTextures: Record<White444VariantId, THREE.CanvasTexture>;
  checkeredScarfTex: THREE.CanvasTexture;
  sneakerTex: THREE.CanvasTexture;
  fabricBumpTex: THREE.CanvasTexture;
}

let cachedWhite444Tex: White444TexBundle | null = null;

function createVariantAbsTexture(variant: White444VariantId): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#171920';
  ctx.fillRect(0, 0, 256, 256);

  const isToxic = variant === 'white444_toxic';
  const lineColor =
    variant === 'white444_crimson'
      ? '#ff4d00'
      : variant === 'white444_violet'
        ? '#c084fc'
        : variant === 'white444_toxic'
          ? '#d9ff00'
          : '#2563eb';

  // Sculpted pectoral + 6-pack abs armor panels
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 2; col++) {
      const px = col === 0 ? 54 : 134;
      const py = 58 + row * 52;
      if (isToxic) {
        const g = ctx.createLinearGradient(px, py, px + 68, py + 42);
        g.addColorStop(0, '#e2e8f0');
        g.addColorStop(0.5, '#cbd5e1');
        g.addColorStop(1, '#94a3b8');
        ctx.fillStyle = g;
      } else {
        const g = ctx.createLinearGradient(px, py, px + 68, py + 42);
        g.addColorStop(0, '#363b47');
        g.addColorStop(1, '#20242d');
        ctx.fillStyle = g;
      }
      ctx.beginPath();
      ctx.roundRect(px, py, 68, 42, 10);
      ctx.fill();

      ctx.strokeStyle = isToxic ? '#475569' : lineColor;
      ctx.lineWidth = isToxic ? 2.5 : 3.5;
      ctx.stroke();
    }
  }

  // Side hex / lightning accents for Toxic & Frost
  if (variant === 'white444_toxic') {
    ctx.strokeStyle = '#d9ff00';
    ctx.lineWidth = 3;
    for (let y = 24; y < 240; y += 34) {
      for (const sx of [16, 224]) {
        ctx.beginPath();
        ctx.moveTo(sx, y);
        ctx.lineTo(sx + 16, y + 10);
        ctx.lineTo(sx + 16, y + 26);
        ctx.lineTo(sx, y + 34);
        ctx.stroke();
      }
    }
  } else if (variant === 'white444_crimson') {
    ctx.fillStyle = '#ff5500';
    ctx.beginPath();
    ctx.moveTo(128, 198);
    ctx.lineTo(140, 212);
    ctx.lineTo(128, 226);
    ctx.lineTo(116, 212);
    ctx.closePath();
    ctx.fill();
  } else if (variant === 'white444_violet') {
    ctx.strokeStyle = '#f3e8ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(22, 40);
    ctx.lineTo(44, 72);
    ctx.lineTo(28, 112);
    ctx.moveTo(234, 48);
    ctx.lineTo(212, 82);
    ctx.lineTo(228, 120);
    ctx.stroke();
  } else if (variant === 'white444_frost') {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(20, 42);
    ctx.lineTo(46, 78);
    ctx.lineTo(24, 118);
    ctx.moveTo(236, 42);
    ctx.lineTo(210, 78);
    ctx.lineTo(232, 118);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVariantArmTexture(variant: White444VariantId): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#171920';
  ctx.fillRect(0, 0, 256, 256);

  if (variant === 'white444_toxic') {
    // Crisp neon yellow honeycomb hex mesh
    ctx.strokeStyle = '#d9ff00';
    ctx.lineWidth = 3.2;
    const r = 18;
    const dx = r * 1.65;
    const dy = r * 1.45;
    for (let row = -1; row < 12; row++) {
      for (let col = -1; col < 10; col++) {
        const cx = col * dx + (row % 2 === 0 ? 0 : dx * 0.5);
        const cy = row * dy;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3 + Math.PI / 6;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
  } else if (variant === 'white444_crimson') {
    // Blazing molten red-orange flame gradient + flame veins on lower arm
    const grad = ctx.createLinearGradient(0, 90, 0, 256);
    grad.addColorStop(0, 'rgba(220, 38, 38, 0)');
    grad.addColorStop(0.55, 'rgba(239, 68, 68, 0.72)');
    grad.addColorStop(1, '#ff7300');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 90, 256, 166);

    ctx.strokeStyle = '#ff6a00';
    ctx.lineWidth = 5;
    for (let i = 0; i < 6; i++) {
      const sx = 24 + i * 42;
      ctx.beginPath();
      ctx.moveTo(sx, 256);
      ctx.quadraticCurveTo(sx - 14, 175, sx + 10, 110);
      ctx.stroke();
    }
  } else {
    // Electric lightning veins (Violet or Ice Blue)
    const glowCol = variant === 'white444_violet' ? '#a855f7' : '#0ea5e9';
    const coreCol = variant === 'white444_violet' ? '#ffffff' : '#7dd3fc';
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass === 0 ? glowCol : coreCol;
      ctx.lineWidth = pass === 0 ? 7 : 2.6;
      for (let b = 0; b < 5; b++) {
        let x = 22 + b * 52;
        let y = 10;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let step = 0; step < 6; step++) {
          x += (step % 2 === 0 ? 1 : -1) * (14 + ((b * 7 + step * 5) % 14));
          y += 42;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function getWhite444Textures(): White444TexBundle {
  if (cachedWhite444Tex) return cachedWhite444Tex;

  const absTextures: Record<White444VariantId, THREE.CanvasTexture> = {
    white444_crimson: createVariantAbsTexture('white444_crimson'),
    white444_violet: createVariantAbsTexture('white444_violet'),
    white444_toxic: createVariantAbsTexture('white444_toxic'),
    white444_frost: createVariantAbsTexture('white444_frost'),
  };

  const armTextures: Record<White444VariantId, THREE.CanvasTexture> = {
    white444_crimson: createVariantArmTexture('white444_crimson'),
    white444_violet: createVariantArmTexture('white444_violet'),
    white444_toxic: createVariantArmTexture('white444_toxic'),
    white444_frost: createVariantArmTexture('white444_frost'),
  };

  // White & grey checkered keffiyeh scarf texture (for Frost variant)
  const sc = document.createElement('canvas');
  sc.width = 256;
  sc.height = 256;
  const sctx = sc.getContext('2d')!;
  sctx.fillStyle = '#f1f5f9';
  sctx.fillRect(0, 0, 256, 256);
  const tile = 16;
  for (let y = 0; y < 256; y += tile) {
    for (let x = 0; x < 256; x += tile) {
      const even = ((x / tile + y / tile) & 1) === 0;
      sctx.fillStyle = even ? '#cbd5e1' : '#475569';
      sctx.fillRect(x, y, tile, tile);
      sctx.fillStyle = even ? '#ffffff' : '#64748b';
      sctx.fillRect(x + 3, y + 3, tile - 6, tile - 6);
    }
  }
  const checkeredScarfTex = new THREE.CanvasTexture(sc);
  checkeredScarfTex.colorSpace = THREE.SRGBColorSpace;
  checkeredScarfTex.wrapS = THREE.RepeatWrapping;
  checkeredScarfTex.wrapT = THREE.RepeatWrapping;
  checkeredScarfTex.repeat.set(2, 2);

  // Signature Black & Electric-Blue Tactical Sneaker Texture
  const sn = document.createElement('canvas');
  sn.width = 128;
  sn.height = 128;
  const snCtx = sn.getContext('2d')!;
  snCtx.fillStyle = '#1e222b';
  snCtx.fillRect(0, 0, 128, 128);
  snCtx.fillStyle = '#0ea5e9';
  snCtx.fillRect(0, 92, 128, 36);
  snCtx.fillStyle = '#38bdf8';
  snCtx.fillRect(18, 44, 92, 18);
  const sneakerTex = new THREE.CanvasTexture(sn);
  sneakerTex.colorSpace = THREE.SRGBColorSpace;

  // Fine tactical weave bump texture
  const b = document.createElement('canvas');
  b.width = 128;
  b.height = 128;
  const bCtx = b.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      bCtx.fillStyle = ((x + y) & 4) === 0 ? '#969696' : '#6a6a6a';
      bCtx.fillRect(x, y, 2, 2);
    }
  }
  const fabricBumpTex = new THREE.CanvasTexture(b);
  fabricBumpTex.wrapS = THREE.RepeatWrapping;
  fabricBumpTex.wrapT = THREE.RepeatWrapping;

  cachedWhite444Tex = {
    absTextures,
    armTextures,
    checkeredScarfTex,
    sneakerTex,
    fabricBumpTex,
  };
  return cachedWhite444Tex;
}

export function resolveWhite444Variant(raw?: string): White444VariantId {
  if (
    raw === 'white444_violet' ||
    raw === 'white444_toxic' ||
    raw === 'white444_frost'
  ) {
    return raw;
  }
  return 'white444_crimson';
}

export function applyWhite444Variant(rig: HeroRig, variant: White444VariantId): void {
  const refs = rig.white444Refs;
  if (!refs) return;
  refs.variant = variant;
  const pal = WHITE444_PALETTES[variant];

  refs.earInnerMat.color.setHex(pal.earInnerHex);
  refs.earInnerMat.emissive.setHex(pal.earInnerEmissive);
  refs.earInnerMat.emissiveIntensity = pal.earInnerIntensity;

  refs.eyeMat.color.setHex(pal.eyeHex);

  refs.scarfMat.map = pal.scarfUseCheckered ? refs.checkeredScarfTex : null;
  refs.scarfMat.color.setHex(pal.scarfHex);
  refs.scarfMat.emissive.setHex(pal.scarfEmissive);
  refs.scarfMat.emissiveIntensity = pal.scarfUseCheckered ? 0.12 : 0.32;
  refs.scarfMat.needsUpdate = true;

  refs.absMat.map = refs.absTextures[variant];
  refs.absMat.emissive.setHex(variant === 'white444_toxic' ? 0x1e293b : pal.glowHex);
  refs.absMat.emissiveIntensity = variant === 'white444_toxic' ? 0.14 : 0.34;
  refs.absMat.needsUpdate = true;

  refs.armMat.map = refs.armTextures[variant];
  refs.armMat.emissive.setHex(pal.glowHex);
  refs.armMat.emissiveIntensity = variant === 'white444_toxic' ? 0.48 : 0.68;
  refs.armMat.needsUpdate = true;

  refs.armBandMat.color.setHex(pal.armBandHex);
  refs.armBandMat.emissive.setHex(pal.armBandHex);
  refs.armBandMat.emissiveIntensity = 0.5;

  refs.beltGlowMat.color.setHex(pal.beltHex);
  refs.beltGlowMat.emissive.setHex(pal.beltHex);
  refs.beltGlowMat.emissiveIntensity = 1.05;

  refs.ribbonMat.color.setHex(pal.ribbonHex);
  refs.ribbonMat.emissive.setHex(pal.ribbonHex);
  refs.ribbonMat.emissiveIntensity = 0.85;

  refs.shinMat.color.setHex(pal.shinHex);
  refs.shinMat.emissive.setHex(pal.glowHex);
  refs.shinMat.emissiveIntensity = pal.shinEmissiveIntensity;

  refs.handMat.color.setHex(pal.handHex);
  refs.handMat.emissive.setHex(pal.handEmissive);
  refs.handMat.emissiveIntensity = pal.handEmissiveIntensity;

  refs.auraMat.color.setHex(pal.glowHex);
}

export function buildWhite444HeroRig(opts: {
  pickaxeId?: string;
  backblingId?: string;
  gliderId?: string;
  showShadow?: boolean;
  custom?: CharacterCustomization;
}): HeroRig {
  const tex = getWhite444Textures();
  const variant = resolveWhite444Variant(opts.custom?.skinStyleVariant);
  const pal = WHITE444_PALETTES[variant];

  const group = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 1.02;
  group.add(body);

  // Materials
  const maskMat = new THREE.MeshStandardMaterial({
    color: 0x16181f,
    roughness: 0.52,
    metalness: 0.16,
  });
  const earInnerMat = new THREE.MeshStandardMaterial({
    color: pal.earInnerHex,
    emissive: pal.earInnerEmissive,
    emissiveIntensity: pal.earInnerIntensity,
    roughness: 0.25,
    metalness: 0.12,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: pal.eyeHex });
  const scarfMat = new THREE.MeshStandardMaterial({
    map: pal.scarfUseCheckered ? tex.checkeredScarfTex : null,
    color: pal.scarfHex,
    emissive: pal.scarfEmissive,
    emissiveIntensity: pal.scarfUseCheckered ? 0.12 : 0.32,
    bumpMap: tex.fabricBumpTex,
    bumpScale: 0.008,
    roughness: 0.62,
    side: THREE.DoubleSide,
  });
  const absMat = new THREE.MeshStandardMaterial({
    map: tex.absTextures[variant],
    color: 0xffffff,
    emissive: pal.glowHex,
    emissiveIntensity: 0.34,
    roughness: 0.42,
    metalness: 0.28,
  });
  const torsoDarkMat = new THREE.MeshStandardMaterial({
    color: 0x181a22,
    bumpMap: tex.fabricBumpTex,
    bumpScale: 0.008,
    roughness: 0.62,
    metalness: 0.14,
  });
  const armMat = new THREE.MeshStandardMaterial({
    map: tex.armTextures[variant],
    color: 0xffffff,
    emissive: pal.glowHex,
    emissiveIntensity: 0.65,
    roughness: 0.44,
    metalness: 0.22,
  });
  const handMat = new THREE.MeshStandardMaterial({
    color: pal.handHex,
    emissive: pal.handEmissive,
    emissiveIntensity: pal.handEmissiveIntensity,
    roughness: 0.34,
    metalness: 0.2,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x4b3123,
    roughness: 0.56,
    metalness: 0.18,
  });
  const buckleMetalMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.24,
    metalness: 0.85,
  });
  const armBandMat = new THREE.MeshStandardMaterial({
    color: pal.armBandHex,
    emissive: pal.armBandHex,
    emissiveIntensity: 0.5,
    roughness: 0.35,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d24,
    bumpMap: tex.fabricBumpTex,
    bumpScale: 0.01,
    roughness: 0.72,
    metalness: 0.08,
  });
  const shinMat = new THREE.MeshStandardMaterial({
    color: pal.shinHex,
    emissive: pal.glowHex,
    emissiveIntensity: pal.shinEmissiveIntensity,
    roughness: 0.62,
    metalness: 0.14,
  });
  const beltGlowMat = new THREE.MeshStandardMaterial({
    color: pal.beltHex,
    emissive: pal.beltHex,
    emissiveIntensity: 1.05,
    roughness: 0.3,
  });
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: pal.ribbonHex,
    emissive: pal.ribbonHex,
    emissiveIntensity: 0.85,
    roughness: 0.4,
    side: THREE.DoubleSide,
  });
  const sneakerUpperMat = new THREE.MeshStandardMaterial({
    map: tex.sneakerTex,
    color: 0xffffff,
    roughness: 0.46,
    metalness: 0.2,
  });
  const sneakerSoleMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
    roughness: 0.34,
    metalness: 0.25,
  });

  const hitMaterials: THREE.MeshStandardMaterial[] = [
    maskMat,
    torsoDarkMat,
    absMat,
    armMat,
    pantsMat,
  ];

  // Ground Contact Shadow Flush at y = 0.012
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

  // Sleek Ground Energy Ring
  const auraMat = new THREE.MeshBasicMaterial({
    color: pal.glowHex,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraRing = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.018, 8, 42), auraMat);
  auraRing.rotation.x = Math.PI / 2;
  auraRing.position.y = 0.036;
  group.add(auraRing);

  // 1. CARGO JOGGERS, GLOWING SIDE RIBBONS & BLUE TACTICAL SNEAKERS
  const sideRibbons: THREE.Mesh[] = [];
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.132, 0, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.104, 0.32, 8, 14), pantsMat);
    thigh.position.y = -0.25;
    thigh.castShadow = true;
    leg.add(thigh);

    // Cargo Side Pocket + Hanging Glowing Ribbon Strap (Signature White444 silhouette!)
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.15, 0.125), pantsMat);
    pocket.position.set(side * 0.092, -0.28, 0.01);
    leg.add(pocket);

    const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.27, 0.056), ribbonMat);
    ribbon.position.set(side * 0.118, -0.35, 0.02);
    ribbon.rotation.z = side * -0.1;
    leg.add(ribbon);
    sideRibbons.push(ribbon);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.076, 0.3, 8, 14), shinMat);
    shin.position.y = -0.64;
    shin.castShadow = true;
    leg.add(shin);

    // Tapered Jogger Ankle Cuff
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.064, 0.09, 12), torsoDarkMat);
    cuff.position.y = -0.84;
    leg.add(cuff);

    // Sleek Black & Electric-Blue Tactical Sneakers (flush at y = 0!)
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.136, 0.046, 0.275), sneakerSoleMat);
    sole.position.set(0, -0.997, 0.048);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.095, 0.25), sneakerUpperMat);
    upper.position.set(0, -0.935, 0.042);
    const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.05, 0.065), sneakerSoleMat);
    tongue.position.set(0, -0.875, 0.08);
    leg.add(sole, upper, tongue);

    return leg;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  body.add(leftLeg, rightLeg);

  // 2. PELVIS, GLOWING WAIST BELT & SCULPTED SIX-PACK TORSO ARMOR
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.194, 0.204, 0.21, 16), pantsMat);
  pelvis.position.set(0, 0.03, 0);
  pelvis.scale.set(1.06, 1, 0.72);
  pelvis.userData.isPelvis = true;
  body.add(pelvis);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.206, 0.206, 0.045, 18), torsoDarkMat);
  belt.position.set(0, 0.125, 0);
  belt.scale.set(1.06, 1, 0.74);
  body.add(belt);

  const beltGlowRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.211, 0.211, 0.014, 20, 1, true),
    beltGlowMat,
  );
  beltGlowRing.position.set(0, 0.125, 0);
  beltGlowRing.scale.set(1.06, 1, 0.74);
  body.add(beltGlowRing);

  const lowerTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.205, 0.34, 20), torsoDarkMat);
  lowerTorso.position.set(0, 0.3, 0);
  lowerTorso.scale.set(1.08, 1, 0.76);
  body.add(lowerTorso);

  const upperTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.244, 0.228, 0.28, 20), torsoDarkMat);
  upperTorso.position.set(0, 0.56, 0);
  upperTorso.scale.set(1.11, 1, 0.78);
  body.add(upperTorso);

  // Front Six-Pack Armor Plate
  const absPlate = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.055), absMat);
  absPlate.position.set(0, 0.37, 0.165);
  body.add(absPlate);

  // Shoulder Yoke
  const shoulderYoke = new THREE.Mesh(new THREE.CapsuleGeometry(0.114, 0.35, 8, 14), torsoDarkMat);
  shoulderYoke.rotation.z = Math.PI / 2;
  shoulderYoke.position.set(0, 0.62, -0.006);
  shoulderYoke.scale.set(1, 1, 1.1);
  body.add(shoulderYoke);

  // Diagonal Leather Bandolier Cross-Strap + Two Oval Chest Pouches (Matches Reference!)
  const bandolierGroup = new THREE.Group();
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.68, 0.03), leatherMat);
  strap.position.set(0.01, 0.42, 0.188);
  strap.rotation.z = 0.68;
  bandolierGroup.add(strap);

  const backStrap = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.68, 0.028), leatherMat);
  backStrap.position.set(0.01, 0.42, -0.182);
  backStrap.rotation.z = -0.68;
  bandolierGroup.add(backStrap);

  const pouchA = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), leatherMat);
  pouchA.scale.set(0.85, 1.25, 0.68);
  pouchA.position.set(0.06, 0.5, 0.205);
  pouchA.rotation.z = 0.55;
  const pouchB = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), leatherMat);
  pouchB.scale.set(0.85, 1.25, 0.68);
  pouchB.position.set(-0.04, 0.4, 0.208);
  pouchB.rotation.z = 0.55;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.056, 0.032), buckleMetalMat);
  buckle.position.set(-0.14, 0.28, 0.195);
  buckle.rotation.z = 0.68;
  bandolierGroup.add(pouchA, pouchB, buckle);
  body.add(bandolierGroup);

  // 3. FLOWING NECK SCARF / BANDANA + TRAILING SHOULDER TAILS
  const scarfCollar = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.052, 10, 22), scarfMat);
  scarfCollar.rotation.x = Math.PI / 2 + 0.12;
  scarfCollar.position.set(0, 0.725, 0.01);
  scarfCollar.scale.set(1.06, 0.94, 1.12);
  body.add(scarfCollar);

  const scarfBib = new THREE.Mesh(new THREE.ConeGeometry(0.135, 0.18, 4), scarfMat);
  scarfBib.position.set(0.015, 0.645, 0.145);
  scarfBib.rotation.set(0.28, Math.PI / 4, Math.PI);
  body.add(scarfBib);

  const scarfTailA = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.28, 0.02), scarfMat);
  scarfTailA.position.set(-0.16, 0.68, -0.15);
  scarfTailA.rotation.set(0.72, 0.25, 0.42);
  const scarfTailB = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.22, 0.018), scarfMat);
  scarfTailB.position.set(-0.19, 0.73, -0.12);
  scarfTailB.rotation.set(0.58, 0.42, 0.74);
  body.add(scarfTailA, scarfTailB);

  // 4. ENERGY-VEINED ARMS & GLOWING / TACTICAL HANDS
  const buildArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.292, 0.61, 0);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.098, 12, 12), armMat);
    arm.add(shoulderCap);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.078, 0.24, 12), armMat);
    upperArm.position.y = -0.12;
    upperArm.castShadow = true;
    arm.add(upperArm);

    // Signature Upper Arm Band on Left Arm (matches reference!)
    if (side === -1) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.085, 0.044, 14), armBandMat);
      band.position.y = -0.12;
      arm.add(band);
    }

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.068, 0.22, 12), armMat);
    forearm.position.y = -0.33;
    forearm.castShadow = true;
    arm.add(forearm);

    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.046, 0.075, 10), leatherMat);
    wrist.position.y = -0.455;
    arm.add(wrist);

    const hand = new THREE.Group();
    hand.position.set(0, -0.525, 0.01);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.084, 0.04), handMat);
    hand.add(palm);

    for (let f = 0; f < 4; f++) {
      const fx = (f - 1.5) * 0.017;
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.046, 4, 6), handMat);
      finger.position.set(fx, -0.058, 0.005);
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

  // 5. BLACK BUNNY WARRIOR MASK HEAD, GLOWING EYES & TALL UPRIGHT RABBIT EARS
  const head = new THREE.Group();
  head.position.set(0, 0.79, 0);
  body.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 18), maskMat);
  skull.position.y = 0.115;
  skull.scale.set(0.92, 1.06, 0.96);
  skull.castShadow = true;
  head.add(skull);

  // Rabbit Cheek Whisker Tuft Plates & Snout Sculpt
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), maskMat);
  snout.position.set(0, 0.068, 0.132);
  snout.scale.set(1.18, 0.8, 0.85);
  head.add(snout);

  for (const s of [-1, 1] as const) {
    const cheekTuft = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.095, 5), maskMat);
    cheekTuft.position.set(s * 0.115, 0.065, 0.095);
    cheekTuft.rotation.set(0.12, 0, s * -1.22);
    head.add(cheekTuft);

    // Fierce Slanted Glowing Bunny Eyes
    const eyeSocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.048, 0.028, 0.016),
      eyeMat,
    );
    eyeSocket.position.set(s * 0.056, 0.125, 0.142);
    eyeSocket.rotation.set(-0.08, s * 0.24, s * -0.22);
    head.add(eyeSocket);
  }

  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.016, 0.02, 3),
    new THREE.MeshStandardMaterial({ color: 0x2e323d, roughness: 0.4 }),
  );
  nose.position.set(0, 0.082, 0.184);
  nose.rotation.x = Math.PI * 0.5;
  head.add(nose);

  // Tall Sculpted Rabbit Ears with Glowing Inner Blades
  const buildBunnyEar = (side: -1 | 1): THREE.Group => {
    const ear = new THREE.Group();
    ear.position.set(side * 0.068, 0.245, -0.01);
    ear.rotation.z = side * -0.18;
    ear.rotation.x = -0.06;

    const outer = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.24, 6, 10), maskMat);
    outer.position.y = 0.14;
    outer.scale.set(0.92, 1.0, 0.56);
    ear.add(outer);

    const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.19, 6, 8), earInnerMat);
    inner.position.set(0, 0.135, 0.014);
    inner.scale.set(0.9, 1.0, 0.35);
    ear.add(inner);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.08, 8), maskMat);
    tip.position.y = 0.295;
    tip.scale.set(0.95, 1, 0.56);
    ear.add(tip);

    return ear;
  };
  const earL = buildBunnyEar(-1);
  const earR = buildBunnyEar(1);
  head.add(earL, earR);

  // Back Bling Mount
  const backblingMount = new THREE.Group();
  backblingMount.position.set(0, 0.47, -0.195);
  body.add(backblingMount);

  // Cyber-Bunny Energy Glider Wings
  const gliderMesh = new THREE.Group();
  gliderMesh.position.set(0, 2.38, -0.1);
  gliderMesh.visible = false;
  const gliderWings: THREE.Group[] = [];
  for (const side of [-1, 1] as const) {
    const wg = new THREE.Group();
    const wingBlade = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.045, 0.34),
      torsoDarkMat,
    );
    wingBlade.position.set(side * 0.54, 0, -0.05);
    wingBlade.rotation.z = side * -0.14;
    const wingEdge = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.025, 0.08),
      beltGlowMat,
    );
    wingEdge.position.set(side * 0.54, 0, 0.12);
    wingEdge.rotation.z = side * -0.14;
    wg.add(wingBlade, wingEdge);
    gliderMesh.add(wg);
    gliderWings.push(wg);
  }
  group.add(gliderMesh);

  const white444Refs: White444RigRefs = {
    variant,
    earL,
    earR,
    earInnerMat,
    eyeMat,
    scarfMat,
    scarfTailA,
    scarfTailB,
    absMat,
    armMat,
    armBandMat,
    beltGlowMat,
    ribbonMat,
    ribbonL: sideRibbons[0],
    ribbonR: sideRibbons[1],
    shinMat,
    handMat,
    auraRing,
    auraMat,
    gliderWings,
    absTextures: tex.absTextures,
    armTextures: tex.armTextures,
    checkeredScarfTex: tex.checkeredScarfTex,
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
    scarfL: scarfTailA,
    scarfR: scarfTailB,
    prevSpeed: 0,
    prevGrounded: true,
    landSquash: 0,
    capeAngle: 0,
    hairAngle: 0,
    defaultExpression: 'focused',
    blinkSeed: 0,
    isWhite444: true,
    white444Refs,
  };

  applyWhite444Variant(rig, variant);
  return rig;
}

export function animateWhite444Rig(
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
  const refs = rig.white444Refs;
  if (!refs) return;

  rig.gliderMesh.visible = Boolean(state.gliding);
  const stance = state.stance ?? 'stand';
  const recoil = state.recoilKick ?? 0;
  const anim = state.studioAnim;

  const isRun =
    anim === 'run' || anim === 'sprint' || anim === 'legend_run' || state.speed >= 7.5;
  const isWalk =
    anim === 'walk' || anim === 'street_walk' || (state.speed > 0.6 && state.speed < 7.5);
  const hasWeapon = !state.gliding && rig.weaponMount.children.length > 1;

  // Aura ring subtle pulse
  refs.auraRing.rotation.z = time * (isRun ? 2.2 : 0.75);
  refs.auraMat.opacity = state.inMatch ? 0.28 : 0.44 + Math.sin(time * 3.0) * 0.1;

  // Bunny Ear Spring Sway
  const speedBias = Math.min(0.45, state.speed * 0.032);
  refs.earL.rotation.x = -0.06 - speedBias + Math.sin(time * (isRun ? 11 : 2.6)) * (isRun ? 0.09 : 0.025);
  refs.earR.rotation.x = -0.06 - speedBias + Math.cos(time * (isRun ? 11 : 2.6)) * (isRun ? 0.09 : 0.025);

  // Scarf & Cargo Ribbon Flutter
  const wind = isRun ? 0.42 : isWalk ? 0.18 : 0.05;
  const flutter = Math.sin(time * (isRun ? 10 : 3.2)) * (isRun ? 0.09 : 0.03);
  refs.scarfTailA.rotation.x = 0.72 + wind + flutter;
  refs.scarfTailB.rotation.x = 0.58 + wind - flutter * 0.85;
  refs.ribbonL.rotation.z = 0.1 + wind * 0.25 + flutter * 0.5;
  refs.ribbonR.rotation.z = -0.1 - wind * 0.25 - flutter * 0.5;

  // Stance & Locomotion
  if (state.gliding) {
    rig.body.position.y = 1.02 + Math.sin(time * 4) * 0.04;
    rig.body.rotation.x = 0.28;
    rig.head.rotation.set(-0.22, 0, 0);
    rig.leftArm.rotation.set(-2.45, 0, -0.32);
    rig.rightArm.rotation.set(-2.45, 0, 0.32);
    rig.leftLeg.rotation.set(0.18, 0, -0.08);
    rig.rightLeg.rotation.set(-0.14, 0, 0.08);
    const gf = Math.sin(time * 4.5) * 0.14;
    refs.gliderWings[0].rotation.z = gf;
    refs.gliderWings[1].rotation.z = -gf;
  } else if (stance === 'swim') {
    const cycle = time * 6.5;
    rig.body.position.y = 0.68 + Math.sin(time * 3.5) * 0.04;
    rig.body.rotation.x = 1.05;
    rig.head.rotation.set(-0.75, 0, 0);
    rig.leftArm.rotation.set(-1.3 + Math.sin(cycle) * 0.65, 0, -0.25);
    rig.rightArm.rotation.set(-1.3 - Math.sin(cycle) * 0.65, 0, 0.25);
    rig.leftLeg.rotation.set(Math.sin(cycle * 1.3) * 0.45, 0, 0);
    rig.rightLeg.rotation.set(-Math.sin(cycle * 1.3) * 0.45, 0, 0);
  } else if (stance === 'prone') {
    rig.body.position.y = 0.34;
    rig.body.rotation.x = 1.32;
    rig.head.rotation.set(-0.92, 0, 0);
    rig.leftArm.rotation.set(-1.1, 0.2, -0.3);
    rig.rightArm.rotation.set(-1.1, -0.2, 0.3);
    rig.leftLeg.rotation.set(0.08, 0, -0.06);
    rig.rightLeg.rotation.set(-0.08, 0, 0.06);
  } else if (stance === 'slide') {
    rig.body.position.y = 0.56;
    rig.body.rotation.x = -0.34;
    rig.head.rotation.set(0.24, 0, 0);
    rig.leftArm.rotation.set(0.38, 0, -0.28);
    rig.rightArm.rotation.set(-0.95, -0.15, 0.2);
    rig.leftLeg.rotation.set(-1.15, 0, -0.1);
    rig.rightLeg.rotation.set(0.45, 0, 0.1);
  } else if (stance === 'crouch') {
    const cycle = time * 5.8;
    const step = state.speed > 0.4 ? Math.sin(cycle) * 0.35 : 0;
    rig.body.position.y = 0.72 + Math.abs(step) * 0.02;
    rig.body.rotation.x = 0.18;
    rig.head.rotation.set(-0.1, 0, 0);
    rig.leftArm.rotation.set(0.18 - step * 0.4, 0.15, -0.12);
    rig.rightArm.rotation.set(-0.45 + step * 0.4, -0.15, 0.12);
    rig.leftLeg.rotation.set(-0.45 + step, 0, -0.06);
    rig.rightLeg.rotation.set(-0.35 - step, 0, 0.06);
  } else if (state.emote) {
    const beat = time * 6.5;
    rig.body.position.y = 1.02 + Math.abs(Math.sin(beat)) * 0.06;
    rig.body.rotation.x = 0.04;
    rig.head.rotation.set(Math.sin(beat * 0.5) * 0.08, Math.sin(time * 2.2) * 0.16, 0);
    rig.leftArm.rotation.set(-0.85 + Math.sin(beat) * 0.45, 0.25, -0.35);
    rig.rightArm.rotation.set(-1.15 - Math.cos(beat) * 0.45, -0.25, 0.35);
    rig.leftLeg.rotation.set(Math.sin(beat) * 0.22, 0, -0.08);
    rig.rightLeg.rotation.set(-Math.sin(beat) * 0.22, 0, 0.08);
  } else if (isRun) {
    const cycle = time * 11.5;
    rig.body.position.y = 1.02 + Math.abs(Math.sin(cycle)) * 0.06;
    rig.body.rotation.x = 0.14;
    rig.head.rotation.set(-0.08, 0, 0);
    rig.leftArm.rotation.set(-Math.sin(cycle) * 0.72, 0, -0.14);
    rig.rightArm.rotation.set(Math.sin(cycle) * 0.72, 0, 0.14);
    rig.leftLeg.rotation.set(Math.sin(cycle) * 0.82, 0, 0);
    rig.rightLeg.rotation.set(-Math.sin(cycle) * 0.82, 0, 0);
  } else if (isWalk) {
    const cycle = time * 6.8;
    rig.body.position.y = 1.02 + Math.abs(Math.sin(cycle)) * 0.026;
    rig.body.rotation.x = 0.05;
    rig.head.rotation.set(0, Math.sin(time * 1.4) * 0.06, 0);
    rig.leftArm.rotation.set(-Math.sin(cycle) * 0.32, 0, -0.1);
    rig.rightArm.rotation.set(Math.sin(cycle) * 0.32, 0, 0.1);
    rig.leftLeg.rotation.set(Math.sin(cycle) * 0.44, 0, 0);
    rig.rightLeg.rotation.set(-Math.sin(cycle) * 0.44, 0, 0);
  } else {
    // Sharp White444 Bunny Warrior Combat Idle Stance
    rig.body.position.y = 1.02 + Math.sin(time * 2.1) * 0.015;
    rig.body.rotation.x = 0.01;
    rig.head.rotation.set(Math.sin(time * 1.0) * 0.025, Math.sin(time * 0.75) * 0.08, 0);
    rig.leftArm.rotation.set(0.08, 0.06, -0.14);
    rig.rightArm.rotation.set(-0.14, -0.06, 0.14);
    rig.leftLeg.rotation.set(0.05, 0, -0.05);
    rig.rightLeg.rotation.set(-0.05, 0, 0.05);
  }

  if (hasWeapon && !state.gliding && stance !== 'swim') {
    rig.rightArm.rotation.set(
      -1.32 + (state.aimPitch ?? 0) * 0.7 - recoil * 0.28,
      -0.08,
      0.08,
    );
  }
}
