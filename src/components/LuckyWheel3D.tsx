import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { yosAudio } from '../game/audio';
import {
  RARITY_META,
  type LuckCategoryId,
  type LuckRewardView,
  type LuckWheelView,
} from '../game/luckyRoyaleApi';
import { detectSoftwareWebGL, scheduleAfterDraw } from '../game/threeUtils';
import type { Language } from '../game/types';

export interface SpinCommand {
  nonce: number;
  targetSectorIndex: number;
  durationMs: number;
  fastSkip?: boolean;
}

interface LuckyWheel3DProps {
  rewards: LuckRewardView[];
  accentColor: string;
  secondaryColor: string;
  lang: Language;
  spinCommand: SpinCommand | null;
  wheelCategory?: LuckCategoryId;
  themeStyle?: LuckWheelView['themeStyle'];
  lowFx?: boolean;
  onSpinComplete?: (sectorIndex: number) => void;
  onWheelClick?: () => void;
}

const SLOT_GLYPHS: Record<LuckRewardView['slot'], string> = {
  skin: '♛',
  emote: '✦',
  glider: '◈',
  pickaxe: '⚔',
  backbling: '❖',
  wrap: '◆',
  bundle: '★',
  token: '⬢',
  evo_mat: '▲',
  ticket: '▣',
  coins: '●',
  magic_cube: '🧊',
  cube_fragment: '💎',
};

function shortLabel(text: string, maxLen = 14): string {
  const clean = text.trim();
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 1)}…` : clean;
}

function resolveCategory(
  wheelCategory?: LuckCategoryId,
  themeStyle?: LuckWheelView['themeStyle'],
): LuckCategoryId {
  if (wheelCategory) return wheelCategory;
  switch (themeStyle) {
    case 'cyan_evo':
      return 'evo_vault';
    case 'obsidian_gold':
      return 'gold_royale';
    case 'crimson_mythic':
      return 'mythic_royale';
    case 'violet_time':
      return 'legendary_wheel';
    case 'royal_partner':
      return 'partner_rewards';
    case 'green_lightning':
    default:
      return 'emote_collection';
  }
}

function buildExtrudedPolygonRing(
  sides: number,
  outerR: number,
  innerR: number,
  depth: number,
  phase = 0,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < sides; i++) {
    const a = phase + (i / sides) * Math.PI * 2;
    const x = Math.cos(a) * outerR;
    const y = Math.sin(a) * outerR;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const hole = new THREE.Path();
  for (let i = 0; i < sides; i++) {
    const a = phase + (i / sides) * Math.PI * 2;
    const x = Math.cos(a) * innerR;
    const y = Math.sin(a) * innerR;
    if (i === 0) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function buildDiamondShape(w: number, h: number, depth: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, h);
  s.lineTo(w, 0);
  s.lineTo(0, -h);
  s.lineTo(-w, 0);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function buildCurvedBladeShape(len: number, width: number, depth: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -width * 0.45);
  s.quadraticCurveTo(len * 0.55, -width * 0.2, len, width * 0.72);
  s.quadraticCurveTo(len * 0.58, width * 0.45, 0, width * 0.45);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.018,
    bevelSegments: 2,
  });
  return geo;
}

function buildWheelFaceTexture(
  rewards: LuckRewardView[],
  lang: Language,
  accentHex: string,
  secondaryHex: string,
  category: LuckCategoryId,
): THREE.CanvasTexture {
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.488;
  const innerCoreR = outerR * 0.62;
  const trackMidR = outerR * 0.815;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  // Outer obsidian arena disk
  ctx.fillStyle = '#050b07';
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fill();

  // Category-tinted ring track glow
  const trackGrad = ctx.createRadialGradient(cx, cy, innerCoreR, cx, cy, outerR);
  trackGrad.addColorStop(0, '#07110c');
  trackGrad.addColorStop(0.5, '#0b1912');
  trackGrad.addColorStop(0.88, `${accentHex}38`);
  trackGrad.addColorStop(1, '#050b07');
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.arc(cx, cy, innerCoreR, 0, Math.PI * 2, true);
  ctx.fillStyle = trackGrad;
  ctx.fill();

  const count = Math.max(1, rewards.length);
  const segAngle = (Math.PI * 2) / count;

  // Pick up to 4 grand prizes for the iconic bold 4-quadrant core
  const grandPool = [
    ...rewards.filter((r) => r.isGrandPrize),
    ...rewards.filter(
      (r) => !r.isGrandPrize && (r.rarity === 'ultra_mythic' || r.rarity === 'mythic' || r.rarity === 'evo' || r.rarity === 'legendary'),
    ),
    ...rewards.filter((r) => !r.isGrandPrize),
  ];
  const uniqueQuads: LuckRewardView[] = [];
  for (const r of grandPool) {
    if (uniqueQuads.length >= 4) break;
    if (!uniqueQuads.some((x) => x.id === r.id)) uniqueQuads.push(r);
  }
  while (uniqueQuads.length < 4 && rewards.length > 0) {
    uniqueQuads.push(rewards[uniqueQuads.length % rewards.length]);
  }

  // 1. INNER 4-QUADRANT SPLIT GRAND CORE (Matches reference image!)
  const quadThemes: Array<[string, string, string]> = [
    ['#d9f99d', '#84cc16', '#facc15'], // Top: Acid Lime / Yellow
    ['#a855f7', '#581c87', '#e879f9'], // Right: Electric Magenta Purple
    ['#bef264', '#4d7c0f', '#facc15'], // Bottom: Radiant Lime-Gold
    ['#1e293b', '#052e16', accentHex || '#22c55e'], // Left: Dark Neon Emerald
  ];
  if (category === 'mythic_royale') {
    quadThemes[0] = ['#fca5a5', '#dc2626', '#facc15'];
    quadThemes[2] = ['#fb7185', '#9f1239', '#fde047'];
  } else if (category === 'gold_royale') {
    quadThemes[0] = ['#fef08a', '#ca8a04', '#ffffff'];
    quadThemes[1] = ['#f59e0b', '#78350f', '#fef08a'];
    quadThemes[2] = ['#fde047', '#a16207', '#ffffff'];
  } else if (category === 'evo_vault') {
    quadThemes[0] = ['#67e8f9', '#0891b2', '#bef264'];
    quadThemes[1] = ['#818cf8', '#312e81', '#22d3ee'];
  } else if (category === 'diamond_royale') {
    quadThemes[0] = ['#bae6fd', '#0284c7', '#7dd3fc'];
    quadThemes[1] = ['#93c5fd', '#1e3a8a', '#38bdf8'];
    quadThemes[2] = ['#67e8f9', '#0369a1', '#e0f2fe'];
    quadThemes[3] = ['#0c4a6e', '#082f49', '#38bdf8'];
  } else if (category === 'legendary_wheel') {
    quadThemes[0] = ['#e9d5ff', '#7c3aed', '#facc15'];
    quadThemes[2] = ['#fde68a', '#b45309', '#c084fc'];
  }

  for (let q = 0; q < 4; q++) {
    const qStart = -Math.PI * 0.75 + q * (Math.PI / 2);
    const qEnd = qStart + Math.PI / 2;
    const qMid = qStart + Math.PI / 4;
    const [cInner, cOuter, cRim] = quadThemes[q];

    const qGrad = ctx.createRadialGradient(
      cx + Math.cos(qMid) * 40,
      cy + Math.sin(qMid) * 40,
      20,
      cx,
      cy,
      innerCoreR,
    );
    qGrad.addColorStop(0, cInner);
    qGrad.addColorStop(0.68, cOuter);
    qGrad.addColorStop(1, '#09110d');

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, innerCoreR - 6, qStart, qEnd);
    ctx.closePath();
    ctx.fillStyle = qGrad;
    ctx.fill();

    // Subtle diagonal glow beam inside each quadrant
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = `${cRim}88`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, innerCoreR - 20, qStart + 0.08, qEnd - 0.08);
    ctx.stroke();

    // Quadrant grand reward icon & Max: 1 label
    const qReward = uniqueQuads[q];
    if (qReward) {
      const ix = cx + Math.cos(qMid) * (innerCoreR * 0.56);
      const iy = cy + Math.sin(qMid) * (innerCoreR * 0.56);

      ctx.save();
      ctx.translate(ix, iy);
      // Keep icons upright-ish for clear silhouette reading
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = cRim;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = cRim;
      ctx.shadowBlur = 14;
      ctx.font = 'bold 58px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(SLOT_GLYPHS[qReward.slot] || '♛', 0, -2);
      ctx.shadowBlur = 0;

      // Max: 1 pill right beneath icon (matches reference image)
      ctx.fillStyle = 'rgba(0,0,0,0.82)';
      ctx.beginPath();
      ctx.roundRect(-48, 38, 96, 26, 8);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = secondaryHex || '#facc15';
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = '900 18px sans-serif';
      ctx.fillText(qReward.amount > 1 ? `×${qReward.amount}` : 'Max: 1', 0, 52);
      ctx.restore();
    }
    ctx.restore();
  }

  // Thick diagonal X dividers splitting the 4 core quadrants
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 4; i++) {
    const a = -Math.PI * 0.75 + i * (Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * innerCoreR, Math.sin(a) * innerCoreR);
    ctx.strokeStyle = '#050b07';
    ctx.lineWidth = 18;
    ctx.stroke();
    ctx.strokeStyle = `${accentHex}bb`;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();

  // Sharp lime-black inner core ring separator
  ctx.beginPath();
  ctx.arc(cx, cy, innerCoreR, 0, Math.PI * 2);
  ctx.lineWidth = 16;
  ctx.strokeStyle = '#040906';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, innerCoreR, 0, Math.PI * 2);
  ctx.lineWidth = 6;
  ctx.strokeStyle = accentHex || '#84cc16';
  ctx.stroke();

  // 2. OUTER RING OF CIRCULAR PRIZE NODES (Exact server slice alignment!)
  const nodeR = Math.min(72, Math.max(46, (Math.PI * trackMidR) / count - 8));
  rewards.forEach((rw, i) => {
    const startA = -Math.PI / 2 + i * segAngle;
    const endA = startA + segAngle;
    const midA = startA + segAngle / 2;
    const rMeta = RARITY_META[rw.rarity] || RARITY_META.common;
    const isGrand = Boolean(
      rw.isGrandPrize || rw.rarity === 'ultra_mythic' || rw.rarity === 'mythic' || rw.rarity === 'evo',
    );

    // Subtle wedge highlight behind node
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, outerR - 6, startA + 0.01, endA - 0.01);
    ctx.arc(cx, cy, innerCoreR + 6, endA - 0.01, startA + 0.01, true);
    ctx.closePath();
    ctx.fillStyle = isGrand ? 'rgba(168,85,247,0.42)' : 'rgba(132,204,22,0.14)';
    ctx.fill();
    ctx.restore();

    // Fine slice divider spoke in outer ring only
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(startA) * (innerCoreR + 4), cy + Math.sin(startA) * (innerCoreR + 4));
    ctx.lineTo(cx + Math.cos(startA) * (outerR - 6), cy + Math.sin(startA) * (outerR - 6));
    ctx.strokeStyle = `${accentHex}77`;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Circular Prize Socket Node at exact slice center `midA`
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(midA + Math.PI / 2);

    const ny = -trackMidR;
    // Glowing outer aura behind node
    const aura = ctx.createRadialGradient(0, ny, nodeR * 0.2, 0, ny, nodeR * 1.2);
    aura.addColorStop(0, isGrand ? `${rMeta.color}bb` : `${accentHex}88`);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, ny, nodeR * 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Metallic circular socket bezel
    ctx.beginPath();
    ctx.arc(0, ny, nodeR, 0, Math.PI * 2);
    ctx.fillStyle = isGrand ? '#240b36' : '#08170e';
    ctx.fill();
    ctx.lineWidth = isGrand ? 7 : 5;
    ctx.strokeStyle = isGrand ? rMeta.color : '#a3e635';
    ctx.stroke();

    // Inner bright ring line
    ctx.beginPath();
    ctx.arc(0, ny, nodeR - 8, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.stroke();

    // Crisp glyph icon (styled like the hourglass/weapon node inside reference sockets)
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = isGrand ? rMeta.color : accentHex;
    ctx.shadowBlur = 10;
    ctx.font = `bold ${Math.round(nodeR * 0.88)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(SLOT_GLYPHS[rw.slot] || '⬢', 0, ny - 2);
    ctx.shadowBlur = 0;

    // Reference bottom tag (`x2`, `x20`, `Max: 1`)
    const badgeText =
      rw.rewardType === 'magic_cube'
        ? 'CUBE ×1'
        : rw.amount > 1 ||
            rw.rewardType === 'token' ||
            rw.rewardType === 'evo_material' ||
            rw.rewardType === 'ticket' ||
            rw.rewardType === 'cube_fragment'
          ? `x${rw.amount}`
          : isGrand
            ? 'Max: 1'
            : shortLabel(rw.name[lang] || rw.name.en, 8);
    ctx.fillStyle = 'rgba(0,0,0,0.88)';
    ctx.beginPath();
    ctx.roundRect(-nodeR * 0.72, ny + nodeR * 0.44, nodeR * 1.44, 28, 7);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle =
      rw.rewardType === 'magic_cube' || rw.rewardType === 'cube_fragment'
        ? '#38bdf8'
        : isGrand
          ? rMeta.color
          : '#84cc16';
    ctx.stroke();

    ctx.fillStyle =
      rw.rewardType === 'magic_cube' || rw.rewardType === 'cube_fragment'
        ? '#bae6fd'
        : isGrand
          ? '#fde047'
          : '#ecfccb';
    ctx.font = `900 ${badgeText.length > 5 ? 16 : 21}px monospace`;
    ctx.fillText(badgeText, 0, ny + nodeR * 0.44 + 14.5);

    ctx.restore();
  });

  // Outer perimeter razor double border
  ctx.beginPath();
  ctx.arc(cx, cy, outerR - 4, 0, Math.PI * 2);
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#060c08';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, outerR - 10, 0, Math.PI * 2);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#a3e635';
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface VariantAnimRefs {
  category: LuckCategoryId;
  spinRings: Array<{ obj: THREE.Object3D; speed: number; axis: 'z' | 'y' | 'x' }>;
  pulseMats: THREE.MeshStandardMaterial[];
  eqBars: THREE.Mesh[];
  coreSpinObj?: THREE.Object3D;
  floatShards: Array<{ obj: THREE.Object3D; phase: number; baseY: number; baseX: number }>;
  rimColorMat?: THREE.MeshStandardMaterial;
}

function disposeObjectTree(root: THREE.Object3D) {
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.geometry && !seenGeo.has(mesh.geometry)) {
      seenGeo.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    const mats = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : [];
    for (const m of mats) {
      if (!seenMat.has(m)) {
        seenMat.add(m);
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) std.map.dispose();
        m.dispose();
      }
    }
  });
}

function buildWheelVariantParts(
  category: LuckCategoryId,
  accentHex: string,
  secondaryHex: string,
  lowFx: boolean,
): {
  staticGroup: THREE.Group;
  hubGroup: THREE.Group;
  pointerGroup: THREE.Group;
  anim: VariantAnimRefs;
} {
  const staticGroup = new THREE.Group();
  const hubGroup = new THREE.Group();
  const pointerGroup = new THREE.Group();

  const accentColor = new THREE.Color(accentHex || '#22c55e');
  const secColor = new THREE.Color(secondaryHex || '#facc15');

  const anim: VariantAnimRefs = {
    category,
    spinRings: [],
    pulseMats: [],
    eqBars: [],
    floatShards: [],
  };

  // Shared per-variant PBR materials (disposed on rebuild)
  const darkMetal = new THREE.MeshStandardMaterial({
    color: category === 'weapon_royale' ? 0x20252a : category === 'gold_royale' ? 0x16120a : 0x101815,
    metalness: 0.88,
    roughness: category === 'weapon_royale' ? 0.34 : 0.22,
  });

  const secMetal = new THREE.MeshStandardMaterial({
    color: secColor,
    metalness: 0.94,
    roughness: 0.17,
  });

  const neonMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.45,
    metalness: 0.25,
    roughness: 0.18,
  });
  anim.pulseMats.push(neonMat);
  anim.rimColorMat = neonMat;

  const haloMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.65,
    transparent: true,
    opacity: 0.78,
    roughness: 0.2,
    metalness: 0.3,
  });
  anim.pulseMats.push(haloMat);

  const coreCrystalMat = new THREE.MeshPhysicalMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.05,
    roughness: 0.08,
    metalness: 0.25,
    clearcoat: 1.0,
    reflectivity: 0.95,
  });

  // Inner metallic rim lock ring (keeps face clean on all wheels)
  const innerLock = new THREE.Mesh(new THREE.TorusGeometry(2.51, 0.042, 12, 72), secMetal);
  innerLock.position.z = 0.16;
  staticGroup.add(innerLock);

  // Solid back drum
  const backing = new THREE.Mesh(
    new THREE.CylinderGeometry(2.64, 2.64, 0.34, category === 'evo_vault' ? 8 : 48),
    darkMetal,
  );
  backing.rotation.x = Math.PI / 2;
  backing.position.z = -0.15;
  staticGroup.add(backing);

  // Helper to attach default pin at top pointer pivot
  const addPointerPin = (r = 0.11, colorMat: THREE.Material = darkMetal) => {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.16, 16), colorMat);
    pin.rotation.x = Math.PI / 2;
    pin.position.set(0, 0.02, 0.06);
    pointerGroup.add(pin);
  };

  // ==========================================================
  // BUILD UNIQUE 3D SILHOUETTE PER CATEGORY
  // ==========================================================
  if (category === 'evo_vault') {
    // 1. CYBER OCTAGONAL REACTOR WHEEL
    const octFrame = new THREE.Mesh(
      buildExtrudedPolygonRing(8, 2.94, 2.52, 0.26, Math.PI / 8),
      darkMetal,
    );
    octFrame.position.z = 0.02;
    staticGroup.add(octFrame);

    const octNeon = new THREE.Mesh(
      buildExtrudedPolygonRing(8, 2.99, 2.9, 0.06, Math.PI / 8),
      neonMat,
    );
    octNeon.position.z = 0.08;
    staticGroup.add(octNeon);

    // 8 beveled reactor clamp plates at each octagon vertex
    const clampGeo = new THREE.BoxGeometry(0.42, 0.22, 0.28);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const clamp = new THREE.Mesh(clampGeo, i % 2 === 0 ? secMetal : darkMetal);
      clamp.position.set(Math.cos(a) * 2.95, Math.sin(a) * 2.95, 0.05);
      clamp.rotation.z = a + Math.PI / 2;
      staticGroup.add(clamp);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.06), neonMat);
      strip.position.set(Math.cos(a) * 2.74, Math.sin(a) * 2.74, 0.19);
      strip.rotation.z = a + Math.PI / 2;
      staticGroup.add(strip);
    }

    // Twin counter-rotating holographic reactor rings
    const hexRing1 = new THREE.Mesh(
      buildExtrudedPolygonRing(6, 3.24, 3.16, 0.03),
      haloMat,
    );
    hexRing1.position.z = -0.3;
    staticGroup.add(hexRing1);
    anim.spinRings.push({ obj: hexRing1, speed: 0.45, axis: 'z' });

    const hexRing2 = new THREE.Mesh(new THREE.TorusGeometry(3.12, 0.025, 10, 6), haloMat);
    hexRing2.position.z = -0.45;
    staticGroup.add(hexRing2);
    anim.spinRings.push({ obj: hexRing2, speed: -0.65, axis: 'z' });

    // Hexagonal Reactor Core Hub
    const baseHex = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.18, 6), darkMetal);
    baseHex.rotation.x = Math.PI / 2;
    hubGroup.add(baseHex);

    const hexRim = new THREE.Mesh(buildExtrudedPolygonRing(6, 0.66, 0.54, 0.08), secMetal);
    hexRim.position.z = 0.08;
    hubGroup.add(hexRim);

    const corePrism = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 6), coreCrystalMat);
    corePrism.rotation.x = Math.PI / 2;
    corePrism.position.z = 0.11;
    hubGroup.add(corePrism);
    anim.coreSpinObj = corePrism;

    // Double-Chevron Laser Blade Pointer
    const pShape = new THREE.Shape();
    pShape.moveTo(0, -0.64);
    pShape.lineTo(0.26, 0.04);
    pShape.lineTo(0.14, 0.12);
    pShape.lineTo(0.26, 0.24);
    pShape.lineTo(0, 0.34);
    pShape.lineTo(-0.26, 0.24);
    pShape.lineTo(-0.14, 0.12);
    pShape.lineTo(-0.26, 0.04);
    pShape.closePath();
    const pGeo = new THREE.ExtrudeGeometry(pShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    pGeo.center();
    const pMesh = new THREE.Mesh(pGeo, neonMat);
    pMesh.position.y = -0.14;
    pointerGroup.add(pMesh);
    addPointerPin(0.12, secMetal);
  } else if (category === 'weapon_royale') {
    // 2. TACTICAL ARMORED GEAR & CROSSHAIR WHEEL
    const mainBezel = new THREE.Mesh(new THREE.TorusGeometry(2.68, 0.19, 14, 64), darkMetal);
    staticGroup.add(mainBezel);

    const outerRail = new THREE.Mesh(new THREE.TorusGeometry(2.86, 0.036, 10, 64), neonMat);
    outerRail.position.z = 0.08;
    staticGroup.add(outerRail);

    // 16 heavy mechanical gear teeth around outer perimeter
    const toothGeo = new THREE.BoxGeometry(0.32, 0.24, 0.22);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const tooth = new THREE.Mesh(toothGeo, i % 4 === 0 ? secMetal : darkMetal);
      tooth.position.set(Math.cos(a) * 2.94, Math.sin(a) * 2.94, 0);
      tooth.rotation.z = a + Math.PI / 2;
      staticGroup.add(tooth);
    }

    // 4 cardinal tactical sight brackets (N/E/S/W)
    const bracketGeo = new THREE.BoxGeometry(0.56, 0.16, 0.34);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const br = new THREE.Mesh(bracketGeo, secMetal);
      br.position.set(Math.cos(a) * 2.74, Math.sin(a) * 2.74, 0.06);
      br.rotation.z = a + Math.PI / 2;
      staticGroup.add(br);
    }

    // Segmented dashed reticle halo behind wheel
    const reticleGroup = new THREE.Group();
    reticleGroup.position.z = -0.32;
    for (let i = 0; i < 4; i++) {
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(3.2, 0.032, 8, 24, Math.PI * 0.32),
        haloMat,
      );
      arc.rotation.z = (i / 4) * Math.PI * 2 + 0.22;
      reticleGroup.add(arc);
    }
    staticGroup.add(reticleGroup);
    anim.spinRings.push({ obj: reticleGroup, speed: 0.28, axis: 'z' });

    // Crosshair Breech Hub
    const hubDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.72, 0.18, 24), darkMetal);
    hubDisk.rotation.x = Math.PI / 2;
    hubGroup.add(hubDisk);

    const crossBarGeo = new THREE.BoxGeometry(1.18, 0.08, 0.08);
    const bar1 = new THREE.Mesh(crossBarGeo, secMetal);
    bar1.position.z = 0.13;
    hubGroup.add(bar1);
    const bar2 = new THREE.Mesh(crossBarGeo, secMetal);
    bar2.rotation.z = Math.PI / 2;
    bar2.position.z = 0.13;
    hubGroup.add(bar2);

    const laserDot = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 16), coreCrystalMat);
    laserDot.scale.set(1, 1, 0.55);
    laserDot.position.z = 0.14;
    hubGroup.add(laserDot);
    anim.coreSpinObj = hubGroup;

    // Armored Red-Dot Sight-Post Pointer
    const sShape = new THREE.Shape();
    sShape.moveTo(0, -0.58);
    sShape.lineTo(0.22, -0.05);
    sShape.lineTo(0.3, 0.18);
    sShape.lineTo(0.12, 0.3);
    sShape.lineTo(-0.12, 0.3);
    sShape.lineTo(-0.3, 0.18);
    sShape.lineTo(-0.22, -0.05);
    sShape.closePath();
    const sGeo = new THREE.ExtrudeGeometry(sShape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    sGeo.center();
    const sMesh = new THREE.Mesh(sGeo, secMetal);
    sMesh.position.y = -0.14;
    pointerGroup.add(sMesh);
    const sightGem = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 12), neonMat);
    sightGem.position.set(0, -0.28, 0.09);
    pointerGroup.add(sightGem);
    addPointerPin(0.11, darkMetal);
  } else if (category === 'costume_collection' || category === 'diamond_royale') {
    // 3. COUTURE DIAMOND LOTUS / DIAMOND ROYALE CHANDELIER WHEEL
    const satinOuter = new THREE.Mesh(new THREE.TorusGeometry(2.68, 0.13, 18, 72), secMetal);
    staticGroup.add(satinOuter);

    const silkRing = new THREE.Mesh(new THREE.TorusGeometry(2.84, 0.036, 12, 72), neonMat);
    silkRing.position.z = 0.05;
    staticGroup.add(silkRing);

    // 12 beveled diamond/petal couture crests around the rim
    const petalGeo = buildDiamondShape(0.22, 0.36, 0.09);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const petal = new THREE.Mesh(petalGeo, i % 2 === 0 ? neonMat : secMetal);
      petal.position.set(Math.cos(a) * 2.94, Math.sin(a) * 2.94, i % 2 === 0 ? 0.04 : -0.02);
      petal.rotation.z = a - Math.PI / 2;
      staticGroup.add(petal);
    }

    // Orbiting diamond-beaded halo wire
    const gemHalo = new THREE.Group();
    gemHalo.position.z = -0.28;
    const wire = new THREE.Mesh(new THREE.TorusGeometry(3.26, 0.018, 8, 72), haloMat);
    gemHalo.add(wire);
    const miniGemGeo = new THREE.OctahedronGeometry(0.11, 0);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const g = new THREE.Mesh(miniGemGeo, i % 2 === 0 ? secMetal : coreCrystalMat);
      g.position.set(Math.cos(a) * 3.26, Math.sin(a) * 3.26, 0);
      gemHalo.add(g);
    }
    staticGroup.add(gemHalo);
    anim.spinRings.push({ obj: gemHalo, speed: 0.38, axis: 'z' });

    // Rosette Diamond Jewel Hub
    const rosette = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.72, 0.14, 16), secMetal);
    rosette.rotation.x = Math.PI / 2;
    hubGroup.add(rosette);

    const jewel = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), coreCrystalMat);
    jewel.scale.set(1, 1, 0.65);
    jewel.position.z = 0.14;
    hubGroup.add(jewel);
    anim.coreSpinObj = jewel;

    // Tiara Diamond Pointer
    const tGeo = buildDiamondShape(0.2, 0.44, 0.08);
    const tMesh = new THREE.Mesh(tGeo, coreCrystalMat);
    tMesh.position.y = -0.2;
    pointerGroup.add(tMesh);
    const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 14), secMetal);
    pearl.position.set(0, 0.18, 0.05);
    pointerGroup.add(pearl);
  } else if (category === 'gold_royale') {
    // 4. IMPERIAL ROYAL CROWN VAULT WHEEL
    const thickGold = new THREE.Mesh(new THREE.TorusGeometry(2.69, 0.22, 20, 72), secMetal);
    staticGroup.add(thickGold);

    const innerObs = new THREE.Mesh(new THREE.TorusGeometry(2.54, 0.07, 14, 64), darkMetal);
    innerObs.position.z = 0.12;
    staticGroup.add(innerObs);

    const emeraldLine = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.042, 12, 72), neonMat);
    emeraldLine.position.z = 0.04;
    staticGroup.add(emeraldLine);

    // 8 tall royal crown spikes alternating with 8 orb medallions
    const spikeGeo = new THREE.ConeGeometry(0.2, 0.56, 6);
    const orbGeo = new THREE.SphereGeometry(0.16, 14, 14);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const spike = new THREE.Mesh(spikeGeo, secMetal);
      spike.position.set(Math.cos(a) * 3.04, Math.sin(a) * 3.04, 0.02);
      spike.rotation.z = a - Math.PI / 2;
      staticGroup.add(spike);

      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), neonMat);
      tip.position.set(Math.cos(a) * 3.31, Math.sin(a) * 3.31, 0.02);
      staticGroup.add(tip);

      const a2 = a + Math.PI / 8;
      const orb = new THREE.Mesh(orbGeo, darkMetal);
      orb.position.set(Math.cos(a2) * 2.91, Math.sin(a2) * 2.91, 0.08);
      staticGroup.add(orb);
    }

    // Concentric royal vault halo
    const goldHalo = new THREE.Mesh(new THREE.TorusGeometry(3.22, 0.028, 12, 72), haloMat);
    goldHalo.position.z = -0.34;
    staticGroup.add(goldHalo);
    anim.spinRings.push({ obj: goldHalo, speed: -0.22, axis: 'z' });

    // Vault Door Medallion Hub
    const vaultCoin = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.72, 0.2, 12), secMetal);
    vaultCoin.rotation.x = Math.PI / 2;
    hubGroup.add(vaultCoin);

    const spokeGeo = new THREE.BoxGeometry(0.95, 0.09, 0.09);
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Mesh(spokeGeo, darkMetal);
      sp.rotation.z = (i / 3) * Math.PI;
      sp.position.z = 0.12;
      hubGroup.add(sp);
    }
    const centerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), coreCrystalMat);
    centerGem.scale.set(1, 1, 0.58);
    centerGem.position.z = 0.18;
    hubGroup.add(centerGem);
    anim.coreSpinObj = centerGem;

    // Crown Spear Pointer
    const cShape = new THREE.Shape();
    cShape.moveTo(0, -0.66);
    cShape.lineTo(0.18, -0.05);
    cShape.lineTo(0.34, 0.18);
    cShape.lineTo(0.15, 0.12);
    cShape.lineTo(0, 0.38);
    cShape.lineTo(-0.15, 0.12);
    cShape.lineTo(-0.34, 0.18);
    cShape.lineTo(-0.18, -0.05);
    cShape.closePath();
    const cGeo = new THREE.ExtrudeGeometry(cShape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    cGeo.center();
    const cMesh = new THREE.Mesh(cGeo, secMetal);
    cMesh.position.y = -0.14;
    pointerGroup.add(cMesh);
    addPointerPin(0.12, neonMat);
  } else if (category === 'mythic_royale') {
    // 5. VOLCANIC BLADE / HORNED SCYTHE WHEEL
    const darkBezel = new THREE.Mesh(new THREE.TorusGeometry(2.68, 0.18, 16, 64), darkMetal);
    staticGroup.add(darkBezel);

    const magmaRing = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.05, 12, 64), neonMat);
    magmaRing.position.z = 0.07;
    staticGroup.add(magmaRing);

    // 8 aggressive sweeping curved scythe blades radiating outward!
    const bladeGeo = buildCurvedBladeShape(0.86, 0.24, 0.085);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const bladePivot = new THREE.Group();
      bladePivot.rotation.z = a;
      const blade = new THREE.Mesh(bladeGeo, i % 2 === 0 ? neonMat : secMetal);
      blade.position.set(2.58, 0, i % 2 === 0 ? 0.04 : -0.03);
      bladePivot.add(blade);
      staticGroup.add(bladePivot);
    }

    // Two fierce tilted intersecting energy rings
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(3.16, 0.028, 10, 64), haloMat);
    ringA.position.z = -0.25;
    ringA.rotation.x = 0.28;
    staticGroup.add(ringA);
    anim.spinRings.push({ obj: ringA, speed: 0.9, axis: 'z' });

    const ringB = new THREE.Mesh(new THREE.TorusGeometry(3.04, 0.024, 10, 64), secMetal);
    ringB.position.z = -0.32;
    ringB.rotation.y = 0.34;
    staticGroup.add(ringB);
    anim.spinRings.push({ obj: ringB, speed: -0.75, axis: 'z' });

    // Jagged Shard Hub Core
    const obsCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.18, 7), darkMetal);
    obsCrown.rotation.x = Math.PI / 2;
    hubGroup.add(obsCrown);

    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.44, 0), coreCrystalMat);
    shard.scale.set(0.82, 1.15, 0.62);
    shard.position.z = 0.18;
    hubGroup.add(shard);
    anim.coreSpinObj = shard;

    // 3 tiny floating orbiting shard fragments around hub
    const miniShardGeo = new THREE.TetrahedronGeometry(0.14, 0);
    for (let i = 0; i < 3; i++) {
      const ms = new THREE.Mesh(miniShardGeo, secMetal);
      const ma = (i / 3) * Math.PI * 2;
      ms.position.set(Math.cos(ma) * 0.56, Math.sin(ma) * 0.56, 0.22);
      hubGroup.add(ms);
      anim.floatShards.push({
        obj: ms,
        phase: i * 2.1,
        baseX: ms.position.x,
        baseY: ms.position.y,
      });
    }

    // Fang Claw Pointer
    const fShape = new THREE.Shape();
    fShape.moveTo(0, -0.7);
    fShape.quadraticCurveTo(0.28, -0.1, 0.16, 0.28);
    fShape.lineTo(0, 0.12);
    fShape.lineTo(-0.16, 0.28);
    fShape.quadraticCurveTo(-0.28, -0.1, 0, -0.7);
    const fGeo = new THREE.ExtrudeGeometry(fShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    fGeo.center();
    const fMesh = new THREE.Mesh(fGeo, neonMat);
    fMesh.position.y = -0.18;
    pointerGroup.add(fMesh);
    addPointerPin(0.11, secMetal);
  } else if (category === 'legendary_wheel') {
    // 6. CELESTIAL SUNBURST COMPASS WHEEL
    const celestialRim = new THREE.Mesh(new THREE.TorusGeometry(2.67, 0.15, 16, 72), secMetal);
    staticGroup.add(celestialRim);

    const glowBand = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.036, 10, 72), neonMat);
    glowBand.position.z = 0.06;
    staticGroup.add(glowBand);

    // 12 alternating long/short tapered sunburst rays!
    const longRayGeo = new THREE.ConeGeometry(0.17, 0.72, 4);
    const shortRayGeo = new THREE.ConeGeometry(0.13, 0.44, 4);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const isLong = i % 2 === 0;
      const ray = new THREE.Mesh(isLong ? longRayGeo : shortRayGeo, isLong ? secMetal : neonMat);
      const rDist = isLong ? 3.12 : 2.98;
      ray.position.set(Math.cos(a) * rDist, Math.sin(a) * rDist, 0.01);
      ray.rotation.z = a - Math.PI / 2;
      staticGroup.add(ray);
    }

    // Astrolabe outer degree compass ring
    const astroRing = new THREE.Group();
    astroRing.position.z = -0.32;
    astroRing.add(new THREE.Mesh(new THREE.TorusGeometry(3.22, 0.022, 10, 72), haloMat));
    for (let i = 0; i < 4; i++) {
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), secMetal);
      const a = (i / 4) * Math.PI * 2;
      orb.position.set(Math.cos(a) * 3.22, Math.sin(a) * 3.22, 0);
      astroRing.add(orb);
    }
    staticGroup.add(astroRing);
    anim.spinRings.push({ obj: astroRing, speed: 0.34, axis: 'z' });

    // Compass Rose Hub
    const compassBase = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.72, 0.14, 32), darkMetal);
    compassBase.rotation.x = Math.PI / 2;
    hubGroup.add(compassBase);

    const star4Geo = new THREE.ConeGeometry(0.18, 0.62, 4);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const pt = new THREE.Mesh(star4Geo, secMetal);
      pt.position.set(Math.cos(a) * 0.44, Math.sin(a) * 0.44, 0.14);
      pt.rotation.z = a - Math.PI / 2;
      hubGroup.add(pt);
    }
    const sunOrb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 20), coreCrystalMat);
    sunOrb.position.z = 0.16;
    hubGroup.add(sunOrb);
    anim.coreSpinObj = hubGroup;

    // Slender Celestial Compass Needle Pointer
    const nGeo = buildDiamondShape(0.16, 0.52, 0.07);
    const nMesh = new THREE.Mesh(nGeo, secMetal);
    nMesh.position.y = -0.22;
    pointerGroup.add(nMesh);
    addPointerPin(0.13, neonMat);
  } else if (category === 'partner_rewards') {
    // 7. LUXURY EMERALD SHIELD-CREST VIP WHEEL
    const vipFrame = new THREE.Mesh(new THREE.TorusGeometry(2.68, 0.16, 18, 72), darkMetal);
    staticGroup.add(vipFrame);

    const vipGold = new THREE.Mesh(new THREE.TorusGeometry(2.82, 0.048, 14, 72), secMetal);
    vipGold.position.z = 0.06;
    staticGroup.add(vipGold);

    // Distinct rotated SQUARE-DIAMOND glowing frame around the circular wheel!
    const squareFrame = new THREE.Mesh(
      buildExtrudedPolygonRing(4, 3.38, 3.24, 0.06, Math.PI / 4),
      neonMat,
    );
    squareFrame.position.z = -0.22;
    staticGroup.add(squareFrame);

    const diamondShieldGeo = buildDiamondShape(0.32, 0.42, 0.12);
    for (let i = 0; i < 4; i++) {
      // 4 cardinal diamond shields + 4 diagonal corner nodes
      const a = (i / 4) * Math.PI * 2;
      const sh = new THREE.Mesh(diamondShieldGeo, secMetal);
      sh.position.set(Math.cos(a) * 2.86, Math.sin(a) * 2.86, 0.08);
      sh.rotation.z = a - Math.PI / 2;
      staticGroup.add(sh);

      const ad = a + Math.PI / 4;
      const corner = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), coreCrystalMat);
      corner.position.set(Math.cos(ad) * 3.16, Math.sin(ad) * 3.16, -0.05);
      staticGroup.add(corner);
    }

    // Subtle breathing aura ring
    const aura = new THREE.Mesh(new THREE.TorusGeometry(3.15, 0.024, 10, 72), haloMat);
    aura.position.z = -0.34;
    staticGroup.add(aura);
    anim.spinRings.push({ obj: aura, speed: 0.25, axis: 'z' });

    // VIP Octagonal Crest Hub with Y-emblem
    const plaque = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.18, 8), darkMetal);
    plaque.rotation.x = Math.PI / 2;
    hubGroup.add(plaque);

    const plaqueRing = new THREE.Mesh(
      buildExtrudedPolygonRing(8, 0.68, 0.56, 0.06, Math.PI / 8),
      secMetal,
    );
    plaqueRing.position.z = 0.09;
    hubGroup.add(plaqueRing);

    // Sculpted raised "Y" gold emblem
    const yLeft = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.09), secMetal);
    yLeft.position.set(-0.12, 0.1, 0.16);
    yLeft.rotation.z = 0.52;
    hubGroup.add(yLeft);
    const yRight = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.09), secMetal);
    yRight.position.set(0.12, 0.1, 0.16);
    yRight.rotation.z = -0.52;
    hubGroup.add(yRight);
    const yStem = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.3, 0.09), secMetal);
    yStem.position.set(0, -0.15, 0.16);
    hubGroup.add(yStem);

    // Crested Shield Pointer
    const shShape = new THREE.Shape();
    shShape.moveTo(0, -0.6);
    shShape.lineTo(0.24, -0.1);
    shShape.lineTo(0.24, 0.22);
    shShape.lineTo(0, 0.32);
    shShape.lineTo(-0.24, 0.22);
    shShape.lineTo(-0.24, -0.1);
    shShape.closePath();
    const shGeo = new THREE.ExtrudeGeometry(shShape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    shGeo.center();
    const shMesh = new THREE.Mesh(shGeo, secMetal);
    shMesh.position.y = -0.14;
    pointerGroup.add(shMesh);
    const shGem = new THREE.Mesh(buildDiamondShape(0.1, 0.15, 0.06), neonMat);
    shGem.position.set(0, -0.14, 0.09);
    pointerGroup.add(shGem);
  } else {
    // 8. EMOTE COLLECTION — DISCO EQUALIZER STAGE STAR WHEEL
    const stageRim = new THREE.Mesh(new THREE.TorusGeometry(2.67, 0.14, 16, 72), darkMetal);
    staticGroup.add(stageRim);

    const neonLoop = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.045, 12, 72), neonMat);
    neonLoop.position.z = 0.05;
    staticGroup.add(neonLoop);

    // 24 animated 3D neon equalizer bars radiating around the entire rim!
    const barCount = lowFx ? 16 : 24;
    const eqGeo = new THREE.BoxGeometry(0.11, 0.36, 0.1);
    for (let i = 0; i < barCount; i++) {
      const a = (i / barCount) * Math.PI * 2;
      const bar = new THREE.Mesh(eqGeo, i % 2 === 0 ? neonMat : secMetal);
      bar.position.set(Math.cos(a) * 2.98, Math.sin(a) * 2.98, 0.02);
      bar.rotation.z = a - Math.PI / 2;
      staticGroup.add(bar);
      anim.eqBars.push(bar);
    }

    // Two tilted orbiting disco music halo rings
    const musicHalo1 = new THREE.Mesh(new THREE.TorusGeometry(3.26, 0.022, 10, 72), haloMat);
    musicHalo1.position.z = -0.3;
    musicHalo1.rotation.x = 0.22;
    staticGroup.add(musicHalo1);
    anim.spinRings.push({ obj: musicHalo1, speed: 0.55, axis: 'z' });

    const musicHalo2 = new THREE.Mesh(new THREE.TorusGeometry(3.16, 0.018, 10, 72), secMetal);
    musicHalo2.position.z = -0.36;
    musicHalo2.rotation.y = 0.24;
    staticGroup.add(musicHalo2);
    anim.spinRings.push({ obj: musicHalo2, speed: -0.45, axis: 'z' });

    // Vinyl Stage Hub + Star Prism Core
    const vinyl = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.7, 0.14, 32), darkMetal);
    vinyl.rotation.x = Math.PI / 2;
    hubGroup.add(vinyl);

    const vRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.032, 10, 32), neonMat);
    vRing.position.z = 0.08;
    hubGroup.add(vRing);

    const prismCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), coreCrystalMat);
    prismCore.scale.set(1, 1, 0.6);
    prismCore.position.z = 0.16;
    hubGroup.add(prismCore);
    anim.coreSpinObj = prismCore;

    // Sleek Stage Star Pointer
    const stGeo = buildDiamondShape(0.2, 0.42, 0.08);
    const stMesh = new THREE.Mesh(stGeo, neonMat);
    stMesh.position.y = -0.18;
    pointerGroup.add(stMesh);
    addPointerPin(0.11, secMetal);
  }

  return { staticGroup, hubGroup, pointerGroup, anim };
}

export const LuckyWheel3D: React.FC<LuckyWheel3DProps> = ({
  rewards,
  accentColor,
  secondaryColor,
  lang,
  spinCommand,
  wheelCategory,
  themeStyle,
  lowFx = false,
  onSpinComplete,
  onWheelClick,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({
    rewards,
    accentColor,
    secondaryColor,
    lang,
    category: resolveCategory(wheelCategory, themeStyle),
    onSpinComplete,
    spinning: false,
    spinStartTime: 0,
    spinDuration: 4200,
    spinStartRot: 0,
    spinTargetRot: 0,
    lastTickSector: -1,
    activeSector: 0,
    lastHandledNonce: -1,
    wheelAngle: 0,
    pointerKick: 0,
    highlightIntensity: 0,
  });

  stateRef.current.rewards = rewards;
  stateRef.current.accentColor = accentColor;
  stateRef.current.secondaryColor = secondaryColor;
  stateRef.current.lang = lang;
  stateRef.current.category = resolveCategory(wheelCategory, themeStyle);
  stateRef.current.onSpinComplete = onSpinComplete;

  // Trigger spin when spinCommand updates
  useEffect(() => {
    if (!spinCommand) return;
    const st = stateRef.current;
    if (spinCommand.nonce === st.lastHandledNonce) return;
    st.lastHandledNonce = spinCommand.nonce;

    const count = Math.max(1, st.rewards.length);
    const segAngle = (Math.PI * 2) / count;
    // Pointer is at 12 o'clock (top). When disk.rotation.z = +((idx + 0.5) * segAngle),
    // slice `idx` aligns straight under the top pointer.
    const desiredMod = ((spinCommand.targetSectorIndex + 0.5) * segAngle) % (Math.PI * 2);
    const currentMod = ((st.wheelAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    let delta = desiredMod - currentMod;
    if (delta < 0) delta += Math.PI * 2;
    const extraSpins = spinCommand.fastSkip ? 1 : 6;
    const finalRot = st.wheelAngle + extraSpins * Math.PI * 2 + delta;

    st.activeSector = spinCommand.targetSectorIndex;
    st.lastTickSector = -1;

    if (spinCommand.fastSkip) {
      st.wheelAngle = finalRot;
      st.spinning = false;
      st.highlightIntensity = 1.0;
      window.setTimeout(() => st.onSpinComplete?.(st.activeSector), 40);
      return;
    }

    st.spinStartRot = st.wheelAngle;
    st.spinTargetRot = finalRot;
    st.spinStartTime = performance.now();
    st.spinDuration = Math.max(1400, spinCommand.durationMs);
    st.spinning = true;
    st.highlightIntensity = 0.25;
    yosAudio.playWheelStart();
  }, [spinCommand]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSw = detectSoftwareWebGL();
    const width = Math.max(260, container.clientWidth || 440);
    const height = Math.max(260, container.clientHeight || 440);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSw,
      alpha: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSw || lowFx ? 1 : Math.min(window.devicePixelRatio || 1, 1.35));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Sized so crowns, scythe blades, sunburst rays & shield crests never clip at edges
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    camera.position.set(0, 0.08, 10.6);
    camera.lookAt(0, 0, 0);

    // 3-Point Studio Lighting tinted dynamically per wheel
    const hemi = new THREE.HemisphereLight(0xcffafe, 0x090d0b, 1.0);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.25);
    keyLight.position.set(4, 6, 7);
    scene.add(keyLight);
    const rimAccent = new THREE.PointLight(new THREE.Color(stateRef.current.accentColor || '#22c55e'), 14, 20);
    rimAccent.position.set(-4.6, 2.2, 4.8);
    scene.add(rimAccent);
    const rimSec = new THREE.PointLight(new THREE.Color(stateRef.current.secondaryColor || '#facc15'), 10, 18);
    rimSec.position.set(4.6, -1.8, 4.0);
    scene.add(rimSec);

    // Master Pivot (tilts subtly on spin/idle for true 3D depth)
    const rootPivot = new THREE.Group();
    scene.add(rootPivot);

    // Mount points for swappable per-wheel 3D geometry
    const variantStaticMount = new THREE.Group();
    rootPivot.add(variantStaticMount);

    // Rotating Wheel Disk Group
    const wheelGroup = new THREE.Group();
    wheelGroup.position.z = 0.08;
    rootPivot.add(wheelGroup);

    const faceGeo = new THREE.CircleGeometry(2.49, 64);
    const initialTex = buildWheelFaceTexture(
      stateRef.current.rewards,
      stateRef.current.lang,
      stateRef.current.accentColor,
      stateRef.current.secondaryColor,
      stateRef.current.category,
    );
    initialTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const faceMat = new THREE.MeshStandardMaterial({
      map: initialTex,
      roughness: 0.3,
      metalness: 0.25,
      emissive: new THREE.Color(0x0a1f16),
      emissiveIntensity: 0.36,
    });
    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    faceMesh.position.z = 0.08;
    wheelGroup.add(faceMesh);

    // Pegs around perimeter (InstancedMesh)
    const pegCount = Math.max(8, stateRef.current.rewards.length * 2);
    const pegGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.14, 12);
    pegGeo.rotateX(Math.PI / 2);
    const pegMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.72,
      metalness: 0.92,
      roughness: 0.16,
    });
    const pegs = new THREE.InstancedMesh(pegGeo, pegMat, pegCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < pegCount; i++) {
      const a = (i / pegCount) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * 2.52, Math.sin(a) * 2.52, 0.14);
      dummy.updateMatrix();
      pegs.setMatrixAt(i, dummy.matrix);
    }
    pegs.computeBoundingSphere();
    wheelGroup.add(pegs);

    const variantHubMount = new THREE.Group();
    variantHubMount.position.z = 0.24;
    wheelGroup.add(variantHubMount);

    const pointerPivot = new THREE.Group();
    pointerPivot.position.set(0, 2.74, 0.34);
    rootPivot.add(pointerPivot);

    // Build initial wheel variant shape
    let activeVariant = buildWheelVariantParts(
      stateRef.current.category,
      stateRef.current.accentColor,
      stateRef.current.secondaryColor,
      lowFx,
    );
    variantStaticMount.add(activeVariant.staticGroup);
    variantHubMount.add(activeVariant.hubGroup);
    pointerPivot.add(activeVariant.pointerGroup);

    // Orbiting spark particles (InstancedMesh)
    const sparkCount = lowFx ? 16 : 36;
    const sparkGeo = new THREE.OctahedronGeometry(0.055, 0);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(stateRef.current.accentColor || '#22c55e'),
    });
    const sparks = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
    const sparkSeeds = Array.from({ length: sparkCount }, (_, i) => ({
      angle: (i / sparkCount) * Math.PI * 2,
      radius: 3.05 + (i % 5) * 0.2,
      speed: 0.4 + (i % 7) * 0.12,
      zOff: ((i % 3) - 1) * 0.38,
    }));
    scene.add(sparks);

    // Rebuild keys for face texture vs 3D silhouette
    const makeFaceKey = () =>
      `${stateRef.current.category}_${stateRef.current.lang}_${stateRef.current.accentColor}_${stateRef.current.secondaryColor}_${stateRef.current.rewards.map((r) => r.id).join(',')}`;
    const makeShapeKey = () =>
      `${stateRef.current.category}_${stateRef.current.accentColor}_${stateRef.current.secondaryColor}`;

    let lastFaceKey = makeFaceKey();
    let lastShapeKey = makeShapeKey();

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(240, container.clientWidth || 440);
      const h = Math.max(240, container.clientHeight || 440);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    let frameId = 0;
    let disposed = false;
    let prevTime = performance.now();

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;
      const t = now * 0.001;
      const st = stateRef.current;

      // Refresh 3D silhouette when category or palette changes
      const shapeKey = makeShapeKey();
      if (shapeKey !== lastShapeKey) {
        lastShapeKey = shapeKey;
        const nextAccent = new THREE.Color(st.accentColor || '#22c55e');
        const nextSec = new THREE.Color(st.secondaryColor || '#facc15');
        rimAccent.color.copy(nextAccent);
        rimSec.color.copy(nextSec);
        sparkMat.color.copy(nextAccent);

        // Dispose previous 3D variant cleanly
        variantStaticMount.remove(activeVariant.staticGroup);
        variantHubMount.remove(activeVariant.hubGroup);
        pointerPivot.remove(activeVariant.pointerGroup);
        disposeObjectTree(activeVariant.staticGroup);
        disposeObjectTree(activeVariant.hubGroup);
        disposeObjectTree(activeVariant.pointerGroup);

        activeVariant = buildWheelVariantParts(
          st.category,
          st.accentColor,
          st.secondaryColor,
          lowFx,
        );
        variantStaticMount.add(activeVariant.staticGroup);
        variantHubMount.add(activeVariant.hubGroup);
        pointerPivot.add(activeVariant.pointerGroup);
      }

      // Refresh face CanvasTexture if wheel rewards/language/category changed
      const faceKey = makeFaceKey();
      if (faceKey !== lastFaceKey) {
        lastFaceKey = faceKey;
        const prevMap = faceMat.map;
        const nextTex = buildWheelFaceTexture(
          st.rewards,
          st.lang,
          st.accentColor,
          st.secondaryColor,
          st.category,
        );
        nextTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        faceMat.map = nextTex;
        faceMat.needsUpdate = true;
        prevMap?.dispose();
      }

      // Update spin physics (smooth accel → cruise → eased landing)
      if (st.spinning) {
        const elapsed = now - st.spinStartTime;
        const p = Math.min(1, elapsed / st.spinDuration);
        const eased =
          p < 0.16
            ? Math.pow(p / 0.16, 2) * 0.14
            : 0.14 + 0.86 * (1 - Math.pow(1 - (p - 0.16) / 0.84, 3.6));
        st.wheelAngle = st.spinStartRot + (st.spinTargetRot - st.spinStartRot) * eased;

        const segAngle = (Math.PI * 2) / Math.max(1, st.rewards.length);
        const tickIdx = Math.floor(st.wheelAngle / (segAngle * 0.5));
        if (tickIdx !== st.lastTickSector) {
          st.lastTickSector = tickIdx;
          st.pointerKick = 0.42;
          yosAudio.playWheelTick(1 - p);
        }

        if (p >= 1) {
          st.spinning = false;
          st.wheelAngle = st.spinTargetRot;
          st.highlightIntensity = 1.0;
          st.onSpinComplete?.(st.activeSector);
        }
      } else {
        st.highlightIntensity = THREE.MathUtils.damp(st.highlightIntensity, 0, 2.2, dt);
      }

      wheelGroup.rotation.z = st.wheelAngle;

      // Animate bespoke variant sub-parts
      const anim = activeVariant.anim;
      for (const r of anim.spinRings) {
        r.obj.rotation[r.axis] += r.speed * dt * (st.spinning ? 2.4 : 1.0);
      }
      if (anim.coreSpinObj && anim.coreSpinObj !== activeVariant.hubGroup) {
        anim.coreSpinObj.rotation.z = -st.wheelAngle * 0.55 + t * 0.95;
      }
      if (anim.eqBars.length > 0) {
        for (let i = 0; i < anim.eqBars.length; i++) {
          const wave = Math.abs(Math.sin(t * (st.spinning ? 9 : 4.2) + i * 0.55));
          anim.eqBars[i].scale.y = 0.65 + wave * 1.1;
        }
      }
      if (anim.floatShards.length > 0) {
        for (const fs of anim.floatShards) {
          const bob = Math.sin(t * 3.1 + fs.phase) * 0.08;
          fs.obj.position.set(fs.baseX + Math.cos(t * 2 + fs.phase) * 0.04, fs.baseY + bob, 0.22);
          fs.obj.rotation.set(t * 1.8 + fs.phase, t * 1.3, 0);
        }
      }
      const glowLevel = 1.28 + st.highlightIntensity * 1.55 + Math.sin(t * 4) * 0.2;
      for (const pm of anim.pulseMats) {
        pm.emissiveIntensity = glowLevel;
      }

      // Pointer spring recoil
      st.pointerKick = THREE.MathUtils.damp(st.pointerKick, 0, 18, dt);
      pointerPivot.rotation.z = -st.pointerKick;

      // Subtle 3D tilt showcasing bespoke silhouette depth
      const targetTiltX = st.spinning ? -0.1 : Math.sin(t * 0.7) * 0.055 - 0.06;
      const targetTiltY = Math.cos(t * 0.55) * 0.09;
      rootPivot.rotation.x = THREE.MathUtils.damp(rootPivot.rotation.x, targetTiltX, 4, dt);
      rootPivot.rotation.y = THREE.MathUtils.damp(rootPivot.rotation.y, targetTiltY, 4, dt);

      rimAccent.intensity = 12 + st.highlightIntensity * 18 + (st.spinning ? 6 : 0);

      for (let i = 0; i < sparkCount; i++) {
        const s = sparkSeeds[i];
        const ang = s.angle + t * s.speed * (st.spinning ? 2.8 : 1.0);
        const rad = s.radius + Math.sin(t * 2 + i) * 0.14;
        dummy.position.set(Math.cos(ang) * rad, Math.sin(ang) * rad, s.zOff);
        dummy.rotation.set(t * 2 + i, t * 1.5, 0);
        const sc = 0.58 + 0.52 * Math.abs(Math.sin(t * 3 + i));
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        sparks.setMatrixAt(i, dummy.matrix);
      }
      sparks.instanceMatrix.needsUpdate = true;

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
      disposeObjectTree(activeVariant.staticGroup);
      disposeObjectTree(activeVariant.hubGroup);
      disposeObjectTree(activeVariant.pointerGroup);
      faceMat.map?.dispose();
      faceGeo.dispose();
      faceMat.dispose();
      pegGeo.dispose();
      pegMat.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      renderer.dispose();
    };
  }, [lowFx]);

  return (
    <div
      ref={mountRef}
      onClick={onWheelClick}
      className="w-full h-full cursor-pointer select-none touch-manipulation"
      title={lang === 'ar' ? 'اضغط للدوران' : 'Click to Spin'}
    />
  );
};
