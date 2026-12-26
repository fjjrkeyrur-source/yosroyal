import * as THREE from 'three';
import { createContactShadowTexture } from './threeUtils';
import type { CharacterCustomization, WeaponCategory } from './types';
import type { HeroRig, StudioAnimMode } from './characterModel';

export type ItachiFormId = 'itachi_black' | 'itachi_white';

export interface ItachiRigRefs {
  form: ItachiFormId;
  cloakPanels: THREE.Group[];
  headbandTailL: THREE.Mesh;
  headbandTailR: THREE.Mesh;
  leftEyeMat: THREE.MeshBasicMaterial;
  rightEyeMat: THREE.MeshBasicMaterial;
  sharinganTex: THREE.CanvasTexture;
  mangekyoTex: THREE.CanvasTexture;
  sharinganActive: boolean;
  eyeSpinGroupL: THREE.Mesh;
  eyeSpinGroupR: THREE.Mesh;
  sharinganAuraRing: THREE.Mesh;
  genjutsuRing: THREE.Mesh;
  leftForearmPivot: THREE.Group;
  crowFlock: Array<{
    pivot: THREE.Group;
    wingL: THREE.Mesh;
    wingR: THREE.Mesh;
    angle: number;
    radius: number;
    height: number;
    speed: number;
    flapPhase: number;
  }>;
  susanooGroup: THREE.Group;
  susanooLeftArm: THREE.Group;
  susanooRightArm: THREE.Group;
  susanooBlade: THREE.Mesh;
  susanooMat: THREE.MeshStandardMaterial;
  susanooBladeMat: THREE.MeshStandardMaterial;
  susanooScale: number;
  // Form swap materials
  cloakMat: THREE.MeshStandardMaterial;
  collarMat: THREE.MeshStandardMaterial;
  liningMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  auraMat: THREE.MeshBasicMaterial;
  blackCloakTex: THREE.CanvasTexture;
  whiteCloakTex: THREE.CanvasTexture;
  crowMats: THREE.MeshStandardMaterial[];
  totsukaGroup?: THREE.Group;
  crowSpiritGroup?: THREE.Group;
  crowGliderWings?: THREE.Group[];
}

interface ItachiTextures {
  sharinganTex: THREE.CanvasTexture;
  mangekyoTex: THREE.CanvasTexture;
  blackCloakTex: THREE.CanvasTexture;
  whiteCloakTex: THREE.CanvasTexture;
  headbandTex: THREE.CanvasTexture;
  clothBumpTex: THREE.CanvasTexture;
}

let cachedTextures: ItachiTextures | null = null;

function drawAkatsukiCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  rot: number,
  fill: string,
  outline: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  ctx.beginPath();
  ctx.arc(-22, 4, 15, Math.PI * 0.5, Math.PI * 1.65);
  ctx.arc(0, -10, 19, Math.PI * 1.05, Math.PI * 1.95);
  ctx.arc(23, 2, 16, Math.PI * 1.4, Math.PI * 0.6);
  ctx.quadraticCurveTo(8, 20, -22, 18);
  ctx.closePath();

  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = outline;
  ctx.stroke();

  // Inner spiral swirl marks
  ctx.beginPath();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.2;
  ctx.arc(-10, 4, 6.5, 0.4, Math.PI * 1.4);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(10, 2, 5.5, Math.PI * 0.8, Math.PI * 2.1);
  ctx.stroke();

  ctx.restore();
}

function getItachiTextures(): ItachiTextures {
  if (cachedTextures) return cachedTextures;

  // 1. Classic 3-Tomoe Sharingan Eye Texture
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 256;
  shCanvas.height = 256;
  const sCtx = shCanvas.getContext('2d')!;
  const sg = sCtx.createRadialGradient(128, 128, 12, 128, 128, 124);
  sg.addColorStop(0, '#ff1f1f');
  sg.addColorStop(0.55, '#dc2626');
  sg.addColorStop(0.88, '#7f1d1d');
  sg.addColorStop(1, '#1a0202');
  sCtx.fillStyle = sg;
  sCtx.beginPath();
  sCtx.arc(128, 128, 124, 0, Math.PI * 2);
  sCtx.fill();

  sCtx.strokeStyle = '#090202';
  sCtx.lineWidth = 10;
  sCtx.beginPath();
  sCtx.arc(128, 128, 118, 0, Math.PI * 2);
  sCtx.stroke();
  sCtx.lineWidth = 5;
  sCtx.beginPath();
  sCtx.arc(128, 128, 72, 0, Math.PI * 2);
  sCtx.stroke();

  sCtx.fillStyle = '#060101';
  sCtx.beginPath();
  sCtx.arc(128, 128, 28, 0, Math.PI * 2);
  sCtx.fill();

  for (let i = 0; i < 3; i++) {
    sCtx.save();
    sCtx.translate(128, 128);
    sCtx.rotate((i * Math.PI * 2) / 3 - Math.PI / 2);
    sCtx.translate(0, -72);
    sCtx.fillStyle = '#050101';
    sCtx.beginPath();
    sCtx.arc(0, 0, 15, 0, Math.PI * 2);
    sCtx.fill();
    sCtx.beginPath();
    sCtx.moveTo(-6, -10);
    sCtx.quadraticCurveTo(22, -12, 24, 16);
    sCtx.quadraticCurveTo(10, 4, 2, 12);
    sCtx.closePath();
    sCtx.fill();
    sCtx.restore();
  }
  const sharinganTex = new THREE.CanvasTexture(shCanvas);
  sharinganTex.colorSpace = THREE.SRGBColorSpace;

  // 2. Itachi Mangekyo Sharingan 3-Blade Pinwheel Texture
  const mkCanvas = document.createElement('canvas');
  mkCanvas.width = 256;
  mkCanvas.height = 256;
  const mCtx = mkCanvas.getContext('2d')!;
  const mg = mCtx.createRadialGradient(128, 128, 16, 128, 128, 124);
  mg.addColorStop(0, '#ff3333');
  mg.addColorStop(0.65, '#b91c1c');
  mg.addColorStop(0.92, '#450a0a');
  mg.addColorStop(1, '#090202');
  mCtx.fillStyle = mg;
  mCtx.beginPath();
  mCtx.arc(128, 128, 124, 0, Math.PI * 2);
  mCtx.fill();

  mCtx.strokeStyle = '#050101';
  mCtx.lineWidth = 10;
  mCtx.beginPath();
  mCtx.arc(128, 128, 118, 0, Math.PI * 2);
  mCtx.stroke();

  for (let i = 0; i < 3; i++) {
    mCtx.save();
    mCtx.translate(128, 128);
    mCtx.rotate((i * Math.PI * 2) / 3);
    mCtx.fillStyle = '#050101';
    mCtx.beginPath();
    mCtx.moveTo(0, -110);
    mCtx.quadraticCurveTo(78, -58, 48, 22);
    mCtx.quadraticCurveTo(18, 52, -32, 34);
    mCtx.quadraticCurveTo(6, -18, 0, -110);
    mCtx.closePath();
    mCtx.fill();
    mCtx.restore();
  }
  mCtx.fillStyle = '#ff4444';
  mCtx.beginPath();
  mCtx.arc(128, 128, 14, 0, Math.PI * 2);
  mCtx.fill();
  const mangekyoTex = new THREE.CanvasTexture(mkCanvas);
  mangekyoTex.colorSpace = THREE.SRGBColorSpace;

  // 3. Black Akatsuki Silk Cloak Fabric Texture (subtle fine weave + clean spaced red clouds)
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512;
  bCanvas.height = 512;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#0d0e13';
  bCtx.fillRect(0, 0, 512, 512);
  bCtx.strokeStyle = 'rgba(255,255,255,0.03)';
  bCtx.lineWidth = 1.5;
  for (let y = 0; y < 512; y += 5) {
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(512, y);
    bCtx.stroke();
  }
  drawAkatsukiCloud(bCtx, 115, 115, 1.05, -0.14, '#c81e1e', '#f8fafc');
  drawAkatsukiCloud(bCtx, 385, 155, 0.98, 0.18, '#b91c1c', '#f1f5f9');
  drawAkatsukiCloud(bCtx, 250, 290, 1.12, -0.06, '#dc2626', '#ffffff');
  drawAkatsukiCloud(bCtx, 110, 415, 0.95, 0.16, '#b91c1c', '#f1f5f9');
  drawAkatsukiCloud(bCtx, 405, 420, 1.02, -0.16, '#c81e1e', '#ffffff');
  const blackCloakTex = new THREE.CanvasTexture(bCanvas);
  blackCloakTex.colorSpace = THREE.SRGBColorSpace;
  blackCloakTex.wrapS = THREE.RepeatWrapping;
  blackCloakTex.wrapT = THREE.RepeatWrapping;

  // 4. White Royal Itachi Cloak Fabric Texture
  const wCanvas = document.createElement('canvas');
  wCanvas.width = 512;
  wCanvas.height = 512;
  const wCtx = wCanvas.getContext('2d')!;
  wCtx.fillStyle = '#eef0f5';
  wCtx.fillRect(0, 0, 512, 512);
  wCtx.strokeStyle = 'rgba(15,23,42,0.04)';
  wCtx.lineWidth = 1.5;
  for (let y = 0; y < 512; y += 5) {
    wCtx.beginPath();
    wCtx.moveTo(0, y);
    wCtx.lineTo(512, y);
    wCtx.stroke();
  }
  drawAkatsukiCloud(wCtx, 115, 115, 1.05, -0.14, '#111827', '#dc2626');
  drawAkatsukiCloud(wCtx, 385, 155, 0.98, 0.18, '#1f2937', '#ef4444');
  drawAkatsukiCloud(wCtx, 250, 290, 1.12, -0.06, '#0f172a', '#dc2626');
  drawAkatsukiCloud(wCtx, 110, 415, 0.95, 0.16, '#111827', '#dc2626');
  drawAkatsukiCloud(wCtx, 405, 420, 1.02, -0.16, '#1f2937', '#dc2626');
  const whiteCloakTex = new THREE.CanvasTexture(wCanvas);
  whiteCloakTex.colorSpace = THREE.SRGBColorSpace;
  whiteCloakTex.wrapS = THREE.RepeatWrapping;
  whiteCloakTex.wrapT = THREE.RepeatWrapping;

  // 5. Brushed Steel Slashed Rogue Ninja Headband Plate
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
  hCtx.strokeStyle = '#1e293b';
  hCtx.lineWidth = 4;
  hCtx.beginPath();
  hCtx.arc(128, 48, 22, 0.3, Math.PI * 1.9);
  hCtx.stroke();
  hCtx.beginPath();
  hCtx.moveTo(148, 36);
  hCtx.lineTo(164, 24);
  hCtx.stroke();
  // Iconic horizontal rogue ninja slash groove
  hCtx.strokeStyle = '#09090b';
  hCtx.lineWidth = 7;
  hCtx.beginPath();
  hCtx.moveTo(28, 52);
  hCtx.lineTo(228, 44);
  hCtx.stroke();
  hCtx.strokeStyle = '#f8fafc';
  hCtx.lineWidth = 2;
  hCtx.beginPath();
  hCtx.moveTo(28, 56);
  hCtx.lineTo(228, 48);
  hCtx.stroke();

  const headbandTex = new THREE.CanvasTexture(hCanvas);
  headbandTex.colorSpace = THREE.SRGBColorSpace;

  // 6. Subtle Micro-Weave Cloth Bump Map
  const bmCanvas = document.createElement('canvas');
  bmCanvas.width = 128;
  bmCanvas.height = 128;
  const bmCtx = bmCanvas.getContext('2d')!;
  bmCtx.fillStyle = '#808080';
  bmCtx.fillRect(0, 0, 128, 128);
  bmCtx.fillStyle = '#929292';
  for (let y = 0; y < 128; y += 4) {
    for (let x = (y % 8 === 0 ? 0 : 2); x < 128; x += 4) {
      bmCtx.fillRect(x, y, 2, 2);
    }
  }
  const clothBumpTex = new THREE.CanvasTexture(bmCanvas);
  clothBumpTex.wrapS = THREE.RepeatWrapping;
  clothBumpTex.wrapT = THREE.RepeatWrapping;
  clothBumpTex.repeat.set(6, 6);

  cachedTextures = {
    sharinganTex,
    mangekyoTex,
    blackCloakTex,
    whiteCloakTex,
    headbandTex,
    clothBumpTex,
  };
  return cachedTextures;
}

function buildCrowMesh(mat: THREE.MeshStandardMaterial): {
  pivot: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
} {
  const pivot = new THREE.Group();
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.23, 6), mat);
  body.rotation.x = Math.PI / 2;
  pivot.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), mat);
  head.position.set(0, 0.024, 0.105);
  pivot.add(head);

  const beak = new THREE.Mesh(
    new THREE.ConeGeometry(0.016, 0.055, 5),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 }),
  );
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.02, 0.155);
  pivot.add(beak);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), eyeMat);
  eyeL.position.set(-0.026, 0.038, 0.13);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.026;
  pivot.add(eyeL, eyeR);

  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.04);
  wingShape.quadraticCurveTo(0.16, 0.09, 0.27, -0.02);
  wingShape.lineTo(0.13, -0.08);
  wingShape.lineTo(0, -0.04);
  wingShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.012, bevelEnabled: false });
  wingGeo.rotateX(Math.PI / 2);

  const wingL = new THREE.Mesh(wingGeo, mat);
  wingL.position.set(0.024, 0.02, 0.02);
  pivot.add(wingL);

  const wingR = new THREE.Mesh(wingGeo, mat);
  wingR.scale.x = -1;
  wingR.position.set(-0.024, 0.02, 0.02);
  pivot.add(wingR);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.014, 0.13), mat);
  tail.position.set(0, 0, -0.145);
  tail.rotation.x = 0.12;
  pivot.add(tail);

  return { pivot, wingL, wingR };
}

function buildSusanooWarrior(): {
  susanooGroup: THREE.Group;
  susanooLeftArm: THREE.Group;
  susanooRightArm: THREE.Group;
  susanooBlade: THREE.Mesh;
  susanooMat: THREE.MeshStandardMaterial;
  susanooBladeMat: THREE.MeshStandardMaterial;
} {
  const susanooGroup = new THREE.Group();
  susanooGroup.position.set(0, 0.2, -0.88);
  susanooGroup.scale.setScalar(0.001);
  susanooGroup.visible = false;

  const susanooMat = new THREE.MeshStandardMaterial({
    color: 0xa855f7,
    emissive: 0xc026d3,
    emissiveIntensity: 1.5,
    transparent: true,
    opacity: 0.42,
    roughness: 0.18,
    metalness: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const susanooEdgeMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });

  const susanooBladeMat = new THREE.MeshStandardMaterial({
    color: 0xff4d4d,
    emissive: 0xef4444,
    emissiveIntensity: 2.3,
    transparent: true,
    opacity: 0.78,
    roughness: 0.1,
    depthWrite: false,
  });

  const torsoCore = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.62, 1.85, 8), susanooMat);
  torsoCore.position.y = 1.65;
  susanooGroup.add(torsoCore);

  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(0.86 - i * 0.08, 0.065, 8, 20, Math.PI * 1.45),
      susanooEdgeMat,
    );
    rib.position.y = 1.15 + i * 0.28;
    rib.rotation.x = Math.PI / 2;
    rib.rotation.z = Math.PI * 0.78;
    susanooGroup.add(rib);
  }

  const pauldronGeo = new THREE.ConeGeometry(0.68, 0.95, 5);
  const pL = new THREE.Mesh(pauldronGeo, susanooMat);
  pL.position.set(-1.18, 2.35, 0);
  pL.rotation.z = 0.72;
  const pR = pL.clone();
  pR.position.x = 1.18;
  pR.rotation.z = -0.72;
  susanooGroup.add(pL, pR);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 3.05, 0.1);
  const helm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), susanooMat);
  helm.scale.set(0.95, 1.15, 0.92);
  headGroup.add(helm);

  const hornGeo = new THREE.ConeGeometry(0.14, 0.85, 5);
  const hornL = new THREE.Mesh(hornGeo, susanooEdgeMat);
  hornL.position.set(-0.42, 0.52, 0.15);
  hornL.rotation.z = 0.52;
  const hornR = hornL.clone();
  hornR.position.x = 0.42;
  hornR.rotation.z = -0.52;
  headGroup.add(hornL, hornR);

  const susEyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const sEyeL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.1), susEyeMat);
  sEyeL.position.set(-0.18, 0.08, 0.5);
  sEyeL.rotation.z = -0.18;
  const sEyeR = sEyeL.clone();
  sEyeR.position.x = 0.18;
  sEyeR.rotation.z = 0.18;
  headGroup.add(sEyeL, sEyeR);
  susanooGroup.add(headGroup);

  const susanooLeftArm = new THREE.Group();
  susanooLeftArm.position.set(-1.18, 2.25, 0.15);
  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 1.55, 6), susanooMat);
  armL.position.y = -0.7;
  susanooLeftArm.add(armL);
  susanooGroup.add(susanooLeftArm);

  const susanooRightArm = new THREE.Group();
  susanooRightArm.position.set(1.18, 2.25, 0.15);
  const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 1.55, 6), susanooMat);
  armR.position.y = -0.7;
  susanooRightArm.add(armR);

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.lineTo(0.22, 0.45);
  bladeShape.lineTo(0.14, 2.85);
  bladeShape.lineTo(0, 3.35);
  bladeShape.lineTo(-0.14, 2.85);
  bladeShape.lineTo(-0.22, 0.45);
  bladeShape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.06, bevelEnabled: false });
  const susanooBlade = new THREE.Mesh(bladeGeo, susanooBladeMat);
  susanooBlade.position.set(0.1, -1.25, 0.4);
  susanooBlade.rotation.x = 0.65;
  susanooRightArm.add(susanooBlade);
  susanooGroup.add(susanooRightArm);

  return {
    susanooGroup,
    susanooLeftArm,
    susanooRightArm,
    susanooBlade,
    susanooMat,
    susanooBladeMat,
  };
}

export function applyItachiForm(rig: HeroRig, form: ItachiFormId) {
  const refs = rig.itachiRefs;
  if (!refs) return;
  refs.form = form;
  const isWhite = form === 'itachi_white';

  refs.cloakMat.map = isWhite ? refs.whiteCloakTex : refs.blackCloakTex;
  refs.cloakMat.color.setHex(isWhite ? 0xf8fafc : 0xffffff);
  refs.cloakMat.roughness = isWhite ? 0.36 : 0.62;
  refs.cloakMat.metalness = isWhite ? 0.16 : 0.08;
  refs.cloakMat.needsUpdate = true;

  refs.collarMat.color.setHex(isWhite ? 0xf1f5f9 : 0x0d0e13);
  refs.liningMat.color.setHex(isWhite ? 0x111827 : 0x991b1b);
  refs.hairMat.color.setHex(isWhite ? 0x1e2430 : 0x090a0e);
  refs.auraMat.color.setHex(isWhite ? 0xe2e8f0 : 0xdc2626);

  refs.crowMats.forEach((m, i) => {
    if (isWhite && i % 2 === 0) {
      m.color.setHex(0xe5e7eb);
      m.emissive.setHex(0x64748b);
      m.emissiveIntensity = 0.18;
    } else {
      m.color.setHex(0x0c0d12);
      m.emissive.setHex(0x000000);
      m.emissiveIntensity = 0;
    }
  });
}

export function buildItachiHeroRig(opts: {
  pickaxeId?: string;
  backblingId?: string;
  gliderId?: string;
  showShadow?: boolean;
  custom?: CharacterCustomization;
}): HeroRig {
  const tex = getItachiTextures();
  const custom = opts.custom ?? {};
  const form: ItachiFormId = custom.skinStyleVariant === 'itachi_white' ? 'itachi_white' : 'itachi_black';
  const isWhite = form === 'itachi_white';

  const group = new THREE.Group();
  // Match canonical game character skeleton height: body sits at y = 1.02 so soles touch y = 0 flush!
  const body = new THREE.Group();
  body.position.y = 1.02;
  group.add(body);

  // Tailored PBR Materials with fabric micro-bump texture
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xe6cbb9,
    roughness: 0.54,
    metalness: 0.02,
  });
  const meshArmorMat = new THREE.MeshStandardMaterial({
    color: 0x161822,
    roughness: 0.82,
    metalness: 0.14,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x131620,
    bumpMap: tex.clothBumpTex,
    bumpScale: 0.008,
    roughness: 0.78,
    metalness: 0.08,
  });
  const cloakMat = new THREE.MeshStandardMaterial({
    map: isWhite ? tex.whiteCloakTex : tex.blackCloakTex,
    bumpMap: tex.clothBumpTex,
    bumpScale: 0.012,
    color: 0xffffff,
    roughness: isWhite ? 0.36 : 0.6,
    metalness: isWhite ? 0.16 : 0.08,
    side: THREE.DoubleSide,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0xf1f5f9 : 0x0d0e13,
    bumpMap: tex.clothBumpTex,
    bumpScale: 0.01,
    roughness: 0.52,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const liningMat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0x111827 : 0x991b1b,
    roughness: 0.5,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0x1e2430 : 0x090a0e,
    roughness: 0.42,
    metalness: 0.22,
  });
  const headbandClothMat = new THREE.MeshStandardMaterial({
    color: 0x11151d,
    bumpMap: tex.clothBumpTex,
    bumpScale: 0.008,
    roughness: 0.68,
    metalness: 0.12,
  });
  const headbandPlateMat = new THREE.MeshStandardMaterial({
    map: tex.headbandTex,
    roughness: 0.24,
    metalness: 0.9,
  });
  const sandalMat = new THREE.MeshStandardMaterial({
    color: 0x151822,
    roughness: 0.58,
    metalness: 0.18,
  });
  const bandageMat = new THREE.MeshStandardMaterial({
    color: 0xd6dae2,
    bumpMap: tex.clothBumpTex,
    bumpScale: 0.008,
    roughness: 0.84,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x1d1a1f,
    roughness: 0.45,
    metalness: 0.28,
  });
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.75,
    metalness: 0.82,
    roughness: 0.18,
  });
  const nailMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b2e,
    roughness: 0.35,
    metalness: 0.2,
  });
  const hitMaterials: THREE.MeshStandardMaterial[] = [
    skinMat,
    cloakMat,
    collarMat,
    pantsMat,
    hairMat,
  ];

  // Ground contact shadow flush at y = 0.012
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.72, 1.72),
    new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      opacity: opts.showShadow === false ? 0 : 0.72,
      depthWrite: false,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.012;
  group.add(shadowPlane);

  // 1. SLEEK ATHLETIC SHINOBI LEGS & SANDALS (Pivoted cleanly at body y = 0, boots touch y = -1.02!)
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.135, 0, 0);

    // Tapered athletic thigh (Capsule matches game rig proportions smoothly)
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.098, 0.32, 8, 14), pantsMat);
    thigh.position.y = -0.25;
    thigh.castShadow = true;
    leg.add(thigh);

    // Classic ANBU/Shinobi Thigh Bandage + Leather Kunai Holster on Right Thigh
    if (side === 1) {
      const thighWrap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.103, 0.098, 0.085, 14),
        bandageMat,
      );
      thighWrap.position.y = -0.24;
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.13, 0.095), leatherMat);
      pouch.position.set(0.098, -0.24, 0);
      const pouchFlap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.036, 0.1), leatherMat);
      pouchFlap.position.set(0.1, -0.185, 0);
      leg.add(thighWrap, pouch, pouchFlap);
    }

    // Fitted athletic shin + lower ANBU cloth wrap
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.3, 8, 14), pantsMat);
    shin.position.y = -0.64;
    shin.castShadow = true;
    leg.add(shin);

    // Fitted lower-calf shinobi leg guard wrap (tapered cylinder hugging the calf)
    const shinWrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.084, 0.068, 0.24, 14),
      sandalMat,
    );
    shinWrap.position.y = -0.76;
    const ankleBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.076, 0.076, 0.05, 14),
      bandageMat,
    );
    ankleBand.position.y = -0.89;
    leg.add(shinWrap, ankleBand);

    // Tailored Open-Toe Shinobi Sandals resting cleanly at y = -1.02 (world y = 0!)
    const footSole = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.038, 0.265), leatherMat);
    footSole.position.set(0, -1.001, 0.052);
    const heelCup = new THREE.Mesh(new THREE.BoxGeometry(0.126, 0.09, 0.135), sandalMat);
    heelCup.position.set(0, -0.945, -0.015);
    const strapArch = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.045, 0.085), sandalMat);
    strapArch.position.set(0, -0.955, 0.07);
    const toes = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.038, 0.065), skinMat);
    toes.position.set(0, -0.966, 0.15);
    const sandalCap = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.018, 0.07), sandalMat);
    sandalCap.position.set(0, -0.985, 0.152);
    leg.add(footSole, heelCup, strapArch, toes, sandalCap);

    return leg;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  body.add(leftLeg, rightLeg);

  // 2. PELVIS + CONTOURED WAISTBELT (Inside `body` at y = 0.04, fits pants seamlessly)
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.205, 0.22, 16), pantsMat);
  pelvis.position.set(0, 0.03, 0);
  pelvis.scale.set(1.06, 1, 0.72);
  pelvis.userData.isPelvis = true;
  body.add(pelvis);

  const waistBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.204, 0.204, 0.06, 18), leatherMat);
  waistBelt.position.set(0, 0.11, 0);
  waistBelt.scale.set(1.06, 1, 0.74);
  body.add(waistBelt);

  // 3. INNER SHINOBI MESH UNDERSHIRT & TAILORED AKATSUKI OVERCOAT TORSO (NO protruding boxes!)
  // Smooth inner shirt visible in the open V-collar
  const innerChest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.185, 0.18, 0.48, 16),
    meshArmorMat,
  );
  innerChest.position.set(0, 0.42, 0.01);
  innerChest.scale.set(1.02, 1, 0.74);
  body.add(innerChest);

  // Sculpted Akatsuki Coat Torso (wraps smoothly around back/sides/chest with real front opening)
  const coatBackChest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.242, 0.226, 0.56, 22, 1, false, 0.36, Math.PI * 2 - 0.72),
    cloakMat,
  );
  coatBackChest.position.set(0, 0.4, 0);
  coatBackChest.scale.set(1.1, 1, 0.8);
  body.add(coatBackChest);

  // Crisp Overlapping Coat Front Closure + Center Placket (from waist y=0.12 to mid-sternum y=0.52)
  const lowerClosure = new THREE.Mesh(
    new THREE.CylinderGeometry(0.236, 0.226, 0.38, 16, 1, false, -0.45, 0.9),
    cloakMat,
  );
  lowerClosure.position.set(0, 0.31, 0);
  lowerClosure.scale.set(1.1, 1, 0.8);
  body.add(lowerClosure);

  // Clean Red Inner Placket Trim framing the V-opening (follows coat contour smoothly)
  const centerSeam = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.4, 0.014), liningMat);
  centerSeam.position.set(0, 0.31, 0.185);
  body.add(centerSeam);
  for (const s of [-1, 1] as const) {
    const lapelEdge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.22, 0.018), liningMat);
    lapelEdge.position.set(s * 0.056, 0.58, 0.172);
    lapelEdge.rotation.z = s * -0.46;
    body.add(lapelEdge);
  }

  // Smooth Rounded Shoulder Yoke (bridges chest & upper arms seamlessly with zero hollow gaps)
  const shoulderYoke = new THREE.Mesh(new THREE.CapsuleGeometry(0.118, 0.34, 8, 14), cloakMat);
  shoulderYoke.rotation.z = Math.PI / 2;
  shoulderYoke.position.set(0, 0.62, -0.01);
  shoulderYoke.scale.set(1, 1, 1.15);
  body.add(shoulderYoke);

  // 4. STRUCTURED DOUBLE-WALLED HIGH AKATSUKI COLLAR (Framing neck & chin cleanly!)
  const collarOuterWall = new THREE.Mesh(
    new THREE.CylinderGeometry(0.228, 0.198, 0.21, 22, 1, true, 0.36, Math.PI * 2 - 0.72),
    collarMat,
  );
  collarOuterWall.position.set(0, 0.735, -0.008);
  collarOuterWall.scale.set(1.06, 1, 0.86);
  body.add(collarOuterWall);

  const collarInnerWall = new THREE.Mesh(
    new THREE.CylinderGeometry(0.218, 0.19, 0.205, 22, 1, true, 0.36, Math.PI * 2 - 0.72),
    liningMat,
  );
  collarInnerWall.position.set(0, 0.735, -0.008);
  collarInnerWall.scale.set(1.05, 1, 0.85);
  body.add(collarInnerWall);

  // Rolled Top Collar Rim aligned flush around the top edge of the collar
  const collarTopRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.223, 0.011, 8, 28, Math.PI * 2 - 0.72),
    collarMat,
  );
  collarTopRim.rotation.z = Math.PI * 0.5 + 0.36;
  const collarRimPitch = new THREE.Group();
  collarRimPitch.rotation.x = Math.PI / 2;
  collarRimPitch.add(collarTopRim);
  const collarRimWrap = new THREE.Group();
  collarRimWrap.position.set(0, 0.84, -0.008);
  collarRimWrap.scale.set(1.055, 1, 0.855);
  collarRimWrap.add(collarRimPitch);
  body.add(collarRimWrap);

  // 5. SEAMLESS CURVED TAILORED LOWER COAT SKIRT (No floating flat polygons!)
  const cloakPanels: THREE.Group[] = [];
  const makeCurvedSkirtPanel = (thetaStart: number, thetaLen: number, flareZ = 0) => {
    const piv = new THREE.Group();
    piv.position.set(0, 0.14, 0);
    const arcGeo = new THREE.CylinderGeometry(
      0.226,
      0.325,
      0.78,
      14,
      1,
      true,
      thetaStart,
      thetaLen,
    );
    const outerMesh = new THREE.Mesh(arcGeo, cloakMat);
    outerMesh.position.y = -0.39;
    outerMesh.scale.set(1.1, 1, 0.82);

    const innerGeo = new THREE.CylinderGeometry(
      0.221,
      0.319,
      0.77,
      14,
      1,
      true,
      thetaStart,
      thetaLen,
    );
    const innerMesh = new THREE.Mesh(innerGeo, liningMat);
    innerMesh.position.y = -0.39;
    innerMesh.scale.set(1.09, 1, 0.81);

    piv.rotation.z = flareZ;
    piv.add(outerMesh, innerMesh);
    body.add(piv);
    cloakPanels.push(piv);
    return piv;
  };
  // Back sweep + left side + right side + parted front coat tails (seamless wrap from waist!)
  makeCurvedSkirtPanel(Math.PI * 0.68, Math.PI * 0.64, 0); // Center-back tail
  makeCurvedSkirtPanel(Math.PI * 0.24, Math.PI * 0.45, 0); // Right side coat drape
  makeCurvedSkirtPanel(-Math.PI * 0.69, Math.PI * 0.45, 0); // Left side coat drape
  makeCurvedSkirtPanel(0.055, Math.PI * 0.24 - 0.05, 0); // Front-right coat skirt
  makeCurvedSkirtPanel(-Math.PI * 0.24, Math.PI * 0.24 - 0.05, 0); // Front-left coat skirt

  // 6. TAILORED AKATSUKI SLEEVES + ELBOW JOINT + NATURAL ARMS + 5-FINGERED HANDS + SCARLET RING
  const buildArm = (side: -1 | 1): { arm: THREE.Group; forearmPivot: THREE.Group } => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.28, 0.6, 0);

    // Shoulder seam cap seamlessly joining torso
    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.102, 14, 14), cloakMat);
    shoulderCap.scale.set(1.0, 1.02, 0.94);
    arm.add(shoulderCap);

    // Upper sleeve
    const upperSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.106, 0.21, 14),
      cloakMat,
    );
    upperSleeve.position.y = -0.105;
    upperSleeve.castShadow = true;
    arm.add(upperSleeve);

    // Elbow & Lower Forearm Pivot (enables authentic tucked-arm Akatsuki idle without chest clipping!)
    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(0, -0.21, 0);
    arm.add(forearmPivot);

    const lowerSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.132, 0.22, 14),
      cloakMat,
    );
    lowerSleeve.position.y = -0.11;
    lowerSleeve.castShadow = true;
    forearmPivot.add(lowerSleeve);

    // Crisp Dark Inner Sleeve Interior & Stitched Red Cuff Trim
    const cuffRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.129, 0.011, 8, 18),
      liningMat,
    );
    cuffRim.rotation.x = Math.PI / 2;
    cuffRim.position.y = -0.22;
    forearmPivot.add(cuffRim);

    const cuffVoid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.116, 0.116, 0.02, 12),
      meshArmorMat,
    );
    cuffVoid.position.y = -0.215;
    forearmPivot.add(cuffVoid);

    // Natural Forearm Wrist Emerging from Sleeve
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.12, 10), skinMat);
    wrist.position.y = -0.24;
    forearmPivot.add(wrist);

    // Articulated Sculpted Hand (Palm + Thumb + 4 Fingers + Dark Nails + Akatsuki Ring)
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.315, 0.01);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.082, 0.038), skinMat);
    handGroup.add(palm);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.034, 4, 8), skinMat);
    thumb.position.set(side * -0.042, -0.01, 0.018);
    thumb.rotation.z = side * 0.45;
    thumb.rotation.x = 0.25;
    handGroup.add(thumb);

    for (let f = 0; f < 4; f++) {
      const fx = (f - 1.5) * 0.017;
      const fLen = f === 1 || f === 2 ? 0.052 : 0.042;
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, fLen, 4, 6), skinMat);
      finger.position.set(fx, -0.058, 0.005);
      finger.rotation.x = 0.14;
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.012, 0.012), nailMat);
      tip.position.set(fx, -0.082, 0.012);
      handGroup.add(finger, tip);

      // Iconic Crimson Akatsuki Ring on right ring finger (f === 2 on right hand)
      if (side === 1 && f === 2) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0045, 6, 12), ringMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(fx, -0.054, 0.005);
        handGroup.add(ring);
      }
    }
    forearmPivot.add(handGroup);

    return { arm, forearmPivot };
  };
  const { arm: leftArm, forearmPivot: leftForearmPivot } = buildArm(-1);
  const { arm: rightArm } = buildArm(1);
  body.add(leftArm, rightArm);

  // Weapon mount aligned with canonical grip coordinates!
  const weaponMount = new THREE.Group();
  weaponMount.position.set(-0.008, -0.522, 0.024);
  rightArm.add(weaponMount);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.12, 0.72);
  weaponMount.add(muzzlePoint);

  // 7. SCULPTED ANIME HEAD, SHARINGAN EYES, TEAR-TROUGH LINES & SLEEK HAIR
  const head = new THREE.Group();
  head.position.set(0, 0.78, 0);
  body.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.084, 0.16, 12), skinMat);
  neck.position.set(0, -0.07, 0);
  head.add(neck);

  // Smooth Cranium + Sculpted Anime Jawline
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.162, 24, 24), skinMat);
  skull.position.y = 0.095;
  skull.scale.set(0.88, 1.0, 0.94);
  head.add(skull);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.126, 18, 16), skinMat);
  jaw.position.set(0, 0.028, 0.024);
  jaw.scale.set(0.82, 0.88, 0.84);
  head.add(jaw);

  // Sculpted Ears
  for (const s of [-1, 1] as const) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), skinMat);
    ear.scale.set(0.55, 1.15, 0.72);
    ear.position.set(s * 0.142, 0.08, -0.005);
    head.add(ear);
  }

  // Subtle tapered nose & calm composed mouth
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.044, 5), skinMat);
  nose.position.set(0, 0.072, 0.148);
  nose.rotation.x = 0.35;
  head.add(nose);

  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.048, 0.008, 0.012),
    new THREE.MeshBasicMaterial({ color: 0x7c4d3e }),
  );
  mouth.position.set(0, 0.022, 0.132);
  head.add(mouth);

  // Signature Itachi Tear-Trough Creases neatly tracing down along the cheek surface
  const lineMat = new THREE.MeshBasicMaterial({ color: 0x5c372e });
  for (const s of [-1, 1] as const) {
    const crease = new THREE.Mesh(new THREE.BoxGeometry(0.0065, 0.052, 0.008), lineMat);
    crease.position.set(s * 0.036, 0.062, 0.144);
    crease.rotation.set(0.18, s * 0.18, s * 0.24);
    head.add(crease);
  }

  // Expressive Eye Sockets + White Sclera + Spinning Sharingan/Mangekyo + Upper Lash Frame!
  const leftEyeMat = new THREE.MeshBasicMaterial({ map: tex.sharinganTex });
  const rightEyeMat = new THREE.MeshBasicMaterial({ map: tex.sharinganTex });
  const scleraMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const lashMat = new THREE.MeshBasicMaterial({ color: 0x09090d });

  const makeEye = (side: -1 | 1, irisMat: THREE.MeshBasicMaterial) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.052, 0.095, 0.145);
    eyeGroup.rotation.y = side * 0.24;

    const sclera = new THREE.Mesh(new THREE.PlaneGeometry(0.044, 0.021), scleraMat);
    eyeGroup.add(sclera);

    const iris = new THREE.Mesh(new THREE.CircleGeometry(0.0125, 18), irisMat);
    iris.position.z = 0.002;
    eyeGroup.add(iris);

    const upperLash = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.0055, 0.005), lashMat);
    upperLash.position.set(0, 0.011, 0.003);
    upperLash.rotation.z = side * 0.1;
    eyeGroup.add(upperLash);

    head.add(eyeGroup);
    return iris;
  };
  const eyeSpinGroupL = makeEye(-1, leftEyeMat);
  const eyeSpinGroupR = makeEye(1, rightEyeMat);

  // Calm stern eyebrows flush along brow ridge
  const browGeo = new THREE.BoxGeometry(0.05, 0.009, 0.012);
  const browL = new THREE.Mesh(browGeo, hairMat);
  browL.position.set(-0.054, 0.125, 0.143);
  browL.rotation.z = -0.14;
  browL.rotation.y = -0.2;
  const browR = new THREE.Mesh(browGeo, hairMat);
  browR.position.set(0.054, 0.125, 0.143);
  browR.rotation.z = 0.14;
  browR.rotation.y = 0.2;
  head.add(browL, browR);

  // Fitted Rogue Ninja Headband + Curved Steel Plate + Back Flowing Ties
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.148, 0.054, 24), headbandClothMat);
  band.position.set(0, 0.168, -0.002);
  band.scale.set(0.9, 1, 0.98);
  head.add(band);

  // Curved steel plate matching forehead arc!
  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.151, 0.151, 0.046, 14, 1, true, -0.44, 0.88),
    headbandPlateMat,
  );
  plate.position.set(0, 0.168, 0.002);
  plate.scale.set(0.9, 1, 0.98);
  head.add(plate);

  const tailGeo = new THREE.BoxGeometry(0.036, 0.24, 0.009);
  const headbandTailL = new THREE.Mesh(tailGeo, headbandClothMat);
  headbandTailL.position.set(-0.028, 0.08, -0.185);
  headbandTailL.rotation.set(0.42, 0, -0.16);
  const headbandTailR = new THREE.Mesh(tailGeo, headbandClothMat);
  headbandTailR.position.set(0.028, 0.08, -0.185);
  headbandTailR.rotation.set(0.38, 0, 0.16);
  head.add(headbandTailL, headbandTailR);

  // Layered Long Raven Hair (smooth fitted dome + cheek bangs hugging temple cleanly + low ponytail!)
  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.168, 20, 20, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat,
  );
  hairCrown.position.set(0, 0.118, -0.008);
  hairCrown.scale.set(0.91, 1.0, 0.99);
  head.add(hairCrown);

  // Center subtle forehead bangs parting over headband
  for (const s of [-1, 1] as const) {
    const bang = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.105, 6), hairMat);
    bang.position.set(s * 0.032, 0.172, 0.145);
    bang.rotation.set(0.18, 0, s * -0.25 + Math.PI);
    head.add(bang);
  }

  // Sculpted Cheek-Framing Side Locks hugging jawline nicely
  for (const s of [-1, 1] as const) {
    const cheekLock = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.19, 6, 8), hairMat);
    cheekLock.position.set(s * 0.108, 0.045, 0.102);
    cheekLock.rotation.set(0.06, 0, s * -0.14);
    head.add(cheekLock);

    const lowerTip = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.12, 6), hairMat);
    lowerTip.position.set(s * 0.095, -0.085, 0.105);
    lowerTip.rotation.set(Math.PI + 0.08, 0, s * -0.18);
    head.add(lowerTip);
  }

  // Back spiky swept hair crown + low bound ponytail
  for (let i = 0; i < 7; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.17, 6), hairMat);
    const a = (i / 6 - 0.5) * 2.0;
    spike.position.set(Math.sin(a) * 0.12, 0.11, -Math.cos(a) * 0.125);
    spike.rotation.set(-0.92, 0, -a * 0.42);
    head.add(spike);
  }

  const hairTailPivot = new THREE.Group();
  hairTailPivot.position.set(0, 0.03, -0.155);
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.009, 8, 12), liningMat);
  hairTailPivot.add(tie);
  const ponytail = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.34, 8), hairMat);
  ponytail.position.set(0, -0.16, -0.035);
  ponytail.rotation.x = Math.PI + 0.16;
  hairTailPivot.add(ponytail);
  head.add(hairTailPivot);

  // 8. SHARINGAN & GENJUTSU AURA RINGS (positioned cleanly in `body` / `group` space)
  const auraMat = new THREE.MeshBasicMaterial({
    color: isWhite ? 0xe2e8f0 : 0xdc2626,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const sharinganAuraRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.014, 10, 48), auraMat);
  sharinganAuraRing.position.set(0, 0.85, -0.14);
  sharinganAuraRing.visible = false;
  body.add(sharinganAuraRing);

  const genjutsuRing = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.02, 10, 48), auraMat);
  genjutsuRing.rotation.x = Math.PI / 2;
  genjutsuRing.position.set(0, 0.04, 0);
  group.add(genjutsuRing);

  // 9. 8 ARTICULATED ORBITING 3D CROWS
  const crowFlock: ItachiRigRefs['crowFlock'] = [];
  const crowMats: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 8; i++) {
    const cm = new THREE.MeshStandardMaterial({
      color: isWhite && i % 2 === 0 ? 0xe5e7eb : 0x0c0d12,
      roughness: 0.45,
      metalness: 0.25,
    });
    crowMats.push(cm);
    const { pivot, wingL, wingR } = buildCrowMesh(cm);
    group.add(pivot);
    crowFlock.push({
      pivot,
      wingL,
      wingR,
      angle: (i / 8) * Math.PI * 2,
      radius: 0.92 + (i % 3) * 0.24,
      height: 0.95 + (i % 4) * 0.3,
      speed: 0.72 + (i % 3) * 0.22,
      flapPhase: i * 1.15,
    });
  }

  // 10. COLOSSAL TRANSLUCENT SUSANOO WARRIOR
  const {
    susanooGroup,
    susanooLeftArm,
    susanooRightArm,
    susanooBlade,
    susanooMat,
    susanooBladeMat,
  } = buildSusanooWarrior();
  group.add(susanooGroup);

  // Back Bling Mount (flush cleanly against back of cloak at y = 0.46!)
  const backblingMount = new THREE.Group();
  backblingMount.position.set(0, 0.46, -0.21);
  body.add(backblingMount);

  let crowSpiritGroup: THREE.Group | undefined;
  if (opts.backblingId === 'back_crow_spirit') {
    crowSpiritGroup = new THREE.Group();
    const backRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.02, 10, 32),
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0xef4444,
        emissiveIntensity: 1.2,
      }),
    );
    crowSpiritGroup.add(backRing);
    for (let i = 0; i < 3; i++) {
      const mini = buildCrowMesh(
        new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 0.4 }),
      );
      const a = (i / 3) * Math.PI * 2;
      mini.pivot.position.set(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0);
      mini.pivot.scale.setScalar(0.5);
      crowSpiritGroup.add(mini.pivot);
    }
    backblingMount.add(crowSpiritGroup);
  }

  // Glider Mount (+ Crow Storm Wing Glider)
  const gliderMesh = new THREE.Group();
  gliderMesh.position.set(0, 2.38, -0.1);
  gliderMesh.visible = false;
  const crowGliderWings: THREE.Group[] = [];
  for (const side of [-1, 1] as const) {
    const wg = new THREE.Group();
    for (let f = 0; f < 5; f++) {
      const feather = new THREE.Mesh(
        new THREE.BoxGeometry(0.32 + f * 0.14, 0.04, 0.24),
        new THREE.MeshStandardMaterial({ color: f % 2 === 0 ? 0x0b0c10 : 0x7f1d1d, roughness: 0.5 }),
      );
      feather.position.set(side * (0.38 + f * 0.26), -f * 0.06, -f * 0.08);
      feather.rotation.z = side * (-0.12 - f * 0.05);
      wg.add(feather);
    }
    gliderMesh.add(wg);
    crowGliderWings.push(wg);
  }
  group.add(gliderMesh);

  const itachiRefs: ItachiRigRefs = {
    form,
    cloakPanels,
    headbandTailL,
    headbandTailR,
    leftEyeMat,
    rightEyeMat,
    sharinganTex: tex.sharinganTex,
    mangekyoTex: tex.mangekyoTex,
    sharinganActive: false,
    eyeSpinGroupL,
    eyeSpinGroupR,
    sharinganAuraRing,
    genjutsuRing,
    leftForearmPivot,
    crowFlock,
    susanooGroup,
    susanooLeftArm,
    susanooRightArm,
    susanooBlade,
    susanooMat,
    susanooBladeMat,
    susanooScale: 0.001,
    cloakMat,
    collarMat,
    liningMat,
    hairMat,
    auraMat,
    blackCloakTex: tex.blackCloakTex,
    whiteCloakTex: tex.whiteCloakTex,
    crowMats,
    crowSpiritGroup,
    crowGliderWings,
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
    capePivot: cloakPanels[0] ?? null,
    hairTailPivot,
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
    isItachi: true,
    itachiRefs,
  };
}

export function animateItachiRig(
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
  const refs = rig.itachiRefs;
  if (!refs) return;

  rig.gliderMesh.visible = Boolean(state.gliding);
  const anim = state.studioAnim;

  const isSusanooPose =
    anim === 'itachi_susanoo' ||
    anim === 'itachi_victory' ||
    anim === 'victory' ||
    state.emote === 'emote_susanoo_awakening';
  const showSusanoo = isSusanooPose || Boolean(state.inMatch);
  const isMangekyo =
    showSusanoo ||
    anim === 'itachi_sharingan' ||
    anim === 'itachi_genjutsu' ||
    state.emote === 'emote_mangekyo_awakening';
  const isCrowStorm = anim === 'itachi_crows' || anim === 'itachi_transform';
  const isWalk =
    anim === 'itachi_crow_walk' || anim === 'walk' || (state.speed > 0.6 && state.speed < 7.5);
  const isRun =
    anim === 'itachi_shadow_run' || anim === 'run' || anim === 'sprint' || state.speed >= 7.5;
  const hasWeapon = !state.gliding && rig.weaponMount.children.length > 1;

  // Toggle Sharingan <-> Mangekyo Sharingan eye texture & subtle spin
  const nextTex = isMangekyo ? refs.mangekyoTex : refs.sharinganTex;
  if (refs.leftEyeMat.map !== nextTex) {
    refs.leftEyeMat.map = nextTex;
    refs.rightEyeMat.map = nextTex;
    refs.leftEyeMat.needsUpdate = true;
    refs.rightEyeMat.needsUpdate = true;
  }
  const spinSpeed = isMangekyo ? 4.2 : 0.7;
  refs.eyeSpinGroupL.rotation.z = time * spinSpeed;
  refs.eyeSpinGroupR.rotation.z = -time * spinSpeed;

  // Sharingan Aura behind head
  refs.sharinganAuraRing.visible = isMangekyo || isCrowStorm;
  refs.sharinganAuraRing.rotation.z = time * (isMangekyo ? 2.4 : 0.65);
  refs.sharinganAuraRing.scale.setScalar(isMangekyo ? 1.15 + Math.sin(time * 5) * 0.1 : 0.92);

  // Ground Genjutsu Ring
  refs.genjutsuRing.rotation.z = -time * (isMangekyo ? 1.9 : 0.55);
  refs.genjutsuRing.scale.setScalar(showSusanoo ? 1.4 : isMangekyo ? 1.15 : 0.9);
  refs.auraMat.opacity = isMangekyo ? 0.74 : isCrowStorm ? 0.62 : 0.28;

  // Body & Limb Poses (maintaining clean body.position.y = 1.02!)
  refs.leftForearmPivot.rotation.set(0, 0, 0);
  if (isSusanooPose) {
    rig.body.position.y = 1.02 + Math.sin(time * 2.2) * 0.03;
    rig.body.rotation.x = 0;
    rig.head.rotation.set(-0.08, Math.sin(time * 1.1) * 0.12, 0);
    rig.leftArm.rotation.set(-0.52, 0.2, -0.22);
    refs.leftForearmPivot.rotation.set(-0.35, 0, 0);
    rig.rightArm.rotation.set(-0.72, -0.22, 0.22);
    rig.leftLeg.rotation.set(0.06, 0, -0.04);
    rig.rightLeg.rotation.set(-0.06, 0, 0.04);
  } else if (isRun) {
    const cycle = time * 11.5;
    rig.body.position.y = 1.02 + Math.abs(Math.sin(cycle)) * 0.065;
    rig.body.rotation.x = 0.26;
    rig.head.rotation.set(-0.2, 0, 0);
    rig.leftArm.rotation.set(0.92, 0, -0.18);
    rig.rightArm.rotation.set(0.92, 0, 0.18);
    rig.leftLeg.rotation.set(Math.sin(cycle) * 0.8, 0, 0);
    rig.rightLeg.rotation.set(-Math.sin(cycle) * 0.8, 0, 0);
  } else if (isWalk) {
    const cycle = time * 6.5;
    rig.body.position.y = 1.02 + Math.abs(Math.sin(cycle)) * 0.025;
    rig.body.rotation.x = 0.04;
    rig.head.rotation.set(0, Math.sin(time * 1.3) * 0.06, 0);
    rig.leftArm.rotation.set(-Math.sin(cycle) * 0.25, 0, -0.08);
    rig.rightArm.rotation.set(Math.sin(cycle) * 0.25, 0, 0.08);
    rig.leftLeg.rotation.set(Math.sin(cycle) * 0.42, 0, 0);
    rig.rightLeg.rotation.set(-Math.sin(cycle) * 0.42, 0, 0);
  } else if (anim === 'itachi_sharingan' || anim === 'itachi_genjutsu') {
    rig.body.position.y = 1.02 + Math.sin(time * 2.1) * 0.015;
    rig.body.rotation.x = 0;
    rig.head.rotation.set(-0.05, Math.sin(time * 1.4) * 0.06, 0.03);
    rig.leftArm.rotation.set(0.16, 0.1, -0.12);
    rig.rightArm.rotation.set(-1.14, -0.18, 0.1);
    rig.leftLeg.rotation.set(0.04, 0, -0.04);
    rig.rightLeg.rotation.set(-0.04, 0, 0.04);
  } else {
    // Classic Iconic Itachi Composed Pose: upper arm at side, elbow bent neatly across front coat opening!
    rig.body.position.y = 1.02 + Math.sin(time * 1.8) * 0.012;
    rig.body.rotation.x = 0;
    rig.head.rotation.set(Math.sin(time * 0.9) * 0.02, Math.sin(time * 0.7) * 0.07, 0);
    rig.leftArm.rotation.set(-0.34, 0.28, -0.12); // Upper arm clears chest cleanly!
    refs.leftForearmPivot.rotation.set(-0.78, 0.15, 0.95); // Forearm bends inward across chest V-opening!
    rig.rightArm.rotation.set(0.06, -0.04, 0.08); // Right arm hangs naturally outside coat hip
    rig.leftLeg.rotation.set(0.02, 0, -0.035);
    rig.rightLeg.rotation.set(-0.02, 0, 0.035);
  }
  if (!isSusanooPose && hasWeapon) {
    rig.rightArm.rotation.set(-1.32 + (state.aimPitch ?? 0) * 0.7, -0.08, 0.08);
  }

  // Secondary skirt & headband cloth sway (keeps curved seam seamless!)
  const wind = isRun ? 0.36 : isWalk ? 0.14 : isCrowStorm ? 0.22 : 0.04;
  const flutter = Math.sin(time * (isRun ? 9 : 3.2)) * (isRun ? 0.08 : 0.025);
  refs.cloakPanels.forEach((panel, idx) => {
    if (idx === 0) {
      panel.rotation.x = wind + Math.abs(flutter);
    } else if (idx <= 2) {
      panel.rotation.x = wind * 0.45 + flutter * 0.4;
      panel.rotation.z = (idx === 1 ? -1 : 1) * (0.04 + Math.abs(flutter) * 0.3);
    } else {
      panel.rotation.x = -wind * 0.35 + flutter * 0.35;
    }
  });

  refs.headbandTailL.rotation.x = 0.42 + wind + flutter;
  refs.headbandTailR.rotation.x = 0.38 + wind - flutter * 0.8;
  if (rig.hairTailPivot) {
    rig.hairTailPivot.rotation.x = wind * 0.6 + flutter * 0.4;
  }

  // Orbiting 3D Crows
  const crowSpeedMul = isCrowStorm ? 2.8 : isMangekyo ? 2.0 : 1.0;
  const crowSpread = isCrowStorm ? 1.38 : isMangekyo ? 1.22 : 1.0;
  for (const c of refs.crowFlock) {
    const a = c.angle + time * c.speed * crowSpeedMul;
    const rad = c.radius * crowSpread + Math.sin(time * 2.1 + c.flapPhase) * 0.12;
    const y = c.height + Math.sin(time * 1.9 + c.flapPhase) * 0.22;
    c.pivot.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad);
    c.pivot.rotation.y = -a;
    const flap = Math.sin(time * (isCrowStorm ? 18 : 11) + c.flapPhase) * 0.65;
    c.wingL.rotation.z = flap;
    c.wingR.rotation.z = -flap;
  }

  if (refs.crowSpiritGroup) {
    refs.crowSpiritGroup.rotation.z = time * 1.25;
  }

  // Colossal Susanoo Awakening (Auto-summoned in match + full Emote!)
  const inMatchCombat = Boolean(state.inMatch) && !isSusanooPose;
  const targetSusanoo = showSusanoo ? (inMatchCombat ? 0.86 : 1.0) : 0.001;
  refs.susanooScale = THREE.MathUtils.lerp(refs.susanooScale, targetSusanoo, 0.09);
  refs.susanooGroup.visible = refs.susanooScale > 0.02;
  if (refs.susanooGroup.visible) {
    refs.susanooGroup.scale.setScalar(refs.susanooScale);
    refs.susanooGroup.position.y = (inMatchCombat ? 0.5 : 0.2) + Math.sin(time * 2.0) * 0.08;
    refs.susanooGroup.position.z = inMatchCombat ? -1.15 : -0.88;
    refs.susanooMat.opacity = state.aiming ? 0.14 : inMatchCombat ? 0.34 : 0.42;
    refs.susanooBladeMat.opacity = state.aiming ? 0.24 : inMatchCombat ? 0.62 : 0.78;
    refs.susanooLeftArm.rotation.x = -0.35 + Math.sin(time * 2.2) * 0.1;
    refs.susanooRightArm.rotation.x = -0.55 + Math.cos(time * 2.0) * 0.12;
    refs.susanooMat.emissiveIntensity = 1.35 + Math.sin(time * 5.0) * 0.35;
    refs.susanooBladeMat.emissiveIntensity = 2.0 + Math.sin(time * 7.0) * 0.45;
  }

  if (state.gliding && refs.crowGliderWings) {
    const gf = Math.sin(time * 4.5) * 0.14;
    refs.crowGliderWings[0].rotation.z = gf;
    refs.crowGliderWings[1].rotation.z = -gf;
  }
}
