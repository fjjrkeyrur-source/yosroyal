import * as THREE from 'three';
import { WeatherPreset } from './threeUtils';
import { MapRiverDef, MapWaterfallDef } from './mapProfiles';

export interface WaterSystemHandle {
  oceanMesh: THREE.Mesh;
  oceanMat: THREE.ShaderMaterial;
  waterfallMeshes: THREE.Mesh[];
  riverMeshes: THREE.Mesh[];
  puddleMeshes: THREE.Mesh[];
  depthTex: THREE.DataTexture;
  sampleWaterHeight: (x: number, z: number, elapsed: number) => number;
  update: (
    dt: number,
    elapsed: number,
    opts: {
      weather: WeatherPreset;
      sunDir: THREE.Vector3;
      sunColor: THREE.Color;
      skyHorizonColor: THREE.Color;
      cameraPos: THREE.Vector3;
    },
  ) => void;
  spawnWake: (x: number, z: number, scale?: number) => void;
  spawnBubble: (x: number, y: number, z: number) => void;
  setWaterfallsVisible: (visible: boolean) => void;
  dispose: () => void;
}

interface PooledRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  baseScale: number;
  active: boolean;
}

interface PooledBubble {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  vy: number;
  active: boolean;
}

export interface CreateWaterSystemOptions {
  scene: THREE.Scene;
  worldSize: number;
  waterLevel: number;
  isSoftwareGl: boolean;
  isHighOrUltra: boolean;
  deepColorHex: string;
  shallowColorHex: string;
  foamColorHex: string;
  biomeDarkHex: string;
  baseWaveAmp: number;
  groundHeightAt: (x: number, z: number) => number;
  waterfalls: MapWaterfallDef[];
  rivers: MapRiverDef[];
  puddlePositions?: Array<{ x: number; z: number; y: number; rx: number; rz: number }>;
}

const OCEAN_VERTEX_SHADER = `
  uniform float uTime;
  uniform float uWaveAmp;
  uniform float uWindStrength;
  uniform vec2 uWindDir;
  uniform float uWaterLevel;

  varying vec3 vWorldPos;
  varying vec2 vUv;
  varying float vWaveHeight;
  varying vec3 vWaveNormal;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vec2 p = wp.xz;

    float w1 = sin(dot(p, uWindDir * 0.055) + uTime * (1.25 + uWindStrength * 0.9));
    float w2 = cos(dot(p, vec2(-uWindDir.y, uWindDir.x) * 0.088) - uTime * (1.6 + uWindStrength * 0.8));
    float w3 = sin(p.x * 0.14 - p.y * 0.11 + uTime * 2.15) * 0.55;
    float w4 = cos(p.x * 0.23 + p.y * 0.19 - uTime * 2.8) * 0.28;

    float amp = uWaveAmp * (0.65 + uWindStrength * 0.72);
    float disp = (w1 * 0.48 + w2 * 0.30 + w3 * 0.14 + w4 * 0.08) * amp;
    wp.y += disp;

    // Analytic partial derivatives for crisp specular & Fresnel lighting
    float dx = (
      cos(dot(p, uWindDir * 0.055) + uTime * (1.25 + uWindStrength * 0.9)) * uWindDir.x * 0.055 * 0.48 +
      cos(p.x * 0.14 - p.y * 0.11 + uTime * 2.15) * 0.14 * 0.55 * 0.14 -
      sin(p.x * 0.23 + p.y * 0.19 - uTime * 2.8) * 0.23 * 0.28 * 0.08
    ) * amp;
    float dz = (
      cos(dot(p, uWindDir * 0.055) + uTime * (1.25 + uWindStrength * 0.9)) * uWindDir.y * 0.055 * 0.48 -
      sin(dot(p, vec2(-uWindDir.y, uWindDir.x) * 0.088) - uTime * (1.6 + uWindStrength * 0.8)) * 0.088 * 0.30 -
      cos(p.x * 0.14 - p.y * 0.11 + uTime * 2.15) * 0.11 * 0.55 * 0.14 -
      sin(p.x * 0.23 + p.y * 0.19 - uTime * 2.8) * 0.19 * 0.28 * 0.08
    ) * amp;

    vWorldPos = wp.xyz;
    vWaveHeight = disp;
    vWaveNormal = normalize(vec3(-dx * 2.8, 1.0, -dz * 2.8));

    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const OCEAN_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uWorldSize;
  uniform float uWaterLevel;
  uniform float uRainIntensity;
  uniform float uWindStrength;
  uniform float uIsUnderwater;
  uniform vec2 uWindDir;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uFoamColor;
  uniform vec3 uBiomeDark;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uSkyColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform sampler2D uDepthMap;

  varying vec3 vWorldPos;
  varying vec2 vUv;
  varying float vWaveHeight;
  varying vec3 vWaveNormal;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float causticPattern(vec2 p, float t) {
    float c1 = sin(p.x * 1.8 + sin(p.y * 1.3 + t * 1.7));
    float c2 = cos(p.y * 1.9 - cos(p.x * 1.4 - t * 1.4));
    return pow(clamp(0.5 + 0.5 * (c1 * c2), 0.0, 1.0), 3.0);
  }

  void main() {

    // Baked heightmap UV (terrain spans -worldSize/2..+worldSize/2)
    vec2 mapUv = (vWorldPos.xz / uWorldSize) + 0.5;
    float packedDepth = 1.0;
    if (mapUv.x >= 0.0 && mapUv.x <= 1.0 && mapUv.y >= 0.0 && mapUv.y <= 1.0) {
      packedDepth = texture2D(uDepthMap, mapUv).r;
    }
    // Decoded depth in meters (0 at shoreline, 1 at >= 8m deep)
    float depthNorm = clamp(packedDepth, 0.0, 1.0);
    float depthMeters = depthNorm * 8.0;
    float camDist = length(cameraPosition - vWorldPos);

    // Micro dual-layer animated wave normals
    vec2 p1 = vWorldPos.xz * 0.24 + uWindDir * uTime * (0.45 + uWindStrength * 0.35);
    vec2 p2 = vWorldPos.xz * 0.42 - vec2(-uWindDir.y, uWindDir.x) * uTime * (0.38 + uWindStrength * 0.25);
    float n1 = camDist < 260.0 ? vnoise(p1) : 0.5;
    float n2 = camDist < 260.0 ? vnoise(p2) : 0.5;
    vec3 microN = normalize(vec3((n1 - 0.5) * 0.24, 1.0, (n2 - 0.5) * 0.24));

    // Procedural concentric raindrop ripples directly in shader
    float rippleMask = 0.0;
    if (uRainIntensity > 0.01 && camDist < 120.0) {
      vec2 rCell = floor(vWorldPos.xz * 0.65);
      vec2 rUv = fract(vWorldPos.xz * 0.65) - 0.5;
      float seed = hash21(rCell);
      float life = fract(uTime * 1.45 + seed * 10.0);
      float d = length(rUv);
      float ring = smoothstep(0.06, 0.0, abs(d - life * 0.46)) * (1.0 - life);
      rippleMask = ring * uRainIntensity * (1.0 - smoothstep(45.0, 120.0, camDist));
      microN.xz += normalize(rUv + 0.0001) * rippleMask * 0.42;
      microN = normalize(microN);
    }

    vec3 N = normalize(vWaveNormal + vec3(microN.x, 0.0, microN.z) * (0.48 + uWindStrength * 0.22));
    if (uIsUnderwater > 0.5) N = -N;

    vec3 V = normalize(cameraPosition - vWorldPos);
    float NoV = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - NoV, 3.6);

    // Biome-tinted depth water color (turquoise shallows -> deep ocean -> moody outer biome)
    float outerTint = smoothstep(140.0, 290.0, length(vWorldPos.xz));
    vec3 deepCol = mix(uDeepColor, uBiomeDark, outerTint * 0.38);
    vec3 waterCol = mix(uShallowColor, deepCol, smoothstep(0.05, 0.62, depthNorm));

    // Underwater animated caustics in shallow water
    if (depthNorm < 0.55 && camDist < 150.0) {
      float caustics = causticPattern(vWorldPos.xz * 0.38, uTime) * (1.0 - smoothstep(0.0, 0.55, depthNorm));
      waterCol += uShallowColor * caustics * 0.42;
    }

    // Sky reflection + Blinn-Phong sun/moon glint
    vec3 R = reflect(-V, N);
    float skyGrad = clamp(R.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 envRef = mix(uSkyColor * 1.08, uSkyColor * 0.62 + uSunColor * 0.14, skyGrad);
    vec3 H = normalize(uSunDir + V);
    float specSharp = pow(max(dot(N, H), 0.0), 180.0);
    float specBroad = pow(max(dot(N, H), 0.0), 28.0) * 0.26;
    vec3 sunGlint = uSunColor * (specSharp * 2.1 + specBroad);

    vec3 col = mix(waterCol, envRef, clamp(fresnel * 0.78 + 0.12, 0.0, 0.88));
    col += sunGlint * (1.0 - uIsUnderwater * 0.7);

    // Animated shoreline wave foam & open-ocean wave crest whitecaps
    float shoreWave = sin(depthMeters * 4.5 - uTime * 3.1 + n1 * 4.2) * 0.5 + 0.5;
    float shoreFoam = (1.0 - smoothstep(0.0, 1.65, depthMeters)) * (0.45 + 0.55 * shoreWave);
    float crestFoam = smoothstep(0.14, 0.32, vWaveHeight + (n2 - 0.5) * 0.14) * (0.28 + uWindStrength * 0.35);
    float totalFoam = clamp(shoreFoam * 0.92 + crestFoam * 0.45 + rippleMask * 0.55, 0.0, 1.0);
    col = mix(col, uFoamColor, totalFoam * 0.78);

    // Depth-based transparency (crystal clear shallows -> opaque deep ocean)
    float alpha = mix(0.32, 0.92, smoothstep(0.02, 0.58, depthNorm));
    alpha = clamp(alpha + totalFoam * 0.28 + fresnel * 0.24, 0.28, 0.96);

    // Match scene exponential fog seamlessly
    float fogFactor = 1.0 - exp(-pow(camDist * uFogDensity, 2.0));
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(col, alpha);
  }
`;

const WATERFALL_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const WATERFALL_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform vec3 uBaseColor;
  uniform vec3 uFoamColor;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.12);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec2 flow1 = vec2(vUv.x * 6.0, vUv.y * 3.5 + uTime * 2.2);
    vec2 flow2 = vec2(vUv.x * 11.0 + 1.3, vUv.y * 5.0 + uTime * 3.3);
    float streak = vnoise(flow1) * 0.6 + vnoise(flow2) * 0.4;
    float mist = smoothstep(0.32, 0.0, vUv.y) * 0.85 + smoothstep(0.84, 1.0, vUv.y) * 0.55;
    float foam = smoothstep(0.55, 0.9, streak) * 0.75 + mist;
    float edgeFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
    vec3 col = mix(uBaseColor, uFoamColor, clamp(foam, 0.0, 1.0));
    float alpha = clamp((0.55 + foam * 0.4) * edgeFade, 0.0, 0.94);
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createWaterSystem(opts: CreateWaterSystemOptions): WaterSystemHandle {
  const { scene, worldSize, waterLevel, isSoftwareGl, isHighOrUltra } = opts;

  // Bake 128x128 depth map from terrain heightfield (O(1) GPU shoreline foam & depth transparency!)
  const texSize = isSoftwareGl ? 96 : 128;
  const depthData = new Uint8Array(texSize * texSize * 4);
  for (let iy = 0; iy < texSize; iy++) {
    const vz = (iy / (texSize - 1) - 0.5) * worldSize;
    for (let ix = 0; ix < texSize; ix++) {
      const vx = (ix / (texSize - 1) - 0.5) * worldSize;
      const gh = opts.groundHeightAt(vx, vz);
      const depthMeters = Math.max(0, waterLevel - gh);
      const dByte = Math.min(255, Math.round((depthMeters / 8.0) * 255));
      const idx = (iy * texSize + ix) * 4;
      depthData[idx] = dByte;
      depthData[idx + 1] = dByte;
      depthData[idx + 2] = dByte;
      depthData[idx + 3] = 255;
    }
  }
  const depthTex = new THREE.DataTexture(depthData, texSize, texSize, THREE.RGBAFormat);
  depthTex.minFilter = THREE.LinearFilter;
  depthTex.magFilter = THREE.LinearFilter;
  depthTex.wrapS = THREE.ClampToEdgeWrapping;
  depthTex.wrapT = THREE.ClampToEdgeWrapping;
  depthTex.needsUpdate = true;

  const oceanSegs = isSoftwareGl ? 36 : isHighOrUltra ? 72 : 52;
  const oceanGeo = new THREE.PlaneGeometry(2600, 2600, oceanSegs, oceanSegs);
  oceanGeo.rotateX(-Math.PI / 2);

  const oceanMat = new THREE.ShaderMaterial({
    vertexShader: OCEAN_VERTEX_SHADER,
    fragmentShader: OCEAN_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uWorldSize: { value: worldSize },
      uWaterLevel: { value: waterLevel },
      uWaveAmp: { value: opts.baseWaveAmp },
      uWindStrength: { value: 0.35 },
      uWindDir: { value: new THREE.Vector2(0.82, 0.57) },
      uRainIntensity: { value: 0 },
      uIsUnderwater: { value: 0 },
      uDeepColor: { value: new THREE.Color(opts.deepColorHex) },
      uShallowColor: { value: new THREE.Color(opts.shallowColorHex) },
      uFoamColor: { value: new THREE.Color(opts.foamColorHex) },
      uBiomeDark: { value: new THREE.Color(opts.biomeDarkHex) },
      uSunDir: { value: new THREE.Vector3(0.55, 0.7, 0.45).normalize() },
      uSunColor: { value: new THREE.Color('#ffe4bd') },
      uSkyColor: { value: new THREE.Color('#889aad') },
      uFogColor: { value: new THREE.Color('#889aad') },
      uFogDensity: { value: 0.0017 },
      uDepthMap: { value: depthTex },
    },
  });

  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = waterLevel;
  oceanMesh.renderOrder = 2;
  scene.add(oceanMesh);

  // Waterfalls (animated shader sheets + base foam mist ring)
  const waterfallMeshes: THREE.Mesh[] = [];
  const wfMats: THREE.ShaderMaterial[] = [];
  for (const wf of opts.waterfalls) {
    const h = Math.max(1.5, wf.topY - wf.bottomY);
    const wfMat = new THREE.ShaderMaterial({
      vertexShader: WATERFALL_VERTEX_SHADER,
      fragmentShader: WATERFALL_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uBaseColor: { value: new THREE.Color(opts.shallowColorHex) },
        uFoamColor: { value: new THREE.Color(opts.foamColorHex) },
      },
    });
    wfMats.push(wfMat);
    const wfMesh = new THREE.Mesh(new THREE.PlaneGeometry(wf.width, h, 1, 1), wfMat);
    wfMesh.position.set(wf.x, wf.bottomY + h * 0.5, wf.z);
    wfMesh.rotation.y = wf.rotY;
    wfMesh.renderOrder = 3;
    scene.add(wfMesh);
    waterfallMeshes.push(wfMesh);

    // Base plunge foam pool
    const foamPool = new THREE.Mesh(
      new THREE.CircleGeometry(wf.width * 0.72, 16),
      new THREE.MeshBasicMaterial({
        color: opts.foamColorHex,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      }),
    );
    foamPool.rotation.x = -Math.PI / 2;
    foamPool.position.set(wf.x + Math.sin(wf.rotY) * 1.4, wf.bottomY + 0.08, wf.z + Math.cos(wf.rotY) * 1.4);
    foamPool.renderOrder = 3;
    scene.add(foamPool);
    waterfallMeshes.push(foamPool);
  }

  // Flowing River Ribbons (smooth Tube/Strip ribbons following terrain down to water level)
  const riverMeshes: THREE.Mesh[] = [];
  const riverMats: THREE.ShaderMaterial[] = [];
  for (const rv of opts.rivers) {
    if (rv.points.length < 2) continue;
    for (let i = 0; i < rv.points.length - 1; i++) {
      const [ax, az] = rv.points[i];
      const [bx, bz] = rv.points[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1) continue;
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;
      const ha = Math.max(waterLevel + 0.02, opts.groundHeightAt(ax, az) + rv.yOffset);
      const hb = Math.max(waterLevel + 0.02, opts.groundHeightAt(bx, bz) + rv.yOffset);
      const rvMat = new THREE.ShaderMaterial({
        vertexShader: WATERFALL_VERTEX_SHADER,
        fragmentShader: WATERFALL_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uBaseColor: { value: new THREE.Color(opts.shallowColorHex) },
          uFoamColor: { value: new THREE.Color(opts.foamColorHex) },
        },
      });
      riverMats.push(rvMat);
      const seg = new THREE.Mesh(new THREE.PlaneGeometry(rv.width, len + 2.2), rvMat);
      seg.rotation.order = 'YXZ';
      seg.rotation.y = Math.atan2(bx - ax, bz - az);
      seg.rotation.x = -Math.PI / 2 - Math.atan2(hb - ha, len);
      seg.position.set(mx, (ha + hb) * 0.5 + 0.04, mz);
      seg.renderOrder = 2;
      scene.add(seg);
      riverMeshes.push(seg);
    }
  }

  // Reflective Road Puddles (visible during overcast_rain & thunderstorm)
  const puddleMeshes: THREE.Mesh[] = [];
  const puddlePositions = opts.puddlePositions ?? [
    { x: -1.8, z: -8, y: 0.84, rx: 2.3, rz: 1.7 },
    { x: 2.1, z: 10, y: 0.84, rx: 2.6, rz: 1.9 },
    { x: -1.2, z: 28, y: 0.84, rx: 2.8, rz: 2.1 },
    { x: 14, z: 1.4, y: 0.85, rx: 2.5, rz: 1.8 },
    { x: -18, z: -1.2, y: 0.85, rx: 2.4, rz: 1.6 },
    { x: 0.8, z: 46, y: 0.84, rx: 2.2, rz: 1.7 },
  ];
  const puddleGeo = new THREE.CircleGeometry(1, 18);
  const puddleMat = new THREE.MeshPhysicalMaterial({
    color: '#385870',
    roughness: 0.04,
    metalness: 0.45,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  for (const pp of puddlePositions) {
    const pm = new THREE.Mesh(puddleGeo, puddleMat);
    pm.rotation.x = -Math.PI / 2;
    pm.scale.set(pp.rx, pp.rz, 1);
    pm.position.set(pp.x, pp.y, pp.z);
    pm.visible = false;
    pm.renderOrder = 2;
    scene.add(pm);
    puddleMeshes.push(pm);
  }

  // Zero-GC Pooled Wake Rings for swimming players & splashes
  const wakeGeo = new THREE.RingGeometry(0.45, 0.62, 20);
  wakeGeo.rotateX(-Math.PI / 2);
  const wakePool: PooledRing[] = [];
  for (let i = 0; i < 16; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: opts.foamColorHex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(wakeGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 4;
    scene.add(mesh);
    wakePool.push({ mesh, mat, age: 0, maxAge: 1.1, baseScale: 1, active: false });
  }

  // Zero-GC Pooled Underwater Bubbles
  const bubbleGeo = new THREE.SphereGeometry(0.11, 7, 7);
  const bubblePool: PooledBubble[] = [];
  for (let i = 0; i < 20; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(bubbleGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 4;
    scene.add(mesh);
    bubblePool.push({ mesh, mat, age: 0, maxAge: 1.3, vy: 1.5, active: false });
  }

  let windStrength = 0.35;
  const windDirX = 0.82;
  const windDirZ = 0.57;

  const sampleWaterHeight = (x: number, z: number, elapsed: number): number => {
    const w1 = Math.sin((x * windDirX + z * windDirZ) * 0.055 + elapsed * (1.25 + windStrength * 0.9));
    const w2 = Math.cos((-x * windDirZ + z * windDirX) * 0.088 - elapsed * (1.6 + windStrength * 0.8));
    const amp = opts.baseWaveAmp * (0.65 + windStrength * 0.72);
    return waterLevel + (w1 * 0.48 + w2 * 0.3) * amp;
  };

  let wakeCursor = 0;
  const spawnWake = (x: number, z: number, scale = 1) => {
    const slot = wakePool[wakeCursor % wakePool.length];
    wakeCursor++;
    slot.active = true;
    slot.age = 0;
    slot.maxAge = 1.05;
    slot.baseScale = scale;
    slot.mesh.position.set(x, waterLevel + 0.08, z);
    slot.mesh.scale.setScalar(scale);
    slot.mat.opacity = 0.68;
    slot.mesh.visible = true;
  };

  let bubbleCursor = 0;
  const spawnBubble = (x: number, y: number, z: number) => {
    const slot = bubblePool[bubbleCursor % bubblePool.length];
    bubbleCursor++;
    slot.active = true;
    slot.age = 0;
    slot.maxAge = 0.9 + Math.random() * 0.65;
    slot.vy = 1.15 + Math.random() * 0.9;
    slot.mesh.position.set(x + (Math.random() - 0.5) * 0.45, y, z + (Math.random() - 0.5) * 0.45);
    slot.mesh.scale.setScalar(0.55 + Math.random() * 0.85);
    slot.mat.opacity = 0.75;
    slot.mesh.visible = true;
  };

  let lastRainVisible = false;
  let wfVisible = true;
  const update: WaterSystemHandle['update'] = (dt, elapsed, u) => {
    const isRain = u.weather === 'overcast_rain' || u.weather === 'thunderstorm';
    const targetWind =
      u.weather === 'thunderstorm'
        ? 1.0
        : u.weather === 'overcast_rain'
          ? 0.72
          : u.weather === 'sandstorm' || u.weather === 'reality_collapse'
            ? 0.85
            : 0.32;
    windStrength = THREE.MathUtils.damp(windStrength, targetWind, 3.0, dt);

    const rainTarget = u.weather === 'thunderstorm' ? 1.0 : u.weather === 'overcast_rain' ? 0.68 : 0.0;
    oceanMat.uniforms.uTime.value = elapsed;
    oceanMat.uniforms.uWindStrength.value = windStrength;
    oceanMat.uniforms.uRainIntensity.value = THREE.MathUtils.damp(
      oceanMat.uniforms.uRainIntensity.value,
      rainTarget,
      2.5,
      dt,
    );
    const submergedNow = u.cameraPos.y < waterLevel - 0.08;
    oceanMat.uniforms.uIsUnderwater.value = submergedNow ? 1.0 : 0.0;
    const wantSide = submergedNow ? THREE.DoubleSide : THREE.FrontSide;
    if (oceanMat.side !== wantSide) oceanMat.side = wantSide;
    oceanMat.uniforms.uSunDir.value.copy(u.sunDir).normalize();
    oceanMat.uniforms.uSunColor.value.copy(u.sunColor);
    oceanMat.uniforms.uSkyColor.value.copy(u.skyHorizonColor);
    if (scene.fog instanceof THREE.FogExp2) {
      oceanMat.uniforms.uFogColor.value.copy(scene.fog.color);
      oceanMat.uniforms.uFogDensity.value = scene.fog.density;
    }

    if (wfVisible) {
      for (const m of wfMats) m.uniforms.uTime.value = elapsed;
      for (const m of riverMats) m.uniforms.uTime.value = elapsed;
    }

    if (isRain !== lastRainVisible) {
      lastRainVisible = isRain;
      for (const pm of puddleMeshes) {
        pm.visible = isRain;
      }
    }

    for (const wp of wakePool) {
      if (!wp.active) continue;
      wp.age += dt;
      const t = wp.age / wp.maxAge;
      if (t >= 1) {
        wp.active = false;
        wp.mesh.visible = false;
      } else {
        wp.mesh.scale.setScalar(wp.baseScale + t * 3.8);
        wp.mat.opacity = (1 - t) * 0.62;
      }
    }

    for (const bp of bubblePool) {
      if (!bp.active) continue;
      bp.age += dt;
      const t = bp.age / bp.maxAge;
      bp.mesh.position.y += bp.vy * dt;
      bp.mesh.position.x += Math.sin(elapsed * 4 + bp.vy * 3) * dt * 0.25;
      if (t >= 1 || bp.mesh.position.y >= waterLevel + 0.04) {
        bp.active = false;
        bp.mesh.visible = false;
      } else {
        bp.mat.opacity = (1 - t) * 0.72;
      }
    }
  };

  const setWaterfallsVisible = (visible: boolean) => {
    wfVisible = visible;
    for (const m of waterfallMeshes) m.visible = visible;
    for (const m of riverMeshes) m.visible = visible;
  };

  const dispose = () => {
    scene.remove(oceanMesh);
    oceanGeo.dispose();
    oceanMat.dispose();
    depthTex.dispose();
    for (const m of waterfallMeshes) {
      scene.remove(m);
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    for (const m of riverMeshes) {
      scene.remove(m);
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    for (const m of puddleMeshes) {
      scene.remove(m);
    }
    puddleGeo.dispose();
    puddleMat.dispose();
    for (const wp of wakePool) {
      scene.remove(wp.mesh);
      wp.mat.dispose();
    }
    wakeGeo.dispose();
    for (const bp of bubblePool) {
      scene.remove(bp.mesh);
      bp.mat.dispose();
    }
    bubbleGeo.dispose();
  };

  return {
    oceanMesh,
    oceanMat,
    waterfallMeshes,
    riverMeshes,
    puddleMeshes,
    depthTex,
    sampleWaterHeight,
    update,
    spawnWake,
    spawnBubble,
    setWaterfallsVisible,
    dispose,
  };
}
