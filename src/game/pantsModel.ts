import * as THREE from 'three';

export type PantsVisualId =
  | 'pants_angelic_cream'
  | 'pants_angelic_green'
  | 'pants_crimson_blaze'
  | 'pants_volt_cargo'
  | 'pants_violet_phantom'
  | 'pants_ice_blue'
  | 'pants_angelic_silver'
  | 'pants_angelic_tri'
  | 'pants_shadow_camo';

interface PantsStyleSpec {
  id: PantsVisualId;
  baseHex: string;
  secondaryHex: string;
  accentHex: string;
  waistHex: string;
  strapHex: string;
  hasWingsBadge?: boolean;
  hasDrawstrings?: boolean;
  drawstringHex?: string;
  hasDistressedPanels?: boolean;
  hasGreenLace?: boolean;
  hasTriFlame?: boolean;
  hasWhiteSlashes?: boolean;
  hasCamo?: boolean;
  hasSideDashes?: boolean;
  lowerLegFadeHex?: string;
  emissiveHex?: string;
  emissiveIntensity?: number;
  roughness?: number;
}

const PANTS_SPECS: Record<PantsVisualId, PantsStyleSpec> = {
  pants_angelic_cream: {
    id: 'pants_angelic_cream',
    baseHex: '#ede6d3',
    secondaryHex: '#d5cbb2',
    accentHex: '#18181b',
    waistHex: '#f5efe0',
    strapHex: '#18181b',
    hasWhiteSlashes: true,
    roughness: 0.84,
  },
  pants_angelic_green: {
    id: 'pants_angelic_green',
    baseHex: '#121417',
    secondaryHex: '#1e2228',
    accentHex: '#4ade80',
    waistHex: '#161a1d',
    strapHex: '#4ade80',
    hasWingsBadge: true,
    hasDrawstrings: true,
    drawstringHex: '#4ade80',
    hasDistressedPanels: true,
    hasGreenLace: true,
    emissiveHex: '#16a34a',
    emissiveIntensity: 0.35,
    roughness: 0.82,
  },
  pants_crimson_blaze: {
    id: 'pants_crimson_blaze',
    baseHex: '#111216',
    secondaryHex: '#1b1d23',
    accentHex: '#f97316',
    waistHex: '#14151a',
    strapHex: '#ea580c',
    lowerLegFadeHex: '#7f1d1d',
    emissiveHex: '#ea580c',
    emissiveIntensity: 0.42,
    roughness: 0.8,
  },
  pants_volt_cargo: {
    id: 'pants_volt_cargo',
    baseHex: '#131417',
    secondaryHex: '#1d1f24',
    accentHex: '#d9f99d',
    waistHex: '#181a1e',
    strapHex: '#bef264',
    hasSideDashes: true,
    emissiveHex: '#a3e635',
    emissiveIntensity: 0.28,
    roughness: 0.84,
  },
  pants_violet_phantom: {
    id: 'pants_violet_phantom',
    baseHex: '#13141a',
    secondaryHex: '#251a3a',
    accentHex: '#8b5cf6',
    waistHex: '#3b2667',
    strapHex: '#7c3aed',
    lowerLegFadeHex: '#3b2166',
    hasSideDashes: true,
    emissiveHex: '#6d28d9',
    emissiveIntensity: 0.32,
    roughness: 0.82,
  },
  pants_ice_blue: {
    id: 'pants_ice_blue',
    baseHex: '#12151b',
    secondaryHex: '#1c2432',
    accentHex: '#38bdf8',
    waistHex: '#0ea5e9',
    strapHex: '#38bdf8',
    hasSideDashes: true,
    emissiveHex: '#0284c7',
    emissiveIntensity: 0.36,
    roughness: 0.82,
  },
  pants_angelic_silver: {
    id: 'pants_angelic_silver',
    baseHex: '#c8cdd4',
    secondaryHex: '#949aa4',
    accentHex: '#1f2937',
    waistHex: '#d1d5db',
    strapHex: '#f1f5f9',
    hasWingsBadge: true,
    hasDrawstrings: true,
    drawstringHex: '#e2e8f0',
    hasDistressedPanels: true,
    roughness: 0.84,
  },
  pants_angelic_tri: {
    id: 'pants_angelic_tri',
    baseHex: '#111215',
    secondaryHex: '#1c1d22',
    accentHex: '#ef4444',
    waistHex: '#17191e',
    strapHex: '#262930',
    hasWingsBadge: true,
    hasDrawstrings: true,
    drawstringHex: '#3f3f46',
    hasDistressedPanels: true,
    hasTriFlame: true,
    emissiveHex: '#dc2626',
    emissiveIntensity: 0.3,
    roughness: 0.82,
  },
  pants_shadow_camo: {
    id: 'pants_shadow_camo',
    baseHex: '#1c1f24',
    secondaryHex: '#363b42',
    accentHex: '#64748b',
    waistHex: '#15181c',
    strapHex: '#475569',
    hasCamo: true,
    roughness: 0.88,
  },
};

const texCache = new Map<string, { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture }>();
const MIX_LEG_BOOT_Y_SPLIT = -0.755;

function getPantsTextures(spec: PantsStyleSpec): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const cached = texCache.get(spec.id);
  if (cached) return cached;

  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Base fill with subtle vertical shading gradient
  const bg = ctx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0, spec.baseHex);
  bg.addColorStop(0.55, spec.secondaryHex);
  bg.addColorStop(1, spec.lowerLegFadeHex ?? spec.baseHex);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Subtle woven twill diagonal micro-lines
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 1;
  for (let i = -size; i < size * 2; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size * 0.4, size);
    ctx.stroke();
  }

  // Smoky dark tactical camo for Shadow Camo
  if (spec.hasCamo) {
    const tones = ['#0f1115', '#2a2f36', '#464d57', '#181b20', '#5a616c'];
    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 110; i++) {
      ctx.fillStyle = tones[i % tones.length];
      ctx.globalAlpha = 0.35 + rand() * 0.4;
      const x = rand() * size;
      const y = rand() * size;
      const rw = 24 + rand() * 68;
      const rh = 16 + rand() * 44;
      ctx.beginPath();
      ctx.ellipse(x, y, rw, rh, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Top waistband trim band
  ctx.fillStyle = spec.waistHex;
  ctx.fillRect(0, 0, size, 42);
  ctx.fillStyle = spec.accentHex;
  ctx.fillRect(0, 12, size, 7);
  ctx.fillRect(0, 26, size, 4);

  // Cream pants bold black geometric side slashes
  if (spec.hasWhiteSlashes) {
    ctx.fillStyle = '#14151a';
    // Upper outer slash chevron
    ctx.beginPath();
    ctx.moveTo(0, 48);
    ctx.lineTo(135, 118);
    ctx.lineTo(48, 175);
    ctx.lineTo(0, 148);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(size, 52);
    ctx.lineTo(size - 125, 126);
    ctx.lineTo(size - 40, 182);
    ctx.lineTo(size, 152);
    ctx.closePath();
    ctx.fill();

    // Lower black ankle piping & stitch lines
    ctx.fillRect(0, 445, size, 12);
    ctx.strokeStyle = 'rgba(24,24,27,0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(30, 180);
    ctx.lineTo(45, 445);
    ctx.moveTo(size - 30, 180);
    ctx.lineTo(size - 45, 445);
    ctx.stroke();
  }

  // Distressed white splatter/graffiti patches (Angelic series)
  if (spec.hasDistressedPanels) {
    ctx.fillStyle = spec.id === 'pants_angelic_silver' ? '#1f2937' : '#f1f5f9';
    const patchCenters = [
      [88, 220, 68, 92],
      [424, 198, 72, 108],
      [120, 345, 52, 68],
    ];
    for (const [cx, cy, rw, rh] of patchCenters) {
      ctx.globalAlpha = spec.id === 'pants_angelic_silver' ? 0.85 : 0.92;
      ctx.beginPath();
      ctx.moveTo(cx - rw * 0.6, cy - rh * 0.45);
      ctx.lineTo(cx + rw * 0.55, cy - rh * 0.5);
      ctx.lineTo(cx + rw * 0.7, cy + rh * 0.1);
      ctx.lineTo(cx + rw * 0.2, cy + rh * 0.55);
      ctx.lineTo(cx - rw * 0.55, cy + rh * 0.4);
      ctx.closePath();
      ctx.fill();

      // Scratch / distressed cross hatches inside patch
      ctx.strokeStyle = spec.id === 'pants_angelic_silver' ? '#cbd5e1' : '#18181b';
      ctx.lineWidth = 3;
      for (let k = -3; k <= 3; k++) {
        ctx.beginPath();
        ctx.moveTo(cx - rw * 0.4, cy + k * 14);
        ctx.lineTo(cx + rw * 0.4, cy + k * 14 + (k % 2 === 0 ? 6 : -6));
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  // Neon green zig-zag lacing down the outer side (Angelic Green)
  if (spec.hasGreenLace) {
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 10;
    ctx.beginPath();
    for (let y = 210; y <= 460; y += 42) {
      const x1 = 44;
      const x2 = 122;
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y + 21);
      ctx.lineTo(x1, y + 42);
    }
    ctx.stroke();
    // Ankle green rings
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(0, 458, size, 12);
    ctx.fillRect(0, 480, size, 10);
  }

  // Red + Green flame panel (Angelic Tri)
  if (spec.hasTriFlame) {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(15, 315);
    ctx.lineTo(130, 355);
    ctx.lineTo(95, 505);
    ctx.lineTo(0, 505);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(95, 365);
    ctx.lineTo(165, 425);
    ctx.lineTo(140, 505);
    ctx.lineTo(80, 505);
    ctx.closePath();
    ctx.fill();
  }

  // Side accent hash dashes (Volt, Violet, Ice Blue cargo)
  if (spec.hasSideDashes) {
    ctx.fillStyle = spec.accentHex;
    for (let y = 240; y <= 445; y += 38) {
      ctx.beginPath();
      ctx.moveTo(14, y);
      ctx.lineTo(44, y - 10);
      ctx.lineTo(44, y + 8);
      ctx.lineTo(14, y + 18);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(size - 14, y);
      ctx.lineTo(size - 44, y - 10);
      ctx.lineTo(size - 44, y + 8);
      ctx.lineTo(size - 14, y + 18);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Knee/thigh pleated fold shadows for rich tactile depth
  const foldYs = [90, 128, 166, 215, 255, 292];
  for (const fy of foldYs) {
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(120, fy);
    ctx.quadraticCurveTo(size * 0.5, fy + 16, size - 120, fy);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(130, fy - 4);
    ctx.quadraticCurveTo(size * 0.5, fy + 12, size - 130, fy - 4);
    ctx.stroke();
  }

  // Ankle ribbed cuff shading
  ctx.fillStyle = 'rgba(0,0,0,0.26)';
  ctx.fillRect(0, 472, size, 40);
  for (let x = 0; x < size; x += 14) {
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(x, 474, 4, 38);
  }

  // Bump map for fabric creases + weave
  const bc = document.createElement('canvas');
  bc.width = 256;
  bc.height = 256;
  const bctx = bc.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (const fy of [45, 64, 83, 108, 128, 146]) {
    bctx.strokeStyle = '#383838';
    bctx.lineWidth = 4;
    bctx.beginPath();
    bctx.moveTo(40, fy);
    bctx.quadraticCurveTo(128, fy + 8, 216, fy);
    bctx.stroke();
  }
  for (let x = 0; x < 256; x += 6) {
    bctx.strokeStyle = 'rgba(255,255,255,0.08)';
    bctx.lineWidth = 1;
    bctx.beginPath();
    bctx.moveTo(x, 0);
    bctx.lineTo(x, 256);
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.needsUpdate = true;

  const pair = { map, bumpMap };
  texCache.set(spec.id, pair);
  return pair;
}

export function isCustomPantsId(id?: string): id is PantsVisualId {
  return Boolean(id && id in PANTS_SPECS);
}

function getLegPartCenterY(obj: THREE.Object3D): number {
  if (Math.abs(obj.position.y) > 0.01) return obj.position.y;
  const mesh = obj as THREE.Mesh;
  if (mesh.geometry) {
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const bb = mesh.geometry.boundingBox;
    if (bb) return (bb.min.y + bb.max.y) * 0.5 + obj.position.y;
  }
  return obj.position.y;
}

function buildPantsLegMeshes(
  side: -1 | 1,
  spec: PantsStyleSpec,
  mainMat: THREE.MeshStandardMaterial,
  strapMat: THREE.MeshStandardMaterial,
  metalMat: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
  pocketMat: THREE.MeshStandardMaterial,
): THREE.Object3D[] {
  const parts: THREE.Object3D[] = [];

  // Upper thigh (slightly tapered jogger cut)
  const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.104, 0.37, 16), mainMat);
  thigh.position.set(0, -0.185, 0);
  thigh.castShadow = true;
  thigh.receiveShadow = true;
  parts.push(thigh);

  // Subtle knee pleat wrap sphere
  const knee = new THREE.Mesh(new THREE.SphereGeometry(0.104, 14, 12), mainMat);
  knee.scale.set(0.98, 1.05, 1.02);
  knee.position.set(0, -0.375, 0.012);
  knee.castShadow = true;
  parts.push(knee);

  // Lower tapered calf
  const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.072, 0.35, 16), mainMat);
  calf.position.set(0, -0.555, 0);
  calf.castShadow = true;
  calf.receiveShadow = true;
  parts.push(calf);

  // Ribbed jogger ankle cuff (stays strictly above boot split at -0.755)
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.072, 0.068, 16), accentMat);
  cuff.position.set(0, -0.715, 0);
  parts.push(cuff);

  // Side Cargo Pocket flap box
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.165, 0.125), pocketMat);
  pocket.position.set(side * 0.106, -0.265, 0.01);
  pocket.rotation.z = side * 0.08;
  pocket.castShadow = true;
  parts.push(pocket);

  const pocketFlap = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.036, 0.132), accentMat);
  pocketFlap.position.set(side * 0.108, -0.185, 0.01);
  parts.push(pocketFlap);

  // Iconic hanging curved U-strap on outer pocket (TubeGeometry)
  const uCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.118, -0.195, -0.042),
    new THREE.Vector3(side * 0.156, -0.305, -0.01),
    new THREE.Vector3(side * 0.148, -0.355, 0.025),
    new THREE.Vector3(side * 0.116, -0.235, 0.055),
  ]);
  const uStrap = new THREE.Mesh(new THREE.TubeGeometry(uCurve, 14, 0.011, 7, false), strapMat);
  parts.push(uStrap);

  // Thigh strap buckle ring
  const buckle = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 6, 12), metalMat);
  buckle.position.set(side * 0.125, -0.195, 0.055);
  buckle.rotation.y = Math.PI * 0.5;
  parts.push(buckle);

  // Extra hanging drawstring cords & silver rings for Angelic series
  if (spec.hasDrawstrings) {
    const cordMat = new THREE.MeshStandardMaterial({
      color: spec.drawstringHex ?? spec.accentHex,
      emissive: spec.emissiveHex ?? '#000000',
      emissiveIntensity: spec.emissiveIntensity ?? 0,
      roughness: 0.6,
    });
    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.035, -0.02, 0.118),
      new THREE.Vector3(side * 0.058, -0.115, 0.132),
      new THREE.Vector3(side * 0.045, -0.215, 0.122),
    ]);
    const cord = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 10, 0.008, 6, false), cordMat);
    parts.push(cord);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0045, 7, 14), metalMat);
    ring.position.set(side * 0.052, -0.225, 0.125);
    parts.push(ring);
  }

  return parts;
}

export function applyCustomPantsToRig(
  rig: { body: THREE.Group; leftLeg: THREE.Group; rightLeg: THREE.Group },
  pantsId?: string,
): void {
  if (!isCustomPantsId(pantsId)) return;
  const spec = PANTS_SPECS[pantsId];
  const { map, bumpMap } = getPantsTextures(spec);

  const mainMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map,
    bumpMap,
    bumpScale: 0.014,
    roughness: spec.roughness ?? 0.84,
    metalness: 0.06,
  });

  const pocketMat = new THREE.MeshStandardMaterial({
    color: spec.secondaryHex,
    roughness: 0.86,
    metalness: 0.08,
  });

  const strapMat = new THREE.MeshStandardMaterial({
    color: spec.strapHex,
    emissive: spec.emissiveHex ?? '#000000',
    emissiveIntensity: (spec.emissiveIntensity ?? 0) * 0.9,
    roughness: 0.45,
    metalness: 0.18,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentHex,
    emissive: spec.emissiveHex ?? '#000000',
    emissiveIntensity: (spec.emissiveIntensity ?? 0) * 0.55,
    roughness: 0.52,
    metalness: 0.15,
  });

  const metalMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    roughness: 0.22,
    metalness: 0.9,
  });

  const applyToLeg = (leg: THREE.Group, side: -1 | 1) => {
    for (const child of [...leg.children]) {
      if (getLegPartCenterY(child) > MIX_LEG_BOOT_Y_SPLIT) {
        leg.remove(child);
      }
    }
    const newParts = buildPantsLegMeshes(side, spec, mainMat, strapMat, metalMat, accentMat, pocketMat);
    for (const p of newParts) {
      leg.add(p);
    }
  };

  applyToLeg(rig.leftLeg, -1);
  applyToLeg(rig.rightLeg, 1);

  // Update pelvis material if tagged, and add a crisp matching elastic waistband belt
  const existingBelt = rig.body.children.find((c) => c.userData.isCustomPantsWaist);
  if (existingBelt) rig.body.remove(existingBelt);

  const pelvis = rig.body.children.find((c) => c.userData.isPelvis) as THREE.Mesh | undefined;
  if (pelvis) {
    pelvis.material = new THREE.MeshStandardMaterial({
      color: spec.baseHex,
      bumpMap,
      bumpScale: 0.01,
      roughness: spec.roughness ?? 0.84,
      metalness: 0.06,
    });
  }

  const waistBand = new THREE.Group();
  waistBand.userData.isCustomPantsWaist = true;

  const bandMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.432, 0.068, 0.278),
    new THREE.MeshStandardMaterial({
      color: spec.waistHex,
      roughness: 0.78,
      metalness: 0.08,
    }),
  );
  bandMesh.position.y = 0.11;
  waistBand.add(bandMesh);

  const stripeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.438, 0.018, 0.284), accentMat);
  stripeMesh.position.y = 0.118;
  waistBand.add(stripeMesh);

  rig.body.add(waistBand);
}
