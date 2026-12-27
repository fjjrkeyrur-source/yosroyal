import * as THREE from 'three';
import { createContactShadowTexture } from './threeUtils';
import type { CharacterCustomization, WeaponCategory } from './types';
import type { HeroRig, StudioAnimMode } from './characterModel';

export type TrioSkinKind = 'jallad' | 'brazili' | 'qatilo';

export interface TrioSkinRigRefs {
  kind: TrioSkinKind;
  eyeMat: THREE.MeshBasicMaterial;
  auraRing: THREE.Mesh;
  auraMat: THREE.MeshBasicMaterial;
  gliderWings: THREE.Group[];
  // Brazili animated cape
  capePivot?: THREE.Group;
  aiguilletteGroup?: THREE.Group;
  // Qatilo animated scarf, flame gauntlets & aura
  scarfTailL?: THREE.Group;
  scarfTailR?: THREE.Group;
  flameGauntletMat?: THREE.MeshStandardMaterial;
  flameTipMats?: THREE.MeshBasicMaterial[];
  flameTips?: THREE.Mesh[];
  // Jallad subtle cargo pocket flap sway
  pocketFlapL?: THREE.Mesh;
  pocketFlapR?: THREE.Mesh;
}

interface TrioTextures {
  oniForeheadTex: THREE.CanvasTexture;
  whiteKnitMap: THREE.CanvasTexture;
  whiteKnitBump: THREE.CanvasTexture;
  olivePantsMap: THREE.CanvasTexture;
  olivePantsBump: THREE.CanvasTexture;
  blueWarriorTorsoMap: THREE.CanvasTexture;
  blueWarriorArmMap: THREE.CanvasTexture;
  qatiloPantsMap: THREE.CanvasTexture;
  qatiloPantsBump: THREE.CanvasTexture;
  skySneakerTex: THREE.CanvasTexture;
  whiteSneakerTex: THREE.CanvasTexture;
}

let cachedTrioTex: TrioTextures | null = null;

function createOniForeheadTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#c8a060');
  g.addColorStop(0.55, '#a87d45');
  g.addColorStop(1, '#7a5228');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Ornate engraved bronze swirls
  ctx.strokeStyle = 'rgba(42, 24, 10, 0.72)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(128, 22);
  ctx.lineTo(128, 210);
  ctx.stroke();

  ctx.lineWidth = 5;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(128 + dir * 48, 86, 30, 0.2 * Math.PI, 1.85 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(128 + dir * 56, 155, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(128 + dir * 16, 48);
    ctx.quadraticCurveTo(128 + dir * 68, 36, 128 + dir * 98, 72);
    ctx.stroke();
  }

  // Highlight rivets
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(128, 128, 6, 0, Math.PI * 2);
  ctx.arc(80, 86, 4, 0, Math.PI * 2);
  ctx.arc(176, 86, 4, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createWhiteCableKnitTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d')!;

  ctx.fillStyle = '#f1f3f7';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  const cols = 16;
  const step = size / cols;
  for (let i = 0; i < cols; i++) {
    const x = i * step;
    // Soft vertical cable-knit ribbing gradient
    const g = ctx.createLinearGradient(x, 0, x + step, 0);
    g.addColorStop(0, '#cfd5df');
    g.addColorStop(0.28, '#f8fafc');
    g.addColorStop(0.55, '#eef1f6');
    g.addColorStop(0.85, '#c8d0dc');
    g.addColorStop(1, '#dce1ea');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, step, size);

    const bg = bctx.createLinearGradient(x, 0, x + step, 0);
    bg.addColorStop(0, '#444444');
    bg.addColorStop(0.45, '#e8e8e8');
    bg.addColorStop(0.85, '#505050');
    bg.addColorStop(1, '#999999');
    bctx.fillStyle = bg;
    bctx.fillRect(x, 0, step, size);

    // Subtle chevron knit stitches every alternate column
    if (i % 2 === 0) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.36)';
      ctx.lineWidth = 2;
      bctx.strokeStyle = '#bbbbbb';
      bctx.lineWidth = 2;
      for (let y = 0; y < size; y += 16) {
        ctx.beginPath();
        ctx.moveTo(x + 4, y + 6);
        ctx.lineTo(x + step * 0.5, y);
        ctx.lineTo(x + step - 4, y + 6);
        ctx.stroke();

        bctx.beginPath();
        bctx.moveTo(x + 4, y + 6);
        bctx.lineTo(x + step * 0.5, y);
        bctx.lineTo(x + step - 4, y + 6);
        bctx.stroke();
      }
    }
  }

  // Soft horizontal fabric shadow folds
  for (let y = 0; y < size; y += 64) {
    const fg = ctx.createLinearGradient(0, y, 0, y + 36);
    fg.addColorStop(0, 'rgba(148,163,184,0)');
    fg.addColorStop(0.5, 'rgba(148,163,184,0.12)');
    fg.addColorStop(1, 'rgba(148,163,184,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, y, size, 36);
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

function createOlivePantsTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d')!;

  const base = ctx.createLinearGradient(0, 0, 0, size);
  base.addColorStop(0, '#627029');
  base.addColorStop(0.48, '#556124');
  base.addColorStop(1, '#3f4a19');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Diagonal pleated cargo creases matching reference
  for (let i = 0; i < 18; i++) {
    const y = (i / 18) * size;
    const tilt = (i % 2 === 0 ? 1 : -1) * 42;
    const g = ctx.createLinearGradient(0, y - 14, 0, y + 18);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.45, 'rgba(28,34,12,0.34)');
    g.addColorStop(0.65, 'rgba(182,199,92,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(size * 0.5, y + tilt, size, y + 12);
    ctx.stroke();

    bctx.strokeStyle = i % 2 === 0 ? '#555555' : '#adadad';
    bctx.lineWidth = 12;
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.quadraticCurveTo(size * 0.5, y + tilt, size, y + 12);
    bctx.stroke();
  }

  // Fine military twill weave
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 0; y < size; y += 4) {
    ctx.fillRect(0, y, size, 1);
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

function createBlueWarriorTorsoMap(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#2c7cb8');
  g.addColorStop(0.5, '#1e6094');
  g.addColorStop(1, '#16466d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Subtle muscle brush highlights
  ctx.fillStyle = 'rgba(125, 211, 252, 0.24)';
  ctx.beginPath();
  ctx.ellipse(185, 160, 62, 34, 0.08, 0, Math.PI * 2);
  ctx.ellipse(327, 160, 62, 34, -0.08, 0, Math.PI * 2);
  ctx.fill();

  // Deep chest shadow line
  ctx.strokeStyle = 'rgba(9, 28, 48, 0.55)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(256, 115);
  ctx.lineTo(256, 260);
  ctx.stroke();

  // Shoulder white tribal spirals on sides
  ctx.strokeStyle = 'rgba(240, 249, 255, 0.92)';
  ctx.lineWidth = 7;
  for (const sx of [56, 456]) {
    ctx.beginPath();
    ctx.arc(sx, 128, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(sx, 128, 18, 0.2, Math.PI * 1.9);
    ctx.stroke();
    ctx.lineWidth = 7;
  }

  // Painted dark brown bandolier strap shadow under chest
  ctx.fillStyle = 'rgba(12, 24, 38, 0.35)';
  ctx.fillRect(0, 250, w, 262);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createBlueWarriorArmMap(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, '#2a7bb8');
  g.addColorStop(0.55, '#1d5d90');
  g.addColorStop(0.82, '#3b1d2f');
  g.addColorStop(1, '#b91c1c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // White spiral tattoo on upper deltoid
  ctx.strokeStyle = 'rgba(240, 249, 255, 0.92)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(128, 56, 36, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 56, 18, 0.25, Math.PI * 1.85);
  ctx.stroke();

  // Blue muscle striations
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.2)';
  ctx.lineWidth = 4;
  for (let x = 24; x < size; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 96);
    ctx.quadraticCurveTo(x + 10, 150, x - 4, 210);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createQatiloPantsTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d')!;

  ctx.fillStyle = '#0e1015';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Distressed white textured knee & thigh patches
  ctx.fillStyle = '#e5e7eb';
  ctx.beginPath();
  ctx.moveTo(56, 220);
  ctx.lineTo(156, 245);
  ctx.lineTo(132, 340);
  ctx.lineTo(44, 305);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 3;
  for (let i = 0; i < 14; i++) {
    ctx.beginPath();
    ctx.moveTo(52 + i * 8, 225 + (i % 3) * 12);
    ctx.lineTo(46 + i * 7, 315 + (i % 4) * 6);
    ctx.stroke();
  }

  // Cyan-blue geometric thigh panel
  ctx.fillStyle = '#00c8ff';
  ctx.beginPath();
  ctx.moveTo(260, 145);
  ctx.lineTo(356, 175);
  ctx.lineTo(334, 248);
  ctx.lineTo(246, 220);
  ctx.closePath();
  ctx.fill();

  // Bright cyan-blue side zig-zag lace panel down lower calf
  ctx.fillStyle = '#06b6d4';
  ctx.fillRect(365, 290, 62, 222);
  ctx.strokeStyle = '#0b0e14';
  ctx.lineWidth = 7;
  for (let y = 305; y < 505; y += 34) {
    ctx.beginPath();
    ctx.moveTo(366, y);
    ctx.lineTo(426, y + 20);
    ctx.moveTo(426, y);
    ctx.lineTo(366, y + 20);
    ctx.stroke();
  }

  // Subtle fabric crease bumps
  for (let y = 0; y < size; y += 8) {
    const shade = 118 + Math.round(Math.sin(y * 0.22) * 16);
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

function createSkySneakerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(0, 0, 256, 128);
  // Crisp white sole bottom
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 96, 256, 32);
  // Bold white athletic "M" motif on side
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(52, 92);
  ctx.lineTo(74, 34);
  ctx.lineTo(96, 74);
  ctx.lineTo(118, 34);
  ctx.lineTo(140, 92);
  ctx.stroke();
  // Laces stripe
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(156, 28, 72, 16);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWhiteSneakerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 86, 256, 18);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(40, 62);
  ctx.lineTo(195, 58);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getTrioTextures(): TrioTextures {
  if (cachedTrioTex) return cachedTrioTex;
  const knit = createWhiteCableKnitTextures();
  const olive = createOlivePantsTextures();
  const qPants = createQatiloPantsTextures();
  cachedTrioTex = {
    oniForeheadTex: createOniForeheadTexture(),
    whiteKnitMap: knit.map,
    whiteKnitBump: knit.bump,
    olivePantsMap: olive.map,
    olivePantsBump: olive.bump,
    blueWarriorTorsoMap: createBlueWarriorTorsoMap(),
    blueWarriorArmMap: createBlueWarriorArmMap(),
    qatiloPantsMap: qPants.map,
    qatiloPantsBump: qPants.bump,
    skySneakerTex: createSkySneakerTexture(),
    whiteSneakerTex: createWhiteSneakerTexture(),
  };
  return cachedTrioTex;
}

function addDefaultGlider(
  body: THREE.Group,
  primaryHex: string,
  accentHex: string,
): { gliderMesh: THREE.Group; gliderWings: THREE.Group[] } {
  const gliderMesh = new THREE.Group();
  gliderMesh.position.set(0, 1.38, -0.08);
  gliderMesh.visible = false;

  const bar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 1.25, 8),
    new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.72, roughness: 0.32 }),
  );
  bar.rotation.z = Math.PI / 2;
  gliderMesh.add(bar);

  const gliderWings: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const wg = new THREE.Group();
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.045, 0.56),
      new THREE.MeshStandardMaterial({
        color: primaryHex,
        emissive: accentHex,
        emissiveIntensity: 0.25,
        roughness: 0.34,
        metalness: 0.36,
      }),
    );
    wing.position.set(s * 0.62, 0.04, 0);
    wing.rotation.z = s * 0.1;
    wg.add(wing);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 0.052, 0.09),
      new THREE.MeshBasicMaterial({ color: accentHex }),
    );
    trim.position.set(s * 0.62, 0.048, 0.24);
    trim.rotation.z = s * 0.1;
    wg.add(trim);

    gliderMesh.add(wg);
    gliderWings.push(wg);
  }
  body.add(gliderMesh);
  return { gliderMesh, gliderWings };
}

function buildOniSamuraiHead(
  head: THREE.Group,
  tex: TrioTextures,
  eyeColorHex: string,
  tallTopknot: boolean,
  hitMaterials: THREE.MeshStandardMaterial[],
): THREE.MeshBasicMaterial {
  // Base dark skull behind mask
  const skullMat = new THREE.MeshStandardMaterial({ color: '#14151a', roughness: 0.72, metalness: 0.2 });
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.185, 18, 16), skullMat);
  skull.position.set(0, 0.18, -0.01);
  head.add(skull);

  // Bronze-gold ornate forehead plate
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.oniForeheadTex,
    roughness: 0.32,
    metalness: 0.68,
  });
  const forehead = new THREE.Mesh(
    new THREE.SphereGeometry(0.185, 18, 12, -Math.PI * 0.42, Math.PI * 0.84, 0.15, Math.PI * 0.42),
    bronzeMat,
  );
  forehead.position.set(0, 0.21, 0.02);
  forehead.scale.set(0.95, 1.0, 0.92);
  head.add(forehead);
  hitMaterials.push(bronzeMat);

  // Crimson-red cheek armor plates
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: '#9e1c1a',
    roughness: 0.38,
    metalness: 0.42,
  });
  for (const s of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.11, 0.14), crimsonMat);
    cheek.position.set(s * 0.118, 0.15, 0.115);
    cheek.rotation.set(0.12, s * 0.32, s * -0.18);
    head.add(cheek);

    const flange = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.1, 6), bronzeMat);
    flange.position.set(s * 0.175, 0.165, 0.085);
    flange.rotation.z = s * -1.2;
    head.add(flange);
  }
  hitMaterials.push(crimsonMat);

  // Sculpted bronze nose bridge
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.095, 6), bronzeMat);
  nose.position.set(0, 0.16, 0.185);
  nose.rotation.x = Math.PI * 0.18;
  head.add(nose);

  // Fierce fanged matte-black lower jaw
  const jawMat = new THREE.MeshStandardMaterial({ color: '#1b1718', roughness: 0.46, metalness: 0.52 });
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.115, 0.15), jawMat);
  jaw.position.set(0, 0.075, 0.115);
  jaw.rotation.x = 0.08;
  head.add(jaw);

  // Sharp ivory/white Oni fangs
  const fangMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.25, metalness: 0.2 });
  for (const fx of [-0.075, -0.025, 0.025, 0.075]) {
    const isOuter = Math.abs(fx) > 0.05;
    const fang = new THREE.Mesh(new THREE.ConeGeometry(isOuter ? 0.015 : 0.01, isOuter ? 0.055 : 0.036, 5), fangMat);
    fang.position.set(fx, 0.095, 0.182);
    fang.rotation.x = Math.PI * 0.08;
    head.add(fang);
  }

  // Crimson lower mouth grin bar
  const mouthRed = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.022, 0.03), crimsonMat);
  mouthRed.position.set(0, 0.068, 0.186);
  head.add(mouthRed);

  // Glowing Oni eyes
  const eyeMat = new THREE.MeshBasicMaterial({ color: eyeColorHex });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.028, 0.024), eyeMat);
    eye.position.set(s * 0.068, 0.195, 0.175);
    eye.rotation.z = s * -0.22;
    head.add(eye);
  }

  // Curved matte-black Oni horns
  const hornMat = new THREE.MeshStandardMaterial({ color: '#1c1f26', roughness: 0.36, metalness: 0.45 });
  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.13, 0.25, 0.05),
      new THREE.Vector3(s * 0.21, 0.34, 0.02),
      new THREE.Vector3(s * 0.235, 0.49, 0.0),
      new THREE.Vector3(s * 0.19, 0.56, 0.02),
    ]);
    const horn = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.024, 8, false), hornMat);
    head.add(horn);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.05, 6), hornMat);
    tip.position.set(s * 0.182, 0.565, 0.022);
    tip.rotation.z = s * 0.6;
    head.add(tip);
  }

  // Spiky dark topknot hair behind horns
  const hairMat = new THREE.MeshStandardMaterial({ color: '#13151b', roughness: 0.85, metalness: 0.08 });
  const spikeCount = tallTopknot ? 5 : 3;
  for (let i = 0; i < spikeCount; i++) {
    const spread = (i - (spikeCount - 1) / 2) * 0.036;
    const h = tallTopknot ? 0.15 + (1 - Math.abs(i - 2) * 0.2) * 0.05 : 0.1;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.034, h, 5), hairMat);
    spike.position.set(spread, 0.38 + (tallTopknot ? 0.04 : 0), -0.02 - Math.abs(spread) * 0.3);
    spike.rotation.z = -spread * 3.5;
    spike.rotation.x = -0.18;
    head.add(spike);
  }

  return eyeMat;
}

function createBaseRigShell(
  auraColor: string,
  auraOpacity: number,
): {
  group: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  weaponMount: THREE.Group;
  backblingMount: THREE.Group;
  muzzlePoint: THREE.Object3D;
  shadowPlane: THREE.Mesh;
  auraRing: THREE.Mesh;
  auraMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.18),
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
    color: auraColor,
    transparent: true,
    opacity: auraOpacity,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.56, 36), auraMat);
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

  return {
    group,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponMount,
    backblingMount,
    muzzlePoint,
    shadowPlane,
    auraRing,
    auraMat,
  };
}

// =========================================================================
// 1. JALLAD (جلاد) — Oni Mask + White Cable-Knit Turtleneck + Black Cargo + Flip-Flops
// =========================================================================
export function buildJalladHeroRig(_opts: {
  skinId: string;
  backblingId?: string;
  gliderId?: string;
  customization?: CharacterCustomization;
}): HeroRig {
  const tex = getTrioTextures();
  const hitMaterials: THREE.MeshStandardMaterial[] = [];
  const shell = createBaseRigShell('#f59e0b', 0.28);
  const { group, body, head, leftArm, rightArm, leftLeg, rightLeg } = shell;

  const skinMat = new THREE.MeshStandardMaterial({ color: '#d7a27e', roughness: 0.62, metalness: 0.04 });
  const sweaterMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.whiteKnitMap,
    bumpMap: tex.whiteKnitBump,
    bumpScale: 0.016,
    roughness: 0.88,
    metalness: 0.02,
  });
  const cuffMat = new THREE.MeshStandardMaterial({ color: '#e5e9f0', roughness: 0.9, metalness: 0.02 });
  const joggerMat = new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.82, metalness: 0.06 });
  const pocketGreyMat = new THREE.MeshStandardMaterial({ color: '#5c6370', roughness: 0.78, metalness: 0.08 });
  const sandalWhiteMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.55, metalness: 0.05 });
  const sandalSoleMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.85, metalness: 0.08 });
  hitMaterials.push(sweaterMat, joggerMat, pocketGreyMat);

  // Pelvis (tagged so custom pants work seamlessly)
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.24, 0.26), joggerMat);
  pelvis.position.y = 0.0;
  pelvis.userData.isPelvis = true;
  body.add(pelvis);

  // White ribbed cable-knit turtleneck torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.215, 0.64, 16), sweaterMat);
  torso.position.y = 0.44;
  torso.scale.set(1.06, 1.0, 0.66);
  body.add(torso);

  // Shoulders & chest fullness
  const chestPad = new THREE.Mesh(new THREE.SphereGeometry(0.255, 16, 12), sweaterMat);
  chestPad.position.set(0, 0.61, 0.02);
  chestPad.scale.set(1.08, 0.56, 0.64);
  body.add(chestPad);

  // Ribbed waist hem
  const waistHem = new THREE.Mesh(new THREE.CylinderGeometry(0.222, 0.22, 0.08, 16), cuffMat);
  waistHem.position.y = 0.14;
  waistHem.scale.set(1.05, 1.0, 0.66);
  body.add(waistHem);

  // High ribbed turtleneck collar
  const neckCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.135, 0.18, 14), cuffMat);
  neckCollar.position.y = 0.82;
  body.add(neckCollar);

  // Head: Oni Samurai mask with glowing yellow-orange eyes
  const eyeMat = buildOniSamuraiHead(head, tex, '#facc15', false, hitMaterials);

  // Arms: White knit long sleeves + ribbed cuffs + bare tanned hands
  for (const arm of [leftArm, rightArm]) {
    const s = arm === leftArm ? -1 : 1;
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), sweaterMat);
    shoulder.position.y = 0.0;
    arm.add(shoulder);

    const upperSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.076, 0.34, 12), sweaterMat);
    upperSleeve.position.set(s * 0.015, -0.17, 0);
    arm.add(upperSleeve);

    const foreSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.062, 0.27, 12), sweaterMat);
    foreSleeve.position.set(s * 0.022, -0.44, 0.02);
    arm.add(foreSleeve);

    const wristCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.056, 0.065, 12), cuffMat);
    wristCuff.position.set(s * 0.022, -0.585, 0.02);
    arm.add(wristCuff);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.12, 0.064), skinMat);
    hand.position.set(s * 0.022, -0.665, 0.025);
    arm.add(hand);
  }

  // Legs: Black relaxed tactical joggers with folded grey outer cargo pockets + flip-flops
  let pocketFlapL: THREE.Mesh | undefined;
  let pocketFlapR: THREE.Mesh | undefined;
  for (const [leg, side] of [
    [leftLeg, -1],
    [rightLeg, 1],
  ] as const) {
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.098, 0.44, 14), joggerMat);
    thigh.position.set(0, -0.22, 0);
    leg.add(thigh);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.066, 0.38, 14), joggerMat);
    calf.position.set(0, -0.59, -0.01);
    leg.add(calf);

    // Distinctive hanging grey cargo flap pocket on outer thigh
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.24, 0.155), pocketGreyMat);
    pocket.position.set(side * 0.128, -0.34, 0.0);
    pocket.rotation.z = side * -0.14;
    leg.add(pocket);
    if (side === -1) pocketFlapL = pocket;
    else pocketFlapR = pocket;

    // Fitted ankle cuff (above -0.755 split)
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.06, 0.055, 12), joggerMat);
    cuff.position.set(0, -0.735, -0.01);
    leg.add(cuff);

    // Footwear below -0.755: exposed tanned ankles + white/black flip-flops
    const ankle = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.05, 0.11, 12), skinMat);
    ankle.position.set(0, -0.825, -0.01);
    leg.add(ankle);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.055, 0.23), skinMat);
    foot.position.set(0, -0.895, 0.045);
    leg.add(foot);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.026, 0.265), sandalSoleMat);
    sole.position.set(0, -0.945, 0.052);
    leg.add(sole);

    const topSole = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.014, 0.258), sandalWhiteMat);
    topSole.position.set(0, -0.926, 0.052);
    leg.add(topSole);

    // White Y-straps
    for (const st of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.014, 0.12), sandalWhiteMat);
      strap.position.set(st * 0.032, -0.865, 0.065);
      strap.rotation.y = st * -0.45;
      strap.rotation.x = 0.26;
      leg.add(strap);
    }
  }

  const { gliderMesh, gliderWings } = addDefaultGlider(body, '#1f2937', '#facc15');
  const trioRefs: TrioSkinRigRefs = {
    kind: 'jallad',
    eyeMat,
    auraRing: shell.auraRing,
    auraMat: shell.auraMat,
    gliderWings,
    pocketFlapL,
    pocketFlapR,
  };

  return {
    group,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponMount: shell.weaponMount,
    weaponCategory: 'ar' as WeaponCategory,
    gliderMesh,
    backblingMount: shell.backblingMount,
    hitMaterials,
    shadowPlane: shell.shadowPlane,
    muzzlePoint: shell.muzzlePoint,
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
    trioSkinKind: 'jallad',
    trioRefs,
  };
}

// =========================================================================
// 2. BRAZILI (برازيلي) — Blue Cap + Violet Shades + Black/Gold Military Jacket + Red Cape + Olive Joggers
// =========================================================================
export function buildBraziliHeroRig(_opts: {
  skinId: string;
  backblingId?: string;
  gliderId?: string;
  customization?: CharacterCustomization;
}): HeroRig {
  const tex = getTrioTextures();
  const hitMaterials: THREE.MeshStandardMaterial[] = [];
  const shell = createBaseRigShell('#eab308', 0.34);
  const { group, body, head, leftArm, rightArm, leftLeg, rightLeg } = shell;

  const skinMat = new THREE.MeshStandardMaterial({ color: '#d7a07b', roughness: 0.62, metalness: 0.04 });
  const tunicMat = new THREE.MeshStandardMaterial({ color: '#14151a', roughness: 0.56, metalness: 0.16 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#facc15',
    emissive: '#a16207',
    emissiveIntensity: 0.25,
    roughness: 0.22,
    metalness: 0.88,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: '#dc2626',
    emissive: '#7f1d1d',
    emissiveIntensity: 0.18,
    roughness: 0.62,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const capBlueMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.52, metalness: 0.08 });
  const capWhiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.58, metalness: 0.05 });
  const beltGreyMat = new THREE.MeshStandardMaterial({ color: '#5b616e', roughness: 0.56, metalness: 0.26 });
  const maskBlackMat = new THREE.MeshStandardMaterial({ color: '#121318', roughness: 0.72, metalness: 0.12 });
  const olivePantsMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.olivePantsMap,
    bumpMap: tex.olivePantsBump,
    bumpScale: 0.018,
    roughness: 0.84,
    metalness: 0.06,
  });
  const whiteSneakerMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.whiteSneakerTex,
    roughness: 0.42,
    metalness: 0.06,
  });
  hitMaterials.push(tunicMat, olivePantsMat, crimsonMat);

  // Pelvis (tagged so custom pants work seamlessly)
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.24, 0.26), olivePantsMat);
  pelvis.position.y = 0.0;
  pelvis.userData.isPelvis = true;
  body.add(pelvis);

  // Black military commander tunic torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.205, 0.65, 16), tunicMat);
  torso.position.y = 0.44;
  torso.scale.set(1.06, 1.0, 0.66);
  body.add(torso);

  // Mandarin standing collar with gold trim
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.132, 0.12, 14), tunicMat);
  collar.position.y = 0.79;
  body.add(collar);
  const collarGold = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 6, 18), goldMat);
  collarGold.rotation.x = Math.PI / 2;
  collarGold.position.y = 0.835;
  body.add(collarGold);

  // Vertical gold front placket & buttons
  const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.56, 0.025), goldMat);
  goldTrim.position.set(0, 0.48, 0.155);
  body.add(goldTrim);
  for (let i = 0; i < 5; i++) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), goldMat);
    btn.position.set(-0.042, 0.66 - i * 0.095, 0.165);
    body.add(btn);
  }

  // Crimson diagonal shoulder sash & chest drape
  const drapeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.24, 0.72, 0.02),
    new THREE.Vector3(-0.06, 0.67, 0.155),
    new THREE.Vector3(0.18, 0.71, 0.11),
    new THREE.Vector3(0.25, 0.72, -0.05),
  ]);
  const drape = new THREE.Mesh(new THREE.TubeGeometry(drapeCurve, 16, 0.026, 8, false), crimsonMat);
  body.add(drape);

  // Golden right shoulder epaulette & braided aiguillette cords
  const epaulette = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.038, 0.13), goldMat);
  epaulette.position.set(-0.255, 0.745, 0.0);
  epaulette.rotation.z = 0.24;
  body.add(epaulette);

  const aiguilletteGroup = new THREE.Group();
  for (const offset of [0, 0.045, 0.09]) {
    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.25, 0.72, 0.05),
      new THREE.Vector3(-0.23, 0.48 - offset * 0.7, 0.145),
      new THREE.Vector3(-0.09, 0.61 - offset * 0.3, 0.168),
    ]);
    const cord = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 14, 0.01, 6, false), goldMat);
    aiguilletteGroup.add(cord);
  }
  // Hanging gold tassel on right chest
  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.18, 6), goldMat);
  tassel.position.set(-0.255, 0.48, 0.13);
  aiguilletteGroup.add(tassel);
  // Star brooch pin
  const brooch = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), goldMat);
  brooch.position.set(-0.09, 0.615, 0.17);
  aiguilletteGroup.add(brooch);
  body.add(aiguilletteGroup);

  // Animated flowing crimson-red back cape
  const capePivot = new THREE.Group();
  capePivot.position.set(0.06, 0.73, -0.155);
  const capeGeo = new THREE.PlaneGeometry(0.56, 0.96, 4, 6);
  const capePos = capeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < capePos.count; i++) {
    const y = capePos.getY(i);
    const t = (0.48 - y) / 0.96; // 0 top -> 1 bottom
    capePos.setX(i, capePos.getX(i) * (0.78 + t * 0.36));
    capePos.setZ(i, -t * t * 0.16);
  }
  capeGeo.computeVertexNormals();
  const capeMesh = new THREE.Mesh(capeGeo, crimsonMat);
  capeMesh.position.set(0.04, -0.47, -0.02);
  capePivot.add(capeMesh);
  body.add(capePivot);

  // Wrapped grey tactical belt + ornate gold star buckle + diagonal gold chain + crimson waist trim
  const beltWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.222, 0.125, 16), beltGreyMat);
  beltWrap.position.y = 0.185;
  beltWrap.scale.set(1.06, 1.0, 0.72);
  body.add(beltWrap);

  const beltLowerTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.226, 0.232, 0.035, 16), goldMat);
  beltLowerTrim.position.y = 0.12;
  beltLowerTrim.scale.set(1.07, 1.0, 0.71);
  body.add(beltLowerTrim);

  const beltRedTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.228, 0.02, 16), crimsonMat);
  beltRedTrim.position.y = 0.145;
  beltRedTrim.scale.set(1.07, 1.0, 0.715);
  body.add(beltRedTrim);

  // Gold star belt buckle
  const buckleBack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.095, 0.04), crimsonMat);
  buckleBack.position.set(-0.01, 0.195, 0.168);
  body.add(buckleBack);
  const starBuckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), goldMat);
  starBuckle.position.set(-0.01, 0.195, 0.188);
  starBuckle.scale.set(1, 1, 0.45);
  body.add(starBuckle);

  // Diagonal braided gold waist chain
  const chainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.02, 0.19, 0.178),
    new THREE.Vector3(0.11, 0.11, 0.178),
    new THREE.Vector3(0.21, 0.115, 0.12),
  ]);
  const chain = new THREE.Mesh(new THREE.TubeGeometry(chainCurve, 12, 0.013, 6, false), goldMat);
  body.add(chain);

  // Head: Skin + black half-face mask + glowing violet visor shades + blue/white snapback cap
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.175, 16, 14), skinMat);
  face.position.set(0, 0.16, 0);
  head.add(face);

  const mask = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.15, 0.145, 14), maskBlackMat);
  mask.position.set(0, 0.095, 0.035);
  head.add(mask);

  // Tiny silver mask dot
  const rivet = new THREE.Mesh(
    new THREE.SphereGeometry(0.012, 8, 8),
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.9, roughness: 0.2 }),
  );
  rivet.position.set(0, 0.14, 0.205);
  head.add(rivet);

  // Glowing purple/violet visor sunglasses
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#a855f7' });
  const visorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.068, 0.05), maskBlackMat);
  visorFrame.position.set(0, 0.19, 0.168);
  head.add(visorFrame);
  for (const s of [-1, 1]) {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.052, 0.02), eyeMat);
    lens.position.set(s * 0.072, 0.19, 0.192);
    head.add(lens);
  }

  // Royal blue & white snapback cap
  const capCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.195, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
    capBlueMat,
  );
  capCrown.position.set(0, 0.215, 0);
  head.add(capCrown);

  const capWhiteFront = new THREE.Mesh(
    new THREE.SphereGeometry(0.198, 14, 10, -Math.PI * 0.34, Math.PI * 0.68, 0.08, Math.PI * 0.42),
    capWhiteMat,
  );
  capWhiteFront.position.set(0, 0.215, 0.008);
  head.add(capWhiteFront);

  const capBadge = new THREE.Mesh(new THREE.CircleGeometry(0.044, 14), capBlueMat);
  capBadge.position.set(-0.048, 0.285, 0.188);
  capBadge.rotation.y = -0.22;
  head.add(capBadge);

  const capVisor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.022, 0.18), maskBlackMat);
  capVisor.position.set(0, 0.225, 0.175);
  capVisor.rotation.x = 0.06;
  head.add(capVisor);

  // Arms: Black military jacket sleeves + black fingerless tactical gloves
  for (const arm of [leftArm, rightArm]) {
    const s = arm === leftArm ? -1 : 1;
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.102, 12, 10), tunicMat);
    arm.add(shoulder);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.34, 12), tunicMat);
    upper.position.set(s * 0.014, -0.17, 0);
    arm.add(upper);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.06, 0.28, 12), tunicMat);
    lower.position.set(s * 0.022, -0.45, 0.02);
    arm.add(lower);

    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.09, 0.068), maskBlackMat);
    glove.position.set(s * 0.022, -0.63, 0.025);
    arm.add(glove);

    const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.045, 0.056), skinMat);
    fingers.position.set(s * 0.022, -0.695, 0.028);
    arm.add(fingers);
  }

  // Legs: Olive-green pleated cargo joggers + chunky crisp white street sneakers
  for (const leg of [leftLeg, rightLeg]) {
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.096, 0.44, 14), olivePantsMat);
    thigh.position.set(0, -0.22, 0);
    leg.add(thigh);

    const kneeFold = new THREE.Mesh(new THREE.SphereGeometry(0.094, 10, 8), olivePantsMat);
    kneeFold.position.set(0, -0.44, 0.032);
    kneeFold.scale.set(1.02, 0.72, 0.86);
    leg.add(kneeFold);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.064, 0.34, 14), olivePantsMat);
    calf.position.set(0, -0.60, -0.01);
    leg.add(calf);

    // Footwear below -0.755: chunky white street sneakers
    const sneaker = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.12, 0.285), whiteSneakerMat);
    sneaker.position.set(0, -0.89, 0.065);
    leg.add(sneaker);

    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.142, 0.042, 0.302),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.65 }),
    );
    sole.position.set(0, -0.945, 0.068);
    leg.add(sole);
  }

  const { gliderMesh, gliderWings } = addDefaultGlider(body, '#14151a', '#facc15');
  const trioRefs: TrioSkinRigRefs = {
    kind: 'brazili',
    eyeMat,
    auraRing: shell.auraRing,
    auraMat: shell.auraMat,
    gliderWings,
    capePivot,
    aiguilletteGroup,
  };

  return {
    group,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponMount: shell.weaponMount,
    weaponCategory: 'ar' as WeaponCategory,
    gliderMesh,
    backblingMount: shell.backblingMount,
    hitMaterials,
    shadowPlane: shell.shadowPlane,
    muzzlePoint: shell.muzzlePoint,
    face: null,
    capePivot,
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
    trioSkinKind: 'brazili',
    trioRefs,
  };
}

// =========================================================================
// 3. QATILO (قاتلو) — Ice-Blue Oni Mask + Orange Bandana + Blue Warrior Torso + Flame Fists + Angelic Blue Joggers
// =========================================================================
export function buildQatiloHeroRig(_opts: {
  skinId: string;
  backblingId?: string;
  gliderId?: string;
  customization?: CharacterCustomization;
}): HeroRig {
  const tex = getTrioTextures();
  const hitMaterials: THREE.MeshStandardMaterial[] = [];
  const shell = createBaseRigShell('#0ea5e9', 0.36);
  const { group, body, head, leftArm, rightArm, leftLeg, rightLeg } = shell;

  const blueTorsoMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.blueWarriorTorsoMap,
    roughness: 0.56,
    metalness: 0.14,
  });
  const blueArmMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.blueWarriorArmMap,
    roughness: 0.54,
    metalness: 0.14,
  });
  const armorAbsMat = new THREE.MeshStandardMaterial({
    color: '#8b8f99',
    roughness: 0.34,
    metalness: 0.72,
  });
  const bandanaMat = new THREE.MeshStandardMaterial({
    color: '#ea580c',
    emissive: '#9a3412',
    emissiveIntensity: 0.16,
    roughness: 0.76,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const strapMat = new THREE.MeshStandardMaterial({ color: '#3b2422', roughness: 0.65, metalness: 0.25 });
  const bombOrangeMat = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    emissive: '#b45309',
    emissiveIntensity: 0.28,
    roughness: 0.35,
    metalness: 0.32,
  });
  const bombCrimsonMat = new THREE.MeshStandardMaterial({
    color: '#9f1239',
    emissive: '#881337',
    emissiveIntensity: 0.24,
    roughness: 0.42,
    metalness: 0.36,
  });
  const flameGauntletMat = new THREE.MeshStandardMaterial({
    color: '#ff1e1e',
    emissive: '#ef4444',
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.15,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.qatiloPantsMap,
    bumpMap: tex.qatiloPantsBump,
    bumpScale: 0.015,
    roughness: 0.82,
    metalness: 0.08,
  });
  const metalRingMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.88, roughness: 0.24 });
  const skySneakerMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.skySneakerTex,
    roughness: 0.42,
    metalness: 0.08,
  });
  hitMaterials.push(blueTorsoMat, blueArmMat, pantsMat);

  // Pelvis (tagged so custom pants work seamlessly)
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.24, 0.26), new THREE.MeshStandardMaterial({ color: '#0e1015', roughness: 0.82 }));
  pelvis.position.y = 0.0;
  pelvis.userData.isPelvis = true;
  body.add(pelvis);

  // Hanging dark waist straps with silver rings
  for (const sx of [-0.14, 0.12]) {
    const hangStrap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.32, 0.02), strapMat);
    hangStrap.position.set(sx, -0.02, 0.145);
    hangStrap.rotation.z = sx * -0.45;
    body.add(hangStrap);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.007, 6, 12), metalRingMat);
    ring.position.set(sx * 1.06, -0.18, 0.148);
    body.add(ring);
  }

  // Muscular cerulean-blue warrior torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.202, 0.65, 16), blueTorsoMat);
  torso.position.y = 0.45;
  torso.scale.set(1.08, 1.0, 0.66);
  body.add(torso);

  // Metallic sculpted armored abs plates
  for (const row of [0, 1, 2]) {
    for (const col of [-1, 1]) {
      const ab = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.072, 0.048), armorAbsMat);
      ab.position.set(col * 0.056, 0.39 - row * 0.085, 0.145);
      ab.rotation.y = col * 0.14;
      body.add(ab);
    }
  }
  const absSideFrame = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.036), armorAbsMat);
  absSideFrame.position.set(0, 0.305, 0.128);
  body.add(absSideFrame);

  // Dark brown leather bandolier strap with 2 painted grenade/drum bombs
  const bandCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.22, 0.72, 0.06),
    new THREE.Vector3(0.06, 0.56, 0.175),
    new THREE.Vector3(-0.18, 0.32, 0.14),
    new THREE.Vector3(-0.22, 0.24, -0.04),
  ]);
  const bandolier = new THREE.Mesh(new THREE.TubeGeometry(bandCurve, 16, 0.026, 8, false), strapMat);
  body.add(bandolier);

  // Bomb 1: Golden-orange speckled drum bomb
  const bomb1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.065, 8, 12), bombOrangeMat);
  bomb1.position.set(0.075, 0.565, 0.195);
  bomb1.rotation.set(0.2, 0, -0.58);
  body.add(bomb1);
  const bomb1Band = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.011, 6, 14), strapMat);
  bomb1Band.position.copy(bomb1.position);
  bomb1Band.rotation.set(Math.PI / 2, 0, -0.58);
  body.add(bomb1Band);

  // Bomb 2: Crimson-brown painted drum bomb
  const bomb2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.072, 8, 12), bombCrimsonMat);
  bomb2.position.set(-0.075, 0.455, 0.195);
  bomb2.rotation.set(0.18, 0, 0.42);
  body.add(bomb2);
  const bomb2Band = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.011, 6, 14), new THREE.MeshBasicMaterial({ color: '#f8fafc' }));
  bomb2Band.position.copy(bomb2.position);
  bomb2Band.rotation.set(Math.PI / 2, 0, 0.42);
  body.add(bomb2Band);

  // Orange-red knotted bandana around neck + animated tails
  const neckBand = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.044, 8, 16), bandanaMat);
  neckBand.rotation.x = Math.PI / 2 + 0.14;
  neckBand.position.set(0, 0.77, 0.02);
  body.add(neckBand);

  const scarfTailL = new THREE.Group();
  scarfTailL.position.set(0.12, 0.78, -0.06);
  const tailGeo = new THREE.ConeGeometry(0.06, 0.36, 5);
  const tailL = new THREE.Mesh(tailGeo, bandanaMat);
  tailL.position.set(0.13, 0.04, -0.08);
  tailL.rotation.set(-0.6, 0.3, -1.18);
  scarfTailL.add(tailL);
  body.add(scarfTailL);

  const scarfTailR = new THREE.Group();
  scarfTailR.position.set(0.14, 0.76, -0.08);
  const tailR = new THREE.Mesh(tailGeo, bandanaMat);
  tailR.position.set(0.11, -0.05, -0.1);
  tailR.rotation.set(-0.4, 0.2, -1.42);
  scarfTailR.add(tailR);
  body.add(scarfTailR);

  // Head: Oni Samurai mask with glowing icy electric-blue eyes & taller topknot
  const eyeMat = buildOniSamuraiHead(head, tex, '#38bdf8', true, hitMaterials);

  // Arms: Muscular blue skin + armband on right arm + blazing crimson flame boxing fists!
  const flameTips: THREE.Mesh[] = [];
  const flameTipMats: THREE.MeshBasicMaterial[] = [];

  for (const [arm, side] of [
    [leftArm, -1],
    [rightArm, 1],
  ] as const) {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.112, 12, 10), blueArmMat);
    arm.add(shoulder);

    const bicep = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.075, 0.34, 12), blueArmMat);
    bicep.position.set(side * 0.015, -0.17, 0);
    arm.add(bicep);

    // Dark brown armband with amber buckle on left side of viewer (rightArm)
    if (side === 1) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.09, 0.078, 12), strapMat);
      band.position.set(side * 0.015, -0.22, 0);
      arm.add(band);
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.082, 0.045), bombOrangeMat);
      buckle.position.set(side * 0.015, -0.22, 0.085);
      arm.add(buckle);
    }

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.25, 12), blueArmMat);
    forearm.position.set(side * 0.025, -0.43, 0.02);
    arm.add(forearm);

    // Blazing crimson-red flame boxing fist!
    const wristWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.064, 0.06, 12), strapMat);
    wristWrap.position.set(side * 0.025, -0.555, 0.025);
    arm.add(wristWrap);

    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.108, 14, 12), flameGauntletMat);
    fist.position.set(side * 0.028, -0.655, 0.045);
    fist.scale.set(0.95, 1.05, 1.15);
    arm.add(fist);

    const whiteCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 10, 8),
      new THREE.MeshBasicMaterial({ color: '#fff1f2', transparent: true, opacity: 0.72 }),
    );
    whiteCore.position.set(side * 0.055, -0.655, 0.095);
    arm.add(whiteCore);

    // Curved red & white flame aura tongues licking up wrists
    for (let f = 0; f < 3; f++) {
      const fMat = new THREE.MeshBasicMaterial({
        color: f === 1 ? '#fef2f2' : '#ff3b3b',
        transparent: true,
        opacity: f === 1 ? 0.72 : 0.85,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      const tongue = new THREE.Mesh(new THREE.ConeGeometry(0.042 - f * 0.008, 0.24 + f * 0.05, 5), fMat);
      tongue.position.set(side * (0.068 - f * 0.02), -0.46 + f * 0.03, -0.02 + f * 0.025);
      tongue.rotation.z = side * (-0.34 - f * 0.14);
      tongue.rotation.x = -0.15;
      arm.add(tongue);
      flameTips.push(tongue);
      flameTipMats.push(fMat);
    }
  }

  // Legs: Black Angelic Blue joggers with distressed white patches & cyan zig-zag panels + sky-blue sneakers
  for (const [leg, side] of [
    [leftLeg, -1],
    [rightLeg, 1],
  ] as const) {
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.095, 0.44, 14), pantsMat);
    thigh.position.set(0, -0.22, 0);
    if (side === -1) thigh.rotation.y = Math.PI;
    leg.add(thigh);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.062, 0.34, 14), pantsMat);
    calf.position.set(0, -0.60, -0.01);
    if (side === -1) calf.rotation.y = Math.PI * 0.75;
    leg.add(calf);

    // Footwear below -0.755: Bright sky-blue sneakers with white laces & M motif
    const sneaker = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.115, 0.28), skySneakerMat);
    sneaker.position.set(0, -0.89, 0.062);
    leg.add(sneaker);

    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.138, 0.036, 0.295),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.55 }),
    );
    sole.position.set(0, -0.946, 0.066);
    leg.add(sole);
  }

  const { gliderMesh, gliderWings } = addDefaultGlider(body, '#0ea5e9', '#ef4444');
  const trioRefs: TrioSkinRigRefs = {
    kind: 'qatilo',
    eyeMat,
    auraRing: shell.auraRing,
    auraMat: shell.auraMat,
    gliderWings,
    scarfTailL,
    scarfTailR,
    flameGauntletMat,
    flameTipMats,
    flameTips,
  };

  return {
    group,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponMount: shell.weaponMount,
    weaponCategory: 'ar' as WeaponCategory,
    gliderMesh,
    backblingMount: shell.backblingMount,
    hitMaterials,
    shadowPlane: shell.shadowPlane,
    muzzlePoint: shell.muzzlePoint,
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
    trioSkinKind: 'qatilo',
    trioRefs,
  };
}

export function animateTrioSkinRig(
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
  const refs = rig.trioRefs;
  if (!refs) return;

  if (!rig.kuramaGliderMount) {
    rig.gliderMesh.visible = Boolean(state.gliding);
  }

  const stance = state.stance ?? 'stand';
  const recoil = state.recoilKick ?? 0;
  const anim = state.studioAnim;
  const isRun =
    anim === 'run' || anim === 'sprint' || anim === 'legend_run' || state.speed >= 7.5;
  const isWalk =
    anim === 'walk' || anim === 'street_walk' || (state.speed > 0.6 && state.speed < 7.5);
  const hasWeapon = !state.gliding && rig.weaponMount.children.length > 1;
  const pulse = Math.sin(time * 4.8);

  // Subtle breathing ground halo
  refs.auraRing.rotation.z = time * (isRun ? 2.2 : 0.7);
  refs.auraMat.opacity = state.inMatch ? 0.18 : 0.34 + pulse * 0.06;

  // Skin-specific secondary motion
  if (refs.kind === 'brazili' && refs.capePivot) {
    const capeWind = isRun ? 0.42 : isWalk ? 0.18 : 0.06;
    refs.capePivot.rotation.x = capeWind + Math.sin(time * (isRun ? 9 : 2.6)) * (isRun ? 0.11 : 0.035);
    refs.capePivot.rotation.z = Math.cos(time * 2.1) * 0.04;
  }

  if (refs.kind === 'qatilo') {
    const flutter = Math.sin(time * (isRun ? 10.5 : 3.2));
    if (refs.scarfTailL) {
      refs.scarfTailL.rotation.x = (isRun ? 0.32 : 0.06) + flutter * 0.09;
      refs.scarfTailL.rotation.z = flutter * 0.08;
    }
    if (refs.scarfTailR) {
      refs.scarfTailR.rotation.x = (isRun ? 0.28 : 0.04) - flutter * 0.08;
      refs.scarfTailR.rotation.z = -flutter * 0.06;
    }
    if (refs.flameGauntletMat) {
      refs.flameGauntletMat.emissiveIntensity = 1.45 + Math.sin(time * 7.2) * 0.38;
    }
    if (refs.flameTips && refs.flameTipMats) {
      for (let i = 0; i < refs.flameTips.length; i++) {
        const s = 0.88 + Math.sin(time * 9.5 + i * 1.4) * 0.22;
        refs.flameTips[i].scale.set(1, s, 1);
        refs.flameTipMats[i].opacity = 0.65 + Math.cos(time * 8 + i) * 0.2;
      }
    }
  }

  if (refs.kind === 'jallad') {
    const sway = Math.sin(time * (isRun ? 9.5 : 2.5)) * (isRun ? 0.08 : 0.015);
    if (refs.pocketFlapL) refs.pocketFlapL.rotation.z = 0.14 + sway;
    if (refs.pocketFlapR) refs.pocketFlapR.rotation.z = -0.14 - sway;
  }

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
  } else if (refs.kind === 'qatilo') {
    // Combat boxer stance showcasing glowing flame fists
    rig.body.position.y = 1.02 + Math.sin(time * 2.4) * 0.016;
    rig.body.rotation.set(0.02, 0, 0);
    rig.head.rotation.set(Math.sin(time * 1.2) * 0.025, Math.sin(time * 0.82) * 0.08, 0);
    rig.leftArm.rotation.set(-0.26, 0.14, -0.26);
    rig.rightArm.rotation.set(-0.28, -0.14, 0.26);
    rig.leftLeg.rotation.set(0.04, 0, -0.075);
    rig.rightLeg.rotation.set(-0.04, 0, 0.075);
  } else {
    // Confident standing lobby idle stance
    rig.body.position.y = 1.02 + Math.sin(time * 1.9) * 0.014;
    rig.body.rotation.set(0.01, 0, 0);
    rig.head.rotation.set(Math.sin(time * 1.0) * 0.02, Math.sin(time * 0.72) * 0.075, 0);
    rig.leftArm.rotation.set(-0.08, 0.08, -0.14);
    rig.rightArm.rotation.set(-0.08, -0.08, 0.14);
    rig.leftLeg.rotation.set(0.03, 0, -0.055);
    rig.rightLeg.rotation.set(-0.03, 0, 0.055);
  }

  if (hasWeapon && !state.gliding && stance !== 'swim') {
    rig.rightArm.rotation.set(
      -1.32 + (state.aimPitch ?? 0) * 0.7 - recoil * 0.28,
      -0.08,
      0.08,
    );
  }
}
