import * as THREE from 'three';
import { createContactShadowTexture } from './threeUtils';
import type { HeroRig, StudioAnimMode } from './characterModel';
import type { WeaponCategory } from './types';

export interface CriminalRigRefs {
  auraRing: THREE.Mesh;
  auraMat: THREE.MeshBasicMaterial;
  gliderWings: THREE.Group[];
  holsterStrap: THREE.Group;
}

interface CriminalTextures {
  maskMap: THREE.CanvasTexture;
  torsoMap: THREE.CanvasTexture;
  torsoBump: THREE.CanvasTexture;
  pantsMap: THREE.CanvasTexture;
  bootMap: THREE.CanvasTexture;
}

let cachedTex: CriminalTextures | null = null;

function buildMaskTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Ivory ceramic clown mask base with subtle cheek contour
  const bg = ctx.createRadialGradient(256, 235, 36, 256, 256, 240);
  bg.addColorStop(0, '#faf8f2');
  bg.addColorStop(0.72, '#ebe5d8');
  bg.addColorStop(1, '#cfc6b6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Subtle side grime / horror mask shadow
  ctx.fillStyle = 'rgba(24, 16, 14, 0.16)';
  ctx.fillRect(0, 0, 56, size);
  ctx.fillRect(size - 56, 0, 56, size);

  // Forehead bold crimson arch / jagged clown crown paint
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.moveTo(145, 78);
  ctx.quadraticCurveTo(256, 52, 367, 78);
  ctx.lineTo(352, 134);
  ctx.quadraticCurveTo(256, 114, 160, 134);
  ctx.closePath();
  ctx.fill();

  // Thin dark clown eyebrow arches above eye sockets
  ctx.strokeStyle = '#1d4ed8';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(142, 168);
  ctx.quadraticCurveTo(188, 134, 224, 165);
  ctx.moveTo(370, 168);
  ctx.quadraticCurveTo(324, 134, 288, 165);
  ctx.stroke();

  // Hollow dark eye sockets (menacing Red Criminal look)
  for (const ex of [186, 326]) {
    ctx.fillStyle = '#110d0f';
    ctx.beginPath();
    ctx.ellipse(ex, 214, 42, 32, ex < 256 ? 0.14 : -0.14, 0, Math.PI * 2);
    ctx.fill();

    // Dark recessed iris sheen
    ctx.fillStyle = '#271a1c';
    ctx.beginPath();
    ctx.arc(ex, 216, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cheek laugh lines
  ctx.strokeStyle = 'rgba(70, 45, 38, 0.45)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(132, 265);
  ctx.quadraticCurveTo(116, 322, 148, 370);
  ctx.moveTo(380, 265);
  ctx.quadraticCurveTo(396, 322, 364, 370);
  ctx.stroke();

  // Wide crimson clown lipstick smile outline
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.moveTo(142, 314);
  ctx.quadraticCurveTo(256, 444, 370, 314);
  ctx.quadraticCurveTo(256, 344, 142, 314);
  ctx.closePath();
  ctx.fill();

  // Grinning dark mouth cavity + stark white teeth
  ctx.fillStyle = '#14080a';
  ctx.beginPath();
  ctx.moveTo(164, 325);
  ctx.quadraticCurveTo(256, 412, 348, 325);
  ctx.quadraticCurveTo(256, 352, 164, 325);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  const teethXs = [184, 212, 240, 270, 298, 324];
  for (let i = 0; i < teethXs.length - 1; i++) {
    const x0 = teethXs[i];
    const x1 = teethXs[i + 1] - 3;
    const dip = Math.sin(((i + 0.5) / (teethXs.length - 1)) * Math.PI) * 14;
    ctx.beginPath();
    ctx.roundRect(x0, 336 + dip * 0.35, x1 - x0, 24 + dip * 0.4, 4);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildJumpsuitTorsoTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d')!;

  // Rich crimson jumpsuit fabric
  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, '#d81b24');
  g.addColorStop(0.55, '#be121c');
  g.addColorStop(1, '#990d16');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#7e7e7e';
  bctx.fillRect(0, 0, size, size);

  // Subtle vertical cloth folds & seam lines
  ctx.strokeStyle = 'rgba(65, 5, 10, 0.42)';
  ctx.lineWidth = 4;
  for (const sx of [125, 387]) {
    ctx.beginPath();
    ctx.moveTo(sx, 70);
    ctx.lineTo(sx - 4, 470);
    ctx.stroke();
  }

  // Open black undershirt V-neck chest panel
  ctx.fillStyle = '#0e1015';
  ctx.beginPath();
  ctx.moveTo(205, 0);
  ctx.lineTo(307, 0);
  ctx.lineTo(256, 136);
  ctx.closePath();
  ctx.fill();

  // Silver chain hint inside V-neck
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(222, 16);
  ctx.quadraticCurveTo(256, 98, 290, 16);
  ctx.stroke();

  // Center jumpsuit metallic zipper down front
  ctx.fillStyle = '#18181b';
  ctx.fillRect(251, 128, 10, 384);
  ctx.fillStyle = '#94a3b8';
  for (let zy = 138; zy < 504; zy += 12) {
    ctx.fillRect(253, zy, 6, 4);
  }
  bctx.fillStyle = '#d4d4d4';
  bctx.fillRect(251, 128, 10, 384);

  // Twin chest flap cargo pockets (classic Red Criminal jumpsuit)
  for (const px of [154, 294]) {
    ctx.fillStyle = '#a30f18';
    ctx.fillRect(px, 154, 64, 72);
    ctx.strokeStyle = '#5c070d';
    ctx.lineWidth = 3;
    ctx.strokeRect(px, 154, 64, 72);

    ctx.fillStyle = '#c8141e';
    ctx.fillRect(px - 2, 150, 68, 24);
    ctx.strokeRect(px - 2, 150, 68, 24);

    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.arc(px + 32, 164, 4, 0, Math.PI * 2);
    ctx.fill();

    bctx.fillStyle = '#a8a8a8';
    bctx.fillRect(px, 150, 66, 76);
  }

  // Elasticated waist cinch ribbing
  ctx.fillStyle = '#8b0b13';
  ctx.fillRect(0, 326, size, 34);
  for (let rx = 8; rx < size; rx += 16) {
    ctx.strokeStyle = 'rgba(40, 4, 8, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rx, 328);
    ctx.lineTo(rx, 358);
    ctx.stroke();

    bctx.fillStyle = rx % 32 === 8 ? '#a4a4a4' : '#646464';
    bctx.fillRect(rx, 326, 8, 34);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bump = new THREE.CanvasTexture(bc);
  return { map, bump };
}

function buildPantsTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, '#c0131c');
  g.addColorStop(0.55, '#ab1018');
  g.addColorStop(1, '#840b11');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Subtle fabric crease folds + knee scuff highlight (matches screenshot knee glint)
  ctx.strokeStyle = 'rgba(48, 4, 8, 0.35)';
  ctx.lineWidth = 5;
  for (let y = 64; y < 440; y += 54) {
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.quadraticCurveTo(256, y + 22, 472, y - 8);
    ctx.stroke();
  }

  const sheen = ctx.createRadialGradient(256, 260, 8, 256, 260, 58);
  sheen.addColorStop(0, 'rgba(255, 220, 220, 0.28)');
  sheen.addColorStop(1, 'rgba(255, 220, 220, 0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.arc(256, 260, 58, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildLacedBootTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#111319';
  ctx.fillRect(0, 0, size, size);

  // Top collar seam
  ctx.fillStyle = '#1e212b';
  ctx.fillRect(0, 0, size, 28);

  // Criss-cross white combat laces down front tongue (zone centered around x=128)
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (let y = 38; y <= 178; y += 34) {
    ctx.beginPath();
    ctx.moveTo(96, y);
    ctx.lineTo(160, y + 26);
    ctx.moveTo(160, y);
    ctx.lineTo(96, y + 26);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function getTextures(): CriminalTextures {
  if (cachedTex) return cachedTex;
  const torso = buildJumpsuitTorsoTextures();
  cachedTex = {
    maskMap: buildMaskTexture(),
    torsoMap: torso.map,
    torsoBump: torso.bump,
    pantsMap: buildPantsTexture(),
    bootMap: buildLacedBootTexture(),
  };
  return cachedTex;
}

export function buildCriminalHeroRig(): HeroRig {
  const tex = getTextures();
  const hitMaterials: THREE.MeshStandardMaterial[] = [];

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
    color: '#ef4444',
    transparent: true,
    opacity: 0.3,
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
  const suitMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.torsoMap,
    bumpMap: tex.torsoBump,
    bumpScale: 0.014,
    roughness: 0.72,
    metalness: 0.05,
  });
  const crimsonFabricMat = new THREE.MeshStandardMaterial({
    color: '#c4131c',
    roughness: 0.76,
    metalness: 0.04,
  });
  const crimsonTrimMat = new THREE.MeshStandardMaterial({
    color: '#990d15',
    roughness: 0.68,
    metalness: 0.06,
  });
  const hoodShadowMat = new THREE.MeshStandardMaterial({
    color: '#2c0508',
    roughness: 0.9,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.pantsMap,
    roughness: 0.78,
    metalness: 0.04,
  });
  const strapMat = new THREE.MeshStandardMaterial({
    color: '#111319',
    roughness: 0.56,
    metalness: 0.22,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.bootMap,
    roughness: 0.54,
    metalness: 0.14,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: '#07080d',
    roughness: 0.82,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: '#d49a74',
    roughness: 0.62,
    metalness: 0.02,
  });
  const maskMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.maskMap,
    roughness: 0.28,
    metalness: 0.06,
  });
  const clownNoseMat = new THREE.MeshStandardMaterial({
    color: '#dc2626',
    roughness: 0.2,
    metalness: 0.12,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.25,
    metalness: 0.85,
  });
  hitMaterials.push(suitMat, crimsonFabricMat, pantsMat);

  // Pelvis (tagged so custom pants work seamlessly)
  const pelvis = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.24, 0.27),
    new THREE.MeshStandardMaterial({ color: '#a81018', roughness: 0.78 }),
  );
  pelvis.userData.isPelvis = true;
  body.add(pelvis);

  // Torso (Red Heist Jumpsuit)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.205, 0.66, 16), suitMat);
  torso.position.y = 0.45;
  torso.scale.set(1.06, 1.0, 0.68);
  body.add(torso);

  // Open jumpsuit lapel collars around the neck V-opening
  for (const s of [-1, 1]) {
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.16, 0.045), crimsonTrimMat);
    lapel.position.set(s * 0.085, 0.69, 0.145);
    lapel.rotation.set(-0.22, s * 0.25, s * -0.45);
    body.add(lapel);
  }

  // Draped hood ring resting at back of neck
  const backHoodFold = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.046, 8, 16), crimsonTrimMat);
  backHoodFold.rotation.x = Math.PI / 2 + 0.3;
  backHoodFold.position.set(0, 0.77, -0.05);
  body.add(backHoodFold);

  // Tactical Black Shoulder Holster Harness & Underarm Pouch
  const holsterStrap = new THREE.Group();
  const strapChest = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.44, 0.34), strapMat);
  strapChest.position.set(0.19, 0.54, 0.0);
  strapChest.rotation.z = 0.18;
  holsterStrap.add(strapChest);

  const strapCross = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.042, 0.31), strapMat);
  strapCross.position.set(0.02, 0.56, 0.0);
  strapCross.rotation.z = -0.35;
  holsterStrap.add(strapCross);

  const underarmHolster = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.17, 0.11), strapMat);
  underarmHolster.position.set(0.265, 0.38, -0.03);
  underarmHolster.rotation.z = 0.15;
  holsterStrap.add(underarmHolster);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.04, 0.022), metalMat);
  buckle.position.set(0.16, 0.54, 0.17);
  holsterStrap.add(buckle);
  body.add(holsterStrap);

  // HEAD: Tanned neck, Crimson Pullover Hood & Red Criminal Clown Mask
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.088, 0.12, 12), skinMat);
  neck.position.set(0, 0.01, 0);
  head.add(neck);

  // Hood outer cowl shell enveloping top/back/sides of head
  const hoodOuter = new THREE.Mesh(new THREE.SphereGeometry(0.205, 18, 16), crimsonFabricMat);
  hoodOuter.position.set(0, 0.17, -0.025);
  hoodOuter.scale.set(1.02, 1.1, 1.08);
  head.add(hoodOuter);

  // Hood front cheek/visor lip framing the clown mask
  const hoodRim = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.032, 8, 22), crimsonTrimMat);
  hoodRim.position.set(0, 0.165, 0.105);
  hoodRim.scale.set(0.95, 1.16, 0.9);
  head.add(hoodRim);

  // Dark inner recess inside hood around mask perimeter
  const hoodInner = new THREE.Mesh(new THREE.SphereGeometry(0.175, 14, 12), hoodShadowMat);
  hoodInner.position.set(0, 0.165, 0.03);
  head.add(hoodInner);

  // Sculpted White Clown Mask Plate facing forward (+Z)
  const maskPlate = new THREE.Mesh(new THREE.SphereGeometry(0.158, 22, 18), maskMat);
  maskPlate.position.set(0, 0.165, 0.065);
  maskPlate.scale.set(0.88, 1.08, 0.78);
  maskPlate.rotation.y = -Math.PI / 2;
  head.add(maskPlate);

  // Signature 3D Glossy Red Clown Nose protruding forward
  const clownNose = new THREE.Mesh(new THREE.SphereGeometry(0.034, 14, 12), clownNoseMat);
  clownNose.position.set(0, 0.162, 0.195);
  head.add(clownNose);

  // ARMS: Red Jumpsuit Long Sleeves + Crimson Cuffs + Black Fingerless Gloves
  for (const [arm, side] of [
    [leftArm, -1],
    [rightArm, 1],
  ] as const) {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.102, 12, 10), crimsonFabricMat);
    arm.add(shoulder);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.078, 0.34, 12), crimsonFabricMat);
    upper.position.set(side * 0.015, -0.17, 0);
    arm.add(upper);

    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.064, 0.25, 12), crimsonFabricMat);
    fore.position.set(side * 0.02, -0.43, 0.018);
    arm.add(fore);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.06, 0.052, 12), crimsonTrimMat);
    cuff.position.set(side * 0.022, -0.56, 0.022);
    arm.add(cuff);

    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.098, 0.066), strapMat);
    glove.position.set(side * 0.022, -0.635, 0.024);
    arm.add(glove);

    const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.04, 0.056), skinMat);
    fingers.position.set(side * 0.022, -0.698, 0.026);
    arm.add(fingers);
  }

  // LEGS: Red Baggy Jumpsuit Trousers + Left Thigh Holster + Black Lace-Up Combat Boots
  for (const [leg, side] of [
    [leftLeg, -1],
    [rightLeg, 1],
  ] as const) {
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.106, 0.44, 14), pantsMat);
    thigh.position.set(0, -0.22, 0);
    leg.add(thigh);

    // Twin black thigh holster straps & side pouch on viewer-right leg (side === 1)
    if (side === 1) {
      for (const ty of [-0.21, -0.29]) {
        const tStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.114, 0.032, 14), strapMat);
        tStrap.position.set(0, ty, 0);
        leg.add(tStrap);
      }
      const thighPouch = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, 0.09), strapMat);
      thighPouch.position.set(0.115, -0.25, 0);
      leg.add(thighPouch);
    }

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.076, 0.31, 14), pantsMat);
    calf.position.set(0, -0.575, -0.008);
    leg.add(calf);

    // Tall Black Lace-Up Combat Boots starting at -0.755 split
    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.074, 0.21, 14), bootMat);
    bootShaft.position.set(0, -0.79, 0.0);
    bootShaft.rotation.y = -Math.PI / 2;
    leg.add(bootShaft);

    const bootFoot = new THREE.Mesh(new THREE.BoxGeometry(0.126, 0.102, 0.275), soleMat);
    bootFoot.position.set(0, -0.905, 0.056);
    leg.add(bootFoot);

    const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.136, 0.036, 0.292), soleMat);
    bootSole.position.set(0, -0.954, 0.06);
    leg.add(bootSole);
  }

  // Glider
  const gliderMesh = new THREE.Group();
  gliderMesh.position.set(0, 1.38, -0.08);
  gliderMesh.visible = false;
  const bar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 1.25, 8),
    strapMat,
  );
  bar.rotation.z = Math.PI / 2;
  gliderMesh.add(bar);
  const gliderWings: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const wg = new THREE.Group();
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(1.16, 0.045, 0.56),
      new THREE.MeshStandardMaterial({
        color: '#b91c1c',
        emissive: '#7f1d1d',
        emissiveIntensity: 0.3,
        roughness: 0.42,
        metalness: 0.25,
      }),
    );
    wing.position.set(s * 0.62, 0.04, 0);
    wing.rotation.z = s * 0.1;
    wg.add(wing);
    gliderMesh.add(wg);
    gliderWings.push(wg);
  }
  body.add(gliderMesh);

  const criminalRefs: CriminalRigRefs = {
    auraRing,
    auraMat,
    gliderWings,
    holsterStrap,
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
    isCriminal: true,
    criminalRefs,
  };
}

export function animateCriminalRig(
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
  const refs = rig.criminalRefs;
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
  const pulse = Math.sin(time * 4.5);

  refs.auraRing.rotation.z = time * (isRun ? 2.1 : 0.75);
  refs.auraMat.opacity = state.inMatch ? 0.18 : 0.34 + pulse * 0.08;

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
