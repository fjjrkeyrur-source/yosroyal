import * as THREE from 'three';
import { GameModeId, LocalizedText } from './types';
import { WeatherPreset } from './threeUtils';

export interface MapWaterfallDef {
  x: number;
  z: number;
  topY: number;
  bottomY: number;
  width: number;
  rotY: number;
}

export interface MapRiverDef {
  points: Array<[number, number]>;
  width: number;
  yOffset: number;
}

export interface ModeMapProfile {
  id: GameModeId;
  name: LocalizedText;
  radius: number;
  waterLevel: number;
  defaultWeather: WeatherPreset;
  deepWaterColor: string;
  shallowWaterColor: string;
  foamColor: string;
  waterTintDark: string;
  waveAmp: number;
  hasMegaPois: boolean;
  waterfalls: MapWaterfallDef[];
  rivers: MapRiverDef[];
  heightFn: (x: number, z: number, classicHeight: (x: number, z: number) => number) => number;
  colorFn: (x: number, z: number, h: number, classicColor: (x: number, z: number, h: number) => THREE.Color) => THREE.Color;
}

function sm(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const _tmpColor = new THREE.Color();

function seabedColor(h: number, waterLevel: number, sandHex = '#b8a482', deepHex = '#2a3c42'): THREE.Color | null {
  if (h >= waterLevel + 0.9) return null;
  if (h < waterLevel - 1.6) {
    return _tmpColor.set(deepHex).clone();
  }
  return _tmpColor.set(sandHex).clone();
}

export const MODE_MAP_PROFILES: Record<GameModeId, ModeMapProfile> = {
  // SOLO — Vast emerald island with mountain lake & waterfall
  solo: {
    id: 'solo',
    name: { ar: 'جزيرة الصولو الخضراء', en: 'Emerald Solo Isle' },
    radius: 340,
    waterLevel: -1.8,
    defaultWeather: 'golden',
    deepWaterColor: '#07405c',
    shallowWaterColor: '#1da1b3',
    foamColor: '#e8f8ff',
    waterTintDark: '#0d4f4f',
    waveAmp: 0.24,
    hasMegaPois: false,
    waterfalls: [
      { x: -64, z: -26, topY: 13.5, bottomY: -1.6, width: 7.5, rotY: 0.65 },
      { x: 58, z: -48, topY: 10.5, bottomY: -1.6, width: 6.0, rotY: -0.7 },
    ],
    rivers: [
      {
        points: [[-58, -22], [-34, -36], [-12, -56], [8, -82], [22, -118], [32, -195]],
        width: 9.5,
        yOffset: 0.08,
      },
    ],
    heightFn: (x, z) => {
      const dist = Math.hypot(x, z);
      const ang = Math.atan2(z, x);
      const coastR = 296 + Math.sin(ang * 4 + 0.5) * 18 + Math.cos(ang * 7) * 9;
      const mask = 1 - sm(coastR - 34, coastR + 14, dist);
      const flatCenter = sm(24, 52, dist);
      const hills =
        (Math.sin(x * 0.032) * Math.cos(z * 0.028) * 6.0 +
          Math.cos((x - z) * 0.019) * 4.2 +
          Math.sin(x * 0.075 + z * 0.055) * 1.4) *
        flatCenter;
      const nwPeak = Math.hypot(x + 82, z + 28);
      const peak1 = nwPeak < 42 ? Math.pow(1 - nwPeak / 42, 1.7) * 16.5 : 0;
      const nePeak = Math.hypot(x - 74, z + 60);
      const peak2 = nePeak < 36 ? Math.pow(1 - nePeak / 36, 1.8) * 12.5 : 0;
      const riverDip = Math.exp(-Math.pow((x + z * 0.52 + 28) / 14, 2)) * sm(-195, -10, z) * (1 - sm(-10, 20, z)) * 3.2;
      let h = (1.1 + hills + peak1 + peak2 - riverDip) * mask + (1 - mask) * -6.6;
      if (dist < 62) {
        const pMask = 1 - sm(28, 58, dist);
        h = h * (1 - pMask) + 13.8 * pMask;
      }
      return h;
    },
    colorFn: (x, z, h) => {
      const sb = seabedColor(h, -1.8, '#d4c096', '#1e424a');
      if (sb) return sb;
      if (Math.hypot(x, z) < 58) {
        if (Math.hypot(x, z) < 16) return new THREE.Color('#c2410c');
        if (Math.hypot(x, z) < 36) return new THREE.Color('#4d7c0f');
        return new THREE.Color('#365314');
      }
      if (h > 11.5) return new THREE.Color('#d2dae2');
      if (h > 6.5) return new THREE.Color('#646d78');
      const patch = Math.sin(x * 0.09) * Math.cos(z * 0.09) * 0.05;
      const c = new THREE.Color(z > 40 ? '#4e6f35' : '#335931');
      c.offsetHSL(patch * 0.2, 0, patch);
      return c;
    },
  },

  // DUO — Twin-Island Archipelago connected by shallow turquoise lagoon & sandbars
  duo: {
    id: 'duo',
    name: { ar: 'أرخبيل الثنائي', en: 'Twin Lagoon Archipelago' },
    radius: 245,
    waterLevel: -1.8,
    defaultWeather: 'golden',
    deepWaterColor: '#054c66',
    shallowWaterColor: '#22d3ee',
    foamColor: '#f0fdff',
    waterTintDark: '#0c5268',
    waveAmp: 0.22,
    hasMegaPois: false,
    waterfalls: [
      { x: -78, z: -14, topY: 9.8, bottomY: -1.6, width: 6.5, rotY: 1.55 },
      { x: 78, z: 14, topY: 9.8, bottomY: -1.6, width: 6.5, rotY: -1.55 },
    ],
    rivers: [],
    heightFn: (x, z) => {
      const dLeft = Math.hypot(x + 76, z + 10);
      const dRight = Math.hypot(x - 76, z - 10);
      const dCenter = Math.hypot(x, z);
      const mLeft = 1 - sm(82, 118, dLeft);
      const mRight = 1 - sm(82, 118, dRight);
      const mBridge = 1 - sm(22, 40, dCenter);
      const land = Math.max(mLeft, mRight, mBridge * 0.92);
      const ridge =
        (Math.sin(x * 0.04) * Math.cos(z * 0.04) * 4.2 + Math.cos(x * 0.08 - z * 0.06) * 1.6) *
        sm(18, 42, Math.min(dLeft, dRight));
      const mesaL = dLeft < 28 ? Math.pow(1 - dLeft / 28, 1.8) * 10.5 : 0;
      const mesaR = dRight < 28 ? Math.pow(1 - dRight / 28, 1.8) * 10.5 : 0;
      // Central coral lagoon strait except bridge plaza
      const lagoonDip = dCenter < 48 && Math.abs(z) > 15 ? 2.4 : 0;
      return (1.2 + ridge + mesaL + mesaR - lagoonDip) * land + (1 - land) * -6.4;
    },
    colorFn: (x, z, h) => {
      const sb = seabedColor(h, -1.8, '#e8d8b5', '#155e75');
      if (sb) return sb;
      if (Math.hypot(x, z) < 26) return new THREE.Color('#cbd5e1');
      if (h > 8.5) return new THREE.Color('#94a3b8');
      if (x < 0) return new THREE.Color('#2f6e49'); // Lush emerald west isle
      return new THREE.Color('#c2985d'); // Golden palm east isle
    },
  },

  // TRIO — Triangular Three-Fortress Volcanic & Alpine Basin
  trio: {
    id: 'trio',
    name: { ar: 'حوض الحصون الثلاثة', en: 'Tri-Citadel Basin' },
    radius: 270,
    waterLevel: -1.8,
    defaultWeather: 'dusk',
    deepWaterColor: '#122645',
    shallowWaterColor: '#2563eb',
    foamColor: '#dbeafe',
    waterTintDark: '#311b4a',
    waveAmp: 0.28,
    hasMegaPois: false,
    waterfalls: [
      { x: 0, z: -102, topY: 14.0, bottomY: -1.6, width: 9.0, rotY: 0 },
      { x: -94, z: 58, topY: 11.5, bottomY: -1.6, width: 7.0, rotY: 2.1 },
      { x: 94, z: 58, topY: 11.5, bottomY: -1.6, width: 7.0, rotY: -2.1 },
    ],
    rivers: [
      { points: [[0, -96], [0, -52], [0, -24]], width: 8.5, yOffset: 0.08 },
      { points: [[-88, 52], [-46, 26], [-18, 10]], width: 7.5, yOffset: 0.08 },
      { points: [[88, 52], [46, 26], [18, 10]], width: 7.5, yOffset: 0.08 },
    ],
    heightFn: (x, z) => {
      const dist = Math.hypot(x, z);
      const ang = Math.atan2(z, x);
      const triShape = 232 + Math.cos(ang * 3 + Math.PI / 2) * 24;
      const mask = 1 - sm(triShape - 32, triShape + 14, dist);
      // 3 fortress peaks
      const p1 = Math.hypot(x, z + 122);
      const p2 = Math.hypot(x + 112, z - 66);
      const p3 = Math.hypot(x - 112, z - 66);
      const fortress =
        (p1 < 44 ? Math.pow(1 - p1 / 44, 1.5) * 14.5 : 0) +
        (p2 < 44 ? Math.pow(1 - p2 / 44, 1.5) * 12.0 : 0) +
        (p3 < 44 ? Math.pow(1 - p3 / 44, 1.5) * 12.0 : 0);
      const centerBasin = dist < 38 ? -Math.cos((dist / 38) * Math.PI * 0.5) * 1.4 : 0;
      const wave = Math.sin(x * 0.035) * Math.cos(z * 0.035) * 3.8 * sm(26, 56, dist);
      return (1.6 + fortress + wave + centerBasin) * mask + (1 - mask) * -6.8;
    },
    colorFn: (x, z, h) => {
      const sb = seabedColor(h, -1.8, '#8d7b6b', '#1e293b');
      if (sb) return sb;
      if (Math.hypot(x, z) < 30) return new THREE.Color('#2c3240');
      if (z < -40) return h > 7 ? new THREE.Color('#e2e8f0') : new THREE.Color('#64748b'); // Alpine north
      if (x < 0) return h > 7 ? new THREE.Color('#3b2038') : new THREE.Color('#251c2e'); // Obsidian west
      return h > 7 ? new THREE.Color('#b45309') : new THREE.Color('#c9945a'); // Sandstone east
    },
  },

  // SQUAD — Huge 8.0 mega continent with all mega regions, forests, villages & satellite islands
  squad: {
    id: 'squad',
    name: { ar: 'قارة السكواد العظمى', en: 'Grand Squad Continent' },
    radius: 560,
    waterLevel: -1.8,
    defaultWeather: 'golden',
    deepWaterColor: '#053954',
    shallowWaterColor: '#0fa6bf',
    foamColor: '#e6f9ff',
    waterTintDark: '#1b1e36',
    waveAmp: 0.28,
    hasMegaPois: true,
    waterfalls: [
      { x: -102, z: -26, topY: 16.5, bottomY: -1.6, width: 9.0, rotY: 1.1 },
      { x: 32, z: -210, topY: 15.0, bottomY: -1.6, width: 8.5, rotY: 0 },
      { x: -182, z: -152, topY: 11.5, bottomY: -1.6, width: 7.0, rotY: 0.8 },
      { x: 12, z: -362, topY: 10.5, bottomY: -1.6, width: 8.5, rotY: 0.1 },
    ],
    rivers: [
      {
        points: [[-92, -32], [-60, -56], [-32, -74], [-12, -88], [14, -108], [46, -138], [88, -172]],
        width: 11,
        yOffset: 0.1,
      },
      {
        points: [[12, -365], [14, -395], [10, -430], [4, -468]],
        width: 12,
        yOffset: 0.08,
      },
      {
        points: [[-142, 86], [-164, 118], [-186, 148]],
        width: 16,
        yOffset: 0.04,
      },
    ],
    heightFn: (x, z, classicHeight) => classicHeight(x, z),
    colorFn: (x, z, h, classicColor) => classicColor(x, z, h),
  },

  // CLASSIC — Huge 8.0 Battle Royale mega-continent with satellite islands & deep forests
  classic: {
    id: 'classic',
    name: { ar: 'جزيرة باتل رويال الكبرى', en: 'Mega Battle Royale Continent' },
    radius: 560,
    waterLevel: -1.8,
    defaultWeather: 'golden',
    deepWaterColor: '#063d58',
    shallowWaterColor: '#14a3b8',
    foamColor: '#e8f9ff',
    waterTintDark: '#16243d',
    waveAmp: 0.25,
    hasMegaPois: true,
    waterfalls: [
      { x: -100, z: -28, topY: 15.8, bottomY: -1.6, width: 8.5, rotY: 1.05 },
      { x: 36, z: -214, topY: 14.5, bottomY: -1.6, width: 8.0, rotY: 0.15 },
      { x: 12, z: -362, topY: 10.5, bottomY: -1.6, width: 8.5, rotY: 0.1 },
    ],
    rivers: [
      {
        points: [[-90, -34], [-58, -56], [-28, -78], [-12, -88], [18, -110], [54, -142]],
        width: 10.5,
        yOffset: 0.1,
      },
      {
        points: [[12, -365], [14, -395], [10, -430], [4, -468]],
        width: 12,
        yOffset: 0.08,
      },
    ],
    heightFn: (x, z, classicHeight) => classicHeight(x, z),
    colorFn: (x, z, h, classicColor) => classicColor(x, z, h),
  },

  // ZERO BUILD — Open desert savannah canyon with natural rock cover corridors & oasis
  zero_build: {
    id: 'zero_build',
    name: { ar: 'وادي الصحراء المفتوح', en: 'Sunlit Canyon Savannah' },
    radius: 265,
    waterLevel: -1.8,
    defaultWeather: 'golden',
    deepWaterColor: '#0c525e',
    shallowWaterColor: '#2dd4bf',
    foamColor: '#fef9c3',
    waterTintDark: '#0f766e',
    waveAmp: 0.22,
    hasMegaPois: false,
    waterfalls: [
      { x: 0, z: -86, topY: 12.0, bottomY: -1.6, width: 8.5, rotY: 0 },
    ],
    rivers: [
      {
        points: [[0, -82], [-18, -42], [-28, 0], [-14, 48], [16, 98], [40, 152]],
        width: 10.5,
        yOffset: 0.08,
      },
    ],
    heightFn: (x, z) => {
      const dist = Math.hypot(x, z);
      const ang = Math.atan2(z, x);
      const coastR = 236 + Math.sin(ang * 5) * 12;
      const mask = 1 - sm(coastR - 28, coastR + 14, dist);
      // Open flat rolling dunes with tactical sandstone ridges for zero-build cover
      const dunes = Math.sin(x * 0.028) * Math.cos(z * 0.024) * 3.4 + Math.cos(x * 0.065) * 0.9;
      const mesaN = Math.hypot(x, z + 96) < 34 ? Math.pow(1 - Math.hypot(x, z + 96) / 34, 1.4) * 12.5 : 0;
      const canyonDip = Math.exp(-Math.pow((x + Math.sin(z * 0.022) * 24) / 14, 2)) * 2.8;
      let h = (1.2 + dunes + mesaN - canyonDip) * mask + (1 - mask) * -6.4;
      if (dist < 62) {
        const pMask = 1 - sm(28, 58, dist);
        h = h * (1 - pMask) + 13.8 * pMask;
      }
      return h;
    },
    colorFn: (x, z, h) => {
      const sb = seabedColor(h, -1.8, '#e3c78e', '#0d9488');
      if (sb) return sb;
      if (Math.hypot(x, z) < 58) {
        if (Math.hypot(x, z) < 16) return new THREE.Color('#c2410c');
        if (Math.hypot(x, z) < 36) return new THREE.Color('#4d7c0f');
        return new THREE.Color('#365314');
      }
      if (h > 8.5) return new THREE.Color('#9a3412');
      if (h > 3.8) return new THREE.Color('#c2783c');
      return new THREE.Color('#d2a568');
    },
  },

  // RANKED — Symmetrical competitive tournament island
  ranked: {
    id: 'ranked',
    name: { ar: 'ساحة البطولة التنافسية', en: 'Ranked Tournament Isle' },
    radius: 250,
    waterLevel: -1.8,
    defaultWeather: 'golden',
    deepWaterColor: '#0a335c',
    shallowWaterColor: '#38bdf8',
    foamColor: '#e0f2fe',
    waterTintDark: '#1e3a8a',
    waveAmp: 0.18,
    hasMegaPois: false,
    waterfalls: [
      { x: 0, z: -110, topY: 9.5, bottomY: -1.6, width: 8, rotY: 0 },
      { x: 0, z: 110, topY: 9.5, bottomY: -1.6, width: 8, rotY: Math.PI },
    ],
    rivers: [],
    heightFn: (x, z) => {
      const dist = Math.hypot(x, z);
      const mask = 1 - sm(192, 224, dist);
      // 4-way symmetrical tournament terraces
      const ring = Math.exp(-Math.pow((dist - 108) / 22, 2)) * 5.2;
      const flat = Math.sin(Math.abs(x) * 0.04) * Math.sin(Math.abs(z) * 0.04) * 2.2;
      return (1.2 + ring + flat) * mask + (1 - mask) * -6.2;
    },
    colorFn: (x, z, h) => {
      const sb = seabedColor(h, -1.8, '#cbd5e1', '#1e3a5f');
      if (sb) return sb;
      if (Math.hypot(x, z) < 38) return new THREE.Color('#273244');
      if (Math.abs(x) < 6 || Math.abs(z) < 6) return new THREE.Color('#475569');
      return h > 4.5 ? new THREE.Color('#435e40') : new THREE.Color('#324d38');
    },
  },

  // TDM — Compact mirrored fortress valley with central river crossing
  tdm: {
    id: 'tdm',
    name: { ar: 'وادي صراع الفرق', en: 'Clash Valley Fortress' },
    radius: 145,
    waterLevel: -1.8,
    defaultWeather: 'overcast_rain',
    deepWaterColor: '#0f2f45',
    shallowWaterColor: '#22a3ba',
    foamColor: '#e2e8f0',
    waterTintDark: '#1e293b',
    waveAmp: 0.34,
    hasMegaPois: false,
    waterfalls: [
      { x: -64, z: 0, topY: 9.0, bottomY: -1.6, width: 7.5, rotY: Math.PI / 2 },
    ],
    rivers: [
      { points: [[-66, 0], [-24, 0], [0, 0], [24, 0], [66, 0]], width: 10, yOffset: 0.08 },
    ],
    heightFn: (x, z) => {
      const dist = Math.hypot(x, z);
      const mask = 1 - sm(108, 134, dist);
      // Blue base north (-z), Red base south (+z)
      const baseN = Math.abs(z + 58) < 24 && Math.abs(x) < 42 ? 2.4 : 0;
      const baseS = Math.abs(z - 58) < 24 && Math.abs(x) < 42 ? 2.4 : 0;
      const riverDip = Math.exp(-Math.pow(z / 9, 2)) * (1 - sm(6, 18, Math.abs(x)) * 0) * 3.1;
      const hills = Math.sin(x * 0.07) * Math.cos(z * 0.07) * 1.4;
      const rim = sm(76, 102, dist) * 7.5;
      return (1.1 + baseN + baseS - riverDip + hills + rim) * mask + (1 - mask) * -6.0;
    },
    colorFn: (x, z, h) => {
      const sb = seabedColor(h, -1.8, '#8a9199', '#1e293b');
      if (sb) return sb;
      if (z < -26) return new THREE.Color('#274059'); // Blue sector
      if (z > 26) return new THREE.Color('#54292e'); // Red sector
      return new THREE.Color('#3e4752');
    },
  },

  // BOX FIGHTS — Elevated sleek sky arena over luminous crystal ocean
  box_fights: {
    id: 'box_fights',
    name: { ar: 'حلبة البوكس فايت', en: 'Neon Box Arena' },
    radius: 105,
    waterLevel: -1.8,
    defaultWeather: 'dusk',
    deepWaterColor: '#131d47',
    shallowWaterColor: '#6366f1',
    foamColor: '#e0e7ff',
    waterTintDark: '#3b0764',
    waveAmp: 0.25,
    hasMegaPois: false,
    waterfalls: [
      { x: 0, z: -48, topY: 1.5, bottomY: -1.6, width: 10, rotY: 0 },
    ],
    rivers: [],
    heightFn: (x, z) => {
      const dist = Math.hypot(x, z);
      const pad = 1 - sm(42, 54, dist);
      return 1.2 * pad + (1 - pad) * -5.8;
    },
    colorFn: (x, z, h) => {
      const sb = seabedColor(h, -1.8, '#312e81', '#0f172a');
      if (sb) return sb;
      const checker = (Math.floor((x + 80) / 8) + Math.floor((z + 80) / 8)) % 2 === 0;
      return new THREE.Color(checker ? '#1f2937' : '#111827');
    },
  },

  // ZONE WARS — Terraced storm mountain ringed by roaring ocean
  zone_wars: {
    id: 'zone_wars',
    name: { ar: 'قمة حرب العاصفة', en: 'Storm Crest Ridge' },
    radius: 170,
    waterLevel: -1.8,
    defaultWeather: 'thunderstorm',
    deepWaterColor: '#0f1e33',
    shallowWaterColor: '#0284c7',
    foamColor: '#bae6fd',
    waterTintDark: '#2e1065',
    waveAmp: 0.42,
    hasMegaPois: false,
    waterfalls: [
      { x: -38, z: -38, topY: 11.5, bottomY: -1.6, width: 8, rotY: 0.78 },
      { x: 38, z: 38, topY: 11.5, bottomY: -1.6, width: 8, rotY: -2.35 },
    ],
    rivers: [],
    heightFn: (x, z) => {
      const dist = Math.hypot(x, z);
      const mask = 1 - sm(126, 152, dist);
      const step = Math.floor(Math.max(0, 1 - dist / 120) * 4) * 2.1;
      const ripple = Math.sin(x * 0.05) * Math.cos(z * 0.05) * 1.4;
      return (0.8 + step + ripple) * mask + (1 - mask) * -6.5;
    },
    colorFn: (x, z, h) => {
      const sb = seabedColor(h, -1.8, '#64748b', '#0f172a');
      if (sb) return sb;
      if (h > 6.5) return new THREE.Color('#cbd5e1');
      if (h > 3.5) return new THREE.Color('#475569');
      return new THREE.Color('#2d4239');
    },
  },

  // DUEL 2V2 — Symmetrical twin coastal bastions with fountain plaza
  duel_2v2: {
    id: 'duel_2v2',
    name: { ar: 'معقل المواجهة الثنائية', en: 'Twin Bastion Cove' },
    radius: 120,
    waterLevel: -1.8,
    defaultWeather: 'golden',
    deepWaterColor: '#05405c',
    shallowWaterColor: '#14b8a6',
    foamColor: '#f0fdfa',
    waterTintDark: '#0f766e',
    waveAmp: 0.2,
    hasMegaPois: false,
    waterfalls: [
      { x: 0, z: -56, topY: 6.5, bottomY: -1.6, width: 7, rotY: 0 },
    ],
    rivers: [],
    heightFn: (x, z) => {
      const dist = Math.hypot(x, z);
      const mask = 1 - sm(82, 108, dist);
      const bastionL = Math.hypot(x + 42, z) < 22 ? 2.6 : 0;
      const bastionR = Math.hypot(x - 42, z) < 22 ? 2.6 : 0;
      return (1.2 + bastionL + bastionR) * mask + (1 - mask) * -5.8;
    },
    colorFn: (x, z, h) => {
      const sb = seabedColor(h, -1.8, '#e5d5b5', '#0e7490');
      if (sb) return sb;
      if (Math.hypot(x, z) < 18) return new THREE.Color('#d6cfc2');
      return h > 2.5 ? new THREE.Color('#64748b') : new THREE.Color('#3b6e49');
    },
  },

  // CLASH SQUAD (4v4) — Symmetrical Tactical Compound & Coastal Courtyard
  clash_squad: {
    id: 'clash_squad',
    name: { ar: 'ساحة كلاش سكواد (4v4)', en: 'Clash Squad Arena (4v4)' },
    radius: 138,
    waterLevel: -1.8,
    defaultWeather: 'golden',
    deepWaterColor: '#053b54',
    shallowWaterColor: '#0ea5e9',
    foamColor: '#e0f2fe',
    waterTintDark: '#0c4a6e',
    waveAmp: 0.2,
    hasMegaPois: false,
    waterfalls: [
      { x: -78, z: 0, topY: 7.5, bottomY: -1.6, width: 8, rotY: 1.57 },
      { x: 78, z: 0, topY: 7.5, bottomY: -1.6, width: 8, rotY: -1.57 },
    ],
    rivers: [],
    heightFn: (x, z) => {
      const dist = Math.hypot(x, z);
      const mask = 1 - sm(96, 126, dist);
      // Flat symmetric combat courtyard inside |x| < 48, |z| < 48; subtle flank hills outside
      const arenaFlat = 1 - sm(46, 60, Math.max(Math.abs(x), Math.abs(z)));
      const outerRidge = Math.sin(x * 0.05) * Math.cos(z * 0.05) * 3.8 * (1 - arenaFlat);
      const baseH = 1.6 * arenaFlat + (2.4 + outerRidge) * (1 - arenaFlat);
      return baseH * mask + (1 - mask) * -6.0;
    },
    colorFn: (x, z, h) => {
      const sb = seabedColor(h, -1.8, '#d6c6a5', '#0f4c5c');
      if (sb) return sb;
      if (Math.abs(x) < 42 && Math.abs(z) < 46) {
        if (z > 24) return new THREE.Color('#2d4b6e'); // Blue squad territory tint
        if (z < -24) return new THREE.Color('#692836'); // Red squad territory tint
        const tile = (Math.floor((x + 64) / 8) + Math.floor((z + 64) / 8)) % 2 === 0;
        return new THREE.Color(tile ? '#475569' : '#3d4959');
      }
      return h > 4.2 ? new THREE.Color('#64748b') : new THREE.Color('#3b6e49');
    },
  },

  // SNIPER ARENA — Twin towering mesas separated by deep canyon river & waterfalls
  sniper_arena: {
    id: 'sniper_arena',
    name: { ar: 'خوانق القناصة', en: 'Twin Mesa Gorge' },
    radius: 185,
    waterLevel: -1.8,
    defaultWeather: 'snow',
    deepWaterColor: '#0e3c5c',
    shallowWaterColor: '#67e8f9',
    foamColor: '#f0f9ff',
    waterTintDark: '#164e63',
    waveAmp: 0.24,
    hasMegaPois: false,
    waterfalls: [
      { x: -34, z: -26, topY: 13.5, bottomY: -1.6, width: 8.5, rotY: 1.57 },
      { x: 34, z: 26, topY: 13.5, bottomY: -1.6, width: 8.5, rotY: -1.57 },
    ],
    rivers: [
      { points: [[0, -135], [0, -60], [0, 0], [0, 60], [0, 135]], width: 16, yOffset: 0.08 },
    ],
    heightFn: (x, z) => {
      const dist = Math.hypot(x, z);
      const mask = 1 - sm(148, 174, dist);
      const gorgeDip = Math.exp(-Math.pow(x / 19, 2)) * 5.8;
      const twinRidge = Math.exp(-Math.pow((Math.abs(x) - 58) / 28, 2)) * 11.2;
      const wave = Math.sin(z * 0.05) * 1.4;
      return (1.6 + twinRidge - gorgeDip + wave) * mask + (1 - mask) * -6.4;
    },
    colorFn: (x, z, h) => {
      const sb = seabedColor(h, -1.8, '#94a3b8', '#0c4a6e');
      if (sb) return sb;
      if (h > 8.5) return new THREE.Color('#f1f5f9');
      if (h > 4.2) return new THREE.Color('#64748b');
      return new THREE.Color('#3b556b');
    },
  },

  // LTM — Cosmic floating crystal archipelago over glowing nebula sea
  ltm: {
    id: 'ltm',
    name: { ar: 'أرخبيل الفضاء الكوني', en: 'Cosmic Crystal Isles' },
    radius: 235,
    waterLevel: -1.8,
    defaultWeather: 'reality_collapse',
    deepWaterColor: '#120836',
    shallowWaterColor: '#06b6d4',
    foamColor: '#e879f9',
    waterTintDark: '#4c1d95',
    waveAmp: 0.36,
    hasMegaPois: false,
    waterfalls: [
      { x: 0, z: -68, topY: 13.0, bottomY: -1.6, width: 9.0, rotY: 0 },
      { x: -72, z: 42, topY: 10.5, bottomY: -1.6, width: 7.0, rotY: 2.0 },
      { x: 72, z: 42, topY: 10.5, bottomY: -1.6, width: 7.0, rotY: -2.0 },
    ],
    rivers: [],
    heightFn: (x, z) => {
      const islands: Array<[number, number, number, number]> = [
        [0, 0, 74, 2.2],
        [-105, -62, 54, 5.4],
        [105, -62, 54, 5.4],
        [0, -118, 52, 8.2],
        [-84, 92, 50, 4.2],
        [84, 92, 50, 4.2],
      ];
      let h = -6.8;
      for (const [ix, iz, rad, top] of islands) {
        const d = Math.hypot(x - ix, z - iz);
        const m = 1 - sm(rad - 18, rad + 10, d);
        if (m > 0.001) {
          const ih = top + Math.sin(x * 0.08 + z * 0.06) * 0.9;
          h = Math.max(h, -6.8 * (1 - m) + ih * m);
        }
      }
      return h;
    },
    colorFn: (x, z, h) => {
      const sb = seabedColor(h, -1.8, '#312e81', '#0f0728');
      if (sb) return sb;
      if (h > 6.5) return new THREE.Color('#67e8f9');
      if (h > 3.8) return new THREE.Color('#581c87');
      return new THREE.Color('#1e1b4b');
    },
  },

  // CREATIVE — Builder's paradise flat peninsula ringed by turquoise lagoon & waterfalls
  creative: {
    id: 'creative',
    name: { ar: 'جزيرة الإبداع والبناء', en: 'Creative Paradise Peninsula' },
    radius: 280,
    waterLevel: -1.8,
    defaultWeather: 'golden',
    deepWaterColor: '#04526e',
    shallowWaterColor: '#22d3ee',
    foamColor: '#ecfeff',
    waterTintDark: '#0e7490',
    waveAmp: 0.16,
    hasMegaPois: false,
    waterfalls: [
      { x: -158, z: -60, topY: 12.0, bottomY: -1.6, width: 9.0, rotY: 1.2 },
      { x: 158, z: -60, topY: 12.0, bottomY: -1.6, width: 9.0, rotY: -1.2 },
    ],
    rivers: [],
    heightFn: (x, z) => {
      const dist = Math.hypot(x, z);
      const flatMask = 1 - sm(190, 232, dist);
      // Super flat center for clean saved creative structures!
      const rimRidge = sm(148, 178, dist) * (1 - sm(196, 214, dist)) * 11.5 * (z < -20 ? 1 : 0.2);
      return (0.6 + rimRidge) * flatMask + (1 - flatMask) * -6.0;
    },
    colorFn: (x, z, h) => {
      const sb = seabedColor(h, -1.8, '#e8dab8', '#0e7490');
      if (sb) return sb;
      const grid = (Math.floor((x + 300) / 16) + Math.floor((z + 300) / 16)) % 2 === 0;
      if (h > 4) return new THREE.Color('#64748b');
      return new THREE.Color(grid ? '#3f6a3c' : '#355c33');
    },
  },

  // TRAINING — Dedicated flat Training Arena (uses buildTrainingArena)
  training: {
    id: 'training',
    name: { ar: 'ساحة التدريب', en: 'Training Arena' },
    radius: 82,
    waterLevel: -1.8,
    defaultWeather: 'golden',
    deepWaterColor: '#05445e',
    shallowWaterColor: '#22d3ee',
    foamColor: '#e0f2fe',
    waterTintDark: '#0f766e',
    waveAmp: 0.14,
    hasMegaPois: false,
    waterfalls: [],
    rivers: [],
    heightFn: () => 0,
    colorFn: () => new THREE.Color('#303844'),
  },

  // TIME HEIST — Chrono Vaults & Fractured Time Temples
  time_heist: {
    id: 'time_heist',
    name: { ar: '⏳ السطو الزمني (TIME HEIST)', en: '⏳ Chrono Time Heist' },
    radius: 340,
    waterLevel: -1.8,
    defaultWeather: 'time_storm',
    deepWaterColor: '#0a0518',
    shallowWaterColor: '#06b6d4',
    foamColor: '#ec4899',
    waterTintDark: '#2e1065',
    waveAmp: 0.35,
    hasMegaPois: false,
    waterfalls: [
      { x: -65, z: -65, topY: 18.0, bottomY: -1.6, width: 10.0, rotY: 0.78 },
      { x: 65, z: 65, topY: 18.0, bottomY: -1.6, width: 10.0, rotY: -2.36 },
      { x: -75, z: 75, topY: 15.0, bottomY: -1.6, width: 8.5, rotY: 2.15 },
      { x: 75, z: -75, topY: 15.0, bottomY: -1.6, width: 8.5, rotY: -0.95 },
    ],
    rivers: [
      {
        points: [[-120, -120], [-60, -60], [0, 0], [60, 60], [120, 120]],
        width: 14,
        yOffset: 0.08,
      },
      {
        points: [[-110, 110], [-55, 55], [0, 0], [55, -55], [110, -110]],
        width: 14,
        yOffset: 0.08,
      },
    ],
    heightFn: (x, z) => {
      const dist = Math.hypot(x, z);
      const mask = 1 - sm(275, 320, dist);
      const centralVault = Math.hypot(x, z) < 55 ? Math.pow(1 - Math.hypot(x, z) / 55, 1.5) * 22.0 : 0;
      const f1 = Math.hypot(x - 130, z - 130) < 42 ? Math.pow(1 - Math.hypot(x - 130, z - 130) / 42, 1.7) * 14.0 : 0;
      const f2 = Math.hypot(x + 130, z + 130) < 42 ? Math.pow(1 - Math.hypot(x + 130, z + 130) / 42, 1.7) * 14.0 : 0;
      const f3 = Math.hypot(x - 130, z + 130) < 42 ? Math.pow(1 - Math.hypot(x - 130, z + 130) / 42, 1.7) * 14.0 : 0;
      const f4 = Math.hypot(x + 130, z - 130) < 42 ? Math.pow(1 - Math.hypot(x + 130, z - 130) / 42, 1.7) * 14.0 : 0;
      const energyRipples = Math.sin(x * 0.04) * Math.cos(z * 0.04) * 3.2;
      const riverCut = Math.exp(-Math.pow((x - z) / 18, 2)) * 3.5;
      return (1.4 + centralVault + f1 + f2 + f3 + f4 + energyRipples - riverCut) * mask + (1 - mask) * -6.8;
    },
    colorFn: (x, z, h) => {
      const sb = seabedColor(h, -1.8, '#2e1065', '#05030a');
      if (sb) return sb;
      const dist = Math.hypot(x, z);
      if (dist < 40) return new THREE.Color('#3b0764');
      if (h > 12) return new THREE.Color('#c084fc');
      if (h > 6) return new THREE.Color('#7e22ce');
      return new THREE.Color('#1e1b4b');
    },
  },

  // CHRONO TACTICAL — Slow-Mo Matrix Arena ("لا تسرع")
  chrono_tactical: {
    id: 'chrono_tactical',
    name: { ar: '🛑 طور لا تسرع (CHRONO TACTICAL)', en: '🛑 Chrono Slow-Mo Tactical' },
    radius: 240,
    waterLevel: -1.8,
    defaultWeather: 'temporal_night',
    deepWaterColor: '#05030a',
    shallowWaterColor: '#eab308',
    foamColor: '#fef08a',
    waterTintDark: '#1e1b4b',
    waveAmp: 0.18,
    hasMegaPois: false,
    waterfalls: [
      { x: 0, z: -85, topY: 10.0, bottomY: -1.6, width: 8.0, rotY: 0 },
    ],
    rivers: [],
    heightFn: (x, z) => {
      const dist = Math.hypot(x, z);
      const mask = 1 - sm(190, 220, dist);
      const ringArena = Math.exp(-Math.pow((dist - 95) / 20, 2)) * 6.5;
      const centerPlatform = dist < 32 ? 3.5 : 0;
      return (1.0 + ringArena + centerPlatform) * mask + (1 - mask) * -6.2;
    },
    colorFn: (x, z, h) => {
      const sb = seabedColor(h, -1.8, '#1e1b4b', '#030712');
      if (sb) return sb;
      if (Math.hypot(x, z) < 30) return new THREE.Color('#332e18');
      if (h > 5) return new THREE.Color('#eab308');
      return new THREE.Color('#111827');
    },
  },

  // CYBER WARS — Glowing Neon Grid Caldera Arena
  cyber_wars: {
    id: 'cyber_wars',
    name: { ar: 'حلبة حرب السايبر', en: 'Cyber Wars Crater' },
    radius: 175,
    waterLevel: -1.8,
    defaultWeather: 'temporal_night',
    deepWaterColor: '#090318',
    shallowWaterColor: '#a855f7',
    foamColor: '#38bdf8',
    waterTintDark: '#1e1b4b',
    waveAmp: 0.28,
    hasMegaPois: false,
    waterfalls: [
      { x: -46, z: -46, topY: 10.5, bottomY: -1.6, width: 8, rotY: 0.78 },
      { x: 46, z: 46, topY: 10.5, bottomY: -1.6, width: 8, rotY: -2.35 },
    ],
    rivers: [],
    heightFn: (x, z) => {
      const dist = Math.hypot(x, z);
      const mask = 1 - sm(128, 156, dist);
      const outerRim = Math.exp(-Math.pow((dist - 88) / 22, 2)) * 8.2;
      const centerDeck = dist < 26 ? 2.4 : 0;
      const wave = Math.sin(x * 0.06) * Math.cos(z * 0.06) * 0.9;
      return (1.2 + outerRim + centerDeck + wave) * mask + (1 - mask) * -6.4;
    },
    colorFn: (x, z, h) => {
      const sb = seabedColor(h, -1.8, '#3b0764', '#050314');
      if (sb) return sb;
      const grid = (Math.floor((x + 200) / 10) + Math.floor((z + 200) / 10)) % 2 === 0;
      if (h > 6.5) return new THREE.Color('#a855f7');
      if (Math.hypot(x, z) < 26) return new THREE.Color('#0f172a');
      return new THREE.Color(grid ? '#17112b' : '#0d091b');
    },
  },

  // GUN GAME — Symmetrical Terraced Gladiator Arena
  gun_game: {
    id: 'gun_game',
    name: { ar: 'كولوسيوم سباق الأسلحة', en: 'Arsenal Colosseum' },
    radius: 145,
    waterLevel: -1.8,
    defaultWeather: 'golden',
    deepWaterColor: '#0c2d48',
    shallowWaterColor: '#f59e0b',
    foamColor: '#fef3c7',
    waterTintDark: '#7c2d12',
    waveAmp: 0.2,
    hasMegaPois: false,
    waterfalls: [
      { x: 0, z: -68, topY: 9.0, bottomY: -1.6, width: 9, rotY: 0 },
    ],
    rivers: [],
    heightFn: (x, z) => {
      const dist = Math.hypot(x, z);
      const mask = 1 - sm(102, 128, dist);
      const colosseumRing = Math.exp(-Math.pow((dist - 58) / 16, 2)) * 5.8;
      const centerPod = dist < 16 ? 2.2 : 0;
      return (1.0 + colosseumRing + centerPod) * mask + (1 - mask) * -6.0;
    },
    colorFn: (x, z, h) => {
      const sb = seabedColor(h, -1.8, '#d6c198', '#1e293b');
      if (sb) return sb;
      if (h > 5.0) return new THREE.Color('#f97316');
      if (Math.hypot(x, z) < 16) return new THREE.Color('#facc15');
      return new THREE.Color('#334155');
    },
  },

  // ONE SHOT — Low-Gravity Moonlit Crystal Isles
  one_shot: {
    id: 'one_shot',
    name: { ar: 'جزر الطلقة الواحدة القمرية', en: 'Moonlit Sniper Spires' },
    radius: 215,
    waterLevel: -1.8,
    defaultWeather: 'night',
    deepWaterColor: '#030b1e',
    shallowWaterColor: '#38bdf8',
    foamColor: '#e0f2fe',
    waterTintDark: '#0f172a',
    waveAmp: 0.26,
    hasMegaPois: false,
    waterfalls: [
      { x: -60, z: -40, topY: 14.0, bottomY: -1.6, width: 8, rotY: 0.9 },
      { x: 60, z: 40, topY: 14.0, bottomY: -1.6, width: 8, rotY: -2.2 },
    ],
    rivers: [],
    heightFn: (x, z) => {
      const spires: Array<[number, number, number, number]> = [
        [0, 0, 52, 2.8],
        [-84, -46, 46, 7.6],
        [84, -46, 46, 7.6],
        [0, -96, 44, 10.5],
        [-68, 76, 44, 5.8],
        [68, 76, 44, 5.8],
      ];
      let h = -6.5;
      for (const [ix, iz, rad, top] of spires) {
        const d = Math.hypot(x - ix, z - iz);
        const m = 1 - sm(rad - 16, rad + 10, d);
        if (m > 0.001) {
          h = Math.max(h, -6.5 * (1 - m) + top * m);
        }
      }
      return h;
    },
    colorFn: (x, z, h) => {
      const sb = seabedColor(h, -1.8, '#1e3a5f', '#020617');
      if (sb) return sb;
      if (h > 8.0) return new THREE.Color('#38bdf8');
      if (h > 4.5) return new THREE.Color('#1d4ed8');
      return new THREE.Color('#0f172a');
    },
  },

  // HEADSHOT ONLY — High-Contrast Precision Rooftop & Pillar Arena
  headshot_only: {
    id: 'headshot_only',
    name: { ar: 'ساحة القنص الرأسي الدقيقة', en: 'Precision Headshot Citadel' },
    radius: 175,
    waterLevel: -1.8,
    defaultWeather: 'dusk',
    deepWaterColor: '#1a0612',
    shallowWaterColor: '#f43f5e',
    foamColor: '#ffe4e6',
    waterTintDark: '#3f0d1d',
    waveAmp: 0.2,
    hasMegaPois: false,
    waterfalls: [
      { x: 0, z: -78, topY: 11.0, bottomY: -1.6, width: 9, rotY: 0 },
    ],
    rivers: [],
    heightFn: (x, z) => {
      const dist = Math.hypot(x, z);
      const mask = 1 - sm(126, 158, dist);
      const outerDeck = Math.exp(-Math.pow((dist - 72) / 18, 2)) * 5.6;
      const centerPod = dist < 22 ? 3.0 : 0;
      const terrace = Math.sin(x * 0.05) * Math.cos(z * 0.05) * 1.1;
      return (1.2 + outerDeck + centerPod + terrace) * mask + (1 - mask) * -6.2;
    },
    colorFn: (x, z, h) => {
      const sb = seabedColor(h, -1.8, '#581c36', '#09040c');
      if (sb) return sb;
      const grid = (Math.floor((x + 200) / 8) + Math.floor((z + 200) / 8)) % 2 === 0;
      if (h > 5.4) return new THREE.Color('#f43f5e');
      if (Math.hypot(x, z) < 22) return new THREE.Color('#1e293b');
      return new THREE.Color(grid ? '#18181b' : '#09090b');
    },
  },

  // BLITZ ROYALE — Volcanic Crimson Citadel Island
  blitz_royale: {
    id: 'blitz_royale',
    name: { ar: 'جزيرة البليتز البركانية', en: 'Blitz Crimson Citadel' },
    radius: 255,
    waterLevel: -1.8,
    defaultWeather: 'dusk',
    deepWaterColor: '#1f060a',
    shallowWaterColor: '#dc2626',
    foamColor: '#fca5a5',
    waterTintDark: '#450a0a',
    waveAmp: 0.34,
    hasMegaPois: false,
    waterfalls: [
      { x: -75, z: -75, topY: 16.0, bottomY: -1.6, width: 10, rotY: 0.78 },
      { x: 75, z: 75, topY: 16.0, bottomY: -1.6, width: 10, rotY: -2.35 },
    ],
    rivers: [
      { points: [[-110, 0], [-40, 20], [40, -20], [110, 0]], width: 12, yOffset: 0.08 },
    ],
    heightFn: (x, z) => {
      const dist = Math.hypot(x, z);
      const mask = 1 - sm(195, 238, dist);
      const citadel = Math.exp(-Math.pow(dist / 42, 2)) * 12.5;
      const ridges = Math.sin(x * 0.045) * Math.cos(z * 0.045) * 4.2;
      return (1.6 + citadel + ridges) * mask + (1 - mask) * -6.4;
    },
    colorFn: (x, z, h) => {
      const sb = seabedColor(h, -1.8, '#7f1d1d', '#090305');
      if (sb) return sb;
      if (h > 10.5) return new THREE.Color('#dc2626');
      if (h > 5.0) return new THREE.Color('#3f1d24');
      return new THREE.Color('#1c1917');
    },
  },

  // SNIPER BATTLE (50 Players, Zero Build) — Vast Alpine Ridge & Valley Island
  sniper_battle: {
    id: 'sniper_battle',
    name: { ar: 'وادي القناصين الكبير (50 لاعب)', en: 'Grand Sniper Valley (50P)' },
    radius: 390,
    waterLevel: -1.8,
    defaultWeather: 'golden',
    deepWaterColor: '#041e30',
    shallowWaterColor: '#0ea5e9',
    foamColor: '#e0f2fe',
    waterTintDark: '#0c2d48',
    waveAmp: 0.28,
    hasMegaPois: false,
    waterfalls: [
      { x: -120, z: -90, topY: 16.0, bottomY: -1.6, width: 12, rotY: 0.7 },
      { x: 120, z: 90, topY: 16.0, bottomY: -1.6, width: 12, rotY: -2.4 },
    ],
    rivers: [
      { points: [[-180, -30], [-60, 25], [60, -25], [180, 30]], width: 14, yOffset: 0.08 },
    ],
    heightFn: (x, z) => {
      const dist = Math.hypot(x, z);
      const mask = 1 - sm(315, 375, dist);
      const northPeak = Math.exp(-Math.pow(Math.hypot(x, z + 150) / 88, 2)) * 16.0;
      const southPeak = Math.exp(-Math.pow(Math.hypot(x, z - 150) / 88, 2)) * 14.5;
      const westRidge = Math.exp(-Math.pow(Math.hypot(x + 175, z) / 76, 2)) * 13.0;
      const eastRidge = Math.exp(-Math.pow(Math.hypot(x - 175, z) / 76, 2)) * 13.0;
      const dunes = Math.sin(x * 0.022) * Math.cos(z * 0.022) * 3.8 + Math.sin(x * 0.055 + z * 0.04) * 1.4;
      return (2.0 + northPeak + southPeak + westRidge + eastRidge + dunes) * mask + (1 - mask) * -6.4;
    },
    colorFn: (x, z, h) => {
      const sb = seabedColor(h, -1.8, '#0284c7', '#062033');
      if (sb) return sb;
      if (h > 13.0) return new THREE.Color('#cbd5e1');
      if (h > 8.5) return new THREE.Color('#64748b');
      if (h > 4.2) return new THREE.Color('#3f6212');
      if (h > 0.6) return new THREE.Color('#4d7c0f');
      return new THREE.Color('#d6c198');
    },
  },
};

export function getMapProfile(modeId: GameModeId): ModeMapProfile {
  return MODE_MAP_PROFILES[modeId] ?? MODE_MAP_PROFILES.classic;
}
