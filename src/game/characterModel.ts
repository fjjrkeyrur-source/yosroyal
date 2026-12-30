import * as THREE from 'three';
import { COSMETIC_MAP } from './data';
import { createContactShadowTexture } from './threeUtils';
import {
  CharacterCustomization,
  FacialExpression,
  GearStyleId,
  HairStyleId,
  MaskStyleId,
  WeaponCategory,
} from './types';
import { VAULT_50_MAP } from './vault50Catalog';
import {
  animateItachiRig,
  buildItachiHeroRig,
  type ItachiRigRefs,
} from './itachiModel';
import {
  animateNarutoRig,
  buildKuramaAvatar,
  buildNarutoHeroRig,
  updateKuramaAvatar,
  type KuramaAvatarHandles,
  type NarutoRigRefs,
} from './narutoModel';
import { applyCustomPantsToRig } from './pantsModel';
import {
  animateWhite444Rig,
  buildWhite444HeroRig,
  type White444RigRefs,
} from './white444Model';
import {
  animateCosmicBunnyRig,
  buildCosmicBunnyHeroRig,
} from './cosmicBunnyModel';
import {
  animateCrimsonEclipseRig,
  buildCrimsonEclipseHeroRig,
} from './crimsonEclipseModel';
import {
  animateSahrawiRig,
  buildSahrawiHeroRig,
  type SahrawiRigRefs,
} from './sahrawiModel';
import {
  animateTrioSkinRig,
  buildBraziliHeroRig,
  buildJalladHeroRig,
  buildQatiloHeroRig,
  type TrioSkinKind,
  type TrioSkinRigRefs,
} from './trioSkinsModel';
import {
  animateMotawwerRig,
  buildMotawwerHeroRig,
  type MotawwerRigRefs,
} from './motawwerModel';
import {
  animateCriminalRig,
  buildCriminalHeroRig,
  type CriminalRigRefs,
} from './criminalModel';
import {
  buildElitePackHeroRig,
  isElitePackSkin,
} from './eliteSkinsModel';

export type CharacterStance = 'stand' | 'crouch' | 'prone' | 'slide' | 'swim' | 'mantle';

export type StudioAnimMode =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'jump'
  | 'land'
  | 'slide'
  | 'crouch'
  | 'aim'
  | 'reload'
  | 'switch'
  | 'victory'
  | 'emote'
  | 'rewind'
  | 'ban_zero_idle'
  | 'hacker_walk'
  | 'glitch_run'
  | 'shadow_jump'
  | 'system_error'
  | 'unbanned_victory'
  | 'final_appeal'
  | 'forbidden_idle'
  | 'royal_walk'
  | 'divine_run'
  | 'god_jump'
  | 'eternal_landing'
  | 'kings_command'
  | 'forbidden_victory'
  | 'yoskiro_ascension'
  | 'super_ascend'
  | 'super_slash'
  | 'super_meteor'
  | 'super_glitch'
  | 'super_throne'
  | 'super_nova'
  | 'hiphop_idle'
  | 'street_walk'
  | 'legend_run'
  | 'style_jump'
  | 'clean_landing'
  | 'weapon_inspect'
  | 'yos_dance'
  | 'king_victory'
  | 'god_mode_transform'
  | 'five_style_showcase'
  | 'itachi_idle'
  | 'itachi_crow_walk'
  | 'itachi_shadow_run'
  | 'itachi_sharingan'
  | 'itachi_crows'
  | 'itachi_genjutsu'
  | 'itachi_susanoo'
  | 'itachi_victory'
  | 'itachi_transform'
  | 'naruto_idle'
  | 'naruto_walk'
  | 'naruto_run'
  | 'naruto_rasengan'
  | 'naruto_sage'
  | 'naruto_kurama'
  | 'naruto_baryon'
  | 'naruto_victory';

export interface FaceRig {
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  leftLid: THREE.Mesh;
  rightLid: THREE.Mesh;
  leftPupil: THREE.Mesh;
  rightPupil: THREE.Mesh;
  mouthUpper: THREE.Mesh;
  mouthLower: THREE.Mesh;
  teeth: THREE.Mesh;
}

export interface HeroRig {
  group: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  weaponMount: THREE.Group;
  weaponCategory?: WeaponCategory | 'melee';
  gliderMesh: THREE.Group;
  backblingMount: THREE.Group;
  hitMaterials: THREE.MeshStandardMaterial[];
  shadowPlane: THREE.Mesh;
  muzzlePoint: THREE.Object3D;
  // Evolution 3.0 Secondary Physics & Face Rig
  face: FaceRig | null;
  capePivot: THREE.Group | null;
  hairTailPivot: THREE.Group | null;
  orbitGroup: THREE.Group | null;
  scarfL: THREE.Mesh | null;
  scarfR: THREE.Mesh | null;
  prevSpeed: number;
  prevGrounded: boolean;
  landSquash: number;
  capeAngle: number;
  hairAngle: number;
  defaultExpression: FacialExpression;
  blinkSeed: number;
  // Mythic skin metadata & reactive VFX handles
  isSkeletonGod?: boolean;
  pickaxeId?: string;
  skinStyleVariant?: 'dark_legend' | 'purple_god' | 'shadow_mythic';
  coreGem?: THREE.Mesh | null;
  auraGroup?: THREE.Group | null;
  auraRingA?: THREE.Mesh | null;
  auraRingB?: THREE.Mesh | null;
  auraMotes?: THREE.Mesh[] | null;
  emissiveMat?: THREE.MeshStandardMaterial | null;
  // OMEGA VOID — THE LAST DIMENSION Exclusive handles
  isOmegaVoid?: boolean;
  voidVariant?: 'void_emperor' | 'celestial_overlord' | 'chaos_destroyer';
  voidCoreMesh?: THREE.Mesh | null;
  voidInnerCore?: THREE.Mesh | null;
  voidGimbalRingA?: THREE.Mesh | null;
  voidGimbalRingB?: THREE.Mesh | null;
  voidHalo?: THREE.Mesh | null;
  voidEyeMesh?: THREE.Mesh | null;
  voidWings?: THREE.Group | null;
  voidCapeRibbons?: THREE.Mesh[] | null;
  voidFloorGlyph?: THREE.Mesh | null;
  voidCosmicMotes?: THREE.Mesh[] | null;
  voidEmissiveMat?: THREE.MeshStandardMaterial | null;
  // INFERNUS — THE ETERNAL DRAGON KING Exclusive handles
  isInfernusDragon?: boolean;
  dragonVariant?: 'infernus_fire' | 'frozen_dragon' | 'golden_emperor';
  dragonCoreMesh?: THREE.Mesh | null;
  dragonWingLeft?: THREE.Group | null;
  dragonWingRight?: THREE.Group | null;
  dragonTailSegments?: THREE.Group[] | null;
  dragonShoulderFlames?: THREE.Mesh[] | null;
  dragonSmokeMotes?: THREE.Mesh[] | null;
  dragonSparkMotes?: THREE.Mesh[] | null;
  dragonTransformRing?: THREE.Mesh | null;
  dragonLandingRing?: THREE.Mesh | null;
  dragonEmissiveMat?: THREE.MeshStandardMaterial | null;
  // CHRONOVEX — THE GOD OF ETERNAL TIME Exclusive handles
  isChronovex?: boolean;
  chronoVariant?: 'time_emperor' | 'frozen_time' | 'void_clock';
  chronoCoreMesh?: THREE.Mesh | null;
  chronoHandHour?: THREE.Group | null;
  chronoHandMinute?: THREE.Group | null;
  chronoHalo?: THREE.Group | null;
  chronoCrystals?: THREE.Mesh[] | null;
  chronoMiniClocks?: THREE.Group[] | null;
  chronoLightParticles?: THREE.Mesh[] | null;
  chronoFloorDial?: THREE.Group | null;
  chronoLandingRing?: THREE.Mesh | null;
  chronoEmoteClock?: THREE.Group | null;
  chronoVictoryCrown?: THREE.Group | null;
  chronoEmissiveMat?: THREE.MeshStandardMaterial | null;
  // NULL X — THE SUPREME HACKER Exclusive handles
  isNullX?: boolean;
  nullxVariant?: 'nullx_overlord' | 'nullx_phantom' | 'nullx_godmode';
  nullxCoreMesh?: THREE.Mesh | null;
  nullxCoreGyroA?: THREE.Mesh | null;
  nullxCoreGyroB?: THREE.Mesh | null;
  nullxCrownGroup?: THREE.Group | null;
  nullxWingLeft?: THREE.Group | null;
  nullxWingRight?: THREE.Group | null;
  nullxHoloScreen?: THREE.Group | null;
  nullxDataCubes?: THREE.Mesh[] | null;
  nullxCoatLeft?: THREE.Group | null;
  nullxCoatRight?: THREE.Group | null;
  nullxFloorPortal?: THREE.Group | null;
  nullxLandingPortal?: THREE.Mesh | null;
  nullxVictoryCrown?: THREE.Group | null;
  nullxPulseWave?: THREE.Mesh | null;
  nullxEmissiveMat?: THREE.MeshStandardMaterial | null;
  nullxSecondaryMat?: THREE.MeshStandardMaterial | null;
  nullxWristRings?: THREE.Mesh[] | null;
  // BLOODBYTE X — THE SUPREME WAR HACKER Exclusive handles
  isBloodbyte?: boolean;
  bloodbyteVariant?: 'bloodbyte_war' | 'bloodbyte_phantom' | 'bloodbyte_apocalypse';
  bbCoreMesh?: THREE.Mesh | null;
  bbCoreGyro?: THREE.Mesh | null;
  bbPulseWave?: THREE.Mesh | null;
  bbCrownGroup?: THREE.Group | null;
  bbWingLeft?: THREE.Group | null;
  bbWingRight?: THREE.Group | null;
  bbCapeStrips?: THREE.Group[] | null;
  bbWarConsole?: THREE.Group | null;
  bbSparks?: THREE.Mesh[] | null;
  bbFloorRing?: THREE.Group | null;
  bbLandingRing?: THREE.Mesh | null;
  bbVictoryCrest?: THREE.Group | null;
  bbServoRing?: THREE.Mesh | null;
  bbEmissiveMat?: THREE.MeshStandardMaterial | null;
  bbSecondaryMat?: THREE.MeshStandardMaterial | null;
  // PHANTOM ELITE — THE SILENT OVERLORD Exclusive handles
  wrapId?: string;
  isPhantomElite?: boolean;
  phantomVariant?: 'phantom_elite' | 'phantom_shadow' | 'phantom_royal';
  phantomChestEmblem?: THREE.Group | null;
  phantomBackCircle?: THREE.Group | null;
  phantomWristHud?: THREE.Group | null;
  phantomCoatLeft?: THREE.Group | null;
  phantomCoatRight?: THREE.Group | null;
  phantomCoatBack?: THREE.Group | null;
  phantomShadowMotes?: THREE.Mesh[] | null;
  phantomRoyalHalo?: THREE.Mesh | null;
  phantomGhostEmblem?: THREE.Group | null;
  phantomGlitchRing?: THREE.Mesh | null;
  phantomEmissiveMat?: THREE.MeshStandardMaterial | null;
  phantomPhaseMaterials?: THREE.Material[] | null;
  // PHANTOM HOODED WARRIOR — Reference Recreation Exclusive handles
  isPhantomHood?: boolean;
  hoodCoatLeft?: THREE.Group | null;
  hoodCoatRight?: THREE.Group | null;
  hoodCoatBack?: THREE.Group | null;
  hoodCyberHolo?: THREE.Group | null;
  hoodCyberFingers?: THREE.Group[] | null;
  hoodCyberElbowRing?: THREE.Mesh | null;
  hoodCyberEmissiveMat?: THREE.MeshStandardMaterial | null;
  hoodEyeMat?: THREE.MeshBasicMaterial | null;
  // BAN ZERO — THE UNBANNED LEGEND Exclusive handles
  isBanZero?: boolean;
  // ITACHI UCHIHA — THE SHARINGAN GOD (ULTRA SECRET MYTHIC) handles
  isItachi?: boolean;
  itachiRefs?: ItachiRigRefs | null;
  // NARUTO UZUMAKI — NINE-TAILS LEGEND (3 TRANSFORMATIONS) handles
  isNaruto?: boolean;
  narutoRefs?: NarutoRigRefs | null;
  // WHITE444 — BUNNY WARRIOR (4 STYLES) handles
  isWhite444?: boolean;
  white444Refs?: White444RigRefs | null;
  // COSMIC BUNNY ZERO — FIRST EDITION handles
  isCosmicBunny?: boolean;
  // CRIMSON ECLIPSE ZERO — NUMBERED EDITION handles
  isCrimsonEclipse?: boolean;
  // SAHRAWI LEGEND — FLAME ONI CHECKERED WARRIOR handles
  isSahrawi?: boolean;
  sahrawiRefs?: SahrawiRigRefs | null;
  // TRIO CUSTOM SKINS — JALLAD, BRAZILI, QATILO handles
  trioSkinKind?: TrioSkinKind;
  trioRefs?: TrioSkinRigRefs | null;
  // MOTAWWER EVO — DUAL BEAST EVOLVING SKIN handles
  isMotawwer?: boolean;
  motawwerRefs?: MotawwerRigRefs | null;
  // RED CRIMINAL — HEIST CLOWN JUMPSUIT handles
  isCriminal?: boolean;
  criminalRefs?: CriminalRigRefs | null;
  kuramaGliderMount?: KuramaAvatarHandles | null;
  banZeroVariant?: 'banzero_original' | 'banzero_godmode' | 'banzero_shadow';
  banZeroCoreMesh?: THREE.Mesh | null;
  banZeroCoreRing?: THREE.Mesh | null;
  banZeroHaloRing?: THREE.Mesh | null;
  banZeroOrbitBanner?: THREE.Group | null;
  banZeroWristHolo?: THREE.Group | null;
  banZeroCoatLeft?: THREE.Group | null;
  banZeroCoatRight?: THREE.Group | null;
  banZeroCoatBack?: THREE.Group | null;
  banZeroDigitalParticles?: THREE.Mesh[] | null;
  banZeroGlitchRing?: THREE.Mesh | null;
  banZeroVictoryBurst?: THREE.Group | null;
  banZeroEyeMat?: THREE.MeshBasicMaterial | null;
  banZeroEmissiveMat?: THREE.MeshStandardMaterial | null;
  banZeroSecondaryMat?: THREE.MeshStandardMaterial | null;
  banZeroGlitchMaterials?: THREE.Material[] | null;
  // FROST REAPER & SOLAR TITAN bespoke Mythic handles
  isFrostReaper?: boolean;
  frostShardsGroup?: THREE.Group | null;
  frostCoreMesh?: THREE.Mesh | null;
  frostAuraRing?: THREE.Mesh | null;
  isSolarTitan?: boolean;
  solarWingsGroup?: THREE.Group | null;
  solarWingLeft?: THREE.Group | null;
  solarWingRight?: THREE.Group | null;
  solarCrownGroup?: THREE.Group | null;
  solarCoreMesh?: THREE.Mesh | null;
  // YOSKIRO — THE FORBIDDEN KING & QUEEN (ULTRA SECRET MYTHIC 1-OF-1) handles
  isYoskiro?: boolean;
  isYoskiroQueen?: boolean;
  yoskiroVariant?: 'yoskiro_forbidden' | 'yoskiro_zero' | 'yoskiro_dark' | 'yoskiro_emperor';
  yoskiroCrownBaseY?: number;
  yoskiroShardsBaseY?: number;
  yoskiroCrownGroup?: THREE.Group | null;
  yoskiroHeartCore?: THREE.Mesh | null;
  yoskiroShardsGroup?: THREE.Group | null;
  yoskiroShoulderRings?: THREE.Mesh[] | null;
  yoskiroGroundRing?: THREE.Mesh | null;
  yoskiroHoloY?: THREE.Group | null;
  yoskiroVictoryGroup?: THREE.Group | null;
  yoskiroCapePivot?: THREE.Group | null;
  yoskiroAscendShell?: THREE.Mesh | null;
  yoskiroHeartMat?: THREE.MeshPhysicalMaterial | null;
  // VAULT 50 — Unreleased Code-Only Legendary skins handles
  vaultAddonGroup?: THREE.Group | null;
  vaultCoreMesh?: THREE.Mesh | null;
  vaultAddonKind?: string | null;
  // YOS HIP HOP LEGEND — ULTRA MYTHIC SECRET LIMITED EDITION REMASTER handles
  isHipHop?: boolean;
  hiphopVariant?: 'hiphop_god' | 'hiphop_ice' | 'hiphop_fire' | 'hiphop_toxic' | 'hiphop_chrome';
  hiphopPendantPivot?: THREE.Group | null;
  hiphopJacketLeft?: THREE.Group | null;
  hiphopJacketRight?: THREE.Group | null;
  hiphopJacketBack?: THREE.Group | null;
  hiphopHoodPivot?: THREE.Group | null;
  hiphopCapPivot?: THREE.Group | null;
  hiphopWaistChain?: THREE.Group | null;
  hiphopStrapL?: THREE.Mesh | null;
  hiphopStrapR?: THREE.Mesh | null;
  hiphopShadesGroup?: THREE.Group | null;
  hiphopCrownHalo?: THREE.Group | null;
  hiphopLobbyAura?: THREE.Group | null;
  hiphopKingYGroup?: THREE.Group | null;
  hiphopGlowRing?: THREE.Mesh | null;
  hiphopParticles?: THREE.Mesh[] | null;
  hiphopEmissiveMat?: THREE.MeshStandardMaterial | null;
  hiphopEyeMat?: THREE.MeshBasicMaterial | null;
  hiphopPillarShell?: THREE.Mesh | null;
  hiphopBodyAccentMat?: THREE.MeshStandardMaterial | null;
}

const _sharedShadowTex = (() => {
  if (typeof document === 'undefined') return null;
  try {
    return createContactShadowTexture();
  } catch {
    return null;
  }
})();

// Cached procedural PBR micro-detail bump maps (zero external assets)
let _skinBumpTex: THREE.CanvasTexture | null = null;
let _fabricBumpTex: THREE.CanvasTexture | null = null;
let _armorBumpTex: THREE.CanvasTexture | null = null;
let _armorRoughTex: THREE.CanvasTexture | null = null;

function getSkinBumpTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_skinBumpTex) return _skinBumpTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  let s = 4129;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 1000) / 1000;
  };
  for (let i = 0; i < 1600; i++) {
    const x = rnd() * 128;
    const y = rnd() * 128;
    const lum = 104 + Math.floor(rnd() * 48);
    ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  _skinBumpTex = tex;
  return tex;
}

function getFabricBumpTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_fabricBumpTex) return _fabricBumpTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#707070';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? '#969696' : '#585858';
    ctx.fillRect(0, y, 128, 2);
  }
  for (let x = 0; x < 128; x += 6) {
    ctx.fillStyle = 'rgba(220,220,220,0.22)';
    ctx.fillRect(x, 0, 2, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  _fabricBumpTex = tex;
  return tex;
}

function getArmorBumpTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_armorBumpTex) return _armorBumpTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle brushed metal micro-streaks
  let s = 9187;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 1000) / 1000;
  };
  for (let y = 0; y < 256; y += 2) {
    const lum = 114 + Math.floor(rnd() * 30);
    ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
    ctx.fillRect(0, y, 256, 1);
  }

  // Beveled armor panel seams
  ctx.strokeStyle = '#383838';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, 240, 240);
  ctx.beginPath();
  ctx.moveTo(8, 128);
  ctx.lineTo(248, 128);
  ctx.moveTo(128, 8);
  ctx.lineTo(128, 248);
  ctx.stroke();

  // Machined bevel highlight beside seams
  ctx.strokeStyle = '#b4b4b4';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(12, 132);
  ctx.lineTo(244, 132);
  ctx.moveTo(132, 12);
  ctx.lineTo(132, 244);
  ctx.stroke();

  // Hex rivets in panel corners
  const rivets = [
    [22, 22], [114, 22], [142, 22], [234, 22],
    [22, 114], [234, 114], [22, 142], [234, 142],
    [22, 234], [114, 234], [142, 234], [234, 234],
  ];
  ctx.fillStyle = '#c8c8c8';
  for (const [rx, ry] of rivets) {
    ctx.beginPath();
    ctx.arc(rx, ry, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  _armorBumpTex = tex;
  return tex;
}

function getArmorRoughTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_armorRoughTex) return _armorRoughTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#555555';
  ctx.fillRect(0, 0, 128, 128);
  let s = 3313;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 1000) / 1000;
  };
  for (let i = 0; i < 900; i++) {
    const x = rnd() * 128;
    const y = rnd() * 128;
    const lum = 45 + Math.floor(rnd() * 65);
    ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
    ctx.fillRect(x, y, 4 + rnd() * 8, 1);
  }
  ctx.strokeStyle = '#d0d0d0';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, 120, 120);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  _armorRoughTex = tex;
  return tex;
}

let _voidChromeTex: THREE.CanvasTexture | null = null;
let _voidCircuitBumpTex: THREE.CanvasTexture | null = null;
let _voidMatrixTex: THREE.CanvasTexture | null = null;

function getVoidChromeTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_voidChromeTex) return _voidChromeTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  // Ultra-deep chromium mirror base with anisotropic micro-sheen
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#10141d');
  grad.addColorStop(0.25, '#222938');
  grad.addColorStop(0.5, '#0b0e14');
  grad.addColorStop(0.75, '#2d3545');
  grad.addColorStop(1, '#0e1118');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Hexagonal micro-carbon composite weave
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  const hexR = 12;
  const dx = hexR * 1.732;
  const dy = hexR * 1.5;
  for (let y = -hexR; y < 256 + hexR; y += dy) {
    const row = Math.floor(y / dy);
    const xOff = (row % 2) * (dx * 0.5);
    for (let x = -hexR; x < 256 + hexR; x += dx) {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3;
        const px = x + xOff + Math.cos(ang) * (hexR - 2);
        const py = y + Math.sin(ang) * (hexR - 2);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  // Polished chrome specular edge highlights
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(6, 6, 244, 244);
  ctx.beginPath();
  ctx.moveTo(6, 6);
  ctx.lineTo(250, 250);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  _voidChromeTex = tex;
  return tex;
}

function getVoidCircuitBumpTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_voidCircuitBumpTex) return _voidCircuitBumpTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#202020';
  ctx.lineWidth = 4;
  ctx.beginPath();
  // Main dimensional bus traces
  ctx.moveTo(32, 128); ctx.lineTo(96, 128); ctx.lineTo(128, 96); ctx.lineTo(128, 32);
  ctx.moveTo(128, 96); ctx.lineTo(160, 128); ctx.lineTo(224, 128);
  ctx.moveTo(128, 160); ctx.lineTo(128, 224);
  ctx.moveTo(96, 128); ctx.lineTo(128, 160);
  ctx.stroke();

  // Highlight ridge
  ctx.strokeStyle = '#e0e0e0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(34, 130); ctx.lineTo(98, 130); ctx.lineTo(130, 98); ctx.lineTo(130, 34);
  ctx.moveTo(130, 98); ctx.lineTo(162, 130); ctx.lineTo(226, 130);
  ctx.stroke();

  // Terminal node pads
  ctx.fillStyle = '#ffffff';
  for (const [nx, ny] of [[32, 128], [128, 32], [224, 128], [128, 224], [128, 128]]) {
    ctx.beginPath();
    ctx.arc(nx, ny, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  _voidCircuitBumpTex = tex;
  return tex;
}

function getVoidMatrixTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_voidMatrixTex) return _voidMatrixTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#06070a';
  ctx.fillRect(0, 0, 256, 256);

  // Glowing cyan / gold constellation circuit grid
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(20, 40); ctx.lineTo(80, 40); ctx.lineTo(128, 88); ctx.lineTo(200, 88);
  ctx.moveTo(56, 140); ctx.lineTo(128, 140); ctx.lineTo(168, 180); ctx.lineTo(236, 180);
  ctx.moveTo(128, 88); ctx.lineTo(128, 140);
  ctx.moveTo(30, 210); ctx.lineTo(90, 210); ctx.lineTo(120, 240);
  ctx.stroke();

  // Secondary gold conduits
  ctx.strokeStyle = 'rgba(255, 215, 0, 0.6)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(40, 90); ctx.lineTo(90, 90); ctx.lineTo(140, 40); ctx.lineTo(210, 40);
  ctx.moveTo(80, 170); ctx.lineTo(140, 170); ctx.lineTo(190, 220);
  ctx.stroke();

  // Constellation stars
  for (const [sx, sy, rad, col] of [
    [20, 40, 3.5, '#00f0ff'],
    [80, 40, 3, '#00f0ff'],
    [128, 88, 5, '#ffffff'],
    [200, 88, 3, '#00f0ff'],
    [128, 140, 4.5, '#ffd700'],
    [168, 180, 3, '#00f0ff'],
    [236, 180, 3.5, '#00f0ff'],
    [90, 90, 3.5, '#ffd700'],
    [210, 40, 4, '#ffd700'],
    [140, 170, 3, '#ffd700'],
  ] as Array<[number, number, number, string]>) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(sx, sy, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(sx, sy, rad * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  _voidMatrixTex = tex;
  return tex;
}

let _dragonScaleRoughTex: THREE.CanvasTexture | null = null;
let _dragonScaleBumpTex: THREE.CanvasTexture | null = null;
let _dragonMagmaTex: THREE.CanvasTexture | null = null;

function getDragonScaleRoughTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_dragonScaleRoughTex) return _dragonScaleRoughTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#242424';
  ctx.fillRect(0, 0, 512, 512);

  const cols = 8;
  const rows = 10;
  const w = 512 / cols;
  const h = 512 / rows;
  for (let r = -1; r <= rows; r++) {
    const xShift = (r % 2) * (w * 0.5);
    for (let col = -1; col <= cols; col++) {
      const cx = col * w + xShift;
      const cy = r * h;
      const grad = ctx.createRadialGradient(cx, cy - h * 0.15, 2, cx, cy, w * 0.65);
      grad.addColorStop(0, '#5a5a5a');
      grad.addColorStop(0.65, '#2b2b2b');
      grad.addColorStop(1, '#121212');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx, cy - h * 0.55);
      ctx.lineTo(cx + w * 0.5, cy);
      ctx.lineTo(cx, cy + h * 0.72);
      ctx.lineTo(cx - w * 0.5, cy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(220, 220, 220, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  _dragonScaleRoughTex = tex;
  return tex;
}

function getDragonScaleBumpTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_dragonScaleBumpTex) return _dragonScaleBumpTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#404040';
  ctx.fillRect(0, 0, 512, 512);

  const cols = 8;
  const rows = 10;
  const w = 512 / cols;
  const h = 512 / rows;
  for (let r = -1; r <= rows; r++) {
    const xShift = (r % 2) * (w * 0.5);
    for (let col = -1; col <= cols; col++) {
      const cx = col * w + xShift;
      const cy = r * h;
      const grad = ctx.createLinearGradient(cx, cy - h * 0.5, cx, cy + h * 0.7);
      grad.addColorStop(0, '#c8c8c8');
      grad.addColorStop(0.6, '#909090');
      grad.addColorStop(1, '#262626');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx, cy - h * 0.55);
      ctx.lineTo(cx + w * 0.48, cy);
      ctx.lineTo(cx, cy + h * 0.7);
      ctx.lineTo(cx - w * 0.48, cy);
      ctx.closePath();
      ctx.fill();
      // Central dragon scale keel ridge
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - h * 0.42);
      ctx.lineTo(cx, cy + h * 0.58);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  _dragonScaleBumpTex = tex;
  return tex;
}

function getDragonMagmaTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_dragonMagmaTex) return _dragonMagmaTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#0e0707';
  ctx.fillRect(0, 0, 256, 256);

  const cols = 6;
  const rows = 8;
  const w = 256 / cols;
  const h = 256 / rows;
  for (let r = -1; r <= rows; r++) {
    const xShift = (r % 2) * (w * 0.5);
    for (let col = -1; col <= cols; col++) {
      const cx = col * w + xShift;
      const cy = r * h;
      ctx.fillStyle = '#180c0d';
      ctx.beginPath();
      ctx.moveTo(cx, cy - h * 0.5);
      ctx.lineTo(cx + w * 0.46, cy);
      ctx.lineTo(cx, cy + h * 0.68);
      ctx.lineTo(cx - w * 0.46, cy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  _dragonMagmaTex = tex;
  return tex;
}

let _chronoEngravedBumpTex: THREE.CanvasTexture | null = null;
let _chronoEngravedRoughTex: THREE.CanvasTexture | null = null;
let _chronoMatrixTex: THREE.CanvasTexture | null = null;

function getChronoEngravedBumpTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_chronoEngravedBumpTex) return _chronoEngravedBumpTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, 512, 512);

  // Machined bevel paneling
  ctx.strokeStyle = '#2c2c2c';
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, 488, 488);
  ctx.strokeStyle = '#d4d4d4';
  ctx.lineWidth = 2;
  ctx.strokeRect(17, 17, 478, 478);

  // Engraved celestial clock dial + arcane ticks
  const cx = 256;
  const cy = 256;
  for (const rad of [190, 146, 98, 52]) {
    ctx.strokeStyle = '#2a2a2a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ececec';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, rad + 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const x1 = cx + Math.cos(ang) * 148;
    const y1 = cy + Math.sin(ang) * 148;
    const x2 = cx + Math.cos(ang) * 188;
    const y2 = cy + Math.sin(ang) * 188;
    ctx.strokeStyle = '#f5f5f5';
    ctx.lineWidth = i % 3 === 0 ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Geometric temporal glyph lines in corners
  ctx.strokeStyle = '#c8c8c8';
  ctx.lineWidth = 2;
  for (const [qx, qy] of [[72, 72], [440, 72], [72, 440], [440, 440]]) {
    ctx.beginPath();
    ctx.arc(qx, qy, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(qx - 18, qy);
    ctx.lineTo(qx + 18, qy);
    ctx.moveTo(qx, qy - 18);
    ctx.lineTo(qx, qy + 18);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  _chronoEngravedBumpTex = tex;
  return tex;
}

function getChronoEngravedRoughTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_chronoEngravedRoughTex) return _chronoEngravedRoughTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#202020';
  ctx.fillRect(0, 0, 256, 256);

  let s = 7717;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 1000) / 1000;
  };
  for (let y = 0; y < 256; y += 2) {
    const lum = 24 + Math.floor(rnd() * 34);
    ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
    ctx.fillRect(0, y, 256, 1);
  }
  ctx.strokeStyle = '#626262';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(128, 128, 56, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  _chronoEngravedRoughTex = tex;
  return tex;
}

function getChronoMatrixTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_chronoMatrixTex) return _chronoMatrixTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#090b12';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle white-gold clock rings & sky-cyan temporal matrix conduits
  ctx.strokeStyle = 'rgba(245, 230, 196, 0.68)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(128, 128, 86, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(128, 128, 48, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 72, 128 + Math.sin(a) * 72);
    ctx.lineTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 42); ctx.lineTo(74, 42); ctx.lineTo(106, 74);
  ctx.moveTo(256, 214); ctx.lineTo(182, 214); ctx.lineTo(150, 182);
  ctx.moveTo(128, 128); ctx.lineTo(175, 96);
  ctx.moveTo(128, 128); ctx.lineTo(128, 168);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  _chronoMatrixTex = tex;
  return tex;
}

// === NULL X — THE SUPREME HACKER Procedural PBR & Hologram Canvas Textures ===
let _nullxCircuitBumpTex: THREE.CanvasTexture | null = null;
let _nullxChromeRoughTex: THREE.CanvasTexture | null = null;
let _nullxVisorHudTex: THREE.CanvasTexture | null = null;
let _nullxHoloScreenTex: THREE.CanvasTexture | null = null;

function getNullXCircuitBumpTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_nullxCircuitBumpTex) return _nullxCircuitBumpTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#5c5c5c';
  ctx.fillRect(0, 0, 256, 256);
  // Recessed angular armor plates
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 236, 236);
  ctx.beginPath();
  ctx.moveTo(10, 88); ctx.lineTo(96, 88); ctx.lineTo(128, 120); ctx.lineTo(246, 120);
  ctx.moveTo(10, 174); ctx.lineTo(118, 174); ctx.lineTo(150, 142); ctx.lineTo(246, 142);
  ctx.stroke();
  // Crisp etched PCB circuit traces
  ctx.strokeStyle = '#e5e5e5';
  ctx.lineWidth = 2;
  const traces: Array<[number, number, number, number, number, number]> = [
    [22, 34, 88, 34, 112, 58],
    [234, 48, 168, 48, 148, 68],
    [32, 210, 96, 210, 124, 182],
    [226, 224, 176, 224, 152, 200],
    [64, 108, 64, 152, 92, 152],
    [194, 92, 194, 166, 218, 188],
  ];
  for (const [x1, y1, x2, y2, x3, y3] of traces) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x3, y3, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  _nullxCircuitBumpTex = tex;
  return tex;
}

function getNullXChromeRoughTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_nullxChromeRoughTex) return _nullxChromeRoughTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#242424';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 90; i++) {
    const v = 22 + (i * 19) % 42;
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, (i * 7) % 128, 128, 1.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  _nullxChromeRoughTex = tex;
  return tex;
}

function getNullXVisorHudTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_nullxVisorHudTex) return _nullxVisorHudTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#030308';
  ctx.fillRect(0, 0, 256, 128);
  // Subtle scanlines
  ctx.fillStyle = 'rgba(168, 85, 247, 0.14)';
  for (let y = 0; y < 128; y += 6) ctx.fillRect(0, y, 256, 1);
  // Digital code columns
  ctx.font = 'bold 11px monospace';
  ctx.fillStyle = 'rgba(56, 189, 248, 0.6)';
  ctx.fillText('01 X 10', 14, 24);
  ctx.fillText('SYS:00', 194, 24);
  ctx.fillText('NULL//X', 16, 112);
  ctx.fillText('ROOT>OK', 186, 112);
  // Center targeting brackets
  ctx.strokeStyle = 'rgba(192, 132, 252, 0.72)';
  ctx.lineWidth = 2;
  ctx.strokeRect(114, 48, 28, 28);
  ctx.beginPath();
  ctx.moveTo(114, 48); ctx.lineTo(142, 76);
  ctx.moveTo(142, 48); ctx.lineTo(114, 76);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _nullxVisorHudTex = tex;
  return tex;
}

function getNullXHoloScreenTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_nullxHoloScreenTex) return _nullxHoloScreenTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = 'rgba(8, 4, 22, 0.86)';
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 152);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, 232, 28);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('NULL X // OVERRIDE', 22, 31);
  ctx.fillStyle = '#c084fc';
  ctx.font = '11px monospace';
  ctx.fillText('> ACCESS: SUPREME ROOT', 20, 60);
  ctx.fillText('> 0xF9A0 110101 0x7E', 20, 78);
  ctx.fillText('> STATUS: SYSTEM FEARS', 20, 96);
  // Waveform bar chart
  const bars = [14, 28, 18, 36, 22, 40, 26, 32, 16, 38, 24, 30];
  bars.forEach((bh, i) => {
    ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#a855f7';
    ctx.fillRect(22 + i * 18, 146 - bh, 12, bh);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _nullxHoloScreenTex = tex;
  return tex;
}

// === Cached procedural PBR textures for BLOODBYTE X — THE SUPREME WAR HACKER ===
let _bbCrackBumpTex: THREE.CanvasTexture | null = null;
let _bbChromeRoughTex: THREE.CanvasTexture | null = null;
let _bbVisorHudTex: THREE.CanvasTexture | null = null;
let _bbWarConsoleTex: THREE.CanvasTexture | null = null;

function getBloodbyteCrackBumpTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_bbCrackBumpTex) return _bbCrackBumpTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#404040';
  ctx.fillRect(0, 0, 256, 256);
  // Heavy riveted tactical armor plates
  ctx.strokeStyle = '#d0d0d0';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 236, 110);
  ctx.strokeRect(10, 134, 114, 112);
  ctx.strokeRect(132, 134, 114, 112);
  // Jagged diagonal battle-cracks / war seams
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(28, 28);
  ctx.lineTo(74, 52);
  ctx.lineTo(66, 82);
  ctx.lineTo(122, 104);
  ctx.moveTo(212, 34);
  ctx.lineTo(176, 68);
  ctx.lineTo(192, 100);
  ctx.moveTo(30, 152);
  ctx.lineTo(94, 210);
  ctx.moveTo(222, 158);
  ctx.lineTo(156, 224);
  ctx.stroke();
  // Corner hex bolts
  ctx.fillStyle = '#f0f0f0';
  for (const [bx, by] of [[24, 24], [232, 24], [24, 108], [232, 108], [24, 232], [232, 232]]) {
    ctx.beginPath();
    ctx.arc(bx, by, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  _bbCrackBumpTex = tex;
  return tex;
}

function getBloodbyteChromeRoughTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_bbChromeRoughTex) return _bbChromeRoughTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#282828';
  ctx.fillRect(0, 0, 256, 256);
  // Brushed gunmetal battle scratches
  for (let i = 0; i < 65; i++) {
    ctx.strokeStyle = i % 3 === 0 ? '#707070' : '#424242';
    ctx.lineWidth = i % 5 === 0 ? 2 : 1;
    const x = (i * 37) % 256;
    const y = (i * 53) % 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 28, y + (i % 2 === 0 ? 12 : -10));
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  _bbChromeRoughTex = tex;
  return tex;
}

function getBloodbyteVisorHudTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_bbVisorHudTex) return _bbVisorHudTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#070305';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 2;
  for (let y = 16; y < 128; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#f59e0b';
  ctx.strokeRect(18, 22, 220, 84);
  ctx.fillStyle = '#ef4444';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('WAR.OS // TARGET LOCK', 34, 48);
  ctx.fillStyle = '#fbbf24';
  ctx.font = '11px monospace';
  ctx.fillText('ARMOR: 100%  POWER: MAX', 34, 88);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _bbVisorHudTex = tex;
  return tex;
}

function getBloodbyteWarConsoleTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_bbWarConsoleTex) return _bbWarConsoleTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = 'rgba(20, 4, 8, 0.9)';
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 248, 152);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, 228, 30);
  ctx.fillStyle = '#ef4444';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('BLOODBYTE X // WAR', 36, 35);
  // Tactical radar reticle
  ctx.strokeStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(72, 102, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(72, 102, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(32, 102);
  ctx.lineTo(112, 102);
  ctx.moveTo(72, 62);
  ctx.lineTo(72, 142);
  ctx.stroke();
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('DOMINATION: ACTIVE', 122, 78);
  ctx.fillStyle = '#ef4444';
  ctx.fillText('STRIKE: ARMED', 122, 100);
  ctx.fillText('WINGS: ONLINE', 122, 122);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _bbWarConsoleTex = tex;
  return tex;
}

// === 👻 PHANTOM ELITE — THE SILENT OVERLORD Procedural PBR & Micro-HUD Textures ===
let _phantomArmorBumpTex: THREE.CanvasTexture | null = null;
let _phantomSilverRoughTex: THREE.CanvasTexture | null = null;
let _phantomHoloTex: THREE.CanvasTexture | null = null;
let _phantomMatrixTex: THREE.CanvasTexture | null = null;

function getPhantomArmorBumpTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_phantomArmorBumpTex) return _phantomArmorBumpTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#7c7c7c';
  ctx.fillRect(0, 0, 256, 256);
  // Refined stealth carbon micro-weave
  for (let y = 0; y < 256; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? '#848484' : '#737373';
    ctx.fillRect(0, y, 256, 2);
  }
  // Clean precision-machined architectural seams (minimal & refined)
  ctx.strokeStyle = '#2d2d2d';
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, 232, 232);
  ctx.beginPath();
  ctx.moveTo(12, 96);
  ctx.lineTo(84, 96);
  ctx.lineTo(116, 128);
  ctx.lineTo(244, 128);
  ctx.stroke();
  ctx.strokeStyle = '#c4c4c4';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(14, 98);
  ctx.lineTo(83, 98);
  ctx.lineTo(115, 130);
  ctx.lineTo(242, 130);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  _phantomArmorBumpTex = tex;
  return tex;
}

function getPhantomSilverRoughTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_phantomSilverRoughTex) return _phantomSilverRoughTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = y % 6 === 0 ? '#8e8e8e' : '#646464';
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  _phantomSilverRoughTex = tex;
  return tex;
}

function getPhantomHoloTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_phantomHoloTex) return _phantomHoloTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = 'rgba(10, 10, 18, 0.88)';
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = 'rgba(168, 85, 247, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(8, 8, 240, 144);
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(64, 80, 34, 0, Math.PI * 2);
  ctx.stroke();
  // Clean geometric Phantom chevron inside circle
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(48, 88);
  ctx.lineTo(64, 58);
  ctx.lineTo(80, 88);
  ctx.lineTo(64, 78);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('PHANTOM // V.9', 112, 54);
  ctx.fillStyle = '#c084fc';
  ctx.font = '11px monospace';
  ctx.fillText('STEALTH: SYNCED', 112, 82);
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('SIGNAL: SILENT', 112, 106);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _phantomHoloTex = tex;
  return tex;
}

function getPhantomMatrixTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (_phantomMatrixTex) return _phantomMatrixTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#0d0e14';
  ctx.fillRect(0, 0, 256, 256);
  // Crisp silver bevel framing
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.42)';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, 236, 236);
  // Subtle violet micro-circuit lines
  ctx.strokeStyle = 'rgba(168, 85, 247, 0.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 64);
  ctx.lineTo(76, 64);
  ctx.lineTo(106, 94);
  ctx.lineTo(256, 94);
  ctx.moveTo(0, 188);
  ctx.lineTo(148, 188);
  ctx.lineTo(176, 160);
  ctx.lineTo(256, 160);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  _phantomMatrixTex = tex;
  return tex;
}

// === 👤 PHANTOM HOODED WARRIOR — 1024px Procedural PBR Textures (Albedo SRGB + Sobel Normal/Rough/Metal Linear) ===
interface PhantomHoodPbrBundle {
  coatAlbedo: THREE.CanvasTexture;
  coatNormal: THREE.CanvasTexture;
  coatRough: THREE.CanvasTexture;
  cyberAlbedo: THREE.CanvasTexture;
  cyberNormal: THREE.CanvasTexture;
  cyberRough: THREE.CanvasTexture;
  cyberMetal: THREE.CanvasTexture;
  cyberEmissive: THREE.CanvasTexture;
  holoScreen: THREE.CanvasTexture;
  matteVioletWrap: THREE.CanvasTexture;
}

let _phantomHoodPbr: PhantomHoodPbrBundle | null = null;

function createSobelNormalFromHeight(heightCanvas: HTMLCanvasElement, strength = 2.8): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d');
  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d');
  if (srcCtx && outCtx) {
    const src = srcCtx.getImageData(0, 0, w, h).data;
    const dstImg = outCtx.createImageData(w, h);
    const dst = dstImg.data;
    const sampleH = (px: number, py: number) => {
      const cx = (px + w) % w;
      const cy = (py + h) % h;
      return src[(cy * w + cx) * 4] / 255;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const tl = sampleH(x - 1, y - 1);
        const t = sampleH(x, y - 1);
        const tr = sampleH(x + 1, y - 1);
        const l = sampleH(x - 1, y);
        const r = sampleH(x + 1, y);
        const bl = sampleH(x - 1, y + 1);
        const b = sampleH(x, y + 1);
        const br = sampleH(x + 1, y + 1);
        const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
        const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
        const nx = -dx;
        const ny = -dy;
        const nz = 1.0;
        const invLen = 1 / Math.hypot(nx, ny, nz);
        const idx = (y * w + x) * 4;
        dst[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
        dst[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
        dst[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
        dst[idx + 3] = 255;
      }
    }
    outCtx.putImageData(dstImg, 0, 0);
  }
  const tex = new THREE.CanvasTexture(outCanvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function getPhantomHoodPbr(): PhantomHoodPbrBundle | null {
  if (typeof document === 'undefined') return null;
  if (_phantomHoodPbr) return _phantomHoodPbr;

  const S = 1024;
  // 1. Matte-Black Tactical Trench Coat Fabric + Tailored Stitching + Leather Folds
  const coatColC = document.createElement('canvas');
  coatColC.width = S;
  coatColC.height = S;
  const coatColCtx = coatColC.getContext('2d')!;
  const coatHeightC = document.createElement('canvas');
  coatHeightC.width = S;
  coatHeightC.height = S;
  const coatHCtx = coatHeightC.getContext('2d')!;
  const coatRoughC = document.createElement('canvas');
  coatRoughC.width = S;
  coatRoughC.height = S;
  const coatRCtx = coatRoughC.getContext('2d')!;

  coatColCtx.fillStyle = '#14161e';
  coatColCtx.fillRect(0, 0, S, S);
  coatHCtx.fillStyle = '#808080';
  coatHCtx.fillRect(0, 0, S, S);
  coatRCtx.fillStyle = '#b8b8b8';
  coatRCtx.fillRect(0, 0, S, S);

  // Fine tactical twill weave & subtle leather creases
  for (let y = 0; y < S; y += 4) {
    const shade = (y / 4) % 2 === 0 ? '#181b24' : '#11131b';
    coatColCtx.fillStyle = shade;
    coatColCtx.fillRect(0, y, S, 2);
    coatHCtx.fillStyle = (y / 4) % 2 === 0 ? '#8c8c8c' : '#747474';
    coatHCtx.fillRect(0, y, S, 2);
  }
  for (let x = 0; x < S; x += 8) {
    coatColCtx.fillStyle = 'rgba(255,255,255,0.015)';
    coatColCtx.fillRect(x, 0, 2, S);
    coatHCtx.fillStyle = 'rgba(215,215,215,0.18)';
    coatHCtx.fillRect(x, 0, 2, S);
  }
  // Tailored seam stitching & leather fold creases
  coatColCtx.strokeStyle = '#0c0e14';
  coatColCtx.lineWidth = 6;
  coatColCtx.strokeRect(24, 24, S - 48, S - 48);
  coatHCtx.strokeStyle = '#383838';
  coatHCtx.lineWidth = 8;
  coatHCtx.strokeRect(24, 24, S - 48, S - 48);
  coatColCtx.setLineDash([12, 10]);
  coatColCtx.strokeStyle = '#2d3240';
  coatColCtx.lineWidth = 3;
  coatColCtx.strokeRect(42, 42, S - 84, S - 84);
  coatColCtx.setLineDash([]);
  coatRCtx.strokeStyle = '#7c7c7c';
  coatRCtx.lineWidth = 10;
  coatRCtx.strokeRect(24, 24, S - 48, S - 48);

  const coatAlbedo = new THREE.CanvasTexture(coatColC);
  coatAlbedo.colorSpace = THREE.SRGBColorSpace;
  coatAlbedo.wrapS = THREE.RepeatWrapping;
  coatAlbedo.wrapT = THREE.RepeatWrapping;
  coatAlbedo.repeat.set(2, 2);

  const coatNormal = createSobelNormalFromHeight(coatHeightC, 2.2);
  coatNormal.repeat.set(2, 2);

  const coatRough = new THREE.CanvasTexture(coatRoughC);
  coatRough.colorSpace = THREE.NoColorSpace;
  coatRough.wrapS = THREE.RepeatWrapping;
  coatRough.wrapT = THREE.RepeatWrapping;
  coatRough.repeat.set(2, 2);

  // 2. Chrome-Silver & Glowing Violet Cybernetic Mechanical Arm PBR Bundle
  const cyColC = document.createElement('canvas');
  cyColC.width = S;
  cyColC.height = S;
  const cyColCtx = cyColC.getContext('2d')!;
  const cyHeightC = document.createElement('canvas');
  cyHeightC.width = S;
  cyHeightC.height = S;
  const cyHCtx = cyHeightC.getContext('2d')!;
  const cyRoughC = document.createElement('canvas');
  cyRoughC.width = S;
  cyRoughC.height = S;
  const cyRCtx = cyRoughC.getContext('2d')!;
  const cyMetalC = document.createElement('canvas');
  cyMetalC.width = S;
  cyMetalC.height = S;
  const cyMCtx = cyMetalC.getContext('2d')!;
  const cyEmisC = document.createElement('canvas');
  cyEmisC.width = S;
  cyEmisC.height = S;
  const cyECtx = cyEmisC.getContext('2d')!;

  // Base dark graphite under-chassis + brushed chrome-silver outer armor plates
  cyColCtx.fillStyle = '#181a24';
  cyColCtx.fillRect(0, 0, S, S);
  cyHCtx.fillStyle = '#404040';
  cyHCtx.fillRect(0, 0, S, S);
  cyRCtx.fillStyle = '#707070';
  cyRCtx.fillRect(0, 0, S, S);
  cyMCtx.fillStyle = '#c8c8c8';
  cyMCtx.fillRect(0, 0, S, S);
  cyECtx.fillStyle = '#000000';
  cyECtx.fillRect(0, 0, S, S);

  // Brushed silver segmented plates
  for (let row = 0; row < 4; row++) {
    const py = 32 + row * 246;
    const g = cyColCtx.createLinearGradient(0, py, S, py + 190);
    g.addColorStop(0, '#c2cbda');
    g.addColorStop(0.5, '#f1f5f9');
    g.addColorStop(1, '#8c96ab');
    cyColCtx.fillStyle = g;
    cyColCtx.fillRect(48, py, S - 96, 186);

    cyHCtx.fillStyle = '#dadada';
    cyHCtx.fillRect(48, py, S - 96, 186);
    cyHCtx.strokeStyle = '#202020';
    cyHCtx.lineWidth = 10;
    cyHCtx.strokeRect(48, py, S - 96, 186);

    cyRCtx.fillStyle = '#2c2c2c';
    cyRCtx.fillRect(48, py, S - 96, 186);
    cyMCtx.fillStyle = '#f8f8f8';
    cyMCtx.fillRect(48, py, S - 96, 186);

    // Bright violet glowing internal energy veins between segmented plates
    cyColCtx.fillStyle = '#a855f7';
    cyColCtx.fillRect(0, py - 24, S, 16);
    cyECtx.fillStyle = '#c084fc';
    cyECtx.fillRect(0, py - 24, S, 16);
    cyECtx.fillStyle = '#f3e8ff';
    cyECtx.fillRect(0, py - 19, S, 6);
  }
  // Vertical cyber-circuit veins down the arm casing
  cyColCtx.strokeStyle = '#9333ea';
  cyColCtx.lineWidth = 12;
  cyECtx.strokeStyle = '#a855f7';
  cyECtx.lineWidth = 12;
  for (const vx of [190, 512, 834]) {
    cyColCtx.beginPath();
    cyColCtx.moveTo(vx, 0);
    cyColCtx.lineTo(vx + 48, 340);
    cyColCtx.lineTo(vx - 32, 680);
    cyColCtx.lineTo(vx + 20, S);
    cyColCtx.stroke();

    cyECtx.beginPath();
    cyECtx.moveTo(vx, 0);
    cyECtx.lineTo(vx + 48, 340);
    cyECtx.lineTo(vx - 32, 680);
    cyECtx.lineTo(vx + 20, S);
    cyECtx.stroke();
  }

  const cyberAlbedo = new THREE.CanvasTexture(cyColC);
  cyberAlbedo.colorSpace = THREE.SRGBColorSpace;
  cyberAlbedo.wrapS = THREE.RepeatWrapping;
  cyberAlbedo.wrapT = THREE.RepeatWrapping;

  const cyberNormal = createSobelNormalFromHeight(cyHeightC, 3.0);
  const cyberRough = new THREE.CanvasTexture(cyRoughC);
  cyberRough.colorSpace = THREE.NoColorSpace;
  const cyberMetal = new THREE.CanvasTexture(cyMetalC);
  cyberMetal.colorSpace = THREE.NoColorSpace;
  const cyberEmissive = new THREE.CanvasTexture(cyEmisC);
  cyberEmissive.colorSpace = THREE.SRGBColorSpace;

  // 3. Forearm Cyber Arm Holo Inspection Canvas
  const holoC = document.createElement('canvas');
  holoC.width = 512;
  holoC.height = 320;
  const hCtx = holoC.getContext('2d')!;
  hCtx.fillStyle = 'rgba(10, 6, 22, 0.88)';
  hCtx.fillRect(0, 0, 512, 320);
  hCtx.strokeStyle = '#a855f7';
  hCtx.lineWidth = 6;
  hCtx.strokeRect(10, 10, 492, 300);
  hCtx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
  hCtx.lineWidth = 3;
  hCtx.beginPath();
  hCtx.arc(118, 160, 68, 0, Math.PI * 2);
  hCtx.stroke();
  hCtx.strokeStyle = '#c084fc';
  hCtx.lineWidth = 4;
  hCtx.beginPath();
  hCtx.arc(118, 160, 42, 0.3, Math.PI * 1.65);
  hCtx.stroke();
  hCtx.fillStyle = '#e2e8f0';
  hCtx.font = 'bold 26px monospace';
  hCtx.fillText('CYBER-ARM // SYS', 216, 86);
  hCtx.fillStyle = '#c084fc';
  hCtx.font = '22px monospace';
  hCtx.fillText('OUTPUT: 98.6%', 216, 138);
  hCtx.fillText('SERVOS: LOCKED', 216, 178);
  hCtx.fillStyle = '#94a3b8';
  hCtx.fillText('LINK: PHANTOM-01', 216, 218);
  const holoScreen = new THREE.CanvasTexture(holoC);
  holoScreen.colorSpace = THREE.SRGBColorSpace;

  // 4. Matte Black Violet Weapon Wrap
  const wrapC = document.createElement('canvas');
  wrapC.width = 512;
  wrapC.height = 512;
  const wCtx = wrapC.getContext('2d')!;
  wCtx.fillStyle = '#111319';
  wCtx.fillRect(0, 0, 512, 512);
  wCtx.strokeStyle = '#242834';
  wCtx.lineWidth = 4;
  wCtx.strokeRect(20, 20, 472, 472);
  wCtx.strokeStyle = 'rgba(168, 85, 247, 0.85)';
  wCtx.lineWidth = 3;
  wCtx.beginPath();
  wCtx.moveTo(0, 128);
  wCtx.lineTo(160, 128);
  wCtx.lineTo(208, 176);
  wCtx.lineTo(512, 176);
  wCtx.moveTo(0, 360);
  wCtx.lineTo(310, 360);
  wCtx.lineTo(356, 312);
  wCtx.lineTo(512, 312);
  wCtx.stroke();
  const matteVioletWrap = new THREE.CanvasTexture(wrapC);
  matteVioletWrap.colorSpace = THREE.SRGBColorSpace;
  matteVioletWrap.wrapS = THREE.RepeatWrapping;
  matteVioletWrap.wrapT = THREE.RepeatWrapping;

  _phantomHoodPbr = {
    coatAlbedo,
    coatNormal,
    coatRough,
    cyberAlbedo,
    cyberNormal,
    cyberRough,
    cyberMetal,
    cyberEmissive,
    holoScreen,
    matteVioletWrap,
  };
  return _phantomHoodPbr;
}

interface BanZeroPbrSet {
  chromeBump: THREE.CanvasTexture;
  chromeRough: THREE.CanvasTexture;
  chestLogoTex: THREE.CanvasTexture;
  visorHudTex: THREE.CanvasTexture;
  orbitGlyphTex: THREE.CanvasTexture;
  armAlbedo: THREE.CanvasTexture;
  armEmissive: THREE.CanvasTexture;
  wristHoloTex: THREE.CanvasTexture;
  zeroMatrixWrap: THREE.CanvasTexture;
}
let _banZeroPbr: BanZeroPbrSet | null = null;

function getBanZeroPbr(): BanZeroPbrSet | null {
  if (typeof document === 'undefined') return null;
  if (_banZeroPbr) return _banZeroPbr;
  const S = 512;

  // 1. Luxury Black-Chrome Armor Bump & Roughness
  const chBumpC = document.createElement('canvas');
  chBumpC.width = S;
  chBumpC.height = S;
  const chBCtx = chBumpC.getContext('2d')!;
  chBCtx.fillStyle = '#787878';
  chBCtx.fillRect(0, 0, S, S);
  chBCtx.strokeStyle = '#383838';
  chBCtx.lineWidth = 6;
  for (let i = 32; i < S; i += 64) {
    chBCtx.strokeRect(14, i, S - 28, 44);
  }
  chBCtx.strokeStyle = '#b4b4b4';
  chBCtx.lineWidth = 3;
  chBCtx.beginPath();
  chBCtx.moveTo(0, 128);
  chBCtx.lineTo(160, 128);
  chBCtx.lineTo(208, 176);
  chBCtx.lineTo(S, 176);
  chBCtx.moveTo(0, 360);
  chBCtx.lineTo(310, 360);
  chBCtx.lineTo(356, 312);
  chBCtx.lineTo(S, 312);
  chBCtx.stroke();
  const chromeBump = new THREE.CanvasTexture(chBumpC);
  chromeBump.wrapS = THREE.RepeatWrapping;
  chromeBump.wrapT = THREE.RepeatWrapping;

  const chRoughC = document.createElement('canvas');
  chRoughC.width = S;
  chRoughC.height = S;
  const chRCtx = chRoughC.getContext('2d')!;
  chRCtx.fillStyle = '#242424';
  chRCtx.fillRect(0, 0, S, S);
  chRCtx.strokeStyle = '#606060';
  chRCtx.lineWidth = 5;
  for (let i = 32; i < S; i += 64) {
    chRCtx.strokeRect(14, i, S - 28, 44);
  }
  const chromeRough = new THREE.CanvasTexture(chRoughC);
  chromeRough.wrapS = THREE.RepeatWrapping;
  chromeRough.wrapT = THREE.RepeatWrapping;

  // 2. Glowing BAN ZERO Chest Plate Emblem
  const logoC = document.createElement('canvas');
  logoC.width = 512;
  logoC.height = 192;
  const lCtx = logoC.getContext('2d')!;
  lCtx.fillStyle = '#05050a';
  lCtx.fillRect(0, 0, 512, 192);
  lCtx.strokeStyle = '#dc2626';
  lCtx.lineWidth = 6;
  lCtx.strokeRect(10, 10, 492, 172);
  lCtx.strokeStyle = '#a855f7';
  lCtx.lineWidth = 2;
  lCtx.strokeRect(20, 20, 472, 152);
  lCtx.fillStyle = '#f8fafc';
  lCtx.font = '900 58px monospace';
  lCtx.textAlign = 'center';
  lCtx.fillText('BAN ZERO', 256, 102);
  lCtx.fillStyle = '#ef4444';
  lCtx.font = 'bold 24px monospace';
  lCtx.fillText('UNBANNED LEGEND // 000', 256, 146);
  const chestLogoTex = new THREE.CanvasTexture(logoC);
  chestLogoTex.colorSpace = THREE.SRGBColorSpace;

  // 3. Closed Digital Helmet Visor Display
  const visC = document.createElement('canvas');
  visC.width = 512;
  visC.height = 256;
  const vCtx = visC.getContext('2d')!;
  vCtx.fillStyle = '#050309';
  vCtx.fillRect(0, 0, 512, 256);
  vCtx.strokeStyle = 'rgba(220, 38, 38, 0.5)';
  vCtx.lineWidth = 2;
  for (let y = 12; y < 256; y += 16) {
    vCtx.beginPath();
    vCtx.moveTo(0, y);
    vCtx.lineTo(512, y);
    vCtx.stroke();
  }
  vCtx.fillStyle = 'rgba(168, 85, 247, 0.55)';
  vCtx.font = 'bold 20px monospace';
  vCtx.fillText('SYS // OVERRIDE', 22, 42);
  vCtx.fillStyle = 'rgba(239, 68, 68, 0.72)';
  vCtx.fillText('BAN: 000', 376, 42);
  vCtx.fillRect(34, 212, 444, 6);
  const visorHudTex = new THREE.CanvasTexture(visC);
  visorHudTex.colorSpace = THREE.SRGBColorSpace;

  // 4. Orbiting BAN / UNBANNED Holographic Banner Ring
  const orbC = document.createElement('canvas');
  orbC.width = 1024;
  orbC.height = 128;
  const oCtx = orbC.getContext('2d')!;
  oCtx.clearRect(0, 0, 1024, 128);
  oCtx.strokeStyle = 'rgba(239, 68, 68, 0.8)';
  oCtx.lineWidth = 3;
  oCtx.beginPath();
  oCtx.moveTo(0, 14);
  oCtx.lineTo(1024, 14);
  oCtx.moveTo(0, 114);
  oCtx.lineTo(1024, 114);
  oCtx.stroke();
  const labels = ['BAN', 'UNBANNED', 'BAN ZERO', 'UNBANNED'];
  oCtx.font = '900 44px monospace';
  oCtx.textAlign = 'center';
  for (let i = 0; i < labels.length; i++) {
    oCtx.fillStyle = i % 2 === 0 ? '#ef4444' : '#c084fc';
    oCtx.fillText(labels[i], 128 + i * 256, 80);
  }
  const orbitGlyphTex = new THREE.CanvasTexture(orbC);
  orbitGlyphTex.colorSpace = THREE.SRGBColorSpace;
  orbitGlyphTex.wrapS = THREE.RepeatWrapping;

  // 5. Purple Mechanical Right Cybernetic Arm
  const armC = document.createElement('canvas');
  armC.width = S;
  armC.height = S;
  const aCtx = armC.getContext('2d')!;
  aCtx.fillStyle = '#110b1c';
  aCtx.fillRect(0, 0, S, S);
  const armEmC = document.createElement('canvas');
  armEmC.width = S;
  armEmC.height = S;
  const aeCtx = armEmC.getContext('2d')!;
  aeCtx.fillStyle = '#000000';
  aeCtx.fillRect(0, 0, S, S);
  for (let r = 0; r < 4; r++) {
    const py = 24 + r * 124;
    aCtx.fillStyle = '#251a38';
    aCtx.fillRect(28, py, S - 56, 92);
    aCtx.fillStyle = '#a855f7';
    aCtx.fillRect(0, py - 14, S, 10);
    aeCtx.fillStyle = '#c084fc';
    aeCtx.fillRect(0, py - 14, S, 10);
  }
  aeCtx.strokeStyle = '#ef4444';
  aeCtx.lineWidth = 6;
  aeCtx.beginPath();
  aeCtx.moveTo(140, 0);
  aeCtx.lineTo(175, 220);
  aeCtx.lineTo(140, S);
  aeCtx.stroke();
  const armAlbedo = new THREE.CanvasTexture(armC);
  armAlbedo.colorSpace = THREE.SRGBColorSpace;
  const armEmissive = new THREE.CanvasTexture(armEmC);
  armEmissive.colorSpace = THREE.SRGBColorSpace;

  // 6. Wrist Holographic Appeal Console
  const wHolC = document.createElement('canvas');
  wHolC.width = 512;
  wHolC.height = 320;
  const whCtx = wHolC.getContext('2d')!;
  whCtx.fillStyle = 'rgba(12, 4, 20, 0.92)';
  whCtx.fillRect(0, 0, 512, 320);
  whCtx.strokeStyle = '#ef4444';
  whCtx.lineWidth = 6;
  whCtx.strokeRect(10, 10, 492, 300);
  whCtx.strokeStyle = '#a855f7';
  whCtx.lineWidth = 3;
  whCtx.strokeRect(22, 22, 468, 276);
  whCtx.fillStyle = '#ef4444';
  whCtx.font = 'bold 30px monospace';
  whCtx.fillText('BAN ZERO // CONSOLE', 38, 72);
  whCtx.fillStyle = '#c084fc';
  whCtx.font = 'bold 26px monospace';
  whCtx.fillText('STATUS: UNBANNED', 38, 134);
  whCtx.fillStyle = '#f8fafc';
  whCtx.font = '22px monospace';
  whCtx.fillText('APPEAL: OVERRIDE OK', 38, 184);
  whCtx.fillStyle = '#f87171';
  whCtx.fillText('KEY: 0xBAN_ZERO', 38, 232);
  const wristHoloTex = new THREE.CanvasTexture(wHolC);
  wristHoloTex.colorSpace = THREE.SRGBColorSpace;

  // 7. ZERO MATRIX Weapon Wrap
  const zmC = document.createElement('canvas');
  zmC.width = S;
  zmC.height = S;
  const zCtx = zmC.getContext('2d')!;
  zCtx.fillStyle = '#08090e';
  zCtx.fillRect(0, 0, S, S);
  zCtx.strokeStyle = '#dc2626';
  zCtx.lineWidth = 5;
  zCtx.beginPath();
  zCtx.moveTo(0, 120);
  zCtx.lineTo(180, 120);
  zCtx.lineTo(240, 180);
  zCtx.lineTo(S, 180);
  zCtx.stroke();
  zCtx.strokeStyle = '#a855f7';
  zCtx.lineWidth = 4;
  zCtx.beginPath();
  zCtx.moveTo(0, 360);
  zCtx.lineTo(270, 360);
  zCtx.lineTo(320, 300);
  zCtx.lineTo(S, 300);
  zCtx.stroke();
  zCtx.fillStyle = 'rgba(239,68,68,0.65)';
  zCtx.font = 'bold 34px monospace';
  zCtx.fillText('BAN ZERO // 000', 44, 260);
  const zeroMatrixWrap = new THREE.CanvasTexture(zmC);
  zeroMatrixWrap.colorSpace = THREE.SRGBColorSpace;
  zeroMatrixWrap.wrapS = THREE.RepeatWrapping;
  zeroMatrixWrap.wrapT = THREE.RepeatWrapping;

  _banZeroPbr = {
    chromeBump,
    chromeRough,
    chestLogoTex,
    visorHudTex,
    orbitGlyphTex,
    armAlbedo,
    armEmissive,
    wristHoloTex,
    zeroMatrixWrap,
  };
  return _banZeroPbr;
}

type HipHopVariantId = 'hiphop_god' | 'hiphop_ice' | 'hiphop_fire' | 'hiphop_toxic' | 'hiphop_chrome';

interface HipHopPbrSet {
  fabricNormal: THREE.CanvasTexture;
  leatherNormal: THREE.CanvasTexture;
  fabricRough: THREE.CanvasTexture;
  leatherRough: THREE.CanvasTexture;
  jacketByVariant: Record<HipHopVariantId, THREE.CanvasTexture>;
  capBadgeByVariant: Record<HipHopVariantId, THREE.CanvasTexture>;
  maskLogoByVariant: Record<HipHopVariantId, THREE.CanvasTexture>;
  sleeveLogoByVariant: Record<HipHopVariantId, THREE.CanvasTexture>;
  crownPatchByVariant: Record<HipHopVariantId, THREE.CanvasTexture>;
  weaponWrapTex: THREE.CanvasTexture;
  gliderDeckTex: THREE.CanvasTexture;
}
let _hipHopPbr: HipHopPbrSet | null = null;

function drawCrownPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
) {
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.48, cy + h * 0.42);
  ctx.lineTo(cx - w * 0.56, cy - h * 0.25);
  ctx.lineTo(cx - w * 0.22, cy + h * 0.05);
  ctx.lineTo(cx, cy - h * 0.48);
  ctx.lineTo(cx + w * 0.22, cy + h * 0.05);
  ctx.lineTo(cx + w * 0.56, cy - h * 0.25);
  ctx.lineTo(cx + w * 0.48, cy + h * 0.42);
  ctx.closePath();
}

function getHipHopPbr(): HipHopPbrSet | null {
  if (typeof document === 'undefined') return null;
  if (_hipHopPbr) return _hipHopPbr;
  const S = 512;
  const J = 1024;

  // 1. Technical streetwear twill normal & roughness maps (sharp woven texture + stitched panels)
  const normC = document.createElement('canvas');
  normC.width = S;
  normC.height = S;
  const nCtx = normC.getContext('2d')!;
  nCtx.fillStyle = '#8080ff';
  nCtx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 6) {
    nCtx.fillStyle = y % 12 === 0 ? '#9288ff' : '#7078ff';
    nCtx.fillRect(0, y, S, 2);
  }
  for (let x = 0; x < S; x += 6) {
    nCtx.fillStyle = x % 12 === 0 ? 'rgba(154,128,255,0.4)' : 'rgba(104,128,255,0.4)';
    nCtx.fillRect(x, 0, 2, S);
  }
  // Diagonal double-stitch cargo seams
  nCtx.strokeStyle = '#5252ff';
  nCtx.lineWidth = 3;
  nCtx.setLineDash([10, 6]);
  nCtx.strokeRect(18, 18, S - 36, S - 36);
  nCtx.beginPath();
  nCtx.moveTo(0, S / 2);
  nCtx.lineTo(S, S / 2);
  nCtx.stroke();
  nCtx.setLineDash([]);
  const fabricNormal = new THREE.CanvasTexture(normC);
  fabricNormal.wrapS = THREE.RepeatWrapping;
  fabricNormal.wrapT = THREE.RepeatWrapping;
  fabricNormal.anisotropy = 8;

  // Luxury Pebbled Leather Normal Map (for bomber jacket sleeves/body/sneakers)
  const lNormC = document.createElement('canvas');
  lNormC.width = S;
  lNormC.height = S;
  const lnCtx = lNormC.getContext('2d')!;
  lnCtx.fillStyle = '#8080ff';
  lnCtx.fillRect(0, 0, S, S);
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1900; i++) {
    const px = rand() * S;
    const py = rand() * S;
    const pr = 2 + rand() * 4.5;
    lnCtx.fillStyle = i % 2 === 0 ? 'rgba(160,152,255,0.42)' : 'rgba(98,108,240,0.42)';
    lnCtx.beginPath();
    lnCtx.arc(px, py, pr, 0, Math.PI * 2);
    lnCtx.fill();
  }
  // Quilted bomber seam lines
  lnCtx.strokeStyle = '#4848f0';
  lnCtx.lineWidth = 4;
  for (let i = 0; i < S; i += 128) {
    lnCtx.beginPath();
    lnCtx.moveTo(0, i);
    lnCtx.lineTo(S, i);
    lnCtx.stroke();
  }
  lnCtx.setLineDash([8, 6]);
  lnCtx.strokeStyle = '#b4b4ff';
  lnCtx.lineWidth = 2;
  for (let i = 10; i < S; i += 128) {
    lnCtx.beginPath();
    lnCtx.moveTo(0, i);
    lnCtx.lineTo(S, i);
    lnCtx.stroke();
  }
  lnCtx.setLineDash([]);
  const leatherNormal = new THREE.CanvasTexture(lNormC);
  leatherNormal.wrapS = THREE.RepeatWrapping;
  leatherNormal.wrapT = THREE.RepeatWrapping;
  leatherNormal.anisotropy = 8;

  const roughC = document.createElement('canvas');
  roughC.width = S;
  roughC.height = S;
  const rCtx = roughC.getContext('2d')!;
  rCtx.fillStyle = '#9c9c9c';
  rCtx.fillRect(0, 0, S, S);
  rCtx.strokeStyle = '#424242';
  rCtx.lineWidth = 5;
  for (let i = 48; i < S; i += 96) {
    rCtx.strokeRect(18, i, S - 36, 62);
  }
  const fabricRough = new THREE.CanvasTexture(roughC);
  fabricRough.wrapS = THREE.RepeatWrapping;
  fabricRough.wrapT = THREE.RepeatWrapping;
  fabricRough.anisotropy = 8;

  const lRoughC = document.createElement('canvas');
  lRoughC.width = S;
  lRoughC.height = S;
  const lrCtx = lRoughC.getContext('2d')!;
  lrCtx.fillStyle = '#444444';
  lrCtx.fillRect(0, 0, S, S);
  for (let i = 0; i < 650; i++) {
    const v = 42 + Math.floor(rand() * 58);
    lrCtx.fillStyle = `rgb(${v},${v},${v})`;
    lrCtx.fillRect(rand() * S, rand() * S, 8 + rand() * 14, 8 + rand() * 14);
  }
  const leatherRough = new THREE.CanvasTexture(lRoughC);
  leatherRough.wrapS = THREE.RepeatWrapping;
  leatherRough.wrapT = THREE.RepeatWrapping;
  leatherRough.anisotropy = 8;

  // 2. Per-style Luxury Streetwear Palette (Faithful to 5-Style Reference Artwork)
  const variantColors: Record<
    HipHopVariantId,
    { base: string; panel: string; sleeve: string; trim: string; glow: string; badge: string; crown: string }
  > = {
    hiphop_god: {
      base: '#08070d',
      panel: '#15101e',
      sleeve: '#181024',
      trim: '#facc15',
      glow: '#a855f7',
      badge: '#fde047',
      crown: '#facc15',
    },
    hiphop_ice: {
      base: '#060c16',
      panel: '#0f2238',
      sleeve: '#163556',
      trim: '#e0f2fe',
      glow: '#38bdf8',
      badge: '#bae6fd',
      crown: '#e2e8f0',
    },
    hiphop_fire: {
      base: '#0d0607',
      panel: '#240b0d',
      sleeve: '#3a0e10',
      trim: '#fb923c',
      glow: '#ef4444',
      badge: '#fef08a',
      crown: '#ef4444',
    },
    hiphop_toxic: {
      base: '#060c07',
      panel: '#0d2112',
      sleeve: '#123018',
      trim: '#84cc16',
      glow: '#22c55e',
      badge: '#bef264',
      crown: '#84cc16',
    },
    hiphop_chrome: {
      base: '#0c0e13',
      panel: '#2a303c',
      sleeve: '#525b6c',
      trim: '#f8fafc',
      glow: '#cbd5e1',
      badge: '#ffffff',
      crown: '#f1f5f9',
    },
  };

  const jacketByVariant = {} as Record<HipHopVariantId, THREE.CanvasTexture>;
  const capBadgeByVariant = {} as Record<HipHopVariantId, THREE.CanvasTexture>;
  const maskLogoByVariant = {} as Record<HipHopVariantId, THREE.CanvasTexture>;
  const sleeveLogoByVariant = {} as Record<HipHopVariantId, THREE.CanvasTexture>;
  const crownPatchByVariant = {} as Record<HipHopVariantId, THREE.CanvasTexture>;

  (Object.keys(variantColors) as HipHopVariantId[]).forEach((vid) => {
    const pal = variantColors[vid];

    // 1024px Jacket Back/Side Atlas (Leather Panels, Gold Stitching, Crown + YOS Embroidery)
    const jc = document.createElement('canvas');
    jc.width = J;
    jc.height = J;
    const jCtx = jc.getContext('2d')!;
    jCtx.fillStyle = pal.base;
    jCtx.fillRect(0, 0, J, J);

    // Subtle leather diagonal sheen blocks
    const grad = jCtx.createLinearGradient(0, 0, J, J);
    grad.addColorStop(0, pal.panel);
    grad.addColorStop(0.5, pal.base);
    grad.addColorStop(1, pal.panel);
    jCtx.fillStyle = grad;
    jCtx.fillRect(36, 40, J - 72, J - 80);

    // Ribbed stitching seams
    jCtx.strokeStyle = 'rgba(255,255,255,0.08)';
    jCtx.lineWidth = 3;
    for (let y = 140; y < J - 100; y += 110) {
      jCtx.beginPath();
      jCtx.moveTo(48, y);
      jCtx.lineTo(J - 48, y);
      jCtx.stroke();
    }

    // Metallic piping & glowing neon seam lines
    jCtx.strokeStyle = pal.glow;
    jCtx.lineWidth = 10;
    jCtx.strokeRect(48, 52, J - 96, J - 104);
    jCtx.strokeStyle = pal.trim;
    jCtx.lineWidth = 6;
    jCtx.beginPath();
    jCtx.moveTo(48, 430);
    jCtx.lineTo(J - 48, 430);
    jCtx.moveTo(48, 52);
    jCtx.lineTo(260, 430);
    jCtx.moveTo(J - 48, 52);
    jCtx.lineTo(J - 260, 430);
    jCtx.stroke();

    // Embroidered Royal Crown above YOS
    jCtx.fillStyle = pal.crown;
    jCtx.strokeStyle = pal.glow;
    jCtx.lineWidth = 5;
    drawCrownPath(jCtx, J / 2, 215, 220, 128);
    jCtx.fill();
    jCtx.stroke();

    // Bold Streetwear YOS Insignia
    jCtx.fillStyle = pal.badge;
    jCtx.font = '900 180px sans-serif';
    jCtx.textAlign = 'center';
    jCtx.textBaseline = 'middle';
    jCtx.fillText('YOS', J / 2, 345);

    jCtx.font = '800 38px sans-serif';
    jCtx.fillStyle = pal.trim;
    jCtx.fillText('THE LEGEND NEVER DIES', J / 2, 540);
    jCtx.font = '700 28px monospace';
    jCtx.fillStyle = pal.glow;
    jCtx.fillText('ULTRA MYTHIC · YOSBROS ROYALE', J / 2, 608);

    // Lower ribbed hem band
    jCtx.fillStyle = '#050508';
    jCtx.fillRect(0, J - 96, J, 96);
    jCtx.strokeStyle = pal.trim;
    jCtx.lineWidth = 4;
    for (let rx = 24; rx < J; rx += 32) {
      jCtx.beginPath();
      jCtx.moveTo(rx, J - 96);
      jCtx.lineTo(rx, J);
      jCtx.stroke();
    }

    const jTex = new THREE.CanvasTexture(jc);
    jTex.colorSpace = THREE.SRGBColorSpace;
    jTex.anisotropy = 8;
    jacketByVariant[vid] = jTex;

    // Snapback Cap Crown Badge Texture
    const capC = document.createElement('canvas');
    capC.width = 256;
    capC.height = 256;
    const cCtx = capC.getContext('2d')!;
    cCtx.fillStyle = vid === 'hiphop_fire' ? '#240709' : '#08080c';
    cCtx.fillRect(0, 0, 256, 256);
    cCtx.strokeStyle = pal.trim;
    cCtx.lineWidth = 10;
    cCtx.strokeRect(18, 18, 220, 220);
    cCtx.fillStyle = pal.badge;
    cCtx.font = '900 132px serif';
    cCtx.textAlign = 'center';
    cCtx.textBaseline = 'middle';
    cCtx.fillText('Y', 128, 134);
    const capTex = new THREE.CanvasTexture(capC);
    capTex.colorSpace = THREE.SRGBColorSpace;
    capTex.anisotropy = 8;
    capBadgeByVariant[vid] = capTex;

    // Exclusive Black Face Mask with YOS Emblem
    const mskC = document.createElement('canvas');
    mskC.width = 512;
    mskC.height = 256;
    const mCtx = mskC.getContext('2d')!;
    mCtx.fillStyle = '#07070c';
    mCtx.fillRect(0, 0, 512, 256);
    // Subtle stitch ribs
    mCtx.strokeStyle = 'rgba(255,255,255,0.06)';
    mCtx.lineWidth = 2;
    for (let my = 20; my < 240; my += 20) {
      mCtx.beginPath();
      mCtx.moveTo(0, my);
      mCtx.lineTo(512, my);
      mCtx.stroke();
    }
    mCtx.strokeStyle = pal.trim;
    mCtx.lineWidth = 8;
    mCtx.strokeRect(12, 12, 488, 232);
    mCtx.fillStyle = '#ffffff';
    mCtx.font = '900 112px sans-serif';
    mCtx.textAlign = 'center';
    mCtx.textBaseline = 'middle';
    mCtx.fillText('YOS', 256, 130);
    const mTex = new THREE.CanvasTexture(mskC);
    mTex.colorSpace = THREE.SRGBColorSpace;
    mTex.anisotropy = 8;
    maskLogoByVariant[vid] = mTex;

    // Sleeve Crown + YOS Embroidered Patch
    const slvC = document.createElement('canvas');
    slvC.width = 256;
    slvC.height = 256;
    const sCtx = slvC.getContext('2d')!;
    sCtx.fillStyle = pal.sleeve;
    sCtx.fillRect(0, 0, 256, 256);
    sCtx.strokeStyle = pal.trim;
    sCtx.lineWidth = 10;
    sCtx.strokeRect(10, 10, 236, 236);
    sCtx.fillStyle = pal.crown;
    drawCrownPath(sCtx, 128, 76, 120, 66);
    sCtx.fill();
    sCtx.fillStyle = pal.badge;
    sCtx.font = '900 84px sans-serif';
    sCtx.textAlign = 'center';
    sCtx.textBaseline = 'middle';
    sCtx.fillText('YOS', 128, 174);
    const sTex = new THREE.CanvasTexture(slvC);
    sTex.colorSpace = THREE.SRGBColorSpace;
    sTex.anisotropy = 8;
    sleeveLogoByVariant[vid] = sTex;

    // Embroidered Crown Patch (for cargo pants thigh & backpack)
    const crC = document.createElement('canvas');
    crC.width = 256;
    crC.height = 256;
    const crCtx = crC.getContext('2d')!;
    crCtx.fillStyle = '#09090f';
    crCtx.fillRect(0, 0, 256, 256);
    crCtx.strokeStyle = pal.glow;
    crCtx.lineWidth = 8;
    crCtx.strokeRect(14, 14, 228, 228);
    crCtx.fillStyle = pal.crown;
    drawCrownPath(crCtx, 128, 128, 152, 112);
    crCtx.fill();
    const crTex = new THREE.CanvasTexture(crC);
    crTex.colorSpace = THREE.SRGBColorSpace;
    crTex.anisotropy = 8;
    crownPatchByVariant[vid] = crTex;
  });

  // 6. Weapon Wrap — YOS GOLD WRAP
  const wpC = document.createElement('canvas');
  wpC.width = 512;
  wpC.height = 512;
  const wCtx = wpC.getContext('2d')!;
  wCtx.fillStyle = '#0a0910';
  wCtx.fillRect(0, 0, 512, 512);
  wCtx.strokeStyle = '#facc15';
  wCtx.lineWidth = 12;
  for (let i = -256; i < 768; i += 64) {
    wCtx.beginPath();
    wCtx.moveTo(i, 0);
    wCtx.lineTo(i + 256, 512);
    wCtx.stroke();
  }
  wCtx.fillStyle = 'rgba(12,9,22,0.88)';
  wCtx.fillRect(88, 160, 336, 192);
  wCtx.strokeStyle = '#a855f7';
  wCtx.lineWidth = 6;
  wCtx.strokeRect(96, 168, 320, 176);
  wCtx.fillStyle = '#facc15';
  drawCrownPath(wCtx, 256, 206, 94, 48);
  wCtx.fill();
  wCtx.fillStyle = '#fde047';
  wCtx.font = '900 84px serif';
  wCtx.textAlign = 'center';
  wCtx.fillText('YOS', 256, 306);
  const weaponWrapTex = new THREE.CanvasTexture(wpC);
  weaponWrapTex.colorSpace = THREE.SRGBColorSpace;
  weaponWrapTex.wrapS = THREE.RepeatWrapping;
  weaponWrapTex.wrapT = THREE.RepeatWrapping;
  weaponWrapTex.anisotropy = 8;

  // 7. Glider — HIP HOP BOARD Deck
  const glC = document.createElement('canvas');
  glC.width = 1024;
  glC.height = 512;
  const gCtx = glC.getContext('2d')!;
  gCtx.fillStyle = '#090910';
  gCtx.fillRect(0, 0, 1024, 512);
  gCtx.strokeStyle = '#facc15';
  gCtx.lineWidth = 16;
  gCtx.strokeRect(20, 20, 984, 472);
  gCtx.strokeStyle = '#a855f7';
  gCtx.lineWidth = 6;
  gCtx.strokeRect(42, 42, 940, 428);
  for (let b = 0; b < 22; b++) {
    const bh = 42 + ((b * 47) % 150);
    gCtx.fillStyle = b % 2 === 0 ? '#a855f7' : '#facc15';
    gCtx.fillRect(68 + b * 41, 444 - bh, 26, bh);
  }
  gCtx.fillStyle = '#facc15';
  drawCrownPath(gCtx, 512, 128, 170, 90);
  gCtx.fill();
  gCtx.fillStyle = '#fde047';
  gCtx.font = '900 132px serif';
  gCtx.textAlign = 'center';
  gCtx.fillText('YOS LEGEND', 512, 268);
  const gliderDeckTex = new THREE.CanvasTexture(glC);
  gliderDeckTex.colorSpace = THREE.SRGBColorSpace;
  gliderDeckTex.anisotropy = 8;

  _hipHopPbr = {
    fabricNormal,
    leatherNormal,
    fabricRough,
    leatherRough,
    jacketByVariant,
    capBadgeByVariant,
    maskLogoByVariant,
    sleeveLogoByVariant,
    crownPatchByVariant,
    weaponWrapTex,
    gliderDeckTex,
  };
  return _hipHopPbr;
}

interface CharacterBlueprint {
  skin: string;
  hair: string;
  iris: string;
  jacket: string;
  pants: string;
  vest: string;
  gear: string;
  accent: string;
  helmetColor: string;
  headgear: 'helmet' | 'cap' | 'hood' | 'crown' | 'tiara' | 'cyber_helm' | 'frost_crown' | 'mythic_shards' | 'void_helm' | 'dragon_helm' | 'chrono_helm' | 'nullx_helm' | 'bloodbyte_helm' | 'phantom_helm' | 'phantom_hood' | 'banzero_helm';
  shoulderStyle: 'standard' | 'heavy' | 'winged' | 'blades' | 'ice_spikes' | 'exo' | 'royal' | 'cyber' | 'void_asymmetric' | 'dragon_king' | 'chrono_emperor' | 'nullx_supreme' | 'bloodbyte_supreme' | 'phantom_tactical' | 'phantom_hood_coat' | 'banzero_supreme';
  maskDefault: MaskStyleId;
  hairDefault: HairStyleId;
  capeColor: string | null;
  hasTwinScarf?: boolean;
  hasChestCore?: boolean;
  hasOrbitHalo?: boolean;
  hasGlowingTrim?: boolean;
  defaultExpression: FacialExpression;
  jacketMetal?: number;
  jacketRough?: number;
}

function getCharacterBlueprint(
  skinId: string,
  fallbackPrimary: string,
  fallbackAccent: string,
  custom?: CharacterCustomization,
): CharacterBlueprint {
  const vaultDef = VAULT_50_MAP[skinId];
  if (vaultDef) {
    const headgearMap: Record<typeof vaultDef.headgear, CharacterBlueprint['headgear']> = {
      none: 'helmet',
      crown: 'crown',
      helmet: 'helmet',
      visor: 'cyber_helm',
      hood: 'hood',
      horns: 'dragon_helm',
    };
    const shoulderMap: Record<typeof vaultDef.shoulderStyle, CharacterBlueprint['shoulderStyle']> = {
      tactical: 'standard',
      heavy: 'heavy',
      royal: 'royal',
      blade: 'blades',
      ice_spikes: 'ice_spikes',
    };
    return {
      skin: vaultDef.skinTone,
      hair: vaultDef.hair,
      iris: vaultDef.iris,
      jacket: vaultDef.primary,
      pants: vaultDef.primary,
      vest: vaultDef.secondary,
      gear: vaultDef.secondary,
      accent: vaultDef.accent,
      helmetColor: vaultDef.helmetColor,
      headgear: headgearMap[vaultDef.headgear],
      shoulderStyle: shoulderMap[vaultDef.shoulderStyle],
      maskDefault: vaultDef.maskDefault,
      hairDefault: vaultDef.hairDefault,
      capeColor: vaultDef.backAddon === 'cape_royal' ? vaultDef.capeColor : null,
      hasChestCore: vaultDef.hasChestCore,
      hasOrbitHalo: vaultDef.backAddon === 'halo_rings',
      hasGlowingTrim: true,
      defaultExpression: vaultDef.defaultExpression,
      jacketMetal: vaultDef.metalness,
      jacketRough: vaultDef.roughness,
    };
  }
  switch (skinId) {
    case 'skin_nova_vibe':
      return {
        skin: '#d9a487',
        hair: '#2b1d17',
        iris: '#3b82f6',
        jacket: '#3a3f47',
        pants: '#252930',
        vest: '#1f2329',
        gear: '#181a1f',
        accent: '#ec4899',
        helmetColor: '#252930',
        headgear: 'cap',
        shoulderStyle: 'standard',
        maskDefault: 'none',
        hairDefault: 'ponytail',
        capeColor: null,
        hasGlowingTrim: true,
        defaultExpression: 'happy',
      };
    case 'skin_nox_core':
      return {
        skin: '#c98e6e',
        hair: '#1c1816',
        iris: '#22d3ee',
        jacket: '#1f2d42',
        pants: '#17202c',
        vest: '#111827',
        gear: '#0f172a',
        accent: '#22d3ee',
        helmetColor: '#1e293b',
        headgear: 'cyber_helm',
        shoulderStyle: 'cyber',
        maskDefault: 'cyber',
        hairDefault: 'short',
        capeColor: null,
        hasChestCore: true,
        hasGlowingTrim: true,
        defaultExpression: 'focused',
        jacketMetal: 0.45,
        jacketRough: 0.42,
      };
    case 'skin_solar_valkyrie':
      return {
        skin: '#e0b394',
        hair: '#6b4226',
        iris: '#d97706',
        jacket: '#8b6f3f',
        pants: '#4a3d2d',
        vest: '#3b3022',
        gear: '#292117',
        accent: '#facc15',
        helmetColor: '#a16207',
        headgear: 'tiara',
        shoulderStyle: 'winged',
        maskDefault: 'none',
        hairDefault: 'long',
        capeColor: '#b45309',
        hasChestCore: true,
        hasGlowingTrim: true,
        defaultExpression: 'focused',
        jacketMetal: 0.55,
        jacketRough: 0.36,
      };
    case 'skin_phantom_echo':
      return {
        skin: '#bd8566',
        hair: '#141418',
        iris: '#a855f7',
        jacket: '#1b1f29',
        pants: '#11131a',
        vest: '#0f1117',
        gear: '#090a0f',
        accent: '#a855f7',
        helmetColor: '#181a24',
        headgear: 'hood',
        shoulderStyle: 'blades',
        maskDefault: 'tactical',
        hairDefault: 'hood',
        capeColor: null,
        hasTwinScarf: true,
        hasGlowingTrim: true,
        defaultExpression: 'focused',
      };
    case 'skin_skeleton_god': {
      const variant = custom?.skinStyleVariant ?? 'dark_legend';
      if (variant === 'purple_god') {
        return {
          skin: '#fefce8',
          hair: '#1e1036',
          iris: '#facc15',
          jacket: '#2a084e',
          pants: '#1c0538',
          vest: '#3b0764',
          gear: '#18052e',
          accent: '#facc15',
          helmetColor: '#260646',
          headgear: 'crown',
          shoulderStyle: 'royal',
          maskDefault: 'ghost',
          hairDefault: 'short',
          capeColor: '#240542',
          hasChestCore: true,
          hasGlowingTrim: true,
          defaultExpression: 'focused',
          jacketMetal: 0.88,
          jacketRough: 0.22,
        };
      }
      if (variant === 'shadow_mythic') {
        return {
          skin: '#e2e8f0',
          hair: '#020617',
          iris: '#22d3ee',
          jacket: '#070a12',
          pants: '#05080f',
          vest: '#0d1322',
          gear: '#03050a',
          accent: '#22d3ee',
          helmetColor: '#060911',
          headgear: 'crown',
          shoulderStyle: 'royal',
          maskDefault: 'ghost',
          hairDefault: 'short',
          capeColor: '#05070e',
          hasChestCore: true,
          hasGlowingTrim: true,
          defaultExpression: 'focused',
          jacketMetal: 0.9,
          jacketRough: 0.2,
        };
      }
      return {
        skin: '#f4f6fb',
        hair: '#0a0c12',
        iris: '#d8b4fe',
        jacket: '#141720',
        pants: '#0f1219',
        vest: '#181c26',
        gear: '#0b0d14',
        accent: '#c084fc',
        helmetColor: '#12151d',
        headgear: 'crown',
        shoulderStyle: 'royal',
        maskDefault: 'ghost',
        hairDefault: 'short',
        capeColor: '#12141c',
        hasChestCore: true,
        hasGlowingTrim: true,
        defaultExpression: 'focused',
        jacketMetal: 0.84,
        jacketRough: 0.24,
      };
    }
    case 'skin_aqua_drift':
      return {
        skin: '#d5a081',
        hair: '#3d2b1f',
        iris: '#0ea5e9',
        jacket: '#1e4b6e',
        pants: '#17293a',
        vest: '#0f2030',
        gear: '#101820',
        accent: '#38bdf8',
        helmetColor: '#153e5c',
        headgear: 'cap',
        shoulderStyle: 'standard',
        maskDefault: 'none',
        hairDefault: 'short',
        capeColor: null,
        hasGlowingTrim: true,
        defaultExpression: 'happy',
      };
    case 'skin_titan_forge':
      return {
        skin: '#8c5a42',
        hair: '#181412',
        iris: '#f97316',
        jacket: '#3d3430',
        pants: '#26201d',
        vest: '#2b2420',
        gear: '#161210',
        accent: '#f97316',
        helmetColor: '#3b332f',
        headgear: 'helmet',
        shoulderStyle: 'heavy',
        maskDefault: 'tactical',
        hairDefault: 'short',
        capeColor: null,
        hasChestCore: true,
        defaultExpression: 'angry',
        jacketMetal: 0.62,
        jacketRough: 0.44,
      };
    case 'skin_royal_star':
      return {
        skin: '#cfa080',
        hair: '#221c18',
        iris: '#eab308',
        jacket: '#2e1065',
        pants: '#1e1b4b',
        vest: '#1e1b4b',
        gear: '#0f172a',
        accent: '#facc15',
        helmetColor: '#facc15',
        headgear: 'crown',
        shoulderStyle: 'royal',
        maskDefault: 'none',
        hairDefault: 'short',
        capeColor: '#4c1d95',
        hasChestCore: true,
        hasGlowingTrim: true,
        defaultExpression: 'happy',
        jacketMetal: 0.42,
        jacketRough: 0.46,
      };
    case 'skin_nova_commander':
      return {
        skin: '#d49d7e',
        hair: '#1e1b26',
        iris: '#22d3ee',
        jacket: '#1e3a5f',
        pants: '#132238',
        vest: '#0f172a',
        gear: '#0a0f1c',
        accent: '#22d3ee',
        helmetColor: '#162c49',
        headgear: 'cyber_helm',
        shoulderStyle: 'winged',
        maskDefault: 'cyber',
        hairDefault: 'short',
        capeColor: '#0c4a6e',
        hasChestCore: true,
        hasGlowingTrim: true,
        defaultExpression: 'focused',
        jacketMetal: 0.56,
        jacketRough: 0.34,
      };
    case 'skin_storm_explorer':
      return {
        skin: '#cfa080',
        hair: '#3a291f',
        iris: '#38bdf8',
        jacket: '#3730a3',
        pants: '#1f2937',
        vest: '#1e1b4b',
        gear: '#111827',
        accent: '#38bdf8',
        helmetColor: '#312e81',
        headgear: 'hood',
        shoulderStyle: 'exo',
        maskDefault: 'tactical',
        hairDefault: 'hood',
        capeColor: '#1e1b4b',
        hasTwinScarf: true,
        hasGlowingTrim: true,
        defaultExpression: 'focused',
      };
    case 'skin_frost_guardian':
      return {
        skin: '#e2c5b5',
        hair: '#e2e8f0',
        iris: '#38bdf8',
        jacket: '#cbd5e1',
        pants: '#334155',
        vest: '#475569',
        gear: '#1e293b',
        accent: '#7dd3fc',
        helmetColor: '#94a3b8',
        headgear: 'frost_crown',
        shoulderStyle: 'ice_spikes',
        maskDefault: 'none',
        hairDefault: 'long',
        capeColor: '#e2e8f0',
        hasChestCore: true,
        hasOrbitHalo: true,
        hasGlowingTrim: true,
        defaultExpression: 'focused',
        jacketMetal: 0.38,
        jacketRough: 0.32,
      };
    case 'skin_future_engineer':
      return {
        skin: '#b88364',
        hair: '#1c1816',
        iris: '#facc15',
        jacket: '#b45309',
        pants: '#27272a',
        vest: '#3f3f46',
        gear: '#18181b',
        accent: '#fde047',
        helmetColor: '#78350f',
        headgear: 'helmet',
        shoulderStyle: 'exo',
        maskDefault: 'none',
        hairDefault: 'mohawk',
        capeColor: null,
        hasGlowingTrim: true,
        defaultExpression: 'happy',
        jacketMetal: 0.44,
        jacketRough: 0.5,
      };
    case 'skin_shadow_warrior':
      return {
        skin: '#c48e70',
        hair: '#09090b',
        iris: '#c084fc',
        jacket: '#18181b',
        pants: '#09090b',
        vest: '#27272a',
        gear: '#09090b',
        accent: '#a855f7',
        helmetColor: '#18181b',
        headgear: 'hood',
        shoulderStyle: 'blades',
        maskDefault: 'ghost',
        hairDefault: 'hood',
        capeColor: '#09090b',
        hasTwinScarf: true,
        hasGlowingTrim: true,
        defaultExpression: 'angry',
        jacketMetal: 0.32,
        jacketRough: 0.62,
      };
    case 'skin_elite_sniper':
      return {
        skin: '#cfa080',
        hair: '#2b241d',
        iris: '#84cc16',
        jacket: '#365314',
        pants: '#1a2e05',
        vest: '#2e3a24',
        gear: '#141a10',
        accent: '#a3e635',
        helmetColor: '#293b16',
        headgear: 'hood',
        shoulderStyle: 'standard',
        maskDefault: 'tactical',
        hairDefault: 'hood',
        capeColor: '#3f6212',
        defaultExpression: 'focused',
      };
    case 'skin_cyber_phantom':
      return {
        skin: '#d9b19a',
        hair: '#0ea5e9',
        iris: '#f43f5e',
        jacket: '#0f172a',
        pants: '#020617',
        vest: '#1e293b',
        gear: '#090d16',
        accent: '#f43f5e',
        helmetColor: '#0f172a',
        headgear: 'cyber_helm',
        shoulderStyle: 'cyber',
        maskDefault: 'cyber',
        hairDefault: 'mohawk',
        capeColor: null,
        hasTwinScarf: true,
        hasChestCore: true,
        hasOrbitHalo: true,
        hasGlowingTrim: true,
        defaultExpression: 'angry',
        jacketMetal: 0.62,
        jacketRough: 0.28,
      };
    case 'skin_royal_legend':
      return {
        skin: '#d4a383',
        hair: '#1c1917',
        iris: '#facc15',
        jacket: '#7f1d1d',
        pants: '#1f2937',
        vest: '#450a0a',
        gear: '#111827',
        accent: '#facc15',
        helmetColor: '#eab308',
        headgear: 'crown',
        shoulderStyle: 'royal',
        maskDefault: 'none',
        hairDefault: 'long',
        capeColor: '#991b1b',
        hasChestCore: true,
        hasOrbitHalo: true,
        hasGlowingTrim: true,
        defaultExpression: 'focused',
        jacketMetal: 0.58,
        jacketRough: 0.36,
      };
    case 'skin_reality_mythic':
      return {
        skin: '#e5d4c5',
        hair: '#38bdf8',
        iris: '#f59e0b',
        jacket: '#2e1065',
        pants: '#0f172a',
        vest: '#1e1b4b',
        gear: '#020617',
        accent: '#f59e0b',
        helmetColor: '#4c1d95',
        headgear: 'mythic_shards',
        shoulderStyle: 'winged',
        maskDefault: 'cyber',
        hairDefault: 'long',
        capeColor: '#3b0764',
        hasTwinScarf: true,
        hasChestCore: true,
        hasOrbitHalo: true,
        hasGlowingTrim: true,
        defaultExpression: 'focused',
        jacketMetal: 0.68,
        jacketRough: 0.24,
      };
    case 'skin_omega_void': {
      const v = custom?.skinStyleVariant ?? 'void_emperor';
      if (v === 'celestial_overlord') {
        return {
          skin: '#e2e8f0',
          hair: '#00f0ff',
          iris: '#ffffff',
          jacket: '#0b111e',
          pants: '#070a12',
          vest: '#101827',
          gear: '#05070c',
          accent: '#00f0ff',
          helmetColor: '#0e1626',
          headgear: 'void_helm',
          shoulderStyle: 'void_asymmetric',
          maskDefault: 'cyber',
          hairDefault: 'short',
          capeColor: null,
          hasChestCore: true,
          hasOrbitHalo: true,
          hasGlowingTrim: true,
          defaultExpression: 'focused',
          jacketMetal: 0.94,
          jacketRough: 0.12,
        };
      }
      if (v === 'chaos_destroyer') {
        return {
          skin: '#1a0508',
          hair: '#ff1744',
          iris: '#ff2a4b',
          jacket: '#0d0406',
          pants: '#070203',
          vest: '#150608',
          gear: '#040102',
          accent: '#ff2a4b',
          helmetColor: '#120406',
          headgear: 'void_helm',
          shoulderStyle: 'void_asymmetric',
          maskDefault: 'cyber',
          hairDefault: 'short',
          capeColor: '#ff1744',
          hasChestCore: true,
          hasOrbitHalo: false,
          hasGlowingTrim: true,
          defaultExpression: 'angry',
          jacketMetal: 0.92,
          jacketRough: 0.16,
        };
      }
      // Default: void_emperor
      return {
        skin: '#090a0f',
        hair: '#ffd700',
        iris: '#00f0ff',
        jacket: '#06070a',
        pants: '#040406',
        vest: '#0d0e14',
        gear: '#030305',
        accent: '#ffd700',
        helmetColor: '#0a0b10',
        headgear: 'void_helm',
        shoulderStyle: 'void_asymmetric',
        maskDefault: 'cyber',
        hairDefault: 'short',
        capeColor: '#ffd700',
        hasChestCore: true,
        hasOrbitHalo: true,
        hasGlowingTrim: true,
        defaultExpression: 'focused',
        jacketMetal: 0.98,
        jacketRough: 0.1,
      };
    }
    case 'skin_infernus_dragon': {
      const dv = custom?.skinStyleVariant ?? 'infernus_fire';
      if (dv === 'frozen_dragon') {
        return {
          skin: '#b8cde0',
          hair: '#38bdf8',
          iris: '#38bdf8',
          jacket: '#94a3b8',
          pants: '#1e293b',
          vest: '#334155',
          gear: '#0f172a',
          accent: '#38bdf8',
          helmetColor: '#cbd5e1',
          headgear: 'dragon_helm',
          shoulderStyle: 'dragon_king',
          maskDefault: 'cyber',
          hairDefault: 'short',
          capeColor: '#0f172a',
          hasChestCore: true,
          hasGlowingTrim: true,
          defaultExpression: 'focused',
          jacketMetal: 0.9,
          jacketRough: 0.16,
        };
      }
      if (dv === 'golden_emperor') {
        return {
          skin: '#241a08',
          hair: '#ffffff',
          iris: '#ffffff',
          jacket: '#d4af37',
          pants: '#1c1506',
          vest: '#2e220a',
          gear: '#140e04',
          accent: '#fde047',
          helmetColor: '#eab308',
          headgear: 'dragon_helm',
          shoulderStyle: 'dragon_king',
          maskDefault: 'cyber',
          hairDefault: 'short',
          capeColor: '#140e04',
          hasChestCore: true,
          hasGlowingTrim: true,
          defaultExpression: 'angry',
          jacketMetal: 0.96,
          jacketRough: 0.14,
        };
      }
      // Default: infernus_fire
      return {
        skin: '#16090a',
        hair: '#ef4444',
        iris: '#ff1e1e',
        jacket: '#120809',
        pants: '#0b0506',
        vest: '#1e0b0c',
        gear: '#080304',
        accent: '#f59e0b',
        helmetColor: '#150809',
        headgear: 'dragon_helm',
        shoulderStyle: 'dragon_king',
        maskDefault: 'cyber',
        hairDefault: 'short',
        capeColor: '#090405',
        hasChestCore: true,
        hasGlowingTrim: true,
        defaultExpression: 'angry',
        jacketMetal: 0.92,
        jacketRough: 0.18,
      };
    }
    case 'skin_bloodbyte_x': {
      const bv = custom?.skinStyleVariant ?? 'bloodbyte_war';
      if (bv === 'bloodbyte_phantom') {
        return {
          skin: '#121218',
          hair: '#a855f7',
          iris: '#c084fc',
          jacket: '#64748b',
          pants: '#0b0c14',
          vest: '#1e1b2e',
          gear: '#090910',
          accent: '#a855f7',
          helmetColor: '#7c8799',
          headgear: 'bloodbyte_helm',
          shoulderStyle: 'bloodbyte_supreme',
          maskDefault: 'cyber',
          hairDefault: 'short',
          capeColor: '#581c87',
          hasChestCore: true,
          hasGlowingTrim: true,
          defaultExpression: 'angry',
          jacketMetal: 0.96,
          jacketRough: 0.16,
        };
      }
      if (bv === 'bloodbyte_apocalypse') {
        return {
          skin: '#0e0808',
          hair: '#f59e0b',
          iris: '#ef4444',
          jacket: '#0d0907',
          pants: '#080605',
          vest: '#291b06',
          gear: '#0a0705',
          accent: '#f59e0b',
          helmetColor: '#120d08',
          headgear: 'bloodbyte_helm',
          shoulderStyle: 'bloodbyte_supreme',
          maskDefault: 'cyber',
          hairDefault: 'short',
          capeColor: '#b45309',
          hasChestCore: true,
          hasGlowingTrim: true,
          defaultExpression: 'angry',
          jacketMetal: 0.98,
          jacketRough: 0.11,
        };
      }
      // Default: bloodbyte_war (Heavy Black Chrome + Blazing Crimson Energy)
      return {
        skin: '#0a0607',
        hair: '#dc2626',
        iris: '#ef4444',
        jacket: '#0b0608',
        pants: '#070406',
        vest: '#24080d',
        gear: '#080406',
        accent: '#dc2626',
        helmetColor: '#0e0709',
        headgear: 'bloodbyte_helm',
        shoulderStyle: 'bloodbyte_supreme',
        maskDefault: 'cyber',
        hairDefault: 'short',
        capeColor: '#7f1d1d',
        hasChestCore: true,
        hasGlowingTrim: true,
        defaultExpression: 'angry',
        jacketMetal: 0.96,
        jacketRough: 0.14,
      };
    }
    case 'skin_phantom_elite': {
      const pv = custom?.skinStyleVariant ?? 'phantom_elite';
      if (pv === 'phantom_shadow') {
        return {
          skin: '#090a0f',
          hair: '#e2e8f0',
          iris: '#f8fafc',
          jacket: '#08090e',
          pants: '#06070b',
          vest: '#10111a',
          gear: '#05060a',
          accent: '#7e22ce',
          helmetColor: '#090a10',
          headgear: 'phantom_helm',
          shoulderStyle: 'phantom_tactical',
          maskDefault: 'cyber',
          hairDefault: 'short',
          capeColor: null,
          hasChestCore: false,
          hasGlowingTrim: false,
          defaultExpression: 'focused',
          jacketMetal: 0.36,
          jacketRough: 0.58,
        };
      }
      if (pv === 'phantom_royal') {
        return {
          skin: '#0c0d13',
          hair: '#eab308',
          iris: '#c084fc',
          jacket: '#0e1017',
          pants: '#090a0f',
          vest: '#161822',
          gear: '#08090d',
          accent: '#eab308',
          helmetColor: '#10121b',
          headgear: 'phantom_helm',
          shoulderStyle: 'phantom_tactical',
          maskDefault: 'cyber',
          hairDefault: 'short',
          capeColor: null,
          hasChestCore: false,
          hasGlowingTrim: false,
          defaultExpression: 'focused',
          jacketMetal: 0.52,
          jacketRough: 0.44,
        };
      }
      // Default: phantom_elite (Matte Obsidian + Brushed Metallic Silver + Subtle Violet)
      return {
        skin: '#0b0c12',
        hair: '#cbd5e1',
        iris: '#a855f7',
        jacket: '#0e1017',
        pants: '#090a10',
        vest: '#141722',
        gear: '#08090e',
        accent: '#cbd5e1',
        helmetColor: '#10121b',
        headgear: 'phantom_helm',
        shoulderStyle: 'phantom_tactical',
        maskDefault: 'cyber',
        hairDefault: 'short',
        capeColor: null,
        hasChestCore: false,
        hasGlowingTrim: false,
        defaultExpression: 'focused',
        jacketMetal: 0.42,
        jacketRough: 0.52,
      };
    }
    case 'skin_null_x': {
      const nv = custom?.skinStyleVariant ?? 'nullx_overlord';
      if (nv === 'nullx_phantom') {
        return {
          skin: '#0e1422',
          hair: '#38bdf8',
          iris: '#38bdf8',
          jacket: '#8b99ad',
          pants: '#0b101b',
          vest: '#1e293b',
          gear: '#090e18',
          accent: '#38bdf8',
          helmetColor: '#94a3b8',
          headgear: 'nullx_helm',
          shoulderStyle: 'nullx_supreme',
          maskDefault: 'cyber',
          hairDefault: 'short',
          capeColor: '#38bdf8',
          hasChestCore: true,
          hasGlowingTrim: true,
          defaultExpression: 'focused',
          jacketMetal: 0.96,
          jacketRough: 0.14,
        };
      }
      if (nv === 'nullx_godmode') {
        return {
          skin: '#09080f',
          hair: '#facc15',
          iris: '#facc15',
          jacket: '#09080f',
          pants: '#06050a',
          vest: '#1a1409',
          gear: '#08060c',
          accent: '#facc15',
          helmetColor: '#0c0a12',
          headgear: 'nullx_helm',
          shoulderStyle: 'nullx_supreme',
          maskDefault: 'cyber',
          hairDefault: 'short',
          capeColor: '#a855f7',
          hasChestCore: true,
          hasGlowingTrim: true,
          defaultExpression: 'focused',
          jacketMetal: 0.98,
          jacketRough: 0.1,
        };
      }
      // Default: nullx_overlord (Obsidian Black Chrome + Violet Energy)
      return {
        skin: '#06060b',
        hair: '#a855f7',
        iris: '#c084fc',
        jacket: '#07080f',
        pants: '#05060b',
        vest: '#110c21',
        gear: '#040409',
        accent: '#a855f7',
        helmetColor: '#080912',
        headgear: 'nullx_helm',
        shoulderStyle: 'nullx_supreme',
        maskDefault: 'cyber',
        hairDefault: 'short',
        capeColor: '#7e22ce',
        hasChestCore: true,
        hasGlowingTrim: true,
        defaultExpression: 'focused',
        jacketMetal: 0.97,
        jacketRough: 0.11,
      };
    }
    case 'skin_chronovex': {
      const cv = custom?.skinStyleVariant ?? 'time_emperor';
      if (cv === 'frozen_time') {
        return {
          skin: '#b8d4e8',
          hair: '#38bdf8',
          iris: '#67e8f9',
          jacket: '#b8c4d4',
          pants: '#2c394b',
          vest: '#64748b',
          gear: '#1e293b',
          accent: '#7dd3fc',
          helmetColor: '#cbd5e1',
          headgear: 'chrono_helm',
          shoulderStyle: 'chrono_emperor',
          maskDefault: 'cyber',
          hairDefault: 'short',
          capeColor: '#7dd3fc',
          hasChestCore: true,
          hasGlowingTrim: true,
          defaultExpression: 'focused',
          jacketMetal: 0.94,
          jacketRough: 0.14,
        };
      }
      if (cv === 'void_clock') {
        return {
          skin: '#120b24',
          hair: '#c084fc',
          iris: '#c084fc',
          jacket: '#0a0814',
          pants: '#07050f',
          vest: '#160d2b',
          gear: '#05030a',
          accent: '#c084fc',
          helmetColor: '#0e091c',
          headgear: 'chrono_helm',
          shoulderStyle: 'chrono_emperor',
          maskDefault: 'cyber',
          hairDefault: 'short',
          capeColor: '#9333ea',
          hasChestCore: true,
          hasGlowingTrim: true,
          defaultExpression: 'focused',
          jacketMetal: 0.96,
          jacketRough: 0.12,
        };
      }
      // Default: time_emperor
      return {
        skin: '#090b12',
        hair: '#38bdf8',
        iris: '#38bdf8',
        jacket: '#090b12',
        pants: '#06080e',
        vest: '#121521',
        gear: '#05060a',
        accent: '#f5e6c4',
        helmetColor: '#0b0e17',
        headgear: 'chrono_helm',
        shoulderStyle: 'chrono_emperor',
        maskDefault: 'cyber',
        hairDefault: 'short',
        capeColor: '#38bdf8',
        hasChestCore: true,
        hasGlowingTrim: true,
        defaultExpression: 'focused',
        jacketMetal: 0.97,
        jacketRough: 0.11,
      };
    }
    case 'skin_phantom_hood':
      return {
        skin: '#c68b77',
        hair: '#0f1016',
        iris: '#a855f7',
        jacket: '#14161e',
        pants: '#12131a',
        vest: '#111319',
        gear: '#1e212a',
        accent: '#9333ea',
        helmetColor: '#12141c',
        headgear: 'phantom_hood',
        shoulderStyle: 'phantom_hood_coat',
        maskDefault: 'tactical',
        hairDefault: 'short',
        capeColor: null,
        hasChestCore: false,
        hasGlowingTrim: false,
        defaultExpression: 'focused',
        jacketMetal: 0.18,
        jacketRough: 0.68,
      };
    case 'skin_ban_zero': {
      const bzv = custom?.skinStyleVariant ?? 'banzero_original';
      if (bzv === 'banzero_godmode') {
        return {
          skin: '#08070d',
          hair: '#facc15',
          iris: '#c084fc',
          jacket: '#07060d',
          pants: '#05040a',
          vest: '#1c1507',
          gear: '#090712',
          accent: '#facc15',
          helmetColor: '#090710',
          headgear: 'banzero_helm',
          shoulderStyle: 'banzero_supreme',
          maskDefault: 'cyber',
          hairDefault: 'short',
          capeColor: '#06050b',
          hasChestCore: true,
          hasGlowingTrim: true,
          defaultExpression: 'focused',
          jacketMetal: 0.96,
          jacketRough: 0.14,
        };
      }
      if (bzv === 'banzero_shadow') {
        return {
          skin: '#040408',
          hair: '#a855f7',
          iris: '#c084fc',
          jacket: '#040408',
          pants: '#030306',
          vest: '#0a0714',
          gear: '#040408',
          accent: '#a855f7',
          helmetColor: '#05050a',
          headgear: 'banzero_helm',
          shoulderStyle: 'banzero_supreme',
          maskDefault: 'cyber',
          hairDefault: 'short',
          capeColor: '#030306',
          hasChestCore: true,
          hasGlowingTrim: true,
          defaultExpression: 'focused',
          jacketMetal: 0.88,
          jacketRough: 0.22,
        };
      }
      // Default: banzero_original (Luxury Black Chrome + Brushed Silver + Red Core + Purple Cyber Arm)
      return {
        skin: '#08090f',
        hair: '#ef4444',
        iris: '#ef4444',
        jacket: '#08090f',
        pants: '#06070c',
        vest: '#14080d',
        gear: '#07080d',
        accent: '#cbd5e1',
        helmetColor: '#0a0b12',
        headgear: 'banzero_helm',
        shoulderStyle: 'banzero_supreme',
        maskDefault: 'cyber',
        hairDefault: 'short',
        capeColor: '#06070c',
        hasChestCore: true,
        hasGlowingTrim: true,
        defaultExpression: 'focused',
        jacketMetal: 0.96,
        jacketRough: 0.14,
      };
    }
    case 'skin_frost_reaper':
      return {
        skin: '#cfe8f7',
        hair: '#e0f2fe',
        iris: '#38bdf8',
        jacket: '#13283d',
        pants: '#0b1929',
        vest: '#cbd5e1',
        gear: '#0f2235',
        accent: '#38bdf8',
        helmetColor: '#bae6fd',
        headgear: 'crown',
        shoulderStyle: 'ice_spikes',
        maskDefault: 'cyber',
        hairDefault: 'hood',
        capeColor: '#0c2340',
        hasChestCore: true,
        hasGlowingTrim: true,
        defaultExpression: 'focused',
        jacketMetal: 0.88,
        jacketRough: 0.16,
      };
    case 'skin_solar_titan':
      return {
        skin: '#120e09',
        hair: '#fde047',
        iris: '#fbbf24',
        jacket: '#0d0a07',
        pants: '#090705',
        vest: '#1f1608',
        gear: '#140f08',
        accent: '#facc15',
        helmetColor: '#1a1206',
        headgear: 'crown',
        shoulderStyle: 'heavy',
        maskDefault: 'tactical',
        hairDefault: 'short',
        capeColor: '#1b1105',
        hasChestCore: true,
        hasGlowingTrim: true,
        defaultExpression: 'focused',
        jacketMetal: 0.96,
        jacketRough: 0.14,
      };
    case 'skin_yoskiro':
    case 'skin_yoskiro_queen': {
      const yVar = custom?.skinStyleVariant;
      const yHair: HairStyleId = skinId === 'skin_yoskiro_queen' ? 'ponytail' : 'short';
      if (yVar === 'yoskiro_zero') {
        return {
          skin: '#b8cde0',
          hair: '#e0f2fe',
          iris: '#38bdf8',
          jacket: '#cbd5e1',
          pants: '#94a3b8',
          vest: '#e2e8f0',
          gear: '#334155',
          accent: '#38bdf8',
          helmetColor: '#dbeafe',
          headgear: 'crown',
          shoulderStyle: 'royal',
          maskDefault: 'none',
          hairDefault: yHair,
          capeColor: '#1e3a5f',
          hasChestCore: true,
          hasGlowingTrim: true,
          defaultExpression: 'focused',
          jacketMetal: 0.92,
          jacketRough: 0.18,
        };
      }
      if (yVar === 'yoskiro_dark') {
        return {
          skin: '#06050a',
          hair: '#09070f',
          iris: '#c084fc',
          jacket: '#060509',
          pants: '#040307',
          vest: '#0f0b18',
          gear: '#090612',
          accent: '#9333ea',
          helmetColor: '#07050c',
          headgear: 'crown',
          shoulderStyle: 'royal',
          maskDefault: 'none',
          hairDefault: yHair,
          capeColor: '#050409',
          hasChestCore: true,
          hasGlowingTrim: true,
          defaultExpression: 'focused',
          jacketMetal: 0.88,
          jacketRough: 0.24,
        };
      }
      if (yVar === 'yoskiro_emperor') {
        return {
          skin: '#f8fafc',
          hair: '#fef08a',
          iris: '#fbbf24',
          jacket: '#f1f5f9',
          pants: '#e2e8f0',
          vest: '#fef3c7',
          gear: '#eab308',
          accent: '#facc15',
          helmetColor: '#f8fafc',
          headgear: 'crown',
          shoulderStyle: 'royal',
          maskDefault: 'none',
          hairDefault: yHair,
          capeColor: '#fafaf9',
          hasChestCore: true,
          hasGlowingTrim: true,
          defaultExpression: 'focused',
          jacketMetal: 0.94,
          jacketRough: 0.14,
        };
      }
      return {
        skin: '#0b0912',
        hair: '#0f0c18',
        iris: '#d8b4fe',
        jacket: '#08070d',
        pants: '#06050a',
        vest: '#161120',
        gear: '#100c18',
        accent: '#facc15',
        helmetColor: '#090810',
        headgear: 'crown',
        shoulderStyle: 'royal',
        maskDefault: 'none',
        hairDefault: yHair,
        capeColor: '#08060e',
        hasChestCore: true,
        hasGlowingTrim: true,
        defaultExpression: 'focused',
        jacketMetal: 0.96,
        jacketRough: 0.14,
      };
    }
    case 'skin_crown_sovereign':
      return {
        skin: '#101218',
        hair: '#facc15',
        iris: '#10b981',
        jacket: '#0b0c10',
        pants: '#07080b',
        vest: '#292007',
        gear: '#141108',
        accent: '#facc15',
        helmetColor: '#16140c',
        headgear: 'crown',
        shoulderStyle: 'royal',
        maskDefault: 'cyber',
        hairDefault: 'short',
        capeColor: '#064e3b',
        hasChestCore: true,
        hasGlowingTrim: true,
        defaultExpression: 'focused',
        jacketMetal: 0.92,
        jacketRough: 0.16,
      };
    case 'skin_neon_samurai':
      return {
        skin: '#111827',
        hair: '#06b6d4',
        iris: '#f43f5e',
        jacket: '#0f172a',
        pants: '#090d16',
        vest: '#1e1b2e',
        gear: '#07090f',
        accent: '#f43f5e',
        helmetColor: '#0b1120',
        headgear: 'cyber_helm',
        shoulderStyle: 'blades',
        maskDefault: 'cyber',
        hairDefault: 'short',
        capeColor: '#083344',
        hasChestCore: true,
        hasGlowingTrim: true,
        defaultExpression: 'angry',
        jacketMetal: 0.86,
        jacketRough: 0.22,
      };
    case 'skin_galaxy_emperor':
      return {
        skin: '#140c28',
        hair: '#38bdf8',
        iris: '#c084fc',
        jacket: '#1a0e33',
        pants: '#0d071c',
        vest: '#2a1452',
        gear: '#090514',
        accent: '#a855f7',
        helmetColor: '#160b2e',
        headgear: 'mythic_shards',
        shoulderStyle: 'winged',
        maskDefault: 'ghost',
        hairDefault: 'short',
        capeColor: '#31105e',
        hasChestCore: true,
        hasGlowingTrim: true,
        defaultExpression: 'focused',
        jacketMetal: 0.9,
        jacketRough: 0.15,
      };
    case 'skin_hiphop_legend': {
      const hv = custom?.skinStyleVariant ?? 'hiphop_god';
      const styleMap: Record<
        string,
        { jacket: string; pants: string; vest: string; gear: string; accent: string; iris: string; hair: string; metal: number; rough: number }
      > = {
        hiphop_ice: {
          jacket: '#0b1420',
          pants: '#070b12',
          vest: '#122238',
          gear: '#09101a',
          accent: '#38bdf8',
          iris: '#7dd3fc',
          hair: '#0e1726',
          metal: 0.42,
          rough: 0.48,
        },
        hiphop_fire: {
          jacket: '#17080a',
          pants: '#0c0506',
          vest: '#290d11',
          gear: '#110607',
          accent: '#ef4444',
          iris: '#f87171',
          hair: '#14090a',
          metal: 0.45,
          rough: 0.46,
        },
        hiphop_toxic: {
          jacket: '#08140d',
          pants: '#060c08',
          vest: '#0f2617',
          gear: '#07120b',
          accent: '#22c55e',
          iris: '#4ade80',
          hair: '#0b140e',
          metal: 0.4,
          rough: 0.5,
        },
        hiphop_chrome: {
          jacket: '#171b24',
          pants: '#0d1016',
          vest: '#222836',
          gear: '#11151d',
          accent: '#f8fafc',
          iris: '#ffffff',
          hair: '#1c2028',
          metal: 0.94,
          rough: 0.14,
        },
        hiphop_god: {
          jacket: '#0b0a10',
          pants: '#08080c',
          vest: '#171420',
          gear: '#0d0c14',
          accent: '#facc15',
          iris: '#c084fc',
          hair: '#141219',
          metal: 0.48,
          rough: 0.46,
        },
      };
      const p = styleMap[hv] ?? styleMap.hiphop_god;
      return {
        skin: '#c98e6b',
        hair: p.hair,
        iris: p.iris,
        jacket: p.jacket,
        pants: p.pants,
        vest: p.vest,
        gear: p.gear,
        accent: p.accent,
        helmetColor: '#09090d',
        headgear: 'cap',
        shoulderStyle: 'standard',
        maskDefault: 'none',
        hairDefault: 'short',
        capeColor: null,
        hasChestCore: false,
        hasGlowingTrim: false,
        defaultExpression: 'focused',
        jacketMetal: p.metal,
        jacketRough: p.rough,
      };
    }
    case 'skin_crimson_fang':
      return {
        skin: '#9d6245',
        hair: '#141319',
        iris: '#a855f7',
        jacket: '#eef2f6',
        pants: '#edf1f5',
        vest: '#b91c2b',
        gear: '#12151c',
        accent: '#4dff3d',
        helmetColor: '#101218',
        headgear: 'cap',
        shoulderStyle: 'heavy',
        maskDefault: 'none',
        hairDefault: 'short',
        capeColor: null,
        hasChestCore: false,
        hasGlowingTrim: false,
        defaultExpression: 'focused',
        jacketMetal: 0.24,
        jacketRough: 0.42,
      };
    default:
      return {
        skin: '#d49d7e',
        hair: '#241b16',
        iris: '#2a3d4f',
        jacket: fallbackPrimary,
        pants: '#262b33',
        vest: '#1d2128',
        gear: '#14171c',
        accent: fallbackAccent,
        helmetColor: '#2b3038',
        headgear: 'helmet',
        shoulderStyle: 'standard',
        maskDefault: 'none',
        hairDefault: 'short',
        capeColor: null,
        defaultExpression: 'neutral',
      };
  }
}

export function buildDetailedWeaponMesh(
  category: WeaponCategory | 'melee',
  wrapColor = '#272c33',
  accentColor = '#94a3b8',
  pickaxeId?: string,
  wrapId?: string,
): { root: THREE.Group; muzzle: THREE.Object3D } {
  const root = new THREE.Group();
  const muzzle = new THREE.Object3D();

  const isHipHopStreet = wrapId === 'wrap_yos_street_style';
  const isZeroMatrix = !isHipHopStreet && wrapId === 'wrap_zero_matrix';
  const isMatteViolet = !isHipHopStreet && !isZeroMatrix && wrapId === 'wrap_matte_violet';
  const isShadowMatrix = !isHipHopStreet && !isZeroMatrix && !isMatteViolet && (wrapId === 'wrap_shadow_matrix' || wrapColor === '#0b0c12');
  const isVoidMatrix = !isHipHopStreet && !isZeroMatrix && !isMatteViolet && !isShadowMatrix && (wrapColor === '#00f0ff' || wrapColor === '#05070c');
  const isDragonMagma = !isHipHopStreet && !isZeroMatrix && !isMatteViolet && !isShadowMatrix && (wrapColor === '#ef4444' || wrapColor === '#140606');
  const isTimeMatrix = !isHipHopStreet && !isZeroMatrix && !isMatteViolet && !isShadowMatrix && (wrapColor === '#38bdf8' || wrapColor === '#090b12');
  const hhPbr = isHipHopStreet || pickaxeId === 'pick_yos_beatshot' ? getHipHopPbr() : null;
  const hoodPbr = isMatteViolet || pickaxeId === 'pick_cyber_violet_blade' ? getPhantomHoodPbr() : null;
  const bzPbr = isZeroMatrix || pickaxeId === 'pick_ban_hammer' ? getBanZeroPbr() : null;
  const receiverMat = new THREE.MeshStandardMaterial({
    color: isHipHopStreet ? '#111117' : isZeroMatrix ? '#0d0e15' : isMatteViolet ? '#12131a' : isShadowMatrix ? '#101219' : isTimeMatrix ? '#0c101a' : isDragonMagma ? '#1a0a0a' : isVoidMatrix ? '#06080e' : wrapColor,
    map: isHipHopStreet && hhPbr ? hhPbr.weaponWrapTex : isZeroMatrix && bzPbr ? bzPbr.zeroMatrixWrap : isMatteViolet && hoodPbr ? hoodPbr.matteVioletWrap : isShadowMatrix ? getPhantomMatrixTex() : isTimeMatrix ? getChronoMatrixTex() : isDragonMagma ? getDragonMagmaTex() : isVoidMatrix ? getVoidMatrixTex() : null,
    roughness: isHipHopStreet ? 0.24 : isZeroMatrix ? 0.16 : isMatteViolet ? 0.58 : isShadowMatrix ? 0.36 : isTimeMatrix || isDragonMagma || isVoidMatrix ? 0.15 : 0.34,
    metalness: isHipHopStreet ? 0.88 : isZeroMatrix ? 0.94 : isMatteViolet ? 0.38 : isTimeMatrix || isDragonMagma || isVoidMatrix ? 0.94 : isShadowMatrix ? 0.78 : 0.76,
  });
  const barrelMat = new THREE.MeshStandardMaterial({
    color: isHipHopStreet ? '#facc15' : isZeroMatrix ? '#cbd5e1' : isMatteViolet ? '#2b303c' : isShadowMatrix ? '#cbd5e1' : isTimeMatrix ? '#0b0d14' : isDragonMagma ? '#120606' : isVoidMatrix ? '#090c14' : '#1b1f24',
    roughness: isHipHopStreet ? 0.16 : isMatteViolet ? 0.34 : isShadowMatrix || isZeroMatrix ? 0.18 : 0.22,
    metalness: 0.92,
  });
  const polymerMat = new THREE.MeshStandardMaterial({
    color: '#181a1e',
    roughness: 0.72,
    metalness: 0.14,
  });
  const opticGlassMat = new THREE.MeshStandardMaterial({
    color: isHipHopStreet ? '#facc15' : isZeroMatrix ? '#ef4444' : isMatteViolet ? '#a855f7' : isShadowMatrix ? '#a855f7' : isTimeMatrix ? '#38bdf8' : isDragonMagma ? '#ef4444' : isVoidMatrix ? '#00f0ff' : accentColor,
    roughness: 0.1,
    metalness: 0.42,
    emissive: new THREE.Color(isHipHopStreet ? '#a855f7' : isZeroMatrix ? '#dc2626' : isMatteViolet ? '#9333ea' : isShadowMatrix ? '#9333ea' : isTimeMatrix ? '#38bdf8' : isDragonMagma ? '#dc2626' : isVoidMatrix ? '#00f0ff' : accentColor),
    emissiveIntensity: isHipHopStreet ? 1.8 : isZeroMatrix ? 1.85 : isMatteViolet ? 1.45 : isShadowMatrix ? 1.35 : isTimeMatrix || isDragonMagma || isVoidMatrix ? 1.85 : 0.48,
  });

  if (category === 'melee') {
    if (pickaxeId === 'pick_ban_hammer') {
      const bzChromeMat = new THREE.MeshPhysicalMaterial({
        color: '#090a10',
        bumpMap: bzPbr?.chromeBump ?? null,
        bumpScale: 0.015,
        roughness: 0.14,
        metalness: 0.96,
        clearcoat: 1.0,
      });
      const bzSilverMat = new THREE.MeshStandardMaterial({
        color: '#cbd5e1',
        roughness: 0.18,
        metalness: 0.95,
      });
      const bzRedGlowMat = new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: new THREE.Color('#dc2626'),
        emissiveIntensity: 2.3,
        roughness: 0.14,
      });
      const bzVioletGlowMat = new THREE.MeshStandardMaterial({
        color: '#c084fc',
        emissive: new THREE.Color('#a855f7'),
        emissiveIntensity: 1.9,
        roughness: 0.16,
      });
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.94, 8), bzChromeMat);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.set(0, 0, 0.24);
      const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.044, 0), bzRedGlowMat);
      pommel.position.set(0, 0, -0.23);
      for (const zOff of [-0.08, 0.18, 0.46]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 6, 12), zOff === 0.46 ? bzVioletGlowMat : bzSilverMat);
        ring.position.set(0, 0, zOff);
        root.add(ring);
      }
      // Heavy Dual-Faced Hammer Head + Glowing Reactor Core
      const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.18), bzChromeMat);
      hammerHead.position.set(0, 0.04, 0.68);
      const bevelFrame = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.28, 0.19), bzSilverMat);
      bevelFrame.position.set(0, 0.04, 0.68);
      const strikeFaceTop = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.032, 0.165), bzRedGlowMat);
      strikeFaceTop.position.set(0, 0.26, 0.68);
      const strikeFaceBot = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.032, 0.165), bzRedGlowMat);
      strikeFaceBot.position.set(0, -0.18, 0.68);
      const coreGyro = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.012, 8, 20), bzVioletGlowMat);
      coreGyro.rotation.y = Math.PI / 2;
      coreGyro.position.set(0, 0.04, 0.68);
      const reactorHeart = new THREE.Mesh(new THREE.OctahedronGeometry(0.054, 0), bzRedGlowMat);
      reactorHeart.position.set(0, 0.04, 0.68);
      muzzle.position.set(0, 0.26, 0.72);
      root.add(shaft, pommel, hammerHead, bevelFrame, strikeFaceTop, strikeFaceBot, coreGyro, reactorHeart, muzzle);
      return { root, muzzle };
    }
    if (pickaxeId === 'pick_cyber_violet_blade') {
      const matteMat = new THREE.MeshPhysicalMaterial({
        color: '#14161e',
        roughness: 0.56,
        metalness: 0.42,
        clearcoat: 0.25,
      });
      const chromeMat = new THREE.MeshStandardMaterial({
        color: '#d8dee9',
        roughness: 0.18,
        metalness: 0.94,
      });
      const violetEdgeMat = new THREE.MeshStandardMaterial({
        color: '#c084fc',
        emissive: new THREE.Color('#9333ea'),
        emissiveIntensity: 1.85,
        roughness: 0.12,
        metalness: 0.3,
      });
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 1.0, 10), matteMat);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.set(0, 0, 0.24);
      for (const zOff of [-0.1, 0.18, 0.46]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.0045, 6, 12), chromeMat);
        ring.position.set(0, 0, zOff);
        root.add(ring);
      }
      const bladeHousing = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.46, 0.14), matteMat);
      bladeHousing.position.set(0, 0.21, 0.7);
      bladeHousing.rotation.x = -0.26;
      const chromeCore = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.34, 0.055), chromeMat);
      chromeCore.position.set(0, 0.2, 0.64);
      chromeCore.rotation.x = -0.26;
      const plasmaEdge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.49, 0.032), violetEdgeMat);
      plasmaEdge.position.set(0, 0.22, 0.78);
      plasmaEdge.rotation.x = -0.26;
      const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.26, 4), chromeMat);
      bladeTip.scale.set(0.28, 1, 1);
      bladeTip.position.set(0, 0.45, 0.62);
      bladeTip.rotation.x = -0.95;
      const heelSpike = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.15, 4), violetEdgeMat);
      heelSpike.position.set(0, -0.09, 0.68);
      heelSpike.rotation.x = Math.PI * 0.85;
      muzzle.position.set(0, 0.25, 0.79);
      root.add(shaft, bladeHousing, chromeCore, plasmaEdge, bladeTip, heelSpike, muzzle);
      return { root, muzzle };
    }
    if (pickaxeId === 'pick_silent_edge') {
      // SILENT EDGE — Sleek Matte-Black & Brushed-Silver Tactical Blade Axe with Fine Violet Plasma Edge
      const peBlackMat = new THREE.MeshPhysicalMaterial({
        color: '#0e1017',
        bumpMap: getPhantomArmorBumpTex(),
        bumpScale: 0.012,
        roughnessMap: getPhantomSilverRoughTex(),
        roughness: 0.44,
        metalness: 0.68,
        clearcoat: 0.35,
      });
      const peSilverMat = new THREE.MeshStandardMaterial({
        color: '#cbd5e1',
        roughness: 0.18,
        metalness: 0.94,
      });
      const peVioletEdgeMat = new THREE.MeshStandardMaterial({
        color: '#c084fc',
        emissive: new THREE.Color('#9333ea'),
        emissiveIntensity: 1.65,
        roughness: 0.12,
        metalness: 0.3,
      });
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.019, 0.98, 8), peBlackMat);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.set(0, 0, 0.24);
      for (const zOff of [-0.08, 0.22, 0.5]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 6, 12), peSilverMat);
        ring.position.set(0, 0, zOff);
        root.add(ring);
      }
      const pommel = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.11, 4), peSilverMat);
      pommel.rotation.x = -Math.PI / 2;
      pommel.position.set(0, 0, -0.28);
      // Clean precision blade head
      const bladeSpine = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.44, 0.13), peBlackMat);
      bladeSpine.position.set(0, 0.2, 0.7);
      bladeSpine.rotation.x = -0.26;
      const silverBevel = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.36, 0.045), peSilverMat);
      silverBevel.position.set(0, 0.19, 0.64);
      silverBevel.rotation.x = -0.26;
      const plasmaEdge = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.47, 0.026), peVioletEdgeMat);
      plasmaEdge.position.set(0, 0.21, 0.775);
      plasmaEdge.rotation.x = -0.26;
      const apexTip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24, 4), peSilverMat);
      apexTip.scale.set(0.26, 1, 1);
      apexTip.position.set(0, 0.43, 0.62);
      apexTip.rotation.x = -0.95;
      const counterSpike = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.16, 4), peBlackMat);
      counterSpike.position.set(0, -0.09, 0.68);
      counterSpike.rotation.x = Math.PI * 0.85;
      muzzle.position.set(0, 0.24, 0.78);
      root.add(shaft, pommel, bladeSpine, silverBevel, plasmaEdge, apexTip, counterSpike, muzzle);
      return { root, muzzle };
    }
    if (pickaxeId === 'pick_blood_reaper') {
      // BLOOD REAPER — Twin-Blade Tactical Cyber War-Axe with Crimson Plasma Edges & Core Reactor
      const bbArmorMat = new THREE.MeshPhysicalMaterial({
        color: '#0b0608',
        bumpMap: getBloodbyteCrackBumpTex(),
        bumpScale: 0.022,
        roughnessMap: getBloodbyteChromeRoughTex(),
        roughness: 0.15,
        metalness: 0.96,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      });
      const bbRedMat = new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: new THREE.Color('#dc2626'),
        emissiveIntensity: 2.5,
        roughness: 0.12,
        metalness: 0.35,
      });
      const bbAmberMat = new THREE.MeshStandardMaterial({
        color: '#fbbf24',
        emissive: new THREE.Color('#f59e0b'),
        emissiveIntensity: 1.85,
        roughness: 0.15,
        metalness: 0.72,
      });
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.025, 1.08, 8), bbArmorMat);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.set(0, 0, 0.24);
      const pommel = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.13, 4), bbRedMat);
      pommel.rotation.x = -Math.PI / 2;
      pommel.position.set(0, 0, -0.34);
      for (const zOff of [-0.06, 0.18, 0.42]) {
        const brace = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 6, 8), bbAmberMat);
        brace.position.set(0, 0, zOff);
        root.add(brace);
      }
      // Heavy War Core Housing
      const hub = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.16, 0.18), bbArmorMat);
      hub.position.set(0, 0.02, 0.68);
      const coreOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), bbRedMat);
      coreOrb.position.set(0, 0.02, 0.68);
      // Brutal Twin War-Axe Blades
      for (const s of [-1, 1] as const) {
        const bladeBody = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.42, 0.2), bbArmorMat);
        bladeBody.position.set(0, s * 0.26, 0.72);
        bladeBody.rotation.x = s * -0.18;
        const plasmaEdge = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.48, 0.052), bbRedMat);
        plasmaEdge.position.set(0, s * 0.27, 0.84);
        plasmaEdge.rotation.x = s * -0.18;
        const rearSpike = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.18, 4), bbAmberMat);
        rearSpike.rotation.x = s * 0.35;
        rearSpike.position.set(0, s * 0.2, 0.56);
        root.add(bladeBody, plasmaEdge, rearSpike);
      }
      const tipSpear = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.24, 4), bbRedMat);
      tipSpear.rotation.x = Math.PI / 2;
      tipSpear.position.set(0, 0.02, 0.92);
      root.add(shaft, pommel, hub, coreOrb, tipSpear);
      return { root, muzzle };
    }
    if (pickaxeId === 'pick_system_breaker') {
      // SYSTEM BREAKER — Cyber Battle-Axe with Hollow Glitch Core & Dual Plasma Edge
      const nxChromeMat = new THREE.MeshPhysicalMaterial({
        color: '#070810',
        bumpMap: getNullXCircuitBumpTex(),
        bumpScale: 0.02,
        roughnessMap: getNullXChromeRoughTex(),
        roughness: 0.12,
        metalness: 0.97,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      });
      const nxVioletMat = new THREE.MeshStandardMaterial({
        color: '#a855f7',
        emissive: new THREE.Color('#9333ea'),
        emissiveIntensity: 2.35,
        roughness: 0.1,
        metalness: 0.35,
      });
      const nxCyanMat = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: new THREE.Color('#0ea5e9'),
        emissiveIntensity: 2.2,
        roughness: 0.1,
        metalness: 0.35,
      });
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.022, 1.02, 6), nxChromeMat);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.set(0, 0, 0.24);
      const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), nxCyanMat);
      pommel.position.set(0, 0, -0.28);
      for (const zOff of [-0.08, 0.14, 0.38]) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.005, 6, 8), nxVioletMat);
        coil.position.set(0, 0, zOff);
        root.add(coil);
      }
      // Hollow Hex Core Frame
      const coreFrame = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 6, 6), nxChromeMat);
      coreFrame.rotation.y = Math.PI / 2;
      coreFrame.position.set(0, 0.02, 0.68);
      const coreCube = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.056, 0.056), nxCyanMat);
      coreCube.rotation.set(0.6, 0.7, 0.3);
      coreCube.position.set(0, 0.02, 0.68);
      // Swept Cyber Axe Blades
      for (const s of [-1, 1] as const) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.36, 0.16), nxChromeMat);
        arm.position.set(0, s * 0.21, 0.7);
        arm.rotation.x = s * -0.25;
        const plasmaEdge = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.42, 0.044), s > 0 ? nxVioletMat : nxCyanMat);
        plasmaEdge.position.set(0, s * 0.22, 0.8);
        plasmaEdge.rotation.x = s * -0.25;
        const glitchSpike = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.14, 4), s > 0 ? nxCyanMat : nxVioletMat);
        glitchSpike.position.set(0, s * 0.42, 0.72);
        glitchSpike.rotation.x = s * -0.22;
        root.add(arm, plasmaEdge, glitchSpike);
      }
      root.add(shaft, pommel, coreFrame, coreCube);
      return { root, muzzle };
    }
    if (pickaxeId === 'pick_chrono_destroyer') {
      // CHRONO DESTROYER — Geometric Temporal Greatsword & Clockwork Astrolabe Crossguard
      const chromeArmorMat = new THREE.MeshPhysicalMaterial({
        color: '#090b12',
        bumpMap: getChronoEngravedBumpTex(),
        bumpScale: 0.018,
        roughnessMap: getChronoEngravedRoughTex(),
        roughness: 0.12,
        metalness: 0.96,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      });
      const whiteGoldMat = new THREE.MeshStandardMaterial({
        color: '#f5e6c4',
        roughness: 0.16,
        metalness: 0.95,
      });
      const chronoCyanMat = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: new THREE.Color('#38bdf8'),
        emissiveIntensity: 2.3,
        roughness: 0.1,
        metalness: 0.4,
      });

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.95, 8), chromeArmorMat);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.set(0, 0, 0.22);

      for (const zOff of [-0.15, 0.08, 0.34, 0.56]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.005, 6, 14), whiteGoldMat);
        ring.position.set(0, 0, zOff);
        root.add(ring);
      }

      // Clockwork Astrolabe Crossguard
      const pommelCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), chronoCyanMat);
      pommelCrystal.scale.set(0.6, 0.6, 1.8);
      pommelCrystal.position.set(0, 0, -0.26);

      const gearOuter = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 8, 24), whiteGoldMat);
      gearOuter.rotation.y = Math.PI / 2;
      gearOuter.position.set(0, 0.02, 0.64);
      const gearInner = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.009, 8, 18), chronoCyanMat);
      gearInner.rotation.y = Math.PI / 2;
      gearInner.position.set(0, 0.02, 0.64);
      const gearGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), chronoCyanMat);
      gearGem.position.set(0, 0.02, 0.64);

      // Stepped Geometric Temporal Blade
      const mainBlade = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.54, 0.11), chromeArmorMat);
      mainBlade.position.set(0, 0.26, 0.72);
      mainBlade.rotation.x = -0.3;
      const energyEdge = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.58, 0.038), chronoCyanMat);
      energyEdge.position.set(0, 0.28, 0.79);
      energyEdge.rotation.x = -0.3;
      const goldSpine = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.44, 0.024), whiteGoldMat);
      goldSpine.position.set(0, 0.24, 0.67);
      goldSpine.rotation.x = -0.3;
      const apexShard = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.28, 4), whiteGoldMat);
      apexShard.scale.set(0.32, 1, 1);
      apexShard.position.set(0, 0.52, 0.65);
      apexShard.rotation.x = -0.82;

      const counterBlade = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.24, 0.075), chromeArmorMat);
      counterBlade.position.set(0, -0.14, 0.67);
      counterBlade.rotation.x = Math.PI * 0.85;

      muzzle.position.set(0, 0.32, 0.84);
      root.add(shaft, pommelCrystal, gearOuter, gearInner, gearGem, mainBlade, energyEdge, goldSpine, apexShard, counterBlade, muzzle);
      return { root, muzzle };
    }
    if (pickaxeId === 'pick_dragon_fang') {
      const obsidianScaleMat = new THREE.MeshPhysicalMaterial({
        color: '#140809',
        bumpMap: getDragonScaleBumpTex(),
        bumpScale: 0.022,
        roughnessMap: getDragonScaleRoughTex(),
        roughness: 0.2,
        metalness: 0.92,
        clearcoat: 0.95,
      });
      const dragonGoldMat = new THREE.MeshStandardMaterial({
        color: '#f59e0b',
        roughness: 0.22,
        metalness: 0.92,
      });
      const moltenFireMat = new THREE.MeshStandardMaterial({
        color: '#ff3b1f',
        emissive: new THREE.Color('#dc2626'),
        emissiveIntensity: 2.3,
        roughness: 0.15,
        metalness: 0.35,
      });

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.96, 8), obsidianScaleMat);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.set(0, 0, 0.24);

      for (const zOff of [-0.15, 0.08, 0.34, 0.56]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.006, 6, 12), dragonGoldMat);
        ring.position.set(0, 0, zOff);
        root.add(ring);
      }

      const pommelClaw = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.14, 5), dragonGoldMat);
      pommelClaw.rotation.x = -Math.PI / 2;
      pommelClaw.position.set(0, 0, -0.28);

      const furnaceOrb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.055, 0), moltenFireMat);
      furnaceOrb.position.set(0, 0.02, 0.66);
      const crownGuard = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.016, 8, 18), dragonGoldMat);
      crownGuard.rotation.y = Math.PI / 2;
      crownGuard.position.set(0, 0.02, 0.66);

      // Curved Dragon Fang Blade
      const fangBody = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.48, 0.14), obsidianScaleMat);
      fangBody.position.set(0, 0.23, 0.72);
      fangBody.rotation.x = -0.35;
      const fangEdge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.52, 0.045), moltenFireMat);
      fangEdge.position.set(0, 0.25, 0.8);
      fangEdge.rotation.x = -0.35;
      const fangTip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.34, 4), obsidianScaleMat);
      fangTip.scale.set(0.32, 1, 1);
      fangTip.position.set(0, 0.46, 0.62);
      fangTip.rotation.x = -1.08;

      // Dorsal Horn Spur
      const backHorn = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.24, 5), dragonGoldMat);
      backHorn.position.set(0, -0.15, 0.68);
      backHorn.rotation.x = Math.PI * 0.82;

      muzzle.position.set(0, 0.28, 0.82);
      root.add(shaft, pommelClaw, furnaceOrb, crownGuard, fangBody, fangEdge, fangTip, backHorn, muzzle);
      return { root, muzzle };
    }
    if (pickaxeId === 'pick_dimension_breaker') {
      const chromeMat = new THREE.MeshPhysicalMaterial({
        color: '#06080c',
        roughnessMap: getVoidChromeTex(),
        bumpMap: getVoidCircuitBumpTex(),
        bumpScale: 0.016,
        roughness: 0.14,
        metalness: 0.96,
        clearcoat: 1.0,
        clearcoatRoughness: 0.1,
      });
      const goldTrimMat = new THREE.MeshStandardMaterial({
        color: '#ffd700',
        roughness: 0.22,
        metalness: 0.92,
      });
      const voidCyanGlowMat = new THREE.MeshStandardMaterial({
        color: '#00f0ff',
        emissive: new THREE.Color('#00f0ff'),
        emissiveIntensity: 2.2,
        roughness: 0.1,
        metalness: 0.4,
      });

      // Shaft: Faceted hexagonal polearm with void chrome & gold conduits
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.98, 6), chromeMat);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.set(0, 0, 0.24);

      // Energy rings & collars along shaft
      for (const zOff of [-0.14, 0.08, 0.32, 0.54, 0.68]) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.026, 0.005, 6, 12),
          zOff === 0.68 || zOff === 0.08 ? voidCyanGlowMat : goldTrimMat,
        );
        ring.position.set(0, 0, zOff);
        root.add(ring);
      }

      // Pommel: Inverted Dimensional Crystal with Starlight Emitter
      const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), voidCyanGlowMat);
      pommel.scale.set(0.65, 0.65, 1.8);
      pommel.position.set(0, 0, -0.25);

      // Core Housing: Dual counter-angled gyro containment rings
      const socketRingA = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.014, 8, 20), goldTrimMat);
      socketRingA.rotation.y = Math.PI / 2;
      socketRingA.position.set(0, 0.02, 0.68);
      const socketRingB = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.012, 8, 16), chromeMat);
      socketRingB.rotation.x = 0.5;
      socketRingB.position.set(0, 0.02, 0.68);
      const socketGem = new THREE.Mesh(new THREE.DodecahedronGeometry(0.048, 0), voidCyanGlowMat);
      socketGem.position.set(0, 0.02, 0.68);

      // Primary Forward Swept Dimensional Blade (Geometric Void Glaive)
      const primarySpine = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.48, 0.12), chromeMat);
      primarySpine.position.set(0, 0.22, 0.74);
      primarySpine.rotation.x = -0.38;

      const primaryEdge = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.52, 0.04), voidCyanGlowMat);
      primaryEdge.position.set(0, 0.24, 0.82);
      primaryEdge.rotation.x = -0.38;

      const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.34, 4), chromeMat);
      bladeTip.scale.set(0.28, 1, 1);
      bladeTip.position.set(0, 0.46, 0.64);
      bladeTip.rotation.x = -1.02;

      // Secondary Upper Kinetic Wing Blade
      const upperWing = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.32, 0.09), chromeMat);
      upperWing.position.set(0, -0.16, 0.69);
      upperWing.rotation.x = Math.PI * 0.82;

      const upperEdge = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.34, 0.03), voidCyanGlowMat);
      upperEdge.position.set(0, -0.18, 0.73);
      upperEdge.rotation.x = Math.PI * 0.82;

      // Floating Shards of Broken Dimension
      for (const [sx, sy, sz] of [[0.04, 0.36, 0.88], [-0.04, 0.16, 0.92], [0.03, -0.06, 0.78]] as Array<[number, number, number]>) {
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), voidCyanGlowMat);
        shard.position.set(sx, sy, sz);
        shard.scale.set(0.4, 0.6, 1.4);
        root.add(shard);
      }

      muzzle.position.set(0, 0.26, 0.84);
      root.add(shaft, pommel, socketRingA, socketRingB, socketGem, primarySpine, primaryEdge, bladeTip, upperWing, upperEdge, muzzle);
      return { root, muzzle };
    }

    if (pickaxeId === 'pick_skeleton_reaper') {
      const obsidianMat = new THREE.MeshPhysicalMaterial({
        color: '#12151e',
        bumpMap: getArmorBumpTex(),
        bumpScale: 0.015,
        roughness: 0.22,
        metalness: 0.9,
        clearcoat: 0.85,
        clearcoatRoughness: 0.18,
      });
      const violetGlowMat = new THREE.MeshStandardMaterial({
        color: '#d8b4fe',
        emissive: new THREE.Color('#a855f7'),
        emissiveIntensity: 1.45,
        roughness: 0.15,
        metalness: 0.3,
      });
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.86, 10), obsidianMat);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.set(0, 0, 0.22);
      // Grip collars + energy conduit
      for (const zOff of [-0.08, 0.12, 0.34, 0.56]) {
        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 6, 12), zOff === 0.56 ? violetGlowMat : obsidianMat);
        collar.position.set(0, 0, zOff);
        root.add(collar);
      }
      // Pommel diamond spike
      const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), violetGlowMat);
      pommel.scale.set(0.75, 0.75, 1.4);
      pommel.position.set(0, 0, -0.22);
      // Mythic socket head housing
      const headCoreRing = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.016, 8, 18), obsidianMat);
      headCoreRing.rotation.y = Math.PI / 2;
      headCoreRing.position.set(0, 0.03, 0.56);
      const headCoreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), violetGlowMat);
      headCoreGem.position.set(0, 0.03, 0.56);
      // Sculpted dark armored scythe blade
      const bladeSpine = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.42, 0.11), obsidianMat);
      bladeSpine.position.set(0, 0.18, 0.62);
      bladeSpine.rotation.x = -0.32;
      const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.28, 4), obsidianMat);
      bladeTip.scale.set(0.32, 1, 1);
      bladeTip.position.set(0, 0.38, 0.54);
      bladeTip.rotation.x = -0.95;
      const bladeEdge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.46, 0.036), violetGlowMat);
      bladeEdge.position.set(0, 0.19, 0.68);
      bladeEdge.rotation.x = -0.32;
      // Counter spike
      const backSpike = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.18, 4), obsidianMat);
      backSpike.scale.set(0.42, 1, 1);
      backSpike.position.set(0, -0.1, 0.57);
      backSpike.rotation.x = Math.PI * 0.88;
      muzzle.position.set(0, 0.2, 0.69);
      root.add(shaft, pommel, headCoreRing, headCoreGem, bladeSpine, bladeTip, bladeEdge, backSpike, muzzle);
      return { root, muzzle };
    }

    if (pickaxeId === 'pick_yos_beatshot') {
      // YOS BEATSHOT — Ornate Luxury Studio Microphone fused with Combat Blades & Crown EQ Collar Rings
      const darkAlloy = new THREE.MeshPhysicalMaterial({
        color: '#0b0a12',
        roughness: 0.18,
        metalness: 0.92,
        clearcoat: 0.92,
      });
      const goldTrim = new THREE.MeshPhysicalMaterial({
        color: '#facc15',
        roughness: 0.12,
        metalness: 0.98,
        clearcoat: 1.0,
      });
      const violetLed = new THREE.MeshStandardMaterial({
        color: '#c084fc',
        emissive: new THREE.Color('#a855f7'),
        emissiveIntensity: 2.2,
        roughness: 0.1,
      });
      const micShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.88, 16), darkAlloy);
      micShaft.rotation.x = Math.PI / 2;
      micShaft.position.set(0, 0, 0.22);
      const pommelCap = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.1, 6), goldTrim);
      pommelCap.rotation.x = -Math.PI / 2;
      pommelCap.position.set(0, 0, -0.26);
      // Equalizer grip rings
      for (let r = 0; r < 4; r++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.007, 8, 18), r % 2 === 1 ? violetLed : goldTrim);
        ring.position.set(0, 0, 0.02 + r * 0.14);
        root.add(ring);
      }
      // Acoustic Microphone Capsule Head with Gold Mesh Cage
      const micCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.046, 0.14, 16), goldTrim);
      micCollar.position.set(0, 0.02, 0.61);
      const micCapsule = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 1), darkAlloy);
      micCapsule.position.set(0, 0.065, 0.65);
      const micCageA = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.01, 8, 22), goldTrim);
      micCageA.rotation.y = Math.PI / 2;
      micCageA.position.set(0, 0.065, 0.65);
      const micCageB = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.008, 8, 22), violetLed);
      micCageB.position.set(0, 0.065, 0.65);
      // Twin Curved Metallic Combat Blades
      for (const s of [-1, 1] as const) {
        const bladeWing = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.38, 0.125), goldTrim);
        bladeWing.position.set(s * 0.092, 0.045, 0.64);
        bladeWing.rotation.z = s * -0.45;
        bladeWing.rotation.x = -0.22;
        const bladeEdge = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.24, 4), violetLed);
        bladeEdge.scale.set(0.32, 1, 0.85);
        bladeEdge.position.set(s * 0.17, 0.18, 0.65);
        bladeEdge.rotation.z = s * -0.82;
        root.add(bladeWing, bladeEdge);
      }
      muzzle.position.set(0, 0.08, 0.74);
      root.add(micShaft, pommelCap, micCollar, micCapsule, micCageA, micCageB, muzzle);
      return { root, muzzle };
    }

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.68, 8), polymerMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, 0, 0.16);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.17), barrelMat);
    head.position.set(0, 0.05, 0.44);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.25, 0.045), opticGlassMat);
    edge.position.set(0, 0.05, 0.52);
    muzzle.position.set(0, 0.05, 0.52);
    root.add(handle, head, edge, muzzle);
    return { root, muzzle };
  }

  if (category === 'heal' || category === 'shield' || category === 'mobility') {
    const pack = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.14, 0.22),
      new THREE.MeshStandardMaterial({
        color: category === 'heal' ? '#15803d' : category === 'shield' ? '#0369a1' : '#6d28d9',
        roughness: 0.4,
        metalness: 0.28,
      }),
    );
    pack.position.set(0, 0.02, 0.12);
    muzzle.position.set(0, 0.02, 0.22);
    root.add(pack, muzzle);
    return { root, muzzle };
  }

  if (category === 'crossbow') {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.09, 0.42), polymerMat);
    stock.position.set(0, 0.0, 0.05);
    const prod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.65, 8), barrelMat);
    prod.rotation.z = Math.PI / 2;
    prod.position.set(0, 0.04, 0.28);
    const stringMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
    const stringLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.35, 6), stringMat);
    stringLeft.rotation.z = 0.35;
    stringLeft.position.set(-0.16, 0.04, 0.12);
    const stringRight = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.35, 6), stringMat);
    stringRight.rotation.z = -0.35;
    stringRight.position.set(0.16, 0.04, 0.12);
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.45, 8), barrelMat);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(0, 0.048, 0.22);
    muzzle.position.set(0, 0.048, 0.46);
    root.add(stock, prod, stringLeft, stringRight, bolt, muzzle);
    return { root, muzzle };
  }

  if (category === 'pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.065, 0.24), barrelMat);
    slide.position.set(0, 0.02, 0.11);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.04, 0.21), polymerMat);
    frame.position.set(0, -0.02, 0.1);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.14, 0.06), polymerMat);
    grip.position.set(0, -0.09, 0.01);
    grip.rotation.x = 0.24;
    muzzle.position.set(0, 0.02, 0.25);
    root.add(slide, frame, grip, muzzle);
    return { root, muzzle };
  }

  const isSniper = category === 'sniper';
  const isShotgun = category === 'shotgun';
  const isSmg = category === 'smg';
  const isLauncher = category === 'explosive';

  const recLen = isSmg ? 0.34 : isSniper ? 0.56 : isLauncher ? 0.58 : 0.44;
  const recH = isLauncher ? 0.14 : 0.1;
  const recW = isLauncher ? 0.13 : 0.065;

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(recW, recH, recLen), receiverMat);
  receiver.position.set(0, 0.02, 0.16);
  root.add(receiver);

  // Energy rail stripe
  const rail = new THREE.Mesh(new THREE.BoxGeometry(recW + 0.008, 0.016, recLen * 0.72), opticGlassMat);
  rail.position.set(0, 0.055, 0.18);
  root.add(rail);

  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.11, 0.22), polymerMat);
  stock.position.set(0, 0.0, -0.14);
  root.add(stock);

  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.15, 0.065), polymerMat);
  grip.position.set(0, -0.09, 0.02);
  grip.rotation.x = 0.26;
  root.add(grip);

  const barrelLen = isSniper ? 0.62 : isSmg ? 0.18 : isShotgun ? 0.42 : 0.38;
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(isLauncher ? 0.052 : 0.018, isLauncher ? 0.052 : 0.02, barrelLen, 8),
    barrelMat,
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.03, 0.16 + recLen * 0.5 + barrelLen * 0.5 - 0.04);
  root.add(barrel);

  if (isShotgun) {
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.065, 0.2), polymerMat);
    pump.position.set(0, -0.03, 0.38);
    root.add(pump);
  } else if (!isLauncher) {
    const foregrip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.1, 0.042), polymerMat);
    foregrip.position.set(0, -0.07, 0.34);
    root.add(foregrip);
  }

  if (!isShotgun && !isLauncher) {
    const mag = new THREE.Mesh(
      new THREE.BoxGeometry(0.038, isSmg ? 0.22 : 0.18, isSniper ? 0.1 : 0.075),
      barrelMat,
    );
    mag.position.set(0, -0.11, 0.19);
    mag.rotation.x = -0.18;
    root.add(mag);
  }

  if (isSniper) {
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.03, 0.28, 10), barrelMat);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.115, 0.18);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.02, 10), opticGlassMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.115, 0.32);
    root.add(scope, lens);
  } else if (!isLauncher) {
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.052, 0.095), barrelMat);
    optic.position.set(0, 0.098, 0.14);
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.032, 0.015), opticGlassMat);
    lens.position.set(0, 0.098, 0.185);
    root.add(optic, lens);
  }

  const tipZ = 0.16 + recLen * 0.5 + barrelLen;
  muzzle.position.set(0, 0.03, tipZ);
  root.add(muzzle);

  return { root, muzzle };
}

function addShoulderArmor(
  body: THREE.Group,
  style: CharacterBlueprint['shoulderStyle'],
  jacketMat: THREE.Material,
  vestMat: THREE.Material,
  gearMat: THREE.Material,
  accentMat: THREE.Material,
  emissiveMat: THREE.Material,
) {
  for (const s of [-1, 1] as const) {
    // Base sculpted deltoid
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.116, 12, 10), jacketMat);
    shoulder.scale.set(0.95, 0.96, 0.95);
    shoulder.position.set(s * 0.268, 0.62, 0);
    body.add(shoulder);

    if (style === 'heavy') {
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.28), gearMat);
      pauldron.position.set(s * 0.31, 0.66, 0);
      pauldron.rotation.z = s * -0.25;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 0.29), accentMat);
      trim.position.set(s * 0.39, 0.65, 0);
      body.add(pauldron, trim);
    } else if (style === 'winged') {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.26), vestMat);
      wing.position.set(s * 0.34, 0.69, -0.02);
      wing.rotation.z = s * 0.35;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.035, 0.06), emissiveMat);
      blade.position.set(s * 0.39, 0.72, 0.09);
      blade.rotation.z = s * 0.38;
      body.add(wing, blade);
    } else if (style === 'blades') {
      const guard = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 4), gearMat);
      guard.position.set(s * 0.33, 0.68, 0);
      guard.rotation.z = s * -0.65;
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.18, 0.19), emissiveMat);
      edge.position.set(s * 0.31, 0.69, 0);
      edge.rotation.z = s * -0.5;
      body.add(guard, edge);
    } else if (style === 'ice_spikes') {
      for (const zOff of [-0.08, 0, 0.08]) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.24, 5), emissiveMat);
        spike.position.set(s * 0.32, 0.72 + (zOff === 0 ? 0.05 : 0), zOff);
        spike.rotation.z = s * -0.45;
        body.add(spike);
      }
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.055, 8, 16, Math.PI), jacketMat);
      collar.position.set(0, 0.72, -0.06);
      collar.rotation.x = Math.PI / 2;
      body.add(collar);
    } else if (style === 'exo') {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.18), gearMat);
      bracket.position.set(s * 0.31, 0.69, -0.04);
      const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.16, 10), emissiveMat);
      coil.position.set(s * 0.34, 0.78, -0.04);
      body.add(bracket, coil);
    } else if (style === 'royal') {
      const mantle = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), accentMat);
      mantle.position.set(s * 0.295, 0.64, 0);
      mantle.rotation.z = s * -0.25;
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.022, 8, 18), emissiveMat);
      trim.position.set(s * 0.3, 0.62, 0);
      trim.rotation.x = Math.PI / 2;
      body.add(mantle, trim);
    } else if (style === 'cyber') {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.09, 0.22), vestMat);
      pad.position.set(s * 0.31, 0.66, 0);
      pad.rotation.z = s * -0.28;
      const neon = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.022, 0.225), emissiveMat);
      neon.position.set(s * 0.31, 0.695, 0);
      neon.rotation.z = s * -0.28;
      body.add(pad, neon);
    } else if (style === 'void_asymmetric') {
      if (s === -1) {
        // Left: Heavy Dimensional Blade Pauldron with energy crest
        const shell = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.24, 0.27), jacketMat);
        shell.position.set(-0.33, 0.68, 0);
        shell.rotation.z = 0.26;
        const crest = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.34, 0.16), emissiveMat);
        crest.position.set(-0.37, 0.77, 0.02);
        crest.rotation.z = 0.38;
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), emissiveMat);
        shard.position.set(-0.41, 0.88, 0.02);
        shard.scale.set(0.6, 1.4, 0.6);
        const goldRim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.018, 6, 16), accentMat);
        goldRim.rotation.y = Math.PI / 2;
        goldRim.position.set(-0.33, 0.64, 0);
        body.add(shell, crest, shard, goldRim);
      } else {
        // Right: Layered Kinetic Assault Pauldron with micro-thrusters
        const plateA = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.12, 0.25), jacketMat);
        plateA.position.set(0.32, 0.69, 0);
        plateA.rotation.z = -0.22;
        const plateB = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.09, 0.23), accentMat);
        plateB.position.set(0.34, 0.62, 0);
        plateB.rotation.z = -0.3;
        const vent = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, 0.18), emissiveMat);
        vent.position.set(0.39, 0.67, 0);
        body.add(plateA, plateB, vent);
      }
    } else if (style === 'dragon_king') {
      // Sculpted layered 3D dragon-scale pauldrons + curved shoulder horns + magma fissure core
      const basePauldron = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.16, 0.28), jacketMat);
      basePauldron.position.set(s * 0.32, 0.67, 0);
      basePauldron.rotation.z = s * -0.24;
      body.add(basePauldron);

      // 3 overlapping beveled dragon scale tiers
      for (let t = 0; t < 3; t++) {
        const tier = new THREE.Mesh(
          new THREE.BoxGeometry(0.18 - t * 0.018, 0.075, 0.25 - t * 0.025),
          t === 0 ? accentMat : vestMat,
        );
        tier.position.set(s * (0.33 + t * 0.015), 0.72 - t * 0.058, 0);
        tier.rotation.z = s * (-0.32 - t * 0.08);
        body.add(tier);
      }
      // Glowing thermal fissure underneath scales
      const fissure = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.024, 0.24), emissiveMat);
      fissure.position.set(s * 0.35, 0.635, 0);
      fissure.rotation.z = s * -0.35;
      // Swept draconic shoulder horn
      const hornA = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.22, 5), accentMat);
      hornA.position.set(s * 0.38, 0.82, -0.02);
      hornA.rotation.z = s * -0.58;
      hornA.rotation.x = -0.2;
      const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.12, 4), emissiveMat);
      hornTip.position.set(s * 0.45, 0.9, -0.05);
      hornTip.rotation.z = s * -0.72;
      hornTip.rotation.x = -0.24;
      body.add(fissure, hornA, hornTip);
    } else if (style === 'chrono_emperor') {
      // Unique stepped architectural prism pauldrons with white-gold bezels & floating crystal crests
      const lowerTier = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.095, 0.26), jacketMat);
      lowerTier.position.set(s * 0.31, 0.635, 0);
      lowerTier.rotation.z = s * -0.2;

      const midTier = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.085, 0.22), accentMat);
      midTier.position.set(s * 0.33, 0.705, 0);
      midTier.rotation.z = s * -0.28;

      const upperPrism = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.115, 0.12, 4), jacketMat);
      upperPrism.position.set(s * 0.355, 0.785, 0);
      upperPrism.rotation.y = Math.PI / 4;
      upperPrism.rotation.z = s * -0.34;

      const seamGlow = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.018, 0.235), emissiveMat);
      seamGlow.position.set(s * 0.325, 0.672, 0);
      seamGlow.rotation.z = s * -0.24;

      const floatingCap = new THREE.Mesh(new THREE.OctahedronGeometry(0.044, 0), emissiveMat);
      floatingCap.scale.set(0.65, 1.5, 0.65);
      floatingCap.position.set(s * 0.415, 0.89, 0);
      floatingCap.rotation.z = s * -0.35;

      body.add(lowerTier, midTier, upperPrism, seamGlow, floatingCap);
    } else if (style === 'nullx_supreme') {
      // Asymmetric Hacker Pauldrons: Left stacked angular cyber armor + floating data fin; Right command twin-vent + antenna
      if (s === -1) {
        const plateA = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.28), jacketMat);
        plateA.position.set(-0.32, 0.65, 0);
        plateA.rotation.z = 0.28;
        const plateB = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.24), vestMat);
        plateB.position.set(-0.35, 0.73, 0);
        plateB.rotation.z = 0.36;
        const circuitTrim = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.018, 0.26), emissiveMat);
        circuitTrim.position.set(-0.34, 0.695, 0);
        circuitTrim.rotation.z = 0.32;
        const floatFin = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.22, 0.09), accentMat);
        floatFin.position.set(-0.44, 0.86, -0.02);
        floatFin.rotation.z = 0.42;
        body.add(plateA, plateB, circuitTrim, floatFin);
      } else {
        const cmdShell = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.25), jacketMat);
        cmdShell.position.set(0.31, 0.655, 0);
        cmdShell.rotation.z = -0.22;
        const ventA = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.16), emissiveMat);
        ventA.position.set(0.33, 0.68, 0.04);
        ventA.rotation.z = -0.22;
        const ventB = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.018, 0.12), accentMat);
        ventB.position.set(0.34, 0.72, -0.02);
        ventB.rotation.z = -0.22;
        const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.26, 6), accentMat);
        antenna.position.set(0.38, 0.84, -0.08);
        const antennaTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 0), emissiveMat);
        antennaTip.position.set(0.38, 0.98, -0.08);
        body.add(cmdShell, ventA, ventB, antenna, antennaTip);
      }
    } else if (style === 'bloodbyte_supreme') {
      // BLOODBYTE X Massive Asymmetric Tank/Warlord Pauldrons
      if (s === -1) {
        const heavyBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.34), jacketMat);
        heavyBase.position.set(-0.36, 0.655, 0);
        heavyBase.rotation.z = 0.24;
        const upperTier = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.28), vestMat);
        upperTier.position.set(-0.4, 0.745, 0);
        upperTier.rotation.z = 0.32;
        const crimsonRidge = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.022, 0.3), emissiveMat);
        crimsonRidge.position.set(-0.38, 0.705, 0);
        crimsonRidge.rotation.z = 0.28;
        // Brutal swept shoulder spikes
        for (const zOff of [-0.08, 0.08]) {
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.18, 4), accentMat);
          sp.position.set(-0.48, 0.84, zOff);
          sp.rotation.z = 0.65;
          body.add(sp);
        }
        body.add(heavyBase, upperTier, crimsonRidge);
      } else {
        // Right cyber-command pauldron feeding into mechanical arm
        const servoMount = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.16, 8), vestMat);
        servoMount.rotation.z = Math.PI / 2;
        servoMount.position.set(0.32, 0.64, 0);
        const armorCap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.28), jacketMat);
        armorCap.position.set(0.35, 0.72, 0);
        armorCap.rotation.z = -0.2;
        const ventGlow = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.02, 0.2), emissiveMat);
        ventGlow.position.set(0.36, 0.675, 0);
        ventGlow.rotation.z = -0.2;
        const warFin = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.24, 0.1), accentMat);
        warFin.position.set(0.42, 0.85, -0.04);
        warFin.rotation.z = -0.32;
        body.add(servoMount, armorCap, ventGlow, warFin);
      }
    } else if (style === 'phantom_tactical') {
      // PHANTOM ELITE Sleek Layered Matte-Black Pauldrons with Brushed Silver Trim & Thin Violet Line
      const shoulderPod = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 10), vestMat);
      shoulderPod.position.set(s * 0.255, 0.62, 0);
      const upperArmor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.085, 0.24), jacketMat);
      upperArmor.position.set(s * 0.305, 0.675, 0);
      upperArmor.rotation.z = s * -0.24;
      const silverTrimPlate = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.024, 0.25), accentMat);
      silverTrimPlate.position.set(s * 0.315, 0.715, 0);
      silverTrimPlate.rotation.z = s * -0.26;
      const violetLine = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.01, 0.22), emissiveMat);
      violetLine.position.set(s * 0.312, 0.642, 0.01);
      violetLine.rotation.z = s * -0.24;
      body.add(shoulderPod, upperArmor, silverTrimPlate, violetLine);
    } else if (style === 'phantom_hood_coat') {
      // Layered charcoal-gray shoulder armor plates matching reference
      const grayPlateMat = new THREE.MeshStandardMaterial({
        color: '#2a2e39',
        roughness: 0.48,
        metalness: 0.45,
      });
      const plateA = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.055, 0.22), grayPlateMat);
      plateA.position.set(s * 0.285, 0.665, 0);
      plateA.rotation.z = s * -0.24;
      const plateB = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.042, 0.19), jacketMat);
      plateB.position.set(s * 0.305, 0.618, 0);
      plateB.rotation.z = s * -0.28;
      body.add(plateA, plateB);

      // Wide notched open trench coat lapels cradling the collar
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.24, 0.065), jacketMat);
      lapel.position.set(s * 0.118, 0.6, 0.128);
      lapel.rotation.z = s * -0.28;
      lapel.rotation.y = s * -0.25;
      const lapelTrim = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.21, 0.07), vestMat);
      lapelTrim.position.set(s * 0.095, 0.59, 0.132);
      lapelTrim.rotation.z = s * -0.28;
      body.add(lapel, lapelTrim);

      if (s === -1) {
        // Viewer's LEFT upper shoulder: crisp purple shield crest badge
        const crestBase = new THREE.Mesh(
          new THREE.CylinderGeometry(0.036, 0.024, 0.016, 6),
          new THREE.MeshStandardMaterial({ color: '#6b21a8', roughness: 0.35, metalness: 0.35 }),
        );
        crestBase.rotation.z = Math.PI / 2;
        crestBase.position.set(-0.348, 0.52, 0.015);
        const crestInner = new THREE.Mesh(
          new THREE.CylinderGeometry(0.024, 0.016, 0.018, 6),
          emissiveMat,
        );
        crestInner.rotation.z = Math.PI / 2;
        crestInner.position.set(-0.351, 0.52, 0.015);
        body.add(crestBase, crestInner);
      } else {
        // Viewer's RIGHT upper sleeve: small red tactical stripe tabs
        const redTabMat = new THREE.MeshStandardMaterial({
          color: '#b91c1c',
          emissive: new THREE.Color('#7f1d1d'),
          emissiveIntensity: 0.28,
          roughness: 0.52,
          metalness: 0.18,
        });
        const patchBg = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.075, 0.068), vestMat);
        patchBg.position.set(0.346, 0.52, 0.01);
        const redStripeA = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.056, 0.014), redTabMat);
        redStripeA.position.set(0.349, 0.52, -0.008);
        const redStripeB = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.044, 0.014), redTabMat);
        redStripeB.position.set(0.349, 0.52, 0.016);
        body.add(patchBg, redStripeA, redStripeB);
      }
    } else if (style === 'banzero_supreme') {
      // Sharp Angled Black-Chrome Pauldrons with Luminous Edge Blade & Micro Vent Slits
      const lowerPlate = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.1, 0.27), jacketMat);
      lowerPlate.position.set(s * 0.32, 0.65, 0);
      lowerPlate.rotation.z = s * -0.26;
      const razorBlade = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.055, 0.24), accentMat);
      razorBlade.position.set(s * 0.355, 0.72, 0);
      razorBlade.rotation.z = s * -0.38;
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.2, 4), jacketMat);
      fin.position.set(s * 0.42, 0.81, -0.02);
      fin.rotation.z = s * -0.45;
      const slitGlow = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.015, 0.25), emissiveMat);
      slitGlow.position.set(s * 0.335, 0.688, 0.01);
      slitGlow.rotation.z = s * -0.32;
      body.add(lowerPlate, razorBlade, fin, slitGlow);
    }
  }
}

let cachedCrimsonFangTex: {
  hexKneeTex: THREE.CanvasTexture;
  skullMaskTex: THREE.CanvasTexture;
  goldYBuckleTex: THREE.CanvasTexture;
} | null = null;

function getCrimsonFangTextures() {
  if (cachedCrimsonFangTex) return cachedCrimsonFangTex;

  // 1. Hexagonal tactical carbon-pearl weave for knee pads
  const kneeCanvas = document.createElement('canvas');
  kneeCanvas.width = 256;
  kneeCanvas.height = 256;
  const kctx = kneeCanvas.getContext('2d')!;
  kctx.fillStyle = '#dde3ea';
  kctx.fillRect(0, 0, 256, 256);
  kctx.strokeStyle = '#9aa6b5';
  kctx.lineWidth = 3;
  const r = 16;
  const h = Math.sin(Math.PI / 3) * r;
  for (let row = -1; row < 20; row++) {
    for (let col = -1; col < 14; col++) {
      const cx = col * r * 3 + (row % 2 ? r * 1.5 : 0);
      const cy = row * h;
      kctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        const px = cx + Math.cos(a) * (r - 2);
        const py = cy + Math.sin(a) * (r - 2);
        if (i === 0) kctx.moveTo(px, py);
        else kctx.lineTo(px, py);
      }
      kctx.closePath();
      kctx.fillStyle = (row + col) % 2 === 0 ? '#e8edf2' : '#cfd7e2';
      kctx.fill();
      kctx.stroke();
    }
  }
  const hexKneeTex = new THREE.CanvasTexture(kneeCanvas);
  hexKneeTex.colorSpace = THREE.SRGBColorSpace;
  hexKneeTex.wrapS = THREE.RepeatWrapping;
  hexKneeTex.wrapT = THREE.RepeatWrapping;

  // 2. Crisp cyber skull mask with neon-lime grinning teeth & side fangs
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = 256;
  maskCanvas.height = 192;
  const mctx = maskCanvas.getContext('2d')!;
  mctx.fillStyle = '#0d1014';
  mctx.fillRect(0, 0, 256, 192);
  // Dark emerald sculpted skull cheek zone
  const grad = mctx.createRadialGradient(128, 72, 16, 128, 86, 118);
  grad.addColorStop(0, '#1f5e2c');
  grad.addColorStop(0.65, '#12331b');
  grad.addColorStop(1, '#0b0e12');
  mctx.fillStyle = grad;
  mctx.beginPath();
  mctx.ellipse(128, 78, 96, 62, 0, 0, Math.PI * 2);
  mctx.fill();
  // Skull nasal cavity
  mctx.fillStyle = '#050806';
  mctx.beginPath();
  mctx.moveTo(128, 36);
  mctx.lineTo(148, 78);
  mctx.lineTo(132, 74);
  mctx.lineTo(128, 84);
  mctx.lineTo(124, 74);
  mctx.lineTo(108, 78);
  mctx.closePath();
  mctx.fill();
  // Neon-lime jaw grin plate
  mctx.fillStyle = '#4dff3d';
  mctx.shadowColor = '#3dff2b';
  mctx.shadowBlur = 14;
  mctx.beginPath();
  mctx.roundRect(62, 116, 132, 42, 10);
  mctx.fill();
  mctx.shadowBlur = 0;
  // Dark teeth slits
  mctx.fillStyle = '#0b190d';
  for (let i = 0; i < 6; i++) {
    mctx.fillRect(78 + i * 18, 120, 4, 34);
  }
  mctx.fillRect(68, 136, 120, 4);
  // Flaring toxic side fangs
  mctx.strokeStyle = '#6dff57';
  mctx.lineWidth = 9;
  mctx.lineCap = 'round';
  mctx.beginPath();
  mctx.moveTo(64, 124);
  mctx.lineTo(28, 86);
  mctx.moveTo(192, 124);
  mctx.lineTo(228, 86);
  mctx.stroke();
  const skullMaskTex = new THREE.CanvasTexture(maskCanvas);
  skullMaskTex.colorSpace = THREE.SRGBColorSpace;

  // 3. Brushed gold square belt buckle with crisp black Y emblem
  const buckleCanvas = document.createElement('canvas');
  buckleCanvas.width = 128;
  buckleCanvas.height = 128;
  const bctx = buckleCanvas.getContext('2d')!;
  const bg = bctx.createLinearGradient(0, 0, 128, 128);
  bg.addColorStop(0, '#facc15');
  bg.addColorStop(0.5, '#d49a24');
  bg.addColorStop(1, '#fde047');
  bctx.fillStyle = bg;
  bctx.fillRect(0, 0, 128, 128);
  bctx.strokeStyle = '#63430c';
  bctx.lineWidth = 10;
  bctx.strokeRect(8, 8, 112, 112);
  bctx.strokeStyle = '#111319';
  bctx.lineWidth = 14;
  bctx.lineCap = 'square';
  bctx.beginPath();
  bctx.moveTo(36, 30);
  bctx.lineTo(64, 68);
  bctx.lineTo(92, 30);
  bctx.moveTo(64, 68);
  bctx.lineTo(64, 102);
  bctx.stroke();
  const goldYBuckleTex = new THREE.CanvasTexture(buckleCanvas);
  goldYBuckleTex.colorSpace = THREE.SRGBColorSpace;

  cachedCrimsonFangTex = { hexKneeTex, skullMaskTex, goldYBuckleTex };
  return cachedCrimsonFangTex;
}

export function createHeroRig(opts: {
  skinId: string;
  pantsId?: string;
  pickaxeId?: string;
  backblingId?: string;
  gliderId?: string;
  wrapId?: string;
  showShadow?: boolean;
  isBot?: boolean;
  isPartyMember?: boolean;
  custom?: CharacterCustomization;
  _skipMix?: boolean;
}): HeroRig {
  const custom = opts.custom ?? {};
  const finalizePants = (rig: HeroRig): HeroRig => {
    if (!opts._skipMix && opts.pantsId && opts.pantsId !== 'pants_default') {
      applyCustomPantsToRig(rig, opts.pantsId);
    }
    return rig;
  };
  if (!opts._skipMix) {
    const baseTopId =
      custom.mixTopSkinId && COSMETIC_MAP[custom.mixTopSkinId] ? custom.mixTopSkinId : opts.skinId;
    const headId =
      custom.mixHeadSkinId && COSMETIC_MAP[custom.mixHeadSkinId] ? custom.mixHeadSkinId : opts.skinId;
    const pantsId =
      custom.mixPantsSkinId && COSMETIC_MAP[custom.mixPantsSkinId] ? custom.mixPantsSkinId : opts.skinId;
    const shoesId =
      custom.mixShoesSkinId && COSMETIC_MAP[custom.mixShoesSkinId] ? custom.mixShoesSkinId : opts.skinId;
    const needsMix =
      baseTopId !== opts.skinId ||
      headId !== baseTopId ||
      pantsId !== baseTopId ||
      shoesId !== baseTopId;
    if (needsMix) {
      return finalizePants(createMixedHeroRig(opts, baseTopId, headId, pantsId, shoesId));
    }
  }
  if (opts.skinId === 'skin_itachi') {
    return finalizePants(buildItachiHeroRig(opts));
  }
  if (opts.skinId === 'skin_naruto') {
    return finalizePants(buildNarutoHeroRig(opts));
  }
  if (opts.skinId === 'skin_white444') {
    return finalizePants(buildWhite444HeroRig(opts));
  }
  if (opts.skinId === 'skin_cosmic_bunny_zero') {
    return finalizePants(buildCosmicBunnyHeroRig(opts));
  }
  if (opts.skinId === 'skin_crimson_eclipse') {
    return finalizePants(buildCrimsonEclipseHeroRig(opts));
  }
  if (opts.skinId === 'skin_sahrawi_legend') {
    return finalizePants(buildSahrawiHeroRig(opts));
  }
  if (opts.skinId === 'skin_jallad') {
    return finalizePants(buildJalladHeroRig(opts));
  }
  if (opts.skinId === 'skin_brazili') {
    return finalizePants(buildBraziliHeroRig(opts));
  }
  if (opts.skinId === 'skin_qatilo') {
    return finalizePants(buildQatiloHeroRig(opts));
  }
  if (opts.skinId === 'skin_motawwer_evo') {
    return finalizePants(buildMotawwerHeroRig({ ...opts, customization: custom }));
  }
  if (opts.skinId === 'skin_criminal_red') {
    return finalizePants(buildCriminalHeroRig());
  }
  if (isElitePackSkin(opts.skinId)) {
    return finalizePants(buildElitePackHeroRig(opts.skinId));
  }
  const skin = COSMETIC_MAP[opts.skinId] ?? COSMETIC_MAP.skin_nova_vibe;
  const back = COSMETIC_MAP[opts.backblingId ?? 'back_wings_mini'] ?? COSMETIC_MAP.back_wings_mini;
  const glider = COSMETIC_MAP[opts.gliderId ?? 'glider_comet'] ?? COSMETIC_MAP.glider_comet;
  const bp = getCharacterBlueprint(opts.skinId, skin.primaryColor, skin.accentColor, custom);

  const vaultDef = VAULT_50_MAP[opts.skinId];
  const isVault50 = Boolean(vaultDef);
  const isVaultFemale = vaultDef?.gender === 'female';
  const effectiveAccent = custom.accentOverride || bp.accent;
  const effectiveHairColor = isVault50 && !isVaultFemale ? '#0b0f19' : custom.hairColor || bp.hair;
  const effectiveHairStyle: HairStyleId =
    isVault50 && !isVaultFemale
      ? bp.hairDefault === 'hood'
        ? 'hood'
        : 'short'
      : custom.hairStyle && custom.hairStyle !== 'default'
        ? custom.hairStyle
        : bp.hairDefault;
  const effectiveMask: MaskStyleId =
    isVault50
      ? 'cyber'
      : custom.maskStyle && custom.maskStyle !== 'default'
        ? custom.maskStyle
        : bp.maskDefault;
  const gloveStyle: GearStyleId = custom.gloveStyle ?? 'default';
  const bootStyle: GearStyleId = custom.bootStyle ?? 'default';
  const defaultExpression: FacialExpression = custom.expression ?? bp.defaultExpression;

  const skinBump = getSkinBumpTex();
  const fabricBump = getFabricBumpTex();
  const vaultArmorBump = isVault50 ? getArmorBumpTex() : null;
  const vaultArmorRough = isVault50 ? getArmorRoughTex() : null;
  const isSkeletonGod = opts.skinId === 'skin_skeleton_god';
  const skelVariant = custom.skinStyleVariant ?? 'dark_legend';
  const isOmegaVoid = opts.skinId === 'skin_omega_void';
  const voidVariant = (custom.skinStyleVariant as 'void_emperor' | 'celestial_overlord' | 'chaos_destroyer') ?? 'void_emperor';
  const isInfernusDragon = opts.skinId === 'skin_infernus_dragon';
  const rawDragonVar = custom.skinStyleVariant;
  const dragonVariant: 'infernus_fire' | 'frozen_dragon' | 'golden_emperor' =
    rawDragonVar === 'frozen_dragon' || rawDragonVar === 'golden_emperor' ? rawDragonVar : 'infernus_fire';
  const isChronovex = opts.skinId === 'skin_chronovex';
  const rawChronoVar = custom.skinStyleVariant;
  const chronoVariant: 'time_emperor' | 'frozen_time' | 'void_clock' =
    rawChronoVar === 'frozen_time' || rawChronoVar === 'void_clock' ? rawChronoVar : 'time_emperor';
  const isNullX = opts.skinId === 'skin_null_x';
  const rawNullXVar = custom.skinStyleVariant;
  const nullxVariant: 'nullx_overlord' | 'nullx_phantom' | 'nullx_godmode' =
    rawNullXVar === 'nullx_phantom' || rawNullXVar === 'nullx_godmode' ? rawNullXVar : 'nullx_overlord';
  const isBloodbyte = opts.skinId === 'skin_bloodbyte_x';
  const rawBbVar = custom.skinStyleVariant;
  const bloodbyteVariant: 'bloodbyte_war' | 'bloodbyte_phantom' | 'bloodbyte_apocalypse' =
    rawBbVar === 'bloodbyte_phantom' || rawBbVar === 'bloodbyte_apocalypse' ? rawBbVar : 'bloodbyte_war';
  const isPhantomElite = opts.skinId === 'skin_phantom_elite';
  const isPhantomHood = opts.skinId === 'skin_phantom_hood';
  const hoodPbr = isPhantomHood ? getPhantomHoodPbr() : null;
  const isBanZero = opts.skinId === 'skin_ban_zero';
  const isYoskiroMale = opts.skinId === 'skin_yoskiro';
  const isYoskiroQueen = opts.skinId === 'skin_yoskiro_queen';
  const isYoskiro = isYoskiroMale || isYoskiroQueen;
  const isHipHop = opts.skinId === 'skin_hiphop_legend';
  const isCrimsonFang = opts.skinId === 'skin_crimson_fang';
  const cfTex = isCrimsonFang ? getCrimsonFangTextures() : null;
  const hhPbr = isHipHop ? getHipHopPbr() : null;
  const rawHhVar = custom.skinStyleVariant;
  const hiphopVariant: HipHopVariantId =
    rawHhVar === 'hiphop_ice' ||
    rawHhVar === 'hiphop_fire' ||
    rawHhVar === 'hiphop_toxic' ||
    rawHhVar === 'hiphop_chrome'
      ? rawHhVar
      : 'hiphop_god';
  const hiphopPalette =
    hiphopVariant === 'hiphop_ice'
      ? {
          jacket: '#070f1a',
          trim: '#38bdf8',
          hoodLining: '#0ea5e9',
          capColor: '#07111e',
          capTrim: '#e0f2fe',
          chain: '#e2e8f0',
          eye: '#7dd3fc',
          aura: '#38bdf8',
          halo: '#7dd3fc',
          sneakerAccent: '#38bdf8',
          sneakerMid: '#e2e8f0',
          sneakerSole: '#0c4a6e',
          particle: '#bae6fd',
          smoke: '#0ea5e9',
          metal: 0.62,
          rough: 0.34,
          clearcoat: 0.58,
        }
      : hiphopVariant === 'hiphop_fire'
        ? {
            jacket: '#120608',
            trim: '#ef4444',
            hoodLining: '#dc2626',
            capColor: '#7f1d1d',
            capTrim: '#fb923c',
            chain: '#f59e0b',
            eye: '#f87171',
            aura: '#ef4444',
            halo: '#f97316',
            sneakerAccent: '#ef4444',
            sneakerMid: '#f59e0b',
            sneakerSole: '#450a0a',
            particle: '#f97316',
            smoke: '#292524',
            metal: 0.54,
            rough: 0.36,
            clearcoat: 0.52,
          }
        : hiphopVariant === 'hiphop_toxic'
          ? {
              jacket: '#07100a',
              trim: '#84cc16',
              hoodLining: '#22c55e',
              capColor: '#071209',
              capTrim: '#84cc16',
              chain: '#84cc16',
              eye: '#4ade80',
              aura: '#22c55e',
              halo: '#84cc16',
              sneakerAccent: '#84cc16',
              sneakerMid: '#14532d',
              sneakerSole: '#052e16',
              particle: '#bef264',
              smoke: '#16a34a',
              metal: 0.5,
              rough: 0.38,
              clearcoat: 0.48,
            }
          : hiphopVariant === 'hiphop_chrome'
            ? {
                jacket: '#1a1f29',
                trim: '#f8fafc',
                hoodLining: '#cbd5e1',
                capColor: '#161b24',
                capTrim: '#ffffff',
                chain: '#f8fafc',
                eye: '#ffffff',
                aura: '#e2e8f0',
                halo: '#ffffff',
                sneakerAccent: '#f8fafc',
                sneakerMid: '#94a3b8',
                sneakerSole: '#1e293b',
                particle: '#ffffff',
                smoke: '#94a3b8',
                metal: 0.96,
                rough: 0.1,
                clearcoat: 1.0,
              }
            : {
                jacket: '#09080f',
                trim: '#facc15',
                hoodLining: '#4c1d95',
                capColor: '#09080e',
                capTrim: '#facc15',
                chain: '#facc15',
                eye: '#c084fc',
                aura: '#a855f7',
                halo: '#c084fc',
                sneakerAccent: '#facc15',
                sneakerMid: '#eab308',
                sneakerSole: '#2e1065',
                particle: '#facc15',
                smoke: '#9333ea',
                metal: 0.58,
                rough: 0.34,
                clearcoat: 0.58,
              };
  const bzPbr = isBanZero ? getBanZeroPbr() : null;
  const rawBzVar = custom.skinStyleVariant;
  const banZeroVariant: 'banzero_original' | 'banzero_godmode' | 'banzero_shadow' =
    rawBzVar === 'banzero_godmode' || rawBzVar === 'banzero_shadow' ? rawBzVar : 'banzero_original';
  const banZeroPalette =
    banZeroVariant === 'banzero_godmode'
      ? {
          chromeDark: '#07060d',
          accentTrim: '#facc15',
          energyCore: '#a855f7',
          energySecondary: '#facc15',
          eyeColor: '#c084fc',
          coatColor: '#06050b',
        }
      : banZeroVariant === 'banzero_shadow'
        ? {
            chromeDark: '#040408',
            accentTrim: '#a855f7',
            energyCore: '#a855f7',
            energySecondary: '#c084fc',
            eyeColor: '#c084fc',
            coatColor: '#030306',
          }
        : {
            chromeDark: '#08090f',
            accentTrim: '#cbd5e1',
            energyCore: '#ef4444',
            energySecondary: '#a855f7',
            eyeColor: '#ef4444',
            coatColor: '#06070c',
          };
  const rawPhantomVar = custom.skinStyleVariant;
  const phantomVariant: 'phantom_elite' | 'phantom_shadow' | 'phantom_royal' =
    rawPhantomVar === 'phantom_shadow' || rawPhantomVar === 'phantom_royal' ? rawPhantomVar : 'phantom_elite';
  const armorBump = isSkeletonGod ? getArmorBumpTex() : null;
  const armorRough = isSkeletonGod ? getArmorRoughTex() : null;
  const voidBump = isOmegaVoid ? getVoidCircuitBumpTex() : null;
  const voidRough = isOmegaVoid ? getVoidChromeTex() : null;
  const dragonBump = isInfernusDragon ? getDragonScaleBumpTex() : null;
  const dragonRough = isInfernusDragon ? getDragonScaleRoughTex() : null;
  const chronoBump = isChronovex ? getChronoEngravedBumpTex() : null;
  const chronoRough = isChronovex ? getChronoEngravedRoughTex() : null;
  const nullxBump = isNullX ? getNullXCircuitBumpTex() : null;
  const nullxRough = isNullX ? getNullXChromeRoughTex() : null;
  const bbBump = isBloodbyte ? getBloodbyteCrackBumpTex() : null;
  const bbRough = isBloodbyte ? getBloodbyteChromeRoughTex() : null;
  const phantomBump = isPhantomElite ? getPhantomArmorBumpTex() : null;
  const phantomRough = isPhantomElite ? getPhantomSilverRoughTex() : null;
  const phantomPalette =
    phantomVariant === 'phantom_shadow'
      ? {
          armorMatte: '#08090e',
          armorSub: '#10121b',
          silverTrim: '#475569',
          energyLine: '#7e22ce',
          eyeColor: '#f8fafc',
          coatColor: '#07080c',
          smokeColor: '#1b1629',
        }
      : phantomVariant === 'phantom_royal'
        ? {
            armorMatte: '#0c0d13',
            armorSub: '#181a25',
            silverTrim: '#eab308',
            silverAccent: '#cbd5e1',
            energyLine: '#a855f7',
            eyeColor: '#c084fc',
            coatColor: '#0b0c12',
            smokeColor: '#9333ea',
          }
        : {
            armorMatte: '#0d0f17',
            armorSub: '#161925',
            silverTrim: '#cbd5e1',
            energyLine: '#9333ea',
            eyeColor: '#c084fc',
            coatColor: '#0a0b11',
            smokeColor: '#6b21a8',
          };
  const bbPalette =
    bloodbyteVariant === 'bloodbyte_phantom'
      ? {
          armorDark: '#0b0c14',
          armorPlate: '#64748b',
          accentTrim: '#c084fc',
          energyCore: '#a855f7',
          energySecondary: '#38bdf8',
          eyeColor: '#c084fc',
          capeColor: '#1e1b2e',
          wingColor: '#a855f7',
        }
      : bloodbyteVariant === 'bloodbyte_apocalypse'
        ? {
            armorDark: '#080605',
            armorPlate: '#1e1608',
            accentTrim: '#f59e0b',
            energyCore: '#ef4444',
            energySecondary: '#fbbf24',
            eyeColor: '#ef4444',
            capeColor: '#1f1207',
            wingColor: '#f59e0b',
          }
        : {
            armorDark: '#070406',
            armorPlate: '#1a070b',
            accentTrim: '#dc2626',
            energyCore: '#ef4444',
            energySecondary: '#f59e0b',
            eyeColor: '#ff2222',
            capeColor: '#160508',
            wingColor: '#dc2626',
          };
  const bbSecondaryMat = new THREE.MeshStandardMaterial({
    color: bbPalette.energySecondary,
    emissive: new THREE.Color(bbPalette.energySecondary),
    emissiveIntensity: 2.1,
    roughness: 0.14,
    metalness: 0.45,
  });
  const nullxPalette =
    nullxVariant === 'nullx_phantom'
      ? {
          armorDark: '#0b101b',
          armorPlate: '#8b99ad',
          accentTrim: '#7dd3fc',
          energyCore: '#38bdf8',
          energySecondary: '#818cf8',
          eyeLeft: '#38bdf8',
          eyeRight: '#c084fc',
          coatColor: '#0e172a',
          particleColor: '#38bdf8',
          wingColor: '#38bdf8',
        }
      : nullxVariant === 'nullx_godmode'
        ? {
            armorDark: '#07060c',
            armorPlate: '#171207',
            accentTrim: '#facc15',
            energyCore: '#facc15',
            energySecondary: '#a855f7',
            eyeLeft: '#a855f7',
            eyeRight: '#38bdf8',
            coatColor: '#09070e',
            particleColor: '#facc15',
            wingColor: '#a855f7',
          }
        : {
            armorDark: '#06070d',
            armorPlate: '#0e0b1a',
            accentTrim: '#a855f7',
            energyCore: '#a855f7',
            energySecondary: '#38bdf8',
            eyeLeft: '#c084fc',
            eyeRight: '#38bdf8',
            coatColor: '#07070e',
            particleColor: '#a855f7',
            wingColor: '#a855f7',
          };

  const chronoPalette =
    chronoVariant === 'frozen_time'
      ? {
          armorDark: '#233142',
          armorPlate: '#cbd5e1',
          accentTrim: '#7dd3fc',
          energyCore: '#38bdf8',
          energySecondary: '#0ea5e9',
          eyeColor: '#67e8f9',
          glassTint: '#7dd3fc',
          crystalColor: '#bae6fd',
          particleColor: '#38bdf8',
        }
      : chronoVariant === 'void_clock'
        ? {
            armorDark: '#07050f',
            armorPlate: '#140b29',
            accentTrim: '#c084fc',
            energyCore: '#a855f7',
            energySecondary: '#9333ea',
            eyeColor: '#d8b4fe',
            glassTint: '#a855f7',
            crystalColor: '#d8b4fe',
            particleColor: '#c084fc',
          }
        : {
            armorDark: '#090b12',
            armorPlate: '#121521',
            accentTrim: '#f5e6c4',
            energyCore: '#facc15',
            energySecondary: '#38bdf8',
            eyeColor: '#38bdf8',
            glassTint: '#38bdf8',
            crystalColor: '#c4b5fd',
            particleColor: '#facc15',
          };

  const dragonPalette =
    dragonVariant === 'frozen_dragon'
      ? {
          armorDark: '#1c2838',
          armorPlate: '#94a3b8',
          accentTrim: '#7dd3fc',
          energyCore: '#38bdf8',
          energySecondary: '#0284c7',
          eyeColor: '#38bdf8',
          wingMembrane: '#38bdf8',
          smokeColor: '#bae6fd',
        }
      : dragonVariant === 'golden_emperor'
        ? {
            armorDark: '#1c1406',
            armorPlate: '#eab308',
            accentTrim: '#fde047',
            energyCore: '#ffffff',
            energySecondary: '#f59e0b',
            eyeColor: '#ffffff',
            wingMembrane: '#facc15',
            smokeColor: '#fef08a',
          }
        : {
            armorDark: '#0f0607',
            armorPlate: '#1e0a0b',
            accentTrim: '#f59e0b',
            energyCore: '#ff2b1a',
            energySecondary: '#dc2626',
            eyeColor: '#ff1e1e',
            wingMembrane: '#ef4444',
            smokeColor: '#292524',
          };

  const voidPalette =
    voidVariant === 'celestial_overlord'
      ? {
          armorDark: '#080d16',
          armorPlate: '#111a2c',
          accentTrim: '#00f0ff',
          metalTrim: '#e2e8f0',
          energyCore: '#00f0ff',
          energySecondary: '#67e8f9',
          eyeColor: '#ffffff',
          hasWings: true,
          hasHalo: true,
          hasCape: false,
        }
      : voidVariant === 'chaos_destroyer'
        ? {
            armorDark: '#0a0305',
            armorPlate: '#160608',
            accentTrim: '#ff1744',
            metalTrim: '#ff5252',
            energyCore: '#ff1744',
            energySecondary: '#ff6d00',
            eyeColor: '#ff2a4b',
            hasWings: false,
            hasHalo: false,
            hasCape: true,
          }
        : {
            // void_emperor
            armorDark: '#050608',
            armorPlate: '#0b0d12',
            accentTrim: '#ffd700',
            metalTrim: '#ffd700',
            energyCore: '#00f0ff',
            energySecondary: '#ffd700',
            eyeColor: '#00f0ff',
            hasWings: false,
            hasHalo: true,
            hasCape: true,
          };

  const skelPalette =
    skelVariant === 'purple_god'
      ? {
          pauldron: '#a855f7',
          pauldronEmissive: '#7e22ce',
          trim: '#facc15',
          secondaryGlow: '#d8b4fe',
          armorDark: '#2a084e',
          armorPlate: '#3b0764',
        }
      : skelVariant === 'shadow_mythic'
        ? {
            pauldron: '#1e1b4b',
            pauldronEmissive: '#4c1d95',
            trim: '#22d3ee',
            secondaryGlow: '#8b5cf6',
            armorDark: '#060911',
            armorPlate: '#0f172a',
          }
        : {
            pauldron: '#c084fc',
            pauldronEmissive: '#a855f7',
            trim: '#d8b4fe',
            secondaryGlow: '#a855f7',
            armorDark: '#12151e',
            armorPlate: '#1a1e2a',
          };

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: bp.skin,
    bumpMap: isPhantomElite ? phantomBump : isBloodbyte ? bbBump : isNullX ? nullxBump : isChronovex ? chronoBump : isInfernusDragon ? dragonBump : isOmegaVoid ? voidBump : isSkeletonGod ? armorBump : skinBump,
    bumpScale: isPhantomElite ? 0.012 : isBloodbyte ? 0.018 : isNullX ? 0.015 : isChronovex ? 0.012 : isInfernusDragon ? 0.015 : isOmegaVoid ? 0.008 : isSkeletonGod ? 0.005 : 0.008,
    roughness: isPhantomElite ? 0.48 : isBloodbyte ? 0.16 : isNullX ? 0.14 : isChronovex ? 0.16 : isInfernusDragon ? 0.24 : isOmegaVoid ? 0.18 : isSkeletonGod ? 0.34 : 0.48,
    metalness: isPhantomElite ? 0.56 : isBloodbyte ? 0.94 : isNullX ? 0.96 : isChronovex ? 0.94 : isInfernusDragon ? 0.86 : isOmegaVoid ? 0.94 : isSkeletonGod ? 0.12 : 0.02,
    clearcoat: isPhantomElite ? 0.28 : isBloodbyte || isNullX || isChronovex || isInfernusDragon || isOmegaVoid ? 0.98 : isSkeletonGod ? 0.42 : 0.14,
    clearcoatRoughness: isPhantomElite ? 0.42 : isBloodbyte || isNullX || isChronovex || isInfernusDragon || isOmegaVoid ? 0.08 : isSkeletonGod ? 0.38 : 0.62,
  });
  const jacketMat: THREE.MeshStandardMaterial = isPhantomHood && hoodPbr
    ? new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        map: hoodPbr.coatAlbedo,
        normalMap: hoodPbr.coatNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: hoodPbr.coatRough,
        roughness: 0.9,
        metalness: 0.08,
        clearcoat: 0.06,
        side: THREE.DoubleSide,
      })
    : isPhantomElite
      ? new THREE.MeshPhysicalMaterial({
          color: phantomPalette.armorMatte,
          bumpMap: phantomBump,
          bumpScale: 0.015,
          roughnessMap: phantomRough,
          roughness: bp.jacketRough ?? 0.52,
          metalness: bp.jacketMetal ?? 0.44,
          clearcoat: 0.26,
          clearcoatRoughness: 0.45,
        })
    : isBloodbyte
    ? new THREE.MeshPhysicalMaterial({
        color: bp.jacket,
        bumpMap: bbBump,
        bumpScale: 0.028,
        roughnessMap: bbRough,
        roughness: bp.jacketRough ?? 0.14,
        metalness: bp.jacketMetal ?? 0.96,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      })
    : isNullX
    ? new THREE.MeshPhysicalMaterial({
        color: bp.jacket,
        bumpMap: nullxBump,
        bumpScale: 0.024,
        roughnessMap: nullxRough,
        roughness: bp.jacketRough ?? 0.11,
        metalness: bp.jacketMetal ?? 0.97,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      })
    : isChronovex
    ? new THREE.MeshPhysicalMaterial({
        color: bp.jacket,
        bumpMap: chronoBump,
        bumpScale: 0.02,
        roughnessMap: chronoRough,
        roughness: bp.jacketRough ?? 0.12,
        metalness: bp.jacketMetal ?? 0.96,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      })
    : isInfernusDragon
    ? new THREE.MeshPhysicalMaterial({
        color: bp.jacket,
        bumpMap: dragonBump,
        bumpScale: 0.026,
        roughnessMap: dragonRough,
        roughness: bp.jacketRough ?? 0.18,
        metalness: bp.jacketMetal ?? 0.92,
        clearcoat: 0.96,
        clearcoatRoughness: 0.12,
      })
    : isOmegaVoid
      ? new THREE.MeshPhysicalMaterial({
          color: bp.jacket,
          bumpMap: voidBump,
          bumpScale: 0.02,
          roughnessMap: voidRough,
          roughness: bp.jacketRough ?? 0.1,
          metalness: bp.jacketMetal ?? 0.96,
          clearcoat: 1.0,
          clearcoatRoughness: 0.08,
        })
      : isSkeletonGod
        ? new THREE.MeshPhysicalMaterial({
            color: bp.jacket,
            bumpMap: armorBump,
            bumpScale: 0.02,
            roughnessMap: armorRough,
            roughness: bp.jacketRough ?? 0.24,
            metalness: bp.jacketMetal ?? 0.85,
            clearcoat: 0.72,
            clearcoatRoughness: 0.22,
          })
        : isBanZero
          ? new THREE.MeshPhysicalMaterial({
              color: banZeroPalette.chromeDark,
              bumpMap: bzPbr?.chromeBump ?? null,
              bumpScale: 0.02,
              roughnessMap: bzPbr?.chromeRough ?? null,
              roughness: bp.jacketRough ?? 0.14,
              metalness: bp.jacketMetal ?? 0.96,
              clearcoat: 1.0,
              clearcoatRoughness: 0.08,
            })
        : isVault50
          ? new THREE.MeshPhysicalMaterial({
              color: bp.jacket,
              bumpMap: vaultArmorBump,
              bumpScale: 0.02,
              roughnessMap: vaultArmorRough,
              roughness: bp.jacketRough ?? 0.2,
              metalness: bp.jacketMetal ?? 0.9,
              clearcoat: 0.9,
              clearcoatRoughness: 0.14,
            })
        : new THREE.MeshStandardMaterial({
            color: bp.jacket,
            bumpMap: fabricBump,
            bumpScale: 0.015,
            roughness: bp.jacketRough ?? 0.78,
            metalness: bp.jacketMetal ?? 0.12,
          });
  const vestMat: THREE.MeshStandardMaterial = isPhantomElite
    ? new THREE.MeshPhysicalMaterial({
        color: phantomPalette.armorSub,
        bumpMap: phantomBump,
        bumpScale: 0.014,
        roughness: 0.48,
        metalness: 0.5,
        clearcoat: 0.3,
        clearcoatRoughness: 0.4,
      })
    : isBanZero
      ? new THREE.MeshPhysicalMaterial({
          color: bp.vest,
          bumpMap: bzPbr?.chromeBump ?? null,
          bumpScale: 0.018,
          roughness: 0.18,
          metalness: 0.94,
          clearcoat: 0.95,
        })
    : isChronovex
    ? new THREE.MeshPhysicalMaterial({
        color: bp.vest,
        bumpMap: chronoBump,
        bumpScale: 0.022,
        roughnessMap: chronoRough,
        roughness: 0.14,
        metalness: 0.95,
        clearcoat: 0.98,
        clearcoatRoughness: 0.09,
      })
    : isInfernusDragon
    ? new THREE.MeshPhysicalMaterial({
        color: bp.vest,
        bumpMap: dragonBump,
        bumpScale: 0.028,
        roughnessMap: dragonRough,
        roughness: 0.2,
        metalness: 0.9,
        clearcoat: 0.92,
        clearcoatRoughness: 0.14,
      })
    : isOmegaVoid
      ? new THREE.MeshPhysicalMaterial({
          color: bp.vest,
          bumpMap: voidBump,
          bumpScale: 0.024,
          roughnessMap: voidRough,
          roughness: 0.14,
          metalness: 0.95,
          clearcoat: 0.95,
          clearcoatRoughness: 0.1,
        })
      : isSkeletonGod
        ? new THREE.MeshPhysicalMaterial({
            color: bp.vest,
            bumpMap: armorBump,
            bumpScale: 0.026,
            roughnessMap: armorRough,
            roughness: 0.26,
            metalness: 0.88,
            clearcoat: 0.8,
            clearcoatRoughness: 0.18,
          })
        : isVault50
          ? new THREE.MeshPhysicalMaterial({
              color: bp.vest,
              bumpMap: vaultArmorBump,
              bumpScale: 0.022,
              roughnessMap: vaultArmorRough,
              roughness: 0.22,
              metalness: 0.88,
              clearcoat: 0.88,
              clearcoatRoughness: 0.16,
            })
        : new THREE.MeshStandardMaterial({
            color: bp.vest,
            bumpMap: fabricBump,
            bumpScale: 0.022,
            roughness: 0.66,
            metalness: 0.24,
          });
  const pantsMat: THREE.MeshStandardMaterial = isPhantomElite
    ? new THREE.MeshStandardMaterial({
        color: bp.pants,
        bumpMap: fabricBump,
        bumpScale: 0.012,
        roughness: 0.62,
        metalness: 0.34,
      })
    : isBanZero
      ? new THREE.MeshPhysicalMaterial({
          color: bp.pants,
          bumpMap: fabricBump,
          bumpScale: 0.015,
          roughness: 0.44,
          metalness: 0.58,
          clearcoat: 0.35,
        })
    : isChronovex
    ? new THREE.MeshPhysicalMaterial({
        color: bp.pants,
        bumpMap: chronoBump,
        bumpScale: 0.016,
        roughnessMap: chronoRough,
        roughness: 0.16,
        metalness: 0.92,
        clearcoat: 0.9,
        clearcoatRoughness: 0.12,
      })
    : isInfernusDragon
    ? new THREE.MeshPhysicalMaterial({
        color: bp.pants,
        bumpMap: dragonBump,
        bumpScale: 0.022,
        roughnessMap: dragonRough,
        roughness: 0.22,
        metalness: 0.88,
        clearcoat: 0.85,
        clearcoatRoughness: 0.16,
      })
    : isOmegaVoid
      ? new THREE.MeshPhysicalMaterial({
          color: bp.pants,
          bumpMap: voidBump,
          bumpScale: 0.016,
          roughnessMap: voidRough,
          roughness: 0.16,
          metalness: 0.92,
          clearcoat: 0.85,
          clearcoatRoughness: 0.14,
        })
      : isSkeletonGod
        ? new THREE.MeshPhysicalMaterial({
            color: bp.pants,
            bumpMap: armorBump,
            bumpScale: 0.018,
            roughness: 0.34,
            metalness: 0.78,
            clearcoat: 0.5,
            clearcoatRoughness: 0.28,
          })
        : isVault50
          ? new THREE.MeshPhysicalMaterial({
              color: bp.pants,
              bumpMap: vaultArmorBump,
              bumpScale: 0.016,
              roughness: 0.28,
              metalness: 0.82,
              clearcoat: 0.65,
              clearcoatRoughness: 0.2,
            })
        : new THREE.MeshStandardMaterial({
            color: bp.pants,
            bumpMap: fabricBump,
            bumpScale: 0.014,
            roughness: 0.84,
            metalness: 0.08,
          });
  const gearMat = new THREE.MeshStandardMaterial({
    color: isBanZero ? banZeroPalette.chromeDark : isPhantomElite ? phantomPalette.armorMatte : isChronovex ? chronoPalette.armorDark : isInfernusDragon ? dragonPalette.armorDark : isOmegaVoid ? voidPalette.armorDark : bp.gear,
    bumpMap: isBanZero && bzPbr ? bzPbr.chromeBump : isPhantomElite ? phantomBump : isChronovex ? chronoBump : isInfernusDragon ? dragonBump : isOmegaVoid ? voidBump : isSkeletonGod ? armorBump : null,
    bumpScale: isBanZero ? 0.016 : isPhantomElite ? 0.012 : isChronovex ? 0.016 : isInfernusDragon ? 0.02 : isOmegaVoid ? 0.014 : isSkeletonGod ? 0.012 : 0,
    roughness: isBanZero ? 0.2 : isPhantomElite ? 0.45 : isChronovex ? 0.16 : isInfernusDragon ? 0.22 : isOmegaVoid ? 0.18 : isSkeletonGod ? 0.38 : 0.52,
    metalness: isBanZero ? 0.94 : isPhantomElite ? 0.62 : isChronovex ? 0.94 : isInfernusDragon ? 0.9 : isOmegaVoid ? 0.92 : isSkeletonGod ? 0.68 : 0.46,
  });
  const pouchMat = new THREE.MeshStandardMaterial({
    color: isBanZero ? '#07080d' : isPhantomElite ? '#090a0f' : isChronovex ? chronoPalette.armorDark : isInfernusDragon ? dragonPalette.armorDark : isOmegaVoid ? voidPalette.armorDark : isSkeletonGod ? '#161922' : bp.gear,
    bumpMap: fabricBump,
    bumpScale: 0.018,
    roughness: 0.82,
    metalness: 0.14,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: isBanZero ? banZeroPalette.accentTrim : isPhantomElite ? phantomPalette.silverTrim : isChronovex ? chronoPalette.accentTrim : isInfernusDragon ? dragonPalette.accentTrim : isOmegaVoid ? voidPalette.accentTrim : isSkeletonGod ? skelPalette.pauldron : effectiveAccent,
    roughness: isBanZero ? 0.14 : isPhantomElite ? 0.18 : isChronovex ? 0.14 : isInfernusDragon ? 0.18 : isOmegaVoid ? 0.16 : isSkeletonGod ? 0.2 : 0.34,
    metalness: isBanZero || isPhantomElite || isChronovex || isInfernusDragon || isOmegaVoid ? 0.95 : isSkeletonGod ? 0.72 : 0.62,
  });
  const emissiveMat = new THREE.MeshStandardMaterial({
    color: isBanZero ? banZeroPalette.energyCore : isPhantomElite ? phantomPalette.energyLine : isChronovex ? chronoPalette.energyCore : isInfernusDragon ? dragonPalette.energyCore : isOmegaVoid ? voidPalette.energyCore : isSkeletonGod ? skelPalette.trim : effectiveAccent,
    emissive: new THREE.Color(
      isBanZero ? banZeroPalette.energyCore : isPhantomElite ? phantomPalette.energyLine : isChronovex ? chronoPalette.energySecondary : isInfernusDragon ? dragonPalette.energySecondary : isOmegaVoid ? voidPalette.energySecondary : isSkeletonGod ? skelPalette.secondaryGlow : effectiveAccent,
    ),
    emissiveIntensity: isBanZero ? 2.15 : isPhantomElite ? (phantomVariant === 'phantom_shadow' ? 1.15 : 1.55) : isChronovex ? 2.15 : isInfernusDragon ? 2.3 : isOmegaVoid ? 2.2 : isSkeletonGod ? 1.55 : bp.hasGlowingTrim ? 0.9 : 0.35,
    roughness: 0.12,
    metalness: 0.42,
  });
  const banZeroSecondaryMat = new THREE.MeshStandardMaterial({
    color: banZeroPalette.energySecondary,
    emissive: new THREE.Color(banZeroPalette.energySecondary),
    emissiveIntensity: 1.95,
    roughness: 0.12,
    metalness: 0.4,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: effectiveHairColor,
    bumpMap: fabricBump,
    bumpScale: 0.012,
    roughness: 0.72,
    metalness: 0.08,
  });
  const nullxSecondaryMat = new THREE.MeshStandardMaterial({
    color: nullxPalette.energySecondary,
    emissive: new THREE.Color(nullxPalette.energySecondary),
    emissiveIntensity: 2.25,
    roughness: 0.12,
    metalness: 0.42,
  });
  const helmetMat: THREE.MeshStandardMaterial = isBanZero
    ? new THREE.MeshPhysicalMaterial({
        color: bp.helmetColor,
        bumpMap: bzPbr?.chromeBump ?? null,
        bumpScale: 0.018,
        roughnessMap: bzPbr?.chromeRough ?? null,
        roughness: 0.12,
        metalness: 0.97,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      })
    : isPhantomElite
    ? new THREE.MeshPhysicalMaterial({
        color: bp.helmetColor,
        bumpMap: phantomBump,
        bumpScale: 0.015,
        roughnessMap: phantomRough,
        roughness: 0.38,
        metalness: 0.58,
        clearcoat: 0.42,
        clearcoatRoughness: 0.32,
      })
    : isBloodbyte
    ? new THREE.MeshPhysicalMaterial({
        color: bp.helmetColor,
        bumpMap: bbBump,
        bumpScale: 0.024,
        roughnessMap: bbRough,
        roughness: 0.11,
        metalness: 0.97,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
      })
    : isNullX
    ? new THREE.MeshPhysicalMaterial({
        color: bp.helmetColor,
        bumpMap: nullxBump,
        bumpScale: 0.02,
        roughnessMap: nullxRough,
        roughness: 0.09,
        metalness: 0.98,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
      })
    : isChronovex
    ? new THREE.MeshPhysicalMaterial({
        color: bp.helmetColor,
        bumpMap: chronoBump,
        bumpScale: 0.018,
        roughnessMap: chronoRough,
        roughness: 0.1,
        metalness: 0.98,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      })
    : isInfernusDragon
    ? new THREE.MeshPhysicalMaterial({
        color: bp.helmetColor,
        bumpMap: dragonBump,
        bumpScale: 0.025,
        roughnessMap: dragonRough,
        roughness: 0.16,
        metalness: 0.95,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      })
    : isOmegaVoid
      ? new THREE.MeshPhysicalMaterial({
          color: bp.helmetColor,
          bumpMap: voidBump,
          bumpScale: 0.02,
          roughnessMap: voidRough,
          roughness: 0.12,
          metalness: 0.98,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06,
        })
      : isSkeletonGod
        ? new THREE.MeshPhysicalMaterial({
            color: bp.helmetColor,
            bumpMap: armorBump,
            bumpScale: 0.018,
            roughness: 0.2,
            metalness: 0.9,
            clearcoat: 0.88,
            clearcoatRoughness: 0.16,
          })
        : isVault50
          ? new THREE.MeshPhysicalMaterial({
              color: bp.helmetColor,
              bumpMap: vaultArmorBump,
              bumpScale: 0.018,
              roughness: 0.16,
              metalness: 0.94,
              clearcoat: 0.95,
              clearcoatRoughness: 0.1,
            })
        : new THREE.MeshStandardMaterial({
            color: bp.helmetColor,
            roughness: 0.38,
            metalness: 0.52,
          });

  const group = new THREE.Group();
  if (isBanZero) {
    // Tall, athletic royal hacker silhouette
    group.scale.set(1.02, 1.07, 1.02);
  } else if (isBloodbyte) {
    // Broad, muscular imposing cyber warlord silhouette
    group.scale.set(1.06, 1.08, 1.06);
  } else if (isNullX) {
    // Commanding tall cyber god silhouette
    group.scale.set(1.03, 1.07, 1.03);
  } else if (isChronovex) {
    // Tall royal Chronovex silhouette presence
    group.scale.set(1.02, 1.05, 1.02);
  } else if (isPhantomElite) {
    // Sleek, athletic & imposing Phantom Elite silhouette
    group.scale.set(1.01, 1.05, 1.01);
  } else if (isYoskiroQueen) {
    // Sleek, agile & regal Female Empress YOSKIRO proportions
    group.scale.set(0.95, 1.03, 0.95);
  } else if (isVault50) {
    if (isVaultFemale) {
      group.scale.set(0.96, 1.03, 0.96);
    } else {
      group.scale.set(1.04, 1.06, 1.04);
    }
  }
  const body = new THREE.Group();
  body.position.y = 1.02;
  group.add(body);

  // Articulated Legs with customizable combat boots
  const buildLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * (isYoskiroQueen ? 0.132 : 0.145), 0.0, 0);

    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(isYoskiroQueen ? 0.092 : 0.106, 0.33, 8, 12),
      pantsMat,
    );
    thigh.position.y = -0.26;
    thigh.castShadow = true;
    leg.add(thigh);

    if (!isYoskiroQueen && !isHipHop && !isCrimsonFang) {
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.16, 0.13), isSkeletonGod ? pouchMat : vestMat);
      pocket.position.set(side * 0.1, -0.28, 0);
      leg.add(pocket);
    }

    if (isSkeletonGod) {
      // Sculpted thigh armor plate + glowing hip joint ring
      const hipRing = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.01, 6, 16), emissiveMat);
      hipRing.rotation.x = Math.PI / 2;
      hipRing.position.set(0, -0.09, 0);
      const thighPlate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.045), helmetMat);
      thighPlate.position.set(0, -0.26, 0.095);
      const pocketFlap = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.036, 0.136), gearMat);
      pocketFlap.position.set(side * 0.102, -0.21, 0);
      leg.add(hipRing, thighPlate, pocketFlap);
    }

    if (!isHipHop && !isCrimsonFang) {
      const knee = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.145, 0.145), isSkeletonGod ? helmetMat : gearMat);
      knee.position.set(0, -0.46, 0.052);
      leg.add(knee);
    }

    if (bp.hasGlowingTrim) {
      const kneeTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.162, isSkeletonGod ? 0.026 : 0.022, isSkeletonGod ? 0.03 : 0.025),
        emissiveMat,
      );
      kneeTrim.position.set(0, -0.42, 0.12);
      leg.add(kneeTrim);
      if (isSkeletonGod) {
        const kneeSeam = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.008, 6, 14), emissiveMat);
        kneeSeam.rotation.x = Math.PI / 2;
        kneeSeam.position.set(0, -0.49, 0);
        leg.add(kneeSeam);
      }
    }

    const shin = new THREE.Mesh(
      new THREE.CapsuleGeometry(isYoskiroQueen ? 0.072 : 0.085, 0.31, 8, 12),
      pantsMat,
    );
    shin.position.y = -0.66;
    shin.castShadow = true;
    leg.add(shin);

    if (isSkeletonGod) {
      const shinGreave = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.28, 0.048), helmetMat);
      shinGreave.position.set(0, -0.66, 0.072);
      const shinStrapA = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.094, 0.024, 12), gearMat);
      shinStrapA.position.y = -0.58;
      const shinStrapB = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.024, 12), gearMat);
      shinStrapB.position.y = -0.74;
      leg.add(shinGreave, shinStrapA, shinStrapB);
    }

    const bootScale = bootStyle === 'armored' ? 1.16 : bootStyle === 'stealth' ? 0.92 : 1.0;
    if (!isHipHop && !isCrimsonFang) {
      const bootShaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.088 * bootScale, 0.09 * bootScale, bootStyle === 'armored' ? 0.24 : 0.19, 12),
        isSkeletonGod ? helmetMat : bootStyle === 'stealth' ? vestMat : gearMat,
      );
      bootShaft.position.y = -0.84;
      leg.add(bootShaft);

      const bootFoot = new THREE.Mesh(
        new THREE.BoxGeometry(0.15 * bootScale, 0.11, 0.285 * bootScale),
        isSkeletonGod ? helmetMat : bootStyle === 'armored' ? gearMat : vestMat,
      );
      bootFoot.position.set(0, -0.95, 0.058);
      bootFoot.castShadow = true;
      leg.add(bootFoot);

      if (isSkeletonGod) {
        const toeCap = new THREE.Mesh(new THREE.BoxGeometry(0.145 * bootScale, 0.058, 0.09 * bootScale), gearMat);
        toeCap.position.set(0, -0.955, 0.165 * bootScale);
        const ankleCollar = new THREE.Mesh(new THREE.TorusGeometry(0.092 * bootScale, 0.012, 6, 14), gearMat);
        ankleCollar.rotation.x = Math.PI / 2;
        ankleCollar.position.set(0, -0.76, 0);
        leg.add(toeCap, ankleCollar);
      }

      const bootSole = new THREE.Mesh(
        new THREE.BoxGeometry(0.16 * bootScale, 0.04, 0.3 * bootScale),
        bootStyle === 'armored' ? accentMat : new THREE.MeshStandardMaterial({ color: '#0d0f12', roughness: 0.9 }),
      );
      bootSole.position.set(0, -1.005, 0.058);
      leg.add(bootSole);
    }

    if (isPhantomHood) {
      const strapMat = new THREE.MeshStandardMaterial({ color: '#3f181c', roughness: 0.65, metalness: 0.12 });
      const buckleMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.26, metalness: 0.9 });
      const thighStrap = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.013, 6, 16), strapMat);
      thighStrap.rotation.x = Math.PI / 2;
      thighStrap.rotation.y = side * 0.18;
      thighStrap.position.set(0, -0.17, 0);
      const pocketFlap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.042, 0.138), gearMat);
      pocketFlap.position.set(side * 0.102, -0.205, 0);
      const thighRibbon = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.18, 0.012), strapMat);
      thighRibbon.position.set(side * 0.13, -0.35, -0.02);
      thighRibbon.rotation.z = side * 0.12;
      const kneeRim = new THREE.Mesh(new THREE.BoxGeometry(0.164, 0.03, 0.155), buckleMat);
      kneeRim.position.set(0, -0.455, 0.055);
      const bootLace = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.145, 0.025), gearMat);
      bootLace.position.set(0, -0.84, 0.085);
      const treadA = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.018, 0.31), gearMat);
      treadA.position.set(0, -1.018, 0.058);
      leg.add(thighStrap, pocketFlap, thighRibbon, kneeRim, bootLace, treadA);
    }

    if (isHipHop) {
      // AAA REMASTER: Baggy Luxury Cargo Pants, Embroidered Crown Patches, Sleek Knee Pads & Multi-Part LEGEND SNEAKERS
      const cargoMat = new THREE.MeshPhysicalMaterial({
        color: '#0b0b11',
        normalMap: hhPbr?.fabricNormal ?? null,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughnessMap: hhPbr?.fabricRough ?? null,
        roughness: 0.78,
        metalness: 0.12,
      });
      const leatherMat = new THREE.MeshPhysicalMaterial({
        color: '#0b0b10',
        normalMap: hhPbr?.leatherNormal ?? null,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughnessMap: hhPbr?.leatherRough ?? null,
        roughness: 0.34,
        metalness: 0.25,
        clearcoat: hiphopPalette.clearcoat,
        clearcoatRoughness: 0.22,
      });
      const hhTrimMat = new THREE.MeshPhysicalMaterial({
        color: hiphopPalette.sneakerAccent,
        roughness: 0.16,
        metalness: 0.94,
        clearcoat: 0.9,
      });
      const hhMidsoleMat = new THREE.MeshPhysicalMaterial({
        color: hiphopPalette.sneakerMid,
        roughness: 0.22,
        metalness: hiphopVariant === 'hiphop_chrome' ? 0.96 : 0.72,
        clearcoat: 0.65,
      });
      const hhRubberSoleMat = new THREE.MeshStandardMaterial({
        color: hiphopPalette.sneakerSole,
        roughness: 0.85,
        metalness: 0.1,
      });
      const hhLineMat = new THREE.MeshStandardMaterial({
        color: hiphopPalette.trim,
        emissive: new THREE.Color(hiphopPalette.aura),
        emissiveIntensity: hiphopVariant === 'hiphop_god' ? 1.1 : 1.55,
        roughness: 0.18,
        metalness: 0.75,
      });
      const hhPatchMat = new THREE.MeshStandardMaterial({
        map: hhPbr?.crownPatchByVariant[hiphopVariant] ?? null,
        roughness: 0.42,
        metalness: 0.48,
      });

      // Athletic tapered baggy streetwear thigh & draped shin with cinched jogger cuff
      const baggyThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.142, 0.38, 16), cargoMat);
      baggyThigh.position.y = -0.24;
      baggyThigh.castShadow = true;
      const hipFold = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.016, 8, 18), cargoMat);
      hipFold.rotation.x = Math.PI / 2;
      hipFold.position.y = -0.37;
      const baggyShin = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.092, 0.34, 16), cargoMat);
      baggyShin.position.y = -0.62;
      baggyShin.castShadow = true;
      // Stacked streetwear ankle scrunch folds
      const scrunchA = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.015, 8, 18), cargoMat);
      scrunchA.rotation.x = Math.PI / 2;
      scrunchA.position.y = -0.74;
      const joggerCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.084, 0.06, 14), leatherMat);
      joggerCuff.position.y = -0.79;

      // Gusseted Dual Side Cargo Pockets + Metallic Zippers & Straps
      const upperCargo = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.19, 0.162), cargoMat);
      upperCargo.position.set(side * 0.132, -0.25, 0.01);
      upperCargo.castShadow = true;
      const upperFlap = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.042, 0.168), leatherMat);
      upperFlap.position.set(side * 0.136, -0.175, 0.01);
      const upperZip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.014, 0.156), hhTrimMat);
      upperZip.position.set(side * 0.138, -0.198, 0.01);
      const pocketStrap = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.022, 0.13), hhLineMat);
      pocketStrap.position.set(side * 0.136, -0.29, 0.01);

      const lowerCargo = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.135, 0.128), cargoMat);
      lowerCargo.position.set(side * 0.112, -0.6, 0.02);
      const lowerZip = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.012, 0.122), hhTrimMat);
      lowerZip.position.set(side * 0.116, -0.555, 0.02);

      // Embroidered Crown Patch on front thigh (matching reference artwork!)
      const crownPatch = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.095, 0.014), hhPatchMat);
      crownPatch.position.set(side * 0.015, -0.31, 0.136);
      crownPatch.rotation.y = side * 0.08;

      // Sculpted Streetwear Knee Pad with Metallic Frame & Subtle Style Piping
      const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.115, 0.065), leatherMat);
      kneePad.position.set(0, -0.455, 0.105);
      const kneeFrame = new THREE.Mesh(new THREE.BoxGeometry(0.154, 0.018, 0.07), hhTrimMat);
      kneeFrame.position.set(0, -0.41, 0.108);
      const kneePiping = new THREE.Mesh(new THREE.BoxGeometry(0.148, 0.014, 0.072), hhLineMat);
      kneePiping.position.set(0, -0.505, 0.108);

      // Side Vertical Accent Seam Stripe down the Cargo Leg
      const legStripe = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.62, 0.028), hhLineMat);
      legStripe.position.set(side * 0.132, -0.48, -0.02);

      // --- EXCLUSIVE LEGEND HIGH-TOP SNEAKERS (Multi-Part Sculpted Streetwear Masterpiece) ---
      const sneakerGroup = new THREE.Group();
      sneakerGroup.position.set(0, -0.82, 0.04);

      // 1. Ribbed Rubber Outsole Tread
      const outsole = new THREE.Mesh(new THREE.BoxGeometry(0.172, 0.028, 0.33), hhRubberSoleMat);
      outsole.position.set(0, -0.188, 0.026);
      // Forefoot & heel traction pods
      for (const pz of [-0.09, 0.02, 0.12]) {
        const pod = new THREE.Mesh(new THREE.BoxGeometry(0.176, 0.012, 0.045), hhTrimMat);
        pod.position.set(0, -0.201, pz);
        sneakerGroup.add(pod);
      }

      // 2. Sculpted Thick Streetwear Midsole + Glowing Heel Bubble Unit
      const midsole = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.052, 0.318), hhMidsoleMat);
      midsole.position.set(0, -0.154, 0.022);
      const heelUnit = new THREE.Mesh(new THREE.BoxGeometry(0.174, 0.028, 0.11), hhLineMat);
      heelUnit.position.set(0, -0.148, -0.068);
      sneakerGroup.add(outsole, midsole, heelUnit);

      // 3. Leather Quarter Body & Sculpted Curved Toe-Box
      const shoeBody = new THREE.Mesh(new THREE.BoxGeometry(0.154, 0.095, 0.27), leatherMat);
      shoeBody.position.set(0, -0.09, 0.008);
      shoeBody.castShadow = true;
      const toeBox = new THREE.Mesh(
        new THREE.CylinderGeometry(0.077, 0.077, 0.066, 14, 1, false, 0, Math.PI),
        hhTrimMat,
      );
      toeBox.rotation.y = Math.PI / 2;
      toeBox.scale.set(1.12, 1, 1);
      toeBox.position.set(0, -0.105, 0.11);
      const toeVamp = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.046, 0.11), hhTrimMat);
      toeVamp.position.set(0, -0.088, 0.09);
      toeVamp.rotation.x = 0.24;

      // 4. High-Top Padded Ankle Collar & Sculpted Heel Counter
      const highCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.092, 0.14, 14), leatherMat);
      highCollar.position.set(0, -0.015, -0.025);
      const collarRim = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.016, 8, 18), hhTrimMat);
      collarRim.rotation.x = Math.PI / 2;
      collarRim.position.set(0, 0.052, -0.025);
      const heelCounter = new THREE.Mesh(new THREE.BoxGeometry(0.158, 0.092, 0.05), hhTrimMat);
      heelCounter.position.set(0, -0.078, -0.108);

      // 5. Raised Sculpted Tongue with Metallic 'Y' Crest
      const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.135, 0.036), leatherMat);
      tongue.position.set(0, 0.02, 0.042);
      tongue.rotation.x = -0.22;
      const tongueGoldPlate = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.042, 0.018), hhTrimMat);
      tongueGoldPlate.position.set(0, 0.058, 0.056);
      tongueGoldPlate.rotation.x = -0.22;

      // 6. Criss-Cross 3D Detailed Shoelaces
      for (let l = 0; l < 4; l++) {
        const lace = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.012, 0.014), hhTrimMat);
        lace.position.set(0, -0.048 + l * 0.024, 0.11 - l * 0.016);
        lace.rotation.z = l % 2 === 0 ? 0.18 : -0.18;
        sneakerGroup.add(lace);
      }

      // 7. Outer Side Metallic 'Y' Emblem Badge
      const yBadgeGroup = new THREE.Group();
      yBadgeGroup.position.set(side * 0.081, -0.085, 0.01);
      yBadgeGroup.rotation.y = side * (Math.PI / 2);
      const ybStem = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.032, 0.01), hhTrimMat);
      ybStem.position.set(0, -0.012, 0);
      const ybL = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.028, 0.01), hhTrimMat);
      ybL.position.set(-0.011, 0.012, 0);
      ybL.rotation.z = 0.55;
      const ybR = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.028, 0.01), hhTrimMat);
      ybR.position.set(0.011, 0.012, 0);
      ybR.rotation.z = -0.55;
      yBadgeGroup.add(ybStem, ybL, ybR);

      sneakerGroup.add(
        shoeBody,
        toeBox,
        toeVamp,
        highCollar,
        collarRim,
        heelCounter,
        tongue,
        tongueGoldPlate,
        yBadgeGroup,
      );

      leg.add(
        baggyThigh,
        hipFold,
        baggyShin,
        scrunchA,
        joggerCuff,
        upperCargo,
        upperFlap,
        upperZip,
        pocketStrap,
        lowerCargo,
        lowerZip,
        crownPatch,
        kneePad,
        kneeFrame,
        kneePiping,
        legStripe,
        sneakerGroup,
      );
    }

    if (isOmegaVoid) {
      // High-precision black chrome thigh plates with glowing dimensional vector lines
      const thighArmor = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.28, 0.05), helmetMat);
      thighArmor.position.set(0, -0.26, 0.098);
      const thighVector = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.26, 0.052), emissiveMat);
      thighVector.position.set(0, -0.26, 0.1);
      const hipSocket = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.012, 6, 18), accentMat);
      hipSocket.rotation.x = Math.PI / 2;
      hipSocket.position.set(0, -0.09, 0);

      // Cyber greaves with anti-grav vents
      const shinArmor = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.29, 0.05), helmetMat);
      shinArmor.position.set(0, -0.66, 0.075);
      const shinGlow = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.28, 0.054), emissiveMat);
      shinGlow.position.set(0, -0.66, 0.076);

      // Combat boot anti-grav thruster vents on soles
      const thrusterPlate = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.02, 0.22), accentMat);
      thrusterPlate.position.set(0, -1.01, 0.06);
      const thrusterGlow = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.015, 0.18), emissiveMat);
      thrusterGlow.position.set(0, -1.02, 0.06);

      leg.add(thighArmor, thighVector, hipSocket, shinArmor, shinGlow, thrusterPlate, thrusterGlow);
    }

    if (isInfernusDragon) {
      // Sculpted layered dragon thigh scales + spiked knee spur + clawed combat boots
      for (let sc = 0; sc < 3; sc++) {
        const thighScale = new THREE.Mesh(new THREE.BoxGeometry(0.175 - sc * 0.01, 0.085, 0.045), helmetMat);
        thighScale.position.set(0, -0.17 - sc * 0.08, 0.095);
        thighScale.rotation.x = -0.16;
        leg.add(thighScale);
      }
      const kneeHorn = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.12, 4), accentMat);
      kneeHorn.position.set(0, -0.43, 0.13);
      kneeHorn.rotation.x = 0.65;
      const shinScale = new THREE.Mesh(new THREE.BoxGeometry(0.148, 0.28, 0.055), jacketMat);
      shinScale.position.set(0, -0.66, 0.075);
      const shinFissure = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.25, 0.06), emissiveMat);
      shinFissure.position.set(0, -0.66, 0.078);
      leg.add(kneeHorn, shinScale, shinFissure);
      for (const tx of [-0.045, 0, 0.045]) {
        const toeClaw = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.075, 4), accentMat);
        toeClaw.rotation.x = Math.PI / 2;
        toeClaw.position.set(tx, -0.97, 0.22);
        leg.add(toeClaw);
      }
    }

    if (isChronovex) {
      // Royal engraved black-chrome greaves & white-gold temporal trim
      const thighPlate = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.29, 0.048), helmetMat);
      thighPlate.position.set(0, -0.26, 0.098);
      const thighTrim = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.26, 0.054), accentMat);
      thighTrim.position.set(0, -0.26, 0.102);
      const thighGlow = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.24, 0.056), emissiveMat);
      thighGlow.position.set(side * 0.048, -0.26, 0.098);
      const hipBezel = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.011, 6, 18), accentMat);
      hipBezel.rotation.x = Math.PI / 2;
      hipBezel.position.set(0, -0.09, 0);

      const shinGuard = new THREE.Mesh(new THREE.BoxGeometry(0.146, 0.3, 0.052), helmetMat);
      shinGuard.position.set(0, -0.66, 0.075);
      const shinLine = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.28, 0.056), emissiveMat);
      shinLine.position.set(0, -0.66, 0.078);
      const bootRim = new THREE.Mesh(new THREE.BoxGeometry(0.164, 0.024, 0.295), accentMat);
      bootRim.position.set(0, -0.985, 0.06);
      leg.add(thighPlate, thighTrim, thighGlow, hipBezel, shinGuard, shinLine, bootRim);
    }

    if (isPhantomElite) {
      // Sleek matte-black armored thigh/shin greaves + brushed silver knee trim + futuristic combat boot collar
      const thighPlate = new THREE.Mesh(new THREE.BoxGeometry(0.156, 0.26, 0.042), helmetMat);
      thighPlate.position.set(0, -0.26, 0.092);
      const thighSilverStripe = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.22, 0.046), accentMat);
      thighSilverStripe.position.set(side * 0.042, -0.26, 0.094);
      const kneeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.148, 0.018, 0.032), accentMat);
      kneeTrim.position.set(0, -0.42, 0.118);
      const shinArmor = new THREE.Mesh(new THREE.BoxGeometry(0.136, 0.27, 0.046), helmetMat);
      shinArmor.position.set(0, -0.66, 0.072);
      const shinVioletLine = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.23, 0.05), emissiveMat);
      shinVioletLine.position.set(0, -0.66, 0.074);
      const bootSilverTrim = new THREE.Mesh(new THREE.BoxGeometry(0.156, 0.02, 0.292), accentMat);
      bootSilverTrim.position.set(0, -0.985, 0.058);
      leg.add(thighPlate, thighSilverStripe, kneeTrim, shinArmor, shinVioletLine, bootSilverTrim);
    }

    if (isBanZero) {
      const bzThighArmor = new THREE.Mesh(new THREE.BoxGeometry(0.162, 0.27, 0.046), helmetMat);
      bzThighArmor.position.set(0, -0.26, 0.094);
      const bzKneeGuard = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.058, 0.04), accentMat);
      bzKneeGuard.position.set(0, -0.43, 0.118);
      const bzShinArmor = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.29, 0.052), helmetMat);
      bzShinArmor.position.set(0, -0.66, 0.074);
      const bzShinNeon = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.25, 0.056), side < 0 ? emissiveMat : banZeroSecondaryMat);
      bzShinNeon.position.set(0, -0.66, 0.078);
      const bzBootCollar = new THREE.Mesh(new THREE.BoxGeometry(0.166, 0.024, 0.298), accentMat);
      bzBootCollar.position.set(0, -0.985, 0.06);
      leg.add(bzThighArmor, bzKneeGuard, bzShinArmor, bzShinNeon, bzBootCollar);
    }

    if (isVault50) {
      const vThighPlate = new THREE.Mesh(
        new THREE.BoxGeometry(isVaultFemale ? 0.148 : 0.168, 0.27, 0.048),
        helmetMat,
      );
      vThighPlate.position.set(0, -0.26, 0.096);
      const vKneeShield = new THREE.Mesh(new THREE.BoxGeometry(0.158, 0.064, 0.044), accentMat);
      vKneeShield.position.set(0, -0.43, 0.118);
      const vShinGreave = new THREE.Mesh(
        new THREE.BoxGeometry(isVaultFemale ? 0.128 : 0.148, 0.29, 0.05),
        helmetMat,
      );
      vShinGreave.position.set(0, -0.66, 0.074);
      const vShinGlow = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.24, 0.054), emissiveMat);
      vShinGlow.position.set(0, -0.66, 0.078);
      const vBootRim = new THREE.Mesh(new THREE.BoxGeometry(0.162, 0.024, 0.295), accentMat);
      vBootRim.position.set(0, -0.985, 0.06);
      leg.add(vThighPlate, vKneeShield, vShinGreave, vShinGlow, vBootRim);
    }

    if (isCrimsonFang && cfTex) {
      const cfWhiteCeramic = new THREE.MeshPhysicalMaterial({
        color: '#f1f5f9',
        roughness: 0.34,
        metalness: 0.18,
        clearcoat: 0.45,
        clearcoatRoughness: 0.25,
      });
      const cfCrimsonMat = new THREE.MeshPhysicalMaterial({
        color: '#c81e2f',
        roughness: 0.36,
        metalness: 0.32,
        clearcoat: 0.35,
      });
      const cfCrimsonGlow = new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: new THREE.Color('#dc2626'),
        emissiveIntensity: 0.75,
        roughness: 0.25,
        metalness: 0.4,
      });
      const cfSlateMetal = new THREE.MeshStandardMaterial({
        color: '#94a3b8',
        roughness: 0.32,
        metalness: 0.72,
      });
      const cfSoleBlack = new THREE.MeshStandardMaterial({
        color: '#101319',
        roughness: 0.85,
        metalness: 0.08,
      });
      const cfGoldMat = new THREE.MeshStandardMaterial({
        color: '#f5b921',
        roughness: 0.22,
        metalness: 0.94,
      });
      const cfHexKneeMat = new THREE.MeshStandardMaterial({
        map: cfTex.hexKneeTex,
        roughness: 0.55,
        metalness: 0.18,
      });

      // Fitted Crimson Thigh Straps
      const thighStrap = new THREE.Mesh(new THREE.TorusGeometry(0.111, 0.015, 8, 22), cfCrimsonMat);
      thighStrap.rotation.x = Math.PI / 2;
      thighStrap.position.set(0, -0.34, 0);
      thighStrap.scale.set(1.03, 1.0, 1.0);

      // Sleek Outer-Thigh Stabilizer Armor Holster + Crimson LED + Tucked Conduit Ribbon
      const holsterPlate = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.155, 0.058), cfWhiteCeramic);
      holsterPlate.position.set(side * 0.086, -0.25, 0.072);
      holsterPlate.rotation.y = side * 0.26;
      const holsterCap = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.036, 0.064), cfSlateMetal);
      holsterCap.position.set(side * 0.086, -0.175, 0.072);
      holsterCap.rotation.y = side * 0.26;
      const holsterLed = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.012), cfCrimsonGlow);
      holsterLed.position.set(side * 0.086, -0.215, 0.104);
      // Clean tucked hydraulic accent conduit along outer leg
      const cableCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.118, -0.31, 0.052),
        new THREE.Vector3(side * 0.132, -0.46, 0.032),
        new THREE.Vector3(side * 0.106, -0.62, 0.04),
      ]);
      const legConduit = new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 12, 0.01, 6, false), cfCrimsonMat);
      const conduitPin = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.028, 0.026), cfSlateMetal);
      conduitPin.position.set(side * 0.106, -0.62, 0.04);

      // Sculpted Hex-Weave Pearl-Grey Padded Knee Armor + Titanium Rim
      const kneeOuterRim = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.013, 8, 18), cfSlateMetal);
      kneeOuterRim.position.set(0, -0.465, 0.088);
      kneeOuterRim.scale.set(0.95, 1.05, 0.6);
      const kneeHexPad = new THREE.Mesh(new THREE.SphereGeometry(0.082, 16, 14), cfHexKneeMat);
      kneeHexPad.scale.set(0.92, 1.06, 0.56);
      kneeHexPad.position.set(0, -0.465, 0.09);

      // Slim lower shin crimson rib trim
      const shinStrip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.21, 0.02), cfCrimsonMat);
      shinStrip.position.set(side * 0.072, -0.67, 0.045);

      // Metallic Grey Ankle Collar
      const ankleCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.102, 0.078, 18), cfSlateMetal);
      ankleCollar.position.set(0, -0.79, 0.004);

      // Upgraded High-Top Futuristic Pearl-White Tactical Boots + Black Chunky Sole + Gold Heel Clip
      const bootGroup = new THREE.Group();
      bootGroup.position.set(0, -0.84, 0.01);
      const bootUpper = new THREE.Mesh(new THREE.BoxGeometry(0.162, 0.125, 0.285), cfWhiteCeramic);
      bootUpper.position.set(0, -0.07, 0.022);
      bootUpper.castShadow = true;
      const bootToe = new THREE.Mesh(new THREE.SphereGeometry(0.086, 16, 12), cfWhiteCeramic);
      bootToe.scale.set(0.96, 0.72, 1.18);
      bootToe.position.set(0, -0.082, 0.132);
      const bootMidStripe = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.022, 0.305), cfSlateMetal);
      bootMidStripe.position.set(0, -0.122, 0.036);
      const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.174, 0.044, 0.328), cfSoleBlack);
      bootSole.position.set(0, -0.15, 0.042);
      const bootToeSole = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.044, 16), cfSoleBlack);
      bootToeSole.position.set(0, -0.15, 0.145);
      // Brushed Gold Heel Emblem Tab
      const heelTab = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.042, 0.032), cfGoldMat);
      heelTab.position.set(side * 0.068, -0.062, -0.085);
      const heelRearClip = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.028, 0.032), cfCrimsonMat);
      heelRearClip.position.set(0, -0.105, -0.122);
      bootGroup.add(bootUpper, bootToe, bootMidStripe, bootSole, bootToeSole, heelTab, heelRearClip);

      leg.add(
        thighStrap,
        holsterPlate,
        holsterCap,
        holsterLed,
        legConduit,
        conduitPin,
        kneeOuterRim,
        kneeHexPad,
        shinStrip,
        ankleCollar,
        bootGroup,
      );
    }

    return leg;
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  body.add(leftLeg, rightLeg);

  // Pelvis & Tactical Utility Belt
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.265), pantsMat);
  pelvis.position.y = 0.04;
  pelvis.castShadow = true;
  pelvis.userData.isPelvis = true;
  body.add(pelvis);

  const dutyBelt = new THREE.Mesh(new THREE.BoxGeometry(0.455, 0.078, 0.29), isSkeletonGod ? helmetMat : gearMat);
  dutyBelt.position.y = 0.12;
  body.add(dutyBelt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.065, 0.032), bp.hasGlowingTrim ? emissiveMat : accentMat);
  buckle.position.set(0, 0.12, 0.155);
  body.add(buckle);

  if (isSkeletonGod) {
    const buckleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.082, 0.022), gearMat);
    buckleFrame.position.set(0, 0.12, 0.148);
    body.add(buckleFrame);
    for (const s of [-1, 1]) {
      const sideClip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.086, 0.08), pouchMat);
      sideClip.position.set(s * 0.228, 0.115, 0.04);
      body.add(sideClip);
    }
  }

  if (isOmegaVoid) {
    const voidBelt = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.082, 0.3), helmetMat);
    voidBelt.position.y = 0.12;
    const voidBuckleCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), emissiveMat);
    voidBuckleCore.position.set(0, 0.12, 0.162);
    body.add(voidBelt, voidBuckleCore);
  } else if (isInfernusDragon) {
    const dragonBelt = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.086, 0.31), helmetMat);
    dragonBelt.position.y = 0.12;
    const dragonBuckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), accentMat);
    dragonBuckle.scale.set(1.2, 0.9, 0.65);
    dragonBuckle.position.set(0, 0.12, 0.165);
    const buckleFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), emissiveMat);
    buckleFlame.position.set(0, 0.12, 0.184);
    body.add(dragonBelt, dragonBuckle, buckleFlame);
  } else if (isChronovex) {
    const chronoBelt = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.082, 0.3), helmetMat);
    chronoBelt.position.y = 0.12;
    const chronoRing = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.011, 8, 18), accentMat);
    chronoRing.position.set(0, 0.12, 0.158);
    const chronoJewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), emissiveMat);
    chronoJewel.position.set(0, 0.12, 0.166);
    body.add(chronoBelt, chronoRing, chronoJewel);
  } else if (isBloodbyte) {
    const bbBelt = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.34), helmetMat);
    bbBelt.position.y = 0.12;
    const bbBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.085, 0.048), accentMat);
    bbBuckle.position.set(0, 0.12, 0.175);
    const bbBuckleCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), emissiveMat);
    bbBuckleCore.position.set(0, 0.12, 0.195);
    body.add(bbBelt, bbBuckle, bbBuckleCore);
    // Hip energy batteries for back power cables
    for (const s of [-1, 1] as const) {
      const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.17, 6), helmetMat);
      cell.position.set(s * 0.26, 0.16, -0.14);
      const cellBand = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.008, 6, 6), emissiveMat);
      cellBand.rotation.x = Math.PI / 2;
      cellBand.position.set(s * 0.26, 0.19, -0.14);
      body.add(cell, cellBand);
    }
  } else if (isNullX) {
    const nxBelt = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.088, 0.31), helmetMat);
    nxBelt.position.y = 0.12;
    const nxBuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.036, 6), accentMat);
    nxBuckle.rotation.x = Math.PI / 2;
    nxBuckle.position.set(0, 0.12, 0.16);
    const nxBuckleCore = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.034, 0.04), nullxSecondaryMat);
    nxBuckleCore.rotation.z = Math.PI / 4;
    nxBuckleCore.position.set(0, 0.12, 0.166);
    body.add(nxBelt, nxBuckle, nxBuckleCore);
  } else if (isPhantomElite) {
    const pBelt = new THREE.Mesh(new THREE.BoxGeometry(0.445, 0.07, 0.29), helmetMat);
    pBelt.position.y = 0.12;
    const pBuckleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.062, 0.032), accentMat);
    pBuckleFrame.position.set(0, 0.12, 0.155);
    const pBuckleLine = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.014, 0.036), emissiveMat);
    pBuckleLine.position.set(0, 0.12, 0.16);
    body.add(pBelt, pBuckleFrame, pBuckleLine);
  } else if (isPhantomHood) {
    const hoodBelt = new THREE.Mesh(new THREE.BoxGeometry(0.455, 0.068, 0.295), gearMat);
    hoodBelt.position.y = 0.12;
    const hoodBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.064, 0.035), accentMat);
    hoodBuckle.position.set(0, 0.12, 0.156);
    const hipStrapMat = new THREE.MeshStandardMaterial({ color: '#3f181c', roughness: 0.65, metalness: 0.15 });
    for (const s of [-1, 1] as const) {
      const dropStrap = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.19, 0.022), hipStrapMat);
      dropStrap.position.set(s * 0.17, 0.04, 0.135);
      dropStrap.rotation.z = s * 0.58;
      const strapBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.028, 0.028), accentMat);
      strapBuckle.position.set(s * 0.12, 0.075, 0.145);
      strapBuckle.rotation.z = s * 0.58;
      body.add(dropStrap, strapBuckle);
    }
    body.add(hoodBelt, hoodBuckle);
  } else if (isBanZero) {
    const bzBelt = new THREE.Mesh(new THREE.BoxGeometry(0.465, 0.08, 0.305), helmetMat);
    bzBelt.position.y = 0.12;
    const bzBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.072, 0.038), accentMat);
    bzBuckle.position.set(0, 0.12, 0.162);
    const bzBuckleGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), emissiveMat);
    bzBuckleGem.position.set(0, 0.12, 0.184);
    body.add(bzBelt, bzBuckle, bzBuckleGem);
  } else if (isVault50) {
    const vBelt = new THREE.Mesh(new THREE.BoxGeometry(isVaultFemale ? 0.43 : 0.475, 0.082, 0.305), helmetMat);
    vBelt.position.y = 0.12;
    const vBeltTrim = new THREE.Mesh(new THREE.BoxGeometry(isVaultFemale ? 0.44 : 0.485, 0.018, 0.312), accentMat);
    vBeltTrim.position.y = 0.152;
    const vBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.076, 0.042), accentMat);
    vBuckle.position.set(0, 0.12, 0.16);
    const vBuckleCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), emissiveMat);
    vBuckleCore.position.set(0, 0.12, 0.184);
    body.add(vBelt, vBeltTrim, vBuckle, vBuckleCore);
  } else if (isCrimsonFang && cfTex) {
    // Sleek dark utility belt + Brushed Metallic Gold Square Buckle with Black 'Y' Emblem
    const cfBelt = new THREE.Mesh(
      new THREE.BoxGeometry(0.47, 0.072, 0.305),
      new THREE.MeshStandardMaterial({ color: '#141720', roughness: 0.65, metalness: 0.2 }),
    );
    cfBelt.position.y = 0.122;
    const cfBucklePlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.112, 0.096, 0.036),
      new THREE.MeshStandardMaterial({
        map: cfTex.goldYBuckleTex,
        roughness: 0.22,
        metalness: 0.88,
      }),
    );
    cfBucklePlate.position.set(0, 0.122, 0.165);
    body.add(cfBelt, cfBucklePlate);
  }
  let hiphopWaistChain: THREE.Group | null = null;
  let hiphopStrapL: THREE.Mesh | null = null;
  let hiphopStrapR: THREE.Mesh | null = null;
  if (isHipHop) {
    // Luxury Double-Buckle Leather Streetwear Belt + Hanging Waist Chains + Crossbody Hip Bag
    const hhBeltLeather = new THREE.MeshPhysicalMaterial({
      color: '#09090f',
      normalMap: hhPbr?.leatherNormal ?? null,
      roughness: 0.32,
      metalness: 0.25,
      clearcoat: 0.5,
    });
    const hhBeltMetal = new THREE.MeshPhysicalMaterial({
      color: hiphopPalette.chain,
      roughness: 0.12,
      metalness: 0.98,
      clearcoat: 1.0,
    });
    const hhBelt = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.082, 0.318), hhBeltLeather);
    hhBelt.position.y = 0.125;
    const hhBeltPiping = new THREE.Mesh(new THREE.BoxGeometry(0.495, 0.012, 0.322), hhBeltMetal);
    hhBeltPiping.position.y = 0.164;
    const hhBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.08, 0.044), hhBeltMetal);
    hhBuckle.position.set(0, 0.125, 0.166);
    const hhBuckleCenter = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.052, 0.048), hhBeltLeather);
    hhBuckleCenter.position.set(0, 0.125, 0.17);
    const hhBuckleY = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.036, 0.052), emissiveMat);
    hhBuckleY.position.set(0, 0.125, 0.172);
    body.add(hhBelt, hhBeltPiping, hhBuckle, hhBuckleCenter, hhBuckleY);

    // Double Draped Metallic Waist Chains hanging off the left hip (animated!)
    hiphopWaistChain = new THREE.Group();
    hiphopWaistChain.position.set(-0.22, 0.1, 0.09);
    for (const row of [0, 1]) {
      for (let i = 0; i < 9; i++) {
        const t = i / 8;
        const link = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.005, 6, 10), hhBeltMetal);
        link.position.set(
          -0.02 + Math.sin(t * Math.PI) * -0.045,
          -Math.sin(t * Math.PI) * (0.14 + row * 0.08) - row * 0.03,
          -0.02 - t * 0.18,
        );
        link.rotation.y = Math.PI / 2;
        link.rotation.x = i % 2 === 0 ? 0.55 : -0.55;
        hiphopWaistChain.add(link);
      }
    }
    body.add(hiphopWaistChain);

    // Animated Dangling Heavy Streetwear Cargo Utility Straps with Metallic Clasps
    const strapCloth = new THREE.MeshStandardMaterial({ color: '#101018', roughness: 0.62, metalness: 0.22 });
    const strapAccent = new THREE.MeshStandardMaterial({
      color: hiphopPalette.trim,
      emissive: new THREE.Color(hiphopPalette.aura),
      emissiveIntensity: 0.55,
      roughness: 0.2,
      metalness: 0.9,
    });
    hiphopStrapL = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.42, 0.016), strapCloth);
    hiphopStrapL.position.set(-0.24, -0.06, 0.055);
    const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.062, 0.022), strapAccent);
    tipL.position.set(0, -0.19, 0);
    hiphopStrapL.add(tipL);
    hiphopStrapR = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.46, 0.016), strapCloth);
    hiphopStrapR.position.set(0.24, -0.08, 0.05);
    const tipR = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.062, 0.022), strapAccent);
    tipR.position.set(0, -0.21, 0);
    hiphopStrapR.add(tipR);

    // Compact Sleek Black Leather Side/Crossbody Hip Bag (Right side, clear of chest Y medallion!)
    const crossBag = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.145, 0.175), hhBeltLeather);
    crossBag.position.set(0.268, 0.02, -0.02);
    const crossZip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.016, 0.16), hhBeltMetal);
    crossZip.position.set(0.27, 0.068, -0.02);
    body.add(hiphopStrapL, hiphopStrapR, crossBag, crossZip);
  }

  if (!isYoskiroQueen && !isVault50 && !isHipHop) {
    const holster = new THREE.Mesh(
      new THREE.BoxGeometry(0.065, 0.18, 0.11),
      isSkeletonGod || isOmegaVoid || isInfernusDragon || isChronovex || isNullX || isBloodbyte || isPhantomElite || isPhantomHood || isBanZero ? pouchMat : gearMat,
    );
    holster.position.set(0.24, -0.14, 0.02);
    body.add(holster);
  }

  // Sculpted Torso + Layered Ballistic Vest + Distinct Chest Core
  const torso = new THREE.Mesh(
    isYoskiroQueen
      ? new THREE.CylinderGeometry(0.205, 0.155, 0.54, 12)
      : new THREE.BoxGeometry(0.445, 0.54, 0.255),
    jacketMat,
  );
  if (isYoskiroQueen) torso.scale.set(1.0, 1.0, 0.68);
  torso.position.y = 0.42;
  torso.castShadow = true;
  body.add(torso);

  if (!isYoskiroQueen && !isCrimsonFang) {
    const plateCarrier = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.42, 0.302), vestMat);
    plateCarrier.position.y = 0.44;
    plateCarrier.castShadow = true;
    body.add(plateCarrier);
  }

  if (isCrimsonFang) {
    // UPGRADED CRIMSON BALLISTIC VEST + WHITE V-COLLAR + VIOLET CHEST OPTIC + SLING + DUAL SMG MAGS
    const cfVestMat = new THREE.MeshPhysicalMaterial({
      color: '#b91c2b',
      roughness: 0.36,
      metalness: 0.28,
      clearcoat: 0.32,
    });
    const cfWhiteTrim = new THREE.MeshPhysicalMaterial({
      color: '#f1f5f9',
      roughness: 0.34,
      metalness: 0.18,
      clearcoat: 0.45,
    });
    const cfDarkGear = new THREE.MeshStandardMaterial({
      color: '#11141b',
      roughness: 0.68,
      metalness: 0.22,
    });
    const cfPurpleCore = new THREE.MeshStandardMaterial({
      color: '#a855f7',
      emissive: new THREE.Color('#7c3aed'),
      emissiveIntensity: 1.9,
      roughness: 0.14,
      metalness: 0.35,
    });

    // Main sculpted athletic ballistic vest
    const vestCore = new THREE.Mesh(new THREE.BoxGeometry(0.445, 0.445, 0.308), cfVestMat);
    vestCore.position.set(0, 0.445, 0);
    vestCore.castShadow = true;
    const chestPlateFront = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.24, 0.036), cfVestMat);
    chestPlateFront.position.set(0, 0.515, 0.156);
    const sideCarbonL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.36, 0.26), cfDarkGear);
    sideCarbonL.position.set(-0.222, 0.425, 0);
    const sideCarbonR = sideCarbonL.clone();
    sideCarbonR.position.x = 0.222;
    const hemTrim = new THREE.Mesh(new THREE.BoxGeometry(0.452, 0.034, 0.314), cfWhiteTrim);
    hemTrim.position.set(0, 0.225, 0);

    // Crisp pearl-white V-collar framing neckline
    const vCollarL = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.185, 0.04), cfWhiteTrim);
    vCollarL.position.set(-0.068, 0.625, 0.158);
    vCollarL.rotation.z = 0.56;
    const vCollarR = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.185, 0.04), cfWhiteTrim);
    vCollarR.position.set(0.068, 0.625, 0.158);
    vCollarR.rotation.z = -0.56;

    // Upper-right Violet Optical Chest Sensor Core
    const opticRing = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.048, 0.032, 20), cfDarkGear);
    opticRing.rotation.x = Math.PI / 2;
    opticRing.position.set(-0.095, 0.525, 0.175);
    const opticLens = new THREE.Mesh(new THREE.SphereGeometry(0.034, 16, 12), cfPurpleCore);
    opticLens.scale.set(1, 1, 0.55);
    opticLens.position.set(-0.095, 0.525, 0.186);

    // White Chevron Patch on Upper Right Rib
    const patchBg = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.068, 0.018), cfWhiteTrim);
    patchBg.position.set(-0.155, 0.44, 0.172);
    const chevL = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.032, 0.022), cfVestMat);
    chevL.position.set(-0.163, 0.438, 0.175);
    chevL.rotation.z = 0.58;
    const chevR = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.032, 0.022), cfVestMat);
    chevR.position.set(-0.147, 0.438, 0.175);
    chevR.rotation.z = -0.58;

    // Diagonal Black Tactical Sling Strap
    const sling = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.52, 0.026), cfDarkGear);
    sling.position.set(-0.01, 0.49, 0.176);
    sling.rotation.z = 0.92;

    // Twin Matte-Black Tactical SMG Magazines slotted cleanly on front belly pouches
    for (const mx of [-0.075, 0.005]) {
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.135, 0.044), cfDarkGear);
      mag.position.set(mx, 0.27, 0.174);
      mag.rotation.z = mx < 0 ? 0.08 : -0.04;
      const magTip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.016, 0.048), cfWhiteTrim);
      magTip.position.set(mx, 0.335, 0.174);
      body.add(mag, magTip);
    }

    // Sleek 360° Rear Tactical Spine Pack
    const backPack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.056), cfWhiteTrim);
    backPack.position.set(0, 0.47, -0.172);
    const backSpine = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.28, 0.068), cfDarkGear);
    backSpine.position.set(0, 0.47, -0.176);
    const backGlow = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.16, 0.018), cfPurpleCore);
    backGlow.position.set(0, 0.49, -0.208);

    body.add(
      vestCore,
      chestPlateFront,
      sideCarbonL,
      sideCarbonR,
      hemTrim,
      vCollarL,
      vCollarR,
      opticRing,
      opticLens,
      patchBg,
      chevL,
      chevR,
      sling,
      backPack,
      backSpine,
      backGlow,
    );
  }

  if (isSkeletonGod) {
    // Sculpted beveled upper chest armor plate + lower abs ridges + back spine vents
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.21, 0.04), helmetMat);
    chestPlate.position.set(0, 0.54, 0.148);
    const chestBevelL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.42, 0.32), gearMat);
    chestBevelL.position.set(-0.215, 0.44, 0);
    const chestBevelR = chestBevelL.clone();
    chestBevelR.position.x = 0.215;
    const collarRim = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.045, 0.26), helmetMat);
    collarRim.position.set(0, 0.675, 0.01);
    const spinePlate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.04), helmetMat);
    spinePlate.position.set(0, 0.46, -0.156);
    body.add(chestPlate, chestBevelL, chestBevelR, collarRim, spinePlate);
    for (let i = 0; i < 3; i++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.018, 0.018), emissiveMat);
      vent.position.set(0, 0.55 - i * 0.085, -0.175);
      body.add(vent);
    }
  } else if (isOmegaVoid) {
    // Sculpted obsidian chrome chest carapace with recessed glowing energy cavity and royal collar
    const chestBevelL = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.26, 0.065), helmetMat);
    chestBevelL.position.set(-0.14, 0.53, 0.148);
    chestBevelL.rotation.z = 0.14;
    const chestBevelR = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.26, 0.065), helmetMat);
    chestBevelR.position.set(0.14, 0.53, 0.148);
    chestBevelR.rotation.z = -0.14;

    const royalCollar = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.028, 8, 22, Math.PI * 1.18), accentMat);
    royalCollar.position.set(0, 0.68, -0.02);
    royalCollar.rotation.x = Math.PI * 0.45;
    royalCollar.rotation.z = -Math.PI * 0.09;

    const cavityBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.088, 0.03, 16),
      new THREE.MeshBasicMaterial({ color: '#020205' }),
    );
    cavityBack.rotation.x = Math.PI / 2;
    cavityBack.position.set(0, 0.52, 0.145);

    const spineMatrix = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.38, 0.045), helmetMat);
    spineMatrix.position.set(0, 0.48, -0.16);
    body.add(chestBevelL, chestBevelR, royalCollar, cavityBack, spineMatrix);

    // Glowing cosmic rib veins & spine nodes
    for (let i = 0; i < 4; i++) {
      const yPos = 0.58 - i * 0.075;
      const spineNode = new THREE.Mesh(new THREE.OctahedronGeometry(0.02, 0), emissiveMat);
      spineNode.position.set(0, yPos, -0.185);
      body.add(spineNode);
      if (i < 3) {
        const ribL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.014, 0.024), emissiveMat);
        ribL.position.set(-0.125, yPos - 0.11, 0.158);
        ribL.rotation.z = -0.22;
        const ribR = ribL.clone();
        ribR.position.x = 0.125;
        ribR.rotation.z = 0.22;
        body.add(ribL, ribR);
      }
    }
  } else if (isInfernusDragon) {
    // Sculpted layered V-scale Dragon King breastplate + glowing thermal rib cracks + jagged dorsal spine fins
    for (const s of [-1, 1] as const) {
      const pecScale = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.24, 0.068), jacketMat);
      pecScale.position.set(s * 0.135, 0.54, 0.148);
      pecScale.rotation.z = s * -0.18;
      const pecTrim = new THREE.Mesh(new THREE.BoxGeometry(0.158, 0.022, 0.072), accentMat);
      pecTrim.position.set(s * 0.138, 0.62, 0.152);
      pecTrim.rotation.z = s * -0.18;
      const ribFissureA = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.018, 0.028), emissiveMat);
      ribFissureA.position.set(s * 0.135, 0.45, 0.16);
      ribFissureA.rotation.z = s * 0.24;
      const ribFissureB = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.016, 0.028), emissiveMat);
      ribFissureB.position.set(s * 0.12, 0.37, 0.16);
      ribFissureB.rotation.z = s * 0.24;
      body.add(pecScale, pecTrim, ribFissureA, ribFissureB);
    }
    const dragonCollar = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.032, 8, 20, Math.PI * 1.2), accentMat);
    dragonCollar.position.set(0, 0.69, -0.01);
    dragonCollar.rotation.x = Math.PI * 0.46;
    dragonCollar.rotation.z = -Math.PI * 0.1;
    body.add(dragonCollar);
    for (let i = 0; i < 4; i++) {
      const spineFin = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.1, 4), i % 2 === 0 ? accentMat : emissiveMat);
      spineFin.rotation.x = -Math.PI * 0.58;
      spineFin.position.set(0, 0.61 - i * 0.11, -0.18);
      body.add(spineFin);
    }
  } else if (isChronovex) {
    // Royal Black-Chrome & White-Gold Engraved Chest Armor + Imperial High Collar + Spine Chronometer
    for (const s of [-1, 1] as const) {
      const cuirass = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.25, 0.065), helmetMat);
      cuirass.position.set(s * 0.138, 0.535, 0.148);
      cuirass.rotation.z = s * -0.16;
      const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.018, 0.07), accentMat);
      goldTrim.position.set(s * 0.14, 0.635, 0.152);
      goldTrim.rotation.z = s * -0.16;
      const cyanPulse = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.014, 0.025), emissiveMat);
      cyanPulse.position.set(s * 0.135, 0.43, 0.16);
      cyanPulse.rotation.z = s * 0.18;
      body.add(cuirass, goldTrim, cyanPulse);
    }
    const royalCollar = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.026, 8, 24, Math.PI * 1.15), accentMat);
    royalCollar.position.set(0, 0.695, -0.02);
    royalCollar.rotation.x = Math.PI * 0.46;
    royalCollar.rotation.z = -Math.PI * 0.075;
    const spineBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.4, 0.042), helmetMat);
    spineBar.position.set(0, 0.48, -0.16);
    body.add(royalCollar, spineBar);
    for (let i = 0; i < 4; i++) {
      const node = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), i % 2 === 0 ? accentMat : emissiveMat);
      node.position.set(0, 0.6 - i * 0.085, -0.186);
      body.add(node);
    }
  } else if (isVault50) {
    // Sculpted Armored Cuirass Plates + Collar Guard + Back Spine Housing
    for (const s of [-1, 1] as const) {
      const pecPlate = new THREE.Mesh(
        new THREE.BoxGeometry(isVaultFemale ? 0.138 : 0.165, 0.25, 0.072),
        helmetMat,
      );
      pecPlate.position.set(s * (isVaultFemale ? 0.118 : 0.142), 0.535, 0.146);
      pecPlate.rotation.z = s * -0.16;
      const pecTrim = new THREE.Mesh(
        new THREE.BoxGeometry(isVaultFemale ? 0.142 : 0.168, 0.02, 0.076),
        accentMat,
      );
      pecTrim.position.set(s * (isVaultFemale ? 0.12 : 0.144), 0.635, 0.15);
      pecTrim.rotation.z = s * -0.16;
      const ribEnergy = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.015, 0.026), emissiveMat);
      ribEnergy.position.set(s * 0.13, 0.42, 0.162);
      ribEnergy.rotation.z = s * 0.18;
      body.add(pecPlate, pecTrim, ribEnergy);
    }
    const vCollar = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.026, 8, 22, Math.PI * 1.15), accentMat);
    vCollar.position.set(0, 0.692, -0.015);
    vCollar.rotation.set(Math.PI * 0.46, 0, -Math.PI * 0.075);
    const vSpinePlate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.38, 0.048), helmetMat);
    vSpinePlate.position.set(0, 0.48, -0.158);
    body.add(vCollar, vSpinePlate);
  }

  if (isOmegaVoid || isInfernusDragon || isChronovex || isVault50) {
    // Segmented abdominal armor scales / plates
    for (let i = 0; i < 3; i++) {
      const absPlate = new THREE.Mesh(new THREE.BoxGeometry(0.24 - i * 0.02, 0.046, 0.046), helmetMat);
      absPlate.position.set(0, 0.34 - i * 0.06, 0.154);
      const absTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.245 - i * 0.02, 0.012, 0.05),
        (isInfernusDragon || isChronovex || isVault50) && i === 1 ? emissiveMat : accentMat,
      );
      absTrim.position.set(0, 0.318 - i * 0.06, 0.156);
      body.add(absPlate, absTrim);
    }
  } else if (!isYoskiroQueen) {
    for (const mx of [-0.115, 0, 0.115]) {
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.13, 0.055), isSkeletonGod ? pouchMat : gearMat);
      pouch.position.set(mx, 0.33, 0.172);
      body.add(pouch);
      if (isSkeletonGod) {
        const flap = new THREE.Mesh(new THREE.BoxGeometry(0.089, 0.036, 0.06), gearMat);
        flap.position.set(mx, 0.382, 0.174);
        const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.02, 0.014), accentMat);
        clasp.position.set(mx, 0.365, 0.204);
        body.add(flap, clasp);
      }
    }
  }

  let coreGem: THREE.Mesh | null = null;
  let voidCoreMesh: THREE.Mesh | null = null;
  let voidInnerCore: THREE.Mesh | null = null;
  let voidGimbalRingA: THREE.Mesh | null = null;
  let voidGimbalRingB: THREE.Mesh | null = null;
  let dragonCoreMesh: THREE.Mesh | null = null;
  let chronoCoreMesh: THREE.Mesh | null = null;
  let chronoHandHour: THREE.Group | null = null;
  let chronoHandMinute: THREE.Group | null = null;
  let nullxCoreMesh: THREE.Mesh | null = null;
  let nullxCoreGyroA: THREE.Mesh | null = null;
  let nullxCoreGyroB: THREE.Mesh | null = null;
  let nullxPulseWave: THREE.Mesh | null = null;
  let bbCoreMesh: THREE.Mesh | null = null;
  let bbCoreGyro: THREE.Mesh | null = null;
  let bbPulseWave: THREE.Mesh | null = null;
  let phantomChestEmblem: THREE.Group | null = null;
  let phantomBackCircle: THREE.Group | null = null;

  if (isPhantomElite) {
    // Sleek Matte-Black Sculpted Chest Armor + Silver Ribs + Small Glowing Phantom Emblem + Fine Back Circuit Circle
    const chestArmor = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.29, 0.062), helmetMat);
    chestArmor.position.set(0, 0.515, 0.14);
    for (const s of [-1, 1] as const) {
      const collarRib = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.22, 0.068), accentMat);
      collarRib.position.set(s * 0.125, 0.52, 0.146);
      collarRib.rotation.z = s * -0.18;
      body.add(collarRib);
    }
    const stealthCollar = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.022, 8, 20, Math.PI * 1.15), helmetMat);
    stealthCollar.position.set(0, 0.695, -0.015);
    stealthCollar.rotation.x = Math.PI * 0.48;
    stealthCollar.rotation.z = -Math.PI * 0.075;
    const collarRim = new THREE.Mesh(new THREE.TorusGeometry(0.178, 0.008, 6, 20, Math.PI * 1.05), accentMat);
    collarRim.position.set(0, 0.708, -0.018);
    collarRim.rotation.x = Math.PI * 0.48;
    collarRim.rotation.z = -Math.PI * 0.025;
    body.add(chestArmor, stealthCollar, collarRim);

    // Compact glowing Phantom chest sigil (Diamond/Chevron crest; gold royal crest in Royal style)
    phantomChestEmblem = new THREE.Group();
    phantomChestEmblem.position.set(0, 0.53, 0.176);
    const sigilRing = new THREE.Mesh(
      new THREE.TorusGeometry(phantomVariant === 'phantom_royal' ? 0.056 : 0.044, 0.006, 6, 6),
      accentMat,
    );
    const sigilCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 0), emissiveMat);
    sigilCore.scale.set(0.75, 1.35, 0.4);
    phantomChestEmblem.add(sigilRing, sigilCore);
    if (phantomVariant === 'phantom_royal') {
      const crestTip = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.045, 4), accentMat);
      crestTip.position.y = 0.072;
      phantomChestEmblem.add(crestTip);
    }
    body.add(phantomChestEmblem);

    // Engraved back digital circuit circle & subtle Phantom symbol on the upper back
    phantomBackCircle = new THREE.Group();
    phantomBackCircle.position.set(0, 0.5, -0.162);
    const backOuterRing = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.006, 6, 24), accentMat);
    const backInnerRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.0045, 6, 24), emissiveMat);
    const backGlyph = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), emissiveMat);
    backGlyph.scale.set(0.75, 1.4, 0.3);
    phantomBackCircle.add(backOuterRing, backInnerRing, backGlyph);
    body.add(phantomBackCircle);
  }

  let banZeroCoreMesh: THREE.Mesh | null = null;
  let banZeroCoreRing: THREE.Mesh | null = null;
  let banZeroEyeMat: THREE.MeshBasicMaterial | null = null;
  if (isBanZero) {
    // Luxury Black-Chrome Chest Plate + Glowing BAN ZERO Emblem + Center Red Energy Heart
    const bzChest = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.34, 0.085), helmetMat);
    bzChest.position.set(0, 0.51, 0.13);
    const bzLogoMat = new THREE.MeshBasicMaterial({
      map: bzPbr?.chestLogoTex ?? null,
      transparent: true,
      opacity: 0.96,
    });
    const bzLogoBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.085), bzLogoMat);
    bzLogoBadge.position.set(0, 0.635, 0.178);
    const coreSocket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.084, 0.092, 0.036, 12),
      new THREE.MeshBasicMaterial({ color: '#030307' }),
    );
    coreSocket.rotation.x = Math.PI / 2;
    coreSocket.position.set(0, 0.49, 0.168);
    banZeroCoreRing = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.011, 8, 18), accentMat);
    banZeroCoreRing.position.set(0, 0.49, 0.184);
    banZeroCoreMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.044, 0),
      new THREE.MeshBasicMaterial({ color: banZeroPalette.energyCore }),
    );
    banZeroCoreMesh.position.set(0, 0.49, 0.194);
    body.add(bzChest, bzLogoBadge, coreSocket, banZeroCoreRing, banZeroCoreMesh);
  }

  if (isBloodbyte) {
    // Heavy Armored Chest Plate + Glowing Crimson War Core Reactor + Energy Cracks
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.09), helmetMat);
    chestPlate.position.set(0, 0.51, 0.13);
    const ribL = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.24, 0.07), accentMat);
    ribL.position.set(-0.14, 0.51, 0.165);
    ribL.rotation.z = 0.22;
    const ribR = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.24, 0.07), accentMat);
    ribR.position.set(0.14, 0.51, 0.165);
    ribR.rotation.z = -0.22;
    // Glowing diagonal armor energy cracks
    for (const [cx, cy, rz] of [[-0.17, 0.58, 0.45], [0.16, 0.44, -0.52]] as const) {
      const crack = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.012, 0.025), emissiveMat);
      crack.position.set(cx, cy, 0.176);
      crack.rotation.z = rz;
      body.add(crack);
    }
    const coreCasing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.115, 0.045, 8),
      new THREE.MeshBasicMaterial({ color: '#050203' }),
    );
    coreCasing.rotation.x = Math.PI / 2;
    coreCasing.position.set(0, 0.52, 0.172);
    bbCoreGyro = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 8), bbSecondaryMat);
    bbCoreGyro.position.set(0, 0.52, 0.194);
    bbCoreMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.048, 0),
      new THREE.MeshBasicMaterial({ color: bbPalette.energyCore }),
    );
    bbCoreMesh.position.set(0, 0.52, 0.205);
    bbPulseWave = new THREE.Mesh(
      new THREE.RingGeometry(0.088, 0.12, 8),
      new THREE.MeshBasicMaterial({
        color: bbPalette.energyCore,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    bbPulseWave.position.set(0, 0.52, 0.21);
    body.add(chestPlate, ribL, ribR, coreCasing, bbCoreGyro, bbCoreMesh, bbPulseWave);

    // Thick armored energy cables arcing from spine down to hip batteries
    for (const s of [-1, 1] as const) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.11, 0.72, -0.14),
        new THREE.Vector3(s * 0.28, 0.61, -0.27),
        new THREE.Vector3(s * 0.3, 0.34, -0.22),
        new THREE.Vector3(s * 0.26, 0.19, -0.14),
      ]);
      const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.018, 6, false), emissiveMat);
      body.add(cable);
    }
  }

  if (isNullX) {
    // Holographic Energy Heart in Chest (Hex Frame + Dual Gyro Rings + Core Cube + Pulse Wave!)
    const recessBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.105, 0.032, 6),
      new THREE.MeshBasicMaterial({ color: '#030308' }),
    );
    recessBack.rotation.x = Math.PI / 2;
    recessBack.position.set(0, 0.52, 0.156);
    const hexFrame = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.015, 6, 6), accentMat);
    hexFrame.position.set(0, 0.52, 0.172);
    nullxCoreGyroA = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.008, 6, 6), emissiveMat);
    nullxCoreGyroA.position.set(0, 0.52, 0.184);
    nullxCoreGyroB = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.006, 6, 8), nullxSecondaryMat);
    nullxCoreGyroB.position.set(0, 0.52, 0.188);
    nullxCoreMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.038, 0),
      new THREE.MeshBasicMaterial({ color: nullxVariant === 'nullx_godmode' ? '#fef08a' : nullxPalette.energyCore }),
    );
    nullxCoreMesh.position.set(0, 0.52, 0.194);
    nullxPulseWave = new THREE.Mesh(
      new THREE.RingGeometry(0.09, 0.115, 6),
      new THREE.MeshBasicMaterial({
        color: nullxPalette.energySecondary,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    nullxPulseWave.position.set(0, 0.52, 0.2);
    body.add(recessBack, hexFrame, nullxCoreGyroA, nullxCoreGyroB, nullxCoreMesh, nullxPulseWave);

    // Dual glowing cyber cables arcing from back collar down to waist reactor ports
    for (const s of [-1, 1] as const) {
      const cableCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.1, 0.72, -0.13),
        new THREE.Vector3(s * 0.24, 0.62, -0.26),
        new THREE.Vector3(s * 0.26, 0.36, -0.24),
        new THREE.Vector3(s * 0.16, 0.16, -0.16),
      ]);
      const cable = new THREE.Mesh(
        new THREE.TubeGeometry(cableCurve, 14, 0.013, 6, false),
        s < 0 ? emissiveMat : nullxSecondaryMat,
      );
      body.add(cable);
    }
  } else if (isChronovex) {
    // Floating Chronometer Heart in Chest with Dual Astrolabe Bezels & Ticking Clock Hands
    const dialBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.088, 0.026, 20),
      new THREE.MeshBasicMaterial({ color: '#030408' }),
    );
    dialBack.rotation.x = Math.PI / 2;
    dialBack.position.set(0, 0.52, 0.156);

    const outerBezel = new THREE.Mesh(new THREE.TorusGeometry(0.094, 0.016, 10, 24), accentMat);
    outerBezel.position.set(0, 0.52, 0.174);
    const innerDialRing = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.008, 8, 24), emissiveMat);
    innerDialRing.position.set(0, 0.52, 0.184);

    chronoCoreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), emissiveMat);
    chronoCoreMesh.position.set(0, 0.52, 0.194);

    chronoHandHour = new THREE.Group();
    chronoHandHour.position.set(0, 0.52, 0.192);
    const hourBar = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.044, 0.008), accentMat);
    hourBar.position.y = 0.02;
    chronoHandHour.add(hourBar);

    chronoHandMinute = new THREE.Group();
    chronoHandMinute.position.set(0, 0.52, 0.196);
    const minBar = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.062, 0.008), emissiveMat);
    minBar.position.y = 0.029;
    chronoHandMinute.add(minBar);

    body.add(dialBack, outerBezel, innerDialRing, chronoCoreMesh, chronoHandHour, chronoHandMinute);
  } else if (isInfernusDragon) {
    // Blazing Eternal Dragon Heart Furnace in Chest
    const cageRing = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.018, 8, 12), accentMat);
    cageRing.position.set(0, 0.52, 0.168);
    const innerFurnaceRing = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.01, 6, 18), emissiveMat);
    innerFurnaceRing.position.set(0, 0.52, 0.178);
    dragonCoreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), emissiveMat);
    dragonCoreMesh.position.set(0, 0.52, 0.184);
    body.add(cageRing, innerFurnaceRing, dragonCoreMesh);
  } else if (isOmegaVoid) {
    // Floating Cosmic Singularity Heart inside recessed chest cavity
    const housingRing = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.016, 10, 24), accentMat);
    housingRing.position.set(0, 0.52, 0.165);
    voidGimbalRingA = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.008, 8, 22), emissiveMat);
    voidGimbalRingA.position.set(0, 0.52, 0.185);
    voidGimbalRingB = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.006, 8, 18), accentMat);
    voidGimbalRingB.position.set(0, 0.52, 0.185);
    voidCoreMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.042, 0), emissiveMat);
    voidCoreMesh.position.set(0, 0.52, 0.188);
    voidInnerCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.024, 12, 12),
      new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    );
    voidInnerCore.position.set(0, 0.52, 0.188);
    body.add(housingRing, voidGimbalRingA, voidGimbalRingB, voidCoreMesh, voidInnerCore);
  } else if (bp.hasChestCore) {
    const coreRing = new THREE.Mesh(
      new THREE.TorusGeometry(isSkeletonGod ? 0.072 : 0.065, isSkeletonGod ? 0.018 : 0.015, 10, 24),
      isSkeletonGod ? helmetMat : gearMat,
    );
    coreRing.position.set(0, 0.52, isSkeletonGod ? 0.168 : 0.158);
    if (isSkeletonGod) {
      const innerHalo = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.008, 8, 20), emissiveMat);
      innerHalo.position.set(0, 0.52, 0.174);
      body.add(innerHalo);
    }
    coreGem = new THREE.Mesh(
      new THREE.OctahedronGeometry(isSkeletonGod ? 0.054 : 0.048, 0),
      emissiveMat,
    );
    coreGem.position.set(0, 0.52, isSkeletonGod ? 0.178 : 0.165);
    body.add(coreRing, coreGem);
  } else {
    const patch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.02), accentMat);
    patch.position.set(0, 0.56, 0.158);
    body.add(patch);
  }

  if (bp.hasGlowingTrim) {
    for (const s of [-1, 1]) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(isSkeletonGod || isOmegaVoid || isChronovex ? 0.024 : 0.022, isSkeletonGod || isOmegaVoid || isChronovex ? 0.38 : 0.36, 0.022),
        isChronovex ? accentMat : emissiveMat,
      );
      strip.position.set(s * 0.175, 0.46, isSkeletonGod || isOmegaVoid || isChronovex ? 0.168 : 0.156);
      body.add(strip);
      if (isSkeletonGod || isOmegaVoid || isChronovex) {
        const housing = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.4, 0.016), gearMat);
        housing.position.set(s * 0.175, 0.46, 0.158);
        body.add(housing);
      }
    }
  }

  if (isPhantomHood) {
    // Matte-black inner tactical shirt + diagonal leather chest harness & silver buckle
    const innerShirt = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.48, 0.275), vestMat);
    innerShirt.position.set(0, 0.44, 0.012);
    const strapMat = new THREE.MeshStandardMaterial({ color: '#1b1e26', roughness: 0.55, metalness: 0.22 });
    const diagStrap = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.56, 0.03), strapMat);
    diagStrap.position.set(-0.02, 0.49, 0.158);
    diagStrap.rotation.z = -0.68;
    const chestBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.044, 0.038), accentMat);
    chestBuckle.position.set(-0.045, 0.47, 0.165);
    chestBuckle.rotation.z = -0.68;
    body.add(innerShirt, diagStrap, chestBuckle);
  }

  let hiphopPendantPivot: THREE.Group | null = null;
  let hiphopJacketLeft: THREE.Group | null = null;
  let hiphopJacketRight: THREE.Group | null = null;
  let hiphopJacketBack: THREE.Group | null = null;
  let hiphopHoodPivot: THREE.Group | null = null;
  let hiphopBodyAccentMat: THREE.MeshStandardMaterial | null = null;

  if (isHipHop) {
    // AAA REMASTER: Oversized Luxury Leather & Technical Fabric Hooded Bomber Jacket
    // + Satin Contrast Hood Lining + Double Cuban Chain + Circular 3D 'Y' Medallion
    const hhJacketMat = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      map: hhPbr?.jacketByVariant[hiphopVariant] ?? null,
      normalMap: hhPbr?.leatherNormal ?? null,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: hhPbr?.leatherRough ?? null,
      roughness: hiphopPalette.rough,
      metalness: hiphopPalette.metal,
      clearcoat: hiphopPalette.clearcoat,
      clearcoatRoughness: 0.2,
    });
    const hhLeatherMat = new THREE.MeshPhysicalMaterial({
      color: hiphopPalette.jacket,
      normalMap: hhPbr?.leatherNormal ?? null,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughnessMap: hhPbr?.leatherRough ?? null,
      roughness: hiphopPalette.rough,
      metalness: hiphopPalette.metal,
      clearcoat: hiphopPalette.clearcoat,
      clearcoatRoughness: 0.22,
    });
    const hhHoodLiningMat = new THREE.MeshStandardMaterial({
      color: hiphopPalette.hoodLining,
      emissive: new THREE.Color(hiphopPalette.aura),
      emissiveIntensity: hiphopVariant === 'hiphop_chrome' ? 0.35 : 0.48,
      roughness: 0.45,
      metalness: hiphopVariant === 'hiphop_chrome' ? 0.88 : 0.28,
    });
    const innerTeeMat = new THREE.MeshStandardMaterial({ color: '#08080c', roughness: 0.82, metalness: 0.06 });
    const hhChainMat = new THREE.MeshPhysicalMaterial({
      color: hiphopPalette.chain,
      roughness: 0.1,
      metalness: 0.99,
      clearcoat: 1.0,
    });
    hiphopBodyAccentMat = new THREE.MeshStandardMaterial({
      color: hiphopPalette.trim,
      emissive: new THREE.Color(hiphopPalette.aura),
      emissiveIntensity: hiphopVariant === 'hiphop_god' ? 0.95 : 1.45,
      roughness: 0.15,
      metalness: 0.88,
    });
    const hhPatchMat = new THREE.MeshStandardMaterial({
      map: hhPbr?.sleeveLogoByVariant[hiphopVariant] ?? null,
      roughness: 0.36,
      metalness: 0.55,
    });

    // Ribbed black streetwear inner tee visible between open bomber lapels
    const innerTee = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.54, 0.29), innerTeeMat);
    innerTee.position.set(0, 0.44, 0.01);
    body.add(innerTee);

    // Sculpted Athletic Broad Shoulders (gives true AAA Hip Hop V-taper silhouette without exaggeration)
    for (const s of [-1, 1] as const) {
      const shoulderPad = new THREE.Mesh(
        new THREE.SphereGeometry(0.132, 16, 12),
        hhLeatherMat,
      );
      shoulderPad.scale.set(1.06, 0.72, 1.08);
      shoulderPad.position.set(s * 0.255, 0.655, 0.005);
      shoulderPad.castShadow = true;
      const shoulderPipe = new THREE.Mesh(
        new THREE.TorusGeometry(0.125, 0.009, 6, 18, Math.PI * 1.1),
        hiphopBodyAccentMat,
      );
      shoulderPipe.rotation.y = Math.PI / 2;
      shoulderPipe.rotation.z = -0.5;
      shoulderPipe.position.set(s * 0.245, 0.67, 0.005);
      body.add(shoulderPad, shoulderPipe);
    }

    // Draped Luxury Oversized Hoodie Hood behind neck with bright style satin inner lining!
    hiphopHoodPivot = new THREE.Group();
    hiphopHoodPivot.position.set(0, 0.72, -0.055);
    const hoodOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.195, 0.215, 0.19, 16, 1, true, Math.PI * 0.18, Math.PI * 1.64),
      hhLeatherMat,
    );
    hoodOuter.position.set(0, 0.04, 0.015);
    hoodOuter.rotation.y = Math.PI;
    hoodOuter.rotation.x = 0.24;
    const hoodInner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.175, 0.195, 0.17, 16, 1, true, Math.PI * 0.22, Math.PI * 1.56),
      hhHoodLiningMat,
    );
    hoodInner.position.set(0, 0.038, 0.02);
    hoodInner.rotation.y = Math.PI;
    hoodInner.rotation.x = 0.24;
    const hoodRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.186, 0.018, 10, 24, Math.PI * 1.48),
      hiphopBodyAccentMat,
    );
    hoodRim.rotation.x = Math.PI / 2 + 0.2;
    hoodRim.rotation.z = -Math.PI * 0.24;
    hoodRim.position.set(0, 0.115, 0.03);
    // Draped hood fold resting on upper back
    const hoodFold = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.11), hhLeatherMat);
    hoodFold.position.set(0, -0.06, -0.105);
    hoodFold.rotation.x = -0.35;
    hiphopHoodPivot.add(hoodOuter, hoodInner, hoodRim, hoodFold);
    body.add(hiphopHoodPivot);

    // Sculpted Open Bomber Front Panels, Angled Zip Pockets, Metallic Zipper Teeth & Chest Badges
    for (const s of [-1, 1] as const) {
      const jacketSide = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.54, 0.318), hhLeatherMat);
      jacketSide.position.set(s * 0.168, 0.455, 0.008);
      jacketSide.castShadow = true;
      // Glowing seam piping framing the lapels
      const lapelPipe = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.53, 0.034), hiphopBodyAccentMat);
      lapelPipe.position.set(s * 0.088, 0.455, 0.162);
      // Individual metallic zipper teeth along the open front edge
      for (let z = 0; z < 8; z++) {
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 0.024), hhChainMat);
        tooth.position.set(s * 0.095, 0.24 + z * 0.06, 0.168);
        body.add(tooth);
      }
      // Angled Zippered Lower Pocket + Metallic Pull Tab
      const pocketWelt = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.022, 0.026), hhChainMat);
      pocketWelt.position.set(s * 0.178, 0.32, 0.166);
      pocketWelt.rotation.z = s * -0.28;
      // Upper chest Crown + YOS embroidered patch (left side) / gold zipper flap (right side)
      if (s === 1) {
        const chestBadge = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.078, 0.016), hhPatchMat);
        chestBadge.position.set(s * 0.175, 0.565, 0.168);
        body.add(chestBadge);
      } else {
        const chestZip = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.022, 0.024), hhChainMat);
        chestZip.position.set(s * 0.175, 0.555, 0.168);
        body.add(chestZip);
      }
      body.add(jacketSide, lapelPipe, pocketWelt);
    }

    // Back Jacket Shell with Full 1024px Embroidered Crown + YOS Crest
    const jacketBack = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.54, 0.052), hhJacketMat);
    jacketBack.position.set(0, 0.455, -0.148);
    jacketBack.castShadow = true;
    // Quilted Ribbed Waist Hem Bar
    const ribbedHem = new THREE.Mesh(new THREE.BoxGeometry(0.505, 0.052, 0.326), hhLeatherMat);
    ribbedHem.position.set(0, 0.185, 0.005);
    const hemTrim = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.016, 0.33), hhChainMat);
    hemTrim.position.set(0, 0.166, 0.005);
    body.add(jacketBack, ribbedHem, hemTrim);

    // Animated Lower Open Bomber Jacket Tails (Smooth Cloth Physics, Clear of Thighs)
    const hhAccentRef = hiphopBodyAccentMat;
    const buildJacketFlap = (xPos: number, zPos: number, width: number, len: number, yRot: number) => {
      const piv = new THREE.Group();
      piv.position.set(xPos, 0.21, zPos);
      const flap = new THREE.Mesh(new THREE.BoxGeometry(width, len, 0.022), hhLeatherMat);
      flap.position.set(0, -len * 0.5, 0);
      flap.rotation.y = yRot;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.006, 0.022, 0.028), hhAccentRef);
      trim.position.set(0, -len + 0.012, 0);
      trim.rotation.y = yRot;
      piv.add(flap, trim);
      return piv;
    };
    hiphopJacketLeft = buildJacketFlap(-0.205, -0.02, 0.19, 0.32, 0.24);
    hiphopJacketRight = buildJacketFlap(0.205, -0.02, 0.19, 0.32, -0.24);
    hiphopJacketBack = buildJacketFlap(0, -0.168, 0.39, 0.35, 0);
    body.add(hiphopJacketLeft, hiphopJacketRight, hiphopJacketBack);

    // --- LAYERED DOUBLE CUBAN LINK CHAINS + SWINGING 3D CIRCULAR 'Y' MEDALLION ---
    // Tier 1: Tight Heavy Cuban Choker Chain
    const chokerGroup = new THREE.Group();
    chokerGroup.position.set(0, 0.695, 0.04);
    for (let i = 0; i < 12; i++) {
      const a = -1.2 + (i / 11) * 2.4;
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.007, 8, 12), hhChainMat);
      link.position.set(Math.sin(a) * 0.118, -Math.cos(a) * 0.032, Math.cos(a) * 0.122);
      link.rotation.y = a;
      link.rotation.x = i % 2 === 0 ? 0.55 : -0.55;
      chokerGroup.add(link);
    }
    body.add(chokerGroup);

    // Tier 2: Massive Oversized Royal Cuban Link Chain (14 Interlocked Links)
    const chainGroup = new THREE.Group();
    chainGroup.position.set(0, 0.655, 0.042);
    for (let i = 0; i < 14; i++) {
      const a = -1.28 + (i / 13) * 2.56;
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.01, 8, 14), hhChainMat);
      link.position.set(Math.sin(a) * 0.138, -Math.cos(a) * 0.102 - 0.02, Math.cos(a) * 0.138);
      link.rotation.y = a;
      link.rotation.x = i % 2 === 0 ? 0.58 : -0.58;
      chainGroup.add(link);
    }
    body.add(chainGroup);

    // Swinging Beveled Circular Framed 'Y' Medallion (Iconic Reference Centerpiece!)
    hiphopPendantPivot = new THREE.Group();
    hiphopPendantPivot.position.set(0, 0.545, 0.184);
    const bailRing = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.006, 8, 14), hhChainMat);
    const bezelOuter = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.012, 10, 24), hhChainMat);
    bezelOuter.position.set(0, -0.064, 0);
    const innerDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.016, 20),
      new THREE.MeshStandardMaterial({ color: '#07070c', roughness: 0.25, metalness: 0.72 }),
    );
    innerDisc.rotation.x = Math.PI / 2;
    innerDisc.position.set(0, -0.064, -0.002);
    // Bold 3D Metallic/Glowing 'Y' Emblem inside Medallion Frame
    const yStem = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.038, 0.022), hiphopBodyAccentMat);
    yStem.position.set(0, -0.079, 0.006);
    const yArmL = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.036, 0.022), hiphopBodyAccentMat);
    yArmL.position.set(-0.014, -0.052, 0.006);
    yArmL.rotation.z = 0.56;
    const yArmR = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.036, 0.022), hiphopBodyAccentMat);
    yArmR.position.set(0.014, -0.052, 0.006);
    yArmR.rotation.z = -0.56;
    hiphopPendantPivot.add(bailRing, bezelOuter, innerDisc, yStem, yArmL, yArmR);
    body.add(hiphopPendantPivot);
  }

  if (!isOmegaVoid && !isInfernusDragon && !isChronovex && !isPhantomHood && !isYoskiroQueen && !isHipHop) {
    const radioAntenna = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 6), gearMat);
    radioAntenna.position.set(-0.18, 0.74, -0.1);
    body.add(radioAntenna);
  }

  // Distinct Per-Character 3D Shoulder Armor
  if (isYoskiroQueen) {
    // Bespoke Valkyrie Empress shoulders built in the YOSKIRO section below
  } else if (isSkeletonGod) {
    const pauldronMat = new THREE.MeshPhysicalMaterial({
      color: skelPalette.pauldron,
      bumpMap: armorBump,
      bumpScale: 0.014,
      emissive: new THREE.Color(skelPalette.pauldronEmissive),
      emissiveIntensity: skelVariant === 'shadow_mythic' ? 0.28 : 0.36,
      roughness: 0.18,
      metalness: 0.72,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
    });
    for (const s of [-1, 1] as const) {
      // Inner armored deltoid socket + glowing shoulder joint seam
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.116, 16, 12), helmetMat);
      shoulder.scale.set(0.95, 0.96, 0.95);
      shoulder.position.set(s * 0.268, 0.62, 0);
      const jointGlow = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.01, 8, 18), emissiveMat);
      jointGlow.rotation.y = Math.PI / 2;
      jointGlow.position.set(s * 0.242, 0.62, 0);
      // Iconic large domed 3D purple metallic pauldron (matches reference silhouette)
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.156, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
        pauldronMat,
      );
      dome.position.set(s * 0.3, 0.642, 0);
      dome.rotation.z = s * -0.22;
      dome.castShadow = true;
      // Beveled lower lip rim
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.025, 10, 22), pauldronMat);
      rim.position.set(s * 0.305, 0.62, 0);
      rim.rotation.x = Math.PI / 2;
      rim.rotation.y = s * 0.22;
      // Subtle glowing trim ring beneath rim + upper crest ridge
      const trimRing = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.011, 8, 20), emissiveMat);
      trimRing.position.set(s * 0.304, 0.602, 0);
      trimRing.rotation.x = Math.PI / 2;
      trimRing.rotation.y = s * 0.22;
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.045, 0.22), accentMat);
      crest.position.set(s * 0.312, 0.77, 0);
      crest.rotation.z = s * -0.22;
      body.add(shoulder, jointGlow, dome, rim, trimRing, crest);
    }
  } else {
    addShoulderArmor(body, bp.shoulderStyle, jacketMat, vestMat, gearMat, accentMat, emissiveMat);
  }

  // Secondary Cloth Physics: Flowing Cape / Coat Tails + Omega Void Cape/Wings + Infernus Deployable Wings & Tail
  let capePivot: THREE.Group | null = null;
  let voidCapeRibbons: THREE.Mesh[] | null = null;
  let voidWings: THREE.Group | null = null;
  let dragonWingLeft: THREE.Group | null = null;
  let dragonWingRight: THREE.Group | null = null;
  let dragonTailSegments: THREE.Group[] | null = null;
  let chronoCrystals: THREE.Mesh[] | null = null;
  let nullxCoatLeft: THREE.Group | null = null;
  let nullxCoatRight: THREE.Group | null = null;
  let nullxWingLeft: THREE.Group | null = null;
  let nullxWingRight: THREE.Group | null = null;
  let bbCapeStrips: THREE.Group[] | null = null;
  let bbWingLeft: THREE.Group | null = null;
  let bbWingRight: THREE.Group | null = null;
  let phantomCoatLeft: THREE.Group | null = null;
  let phantomCoatRight: THREE.Group | null = null;
  let phantomCoatBack: THREE.Group | null = null;
  let hoodCoatLeft: THREE.Group | null = null;
  let hoodCoatRight: THREE.Group | null = null;
  let hoodCoatBack: THREE.Group | null = null;

  if (isPhantomHood && hoodPbr) {
    const coatClothMat = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      map: hoodPbr.coatAlbedo,
      normalMap: hoodPbr.coatNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: hoodPbr.coatRough,
      roughness: 0.9,
      metalness: 0.06,
      side: THREE.DoubleSide,
    });
    const makeCoatFlap = (xPos: number, zPos: number, width: number, len: number, yRot: number, zFlare: number) => {
      const piv = new THREE.Group();
      piv.position.set(xPos, 0.22, zPos);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(width, len, 0.018), coatClothMat);
      panel.position.set(0, -len * 0.5, -0.015);
      panel.rotation.y = yRot;
      panel.rotation.z = zFlare;
      panel.castShadow = true;
      const lowerSeam = new THREE.Mesh(new THREE.BoxGeometry(width * 0.98, 0.022, 0.022), coatClothMat);
      lowerSeam.position.set(Math.sin(-zFlare) * len * 0.04, -len + 0.012, -0.016);
      lowerSeam.rotation.y = yRot;
      lowerSeam.rotation.z = zFlare;
      piv.add(panel, lowerSeam);
      return piv;
    };
    hoodCoatLeft = makeCoatFlap(-0.22, -0.06, 0.24, 0.92, 0.34, -0.24);
    hoodCoatRight = makeCoatFlap(0.22, -0.06, 0.24, 0.92, -0.34, 0.24);
    hoodCoatBack = makeCoatFlap(0, -0.155, 0.34, 0.95, 0, 0);
    body.add(hoodCoatLeft, hoodCoatRight, hoodCoatBack);
  }

  if (isPhantomElite) {
    // Sleek Mid-Length Split Tactical Black Coat (natural tailored silhouette, subtle silver inner hem)
    const pCoatMat = new THREE.MeshPhysicalMaterial({
      color: phantomPalette.coatColor,
      bumpMap: fabricBump,
      bumpScale: 0.015,
      roughness: 0.66,
      metalness: 0.22,
      side: THREE.DoubleSide,
    });
    const buildCoatWing = (xPos: number, width: number, len: number, yRot: number) => {
      const piv = new THREE.Group();
      piv.position.set(xPos, 0.2, -0.155);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(width, len, 0.014), pCoatMat);
      panel.position.set(0, -len * 0.5, -0.016);
      panel.rotation.y = yRot;
      const fineHem = new THREE.Mesh(new THREE.BoxGeometry(width + 0.004, 0.016, 0.018), accentMat);
      fineHem.position.set(0, -len + 0.008, -0.018);
      fineHem.rotation.y = yRot;
      piv.add(panel, fineHem);
      return piv;
    };
    phantomCoatLeft = buildCoatWing(-0.145, 0.17, 0.64, -0.16);
    phantomCoatRight = buildCoatWing(0.145, 0.17, 0.64, 0.16);
    phantomCoatBack = buildCoatWing(0, 0.24, 0.68, 0);
    body.add(phantomCoatLeft, phantomCoatRight, phantomCoatBack);
  }

  let banZeroCoatLeft: THREE.Group | null = null;
  let banZeroCoatRight: THREE.Group | null = null;
  let banZeroCoatBack: THREE.Group | null = null;
  if (isBanZero) {
    // Long Animated Black Coat with Subtle Chrome/Neon Hem & Cloth Physics
    const bzCoatMat = new THREE.MeshPhysicalMaterial({
      color: banZeroPalette.coatColor,
      bumpMap: fabricBump,
      bumpScale: 0.016,
      roughness: 0.56,
      metalness: 0.28,
      side: THREE.DoubleSide,
    });
    const buildBzCoatFlap = (xPos: number, width: number, len: number, yRot: number) => {
      const piv = new THREE.Group();
      piv.position.set(xPos, 0.2, -0.155);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(width, len, 0.015), bzCoatMat);
      panel.position.set(0, -len * 0.5, -0.018);
      panel.rotation.y = yRot;
      const neonHem = new THREE.Mesh(new THREE.BoxGeometry(width + 0.005, 0.018, 0.019), banZeroSecondaryMat);
      neonHem.position.set(0, -len + 0.01, -0.02);
      neonHem.rotation.y = yRot;
      piv.add(panel, neonHem);
      return piv;
    };
    banZeroCoatLeft = buildBzCoatFlap(-0.16, 0.19, 0.86, -0.18);
    banZeroCoatRight = buildBzCoatFlap(0.16, 0.19, 0.86, 0.18);
    banZeroCoatBack = buildBzCoatFlap(0, 0.27, 0.92, 0);
    body.add(banZeroCoatLeft, banZeroCoatRight, banZeroCoatBack);
  }

  if (isBloodbyte) {
    // 1. Tattered Multi-Strip Tactical War Cape (5 jagged swinging strips!)
    const bbCapeMat = new THREE.MeshPhysicalMaterial({
      color: bbPalette.capeColor,
      bumpMap: bbBump,
      bumpScale: 0.016,
      roughness: 0.55,
      metalness: 0.35,
      side: THREE.DoubleSide,
    });
    bbCapeStrips = [];
    for (let i = 0; i < 5; i++) {
      const offset = (i - 2) * 0.11;
      const stripLen = 0.76 + (i === 2 ? 0.26 : i === 1 || i === 3 ? 0.16 : 0.02);
      const strip = new THREE.Group();
      strip.position.set(offset, 0.68, -0.19);
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.105, stripLen, 0.016), bbCapeMat);
      cloth.position.y = -stripLen * 0.5;
      const tipTrim = new THREE.Mesh(
        new THREE.ConeGeometry(0.056, 0.11, 3),
        i % 2 === 0 ? emissiveMat : bbCapeMat,
      );
      tipTrim.rotation.x = Math.PI;
      tipTrim.position.y = -stripLen - 0.03;
      strip.add(cloth, tipTrim);
      body.add(strip);
      bbCapeStrips.push(strip);
    }

    // 2. Articulated Heavy Mechanical War Wings (armored steel blades + crimson turbine slats!)
    const wingPlateMat = new THREE.MeshPhysicalMaterial({
      color: bbPalette.armorPlate,
      bumpMap: bbBump,
      bumpScale: 0.02,
      roughness: 0.2,
      metalness: 0.94,
      clearcoat: 0.9,
    });
    const buildMechWing = (side: -1 | 1) => {
      const wg = new THREE.Group();
      wg.position.set(side * 0.2, 0.68, -0.22);
      const shoulderJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.1, 8), accentMat);
      shoulderJoint.rotation.x = Math.PI / 2;
      const mainSpar = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.085, 0.055), helmetMat);
      mainSpar.position.set(side * 0.56, 0.18, -0.06);
      mainSpar.rotation.z = side * 0.34;
      wg.add(shoulderJoint, mainSpar);
      for (let f = 0; f < 5; f++) {
        const bladeLen = 0.88 - f * 0.12;
        const steelBlade = new THREE.Mesh(new THREE.BoxGeometry(bladeLen, 0.085, 0.028), wingPlateMat);
        steelBlade.position.set(side * (0.48 + f * 0.07), 0.12 - f * 0.135, -0.07 - f * 0.02);
        steelBlade.rotation.z = side * (0.32 - f * 0.13);
        const thrusterEdge = new THREE.Mesh(
          new THREE.BoxGeometry(bladeLen * 0.92, 0.024, 0.036),
          f % 2 === 0 ? emissiveMat : bbSecondaryMat,
        );
        thrusterEdge.position.set(side * (0.5 + f * 0.07), 0.08 - f * 0.135, -0.075 - f * 0.02);
        thrusterEdge.rotation.z = side * (0.32 - f * 0.13);
        wg.add(steelBlade, thrusterEdge);
      }
      wg.visible = bloodbyteVariant === 'bloodbyte_apocalypse';
      return wg;
    };
    bbWingLeft = buildMechWing(-1);
    bbWingRight = buildMechWing(1);
    body.add(bbWingLeft, bbWingRight);
  }

  if (isNullX) {
    // 1. Articulated Split Black Hacker Trench Coat with Glowing Cyber Circuit Hems
    const coatMat = new THREE.MeshPhysicalMaterial({
      color: nullxPalette.coatColor,
      bumpMap: nullxBump,
      bumpScale: 0.018,
      roughness: 0.28,
      metalness: 0.72,
      clearcoat: 0.75,
      side: THREE.DoubleSide,
    });
    const buildCoatTail = (side: -1 | 1) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.145, 0.22, -0.165);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.94, 0.018), coatMat);
      panel.position.set(0, -0.47, -0.02);
      panel.rotation.y = side * -0.14;
      const neonHem = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.032, 0.024), side < 0 ? emissiveMat : nullxSecondaryMat);
      neonHem.position.set(0, -0.92, -0.024);
      const sideEdge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.92, 0.024), accentMat);
      sideEdge.position.set(side * 0.115, -0.46, -0.022);
      pivot.add(panel, neonHem, sideEdge);
      return pivot;
    };
    nullxCoatLeft = buildCoatTail(-1);
    nullxCoatRight = buildCoatTail(1);
    body.add(nullxCoatLeft, nullxCoatRight);

    // 2. High-Tech Stand-Up Glowing Hacker Collar
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.14, 6, 1, true), coatMat);
    collar.position.set(0, 0.76, -0.02);
    const collarTrim = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.012, 6, 6), emissiveMat);
    collarTrim.rotation.x = Math.PI / 2;
    collarTrim.position.set(0, 0.83, -0.02);
    body.add(collar, collarTrim);

    // 3. Floating Digital Lattice Wings (Visible permanently in GOD MODE, flares during Victory/Emote!)
    const wingGlowMat = new THREE.MeshBasicMaterial({
      color: nullxPalette.wingColor,
      transparent: true,
      opacity: nullxVariant === 'nullx_godmode' ? 0.65 : 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const wingAltMat = new THREE.MeshBasicMaterial({
      color: nullxPalette.energySecondary,
      transparent: true,
      opacity: nullxVariant === 'nullx_godmode' ? 0.58 : 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const buildDigitalWing = (side: -1 | 1) => {
      const wg = new THREE.Group();
      wg.position.set(side * 0.18, 0.66, -0.2);
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.042, 0.036), helmetMat);
      spar.position.set(side * 0.48, 0.14, -0.05);
      spar.rotation.z = side * 0.28;
      wg.add(spar);
      for (let f = 0; f < 5; f++) {
        const wLen = 0.78 - f * 0.1;
        const pane = new THREE.Mesh(
          new THREE.BoxGeometry(wLen, 0.095, 0.012),
          f % 2 === 0 ? wingGlowMat : wingAltMat,
        );
        pane.position.set(side * (0.48 + f * 0.06), 0.1 - f * 0.13, -0.06 - f * 0.025);
        pane.rotation.z = side * (0.28 - f * 0.12);
        wg.add(pane);
      }
      wg.visible = nullxVariant === 'nullx_godmode';
      return wg;
    };
    nullxWingLeft = buildDigitalWing(-1);
    nullxWingRight = buildDigitalWing(1);
    body.add(nullxWingLeft, nullxWingRight);
  } else if (isChronovex) {
    // 1. Translucent Cosmic Glass Cloak with White-Gold Architectural Trim
    capePivot = new THREE.Group();
    capePivot.position.set(0, 0.7, -0.175);
    const glassCapeMat = new THREE.MeshPhysicalMaterial({
      color: chronoPalette.glassTint,
      emissive: new THREE.Color(chronoPalette.energySecondary),
      emissiveIntensity: 0.34,
      transparent: true,
      opacity: 0.56,
      roughness: 0.08,
      metalness: 0.32,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      side: THREE.DoubleSide,
    });
    const centerGlass = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.08, 0.016), glassCapeMat);
    centerGlass.position.set(0, -0.54, -0.02);
    const lowerPrismHem = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.042, 0.024), emissiveMat);
    lowerPrismHem.position.set(0, -1.07, -0.024);
    capePivot.add(centerGlass, lowerPrismHem);
    for (const s of [-1, 1]) {
      const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), accentMat);
      clasp.position.set(s * 0.19, 0.0, -0.006);
      const sideRib = new THREE.Mesh(new THREE.BoxGeometry(0.022, 1.08, 0.024), accentMat);
      sideRib.position.set(s * 0.245, -0.54, -0.02);
      sideRib.rotation.z = s * -0.04;
      capePivot.add(clasp, sideRib);
    }
    body.add(capePivot);

    // 2. Floating Crystalline Shards Arrayed Behind the Back
    chronoCrystals = [];
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: chronoPalette.crystalColor,
      emissive: new THREE.Color(chronoPalette.energySecondary),
      emissiveIntensity: 0.72,
      transparent: true,
      opacity: 0.86,
      roughness: 0.06,
      metalness: 0.22,
      clearcoat: 1.0,
    });
    for (let i = 0; i < 8; i++) {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.052 + (i % 2) * 0.016, 0), crystalMat);
      shard.scale.set(0.46, 1.95, 0.46);
      body.add(shard);
      chronoCrystals.push(shard);
    }
  } else if (isInfernusDragon) {
    // 1. Regal Black Dragon Cape with Fiery Tips
    capePivot = new THREE.Group();
    capePivot.position.set(0, 0.69, -0.17);
    const dragonCapeMat = new THREE.MeshStandardMaterial({
      color: dragonPalette.armorDark,
      bumpMap: fabricBump,
      bumpScale: 0.02,
      roughness: 0.78,
      metalness: 0.25,
      side: THREE.DoubleSide,
    });
    const upperCape = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.54, 0.025), dragonCapeMat);
    upperCape.position.set(0, -0.27, -0.02);
    const lowerCape = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 0.02), dragonCapeMat);
    lowerCape.position.set(0, -0.74, -0.045);
    lowerCape.rotation.x = 0.07;
    const fieryHem = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.065, 0.028), emissiveMat);
    fieryHem.position.set(0, -0.98, -0.062);
    capePivot.add(upperCape, lowerCape, fieryHem);
    body.add(capePivot);

    // 2. Articulated Segmented Armored Dragon Tail (5 chained joints)
    dragonTailSegments = [];
    let parentJoint: THREE.Object3D = body;
    for (let i = 0; i < 5; i++) {
      const segGroup = new THREE.Group();
      if (i === 0) {
        segGroup.position.set(0, 0.05, -0.15);
      } else {
        segGroup.position.set(0, -0.05, -0.16);
      }
      const radius = 0.065 - i * 0.01;
      const segArmor = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.85, radius, 0.19, 8), jacketMat);
      segArmor.rotation.x = Math.PI / 2;
      segArmor.position.set(0, 0, -0.085);
      const dorsalSpike = new THREE.Mesh(
        new THREE.ConeGeometry(0.022 - i * 0.002, 0.08 - i * 0.008, 4),
        i >= 3 ? emissiveMat : accentMat,
      );
      dorsalSpike.rotation.x = -0.5;
      dorsalSpike.position.set(0, radius + 0.02, -0.08);
      segGroup.add(segArmor, dorsalSpike);
      if (i === 4) {
        const tailBlade = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 4), emissiveMat);
        tailBlade.scale.set(0.45, 1, 1);
        tailBlade.rotation.x = -Math.PI / 2;
        tailBlade.position.set(0, 0, -0.22);
        segGroup.add(tailBlade);
      }
      parentJoint.add(segGroup);
      dragonTailSegments.push(segGroup);
      parentJoint = segGroup;
    }

    // 3. Deployable Armored Dragon King Wings (Compact in idle/combat, unfold wide on Jump / Victory / Roar!)
    const wingMembraneMat = new THREE.MeshBasicMaterial({
      color: dragonPalette.wingMembrane,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const buildDragonWing = (side: -1 | 1) => {
      const wingPivot = new THREE.Group();
      wingPivot.position.set(side * 0.14, 0.57, -0.17);
      const boneArm = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.055, 0.055), helmetMat);
      boneArm.position.set(side * 0.28, 0.16, -0.05);
      boneArm.rotation.z = side * 0.45;
      const shoulderClaw = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.16, 4), accentMat);
      shoulderClaw.position.set(side * 0.53, 0.3, -0.05);
      shoulderClaw.rotation.z = side * -0.45;
      wingPivot.add(boneArm, shoulderClaw);

      for (let f = 0; f < 3; f++) {
        const span = 0.68 - f * 0.14;
        const fingerSpar = new THREE.Mesh(new THREE.BoxGeometry(span, 0.026, 0.03), jacketMat);
        fingerSpar.position.set(side * (0.48 + f * 0.04), 0.12 - f * 0.16, -0.08 - f * 0.02);
        fingerSpar.rotation.z = side * (0.28 - f * 0.42);
        const membrane = new THREE.Mesh(new THREE.PlaneGeometry(span * 0.92, 0.24 - f * 0.03), wingMembraneMat);
        membrane.position.set(side * (0.44 + f * 0.03), 0.02 - f * 0.15, -0.09 - f * 0.02);
        membrane.rotation.z = side * (0.24 - f * 0.42);
        wingPivot.add(fingerSpar, membrane);
      }
      return wingPivot;
    };
    dragonWingLeft = buildDragonWing(-1);
    dragonWingRight = buildDragonWing(1);
    body.add(dragonWingLeft, dragonWingRight);
  } else if (isOmegaVoid && voidPalette.hasCape) {
    capePivot = new THREE.Group();
    capePivot.position.set(0, 0.69, -0.175);
    const voidCapeMat = new THREE.MeshPhysicalMaterial({
      color: voidPalette.armorDark,
      emissive: new THREE.Color(voidPalette.energySecondary),
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.78,
      roughness: 0.16,
      metalness: 0.4,
      side: THREE.DoubleSide,
    });
    const voidEnergyVeilMat = new THREE.MeshBasicMaterial({
      color: voidPalette.energyCore,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    voidCapeRibbons = [];
    // Multi-ribbon translucent flowing dimensional cape
    const centerVeil = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.05), voidCapeMat);
    centerVeil.position.set(0, -0.52, -0.02);
    const edgeGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 1.08), voidEnergyVeilMat);
    edgeGlow.position.set(0, -0.54, -0.03);
    capePivot.add(centerVeil, edgeGlow);
    voidCapeRibbons.push(centerVeil, edgeGlow);
    for (const s of [-1, 1]) {
      const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), accentMat);
      clasp.position.set(s * 0.19, 0.0, -0.005);
      const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 1.15), voidEnergyVeilMat);
      ribbon.position.set(s * 0.25, -0.56, -0.025);
      ribbon.rotation.z = s * -0.08;
      capePivot.add(clasp, ribbon);
      voidCapeRibbons.push(ribbon);
    }
    body.add(capePivot);
  } else if (isOmegaVoid && voidPalette.hasWings) {
    // Celestial Overlord: Dual Luminescent Photon Energy Wings
    voidWings = new THREE.Group();
    voidWings.position.set(0, 0.56, -0.18);
    const wingBladeMat = new THREE.MeshBasicMaterial({
      color: voidPalette.energyCore,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (const s of [-1, 1]) {
      const wingRoot = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), accentMat);
      wingRoot.position.set(s * 0.14, 0.06, -0.02);
      voidWings.add(wingRoot);
      for (let f = 0; f < 5; f++) {
        const featherLen = 0.85 - f * 0.11;
        const angleZ = s * (0.35 + f * 0.24);
        const feather = new THREE.Mesh(new THREE.BoxGeometry(featherLen, 0.052, 0.014), wingBladeMat);
        feather.position.set(
          s * (0.22 + Math.cos(f * 0.24) * (featherLen * 0.45)),
          0.16 - f * 0.11,
          -0.06 - f * 0.015,
        );
        feather.rotation.z = angleZ;
        feather.rotation.y = s * -0.28;
        const featherRib = new THREE.Mesh(new THREE.BoxGeometry(featherLen * 0.7, 0.016, 0.02), helmetMat);
        featherRib.position.copy(feather.position);
        featherRib.rotation.copy(feather.rotation);
        voidWings.add(feather, featherRib);
      }
    }
    body.add(voidWings);
  } else if (bp.capeColor) {
    capePivot = new THREE.Group();
    capePivot.position.set(0, 0.69, -0.165);
    const capeMat = new THREE.MeshStandardMaterial({
      color: bp.capeColor,
      bumpMap: fabricBump,
      bumpScale: 0.02,
      roughness: 0.82,
      metalness: isSkeletonGod ? 0.24 : 0.12,
      side: THREE.DoubleSide,
    });
    const upperCape = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.028), capeMat);
    upperCape.position.set(0, -0.26, -0.02);
    const lowerCape = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.54, 0.022), capeMat);
    lowerCape.position.set(0, -0.76, -0.045);
    lowerCape.rotation.x = 0.08;
    const capeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.545, 0.045, 0.03), emissiveMat);
    capeTrim.position.set(0, -1.01, -0.068);
    capePivot.add(upperCape, lowerCape, capeTrim);
    if (isSkeletonGod) {
      for (const s of [-1, 1]) {
        const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.055, 0.045), helmetMat);
        clasp.position.set(s * 0.175, -0.015, -0.008);
        const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.96, 0.026), gearMat);
        sideTrim.position.set(s * 0.24, -0.5, -0.034);
        sideTrim.rotation.z = s * -0.04;
        capePivot.add(clasp, sideTrim);
      }
    }
    body.add(capePivot);
  }

  // Trailing Twin Stealth Scarf Tails
  let scarfL: THREE.Mesh | null = null;
  let scarfR: THREE.Mesh | null = null;
  if (bp.hasTwinScarf) {
    const scMat = new THREE.MeshStandardMaterial({ color: bp.accent, roughness: 0.75, side: THREE.DoubleSide });
    scarfL = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.62, 0.018), scMat);
    scarfL.position.set(-0.1, 0.42, -0.19);
    scarfR = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.52, 0.018), scMat);
    scarfR.position.set(0.1, 0.47, -0.19);
    body.add(scarfL, scarfR);
  }

  // Sculpted Realistic Human Head & Facial Expression Rig (or Omega Void / Infernus Dragon King Helm)
  const head = new THREE.Group();
  head.position.set(0, 0.79, 0);
  body.add(head);

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.088, 0.16, 14),
    isOmegaVoid || isInfernusDragon || isChronovex || isVault50 ? helmetMat : skinMat,
  );
  neck.position.y = -0.02;
  head.add(neck);

  let face: FaceRig | null = null;
  let hairTailPivot: THREE.Group | null = null;
  let voidEyeMesh: THREE.Mesh | null = null;
  let voidHalo: THREE.Mesh | null = null;
  let chronoHalo: THREE.Group | null = null;

  let nullxCrownGroup: THREE.Group | null = null;
  let bbCrownGroup: THREE.Group | null = null;
  let hoodCyberHolo: THREE.Group | null = null;
  let hoodCyberFingers: THREE.Mesh[] | null = null;
  let hoodCyberElbowRing: THREE.Mesh | null = null;
  let hoodCyberEmissiveMat: THREE.MeshStandardMaterial | null = null;
  let hoodEyeMat: THREE.MeshBasicMaterial | null = null;

  if (isPhantomHood && hoodPbr) {
    // PHANTOM HOODED WARRIOR — Large sculpted matte-black cloth hood, purple collar lining, top-left hair lock, shadowed face, purple glowing eyes & dark+purple respirator mask
    const hoodClothMat = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      map: hoodPbr.coatAlbedo,
      normalMap: hoodPbr.coatNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: hoodPbr.coatRough,
      roughness: 0.9,
      metalness: 0.06,
      side: THREE.DoubleSide,
    });
    const innerShadowMat = new THREE.MeshStandardMaterial({ color: '#05060a', roughness: 0.95, metalness: 0.05 });
    const innerPurpleCollarMat = new THREE.MeshStandardMaterial({
      color: '#4c1d95',
      emissive: new THREE.Color('#6d28d9'),
      emissiveIntensity: 0.55,
      roughness: 0.55,
      metalness: 0.2,
    });
    hoodEyeMat = new THREE.MeshBasicMaterial({ color: '#c084fc' });

    // 1. Oversized sculpted cloth hood dome + draped side folds + lapel collar drape
    const hoodDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.215, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.72),
      hoodClothMat,
    );
    hoodDome.scale.set(0.98, 1.14, 1.16);
    hoodDome.position.set(0, 0.175, -0.025);
    hoodDome.rotation.x = 0.22;
    hoodDome.castShadow = true;

    const hoodPeak = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.16, 6), hoodClothMat);
    hoodPeak.position.set(0, 0.365, -0.02);
    hoodPeak.rotation.x = 0.42;

    const hoodBackDrape = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.225, 0.24, 14, 1, true, Math.PI * 0.25, Math.PI * 1.5), hoodClothMat);
    hoodBackDrape.position.set(0, 0.055, -0.035);
    hoodBackDrape.rotation.y = Math.PI;

    for (const s of [-1, 1] as const) {
      const sideFlap = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.25, 0.175), hoodClothMat);
      sideFlap.position.set(s * 0.165, 0.145, 0.038);
      sideFlap.rotation.y = s * -0.34;
      sideFlap.rotation.z = s * -0.14;
      const purpleTrim = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.16, 0.055), innerPurpleCollarMat);
      purpleTrim.position.set(s * 0.132, 0.02, 0.095);
      purpleTrim.rotation.z = s * 0.28;
      head.add(sideFlap, purpleTrim);
    }

    // 2. Shadowed dark face cavity + top-left hair lock peeking out of the hood
    const darkHead = new THREE.Mesh(new THREE.SphereGeometry(0.132, 16, 14), innerShadowMat);
    darkHead.scale.set(0.92, 1.04, 0.96);
    darkHead.position.set(0, 0.155, 0.015);
    const hairMatDark = new THREE.MeshStandardMaterial({ color: '#0d0f16', roughness: 0.85, metalness: 0.1 });
    const hairLockA = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.11, 5), hairMatDark);
    hairLockA.position.set(-0.042, 0.232, 0.118);
    hairLockA.rotation.set(0.45, 0.2, 0.42);
    const hairLockB = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.085, 5), hairMatDark);
    hairLockB.position.set(-0.082, 0.215, 0.105);
    hairLockB.rotation.set(0.38, 0.15, 0.56);
    const hairLockC = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.075, 5), hairMatDark);
    hairLockC.position.set(0.025, 0.245, 0.112);
    hairLockC.rotation.set(0.42, -0.1, 0.18);

    // 3. Glowing violet/purple intense eyes under dark brow shadow
    for (const s of [-1, 1] as const) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.013, 0.018), hoodEyeMat);
      eye.position.set(s * 0.044, 0.175, 0.136);
      eye.rotation.z = s * 0.2;
      eye.rotation.y = s * 0.14;
      const eyeGlowRim = new THREE.Mesh(
        new THREE.PlaneGeometry(0.056, 0.026),
        new THREE.MeshBasicMaterial({ color: '#9333ea', transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      eyeGlowRim.position.set(s * 0.044, 0.175, 0.146);
      eyeGlowRim.rotation.z = s * 0.2;
      head.add(eye, eyeGlowRim);
    }

    // 4. Black & metallic-purple ventilated half-face respirator mask
    const maskBlackMat = new THREE.MeshPhysicalMaterial({ color: '#101219', roughness: 0.42, metalness: 0.52, clearcoat: 0.25 });
    const maskPurpleMat = new THREE.MeshPhysicalMaterial({
      color: '#5b21b6',
      emissive: new THREE.Color('#6d28d9'),
      emissiveIntensity: 0.45,
      roughness: 0.28,
      metalness: 0.72,
      clearcoat: 0.65,
    });
    const maskCore = new THREE.Mesh(new THREE.BoxGeometry(0.156, 0.092, 0.095), maskBlackMat);
    maskCore.position.set(0, 0.092, 0.098);
    const maskBevel = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.078, 0.042), maskPurpleMat);
    maskBevel.position.set(0, 0.088, 0.142);
    const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.042, 0.036), maskBlackMat);
    noseBridge.position.set(0, 0.128, 0.142);
    for (const s of [-1, 1] as const) {
      const sideVent = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.056, 0.035), maskPurpleMat);
      sideVent.position.set(s * 0.068, 0.088, 0.126);
      sideVent.rotation.y = s * 0.48;
      const ventSlit = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.01, 0.012), emissiveMat);
      ventSlit.position.set(s * 0.046, 0.078, 0.158);
      ventSlit.rotation.z = s * 0.25;
      head.add(sideVent, ventSlit);
    }
    head.add(hoodDome, hoodPeak, hoodBackDrape, darkHead, hairLockA, hairLockB, hairLockC, maskCore, maskBevel, noseBridge);
  } else if (isPhantomElite) {
    // PHANTOM ELITE — Sharp Closed Stealth Helmet: Dark Obsidian Glass Face Mask, Small Glowing Eyes, Thin Temple Lines & Micro LEDs
    const maskGlassMat = new THREE.MeshPhysicalMaterial({
      color: '#04050a',
      roughness: 0.06,
      metalness: 0.88,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const eyeGlowMat = new THREE.MeshBasicMaterial({ color: phantomPalette.eyeColor });

    // Sleek faceted stealth helmet dome
    const helmShell = new THREE.Mesh(new THREE.OctahedronGeometry(0.166, 2), helmetMat);
    helmShell.scale.set(0.9, 1.08, 1.06);
    helmShell.position.set(0, 0.17, -0.01);
    head.add(helmShell);

    // Dark mysterious face visor mask
    const faceShield = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.135, 0.072), maskGlassMat);
    faceShield.position.set(0, 0.158, 0.118);
    const chinGuard = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.065, 0.1), helmetMat);
    chinGuard.position.set(0, 0.076, 0.092);
    // Machined silver bridge ridge down the crown
    const crownSpine = new THREE.Mesh(
      new THREE.BoxGeometry(phantomVariant === 'phantom_royal' ? 0.032 : 0.02, 0.052, 0.24),
      accentMat,
    );
    crownSpine.position.set(0, 0.312, -0.01);
    head.add(faceShield, chinGuard, crownSpine);

    // Two small, sharp, glowing eyes + thin violet digital brow/temple lines + micro temple indicator lights
    for (const s of [-1, 1] as const) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.013, 0.02), eyeGlowMat);
      eye.position.set(s * 0.052, 0.172, 0.152);
      eye.rotation.z = s * 0.16;

      // Thin violet digital line tracing from brow to temple
      const browLine = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.006, 0.022), emissiveMat);
      browLine.position.set(s * 0.062, 0.212, 0.142);
      browLine.rotation.z = s * 0.18;

      const templeFin = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.11, 0.115), accentMat);
      templeFin.position.set(s * 0.146, 0.18, 0.01);
      templeFin.rotation.y = s * 0.16;

      const indicatorDot = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.024), emissiveMat);
      indicatorDot.position.set(s * 0.158, 0.195, 0.035);

      head.add(eye, browLine, templeFin, indicatorDot);
    }

    if (phantomVariant === 'phantom_royal') {
      // Luxury royal subtle brow crown ribs
      const royalBrow = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.016, 0.04), accentMat);
      royalBrow.position.set(0, 0.242, 0.132);
      head.add(royalBrow);
    }
  } else if (isBanZero) {
    // BAN ZERO — Closed Cybernetic Digital Display Helmet + Twin Glowing Eyes + Crimson Head Halo
    const bzVisorMat = new THREE.MeshPhysicalMaterial({
      color: '#050308',
      map: bzPbr?.visorHudTex ?? null,
      emissive: new THREE.Color(banZeroPalette.energyCore),
      emissiveMap: bzPbr?.visorHudTex ?? null,
      emissiveIntensity: 0.95,
      roughness: 0.05,
      metalness: 0.92,
      clearcoat: 1.0,
    });
    const helmDome = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 2), helmetMat);
    helmDome.scale.set(0.92, 1.08, 1.08);
    helmDome.position.set(0, 0.17, -0.01);
    const visorScreen = new THREE.Mesh(new THREE.BoxGeometry(0.224, 0.136, 0.078), bzVisorMat);
    visorScreen.position.set(0, 0.164, 0.118);
    const chinPlate = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.068, 0.105), helmetMat);
    chinPlate.position.set(0, 0.076, 0.094);
    const crownCrest = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.062, 0.26), accentMat);
    crownCrest.position.set(0, 0.318, -0.01);
    head.add(helmDome, visorScreen, chinPlate, crownCrest);

    banZeroEyeMat = new THREE.MeshBasicMaterial({ color: banZeroPalette.eyeColor });
    for (const s of [-1, 1] as const) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.016, 0.024), banZeroEyeMat);
      eye.position.set(s * 0.052, 0.172, 0.156);
      eye.rotation.z = s * 0.18;
      const sideFin = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.125, 0.12), accentMat);
      sideFin.position.set(s * 0.152, 0.185, 0.01);
      sideFin.rotation.y = s * 0.18;
      const neonHorn = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.11, 4), s < 0 ? emissiveMat : banZeroSecondaryMat);
      neonHorn.position.set(s * 0.11, 0.34, 0.02);
      neonHorn.rotation.z = s * -0.24;
      head.add(eye, sideFin, neonHorn);
    }
  } else if (isBloodbyte) {
    // BLOODBYTE X — AGGRESSIVE HORNED WARLORD ASSAULT HELMET + ANIMATED TACTICAL HUD + WAR CROWN
    const bbVisorTex = getBloodbyteVisorHudTex();
    const bbVisorMat = new THREE.MeshPhysicalMaterial({
      color: '#0c0305',
      map: bbVisorTex,
      emissive: new THREE.Color(bbPalette.energyCore),
      emissiveMap: bbVisorTex,
      emissiveIntensity: 0.95,
      roughness: 0.06,
      metalness: 0.9,
      clearcoat: 1.0,
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: bbPalette.eyeColor });

    const helmCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 2), helmetMat);
    helmCore.scale.set(0.95, 1.08, 1.08);
    helmCore.position.set(0, 0.17, -0.01);
    // Heavy angled jaw respirator mask
    const jawMask = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.125, 0.14), helmetMat);
    jawMask.position.set(0, 0.085, 0.095);
    const maskVents = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.025), emissiveMat);
    maskVents.position.set(0, 0.078, 0.168);
    // Tactical visor slit plate
    const visorPlate = new THREE.Mesh(new THREE.BoxGeometry(0.255, 0.11, 0.072), bbVisorMat);
    visorPlate.position.set(0, 0.175, 0.13);
    // Aggressive crimson glowing eyes
    for (const s of [-1, 1] as const) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.02, 0.024), eyeMat);
      eye.position.set(s * 0.058, 0.18, 0.172);
      eye.rotation.z = s * 0.24;
      // Short brutal swept metallic war horns
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.22, 5), accentMat);
      horn.position.set(s * 0.145, 0.27, 0.04);
      horn.rotation.z = s * -0.45;
      horn.rotation.x = -0.35;
      const hornGlow = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.09, 4), emissiveMat);
      hornGlow.position.set(s * 0.182, 0.345, -0.005);
      hornGlow.rotation.z = s * -0.45;
      hornGlow.rotation.x = -0.35;
      // Glowing side armor intake vents
      const intake = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.095, 0.085), emissiveMat);
      intake.position.set(s * 0.172, 0.16, 0.0);
      head.add(eye, horn, hornGlow, intake);
    }
    head.add(helmCore, jawMask, maskVents, visorPlate);

    // Geometric Warlord Battle Crown (massive in Apocalypse God Mode!)
    bbCrownGroup = new THREE.Group();
    bbCrownGroup.position.set(0, 0.355, 0);
    const spikeCount = bloodbyteVariant === 'bloodbyte_apocalypse' ? 9 : 5;
    const cRad = bloodbyteVariant === 'bloodbyte_apocalypse' ? 0.235 : 0.18;
    for (let i = 0; i < spikeCount; i++) {
      const a = (i / spikeCount) * Math.PI * 2;
      const h = bloodbyteVariant === 'bloodbyte_apocalypse' ? (i === 0 ? 0.25 : 0.16) : (i === 0 ? 0.15 : 0.09);
      const sp = new THREE.Mesh(
        new THREE.ConeGeometry(0.028, h, 4),
        i % 2 === 0 ? accentMat : emissiveMat,
      );
      sp.position.set(Math.cos(a) * cRad, h * 0.45, Math.sin(a) * cRad);
      sp.rotation.z = -Math.cos(a) * 0.2;
      sp.rotation.x = Math.sin(a) * 0.2;
      bbCrownGroup.add(sp);
    }
    const cBand = new THREE.Mesh(new THREE.TorusGeometry(cRad * 0.94, 0.011, 6, 8), accentMat);
    cBand.rotation.x = Math.PI / 2;
    bbCrownGroup.add(cBand);
    head.add(bbCrownGroup);
  } else if (isNullX) {
    // NULL X — SUPREME HACKER CLOSED HELMET: Mirror Black Glass HUD Visor + Violet/Blue Neon Eyes + Forehead X + Floating Cyber Crown
    const visorTex = getNullXVisorHudTex();
    const visorGlassMat = new THREE.MeshPhysicalMaterial({
      color: '#05050d',
      map: visorTex,
      emissive: new THREE.Color(nullxPalette.energySecondary),
      emissiveMap: visorTex,
      emissiveIntensity: 0.95,
      roughness: 0.04,
      metalness: 0.92,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
    });
    const eyeLeftMat = new THREE.MeshBasicMaterial({ color: nullxPalette.eyeLeft });
    const eyeRightMat = new THREE.MeshBasicMaterial({ color: nullxPalette.eyeRight });

    // Angular closed hacker skull shell
    const helmShell = new THREE.Mesh(new THREE.OctahedronGeometry(0.172, 2), helmetMat);
    helmShell.scale.set(0.92, 1.1, 1.06);
    helmShell.position.set(0, 0.17, -0.01);
    head.add(helmShell);

    // Curved digital black glass visor screen
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.145, 0.075), visorGlassMat);
    visor.position.set(0, 0.165, 0.125);
    head.add(visor);

    // Dual-tone razor neon eyes (Violet left + Electric Blue right!)
    const lEye = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.018, 0.02), eyeLeftMat);
    lEye.position.set(-0.056, 0.175, 0.164);
    lEye.rotation.z = -0.18;
    const rEye = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.018, 0.02), eyeRightMat);
    rEye.position.set(0.056, 0.175, 0.164);
    rEye.rotation.z = 0.18;
    head.add(lEye, rEye);

    // Glowing forehead digital 'X' glyph
    for (const ang of [Math.PI / 4, -Math.PI / 4]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.011, 0.018), emissiveMat);
      bar.position.set(0, 0.278, 0.148);
      bar.rotation.z = ang;
      head.add(bar);
    }

    // Cheek blades + glowing side ear transceivers
    for (const s of [-1, 1] as const) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.14, 0.11), accentMat);
      cheek.position.set(s * 0.132, 0.13, 0.05);
      cheek.rotation.y = s * 0.24;
      const earPod = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.038, 6), helmetMat);
      earPod.rotation.z = Math.PI / 2;
      earPod.position.set(s * 0.166, 0.17, -0.01);
      const earGlow = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.008, 6, 6), s < 0 ? emissiveMat : nullxSecondaryMat);
      earGlow.rotation.y = Math.PI / 2;
      earGlow.position.set(s * 0.186, 0.17, -0.01);
      head.add(cheek, earPod, earGlow);
    }

    // Floating Electronic Shard Crown (massive in GOD MODE!)
    nullxCrownGroup = new THREE.Group();
    nullxCrownGroup.position.set(0, 0.37, 0);
    const shardCount = nullxVariant === 'nullx_godmode' ? 9 : 7;
    const crownRad = nullxVariant === 'nullx_godmode' ? 0.25 : 0.205;
    for (let i = 0; i < shardCount; i++) {
      const a = (i / shardCount) * Math.PI * 2;
      const shardH = nullxVariant === 'nullx_godmode' ? (i === 0 ? 0.24 : 0.16) : (i === 0 ? 0.16 : 0.1);
      const shard = new THREE.Mesh(
        new THREE.ConeGeometry(0.026, shardH, 4),
        i % 2 === 0 ? emissiveMat : nullxVariant === 'nullx_godmode' ? accentMat : nullxSecondaryMat,
      );
      shard.position.set(Math.cos(a) * crownRad, shardH * 0.45, Math.sin(a) * crownRad);
      shard.rotation.z = -Math.cos(a) * 0.25;
      shard.rotation.x = Math.sin(a) * 0.25;
      nullxCrownGroup.add(shard);
    }
    const crownHalo = new THREE.Mesh(
      new THREE.TorusGeometry(crownRad * 0.92, 0.009, 6, 6),
      nullxVariant === 'nullx_godmode' ? accentMat : emissiveMat,
    );
    crownHalo.rotation.x = Math.PI / 2;
    nullxCrownGroup.add(crownHalo);
    head.add(nullxCrownGroup);
  } else if (isChronovex) {
    // CHRONOVEX — Faceless Mirror Obsidian Visor + Sculpted Black-Chrome & White-Gold Royal Helm + Cyan Eyes + Floating Time Crown Halo
    const facelessVisorMat = new THREE.MeshPhysicalMaterial({
      color: '#03050a',
      roughness: 0.05,
      metalness: 0.96,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    });
    const chronoEyeMat = new THREE.MeshBasicMaterial({ color: chronoPalette.eyeColor });

    const faceShell = new THREE.Mesh(new THREE.SphereGeometry(0.156, 22, 18), facelessVisorMat);
    faceShell.scale.set(0.88, 1.08, 0.96);
    faceShell.position.set(0, 0.165, 0.012);
    head.add(faceShell);

    for (const s of [-1, 1] as const) {
      const eyeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.016, 0.022), chronoEyeMat);
      eyeGlow.position.set(s * 0.056, 0.175, 0.148);
      eyeGlow.rotation.z = s * 0.16;
      eyeGlow.rotation.y = s * -0.18;

      const cheekBlade = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.13, 0.1), accentMat);
      cheekBlade.position.set(s * 0.118, 0.135, 0.065);
      cheekBlade.rotation.y = s * 0.25;

      const earDial = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.028, 16), accentMat);
      earDial.rotation.z = Math.PI / 2;
      earDial.position.set(s * 0.162, 0.165, -0.005);

      const earCore = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.007, 6, 16), emissiveMat);
      earCore.rotation.y = Math.PI / 2;
      earCore.position.set(s * 0.178, 0.165, -0.005);

      head.add(eyeGlow, cheekBlade, earDial, earCore);
    }

    const helmDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.176, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      helmetMat,
    );
    helmDome.position.set(0, 0.215, -0.01);
    const crownCrest = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.15, 0.25), accentMat);
    crownCrest.position.set(0, 0.355, -0.01);
    const browArch = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.038, 0.065), accentMat);
    browArch.position.set(0, 0.228, 0.125);
    browArch.rotation.x = 0.22;
    const jawPlate = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.068, 0.115), helmetMat);
    jawPlate.position.set(0, 0.072, 0.092);
    head.add(helmDome, crownCrest, browArch, jawPlate);

    // Sculpted Regal Helmet Fins + Tall Crown Pillars
    for (const s of [-1, 1] as const) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.2, 4), accentMat);
      spire.position.set(s * 0.11, 0.38, 0.02);
      spire.rotation.z = s * -0.22;
      const spireGlow = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), emissiveMat);
      spireGlow.position.set(s * 0.132, 0.495, 0.02);
      head.add(spire, spireGlow);
    }

    // Glowing Floating Time Crown Halo Behind Head with 12 Hour Markers
    chronoHalo = new THREE.Group();
    chronoHalo.position.set(0, 0.28, -0.17);
    const haloOuter = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.012, 8, 36), accentMat);
    const haloInner = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.008, 8, 32), emissiveMat);
    chronoHalo.add(haloOuter, haloInner);
    for (let h = 0; h < 12; h++) {
      const a = (h / 12) * Math.PI * 2;
      const isCardinal = h % 3 === 0;
      const marker = new THREE.Mesh(
        isCardinal ? new THREE.OctahedronGeometry(0.026, 0) : new THREE.BoxGeometry(0.012, 0.036, 0.012),
        isCardinal ? emissiveMat : accentMat,
      );
      marker.position.set(Math.cos(a) * 0.285, Math.sin(a) * 0.285, 0);
      if (!isCardinal) marker.rotation.z = a + Math.PI / 2;
      chronoHalo.add(marker);
    }
    head.add(chronoHalo);
  } else if (isInfernusDragon) {
    // INFERNUS — Royal Draconic Armored Helmet + Fanged Dragon Jaw + Giant Swept Horns + Fiery Glowing Eyes
    const helmCore = new THREE.Mesh(new THREE.SphereGeometry(0.165, 20, 16), helmetMat);
    helmCore.scale.set(0.92, 1.06, 1.04);
    helmCore.position.set(0, 0.165, 0.005);
    head.add(helmCore);

    // Armored Dragon Snout & Fanged Jaw Guard
    const snoutBridge = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.085, 0.14), helmetMat);
    snoutBridge.position.set(0, 0.135, 0.13);
    snoutBridge.rotation.x = 0.14;
    const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.07, 0.15), jacketMat);
    lowerJaw.position.set(0, 0.075, 0.11);
    const jawFissure = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.016, 0.03), emissiveMat);
    jawFissure.position.set(0, 0.095, 0.186);
    head.add(snoutBridge, lowerJaw, jawFissure);

    // Dragon Fangs on jaw sides
    for (const s of [-1, 1] as const) {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.048, 4), accentMat);
      fang.position.set(s * 0.055, 0.09, 0.185);
      head.add(fang);
    }

    // Piercing Glowing Dragon Eyes (Red / Ice-Blue / Luminous White)
    const dragonEyeMat = new THREE.MeshBasicMaterial({ color: dragonPalette.eyeColor });
    for (const s of [-1, 1] as const) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.018, 0.025), dragonEyeMat);
      eye.position.set(s * 0.062, 0.178, 0.152);
      eye.rotation.z = s * 0.28;
      eye.rotation.y = s * -0.22;
      const browRidge = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.028, 0.06), accentMat);
      browRidge.position.set(s * 0.065, 0.205, 0.145);
      browRidge.rotation.z = s * 0.28;
      head.add(eye, browRidge);
    }

    // Royal Crown Crest + Two Massive Swept Curved Dragon Horns
    const royalCrest = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.11, 0.26), accentMat);
    royalCrest.position.set(0, 0.325, -0.02);
    head.add(royalCrest);

    for (const s of [-1, 1] as const) {
      const hornBase = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.22, 6), helmetMat);
      hornBase.position.set(s * 0.135, 0.31, -0.01);
      hornBase.rotation.z = s * -0.52;
      hornBase.rotation.x = -0.34;
      const hornMid = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.24, 6), accentMat);
      hornMid.position.set(s * 0.215, 0.43, -0.08);
      hornMid.rotation.z = s * -0.78;
      hornMid.rotation.x = -0.52;
      const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.14, 5), emissiveMat);
      hornTip.position.set(s * 0.26, 0.52, -0.17);
      hornTip.rotation.z = s * -0.45;
      hornTip.rotation.x = -0.28;
      const cheekHorn = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.12, 4), accentMat);
      cheekHorn.position.set(s * 0.155, 0.13, -0.01);
      cheekHorn.rotation.z = s * -1.1;
      cheekHorn.rotation.x = -0.4;
      head.add(hornBase, hornMid, hornTip, cheekHorn);
    }
  } else if (isOmegaVoid) {
    // Mysterious Faceless Cosmic Void Visor + Obsidian Chrome Royal Helm + Short Geometric Horns
    const voidFaceMat = new THREE.MeshPhysicalMaterial({
      color: '#020206',
      roughness: 0.06,
      metalness: 0.92,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const eyeGlowMat = new THREE.MeshBasicMaterial({
      color: voidPalette.eyeColor,
    });

    const facelessMask = new THREE.Mesh(new THREE.SphereGeometry(0.155, 22, 18), voidFaceMat);
    facelessMask.scale.set(0.88, 1.06, 0.95);
    facelessMask.position.set(0, 0.165, 0.012);
    head.add(facelessMask);

    // Piercing glowing cosmic slit eyes
    voidEyeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.001, 0.001, 0.001), eyeGlowMat);
    head.add(voidEyeMesh);
    for (const s of [-1, 1] as const) {
      const eyeSlit = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.016, 0.022), eyeGlowMat);
      eyeSlit.position.set(s * 0.056, 0.175, 0.146);
      eyeSlit.rotation.z = s * 0.22;
      eyeSlit.rotation.y = s * -0.18;
      voidEyeMesh.add(eyeSlit);
    }

    // Royal Futuristic Faceted Armored Helmet Crown
    const helmShell = new THREE.Mesh(new THREE.SphereGeometry(0.176, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), helmetMat);
    helmShell.position.set(0, 0.21, -0.01);
    const browPlate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.048, 0.075), helmetMat);
    browPlate.position.set(0, 0.225, 0.125);
    browPlate.rotation.x = 0.22;
    const crownCrest = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.12, 0.24), accentMat);
    crownCrest.position.set(0, 0.34, -0.01);
    const jawGuard = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.072, 0.11), helmetMat);
    jawGuard.position.set(0, 0.075, 0.095);
    const jawTrim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.014, 0.025), emissiveMat);
    jawTrim.position.set(0, 0.075, 0.152);
    head.add(helmShell, browPlate, crownCrest, jawGuard, jawTrim);

    // Twin Swept Geometric Faceted Horns + Ear Blades
    for (const s of [-1, 1] as const) {
      const hornBase = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.11, 0.052), accentMat);
      hornBase.position.set(s * 0.145, 0.31, 0.03);
      hornBase.rotation.z = s * -0.42;
      hornBase.rotation.x = -0.18;
      const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.15, 4), helmetMat);
      hornTip.position.set(s * 0.19, 0.4, -0.01);
      hornTip.rotation.z = s * -0.58;
      hornTip.rotation.x = -0.32;
      const hornGlow = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.12, 0.018), emissiveMat);
      hornGlow.position.set(s * 0.165, 0.35, 0.02);
      hornGlow.rotation.z = s * -0.48;
      const earFin = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.15, 0.09), accentMat);
      earFin.position.set(s * 0.175, 0.165, -0.02);
      earFin.rotation.x = -0.25;
      head.add(hornBase, hornTip, hornGlow, earFin);
    }

    if (voidPalette.hasHalo) {
      voidHalo = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.012, 8, 32), emissiveMat);
      voidHalo.position.set(0, 0.24, -0.16);
      head.add(voidHalo);
    }
  } else if (isYoskiroQueen) {
    // Bespoke Female YOSKIRO Forbidden Empress Helmet, Winged Tiara & Flowing Cosmic Ponytail are sculpted cleanly below without skin/box overlaps.
  } else if (isVault50 && vaultDef) {
    // VAULT 50 — Closed High-Detail Armored Warrior / Valkyrie Helmets (Zero soft doll face or bare pink lips)
    const vVisorMat = new THREE.MeshPhysicalMaterial({
      color: '#04060c',
      roughness: 0.06,
      metalness: 0.94,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const vEyeMat = new THREE.MeshBasicMaterial({ color: vaultDef.glow });

    // 1. Armored Cranium Shell + Angular Jaw & Chin Guard
    const helmShell = new THREE.Mesh(new THREE.OctahedronGeometry(0.172, 2), helmetMat);
    helmShell.scale.set(isVaultFemale ? 0.88 : 0.96, 1.08, 1.08);
    helmShell.position.set(0, 0.172, -0.012);
    helmShell.castShadow = true;

    const faceVisor = new THREE.Mesh(
      new THREE.BoxGeometry(isVaultFemale ? 0.205 : 0.228, 0.138, 0.078),
      vVisorMat,
    );
    faceVisor.position.set(0, 0.16, 0.118);

    const browArmor = new THREE.Mesh(
      new THREE.BoxGeometry(isVaultFemale ? 0.215 : 0.24, 0.044, 0.078),
      helmetMat,
    );
    browArmor.position.set(0, 0.228, 0.125);
    browArmor.rotation.x = 0.2;

    const jawArmor = new THREE.Mesh(
      new THREE.BoxGeometry(isVaultFemale ? 0.165 : 0.198, 0.078, 0.115),
      helmetMat,
    );
    jawArmor.position.set(0, 0.072, 0.098);

    const chinTrim = new THREE.Mesh(
      new THREE.BoxGeometry(isVaultFemale ? 0.11 : 0.135, 0.016, 0.03),
      emissiveMat,
    );
    chinTrim.position.set(0, 0.068, 0.156);

    head.add(helmShell, faceVisor, browArmor, jawArmor, chinTrim);

    // 2. Glowing Warrior Eyes / Cyber Visor Strip
    if (vaultDef.headgear === 'visor') {
      const opticBar = new THREE.Mesh(new THREE.BoxGeometry(0.188, 0.024, 0.026), vEyeMat);
      opticBar.position.set(0, 0.172, 0.156);
      const centerBridge = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.042, 0.032), accentMat);
      centerBridge.position.set(0, 0.172, 0.16);
      head.add(opticBar, centerBridge);
    } else {
      for (const s of [-1, 1] as const) {
        const eyeSlit = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.016, 0.022), vEyeMat);
        eyeSlit.position.set(s * 0.054, 0.172, 0.155);
        eyeSlit.rotation.z = s * 0.22;
        eyeSlit.rotation.y = s * -0.16;
        head.add(eyeSlit);
      }
    }

    // 3. Ear Plates & Side Cheek Fins
    for (const s of [-1, 1] as const) {
      const earGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.038, 10), helmetMat);
      earGuard.rotation.z = Math.PI / 2;
      earGuard.position.set(s * (isVaultFemale ? 0.158 : 0.17), 0.158, -0.005);
      const cheekBlade = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.095, 0.105), accentMat);
      cheekBlade.position.set(s * (isVaultFemale ? 0.14 : 0.152), 0.145, 0.038);
      cheekBlade.rotation.y = s * 0.18;
      head.add(earGuard, cheekBlade);
    }

    // 4. Distinct Sculpted Headgear per Vault Def (No baseball caps, no thin girly tiara!)
    if (vaultDef.headgear === 'crown') {
      const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.152, 0.068, 8), accentMat);
      crownBase.position.set(0, 0.295, -0.005);
      head.add(crownBase);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const spire = new THREE.Mesh(
          new THREE.ConeGeometry(i === 0 ? 0.034 : 0.026, i % 2 === 0 ? 0.14 : 0.095, 4),
          i % 2 === 0 ? accentMat : emissiveMat,
        );
        spire.position.set(Math.sin(a) * 0.148, 0.365, Math.cos(a) * 0.148);
        spire.rotation.x = Math.cos(a) * 0.16;
        spire.rotation.z = -Math.sin(a) * 0.16;
        head.add(spire);
      }
      const frontGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), vEyeMat);
      frontGem.position.set(0, 0.298, 0.155);
      head.add(frontGem);
    } else if (vaultDef.headgear === 'horns') {
      const centerCrest = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.095, 0.22), accentMat);
      centerCrest.position.set(0, 0.32, -0.01);
      head.add(centerCrest);
      for (const s of [-1, 1] as const) {
        const hBase = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.19, 5), helmetMat);
        hBase.position.set(s * 0.13, 0.295, 0.01);
        hBase.rotation.set(-0.24, 0, s * -0.5);
        const hTip = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.18, 4), accentMat);
        hTip.position.set(s * 0.195, 0.415, -0.04);
        hTip.rotation.set(-0.36, 0, s * -0.68);
        const hGlow = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.12, 0.018), vEyeMat);
        hGlow.position.set(s * 0.155, 0.34, 0.015);
        hGlow.rotation.z = s * -0.55;
        head.add(hBase, hTip, hGlow);
      }
    } else if (vaultDef.headgear === 'hood') {
      const cowl = new THREE.Mesh(
        new THREE.SphereGeometry(0.205, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.7),
        vestMat,
      );
      cowl.scale.set(0.98, 1.12, 1.15);
      cowl.position.set(0, 0.18, -0.028);
      cowl.rotation.x = 0.22;
      const cowlPeak = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.14, 5), vestMat);
      cowlPeak.position.set(0, 0.355, -0.01);
      cowlPeak.rotation.x = 0.4;
      const cowlTrim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.018, 0.03), accentMat);
      cowlTrim.position.set(0, 0.24, 0.148);
      head.add(cowl, cowlPeak, cowlTrim);
    } else {
      // Heavy Knight / Shogun / Mecha Central Helmet Crest + Forehead Sigil
      const helmCrest = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.11, 0.25), accentMat);
      helmCrest.position.set(0, 0.325, -0.01);
      const crestGlow = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.085, 0.028), vEyeMat);
      crestGlow.position.set(0, 0.295, 0.135);
      head.add(helmCrest, crestGlow);
    }

    if (isVaultFemale) {
      // Sleek Valkyrie winged temple blades on the 5 Valkyrie/Duchess skins
      for (const s of [-1, 1] as const) {
        const valkWing = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.18, 4), accentMat);
        valkWing.position.set(s * 0.17, 0.24, -0.03);
        valkWing.rotation.set(-0.35, 0, s * -0.58);
        head.add(valkWing);
      }
    }
  } else {
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.156, 24, 18), skinMat);
    cranium.scale.set(0.9, 1.06, 0.96);
    cranium.position.y = 0.165;
    cranium.castShadow = true;
    head.add(cranium);

    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), skinMat);
    jaw.scale.set(0.92, 0.78, 0.94);
    jaw.position.set(0, 0.085, 0.026);
    head.add(jaw);

    // Subtle cheekbone & chin planes
    const chin = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.042, 0.04), skinMat);
    chin.position.set(0, 0.048, 0.118);
    head.add(chin);

    // Ears
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), skinMat);
      ear.scale.set(0.45, 1.12, 0.8);
      ear.position.set(s * 0.142, 0.155, -0.005);
      head.add(ear);
    }

    // Sculpted nose bridge + tip
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.062, 0.046), skinMat);
    nose.position.set(0, 0.146, 0.146);
    nose.rotation.x = -0.22;
    const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), skinMat);
    noseTip.position.set(0, 0.122, 0.162);
    head.add(nose, noseTip);

    // Facial Rig (Eyes + Blinking Lids + Pupils + Brows + Expressive Mouth + Teeth)
    if (opts.isBot) {
      const goggleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.078, 0.082), gearMat);
      goggleFrame.position.set(0, 0.18, 0.128);
      const lens = new THREE.Mesh(
        new THREE.BoxGeometry(0.215, 0.054, 0.02),
        new THREE.MeshStandardMaterial({
          color: '#451a03',
          roughness: 0.1,
          metalness: 0.88,
          emissive: new THREE.Color('#dc2626'),
          emissiveIntensity: 0.45,
        }),
      );
      lens.position.set(0, 0.18, 0.166);
      head.add(goggleFrame, lens);
    } else {
      const scleraMat = new THREE.MeshPhysicalMaterial({ color: '#f8fafc', roughness: 0.12, clearcoat: 1.0 });
      const irisMat = new THREE.MeshPhysicalMaterial({ color: bp.iris, roughness: 0.1, clearcoat: 1.0 });
      const pupilMat = new THREE.MeshBasicMaterial({ color: '#050507' });
      const glintMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
      const lipMat = new THREE.MeshStandardMaterial({ color: '#a35d50', roughness: 0.52 });
      const teethMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.25 });

      const leftPupil = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 8, 8), pupilMat);
      const rightPupil = leftPupil.clone();
      const leftLid = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.026, 0.024), skinMat);
      const rightLid = leftLid.clone();
      const leftBrow = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.013, 0.022), hairMat);
      const rightBrow = leftBrow.clone();

      for (const s of [-1, 1] as const) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), scleraMat);
        eye.scale.set(1.18, 0.72, 0.56);
        eye.position.set(s * 0.052, 0.175, 0.132);

        const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 10, 8), irisMat);
        iris.position.set(s * 0.052, 0.175, 0.145);

        const pupil = s === -1 ? leftPupil : rightPupil;
        pupil.position.set(s * 0.052, 0.175, 0.151);

        const glint = new THREE.Mesh(new THREE.SphereGeometry(0.003, 6, 6), glintMat);
        glint.position.set(s * 0.052 + 0.004, 0.179, 0.155);

        const lid = s === -1 ? leftLid : rightLid;
        lid.position.set(s * 0.052, 0.194, 0.142);

        const brow = s === -1 ? leftBrow : rightBrow;
        brow.position.set(s * 0.052, 0.208, 0.142);

        head.add(eye, iris, pupil, glint, lid, brow);
      }

      const mouthUpper = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.011, 0.018), lipMat);
      mouthUpper.position.set(0, 0.09, 0.136);
      const mouthLower = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.011, 0.018), lipMat);
      mouthLower.position.set(0, 0.08, 0.135);
      const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.009, 0.014), teethMat);
      teeth.position.set(0, 0.085, 0.133);
      teeth.visible = false;
      head.add(mouthUpper, mouthLower, teeth);

      face = {
        leftBrow,
        rightBrow,
        leftLid,
        rightLid,
        leftPupil,
        rightPupil,
        mouthUpper,
        mouthLower,
        teeth,
      };
    }

    // Customizable Mask / Visor Overlay
    if (effectiveMask === 'tactical') {
      const mask = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.085, 0.095), vestMat);
      mask.position.set(0, 0.088, 0.118);
      const filter = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.04, 10), gearMat);
      filter.rotation.x = Math.PI / 2;
      filter.position.set(0, 0.078, 0.168);
      head.add(mask, filter);
    } else if (effectiveMask === 'cyber') {
      const jawMask = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.088, 0.105), gearMat);
      jawMask.position.set(0, 0.092, 0.122);
      const neonLine = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.016, 0.02), emissiveMat);
      neonLine.position.set(0, 0.095, 0.175);
      head.add(jawMask, neonLine);
    } else if (effectiveMask === 'ghost') {
      const cowlMask = new THREE.Mesh(
        new THREE.SphereGeometry(isSkeletonGod ? 0.15 : 0.145, 20, 14, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.44, Math.PI * 0.35),
        isSkeletonGod ? helmetMat : vestMat,
      );
      cowlMask.rotation.y = Math.PI / 2;
      cowlMask.position.set(0, 0.145, 0.02);
      const glowEyes = new THREE.Mesh(new THREE.BoxGeometry(0.15, isSkeletonGod ? 0.018 : 0.014, 0.018), emissiveMat);
      glowEyes.position.set(0, 0.176, isSkeletonGod ? 0.158 : 0.154);
      head.add(cowlMask, glowEyes);
      if (isSkeletonGod) {
        // Crisp futuristic brow ridge & visor frame preserving original helmet face markings
        const visorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.034, 0.022), helmetMat);
        visorFrame.position.set(0, 0.182, 0.148);
        const cheekGuardL = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.085, 0.042), helmetMat);
        cheekGuardL.position.set(-0.088, 0.118, 0.12);
        const cheekGuardR = cheekGuardL.clone();
        cheekGuardR.position.x = 0.088;
        head.add(visorFrame, cheekGuardL, cheekGuardR);
      }
    }

    // Hair + Secondary Hair Tail Physics
    if (!isHipHop) {
      const hairCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.158, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
        hairMat,
      );
      hairCap.position.set(0, 0.19, -0.016);
      hairCap.rotation.x = -0.18;
      head.add(hairCap);
    }

    if (effectiveHairStyle === 'ponytail' && !isHipHop) {
      hairTailPivot = new THREE.Group();
      hairTailPivot.position.set(0, 0.21, -0.155);
      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.24, 6, 10), hairMat);
      tail.position.set(0, -0.12, -0.04);
      tail.rotation.x = 0.25;
      hairTailPivot.add(tail);
      head.add(hairTailPivot);
    } else if (effectiveHairStyle === 'mohawk' && !isHipHop) {
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.24), hairMat);
      crest.position.set(0, 0.31, -0.01);
      head.add(crest);
    } else if (effectiveHairStyle === 'long' && !isHipHop) {
      hairTailPivot = new THREE.Group();
      hairTailPivot.position.set(0, 0.17, -0.13);
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.075), hairMat);
      sheet.position.set(0, -0.15, -0.015);
      hairTailPivot.add(sheet);
      head.add(hairTailPivot);
    }

    // Distinct Per-Character 3D Headgear
    if (isHipHop) {
      // AAA REMASTER: Luxury Snapback Cap (Animated Pivot + Fire Beat Red Accent), Floating Crown Halo,
      // Exclusive 'YOS' Mask, Glowing Style Eyes, Optional Futuristic Shades, Neck Headphones & Hoop Earrings
      const hhCapMat = new THREE.MeshPhysicalMaterial({
        color: hiphopPalette.capColor,
        normalMap: hhPbr?.leatherNormal ?? null,
        normalScale: new THREE.Vector2(0.5, 0.5),
        roughness: 0.36,
        metalness: 0.28,
        clearcoat: hiphopPalette.clearcoat * 0.65,
      });
      const hhCapTrimMat = new THREE.MeshPhysicalMaterial({
        color: hiphopPalette.capTrim,
        roughness: 0.12,
        metalness: 0.98,
        clearcoat: 1.0,
      });
      const hhMaskMat = new THREE.MeshStandardMaterial({
        color: '#09090f',
        map: hhPbr?.maskLogoByVariant[hiphopVariant] ?? null,
        roughness: 0.56,
        metalness: 0.22,
      });
      const hhEyeGlow = new THREE.MeshBasicMaterial({ color: hiphopPalette.eye });
      const hhHeadphoneMat = new THREE.MeshPhysicalMaterial({
        color: '#0a0a11',
        roughness: 0.28,
        metalness: 0.85,
        clearcoat: 0.85,
      });
      const hhHaloMat = new THREE.MeshBasicMaterial({
        color: hiphopPalette.halo,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });

      // Tapered streetwear fade hair along sides/back under cap
      const fadeHair = new THREE.Mesh(
        new THREE.CylinderGeometry(0.152, 0.142, 0.085, 16, 1, true, Math.PI * 0.3, Math.PI * 1.4),
        hairMat,
      );
      fadeHair.position.set(0, 0.165, -0.01);
      fadeHair.rotation.y = Math.PI;
      head.add(fadeHair);

      // Subtle Luxury Metallic Hoop Earrings
      for (const s of [-1, 1] as const) {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.004, 6, 12), hhCapTrimMat);
        hoop.position.set(s * 0.148, 0.135, 0.01);
        hoop.rotation.y = Math.PI / 2;
        head.add(hoop);
      }

      // Fierce Glowing Style-Reactive Eyes
      for (const s of [-1, 1] as const) {
        const browShade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.015, 0.024), hairMat);
        browShade.position.set(s * 0.052, 0.205, 0.148);
        browShade.rotation.z = s * -0.16;
        const glowEye = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.016, 0.018), hhEyeGlow);
        glowEye.position.set(s * 0.052, 0.176, 0.158);
        glowEye.rotation.z = s * -0.09;
        head.add(browShade, glowEye);
      }

      // Optional Futuristic Streetwear Sunglasses (Toggle via custom.hiphopShades)
      const shadesGroup = new THREE.Group();
      const shadeLensMat = new THREE.MeshPhysicalMaterial({
        color: '#07060d',
        roughness: 0.06,
        metalness: 0.94,
        clearcoat: 1.0,
        emissive: new THREE.Color(hiphopPalette.aura),
        emissiveIntensity: 0.28,
      });
      const visorBar = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.056, 0.03), shadeLensMat);
      visorBar.position.set(0, 0.178, 0.164);
      const topFrame = new THREE.Mesh(new THREE.BoxGeometry(0.252, 0.012, 0.036), hhCapTrimMat);
      topFrame.position.set(0, 0.208, 0.164);
      for (const s of [-1, 1] as const) {
        const armTemple = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.016, 0.16), hhCapTrimMat);
        armTemple.position.set(s * 0.125, 0.184, 0.088);
        shadesGroup.add(armTemple);
      }
      shadesGroup.add(visorBar, topFrame);
      shadesGroup.visible = Boolean(custom.hiphopShades);
      head.add(shadesGroup);
      group.userData.hiphopShadesGroup = shadesGroup;

      // Sculpted Exclusive Black Lower-Face Mask with Crisp 'YOS' Emblem & Metallic Trim
      const yosMask = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.118, 0.104, 18), hhMaskMat);
      yosMask.scale.set(1.05, 1, 1.08);
      yosMask.position.set(0, 0.095, 0.036);
      const maskTrimTop = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.014, 0.022), hhCapTrimMat);
      maskTrimTop.position.set(0, 0.145, 0.15);
      head.add(yosMask, maskTrimTop);

      // Luxury Over-Ear Hip Hop Headphones Resting Around the Neck
      const headphones = new THREE.Group();
      headphones.position.set(0, 0.008, 0.025);
      const neckBand = new THREE.Mesh(
        new THREE.TorusGeometry(0.158, 0.018, 10, 24, Math.PI * 1.18),
        hhHeadphoneMat,
      );
      neckBand.rotation.x = Math.PI / 2 + 0.18;
      neckBand.rotation.z = -Math.PI * 0.09;
      headphones.add(neckBand);
      for (const s of [-1, 1] as const) {
        const earCup = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.044, 16), hhHeadphoneMat);
        earCup.rotation.z = Math.PI / 2;
        earCup.rotation.y = s * -0.45;
        earCup.position.set(s * 0.138, 0.01, 0.088);
        const earRing = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.008, 8, 16), hhCapTrimMat);
        earRing.rotation.y = Math.PI / 2 + s * -0.45;
        earRing.position.set(s * 0.16, 0.01, 0.098);
        headphones.add(earCup, earRing);
      }
      head.add(headphones);

      // Animated Luxury Snapback Cap Crown + Curved Brim + 3D Metallic 'Y' Crest
      const capPivot = new THREE.Group();
      capPivot.position.set(0, 0.215, -0.006);
      const capCrown = new THREE.Mesh(
        new THREE.SphereGeometry(0.176, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
        hhCapMat,
      );
      const capTopBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.014, 12), hhCapTrimMat);
      capTopBtn.position.set(0, 0.172, 0);
      const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.212, 0.016, 0.175), hhCapMat);
      capBrim.position.set(0, 0.014, 0.172);
      capBrim.rotation.x = 0.08;
      const brimTrim = new THREE.Mesh(new THREE.BoxGeometry(0.216, 0.018, 0.022), hhCapTrimMat);
      brimTrim.position.set(0, 0.008, 0.256);
      const capBadgeBg = new THREE.Mesh(
        new THREE.BoxGeometry(0.096, 0.076, 0.018),
        new THREE.MeshStandardMaterial({
          map: hhPbr?.capBadgeByVariant[hiphopVariant] ?? null,
          roughness: 0.22,
          metalness: 0.78,
        }),
      );
      capBadgeBg.position.set(0, 0.074, 0.16);
      capBadgeBg.rotation.x = -0.24;
      const capYStem = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.032, 0.016), hhCapTrimMat);
      capYStem.position.set(0, 0.056, 0.172);
      const capYL = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.03, 0.016), hhCapTrimMat);
      capYL.position.set(-0.013, 0.082, 0.167);
      capYL.rotation.z = 0.54;
      const capYR = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.03, 0.016), hhCapTrimMat);
      capYR.position.set(0.013, 0.082, 0.167);
      capYR.rotation.z = -0.54;
      capPivot.add(capCrown, capTopBtn, capBrim, brimTrim, capBadgeBg, capYStem, capYL, capYR);
      head.add(capPivot);
      group.userData.hiphopCapPivot = capPivot;

      // Floating Holographic Royal Crown Halo Above Cap (Faithful to Reference Art Hero!)
      const crownHalo = new THREE.Group();
      crownHalo.position.set(0, 0.455, -0.01);
      const haloBand = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.008, 8, 28), hhHaloMat);
      haloBand.rotation.x = Math.PI / 2;
      crownHalo.add(haloBand);
      for (let k = 0; k < 5; k++) {
        const ang = (k / 5) * Math.PI * 2;
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.095, 4), hhHaloMat);
        spire.position.set(Math.cos(ang) * 0.142, 0.048, Math.sin(ang) * 0.142);
        spire.rotation.z = -Math.cos(ang) * 0.2;
        spire.rotation.x = Math.sin(ang) * 0.2;
        crownHalo.add(spire);
      }
      head.add(crownHalo);
      group.userData.hiphopCrownHalo = crownHalo;
    } else if (isCrimsonFang && cfTex) {
      // UPGRADED CRIMSON FANG HEAD: Backward Matte-Black Tactical Cap + 5-LED Visor Rail + Glowing Violet Eyes + Neon-Lime Skull Fang Mask
      const cfCapMat = new THREE.MeshStandardMaterial({
        color: '#11141b',
        roughness: 0.72,
        metalness: 0.18,
      });
      const cfLedMat = new THREE.MeshBasicMaterial({ color: '#e2e8f0' });
      const cfVioletEye = new THREE.MeshBasicMaterial({ color: '#b47cff' });
      const cfLimeGlow = new THREE.MeshStandardMaterial({
        color: '#5eff3a',
        emissive: new THREE.Color('#39e51d'),
        emissiveIntensity: 1.95,
        roughness: 0.22,
        metalness: 0.3,
      });
      const cfMaskMat = new THREE.MeshStandardMaterial({
        map: cfTex.skullMaskTex,
        roughness: 0.44,
        metalness: 0.26,
      });

      // Backward cap dome + curved rear brim + temple ear comms
      const capDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.168, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
        cfCapMat,
      );
      capDome.scale.set(0.95, 1.02, 1.06);
      capDome.position.set(0, 0.215, -0.014);
      capDome.rotation.x = -0.14;
      const rearBrim = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.022, 0.115), cfCapMat);
      rearBrim.position.set(0, 0.212, -0.175);
      rearBrim.rotation.x = 0.22;

      for (const s of [-1, 1] as const) {
        const earPod = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.034, 14), cfCapMat);
        earPod.rotation.z = Math.PI / 2;
        earPod.position.set(s * 0.15, 0.205, -0.01);
        head.add(earPod);
      }

      // Horizontal Forehead Cyber-Visor Rail with 5 Glowing LED Pips
      const visorRail = new THREE.Mesh(new THREE.BoxGeometry(0.285, 0.044, 0.056), cfCapMat);
      visorRail.position.set(0, 0.232, 0.132);
      const visorTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.292, 0.008, 0.06),
        new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.35, metalness: 0.78 }),
      );
      visorTrim.position.set(0, 0.254, 0.132);
      for (let i = 0; i < 5; i++) {
        const pip = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), cfLedMat);
        pip.position.set(-0.064 + i * 0.032, 0.232, 0.162);
        head.add(pip);
      }

      // Fierce Glowing Violet Eyes + Dark Sculpted Brows
      for (const s of [-1, 1] as const) {
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.015, 0.028), cfCapMat);
        brow.position.set(s * 0.052, 0.202, 0.146);
        brow.rotation.z = s * -0.18;
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.019, 0.018), cfVioletEye);
        eye.position.set(s * 0.052, 0.178, 0.152);
        eye.rotation.z = s * -0.1;
        head.add(brow, eye);
      }

      // Curved Sculpted Cyber-Skull Respirator Mask + 3D Glowing Neon-Lime Jaw & Fangs
      const maskShell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.145, 0.122, 0.145, 22, 1, false, -Math.PI * 0.42, Math.PI * 0.84),
        cfMaskMat,
      );
      maskShell.position.set(0, 0.095, 0.028);
      maskShell.scale.set(1.0, 1.0, 1.04);

      const chinCap = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 12), cfCapMat);
      chinCap.scale.set(1.05, 0.45, 0.96);
      chinCap.position.set(0, 0.028, 0.042);

      // 3D Glowing Neon-Lime Jaw Grill Bar + Side Fangs
      const jawBar = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.028, 0.028), cfLimeGlow);
      jawBar.position.set(0, 0.072, 0.164);
      for (let t = -2; t <= 2; t++) {
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.032, 0.034), cfCapMat);
        tooth.position.set(t * 0.024, 0.072, 0.165);
        head.add(tooth);
      }
      for (const s of [-1, 1] as const) {
        const fang = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.088, 0.024), cfLimeGlow);
        fang.position.set(s * 0.092, 0.098, 0.138);
        fang.rotation.z = s * 0.62;
        fang.rotation.y = s * 0.48;
        head.add(fang);
      }

      head.add(capDome, rearBrim, visorRail, visorTrim, maskShell, chinCap, jawBar);
    } else if (bp.headgear === 'cyber_helm') {
      const shell = new THREE.Mesh(new THREE.SphereGeometry(0.178, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.6), helmetMat);
      shell.position.set(0, 0.205, -0.008);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.052, 0.04), emissiveMat);
      visor.position.set(0, 0.184, 0.152);
      head.add(shell, visor);
    } else if (bp.headgear === 'hood') {
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.188, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.66), jacketMat);
      hood.position.set(0, 0.195, -0.025);
      hood.rotation.x = -0.22;
      head.add(hood);
    } else if (bp.headgear === 'crown') {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.154, 0.146, isSkeletonGod ? 0.062 : 0.055, isSkeletonGod ? 24 : 16, 1, !isSkeletonGod),
        accentMat,
      );
      band.position.set(0, 0.285, 0);
      head.add(band);
      if (isSkeletonGod) {
        const crownInnerGlow = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.011, 8, 24), emissiveMat);
        crownInnerGlow.rotation.x = Math.PI / 2;
        crownInnerGlow.position.set(0, 0.258, 0);
        head.add(crownInnerGlow);
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const point = new THREE.Mesh(
          new THREE.ConeGeometry(isSkeletonGod ? 0.032 : 0.028, isSkeletonGod ? (i % 2 === 0 ? 0.115 : 0.09) : 0.085, 4),
          emissiveMat,
        );
        point.position.set(Math.cos(a) * 0.142, isSkeletonGod ? 0.35 : 0.34, Math.sin(a) * 0.142);
        head.add(point);
      }
    } else if (bp.headgear === 'tiara') {
      for (const s of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.12, 0.08), emissiveMat);
        wing.position.set(s * 0.165, 0.255, 0.04);
        wing.rotation.z = s * -0.45;
        head.add(wing);
      }
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), emissiveMat);
      gem.position.set(0, 0.28, 0.145);
      head.add(gem);
    } else if (bp.headgear === 'frost_crown') {
      for (let i = 0; i < 5; i++) {
        const a = -1.1 + i * 0.55;
        const crystal = new THREE.Mesh(new THREE.ConeGeometry(0.026, i === 2 ? 0.18 : 0.12, 5), emissiveMat);
        crystal.position.set(Math.sin(a) * 0.138, 0.31, Math.cos(a) * 0.115);
        crystal.rotation.x = 0.22;
        head.add(crystal);
      }
    } else if (bp.headgear === 'mythic_shards') {
      // Floating shattered-reality halo shards above head
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), emissiveMat);
        shard.position.set(Math.cos(a) * 0.22, 0.36 + (i % 2) * 0.05, Math.sin(a) * 0.22);
        head.add(shard);
      }
    } else if (bp.headgear === 'helmet') {
      const helmetShell = new THREE.Mesh(new THREE.SphereGeometry(0.176, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), helmetMat);
      helmetShell.position.set(0, 0.205, -0.01);
      const nvgMount = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.05, 0.03), gearMat);
      nvgMount.position.set(0, 0.255, 0.16);
      head.add(helmetShell, nvgMount);
    } else {
      const capCrown = new THREE.Mesh(new THREE.SphereGeometry(0.166, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), helmetMat);
      capCrown.position.set(0, 0.205, -0.005);
      const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.018, 0.145), gearMat);
      capBrim.position.set(0, 0.228, 0.145);
      capBrim.rotation.x = 0.14;
      head.add(capCrown, capBrim);
    }

    // Tactical Comms Ear Defenders
    if (!isHipHop) {
      for (const s of [-1, 1]) {
        const earCup = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.038, isSkeletonGod ? 16 : 12), isSkeletonGod ? helmetMat : gearMat);
        earCup.rotation.z = Math.PI / 2;
        earCup.position.set(s * 0.166, 0.155, -0.005);
        head.add(earCup);
        if (isSkeletonGod) {
          const earGlow = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.007, 6, 14), emissiveMat);
          earGlow.rotation.y = Math.PI / 2;
          earGlow.position.set(s * 0.188, 0.155, -0.005);
          head.add(earGlow);
        }
      }
    }
  }

  // Orbiting Mythic / Exclusive Aura Halo
  let orbitGroup: THREE.Group | null = null;
  if (bp.hasOrbitHalo && !isOmegaVoid) {
    orbitGroup = new THREE.Group();
    orbitGroup.position.set(0, 0.55, -0.18);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.014, 8, 36), emissiveMat);
    orbitGroup.add(halo);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const node = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), emissiveMat);
      node.position.set(Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0);
      orbitGroup.add(node);
    }
    body.add(orbitGroup);
  }

  // Subtle swirling Mythic Aura + Omega Void Cosmic Motes & Dimensional Floor Glyph
  let auraGroup: THREE.Group | null = null;
  let auraRingA: THREE.Mesh | null = null;
  let auraRingB: THREE.Mesh | null = null;
  let auraMotes: THREE.Mesh[] | null = null;
  let voidCosmicMotes: THREE.Mesh[] | null = null;
  let voidFloorGlyph: THREE.Mesh | null = null;
  let dragonShoulderFlames: THREE.Mesh[] | null = null;
  let dragonSmokeMotes: THREE.Mesh[] | null = null;
  let dragonSparkMotes: THREE.Mesh[] | null = null;
  let dragonTransformRing: THREE.Mesh | null = null;
  let dragonLandingRing: THREE.Mesh | null = null;
  let chronoMiniClocks: THREE.Group[] | null = null;
  let chronoLightParticles: THREE.Mesh[] | null = null;
  let chronoFloorDial: THREE.Group | null = null;
  let chronoLandingRing: THREE.Mesh | null = null;
  let chronoEmoteClock: THREE.Group | null = null;
  let chronoVictoryCrown: THREE.Group | null = null;
  let nullxDataCubes: THREE.Mesh[] | null = null;
  let nullxHoloScreen: THREE.Group | null = null;
  let nullxFloorPortal: THREE.Group | null = null;
  let nullxLandingPortal: THREE.Mesh | null = null;
  let nullxVictoryCrown: THREE.Group | null = null;
  let bbSparks: THREE.Mesh[] | null = null;
  let bbWarConsole: THREE.Group | null = null;
  let bbFloorRing: THREE.Group | null = null;
  let bbLandingRing: THREE.Mesh | null = null;
  let bbVictoryCrest: THREE.Group | null = null;
  let phantomShadowMotes: THREE.Mesh[] | null = null;
  let phantomRoyalHalo: THREE.Mesh | null = null;
  let phantomGhostEmblem: THREE.Group | null = null;
  let phantomGlitchRing: THREE.Mesh | null = null;
  let banZeroWristHolo: THREE.Group | null = null;

  if (isPhantomElite) {
    // Subtle dark stealth smoke motes (emphasized cleanly in Phantom Shadow, subtle shimmer on Protocol/Landing)
    phantomShadowMotes = [];
    const moteMat = new THREE.MeshBasicMaterial({
      color: phantomPalette.smokeColor,
      transparent: true,
      opacity: phantomVariant === 'phantom_shadow' ? 0.55 : 0.35,
      depthWrite: false,
    });
    for (let i = 0; i < 6; i++) {
      const mote = new THREE.Mesh(new THREE.DodecahedronGeometry(0.055 + (i % 2) * 0.018, 0), moteMat);
      mote.visible = phantomVariant === 'phantom_shadow';
      body.add(mote);
      phantomShadowMotes.push(mote);
    }

    // Delicate thin violet aura ring (visible in Phantom Royal or subtle Victory aura)
    phantomRoyalHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.54, 0.565, 32),
      new THREE.MeshBasicMaterial({
        color: '#a855f7',
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    phantomRoyalHalo.rotation.x = -Math.PI / 2;
    phantomRoyalHalo.position.y = 0.042;
    phantomRoyalHalo.visible = phantomVariant === 'phantom_royal';
    group.add(phantomRoyalHalo);

    // Subtle holographic Phantom crest behind character (for Ghost Protocol emote, Victory, or brief Digital Sign)
    phantomGhostEmblem = new THREE.Group();
    phantomGhostEmblem.position.set(0, 1.56, -0.34);
    const emMat = new THREE.MeshBasicMaterial({
      color: '#a855f7',
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const silMat = new THREE.MeshBasicMaterial({
      color: '#e2e8f0',
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const outerCircle = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.545, 32), emMat);
    const innerDiamond = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.305, 4), silMat);
    innerDiamond.rotation.z = Math.PI / 4;
    phantomGhostEmblem.add(outerCircle, innerDiamond);
    phantomGhostEmblem.visible = false;
    group.add(phantomGhostEmblem);

    // Clean arrival / landing pulse ring
    phantomGlitchRing = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.52, 24),
      new THREE.MeshBasicMaterial({
        color: '#a855f7',
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    phantomGlitchRing.rotation.x = -Math.PI / 2;
    phantomGlitchRing.position.y = 0.046;
    phantomGlitchRing.visible = false;
    group.add(phantomGlitchRing);
  }

  let banZeroHaloRing: THREE.Mesh | null = null;
  let banZeroOrbitBanner: THREE.Group | null = null;
  let banZeroDigitalParticles: THREE.Mesh[] | null = null;
  let banZeroGlitchRing: THREE.Mesh | null = null;
  let banZeroVictoryBurst: THREE.Group | null = null;

  if (isBanZero) {
    // 1. Crimson Glowing Halo Ring Behind Head
    banZeroHaloRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.27, 0.014, 8, 32),
      new THREE.MeshBasicMaterial({
        color: banZeroVariant === 'banzero_shadow' ? '#a855f7' : '#ef4444',
        transparent: true,
        opacity: 0.9,
      }),
    );
    banZeroHaloRing.position.set(0, 0.19, -0.18);
    head.add(banZeroHaloRing);

    // 2. Orbiting BAN & UNBANNED Holographic Banner Ring Around Hero
    banZeroOrbitBanner = new THREE.Group();
    banZeroOrbitBanner.position.set(0, 0.42, 0);
    const orbitCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.66, 0.66, 0.13, 32, 1, true),
      new THREE.MeshBasicMaterial({
        map: bzPbr?.orbitGlyphTex ?? null,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    banZeroOrbitBanner.add(orbitCyl);
    body.add(banZeroOrbitBanner);

    // 3. Floating Black Digital Voxel Particles Around Character
    const blackPixelMat = new THREE.MeshStandardMaterial({
      color: '#040407',
      emissive: new THREE.Color(banZeroPalette.energySecondary),
      emissiveIntensity: 0.35,
      roughness: 0.2,
      metalness: 0.9,
    });
    banZeroDigitalParticles = [];
    for (let i = 0; i < 12; i++) {
      const px = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.036), blackPixelMat);
      body.add(px);
      banZeroDigitalParticles.push(px);
    }

    // 4. Legendary Spawn / Glitch Shockwave Ring
    banZeroGlitchRing = new THREE.Mesh(
      new THREE.RingGeometry(0.48, 0.62, 16),
      new THREE.MeshBasicMaterial({
        color: '#a855f7',
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    banZeroGlitchRing.rotation.x = -Math.PI / 2;
    banZeroGlitchRing.position.y = 0.048;
    banZeroGlitchRing.visible = false;
    group.add(banZeroGlitchRing);

    // 5. UNBANNED VICTORY Light Burst Crown & Beams
    banZeroVictoryBurst = new THREE.Group();
    banZeroVictoryBurst.position.set(0, 1.48, -0.32);
    const vHaloA = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.024, 8, 28), emissiveMat);
    const vHaloB = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.018, 6, 6), banZeroSecondaryMat);
    banZeroVictoryBurst.add(vHaloA, vHaloB);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const beam = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.36, 4), i % 2 === 0 ? emissiveMat : banZeroSecondaryMat);
      beam.position.set(Math.cos(ang) * 0.94, Math.sin(ang) * 0.94, 0);
      beam.rotation.z = ang - Math.PI / 2;
      banZeroVictoryBurst.add(beam);
    }
    banZeroVictoryBurst.visible = false;
    group.add(banZeroVictoryBurst);
  }

  if (isBloodbyte) {
    // 1. Orbiting Crimson/Amber Combat Spark Shards
    bbSparks = [];
    for (let i = 0; i < 10; i++) {
      const shard = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.036 + (i % 3) * 0.01, 0),
        i % 2 === 0 ? emissiveMat : bbSecondaryMat,
      );
      body.add(shard);
      bbSparks.push(shard);
    }

    // 2. Floating Crimson Holographic War Command Console (TOTAL DOMINATION & WAR IDLE)
    bbWarConsole = new THREE.Group();
    bbWarConsole.position.set(0, 0.38, 0.66);
    const wTex = getBloodbyteWarConsoleTex();
    const wPane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 0.5),
      new THREE.MeshBasicMaterial({
        map: wTex,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const wPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.42, 6), emissiveMat);
    wPillar.position.y = -0.34;
    bbWarConsole.add(wPane, wPillar);
    bbWarConsole.visible = false;
    body.add(bbWarConsole);

    // 3. Rotating Tactical Battlefield Floor Ring
    bbFloorRing = new THREE.Group();
    bbFloorRing.position.y = 0.04;
    const bfMatA = new THREE.MeshBasicMaterial({
      color: bbPalette.energyCore,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const bfMatB = new THREE.MeshBasicMaterial({
      color: bbPalette.energySecondary,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const outerOct = new THREE.Mesh(new THREE.RingGeometry(0.66, 0.72, 8), bfMatA);
    outerOct.rotation.x = -Math.PI / 2;
    const innerOct = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.47, 4), bfMatB);
    innerOct.rotation.x = -Math.PI / 2;
    bbFloorRing.add(outerOct, innerOct);
    group.add(bbFloorRing);

    // 4. Power Landing Shockwave Ring
    bbLandingRing = new THREE.Mesh(
      new THREE.RingGeometry(0.48, 0.85, 8),
      new THREE.MeshBasicMaterial({
        color: bbPalette.energyCore,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    bbLandingRing.rotation.x = -Math.PI / 2;
    bbLandingRing.position.y = 0.048;
    bbLandingRing.visible = false;
    group.add(bbLandingRing);

    // 5. Colossal Warlord Victory Crest Behind Head
    bbVictoryCrest = new THREE.Group();
    bbVictoryCrest.position.set(0, 1.56, -0.36);
    const vcRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.032, 6, 8), bfMatA);
    const vcInner = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.022, 6, 4), bfMatB);
    bbVictoryCrest.add(vcRing, vcInner);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.28, 4), bfMatA);
      ray.position.set(Math.cos(a) * 1.06, Math.sin(a) * 1.06, 0);
      ray.rotation.z = a - Math.PI / 2;
      bbVictoryCrest.add(ray);
    }
    bbVictoryCrest.visible = false;
    group.add(bbVictoryCrest);
  }

  if (isNullX) {
    // 1. Orbiting Digital Data Cubes
    nullxDataCubes = [];
    for (let i = 0; i < 10; i++) {
      const cube = new THREE.Mesh(
        new THREE.BoxGeometry(0.042 + (i % 3) * 0.012, 0.042 + (i % 3) * 0.012, 0.042 + (i % 3) * 0.012),
        i % 2 === 0 ? emissiveMat : nullxSecondaryMat,
      );
      body.add(cube);
      nullxDataCubes.push(cube);
    }

    // 2. Floating Holographic Hacker Terminal Console (Opens in HACKER IDLE & TAKE CONTROL emote!)
    nullxHoloScreen = new THREE.Group();
    nullxHoloScreen.position.set(0, 0.42, 0.62);
    const screenTex = getNullXHoloScreenTex();
    const screenPane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 0.46),
      new THREE.MeshBasicMaterial({
        map: screenTex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const sideBarL = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.5, 0.018), nullxSecondaryMat);
    sideBarL.position.x = -0.39;
    const sideBarR = sideBarL.clone();
    sideBarR.position.x = 0.39;
    nullxHoloScreen.add(screenPane, sideBarL, sideBarR);
    nullxHoloScreen.visible = false;
    body.add(nullxHoloScreen);

    // 3. Rotating Hex Digital Floor Portal Ring
    nullxFloorPortal = new THREE.Group();
    nullxFloorPortal.position.y = 0.04;
    const fpMatA = new THREE.MeshBasicMaterial({
      color: nullxPalette.energyCore,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const fpMatB = new THREE.MeshBasicMaterial({
      color: nullxPalette.energySecondary,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const hexOut = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.68, 6), fpMatA);
    hexOut.rotation.x = -Math.PI / 2;
    const hexIn = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.45, 6), fpMatB);
    hexIn.rotation.x = -Math.PI / 2;
    nullxFloorPortal.add(hexOut, hexIn);
    group.add(nullxFloorPortal);

    // 4. Portal Landing Shockwave
    nullxLandingPortal = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.78, 6),
      new THREE.MeshBasicMaterial({
        color: nullxPalette.energySecondary,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    nullxLandingPortal.rotation.x = -Math.PI / 2;
    nullxLandingPortal.position.y = 0.046;
    nullxLandingPortal.visible = false;
    group.add(nullxLandingPortal);

    // 5. Colossal Electronic Victory Crown Behind Head (GOD VICTORY)
    nullxVictoryCrown = new THREE.Group();
    nullxVictoryCrown.position.set(0, 1.56, -0.35);
    const vcRing = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.028, 6, 6), fpMatA);
    const vcInner = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.018, 6, 6), fpMatB);
    nullxVictoryCrown.add(vcRing, vcInner);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 4), i % 2 === 0 ? fpMatA : fpMatB);
      ray.position.set(Math.cos(a) * 0.96, Math.sin(a) * 0.96, 0);
      ray.rotation.z = a - Math.PI / 2;
      nullxVictoryCrown.add(ray);
    }
    nullxVictoryCrown.visible = false;
    group.add(nullxVictoryCrown);
  }

  if (isChronovex) {
    // 1. Orbiting Miniature Floating Clocks
    chronoMiniClocks = [];
    for (let i = 0; i < 4; i++) {
      const mini = new THREE.Group();
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.008, 6, 18), accentMat);
      const inner = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.005, 6, 16), emissiveMat);
      const handA = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.048, 0.006), accentMat);
      handA.position.y = 0.018;
      const handB = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.007, 0.006), emissiveMat);
      handB.position.x = 0.015;
      mini.add(rim, inner, handA, handB);
      body.add(mini);
      chronoMiniClocks.push(mini);
    }

    // 2. Golden & Cyan Temporal Light Motes Rising Around Hero
    const chronoParticleMat = new THREE.MeshBasicMaterial({
      color: chronoPalette.particleColor,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    chronoLightParticles = [];
    for (let i = 0; i < 12; i++) {
      const mote = new THREE.Mesh(new THREE.OctahedronGeometry(0.016 + (i % 3) * 0.005, 0), chronoParticleMat);
      body.add(mote);
      chronoLightParticles.push(mote);
    }

    // 3. Celestial Time Energy Circle Underfoot
    chronoFloorDial = new THREE.Group();
    chronoFloorDial.position.y = 0.038;
    const dialMat = new THREE.MeshBasicMaterial({
      color: chronoPalette.energySecondary,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const goldDialMat = new THREE.MeshBasicMaterial({
      color: chronoPalette.energyCore,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const outerCircle = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.63, 36), goldDialMat);
    outerCircle.rotation.x = -Math.PI / 2;
    const innerCircle = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.42, 12), dialMat);
    innerCircle.rotation.x = -Math.PI / 2;
    chronoFloorDial.add(outerCircle, innerCircle);
    for (let t = 0; t < 12; t++) {
      const a = (t / 12) * Math.PI * 2;
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.004, t % 3 === 0 ? 0.14 : 0.08), goldDialMat);
      tick.position.set(Math.cos(a) * 0.5, 0.002, Math.sin(a) * 0.5);
      tick.rotation.y = -a + Math.PI / 2;
      chronoFloorDial.add(tick);
    }
    group.add(chronoFloorDial);

    // 4. Dimension Landing Crystal Shockwave Ring
    chronoLandingRing = new THREE.Mesh(
      new THREE.RingGeometry(0.48, 0.72, 12),
      new THREE.MeshBasicMaterial({
        color: chronoPalette.eyeColor,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    chronoLandingRing.rotation.x = -Math.PI / 2;
    chronoLandingRing.position.y = 0.042;
    chronoLandingRing.visible = false;
    group.add(chronoLandingRing);

    // 5. Colossal Time Backdrop Clock (Appears during STOP THE UNIVERSE emote)
    chronoEmoteClock = new THREE.Group();
    chronoEmoteClock.position.set(0, 1.38, -0.45);
    const bigRim = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.025, 10, 48), goldDialMat);
    const bigInner = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.016, 8, 40), dialMat);
    const bigHandH = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.55, 0.01), goldDialMat);
    bigHandH.position.set(0, 0.25, 0);
    const bigHandM = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.82, 0.01), dialMat);
    bigHandM.position.set(0.32, 0.22, 0);
    bigHandM.rotation.z = -0.95;
    chronoEmoteClock.add(bigRim, bigInner, bigHandH, bigHandM);
    for (let t = 0; t < 12; t++) {
      const a = (t / 12) * Math.PI * 2;
      const numTick = new THREE.Mesh(new THREE.BoxGeometry(0.03, t % 3 === 0 ? 0.16 : 0.09, 0.01), goldDialMat);
      numTick.position.set(Math.cos(a) * 1.02, Math.sin(a) * 1.02, 0);
      numTick.rotation.z = a + Math.PI / 2;
      chronoEmoteClock.add(numTick);
    }
    chronoEmoteClock.visible = false;
    group.add(chronoEmoteClock);

    // 6. Eternal Victory Giant Imperial Time Crown
    chronoVictoryCrown = new THREE.Group();
    chronoVictoryCrown.position.set(0, 1.75, -0.35);
    const crownBand = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.022, 8, 32), goldDialMat);
    crownBand.rotation.x = Math.PI * 0.42;
    chronoVictoryCrown.add(crownBand);
    for (let s = 0; s < 8; s++) {
      const a = (s / 8) * Math.PI * 2;
      const spire = new THREE.Mesh(new THREE.OctahedronGeometry(s % 2 === 0 ? 0.085 : 0.055, 0), s % 2 === 0 ? goldDialMat : dialMat);
      spire.scale.set(0.55, 1.8, 0.55);
      spire.position.set(Math.cos(a) * 0.52, 0.24, Math.sin(a) * 0.52);
      chronoVictoryCrown.add(spire);
    }
    chronoVictoryCrown.visible = false;
    group.add(chronoVictoryCrown);
  } else if (isInfernusDragon) {
    // Signature Thermal Shoulder Flames + Idle Smoke + Run Sparks + Landing / Transformation Rings
    const flameMat = new THREE.MeshBasicMaterial({
      color: dragonPalette.energyCore,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const smokeMat = new THREE.MeshBasicMaterial({
      color: dragonPalette.smokeColor,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    dragonShoulderFlames = [];
    for (const s of [-1, 1]) {
      for (let f = 0; f < 3; f++) {
        const wisp = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.11, 5), flameMat);
        wisp.position.set(s * (0.34 + f * 0.03), 0.79 + f * 0.035, (f - 1) * 0.045);
        body.add(wisp);
        dragonShoulderFlames.push(wisp);
      }
    }
    dragonSmokeMotes = [];
    for (let i = 0; i < 6; i++) {
      const smoke = new THREE.Mesh(new THREE.DodecahedronGeometry(0.032, 0), smokeMat);
      body.add(smoke);
      dragonSmokeMotes.push(smoke);
    }
    dragonSparkMotes = [];
    for (let i = 0; i < 8; i++) {
      const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), flameMat);
      body.add(spark);
      dragonSparkMotes.push(spark);
    }
    dragonTransformRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.022, 8, 32),
      new THREE.MeshBasicMaterial({
        color: dragonPalette.energyCore,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    dragonTransformRing.rotation.x = Math.PI / 2;
    dragonTransformRing.position.y = 0.08;
    dragonTransformRing.visible = false;
    group.add(dragonTransformRing);

    dragonLandingRing = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.68, 12),
      new THREE.MeshBasicMaterial({
        color: dragonPalette.energyCore,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    dragonLandingRing.rotation.x = -Math.PI / 2;
    dragonLandingRing.position.y = 0.04;
    dragonLandingRing.visible = false;
    group.add(dragonLandingRing);
  } else if (isOmegaVoid) {
    const moteMat = new THREE.MeshBasicMaterial({
      color: voidPalette.energyCore,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    voidCosmicMotes = [];
    for (let i = 0; i < 12; i++) {
      const mote = new THREE.Mesh(new THREE.OctahedronGeometry(0.018 + (i % 3) * 0.005, 0), moteMat);
      voidCosmicMotes.push(mote);
      body.add(mote);
    }

    const glyphMat = new THREE.MeshBasicMaterial({
      color: voidPalette.energySecondary,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    voidFloorGlyph = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.52, 6), glyphMat);
    voidFloorGlyph.rotation.x = -Math.PI / 2;
    voidFloorGlyph.position.y = 0.04;
    voidFloorGlyph.visible = false;
    group.add(voidFloorGlyph);
  } else if (isSkeletonGod) {
    auraGroup = new THREE.Group();
    auraGroup.position.set(0, 0.42, 0);
    const auraMat = new THREE.MeshBasicMaterial({
      color: skelPalette.secondaryGlow,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const moteMat = new THREE.MeshBasicMaterial({
      color: skelPalette.trim,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    auraRingA = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.01, 6, 42), auraMat);
    auraRingA.rotation.x = Math.PI * 0.42;
    auraRingA.rotation.y = 0.25;
    auraRingB = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.008, 6, 36), auraMat);
    auraRingB.rotation.x = -Math.PI * 0.36;
    auraRingB.rotation.y = -0.3;
    auraGroup.add(auraRingA, auraRingB);

    auraMotes = [];
    for (let i = 0; i < 10; i++) {
      const mote = new THREE.Mesh(new THREE.OctahedronGeometry(0.022 + (i % 3) * 0.007, 0), moteMat);
      auraMotes.push(mote);
      auraGroup.add(mote);
    }
    body.add(auraGroup);
  }

  // Detailed Arms + Sculpted Gloved Hands with Articulated Fingers & Dragon Claws
  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.285, 0.61, 0);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.22, 8, 10), jacketMat);
    upper.position.y = -0.16;
    upper.castShadow = true;
    arm.add(upper);

    if (isChronovex) {
      // Golden & cyan energy conduits tracing upper arm
      const upperGoldLine = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.22, 0.078), accentMat);
      upperGoldLine.position.set(side * 0.01, -0.16, 0.012);
      const upperCyanLine = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.2, 0.082), emissiveMat);
      upperCyanLine.position.set(side * 0.01, -0.16, 0.014);
      arm.add(upperGoldLine, upperCyanLine);
    }

    if (isSkeletonGod || isOmegaVoid || isInfernusDragon || isChronovex) {
      const elbowRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.068, 0.009, 6, 14),
        isOmegaVoid || isInfernusDragon || isChronovex ? accentMat : emissiveMat,
      );
      elbowRing.rotation.x = Math.PI / 2;
      elbowRing.position.y = -0.27;
      arm.add(elbowRing);
    }

    if (isPhantomHood && hoodPbr) {
      // Rolled-up trench coat sleeve cuff + dark seam on upper arm
      const rolledCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.074, 0.07, 12), jacketMat);
      rolledCuff.position.y = -0.255;
      arm.add(rolledCuff);

      if (side === -1) {
        // VIEWER-LEFT CYBERNETIC PURPLE & CHROME MECHANICAL ARM + 5 ARTICULATED FINGERS
        hoodCyberEmissiveMat = new THREE.MeshStandardMaterial({
          color: '#ffffff',
          map: hoodPbr.cyberEmissive,
          emissive: new THREE.Color('#c084fc'),
          emissiveMap: hoodPbr.cyberEmissive,
          emissiveIntensity: 1.9,
          roughness: 0.2,
          metalness: 0.5,
        });
        const cyberArmMat = new THREE.MeshPhysicalMaterial({
          color: '#ffffff',
          map: hoodPbr.cyberAlbedo,
          normalMap: hoodPbr.cyberNormal,
          normalScale: new THREE.Vector2(0.95, 0.95),
          roughnessMap: hoodPbr.cyberRough,
          metalnessMap: hoodPbr.cyberMetal,
          emissive: new THREE.Color('#a855f7'),
          emissiveMap: hoodPbr.cyberEmissive,
          emissiveIntensity: 1.55,
          roughness: 0.28,
          metalness: 0.88,
          clearcoat: 0.92,
          clearcoatRoughness: 0.08,
        });
        const chromeJointMat = new THREE.MeshPhysicalMaterial({
          color: '#e2e8f0',
          roughness: 0.16,
          metalness: 0.96,
          clearcoat: 0.8,
        });

        hoodCyberElbowRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.011, 8, 16), chromeJointMat);
        hoodCyberElbowRing.rotation.x = Math.PI / 2;
        hoodCyberElbowRing.position.y = -0.275;

        const cyberForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.052, 0.21, 14), cyberArmMat);
        cyberForearm.position.y = -0.37;
        cyberForearm.castShadow = true;

        const pistonFront = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.19, 8), chromeJointMat);
        pistonFront.position.set(-0.045, -0.365, 0.036);
        const pistonBack = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.19, 8), hoodCyberEmissiveMat);
        pistonBack.position.set(-0.045, -0.365, -0.034);

        const mechWrist = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.05, 0.042, 12), chromeJointMat);
        mechWrist.position.y = -0.468;

        const mechPalm = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.082, 0.066), cyberArmMat);
        mechPalm.position.set(0, -0.515, 0.006);

        hoodCyberFingers = [];
        for (let f = 0; f < 4; f++) {
          const finger = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.056, 0.022), f % 2 === 0 ? chromeJointMat : cyberArmMat);
          finger.position.set(-0.027 + f * 0.018, -0.576, 0.018);
          finger.rotation.x = 0.24;
          arm.add(finger);
          hoodCyberFingers.push(finger);
        }
        const mechThumb = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.048, 0.026), chromeJointMat);
        mechThumb.position.set(0.044, -0.525, 0.032);
        mechThumb.rotation.set(0.32, 0, -0.35);
        hoodCyberFingers.push(mechThumb);

        arm.add(hoodCyberElbowRing, cyberForearm, pistonFront, pistonBack, mechWrist, mechPalm, mechThumb);
        return arm;
      }

      // VIEWER-RIGHT HUMAN FOREARM + CIRCULAR TACTICAL SMARTWATCH + FINGERLESS TACTICAL GLOVE
      const humanForearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.2, 8, 12), skinMat);
      humanForearm.position.y = -0.37;
      humanForearm.castShadow = true;

      const watchStrap = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.011, 6, 16), gearMat);
      watchStrap.rotation.x = Math.PI / 2;
      watchStrap.position.y = -0.445;
      const watchCase = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.018, 14), accentMat);
      watchCase.rotation.z = Math.PI / 2;
      watchCase.position.set(0.058, -0.445, 0.016);
      const watchFace = new THREE.Mesh(
        new THREE.CircleGeometry(0.019, 14),
        new THREE.MeshBasicMaterial({ color: '#38bdf8' }),
      );
      watchFace.rotation.y = Math.PI / 2;
      watchFace.position.set(0.068, -0.445, 0.016);

      const gloveBlackMat = new THREE.MeshStandardMaterial({ color: '#13161e', roughness: 0.56, metalness: 0.25 });
      const fingerlessPalm = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.078, 0.066), gloveBlackMat);
      fingerlessPalm.position.y = -0.51;
      const knucklePlate = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.024, 0.072), gearMat);
      knucklePlate.position.set(0, -0.535, 0.008);
      const exposedFingers = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.044, 0.048), skinMat);
      exposedFingers.position.set(0, -0.562, 0.014);
      exposedFingers.rotation.x = 0.28;
      const exposedThumb = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.044, 0.03), gloveBlackMat);
      exposedThumb.position.set(-0.042, -0.515, 0.032);
      exposedThumb.rotation.x = 0.35;

      arm.add(humanForearm, watchStrap, watchCase, watchFace, fingerlessPalm, knucklePlate, exposedFingers, exposedThumb);
      return arm;
    }

    const forearm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.062, 0.2, 8, 10),
      isOmegaVoid || isInfernusDragon || isChronovex ? helmetMat : skinMat,
    );
    forearm.position.y = -0.37;
    forearm.castShadow = true;
    arm.add(forearm);

    if (isPhantomElite) {
      // Precision mechanical matte-black vambrace + silver elbow cuff + compact wrist hologram HUD on left arm
      const pBracer = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.165, 0.088), helmetMat);
      pBracer.position.set(side * 0.01, -0.375, 0.006);
      const pSilverBand = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.008, 6, 14), accentMat);
      pSilverBand.rotation.x = Math.PI / 2;
      pSilverBand.position.y = -0.285;
      const pLine = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.15, 0.092), emissiveMat);
      pLine.position.set(side * 0.01, -0.375, 0.008);
      arm.add(pBracer, pSilverBand, pLine);
    }

    if (isBanZero) {
      if (side === 1) {
        // Purple Cybernetic Right Mechanical Arm + Servo Joints + Glowing Energy Conduits
        const bzArmMat = new THREE.MeshPhysicalMaterial({
          color: '#ffffff',
          map: bzPbr?.armAlbedo ?? null,
          emissive: new THREE.Color('#a855f7'),
          emissiveMap: bzPbr?.armEmissive ?? null,
          emissiveIntensity: 1.75,
          roughness: 0.24,
          metalness: 0.9,
          clearcoat: 0.95,
        });
        const elbowServo = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.012, 8, 16), accentMat);
        elbowServo.rotation.x = Math.PI / 2;
        elbowServo.position.y = -0.27;
        const cyberForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.056, 0.22, 12), bzArmMat);
        cyberForearm.position.y = -0.37;
        const conduit = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.18, 0.095), banZeroSecondaryMat);
        conduit.position.set(0.012, -0.37, 0.008);
        arm.add(elbowServo, cyberForearm, conduit);
      } else {
        // Left Armored Forearm with Glowing Digital Runes
        const lArmor = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.175, 0.094), helmetMat);
        lArmor.position.set(-0.012, -0.38, 0.008);
        const lRuneStrip = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.16, 0.098), emissiveMat);
        lRuneStrip.position.set(-0.012, -0.38, 0.01);
        arm.add(lArmor, lRuneStrip);
      }
    }

    if (isBloodbyte) {
      if (side === 1) {
        // Mechanical Cybernetic Right Arm: exposed pistons, servo ring, glowing conduits & armored knuckle gauntlet!
        const servo = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.015, 8, 8), accentMat);
        servo.rotation.x = Math.PI / 2;
        servo.position.y = -0.22;
        const pistonA = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.26, 6), bbSecondaryMat);
        pistonA.position.set(0.056, -0.35, 0.04);
        const pistonB = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.26, 6), emissiveMat);
        pistonB.position.set(0.056, -0.35, -0.04);
        const mechGauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.19, 0.112), helmetMat);
        mechGauntlet.position.set(0.014, -0.39, 0.008);
        const knuckleGlow = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.16, 0.118), emissiveMat);
        knuckleGlow.position.set(0.058, -0.39, 0.01);
        arm.add(servo, pistonA, pistonB, mechGauntlet, knuckleGlow);
      } else {
        // Left heavy armored tactical war gauntlet
        const lGauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.18, 0.098), helmetMat);
        lGauntlet.position.set(-0.012, -0.38, 0.008);
        const lTrim = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.17, 0.104), emissiveMat);
        lTrim.position.set(-0.012, -0.38, 0.01);
        arm.add(lGauntlet, lTrim);
      }
    } else if (isNullX) {
      // Glowing Moving Data Cuffs + Cyber Gauntlet Knuckles
      const nxGauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.17, 0.092), helmetMat);
      nxGauntlet.position.set(side * 0.012, -0.38, 0.008);
      const nxStrip = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.16, 0.098), side < 0 ? emissiveMat : nullxSecondaryMat);
      nxStrip.position.set(side * 0.012, -0.38, 0.01);
      const nxWrist = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.009, 6, 6), side < 0 ? nullxSecondaryMat : emissiveMat);
      nxWrist.rotation.x = Math.PI / 2;
      nxWrist.position.y = -0.452;
      arm.add(nxGauntlet, nxStrip, nxWrist);
    } else if (isChronovex) {
      // Mechanical Chronometer Gauntlet + Golden/Cyan Time Channels
      const gauntletShell = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.17, 0.09), helmetMat);
      gauntletShell.position.set(side * 0.012, -0.38, 0.006);
      const goldChannel = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.16, 0.094), accentMat);
      goldChannel.position.set(side * 0.012, -0.38, 0.008);
      const cyanPulse = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.15, 0.098), emissiveMat);
      cyanPulse.position.set(side * 0.012, -0.38, 0.01);
      const wristClock = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.008, 6, 18), emissiveMat);
      wristClock.rotation.x = Math.PI / 2;
      wristClock.position.y = -0.458;
      arm.add(gauntletShell, goldChannel, cyanPulse, wristClock);
    } else if (isOmegaVoid) {
      // Mechanical gauntlets with holographic wrist emitter ring & knuckle plates
      const gauntletPlate = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.16, 0.086), helmetMat);
      gauntletPlate.position.set(side * 0.012, -0.39, 0.008);
      const gauntletVein = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.15, 0.092), emissiveMat);
      gauntletVein.position.set(side * 0.012, -0.39, 0.01);
      const holoWrist = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.007, 6, 18), emissiveMat);
      holoWrist.rotation.x = Math.PI / 2;
      holoWrist.position.y = -0.455;
      arm.add(gauntletPlate, gauntletVein, holoWrist);
    } else if (isInfernusDragon) {
      // Dragon King scale vambraces with armored dorsal blade fin
      const scaleBracer = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.18, 0.09), jacketMat);
      scaleBracer.position.set(side * 0.012, -0.38, 0.005);
      const finBlade = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.12, 4), accentMat);
      finBlade.position.set(side * 0.068, -0.34, -0.02);
      finBlade.rotation.z = side * -0.5;
      const veinGlow = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.16, 0.095), emissiveMat);
      veinGlow.position.set(side * 0.012, -0.38, 0.008);
      arm.add(scaleBracer, finBlade, veinGlow);
    }

    if (isHipHop) {
      // AAA REMASTER: Oversized Leather Bomber Sleeves + Embroidered Crown/YOS Patch + Luxury Watch + Rings + Bracelets
      const hhSleeveMat = new THREE.MeshPhysicalMaterial({
        color: hiphopPalette.jacket,
        normalMap: hhPbr?.leatherNormal ?? null,
        normalScale: new THREE.Vector2(0.7, 0.7),
        roughnessMap: hhPbr?.leatherRough ?? null,
        roughness: hiphopPalette.rough,
        metalness: hiphopPalette.metal,
        clearcoat: hiphopPalette.clearcoat,
        clearcoatRoughness: 0.22,
      });
      const hhBlingMat = new THREE.MeshPhysicalMaterial({
        color: hiphopPalette.chain,
        roughness: 0.1,
        metalness: 0.99,
        clearcoat: 1.0,
      });
      const hhSleeveUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.102, 0.23, 16), hhSleeveMat);
      hhSleeveUpper.position.y = -0.14;
      hhSleeveUpper.castShadow = true;
      const hhSleeveForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.072, 0.22, 16), hhSleeveMat);
      hhSleeveForearm.position.y = -0.34;
      hhSleeveForearm.castShadow = true;
      // Glowing sleeve piping stripe running down shoulder to elbow
      const sleevePipe = new THREE.Mesh(
        new THREE.BoxGeometry(0.014, 0.34, 0.022),
        hiphopBodyAccentMat ?? hhBlingMat,
      );
      sleevePipe.position.set(side * 0.092, -0.22, 0.032);
      // Embroidered Crown + YOS Patch on upper arm
      const sleevePatch = new THREE.Mesh(
        new THREE.BoxGeometry(0.024, 0.088, 0.088),
        new THREE.MeshStandardMaterial({
          map: hhPbr?.sleeveLogoByVariant[hiphopVariant] ?? null,
          roughness: 0.34,
          metalness: 0.55,
        }),
      );
      sleevePatch.position.set(side * 0.094, -0.14, 0);
      // Ribbed elastic sleeve cuff with YOS emblem band
      const ribCuff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.074, 0.068, 0.048, 14),
        new THREE.MeshStandardMaterial({ color: '#08080c', roughness: 0.85, metalness: 0.12 }),
      );
      ribCuff.position.y = -0.435;
      arm.add(hhSleeveUpper, hhSleeveForearm, sleevePipe, sleevePatch, ribCuff);

      if (side === -1) {
        // Left Wrist: Luxury Chronograph Wristwatch with Glowing Dial Bezel!
        const watchStrap = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.012, 8, 18), hhBlingMat);
        watchStrap.rotation.x = Math.PI / 2;
        watchStrap.position.y = -0.46;
        const watchCase = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.018, 16), hhBlingMat);
        watchCase.rotation.z = Math.PI / 2;
        watchCase.position.set(-0.066, -0.46, 0.022);
        const watchDial = new THREE.Mesh(
          new THREE.CylinderGeometry(0.024, 0.024, 0.02, 16),
          new THREE.MeshBasicMaterial({ color: hiphopPalette.aura }),
        );
        watchDial.rotation.z = Math.PI / 2;
        watchDial.position.set(-0.067, -0.46, 0.022);
        arm.add(watchStrap, watchCase, watchDial);
      } else {
        // Right Wrist: Stacked Luxury Metallic Bracelets
        for (let b = 0; b < 3; b++) {
          const bracelet = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.008, 8, 16), hhBlingMat);
          bracelet.rotation.x = Math.PI / 2;
          bracelet.position.y = -0.442 - b * 0.02;
          arm.add(bracelet);
        }
      }

      // Detailed Sculpted Gloved Fingers + Luxury Metallic Rings
      for (let f = 0; f < 4; f++) {
        const fx = -0.027 + f * 0.018;
        const finger = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.009, 0.036, 4, 8),
          new THREE.MeshStandardMaterial({ color: '#0b0b10', roughness: 0.45, metalness: 0.3 }),
        );
        finger.position.set(fx, -0.578, 0.018);
        finger.rotation.x = 0.28;
        arm.add(finger);
        if (f === 1 || f === 2) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0035, 6, 10), hhBlingMat);
          ring.rotation.x = Math.PI / 2 + 0.28;
          ring.position.set(fx, -0.562, 0.015);
          arm.add(ring);
        }
      }
    }

    const gloveMat =
      gloveStyle === 'armored'
        ? accentMat
        : gloveStyle === 'stealth'
          ? vestMat
          : isBanZero || isHipHop
            ? pouchMat
          : isSkeletonGod || isOmegaVoid || isInfernusDragon || isChronovex
            ? helmetMat
            : gearMat;
    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.066, 0.06, 0.055, 10),
      isSkeletonGod || isOmegaVoid || isInfernusDragon || isChronovex ? helmetMat : gearMat,
    );
    cuff.position.y = -0.46;
    if (isSkeletonGod) {
      // Spiked black/ivory wrist cuffs faithful to the reference image
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.04, 4), i % 2 === 0 ? skinMat : gearMat);
        spike.position.set(Math.cos(a) * 0.066, -0.45, Math.sin(a) * 0.066);
        spike.rotation.z = Math.cos(a) * -0.5;
        spike.rotation.x = Math.sin(a) * 0.5;
        arm.add(spike);
      }
      const wristGlow = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.008, 6, 14), emissiveMat);
      wristGlow.rotation.x = Math.PI / 2;
      wristGlow.position.y = -0.486;
      arm.add(wristGlow);
    }
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.08, 0.068), gloveMat);
    palm.position.y = -0.51;
    const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.045, 0.05), gloveMat);
    fingers.position.set(0, -0.56, 0.014);
    fingers.rotation.x = 0.25;
    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.045, 0.032), gloveMat);
    thumb.position.set(side * -0.042, -0.515, 0.032);
    thumb.rotation.x = 0.35;
    arm.add(cuff, palm, fingers, thumb);

    if (isInfernusDragon) {
      // Razor-sharp Metallic Dragon Talons on hand
      for (const fx of [-0.026, 0, 0.026]) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.065, 4), accentMat);
        claw.position.set(fx, -0.6, 0.032);
        claw.rotation.x = Math.PI * 0.85;
        arm.add(claw);
      }
      const thumbClaw = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.05, 4), accentMat);
      thumbClaw.position.set(side * -0.044, -0.548, 0.046);
      thumbClaw.rotation.x = Math.PI * 0.78;
      arm.add(thumbClaw);
    }

    if (isCrimsonFang) {
      // Sculpted Pearl-White Ceramic Shoulder Pauldron + 3 Glowing Crimson Kinetic Vent Slashes + Dark Wrist Cuff
      const cfWhiteP = new THREE.MeshPhysicalMaterial({
        color: '#f1f5f9',
        roughness: 0.32,
        metalness: 0.2,
        clearcoat: 0.48,
      });
      const cfCrimsonSlash = new THREE.MeshStandardMaterial({
        color: '#dc2626',
        emissive: new THREE.Color('#b91c1c'),
        emissiveIntensity: 0.65,
        roughness: 0.28,
        metalness: 0.38,
      });
      const cfWristDark = new THREE.MeshStandardMaterial({
        color: '#11141b',
        roughness: 0.72,
        metalness: 0.22,
      });
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.142, 20, 14), cfWhiteP);
      pauldron.scale.set(0.95, 1.08, 0.96);
      pauldron.position.set(side * 0.032, -0.02, 0);
      pauldron.castShadow = true;
      const pauldronRim = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.015, 8, 20), cfWhiteP);
      pauldronRim.rotation.x = Math.PI / 2;
      pauldronRim.position.set(side * 0.032, -0.105, 0);
      const sleeveCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.082, 0.095, 14), cfWhiteP);
      sleeveCuff.position.set(0, -0.175, 0);
      // 3 bold recessed crimson claw/vent slashes along outer pauldron face
      for (let i = -1; i <= 1; i++) {
        const slash = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.125, 0.024), cfCrimsonSlash);
        slash.position.set(side * 0.156, -0.035 + (i === 0 ? 0.01 : -0.008), i * 0.044);
        slash.rotation.z = side * -0.16;
        arm.add(slash);
      }
      // Matte-black tactical wrist strap/guard
      const wristBand = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.064, 0.072, 14), cfWristDark);
      wristBand.position.set(0, -0.445, 0);
      arm.add(pauldron, pauldronRim, sleeveCuff, wristBand);
    }

    return arm;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  body.add(leftArm, rightArm);

  if (isBanZero) {
    // Small Holographic Wrist Console Screen Projected from Left Arm
    banZeroWristHolo = new THREE.Group();
    banZeroWristHolo.position.set(-0.088, -0.41, 0.1);
    banZeroWristHolo.rotation.set(-0.32, 0.22, 0.08);
    const screenPane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.3, 0.19),
      new THREE.MeshBasicMaterial({
        map: bzPbr?.wristHoloTex ?? null,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const edgeBar = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.01, 0.01), emissiveMat);
    edgeBar.position.y = -0.098;
    banZeroWristHolo.add(screenPane, edgeBar);
    banZeroWristHolo.visible = false;
    leftArm.add(banZeroWristHolo);
  }

  if (isPhantomHood && hoodPbr) {
    hoodCyberHolo = new THREE.Group();
    hoodCyberHolo.position.set(0.08, -0.39, 0.13);
    hoodCyberHolo.rotation.set(-0.22, -0.25, 0);
    const screenPane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28, 0.18),
      new THREE.MeshBasicMaterial({
        map: hoodPbr.holoScreen,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const frameEdge = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.009, 0.009), emissiveMat);
    frameEdge.position.y = -0.095;
    hoodCyberHolo.add(screenPane, frameEdge);
    hoodCyberHolo.visible = false;
    leftArm.add(hoodCyberHolo);
  }

  let phantomWristHud: THREE.Group | null = null;
  if (isPhantomElite) {
    // Sleek compact holographic wrist screen projected from left gauntlet
    phantomWristHud = new THREE.Group();
    phantomWristHud.position.set(-0.085, -0.42, 0.09);
    phantomWristHud.rotation.set(-0.35, 0.25, 0.1);
    const pHoloTex = getPhantomHoloTex();
    const hudPane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28, 0.175),
      new THREE.MeshBasicMaterial({
        map: pHoloTex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const hudEdge = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.008, 0.008), accentMat);
    hudEdge.position.y = -0.092;
    phantomWristHud.add(hudPane, hudEdge);
    phantomWristHud.visible = false;
    leftArm.add(phantomWristHud);
  }

  const weaponMount = new THREE.Group();
  weaponMount.position.set(-0.008, -0.522, 0.024);
  rightArm.add(weaponMount);

  const defaultWeapon = buildDetailedWeaponMesh('ar', '#252a32', accentMat.color.getStyle(), opts.pickaxeId, opts.wrapId);
  applyWeaponGripOffset(defaultWeapon.root, 'ar');
  weaponMount.add(defaultWeapon.root);
  const muzzlePoint = defaultWeapon.muzzle;

  // Back Bling mount
  const backblingMount = new THREE.Group();
  backblingMount.position.set(0, 0.44, -0.2);
  body.add(backblingMount);

  if (back.id === 'back_phantom_core') {
    // PHANTOM CORE — Compact Matte-Black Armored Energy Core with Fine Rotating Silver Bezel & Violet Pulse
    const pCoreArmor = new THREE.MeshPhysicalMaterial({
      color: '#0c0d14',
      bumpMap: getPhantomArmorBumpTex(),
      bumpScale: 0.012,
      roughness: 0.44,
      metalness: 0.65,
      clearcoat: 0.3,
    });
    const pSilver = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.18,
      metalness: 0.94,
    });
    const pViolet = new THREE.MeshStandardMaterial({
      color: '#c084fc',
      emissive: new THREE.Color('#9333ea'),
      emissiveIntensity: 1.6,
      roughness: 0.12,
      metalness: 0.32,
    });
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.115, 0.055, 8), pCoreArmor);
    housing.rotation.x = Math.PI / 2;
    housing.position.set(0, 0.06, -0.045);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.01, 8, 24), pSilver);
    bezel.position.set(0, 0.06, -0.085);
    const coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.046, 0), pViolet);
    coreGem.scale.set(0.8, 1.1, 0.6);
    coreGem.position.set(0, 0.06, -0.092);
    backblingMount.add(housing, bezel, coreGem);
    for (const s of [-1, 1] as const) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.22, 0.052), pCoreArmor);
      fin.position.set(s * 0.14, 0.07, -0.058);
      fin.rotation.z = s * -0.18;
      const finTrim = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.19, 0.056), pSilver);
      finTrim.position.set(s * 0.14, 0.07, -0.06);
      finTrim.rotation.z = s * -0.18;
      backblingMount.add(fin, finTrim);
    }
  } else if (back.id === 'back_ban_core') {
    // BAN CORE — Floating Crimson/Violet Cybernetic Reactor Ring on Back
    const bcMat = new THREE.MeshPhysicalMaterial({
      color: '#08090f',
      bumpMap: getBanZeroPbr()?.chromeBump ?? null,
      bumpScale: 0.016,
      roughness: 0.14,
      metalness: 0.96,
      clearcoat: 1.0,
    });
    const bcRed = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: new THREE.Color('#dc2626'), emissiveIntensity: 2.3 });
    const bcViolet = new THREE.MeshStandardMaterial({ color: '#c084fc', emissive: new THREE.Color('#a855f7'), emissiveIntensity: 1.9 });
    const hub = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.08), bcMat);
    hub.position.set(0, 0.07, -0.05);
    const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.014, 8, 24), bcRed);
    ringOuter.position.set(0, 0.08, -0.14);
    const ringInner = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.01, 6, 16), bcViolet);
    ringInner.position.set(0, 0.08, -0.15);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), bcRed);
    gem.position.set(0, 0.08, -0.15);
    backblingMount.add(hub, ringOuter, ringInner, gem);
    for (const s of [-1, 1] as const) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.34, 0.07), bcMat);
      fin.position.set(s * 0.2, 0.09, -0.09);
      fin.rotation.z = s * -0.2;
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.28, 0.08), s < 0 ? bcRed : bcViolet);
      edge.position.set(s * 0.2, 0.09, -0.1);
      edge.rotation.z = s * -0.2;
      backblingMount.add(fin, edge);
    }
  } else if (back.id === 'back_time_core') {
    // TIME CORE — Floating Crystal Chronometer Astrolabe Backbling
    const timeArmorMat = new THREE.MeshPhysicalMaterial({
      color: '#090b12',
      bumpMap: getChronoEngravedBumpTex(),
      bumpScale: 0.016,
      roughness: 0.12,
      metalness: 0.96,
      clearcoat: 1.0,
    });
    const anchor = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.06, 8), timeArmorMat);
    anchor.rotation.x = Math.PI / 2;
    anchor.position.set(0, 0.06, -0.03);
    const dialOuter = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.014, 8, 28), accentMat);
    dialOuter.position.set(0, 0.08, -0.14);
    const dialInner = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.01, 8, 24), emissiveMat);
    dialInner.position.set(0, 0.08, -0.14);
    dialInner.rotation.y = 0.4;
    const timeCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 0), emissiveMat);
    timeCrystal.scale.set(0.7, 1.45, 0.7);
    timeCrystal.position.set(0, 0.08, -0.14);
    backblingMount.add(anchor, dialOuter, dialInner, timeCrystal);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 0), accentMat);
      shard.position.set(Math.cos(a) * 0.24, 0.08 + Math.sin(a) * 0.24, -0.14);
      backblingMount.add(shard);
    }
  } else if (back.id === 'back_war_core') {
    // WAR CORE — Floating Crimson Reactor Heart with Armored Counter-Rotating Gyro Brackets
    const wcArmorMat = new THREE.MeshPhysicalMaterial({
      color: '#0d0608',
      bumpMap: getBloodbyteCrackBumpTex(),
      bumpScale: 0.024,
      roughness: 0.16,
      metalness: 0.96,
      clearcoat: 1.0,
    });
    const wcRedMat = new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: new THREE.Color('#dc2626'),
      emissiveIntensity: 2.35,
      roughness: 0.12,
      metalness: 0.35,
    });
    const hub = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.09), wcArmorMat);
    hub.position.set(0, 0.08, -0.06);
    const outerGyro = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.018, 6, 8), accentMat);
    outerGyro.position.set(0, 0.08, -0.15);
    const innerGyro = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.012, 6, 6), wcRedMat);
    innerGyro.position.set(0, 0.08, -0.16);
    const reactorOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.082, 0), wcRedMat);
    reactorOrb.position.set(0, 0.08, -0.16);
    backblingMount.add(hub, outerGyro, innerGyro, reactorOrb);
    for (const s of [-1, 1] as const) {
      const spineFin = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.42, 0.09), wcArmorMat);
      spineFin.position.set(s * 0.24, 0.1, -0.11);
      spineFin.rotation.z = s * -0.22;
      const finStrip = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.36, 0.1), wcRedMat);
      finStrip.position.set(s * 0.24, 0.1, -0.12);
      finStrip.rotation.z = s * -0.22;
      backblingMount.add(spineFin, finStrip);
    }
  } else if (back.id === 'back_cyber_core') {
    // CYBER CORE — Floating Cosmic Computer Heart with Circuit Rings & Orbiting Data Cubes
    const coreArmorMat = new THREE.MeshPhysicalMaterial({
      color: '#070812',
      bumpMap: getNullXCircuitBumpTex(),
      bumpScale: 0.02,
      roughness: 0.12,
      metalness: 0.96,
      clearcoat: 1.0,
    });
    const backHub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 8), coreArmorMat);
    backHub.rotation.x = Math.PI / 2;
    backHub.position.set(0, 0.08, -0.05);
    const outerHex = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.013, 6, 6), emissiveMat);
    outerHex.position.set(0, 0.08, -0.14);
    const innerHex = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.01, 6, 6), nullxSecondaryMat);
    innerHex.position.set(0, 0.08, -0.14);
    innerHex.rotation.z = Math.PI / 6;
    const cpuOrb = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), emissiveMat);
    cpuOrb.rotation.set(0.6, 0.7, 0.2);
    cpuOrb.position.set(0, 0.08, -0.14);
    backblingMount.add(backHub, outerHex, innerHex, cpuOrb);
    for (const s of [-1, 1] as const) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.36, 0.08), coreArmorMat);
      fin.position.set(s * 0.24, 0.08, -0.1);
      fin.rotation.z = s * -0.18;
      const finGlow = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.3, 0.09), s < 0 ? emissiveMat : nullxSecondaryMat);
      finGlow.position.set(s * 0.24, 0.08, -0.11);
      finGlow.rotation.z = s * -0.18;
      backblingMount.add(fin, finGlow);
    }
  } else if (back.id === 'back_infernus_wings') {
    const dArmorMat = new THREE.MeshPhysicalMaterial({
      color: '#140708',
      bumpMap: getDragonScaleBumpTex(),
      bumpScale: 0.018,
      roughness: 0.2,
      metalness: 0.92,
      clearcoat: 0.9,
    });
    const spineCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.082, 0), emissiveMat);
    spineCore.position.set(0, 0.06, -0.05);
    const spineRing = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.015, 8, 18), accentMat);
    spineRing.position.set(0, 0.06, -0.045);
    backblingMount.add(spineCore, spineRing);
    for (const s of [-1, 1]) {
      const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.048, 0.042), dArmorMat);
      upperArm.position.set(s * 0.22, 0.16, -0.05);
      upperArm.rotation.z = s * 0.48;
      const flameFin = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.016), emissiveMat);
      flameFin.position.set(s * 0.26, 0.09, -0.065);
      flameFin.rotation.z = s * 0.32;
      backblingMount.add(upperArm, flameFin);
    }
  } else if (back.id === 'back_void_core') {
    // VOID CORE — Floating Cosmic Singularity Heart with 3 Gyro Rings & Starlight Motes
    const voidPackMat = new THREE.MeshPhysicalMaterial({
      color: '#05070c',
      bumpMap: getVoidCircuitBumpTex(),
      bumpScale: 0.016,
      roughness: 0.14,
      metalness: 0.96,
      clearcoat: 1.0,
    });
    const backAnchor = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), voidPackMat);
    backAnchor.scale.set(1.1, 1.4, 0.45);
    backAnchor.position.set(0, 0.06, -0.03);

    const gyroOuter = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.012, 8, 28), accentMat);
    gyroOuter.position.set(0, 0.08, -0.14);
    gyroOuter.rotation.x = 0.35;

    const gyroMid = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.01, 8, 24), emissiveMat);
    gyroMid.position.set(0, 0.08, -0.14);
    gyroMid.rotation.y = 0.65;

    const gyroInner = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.008, 8, 20), voidPackMat);
    gyroInner.position.set(0, 0.08, -0.14);
    gyroInner.rotation.x = -0.5;

    const voidCoreOrb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.06, 0), emissiveMat);
    voidCoreOrb.position.set(0, 0.08, -0.14);

    backblingMount.add(backAnchor, gyroOuter, gyroMid, gyroInner, voidCoreOrb);
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2;
      const sat = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), emissiveMat);
      sat.position.set(Math.cos(ang) * 0.22, 0.08 + Math.sin(ang) * 0.22, -0.14);
      backblingMount.add(sat);
    }
  } else if (back.id === 'back_skeleton_skull') {
    const packArmorMat = new THREE.MeshPhysicalMaterial({
      color: isSkeletonGod ? skelPalette.armorDark : '#131620',
      bumpMap: getArmorBumpTex(),
      bumpScale: 0.018,
      roughness: 0.24,
      metalness: 0.88,
      clearcoat: 0.82,
      clearcoatRoughness: 0.18,
    });
    const coreHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.125, 0.32, 8), packArmorMat);
    coreHousing.rotation.x = Math.PI / 2;
    coreHousing.scale.set(1, 0.34, 1);
    coreHousing.position.set(0, 0.06, -0.04);
    const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.018, 8, 20), accentMat);
    coreRing.position.set(0, 0.06, -0.09);
    const coreDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.062, 0), emissiveMat);
    coreDiamond.position.set(0, 0.06, -0.1);
    backblingMount.add(coreHousing, coreRing, coreDiamond);
    for (const s of [-1, 1]) {
      const wingPlate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.075, 0.028), packArmorMat);
      wingPlate.position.set(s * 0.21, 0.14, -0.045);
      wingPlate.rotation.z = s * 0.38;
      const wingEdge = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.018, 0.032), emissiveMat);
      wingEdge.position.set(s * 0.215, 0.175, -0.048);
      wingEdge.rotation.z = s * 0.38;
      const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.038, 0.12, 8), packArmorMat);
      thruster.position.set(s * 0.09, -0.12, -0.055);
      const thrusterGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.014, 0.03, 8), emissiveMat);
      thrusterGlow.position.set(s * 0.09, -0.185, -0.055);
      backblingMount.add(wingPlate, wingEdge, thruster, thrusterGlow);
    }
  } else if (back.id === 'back_yos_street_pack') {
    // YOS STREET BACKPACK — Quilted Luxury Black Leather Pack with Crown Patch, Side Pouches & Gold/Style Glow
    const packPbr = getHipHopPbr();
    const packBlackMat = new THREE.MeshPhysicalMaterial({
      color: '#09090f',
      normalMap: packPbr?.leatherNormal ?? null,
      roughnessMap: packPbr?.leatherRough ?? null,
      roughness: 0.34,
      metalness: 0.28,
      clearcoat: 0.55,
    });
    const packGoldMat = new THREE.MeshPhysicalMaterial({
      color: hiphopPalette.chain,
      roughness: 0.12,
      metalness: 0.98,
      clearcoat: 1.0,
    });
    const packGlowMat = new THREE.MeshStandardMaterial({
      color: hiphopPalette.trim,
      emissive: new THREE.Color(hiphopPalette.aura),
      emissiveIntensity: 1.65,
      roughness: 0.18,
    });
    const bagMain = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.15), packBlackMat);
    bagMain.castShadow = true;
    const bagFlap = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.15, 0.168), packBlackMat);
    bagFlap.position.set(0, 0.12, -0.012);
    const goldZip = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.018, 0.172), packGoldMat);
    goldZip.position.set(0, 0.04, -0.012);
    const bottomZip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.016, 0.158), packGoldMat);
    bottomZip.position.set(0, -0.1, -0.012);
    const violetUnderglow = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.022, 0.026), packGlowMat);
    violetUnderglow.position.set(0, -0.16, -0.078);
    // Molded Side Utility Pouches
    for (const s of [-1, 1] as const) {
      const sidePouch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.11), packBlackMat);
      sidePouch.position.set(s * 0.18, -0.05, 0);
      const pouchZip = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.014, 0.105), packGoldMat);
      pouchZip.position.set(s * 0.18, 0.04, 0);
      backblingMount.add(sidePouch, pouchZip);
    }
    // Embroidered Crown Patch on Upper Flap
    const crownBadge = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.09, 0.016),
      new THREE.MeshStandardMaterial({
        map: packPbr?.crownPatchByVariant[hiphopVariant] ?? null,
        roughness: 0.35,
        metalness: 0.55,
      }),
    );
    crownBadge.position.set(0, 0.115, -0.096);
    // Raised Golden 'Y' Crest on Lower Pack
    const yStem = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.068, 0.028), packGoldMat);
    yStem.position.set(0, -0.055, -0.08);
    const yL = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.06, 0.028), packGoldMat);
    yL.position.set(-0.025, -0.008, -0.08);
    yL.rotation.z = -0.52;
    const yR = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.06, 0.028), packGoldMat);
    yR.position.set(0.025, -0.008, -0.08);
    yR.rotation.z = 0.52;
    backblingMount.add(
      bagMain,
      bagFlap,
      goldZip,
      bottomZip,
      violetUnderglow,
      crownBadge,
      yStem,
      yL,
      yR,
    );
  } else if (back.id === 'back_hacker_pack') {
    const packMat = new THREE.MeshStandardMaterial({ color: '#141720', roughness: 0.56, metalness: 0.42 });
    const ledMat = new THREE.MeshStandardMaterial({
      color: '#a855f7',
      emissive: new THREE.Color('#9333ea'),
      emissiveIntensity: 1.85,
      roughness: 0.2,
    });
    const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.12), packMat);
    packBody.castShadow = true;
    const upperFlap = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.11, 0.135), gearMat);
    upperFlap.position.set(0, 0.11, -0.01);
    const ledBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.018, 0.02), ledMat);
    ledBar.position.set(0, 0.04, -0.068);
    const cableArc = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.01, 6, 14, Math.PI), accentMat);
    cableArc.position.set(-0.075, -0.08, -0.065);
    backblingMount.add(packBody, upperFlap, ledBar, cableArc);
  } else if (back.id === 'back_reactor' || back.id === 'back_rift_core') {
    const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.34, 14), gearMat);
    const coreBand = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.024, 8, 18), emissiveMat);
    coreBand.rotation.x = Math.PI / 2;
    backblingMount.add(canister, coreBand);
  } else if (opts.backblingId && opts.backblingId !== 'none') {
    const rucksack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.38, 0.15), vestMat);
    rucksack.castShadow = true;
    const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.32, 10), gearMat);
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.y = 0.22;
    const strap1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.36, 0.165), accentMat);
    strap1.position.x = -0.09;
    const strap2 = strap1.clone();
    strap2.position.x = 0.09;
    backblingMount.add(rucksack, bedroll, strap1, strap2);
  }

  // Aerodynamic Glider (or Colossal Under-Foot Kurama Fox Mount!)
  const isKuramaGlider = glider.id === 'glider_kurama_wings';
  const gliderMesh = new THREE.Group();
  gliderMesh.position.set(0, isKuramaGlider ? 0 : 2.55, 0);
  gliderMesh.visible = false;
  let kuramaGliderMount: KuramaAvatarHandles | null = null;
  if (isKuramaGlider) {
    kuramaGliderMount = buildKuramaAvatar();
    gliderMesh.add(kuramaGliderMount.kuramaAvatarGroup);
    gliderMesh.add(kuramaGliderMount.kuramaDropVfxGroup);
  } else if (glider.id === 'glider_shadow_violet') {
    const svBlackMat = new THREE.MeshPhysicalMaterial({ color: '#11131a', roughness: 0.48, metalness: 0.45, clearcoat: 0.2 });
    const svRibMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.28, metalness: 0.84 });
    const svGlowMat = new THREE.MeshStandardMaterial({ color: '#a855f7', emissive: new THREE.Color('#9333ea'), emissiveIntensity: 1.75, roughness: 0.18 });
    const svDeck = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 1.05), svBlackMat);
    const svSpine = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.092, 1.08), svRibMat);
    gliderMesh.add(svDeck, svSpine);
    for (const s of [-1, 1] as const) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.04, 0.6), svBlackMat);
      wing.position.set(s * 0.92, -0.02, -0.04);
      wing.rotation.z = s * -0.14;
      wing.rotation.y = s * -0.22;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.046, 0.07), svRibMat);
      rib.position.set(s * 0.92, -0.01, 0.16);
      rib.rotation.z = s * -0.14;
      rib.rotation.y = s * -0.22;
      const edge = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.014, 0.028), svGlowMat);
      edge.position.set(s * 0.91, -0.025, -0.32);
      edge.rotation.z = s * -0.14;
      edge.rotation.y = s * -0.22;
      const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.85, 6), svRibMat);
      riser.position.set(s * 0.42, -0.44, 0);
      riser.rotation.z = s * 0.25;
      gliderMesh.add(wing, rib, edge, riser);
    }
  } else if (glider.id === 'glider_digital_reaper') {
    // DIGITAL REAPER — Swept Black-Chrome Stealth Scythe Wing Glider with Crimson & Violet Thrusters
    const drChrome = new THREE.MeshPhysicalMaterial({ color: '#08090f', roughness: 0.14, metalness: 0.96, clearcoat: 1.0 });
    const drRed = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: new THREE.Color('#dc2626'), emissiveIntensity: 2.2 });
    const drViolet = new THREE.MeshStandardMaterial({ color: '#c084fc', emissive: new THREE.Color('#a855f7'), emissiveIntensity: 1.85 });
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 1.15), drChrome);
    const coreCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), drRed);
    coreCrystal.position.set(0, 0.06, 0.2);
    gliderMesh.add(spine, coreCrystal);
    for (const s of [-1, 1] as const) {
      const reaperBlade = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.048, 0.56), drChrome);
      reaperBlade.position.set(s * 1.12, 0.01, -0.04);
      reaperBlade.rotation.z = s * -0.15;
      reaperBlade.rotation.y = s * -0.28;
      const crimsonEdge = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.018, 0.055), drRed);
      crimsonEdge.position.set(s * 1.12, 0.02, 0.24);
      crimsonEdge.rotation.z = s * -0.15;
      crimsonEdge.rotation.y = s * -0.28;
      const violetTrail = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.014, 0.04), drViolet);
      violetTrail.position.set(s * 1.04, -0.01, -0.32);
      violetTrail.rotation.z = s * -0.15;
      violetTrail.rotation.y = s * -0.28;
      const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.85, 6), drChrome);
      riser.position.set(s * 0.42, -0.44, 0);
      riser.rotation.z = s * 0.25;
      gliderMesh.add(reaperBlade, crimsonEdge, violetTrail, riser);
    }
  } else if (glider.id === 'glider_night_veil') {
    // NIGHT VEIL — Sleek Stealth Black Futuristic Delta Glider with Silver Structural Ribs & Soft Violet Edge Lines
    const nvBlackMat = new THREE.MeshPhysicalMaterial({
      color: '#0b0c12',
      bumpMap: getPhantomArmorBumpTex(),
      bumpScale: 0.012,
      roughness: 0.44,
      metalness: 0.68,
      clearcoat: 0.35,
    });
    const nvSilverMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.18,
      metalness: 0.94,
    });
    const nvVioletMat = new THREE.MeshStandardMaterial({
      color: '#a855f7',
      emissive: new THREE.Color('#9333ea'),
      emissiveIntensity: 1.5,
      roughness: 0.15,
      metalness: 0.35,
    });
    const centerDeck = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.085, 1.08), nvBlackMat);
    const silverSpine = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.095, 1.12), nvSilverMat);
    gliderMesh.add(centerDeck, silverSpine);
    for (const s of [-1, 1] as const) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.042, 0.62), nvBlackMat);
      wing.position.set(s * 0.95, -0.02, -0.04);
      wing.rotation.z = s * -0.14;
      wing.rotation.y = s * -0.24;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.048, 0.075), nvSilverMat);
      rib.position.set(s * 0.96, -0.01, 0.18);
      rib.rotation.z = s * -0.14;
      rib.rotation.y = s * -0.24;
      const violetEdge = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.014, 0.032), nvVioletMat);
      violetEdge.position.set(s * 0.94, -0.025, -0.34);
      violetEdge.rotation.z = s * -0.14;
      violetEdge.rotation.y = s * -0.24;
      const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.85, 6), nvSilverMat);
      riser.position.set(s * 0.42, -0.44, 0);
      riser.rotation.z = s * 0.25;
      gliderMesh.add(wing, rib, violetEdge, riser);
    }
  } else if (glider.id === 'glider_apocalyptic_wings') {
    // APOCALYPTIC WINGS — Massive Heavy Armored Mechanical War Wings with Crimson Thruster Slats
    const awMetalMat = new THREE.MeshPhysicalMaterial({
      color: '#0d0608',
      bumpMap: getBloodbyteCrackBumpTex(),
      bumpScale: 0.022,
      roughness: 0.16,
      metalness: 0.96,
      clearcoat: 1.0,
    });
    const awRedMat = new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: new THREE.Color('#dc2626'),
      emissiveIntensity: 2.3,
      roughness: 0.14,
      metalness: 0.35,
    });
    const coreDeck = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 1.05), awMetalMat);
    const turbine = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.22, 8), awRedMat);
    turbine.rotation.x = Math.PI / 2;
    turbine.position.set(0, 0.04, 0.18);
    gliderMesh.add(coreDeck, turbine);
    for (const s of [-1, 1] as const) {
      const spar = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.095, 0.16), awMetalMat);
      spar.position.set(s * 1.32, 0.08, 0.14);
      spar.rotation.z = s * -0.16;
      spar.rotation.y = s * -0.18;
      gliderMesh.add(spar);
      for (let f = 0; f < 5; f++) {
        const plate = new THREE.Mesh(
          new THREE.BoxGeometry(2.2 - f * 0.26, 0.045, 0.24),
          awMetalMat,
        );
        plate.position.set(s * (1.16 + f * 0.08), 0.04 - f * 0.055, -0.02 - f * 0.28);
        plate.rotation.z = s * (-0.12 - f * 0.055);
        plate.rotation.y = s * (-0.18 - f * 0.05);
        const jetEdge = new THREE.Mesh(
          new THREE.BoxGeometry(2.05 - f * 0.26, 0.02, 0.055),
          awRedMat,
        );
        jetEdge.position.set(s * (1.16 + f * 0.08), 0.02 - f * 0.055, -0.14 - f * 0.28);
        jetEdge.rotation.z = s * (-0.12 - f * 0.055);
        jetEdge.rotation.y = s * (-0.18 - f * 0.05);
        gliderMesh.add(plate, jetEdge);
      }
    }
  } else if (glider.id === 'glider_digital_wings') {
    // DIGITAL WINGS — Massive Holographic Matrix Lattice Wings
    const dwArmorMat = new THREE.MeshPhysicalMaterial({
      color: '#070812',
      bumpMap: getNullXCircuitBumpTex(),
      bumpScale: 0.02,
      roughness: 0.12,
      metalness: 0.96,
      clearcoat: 1.0,
    });
    const dwVioletMat = new THREE.MeshBasicMaterial({
      color: '#a855f7',
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const dwCyanMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.92), dwArmorMat);
    const spineCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), emissiveMat);
    spineCore.position.set(0, 0.04, 0.18);
    gliderMesh.add(spine, spineCore);
    for (const s of [-1, 1] as const) {
      const spar = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.06, 0.12), dwArmorMat);
      spar.position.set(s * 1.24, 0.06, 0.14);
      spar.rotation.z = s * -0.14;
      spar.rotation.y = s * -0.2;
      gliderMesh.add(spar);
      for (let f = 0; f < 5; f++) {
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(2.1 - f * 0.28, 0.016, 0.28 - f * 0.02),
          f % 2 === 0 ? dwVioletMat : dwCyanMat,
        );
        panel.position.set(s * (1.1 + f * 0.08), 0.02 - f * 0.05, -0.02 - f * 0.26);
        panel.rotation.z = s * (-0.1 - f * 0.06);
        panel.rotation.y = s * (-0.18 - f * 0.06);
        gliderMesh.add(panel);
      }
      const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.85, 6), accentMat);
      riser.position.set(s * 0.44, -0.44, 0);
      riser.rotation.z = s * 0.26;
      gliderMesh.add(riser);
    }
  } else if (glider.id === 'glider_eternal_gate') {
    // ETERNAL GATE — Unfolding Celestial Portal Ring & Golden Time Wings
    const gateArmorMat = new THREE.MeshPhysicalMaterial({
      color: '#090b12',
      bumpMap: getChronoEngravedBumpTex(),
      bumpScale: 0.018,
      roughnessMap: getChronoEngravedRoughTex(),
      roughness: 0.12,
      metalness: 0.96,
      clearcoat: 1.0,
    });
    const portalGlassMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const outerGate = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.045, 10, 36), accentMat);
    outerGate.rotation.x = Math.PI / 2;
    const innerGate = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.024, 8, 32), emissiveMat);
    innerGate.rotation.x = Math.PI / 2;
    const portalDisc = new THREE.Mesh(new THREE.CircleGeometry(0.54, 32), portalGlassMat);
    portalDisc.rotation.x = -Math.PI / 2;
    gliderMesh.add(outerGate, innerGate, portalDisc);
    for (let h = 0; h < 12; h++) {
      const a = (h / 12) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.02, 0.22), h % 3 === 0 ? accentMat : emissiveMat);
      spoke.position.set(Math.cos(a) * 0.67, 0.01, Math.sin(a) * 0.67);
      spoke.rotation.y = -a + Math.PI / 2;
      gliderMesh.add(spoke);
    }
    for (const s of [-1, 1]) {
      const sideWing = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.048, 0.26), gateArmorMat);
      sideWing.position.set(s * 1.48, -0.02, 0.05);
      sideWing.rotation.z = s * -0.14;
      sideWing.rotation.y = s * -0.18;
      const wingTrim = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.022, 0.055), emissiveMat);
      wingTrim.position.set(s * 1.48, -0.01, 0.18);
      wingTrim.rotation.z = s * -0.14;
      wingTrim.rotation.y = s * -0.18;
      const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.85, 6), accentMat);
      riser.position.set(s * 0.42, -0.44, 0);
      riser.rotation.z = s * 0.25;
      gliderMesh.add(sideWing, wingTrim, riser);
    }
  } else if (glider.id === 'glider_infernus_wyvern') {
    const wyvernScaleMat = new THREE.MeshPhysicalMaterial({
      color: '#160809',
      bumpMap: getDragonScaleBumpTex(),
      bumpScale: 0.022,
      roughnessMap: getDragonScaleRoughTex(),
      roughness: 0.18,
      metalness: 0.94,
      clearcoat: 1.0,
    });
    const moltenWingMat = new THREE.MeshBasicMaterial({
      color: '#ef4444',
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const spine = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), accentMat);
    spine.scale.set(1.1, 0.7, 2.6);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), emissiveMat);
    core.position.set(0, 0.06, 0.18);
    gliderMesh.add(spine, core);
    for (const s of [-1, 1]) {
      const spar = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.065, 0.15), wyvernScaleMat);
      spar.position.set(s * 1.18, 0.04, 0.16);
      spar.rotation.z = s * -0.16;
      spar.rotation.y = s * -0.22;
      const tipClaw = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.28, 4), accentMat);
      tipClaw.position.set(s * 2.24, -0.16, 0.44);
      tipClaw.rotation.z = s * -1.1;
      gliderMesh.add(spar, tipClaw);
      for (let f = 0; f < 4; f++) {
        const len = 1.95 - f * 0.3;
        const pane = new THREE.Mesh(new THREE.BoxGeometry(len, 0.02, 0.38 - f * 0.04), moltenWingMat);
        pane.position.set(s * (1.06 + f * 0.12), -0.02 - f * 0.06, 0.02 - f * 0.24);
        pane.rotation.z = s * (-0.12 - f * 0.08);
        pane.rotation.y = s * (-0.2 - f * 0.08);
        gliderMesh.add(pane);
      }
      const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.85, 6), accentMat);
      riser.position.set(s * 0.42, -0.44, 0);
      riser.rotation.z = s * 0.25;
      gliderMesh.add(riser);
    }
  } else if (glider.id === 'glider_cosmic_wings') {
    // COSMIC WINGS — Expansive Mythic Dimensional Photon Wings
    const wingChromeMat = new THREE.MeshPhysicalMaterial({
      color: '#06080c',
      roughnessMap: getVoidChromeTex(),
      bumpMap: getVoidCircuitBumpTex(),
      bumpScale: 0.018,
      roughness: 0.12,
      metalness: 0.96,
      clearcoat: 1.0,
    });
    const photonMembraneMat = new THREE.MeshBasicMaterial({
      color: '#00f0ff',
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const hub = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), accentMat);
    hub.scale.set(1.2, 0.7, 2.4);
    const hubRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 8, 24), emissiveMat);
    hubRing.rotation.x = Math.PI / 2;
    gliderMesh.add(hub, hubRing);

    for (const s of [-1, 1]) {
      const spar = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.055, 0.14), wingChromeMat);
      spar.position.set(s * 1.15, 0.02, 0.18);
      spar.rotation.z = s * -0.14;
      spar.rotation.y = s * -0.24;
      gliderMesh.add(spar);

      // 4 Swept Photon Energy Feathers per wing
      for (let f = 0; f < 4; f++) {
        const wLen = 1.95 - f * 0.34;
        const wBlade = new THREE.Mesh(new THREE.BoxGeometry(wLen, 0.02, 0.36 - f * 0.04), photonMembraneMat);
        wBlade.position.set(s * (1.05 + f * 0.12), -0.02 - f * 0.06, 0.04 - f * 0.24);
        wBlade.rotation.z = s * (-0.12 - f * 0.08);
        wBlade.rotation.y = s * (-0.2 - f * 0.08);
        gliderMesh.add(wBlade);
      }

      const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.85, 6), accentMat);
      riser.position.set(s * 0.42, -0.44, 0);
      riser.rotation.z = s * 0.25;
      gliderMesh.add(riser);
    }
  } else if (glider.id === 'glider_dark_wings') {
    const wingArmorMat = new THREE.MeshPhysicalMaterial({
      color: isSkeletonGod ? skelPalette.armorDark : '#11141c',
      bumpMap: getArmorBumpTex(),
      bumpScale: 0.02,
      roughness: 0.22,
      metalness: 0.9,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
    });
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 1.55), wingArmorMat);
    const spineCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), emissiveMat);
    spineCore.position.set(0, 0.08, 0.18);
    gliderMesh.add(spine, spineCore);
    for (const s of [-1, 1]) {
      const mainWing = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.065, 0.86), wingArmorMat);
      mainWing.position.set(s * 0.98, -0.04, 0.02);
      mainWing.rotation.z = s * -0.2;
      mainWing.rotation.y = s * -0.18;
      const tipWing = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.045, 0.44), wingArmorMat);
      tipWing.position.set(s * 2.02, -0.24, -0.22);
      tipWing.rotation.z = s * -0.34;
      tipWing.rotation.y = s * -0.32;
      const leadGlow = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.028, 0.055), emissiveMat);
      leadGlow.position.set(s * 0.98, 0.015, 0.42);
      leadGlow.rotation.z = s * -0.2;
      leadGlow.rotation.y = s * -0.18;
      const trailGlow = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.022, 0.04), emissiveMat);
      trailGlow.position.set(s * 0.92, -0.05, -0.39);
      trailGlow.rotation.z = s * -0.2;
      trailGlow.rotation.y = s * -0.18;
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.34, 10), emissiveMat);
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(s * 0.48, -0.1, -0.45);
      const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.85, 6), gearMat);
      riser.position.set(s * 0.42, -0.44, 0);
      riser.rotation.z = s * 0.25;
      gliderMesh.add(mainWing, tipWing, leadGlow, trailGlow, exhaust, riser);
    }
  } else if (glider.id === 'glider_hiphop_board') {
    // HIP HOP BOARD — Sculpted Futuristic Black & Gold Hoverboard with Rounded Deck, EQ Light Rails & Twin Thrusters
    const deckPbr = getHipHopPbr();
    const hbBlackMat = new THREE.MeshPhysicalMaterial({ color: '#09090e', roughness: 0.2, metalness: 0.9, clearcoat: 0.95 });
    const hbDeckMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: deckPbr?.gliderDeckTex ?? null,
      roughness: 0.24,
      metalness: 0.72,
    });
    const hbGoldMat = new THREE.MeshPhysicalMaterial({ color: '#facc15', roughness: 0.12, metalness: 0.98, clearcoat: 1.0 });
    const hbMusicMat = new THREE.MeshStandardMaterial({
      color: '#c084fc',
      emissive: new THREE.Color('#a855f7'),
      emissiveIntensity: 2.2,
      roughness: 0.14,
    });
    const mainBoard = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.078, 0.76), hbDeckMat);
    const goldRailF = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.028, 0.055), hbGoldMat);
    goldRailF.position.set(0, 0, 0.38);
    const goldRailB = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.028, 0.055), hbGoldMat);
    goldRailB.position.set(0, 0, -0.38);
    gliderMesh.add(mainBoard, goldRailF, goldRailB);
    // Musical Equalizer Light Bars + Rounded Nose/Tail Bumpers + Thruster Pods
    for (let b = -4; b <= 4; b++) {
      const barH = 0.045 + (4 - Math.abs(b)) * 0.022;
      const eqBar = new THREE.Mesh(new THREE.BoxGeometry(0.13, barH, 0.045), b % 2 === 0 ? hbMusicMat : hbGoldMat);
      eqBar.position.set(b * 0.22, 0.05 + barH * 0.5, -0.34);
      gliderMesh.add(eqBar);
    }
    for (const s of [-1, 1] as const) {
      const roundedEnd = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.078, 16), hbBlackMat);
      roundedEnd.position.set(s * 1.2, 0, 0);
      const endTrim = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.02, 8, 20), hbGoldMat);
      endTrim.rotation.x = Math.PI / 2;
      endTrim.position.set(s * 1.2, 0, 0);
      const tipFin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.88), hbBlackMat);
      tipFin.position.set(s * 1.32, 0.055, 0);
      tipFin.rotation.z = s * 0.32;
      const thrusterPod = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 0.3, 12), hbGoldMat);
      thrusterPod.rotation.x = Math.PI / 2;
      thrusterPod.position.set(s * 0.58, -0.068, -0.24);
      const thrusterGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.055, 0.06, 12), hbMusicMat);
      thrusterGlow.rotation.x = Math.PI / 2;
      thrusterGlow.position.set(s * 0.58, -0.068, -0.4);
      const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.85, 6), hbGoldMat);
      riser.position.set(s * 0.42, -0.44, 0);
      riser.rotation.z = s * 0.25;
      gliderMesh.add(roundedEnd, endTrim, tipFin, thrusterPod, thrusterGlow, riser);
    }
  } else {
    const canopyMat = new THREE.MeshStandardMaterial({
      color: glider.id === 'glider_nova_wing' ? '#0e7490' : glider.id === 'glider_starlight' ? '#3b0764' : '#354454',
      roughness: 0.62,
      metalness: 0.28,
    });
    const canopyCenter = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.09, 0.96), canopyMat);
    gliderMesh.add(canopyCenter);
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.84), canopyMat);
      wing.position.set(s * 1.2, -0.1, -0.08);
      wing.rotation.z = s * -0.22;
      wing.rotation.y = s * -0.12;
      gliderMesh.add(wing);

      const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.85, 6), gearMat);
      riser.position.set(s * 0.42, -0.44, 0);
      riser.rotation.z = s * 0.25;
      gliderMesh.add(riser);
    }
  }
  if (!isKuramaGlider) {
    const controlBar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.9, 8), gearMat);
    controlBar.rotation.z = Math.PI / 2;
    controlBar.position.set(0, -0.78, 0);
    gliderMesh.add(controlBar);
  }
  group.add(gliderMesh);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: _sharedShadowTex,
    transparent: true,
    depthWrite: false,
    opacity: opts.showShadow === false ? 0 : 0.48,
  });
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  group.add(shadowPlane);

  const isFrostReaper = opts.skinId === 'skin_frost_reaper';
  let frostShardsGroup: THREE.Group | null = null;
  let frostCoreMesh: THREE.Mesh | null = null;
  let frostAuraRing: THREE.Mesh | null = null;
  if (isFrostReaper) {
    const iceMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      emissive: '#38bdf8',
      emissiveIntensity: 1.55,
      metalness: 0.35,
      roughness: 0.12,
      transparent: true,
      opacity: 0.92,
    });
    const frostSilverMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      metalness: 0.94,
      roughness: 0.16,
    });
    // Crystalline Reaper Helm Crown & Dual Curved Glacier Horns
    const crownSpikes = new THREE.Group();
    crownSpikes.position.set(0, 0.24, 0.01);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.032, i % 2 === 0 ? 0.22 : 0.14, 4), iceMat);
      spike.position.set(Math.cos(ang) * 0.14, 0.04, Math.sin(ang) * 0.14);
      spike.rotation.z = -Math.cos(ang) * 0.35;
      spike.rotation.x = Math.sin(ang) * 0.35;
      crownSpikes.add(spike);
    }
    const hornGeo = new THREE.ConeGeometry(0.042, 0.36, 5);
    const lHorn = new THREE.Mesh(hornGeo, frostSilverMat);
    lHorn.position.set(-0.18, 0.14, -0.02);
    lHorn.rotation.set(-0.35, 0, 0.65);
    const rHorn = new THREE.Mesh(hornGeo, frostSilverMat);
    rHorn.position.set(0.18, 0.14, -0.02);
    rHorn.rotation.set(-0.35, 0, -0.65);
    crownSpikes.add(lHorn, rHorn);
    head.add(crownSpikes);

    // Frozen Heart Core Crystal
    frostCoreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), iceMat);
    frostCoreMesh.position.set(0, 1.18, 0.19);
    body.add(frostCoreMesh);

    // Sculpted Ice-Scythe Shoulder Pauldrons
    const shBladeGeo = new THREE.ConeGeometry(0.095, 0.42, 4);
    const lBlade = new THREE.Mesh(shBladeGeo, iceMat);
    lBlade.position.set(-0.08, 0.14, 0);
    lBlade.rotation.z = 0.82;
    leftArm.add(lBlade);
    const rBlade = new THREE.Mesh(shBladeGeo, iceMat);
    rBlade.position.set(0.08, 0.14, 0);
    rBlade.rotation.z = -0.82;
    rightArm.add(rBlade);

    // Layered Frost Shards Mantle on Back
    const mantle = new THREE.Group();
    mantle.position.set(0, 1.24, -0.18);
    for (let i = -2; i <= 2; i++) {
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.72 - Math.abs(i) * 0.1, 4), i % 2 === 0 ? iceMat : frostSilverMat);
      shard.position.set(i * 0.085, -0.28, -0.03 * Math.abs(i));
      shard.rotation.x = Math.PI - 0.16;
      shard.rotation.z = i * 0.09;
      mantle.add(shard);
    }
    body.add(mantle);

    // Orbiting Ice Crystals & Ground Frost Ring
    frostShardsGroup = new THREE.Group();
    frostShardsGroup.position.set(0, 1.05, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const sh = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), iceMat);
      sh.position.set(Math.cos(a) * 0.62, Math.sin(i * 1.7) * 0.25, Math.sin(a) * 0.62);
      frostShardsGroup.add(sh);
    }
    group.add(frostShardsGroup);

    frostAuraRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.016, 8, 36),
      new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.72 }),
    );
    frostAuraRing.rotation.x = Math.PI / 2;
    frostAuraRing.position.y = 0.06;
    group.add(frostAuraRing);
  }

  const isSolarTitan = opts.skinId === 'skin_solar_titan';
  let solarWingsGroup: THREE.Group | null = null;
  let solarWingLeft: THREE.Group | null = null;
  let solarWingRight: THREE.Group | null = null;
  let solarCrownGroup: THREE.Group | null = null;
  let solarCoreMesh: THREE.Mesh | null = null;
  if (isSolarTitan) {
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#f59e0b',
      emissiveIntensity: 0.9,
      metalness: 0.97,
      roughness: 0.14,
    });
    const solarEnergyMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#f97316',
      emissiveIntensity: 2.3,
      metalness: 0.2,
      roughness: 0.1,
      transparent: true,
      opacity: 0.9,
    });
    const obsidianMat = new THREE.MeshStandardMaterial({
      color: '#0b0907',
      metalness: 0.9,
      roughness: 0.22,
    });

    // Radiant Floating Light Crown Halo
    solarCrownGroup = new THREE.Group();
    solarCrownGroup.position.set(0, 0.34, 0);
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.018, 10, 32), solarEnergyMat);
    haloRing.rotation.x = Math.PI / 2;
    solarCrownGroup.add(haloRing);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const ray = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.14, 0.025), i % 2 === 0 ? goldMat : solarEnergyMat);
      ray.position.set(Math.cos(a) * 0.22, 0.07, Math.sin(a) * 0.22);
      ray.lookAt(0, 0.07, 0);
      solarCrownGroup.add(ray);
    }
    head.add(solarCrownGroup);

    // Blazing Solar Fusion Chest Core
    solarCoreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.095, 0), solarEnergyMat);
    solarCoreMesh.position.set(0, 1.18, 0.2);
    body.add(solarCoreMesh);
    const coreFrame = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.02, 8, 24), goldMat);
    coreFrame.position.set(0, 1.18, 0.19);
    body.add(coreFrame);

    // Heavy Royal Titan Shoulder Pauldrons
    const pGeo = new THREE.SphereGeometry(0.16, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.65);
    const lp = new THREE.Mesh(pGeo, obsidianMat);
    lp.position.set(-0.04, 0.05, 0);
    lp.rotation.z = 0.45;
    leftArm.add(lp);
    const lTrim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.018, 6, 18), goldMat);
    lTrim.position.set(-0.04, 0.05, 0);
    lTrim.rotation.set(Math.PI / 2, 0.45, 0);
    leftArm.add(lTrim);

    const rp = new THREE.Mesh(pGeo, obsidianMat);
    rp.position.set(0.04, 0.05, 0);
    rp.rotation.z = -0.45;
    rightArm.add(rp);
    const rTrim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.018, 6, 18), goldMat);
    rTrim.position.set(0.04, 0.05, 0);
    rTrim.rotation.set(Math.PI / 2, -0.45, 0);
    rightArm.add(rTrim);

    // Monumental 6-Blade Golden Energy Wings
    solarWingsGroup = new THREE.Group();
    solarWingsGroup.position.set(0, 1.26, -0.2);
    solarWingLeft = new THREE.Group();
    solarWingRight = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const len = 0.92 - i * 0.16;
      const bladeGeo = new THREE.BoxGeometry(len, 0.095 - i * 0.012, 0.025);
      const lb = new THREE.Mesh(bladeGeo, i === 0 ? goldMat : solarEnergyMat);
      lb.position.set(-len / 2 - 0.06, 0.18 - i * 0.22, -i * 0.04);
      lb.rotation.z = 0.26 - i * 0.24;
      solarWingLeft.add(lb);

      const rb = new THREE.Mesh(bladeGeo, i === 0 ? goldMat : solarEnergyMat);
      rb.position.set(len / 2 + 0.06, 0.18 - i * 0.22, -i * 0.04);
      rb.rotation.z = -0.26 + i * 0.24;
      solarWingRight.add(rb);
    }
    solarWingsGroup.add(solarWingLeft, solarWingRight);
    body.add(solarWingsGroup);
  }

  // ---------------------------------------------------------------------------
  // YOSKIRO — THE FORBIDDEN KING & FORBIDDEN QUEEN (ULTRA SECRET MYTHIC 1-OF-1)
  // ---------------------------------------------------------------------------
  const yoskiroVariant: 'yoskiro_forbidden' | 'yoskiro_zero' | 'yoskiro_dark' | 'yoskiro_emperor' =
    opts.custom?.skinStyleVariant === 'yoskiro_zero' ||
    opts.custom?.skinStyleVariant === 'yoskiro_dark' ||
    opts.custom?.skinStyleVariant === 'yoskiro_emperor'
      ? opts.custom.skinStyleVariant
      : 'yoskiro_forbidden';

  const yoskiroCrownBaseY = isYoskiroQueen ? 0.38 : 0.42;
  const yoskiroShardsBaseY = isYoskiroQueen ? 0.58 : 1.28;

  let yoskiroCrownGroup: THREE.Group | null = null;
  let yoskiroHeartCore: THREE.Mesh | null = null;
  let yoskiroShardsGroup: THREE.Group | null = null;
  let yoskiroShoulderRings: THREE.Mesh[] | null = null;
  let yoskiroGroundRing: THREE.Mesh | null = null;
  let yoskiroHoloY: THREE.Group | null = null;
  let yoskiroVictoryGroup: THREE.Group | null = null;
  let yoskiroCapePivot: THREE.Group | null = null;
  let yoskiroAscendShell: THREE.Mesh | null = null;
  let yoskiroHeartMat: THREE.MeshPhysicalMaterial | null = null;

  if (isYoskiro) {
    const palette =
      yoskiroVariant === 'yoskiro_zero'
        ? {
            armor: '#cbd5e1',
            armorDark: '#475569',
            trim: '#e0f2fe',
            energy: '#38bdf8',
            energyAlt: '#bae6fd',
            eye: '#e0f2fe',
            cape: '#0f2744',
            arm: '#94a3b8',
            hairBase: '#0e223d',
            crownScale: 1.0,
          }
        : yoskiroVariant === 'yoskiro_dark'
          ? {
              armor: '#050409',
              armorDark: '#0b0814',
              trim: '#2e1065',
              energy: '#a855f7',
              energyAlt: '#c084fc',
              eye: '#d8b4fe',
              cape: '#040307',
              arm: '#140c24',
              hairBase: '#07040d',
              crownScale: 1.02,
            }
          : yoskiroVariant === 'yoskiro_emperor'
            ? {
                armor: '#f8fafc',
                armorDark: '#e2e8f0',
                trim: '#facc15',
                energy: '#fbbf24',
                energyAlt: '#fef08a',
                eye: '#fef9c3',
                cape: '#fafaf9',
                arm: '#eab308',
                hairBase: '#fef08a',
                crownScale: 1.24,
              }
            : {
                armor: '#09080f',
                armorDark: '#171222',
                trim: '#facc15',
                energy: '#a855f7',
                energyAlt: '#facc15',
                eye: '#ede9fe',
                cape: '#07060c',
                arm: '#eab308',
                hairBase: '#110b1f',
                crownScale: 1.08,
              };

    const yArmorMat = new THREE.MeshPhysicalMaterial({
      color: palette.armor,
      metalness: 0.94,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
    });
    const yArmorSubMat = new THREE.MeshPhysicalMaterial({
      color: palette.armorDark,
      metalness: 0.88,
      roughness: 0.24,
      clearcoat: 0.85,
    });
    const yTrimMat = new THREE.MeshPhysicalMaterial({
      color: palette.trim,
      metalness: 0.98,
      roughness: 0.14,
      emissive: palette.trim,
      emissiveIntensity: yoskiroVariant === 'yoskiro_dark' ? 0.25 : 0.42,
    });
    const yVisorMat = new THREE.MeshPhysicalMaterial({
      color: yoskiroVariant === 'yoskiro_emperor' ? '#1e1b14' : '#05040a',
      metalness: 1.0,
      roughness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
    });
    const yEyeMat = new THREE.MeshBasicMaterial({ color: palette.eye });
    const yEnergyMat = new THREE.MeshStandardMaterial({
      color: palette.energyAlt,
      emissive: palette.energy,
      emissiveIntensity: 2.2,
      metalness: 0.15,
      roughness: 0.08,
      transparent: true,
      opacity: 0.92,
    });
    yoskiroHeartMat = new THREE.MeshPhysicalMaterial({
      color: palette.energyAlt,
      emissive: palette.energy,
      emissiveIntensity: 1.9,
      metalness: 0.1,
      roughness: 0.05,
      clearcoat: 1.0,
      ior: 2.1,
      transparent: true,
      opacity: 0.94,
    });
    const yArmMat = new THREE.MeshPhysicalMaterial({
      color: palette.arm,
      metalness: 0.96,
      roughness: 0.18,
      clearcoat: 0.8,
    });
    const yCapeMat = new THREE.MeshStandardMaterial({
      color: palette.cape,
      metalness: 0.18,
      roughness: 0.72,
      side: THREE.DoubleSide,
    });

    if (isYoskiroQueen) {
      // =========================================================================
      // YOSKIRO — THE FORBIDDEN QUEEN (Bespoke Female Empress Silhouette)
      // =========================================================================

      // --- 1. SLEEK EMPRESS HELMET + ARCHED LUMINOUS EYES + FOREHEAD Y + PONYTAIL ---
      const helmDome = new THREE.Mesh(new THREE.SphereGeometry(0.158, 24, 18), yArmorMat);
      helmDome.scale.set(0.86, 1.08, 0.98);
      helmDome.position.set(0, 0.165, -0.008);
      head.add(helmDome);

      const qVisor = new THREE.Mesh(new THREE.SphereGeometry(0.132, 20, 16), yVisorMat);
      qVisor.scale.set(0.88, 1.02, 0.88);
      qVisor.position.set(0, 0.142, 0.052);
      head.add(qVisor);

      const qChin = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.11, 4), yArmorMat);
      qChin.rotation.set(Math.PI, Math.PI / 4, 0);
      qChin.position.set(0, 0.036, 0.12);
      head.add(qChin);

      // Luminous Arched Winged Eyes + Delicate Brow Lines
      for (const side of [-1, 1] as const) {
        const qEye = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.014, 0.018), yEyeMat);
        qEye.position.set(side * 0.048, 0.158, 0.158);
        qEye.rotation.z = side * 0.28;
        qEye.rotation.y = side * -0.18;

        const qBrowTrim = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.007, 0.018), yTrimMat);
        qBrowTrim.position.set(side * 0.05, 0.182, 0.154);
        qBrowTrim.rotation.z = side * 0.3;

        // Swept Valkyrie Temple Wing Blades
        const templeWingA = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.18, 0.068), yTrimMat);
        templeWingA.position.set(side * 0.142, 0.22, -0.015);
        templeWingA.rotation.set(-0.38, side * 0.2, side * -0.34);

        const templeWingB = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.13, 0.048), yEnergyMat);
        templeWingB.position.set(side * 0.162, 0.26, -0.045);
        templeWingB.rotation.set(-0.48, side * 0.25, side * -0.45);

        const cheekFiligree = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.095, 0.065), yTrimMat);
        cheekFiligree.position.set(side * 0.096, 0.088, 0.105);
        cheekFiligree.rotation.z = side * 0.32;

        head.add(qEye, qBrowTrim, templeWingA, templeWingB, cheekFiligree);
      }

      // Forehead Glowing Y Crest + Front Tiara Peak
      const qCenterSpire = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.16, 4), yTrimMat);
      qCenterSpire.position.set(0, 0.315, 0.095);
      qCenterSpire.rotation.x = 0.24;
      head.add(qCenterSpire);

      const qForeheadY = new THREE.Group();
      qForeheadY.position.set(0, 0.232, 0.148);
      const qyStem = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.036, 0.012), yEnergyMat);
      qyStem.position.set(0, -0.012, 0);
      const qyL = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.03, 0.012), yEnergyMat);
      qyL.position.set(-0.012, 0.012, 0);
      qyL.rotation.z = 0.56;
      const qyR = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.03, 0.012), yEnergyMat);
      qyR.position.set(0.012, 0.012, 0);
      qyR.rotation.z = -0.56;
      qForeheadY.add(qyStem, qyL, qyR);
      head.add(qForeheadY);

      // Flowing Cosmic Ponytail (animated dynamically by rig.hairTailPivot)
      const qHairMat = new THREE.MeshPhysicalMaterial({
        color: palette.hairBase,
        metalness: 0.32,
        roughness: 0.42,
        clearcoat: 0.7,
      });
      hairTailPivot = new THREE.Group();
      hairTailPivot.position.set(0, 0.215, -0.142);

      const hairCuff = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.012, 8, 16), yTrimMat);
      hairCuff.rotation.x = Math.PI / 2 - 0.35;
      hairTailPivot.add(hairCuff);

      const tailUpper = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.34, 8), qHairMat);
      tailUpper.rotation.x = Math.PI + 0.28;
      tailUpper.position.set(0, -0.15, -0.055);
      const tailLowerGlow = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.32, 6), yEnergyMat);
      tailLowerGlow.rotation.x = Math.PI + 0.24;
      tailLowerGlow.position.set(0, -0.34, -0.105);
      hairTailPivot.add(tailUpper, tailLowerGlow);

      for (const side of [-1, 1] as const) {
        const sideLock = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.26, 6), qHairMat);
        sideLock.rotation.set(Math.PI + 0.22, 0, side * 0.14);
        sideLock.position.set(side * 0.042, -0.16, -0.045);
        hairTailPivot.add(sideLock);
      }
      head.add(hairTailPivot);

      // --- 2. FLOATING WINGED TIARA-CROWN HALO ---
      yoskiroCrownGroup = new THREE.Group();
      yoskiroCrownGroup.position.set(0, yoskiroCrownBaseY, -0.045);
      yoskiroCrownGroup.scale.setScalar(palette.crownScale);

      const tiaraBand = new THREE.Mesh(
        new THREE.TorusGeometry(0.178, 0.016, 8, 28, Math.PI * 1.45),
        yTrimMat,
      );
      tiaraBand.rotation.set(Math.PI / 2 - 0.22, 0, Math.PI * 0.78);
      yoskiroCrownGroup.add(tiaraBand);

      const tiaraInnerHalo = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.008, 8, 28), yEnergyMat);
      tiaraInnerHalo.rotation.x = Math.PI / 2 - 0.2;
      yoskiroCrownGroup.add(tiaraInnerHalo);

      const tiaraSpikes = [-0.95, -0.48, 0, 0.48, 0.95];
      for (let i = 0; i < tiaraSpikes.length; i++) {
        const ang = tiaraSpikes[i];
        const h = i === 2 ? 0.165 : i === 1 || i === 3 ? 0.115 : 0.085;
        const spike = new THREE.Mesh(
          new THREE.ConeGeometry(0.022, h, 4),
          i === 2 ? yTrimMat : i % 2 === 1 ? yEnergyMat : yArmorMat,
        );
        spike.position.set(Math.sin(ang) * 0.178, h * 0.48, Math.cos(ang) * 0.178);
        spike.rotation.z = -Math.sin(ang) * 0.22;
        yoskiroCrownGroup.add(spike);

        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.015, 0), yEnergyMat);
        gem.position.set(Math.sin(ang) * 0.188, 0.012, Math.cos(ang) * 0.188);
        yoskiroCrownGroup.add(gem);
      }
      head.add(yoskiroCrownGroup);

      // --- 3. SCULPTED EMPRESS CORSET CHESTPLATE, HEART CORE & CARVED Y ---
      const corsetShell = new THREE.Mesh(new THREE.CylinderGeometry(0.214, 0.158, 0.36, 12), yArmorMat);
      corsetShell.scale.set(1.0, 1.0, 0.72);
      corsetShell.position.set(0, 0.46, 0.005);
      body.add(corsetShell);

      // Sculpted Upper Breastplate & Royal High Collar
      for (const side of [-1, 1] as const) {
        const bustPlate = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.16, 0.068), yArmorSubMat);
        bustPlate.position.set(side * 0.092, 0.54, 0.125);
        bustPlate.rotation.set(-0.18, side * -0.18, side * -0.12);

        const bustTrim = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.016, 0.072), yTrimMat);
        bustTrim.position.set(side * 0.094, 0.605, 0.132);
        bustTrim.rotation.set(-0.18, side * -0.18, side * -0.12);

        const waistRib = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.22, 0.032), yTrimMat);
        waistRib.position.set(side * 0.105, 0.34, 0.135);
        waistRib.rotation.z = side * 0.22;

        body.add(bustPlate, bustTrim, waistRib);
      }

      const royalCollar = new THREE.Mesh(
        new THREE.TorusGeometry(0.165, 0.02, 8, 22, Math.PI * 1.15),
        yTrimMat,
      );
      royalCollar.position.set(0, 0.695, -0.02);
      royalCollar.rotation.set(Math.PI * 0.44, 0, -Math.PI * 0.075);
      body.add(royalCollar);

      // Carved Y Chestplate Emblem flanking the Heart Core (exact anatomical body space!)
      const qChestY = new THREE.Group();
      qChestY.position.set(0, 0.46, 0.162);
      const qcyStem = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.15, 0.022), yTrimMat);
      qcyStem.position.set(0, -0.08, 0);
      const qcyL = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.155, 0.022), yTrimMat);
      qcyL.position.set(-0.068, 0.045, 0);
      qcyL.rotation.z = 0.56;
      const qcyR = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.155, 0.022), yTrimMat);
      qcyR.position.set(0.068, 0.045, 0);
      qcyR.rotation.z = -0.56;
      qChestY.add(qcyStem, qcyL, qcyR);
      body.add(qChestY);

      yoskiroHeartCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.064, 0), yoskiroHeartMat);
      yoskiroHeartCore.scale.set(0.92, 1.25, 0.7);
      yoskiroHeartCore.position.set(0, 0.535, 0.175);
      body.add(yoskiroHeartCore);

      // --- 4. SCULPTED WAIST BELT + FLARED EMPRESS BATTLE TASSETS ---
      const qWaistBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.188, 0.075, 16), yArmorMat);
      qWaistBelt.scale.set(1.06, 1.0, 0.78);
      qWaistBelt.position.set(0, 0.145, 0);
      const qBeltTrim = new THREE.Mesh(new THREE.TorusGeometry(0.166, 0.012, 8, 24), yTrimMat);
      qBeltTrim.scale.set(1.06, 0.78, 1.0);
      qBeltTrim.rotation.x = Math.PI / 2;
      qBeltTrim.position.set(0, 0.175, 0);
      const qBeltJewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), yEnergyMat);
      qBeltJewel.position.set(0, 0.145, 0.15);
      body.add(qWaistBelt, qBeltTrim, qBeltJewel);

      // Flared Imperial Battle Skirt Tassets (left, right, back plates + front sash ribbons)
      for (const side of [-1, 1] as const) {
        const hipTasset = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.34, 0.24), yArmorMat);
        hipTasset.position.set(side * 0.225, -0.02, 0);
        hipTasset.rotation.z = side * -0.26;

        const hipTassetTrim = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.33, 0.028), yTrimMat);
        hipTassetTrim.position.set(side * 0.228, -0.02, 0.112);
        hipTassetTrim.rotation.z = side * -0.26;

        const hipTassetGlow = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.26, 0.016), yEnergyMat);
        hipTassetGlow.position.set(side * 0.232, -0.02, 0);
        hipTassetGlow.rotation.z = side * -0.26;

        const frontRibbon = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.38, 0.016), yArmorSubMat);
        frontRibbon.position.set(side * 0.085, -0.07, 0.142);
        frontRibbon.rotation.set(-0.09, side * 0.12, side * -0.08);
        const frontRibbonEdge = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.022, 0.02), yTrimMat);
        frontRibbonEdge.position.set(side * 0.096, -0.255, 0.158);
        frontRibbonEdge.rotation.set(-0.09, side * 0.12, side * -0.08);

        body.add(hipTasset, hipTassetTrim, hipTassetGlow, frontRibbon, frontRibbonEdge);
      }

      // --- 5. SWEPT VALKYRIE PAULDRONS + ORBITING SHOULDER RINGS ---
      yoskiroShoulderRings = [];
      for (const side of [-1, 1] as const) {
        const armGrp = side === -1 ? leftArm : rightArm;
        const pTop = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.085, 0.22), yArmorMat);
        pTop.position.set(side * 0.038, 0.08, 0);
        pTop.rotation.z = -side * 0.26;

        const pEdge = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.022, 0.235), yTrimMat);
        pEdge.position.set(side * 0.038, 0.118, 0);
        pEdge.rotation.z = -side * 0.26;

        const pWingA = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.22, 4), yTrimMat);
        pWingA.position.set(side * 0.135, 0.185, -0.02);
        pWingA.rotation.set(-0.22, 0, -side * 0.65);

        const pWingB = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.16, 4), yEnergyMat);
        pWingB.position.set(side * 0.165, 0.145, -0.045);
        pWingB.rotation.set(-0.28, 0, -side * 0.85);

        armGrp.add(pTop, pEdge, pWingA, pWingB);

        const sRing = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.01, 8, 28), yEnergyMat);
        sRing.position.set(side * 0.055, 0.085, 0);
        sRing.rotation.set(Math.PI / 2 - 0.3, side * 0.35, 0);
        armGrp.add(sRing);
        yoskiroShoulderRings.push(sRing);
      }

      // --- 6. SLENDER GOLDEN CYBERNETIC RIGHT ARM GAUNTLET ---
      const qMechUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.058, 0.28, 10), yArmMat);
      qMechUpper.position.set(0.008, -0.14, 0);
      const qMechForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.3, 8), yArmMat);
      qMechForearm.position.set(0.008, -0.39, 0.01);
      const qMechElbowRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.011, 6, 16), yEnergyMat);
      qMechElbowRing.rotation.x = Math.PI / 2;
      qMechElbowRing.position.set(0.008, -0.25, 0);
      const qMechGauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.08, 0.13), yTrimMat);
      qMechGauntlet.position.set(0.008, -0.5, 0.012);
      rightArm.add(qMechUpper, qMechForearm, qMechElbowRing, qMechGauntlet);

      // Sleek Armored Thigh-High Empress Greaves & Royal Heeled Boots
      for (const legGrp of [leftLeg, rightLeg]) {
        const qGreave = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.36, 10), yArmorMat);
        qGreave.position.set(0, -0.52, 0.012);
        const qKnee = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), yTrimMat);
        qKnee.scale.set(0.85, 1.35, 0.65);
        qKnee.position.set(0, -0.34, 0.085);
        const qCuff = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 8, 18), yTrimMat);
        qCuff.rotation.x = Math.PI / 2;
        qCuff.position.set(0, -0.35, 0.01);
        const qBootTrim = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.024, 0.215), yTrimMat);
        qBootTrim.position.set(0, -0.68, 0.04);
        legGrp.add(qGreave, qKnee, qCuff, qBootTrim);
      }

      // --- 7. SPLIT ROYAL EMPRESS CAPE WITH GOLD INNER TRIM ---
      yoskiroCapePivot = new THREE.Group();
      yoskiroCapePivot.position.set(0, 0.68, -0.165);
      for (const side of [-1, 1] as const) {
        const tailMain = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 1.22, 3, 6), yCapeMat);
        tailMain.position.set(side * 0.16, -0.61, -0.02);
        tailMain.rotation.z = side * 0.06;

        const tailOuterTrim = new THREE.Mesh(new THREE.BoxGeometry(0.022, 1.22, 0.012), yTrimMat);
        tailOuterTrim.position.set(side * 0.29, -0.61, -0.015);
        tailOuterTrim.rotation.z = side * 0.06;

        const tailBottomTrim = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.028, 0.012), yEnergyMat);
        tailBottomTrim.position.set(side * 0.2, -1.22, -0.015);
        tailBottomTrim.rotation.z = side * 0.06;

        yoskiroCapePivot.add(tailMain, tailOuterTrim, tailBottomTrim);
      }
      body.add(yoskiroCapePivot);

      // --- 8. CRESCENT FAN OF 8 FLOATING CRYSTAL SHARDS BEHIND UPPER BACK ---
      yoskiroShardsGroup = new THREE.Group();
      yoskiroShardsGroup.position.set(0, yoskiroShardsBaseY, -0.28);
      const qShardGeo = new THREE.OctahedronGeometry(0.06, 0);
      for (let i = 0; i < 8; i++) {
        const a = (i / 7 - 0.5) * Math.PI * 1.18;
        const r = 0.52 + (i % 2) * 0.12;
        const shard = new THREE.Mesh(qShardGeo, i % 3 === 0 ? yTrimMat : yEnergyMat);
        shard.scale.set(0.48, 1.95, 0.42);
        shard.position.set(Math.sin(a) * r, Math.cos(a) * 0.34, -Math.abs(Math.sin(a)) * 0.11);
        shard.rotation.z = -a * 0.72;
        yoskiroShardsGroup.add(shard);
      }
      body.add(yoskiroShardsGroup);
    } else {
      // =========================================================================
      // YOSKIRO — THE FORBIDDEN KING (Male Original Bespoke Rig)
      // =========================================================================
      // --- 1. THE FORBIDDEN HELMET (Closed geometric royal crest, NOT skull/hacker) ---
      const helmShell = new THREE.Mesh(new THREE.OctahedronGeometry(0.195, 1), yArmorMat);
      helmShell.scale.set(0.95, 1.16, 1.08);
      helmShell.position.set(0, 0.11, 0);
      head.add(helmShell);

      // Mirror-black reflective closed faceplate visor
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.08), yVisorMat);
      visor.position.set(0, 0.095, 0.15);
      head.add(visor);
      const chinGuard = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.16, 4), yArmorMat);
      chinGuard.rotation.set(Math.PI, Math.PI / 4, 0);
      chinGuard.position.set(0, -0.025, 0.145);
      head.add(chinGuard);

      // Glowing violet-white slit eyes
      const eyeGeo = new THREE.BoxGeometry(0.068, 0.016, 0.02);
      const leftEye = new THREE.Mesh(eyeGeo, yEyeMat);
      leftEye.position.set(-0.056, 0.112, 0.195);
      leftEye.rotation.z = -0.18;
      const rightEye = new THREE.Mesh(eyeGeo, yEyeMat);
      rightEye.position.set(0.056, 0.112, 0.195);
      rightEye.rotation.z = 0.18;
      head.add(leftEye, rightEye);

      // Integrated geometric crown spires & jaw fins
      const centerSpire = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.23, 4), yArmorMat);
      centerSpire.position.set(0, 0.3, 0.08);
      centerSpire.rotation.x = 0.2;
      head.add(centerSpire);
      for (const side of [-1, 1]) {
        const sideFin = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.22, 0.08), yArmorMat);
        sideFin.position.set(side * 0.155, 0.21, -0.01);
        sideFin.rotation.z = -side * 0.16;
        const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.2, 0.016), yTrimMat);
        sideTrim.position.set(side * 0.158, 0.21, 0.032);
        sideTrim.rotation.z = -side * 0.16;
        const cheekTrim = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.12, 0.08), yTrimMat);
        cheekTrim.position.set(side * 0.12, 0.04, 0.135);
        cheekTrim.rotation.z = side * 0.28;
        head.add(sideFin, sideTrim, cheekTrim);
      }

      // Glowing Y emblem on helmet forehead
      const helmYGroup = new THREE.Group();
      helmYGroup.position.set(0, 0.205, 0.185);
      const hyStem = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.042, 0.012), yEnergyMat);
      hyStem.position.set(0, -0.014, 0);
      const hyL = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.036, 0.012), yEnergyMat);
      hyL.position.set(-0.014, 0.014, 0);
      hyL.rotation.z = 0.56;
      const hyR = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.036, 0.012), yEnergyMat);
      hyR.position.set(0.014, 0.014, 0);
      hyR.rotation.z = -0.56;
      helmYGroup.add(hyStem, hyL, hyR);
      head.add(helmYGroup);

      // --- 2. FLOATING ROYAL CROWN HALO behind/above head ---
      yoskiroCrownGroup = new THREE.Group();
      yoskiroCrownGroup.position.set(0, yoskiroCrownBaseY, -0.06);
      yoskiroCrownGroup.scale.setScalar(palette.crownScale);
      const crownBand = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.02, 8, 28), yTrimMat);
      crownBand.rotation.x = Math.PI / 2 - 0.18;
      yoskiroCrownGroup.add(crownBand);
      const crownInner = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.01, 8, 28), yEnergyMat);
      crownInner.rotation.x = Math.PI / 2 - 0.18;
      yoskiroCrownGroup.add(crownInner);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const spikeH = i === 0 || i === 3 ? 0.145 : 0.095;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.028, spikeH, 4), i % 2 === 0 ? yArmorMat : yTrimMat);
        spike.position.set(Math.cos(a) * 0.19, spikeH * 0.48, Math.sin(a) * 0.19);
        yoskiroCrownGroup.add(spike);
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), yEnergyMat);
        gem.position.set(Math.cos(a) * 0.2, 0.01, Math.sin(a) * 0.2);
        yoskiroCrownGroup.add(gem);
      }
      head.add(yoskiroCrownGroup);

      // --- 3. CARVED Y CHESTPLATE EMBLEM + FACETED CRYSTAL HEART CORE ---
      const chestYGroup = new THREE.Group();
      chestYGroup.position.set(0, 1.19, 0.225);
      const cyStem = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.16, 0.028), yTrimMat);
      cyStem.position.set(0, -0.09, 0);
      const cyL = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.175, 0.028), yTrimMat);
      cyL.position.set(-0.08, 0.045, 0);
      cyL.rotation.z = 0.62;
      const cyR = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.175, 0.028), yTrimMat);
      cyR.position.set(0.08, 0.045, 0);
      cyR.rotation.z = -0.62;
      chestYGroup.add(cyStem, cyL, cyR);
      body.add(chestYGroup);

      yoskiroHeartCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 0), yoskiroHeartMat);
      yoskiroHeartCore.scale.set(0.95, 1.25, 0.72);
      yoskiroHeartCore.position.set(0, 1.22, 0.235);
      body.add(yoskiroHeartCore);

      // --- 4. MASSIVE LAYERED PAULDRONS + ORBITING SHOULDER ENERGY RINGS ---
      yoskiroShoulderRings = [];
      for (const side of [-1, 1]) {
        const armGrp = side === -1 ? leftArm : rightArm;
        const pTop = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.27), yArmorMat);
        pTop.position.set(side * 0.05, 0.09, 0);
        pTop.rotation.z = -side * 0.22;
        const pEdge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.026, 0.29), yTrimMat);
        pEdge.position.set(side * 0.05, 0.135, 0);
        pEdge.rotation.z = -side * 0.22;
        const pBladeA = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.18, 0.14), yTrimMat);
        pBladeA.position.set(side * 0.13, 0.2, -0.02);
        pBladeA.rotation.z = -side * 0.42;
        const pBladeB = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.14, 0.1), yEnergyMat);
        pBladeB.position.set(side * 0.17, 0.18, -0.05);
        pBladeB.rotation.z = -side * 0.62;
        armGrp.add(pTop, pEdge, pBladeA, pBladeB);

        const sRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.012, 8, 28), yEnergyMat);
        sRing.position.set(side * 0.07, 0.09, 0);
        sRing.rotation.set(Math.PI / 2 - 0.3, side * 0.35, 0);
        armGrp.add(sRing);
        yoskiroShoulderRings.push(sRing);
      }

      // --- 5. GOLDEN MECHANICAL RIGHT ARM (Pistons, armor cuffs, glowing joints) ---
      const mechUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.068, 0.3, 8), yArmMat);
      mechUpper.position.set(0.01, -0.14, 0);
      const mechForearm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.31, 0.145), yArmMat);
      mechForearm.position.set(0.01, -0.39, 0.01);
      const mechElbowRing = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.014, 6, 16), yEnergyMat);
      mechElbowRing.rotation.x = Math.PI / 2;
      mechElbowRing.position.set(0.01, -0.25, 0);
      const mechGauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.09, 0.16), yTrimMat);
      mechGauntlet.position.set(0.01, -0.5, 0.015);
      rightArm.add(mechUpper, mechForearm, mechElbowRing, mechGauntlet);

      // Armored greave plates & futuristic royal boots
      for (const legGrp of [leftLeg, rightLeg]) {
        const greave = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.32, 0.155), yArmorMat);
        greave.position.set(0, -0.45, 0.02);
        const knee = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), yTrimMat);
        knee.position.set(0, -0.31, 0.09);
        const bootTrim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.028, 0.23), yTrimMat);
        bootTrim.position.set(0, -0.66, 0.045);
        legGrp.add(greave, knee, bootTrim);
      }

      // --- 6. LONG ROYAL SPLIT-TAIL CAPE WITH GOLD TRIM ---
      yoskiroCapePivot = new THREE.Group();
      yoskiroCapePivot.position.set(0, 1.38, -0.185);
      const capeMain = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 1.24, 4, 6), yCapeMat);
      capeMain.position.set(0, -0.62, -0.02);
      const capeTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.026, 1.24, 0.014), yTrimMat);
      capeTrimL.position.set(-0.34, -0.62, -0.015);
      const capeTrimR = new THREE.Mesh(new THREE.BoxGeometry(0.026, 1.24, 0.014), yTrimMat);
      capeTrimR.position.set(0.34, -0.62, -0.015);
      const capeTrimB = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.032, 0.014), yTrimMat);
      capeTrimB.position.set(0, -1.24, -0.015);
      yoskiroCapePivot.add(capeMain, capeTrimL, capeTrimR, capeTrimB);
      body.add(yoskiroCapePivot);

      // --- 7. FLOATING CRYSTAL SHARDS BEHIND THE BACK ---
      yoskiroShardsGroup = new THREE.Group();
      yoskiroShardsGroup.position.set(0, yoskiroShardsBaseY, -0.34);
      const shardGeo = new THREE.OctahedronGeometry(0.068, 0);
      for (let i = 0; i < 8; i++) {
        const a = ((i / 7) - 0.5) * Math.PI * 1.15;
        const r = 0.56 + (i % 2) * 0.14;
        const shard = new THREE.Mesh(shardGeo, i % 3 === 0 ? yTrimMat : yEnergyMat);
        shard.scale.set(0.55, 1.9, 0.45);
        shard.position.set(Math.sin(a) * r, Math.cos(a) * 0.38 - 0.02, -Math.abs(Math.sin(a)) * 0.12);
        shard.rotation.z = -a * 0.7;
        yoskiroShardsGroup.add(shard);
      }
      body.add(yoskiroShardsGroup);
    }

    // --- 8. GROUND ROYAL ENERGY RING ---
    yoskiroGroundRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.018, 8, 48),
      new THREE.MeshBasicMaterial({ color: palette.energy, transparent: true, opacity: 0.7 }),
    );
    yoskiroGroundRing.rotation.x = Math.PI / 2;
    yoskiroGroundRing.position.set(0, 0.02, 0);
    group.add(yoskiroGroundRing);

    // --- 9. HOLOGRAPHIC GIANT Y SIGIL (KING'S COMMAND) ---
    yoskiroHoloY = new THREE.Group();
    yoskiroHoloY.position.set(0, 1.55, 0.85);
    yoskiroHoloY.visible = false;
    const hMat = new THREE.MeshBasicMaterial({ color: palette.energyAlt, transparent: true, opacity: 0.85 });
    const hStem = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.42, 0.025), hMat);
    hStem.position.set(0, -0.22, 0);
    const hL = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.44, 0.025), hMat);
    hL.position.set(-0.18, 0.12, 0);
    hL.rotation.z = 0.62;
    const hR = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.44, 0.025), hMat);
    hR.position.set(0.18, 0.12, 0);
    hR.rotation.z = -0.62;
    const hRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.018, 8, 40), new THREE.MeshBasicMaterial({ color: palette.energy }));
    yoskiroHoloY.add(hStem, hL, hR, hRing);
    group.add(yoskiroHoloY);

    // --- 10. FORBIDDEN VICTORY PLATFORM + GIANT LIGHT CROWN ---
    yoskiroVictoryGroup = new THREE.Group();
    yoskiroVictoryGroup.position.set(0, 0.02, 0);
    yoskiroVictoryGroup.visible = false;
    const vPed = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.12, 0.12, 32), yArmorMat);
    vPed.position.y = -0.06;
    const vRingA = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.03, 8, 48), yTrimMat);
    vRingA.rotation.x = Math.PI / 2;
    const vCrown = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.038, 8, 36), yEnergyMat);
    vCrown.position.set(0, 2.35, -0.25);
    vCrown.rotation.x = Math.PI / 2;
    yoskiroVictoryGroup.add(vPed, vRingA, vCrown);
    group.add(yoskiroVictoryGroup);

    // --- 11. ASCENSION CRYSTALLINE SHELL (YOSKIRO ASCENSION) ---
    yoskiroAscendShell = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.05, 0),
      new THREE.MeshBasicMaterial({
        color: palette.energyAlt,
        wireframe: true,
        transparent: true,
        opacity: 0.0,
      }),
    );
    yoskiroAscendShell.position.set(0, 1.1, 0);
    yoskiroAscendShell.visible = false;
    group.add(yoskiroAscendShell);
  }

  // ---------------------------------------------------------------------------
  // VAULT 50 — UNRELEASED CODE-ONLY LEGENDARY SILHOUETTE ADDONS
  // ---------------------------------------------------------------------------
  let vaultAddonGroup: THREE.Group | null = null;
  let vaultCoreMesh: THREE.Mesh | null = null;
  const vaultAddonKind: string | null = vaultDef ? vaultDef.backAddon : null;

  if (vaultDef) {
    const addonBaseY =
      vaultDef.backAddon === 'halo_rings' ? 0.86 : vaultDef.backAddon === 'floating_orbs' ? 0.68 : 0.62;
    const addonBaseZ = vaultDef.backAddon === 'halo_rings' ? -0.22 : -0.18;

    vaultAddonGroup = new THREE.Group();
    vaultAddonGroup.position.set(0, addonBaseY, addonBaseZ);
    const vAccentMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(vaultDef.accent),
      emissive: new THREE.Color(vaultDef.accent),
      emissiveIntensity: 0.9,
      metalness: 0.85,
      roughness: 0.18,
    });
    const vGlowMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(vaultDef.glow),
      emissive: new THREE.Color(vaultDef.glow),
      emissiveIntensity: 1.35,
      metalness: 0.4,
      roughness: 0.15,
    });
    const vPlateMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(vaultDef.secondary),
      metalness: vaultDef.metalness,
      roughness: vaultDef.roughness,
    });

    // Chest reactor core gem aligned squarely in body-local chest center (y = 0.52)
    vaultCoreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.062, 0), vGlowMat);
    vaultCoreMesh.position.set(0, 0.52, 0.178);
    body.add(vaultCoreMesh);
    const vCoreFrame = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.012, 8, 24), vAccentMat);
    vCoreFrame.position.set(0, 0.52, 0.168);
    body.add(vCoreFrame);

    // Distinct back silhouette addon
    if (vaultDef.backAddon === 'wings_blade') {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const len = 0.72 - i * 0.13;
          const b = new THREE.Mesh(new THREE.BoxGeometry(len, 0.068, 0.018), i === 0 ? vPlateMat : vAccentMat);
          b.position.set(side * (len / 2 + 0.09), 0.16 - i * 0.17, -i * 0.03);
          b.rotation.z = side * (-0.32 + i * 0.22);
          vaultAddonGroup.add(b);
        }
      }
    } else if (vaultDef.backAddon === 'halo_rings') {
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.018, 10, 48), vAccentMat);
      const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.012, 8, 40), vGlowMat);
      r2.rotation.y = 0.45;
      vaultAddonGroup.add(r1, r2);
    } else if (vaultDef.backAddon === 'crystal_fan') {
      for (let i = 0; i < 6; i++) {
        const angle = -1.1 + (i / 5) * 2.2;
        const shard = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.085, 0),
          i % 2 === 0 ? vAccentMat : vGlowMat,
        );
        shard.scale.set(0.65, 2.35, 0.45);
        shard.position.set(Math.sin(angle) * 0.42, Math.cos(angle) * 0.26 + 0.12, -0.06 - (i % 2) * 0.05);
        shard.rotation.z = -angle;
        vaultAddonGroup.add(shard);
      }
    } else if (vaultDef.backAddon === 'twin_blades') {
      for (const side of [-1, 1]) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.042, 1.08, 0.018), vAccentMat);
        blade.position.set(side * 0.12, 0.06, -0.04);
        blade.rotation.z = side * 0.56;
        const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 8), vPlateMat);
        hilt.position.set(side * -0.18, 0.44, -0.04);
        hilt.rotation.z = side * 0.56;
        vaultAddonGroup.add(blade, hilt);
      }
    } else if (vaultDef.backAddon === 'floating_orbs') {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const orb = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.062, 0),
          i % 2 === 0 ? vGlowMat : vAccentMat,
        );
        orb.position.set(Math.cos(a) * 0.52, Math.sin(a) * 0.36 + 0.1, -0.08);
        vaultAddonGroup.add(orb);
      }
    } else if (vaultDef.backAddon === 'mecha_fins') {
      for (const side of [-1, 1]) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.08), vPlateMat);
        fin.position.set(side * 0.26, 0.14, -0.04);
        fin.rotation.z = side * -0.26;
        const vent = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.44, 0.095), vGlowMat);
        vent.position.set(side * 0.26, 0.14, -0.04);
        vent.rotation.z = side * -0.26;
        vaultAddonGroup.add(fin, vent);
      }
    } else if (vaultDef.backAddon === 'cape_royal') {
      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), vAccentMat);
      crest.position.set(0, 0.04, -0.02);
      const clasp = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.015, 8, 24), vGlowMat);
      clasp.position.set(0, 0.04, -0.02);
      vaultAddonGroup.add(crest, clasp);
    }

    body.add(vaultAddonGroup);
  }

  let hiphopLobbyAura: THREE.Group | null = null;
  let hiphopKingYGroup: THREE.Group | null = null;
  let hiphopGlowRing: THREE.Mesh | null = null;
  let hiphopParticles: THREE.Mesh[] | null = null;
  let hiphopPillarShell: THREE.Mesh | null = null;
  if (isHipHop) {
    // 1. Soft Violet & Style Lobby Aura Ring Under Feet
    hiphopLobbyAura = new THREE.Group();
    const violetRing = new THREE.Mesh(
      new THREE.RingGeometry(0.56, 0.62, 36),
      new THREE.MeshBasicMaterial({
        color: '#a855f7',
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    violetRing.rotation.x = -Math.PI / 2;
    violetRing.position.y = 0.036;
    const styleRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.45, 32),
      new THREE.MeshBasicMaterial({
        color: hiphopPalette.aura,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    styleRing.rotation.x = -Math.PI / 2;
    styleRing.position.y = 0.04;
    hiphopLobbyAura.add(violetRing, styleRing);
    group.add(hiphopLobbyAura);

    // 2. Per-Style Floating Cosmetic Particles (Gold motes, Ice crystals, Fire sparks/smoke, Digital toxic cubes, Chrome glints)
    hiphopParticles = [];
    const pMat = new THREE.MeshBasicMaterial({
      color: hiphopPalette.particle,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const smokeMat = new THREE.MeshBasicMaterial({
      color: hiphopPalette.smoke,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    for (let i = 0; i < 10; i++) {
      const geo =
        hiphopVariant === 'hiphop_ice' || hiphopVariant === 'hiphop_chrome'
          ? new THREE.OctahedronGeometry(0.034 + (i % 2) * 0.012, 0)
          : hiphopVariant === 'hiphop_toxic'
            ? new THREE.BoxGeometry(0.045, 0.045, 0.045)
            : hiphopVariant === 'hiphop_fire' && i % 3 === 0
              ? new THREE.DodecahedronGeometry(0.055, 0)
              : new THREE.OctahedronGeometry(0.028, 0);
      const pm = new THREE.Mesh(geo, hiphopVariant === 'hiphop_fire' && i % 3 === 0 ? smokeMat : pMat);
      body.add(pm);
      hiphopParticles.push(pm);
    }

    // 3. Holographic Golden 'Y' Behind Character (Ignites for THE KING POSE emote & KING VICTORY!)
    hiphopKingYGroup = new THREE.Group();
    hiphopKingYGroup.position.set(0, 1.56, -0.36);
    const kingGoldMat = new THREE.MeshBasicMaterial({
      color: '#facc15',
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const yBacking = new THREE.Mesh(new THREE.RingGeometry(0.54, 0.57, 32), kingGoldMat);
    const kStem = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.44, 0.03), kingGoldMat);
    kStem.position.set(0, -0.22, 0);
    const kArmL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.46, 0.03), kingGoldMat);
    kArmL.position.set(-0.18, 0.16, 0);
    kArmL.rotation.z = 0.62;
    const kArmR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.46, 0.03), kingGoldMat);
    kArmR.position.set(0.18, 0.16, 0);
    kArmR.rotation.z = -0.62;
    hiphopKingYGroup.add(yBacking, kStem, kArmL, kArmR);
    hiphopKingYGroup.visible = false;
    group.add(hiphopKingYGroup);

    // 4. Shockwave Landing & Transformation Pulse Ring + God Mode Aura Cylinder
    hiphopGlowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.48, 0.56, 32),
      new THREE.MeshBasicMaterial({
        color: hiphopPalette.trim,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    hiphopGlowRing.rotation.x = -Math.PI / 2;
    hiphopGlowRing.position.y = 0.044;
    hiphopGlowRing.visible = false;
    group.add(hiphopGlowRing);

    hiphopPillarShell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.56, 1.95, 24, 1, true),
      new THREE.MeshBasicMaterial({
        color: hiphopPalette.trim,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    hiphopPillarShell.position.y = 1.02;
    hiphopPillarShell.visible = false;
    group.add(hiphopPillarShell);
  }

  group.userData.rigId = opts.skinId;
  group.userData.hitbox = { radius: 0.42, height: 1.92, centerY: 0.96 };
  group.userData.sockets = { weaponMount, backblingMount, head, leftArm, rightArm };

  return finalizePants({
    group,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponMount,
    weaponCategory: 'ar',
    gliderMesh,
    kuramaGliderMount,
    backblingMount,
    hitMaterials: [jacketMat, vestMat, accentMat],
    shadowPlane,
    muzzlePoint,
    face,
    capePivot,
    hairTailPivot,
    orbitGroup,
    scarfL,
    scarfR,
    prevSpeed: 0,
    prevGrounded: true,
    landSquash: 0,
    capeAngle: 0,
    hairAngle: 0,
    defaultExpression,
    blinkSeed: Math.random() * 10,
    isSkeletonGod,
    pickaxeId: opts.pickaxeId,
    skinStyleVariant: isSkeletonGod ? (skelVariant as 'dark_legend' | 'purple_god' | 'shadow_mythic') : undefined,
    coreGem,
    auraGroup,
    auraRingA,
    auraRingB,
    auraMotes,
    emissiveMat,
    isOmegaVoid,
    voidVariant,
    voidCoreMesh,
    voidInnerCore,
    voidGimbalRingA,
    voidGimbalRingB,
    voidHalo,
    voidEyeMesh,
    voidWings,
    voidCapeRibbons,
    voidFloorGlyph,
    voidCosmicMotes,
    voidEmissiveMat: emissiveMat,
    isInfernusDragon,
    dragonVariant,
    dragonCoreMesh,
    dragonWingLeft,
    dragonWingRight,
    dragonTailSegments,
    dragonShoulderFlames,
    dragonSmokeMotes,
    dragonSparkMotes,
    dragonTransformRing,
    dragonLandingRing,
    dragonEmissiveMat: emissiveMat,
    isChronovex,
    chronoVariant,
    chronoCoreMesh,
    chronoHandHour,
    chronoHandMinute,
    chronoHalo,
    chronoCrystals,
    chronoMiniClocks,
    chronoLightParticles,
    chronoFloorDial,
    chronoLandingRing,
    chronoEmoteClock,
    chronoVictoryCrown,
    chronoEmissiveMat: emissiveMat,
    isNullX,
    nullxVariant,
    nullxCoreMesh,
    nullxCoreGyroA,
    nullxCoreGyroB,
    nullxCrownGroup,
    nullxWingLeft,
    nullxWingRight,
    nullxHoloScreen,
    nullxDataCubes,
    nullxCoatLeft,
    nullxCoatRight,
    nullxFloorPortal,
    nullxLandingPortal,
    nullxVictoryCrown,
    nullxPulseWave,
    nullxEmissiveMat: emissiveMat,
    nullxSecondaryMat,
    isBloodbyte,
    bloodbyteVariant,
    bbCoreMesh,
    bbCoreGyro,
    bbPulseWave,
    bbCrownGroup,
    bbWingLeft,
    bbWingRight,
    bbCapeStrips,
    bbWarConsole,
    bbSparks,
    bbFloorRing,
    bbLandingRing,
    bbVictoryCrest,
    bbEmissiveMat: emissiveMat,
    bbSecondaryMat,
    wrapId: opts.wrapId,
    isPhantomElite,
    phantomVariant,
    phantomChestEmblem,
    phantomBackCircle,
    phantomWristHud,
    phantomCoatLeft,
    phantomCoatRight,
    phantomCoatBack,
    phantomShadowMotes,
    phantomRoyalHalo,
    phantomGhostEmblem,
    phantomGlitchRing,
    phantomEmissiveMat: emissiveMat,
    phantomPhaseMaterials: isPhantomElite ? [jacketMat, vestMat, pantsMat, helmetMat, accentMat] : null,
    isPhantomHood,
    hoodCoatLeft,
    hoodCoatRight,
    hoodCoatBack,
    hoodCyberHolo,
    hoodCyberFingers,
    hoodCyberElbowRing,
    hoodCyberEmissiveMat,
    hoodEyeMat,
    isBanZero,
    banZeroVariant,
    banZeroCoreMesh,
    banZeroCoreRing,
    banZeroHaloRing,
    banZeroOrbitBanner,
    banZeroWristHolo,
    banZeroCoatLeft,
    banZeroCoatRight,
    banZeroCoatBack,
    banZeroDigitalParticles,
    banZeroGlitchRing,
    banZeroVictoryBurst,
    banZeroEyeMat,
    banZeroEmissiveMat: emissiveMat,
    banZeroSecondaryMat,
    banZeroGlitchMaterials: isBanZero ? [jacketMat, vestMat, pantsMat, helmetMat] : null,
    isFrostReaper,
    frostShardsGroup,
    frostCoreMesh,
    frostAuraRing,
    isSolarTitan,
    solarWingsGroup,
    solarWingLeft,
    solarWingRight,
    solarCrownGroup,
    solarCoreMesh,
    isYoskiro,
    isYoskiroQueen,
    yoskiroVariant,
    yoskiroCrownBaseY,
    yoskiroShardsBaseY,
    yoskiroCrownGroup,
    yoskiroHeartCore,
    yoskiroShardsGroup,
    yoskiroShoulderRings,
    yoskiroGroundRing,
    yoskiroHoloY,
    yoskiroVictoryGroup,
    yoskiroCapePivot,
    yoskiroAscendShell,
    yoskiroHeartMat,
    vaultAddonGroup,
    vaultCoreMesh,
    vaultAddonKind,
    isHipHop,
    hiphopVariant,
    hiphopPendantPivot,
    hiphopJacketLeft,
    hiphopJacketRight,
    hiphopJacketBack,
    hiphopHoodPivot,
    hiphopCapPivot: (group.userData.hiphopCapPivot as THREE.Group | undefined) ?? null,
    hiphopWaistChain,
    hiphopShadesGroup: (group.userData.hiphopShadesGroup as THREE.Group | undefined) ?? null,
    hiphopCrownHalo: (group.userData.hiphopCrownHalo as THREE.Group | undefined) ?? null,
    hiphopStrapL,
    hiphopStrapR,
    hiphopLobbyAura,
    hiphopKingYGroup,
    hiphopGlowRing,
    hiphopParticles,
    hiphopEmissiveMat: emissiveMat,
    hiphopPillarShell,
    hiphopBodyAccentMat,
  });
}

const MIX_LEG_BOOT_Y_SPLIT = -0.755;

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

function replaceLegRegion(
  targetLeg: THREE.Group,
  donorLeg: THREE.Group,
  region: 'pants' | 'shoes',
): void {
  const isInRegion = (obj: THREE.Object3D) => {
    const cy = getLegPartCenterY(obj);
    return region === 'shoes' ? cy <= MIX_LEG_BOOT_Y_SPLIT : cy > MIX_LEG_BOOT_Y_SPLIT;
  };
  for (const child of [...targetLeg.children]) {
    if (isInRegion(child)) {
      targetLeg.remove(child);
    }
  }
  for (const child of [...donorLeg.children]) {
    if (isInRegion(child)) {
      donorLeg.remove(child);
      targetLeg.add(child);
    }
  }
}

function createMixedHeroRig(
  opts: {
    skinId: string;
    pantsId?: string;
    pickaxeId?: string;
    backblingId?: string;
    gliderId?: string;
    wrapId?: string;
    showShadow?: boolean;
    isBot?: boolean;
    custom?: CharacterCustomization;
  },
  baseTopId: string,
  headId: string,
  pantsId: string,
  shoesId: string,
): HeroRig {
  const baseRig = createHeroRig({ ...opts, skinId: baseTopId, _skipMix: true });
  const donorCache = new Map<string, HeroRig>();
  const getDonor = (id: string): HeroRig => {
    const cached = donorCache.get(id);
    if (cached) return cached;
    // Only keep base custom fields that don't hijack donor's own style/silhouette
    const donorRig = createHeroRig({
      skinId: id,
      pickaxeId: opts.pickaxeId,
      backblingId: opts.backblingId,
      gliderId: opts.gliderId,
      wrapId: opts.wrapId,
      showShadow: false,
      isBot: opts.isBot,
      custom: opts.custom
        ? {
            hairStyle: opts.custom.hairStyle,
            hairColor: opts.custom.hairColor,
            maskStyle: opts.custom.maskStyle,
            gloveStyle: opts.custom.gloveStyle,
            bootStyle: opts.custom.bootStyle,
            accentOverride: opts.custom.accentOverride,
            expression: opts.custom.expression,
          }
        : undefined,
      _skipMix: true,
    });
    donorCache.set(id, donorRig);
    return donorRig;
  };

  if (headId !== baseTopId) {
    const donor = getDonor(headId);
    const oldHead = baseRig.head;
    const newHead = donor.head;
    newHead.position.copy(oldHead.position);
    newHead.parent?.remove(newHead);
    baseRig.body.remove(oldHead);
    baseRig.body.add(newHead);
    baseRig.head = newHead;
    baseRig.face = donor.face;
    baseRig.hairTailPivot = donor.hairTailPivot;
    baseRig.hiphopCapPivot = donor.hiphopCapPivot ?? null;
    baseRig.hiphopShadesGroup = donor.hiphopShadesGroup ?? null;
    baseRig.hiphopCrownHalo = donor.hiphopCrownHalo ?? null;
  }

  if (pantsId !== baseTopId) {
    const donor = getDonor(pantsId);
    replaceLegRegion(baseRig.leftLeg, donor.leftLeg, 'pants');
    replaceLegRegion(baseRig.rightLeg, donor.rightLeg, 'pants');
    const basePelvis = baseRig.body.children.find((c) => c.userData.isPelvis) as THREE.Mesh | undefined;
    const donorPelvis = donor.body.children.find((c) => c.userData.isPelvis) as THREE.Mesh | undefined;
    if (basePelvis && donorPelvis) {
      basePelvis.material = donorPelvis.material;
    }
  }

  if (shoesId !== baseTopId) {
    const donor = getDonor(shoesId);
    replaceLegRegion(baseRig.leftLeg, donor.leftLeg, 'shoes');
    replaceLegRegion(baseRig.rightLeg, donor.rightLeg, 'shoes');
  }

  return baseRig;
}

const _armDown = new THREE.Vector3(0, -1, 0);
const _armDir = new THREE.Vector3();
const _wpnForward = new THREE.Vector3();
const _wpnUp = new THREE.Vector3(0, 1, 0);
const _wpnAltUp = new THREE.Vector3(0, 0, -1);
const _wpnRight = new THREE.Vector3();
const _wpnOrthoUp = new THREE.Vector3();
const _wpnBasis = new THREE.Matrix4();
const _wpnBodyQuat = new THREE.Quaternion();
const _armInvQuat = new THREE.Quaternion();
const _handR = new THREE.Vector3();
const _handL = new THREE.Vector3();
const _shoulderR = new THREE.Vector3(0.285, 0.61, 0);
const _shoulderL = new THREE.Vector3(-0.285, 0.61, 0);

function isLongFirearm(category: WeaponCategory | 'melee'): boolean {
  return (
    category === 'ar' ||
    category === 'smg' ||
    category === 'shotgun' ||
    category === 'sniper' ||
    category === 'explosive' ||
    category === 'crossbow'
  );
}

function isAnyFirearm(category: WeaponCategory | 'melee'): boolean {
  return isLongFirearm(category) || category === 'pistol';
}

function applyWeaponGripOffset(root: THREE.Group, category: WeaponCategory | 'melee'): void {
  if (
    category === 'ar' ||
    category === 'smg' ||
    category === 'shotgun' ||
    category === 'sniper' ||
    category === 'explosive' ||
    category === 'pistol'
  ) {
    // Seat the pistol grip squarely inside the closed right palm instead of the receiver center
    root.position.set(0, 0.082, -0.022);
  } else if (category === 'crossbow') {
    root.position.set(0, 0.015, -0.05);
  } else if (category === 'melee') {
    root.position.set(0, 0, -0.02);
  } else {
    root.position.set(0, 0, 0.03);
  }
}

function orientWeaponInBodySpace(rig: HeroRig, forward: THREE.Vector3, rollAngle = 0): void {
  _wpnForward.copy(forward).normalize();
  const upRef = Math.abs(_wpnForward.dot(_wpnUp)) > 0.96 ? _wpnAltUp : _wpnUp;
  _wpnRight.crossVectors(upRef, _wpnForward).normalize();
  _wpnOrthoUp.crossVectors(_wpnForward, _wpnRight).normalize();
  if (Math.abs(rollAngle) > 0.0001) {
    const c = Math.cos(rollAngle);
    const s = Math.sin(rollAngle);
    const rx = _wpnRight.x;
    const ry = _wpnRight.y;
    const rz = _wpnRight.z;
    const ux = _wpnOrthoUp.x;
    const uy = _wpnOrthoUp.y;
    const uz = _wpnOrthoUp.z;
    _wpnRight.set(rx * c + ux * s, ry * c + uy * s, rz * c + uz * s);
    _wpnOrthoUp.set(ux * c - rx * s, uy * c - ry * s, uz * c - rz * s);
  }
  _wpnBasis.makeBasis(_wpnRight, _wpnOrthoUp, _wpnForward);
  _wpnBodyQuat.setFromRotationMatrix(_wpnBasis);
  _armInvQuat.copy(rig.rightArm.quaternion).invert();
  rig.weaponMount.quaternion.copy(_armInvQuat).multiply(_wpnBodyQuat);
}

function pointArmTowardBodyTarget(arm: THREE.Group, shoulder: THREE.Vector3, target: THREE.Vector3): void {
  _armDir.subVectors(target, shoulder);
  if (_armDir.lengthSq() < 0.0001) return;
  _armDir.normalize();
  arm.quaternion.setFromUnitVectors(_armDown, _armDir);
}

function stabilizeCarriedWeapon(rig: HeroRig, yaw = -0.18, pitch = 0.08, roll = 0): void {
  const cat = rig.weaponCategory ?? 'ar';
  if (!isAnyFirearm(cat)) {
    _wpnForward.set(0.16, 0.34, 0.92);
    orientWeaponInBodySpace(rig, _wpnForward, 0);
    return;
  }
  const cp = Math.cos(pitch);
  _wpnForward.set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp);
  orientWeaponInBodySpace(rig, _wpnForward, roll);
}

function applyLobbyWeaponCrossHold(rig: HeroRig, breath: number): void {
  const cat = rig.weaponCategory ?? 'ar';
  if (isLongFirearm(cat)) {
    // Two-handed AAA low-ready cross-hold: right palm grips pistol grip, left palm supports handguard/magwell
    _handR.set(0.135, 0.215 + breath * 0.012, 0.305);
    _handL.set(-0.105, 0.265 + breath * 0.012, 0.345);
    pointArmTowardBodyTarget(rig.rightArm, _shoulderR, _handR);
    pointArmTowardBodyTarget(rig.leftArm, _shoulderL, _handL);
    _wpnForward.subVectors(_handL, _handR);
    orientWeaponInBodySpace(rig, _wpnForward, 0);
  } else if (cat === 'pistol') {
    _handR.set(0.19, 0.26 + breath * 0.012, 0.36);
    pointArmTowardBodyTarget(rig.rightArm, _shoulderR, _handR);
    rig.leftArm.rotation.set(-0.28 + breath * 0.02, 0, -0.22);
    stabilizeCarriedWeapon(rig, -0.12, 0.08, 0);
  } else {
    rig.leftArm.rotation.set(-0.34 + breath * 0.025, 0, -0.24);
    rig.rightArm.rotation.set(-0.62 + breath * 0.025, 0, 0.14);
    _wpnForward.set(0.18, 0.38, 0.9);
    orientWeaponInBodySpace(rig, _wpnForward, 0);
  }
}

export function setHeroRigWeapon(
  rig: HeroRig,
  category: WeaponCategory | 'melee',
  wrapColor = '#252a32',
  accentColor = '#94a3b8',
): void {
  while (rig.weaponMount.children.length > 0) {
    rig.weaponMount.remove(rig.weaponMount.children[0]);
  }
  const next = buildDetailedWeaponMesh(category, wrapColor, accentColor, rig.pickaxeId, rig.wrapId);
  applyWeaponGripOffset(next.root, category);
  rig.weaponMount.add(next.root);
  rig.weaponCategory = category;
  rig.muzzlePoint = next.muzzle;
}

function applyFacialExpression(rig: HeroRig, expr: FacialExpression, time: number) {
  const f = rig.face;
  if (!f) return;

  // Natural automatic blinking every ~3.6 seconds
  const blinkCycle = (time + rig.blinkSeed) % 3.6;
  const blinkAmt = blinkCycle < 0.12 ? Math.sin((blinkCycle / 0.12) * Math.PI) : 0;
  f.leftLid.scale.y = 0.25 + blinkAmt * 1.4;
  f.rightLid.scale.y = 0.25 + blinkAmt * 1.4;
  f.leftLid.position.y = 0.194 - blinkAmt * 0.015;
  f.rightLid.position.y = 0.194 - blinkAmt * 0.015;

  // Subtle organic eye micro-darting
  const gazeX = Math.sin(time * 0.65 + rig.blinkSeed) * 0.004;
  f.leftPupil.position.x = -0.052 + gazeX;
  f.rightPupil.position.x = 0.052 + gazeX;

  switch (expr) {
    case 'happy':
      f.leftBrow.position.y = 0.214;
      f.rightBrow.position.y = 0.214;
      f.leftBrow.rotation.z = 0.1;
      f.rightBrow.rotation.z = -0.1;
      f.mouthUpper.position.y = 0.094;
      f.mouthLower.position.y = 0.074;
      f.teeth.visible = true;
      break;
    case 'angry':
      f.leftBrow.position.y = 0.2;
      f.rightBrow.position.y = 0.2;
      f.leftBrow.rotation.z = -0.24;
      f.rightBrow.rotation.z = 0.24;
      f.mouthUpper.position.y = 0.088;
      f.mouthLower.position.y = 0.078;
      f.teeth.visible = true;
      break;
    case 'surprised':
      f.leftBrow.position.y = 0.222;
      f.rightBrow.position.y = 0.222;
      f.leftBrow.rotation.z = 0;
      f.rightBrow.rotation.z = 0;
      f.mouthUpper.position.y = 0.096;
      f.mouthLower.position.y = 0.068;
      f.teeth.visible = false;
      break;
    case 'focused':
      f.leftBrow.position.y = 0.203;
      f.rightBrow.position.y = 0.203;
      f.leftBrow.rotation.z = -0.1;
      f.rightBrow.rotation.z = 0.1;
      f.mouthUpper.position.y = 0.089;
      f.mouthLower.position.y = 0.08;
      f.teeth.visible = false;
      break;
    case 'sad':
      f.leftBrow.position.y = 0.21;
      f.rightBrow.position.y = 0.21;
      f.leftBrow.rotation.z = 0.22;
      f.rightBrow.rotation.z = -0.22;
      f.mouthUpper.position.y = 0.082;
      f.mouthLower.position.y = 0.075;
      f.teeth.visible = false;
      break;
    default:
      f.leftBrow.position.y = 0.208;
      f.rightBrow.position.y = 0.208;
      f.leftBrow.rotation.z = 0.05;
      f.rightBrow.rotation.z = -0.05;
      f.mouthUpper.position.y = 0.09;
      f.mouthLower.position.y = 0.08;
      f.teeth.visible = false;
      break;
  }
}

export function animateHeroRig(
  rig: HeroRig,
  time: number,
  state: {
    speed: number;
    grounded: boolean;
    gliding?: boolean;
    emote?: string | null;
    aimPitch?: number;
    lobbyIdle?: boolean;
    stance?: CharacterStance;
    recoilKick?: number;
    expression?: FacialExpression;
    studioAnim?: StudioAnimMode;
    lobbyEntranceAge?: number;
    inMatch?: boolean;
    aiming?: boolean;
  },
) {
  if (rig.isNaruto) {
    animateNarutoRig(rig, time, state);
    return;
  }
  if (rig.kuramaGliderMount) {
    rig.gliderMesh.visible = Boolean(state.gliding) || rig.kuramaGliderMount.kuramaAvatarScale > 0.025;
    rig.shadowPlane.visible = !state.gliding;
    updateKuramaAvatar(rig.kuramaGliderMount, time, {
      showGuardian: false,
      gliding: Boolean(state.gliding),
      inMatchCombat: false,
      forceMountOnly: true,
    });
  }
  if (rig.isItachi) {
    animateItachiRig(rig, time, state);
    if (rig.kuramaGliderMount) {
      rig.gliderMesh.visible = Boolean(state.gliding) || rig.kuramaGliderMount.kuramaAvatarScale > 0.025;
    }
    return;
  }
  if (rig.isWhite444) {
    animateWhite444Rig(rig, time, state);
    if (rig.kuramaGliderMount) {
      rig.gliderMesh.visible = Boolean(state.gliding) || rig.kuramaGliderMount.kuramaAvatarScale > 0.025;
    }
    return;
  }
  if (rig.isCosmicBunny) {
    animateCosmicBunnyRig(rig, time, state);
    if (rig.kuramaGliderMount) {
      rig.gliderMesh.visible = Boolean(state.gliding) || rig.kuramaGliderMount.kuramaAvatarScale > 0.025;
    }
    return;
  }
  if (rig.isCrimsonEclipse) {
    animateCrimsonEclipseRig(rig, time, state);
    if (rig.kuramaGliderMount) {
      rig.gliderMesh.visible = Boolean(state.gliding) || rig.kuramaGliderMount.kuramaAvatarScale > 0.025;
    }
    return;
  }
  if (rig.isSahrawi) {
    animateSahrawiRig(rig, time, state);
    if (rig.kuramaGliderMount) {
      rig.gliderMesh.visible = Boolean(state.gliding) || rig.kuramaGliderMount.kuramaAvatarScale > 0.025;
    }
    return;
  }
  if (rig.trioSkinKind) {
    animateTrioSkinRig(rig, time, state);
    if (rig.kuramaGliderMount) {
      rig.gliderMesh.visible = Boolean(state.gliding) || rig.kuramaGliderMount.kuramaAvatarScale > 0.025;
    }
    return;
  }
  if (rig.isMotawwer) {
    animateMotawwerRig(rig, time, state);
    if (rig.kuramaGliderMount) {
      rig.gliderMesh.visible = Boolean(state.gliding) || rig.kuramaGliderMount.kuramaAvatarScale > 0.025;
    }
    return;
  }
  if (rig.isCriminal) {
    animateCriminalRig(rig, time, state);
    if (rig.kuramaGliderMount) {
      rig.gliderMesh.visible = Boolean(state.gliding) || rig.kuramaGliderMount.kuramaAvatarScale > 0.025;
    }
    return;
  }
  if (!rig.kuramaGliderMount) {
    rig.gliderMesh.visible = Boolean(state.gliding);
  }
  rig.weaponMount.quaternion.identity();
  const stance = state.stance ?? 'stand';
  const recoil = state.recoilKick ?? 0;

  // Detect landing impact for realistic knee/body squash
  if (state.grounded && !rig.prevGrounded) {
    rig.landSquash = 0.16;
  }
  rig.prevGrounded = state.grounded;
  rig.landSquash *= 0.86;

  // Secondary Cloth, Hair, Scarf & Halo Physics driven by wind + velocity
  const effectiveSpeed =
    state.studioAnim === 'sprint' || state.studioAnim === 'glitch_run' || state.studioAnim === 'legend_run'
      ? 16
      : state.studioAnim === 'run'
        ? 10.5
        : state.studioAnim === 'walk' || state.studioAnim === 'hacker_walk' || state.studioAnim === 'street_walk'
          ? 6
          : state.speed;
  const inSwim = state.stance === 'swim';
  const windGust = inSwim
    ? Math.sin(time * 3.8) * 0.18 + Math.cos(time * 2.1) * 0.09
    : Math.sin(time * 2.4) * 0.08 + Math.sin(time * 5.1) * 0.03;
  const targetCape = inSwim
    ? Math.min(1.28, 0.72 + effectiveSpeed * 0.05) + windGust
    : Math.min(1.05, 0.08 + effectiveSpeed * 0.048 + (!state.grounded ? 0.35 : 0)) + windGust;
  rig.capeAngle = THREE.MathUtils.lerp(rig.capeAngle, targetCape, inSwim ? 0.08 : 0.12);
  rig.hairAngle = THREE.MathUtils.lerp(rig.hairAngle, targetCape * (inSwim ? 0.88 : 0.72), inSwim ? 0.09 : 0.14);

  if (rig.capePivot) {
    rig.capePivot.rotation.x = rig.capeAngle;
    rig.capePivot.rotation.z = Math.sin(time * (inSwim ? 4.4 : 3.1)) * ((inSwim ? 0.16 : 0.04) + effectiveSpeed * 0.01);
  }
  if (rig.hairTailPivot) {
    rig.hairTailPivot.rotation.x = rig.hairAngle;
    rig.hairTailPivot.rotation.z = Math.sin(time * (inSwim ? 5.2 : 4.2)) * (inSwim ? 0.14 : 0.05);
  }
  if (rig.scarfL && rig.scarfR) {
    rig.scarfL.rotation.x = rig.capeAngle * 0.9 + Math.sin(time * (inSwim ? 6.0 : 5.0)) * (inSwim ? 0.16 : 0.08);
    rig.scarfR.rotation.x = rig.capeAngle * 0.8 + Math.cos(time * (inSwim ? 5.4 : 4.6)) * (inSwim ? 0.16 : 0.08);
  }
  if (rig.orbitGroup) {
    rig.orbitGroup.rotation.z = time * 0.95;
    rig.orbitGroup.position.y = 0.56 + Math.sin(time * 2.2) * 0.03;
  }
  if (rig.vaultCoreMesh) {
    const pulse = 1 + Math.sin(time * 3.1) * 0.1;
    rig.vaultCoreMesh.scale.setScalar(pulse);
    rig.vaultCoreMesh.rotation.y = time * 1.4;
  }
  if (rig.vaultAddonGroup) {
    if (rig.vaultAddonKind === 'halo_rings' || rig.vaultAddonKind === 'floating_orbs') {
      rig.vaultAddonGroup.rotation.z = time * 0.42;
      rig.vaultAddonGroup.position.y = (rig.vaultAddonKind === 'halo_rings' ? 0.86 : 0.68) + Math.sin(time * 1.9) * 0.03;
    } else if (rig.vaultAddonKind === 'wings_blade' || rig.vaultAddonKind === 'crystal_fan') {
      rig.vaultAddonGroup.position.y = 0.62 + Math.sin(time * 2.1) * 0.025;
      rig.vaultAddonGroup.rotation.x = Math.sin(time * 1.6) * 0.06;
    }
  }

  // Exclusive YOS HIP HOP LEGEND — Cuban Chain Swing, Jacket Tails, Dangling Straps, Style Particles & King Y Hologram
  if (rig.isHipHop) {
    const mode = state.studioAnim;
    const isVictory = mode === 'victory' || mode === 'king_victory';
    const isKingPose = state.emote === 'emote_the_king_pose' || isVictory;
    const isYosDance = mode === 'yos_dance' || state.emote === 'emote_yos_legend_dance';
    const isTransform = mode === 'god_mode_transform';
    const isShowcase = mode === 'five_style_showcase';
    const isLand = mode === 'clean_landing' || rig.landSquash > 0.025;
    const entranceBurst =
      state.lobbyEntranceAge !== undefined && state.lobbyEntranceAge < 1.25
        ? Math.sin((state.lobbyEntranceAge / 1.25) * Math.PI)
        : 0;

    if (rig.hiphopPendantPivot) {
      const chainSwing =
        Math.min(0.45, effectiveSpeed * 0.024 + (!state.grounded ? 0.22 : 0)) +
        Math.sin(time * (isYosDance ? 9.5 : 4.2)) * (isYosDance ? 0.14 : 0.04);
      rig.hiphopPendantPivot.rotation.x = -Math.abs(chainSwing * 0.65);
      rig.hiphopPendantPivot.rotation.z = Math.sin(time * 3.4) * (0.06 + Math.min(0.18, effectiveSpeed * 0.015));
    }
    if (rig.hiphopWaistChain) {
      const ws = Math.min(0.42, effectiveSpeed * 0.02 + (!state.grounded ? 0.18 : 0));
      rig.hiphopWaistChain.rotation.x = ws + Math.sin(time * (isYosDance ? 8.2 : 3.8)) * (isYosDance ? 0.14 : 0.05);
      rig.hiphopWaistChain.rotation.z = -0.04 - Math.cos(time * 3.2) * (isYosDance ? 0.09 : 0.03);
    }
    if (rig.hiphopHoodPivot) {
      rig.hiphopHoodPivot.rotation.x =
        0.04 + Math.min(0.24, effectiveSpeed * 0.015) + Math.sin(time * (isYosDance ? 7.2 : 2.8)) * 0.04;
    }
    if (rig.hiphopCapPivot) {
      rig.hiphopCapPivot.rotation.x =
        (isKingPose ? 0.09 : 0.015) + Math.sin(time * (isYosDance ? 7.2 : 3.6)) * (isYosDance ? 0.055 : 0.022);
      rig.hiphopCapPivot.rotation.z = Math.sin(time * 1.8) * 0.028;
    }
    if (rig.hiphopCrownHalo) {
      rig.hiphopCrownHalo.rotation.y = time * (isTransform || isVictory ? 1.9 : 0.65);
      rig.hiphopCrownHalo.position.y = 0.455 + Math.sin(time * 3.4) * 0.018;
      rig.hiphopCrownHalo.scale.setScalar(isTransform || isVictory ? 1.2 : 1.0);
    }
    if (rig.hiphopJacketLeft && rig.hiphopJacketRight && rig.hiphopJacketBack) {
      const flap = Math.min(0.75, 0.06 + effectiveSpeed * 0.036 + (!state.grounded ? 0.3 : 0) + (isTransform ? 0.28 : 0));
      rig.hiphopJacketBack.rotation.x = flap + Math.sin(time * 2.8) * 0.05;
      rig.hiphopJacketLeft.rotation.x = flap * 0.72 + Math.cos(time * 3.1) * 0.045;
      rig.hiphopJacketRight.rotation.x = flap * 0.72 + Math.sin(time * 3.1) * 0.045;
      rig.hiphopJacketLeft.rotation.z = -0.06 - Math.sin(time * 2.4) * 0.03;
      rig.hiphopJacketRight.rotation.z = 0.06 + Math.cos(time * 2.4) * 0.03;
    }
    if (rig.hiphopStrapL && rig.hiphopStrapR) {
      const strapSway = Math.min(0.65, 0.05 + effectiveSpeed * 0.032 + (!state.grounded ? 0.24 : 0));
      rig.hiphopStrapL.rotation.x = strapSway + Math.sin(time * 4.5) * 0.08;
      rig.hiphopStrapR.rotation.x = strapSway + Math.cos(time * 4.3) * 0.08;
      rig.hiphopStrapL.rotation.z = -0.1 - Math.sin(time * 3.2) * 0.04;
      rig.hiphopStrapR.rotation.z = 0.1 + Math.cos(time * 3.2) * 0.04;
    }
    if (rig.hiphopLobbyAura) {
      rig.hiphopLobbyAura.rotation.y = time * (isTransform || isVictory ? 1.8 : 0.65);
      const auraS = (isTransform ? 1.24 : isVictory ? 1.18 : 1.0) + Math.sin(time * 3.6) * 0.045 + entranceBurst * 0.18;
      rig.hiphopLobbyAura.scale.setScalar(auraS);
    }
    if (rig.hiphopParticles) {
      const spd = isTransform ? 2.1 : isVictory || isYosDance ? 1.65 : 1.0;
      for (let i = 0; i < rig.hiphopParticles.length; i++) {
        const p = rig.hiphopParticles[i];
        const cyc = (time * 0.36 * spd + i * 0.1) % 1;
        const ang = i * 0.6283 + time * 1.1 * spd;
        const rad = 0.48 + Math.sin(cyc * Math.PI) * (isTransform ? 0.26 : 0.14);
        p.position.set(Math.cos(ang) * rad, -0.3 + cyc * 1.4, Math.sin(ang) * rad);
        p.rotation.y = time * 2.2 + i;
        p.rotation.x = time * 1.7 - i;
        p.scale.setScalar(Math.max(0.38, Math.sin(cyc * Math.PI) * (isTransform ? 1.28 : 1.0)));
      }
    }
    if (rig.hiphopKingYGroup) {
      const showKing = isKingPose || isShowcase;
      rig.hiphopKingYGroup.visible = showKing;
      if (showKing) {
        rig.hiphopKingYGroup.rotation.y = Math.sin(time * 1.3) * 0.16;
        rig.hiphopKingYGroup.scale.setScalar(1.0 + Math.sin(time * 4.2) * 0.08);
      }
    }
    if (rig.hiphopGlowRing) {
      const showRing = isLand || isTransform || entranceBurst > 0.15;
      rig.hiphopGlowRing.visible = showRing;
      if (showRing) {
        const rs = isLand ? 1 + (0.16 - rig.landSquash) * 5.2 : 1 + ((time * 1.9) % 1) * 0.95;
        rig.hiphopGlowRing.scale.setScalar(Math.min(2.2, rs));
      }
    }
    if (rig.hiphopPillarShell) {
      rig.hiphopPillarShell.visible = isTransform || entranceBurst > 0.25;
      if (rig.hiphopPillarShell.visible) {
        rig.hiphopPillarShell.rotation.y = time * 2.4;
        const sm = rig.hiphopPillarShell.material as THREE.MeshBasicMaterial;
        sm.opacity = 0.2 + Math.abs(Math.sin(time * 5.2)) * 0.28;
      }
    }
    if (rig.hiphopBodyAccentMat) {
      rig.hiphopBodyAccentMat.emissiveIntensity =
        isTransform || isVictory ? 2.1 : isYosDance ? 1.65 : 1.15;
    }
  }

  const isSuperMode =
    state.studioAnim === 'super_ascend' ||
    state.studioAnim === 'super_slash' ||
    state.studioAnim === 'super_meteor' ||
    state.studioAnim === 'super_glitch' ||
    state.studioAnim === 'super_throne' ||
    state.studioAnim === 'super_nova';

  // Exclusive PHANTOM HOODED WARRIOR — Cloth Physics Trench Coat + Cybernetic Arm Servo & Fingers + Holo Inspection
  if (rig.isPhantomHood) {
    const isVictory = state.studioAnim === 'victory';
    const isHoloEmote = state.emote === 'emote_cyber_arm_holo';
    const isInspect = state.studioAnim === 'reload' || state.studioAnim === 'switch';
    const isHoodIdle = Boolean(state.lobbyIdle && !state.studioAnim) || state.studioAnim === 'idle';
    const holoWindow = isHoodIdle && Math.sin(time * 0.55) > 0.52;
    const isLand = state.studioAnim === 'land' || rig.landSquash > 0.03;

    if (rig.hoodCoatLeft && rig.hoodCoatRight && rig.hoodCoatBack) {
      const coatSway = Math.min(0.64, 0.06 + effectiveSpeed * 0.034 + (!state.grounded ? 0.28 : 0) + (isLand ? 0.14 : 0));
      rig.hoodCoatBack.rotation.x = coatSway + Math.sin(time * 2.3) * 0.04;
      rig.hoodCoatLeft.rotation.x = coatSway * 0.72 + Math.cos(time * 2.5) * 0.035;
      rig.hoodCoatRight.rotation.x = coatSway * 0.72 + Math.sin(time * 2.4) * 0.035;
      const sideFlare = Math.min(0.24, 0.05 + effectiveSpeed * 0.012);
      rig.hoodCoatLeft.rotation.z = -sideFlare - Math.sin(time * 2.1) * 0.025;
      rig.hoodCoatRight.rotation.z = sideFlare + Math.cos(time * 2.1) * 0.025;
    }
    if (rig.hoodCyberElbowRing) {
      rig.hoodCyberElbowRing.rotation.z = time * (isHoloEmote ? 2.4 : 0.85);
    }
    if (rig.hoodCyberFingers) {
      for (let f = 0; f < rig.hoodCyberFingers.length; f++) {
        const finger = rig.hoodCyberFingers[f];
        finger.rotation.x = (isHoloEmote ? 0.42 : 0.24) + Math.sin(time * 2.6 + f * 0.55) * 0.08;
      }
    }
    if (rig.hoodCyberHolo) {
      const showHolo = isHoloEmote || isInspect || holoWindow;
      rig.hoodCyberHolo.visible = showHolo;
      if (showHolo) {
        rig.hoodCyberHolo.position.y = -0.39 + Math.sin(time * 3.2) * 0.008;
      }
    }
    if (rig.hoodCyberEmissiveMat) {
      rig.hoodCyberEmissiveMat.emissiveIntensity =
        (isHoloEmote || isVictory ? 2.15 : 1.55) + Math.sin(time * 3.1) * 0.25;
    }
  }

  // Exclusive OMEGA VOID — THE LAST DIMENSION reactive cosmic VFX
  if (rig.isOmegaVoid) {
    const isVictory = state.studioAnim === 'victory';
    const isCollapseEmote = state.emote === 'emote_universe_collapse';
    const surge = isVictory || isCollapseEmote ? 2.6 : effectiveSpeed > 12 ? 1.75 : 1.0;

    if (rig.voidCoreMesh) {
      rig.voidCoreMesh.rotation.y = time * 1.45 * surge;
      rig.voidCoreMesh.rotation.x = time * 0.9 * surge;
      const coreScale = isCollapseEmote
        ? 1.15 + Math.sin(time * 9.0) * 0.35
        : isVictory
          ? 1.18 + Math.sin(time * 5.0) * 0.14
          : 1.0 + Math.sin(time * 3.0) * 0.08;
      rig.voidCoreMesh.scale.setScalar(coreScale);
    }
    if (rig.voidInnerCore) {
      const innerPulse = 0.92 + Math.sin(time * 4.5 * surge) * 0.18;
      rig.voidInnerCore.scale.setScalar(innerPulse);
    }
    if (rig.voidGimbalRingA) {
      rig.voidGimbalRingA.rotation.x = time * 1.3 * surge;
      rig.voidGimbalRingA.rotation.y = time * 0.85 * surge;
    }
    if (rig.voidGimbalRingB) {
      rig.voidGimbalRingB.rotation.y = -time * 1.6 * surge;
      rig.voidGimbalRingB.rotation.z = time * 1.1 * surge;
    }
    if (rig.voidHalo) {
      rig.voidHalo.rotation.z = time * 0.75 * surge;
      rig.voidHalo.position.y = 0.24 + Math.sin(time * 2.1) * 0.018;
    }
    if (rig.voidEmissiveMat) {
      rig.voidEmissiveMat.emissiveIntensity =
        (isVictory || isCollapseEmote ? 2.2 : 1.45) + Math.sin(time * 3.6 * surge) * 0.25;
    }
    if (rig.voidFloorGlyph) {
      const showGlyph = Boolean(isVictory || isCollapseEmote || state.lobbyIdle);
      rig.voidFloorGlyph.visible = showGlyph;
      if (showGlyph) {
        rig.voidFloorGlyph.rotation.z = time * (isCollapseEmote ? 2.4 : 0.75);
        const glyphScale = isCollapseEmote ? 1.35 + Math.sin(time * 6) * 0.15 : isVictory ? 1.2 : 0.95;
        rig.voidFloorGlyph.scale.setScalar(glyphScale);
      }
    }
    if (rig.voidWings) {
      const flutter = Math.sin(time * (effectiveSpeed > 6 ? 7.0 : 2.8)) * (effectiveSpeed > 6 ? 0.09 : 0.04);
      rig.voidWings.rotation.x = (!state.grounded ? 0.24 : 0.06) + flutter;
      const spread = isVictory || isCollapseEmote ? 1.14 : !state.grounded ? 1.08 : 1.0;
      rig.voidWings.scale.set(spread, 1.0, 1.0);
    }
    if (rig.voidCapeRibbons) {
      for (let i = 0; i < rig.voidCapeRibbons.length; i++) {
        const ribbon = rig.voidCapeRibbons[i];
        ribbon.rotation.y = Math.sin(time * 2.7 + i * 1.1) * 0.07;
      }
    }
    if (rig.voidCosmicMotes) {
      const orbitR = isCollapseEmote ? 0.42 + Math.sin(time * 5.0) * 0.12 : isVictory ? 0.62 : 0.52;
      for (let i = 0; i < rig.voidCosmicMotes.length; i++) {
        const mote = rig.voidCosmicMotes[i];
        const phase = i * 0.5235987 + time * 1.1 * surge;
        const yOff = 0.28 + Math.sin(time * 1.7 + i * 0.8) * 0.42;
        mote.position.set(Math.cos(phase) * orbitR, yOff, Math.sin(phase) * orbitR * 0.85);
        mote.rotation.x = time * 1.8 + i;
        mote.rotation.y = time * 2.2 + i * 0.4;
      }
    }
  }

  // Exclusive INFERNUS — THE ETERNAL DRAGON KING reactive VFX, wings & tail kinematics
  if (rig.isInfernusDragon) {
    const isVictory = state.studioAnim === 'victory';
    const isRoar = state.emote === 'emote_dragon_roar';
    const isTransform = state.emote === 'emote_flame_transform';
    const isLanding = rig.landSquash > 0.025;
    const isJumpHover = state.studioAnim === 'jump' || !state.grounded;
    const surge = isVictory || isRoar || isTransform ? 2.4 : effectiveSpeed > 11 ? 1.7 : 1.0;

    if (rig.dragonCoreMesh) {
      rig.dragonCoreMesh.rotation.y = time * 1.15 * surge;
      rig.dragonCoreMesh.rotation.x = time * 0.7 * surge;
      const pulse = 1.0 + Math.sin(time * 4.4 * surge) * (isVictory || isRoar || isTransform ? 0.22 : 0.1);
      rig.dragonCoreMesh.scale.setScalar(pulse);
    }
    if (rig.dragonEmissiveMat) {
      rig.dragonEmissiveMat.emissiveIntensity =
        (isVictory || isRoar || isTransform || isLanding ? 2.25 : effectiveSpeed > 8 ? 1.75 : 1.48) +
        Math.sin(time * 4.2 * surge) * 0.28;
    }
    if (rig.dragonShoulderFlames) {
      for (let i = 0; i < rig.dragonShoulderFlames.length; i++) {
        const wisp = rig.dragonShoulderFlames[i];
        const flicker = Math.sin(time * 9.5 * surge + i * 1.7) * 0.5 + 0.5;
        wisp.scale.set(0.85 + flicker * 0.28, 0.75 + flicker * 0.65 * Math.min(1.6, surge), 0.85 + flicker * 0.28);
        wisp.rotation.z = Math.sin(time * 6.8 + i) * 0.18;
        wisp.rotation.x = Math.cos(time * 5.9 + i * 1.3) * 0.14;
      }
    }
    if (rig.dragonSmokeMotes) {
      const showSmoke = effectiveSpeed < 6.5 || isRoar || isTransform;
      for (let i = 0; i < rig.dragonSmokeMotes.length; i++) {
        const smoke = rig.dragonSmokeMotes[i];
        smoke.visible = showSmoke;
        if (showSmoke) {
          const cycle = (time * 0.42 + i * 0.17) % 1;
          const ang = i * 1.05 + time * 0.8;
          smoke.position.set(
            Math.cos(ang) * (0.24 + cycle * 0.16),
            0.35 + cycle * 0.72,
            -0.12 + Math.sin(ang) * 0.14,
          );
          const s = (1 - Math.abs(cycle - 0.5) * 1.6) * 1.25;
          smoke.scale.setScalar(Math.max(0.2, s));
          smoke.rotation.y = time * 1.4 + i;
        }
      }
    }
    if (rig.dragonSparkMotes) {
      const showSparks = effectiveSpeed > 6.5 || isJumpHover || isLanding || isVictory || isRoar || isTransform;
      for (let i = 0; i < rig.dragonSparkMotes.length; i++) {
        const spark = rig.dragonSparkMotes[i];
        spark.visible = showSparks;
        if (showSparks) {
          const cycle = (time * 1.45 * surge + i * 0.125) % 1;
          const spreadAng = i * 0.785 + time * 2.1;
          spark.position.set(
            Math.cos(spreadAng) * (0.28 + cycle * 0.28),
            0.15 + cycle * 0.95,
            (effectiveSpeed > 6.5 ? -0.32 - cycle * 0.35 : Math.sin(spreadAng) * 0.25),
          );
          spark.scale.setScalar(Math.max(0.25, 1.15 - cycle * 0.8));
          spark.rotation.x = time * 4 + i;
          spark.rotation.y = time * 3.2 - i;
        }
      }
    }
    if (rig.dragonLandingRing) {
      const jumpPhase = state.studioAnim === 'jump' ? Math.abs(Math.sin(time * 3.6)) : 1;
      const showLanding = isLanding || (state.studioAnim === 'jump' && jumpPhase < 0.22);
      rig.dragonLandingRing.visible = showLanding;
      if (showLanding) {
        const prog = isLanding ? 1 - Math.min(1, rig.landSquash / 0.16) : 1 - jumpPhase / 0.22;
        const ringScale = 0.75 + prog * 1.35;
        rig.dragonLandingRing.scale.setScalar(ringScale);
        rig.dragonLandingRing.rotation.z = time * 2.6;
      }
    }
    if (rig.dragonTransformRing) {
      const showTransform = isTransform || isRoar || isVictory;
      rig.dragonTransformRing.visible = showTransform;
      if (showTransform) {
        const rise = (time * (isTransform ? 1.5 : 0.9)) % 1.45;
        rig.dragonTransformRing.position.y = 0.12 + rise;
        rig.dragonTransformRing.rotation.z = time * 3.8;
        const rScale = isTransform ? 1.05 + Math.sin(time * 8.0) * 0.25 : 1.0 + Math.sin(time * 4.0) * 0.12;
        rig.dragonTransformRing.scale.setScalar(rScale);
      }
    }
    if (rig.dragonTailSegments) {
      const tailSpeed = isRoar || isVictory || isTransform ? 4.4 : effectiveSpeed > 8 ? 6.2 : 2.3;
      const tailAmp = isRoar || isVictory ? 0.18 : effectiveSpeed > 8 ? 0.16 : 0.085;
      for (let i = 0; i < rig.dragonTailSegments.length; i++) {
        const seg = rig.dragonTailSegments[i];
        seg.rotation.y = Math.sin(time * tailSpeed - i * 0.68) * tailAmp;
        seg.rotation.x = (isRoar || isVictory ? 0.12 : 0.04) + Math.cos(time * 2.2 - i * 0.52) * 0.05;
      }
    }
    if (rig.dragonWingLeft && rig.dragonWingRight) {
      const targetSpread =
        isVictory || isRoar || isTransform || isJumpHover || isLanding
          ? 1.0
          : effectiveSpeed > 13
            ? 0.42
            : 0.06;
      const flapSpeed = isVictory || isRoar ? 4.6 : isJumpHover ? 7.2 : 2.4;
      const flap = Math.sin(time * flapSpeed) * (0.04 + targetSpread * 0.15);
      const targetFoldY = THREE.MathUtils.lerp(1.04, 0.2, targetSpread) - flap * 0.45;
      const currentY = rig.dragonWingRight.rotation.y || 1.0;
      const nextY = THREE.MathUtils.lerp(currentY, targetFoldY, 0.18);
      rig.dragonWingRight.rotation.y = nextY;
      rig.dragonWingLeft.rotation.y = -nextY;

      const wingLift = THREE.MathUtils.lerp(-0.22, 0.14, targetSpread) + flap * 0.55;
      rig.dragonWingRight.rotation.z = wingLift;
      rig.dragonWingLeft.rotation.z = -wingLift;

      const wingScale = THREE.MathUtils.lerp(0.64, 1.12, targetSpread);
      const nextScale = THREE.MathUtils.lerp(rig.dragonWingRight.scale.x || 0.68, wingScale, 0.18);
      rig.dragonWingRight.scale.setScalar(nextScale);
      rig.dragonWingLeft.scale.setScalar(nextScale);
    }
  }

  // Bespoke FROST REAPER animations (orbiting shards, breathing frost core, ice aura)
  if (rig.isFrostReaper) {
    if (rig.frostShardsGroup) {
      rig.frostShardsGroup.rotation.y = time * 1.15;
      rig.frostShardsGroup.position.y = 1.05 + Math.sin(time * 2.2) * 0.06;
    }
    if (rig.frostCoreMesh) {
      rig.frostCoreMesh.rotation.y = time * 1.8;
      rig.frostCoreMesh.scale.setScalar(1 + Math.sin(time * 3.5) * 0.14);
    }
    if (rig.frostAuraRing) {
      rig.frostAuraRing.rotation.z = -time * 0.9;
      rig.frostAuraRing.scale.setScalar(1 + Math.sin(time * 2.5) * 0.07);
    }
  }

  // Bespoke SOLAR TITAN animations (pulsing solar core, spinning light crown, breathing golden wings)
  if (rig.isSolarTitan) {
    const isVictory = state.studioAnim === 'victory';
    if (rig.solarCrownGroup) {
      rig.solarCrownGroup.rotation.y = time * (isVictory ? 2.4 : 0.9);
      rig.solarCrownGroup.position.y = 0.34 + Math.sin(time * 2.6) * 0.03;
    }
    if (rig.solarCoreMesh) {
      rig.solarCoreMesh.rotation.y = time * 1.6;
      rig.solarCoreMesh.rotation.x = time * 0.8;
      rig.solarCoreMesh.scale.setScalar(1 + Math.sin(time * 4.2) * (isVictory ? 0.22 : 0.12));
    }
    if (rig.solarWingLeft && rig.solarWingRight) {
      const flap = Math.sin(time * (isVictory ? 4.2 : 2.1)) * (isVictory ? 0.22 : 0.08) + (isVictory ? 0.25 : 0.04);
      rig.solarWingLeft.rotation.y = -flap;
      rig.solarWingRight.rotation.y = flap;
    }
  }

  // Bespoke YOSKIRO — THE FORBIDDEN KING exclusive animations
  if (rig.isYoskiro) {
    const mode = state.studioAnim;
    const isVictory = mode === 'victory' || mode === 'forbidden_victory';
    const isCommand = mode === 'kings_command';
    const isAscend = mode === 'yoskiro_ascension' || state.emote === 'emote_yoskiro_ascension';
    const isRoyalWalk = mode === 'royal_walk' || mode === 'walk';
    const isDivineRun = mode === 'divine_run' || mode === 'run';
    const isGodJump = mode === 'god_jump' || mode === 'jump';
    const isEternalLand = mode === 'eternal_landing' || mode === 'land';

    if (rig.yoskiroCrownGroup) {
      const crownBaseY = rig.yoskiroCrownBaseY ?? 0.42;
      rig.yoskiroCrownGroup.rotation.y = time * (isAscend ? 3.2 : isVictory ? 2.0 : 0.75);
      rig.yoskiroCrownGroup.position.y = crownBaseY + Math.sin(time * 2.2) * 0.032 + (isAscend ? 0.14 : 0);
    }
    if (rig.yoskiroHeartCore) {
      rig.yoskiroHeartCore.rotation.y = time * (isAscend ? 3.5 : 1.3);
      const pulse = 1 + Math.sin(time * (isAscend ? 6.5 : 3.2)) * (isVictory || isAscend ? 0.24 : 0.1);
      rig.yoskiroHeartCore.scale.set(0.95 * pulse, 1.25 * pulse, 0.72 * pulse);
    }
    if (rig.yoskiroShardsGroup) {
      const shardsBaseY = rig.yoskiroShardsBaseY ?? 1.28;
      rig.yoskiroShardsGroup.rotation.z = Math.sin(time * 0.9) * 0.08 + (isAscend ? time * 1.4 : 0);
      rig.yoskiroShardsGroup.position.y = shardsBaseY + Math.sin(time * 2.0) * 0.055;
      rig.yoskiroShardsGroup.scale.setScalar(isAscend ? 1.28 : isVictory ? 1.15 : 1.0);
    }
    if (rig.yoskiroShoulderRings) {
      rig.yoskiroShoulderRings.forEach((ringMesh, idx) => {
        ringMesh.rotation.z = time * (idx === 0 ? 1.4 : -1.4);
      });
    }
    if (rig.yoskiroCapePivot) {
      const capeLift = isDivineRun ? 0.56 : isRoyalWalk ? 0.28 : isGodJump ? 0.65 : isAscend ? 0.42 : 0.12;
      rig.yoskiroCapePivot.rotation.x = capeLift + Math.sin(time * 2.4) * 0.055;
    }
    if (rig.yoskiroGroundRing) {
      rig.yoskiroGroundRing.rotation.z = time * (isGodJump || isEternalLand ? 3.2 : 0.6);
      const gScale = isEternalLand
        ? 1.55 + Math.sin(time * 9) * 0.18
        : isGodJump
          ? 1.35
          : isVictory
            ? 1.45
            : 1 + Math.sin(time * 2.1) * 0.06;
      rig.yoskiroGroundRing.scale.setScalar(gScale);
    }
    if (rig.yoskiroHoloY) {
      rig.yoskiroHoloY.visible = isCommand;
      if (isCommand) {
        rig.yoskiroHoloY.rotation.y = Math.sin(time * 1.6) * 0.35;
        rig.yoskiroHoloY.scale.setScalar(0.95 + Math.sin(time * 4.0) * 0.08);
        rig.rightArm.rotation.x = -1.65;
        rig.rightArm.rotation.z = -0.18;
      }
    }
    if (rig.yoskiroVictoryGroup) {
      rig.yoskiroVictoryGroup.visible = isVictory;
      if (isVictory) {
        rig.yoskiroVictoryGroup.rotation.y = time * 0.55;
      }
    }
    if (rig.yoskiroAscendShell) {
      rig.yoskiroAscendShell.visible = isAscend;
      if (isAscend) {
        const mat = rig.yoskiroAscendShell.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.28 + Math.abs(Math.sin(time * 3.8)) * 0.45;
        rig.yoskiroAscendShell.rotation.y = time * 1.8;
        rig.yoskiroAscendShell.rotation.x = time * 1.1;
        rig.yoskiroAscendShell.scale.setScalar(1.0 + Math.sin(time * 4.2) * 0.14);
      }
    }
    if (rig.yoskiroHeartMat) {
      rig.yoskiroHeartMat.emissiveIntensity = isAscend ? 3.1 : isVictory || isCommand ? 2.4 : 1.9;
    }
  }

  // Exclusive BAN ZERO — THE UNBANNED LEGEND Effects, Coat Physics, Orbiting Glyphs, Glitch & Victory Burst
  if (rig.isBanZero) {
    const isVictory = state.studioAnim === 'victory' || state.studioAnim === 'unbanned_victory';
    const isAppeal = state.studioAnim === 'final_appeal' || state.emote === 'emote_unbanned';
    const isSysErr = state.studioAnim === 'system_error';
    const isGlitchRun = state.studioAnim === 'glitch_run' || effectiveSpeed > 13;
    const isHackerWalk = state.studioAnim === 'hacker_walk';
    const isBzIdle =
      Boolean(state.lobbyIdle && !state.studioAnim) || state.studioAnim === 'idle' || state.studioAnim === 'ban_zero_idle';
    const isLanding = rig.landSquash > 0.025;
    const entranceBurst =
      state.lobbyEntranceAge !== undefined && state.lobbyEntranceAge < 1.25
        ? Math.sin((state.lobbyEntranceAge / 1.25) * Math.PI)
        : 0;
    const glitchFlicker = isSysErr || isGlitchRun || isAppeal || entranceBurst > 0.15;

    if (rig.banZeroCoatLeft && rig.banZeroCoatRight && rig.banZeroCoatBack) {
      const sway = Math.min(0.85, 0.06 + effectiveSpeed * 0.042 + (!state.grounded ? 0.34 : 0) + (isVictory || isAppeal ? 0.22 : 0));
      rig.banZeroCoatBack.rotation.x = sway + Math.sin(time * 2.6) * 0.045;
      rig.banZeroCoatLeft.rotation.x = sway * 0.9 + Math.cos(time * 2.8) * 0.04;
      rig.banZeroCoatRight.rotation.x = sway * 0.9 + Math.sin(time * 2.9) * 0.04;
      rig.banZeroCoatLeft.rotation.z = -0.06 - Math.sin(time * 2.2) * 0.03;
      rig.banZeroCoatRight.rotation.z = 0.06 + Math.cos(time * 2.2) * 0.03;
    }
    if (rig.banZeroCoreMesh && rig.banZeroCoreRing) {
      rig.banZeroCoreMesh.rotation.y += isVictory || isAppeal ? 0.08 : 0.035;
      const cPulse = 1 + Math.sin(time * (isSysErr ? 14 : 3.8)) * (isVictory || isAppeal ? 0.24 : 0.1);
      rig.banZeroCoreMesh.scale.setScalar(cPulse);
      rig.banZeroCoreRing.rotation.z = time * (isAppeal ? 3.5 : 1.3);
    }
    if (rig.banZeroHaloRing) {
      rig.banZeroHaloRing.rotation.z = time * (isVictory ? 2.4 : 0.85);
      rig.banZeroHaloRing.scale.setScalar(1 + Math.sin(time * 2.8) * 0.05 + (isVictory ? 0.18 : 0));
    }
    if (rig.banZeroOrbitBanner) {
      rig.banZeroOrbitBanner.rotation.y = time * (isAppeal || isVictory ? 2.2 : 0.72);
      rig.banZeroOrbitBanner.position.y = 0.44 + Math.sin(time * 2.0) * 0.045;
    }
    if (rig.banZeroWristHolo) {
      const showHolo = isAppeal || isSysErr || isHackerWalk || (isBzIdle && Math.sin(time * 0.65) > 0.35);
      rig.banZeroWristHolo.visible = showHolo;
      if (showHolo) {
        rig.banZeroWristHolo.position.y = -0.41 + Math.sin(time * 3.5) * 0.01;
      }
    }
    if (rig.banZeroDigitalParticles) {
      const pSpeed = isVictory || isAppeal ? 2.1 : isGlitchRun ? 1.8 : 0.9;
      for (let i = 0; i < rig.banZeroDigitalParticles.length; i++) {
        const px = rig.banZeroDigitalParticles[i];
        const cyc = (time * 0.35 * pSpeed + i * 0.083) % 1;
        const ang = i * 0.52 + time * 1.15 * pSpeed;
        const rad = 0.48 + Math.sin(cyc * Math.PI) * 0.22;
        px.position.set(Math.cos(ang) * rad, -0.35 + cyc * 1.45, Math.sin(ang) * rad);
        px.rotation.x = time * 2.4 + i;
        px.rotation.y = time * 1.9 - i;
        px.scale.setScalar(Math.max(0.35, Math.sin(cyc * Math.PI) * 1.15));
      }
    }
    if (rig.banZeroGlitchRing) {
      rig.banZeroGlitchRing.visible = isLanding || entranceBurst > 0.18 || isAppeal;
      if (rig.banZeroGlitchRing.visible) {
        const amt = isLanding ? 1 + (0.16 - rig.landSquash) * 4.5 : 1 + ((time * 1.8) % 1) * 0.9;
        rig.banZeroGlitchRing.scale.setScalar(Math.min(2.1, amt));
      }
    }
    if (rig.banZeroVictoryBurst) {
      rig.banZeroVictoryBurst.visible = isVictory;
      if (isVictory) {
        rig.banZeroVictoryBurst.rotation.z = time * 0.75;
        rig.banZeroVictoryBurst.scale.setScalar(1.06 + Math.sin(time * 3.4) * 0.08);
      }
    }
    if (rig.banZeroGlitchMaterials) {
      const doPhase = glitchFlicker && Math.sin(time * 42) > 0.86;
      const op = doPhase ? 0.55 : 1.0;
      for (const m of rig.banZeroGlitchMaterials) {
        const mat = m as THREE.MeshStandardMaterial;
        mat.transparent = op < 0.99;
        mat.opacity = op;
      }
      rig.body.position.x = isSysErr ? Math.sin(time * 55) * 0.022 : isGlitchRun ? Math.sin(time * 38) * 0.012 : 0;
    } else {
      rig.body.position.x = 0;
    }
    if (rig.banZeroEmissiveMat && rig.banZeroSecondaryMat) {
      rig.banZeroEmissiveMat.emissiveIntensity = isVictory || isAppeal ? 2.85 : isSysErr ? 1.4 + Math.abs(Math.sin(time * 24)) * 1.5 : 2.15;
      rig.banZeroSecondaryMat.emissiveIntensity = isGlitchRun || isSysErr ? 2.65 : 1.95;
    }
  } else {
    rig.body.position.x = 0;
  }

  // Exclusive PHANTOM ELITE — THE SILENT OVERLORD Sleek Tactical Coat Physics, Micro-HUD & Ghost Protocol VFX
  if (rig.isPhantomElite) {
    const isVictory = state.studioAnim === 'victory';
    const isGhostProtocol = state.studioAnim === 'rewind' || state.emote === 'emote_ghost_protocol';
    const isInspect = state.studioAnim === 'reload';
    const isPhantomIdle = Boolean(state.lobbyIdle && !state.studioAnim) || state.studioAnim === 'idle';
    const isLanding = rig.landSquash > 0.025;
    const isShadow = rig.phantomVariant === 'phantom_shadow';
    const isRoyal = rig.phantomVariant === 'phantom_royal';
    const digitalSignWindow = isPhantomIdle && Math.sin(time * 0.72) > 0.35;
    const entranceGlitch =
      state.lobbyEntranceAge !== undefined && state.lobbyEntranceAge < 0.75
        ? Math.sin((state.lobbyEntranceAge / 0.75) * Math.PI)
        : 0;

    if (rig.phantomCoatLeft && rig.phantomCoatRight && rig.phantomCoatBack) {
      const sway = Math.min(0.68, 0.05 + effectiveSpeed * 0.036 + (!state.grounded ? 0.25 : 0));
      rig.phantomCoatBack.rotation.x = sway + Math.sin(time * 2.2) * 0.035;
      rig.phantomCoatLeft.rotation.x = sway * 0.85 + Math.cos(time * 2.4) * 0.03;
      rig.phantomCoatRight.rotation.x = sway * 0.85 + Math.sin(time * 2.5) * 0.03;
      rig.phantomCoatLeft.rotation.z = -0.04 - Math.sin(time * 2.0) * 0.025;
      rig.phantomCoatRight.rotation.z = 0.04 + Math.cos(time * 2.0) * 0.025;
    }
    if (rig.phantomWristHud) {
      const showHud = isGhostProtocol || isInspect || digitalSignWindow;
      rig.phantomWristHud.visible = showHud;
      if (showHud) {
        rig.phantomWristHud.position.y = -0.42 + Math.sin(time * 3.0) * 0.008;
      }
    }
    if (rig.phantomBackCircle) {
      rig.phantomBackCircle.rotation.z = time * 0.35;
    }
    if (rig.phantomChestEmblem) {
      const pulse = 1.0 + Math.sin(time * 2.6) * 0.05 + entranceGlitch * 0.14;
      rig.phantomChestEmblem.scale.setScalar(pulse);
    }
    if (rig.phantomGhostEmblem) {
      const showEmblem = isGhostProtocol || isVictory || digitalSignWindow;
      rig.phantomGhostEmblem.visible = showEmblem;
      if (showEmblem) {
        rig.phantomGhostEmblem.rotation.z = Math.sin(time * 0.9) * 0.08;
        rig.phantomGhostEmblem.scale.setScalar(isVictory ? 1.15 : isGhostProtocol ? 1.08 : 0.86);
      }
    }
    if (rig.phantomRoyalHalo) {
      rig.phantomRoyalHalo.visible = isRoyal || isVictory;
      if (rig.phantomRoyalHalo.visible) {
        const s = (isVictory ? 1.16 : 1.0) + Math.sin(time * 2.2) * 0.04;
        rig.phantomRoyalHalo.scale.setScalar(s);
      }
    }
    if (rig.phantomShadowMotes) {
      const showSmoke = isShadow || isGhostProtocol;
      for (let i = 0; i < rig.phantomShadowMotes.length; i++) {
        const mote = rig.phantomShadowMotes[i];
        mote.visible = showSmoke;
        if (showSmoke) {
          const cyc = (time * 0.45 + i * 0.17) % 1;
          const ang = i * 1.05 + time * 0.7;
          mote.position.set(Math.cos(ang) * (0.28 + cyc * 0.12), -0.05 + cyc * 0.75, Math.sin(ang) * 0.24 - 0.08);
          mote.scale.setScalar(0.65 + Math.sin(cyc * Math.PI) * 0.45);
        }
      }
    }
    if (rig.phantomGlitchRing) {
      rig.phantomGlitchRing.visible = isLanding || entranceGlitch > 0.2;
      if (rig.phantomGlitchRing.visible) {
        const amt = isLanding ? 1 + (0.16 - rig.landSquash) * 4.2 : 1 + entranceGlitch * 0.65;
        rig.phantomGlitchRing.scale.setScalar(Math.min(1.85, amt));
      }
    }
    if (rig.phantomPhaseMaterials) {
      // Strictly cosmetic stealth shimmer during Ghost Protocol or spawn entrance (resets cleanly to 1.0!)
      const phaseCycle = isGhostProtocol ? Math.max(0.28, Math.abs(Math.cos(time * 2.2))) : entranceGlitch > 0.1 ? 0.78 : 1.0;
      const shouldFade = phaseCycle < 0.99;
      for (let i = 0; i < rig.phantomPhaseMaterials.length; i++) {
        const mat = rig.phantomPhaseMaterials[i] as THREE.MeshStandardMaterial;
        mat.transparent = shouldFade;
        mat.opacity = phaseCycle;
      }
    }
    if (rig.phantomEmissiveMat) {
      rig.phantomEmissiveMat.emissiveIntensity =
        (isShadow ? 1.15 : 1.55) + (isGhostProtocol || isVictory ? 0.45 : 0) + entranceGlitch * 0.4;
    }
  }

  // Exclusive BLOODBYTE X — THE SUPREME WAR HACKER Combat VFX, Mechanical Wings, Tattered Cape & War Console
  if (rig.isBloodbyte) {
    const isVictory = state.studioAnim === 'victory';
    const isDomination = state.studioAnim === 'rewind' || state.emote === 'emote_total_domination';
    const isWarIdle = Boolean(state.lobbyIdle && !state.studioAnim) || state.studioAnim === 'idle';
    const isLanding = rig.landSquash > 0.025;
    const isJump = state.studioAnim === 'jump' || !state.grounded;
    const isGodMode = rig.bloodbyteVariant === 'bloodbyte_apocalypse';
    const entranceBurst =
      state.lobbyEntranceAge !== undefined && state.lobbyEntranceAge < 1.35
        ? Math.sin((state.lobbyEntranceAge / 1.35) * Math.PI)
        : 0;

    if (rig.bbCoreMesh) {
      rig.bbCoreMesh.rotation.y += 0.055;
      rig.bbCoreMesh.rotation.x += 0.03;
      const pulse = 1.0 + Math.sin(time * (isVictory || isDomination ? 7.0 : 3.6)) * 0.18 + entranceBurst * 0.3;
      rig.bbCoreMesh.scale.setScalar(pulse);
    }
    if (rig.bbCoreGyro) {
      rig.bbCoreGyro.rotation.z = time * (isDomination ? 4.4 : 1.7);
    }
    if (rig.bbPulseWave) {
      const waveT = (time * (isVictory || isDomination ? 2.1 : 1.05)) % 1;
      rig.bbPulseWave.scale.setScalar(0.88 + waveT * 1.45);
      (rig.bbPulseWave.material as THREE.MeshBasicMaterial).opacity =
        (1 - waveT) * (isDomination || isVictory ? 0.9 : 0.45);
    }
    if (rig.bbCrownGroup) {
      rig.bbCrownGroup.rotation.y = time * (isVictory ? 1.15 : 0.42);
      rig.bbCrownGroup.scale.setScalar(isVictory ? 1.25 : isDomination ? 1.15 : 1.0 + entranceBurst * 0.2);
    }
    if (rig.bbWarConsole) {
      const showCon = isDomination || (isWarIdle && Math.sin(time * 0.6) > -0.65);
      rig.bbWarConsole.visible = showCon;
      if (showCon) {
        rig.bbWarConsole.position.y = 0.38 + Math.sin(time * 2.2) * 0.025;
        rig.bbWarConsole.scale.setScalar(isDomination ? 1.2 : 0.94);
      }
    }
    if (rig.bbSparks) {
      for (let i = 0; i < rig.bbSparks.length; i++) {
        const sp = rig.bbSparks[i];
        const rad = isDomination ? 0.98 : isVictory ? 0.9 : 0.64;
        const ang = (i / rig.bbSparks.length) * Math.PI * 2 + time * (isDomination ? 2.8 : 1.15);
        sp.position.set(
          Math.cos(ang) * rad,
          0.35 + Math.sin(time * 2.8 + i * 0.8) * 0.36 + (isJump ? 0.12 : 0),
          Math.sin(ang) * rad * 0.88,
        );
        sp.rotation.x = time * 2.4 + i;
        sp.rotation.y = time * 2.8 - i;
      }
    }
    if (rig.bbCapeStrips) {
      const swayBase = Math.min(0.88, 0.08 + effectiveSpeed * 0.044 + (!state.grounded ? 0.36 : 0));
      for (let i = 0; i < rig.bbCapeStrips.length; i++) {
        const st = rig.bbCapeStrips[i];
        st.rotation.x = swayBase + Math.sin(time * 2.7 + i * 0.65) * 0.09;
        st.rotation.z = Math.cos(time * 2.2 + i * 0.5) * 0.05;
      }
    }
    if (rig.bbWingLeft && rig.bbWingRight) {
      const showWings = isGodMode || isVictory || isDomination || Boolean(state.gliding);
      rig.bbWingLeft.visible = showWings;
      rig.bbWingRight.visible = showWings;
      if (showWings) {
        const flap = Math.sin(time * (isVictory || isJump ? 4.5 : 2.1)) * 0.14;
        const flare = isVictory ? 1.28 : isDomination ? 1.2 : 1.0;
        rig.bbWingLeft.rotation.y = 0.28 + flap;
        rig.bbWingRight.rotation.y = -0.28 - flap;
        rig.bbWingLeft.scale.setScalar(flare);
        rig.bbWingRight.scale.setScalar(flare);
      }
    }
    if (rig.bbFloorRing) {
      rig.bbFloorRing.rotation.y = -time * (isDomination ? 2.4 : 0.78);
      rig.bbFloorRing.scale.setScalar(isVictory ? 1.35 : isDomination ? 1.28 : 1.0 + entranceBurst * 0.3);
    }
    if (rig.bbLandingRing) {
      rig.bbLandingRing.visible = isLanding || entranceBurst > 0.25;
      if (rig.bbLandingRing.visible) {
        const amt = isLanding ? 1 + (0.16 - rig.landSquash) * 5.8 : 1 + entranceBurst * 0.9;
        rig.bbLandingRing.scale.setScalar(Math.min(2.4, amt));
      }
    }
    if (rig.bbVictoryCrest) {
      rig.bbVictoryCrest.visible = isVictory;
      if (rig.bbVictoryCrest.visible) {
        rig.bbVictoryCrest.rotation.z = -time * 0.65;
        rig.bbVictoryCrest.scale.setScalar(1.06 + Math.sin(time * 3.0) * 0.08);
      }
    }
    if (rig.bbEmissiveMat) {
      rig.bbEmissiveMat.emissiveIntensity =
        (isVictory || isDomination ? 2.85 : 2.2) + entranceBurst * 0.9;
    }
  }

  // Exclusive NULL X — THE SUPREME HACKER Digital God VFX, Wings, Hologram Console, Glitch Run & Victory Crown
  if (rig.isNullX) {
    const isVictory = state.studioAnim === 'victory';
    const isOverride = state.studioAnim === 'rewind' || state.emote === 'emote_take_control';
    const isHackerIdle = Boolean(state.lobbyIdle && !state.studioAnim) || state.studioAnim === 'idle';
    const isLanding = rig.landSquash > 0.025;
    const isJump = state.studioAnim === 'jump' || !state.grounded;
    const isGodMode = rig.nullxVariant === 'nullx_godmode';
    const entranceBurst =
      state.lobbyEntranceAge !== undefined && state.lobbyEntranceAge < 1.3
        ? Math.sin((state.lobbyEntranceAge / 1.3) * Math.PI)
        : 0;
    const glitchPulse = effectiveSpeed > 11 && Math.sin(time * 32) > 0.85 ? 1 : 0;

    if (rig.nullxCoreMesh) {
      rig.nullxCoreMesh.rotation.x += 0.035;
      rig.nullxCoreMesh.rotation.y += 0.055;
      const pulse = 1.0 + Math.sin(time * (isVictory || isOverride ? 6.5 : 3.2)) * 0.16 + entranceBurst * 0.28;
      rig.nullxCoreMesh.scale.setScalar(pulse);
    }
    if (rig.nullxCoreGyroA) rig.nullxCoreGyroA.rotation.z = time * (isOverride ? 4.2 : 1.5);
    if (rig.nullxCoreGyroB) rig.nullxCoreGyroB.rotation.z = -time * (isOverride ? 5.1 : 2.1);
    if (rig.nullxPulseWave) {
      const waveT = (time * (isVictory || isOverride ? 1.8 : 0.9)) % 1;
      rig.nullxPulseWave.scale.setScalar(0.9 + waveT * 1.35);
      (rig.nullxPulseWave.material as THREE.MeshBasicMaterial).opacity = (1 - waveT) * (isOverride || isVictory ? 0.85 : 0.45);
    }
    if (rig.nullxCrownGroup) {
      rig.nullxCrownGroup.rotation.y = time * (isVictory ? 1.4 : 0.65);
      rig.nullxCrownGroup.position.y = 0.37 + Math.sin(time * 2.5) * 0.018;
      rig.nullxCrownGroup.scale.setScalar(isVictory ? 1.28 : isOverride ? 1.18 : 1.0 + entranceBurst * 0.2);
    }
    if (rig.nullxHoloScreen) {
      const showScreen = isHackerIdle || isOverride;
      rig.nullxHoloScreen.visible = showScreen;
      if (showScreen) {
        rig.nullxHoloScreen.position.y = 0.44 + Math.sin(time * 2.4) * 0.025;
        rig.nullxHoloScreen.rotation.y = Math.sin(time * 1.2) * 0.08;
        const sc = isOverride ? 1.18 + Math.sin(time * 6) * 0.05 : 1.0;
        rig.nullxHoloScreen.scale.setScalar(sc);
      }
    }
    if (rig.nullxDataCubes) {
      for (let i = 0; i < rig.nullxDataCubes.length; i++) {
        const cube = rig.nullxDataCubes[i];
        const rad = isOverride ? 0.92 : isJump ? 0.72 : isVictory ? 0.86 : 0.62;
        const ang = (i / rig.nullxDataCubes.length) * Math.PI * 2 + time * (isOverride ? 2.4 : isVictory ? 1.5 : 0.85);
        const yOff = 0.32 + Math.sin(time * 2.1 + i * 0.9) * 0.34 + (isJump ? 0.14 : 0);
        const jitter = glitchPulse ? (i % 2 === 0 ? 0.08 : -0.08) : 0;
        cube.position.set(Math.cos(ang) * rad + jitter, yOff, Math.sin(ang) * rad * 0.85);
        cube.rotation.x = time * 1.8 + i;
        cube.rotation.y = time * 2.1 - i;
      }
    }
    if (rig.nullxCoatLeft && rig.nullxCoatRight) {
      const billow = Math.min(0.85, 0.08 + effectiveSpeed * 0.042 + (!state.grounded ? 0.32 : 0)) + Math.sin(time * 2.6) * 0.06;
      rig.nullxCoatLeft.rotation.x = billow;
      rig.nullxCoatRight.rotation.x = billow + Math.sin(time * 3.1) * 0.04;
      rig.nullxCoatLeft.rotation.z = -0.06 - Math.sin(time * 2.8) * 0.05;
      rig.nullxCoatRight.rotation.z = 0.06 + Math.cos(time * 2.8) * 0.05;
    }
    if (rig.nullxWingLeft && rig.nullxWingRight) {
      const showWings = isGodMode || isVictory || isOverride || Boolean(state.gliding);
      rig.nullxWingLeft.visible = showWings;
      rig.nullxWingRight.visible = showWings;
      if (showWings) {
        const flap = Math.sin(time * (isVictory || isJump ? 4.2 : 1.9)) * 0.12;
        const flare = isVictory ? 1.24 : isOverride ? 1.16 : 1.0;
        rig.nullxWingLeft.rotation.y = 0.25 + flap;
        rig.nullxWingRight.rotation.y = -0.25 - flap;
        rig.nullxWingLeft.scale.setScalar(flare);
        rig.nullxWingRight.scale.setScalar(flare);
      }
    }
    if (rig.nullxFloorPortal) {
      rig.nullxFloorPortal.rotation.y = time * (isOverride ? 2.2 : 0.72);
      const pScale = isVictory ? 1.32 : isOverride ? 1.26 : 1.0 + entranceBurst * 0.28;
      rig.nullxFloorPortal.scale.setScalar(pScale);
    }
    if (rig.nullxLandingPortal) {
      rig.nullxLandingPortal.visible = isLanding || entranceBurst > 0.25;
      if (rig.nullxLandingPortal.visible) {
        const amt = isLanding ? 1 + (0.16 - rig.landSquash) * 5.2 : 1 + entranceBurst * 0.85;
        rig.nullxLandingPortal.scale.setScalar(Math.min(2.2, amt));
      }
    }
    if (rig.nullxVictoryCrown) {
      rig.nullxVictoryCrown.visible = isVictory;
      if (isVictory) {
        rig.nullxVictoryCrown.rotation.z = time * 0.75;
        rig.nullxVictoryCrown.scale.setScalar(1.05 + Math.sin(time * 2.8) * 0.08);
      }
    }
    if (rig.nullxEmissiveMat) {
      rig.nullxEmissiveMat.emissiveIntensity =
        (isVictory || isOverride ? 2.65 : 2.1) + (glitchPulse ? 0.9 : 0) + entranceBurst * 0.85;
    }
  }

  // Exclusive CHRONOVEX — THE GOD OF ETERNAL TIME reactive clockwork, crystal shards, Stop-Universe & Time-Rewind VFX
  if (rig.isChronovex) {
    const isVictory = state.studioAnim === 'victory';
    const isStopUniverse = state.emote === 'emote_stop_universe';
    const isTimeRewind = state.studioAnim === 'rewind' || state.emote === 'emote_time_rewind';
    const isLanding = rig.landSquash > 0.025;
    const isJumpHover = state.studioAnim === 'jump' || !state.grounded;
    const entranceBurst =
      state.lobbyEntranceAge !== undefined && state.lobbyEntranceAge < 1.35
        ? Math.sin((state.lobbyEntranceAge / 1.35) * Math.PI)
        : 0;
    const clockDir = isStopUniverse ? 0 : isTimeRewind ? -3.4 : isVictory ? 0.45 : effectiveSpeed > 11 ? 1.85 : 1.0;

    if (rig.chronoCoreMesh) {
      rig.chronoCoreMesh.rotation.y += 0.03 * clockDir;
      if (isStopUniverse) {
        rig.chronoCoreMesh.scale.setScalar(1.24);
      } else {
        const pulse = 1.0 + Math.sin(time * 3.6) * (isVictory || isTimeRewind ? 0.2 : 0.08) + entranceBurst * 0.25;
        rig.chronoCoreMesh.scale.setScalar(pulse);
      }
    }
    if (rig.chronoHandMinute && rig.chronoHandHour) {
      if (isStopUniverse) {
        // Freeze time precisely at 12:00 / dramatic halt
        rig.chronoHandMinute.rotation.z = -0.55;
        rig.chronoHandHour.rotation.z = 0.25;
      } else {
        rig.chronoHandMinute.rotation.z = -time * 2.1 * clockDir;
        rig.chronoHandHour.rotation.z = -time * 0.35 * clockDir;
      }
    }
    if (rig.chronoHalo) {
      if (!isStopUniverse) {
        rig.chronoHalo.rotation.z = time * 0.38 * clockDir;
      }
      rig.chronoHalo.position.y = 0.28 + Math.sin(time * 1.9) * 0.014;
      const haloScale = isVictory ? 1.24 : entranceBurst > 0 ? 1 + entranceBurst * 0.22 : 1.0;
      rig.chronoHalo.scale.setScalar(haloScale);
    }
    if (rig.chronoEmissiveMat) {
      rig.chronoEmissiveMat.emissiveIntensity =
        (isStopUniverse || isTimeRewind || isVictory ? 2.45 : 1.85) +
        Math.sin(time * 3.4) * 0.22 +
        entranceBurst * 0.8;
    }
    if (rig.chronoCrystals) {
      for (let i = 0; i < rig.chronoCrystals.length; i++) {
        const shard = rig.chronoCrystals[i];
        const side = i < 4 ? -1 : 1;
        const idx = i % 4;
        const baseX = side * (0.28 + idx * 0.11);
        const baseY = 0.82 - idx * 0.14;
        const baseZ = -0.26 - (idx % 2) * 0.08;
        if (isStopUniverse) {
          // Crystals suspended frozen mid-air around shoulders
          shard.position.set(baseX * 1.28, baseY + 0.08, baseZ - 0.06);
          shard.rotation.z = side * (-0.35 - idx * 0.18);
        } else {
          const floatPhase = (isTimeRewind ? -time * 2.6 : time * (isVictory ? 0.9 : 1.8)) + i * 0.85;
          shard.position.set(
            baseX + Math.sin(floatPhase) * 0.025,
            baseY + Math.cos(floatPhase * 1.2) * 0.045,
            baseZ + Math.sin(floatPhase * 0.7) * 0.02,
          );
          shard.rotation.z = side * (-0.25 - idx * 0.16) + Math.sin(floatPhase) * 0.08;
          shard.rotation.y = floatPhase * 0.4;
        }
      }
    }
    if (rig.chronoMiniClocks) {
      for (let i = 0; i < rig.chronoMiniClocks.length; i++) {
        const mini = rig.chronoMiniClocks[i];
        const orbitR = isStopUniverse ? 0.72 : isVictory ? 0.68 : 0.56;
        const ang = (i / rig.chronoMiniClocks.length) * Math.PI * 2 + (isStopUniverse ? 0 : time * 0.65 * clockDir);
        const yLev = 0.42 + Math.sin(ang * 2 + i) * 0.24;
        mini.position.set(Math.cos(ang) * orbitR, yLev, Math.sin(ang) * orbitR * 0.85);
        mini.rotation.y = -ang + Math.PI / 2;
        mini.scale.setScalar(isStopUniverse || isTimeRewind ? 1.18 : 1.0);
      }
    }
    if (rig.chronoLightParticles) {
      for (let i = 0; i < rig.chronoLightParticles.length; i++) {
        const mote = rig.chronoLightParticles[i];
        const cycle = isStopUniverse
          ? (i * 0.083) % 1
          : isTimeRewind
            ? 1 - ((time * 0.75 + i * 0.083) % 1)
            : (time * 0.45 + i * 0.083) % 1;
        const ang = i * 0.5236 + (isStopUniverse ? 0 : time * 0.9 * (isTimeRewind ? -1 : 1));
        mote.position.set(Math.cos(ang) * (0.38 + (i % 3) * 0.08), -0.1 + cycle * 1.15, Math.sin(ang) * 0.36);
        mote.rotation.y = time * 2.0 + i;
      }
    }
    if (rig.chronoFloorDial) {
      const showDial = Boolean(
        isVictory || isStopUniverse || isTimeRewind || state.lobbyIdle || isJumpHover || entranceBurst > 0.05,
      );
      rig.chronoFloorDial.visible = showDial;
      if (showDial) {
        if (!isStopUniverse) {
          rig.chronoFloorDial.rotation.y = time * (isTimeRewind ? -2.2 : isVictory ? 0.55 : 0.42);
        }
        const dScale = isStopUniverse
          ? 1.42
          : isVictory
            ? 1.32
            : entranceBurst > 0
              ? 0.85 + entranceBurst * 0.65
              : 1.05;
        rig.chronoFloorDial.scale.setScalar(dScale);
      }
    }
    if (rig.chronoLandingRing) {
      const jumpPhase = state.studioAnim === 'jump' ? Math.abs(Math.sin(time * 3.6)) : 1;
      const showLanding = isLanding || (state.studioAnim === 'jump' && jumpPhase < 0.22);
      rig.chronoLandingRing.visible = showLanding;
      if (showLanding) {
        const prog = isLanding ? 1 - Math.min(1, rig.landSquash / 0.16) : 1 - jumpPhase / 0.22;
        rig.chronoLandingRing.scale.setScalar(0.8 + prog * 1.45);
        rig.chronoLandingRing.rotation.z = time * 2.4;
      }
    }
    if (rig.chronoEmoteClock) {
      rig.chronoEmoteClock.visible = isStopUniverse || isTimeRewind;
      if (rig.chronoEmoteClock.visible) {
        rig.chronoEmoteClock.rotation.z = isStopUniverse ? 0.15 : -time * 1.65;
        const cScale = isStopUniverse ? 1.12 : 0.96 + Math.sin(time * 5.0) * 0.06;
        rig.chronoEmoteClock.scale.setScalar(cScale);
      }
    }
    if (rig.chronoVictoryCrown) {
      rig.chronoVictoryCrown.visible = isVictory;
      if (isVictory) {
        rig.chronoVictoryCrown.rotation.y = time * 0.65;
        rig.chronoVictoryCrown.position.y = 1.78 + Math.sin(time * 2.2) * 0.06;
        rig.chronoVictoryCrown.scale.setScalar(1.08 + Math.sin(time * 2.6) * 0.05);
      }
    }
  }

  // Exclusive SKELETON GOD pulsing core & swirling energy aura
  if (rig.isSkeletonGod) {
    const isVictory = state.studioAnim === 'victory';
    const auraSpeed = isVictory ? 2.8 : effectiveSpeed > 12 ? 1.85 : 1.0;
    if (rig.coreGem) {
      rig.coreGem.rotation.z = time * (isVictory ? 3.5 : 1.4);
      const pulse = 1 + Math.sin(time * (isVictory ? 8.0 : 3.2)) * (isVictory ? 0.22 : 0.1);
      rig.coreGem.scale.setScalar(pulse);
    }
    if (rig.emissiveMat) {
      rig.emissiveMat.emissiveIntensity =
        (isVictory ? 2.15 : 1.48) + Math.sin(time * (isVictory ? 7.5 : 3.0)) * (isVictory ? 0.45 : 0.22);
    }
    if (rig.auraRingA) {
      rig.auraRingA.rotation.z = time * 0.9 * auraSpeed;
      rig.auraRingA.rotation.y = 0.25 + Math.sin(time * 0.8) * 0.18;
    }
    if (rig.auraRingB) {
      rig.auraRingB.rotation.z = -time * 1.15 * auraSpeed;
      rig.auraRingB.rotation.y = -0.3 + Math.cos(time * 0.9) * 0.2;
    }
    if (rig.auraMotes) {
      const moteRadius = isVictory ? 0.62 : 0.48;
      for (let i = 0; i < rig.auraMotes.length; i++) {
        const mote = rig.auraMotes[i];
        const phase = i * 0.6283185 + time * 1.35 * auraSpeed;
        const rise = ((time * 0.45 * auraSpeed + i * 0.1) % 1) * 1.15 - 0.55;
        mote.position.set(
          Math.cos(phase) * (moteRadius + Math.sin(phase * 2) * 0.06),
          rise,
          Math.sin(phase) * (moteRadius * 0.85),
        );
        mote.rotation.y = time * 2.4 + i;
        mote.rotation.x = time * 1.8 + i * 0.5;
      }
    }
  }

  // Facial Expression & Blinking
  const expr: FacialExpression =
    state.expression ??
    (state.emote || state.studioAnim === 'victory'
      ? 'happy'
      : recoil > 0.15
        ? 'angry'
        : rig.defaultExpression);
  applyFacialExpression(rig, expr, time);

  // Reset root offset/roll when not running super-legendary animations
  if (!isSuperMode) {
    rig.body.position.x = 0;
    rig.body.position.z = 0;
    rig.body.rotation.z = 0;
    rig.head.rotation.z = 0;
  }

  // ---------------------------------------------------------------------------
  // 6 SUPER-LEGENDARY ANIMATIONS (Available on EVERY skin in the game)
  // ---------------------------------------------------------------------------
  if (state.studioAnim === 'super_ascend') {
    // 1. SUPREME ASCENSION — Godlike Levitation + Spread Sovereign Arms + Hyper Addon Spin
    const hover = Math.sin(time * 2.4);
    rig.body.position.set(0, 1.36 + hover * 0.11, 0);
    rig.body.rotation.set(-0.12 + Math.sin(time * 1.6) * 0.04, Math.sin(time * 0.75) * 0.28, Math.sin(time * 1.4) * 0.05);
    rig.head.rotation.set(-0.16 + hover * 0.05, Math.sin(time * 0.9) * 0.16, 0);
    rig.leftArm.rotation.set(-0.48, 0, -1.32 + Math.sin(time * 2.6) * 0.14);
    rig.rightArm.rotation.set(-0.48, 0, 1.32 - Math.sin(time * 2.6) * 0.14);
    rig.leftLeg.rotation.set(-0.28 + hover * 0.06, 0, -0.08);
    rig.rightLeg.rotation.set(0.38 - hover * 0.06, 0, 0.08);
    if (rig.vaultAddonGroup) {
      const spinAddon = rig.vaultAddonKind === 'halo_rings' || rig.vaultAddonKind === 'floating_orbs';
      rig.vaultAddonGroup.rotation.z = spinAddon ? time * 2.8 : Math.sin(time * 2.4) * 0.05;
      rig.vaultAddonGroup.rotation.x = spinAddon ? 0 : Math.sin(time * 3.0) * 0.08;
      rig.vaultAddonGroup.scale.setScalar(1.16 + Math.sin(time * 5) * 0.06);
    }
    if (rig.vaultCoreMesh) {
      rig.vaultCoreMesh.scale.setScalar(1.28 + Math.sin(time * 8) * 0.2);
      rig.vaultCoreMesh.rotation.y = time * 5.2;
    }
    if (rig.banZeroEyeMat) rig.banZeroEyeMat.color.setHex(Math.sin(time * 12) > 0 ? 0xffffff : 0xff2e55);
    if (rig.yoskiroCrownGroup) rig.yoskiroCrownGroup.rotation.y = time * 3.4;
    if (rig.yoskiroShardsGroup) rig.yoskiroShardsGroup.rotation.z = time * 2.1;
    return;
  }

  if (state.studioAnim === 'super_slash') {
    // 2. OMEGA SLASH — High-Speed Cleave Combo with Torso Torque & Lunge
    const cyc = (time * 1.35) % 1;
    const windup = cyc < 0.35 ? cyc / 0.35 : 0;
    const strike = cyc >= 0.35 && cyc < 0.56 ? (cyc - 0.35) / 0.21 : 0;
    const recover = cyc >= 0.56 ? (cyc - 0.56) / 0.44 : 0;

    let yaw = 0;
    let pitch = 0;
    let rArmX = -1.1;
    let rArmZ = 0.2;
    let lArmX = -0.5;
    let bodyY = 1.02;

    if (cyc < 0.35) {
      yaw = -0.95 * windup;
      pitch = -0.1 * windup;
      rArmX = -2.45 * windup - 0.4;
      rArmZ = 1.15 * windup;
      lArmX = -0.9 * windup;
      bodyY = 1.02 - 0.08 * windup;
    } else if (cyc < 0.56) {
      const s = Math.sin(strike * Math.PI * 0.5);
      yaw = -0.95 + 2.05 * s;
      pitch = -0.1 + 0.44 * s;
      rArmX = -2.85 + 2.35 * s;
      rArmZ = 1.15 - 1.95 * s;
      lArmX = -0.9 + 1.25 * s;
      bodyY = 0.94 + 0.14 * Math.sin(strike * Math.PI);
    } else {
      const r = 1 - recover;
      yaw = 1.1 * r;
      pitch = 0.34 * r;
      rArmX = -0.5 - 0.65 * recover;
      rArmZ = -0.8 + 1.0 * recover;
      lArmX = 0.35 - 0.85 * recover;
      bodyY = 1.02;
    }

    rig.body.position.set(0, bodyY, cyc >= 0.35 && cyc < 0.56 ? 0.18 : 0);
    rig.body.rotation.set(pitch, yaw, cyc >= 0.35 && cyc < 0.56 ? -0.14 : 0);
    rig.head.rotation.set(-pitch * 0.55, -yaw * 0.45, 0);
    rig.rightArm.rotation.set(rArmX, 0, rArmZ);
    rig.leftArm.rotation.set(lArmX, 0, -0.45);
    rig.leftLeg.rotation.set(-0.36, 0, 0);
    rig.rightLeg.rotation.set(0.42, 0, 0);
    if (rig.vaultCoreMesh) rig.vaultCoreMesh.scale.setScalar(cyc >= 0.35 && cyc < 0.56 ? 1.45 : 1.08);
    return;
  }

  if (state.studioAnim === 'super_meteor') {
    // 3. METEOR SLAM — Aerial Launch -> Violent Crash -> Heroic Ground Impact Squash
    const cyc = (time * 0.92) % 1;
    let y = 1.02;
    let pitch = 0;
    let rArmX = -1.1;
    let lArmX = -0.6;
    let lLegX = 0;
    let rLegX = 0;
    let shake = 0;

    if (cyc < 0.45) {
      const p = cyc / 0.45;
      const arc = Math.sin(p * Math.PI);
      y = 1.02 + arc * 1.18;
      pitch = -0.22 + p * 0.52;
      rArmX = -2.65;
      lArmX = -2.15;
      lLegX = -0.78;
      rLegX = 0.52;
    } else if (cyc < 0.62) {
      const p = (cyc - 0.45) / 0.17;
      y = 1.02 + (1 - p * p) * 1.1;
      pitch = 0.45;
      rArmX = -2.9 + p * 2.25;
      lArmX = 0.45;
      lLegX = -0.95;
      rLegX = 0.65;
    } else {
      const p = (cyc - 0.62) / 0.38;
      const squash = Math.exp(-p * 5.2);
      y = 0.72 + (1 - squash) * 0.3;
      pitch = 0.56 * squash + 0.06;
      rArmX = -0.55 - 0.35 * (1 - squash);
      lArmX = 0.38 * squash - 0.42 * (1 - squash);
      lLegX = -1.15 * squash;
      rLegX = 0.72 * squash;
      shake = squash * Math.sin(time * 48) * 0.04;
    }

    rig.body.position.set(shake, y, 0);
    rig.body.rotation.set(pitch, Math.sin(time * 1.2) * 0.08, 0);
    rig.head.rotation.set(-pitch * 0.48, 0, 0);
    rig.rightArm.rotation.set(rArmX, 0, 0.25);
    rig.leftArm.rotation.set(lArmX, 0, -0.35);
    rig.leftLeg.rotation.set(lLegX, 0, 0);
    rig.rightLeg.rotation.set(rLegX, 0, 0);
    if (rig.vaultAddonGroup) {
      const spinAddon = rig.vaultAddonKind === 'halo_rings' || rig.vaultAddonKind === 'floating_orbs';
      rig.vaultAddonGroup.scale.setScalar(cyc >= 0.62 && cyc < 0.78 ? 1.34 : 1.05);
      rig.vaultAddonGroup.rotation.z = spinAddon ? time * (cyc >= 0.45 ? 4.2 : 1.2) : 0;
    }
    return;
  }

  if (state.studioAnim === 'super_glitch') {
    // 4. BAN GLITCH OVERDRIVE — Hyper-Kinetic Quantized Teleports + X-Override Cross Pose
    const q = Math.floor(time * 9.5);
    const snapX = Math.sin(q * 12.7) * 0.14;
    const snapZ = Math.cos(q * 7.3) * 0.08;
    const jitterY = Math.sin(time * 38) * 0.03;
    const poseAlt = q % 3;
    rig.body.position.set(snapX, 1.06 + jitterY + (poseAlt === 1 ? 0.18 : 0), snapZ);
    rig.body.rotation.set(
      poseAlt === 0 ? 0.12 : poseAlt === 1 ? -0.14 : 0.06,
      Math.sin(q * 3.1) * 0.42,
      Math.cos(q * 4.7) * 0.14,
    );
    rig.head.rotation.set(Math.sin(q * 5.2) * 0.22, Math.cos(q * 8.1) * 0.34, Math.sin(time * 26) * 0.22);
    if (poseAlt === 0) {
      // Crossed X-BAN arms
      rig.leftArm.rotation.set(-1.55, 0, 0.72);
      rig.rightArm.rotation.set(-1.55, 0, -0.72);
    } else if (poseAlt === 1) {
      // Glitch spread surge
      rig.leftArm.rotation.set(-0.9, 0, -1.45);
      rig.rightArm.rotation.set(-0.9, 0, 1.45);
    } else {
      // Visor override diagnostic
      rig.leftArm.rotation.set(-1.82, 0, 0.28);
      rig.rightArm.rotation.set(-0.55, 0, 0.85);
    }
    rig.leftLeg.rotation.set(poseAlt === 1 ? -0.45 : -0.12, 0, 0);
    rig.rightLeg.rotation.set(poseAlt === 1 ? 0.36 : 0.12, 0, 0);
    if (rig.banZeroEyeMat) rig.banZeroEyeMat.color.setHex(q % 2 === 0 ? 0x38bdf8 : 0xff2e55);
    if (rig.vaultAddonGroup) {
      const spinAddon = rig.vaultAddonKind === 'halo_rings' || rig.vaultAddonKind === 'floating_orbs';
      rig.vaultAddonGroup.rotation.z = spinAddon ? q * 0.9 : Math.sin(q * 1.7) * 0.08;
    }
    return;
  }

  if (state.studioAnim === 'super_throne') {
    // 5. IMPERIAL THRONE — Floating Seated God-Emperor Pose + Regal Gaze Sweep
    const floatY = Math.sin(time * 1.9) * 0.04;
    rig.body.position.set(0, 1.18 + floatY, 0);
    rig.body.rotation.set(-0.18, Math.sin(time * 0.55) * 0.18, 0);
    rig.head.rotation.set(0.08 + Math.sin(time * 1.1) * 0.04, Math.sin(time * 0.72) * 0.28, 0);
    rig.leftArm.rotation.set(-0.78, 0, -0.58 + Math.sin(time * 1.6) * 0.04);
    rig.rightArm.rotation.set(-1.02 + Math.sin(time * 1.5) * 0.05, 0, 0.52);
    rig.leftLeg.rotation.set(-1.05, 0, -0.18);
    rig.rightLeg.rotation.set(-0.42, 0, 0.16);
    if (rig.vaultAddonGroup) {
      const spinAddon = rig.vaultAddonKind === 'halo_rings' || rig.vaultAddonKind === 'floating_orbs';
      rig.vaultAddonGroup.rotation.z = spinAddon ? time * 0.65 : 0;
      rig.vaultAddonGroup.scale.setScalar(1.12);
    }
    return;
  }

  if (state.studioAnim === 'super_nova') {
    // 6. NOVA BURST — Charge-Up Implosion -> Explosive 360° Starburst Spin
    const cyc = (time * 0.78) % 1;
    if (cyc < 0.44) {
      const charge = cyc / 0.44;
      const trem = Math.sin(time * 42) * 0.025 * charge;
      rig.body.position.set(trem, 0.94 - charge * 0.16, 0);
      rig.body.rotation.set(0.32 * charge, Math.sin(time * 18) * 0.08 * charge, 0);
      rig.head.rotation.set(0.24 * charge, 0, 0);
      rig.leftArm.rotation.set(-1.35 * charge - 0.3, 0, 0.55 * charge);
      rig.rightArm.rotation.set(-1.35 * charge - 0.3, 0, -0.55 * charge);
      rig.leftLeg.rotation.set(-0.55 * charge, 0, 0);
      rig.rightLeg.rotation.set(0.32 * charge, 0, 0);
      if (rig.vaultCoreMesh) rig.vaultCoreMesh.scale.setScalar(0.85 + charge * 0.95);
      if (rig.vaultAddonGroup) rig.vaultAddonGroup.scale.setScalar(0.88 - charge * 0.18);
    } else {
      const blast = (cyc - 0.44) / 0.56;
      const curve = Math.sin(blast * Math.PI);
      rig.body.position.set(0, 1.02 + curve * 0.65, 0);
      rig.body.rotation.set(-0.22 * curve, blast * Math.PI * 2, 0);
      rig.head.rotation.set(-0.28 * curve, 0, 0);
      rig.leftArm.rotation.set(-0.35, 0, -1.78 * curve - 0.3);
      rig.rightArm.rotation.set(-0.35, 0, 1.78 * curve + 0.3);
      rig.leftLeg.rotation.set(-0.32 * curve, 0, -0.25 * curve);
      rig.rightLeg.rotation.set(0.32 * curve, 0, 0.25 * curve);
      if (rig.vaultCoreMesh) rig.vaultCoreMesh.scale.setScalar(1.1 + curve * 0.85);
      if (rig.vaultAddonGroup) {
        const spinAddon = rig.vaultAddonKind === 'halo_rings' || rig.vaultAddonKind === 'floating_orbs';
        rig.vaultAddonGroup.scale.setScalar(1.0 + curve * 0.5);
        rig.vaultAddonGroup.rotation.z = spinAddon ? time * 6.0 : 0;
      }
    }
    return;
  }

  // ---------------------------------------------------------------------------
  // YOS HIP HOP LEGEND — 10 EXCLUSIVE PRO HIP HOP ANIMATIONS
  // ---------------------------------------------------------------------------
  if (state.studioAnim === 'hiphop_idle') {
    // 1. HIP HOP IDLE — 108 BPM Streetwear Head Nod + Asymmetric Swagger Stance
    const beat = Math.sin(time * 3.6);
    const sway = Math.sin(time * 1.8);
    rig.body.position.set(0, 1.03 + Math.abs(beat) * 0.022 - rig.landSquash, 0);
    rig.body.rotation.set(0.03, -0.14 + sway * 0.05, 0);
    rig.head.rotation.set(0.06 + Math.max(0, beat) * 0.08, 0.14 + sway * 0.08, sway * 0.04);
    rig.leftArm.rotation.set(-0.34 + beat * 0.04, 0, -0.22);
    rig.rightArm.rotation.set(-0.78 - beat * 0.04, 0, 0.16);
    rig.leftLeg.rotation.set(-0.08, 0, -0.04);
    rig.rightLeg.rotation.set(0.1, 0, 0.04);
    return;
  }

  if (state.studioAnim === 'street_walk') {
    // 2. STREET WALK — Confident Streetwear Swagger Groove Walk
    const w = Math.sin(time * 5.8);
    rig.body.position.set(0, 1.04 + Math.abs(Math.cos(time * 5.8)) * 0.042, 0);
    rig.body.rotation.set(0.05, w * 0.065, w * 0.03);
    rig.head.rotation.set(0.04 + Math.sin(time * 11.6) * 0.035, -w * 0.05, 0);
    rig.leftLeg.rotation.set(w * 0.56, 0, 0);
    rig.rightLeg.rotation.set(-w * 0.56, 0, 0);
    rig.leftArm.rotation.set(-w * 0.44 - 0.15, 0, -0.18);
    rig.rightArm.rotation.set(w * 0.44 - 0.18, 0, 0.16);
    return;
  }

  if (state.studioAnim === 'legend_run') {
    // 3. LEGEND RUN — Dynamic Athletic Street Sprint with Trailing Straps
    const s = Math.sin(time * 10.8);
    rig.body.position.set(0, 1.03 + Math.abs(Math.cos(time * 10.8)) * 0.088, 0);
    rig.body.rotation.set(0.32, s * 0.08, 0);
    rig.head.rotation.set(-0.14, 0, 0);
    rig.leftLeg.rotation.set(s * 0.92, 0, 0);
    rig.rightLeg.rotation.set(-s * 0.92, 0, 0);
    rig.leftArm.rotation.set(-s * 0.86, 0, -0.24);
    rig.rightArm.rotation.set(s * 0.72 - 0.4, 0, 0.2);
    return;
  }

  if (state.studioAnim === 'style_jump') {
    // 4. STYLE JUMP — Stylish Mid-Air Sneaker Tuck & Raised Arm Freeze
    const hop = Math.abs(Math.sin(time * 3.3));
    rig.body.position.set(0, 1.06 + hop * 0.88, 0);
    rig.body.rotation.set(-0.08 + hop * 0.18, Math.sin(time * 1.6) * 0.26, 0);
    rig.head.rotation.set(-0.06, Math.sin(time * 1.6) * 0.12, 0);
    rig.leftLeg.rotation.set(-0.74 * hop, 0, -0.12 * hop);
    rig.rightLeg.rotation.set(0.42 * hop, 0, 0.1 * hop);
    rig.leftArm.rotation.set(-0.72, 0, -0.62 * hop);
    rig.rightArm.rotation.set(-1.95 * hop - 0.45, 0, 0.48 * hop);
    return;
  }

  if (state.studioAnim === 'clean_landing') {
    // 5. CLEAN LANDING — Low Three-Point B-Boy Impact Crouch & Bounce Recover
    const cyc = (time * 0.85) % 1;
    const hit = cyc < 0.4 ? Math.sin((cyc / 0.4) * Math.PI * 0.5) : 1 - (cyc - 0.4) / 0.6;
    rig.body.position.set(0, 1.02 - hit * 0.34, 0);
    rig.body.rotation.set(0.36 * hit, -0.22 * hit, 0);
    rig.head.rotation.set(-0.18 * hit, 0.18 * hit, 0);
    rig.leftLeg.rotation.set(-0.92 * hit, 0, -0.14 * hit);
    rig.rightLeg.rotation.set(0.54 * hit, 0, 0.12 * hit);
    rig.leftArm.rotation.set(-0.35 - hit * 0.5, 0, -0.42 * hit);
    rig.rightArm.rotation.set(-1.12 + hit * 0.85, 0, 0.35 * hit);
    return;
  }

  if (state.studioAnim === 'weapon_inspect') {
    // 6. WEAPON INSPECT — Tilts Weapon Across Chest & Checks Golden Wrist Bling
    const scan = Math.sin(time * 1.5);
    rig.body.position.set(0, 1.03 + Math.sin(time * 1.8) * 0.015, 0);
    rig.body.rotation.set(0.02, -0.24 + scan * 0.16, 0);
    rig.head.rotation.set(0.14, 0.22 + scan * 0.1, 0);
    rig.rightArm.rotation.set(-1.32 + scan * 0.14, 0, -0.34);
    rig.leftArm.rotation.set(-1.18, 0, -0.16);
    rig.leftLeg.rotation.set(-0.08, 0, 0);
    rig.rightLeg.rotation.set(0.08, 0, 0);
    return;
  }

  if (state.studioAnim === 'yos_dance') {
    // 7. YOS DANCE — Rhythmic Hip Hop Toprock Bounce, Footwork & Arm Pops
    const beat = Math.sin(time * 7.2);
    const step = Math.sin(time * 3.6);
    rig.body.position.set(step * 0.06, 1.01 + Math.abs(beat) * 0.075, 0);
    rig.body.rotation.set(0.08 + beat * 0.06, step * 0.28, step * 0.06);
    rig.head.rotation.set(beat * 0.12, -step * 0.18, beat * 0.08);
    rig.leftArm.rotation.set(-1.05 + beat * 0.42, 0, -0.58 - step * 0.32);
    rig.rightArm.rotation.set(-1.05 - beat * 0.42, 0, 0.58 - step * 0.32);
    rig.leftLeg.rotation.set(Math.max(0, step) * 0.52 - 0.14, 0, -0.1);
    rig.rightLeg.rotation.set(Math.max(0, -step) * 0.52 - 0.14, 0, 0.1);
    return;
  }

  if (state.studioAnim === 'king_victory') {
    // 8. KING VICTORY — Tips Snapback Cap Brim + Strikes Regal Y King Stance
    const beat = Math.sin(time * 2.2);
    rig.body.position.set(0, 1.08 + beat * 0.028, 0);
    rig.body.rotation.set(-0.04, 0.18 + Math.sin(time * 0.8) * 0.08, 0);
    rig.head.rotation.set(0.08, -0.14, 0);
    rig.rightArm.rotation.set(-2.08 + Math.sin(time * 2.0) * 0.05, 0, -0.34);
    rig.leftArm.rotation.set(-0.42, 0, -0.45);
    rig.leftLeg.rotation.set(-0.12, 0, -0.06);
    rig.rightLeg.rotation.set(0.14, 0, 0.06);
    return;
  }

  if (state.studioAnim === 'god_mode_transform') {
    // 9. GOD MODE TRANSFORMATION — Power Crouch Charge -> Royal Levitation & Aura Burst
    const cyc = (time * 0.72) % 1;
    if (cyc < 0.42) {
      const ch = cyc / 0.42;
      rig.body.position.set(0, 1.02 - ch * 0.22, 0);
      rig.body.rotation.set(0.28 * ch, 0, 0);
      rig.head.rotation.set(0.22 * ch, 0, 0);
      rig.leftArm.rotation.set(-0.95 * ch, 0, 0.35 * ch);
      rig.rightArm.rotation.set(-0.95 * ch, 0, -0.35 * ch);
      rig.leftLeg.rotation.set(-0.48 * ch, 0, 0);
      rig.rightLeg.rotation.set(0.35 * ch, 0, 0);
    } else {
      const burst = Math.sin(((cyc - 0.42) / 0.58) * Math.PI);
      rig.body.position.set(0, 1.06 + burst * 0.42, 0);
      rig.body.rotation.set(-0.1 * burst, Math.sin(time * 2.2) * 0.22, 0);
      rig.head.rotation.set(-0.22 * burst, 0, 0);
      rig.leftArm.rotation.set(-0.55, 0, -1.45 * burst - 0.2);
      rig.rightArm.rotation.set(-0.55, 0, 1.45 * burst + 0.2);
      rig.leftLeg.rotation.set(-0.22 * burst, 0, -0.1);
      rig.rightLeg.rotation.set(0.22 * burst, 0, 0.1);
    }
    return;
  }

  if (state.studioAnim === 'five_style_showcase') {
    // 10. FIVE STYLE SHOWCASE — Smooth 360° Runway Turnaround Highlighting Cap, Chain, Jacket & Sneakers
    const turn = time * 1.15;
    rig.body.position.set(0, 1.04 + Math.sin(time * 2.4) * 0.025, 0);
    rig.body.rotation.set(0, turn, 0);
    rig.head.rotation.set(0.03, Math.sin(time * 1.8) * 0.12, 0);
    rig.leftArm.rotation.set(-0.44 + Math.sin(time * 2.2) * 0.06, 0, -0.32);
    rig.rightArm.rotation.set(-0.62 - Math.sin(time * 2.2) * 0.06, 0, 0.28);
    rig.leftLeg.rotation.set(-0.08, 0, -0.05);
    rig.rightLeg.rotation.set(0.1, 0, 0.05);
    return;
  }

  if (state.studioAnim === 'ban_zero_idle' || (state.lobbyIdle && !state.studioAnim && rig.isBanZero)) {
    // 1. BAN ZERO IDLE — Royal Cyber Overlord Stance + Periodic Wrist Appeal Check
    const breath = Math.sin(time * 1.6);
    const holoCheck = Math.sin(time * 0.65) > 0.35;
    rig.body.position.y = 1.06 + breath * 0.022 - rig.landSquash;
    rig.body.rotation.y = -0.1 + Math.sin(time * 0.45) * 0.05;
    rig.body.rotation.x = 0;
    rig.head.rotation.y = 0.1 + Math.sin(time * 0.68) * 0.12;
    rig.head.rotation.x = holoCheck ? 0.12 : Math.sin(time * 1.05) * 0.02;
    rig.leftArm.rotation.x = holoCheck ? -1.16 : -0.32 + breath * 0.03;
    rig.leftArm.rotation.z = -0.18;
    rig.rightArm.rotation.x = -0.82 + breath * 0.03;
    rig.rightArm.rotation.z = 0.16;
    rig.leftLeg.rotation.x = -0.08;
    rig.rightLeg.rotation.x = 0.08;
    stabilizeCarriedWeapon(rig, -0.22, 0.08, 0);
    return;
  }

  if (state.studioAnim === 'hacker_walk') {
    // 2. HACKER WALK — Confident Cyber Walk While Scanning Holographic Wrist Terminal
    const w = Math.sin(time * 6.2);
    rig.body.position.y = 1.05 + Math.abs(Math.cos(time * 6.2)) * 0.042;
    rig.body.rotation.x = 0.07;
    rig.body.rotation.y = w * 0.045;
    rig.leftLeg.rotation.x = w * 0.56;
    rig.rightLeg.rotation.x = -w * 0.56;
    rig.leftArm.rotation.x = -1.14 + w * 0.08;
    rig.leftArm.rotation.z = -0.16;
    rig.rightArm.rotation.x = -w * 0.45;
    rig.rightArm.rotation.z = 0.14;
    rig.head.rotation.y = 0.14 + Math.sin(time * 1.4) * 0.1;
    rig.head.rotation.x = 0.12;
    return;
  }

  if (state.studioAnim === 'glitch_run') {
    // 3. GLITCH RUN — Explosive Low-Leaning Cyber Sprint With Digital Stutter Surge
    const s = Math.sin(time * 11.5);
    rig.body.position.y = 1.04 + Math.abs(Math.cos(time * 11.5)) * 0.092;
    rig.body.rotation.x = 0.34;
    rig.body.rotation.y = s * 0.085;
    rig.leftLeg.rotation.x = s * 0.94;
    rig.rightLeg.rotation.x = -s * 0.94;
    rig.leftArm.rotation.x = -s * 0.88;
    rig.leftArm.rotation.z = -0.26;
    rig.rightArm.rotation.x = -1.45 + s * 0.16;
    rig.rightArm.rotation.z = 0.18;
    rig.head.rotation.x = -0.14;
    return;
  }

  if (state.studioAnim === 'shadow_jump') {
    // 4. SHADOW JUMP — Weightless Shadow-Leap Hover with Flared Coat
    const hop = Math.abs(Math.sin(time * 3.4));
    rig.body.position.y = 1.06 + hop * 0.92;
    rig.body.rotation.x = -0.08 + hop * 0.18;
    rig.body.rotation.y = Math.sin(time * 1.5) * 0.24;
    rig.leftLeg.rotation.x = -0.68 * hop;
    rig.rightLeg.rotation.x = 0.46 * hop;
    rig.leftArm.rotation.x = -0.88;
    rig.leftArm.rotation.z = -0.52 * hop;
    rig.rightArm.rotation.x = -1.24;
    rig.rightArm.rotation.z = 0.42 * hop;
    return;
  }

  if (state.studioAnim === 'system_error') {
    // 5. SYSTEM ERROR — Sudden Digital Glitch Tremor, Hand-to-Helmet Visor Diagnostic
    const jitter = Math.sin(time * 36) * 0.04;
    rig.body.position.y = 1.03 + Math.abs(Math.sin(time * 8)) * 0.025;
    rig.body.rotation.x = 0.09 + jitter;
    rig.body.rotation.y = Math.sin(time * 14) * 0.14;
    rig.head.rotation.z = Math.sin(time * 22) * 0.18;
    rig.head.rotation.y = Math.cos(time * 18) * 0.22;
    rig.leftArm.rotation.x = -1.75 + jitter * 2;
    rig.leftArm.rotation.z = 0.22;
    rig.rightArm.rotation.x = -1.1 + jitter;
    rig.rightArm.rotation.z = 0.42;
    rig.leftLeg.rotation.x = -0.14;
    rig.rightLeg.rotation.x = 0.12;
    return;
  }

  if (state.studioAnim === 'unbanned_victory' || (state.studioAnim === 'victory' && rig.isBanZero)) {
    // 6. UNBANNED VICTORY — Sovereign Ascension + Light Burst Crown
    rig.body.position.y = 1.24 + Math.sin(time * 2.0) * 0.055;
    rig.body.rotation.y = Math.sin(time * 0.85) * 0.22;
    rig.body.rotation.x = -0.08;
    rig.leftArm.rotation.x = -0.62;
    rig.leftArm.rotation.z = -1.65 + Math.sin(time * 2.5) * 0.12;
    rig.rightArm.rotation.x = -0.62;
    rig.rightArm.rotation.z = 1.65 - Math.sin(time * 2.5) * 0.12;
    rig.leftLeg.rotation.x = -0.16;
    rig.rightLeg.rotation.x = 0.14;
    rig.head.rotation.x = -0.14;
    return;
  }

  if (state.studioAnim === 'final_appeal' || state.emote === 'emote_unbanned') {
    // 7. FINAL APPEAL EMOTE / UNBANNED — Summons Appeal Console & Shatters Ban Rings
    const pulse = Math.sin(time * 4.2);
    rig.body.position.y = 1.12 + Math.sin(time * 2.2) * 0.04;
    rig.body.rotation.y = Math.sin(time * 1.1) * 0.16;
    rig.body.rotation.x = -0.06;
    rig.head.rotation.x = -0.08;
    rig.head.rotation.y = 0.12;
    rig.leftArm.rotation.x = -1.24 + pulse * 0.12;
    rig.leftArm.rotation.z = -0.22;
    rig.rightArm.rotation.x = -1.52 - pulse * 0.24;
    rig.rightArm.rotation.z = 0.45 + pulse * 0.18;
    rig.leftLeg.rotation.x = -0.12;
    rig.rightLeg.rotation.x = 0.12;
    return;
  }

  if (state.studioAnim === 'victory') {
    if (rig.isPhantomHood) {
      // PHANTOM HOOD VICTORY — Confident Cyber-Arm Raise & Coat Flare
      rig.body.position.y = 1.05 + Math.sin(time * 1.6) * 0.022;
      rig.body.rotation.y = 0.18 + Math.sin(time * 0.5) * 0.05;
      rig.body.rotation.x = -0.04;
      rig.leftArm.rotation.x = -1.18;
      rig.leftArm.rotation.z = -0.28;
      rig.rightArm.rotation.x = -0.42;
      rig.rightArm.rotation.z = 0.18;
      rig.leftLeg.rotation.x = -0.09;
      rig.rightLeg.rotation.x = 0.09;
      rig.head.rotation.y = -0.12;
      rig.head.rotation.x = -0.05;
      return;
    }
    if (rig.isPhantomElite) {
      // PHANTOM VICTORY — Dignified Sovereign Silent Salute (Zero spinning, crisp poise)
      rig.body.position.y = 1.07 + Math.sin(time * 1.5) * 0.025;
      rig.body.rotation.y = 0.24 + Math.sin(time * 0.6) * 0.06;
      rig.body.rotation.x = -0.03;
      rig.leftArm.rotation.x = -1.05;
      rig.leftArm.rotation.z = -0.22;
      rig.rightArm.rotation.x = -0.45;
      rig.rightArm.rotation.z = 0.16;
      rig.leftLeg.rotation.x = -0.08;
      rig.rightLeg.rotation.x = 0.08;
      rig.head.rotation.y = -0.18;
      rig.head.rotation.x = -0.06;
      return;
    }
    if (rig.isBloodbyte) {
      // WAR VICTORY — Colossal Warlord Ascension with Flares & Crimson Crest
      rig.body.position.y = 1.2 + Math.sin(time * 2.1) * 0.05;
      rig.body.rotation.y = Math.sin(time * 0.9) * 0.2;
      rig.body.rotation.x = -0.06;
      rig.leftArm.rotation.x = -0.85;
      rig.leftArm.rotation.z = -1.35 + Math.sin(time * 2.6) * 0.1;
      rig.rightArm.rotation.x = -2.25;
      rig.rightArm.rotation.z = 0.65;
      rig.leftLeg.rotation.x = -0.14;
      rig.rightLeg.rotation.x = 0.12;
      rig.head.rotation.x = -0.12;
      return;
    }
    if (rig.isNullX) {
      // GOD VICTORY — Supreme Hacker Ascension + Colossal Electronic Crown
      rig.body.position.y = 1.24 + Math.sin(time * 1.9) * 0.06;
      rig.body.rotation.y = Math.sin(time * 0.85) * 0.24;
      rig.body.rotation.x = -0.08;
      rig.leftArm.rotation.x = -0.55;
      rig.leftArm.rotation.z = -1.72 + Math.sin(time * 2.4) * 0.1;
      rig.rightArm.rotation.x = -0.55;
      rig.rightArm.rotation.z = 1.72 - Math.sin(time * 2.4) * 0.1;
      rig.leftLeg.rotation.x = -0.18;
      rig.rightLeg.rotation.x = 0.14;
      rig.head.rotation.x = -0.14;
      return;
    }
    if (rig.isChronovex) {
      // ETERNAL VICTORY — Sovereign Master of Time Ascension (slow-motion cosmic poise + Giant Time Crown)
      rig.body.position.y = 1.24 + Math.sin(time * 1.75) * 0.06;
      rig.body.rotation.y = Math.sin(time * 0.8) * 0.22;
      rig.body.rotation.x = -0.07;
      rig.leftArm.rotation.x = -0.62;
      rig.leftArm.rotation.z = -1.62 + Math.sin(time * 2.2) * 0.1;
      rig.rightArm.rotation.x = -0.62;
      rig.rightArm.rotation.z = 1.62 - Math.sin(time * 2.2) * 0.1;
      rig.leftLeg.rotation.x = -0.18 + Math.sin(time * 1.75) * 0.04;
      rig.rightLeg.rotation.x = 0.16 - Math.sin(time * 1.75) * 0.04;
      rig.head.rotation.x = -0.14;
      return;
    }
    if (rig.isInfernusDragon) {
      // KING VICTORY — Eternal Dragon King Winged Sovereign Ascension
      rig.body.position.y = 1.2 + Math.sin(time * 2.5) * 0.065;
      rig.body.rotation.y = Math.sin(time * 1.1) * 0.24;
      rig.body.rotation.x = -0.09;
      rig.leftArm.rotation.x = -0.45;
      rig.leftArm.rotation.z = -1.68 + Math.sin(time * 3.8) * 0.14;
      rig.rightArm.rotation.x = -0.45;
      rig.rightArm.rotation.z = 1.68 - Math.sin(time * 3.8) * 0.14;
      rig.leftLeg.rotation.x = -0.2 + Math.sin(time * 2.5) * 0.05;
      rig.rightLeg.rotation.x = 0.2 - Math.sin(time * 2.5) * 0.05;
      rig.head.rotation.x = -0.16;
      return;
    }
    if (rig.isOmegaVoid) {
      // LEGENDARY VICTORY — Sovereign Cosmic Ascension
      rig.body.position.y = 1.22 + Math.sin(time * 2.4) * 0.075;
      rig.body.rotation.y = Math.sin(time * 1.2) * 0.28;
      rig.body.rotation.x = -0.1;
      rig.leftArm.rotation.x = -0.55;
      rig.leftArm.rotation.z = -1.78 + Math.sin(time * 3.4) * 0.12;
      rig.rightArm.rotation.x = -0.55;
      rig.rightArm.rotation.z = 1.78 - Math.sin(time * 3.4) * 0.12;
      rig.leftLeg.rotation.x = -0.22 + Math.sin(time * 2.4) * 0.05;
      rig.rightLeg.rotation.x = 0.18 - Math.sin(time * 2.4) * 0.05;
      rig.head.rotation.x = -0.16;
      return;
    }
    if (rig.isSkeletonGod) {
      // Exclusive Mythic Ascension Victory Pose
      rig.body.position.y = 1.16 + Math.sin(time * 2.8) * 0.08;
      rig.body.rotation.y = Math.sin(time * 1.5) * 0.35;
      rig.body.rotation.x = -0.08;
      rig.leftArm.rotation.x = -0.42;
      rig.leftArm.rotation.z = -1.95 + Math.sin(time * 4.2) * 0.14;
      rig.rightArm.rotation.x = -0.42;
      rig.rightArm.rotation.z = 1.95 - Math.sin(time * 4.2) * 0.14;
      rig.leftLeg.rotation.x = -0.18 + Math.sin(time * 2.8) * 0.06;
      rig.rightLeg.rotation.x = 0.24 - Math.sin(time * 2.8) * 0.06;
      rig.head.rotation.x = -0.14;
      return;
    }
    rig.body.position.y = 1.02 + Math.abs(Math.sin(time * 6.5)) * 0.18;
    rig.body.rotation.y = Math.sin(time * 3.2) * 0.4;
    rig.leftArm.rotation.x = -0.3;
    rig.leftArm.rotation.z = -2.35 + Math.sin(time * 8) * 0.25;
    rig.rightArm.rotation.x = -0.3;
    rig.rightArm.rotation.z = 2.35 - Math.sin(time * 8) * 0.25;
    rig.leftLeg.rotation.x = Math.sin(time * 6.5) * 0.28;
    rig.rightLeg.rotation.x = -Math.sin(time * 6.5) * 0.28;
    return;
  }

  if (state.studioAnim === 'rewind') {
    // TIME REWIND — Temporal reverse-walk & sweeping hand-clock gesture
    const revWave = Math.sin(time * 4.2);
    rig.body.position.y = 1.12 + Math.sin(time * 2.4) * 0.04;
    rig.body.rotation.y = -time * 0.85;
    rig.body.rotation.x = -0.1;
    rig.head.rotation.x = -0.12;
    rig.leftArm.rotation.x = -1.25 - revWave * 0.25;
    rig.leftArm.rotation.z = -0.65 - revWave * 0.2;
    rig.rightArm.rotation.x = -1.42 + revWave * 0.25;
    rig.rightArm.rotation.z = 0.65 + revWave * 0.2;
    rig.leftLeg.rotation.x = -revWave * 0.42;
    rig.rightLeg.rotation.x = revWave * 0.42;
    return;
  }

  if (state.studioAnim === 'reload') {
    if (rig.isPhantomElite) {
      // WEAPON INSPECT — Sleek Phantom weapon & wrist HUD inspection
      rig.body.position.y = 1.04 + Math.sin(time * 1.6) * 0.015;
      rig.body.rotation.x = 0.02;
      rig.body.rotation.y = -0.16 + Math.sin(time * 1.1) * 0.12;
      rig.rightArm.rotation.x = -1.24 + Math.sin(time * 1.4) * 0.12;
      rig.rightArm.rotation.z = -0.22;
      rig.leftArm.rotation.x = -1.1;
      rig.leftArm.rotation.z = -0.18;
      rig.leftLeg.rotation.x = -0.06;
      rig.rightLeg.rotation.x = 0.06;
      rig.head.rotation.y = 0.12;
      return;
    }
    rig.body.position.y = 1.02 + Math.sin(time * 2.2) * 0.015;
    rig.body.rotation.x = 0.08;
    rig.body.rotation.y = 0;
    rig.rightArm.rotation.x = -1.15;
    rig.rightArm.rotation.z = 0.18;
    const cycle = (time * 1.4) % 1;
    rig.leftArm.rotation.x = -1.05 - Math.sin(cycle * Math.PI) * 0.45;
    rig.leftArm.rotation.z = -0.45 + Math.sin(cycle * Math.PI) * 0.35;
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
    return;
  }

  if (state.studioAnim === 'jump') {
    const hop = Math.abs(Math.sin(time * 3.6));
    const jumpBoost = rig.isPhantomElite ? 0.86 : rig.isChronovex ? 0.94 : rig.isInfernusDragon ? 0.92 : rig.isOmegaVoid ? 0.88 : rig.isSkeletonGod ? 0.82 : 0.72;
    const mythicalJump = rig.isPhantomElite || rig.isChronovex || rig.isInfernusDragon || rig.isOmegaVoid || rig.isSkeletonGod;
    rig.body.position.y = 1.02 + hop * jumpBoost;
    rig.body.rotation.x = mythicalJump ? -0.06 + hop * 0.16 : 0.08;
    rig.leftLeg.rotation.x = (mythicalJump ? -0.62 : -0.48) * hop;
    rig.rightLeg.rotation.x = (mythicalJump ? 0.44 : 0.38) * hop;
    rig.leftArm.rotation.x = mythicalJump ? -0.82 : -0.6;
    rig.leftArm.rotation.z = mythicalJump ? -0.45 * hop : 0;
    rig.rightArm.rotation.x = mythicalJump ? -1.18 : -1.0;
    rig.rightArm.rotation.z = mythicalJump ? 0.35 * hop : 0;
    return;
  }

  if (state.studioAnim === 'land') {
    const squash = Math.abs(Math.sin(time * 3.0)) * 0.12;
    rig.body.position.y = 0.88 - squash;
    rig.body.rotation.x = 0.24;
    rig.leftLeg.rotation.x = -0.58;
    rig.rightLeg.rotation.x = 0.42;
    rig.leftArm.rotation.x = -0.35;
    rig.leftArm.rotation.z = -0.34;
    rig.rightArm.rotation.x = -0.45;
    rig.rightArm.rotation.z = 0.34;
    rig.head.rotation.x = -0.12;
    return;
  }

  if (state.studioAnim === 'crouch') {
    rig.body.position.y = 0.76 + Math.sin(time * 1.8) * 0.012;
    rig.body.rotation.x = 0.22;
    rig.leftLeg.rotation.x = -0.62;
    rig.rightLeg.rotation.x = 0.48;
    rig.leftArm.rotation.x = -0.55;
    rig.leftArm.rotation.z = -0.18;
    rig.rightArm.rotation.x = -1.08;
    rig.rightArm.rotation.z = 0.14;
    rig.head.rotation.x = -0.14;
    return;
  }

  if (state.studioAnim === 'aim') {
    rig.body.position.y = 1.02 + Math.sin(time * 1.5) * 0.01;
    rig.body.rotation.y = 0.34;
    rig.body.rotation.x = 0.05;
    rig.leftArm.rotation.x = -1.28;
    rig.leftArm.rotation.z = -0.34;
    rig.rightArm.rotation.x = -1.42;
    rig.rightArm.rotation.z = -0.12;
    rig.leftLeg.rotation.x = -0.12;
    rig.rightLeg.rotation.x = 0.14;
    rig.head.rotation.y = -0.26;
    return;
  }

  if (state.studioAnim === 'switch') {
    const sw = Math.sin(time * 4.5);
    rig.body.position.y = 1.03 + Math.sin(time * 2.0) * 0.014;
    rig.body.rotation.y = -0.15 + sw * 0.14;
    rig.rightArm.rotation.x = -0.85 - Math.max(0, sw) * 0.65;
    rig.rightArm.rotation.z = 0.22;
    rig.leftArm.rotation.x = -0.95;
    rig.leftArm.rotation.z = -0.2;
    rig.leftLeg.rotation.x = -0.06;
    rig.rightLeg.rotation.x = 0.06;
    return;
  }

  if (state.studioAnim === 'slide') {
    rig.body.position.y = 0.56;
    rig.body.rotation.x = -0.42;
    rig.leftLeg.rotation.x = -1.15;
    rig.rightLeg.rotation.x = 0.55;
    rig.leftArm.rotation.x = -0.4;
    rig.rightArm.rotation.x = -1.1;
    rig.head.rotation.x = 0.35;
    return;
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
      rig.body.position.y = 1.02;
      rig.body.rotation.x = 0.24;
      rig.leftArm.rotation.x = -2.42;
      rig.rightArm.rotation.x = -2.42;
      rig.leftLeg.rotation.x = -0.32;
      rig.rightLeg.rotation.x = 0.22;
    }
    return;
  }

  if (state.emote) {
    if (state.emote === 'emote_cyber_arm_holo') {
      // CYBER ARM CHECK — Raises glowing purple mechanical left arm forward, flexes fingers, projects hologram
      rig.body.position.y = 1.03 + Math.sin(time * 1.7) * 0.018;
      rig.body.rotation.y = Math.sin(time * 0.7) * 0.07;
      rig.body.rotation.x = 0.02;
      rig.head.rotation.x = 0.14;
      rig.head.rotation.y = 0.18;
      rig.leftArm.rotation.x = -1.24 + Math.sin(time * 2.2) * 0.05;
      rig.leftArm.rotation.z = -0.14;
      rig.rightArm.rotation.x = -0.22;
      rig.rightArm.rotation.z = 0.14;
      rig.leftLeg.rotation.x = -0.07;
      rig.rightLeg.rotation.x = 0.07;
      return;
    }
    if (state.emote === 'emote_ghost_protocol') {
      // GHOST PROTOCOL — Opens sleek wrist hologram, reveals Phantom symbol behind, shadow-phases cleanly & returns
      rig.body.position.y = 1.05 + Math.sin(time * 1.8) * 0.025;
      rig.body.rotation.y = Math.sin(time * 0.8) * 0.08;
      rig.body.rotation.x = 0.03;
      rig.head.rotation.x = 0.12;
      rig.head.rotation.y = 0.14;
      rig.leftArm.rotation.x = -1.18;
      rig.leftArm.rotation.z = -0.15;
      rig.rightArm.rotation.x = -0.35;
      rig.rightArm.rotation.z = 0.12;
      rig.leftLeg.rotation.x = -0.08;
      rig.rightLeg.rotation.x = 0.08;
      return;
    }
    if (state.emote === 'emote_total_domination') {
      // TOTAL DOMINATION — Slams holographic war console, unleashing crimson shockwave & flaring mech wings!
      const slam = Math.sin(time * 4.5);
      rig.body.position.y = 1.1 + Math.abs(slam) * 0.05;
      rig.body.rotation.x = 0.08;
      rig.body.rotation.y = Math.sin(time * 1.1) * 0.1;
      rig.head.rotation.x = -0.08;
      rig.leftArm.rotation.x = -0.95;
      rig.leftArm.rotation.z = -0.45;
      rig.rightArm.rotation.x = -1.35 - Math.max(0, slam) * 0.35;
      rig.rightArm.rotation.z = 0.22;
      rig.leftLeg.rotation.x = -0.14;
      rig.rightLeg.rotation.x = 0.14;
      return;
    }
    if (state.emote === 'emote_take_control') {
      // TAKE CONTROL — Outstretched Hacker Command Hand + Floating Terminal + Swirling Energy
      const w = Math.sin(time * 3.8);
      rig.body.position.y = 1.14 + Math.sin(time * 2.2) * 0.04;
      rig.body.rotation.y = Math.sin(time * 0.9) * 0.14;
      rig.body.rotation.x = -0.06;
      rig.head.rotation.x = -0.06;
      rig.head.rotation.y = Math.sin(time * 1.5) * 0.14;
      rig.leftArm.rotation.x = -1.18 + w * 0.12;
      rig.leftArm.rotation.z = -0.35;
      rig.rightArm.rotation.x = -1.42 - w * 0.16;
      rig.rightArm.rotation.z = 0.28 + w * 0.1;
      rig.leftLeg.rotation.x = -0.12;
      rig.rightLeg.rotation.x = 0.1;
      return;
    }
    if (state.emote === 'emote_stop_universe') {
      // STOP THE UNIVERSE — Levitate imperially, arms outstretched freezing time while giant clock awakens behind
      rig.body.position.y = 1.18 + Math.sin(time * 1.2) * 0.03;
      rig.body.rotation.y = Math.sin(time * 0.6) * 0.12;
      rig.body.rotation.x = -0.08;
      rig.head.rotation.x = -0.15;
      rig.leftArm.rotation.x = -1.35;
      rig.leftArm.rotation.z = -1.15;
      rig.rightArm.rotation.x = -1.35;
      rig.rightArm.rotation.z = 1.15;
      rig.leftLeg.rotation.x = -0.16;
      rig.rightLeg.rotation.x = 0.14;
      return;
    }
    if (state.emote === 'emote_time_rewind') {
      // TIME REWIND EMOTE — Reverse temporal spin & dial command
      const revWave = Math.sin(time * 4.2);
      rig.body.position.y = 1.14 + Math.sin(time * 2.4) * 0.04;
      rig.body.rotation.y = -time * 1.1;
      rig.body.rotation.x = -0.09;
      rig.head.rotation.x = -0.12;
      rig.leftArm.rotation.x = -1.25 - revWave * 0.25;
      rig.leftArm.rotation.z = -0.65 - revWave * 0.2;
      rig.rightArm.rotation.x = -1.42 + revWave * 0.25;
      rig.rightArm.rotation.z = 0.65 + revWave * 0.2;
      rig.leftLeg.rotation.x = -revWave * 0.36;
      rig.rightLeg.rotation.x = revWave * 0.36;
      return;
    }
    if (state.emote === 'emote_dragon_roar') {
      // DRAGON ROAR — Head tilted skyward, wings & clawed arms thrown wide in primal roar
      const roarPulse = Math.sin(time * 9.0) * 0.04;
      rig.body.position.y = 1.06 + Math.sin(time * 3.0) * 0.03;
      rig.body.rotation.y = Math.sin(time * 2.2) * 0.14;
      rig.body.rotation.x = -0.24 + roarPulse;
      rig.head.rotation.x = -0.44 - roarPulse;
      rig.head.rotation.y = Math.sin(time * 4.5) * 0.12;
      rig.leftArm.rotation.x = -0.62;
      rig.leftArm.rotation.z = -1.42 + roarPulse * 2;
      rig.rightArm.rotation.x = -0.62;
      rig.rightArm.rotation.z = 1.42 - roarPulse * 2;
      rig.leftLeg.rotation.x = -0.18;
      rig.rightLeg.rotation.x = 0.22;
      return;
    }
    if (state.emote === 'emote_flame_transform') {
      // FLAME TRANSFORMATION — Levitating surge with dragon wings flared & fiery spiral ring
      const surgeWave = Math.sin(time * 3.4);
      rig.body.position.y = 1.2 + Math.sin(time * 2.8) * 0.07;
      rig.body.rotation.y = time * 1.65;
      rig.body.rotation.x = -0.08 + surgeWave * 0.06;
      rig.head.rotation.x = -0.22;
      rig.leftArm.rotation.x = -1.45 - surgeWave * 0.28;
      rig.leftArm.rotation.z = -0.95 + surgeWave * 0.4;
      rig.rightArm.rotation.x = -1.45 - surgeWave * 0.28;
      rig.rightArm.rotation.z = 0.95 - surgeWave * 0.4;
      rig.leftLeg.rotation.x = -0.22;
      rig.rightLeg.rotation.x = 0.18;
      return;
    }
    if (state.emote === 'emote_universe_collapse') {
      // UNIVERSE COLLAPSE — Levitate, gather cosmic singularity sphere overhead, crush inward
      const cycle = Math.sin(time * 3.2);
      rig.body.position.y = 1.18 + Math.sin(time * 2.5) * 0.08;
      rig.body.rotation.y = Math.sin(time * 1.4) * 0.3;
      rig.body.rotation.x = -0.06 + cycle * 0.08;
      rig.leftArm.rotation.x = -1.75 - cycle * 0.35;
      rig.leftArm.rotation.z = -0.65 + cycle * 0.45;
      rig.rightArm.rotation.x = -1.75 - cycle * 0.35;
      rig.rightArm.rotation.z = 0.65 - cycle * 0.45;
      rig.leftLeg.rotation.x = -0.22;
      rig.rightLeg.rotation.x = 0.16;
      rig.head.rotation.x = -0.18;
      return;
    }
    if (state.emote === 'emote_yos_legend_dance') {
      // YOS LEGEND DANCE — Pro Hip Hop Groove, Footwork Step & Arm Pops
      const beat = Math.sin(time * 7.2);
      const step = Math.sin(time * 3.6);
      rig.body.position.set(step * 0.06, 1.01 + Math.abs(beat) * 0.075, 0);
      rig.body.rotation.set(0.08 + beat * 0.06, step * 0.28, step * 0.06);
      rig.head.rotation.set(beat * 0.12, -step * 0.18, beat * 0.08);
      rig.leftArm.rotation.set(-1.05 + beat * 0.42, 0, -0.58 - step * 0.32);
      rig.rightArm.rotation.set(-1.05 - beat * 0.42, 0, 0.58 - step * 0.32);
      rig.leftLeg.rotation.set(Math.max(0, step) * 0.52 - 0.14, 0, -0.1);
      rig.rightLeg.rotation.set(Math.max(0, -step) * 0.52 - 0.14, 0, 0.1);
      return;
    }
    if (state.emote === 'emote_the_king_pose') {
      // THE KING POSE — Touches Cap Brim & Ignites Golden 'Y' Behind Character
      const beat = Math.sin(time * 2.2);
      rig.body.position.set(0, 1.07 + beat * 0.025, 0);
      rig.body.rotation.set(-0.04, 0.18 + Math.sin(time * 0.8) * 0.08, 0);
      rig.head.rotation.set(0.08, -0.14, 0);
      rig.rightArm.rotation.set(-2.08 + Math.sin(time * 2.0) * 0.05, 0, -0.34);
      rig.leftArm.rotation.set(-0.42, 0, -0.45);
      rig.leftLeg.rotation.set(-0.12, 0, -0.06);
      rig.rightLeg.rotation.set(0.14, 0, 0.06);
      return;
    }
    rig.body.position.y = 1.02 + Math.abs(Math.sin(time * 7)) * 0.24;
    rig.body.rotation.y =
      state.emote === 'emote_cosmic_spin' || state.emote === 'emote_reality_surge'
        ? time * 5.2
        : Math.sin(time * 5) * 0.45;
    rig.leftArm.rotation.z = -2.1 + Math.sin(time * 10) * 0.35;
    rig.rightArm.rotation.z = 2.1 - Math.sin(time * 10) * 0.35;
    rig.leftLeg.rotation.x = Math.sin(time * 8) * 0.4;
    rig.rightLeg.rotation.x = -Math.sin(time * 8) * 0.4;
    return;
  }

  rig.body.rotation.y = 0;
  rig.body.rotation.x = 0;
  rig.body.rotation.z = 0;
  rig.leftArm.rotation.z = 0;
  rig.rightArm.rotation.z = 0;

  if (state.lobbyIdle && (!state.studioAnim || state.studioAnim === 'idle')) {
    if (rig.isHipHop) {
      // YOS HIP HOP LEGEND IDLE — Cool Rhythmic Street Bounce & Occasional Cap-Brim Tip
      const beat = Math.sin(time * 3.6);
      const sway = Math.sin(time * 1.4);
      const capTip = Math.sin(time * 0.55) > 0.65;
      rig.body.position.y = 1.03 + Math.abs(beat) * 0.02 - rig.landSquash;
      rig.body.rotation.y = -0.12 + sway * 0.05;
      rig.head.rotation.y = 0.12 + sway * 0.08;
      rig.head.rotation.x = 0.05 + Math.max(0, beat) * 0.07;
      rig.leftArm.rotation.x = -0.32 + beat * 0.04;
      rig.leftArm.rotation.z = -0.22;
      rig.rightArm.rotation.x = capTip ? -2.02 : -0.78 - beat * 0.03;
      rig.rightArm.rotation.z = capTip ? -0.32 : 0.16;
      rig.leftLeg.rotation.x = -0.08;
      rig.rightLeg.rotation.x = 0.1;
      stabilizeCarriedWeapon(rig, -0.24, capTip ? -0.2 : 0.1, 0);
      return;
    }
    if (rig.isPhantomHood) {
      // PHANTOM HOODED WARRIOR IDLE — Faithful powerful stance matching reference art + periodic cyber holo check
      const breath = Math.sin(time * 1.5);
      const holoWin = Math.sin(time * 0.55) > 0.52;
      rig.body.position.y = 1.03 + breath * 0.014 - rig.landSquash;
      rig.body.rotation.y = Math.sin(time * 0.4) * 0.04;
      rig.head.rotation.y = Math.sin(time * 0.6) * 0.08;
      rig.head.rotation.x = holoWin ? 0.12 : 0.04 + Math.sin(time * 1.0) * 0.02;
      rig.leftArm.rotation.x = holoWin ? -1.16 : -0.16 + breath * 0.02;
      rig.leftArm.rotation.z = holoWin ? -0.16 : -0.19;
      rig.rightArm.rotation.x = -0.22 + breath * 0.02;
      rig.rightArm.rotation.z = 0.18;
      rig.leftLeg.rotation.x = -0.08;
      rig.rightLeg.rotation.x = 0.08;
      rig.leftLeg.rotation.z = -0.06;
      rig.rightLeg.rotation.z = 0.06;
      stabilizeCarriedWeapon(rig, -0.16, -0.32, 0);
      return;
    }
    if (rig.isPhantomElite) {
      // PHANTOM IDLE — Calm authoritative poise + periodic sleek wrist Digital Sign check
      const breath = Math.sin(time * 1.45);
      const signWindow = Math.sin(time * 0.72) > 0.35;
      rig.body.position.y = 1.05 + breath * 0.018 - rig.landSquash;
      rig.body.rotation.y = -0.12 + Math.sin(time * 0.45) * 0.045;
      rig.head.rotation.y = 0.12 + Math.sin(time * 0.65) * 0.1;
      rig.head.rotation.x = signWindow ? 0.12 : Math.sin(time * 1.0) * 0.02;
      rig.leftArm.rotation.x = signWindow ? -1.14 : -0.26 + breath * 0.025;
      rig.leftArm.rotation.z = signWindow ? -0.16 : -0.16;
      rig.rightArm.rotation.x = -0.78 + breath * 0.02;
      rig.rightArm.rotation.z = 0.14;
      rig.leftLeg.rotation.x = -0.07;
      rig.rightLeg.rotation.x = 0.07;
      stabilizeCarriedWeapon(rig, -0.22, 0.08, 0);
      return;
    }
    if (rig.isBloodbyte) {
      // WAR IDLE — Commanding Cyber Warlord Tactical Stance with Two-Handed Grip
      const breath = Math.sin(time * 1.8);
      rig.body.position.y = 1.06 + breath * 0.024 - rig.landSquash;
      rig.body.rotation.y = -0.12 + Math.sin(time * 0.5) * 0.05;
      rig.head.rotation.y = 0.12 + Math.sin(time * 0.75) * 0.12;
      rig.head.rotation.x = 0.02 + Math.sin(time * 1.2) * 0.02;
      rig.leftLeg.rotation.x = -0.11;
      rig.rightLeg.rotation.x = 0.09;
      applyLobbyWeaponCrossHold(rig, breath);
      return;
    }
    if (rig.isNullX) {
      // HACKER IDLE — Operates floating holographic console in front with calm supreme confidence
      const breath = Math.sin(time * 1.65);
      rig.body.position.y = 1.07 + breath * 0.026 - rig.landSquash;
      rig.body.rotation.y = Math.sin(time * 0.52) * 0.07;
      rig.head.rotation.y = Math.sin(time * 0.9) * 0.16;
      rig.head.rotation.x = 0.04 + Math.sin(time * 1.4) * 0.02;
      rig.leftArm.rotation.x = -1.06 + Math.sin(time * 3.1) * 0.06;
      rig.leftArm.rotation.z = -0.18;
      rig.rightArm.rotation.x = -1.1 + Math.cos(time * 2.8) * 0.06;
      rig.rightArm.rotation.z = 0.18;
      rig.leftLeg.rotation.x = -0.09;
      rig.rightLeg.rotation.x = 0.08;
      stabilizeCarriedWeapon(rig, -0.32, 0.06, 0);
      return;
    }
    if (rig.isChronovex) {
      // TIME IDLE — Sovereign Master of Time serene levitation poise with clean grip
      const breath = Math.sin(time * 1.4);
      rig.body.position.y = 1.08 + breath * 0.03 - rig.landSquash;
      rig.body.rotation.y = -0.1 + Math.sin(time * 0.48) * 0.06;
      rig.head.rotation.y = 0.1 + Math.sin(time * 0.46) * 0.12;
      rig.head.rotation.x = -0.04 + Math.sin(time * 0.95) * 0.02;
      rig.leftLeg.rotation.x = -0.12;
      rig.rightLeg.rotation.x = 0.1;
      applyLobbyWeaponCrossHold(rig, breath);
      return;
    }
    if (rig.isInfernusDragon) {
      // DRAGON IDLE — Imperial Dragon King heavy breathing poise with clean grip
      const breath = Math.sin(time * 1.45);
      rig.body.position.y = 1.04 + breath * 0.024 - rig.landSquash;
      rig.body.rotation.y = -0.1 + Math.sin(time * 0.5) * 0.05;
      rig.head.rotation.y = 0.1 + Math.sin(time * 0.52) * 0.12;
      rig.head.rotation.x = -0.04 + Math.sin(time * 1.05) * 0.025;
      rig.leftLeg.rotation.x = -0.08;
      rig.rightLeg.rotation.x = 0.07;
      applyLobbyWeaponCrossHold(rig, breath);
      return;
    }
    if (rig.isOmegaVoid) {
      // VOID IDLE — Weightless Sovereign Levitation + clean weapon hold
      const breath = Math.sin(time * 1.55);
      rig.body.position.y = 1.065 + breath * 0.032 - rig.landSquash;
      rig.body.rotation.y = -0.1 + Math.sin(time * 0.55) * 0.06;
      rig.head.rotation.y = 0.1 + Math.sin(time * 0.5) * 0.12;
      rig.head.rotation.x = -0.03 + Math.sin(time * 1.0) * 0.025;
      rig.leftLeg.rotation.x = -0.14;
      rig.rightLeg.rotation.x = 0.12;
      applyLobbyWeaponCrossHold(rig, breath);
      return;
    }
    if (rig.isSkeletonGod) {
      // Exclusive Commanding Sovereign Idle with clean weapon hold
      const breath = Math.sin(time * 1.65);
      rig.body.position.y = 1.035 + breath * 0.022 - rig.landSquash;
      rig.body.rotation.y = -0.1 + Math.sin(time * 0.6) * 0.05;
      rig.head.rotation.y = 0.1 + Math.sin(time * 0.55) * 0.12;
      rig.head.rotation.x = -0.04 + Math.sin(time * 1.1) * 0.025;
      rig.leftLeg.rotation.x = -0.07;
      rig.rightLeg.rotation.x = 0.06;
      applyLobbyWeaponCrossHold(rig, breath);
      return;
    }
    const breath = Math.sin(time * 1.9);
    rig.body.position.y = 1.02 + breath * 0.016 - rig.landSquash;
    rig.body.rotation.y = -0.14;
    rig.head.rotation.y = 0.14 + Math.sin(time * 0.75) * 0.12;
    rig.head.rotation.x = Math.sin(time * 1.2) * 0.03;
    rig.leftLeg.rotation.x = -0.05;
    rig.rightLeg.rotation.x = 0.05;
    applyLobbyWeaponCrossHold(rig, breath);
    return;
  }

  if (stance === 'prone') {
    rig.body.position.y = 0.28;
    rig.body.rotation.x = Math.PI * 0.46;
    const crawl = effectiveSpeed > 0.4 ? Math.sin(time * 7) * 0.38 : 0;
    rig.leftArm.rotation.x = -1.6 + crawl;
    rig.rightArm.rotation.x = -1.6 - crawl * 0.4;
    rig.leftLeg.rotation.x = -0.15 + crawl * 0.5;
    rig.rightLeg.rotation.x = -0.15 - crawl * 0.5;
    rig.head.rotation.x = -0.75;
    return;
  }

  if (stance === 'mantle') {
    rig.body.position.y = 1.22;
    rig.body.rotation.x = 0.35;
    rig.leftArm.rotation.x = -2.2;
    rig.rightArm.rotation.x = -2.1;
    rig.leftLeg.rotation.x = -0.85;
    rig.rightLeg.rotation.x = 0.15;
    return;
  }

  if (stance === 'slide') {
    rig.body.position.y = 0.56;
    rig.body.rotation.x = -0.42;
    rig.leftLeg.rotation.x = -1.15;
    rig.rightLeg.rotation.x = 0.55;
    rig.leftArm.rotation.x = -0.4;
    rig.rightArm.rotation.x = -1.1 - recoil * 0.25;
    rig.head.rotation.x = 0.35;
    stabilizeCarriedWeapon(rig, -0.08, recoil * 0.16 + 0.04, 0);
    return;
  }

  if (stance === 'swim') {
    const fastSwim = effectiveSpeed > 7.5;
    rig.body.position.y = 0.65 + Math.sin(time * (fastSwim ? 5.2 : 3.2)) * 0.08;
    rig.body.rotation.x = effectiveSpeed > 0.5 ? (fastSwim ? 1.18 : 0.9) : 0.28;
    const strokeRate = fastSwim ? 8.8 : effectiveSpeed > 0.5 ? 6.2 : 2.3;
    const stroke = Math.sin(time * strokeRate) * (effectiveSpeed > 0.5 ? 1.0 : 0.35);
    const kick = Math.sin(time * (fastSwim ? 12.0 : 7.0)) * (effectiveSpeed > 0.5 ? 0.65 : 0.22);
    rig.leftArm.rotation.x = -1.45 + stroke * 0.95;
    rig.rightArm.rotation.x = -1.45 - stroke * 0.95;
    rig.leftArm.rotation.z = -0.25 + Math.cos(time * strokeRate) * 0.18;
    rig.rightArm.rotation.z = 0.25 - Math.cos(time * strokeRate) * 0.18;
    rig.leftLeg.rotation.x = -kick;
    rig.rightLeg.rotation.x = kick;
    rig.head.rotation.x = effectiveSpeed > 0.5 ? (fastSwim ? -0.82 : -0.62) : -0.15;
    return;
  }

  rig.head.rotation.x = 0;

  if (!state.grounded) {
    rig.body.position.y = 1.02;
    if (rig.isChronovex || rig.isInfernusDragon || rig.isOmegaVoid || rig.isSkeletonGod) {
      rig.body.rotation.x = 0.1;
      rig.leftLeg.rotation.x = -0.56;
      rig.rightLeg.rotation.x = 0.42;
      rig.leftArm.rotation.x = -0.68;
      rig.leftArm.rotation.z = -0.28;
      rig.rightArm.rotation.x = -1.04 - recoil * 0.2;
      rig.rightArm.rotation.z = 0.18;
      stabilizeCarriedWeapon(rig, -0.08, recoil * 0.16, 0);
      return;
    }
    rig.leftLeg.rotation.x = -0.42;
    rig.rightLeg.rotation.x = 0.36;
    rig.leftArm.rotation.x = -0.5;
    rig.rightArm.rotation.x = -0.95 - recoil * 0.2;
    stabilizeCarriedWeapon(rig, -0.08, recoil * 0.16, 0);
    return;
  }

  const crouchDrop = stance === 'crouch' ? 0.28 : 0;
  const crouchPitch = stance === 'crouch' ? 0.22 : 0;

  if (effectiveSpeed > 0.6) {
    const isTacSprint = effectiveSpeed > 13;
    const freq = Math.min(14, (rig.isSkeletonGod || rig.isOmegaVoid || rig.isInfernusDragon || rig.isChronovex ? 5.6 : 6.2) + effectiveSpeed * 0.52);
    const s = Math.sin(time * freq);
    if (rig.isPhantomElite) {
      // SILENT WALK & SHADOW RUN — Smooth athletic confident stride
      rig.body.position.y =
        1.04 - crouchDrop - rig.landSquash + Math.abs(Math.cos(time * freq)) * (isTacSprint ? 0.078 : 0.036);
      rig.body.rotation.x = crouchPitch + (isTacSprint ? 0.28 : 0.06);
      rig.body.rotation.y = s * (isTacSprint ? 0.06 : 0.028);
      rig.leftLeg.rotation.x = s * (stance === 'crouch' ? 0.46 : isTacSprint ? 0.86 : 0.54) - crouchPitch;
      rig.rightLeg.rotation.x = -s * (stance === 'crouch' ? 0.46 : isTacSprint ? 0.86 : 0.54) - crouchPitch;
      rig.leftArm.rotation.x = -s * (isTacSprint ? 0.78 : 0.36);
      rig.leftArm.rotation.z = isTacSprint ? -0.22 : -0.14;
      rig.rightArm.rotation.x = isTacSprint
        ? -1.42 + s * 0.12 - recoil * 0.2
        : -1.04 + (state.aimPitch ?? 0) * 0.55 - recoil * 0.28;
      rig.rightArm.rotation.z = isTacSprint ? 0.14 : 0.1;
    } else if (rig.isBloodbyte) {
      // COMBAT WALK & SHADOW RUN — Heavy Military Power Stride
      rig.body.position.y =
        1.05 - crouchDrop - rig.landSquash + Math.abs(Math.cos(time * freq)) * (isTacSprint ? 0.095 : 0.045);
      rig.body.rotation.x = crouchPitch + (isTacSprint ? 0.34 : 0.09);
      rig.body.rotation.y = s * (isTacSprint ? 0.08 : 0.04);
      rig.leftLeg.rotation.x = s * (stance === 'crouch' ? 0.48 : isTacSprint ? 0.92 : 0.58) - crouchPitch;
      rig.rightLeg.rotation.x = -s * (stance === 'crouch' ? 0.48 : isTacSprint ? 0.92 : 0.58) - crouchPitch;
      rig.leftArm.rotation.x = -s * (isTacSprint ? 0.85 : 0.42);
      rig.leftArm.rotation.z = isTacSprint ? -0.28 : -0.18;
      rig.rightArm.rotation.x = isTacSprint
        ? -1.42 + s * 0.14 - recoil * 0.2
        : -1.04 + (state.aimPitch ?? 0) * 0.55 - recoil * 0.28;
      rig.rightArm.rotation.z = isTacSprint ? 0.18 : 0.14;
    } else if (rig.isNullX) {
      // CYBER WALK & GLITCH RUN — Futuristic Confident Stride with Leaning Glitch Sprint
      rig.body.position.y =
        1.06 - crouchDrop - rig.landSquash + Math.abs(Math.cos(time * freq)) * (isTacSprint ? 0.09 : 0.042);
      rig.body.rotation.x = crouchPitch + (isTacSprint ? 0.32 : 0.07);
      rig.body.rotation.y = s * (isTacSprint ? 0.07 : 0.036);
      rig.leftLeg.rotation.x = s * (stance === 'crouch' ? 0.48 : isTacSprint ? 0.9 : 0.56) - crouchPitch;
      rig.rightLeg.rotation.x = -s * (stance === 'crouch' ? 0.48 : isTacSprint ? 0.9 : 0.56) - crouchPitch;
      rig.leftArm.rotation.x = -s * (isTacSprint ? 0.8 : 0.38);
      rig.leftArm.rotation.z = isTacSprint ? -0.24 : -0.14;
      rig.rightArm.rotation.x = isTacSprint
        ? -1.48 + s * 0.14 - recoil * 0.2
        : -1.06 + (state.aimPitch ?? 0) * 0.55 - recoil * 0.28;
      rig.rightArm.rotation.z = isTacSprint ? 0.16 : 0.1;
    } else if (rig.isChronovex) {
      // EMPEROR WALK & CHRONO RUN — Dignified Sovereign Glide Stride
      rig.body.position.y =
        1.06 - crouchDrop - rig.landSquash + Math.abs(Math.cos(time * freq)) * (isTacSprint ? 0.085 : 0.04);
      rig.body.rotation.x = crouchPitch + (isTacSprint ? 0.28 : 0.06);
      rig.body.rotation.y = s * (isTacSprint ? 0.06 : 0.032);
      rig.leftLeg.rotation.x = s * (stance === 'crouch' ? 0.48 : isTacSprint ? 0.88 : 0.54) - crouchPitch;
      rig.rightLeg.rotation.x = -s * (stance === 'crouch' ? 0.48 : isTacSprint ? 0.88 : 0.54) - crouchPitch;
      rig.leftArm.rotation.x = -s * (isTacSprint ? 0.78 : 0.36);
      rig.leftArm.rotation.z = isTacSprint ? -0.22 : -0.14;
      rig.rightArm.rotation.x = isTacSprint
        ? -1.45 + s * 0.14 - recoil * 0.2
        : -1.06 + (state.aimPitch ?? 0) * 0.55 - recoil * 0.28;
      rig.rightArm.rotation.z = isTacSprint ? 0.16 : 0.1;
    } else if (rig.isInfernusDragon) {
      // DRAGON WALK & FIRE RUN — Weighty Imperial Dragon King Stride / Fierce Sprint
      rig.body.position.y =
        1.03 - crouchDrop - rig.landSquash + Math.abs(Math.cos(time * freq)) * (isTacSprint ? 0.095 : 0.048);
      rig.body.rotation.x = crouchPitch + (isTacSprint ? 0.3 : 0.08);
      rig.body.rotation.y = s * (isTacSprint ? 0.075 : 0.045);
      rig.leftLeg.rotation.x = s * (stance === 'crouch' ? 0.5 : isTacSprint ? 0.92 : 0.6) - crouchPitch;
      rig.rightLeg.rotation.x = -s * (stance === 'crouch' ? 0.5 : isTacSprint ? 0.92 : 0.6) - crouchPitch;
      rig.leftArm.rotation.x = -s * (isTacSprint ? 0.84 : 0.42);
      rig.leftArm.rotation.z = isTacSprint ? -0.24 : -0.15;
      rig.rightArm.rotation.x = isTacSprint
        ? -1.48 + s * 0.16 - recoil * 0.2
        : -1.08 + (state.aimPitch ?? 0) * 0.55 - recoil * 0.28;
      rig.rightArm.rotation.z = isTacSprint ? 0.16 : 0.1;
    } else if (rig.isOmegaVoid) {
      // ROYAL WALK & COSMIC RUN — Sovereign Glide Stride
      rig.body.position.y =
        1.045 - crouchDrop - rig.landSquash + Math.abs(Math.cos(time * freq)) * (isTacSprint ? 0.08 : 0.042);
      rig.body.rotation.x = crouchPitch + (isTacSprint ? 0.28 : 0.06);
      rig.body.rotation.y = s * (isTacSprint ? 0.06 : 0.035);
      rig.leftLeg.rotation.x = s * (stance === 'crouch' ? 0.48 : isTacSprint ? 0.88 : 0.56) - crouchPitch;
      rig.rightLeg.rotation.x = -s * (stance === 'crouch' ? 0.48 : isTacSprint ? 0.88 : 0.56) - crouchPitch;
      rig.leftArm.rotation.x = -s * (isTacSprint ? 0.78 : 0.36);
      rig.leftArm.rotation.z = isTacSprint ? -0.22 : -0.14;
      rig.rightArm.rotation.x = isTacSprint
        ? -1.45 + s * 0.14 - recoil * 0.2
        : -1.06 + (state.aimPitch ?? 0) * 0.55 - recoil * 0.28;
      rig.rightArm.rotation.z = isTacSprint ? 0.16 : 0.1;
    } else if (rig.isSkeletonGod) {
      // Exclusive armored walk/run stride with heavy presence & cape flare
      rig.body.position.y =
        1.02 - crouchDrop - rig.landSquash + Math.abs(Math.cos(time * freq)) * (isTacSprint ? 0.105 : 0.055);
      rig.body.rotation.x = crouchPitch + (isTacSprint ? 0.24 : 0.09);
      rig.body.rotation.y = s * (isTacSprint ? 0.08 : 0.05);
      rig.leftLeg.rotation.x = s * (stance === 'crouch' ? 0.5 : isTacSprint ? 0.92 : 0.62) - crouchPitch;
      rig.rightLeg.rotation.x = -s * (stance === 'crouch' ? 0.5 : isTacSprint ? 0.92 : 0.62) - crouchPitch;
      rig.leftArm.rotation.x = -s * (isTacSprint ? 0.8 : 0.44);
      rig.leftArm.rotation.z = isTacSprint ? -0.18 : -0.12;
      rig.rightArm.rotation.x = isTacSprint
        ? -1.48 + s * 0.16 - recoil * 0.2
        : -1.1 + (state.aimPitch ?? 0) * 0.55 - recoil * 0.28;
      rig.rightArm.rotation.z = isTacSprint ? 0.14 : 0.08;
    } else {
      rig.body.position.y = 1.02 - crouchDrop - rig.landSquash + Math.abs(Math.cos(time * freq)) * (isTacSprint ? 0.09 : 0.06);
      rig.body.rotation.x = crouchPitch + (isTacSprint ? 0.18 : 0.06);
      rig.leftLeg.rotation.x = s * (stance === 'crouch' ? 0.52 : isTacSprint ? 0.85 : 0.66) - crouchPitch;
      rig.rightLeg.rotation.x = -s * (stance === 'crouch' ? 0.52 : isTacSprint ? 0.85 : 0.66) - crouchPitch;
      rig.leftArm.rotation.x = -s * (isTacSprint ? 0.72 : 0.48);
      rig.rightArm.rotation.x = isTacSprint
        ? -1.42 + s * 0.15 - recoil * 0.2
        : -1.16 + (state.aimPitch ?? 0) * 0.55 - recoil * 0.28;
    }
    if (isTacSprint) {
      // High-port across-chest tactical sprint carry (no vertical broomstick!)
      stabilizeCarriedWeapon(rig, -0.56, 0.28 + s * 0.04 + recoil * 0.14, -0.14);
    } else {
      const aimElev = (state.aimPitch ?? 0) * 0.55 + recoil * 0.16;
      stabilizeCarriedWeapon(rig, -0.06, aimElev, 0);
    }
  } else {
    const isRoyalSkin = rig.isSkeletonGod || rig.isOmegaVoid || rig.isInfernusDragon || rig.isChronovex;
    const breath = Math.sin(time * (isRoyalSkin ? 1.8 : 2.2));
    rig.body.position.y =
      (rig.isChronovex ? 1.07 : rig.isOmegaVoid ? 1.055 : rig.isInfernusDragon ? 1.035 : 1.02) - crouchDrop - rig.landSquash + breath * (isRoyalSkin ? 0.024 : 0.015);
    rig.body.rotation.x = crouchPitch;
    rig.leftLeg.rotation.x = stance === 'crouch' ? -0.45 : isRoyalSkin ? -0.05 : 0;
    rig.rightLeg.rotation.x = stance === 'crouch' ? 0.35 : isRoyalSkin ? 0.05 : 0;
    const cat = rig.weaponCategory ?? 'ar';
    const aimElev = (state.aimPitch ?? 0) * 0.55 + recoil * 0.18;
    if (isLongFirearm(cat)) {
      _handR.set(0.21, 0.3 - crouchDrop * 0.02 + aimElev * 0.08, 0.38 - recoil * 0.045);
      _handL.set(-0.08, 0.27 - crouchDrop * 0.02 + aimElev * 0.08, 0.35);
      pointArmTowardBodyTarget(rig.rightArm, _shoulderR, _handR);
      pointArmTowardBodyTarget(rig.leftArm, _shoulderL, _handL);
      stabilizeCarriedWeapon(rig, -0.06, aimElev, 0);
    } else if (cat === 'pistol') {
      _handR.set(0.22, 0.32 - crouchDrop * 0.02 + aimElev * 0.08, 0.41 - recoil * 0.04);
      pointArmTowardBodyTarget(rig.rightArm, _shoulderR, _handR);
      rig.leftArm.rotation.x = -0.34 + breath * 0.02;
      rig.leftArm.rotation.z = -0.2;
      stabilizeCarriedWeapon(rig, -0.05, aimElev, 0);
    } else {
      rig.leftArm.rotation.x = isRoyalSkin ? -0.26 + breath * 0.025 : -0.42;
      rig.leftArm.rotation.z = isRoyalSkin ? -0.2 : -0.22;
      rig.rightArm.rotation.x = -1.12 + (state.aimPitch ?? 0) * 0.55 - recoil * 0.28;
      stabilizeCarriedWeapon(rig, -0.06, aimElev, 0);
    }
  }
}
