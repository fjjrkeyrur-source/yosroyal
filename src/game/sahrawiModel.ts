import * as THREE from 'three';
import { createContactShadowTexture } from './threeUtils';
import type { CharacterCustomization, WeaponCategory } from './types';
import type { HeroRig, StudioAnimMode } from './characterModel';

export interface SahrawiRigRefs {
  flameTorsoMat: THREE.MeshStandardMaterial;
  flameArmMat: THREE.MeshStandardMaterial;
  gauntletMat: THREE.MeshStandardMaterial;
  eyeMat: THREE.MeshBasicMaterial;
  auraRing: THREE.Mesh;
  auraMat: THREE.MeshBasicMaterial;
  backArcL: THREE.Group;
  backArcR: THREE.Group;
  foxCharm: THREE.Group;
  gliderWings: THREE.Group[];
}

interface SahrawiTextures {
  checkeredPantsTex: THREE.CanvasTexture;
  pantsBumpTex: THREE.CanvasTexture;
  flameTorsoTex: THREE.CanvasTexture;
  flameTorsoEmissiveTex: THREE.CanvasTexture;
  flameArmTex: THREE.CanvasTexture;
  flameArmEmissiveTex: THREE.CanvasTexture;
  gauntletTex: THREE.CanvasTexture;
  gauntletEmissiveTex: THREE.CanvasTexture;
  oniForeheadTex: THREE.CanvasTexture;
  sneakerTex: THREE.CanvasTexture;
}

let cachedSahrawiTex: SahrawiTextures | null = null;

function createCheckeredPantsTexture(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const cells = 8;
  const step = size / cells;
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const isGreen = (x + y) % 2 === 0;
      if (isGreen) {
        const g = ctx.createLinearGradient(x * step, y * step, (x + 1) * step, (y + 1) * step);
        g.addColorStop(0, '#22c55e');
        g.addColorStop(0.55, '#16a34a');
        g.addColorStop(1, '#12853d');
        ctx.fillStyle = g;
      } else {
        const b = ctx.createLinearGradient(x * step, y * step, (x + 1) * step, (y + 1) * step);
        b.addColorStop(0, '#121814');
        b.addColorStop(1, '#060807');
        ctx.fillStyle = b;
      }
      ctx.fillRect(x * step, y * step, step, step);
      // Subtle seam highlight along square border
      ctx.strokeStyle = isGreen ? 'rgba(134,239,172,0.12)' : 'rgba(255,255,255,0.03)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x * step + 0.5, y * step + 0.5, step - 1, step - 1);
    }
  }
  // Fine twill fabric weave
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let i = 0; i < size; i += 4) {
    ctx.fillRect(0, i, size, 1);
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2.5);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  // Cloth crease bump map
  const bc = document.createElement('canvas');
  bc.width = 256;
  bc.height = 256;
  const bctx = bc.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 6) {
    const shade = 116 + Math.round(Math.sin(y * 0.25) * 18);
    bctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    bctx.fillRect(0, y, 256, 3);
  }
  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 2.5);

  return { map, bump };
}

function drawFlameTongue(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  lean: number,
  bright: boolean,
) {
  const g = ctx.createLinearGradient(x, y, x + lean, y - h);
  if (bright) {
    g.addColorStop(0, 'rgba(255, 250, 205, 0.96)');
    g.addColorStop(0.35, 'rgba(253, 224, 71, 0.92)');
    g.addColorStop(0.72, 'rgba(249, 115, 22, 0.85)');
    g.addColorStop(1, 'rgba(234, 88, 12, 0)');
  } else {
    g.addColorStop(0, 'rgba(253, 224, 71, 0.88)');
    g.addColorStop(0.5, 'rgba(249, 115, 22, 0.78)');
    g.addColorStop(1, 'rgba(220, 38, 38, 0)');
  }
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.5, y);
  ctx.quadraticCurveTo(x - w * 0.72, y - h * 0.45, x + lean, y - h);
  ctx.quadraticCurveTo(x + w * 0.65, y - h * 0.42, x + w * 0.5, y);
  ctx.closePath();
  ctx.fill();
}

function createFlameTorsoTextures(): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const ec = document.createElement('canvas');
  ec.width = w;
  ec.height = h;
  const ectx = ec.getContext('2d')!;
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  // Warm sunlit athletic skin base
  const skinGrad = ctx.createLinearGradient(0, 0, 0, h);
  skinGrad.addColorStop(0, '#eaa980');
  skinGrad.addColorStop(0.45, '#dfa078');
  skinGrad.addColorStop(1, '#c8845d');
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, w, h);

  // Defined chest pecs & abs contour shading
  ctx.fillStyle = 'rgba(130, 62, 34, 0.28)';
  ctx.beginPath();
  ctx.ellipse(196, 175, 52, 26, 0.08, 0, Math.PI * 2);
  ctx.ellipse(316, 175, 52, 26, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 56, 28, 0.34)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(256, 145);
  ctx.lineTo(256, 445);
  ctx.stroke();
  for (let row = 0; row < 3; row++) {
    const ry = 250 + row * 58;
    ctx.strokeStyle = 'rgba(115, 54, 28, 0.3)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(212, ry);
    ctx.lineTo(300, ry);
    ctx.stroke();
  }

  // Roaring golden-orange flame streaks climbing chest, shoulders & back
  const flames: Array<[number, number, number, number, number, boolean]> = [
    [135, 310, 74, 210, -28, true],
    [175, 290, 58, 190, 14, true],
    [102, 355, 68, 225, -36, false],
    [225, 340, 48, 160, -10, false],
    [378, 305, 76, 215, 26, true],
    [336, 285, 56, 185, -14, true],
    [412, 360, 68, 220, 34, false],
    [288, 345, 48, 155, 10, false],
    [256, 465, 92, 130, 0, false],
    [165, 440, 60, 150, -18, false],
    [345, 440, 60, 150, 18, false],
    // Back/wrap flames
    [40, 290, 66, 200, 18, true],
    [472, 290, 66, 200, -18, true],
  ];
  for (const [fx, fy, fw, fh, fl, bright] of flames) {
    drawFlameTongue(ctx, fx, fy, fw, fh, fl, bright);
    drawFlameTongue(ectx, fx, fy, fw, fh, fl, bright);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const emissiveMap = new THREE.CanvasTexture(ec);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  return { map, emissiveMap };
}

function createFlameArmTextures(): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  const ec = document.createElement('canvas');
  ec.width = s;
  ec.height = s;
  const ectx = ec.getContext('2d')!;
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, s, s);

  ctx.fillStyle = '#e2a37a';
  ctx.fillRect(0, 0, s, s);

  for (let i = 0; i < 6; i++) {
    const x = 22 + i * 42;
    const h = 155 + (i % 2) * 55;
    drawFlameTongue(ctx, x, 240, 48, h, (i % 2 === 0 ? 1 : -1) * 14, i % 2 === 0);
    drawFlameTongue(ectx, x, 240, 48, h, (i % 2 === 0 ? 1 : -1) * 14, i % 2 === 0);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(ec);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  return { map, emissiveMap };
}

function createGauntletTextures(): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  const ec = document.createElement('canvas');
  ec.width = s;
  ec.height = s;
  const ectx = ec.getContext('2d')!;
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, s, s);

  const bg = ctx.createLinearGradient(0, 0, 0, s);
  bg.addColorStop(0, '#2a2422');
  bg.addColorStop(0.5, '#191514');
  bg.addColorStop(1, '#0f0c0c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);

  // Fiery molten flame seams across obsidian gauntlet
  const streaks: Array<[number, number, number, number, number]> = [
    [40, 210, 36, 130, 12],
    [98, 225, 42, 155, -16],
    [164, 215, 38, 145, 14],
    [220, 200, 34, 118, -10],
  ];
  for (const [x, y, w, h, lean] of streaks) {
    drawFlameTongue(ctx, x, y, w, h, lean, false);
    drawFlameTongue(ectx, x, y, w, h, lean, true);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(ec);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  return { map, emissiveMap };
}

function createOniForeheadTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const bg = ctx.createLinearGradient(0, 0, 0, 128);
  bg.addColorStop(0, '#785a32');
  bg.addColorStop(0.5, '#9d7a45');
  bg.addColorStop(1, '#4b361f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 128);

  // Ornate carved antique-gold samurai brow filigree
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(24, 96);
  ctx.quadraticCurveTo(64, 28, 128, 42);
  ctx.quadraticCurveTo(192, 28, 232, 96);
  ctx.stroke();

  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 4;
  for (const s of [-1, 1] as const) {
    ctx.beginPath();
    ctx.arc(128 + s * 46, 70, 22, 0, Math.PI * 1.45);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(128, 18);
  ctx.lineTo(128, 112);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSneakerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 256);

  // Golden-yellow outsole & side athletic stripe
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 200, 256, 56);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(18, 155);
  ctx.lineTo(195, 112);
  ctx.lineTo(222, 136);
  ctx.lineTo(42, 182);
  ctx.closePath();
  ctx.fill();

  // Crisp subtle panel seams
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 48, 216, 148);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getSahrawiTextures(): SahrawiTextures {
  if (cachedSahrawiTex) return cachedSahrawiTex;
  const pants = createCheckeredPantsTexture();
  const torso = createFlameTorsoTextures();
  const arm = createFlameArmTextures();
  const gauntlet = createGauntletTextures();
  cachedSahrawiTex = {
    checkeredPantsTex: pants.map,
    pantsBumpTex: pants.bump,
    flameTorsoTex: torso.map,
    flameTorsoEmissiveTex: torso.emissiveMap,
    flameArmTex: arm.map,
    flameArmEmissiveTex: arm.emissiveMap,
    gauntletTex: gauntlet.map,
    gauntletEmissiveTex: gauntlet.emissiveMap,
    oniForeheadTex: createOniForeheadTexture(),
    sneakerTex: createSneakerTexture(),
  };
  return cachedSahrawiTex;
}

export function buildSahrawiHeroRig(opts: {
  pickaxeId?: string;
  backblingId?: string;
  gliderId?: string;
  showShadow?: boolean;
  custom?: CharacterCustomization;
}): HeroRig {
  const tex = getSahrawiTextures();

  const group = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 1.02;
  group.add(body);

  // Materials — high contrast between natural matte cloth/skin, metallic bronze mask & blazing magma flames
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xe3a47b,
    roughness: 0.72,
    metalness: 0.04,
  });
  const flameTorsoMat = new THREE.MeshStandardMaterial({
    map: tex.flameTorsoTex,
    emissive: 0xff9f1c,
    emissiveMap: tex.flameTorsoEmissiveTex,
    emissiveIntensity: 0.95,
    roughness: 0.56,
    metalness: 0.08,
  });
  const flameArmMat = new THREE.MeshStandardMaterial({
    map: tex.flameArmTex,
    emissive: 0xff9f1c,
    emissiveMap: tex.flameArmEmissiveTex,
    emissiveIntensity: 0.92,
    roughness: 0.56,
    metalness: 0.08,
  });
  const gauntletMat = new THREE.MeshStandardMaterial({
    map: tex.gauntletTex,
    emissive: 0xea580c,
    emissiveMap: tex.gauntletEmissiveTex,
    emissiveIntensity: 1.35,
    roughness: 0.34,
    metalness: 0.55,
  });
  const checkeredPantsMat = new THREE.MeshStandardMaterial({
    map: tex.checkeredPantsTex,
    bumpMap: tex.pantsBumpTex,
    bumpScale: 0.014,
    roughness: 0.84,
    metalness: 0.04,
  });
  const sneakerMat = new THREE.MeshStandardMaterial({
    map: tex.sneakerTex,
    roughness: 0.42,
    metalness: 0.08,
  });
  const yellowTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.36,
    metalness: 0.14,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.34,
    metalness: 0.25,
  });
  const strapMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    roughness: 0.58,
    metalness: 0.12,
  });
  const oniBronzeMat = new THREE.MeshStandardMaterial({
    map: tex.oniForeheadTex,
    roughness: 0.3,
    metalness: 0.72,
  });
  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x16181f,
    roughness: 0.38,
    metalness: 0.46,
  });
  const fangMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.26,
    metalness: 0.06,
  });
  const eyeMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
  });
  const hitMaterials = [flameTorsoMat, checkeredPantsMat, oniBronzeMat, crimsonMat];

  // 1. SCULPTED SHIRTLESS FLAME-TATTOOED TORSO & WAIST
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.195, 0.52, 16), flameTorsoMat);
  chest.scale.set(1.24, 1.0, 0.78);
  chest.position.y = 0.24;
  chest.castShadow = true;
  body.add(chest);

  const pecGeo = new THREE.SphereGeometry(0.115, 12, 10);
  for (const s of [-1, 1] as const) {
    const pec = new THREE.Mesh(pecGeo, flameTorsoMat);
    pec.scale.set(1.08, 0.72, 0.65);
    pec.position.set(s * 0.105, 0.35, 0.125);
    body.add(pec);
  }

  // Pelvis / Waistband transition into iconic green-and-black checkered trousers
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.15, 0.29), checkeredPantsMat);
  pelvis.position.y = -0.05;
  body.add(pelvis);

  // Crimson backpack shoulder straps framing the chest
  for (const s of [-1, 1] as const) {
    const strapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.2, 0.46, -0.14),
      new THREE.Vector3(s * 0.22, 0.51, 0.02),
      new THREE.Vector3(s * 0.21, 0.31, 0.175),
      new THREE.Vector3(s * 0.22, 0.08, 0.155),
    ]);
    const strap = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 12, 0.022, 6, false), strapMat);
    body.add(strap);
  }

  // Iconic Flaming Kitsune / Fox Mask Charm hung on front-right belt (nod to screenshot trophy!)
  const foxCharm = new THREE.Group();
  foxCharm.position.set(0.14, 0.02, 0.19);
  foxCharm.rotation.set(0.18, 0.28, -0.35);
  const foxHead = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.2, 6), crimsonMat);
  foxHead.rotation.x = Math.PI * 0.52;
  const foxFacePlate = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.38, metalness: 0.08 }),
  );
  foxFacePlate.scale.set(0.95, 0.85, 0.6);
  foxFacePlate.position.set(0, -0.01, 0.04);
  const foxGlow = new THREE.Mesh(
    new THREE.TorusGeometry(0.095, 0.018, 6, 16),
    new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.85 }),
  );
  foxGlow.position.z = -0.02;
  for (const s of [-1, 1] as const) {
    const fEar = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.09, 4), yellowTrimMat);
    fEar.position.set(s * 0.055, 0.085, 0.0);
    fEar.rotation.z = s * -0.25;
    foxCharm.add(fEar);
  }
  foxCharm.add(foxHead, foxFacePlate, foxGlow);
  body.add(foxCharm);

  // 2. HEAD, SPIKY DARK HAIR & ORNATE ONI DEMON SAMURAI MASK
  const head = new THREE.Group();
  head.position.y = 0.65;
  body.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.16, 12), skinMat);
  neck.position.y = -0.14;
  head.add(neck);

  // Inner head sphere + spiky dark samurai top hair behind mask
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), skinMat);
  head.add(cranium);

  const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.188, 14, 12), obsidianMat);
  hairCrown.scale.set(1.02, 1.0, 1.06);
  hairCrown.position.set(0, 0.04, -0.03);
  head.add(hairCrown);
  for (let i = 0; i < 6; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 5), obsidianMat);
    const a = (i / 6) * Math.PI * 1.15 - Math.PI * 0.57;
    spike.position.set(Math.sin(a) * 0.1, 0.19, -0.07 + Math.cos(a) * 0.02);
    spike.rotation.set(-0.55 - (i % 2) * 0.15, 0, -a * 0.45);
    head.add(spike);
  }

  // Ornate Antique-Gold / Bronze Upper Oni Forehead Plate
  const oniBrow = new THREE.Mesh(new THREE.BoxGeometry(0.295, 0.145, 0.115), oniBronzeMat);
  oniBrow.position.set(0, 0.085, 0.145);
  oniBrow.rotation.x = -0.08;
  head.add(oniBrow);

  // Glowing Golden-Yellow Fierce Slit Eyes
  for (const s of [-1, 1] as const) {
    const eyeSocket = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.046, 0.032), obsidianMat);
    eyeSocket.position.set(s * 0.075, 0.015, 0.188);
    eyeSocket.rotation.z = s * 0.24;
    const eyeSlit = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.026, 0.028), eyeMat);
    eyeSlit.position.set(s * 0.075, 0.015, 0.198);
    eyeSlit.rotation.z = s * 0.26;
    head.add(eyeSocket, eyeSlit);
  }

  // Fierce Crimson Demon Snout & Black Fang Jaw
  const maskCheeks = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.105, 0.14), crimsonMat);
  maskCheeks.position.set(0, -0.045, 0.145);
  const maskNose = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.08, 4), crimsonMat);
  maskNose.position.set(0, -0.02, 0.22);
  maskNose.rotation.x = Math.PI * 0.46;
  const maskJaw = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.095, 0.145), obsidianMat);
  maskJaw.position.set(0, -0.115, 0.135);
  head.add(maskCheeks, maskNose, maskJaw);

  for (const s of [-1, 1] as const) {
    // Upper/lower fangs
    const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.065, 5), fangMat);
    tusk.position.set(s * 0.068, -0.082, 0.205);
    tusk.rotation.z = s * -0.18;
    head.add(tusk);

    // Sweeping curved matte-black demon horns
    const hornCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.135, 0.125, 0.09),
      new THREE.Vector3(s * 0.235, 0.22, 0.02),
      new THREE.Vector3(s * 0.245, 0.36, -0.03),
      new THREE.Vector3(s * 0.215, 0.43, -0.05),
    ]);
    const horn = new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 12, 0.028, 7, false), obsidianMat);
    head.add(horn);
  }

  // 3. BACK BLING MOUNT + ICONIC TWIN CURVED CRIMSON APPENDAGES
  const backblingMount = new THREE.Group();
  backblingMount.position.set(0, 0.36, -0.2);
  body.add(backblingMount);

  const createBackArc = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.14, 0.06, 0);
    const arcCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.04, 0),
      new THREE.Vector3(side * 0.14, 0.14, -0.08),
      new THREE.Vector3(side * 0.28, 0.34, -0.16),
      new THREE.Vector3(side * 0.34, 0.42, -0.2),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(arcCurve, 12, 0.052, 8, false), crimsonMat);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), crimsonMat);
    cap.position.set(side * 0.34, 0.42, -0.2);
    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 6, 14), obsidianMat);
    trim.position.set(side * 0.14, 0.14, -0.08);
    trim.rotation.set(0.5, side * 0.4, 0.3);
    pivot.add(tube, cap, trim);
    return pivot;
  };
  const backArcL = createBackArc(-1);
  const backArcR = createBackArc(1);
  backblingMount.add(backArcL, backArcR);

  // 4. MUSCULAR FLAME ARMS + OBSIDIAN MOLTEN GAUNTLETS
  const buildArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.365, 0.44, 0);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.098, 12, 10), flameArmMat);
    const bicep = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.072, 0.3, 10), flameArmMat);
    bicep.position.y = -0.15;
    const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.074, 0.26, 10), gauntletMat);
    bracer.position.y = -0.4;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.11, 0.095), obsidianMat);
    hand.position.y = -0.56;
    arm.add(shoulder, bicep, bracer, hand);
    body.add(arm);
    return arm;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.58, 0.1);
  rightArm.add(weaponMount);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.06, 0.86);
  weaponMount.add(muzzlePoint);

  // 5. SIGNATURE LOOSE GREEN & BLACK CHECKERED TROUSERS + WHITE/YELLOW SNEAKERS
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.145, -0.06, 0);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.142, 0.132, 0.48, 14),
      checkeredPantsMat,
    );
    thigh.position.y = -0.24;
    thigh.castShadow = true;

    const calf = new THREE.Mesh(
      new THREE.CylinderGeometry(0.132, 0.122, 0.42, 14),
      checkeredPantsMat,
    );
    calf.position.y = -0.63;
    calf.castShadow = true;

    // Slight pant cuff bunched over sneaker top
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.126, 0.112, 0.075, 14), checkeredPantsMat);
    cuff.position.y = -0.84;

    // Crisp White & Golden-Yellow Athletic Sneakers
    const shoeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.158, 0.11, 0.295), sneakerMat);
    shoeUpper.position.set(0, -0.905, 0.055);
    const shoeSole = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.038, 0.31), yellowTrimMat);
    shoeSole.position.set(0, -0.955, 0.055);

    leg.add(thigh, calf, cuff, shoeUpper, shoeSole);
    body.add(leg);
    return leg;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // 6. GROUND SHADOW & GOLDEN-EMERALD DESERT FLAME AURA RING
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 1.45),
    new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: opts.showShadow === false ? 0 : 0.48,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  group.add(shadowPlane);

  const auraMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.38,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.78, 32), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.set(0, 0.04, 0);
  group.add(auraRing);

  // 7. GLIDER MOUNT (overridden automatically by Kurama mount when glider_kurama_wings is equipped!)
  const gliderMesh = new THREE.Group();
  gliderMesh.position.set(0, 2.38, -0.1);
  gliderMesh.visible = false;
  const gliderWings: THREE.Group[] = [];
  for (const side of [-1, 1] as const) {
    const wg = new THREE.Group();
    const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.048, 0.34), obsidianMat);
    wingBlade.position.set(side * 0.56, 0, -0.05);
    wingBlade.rotation.z = side * -0.14;
    const wingTrim = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.026, 0.085), yellowTrimMat);
    wingTrim.position.set(side * 0.56, 0, 0.12);
    wingTrim.rotation.z = side * -0.14;
    wg.add(wingBlade, wingTrim);
    gliderMesh.add(wg);
    gliderWings.push(wg);
  }
  group.add(gliderMesh);

  const sahrawiRefs: SahrawiRigRefs = {
    flameTorsoMat,
    flameArmMat,
    gauntletMat,
    eyeMat,
    auraRing,
    auraMat,
    backArcL,
    backArcR,
    foxCharm,
    gliderWings,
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
    isSahrawi: true,
    sahrawiRefs,
  };
}

export function animateSahrawiRig(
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
  const refs = rig.sahrawiRefs;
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

  // Breathing fiery glow on flame tattoos & gauntlets
  const pulse = Math.sin(time * 4.8);
  refs.flameTorsoMat.emissiveIntensity = 0.9 + pulse * 0.16;
  refs.flameArmMat.emissiveIntensity = 0.9 + Math.cos(time * 4.5) * 0.15;
  refs.gauntletMat.emissiveIntensity = 1.25 + pulse * 0.25;

  // Ground halo
  refs.auraRing.rotation.z = time * (isRun ? 2.4 : 0.85);
  refs.auraMat.opacity = state.inMatch ? 0.24 : 0.42 + pulse * 0.08;

  // Subtle dynamic sway on curved crimson back appendages & waist fox charm
  const wind = isRun ? 0.22 : isWalk ? 0.09 : 0.02;
  const flutter = Math.sin(time * (isRun ? 9 : 2.8)) * (isRun ? 0.07 : 0.025);
  refs.backArcL.rotation.x = -0.08 - wind + flutter;
  refs.backArcR.rotation.x = -0.08 - wind - flutter;
  refs.foxCharm.rotation.z = -0.35 + Math.sin(time * (isRun ? 10 : 2.4)) * (isRun ? 0.16 : 0.04);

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
    // Confident Sahrawi Oni-Samurai Idle Stance (hands poised slightly near belt trophy)
    rig.body.position.y = 1.02 + Math.sin(time * 2.0) * 0.015;
    rig.body.rotation.set(0.01, 0, 0);
    rig.head.rotation.set(Math.sin(time * 1.0) * 0.025, Math.sin(time * 0.78) * 0.08, 0);
    rig.leftArm.rotation.set(-0.34, 0.28, -0.18);
    rig.rightArm.rotation.set(-0.38, -0.28, 0.18);
    rig.leftLeg.rotation.set(0.04, 0, -0.055);
    rig.rightLeg.rotation.set(-0.04, 0, 0.055);
  }

  if (hasWeapon && !state.gliding && stance !== 'swim') {
    rig.rightArm.rotation.set(
      -1.32 + (state.aimPitch ?? 0) * 0.7 - recoil * 0.28,
      -0.08,
      0.08,
    );
  }
}
