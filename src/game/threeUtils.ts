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

export function createRenderer(
  container: HTMLElement,
  isSoftwareGl: boolean,
  resolutionScale = 1,
  maxPixelRatio = 2.0,
): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
    stencil: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const maxDpr = isSoftwareGl
    ? 1
    : Math.min(Math.max(window.devicePixelRatio || 1, 1.25), maxPixelRatio);
  renderer.setPixelRatio(Math.max(0.75, Math.min(maxPixelRatio, maxDpr * resolutionScale)));
  renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = isSoftwareGl ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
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

function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function vnoise2(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm2(x: number, z: number): number {
  return (
    vnoise2(x, z) * 0.54 +
    vnoise2(x * 2.03 + 17.1, z * 2.03 - 9.4) * 0.30 +
    vnoise2(x * 4.11 - 5.7, z * 4.11 + 21.3) * 0.16
  );
}

// Classic deterministic mega-island heightfield (preserves all classic POIs & bridges while enriching coastline, beaches & tropical hill relief)
function classicGroundHeightAt(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  const ang = Math.atan2(z, x);

  // Inner flat center for classic NEON CITY / PEAK approaches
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

  // Natural Bermuda-inspired mega-island coastline with sandy coves, lagoons & scenic peninsulas
  const coastNoise = (fbm2(Math.cos(ang) * 2.6 + 5.2, Math.sin(ang) * 2.6 + 8.4) - 0.5) * 34;
  const coastRipple =
    Math.sin(ang * 3 + 0.6) * 18 +
    Math.cos(ang * 5 - 1.1) * 13 +
    Math.sin(ang * 8) * 7 +
    coastNoise;
  const swStraitAngleDiff = Math.atan2(Math.sin(ang - 2.46), Math.cos(ang - 2.46));
  const straitCarve = Math.exp(-(swStraitAngleDiff * swStraitAngleDiff) / 0.145) * 172;
  const seBayDiff = Math.atan2(Math.sin(ang - 0.56), Math.cos(ang - 0.56));
  const seCarve = Math.exp(-(seBayDiff * seBayDiff) / 0.115) * 148;
  // Subtle northern inlet cove (reminiscent of Shipyard/Riverside canal mouth)
  const nCoveDiff = Math.atan2(Math.sin(ang + 1.42), Math.cos(ang + 1.42));
  const nCoveCarve = Math.exp(-(nCoveDiff * nCoveDiff) / 0.016) * 44;
  const mainCoastR = 460 + coastRipple - straitCarve - seCarve - nCoveCarve;

  // Broader gentle shallow sandbar shelf (-58..+24) for gorgeous crystal-turquoise beaches
  const mainLandMask = 1 - smoothstep(mainCoastR - 54, mainCoastR + 22, dist);

  // Outer multi-octave natural terrain character
  const outerBlend = smoothstep(115, 165, dist);
  const farValleyBlend = smoothstep(255, 345, dist);
  const organicDetail = (fbm2(x * 0.013 + 3.1, z * 0.013 - 2.4) - 0.5) * 4.4;
  const outerWaves =
    Math.sin(x * 0.022) * Math.cos(z * 0.024) * 7.2 +
    Math.sin(x * 0.052 - z * 0.041) * 2.5 +
    organicDetail +
    (Math.sin(x * 0.014 + z * 0.016) * 8.2 + Math.cos(x * 0.031 - z * 0.027) * 3.2) * farValleyBlend;

  let h = 0.75 + (ridge * flatCenter + peak + duneWave) * (1 - smoothstep(195, 490, dist) * 0.25) + lakeDip;
  h += outerWaves * outerBlend;

  // LEGENDARY PEAK (0, 0) — Elevated Free Fire Bermuda-style central plateau with sweeping grassy slopes
  if (dist < 72) {
    const peakPlateau = 1 - smoothstep(30, 68, dist);
    const plateauH = 13.8 + Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.35;
    h = h * (1 - peakPlateau) + plateauH * peakPlateau;
  }

  // Submerge mainland past coastline with bright sandy underwater shelf
  h = h * mainLandMask + (1 - mainLandMask) * -6.4;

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

  // 5. ROYAL ISLAND (-222, 178) — Detached tropical resort island across the turquoise Royal Strait
  const royalDist = Math.hypot(x + 222, z - 178);
  if (royalDist < 84) {
    const rAng = Math.atan2(z - 178, x + 222);
    const islandShape = 60 + Math.sin(rAng * 4) * 5.2 + Math.cos(rAng * 3 + 0.9) * 3.5;
    const royalMask = 1 - smoothstep(islandShape - 20, islandShape + 10, royalDist);
    const royalH = 2.2 + Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.5 * smoothstep(26, 44, royalDist);
    h = Math.max(h, -6.0 * (1 - royalMask) + royalH * royalMask);
  }

  // 6. EMERALD WOODS (0, -395) — Giant sunlit woodland basin & forest river ridge
  const emeraldDist = Math.hypot(x, z + 395);
  if (emeraldDist < 95) {
    const emMask = 1 - smoothstep(64, 95, emeraldDist);
    const forestRolling = 3.2 + Math.sin(x * 0.045) * Math.cos(z * 0.045) * 3.4;
    const streamDip = Math.exp(-Math.pow((x - 12) / 13, 2)) * 2.6;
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

  // 9. CORAL ISLES (395, 255) — Elongated crescent Sentosa-inspired tropical coral island across SE lagoon
  const coralDist = Math.hypot((x - 395) * 0.92, (z - 255) * 1.08);
  if (coralDist < 94) {
    const cAng = Math.atan2(z - 255, x - 395);
    const shape = 67 + Math.sin(cAng * 5) * 6.2 + Math.cos(cAng * 2 - 0.7) * 8.5;
    const cMask = 1 - smoothstep(shape - 22, shape + 11, coralDist);
    const ch = 2.45 + Math.sin(x * 0.07) * Math.cos(z * 0.07) * 1.35;
    h = Math.max(h, -6.2 * (1 - cMask) + ch * cMask);
  }

  // 10. NORTHERN SATELLITE ISLE (-345, -355) — Misty northern pine outpost isle
  const northIsleDist = Math.hypot(x + 345, z + 355);
  if (northIsleDist < 76) {
    const nShape = 55 + Math.cos(Math.atan2(z + 355, x + 345) * 4) * 5.2;
    const nMask = 1 - smoothstep(nShape - 19, nShape + 9, northIsleDist);
    const nh = 3.2 + (nShape - northIsleDist) * 0.08;
    h = Math.max(h, -6.2 * (1 - nMask) + nh * nMask);
  }

  // 11. Scenic northern lagoon sandbar islet (72, -492) echoing Bermuda's iconic tiny north islet
  const miniNorthDist = Math.hypot(x - 72, z + 492);
  if (miniNorthDist < 40) {
    const mnShape = 24 + Math.sin(Math.atan2(z + 492, x - 72) * 3) * 4;
    const mnMask = 1 - smoothstep(mnShape - 10, mnShape + 6, miniNorthDist);
    const mnh = 2.8 + (1 - miniNorthDist / 36) * 2.4;
    h = Math.max(h, -6.2 * (1 - mnMask) + mnh * mnMask);
  }

  // Gentle highway grading along Inner Ring Road (r ≈ 154) & Outer Expressway Ring (r ≈ 335)
  const ringDist = Math.abs(dist - 154);
  if (ringDist < 10 && h > 0.2) {
    const roadGrade = 1 - smoothstep(3.8, 10, ringDist);
    h = h * (1 - roadGrade * 0.72) + 1.8 * (roadGrade * 0.72);
  }
  const outerRingDist = Math.abs(dist - 335);
  if (outerRingDist < 11 && h > 0.2) {
    const oGrade = 1 - smoothstep(4.2, 11, outerRingDist);
    h = h * (1 - oGrade * 0.72) + 2.4 * (oGrade * 0.72);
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

const _cA = new THREE.Color();
const _cB = new THREE.Color();
const _cRock = new THREE.Color('#8e8577');
const _cSandWet = new THREE.Color('#c8b68c');
const _cSandDry = new THREE.Color('#e8d9b0');
const _cSandShelf = new THREE.Color('#a8d8d4');
const _cSeabed = new THREE.Color('#1f566e');
const _cGrassMeadow = new THREE.Color('#6ea048');
const _cGrassSunlit = new THREE.Color('#8ab054');
const _cGrassForest = new THREE.Color('#3f7035');
const _cGrassDry = new THREE.Color('#b6a56d');

function classicGetZoneColor(x: number, z: number, h: number): THREE.Color {
  const c = new THREE.Color();

  // Underwater bathymetry seabed — bright sunlit aqua sandbars fading smoothly to deep sea
  if (h < -0.55) {
    const shallowT = smoothstep(-5.8, -0.55, h);
    c.copy(_cSeabed).lerp(_cSandShelf, shallowT * 0.65).lerp(_cSandWet, smoothstep(-2.4, -0.55, h));
    return c;
  }

  // Natural multi-scale noise for organic biome/meadow variation (zero harsh circle edges!)
  const nMacro = fbm2(x * 0.012 + 4.3, z * 0.012 - 7.1);
  const nMicro = fbm2(x * 0.055 - 1.9, z * 0.055 + 3.7);
  const peakCenterDist = Math.hypot(x, z);

  // Base sunlit tropical Bermuda meadow palette (bright sage-emerald + sunlit lime + warm dirt paths + rich forest groves)
  c.copy(_cGrassMeadow);
  c.lerp(_cGrassSunlit, smoothstep(0.36, 0.78, nMacro));
  c.lerp(_cGrassForest, smoothstep(0.55, 0.85, nMicro * (z < -60 ? 1.15 : 0.78)));
  c.lerp(_cGrassDry, smoothstep(0.62, 0.92, fbm2(x * 0.02 + 12.0, z * 0.02 + 5.0)) * 0.42);

  // Soft warm sandy road shoulders along Inner Ring (r=154) & Outer Expressway (r=335)
  const ringShoulder = Math.min(Math.abs(peakCenterDist - 154), Math.abs(peakCenterDist - 335));
  if (ringShoulder < 10.5 && h > 0.8) {
    c.lerp(_cA.set('#c6ba98'), (1 - smoothstep(4.2, 10.5, ringShoulder)) * 0.58);
  }

  // Coastal & Lagoon Beaches — warm cream-gold tropical sand hugging shoreline smoothly
  const beachT = 1 - smoothstep(0.0, 2.35 + (nMacro - 0.5) * 1.1, h);
  if (beachT > 0.01) {
    const sandCol = _cA.copy(_cSandWet).lerp(_cSandDry, smoothstep(-0.3, 1.3, h));
    c.lerp(sandCol, beachT * 0.96);
  }

  // Compute local terrain slope using central height differences for crisp cliff rock strata
  const eps = 3.2;
  const dhx = (classicGroundHeightAt(x + eps, z) - classicGroundHeightAt(x - eps, z)) / (eps * 2);
  const dhz = (classicGroundHeightAt(x, z + eps) - classicGroundHeightAt(x, z - eps)) / (eps * 2);
  const slope = Math.hypot(dhx, dhz);

  // Warm sunlit cliff rock / granite blending on steep slopes (never stretched grass!)
  const rockMask = smoothstep(0.24, 0.56, slope);
  if (rockMask > 0.01) {
    const strata = 0.86 + Math.sin(h * 1.35 + nMacro * 3.0) * 0.14;
    _cA.copy(_cRock).multiplyScalar(strata);
    if (h > 11.5) _cA.lerp(_cB.set('#b8bec7'), 0.45);
    c.lerp(_cA, rockMask * 0.88);
  }

  // LEGENDARY PEAK (0, 0) — Bright sunlit Bermuda hilltop lawn, warm cobblestone/terracotta courtyard & dirt hillside tracks
  if (peakCenterDist < 68) {
    const pEdge = 1 - smoothstep(50, 68, peakCenterDist);
    let pCol = _cA.set('#7eae4f').lerp(_cB.set('#96bf63'), nMicro * 0.65);
    if (peakCenterDist < 17) {
      const checker = (Math.floor(x * 0.7) + Math.floor(z * 0.7)) % 2 === 0;
      pCol = _cA.set(checker ? '#d47c46' : '#bd6738');
    } else if (peakCenterDist < 38) {
      const isRoadWay = (Math.abs(x) < 4.4 && z > -18 && z < 32) || (Math.abs(z - 16) < 4.0 && x > -28 && x < 28);
      if (isRoadWay) pCol = _cA.set('#b8bec4');
      else pCol = _cA.set('#84b553').lerp(_cB.set('#a8ba75'), smoothstep(0.55, 0.88, nMacro) * 0.55);
    } else {
      const trailMask = smoothstep(0.32, 0.55, Math.abs(Math.sin(Math.atan2(z, x) * 3.0 + nMacro * 1.2)));
      pCol = _cA.set('#629140').lerp(_cB.set('#a5966a'), (1 - trailMask) * 0.45);
      pCol.lerp(_cRock, smoothstep(0.28, 0.55, slope) * 0.68);
    }
    c.lerp(pCol, pEdge);
  }

  // Mega City (198, -32) — Crisp modern sunlit light-slate concrete metropolis
  const megaDist = Math.hypot(x - 198, z + 32);
  if (megaDist < 62) {
    const mMask = 1 - smoothstep(48, 62, megaDist);
    const checker = (Math.floor((x + 400) / 14) + Math.floor((z + 400) / 14)) % 2 === 0;
    c.lerp(_cA.set(checker ? '#525b68' : '#3f4754'), mMask);
  }

  // Royal Island (-222, 178) — Bright Rim Nam / resort emerald grass, travertine plaza & white sand
  const royalDist = Math.hypot(x + 222, z - 178);
  if (royalDist < 70) {
    const rMask = 1 - smoothstep(54, 70, royalDist);
    const rCol =
      royalDist < 22
        ? _cA.set('#ede4d3')
        : h < 1.35
          ? _cA.set('#f1e6c6')
          : _cA.set('#4c9a55').lerp(_cB.set('#73b55e'), nMicro * 0.5);
    c.lerp(rCol, rMask);
  }

  // Dark Citadel (-192, -168) — Volcanic obsidian & glowing ember fissures with smooth edge blend
  const darkDist = Math.hypot(x + 192, z + 168);
  if (darkDist < 70) {
    const dMask = 1 - smoothstep(46, 70, darkDist);
    const fissure = Math.sin(x * 0.25 + z * 0.18) * Math.cos(x * 0.14 - z * 0.27);
    const dCol =
      fissure > 0.78 && darkDist > 18
        ? _cA.set('#b91c1c')
        : h > 11
          ? _cA.set('#3f3a47')
          : _cA.set('#2c2836');
    c.lerp(dCol, dMask);
  }

  // Aurora Glacier (32, -228) — Crisp bright snowfields & glacial turquoise ice basin
  const auroraDist = Math.hypot(x - 32, z + 228);
  if (auroraDist < 72) {
    const aMask = 1 - smoothstep(48, 72, auroraDist);
    const aCol =
      auroraDist < 16
        ? _cA.set('#7dd3fc')
        : h > 6.2
          ? _cA.set('#f1f5f9')
          : _cA.set('#b4c2d1');
    c.lerp(aCol, aMask);
  }

  // Solaris Canyon (98, 212) — Warm sunlit sandstone canyon, terracotta mesas & emerald oasis
  const solarDist = Math.hypot(x - 98, z - 212);
  if (solarDist < 72) {
    const sMask = 1 - smoothstep(48, 72, solarDist);
    const sCol =
      solarDist < 11
        ? _cA.set('#14998b')
        : h > 6.2
          ? _cA.set('#c26836')
          : _cA.set('#dfb070');
    c.lerp(sCol, sMask);
  }

  // Outer 8.0 Biomes — Smoothly blended sunlit natural regions
  const emeraldDist = Math.hypot(x, z + 395);
  if (emeraldDist < 102) {
    const eMask = 1 - smoothstep(70, 102, emeraldDist);
    c.lerp(_cA.set('#3d753b').lerp(_cB.set('#5a9144'), nMicro * 0.6), eMask * 0.9);
  }
  const ironDist = Math.hypot(x + 405, z - 16);
  if (ironDist < 72) {
    const iMask = 1 - smoothstep(46, 72, ironDist);
    c.lerp(ironDist < 26 ? _cA.set('#8c867c') : _cA.set('#7a9454'), iMask);
  }
  const coralDist = Math.hypot(x - 395, z - 255);
  if (coralDist < 84) {
    const coMask = 1 - smoothstep(64, 84, coralDist);
    c.lerp(h < 1.65 ? _cA.set('#f5ebd0') : _cA.set('#4c9e57').lerp(_cB.set('#7bc260'), nMicro * 0.55), coMask);
  }
  const titanDist = Math.hypot(x - 235, z - 345);
  if (titanDist < 68) {
    const tMask = 1 - smoothstep(46, 68, titanDist);
    c.lerp(_cA.set('#66707c'), tMask);
  }

  // Inner classic biomes smoothly blended
  if (z > 62 && Math.abs(x) < 62) {
    const desertM = (1 - smoothstep(40, 62, Math.abs(x))) * smoothstep(62, 82, z) * (1 - smoothstep(130, 152, z));
    c.lerp(_cA.set('#dcc088'), desertM * 0.85);
  }
  if (x < -52 && x > -138 && z > 32 && z < 118) {
    const outM =
      smoothstep(-138, -120, x) * (1 - smoothstep(-68, -52, x)) * smoothstep(32, 46, z) * (1 - smoothstep(102, 118, z));
    c.lerp(_cA.set('#8e949c'), outM * 0.65);
  }
  if (x > 48 && x < 132 && z > 32 && z < 118) {
    const harM =
      smoothstep(48, 62, x) * (1 - smoothstep(116, 132, x)) * smoothstep(32, 46, z) * (1 - smoothstep(102, 118, z));
    c.lerp(_cA.set('#8d7c66'), harM * 0.65);
  }

  // Subtle sunlit elevation lift on ridges & cool shade in low valleys
  if (h > 14.5) c.lerp(_cA.set('#d4dce6'), smoothstep(14.5, 21.0, h) * 0.48);
  const microShade = (nMicro - 0.5) * 0.06;
  c.offsetHSL(microShade * 0.14, 0, microShade);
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
  map.anisotropy = 16;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 16;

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
  const size = withMarkings ? 512 : 1024;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  if (withMarkings) {
    // Sunlit coastal paved highway (matches crisp light-concrete Bermuda roads)
    ctx.fillStyle = '#9aa3ac';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#787878';
    bCtx.fillRect(0, 0, size, size);

    // Subtle stone aggregate grain
    const rnd = deterministicNoise(909);
    for (let i = 0; i < 6500; i++) {
      const x = rnd() * size;
      const y = rnd() * size;
      const v = 115 + Math.floor(rnd() * 68);
      ctx.fillStyle = `rgba(${v}, ${v + 3}, ${v + 6}, 0.45)`;
      ctx.fillRect(x, y, 2, 2);
      const bv = 95 + Math.floor(rnd() * 80);
      bCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
      bCtx.fillRect(x, y, 2, 2);
    }

    // Bright concrete curb shoulders on both edges (zero extra meshes needed!)
    ctx.fillStyle = '#dde3e8';
    ctx.fillRect(0, 0, 38, size);
    ctx.fillRect(size - 38, 0, 38, size);
    ctx.fillStyle = '#6f7984';
    ctx.fillRect(38, 0, 5, size);
    ctx.fillRect(size - 43, 0, 5, size);

    // Subtle inner white edge lines
    ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
    ctx.fillRect(58, 0, 8, size);
    ctx.fillRect(size - 66, 0, 8, size);

    // Clean dashed center lane divider
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    for (let y = 16; y < size; y += 64) {
      ctx.fillRect(size / 2 - 5, y, 10, 34);
    }
  } else {
    // 1024px Ultra-crisp brushed carbon tarmac with tactical tile seams and subtle wet sheen spots
    ctx.fillStyle = '#181d26';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#787878';
    bCtx.fillRect(0, 0, size, size);

    const rnd = deterministicNoise(909);
    // Subtle dark reflection patches for cinema depth
    for (let i = 0; i < 24; i++) {
      const px = rnd() * size;
      const py = rnd() * size;
      const pr = 55 + rnd() * 110;
      const g = ctx.createRadialGradient(px, py, 6, px, py, pr);
      g.addColorStop(0, rnd() > 0.5 ? 'rgba(56, 189, 248, 0.04)' : 'rgba(10, 14, 22, 0.24)');
      g.addColorStop(1, 'rgba(24, 29, 38, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine 1024px micro-aggregate
    for (let i = 0; i < 18000; i++) {
      const x = rnd() * size;
      const y = rnd() * size;
      const v = 18 + Math.floor(rnd() * 34);
      ctx.fillStyle = `rgb(${v}, ${v + 3}, ${v + 8})`;
      ctx.fillRect(x, y, 1.8, 1.8);
      const bv = 92 + Math.floor(rnd() * 88);
      bCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
      bCtx.fillRect(x, y, 1.8, 1.8);
    }

    // Precision architectural deck seams & bevel highlights
    ctx.strokeStyle = 'rgba(6, 9, 14, 0.72)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, size - 4, size - 4);
    ctx.beginPath();
    ctx.moveTo(0, size / 2);
    ctx.lineTo(size, size / 2);
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
    ctx.lineWidth = 2;
    ctx.strokeRect(6, 6, size - 12, size - 12);

    bCtx.strokeStyle = '#282828';
    bCtx.lineWidth = 4;
    bCtx.strokeRect(2, 2, size - 4, size - 4);
    bCtx.beginPath();
    bCtx.moveTo(0, size / 2);
    bCtx.lineTo(size, size / 2);
    bCtx.moveTo(size / 2, 0);
    bCtx.lineTo(size / 2, size);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 16;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 16;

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
  // Bright balanced base so vertex biome colors shine cleanly without muddying
  ctx.fillStyle = '#ecebe6';
  ctx.fillRect(0, 0, size, size);

  const rnd = deterministicNoise(404);
  // Soft sunlit organic grass & soil patches (seamless toroidal tiling via wrapped stamps)
  for (let i = 0; i < 240; i++) {
    const cx = rnd() * size;
    const cy = rnd() * size;
    const r = 18 + rnd() * 44;
    const bright = rnd() > 0.45;
    const col = bright ? 'rgba(255, 255, 240, 0.14)' : 'rgba(155, 160, 140, 0.13)';
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        if (cx + ox + r < 0 || cx + ox - r > size || cy + oy + r < 0 || cy + oy - r > size) continue;
        const grad = ctx.createRadialGradient(cx + ox, cy + oy, 2, cx + ox, cy + oy, r);
        grad.addColorStop(0, col);
        grad.addColorStop(1, 'rgba(236, 235, 230, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Fine tactile grass strokes & tiny sunlit pebbles (crisp up close, smooth from afar)
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const len = 3 + rnd() * 6;
    const tilt = (rnd() - 0.5) * 4;
    ctx.strokeStyle = rnd() > 0.5 ? 'rgba(255,255,244,0.22)' : 'rgba(110,120,96,0.18)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + tilt, y + len);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(56, 56);
  tex.anisotropy = 8;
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
  for (let i = 0; i < 160; i++) {
    const cx = rnd() * size;
    const cy = rnd() * size;
    const r = 8 + rnd() * 20;
    const lum = 92 + Math.floor(rnd() * 76);
    const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
    grad.addColorStop(0, `rgba(${lum},${lum},${lum},0.35)`);
    grad.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 1600; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const lum = 90 + Math.floor(rnd() * 110);
    const r = 1.2 + rnd() * 2.0;
    ctx.fillStyle = `rgba(${lum}, ${lum}, ${lum}, 0.36)`;
    ctx.fillRect(x, y, r, r);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(56, 56);
  tex.anisotropy = 8;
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
  const W = 2048;
  const H = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  if (preset === 'golden') {
    grad.addColorStop(0, '#1e5c99');
    grad.addColorStop(0.28, '#468fc9');
    grad.addColorStop(0.54, '#8ec2e6');
    grad.addColorStop(0.70, '#c8e4f5');
    grad.addColorStop(0.84, '#f5e1bf');
    grad.addColorStop(1, '#5882a6');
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
  ctx.fillRect(0, 0, W, H);

  // Scale drawing helpers seamlessly from 1024x512 coordinates into crisp 2048x1024
  ctx.save();
  ctx.scale(2, 2);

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
    for (let i = 0; i < 240; i++) {
      const sx = rnd() * 1024;
      const sy = rnd() * 240;
      const r = rnd() * 1.15 + 0.35;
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
    for (let i = 0; i < 200; i++) {
      const sx = rnd() * 1024;
      const sy = rnd() * 260;
      const r = rnd() * 1.2 + 0.4;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(34,211,238,0.85)' : 'rgba(244,114,182,0.8)';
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
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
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

const _minimapCache = new Map<string, string>();

// Renders a crisp sunlit top-down painted Battle Royale map straight from the real terrain heightfield (Bermuda-inspired aesthetic)
export function getBakedMinimapDataUrl(modeId: GameModeId, span: number): string {
  const key = `${modeId}:${span}`;
  const cached = _minimapCache.get(key);
  if (cached) return cached;
  if (typeof document === 'undefined') return '';

  const profile = getMapProfile(modeId);
  const res = 256;
  const canvas = document.createElement('canvas');
  canvas.width = res;
  canvas.height = res;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(res, res);
  const data = img.data;
  const wl = profile.waterLevel;
  const deepCol = new THREE.Color(profile.deepWaterColor);
  const shallowCol = new THREE.Color(profile.shallowWaterColor);
  const foamCol = new THREE.Color(profile.foamColor);
  const deepEdgeCol = new THREE.Color(profile.waterTintDark).multiplyScalar(0.85);
  const halfSpan = span * 0.5;
  const step = span / res;
  const sunX = -0.6;
  const sunY = 0.65;
  const sunZ = -0.46;

  // Pre-sample height grid for fast accurate hillshading & coastal surf foam
  const hGrid = new Float32Array(res * res);
  for (let py = 0; py < res; py++) {
    const wz = -halfSpan + (py + 0.5) * step;
    for (let px = 0; px < res; px++) {
      const wx = -halfSpan + (px + 0.5) * step;
      hGrid[py * res + px] = profile.heightFn(wx, wz, classicGroundHeightAt);
    }
  }

  const tmp = new THREE.Color();
  for (let py = 0; py < res; py++) {
    const wz = -halfSpan + (py + 0.5) * step;
    for (let px = 0; px < res; px++) {
      const idx = py * res + px;
      const wx = -halfSpan + (px + 0.5) * step;
      const h = hGrid[idx];
      const di = idx * 4;

      if (h < wl) {
        const depth = wl - h;
        const shallowT = 1 - smoothstep(0.0, 4.4, depth);
        const edgeDist = Math.min(1, Math.hypot(wx, wz) / (span * 0.68));
        tmp.copy(deepCol).lerp(deepEdgeCol, edgeDist * 0.35).lerp(shallowCol, shallowT * 0.88);
        // Subtle coastal wave shimmer & bright shoreline foam band
        const foamBand = 1 - smoothstep(0.0, 0.72, depth);
        tmp.lerp(foamCol, foamBand * 0.72);
        // Subtle ocean depth contour shimmer
        const wave = Math.sin(wx * 0.055 + wz * 0.045) * 0.02;
        data[di] = Math.min(255, Math.max(0, Math.round((tmp.r + wave) * 255)));
        data[di + 1] = Math.min(255, Math.max(0, Math.round((tmp.g + wave) * 255)));
        data[di + 2] = Math.min(255, Math.max(0, Math.round((tmp.b + wave * 1.2) * 255)));
        data[di + 3] = 255;
      } else {
        const col = profile.colorFn(wx, wz, h, classicGetZoneColor);
        const hL = hGrid[py * res + Math.max(0, px - 1)];
        const hR = hGrid[py * res + Math.min(res - 1, px + 1)];
        const hU = hGrid[Math.max(0, py - 1) * res + px];
        const hD = hGrid[Math.min(res - 1, py + 1) * res + px];
        const nx = (hL - hR) * 0.28;
        const nz = (hU - hD) * 0.28;
        const ny = 1.0;
        const nLen = Math.hypot(nx, ny, nz);
        const ndotl = Math.max(0, (nx * sunX + ny * sunY + nz * sunZ) / nLen);
        let shade = 0.74 + ndotl * 0.44;
        // Subtle painted tree canopy dappling over lush green inland zones
        const isGreen = col.g > col.r * 1.04 && col.g > col.b * 1.08 && h > wl + 2.2 && h < 13.4;
        if (isGreen) {
          const speck = hash2(px * 3 + 7, py * 3 + 11);
          if (speck > 0.72) shade *= 0.80;
          else if (speck < 0.14) shade *= 1.08;
        }
        // Crisp warm coastal beach lip highlight
        const lip = 1 - smoothstep(wl, wl + 1.1, h);
        const r = Math.min(1, col.r * shade + lip * 0.12);
        const g = Math.min(1, col.g * shade + lip * 0.10);
        const b = Math.min(1, col.b * shade + lip * 0.06);
        data[di] = Math.round(r * 255);
        data[di + 1] = Math.round(g * 255);
        data[di + 2] = Math.round(b * 255);
        data[di + 3] = 255;
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  const url = canvas.toDataURL('image/png');
  _minimapCache.set(key, url);
  return url;
}
