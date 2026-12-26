import * as THREE from 'three';
import { BuildMaterial, GameModeId } from './types';
import { getMapProfile, ModeMapProfile } from './mapProfiles';

export const ISLAND_RADIUS = 560;
export const WATER_LEVEL = -1.8;

let _activeMapProfile: ModeMapProfile | null = null;

export function setActiveMapMode(modeId: GameModeId): ModeMapProfile {
  _activeMapProfile = getMapProfile(modeId);
  return _activeMapProfile;
}

export function getActiveMapProfile(): ModeMapProfile {
  return _activeMapProfile ?? getMapProfile('classic');
}

export function getActiveMapRadius(): number {
  return _activeMapProfile ? _activeMapProfile.radius : ISLAND_RADIUS;
}

export type WeatherPreset = 'golden' | 'overcast_rain' | 'dusk' | 'night' | 'sandstorm' | 'thunderstorm' | 'snow' | 'reality_collapse' | 'time_storm' | 'crystal_rain' | 'temporal_night';

let _cachedSoftwareGl: boolean | null = null;

export function detectSoftwareWebGL(): boolean {
  if (_cachedSoftwareGl !== null) return _cachedSoftwareGl;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) {
      _cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    _cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return _cachedSoftwareGl;
  } catch {
    _cachedSoftwareGl = true;
    return true;
  }
}

export function createRenderer(container: HTMLElement, isSoftwareGl: boolean, resolutionScale = 1): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
    stencil: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  const maxDpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.25);
  renderer.setPixelRatio(Math.max(0.65, maxDpr * resolutionScale));
  renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  container.appendChild(renderer.domElement);
  return renderer;
}

export function mergeStaticGeos(
  parts: Array<{
    geo: THREE.BufferGeometry;
    pos?: [number, number, number];
    rot?: [number, number, number];
    scale?: [number, number, number];
  }>,
): THREE.BufferGeometry {
  const prepped: THREE.BufferGeometry[] = [];
  let totalVerts = 0;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();

  for (const part of parts) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
    p.set(...(part.pos ?? [0, 0, 0]));
    e.set(...(part.rot ?? [0, 0, 0]));
    q.setFromEuler(e);
    s.set(...(part.scale ?? [1, 1, 1]));
    m.compose(p, q, s);
    g.applyMatrix4(m);
    if (!g.attributes.normal) g.computeVertexNormals();
    totalVerts += g.attributes.position.count;
    prepped.push(g);
  }

  const posOut = new Float32Array(totalVerts * 3);
  const normOut = new Float32Array(totalVerts * 3);
  const uvOut = new Float32Array(totalVerts * 2);
  let offset = 0;
  for (const g of prepped) {
    const pos = g.attributes.position as THREE.BufferAttribute;
    const norm = g.attributes.normal as THREE.BufferAttribute;
    const uv = g.attributes.uv as THREE.BufferAttribute | undefined;
    posOut.set(pos.array as Float32Array, offset * 3);
    normOut.set(norm.array as Float32Array, offset * 3);
    if (uv) {
      uvOut.set(uv.array as Float32Array, offset * 2);
    }
    offset += pos.count;
    g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(posOut, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normOut, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvOut, 2));
  out.computeBoundingSphere();
  return out;
}

export function scheduleAfterDraw(
  renderer: THREE.WebGLRenderer,
  cb: () => void,
  setTimerId: (id: number) => void,
): void {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  if (!gl || typeof gl.fenceSync !== 'function') {
    setTimerId(window.setTimeout(cb, 80));
    return;
  }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = () => {
    const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
    if (state === gl.UNSIGNALED) {
      setTimerId(window.setTimeout(poll, 5));
    } else {
      if (sync) gl.deleteSync(sync);
      setTimerId(window.setTimeout(cb, 80));
    }
  };
  setTimerId(window.setTimeout(poll, 5));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Classic deterministic mega-island heightfield (preserves all classic POIs inside r <= 125 & expands 4.4x around them)
function classicGroundHeightAt(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  const ang = Math.atan2(z, x);

  // Inner flat center for classic NEON CITY (0, 0)
  const flatCenter = Math.max(0, Math.min(1, (dist - 36) / 38));

  // Classic inner rolling waves + Star Lake + NW Ridge + South Desert
  const ridge =
    Math.sin(x * 0.032) * Math.cos(z * 0.028) * 5.2 +
    Math.sin((x + z) * 0.018) * 3.6 +
    Math.cos(x * 0.065 - z * 0.045) * 1.6;

  // Classic Star Lake / Nova Reactor (-12, -88)
  const lakeDist = Math.hypot(x + 12, z + 88);
  const lakeDip = lakeDist < 34 ? -Math.cos((lakeDist / 34) * (Math.PI / 2)) * 4.5 : 0;

  // Classic Mountain peak on northwest ridge (-108, -15)
  const peakDist = Math.hypot(x + 108, z + 15);
  const peak = peakDist < 42 ? Math.pow(1 - peakDist / 42, 1.8) * 18 : 0;

  // Classic Desert mesa on south (0, 95)
  const duneDist = Math.hypot(x, z - 95);
  const duneWave = duneDist < 48 ? Math.sin(x * 0.12) * 1.4 + (1 - duneDist / 48) * 2.5 : 0;

  // Expanded 8.0 mega-continent coastline (445m–488m radius), carving scenic bays toward Royal Island & Coral Isles
  const coastRipple =
    Math.sin(ang * 3 + 0.6) * 18 +
    Math.cos(ang * 5 - 1.1) * 13 +
    Math.sin(ang * 8) * 7;
  const swStraitAngleDiff = Math.atan2(Math.sin(ang - 2.46), Math.cos(ang - 2.46));
  const straitCarve = Math.exp(-(swStraitAngleDiff * swStraitAngleDiff) / 0.14) * 168;
  const seBayDiff = Math.atan2(Math.sin(ang - 0.56), Math.cos(ang - 0.56));
  const seCarve = Math.exp(-(seBayDiff * seBayDiff) / 0.11) * 145;
  const mainCoastR = 458 + coastRipple - straitCarve - seCarve;

  const mainLandMask = 1 - smoothstep(mainCoastR - 46, mainCoastR + 18, dist);

  // Outer multi-octave terrain character (keeps inner r < 245 intact!)
  const outerBlend = smoothstep(115, 165, dist);
  const farValleyBlend = smoothstep(255, 345, dist);
  const outerWaves =
    Math.sin(x * 0.022) * Math.cos(z * 0.024) * 7.5 +
    Math.sin(x * 0.052 - z * 0.041) * 2.8 +
    (Math.sin(x * 0.014 + z * 0.016) * 8.5 + Math.cos(x * 0.031 - z * 0.027) * 3.4) * farValleyBlend;

  let h = 0.6 + (ridge * flatCenter + peak + duneWave) * (1 - smoothstep(195, 490, dist) * 0.25) + lakeDip;
  h += outerWaves * outerBlend;

  // LEGENDARY PEAK (0, 0) — Elevated Free Fire high-ground plateau commanding the central island
  if (dist < 68) {
    const peakPlateau = 1 - smoothstep(30, 64, dist);
    const plateauH = 13.8 + Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.35;
    h = h * (1 - peakPlateau) + plateauH * peakPlateau;
  }

  // Submerge mainland past coastline
  h = h * mainLandMask + (1 - mainLandMask) * -6.6;

  // 1. MEGA CITY (198, -32) — Engineered level coastal metropolis plateau
  const megaCityDist = Math.hypot(x - 198, z + 32);
  if (megaCityDist < 66) {
    const cityFlat = 1 - smoothstep(46, 66, megaCityDist);
    h = h * (1 - cityFlat) + 2.2 * cityFlat;
  }

  // 2. DARK CITADEL (-192, -168) — Volcanic obsidian plateau surrounded by jagged basalt crags
  const darkDist = Math.hypot(x + 192, z + 168);
  if (darkDist < 70) {
    const plateau = 1 - smoothstep(30, 56, darkDist);
    const craterRing = Math.exp(-Math.pow((darkDist - 42) / 11, 2));
    const cragNoise = Math.abs(Math.sin(x * 0.11) * Math.cos(z * 0.11)) * 9.5 + 7.5;
    const citadelH = 4.6 + craterRing * cragNoise;
    h = h * (1 - plateau) + citadelH * plateau;
  }

  // 3. AURORA GLACIER (32, -228) — Frozen alpine basin ringed by snow peaks
  const auroraDist = Math.hypot(x - 32, z + 228);
  if (auroraDist < 72) {
    const alpineMask = 1 - smoothstep(48, 72, auroraDist);
    const ridgeRing = Math.exp(-Math.pow((auroraDist - 36) / 14, 2));
    const basin = Math.exp(-(auroraDist * auroraDist) / (22 * 22));
    const peakNoise = (0.65 + 0.35 * Math.sin(x * 0.09 + z * 0.07)) * 18.5;
    const alpineH = 2.4 + ridgeRing * peakNoise - basin * 1.4;
    h = h * (1 - alpineMask) + alpineH * alpineMask;
  }

  // 4. SOLARIS CANYON (98, 212) — Red-rock desert canyon & oasis surrounded by sandstone mesas
  const solarDist = Math.hypot(x - 98, z - 212);
  if (solarDist < 70) {
    const desertMask = 1 - smoothstep(46, 70, solarDist);
    const mesaRing = Math.exp(-Math.pow((solarDist - 38) / 10, 2));
    const oasisDip = Math.exp(-(solarDist * solarDist) / (13 * 13)) * 2.8;
    const mesaTop = (Math.sin(x * 0.08) * Math.cos(z * 0.08) > -0.15 ? 11.5 : 4.0) * mesaRing;
    const canyonH = 2.3 + mesaTop - oasisDip;
    h = h * (1 - desertMask) + canyonH * desertMask;
  }

  // 5. ROYAL ISLAND (-222, 178) — Detached luxury resort island across the Royal Strait
  const royalDist = Math.hypot(x + 222, z - 178);
  if (royalDist < 76) {
    const islandShape = 58 + Math.sin(Math.atan2(z - 178, x + 222) * 4) * 4.5;
    const royalMask = 1 - smoothstep(islandShape - 18, islandShape + 8, royalDist);
    const royalH = 2.1 + Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.45 * smoothstep(26, 44, royalDist);
    h = Math.max(h, -6.2 * (1 - royalMask) + royalH * royalMask);
  }

  // 6. EMERALD WOODS (0, -395) — Giant woodland basin & forest river ridge
  const emeraldDist = Math.hypot(x, z + 395);
  if (emeraldDist < 95) {
    const emMask = 1 - smoothstep(64, 95, emeraldDist);
    const forestRolling = 3.2 + Math.sin(x * 0.045) * Math.cos(z * 0.045) * 3.6;
    const streamDip = Math.exp(-Math.pow((x - 12) / 13, 2)) * 2.4;
    h = h * (1 - emMask) + (forestRolling - streamDip) * emMask;
  }

  // 7. IRONVALE VILLAGE (-405, 16) — Graded highland mountain village terrace
  const ironDist = Math.hypot(x + 405, z - 16);
  if (ironDist < 78) {
    const ivFlat = 1 - smoothstep(42, 78, ironDist);
    const ivRim = Math.exp(-Math.pow((ironDist - 54) / 12, 2)) * 6.5;
    h = h * (1 - ivFlat) + (3.6 + ivRim) * ivFlat;
  }

  // 8. TITAN HARBOR (235, 345) — Level southern port apron & bay
  const titanDist = Math.hypot(x - 235, z - 345);
  if (titanDist < 72) {
    const tFlat = 1 - smoothstep(44, 72, titanDist);
    h = h * (1 - tFlat) + 1.8 * tFlat;
  }

  // 9. CORAL ISLES (395, 255) — Satellite tropical coral island across the SE lagoon
  const coralDist = Math.hypot(x - 395, z - 255);
  if (coralDist < 88) {
    const shape = 64 + Math.sin(Math.atan2(z - 255, x - 395) * 5) * 6.0;
    const cMask = 1 - smoothstep(shape - 20, shape + 10, coralDist);
    const ch = 2.4 + Math.sin(x * 0.07) * Math.cos(z * 0.07) * 1.4;
    h = Math.max(h, -6.4 * (1 - cMask) + ch * cMask);
  }

  // 10. NORTHERN SATELLITE ISLE (-345, -355) — Misty northern pine outpost isle
  const northIsleDist = Math.hypot(x + 345, z + 355);
  if (northIsleDist < 74) {
    const nShape = 54 + Math.cos(Math.atan2(z + 355, x + 345) * 4) * 5;
    const nMask = 1 - smoothstep(nShape - 18, nShape + 8, northIsleDist);
    const nh = 3.2 + (nShape - northIsleDist) * 0.08;
    h = Math.max(h, -6.4 * (1 - nMask) + nh * nMask);
  }

  // Gentle highway grading along Inner Ring Road (r ≈ 154) & Outer Expressway Ring (r ≈ 335)
  const ringDist = Math.abs(dist - 154);
  if (ringDist < 9 && h > 0.2) {
    const roadGrade = 1 - smoothstep(3.5, 9, ringDist);
    h = h * (1 - roadGrade * 0.65) + 1.8 * (roadGrade * 0.65);
  }
  const outerRingDist = Math.abs(dist - 335);
  if (outerRingDist < 10 && h > 0.2) {
    const oGrade = 1 - smoothstep(4.0, 10, outerRingDist);
    h = h * (1 - oGrade * 0.65) + 2.4 * (oGrade * 0.65);
  }

  return h;
}

// Active map heightfield (unique terrain per mode; Classic/Squad preserve original mega-island)
export function groundHeightAt(x: number, z: number): number {
  if (_activeMapProfile) {
    return _activeMapProfile.heightFn(x, z, classicGroundHeightAt);
  }
  return classicGroundHeightAt(x, z);
}

function classicGetZoneColor(x: number, z: number, h: number): THREE.Color {
  const c = new THREE.Color();
  if (h < -0.45) return c.set('#b8a482'); // wet coastal sand & golden resort shoreline

  // LEGENDARY PEAK (0, 0) — Terracotta courtyards, cobblestone paths, manicured lawns & mountain slopes
  const peakCenterDist = Math.hypot(x, z);
  if (peakCenterDist < 64) {
    if (peakCenterDist < 16) {
      // Mansion front courtyard & fountain plaza (terracotta paving with warm stone patterns)
      const checker = (Math.floor(x * 0.7) + Math.floor(z * 0.7)) % 2 === 0;
      return c.set(checker ? '#c2410c' : '#9a3412');
    }
    if (peakCenterDist < 36) {
      // Main plateau grounds: cobblestone driveway corridors and lush Bermuda lawn
      const isRoadWay = (Math.abs(x) < 4.2 && z > -18 && z < 32) || (Math.abs(z - 16) < 3.8 && x > -28 && x < 28);
      if (isRoadWay) return c.set('#64748b'); // stone paved driveway
      return c.set('#4d7c0f'); // vibrant hilltop grass
    }
    // Hillside slopes descending from the plateau
    const slopeNoise = Math.sin(x * 0.15) * Math.cos(z * 0.15);
    if (slopeNoise > 0.45) return c.set('#78350f'); // exposed rocky reddish earth
    return c.set('#365314'); // rugged slope turf
  }

  // Mega City (198, -32) — Sleek futuristic slate/obsidian metropolis
  const megaDist = Math.hypot(x - 198, z + 32);
  if (megaDist < 56) {
    const checker = ((Math.floor((x + 400) / 14) + Math.floor((z + 400) / 14)) % 2 === 0);
    return c.set(checker ? '#242a36' : '#1b202b');
  }

  // Royal Island (-222, 178) — Emerald resort turf & travertine marble plaza
  const royalDist = Math.hypot(x + 222, z - 178);
  if (royalDist < 62) {
    if (royalDist < 22) return c.set('#d8cfc0'); // royal marble plaza
    if (h < 0.8) return c.set('#dfd1b2'); // white luxury beach sand
    return c.set('#2e6f40'); // lush tropical resort grass
  }

  // Dark Citadel (-192, -168) — Volcanic obsidian & glowing ember fissures
  const darkDist = Math.hypot(x + 192, z + 168);
  if (darkDist < 64) {
    const fissure = Math.sin(x * 0.25 + z * 0.18) * Math.cos(x * 0.14 - z * 0.27);
    if (fissure > 0.78 && darkDist > 18) return c.set('#991b1b'); // glowing volcanic fissure seam
    if (h > 11) return c.set('#29252c'); // jagged dark basalt spire slope
    return c.set('#1c1922'); // obsidian volcanic ground
  }

  // Aurora Glacier (32, -228) — Ice, snowfields, and frozen lake
  const auroraDist = Math.hypot(x - 32, z + 228);
  if (auroraDist < 68) {
    if (auroraDist < 16) return c.set('#7dd3fc'); // glacial ice sheet
    if (h > 6.5) return c.set('#e2e8f0'); // deep alpine snow
    return c.set('#94a3b8'); // frost rock & permafrost
  }

  // Solaris Canyon (98, 212) — Red-rock sandstone & desert oasis
  const solarDist = Math.hypot(x - 98, z - 212);
  if (solarDist < 66) {
    if (solarDist < 10) return c.set('#0f766e'); // oasis emerald bank
    if (h > 6.5) return c.set('#9a3412'); // canyon red sandstone cliff
    return c.set('#c9945a'); // warm desert canyon sand
  }

  // Mega Nature 8.0 Outer Biomes
  if (Math.hypot(x, z + 395) < 92) return c.set('#234229'); // Emerald Woods deep redwood moss floor
  if (Math.hypot(x + 405, z - 16) < 62) return c.set(Math.hypot(x + 405, z - 16) < 26 ? '#57534e' : '#4a613a'); // Ironvale Village stone & pasture
  if (Math.hypot(x - 395, z - 255) < 76) return c.set(h < 1.1 ? '#efe2c0' : '#2f7a49'); // Coral Isles white beach & jungle
  if (Math.hypot(x - 235, z - 345) < 62) return c.set('#374151'); // Titan Harbor tarmac

  // Classic Inner Biomes preserved!
  if (z > 62 && Math.abs(x) < 62) return c.set('#bfa06f'); // Storm Valley desert dunes
  if (x < -55 && x > -135 && z > 35 && z < 115) return c.set('#4a5058'); // Royal Outpost tarmac
  if (x > 50 && x < 130 && z > 35 && z < 115) return c.set('#4b453f'); // Lost Harbor foundry soil
  if (h > 13.5) return c.set('#c4ccd6'); // high alpine rock & snow dusting
  if (h > 7.5) return c.set('#59606a'); // weathered granite slope
  if (x > 30 && z < -20 && peakCenterDist < 145) return c.set('#2c4429'); // Deep pine ridge floor

  // Temperate meadows, rural pastures & outer forest micro-variation
  const patch = Math.sin(x * 0.11) * Math.cos(z * 0.11) * 0.045;
  c.set(z < -110 ? '#2b4a2f' : z > 180 ? '#5c6b3a' : '#3d582e');
  c.offsetHSL(patch * 0.22, 0, patch);
  return c;
}

export function getZoneColor(x: number, z: number, h: number): THREE.Color {
  if (_activeMapProfile) {
    return _activeMapProfile.colorFn(x, z, h, classicGetZoneColor);
  }
  return classicGetZoneColor(x, z, h);
}

function deterministicNoise(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 10000) / 10000;
  };
}

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

const _pbrCache = new Map<BuildMaterial, PbrTextureSet>();
const _asphaltCache = new Map<boolean, PbrTextureSet>();
let _terrainDetailCache: THREE.CanvasTexture | null = null;
let _terrainBumpCache: THREE.CanvasTexture | null = null;
let _treeBarkCache: PbrTextureSet | null = null;
const _facadeCache = new Map<string, THREE.CanvasTexture>();
let _waterBumpCache: THREE.CanvasTexture | null = null;
let _contactShadowCache: THREE.CanvasTexture | null = null;
const _skyCache = new Map<WeatherPreset, THREE.CanvasTexture>();

export function createPbrMaterialTextures(material: BuildMaterial): PbrTextureSet {
  const cached = _pbrCache.get(material);
  if (cached) return cached;
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const rnd = deterministicNoise(material === 'wood' ? 101 : material === 'stone' ? 202 : 303);

  if (material === 'wood') {
    ctx.fillStyle = '#6f4a2b';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    const plankH = size / 8;
    for (let i = 0; i < 8; i++) {
      const shade = 92 + Math.floor(rnd() * 34);
      ctx.fillStyle = `rgb(${shade + 22}, ${Math.floor(shade * 0.68)}, ${Math.floor(shade * 0.42)})`;
      ctx.fillRect(0, i * plankH, size, plankH - 3);
      bCtx.fillStyle = `rgb(${135 + Math.floor(rnd() * 25)}, ${135 + Math.floor(rnd() * 25)}, ${135 + Math.floor(rnd() * 25)})`;
      bCtx.fillRect(0, i * plankH, size, plankH - 3);

      // Dark plank seam
      ctx.fillStyle = '#2d1a0c';
      ctx.fillRect(0, (i + 1) * plankH - 3, size, 3);
      bCtx.fillStyle = '#181818';
      bCtx.fillRect(0, (i + 1) * plankH - 3, size, 3);

      // Fine wood grain fibers
      for (let g = 0; g < 18; g++) {
        const gy = i * plankH + 4 + rnd() * (plankH - 10);
        ctx.strokeStyle = `rgba(38, 20, 8, ${0.14 + rnd() * 0.16})`;
        ctx.lineWidth = 1 + rnd() * 1.5;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(size * 0.33, gy + (rnd() - 0.5) * 10, size * 0.66, gy + (rnd() - 0.5) * 10, size, gy);
        ctx.stroke();

        bCtx.strokeStyle = 'rgba(70,70,70,0.35)';
        bCtx.lineWidth = 1;
        bCtx.beginPath();
        bCtx.moveTo(0, gy);
        bCtx.lineTo(size, gy);
        bCtx.stroke();
      }

      // Nail heads
      ctx.fillStyle = '#334155';
      bCtx.fillStyle = '#dcdcdc';
      for (const nx of [28, size - 28]) {
        ctx.beginPath();
        ctx.arc(nx, i * plankH + plankH * 0.5, 3, 0, Math.PI * 2);
        ctx.fill();
        bCtx.beginPath();
        bCtx.arc(nx, i * plankH + plankH * 0.5, 3, 0, Math.PI * 2);
        bCtx.fill();
      }
    }
  } else if (material === 'stone') {
    ctx.fillStyle = '#4e545c';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#262626';
    bCtx.fillRect(0, 0, size, size);

    const rows = 4;
    const cols = 4;
    const bw = size / cols;
    const bh = size / rows;
    for (let r = 0; r < rows; r++) {
      const offset = r % 2 === 0 ? 0 : bw * 0.5;
      for (let c = -1; c <= cols; c++) {
        const bx = c * bw + offset;
        const by = r * bh;
        const lum = 104 + Math.floor(rnd() * 34);
        ctx.fillStyle = `rgb(${lum}, ${lum + 3}, ${lum + 7})`;
        ctx.fillRect(bx + 3, by + 3, bw - 6, bh - 6);
        bCtx.fillStyle = `rgb(${155 + Math.floor(rnd() * 30)}, ${155 + Math.floor(rnd() * 30)}, ${155 + Math.floor(rnd() * 30)})`;
        bCtx.fillRect(bx + 3, by + 3, bw - 6, bh - 6);
      }
    }
    // Concrete speckles & surface pitting
    for (let i = 0; i < 1600; i++) {
      const x = rnd() * size;
      const y = rnd() * size;
      const dark = rnd() > 0.5;
      ctx.fillStyle = dark ? 'rgba(20,24,28,0.22)' : 'rgba(220,226,232,0.14)';
      ctx.fillRect(x, y, 2.5, 2.5);
      bCtx.fillStyle = dark ? 'rgba(30,30,30,0.4)' : 'rgba(225,225,225,0.28)';
      bCtx.fillRect(x, y, 2.5, 2.5);
    }
  } else {
    // Brushed military armored steel plate
    ctx.fillStyle = '#3f4752';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    // Beveled frame & ribs
    ctx.fillStyle = '#4e5866';
    ctx.fillRect(14, 14, size - 28, size - 28);
    bCtx.fillStyle = '#b4b4b4';
    bCtx.fillRect(14, 14, size - 28, size - 28);

    // Corrugated tactical steel ribs
    for (let y = 42; y < size - 42; y += 44) {
      ctx.fillStyle = '#313842';
      ctx.fillRect(34, y, size - 68, 12);
      ctx.fillStyle = '#647080';
      ctx.fillRect(34, y + 12, size - 68, 4);
      bCtx.fillStyle = '#454545';
      bCtx.fillRect(34, y, size - 68, 12);
      bCtx.fillStyle = '#e2e2e2';
      bCtx.fillRect(34, y + 12, size - 68, 4);
    }

    // Brushed metal streaks
    for (let i = 0; i < 400; i++) {
      const y = rnd() * size;
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(0, y, size, 1);
    }

    // Steel rivets
    for (let rx = 32; rx <= size - 32; rx += 64) {
      for (const ry of [24, size - 24]) {
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.arc(rx, ry, 5, 0, Math.PI * 2);
        ctx.fill();
        bCtx.fillStyle = '#ffffff';
        bCtx.beginPath();
        bCtx.arc(rx, ry, 5, 0, Math.PI * 2);
        bCtx.fill();
      }
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 4;

  const res = { map, bumpMap };
  _pbrCache.set(material, res);
  return res;
}

export function createMaterialTexture(material: BuildMaterial): THREE.CanvasTexture {
  return createPbrMaterialTextures(material).map;
}

export function createAsphaltTexture(withMarkings = false): PbrTextureSet {
  const cached = _asphaltCache.get(withMarkings);
  if (cached) return cached;
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#252930';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);

  const rnd = deterministicNoise(909);
  for (let i = 0; i < 6500; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const v = 26 + Math.floor(rnd() * 34);
    ctx.fillStyle = `rgb(${v}, ${v + 2}, ${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
    const bv = 90 + Math.floor(rnd() * 90);
    bCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  // Subtle concrete slab joints
  ctx.strokeStyle = 'rgba(10,12,16,0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, size - 4, size - 4);
  ctx.beginPath();
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.stroke();

  if (withMarkings) {
    ctx.strokeStyle = 'rgba(234, 179, 8, 0.72)';
    ctx.lineWidth = 6;
    ctx.setLineDash([24, 18]);
    ctx.strokeRect(20, 20, size - 40, size - 40);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 4;

  const res = { map, bumpMap };
  _asphaltCache.set(withMarkings, res);
  return res;
}

export function createTerrainDetailTexture(): THREE.CanvasTexture {
  if (_terrainDetailCache) return _terrainDetailCache;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#cfcfcf';
  ctx.fillRect(0, 0, size, size);

  const rnd = deterministicNoise(404);
  // Natural soil strata & grass micro-blades
  for (let i = 0; i < 6000; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const l = 165 + Math.floor(rnd() * 75);
    ctx.fillStyle = `rgba(${l}, ${l}, ${l}, 0.48)`;
    ctx.fillRect(x, y, 2 + rnd() * 2, 2 + rnd() * 2);
  }
  for (let i = 0; i < 900; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    ctx.strokeStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(40,40,40,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rnd() - 0.5) * 5, y + 2 + rnd() * 3);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(92, 92);
  tex.anisotropy = 4;
  _terrainDetailCache = tex;
  return tex;
}

export function createTerrainBumpTexture(): THREE.CanvasTexture {
  if (_terrainBumpCache) return _terrainBumpCache;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  const rnd = deterministicNoise(606);
  for (let i = 0; i < 2200; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const lum = 80 + Math.floor(rnd() * 130);
    const r = 1.5 + rnd() * 2.4;
    ctx.fillStyle = `rgba(${lum}, ${lum}, ${lum}, 0.45)`;
    ctx.fillRect(x, y, r, r);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(92, 92);
  tex.anisotropy = 4;
  _terrainBumpCache = tex;
  return tex;
}

export function createTreeBarkTexture(): PbrTextureSet {
  if (_treeBarkCache) return _treeBarkCache;
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#4a3525';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, size, size);

  const rnd = deterministicNoise(818);
  for (let i = 0; i < 160; i++) {
    const x = rnd() * size;
    const w = 2 + rnd() * 5;
    const dark = rnd() > 0.45;
    ctx.fillStyle = dark ? 'rgba(28, 17, 9, 0.55)' : 'rgba(110, 82, 56, 0.4)';
    ctx.fillRect(x, 0, w, size);
    bCtx.fillStyle = dark ? 'rgba(30, 30, 30, 0.65)' : 'rgba(210, 210, 210, 0.5)';
    bCtx.fillRect(x, 0, w, size);
  }
  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  _treeBarkCache = { map, bumpMap };
  return _treeBarkCache;
}

export function createBuildingFacadeTexture(accentHex = '#38bdf8'): THREE.CanvasTexture {
  const cached = _facadeCache.get(accentHex);
  if (cached) return cached;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#152232';
  ctx.fillRect(0, 0, size, size);

  const rnd = deterministicNoise(515);
  const cols = 8;
  const rows = 8;
  const cw = size / cols;
  const rh = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = rnd() > 0.48;
      const gx = c * cw + 6;
      const gy = r * rh + 8;
      const gw = cw - 12;
      const gh = rh - 16;
      const grad = ctx.createLinearGradient(gx, gy, gx, gy + gh);
      if (lit) {
        grad.addColorStop(0, rnd() > 0.7 ? accentHex : '#fef3c7');
        grad.addColorStop(1, '#334155');
      } else {
        grad.addColorStop(0, '#274059');
        grad.addColorStop(1, '#0f1d2e');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(gx, gy, gw, gh);
      // Window frame & sill
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.strokeRect(gx, gy, gw, gh);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  _facadeCache.set(accentHex, tex);
  return tex;
}

export function createWaterBumpTexture(): THREE.CanvasTexture {
  if (_waterBumpCache) return _waterBumpCache;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  const rnd = deterministicNoise(707);
  for (let i = 0; i < 640; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const w = 16 + rnd() * 44;
    const h = 3 + rnd() * 6;
    const lum = 75 + Math.floor(rnd() * 140);
    ctx.fillStyle = `rgba(${lum},${lum},${lum},0.38)`;
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(54, 54);
  _waterBumpCache = tex;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  if (_contactShadowCache) return _contactShadowCache;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  _contactShadowCache = new THREE.CanvasTexture(canvas);
  return _contactShadowCache;
}

export function createRealisticSkyTexture(preset: WeatherPreset = 'golden'): THREE.CanvasTexture {
  const cached = _skyCache.get(preset);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  if (preset === 'golden') {
    grad.addColorStop(0, '#182b49');
    grad.addColorStop(0.28, '#36557a');
    grad.addColorStop(0.52, '#7c8ba1');
    grad.addColorStop(0.68, '#d99b66');
    grad.addColorStop(0.84, '#e5b887');
    grad.addColorStop(1, '#334155');
  } else if (preset === 'overcast_rain') {
    grad.addColorStop(0, '#1f2833');
    grad.addColorStop(0.35, '#37424f');
    grad.addColorStop(0.65, '#596675');
    grad.addColorStop(0.86, '#717d8a');
    grad.addColorStop(1, '#2c3540');
  } else if (preset === 'dusk') {
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.35, '#1e293b');
    grad.addColorStop(0.62, '#6d4555');
    grad.addColorStop(0.78, '#c26d47');
    grad.addColorStop(1, '#1e293b');
  } else if (preset === 'sandstorm') {
    grad.addColorStop(0, '#5c422a');
    grad.addColorStop(0.38, '#8a623b');
    grad.addColorStop(0.68, '#b88854');
    grad.addColorStop(0.88, '#cba16d');
    grad.addColorStop(1, '#4d3724');
  } else if (preset === 'thunderstorm') {
    grad.addColorStop(0, '#0b1018');
    grad.addColorStop(0.32, '#182231');
    grad.addColorStop(0.65, '#2b394a');
    grad.addColorStop(0.86, '#394859');
    grad.addColorStop(1, '#121821');
  } else if (preset === 'snow') {
    grad.addColorStop(0, '#36506b');
    grad.addColorStop(0.36, '#6e8ea8');
    grad.addColorStop(0.66, '#adc2d4');
    grad.addColorStop(0.86, '#d9e5f0');
    grad.addColorStop(1, '#64748b');
  } else if (preset === 'reality_collapse') {
    grad.addColorStop(0, '#090216');
    grad.addColorStop(0.28, '#1e0b3f');
    grad.addColorStop(0.56, '#3b1464');
    grad.addColorStop(0.78, '#0c4a6e');
    grad.addColorStop(1, '#090d1a');
  } else if (preset === 'time_storm') {
    grad.addColorStop(0, '#110c24');
    grad.addColorStop(0.3, '#31104e');
    grad.addColorStop(0.6, '#6b21a8');
    grad.addColorStop(0.85, '#9333ea');
    grad.addColorStop(1, '#1e1b4b');
  } else if (preset === 'crystal_rain') {
    grad.addColorStop(0, '#0c1b2a');
    grad.addColorStop(0.32, '#1b3a4b');
    grad.addColorStop(0.65, '#2874a6');
    grad.addColorStop(0.88, '#5499c7');
    grad.addColorStop(1, '#154360');
  } else if (preset === 'temporal_night') {
    grad.addColorStop(0, '#05030a');
    grad.addColorStop(0.35, '#0f0722');
    grad.addColorStop(0.68, '#1e1b4b');
    grad.addColorStop(0.9, '#312e81');
    grad.addColorStop(1, '#020617');
  } else {
    // night ops
    grad.addColorStop(0, '#030712');
    grad.addColorStop(0.42, '#0a1222');
    grad.addColorStop(0.74, '#162338');
    grad.addColorStop(1, '#0b1320');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle volumetric cloud strata
  const rnd = deterministicNoise(preset === 'night' || preset === 'reality_collapse' ? 77 : 55);
  const cloudAlpha =
    preset === 'overcast_rain' || preset === 'thunderstorm' || preset === 'sandstorm'
      ? 0.28
      : preset === 'night'
        ? 0.08
        : 0.16;
  for (let i = 0; i < 48; i++) {
    const cx = rnd() * 1024;
    const cy = 95 + rnd() * 230;
    const w = 120 + rnd() * 260;
    const h = 14 + rnd() * 38;
    ctx.fillStyle =
      preset === 'golden' && cy > 230
        ? `rgba(255, 206, 158, ${cloudAlpha})`
        : preset === 'dusk' && cy > 240
          ? `rgba(232, 134, 96, ${cloudAlpha})`
          : preset === 'sandstorm'
            ? `rgba(222, 178, 124, ${cloudAlpha})`
            : preset === 'reality_collapse'
              ? i % 2 === 0
                ? `rgba(168, 85, 247, ${cloudAlpha * 0.9})`
                : `rgba(34, 211, 238, ${cloudAlpha * 0.75})`
              : preset === 'thunderstorm'
                ? `rgba(110, 128, 152, ${cloudAlpha})`
                : `rgba(205, 218, 232, ${cloudAlpha})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft sun/moon glow, stars, or Reality Collapse sky rift
  if (preset === 'night') {
    for (let i = 0; i < 220; i++) {
      const sx = rnd() * 1024;
      const sy = rnd() * 240;
      const r = rnd() * 1.4 + 0.4;
      ctx.fillStyle = `rgba(226, 238, 255, ${0.4 + rnd() * 0.5})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const moonGrad = ctx.createRadialGradient(740, 120, 4, 740, 120, 68);
    moonGrad.addColorStop(0, 'rgba(235, 245, 255, 0.95)');
    moonGrad.addColorStop(0.25, 'rgba(180, 205, 240, 0.35)');
    moonGrad.addColorStop(1, 'rgba(180, 205, 240, 0)');
    ctx.fillStyle = moonGrad;
    ctx.fillRect(670, 50, 140, 140);
  } else if (preset === 'reality_collapse') {
    for (let i = 0; i < 180; i++) {
      const sx = rnd() * 1024;
      const sy = rnd() * 260;
      const r = rnd() * 1.5 + 0.5;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(34,211,238,0.8)' : 'rgba(244,114,182,0.75)';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const riftGrad = ctx.createRadialGradient(512, 175, 12, 512, 175, 210);
    riftGrad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    riftGrad.addColorStop(0.18, 'rgba(34, 211, 238, 0.72)');
    riftGrad.addColorStop(0.45, 'rgba(168, 85, 247, 0.48)');
    riftGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = riftGrad;
    ctx.fillRect(290, 0, 444, 380);
  } else if (preset === 'golden' || preset === 'dusk' || preset === 'snow') {
    const sunY = preset === 'golden' ? 285 : preset === 'snow' ? 220 : 315;
    const sunGrad = ctx.createRadialGradient(720, sunY, 8, 720, sunY, 150);
    sunGrad.addColorStop(0, preset === 'snow' ? 'rgba(240, 249, 255, 0.9)' : 'rgba(255, 246, 224, 0.95)');
    sunGrad.addColorStop(0.22, preset === 'snow' ? 'rgba(186, 230, 253, 0.4)' : 'rgba(251, 189, 114, 0.45)');
    sunGrad.addColorStop(1, 'rgba(251, 189, 114, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(560, sunY - 160, 320, 320);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _skyCache.set(preset, tex);
  return tex;
}

export function createCosmicVortexTexture(): THREE.CanvasTexture {
  return createRealisticSkyTexture('golden');
}

export function createSkyGradientTexture(): THREE.CanvasTexture {
  return createRealisticSkyTexture('golden');
}

let _prewarmed = false;
export function prewarmWorldTextures(): void {
  if (_prewarmed || typeof document === 'undefined') return;
  _prewarmed = true;
  detectSoftwareWebGL();
  createTerrainDetailTexture();
  createTerrainBumpTexture();
  createTreeBarkTexture();
  createBuildingFacadeTexture('#38bdf8');
  createWaterBumpTexture();
}
