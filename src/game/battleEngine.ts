import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { yosAudio } from './audio';
import { animateHeroRig, CharacterStance, createHeroRig, HeroRig, setHeroRigWeapon } from './characterModel';
import { BOT_NAMES, GAME_MODES, ISLAND_POIS, MYTHIC_WEAPON_IDS, OP_OWNER_WEAPON_IDS, OP_SNIPER_WEAPON_IDS, PLAYER_CLASSES, RARITY_COLORS, WEAPON_MAP, WEAPONS } from './data';
import { RemotePlayerState, squadClient, SquadMatchEvent } from './squadClient';
import {
  createAsphaltTexture,
  createBuildingFacadeTexture,
  createMaterialTexture,
  createPbrMaterialTextures,
  createRealisticSkyTexture,
  createRenderer,
  createTerrainBumpTexture,
  createTerrainDetailTexture,
  createTreeBarkTexture,
  createWaterBumpTexture,
  detectSoftwareWebGL,
  getActiveMapProfile,
  getActiveMapRadius,
  getZoneColor,
  groundHeightAt,
  ISLAND_RADIUS,
  mergeStaticGeos,
  setActiveMapMode,
  WATER_LEVEL,
  WeatherPreset,
} from './threeUtils';
import {
  cancelScheduledFrame,
  createFrameScheduleHandle,
  recordRenderedFrame,
  scheduleHighFpsFrame,
} from './frameScheduler';
import { createWaterSystem, WaterSystemHandle } from './waterSystem';
import type { MatchTelemetrySample } from './antiCheatClient';
import { OWNER_ACCOUNT_EMAIL } from './saveStore';
import { DEFAULT_DEV_PANEL_CONFIG } from '../admin/devPanelApi';
import {
  DEFAULT_AUTO_PUSH_TELEMETRY,
  DEFAULT_PRO_BUILDER_ADMIN_POLICY,
  DEFAULT_PRO_BUILDER_CONFIG,
  PRO_BUILDER_COMBOS,
  type AutoPushModeStatus,
  type AutoPushTelemetry,
  type ProBuilderAdminPolicy,
  type ProBuilderComboId,
  type ProBuilderConfig,
  type ProBuilderMoveId,
} from './proBuilderTypes';
import {
  BuildEditMode,
  BuildMaterial,
  BuildPieceType,
  DevPanelConfig,
  EspBoxEntity,
  GameModeDef,
  GameModeId,
  GameSettings,
  HudHitNumber,
  HudSnapshot,
  InventoryItem,
  KillFeedItem,
  LocalizedText,
  MatchPhase,
  MatchResultSummary,
  MiniMapEntity,
  PlayerClassId,
  PlayerSave,
  Rarity,
  TrainingCodeEffectId,
  TrainingSubMode,
  WeaponDef,
} from './types';

interface Actor {
  id: string;
  name: string;
  teamId: number;
  isPlayer: boolean;
  isBot: boolean;
  isRemote?: boolean;
  remoteId?: string;
  skinId: string;
  rig: HeroRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  alive: boolean;
  downed: boolean;
  reviveProgress: number;
  grounded: boolean;
  gliding: boolean;
  inBus?: boolean;
  busDropProgress?: number;
  dropTargetX?: number;
  dropTargetZ?: number;
  landedGraceTimer?: number;
  weaponId: string;
  fireCooldown: number;
  aiMoveTarget: THREE.Vector3;
  aiTimer: number;
  aiBuildCooldown: number;
  aiSkill?: number;
  aiPlaystyle?: 'rusher' | 'builder' | 'tactician' | 'sniper';
  aiPrimaryWeaponId?: string;
  aiCloseWeaponId?: string;
  aiHealCooldown?: number;
  aiStrafeSign?: number;
  aiAggroTimer?: number;
  aiKills?: number;
  hitFlashTimer: number;
  respawnTimer: number;
  emote: string | null;
  emoteTimer: number;
  stance: CharacterStance;
  recoilKick: number;
  slowTimer?: number;
  slowFactor?: number;
  burnTimer?: number;
  burnTick?: number;
  burnAttacker?: Actor | null;
  squadRole?: 'revive' | 'assault';
  isOwnerEliteSquad?: boolean;
  ffTokens?: number;
  drivingVehicle?: VehicleEntity | null;
  aiVehicleCooldown?: number;
  aiStuckTimer?: number;
}

const OWNER_ELITE_SQUAD: Array<{
  id: string;
  name: string;
  role: 'revive' | 'assault';
  skinId: string;
  primaryWeapon: string;
  closeWeapon: string;
  maxHp: number;
}> = [
  {
    id: 'owner_sq_simo',
    name: 'سيمو',
    role: 'revive',
    skinId: 'skin_cyber_angel',
    primaryWeapon: 'pickaxe_yos',
    closeWeapon: 'pickaxe_yos',
    maxHp: 185,
  },
  {
    id: 'owner_sq_abu_refai',
    name: 'ابو رفاعي',
    role: 'assault',
    skinId: 'skin_abu_refai',
    primaryWeapon: 'ar_astral_mythic',
    closeWeapon: 'shotgun_comet_legend',
    maxHp: 130,
  },
  {
    id: 'owner_sq_white444',
    name: 'وايت444',
    role: 'assault',
    skinId: 'skin_white444',
    primaryWeapon: 'ar_astral_mythic',
    closeWeapon: 'shotgun_comet_legend',
    maxHp: 145,
  },
  {
    id: 'owner_sq_m10',
    name: 'M10',
    role: 'assault',
    skinId: 'skin_m10_imperial',
    primaryWeapon: 'ar_astral_mythic',
    closeWeapon: 'shotgun_comet_legend',
    maxHp: 170,
  },
];

interface VehicleEntity {
  id: string;
  type: 'suv' | 'buggy' | 'sports_car' | 'monster_truck';
  name: LocalizedText;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  fuel: number;
  maxSpeed: number;
  radius: number;
  mesh: THREE.Group;
  wheels: THREE.Mesh[];
  headlight: THREE.SpotLight | null;
  driverActorId?: string | null;
}

interface PlacedBuild {
  id: string;
  type: BuildPieceType;
  material: BuildMaterial;
  edit: BuildEditMode;
  teamId: number;
  x: number;
  y: number;
  z: number;
  rotY: number;
  cosNeg: number;
  sinNeg: number;
  cosPos: number;
  sinPos: number;
  hp: number;
  maxHp: number;
  mesh: THREE.Group;
  isColored?: boolean;
  colorHex?: string;
  isGlooWall?: boolean;
  glooSpawnAnim?: number;
}

interface ChestNode {
  id: string;
  x: number;
  y: number;
  z: number;
  opened: boolean;
  mesh: THREE.Group;
  isMythic?: boolean;
  lidPivot?: THREE.Group;
  beacon?: THREE.Mesh;
  auraRing?: THREE.Mesh;
  holoWeapon?: THREE.Mesh;
  openAnim?: number;
}

interface HarvestNode {
  id: string;
  material: BuildMaterial;
  x: number;
  y: number;
  z: number;
  hp: number;
  mesh: THREE.Group;
}

interface TrainingTarget {
  id: string;
  baseX: number;
  baseY: number;
  baseZ: number;
  speed: number;
  amp: number;
  phase: number;
  alive: boolean;
  respawn: number;
  mesh: THREE.Group;
  headMesh: THREE.Mesh;
  bodyMesh: THREE.Mesh;
}

interface TracerFX {
  line: THREE.Line;
  posAttr: THREE.BufferAttribute;
  arr: Float32Array;
  life: number;
  maxLife: number;
  active: boolean;
}

interface ParticleFX {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  active: boolean;
}

interface SupplyDropNode {
  id: string;
  x: number;
  y: number;
  z: number;
  targetY: number;
  landed: boolean;
  opened: boolean;
  mesh: THREE.Group;
  canopy: THREE.Mesh;
  beacon: THREE.Mesh;
}

const REVIVE_TOKEN_COST = 400;

interface ReviveMachineNode {
  id: string;
  x: number;
  y: number;
  z: number;
  name: LocalizedText;
  group: THREE.Group;
  ring: THREE.Mesh;
  topRing: THREE.Mesh;
}

interface TokenPickupNode {
  id: string;
  x: number;
  y: number;
  z: number;
  amount: number;
  collected: boolean;
  mesh: THREE.Group;
  ring: THREE.Mesh;
  coin: THREE.Mesh;
}

const MAT_MAX_HP: Record<BuildMaterial, number> = {
  wood: 150,
  stone: 280,
  metal: 450,
};

const EDIT_ORDER: BuildEditMode[] = ['solid', 'window', 'door', 'half', 'arch'];

const BOT_RARITY_SCORE: Record<Rarity, number> = {
  common: 1,
  uncommon: 2,
  rare: 3,
  epic: 4,
  legendary: 5,
  mythic: 6,
  exclusive: 7,
};

const GUN_GAME_LADDER = [
  'temporal_pistol',
  'pistol_flare_uncommon',
  'smg_volt_uncommon',
  'shotgun_nova_rare',
  'ar_pulse_rare',
  'smg_shadow_pulse',
  'shotgun_comet_legend',
  'ar_nova_energy',
  'future_smg',
  'chrono_rifle',
  'energy_crossbow',
  'void_sniper',
];

const _v3A = new THREE.Vector3();
const _v3B = new THREE.Vector3();
const _v3C = new THREE.Vector3();
const _v3D = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();

export interface BattleEngineCallbacks {
  onHudUpdate: (snap: HudSnapshot) => void;
  onMatchEnd: (rawOutcome: {
    won: boolean;
    placement: number;
    totalPlayers: number;
    modeId: GameModeId;
    eliminations: number;
    headshots: number;
    damageDealt: number;
    survivalSeconds: number;
    chestsOpened: number;
    buildsPlaced: number;
    editsMade: number;
    revives: number;
    shotsFired: number;
    shotsHit: number;
    isTraining?: boolean;
    trainingScore?: number;
    trainingHits?: number;
    bonusXp?: number;
    buildsDestroyed?: number;
  }) => void;
  onLiveXp?: (amount: number) => void;
  onCreativeSave?: (structures: PlayerSave['creativeStructures']) => void;
  onAntiCheatSample?: (sample: MatchTelemetrySample) => void;
  onSquadVoiceEvent?: (event: {
    kind: 'kill' | 'headshot' | 'died' | 'reboot_done';
    actorId: string;
    actorName: string;
    detail: string;
  }) => void;
  onExitRequested: () => void;
}

export class BattleEngine {
  private container: HTMLElement;
  private save: PlayerSave;
  private settings: GameSettings;
  private modeDef: GameModeDef;
  private trainingSubMode: TrainingSubMode;
  private callbacks: BattleEngineCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private disposed = false;
  private frameHandle = createFrameScheduleHandle();
  private lastTickStartMs = performance.now();
  private lastTime = performance.now();
  private hudEmitAccum = 0;
  private elapsed = 0;
  private hitstopTimer = 0;
  private shakeAmp = 0;

  // Game world
  private matTextures: Record<BuildMaterial, THREE.CanvasTexture>;
  private buildMats: Record<BuildMaterial, THREE.MeshStandardMaterial>;
  private stormWall: THREE.Mesh;
  private nextZoneRing: THREE.Mesh;
  private shuttleGroup: THREE.Group;
  private ghostGroup: THREE.Group;
  private ghostMat: THREE.MeshBasicMaterial;
  private pingMarker: THREE.Group;
  private pingPos: { x: number; z: number } | null = null;

  private actors: Actor[] = [];
  private player!: Actor;
  private remoteTeammates = new Map<
    string,
    {
      actor: Actor;
      targetX: number;
      targetY: number;
      targetZ: number;
      targetYaw: number;
      targetSpeed: number;
      nameSprite: THREE.Sprite;
    }
  >();
  private unsubSquadMatch: (() => void) | null = null;
  private squadSyncAccum = 0;
  private builds: PlacedBuild[] = [];
  private chests: ChestNode[] = [];
  private airdrops: SupplyDropNode[] = [];
  private airdropSpawnTimer = 14;
  private reviveMachines: ReviveMachineNode[] = [];
  private tokenPickups: TokenPickupNode[] = [];
  private reviverStatus: {
    actorId: string;
    stage: 'collecting_tokens' | 'heading_to_machine' | 'reviving';
    targetDistM: number;
  } | null = null;
  private vendingScreenTex: THREE.CanvasTexture | null = null;
  private tokenSharedMats: {
    coinMat: THREE.MeshStandardMaterial;
    rimMat: THREE.MeshStandardMaterial;
    ringMat: THREE.MeshBasicMaterial;
    coinGeo: THREE.BufferGeometry;
    rimGeo: THREE.BufferGeometry;
    ringGeo: THREE.BufferGeometry;
  } | null = null;
  private lastSquadVoiceEventAt = -99;
  private harvestNodes: HarvestNode[] = [];
  private trainingTargets: TrainingTarget[] = [];
  private vehicles: VehicleEntity[] = [];
  private activeVehicle: VehicleEntity | null = null;
  private solidObstacles: Array<{ x: number; z: number; hw: number; hd: number; topY: number }> = [];
  private walkablePlatforms: Array<{ x: number; z: number; hw: number; hd: number; rotY: number; topY: number }> = [];
  private tracers: TracerFX[] = [];
  private tracerCursor = 0;
  private particles: ParticleFX[] = [];
  private particleCursor = 0;
  private shellParticles: ParticleFX[] = [];
  private shellCursor = 0;
  private particleGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  private shellGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.07, 6);
  private shellMat = new THREE.MeshStandardMaterial({ color: '#d4af37', roughness: 0.25, metalness: 0.9 });

  // Weather, Atmosphere & Tactical FX
  private weatherPreset: WeatherPreset = 'golden';
  private weatherCycleTimer = 0;
  private skyMesh!: THREE.Mesh;
  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private waterMesh: THREE.Mesh | null = null;
  private waterBumpTex: THREE.CanvasTexture | null = null;
  private waterSystem: WaterSystemHandle | null = null;
  private mapRadius = ISLAND_RADIUS;
  private wasInWater = false;
  private playerUnderwater = false;
  private playerOxygen = 100;
  private swimWakeAccum = 0;
  private bubbleAccum = 0;
  private kuramaTrailAccum = 0;
  private kuramaLandRing: THREE.Mesh | null = null;
  private kuramaLandRingMat: THREE.MeshBasicMaterial | null = null;
  private kuramaLandWave2: THREE.Mesh | null = null;
  private kuramaLandWave2Mat: THREE.MeshBasicMaterial | null = null;
  private kuramaLandRingAge = -1;
  private savedFogColor = new THREE.Color('#889aad');
  private savedFogDensity = 0.0017;
  private savedBgColor = new THREE.Color('#7f94ab');
  private terrainMat: THREE.MeshStandardMaterial | null = null;
  private rainPoints: THREE.Points | null = null;
  private windTrees: Array<{ group: THREE.Group; baseRotZ: number; baseRotX: number; phase: number; gustMult: number }> = [];
  private destructibleGlass: Array<{
    mesh: THREE.Mesh;
    x: number;
    y: number;
    z: number;
    hw: number;
    hh: number;
    hd: number;
    broken: boolean;
  }> = [];
  private cloudMeshes: Array<{ group: THREE.Group; speed: number; range: number }> = [];
  private rainRippleMeshes: Array<{ mesh: THREE.Mesh; age: number }> = [];
  private rainRippleTimer = 0;
  private sharedBarkMat: THREE.MeshStandardMaterial | null = null;
  private sharedBirchBarkMat: THREE.MeshStandardMaterial | null = null;
  private sharedPineLeafMat: THREE.MeshStandardMaterial | null = null;
  private sharedOakLeafMat: THREE.MeshStandardMaterial | null = null;
  private sharedDeepCanopyMat: THREE.MeshStandardMaterial | null = null;
  private sharedBirchLeafMat: THREE.MeshStandardMaterial | null = null;
  private sharedPalmLeafMat: THREE.MeshStandardMaterial | null = null;
  private sharedPineSnowMat: THREE.MeshStandardMaterial | null = null;
  private grassWindUniform = { value: 0 };
  private grassWindStrengthUniform = { value: 1.0 };
  private sharedBoulderMat: THREE.MeshStandardMaterial | null = null;
  private sharedMetalCrateMat: THREE.MeshStandardMaterial | null = null;
  private sharedCrateRibMat: THREE.MeshStandardMaterial | null = null;
  private sharedChestMats: {
    normCase: THREE.MeshStandardMaterial;
    mythicCase: THREE.MeshStandardMaterial;
    normTrim: THREE.MeshStandardMaterial;
    mythicTrim: THREE.MeshStandardMaterial;
    normAura: THREE.MeshBasicMaterial;
    mythicAura: THREE.MeshBasicMaterial;
    normBeacon: THREE.MeshBasicMaterial;
    mythicBeacon: THREE.MeshBasicMaterial;
    baseGeo: THREE.BufferGeometry;
    strapGeo: THREE.BufferGeometry;
    claspGeo: THREE.BufferGeometry;
    lidGeo: THREE.BufferGeometry;
    auraGeo: THREE.BufferGeometry;
    beaconGeo: THREE.BufferGeometry;
  } | null = null;
  private sharedTreeGeos: {
    palmBark: THREE.BufferGeometry;
    palmLeafA: THREE.BufferGeometry;
    palmLeafB: THREE.BufferGeometry;
    redwoodBark: THREE.BufferGeometry;
    redwoodLeafA: THREE.BufferGeometry;
    redwoodLeafB: THREE.BufferGeometry;
    pineBark: THREE.BufferGeometry;
    pineLeafA: THREE.BufferGeometry;
    pineLeafB: THREE.BufferGeometry;
    pineSnowCap: THREE.BufferGeometry;
    birchBark: THREE.BufferGeometry;
    birchLeafA: THREE.BufferGeometry;
    birchLeafB: THREE.BufferGeometry;
    oakBark: THREE.BufferGeometry;
    oakLeafA: THREE.BufferGeometry;
    oakLeafB: THREE.BufferGeometry;
  } | null = null;
  private sharedRockGeos: {
    rockMain: THREE.BufferGeometry;
    rockSide: THREE.BufferGeometry;
    crate: THREE.BufferGeometry;
    crateRib: THREE.BufferGeometry;
  } | null = null;
  private particleMatCache = new Map<string, THREE.MeshBasicMaterial>();
  private tracerMatCache = new Map<string, THREE.LineBasicMaterial>();
  private activeHeadlight: THREE.SpotLight | null = null;
  private activeHeadlightOn = false;
  private lastShadowSnapX = 9999;
  private lastShadowSnapZ = 9999;
  private lastShadowRenderX = 9999;
  private lastShadowRenderZ = 9999;
  private lastRenderTickMs = 0;
  private frameCounter = 0;
  private avgFrameMs = 8.3;
  private adaptiveResMult = 1.0;
  private resolvedDprCap = 1.15;
  private lastAppliedDpr = 0;
  private adaptiveCheckAccum = 0;
  private shadowUpdateAccum = 0;
  private cullCheckAccum = 0;
  private windCheckAccum = 0;
  private botsBusActive = false;
  private nearWindTrees: BattleEngine['windTrees'] = [];
  private viewportW = 1280;
  private viewportH = 720;
  private shadowCastState = new WeakMap<THREE.Object3D, boolean>();
  private novaReactorCore: THREE.Mesh | null = null;
  private novaReactorRings: THREE.Mesh[] = [];
  private skyRiftBeam: THREE.Mesh | null = null;
  private lightningTimer = 3.5;
  private baseSunIntensity = 2.35;
  private muzzleFlashLight!: THREE.PointLight;
  private muzzleFlashTimer = 0;
  private shuttleRotors: THREE.Object3D[] = [];
  private playerCrouch = false;
  private playerProne = false;
  private playerSlideTimer = 0;
  private vehicleAudioAccum = 0;

  // Match state
  private phase: MatchPhase = 'bus';
  private phaseBeforePause: MatchPhase = 'active';
  private busProgress = 0;
  private waitingTimer = 0;
  private waitingMaxTimer = 15;
  private waitingJoinedPlayers = 1;
  private waitingFloorY = 96;
  private waitingRadius = 24;
  private waitingYardGroup: THREE.Group | null = null;
  private waitingYardBeacons: THREE.Object3D[] = [];
  private waitingYardPlatforms: Array<{ x: number; z: number; hw: number; hd: number; topY: number }> = [];
  private waitingBotsOriginalPos: Array<{ actor: Actor; x: number; y: number; z: number; yaw: number }> = [];
  private playerMatchStartPos = { x: 0, y: 0, z: 0 };
  private stormPhase = 1;
  private stormCenterX = 0;
  private stormCenterZ = 0;
  private stormRadius = 325;
  private nextStormRadius = 215;
  private stormTimer = 30;
  private stormShrinking = false;
  private stormDmgAccum = 0;

  // Player state
  private inventory: InventoryItem[] = [];
  private activeSlot = 1;
  private isReloading = false;
  private reloadTimer = 0;
  private reloadDuration = 1.6;
  private mats = { wood: 150, stone: 100, metal: 60 };
  private glooWalls = 3;
  private maxGlooWalls = 10;
  private glooCooldown = 0;
  private glooTrainingRefillAccum = 0;
  private glooWallTex: THREE.CanvasTexture | null = null;
  private botGlooCooldowns = new Map<string, number>();
  private buildMode = false;
  private editMode = false;
  private selectedBuildPiece: BuildPieceType = 'wall';
  private selectedBuildMaterial: BuildMaterial = 'wood';
  private selectedEditVariant: BuildEditMode = 'window';
  private buildYaw = 0;
  private ghostValid = true;
  private ghostSnap = { x: 0, y: 0, z: 0 };

  // Stats
  private eliminations = 0;
  private assists = 0;
  private headshots = 0;
  private damageDealt = 0;
  private chestsOpened = 0;
  private buildsPlaced = 0;
  private buildsDestroyed = 0;
  private editsMade = 0;
  private bonusXp = 0;
  private revives = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private survivalSeconds = 0;
  private matchTimer = 0;
  private tdmScoreBlue = 0;
  private tdmScoreRed = 0;
  private tdmTargetScore = 20;
  private gunGameTier = 0;
  private trainingTimer = 0;
  private trainingScore = 0;
  private trainingHits = 0;
  private trainingShots = 0;
  private trainingHeadshots = 0;
  private resultSent = false;

  // Camera & Visible Cursor Input
  private camYaw = 0;
  private camPitch = 0.14;
  private rightDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private cursorX = 640;
  private cursorY = 360;
  private firingHeld = false;
  private keys = new Set<string>();
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private mobileSprint = false;
  private mobileAiming = false;
  private mobileTouchMode = false;
  private stepAccum = 0;
  private spectatingActor: Actor | null = null;
  private isTournamentMatch = false;
  private isTournamentSpectate = false;
  private testWeaponId?: string;
  private isOpOwnerAccount = false;
  private simoRebootTimer = 0;
  private tournamentWinnerName: string | null = null;
  private tournamentChampionActor: Actor | null = null;
  private tournamentCelebrationActive = false;
  private tournamentCelebrationTime = 0;
  private tournamentFireworkAccum = 0;
  private championBeamMesh: THREE.Mesh | null = null;
  private championRingMesh: THREE.Mesh | null = null;
  private spectateManualOrbitCooldown = 0;
  private killFeed: KillFeedItem[] = [];
  private hitNumbers: Array<HudHitNumber & { life: number; worldPos: THREE.Vector3 }> = [];
  private hitCounter = 1;
  private interactPrompt: LocalizedText | null = null;
  private revivePrompt: { name: string; progress: number } | null = null;
  private aimingTarget = false;
  private stickyAimActiveTimer = 0;
  private stickyAimDragUpTimer = 0;
  private stickyAimLocked = false;

  // Training Secret Code Platform (6-digit codes)
  private codeTerminalPos = { x: 7.5, z: 11 };
  private codeTerminalRing: THREE.Mesh | null = null;
  private codeTerminalScreenMat: THREE.MeshStandardMaterial | null = null;
  private codeTerminalOpen = false;
  private activeTrainingCodes = new Set<TrainingCodeEffectId>();
  private codeFeedback: { ok: boolean; text: LocalizedText } | null = null;
  private coloredBuildIndex = 0;

  // Secret Red Dev Panel State (strictly Training & Private Worlds only; never reveals remote players)
  private devAuthenticated = false;
  private devConfig: DevPanelConfig = { ...DEFAULT_DEV_PANEL_CONFIG };
  private aimbotLockedName: string | null = null;
  private kiprSwapIndex = 0;

  // YOSBROS PRO BUILDER State (respects mode build rules & Admin policy)
  private proBuilderConfig: ProBuilderConfig = { ...DEFAULT_PRO_BUILDER_CONFIG };
  private proBuilderPolicy: ProBuilderAdminPolicy = { ...DEFAULT_PRO_BUILDER_ADMIN_POLICY };
  private proBuildQueue: Array<{ delay: number; run: () => void }> = [];
  private proQueueTimer = 0;
  private proTurboAccum = 0;
  private smartDefenseCooldown = 0;
  private autoResetTimer = 0;
  private lastEditedAt = 0;
  private proComboActiveBypass = false;
  private onProBuilderStats?: (delta: {
    moves?: number;
    pieces?: number;
    edits?: number;
    time90sMs?: number;
    timeBoxMs?: number;
    comboLabel?: string;
  }) => void;

  // Auto Enemy Push & High Ground State
  private autoPushTelemetry: AutoPushTelemetry = { ...DEFAULT_AUTO_PUSH_TELEMETRY };
  private autoPushTelemetryAccum = 0;
  private autoPushBuildCooldown = 0;
  private autoPushJumpCooldown = 0;
  private autoPushClimbStep = 0;
  private proBuildDir: 'up' | 'down' = 'up';
  private autoPushDesiredYaw: number | null = null;
  private camLookY = 1.32;
  private camLookAtX = 0;
  private camLookAtZ = 0;
  private camSmoothDist = 4.65;
  private camSmoothSide = 1.02;
  private camSmoothHeight = 1.32;
  private camSmoothArm = 4.65;
  private camPivotX = 0;
  private camPivotY = 1.32;
  private camPivotZ = 0;
  private camRecoilPitch = 0;
  private camCombatTimer = 0;
  private freeLookActive = false;
  private freeLookYaw = 0;
  private freeLookPitch = 0;
  private camBobPhase = 0;
  private camRoll = 0;
  private camReady = false;
  private autoPushHitRecentTimer = 0;
  private autoPushLastAttackerId: string | null = null;
  private autoPushStrafeDir = 1;
  private autoPushStrafeTimer = 0;
  private autoPushCrouchTimer = 0;
  private autoPushPeekResetTimer = 0;
  private autoBuildAssistAccum = 0;
  private autoRepairAccum = 0;
  private autoPushStuckTimer = 0;
  private autoPushLastPlayerX = 0;
  private autoPushLastPlayerZ = 0;
  private autoPushForceCancel = false;
  private autoPushMoveInput: { fwd: number; right: number; sprint: boolean; jump: boolean } = {
    fwd: 0,
    right: 0,
    sprint: false,
    jump: false,
  };
  private onAutoPushTelemetry?: (tel: AutoPushTelemetry) => void;

  // Anti-Cheat Lightweight Telemetry Trackers
  private acSampleAccum = 0;
  private acPrevX = 0;
  private acPrevZ = 0;
  private acHasPrevPos = false;
  private acMaxStepJump = 0;
  private acMaxObservedSpeed = 0;
  private acLastShotMs = 0;
  private acMinShotIntervalMs: number | null = null;
  private acMinAllowedFireMs = 120;
  private acMaxDamageHit = 0;
  private acMaxAllowedDmg = 240;
  private acBuildsWindowStart = 0;
  private acBuildsWindowCount = 0;
  private acMaxBuildsPerSec = 0;
  private acPrevCamYaw = 0;
  private acMaxYawSnap = 0;
  private acAmmoViolation = false;

  // Bound event listeners
  private onResizeB: () => void;
  private onKeyDownB: (e: KeyboardEvent) => void;
  private onKeyUpB: (e: KeyboardEvent) => void;
  private onMouseMoveB: (e: MouseEvent) => void;
  private onMouseDownB: (e: MouseEvent) => void;
  private onMouseUpB: (e: MouseEvent) => void;
  private onContextMenuB: (e: MouseEvent) => void;
  private onBlurB: () => void;

  constructor(
    container: HTMLElement,
    save: PlayerSave,
    modeId: GameModeId,
    trainingSubMode: TrainingSubMode,
    callbacks: BattleEngineCallbacks,
    options?: { tournament?: boolean; spectate?: boolean; testWeaponId?: string; userEmail?: string | null },
  ) {
    this.container = container;
    this.save = save;
    this.settings = save.settings;
    this.modeDef = GAME_MODES.find((m) => m.id === modeId) ?? GAME_MODES[0];
    this.isTournamentMatch = Boolean(options?.tournament);
    this.isTournamentSpectate = Boolean(options?.spectate);
    this.testWeaponId = options?.testWeaponId;
    const resolvedAccountEmail = (options?.userEmail ?? save.cloudLinkedEmail ?? '').trim().toLowerCase();
    this.isOpOwnerAccount = Boolean(resolvedAccountEmail && resolvedAccountEmail === OWNER_ACCOUNT_EMAIL);
    const activeMap = setActiveMapMode(this.modeDef.id);
    this.mapRadius = activeMap.radius;
    this.weatherPreset = activeMap.defaultWeather;
    this.trainingSubMode = trainingSubMode;
    this.callbacks = callbacks;

    this.viewportW = Math.max(1, container.clientWidth);
    this.viewportH = Math.max(1, container.clientHeight);
    this.cursorX = Math.max(100, this.viewportW / 2);
    this.cursorY = Math.max(100, this.viewportH / 2);

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = createRenderer(container, this.isSoftwareGl, this.settings.resolutionScale);
    this.renderer.domElement.classList.add('yos-cursor-visible');

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#7f94ab');
    const resolvedQ =
      this.settings.graphicsQuality === 'auto'
        ? this.isSoftwareGl
          ? 'low'
          : window.innerWidth <= 768
            ? 'medium'
            : 'high'
        : this.settings.graphicsQuality;
    this.scene.fog = new THREE.FogExp2(
      '#a8cfe8',
      resolvedQ === 'ultra' ? 0.00072 : resolvedQ === 'low' ? 0.00118 : 0.00088,
    );

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = resolvedQ === 'ultra' ? 1.15 : resolvedQ === 'low' ? 0.68 : 0.92;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      62,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      resolvedQ === 'low' ? 1250 : 1650,
    );

    // Three-point realistic sunlit tropical outdoor lighting (shadow frustum dynamically tracks player across Mega Map)
    this.hemiLight = new THREE.HemisphereLight('#cce8ff', '#5b7246', 1.08);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff1cf', resolvedQ === 'ultra' ? 2.55 : 2.35);
    this.sunLight.position.set(85, 110, 55);
    this.sunLight.castShadow = !this.isSoftwareGl && resolvedQ !== 'low';
    const smRes = resolvedQ === 'ultra' ? 1536 : resolvedQ === 'high' ? 1024 : 768;
    this.sunLight.shadow.mapSize.set(smRes, smRes);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 290;
    const sd = resolvedQ === 'ultra' ? 88 : 74;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.028;
    const highFpsInit = this.settings.targetFps === 0 || this.settings.targetFps >= 240;
    this.resolvedDprCap = this.isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio || 1, highFpsInit ? 1.0 : resolvedQ === 'ultra' ? 1.25 : resolvedQ === 'high' ? 1.15 : resolvedQ === 'medium' ? 1.0 : 0.85);
    const initDpr = Math.max(0.65, this.resolvedDprCap * Math.min(1.25, this.settings.resolutionScale));
    this.lastAppliedDpr = initDpr;
    this.renderer.setPixelRatio(initDpr);
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = this.sunLight.castShadow;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.initFxPools();

    if (!this.isSoftwareGl) {
      this.activeHeadlight = new THREE.SpotLight('#fff1d6', 0, 42, Math.PI / 5, 0.45, 1.4);
      this.scene.add(this.activeHeadlight, this.activeHeadlight.target);
    }

    this.rimLight = new THREE.DirectionalLight('#93b4d8', 0.6);
    this.rimLight.position.set(-140, 60, -120);
    this.scene.add(this.rimLight);

    this.muzzleFlashLight = new THREE.PointLight('#ffbb55', 0, 14);
    this.scene.add(this.muzzleFlashLight);

    // High-resolution procedural PBR materials for building
    const woodPbr = createPbrMaterialTextures('wood');
    const stonePbr = createPbrMaterialTextures('stone');
    const metalPbr = createPbrMaterialTextures('metal');
    this.matTextures = {
      wood: woodPbr.map,
      stone: stonePbr.map,
      metal: metalPbr.map,
    };
    this.buildMats = {
      wood: new THREE.MeshStandardMaterial({ map: woodPbr.map, bumpMap: woodPbr.bumpMap, bumpScale: 0.045, roughness: 0.82, metalness: 0.04 }),
      stone: new THREE.MeshStandardMaterial({ map: stonePbr.map, bumpMap: stonePbr.bumpMap, bumpScale: 0.055, roughness: 0.88, metalness: 0.06 }),
      metal: new THREE.MeshStandardMaterial({ map: metalPbr.map, bumpMap: metalPbr.bumpMap, bumpScale: 0.04, roughness: 0.34, metalness: 0.82 }),
    };

    // Atmospheric realistic sky dome sized for Mega World horizon
    this.skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(780, 32, 18),
      new THREE.MeshBasicMaterial({ map: createRealisticSkyTexture('golden'), side: THREE.BackSide, fog: false }),
    );
    this.scene.add(this.skyMesh);

    // 3D Volumetric Weather 2.0 Particle System (rain, thunderstorm, sandstorm, snow, reality_collapse)
    const rainCount = this.isSoftwareGl ? 320 : 750;
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (Math.random() - 0.5) * 90;
      rainPos[i * 3 + 1] = Math.random() * 40;
      rainPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    this.rainPoints = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({ color: '#cbd5e1', size: 0.16, transparent: true, opacity: 0.6 }),
    );
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);

    // Storm energy cylinder wall
    this.stormWall = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 140, 48, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#a855f7',
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.stormWall.position.y = 60;
    this.stormWall.visible = !this.modeDef.isTraining && !this.modeDef.isCreative && !this.modeDef.isTDM;
    this.scene.add(this.stormWall);

    // Safe zone ring on ground
    this.nextZoneRing = new THREE.Mesh(
      new THREE.RingGeometry(0.985, 1, 64),
      new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, transparent: true, opacity: 0.75 }),
    );
    this.nextZoneRing.rotation.x = -Math.PI / 2;
    this.nextZoneRing.position.y = 2.8;
    this.nextZoneRing.visible = this.stormWall.visible;
    this.scene.add(this.nextZoneRing);

    // Flying sky shuttle
    this.shuttleGroup = this.createShuttleMesh();
    this.shuttleGroup.visible = false;
    this.scene.add(this.shuttleGroup);

    // Build placement blueprint ghost
    this.ghostMat = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.45,
      wireframe: false,
      depthWrite: false,
    });
    this.ghostGroup = new THREE.Group();
    this.ghostGroup.visible = false;
    this.scene.add(this.ghostGroup);
    this.rebuildGhostMesh();

    // Team ping beacon
    this.pingMarker = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 70, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.42, depthWrite: false }),
    );
    beam.position.y = 35;
    const diamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.85, 0),
      new THREE.MeshBasicMaterial({ color: '#fde047' }),
    );
    diamond.position.y = 4.5;
    this.pingMarker.add(beam, diamond);
    this.pingMarker.visible = false;
    this.scene.add(this.pingMarker);

    // Construct world geometry
    if (this.modeDef.isTraining) {
      this.buildTrainingArena();
    } else {
      this.buildIslandWorld();
      if (this.modeDef.isCreative && save.creativeStructures.length > 0) {
        for (const s of save.creativeStructures.slice(0, 120)) {
          this.placeBuildAt(s.type, s.material, s.edit, s.x, s.y, s.z, s.rotY, 0, false);
        }
      }
    }
    if (!this.modeDef.isTraining) {
      this.cycleWeather(getActiveMapProfile().defaultWeather);
    }

    this.setupActorsAndMatch();

    // Event listeners (mouse cursor stays visible!)
    this.onResizeB = () => this.handleResize();
    this.onKeyDownB = (e) => this.handleKeyDown(e);
    this.onKeyUpB = (e) => this.keys.delete(e.code);
    this.onMouseMoveB = (e) => this.handleMouseMove(e);
    this.onMouseDownB = (e) => this.handleMouseDown(e);
    this.onMouseUpB = (e) => this.handleMouseUp(e);
    this.onContextMenuB = (e) => e.preventDefault();
    this.onBlurB = () => {
      this.keys.clear();
      this.firingHeld = false;
      this.rightDragging = false;
    };

    window.addEventListener('resize', this.onResizeB);
    window.addEventListener('keydown', this.onKeyDownB);
    window.addEventListener('keyup', this.onKeyUpB);
    this.renderer.domElement.addEventListener('mousemove', this.onMouseMoveB);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDownB);
    window.addEventListener('mouseup', this.onMouseUpB);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenuB);
    window.addEventListener('blur', this.onBlurB);

    // Subscribe to real online Squad multiplayer events if in a room
    this.unsubSquadMatch = squadClient.onMatchEvent((ev) => this.handleSquadEvent(ev));
    const room = squadClient.getState().room;
    if (room && room.builds.length > 0) {
      for (const b of room.builds) {
        if (b.op !== 'destroy') this.applyRemoteBuild(b);
      }
    }

    yosAudio.startMusic('battle');
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.lastTime = performance.now();
    this.lastRenderTickMs = this.lastTime;
    this.tick();
  }

  private createNameplateSprite(name: string): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = 'rgba(13, 17, 24, 0.82)';
      ctx.beginPath();
      ctx.roundRect(12, 10, 232, 44, 12);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(name.slice(0, 14), 128, 33);
    }
    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(2.8, 0.7, 1);
    sprite.position.y = 2.65;
    return sprite;
  }

  private ensureRemoteTeammate(playerId: string, name: string, skinId: string) {
    const existing = this.remoteTeammates.get(playerId);
    if (existing) return existing;
    const sx = 2;
    const sz = 2;
    const sy = this.modeDef.isTraining ? 0 : groundHeightAt(sx, sz);
    const rig = createHeroRig({ skinId: skinId || 'skin_nox_core', showShadow: true, isBot: false });
    const nameSprite = this.createNameplateSprite(name || 'Friend');
    rig.group.add(nameSprite);
    rig.group.position.set(sx, sy, sz);
    this.scene.add(rig.group);
    const actor: Actor = {
      id: `remote_${playerId}`,
      name: name || 'Friend',
      teamId: 0,
      isPlayer: false,
      isBot: false,
      isRemote: true,
      remoteId: playerId,
      skinId: skinId || 'skin_nox_core',
      rig,
      x: sx,
      y: sy,
      z: sz,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      hp: 100,
      maxHp: 100,
      shield: 50,
      maxShield: 100,
      alive: true,
      downed: false,
      reviveProgress: 0,
      grounded: true,
      gliding: false,
      weaponId: 'ar_pulse_rare',
      fireCooldown: 0,
      aiMoveTarget: new THREE.Vector3(),
      aiTimer: 0,
      aiBuildCooldown: 0,
      hitFlashTimer: 0,
      respawnTimer: 0,
      emote: null,
      emoteTimer: 0,
      stance: 'stand',
      recoilKick: 0,
      ffTokens: 0,
    };
    this.actors.push(actor);
    const entry = {
      actor,
      targetX: sx,
      targetY: sy,
      targetZ: sz,
      targetYaw: 0,
      targetSpeed: 0,
      nameSprite,
    };
    this.remoteTeammates.set(playerId, entry);
    return entry;
  }

  private handleSquadEvent(ev: SquadMatchEvent) {
    if (this.disposed) return;
    if (ev.type === 'match:state') {
      const st: RemotePlayerState = ev.state;
      const entry = this.ensureRemoteTeammate(ev.playerId, st.name, st.skinId);
      entry.targetX = st.x;
      entry.targetY = st.y;
      entry.targetZ = st.z;
      entry.targetYaw = st.yaw;
      entry.targetSpeed = st.speed;
      entry.actor.hp = st.hp;
      entry.actor.shield = st.shield;
      entry.actor.alive = st.alive;
      entry.actor.downed = st.downed;
      entry.actor.gliding = st.gliding;
      entry.actor.stance = st.stance;
      entry.actor.emote = st.emote;
      entry.actor.rig.group.visible = st.alive && !st.inVehicle;
      if (entry.actor.weaponId !== st.weaponId) {
        entry.actor.weaponId = st.weaponId;
        const w = WEAPON_MAP[st.weaponId];
        if (w) setHeroRigWeapon(entry.actor.rig, w.category, w.color, '#38bdf8');
      }
      return;
    }

    if (ev.type === 'match:build') {
      this.applyRemoteBuild(ev.payload);
      return;
    }

    if (ev.type === 'match:ping') {
      this.pingPos = { x: ev.x, z: ev.z };
      const py = this.modeDef.isTraining ? 0 : groundHeightAt(ev.x, ev.z);
      this.pingMarker.position.set(ev.x, py, ev.z);
      this.pingMarker.visible = true;
      yosAudio.playClick();
      return;
    }

    if (ev.type === 'match:shot') {
      const p = ev.payload;
      this.spawnTracer(new THREE.Vector3(p.fx, p.fy, p.fz), new THREE.Vector3(p.tx, p.ty, p.tz), p.color);
      return;
    }

    if (ev.type === 'match:revive') {
      const selfId = squadClient.getState().selfId;
      if (ev.targetId === selfId) {
        this.player.alive = true;
        this.player.downed = false;
        this.player.hp = 65;
        this.player.shield = 25;
        this.player.rig.group.visible = true;
        if (ev.mode === 'reboot') {
          const rm = this.getNearestReviveMachine(this.player.x, this.player.z, true);
          const rx = rm ? rm.x : 0;
          const rz = rm ? rm.z : 32;
          this.player.x = rx + 1.5;
          this.player.z = rz + 1.5;
          this.player.y = Math.max(WATER_LEVEL + 0.5, groundHeightAt(this.player.x, this.player.z));
        }
        this.spawnBurst(this.player.x, this.player.y + 1.5, this.player.z, '#38bdf8', 18);
        yosAudio.playLevelUp();
      } else {
        const remote = this.remoteTeammates.get(ev.targetId);
        if (remote) {
          remote.actor.alive = true;
          remote.actor.downed = false;
          remote.actor.hp = 65;
          remote.actor.shield = 25;
          remote.actor.rig.group.visible = true;
        }
      }
      return;
    }

    if (ev.type === 'match:killfeed') {
      this.killFeed.unshift({
        id: `kf_net_${Date.now()}_${Math.random()}`,
        killer: ev.killer,
        victim: ev.victim,
        weapon: ev.weapon,
        headshot: ev.headshot,
        at: this.elapsed,
      });
      this.killFeed = this.killFeed.slice(0, 5);
    }
  }

  private applyRemoteBuild(b: {
    op: 'place' | 'edit' | 'repair' | 'destroy' | 'reset';
    id: string;
    type: string;
    material: string;
    edit: string;
    x: number;
    y: number;
    z: number;
    rotY: number;
    hp?: number;
  }) {
    const existingIdx = this.builds.findIndex((p) => p.id === b.id);
    if (b.op === 'destroy') {
      if (existingIdx >= 0) {
        this.scene.remove(this.builds[existingIdx].mesh);
        this.builds.splice(existingIdx, 1);
      }
      return;
    }
    if (b.op === 'place' && b.material === 'gloo') {
      if (existingIdx >= 0) return;
      this.deployGlooWall(true, { id: b.id, x: b.x, y: b.y, z: b.z, rotY: b.rotY });
      return;
    }

    const pieceType = (['wall', 'floor', 'ramp', 'roof'].includes(b.type) ? b.type : 'wall') as BuildPieceType;
    const matType = (['wood', 'stone', 'metal'].includes(b.material) ? b.material : 'wood') as BuildMaterial;
    const editType = (['solid', 'window', 'door', 'half', 'arch'].includes(b.edit) ? b.edit : 'solid') as BuildEditMode;

    if (b.op === 'place') {
      if (existingIdx >= 0) return; // idempotent guard
      this.placeBuildAt(pieceType, matType, editType, b.x, b.y, b.z, b.rotY, 0, false, b.id, true);
      return;
    }
    if (existingIdx >= 0) {
      const target = this.builds[existingIdx];
      if (b.op === 'repair') {
        target.hp = target.maxHp;
        this.spawnBurst(target.x, target.y + 1.5, target.z, '#4ade80', 6);
        return;
      }
      target.edit = editType;
      this.scene.remove(target.mesh);
      const editMat = this.buildMats[target.material].clone();
      target.mesh = this.buildPieceGeometry(target.type, target.edit, editMat, false);
      target.mesh.position.set(target.x, target.y, target.z);
      target.mesh.rotation.y = target.rotY;
      this.scene.add(target.mesh);
    }
  }

  private createShuttleMesh(): THREE.Group {
    // Realistic Tactical Transport Helicopter / Tiltrotor Drop-Ship
    const g = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: '#363f38', roughness: 0.48, metalness: 0.55 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: '#1e293b', roughness: 0.08, metalness: 0.25, clearcoat: 1.0 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#1b1f24', roughness: 0.45, metalness: 0.75 });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(8.5, 2.8, 3.2), hullMat);
    g.add(hull);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.1, 2.7), glassMat);
    nose.position.set(4.8, -0.2, 0);
    g.add(nose);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.9, 0.95), hullMat);
    tail.position.set(-7.2, 0.5, 0);
    g.add(tail);

    const rotorHub = new THREE.Group();
    rotorHub.position.set(0, 2.0, 0);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.12, 0.45), darkMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 13.5), darkMat);
    rotorHub.add(blade1, blade2);
    g.add(rotorHub);
    this.shuttleRotors.push(rotorHub);

    for (const s of [-1, 1]) {
      const stubWing = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.3, 6.2), hullMat);
      stubWing.position.set(-0.5, 0.2, s * 2.4);
      g.add(stubWing);
    }
    return g;
  }

  private buildIslandWorld() {
    const mapProfile = getActiveMapProfile();
    const isHighOrUltra = !this.isSoftwareGl && (this.settings.graphicsQuality === 'high' || this.settings.graphicsQuality === 'ultra');

    // Realistic Water 2.0 (Custom GLSL Gerstner waves, Fresnel sky/sun/moon reflections, baked depth map, foam, caustics, rain ripples, waterfalls, rivers & road puddles)
    const worldSize = Math.max(420, Math.round(mapProfile.radius * 2.38));
    this.waterSystem = createWaterSystem({
      scene: this.scene,
      worldSize,
      waterLevel: WATER_LEVEL,
      isSoftwareGl: this.isSoftwareGl,
      isHighOrUltra,
      deepColorHex: mapProfile.deepWaterColor,
      shallowColorHex: mapProfile.shallowWaterColor,
      foamColorHex: mapProfile.foamColor,
      biomeDarkHex: mapProfile.waterTintDark,
      baseWaveAmp: mapProfile.waveAmp,
      groundHeightAt,
      waterfalls: mapProfile.waterfalls,
      rivers: mapProfile.rivers,
    });
    this.waterMesh = this.waterSystem.oceanMesh;
    this.waterBumpTex = createWaterBumpTexture();

    // High-detail unique terrain heightfield mesh per mode with multi-biome vertex colors, micro-detail map & PBR surface bump
    const segs = this.isSoftwareGl || this.settings.graphicsQuality === 'low'
      ? (mapProfile.hasMegaPois ? 118 : 104)
      : (mapProfile.hasMegaPois ? 188 : 132);
    const size = worldSize;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = groundHeightAt(x, z);
      pos.setY(i, h);
      const col = getZoneColor(x, z, h);
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const tDetail = createTerrainDetailTexture();
    const tBump = createTerrainBumpTexture();
    tDetail.anisotropy = maxAniso;
    tBump.anisotropy = maxAniso;
    this.terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: tDetail,
      bumpMap: tBump,
      bumpScale: 0.24,
      roughness: 0.9,
      metalness: 0.01,
    });
    const terrain = new THREE.Mesh(geo, this.terrainMat);
    terrain.receiveShadow = true;
    terrain.updateMatrix();
    terrain.matrixAutoUpdate = false;
    this.scene.add(terrain);

    // Shared high-detail natural & architectural materials (vibrant sunlit tropical palette)
    const barkPbr = createTreeBarkTexture();
    this.sharedBarkMat = new THREE.MeshStandardMaterial({
      map: barkPbr.map,
      bumpMap: barkPbr.bumpMap,
      bumpScale: 0.08,
      color: '#8f6b47',
      roughness: 0.92,
      metalness: 0.02,
    });
    this.sharedBirchBarkMat = new THREE.MeshStandardMaterial({
      map: barkPbr.map,
      bumpMap: barkPbr.bumpMap,
      bumpScale: 0.04,
      color: '#e5dfd3',
      roughness: 0.84,
      metalness: 0.02,
    });
    this.sharedPineLeafMat = new THREE.MeshStandardMaterial({ color: '#2f6e3b', roughness: 0.82, metalness: 0.02 });
    this.sharedOakLeafMat = new THREE.MeshStandardMaterial({ color: '#4c8e3d', roughness: 0.76, metalness: 0.02 });
    this.sharedDeepCanopyMat = new THREE.MeshStandardMaterial({ color: '#397336', roughness: 0.8, metalness: 0.02 });
    this.sharedBirchLeafMat = new THREE.MeshStandardMaterial({ color: '#86b849', roughness: 0.74, metalness: 0.02 });
    this.sharedPalmLeafMat = new THREE.MeshStandardMaterial({ color: '#589e43', roughness: 0.68, side: THREE.DoubleSide });
    this.sharedPineSnowMat = new THREE.MeshStandardMaterial({ color: '#e8f1f8', roughness: 0.62, metalness: 0.04 });

    // =========================================================================
    // 🏛️ LEGENDARY PEAK COMPLEX (0, 0) — Free Fire Inspired Central High-Ground Hotspot
    // =========================================================================
    const stonePbr = createPbrMaterialTextures('stone');
    const roadTex = createAsphaltTexture(true);
    roadTex.map.repeat.set(1, 2);
    roadTex.bumpMap.repeat.set(1, 2);
    roadTex.map.anisotropy = maxAniso;
    roadTex.bumpMap.anisotropy = maxAniso;
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex.map,
      bumpMap: roadTex.bumpMap,
      bumpScale: 0.03,
      roughness: 0.78,
      metalness: 0.04,
    });
    const towerFacadeTex = createBuildingFacadeTexture('#38bdf8');
    const towerConcreteMat = new THREE.MeshStandardMaterial({
      map: stonePbr.map,
      bumpMap: stonePbr.bumpMap,
      bumpScale: 0.04,
      color: '#525864',
      roughness: 0.76,
      metalness: 0.16,
    });
    const facadeGlassMat = new THREE.MeshStandardMaterial({
      map: towerFacadeTex,
      color: '#3a5d7a',
      roughness: 0.09,
      metalness: 0.56,
      envMapIntensity: 1.45,
    });
    const lobbyWarmMat = new THREE.MeshBasicMaterial({ color: '#fde68a' });
    const helipadTrimMat = new THREE.MeshBasicMaterial({ color: '#facc15' });

    const breakableGlassMat = new THREE.MeshStandardMaterial({
      color: '#67e8f9',
      roughness: 0.08,
      metalness: 0.35,
      transparent: true,
      opacity: 0.52,
      envMapIntensity: 1.4,
    });
    const railMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.38, metalness: 0.78 });
    const goldCrestMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.22, metalness: 0.95 });
    const peakWallMat = new THREE.MeshStandardMaterial({
      map: stonePbr.map,
      bumpMap: stonePbr.bumpMap,
      bumpScale: 0.03,
      color: '#fdf6e2', // warm colonial estate plaster
      roughness: 0.76,
      metalness: 0.06,
    });
    const peakBrickMat = new THREE.MeshStandardMaterial({
      map: stonePbr.map,
      bumpMap: stonePbr.bumpMap,
      bumpScale: 0.04,
      color: '#991b1b', // classic Free Fire red brick
      roughness: 0.85,
      metalness: 0.05,
    });
    const peakSlateRoofMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.8,
      metalness: 0.12,
    });
    const steelTowerMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.42,
      metalness: 0.86,
    });
    const depotCorrugatedMat = new THREE.MeshStandardMaterial({
      color: '#475569',
      roughness: 0.55,
      metalness: 0.62,
    });
    const sandbagMat = new THREE.MeshStandardMaterial({ color: '#78716c', roughness: 0.92 });
    const warmLanternMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
    const airdropRedMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.6, metalness: 0.25 });
    const airdropBlueMat = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.6, metalness: 0.25 });

    const registerBreakableGlass = (x: number, y: number, z: number, hw: number, hh: number, hd: number) => {
      const pane = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, hh * 2, hd * 2), breakableGlassMat);
      pane.position.set(x, y, z);
      this.scene.add(pane);
      this.destructibleGlass.push({ mesh: pane, x, y, z, hw, hh, hd, broken: false });
    };

    const registerSandbagWall = (x: number, y: number, z: number, len: number, rotY = 0) => {
      const g = new THREE.Group();
      const count = Math.max(2, Math.floor(len / 0.85));
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < count; i++) {
          const bag = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.28, 0.42), sandbagMat);
          bag.position.set(-len / 2 + i * 0.85 + 0.4 + (row % 2) * 0.15, y + 0.14 + row * 0.28, 0);
          bag.castShadow = true;
          bag.receiveShadow = true;
          g.add(bag);
        }
      }
      g.position.set(x, 0, z);
      g.rotation.y = rotY;
      this.scene.add(g);
      const hw = (len / 2) * Math.abs(Math.cos(rotY)) + 0.3 * Math.abs(Math.sin(rotY));
      const hd = (len / 2) * Math.abs(Math.sin(rotY)) + 0.3 * Math.abs(Math.cos(rotY));
      this.solidObstacles.push({ x, z, hw, hd, topY: y + 0.9 });
    };

    // 1. PEAK CENTRAL COURTYARD, ACCESS DRIVEWAYS & PERIMETER WALLS
    const peakCenterGy = groundHeightAt(0, 0);
    const courtyardPlaza = new THREE.Mesh(
      new THREE.BoxGeometry(54, 0.2, 54),
      new THREE.MeshStandardMaterial({ color: '#9a3412', roughness: 0.78, metalness: 0.08 })
    );
    courtyardPlaza.position.set(0, peakCenterGy + 0.05, 0);
    courtyardPlaza.receiveShadow = true;
    this.scene.add(courtyardPlaza);

    // Decorative inner courtyard tile ring
    const courtyardInnerTile = new THREE.Mesh(
      new THREE.BoxGeometry(32, 0.22, 32),
      new THREE.MeshStandardMaterial({ color: '#c2410c', roughness: 0.72, metalness: 0.1 })
    );
    courtyardInnerTile.position.set(0, peakCenterGy + 0.07, 4);
    courtyardInnerTile.receiveShadow = true;
    this.scene.add(courtyardInnerTile);

    // Stone perimeter low walls with tactical entry breaches
    const stoneWallMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.88 });
    const wallSegments: Array<[number, number, number, number, number]> = [
      [-26, 0, 0.9, 0.85, 38], // West Wall
      [26, 0, 0.9, 0.85, 38],  // East Wall
      [0, -26, 42, 0.85, 0.9], // North Wall
      [-16, 26, 18, 0.85, 0.9], // South-West Wall
      [16, 26, 18, 0.85, 0.9],  // South-East Wall (leaves 14m center main gate open!)
    ];
    wallSegments.forEach(([wx, wz, ww, wh, wd]) => {
      const wy = groundHeightAt(wx, wz);
      const wMesh = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), stoneWallMat);
      wMesh.position.set(wx, wy + wh / 2, wz);
      wMesh.castShadow = true;
      wMesh.receiveShadow = true;
      this.scene.add(wMesh);
      this.solidObstacles.push({ x: wx, z: wz, hw: ww / 2, hd: wd / 2, topY: wy + wh });
    });

    // 2. 🏰 THE GRAND PEAK MANSION (قصر بيك الكبير)
    // 2-story colonial estate with pillared entrance, 2nd floor combat balcony, and walkable rooftop
    const mx = 0;
    const mz = -2;
    const mGy = groundHeightAt(mx, mz);
    const mWidth = 24;
    const mDepth = 18;
    const mHeight = 8.8;

    const mansionGroup = new THREE.Group();

    // Stone foundation plinth
    const mPlinth = new THREE.Mesh(
      new THREE.BoxGeometry(mWidth + 1.2, 0.75, mDepth + 1.2),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.9 })
    );
    mPlinth.position.y = 0.375;
    mPlinth.receiveShadow = true;
    mansionGroup.add(mPlinth);

    // Front entrance stone staircase
    const mStairs = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 0.7, 3.2),
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85 })
    );
    mStairs.position.set(0, 0.35, mDepth / 2 + 1.6);
    mStairs.receiveShadow = true;
    mansionGroup.add(mStairs);

    // Main 2-story mansion body
    const mMansionBody = new THREE.Mesh(new THREE.BoxGeometry(mWidth, mHeight, mDepth), peakWallMat);
    mMansionBody.position.y = mHeight / 2 + 0.4;
    mMansionBody.castShadow = true;
    mMansionBody.receiveShadow = true;
    mansionGroup.add(mMansionBody);

    // 4 Classical Pillars supporting the portico balcony
    const pillarMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.65 });
    for (let pi = 0; pi < 4; pi++) {
      const px = -6.0 + pi * 4.0;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.45, 5.0, 16), pillarMat);
      pillar.position.set(px, 2.85, mDepth / 2 + 2.4);
      pillar.castShadow = true;
      const capital = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.3, 1.1), pillarMat);
      capital.position.set(px, 5.4, mDepth / 2 + 2.4);
      mansionGroup.add(pillar, capital);
    }

    // Second-Floor Combat Balcony (Walkable with iron railings)
    const balcWidth = 15;
    const balcDepth = 4.2;
    const balcFloor = new THREE.Mesh(new THREE.BoxGeometry(balcWidth, 0.35, balcDepth), stoneWallMat);
    balcFloor.position.set(0, 5.5, mDepth / 2 + 1.9);
    balcFloor.castShadow = true;
    balcFloor.receiveShadow = true;
    mansionGroup.add(balcFloor);

    // Front & Side Balcony Railings
    const bRailFront = new THREE.Mesh(new THREE.BoxGeometry(balcWidth, 0.85, 0.1), railMat);
    bRailFront.position.set(0, 6.05, mDepth / 2 + 3.9);
    const bRailL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, balcDepth), railMat);
    bRailL.position.set(-balcWidth / 2, 6.05, mDepth / 2 + 1.9);
    const bRailR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, balcDepth), railMat);
    bRailR.position.set(balcWidth / 2, 6.05, mDepth / 2 + 1.9);
    mansionGroup.add(bRailFront, bRailL, bRailR);

    // Walkable Rooftop Terrace with Parapets (Waist-high cover for rooftop snipers)
    const parapetHeight = 0.95;
    const roofN = new THREE.Mesh(new THREE.BoxGeometry(mWidth, parapetHeight, 0.5), peakSlateRoofMat);
    roofN.position.set(0, mHeight + 0.4 + parapetHeight / 2, -mDepth / 2);
    const roofS = new THREE.Mesh(new THREE.BoxGeometry(mWidth, parapetHeight, 0.5), peakSlateRoofMat);
    roofS.position.set(0, mHeight + 0.4 + parapetHeight / 2, mDepth / 2);
    const roofW = new THREE.Mesh(new THREE.BoxGeometry(0.5, parapetHeight, mDepth), peakSlateRoofMat);
    roofW.position.set(-mWidth / 2, mHeight + 0.4 + parapetHeight / 2, 0);
    const roofE = new THREE.Mesh(new THREE.BoxGeometry(0.5, parapetHeight, mDepth), peakSlateRoofMat);
    roofE.position.set(mWidth / 2, mHeight + 0.4 + parapetHeight / 2, 0);
    mansionGroup.add(roofN, roofS, roofW, roofE);

    // Rooftop Sniper Lookout Pavilion
    const roofPavilion = new THREE.Mesh(new THREE.BoxGeometry(6.5, 2.6, 5.5), peakSlateRoofMat);
    roofPavilion.position.set(0, mHeight + 1.8, -3.5);
    roofPavilion.castShadow = true;
    mansionGroup.add(roofPavilion);

    // Grand Golden Crest Plaque: "PEAK • بيك"
    const crestPlaque = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.4, 0.25), goldCrestMat);
    crestPlaque.position.set(0, 7.6, mDepth / 2 + 0.15);
    const crestEmblem = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 8), goldCrestMat);
    crestEmblem.rotation.x = Math.PI / 2;
    crestEmblem.position.set(0, 8.4, mDepth / 2 + 0.18);
    mansionGroup.add(crestPlaque, crestEmblem);

    // Breakable tactical windows on ground and upper floors
    registerBreakableGlass(mx - 7, mGy + 2.5, mz + mDepth / 2 + 0.15, 1.1, 1.1, 0.08);
    registerBreakableGlass(mx + 7, mGy + 2.5, mz + mDepth / 2 + 0.15, 1.1, 1.1, 0.08);
    registerBreakableGlass(mx - 4, mGy + 6.8, mz + mDepth / 2 + 0.15, 1.1, 1.1, 0.08);
    registerBreakableGlass(mx + 4, mGy + 6.8, mz + mDepth / 2 + 0.15, 1.1, 1.1, 0.08);
    registerBreakableGlass(mx - mWidth / 2 - 0.15, mGy + 2.5, mz, 0.08, 1.1, 1.4);
    registerBreakableGlass(mx + mWidth / 2 + 0.15, mGy + 2.5, mz, 0.08, 1.1, 1.4);

    mansionGroup.position.set(mx, mGy, mz);
    this.scene.add(mansionGroup);

    // Register Mansion Collisions & Walkable Platforms
    this.solidObstacles.push({ x: mx, z: mz, hw: mWidth / 2, hd: mDepth / 2, topY: mGy + mHeight + 0.4 });
    this.walkablePlatforms.push(
      // Balcony
      { x: mx, z: mz + mDepth / 2 + 1.9, hw: balcWidth / 2, hd: balcDepth / 2, rotY: 0, topY: mGy + 5.65 },
      // Rooftop Terrace
      { x: mx, z: mz, hw: mWidth / 2 - 0.3, hd: mDepth / 2 - 0.3, rotY: 0, topY: mGy + mHeight + 0.4 },
      // Rooftop Lookout Pavilion
      { x: mx, z: mz - 3.5, hw: 3.25, hd: 2.75, rotY: 0, topY: mGy + mHeight + 3.1 }
    );

    // Mansion High-Tier Loot Chests
    this.spawnChest(mx, mz, true);                 // Ground Floor Foyer
    this.spawnChest(mx, mz + mDepth / 2 + 2.0, true); // Second-Floor Balcony
    this.spawnChest(mx, mz - 3.5, true);              // Rooftop Sniper Post

    // 3. 🎯 PEAK SNIPER WATCHTOWER (برج مراقبة بيك العالي)
    // 14m elevated steel tower with ladder and sniper cabin
    const twX = 22;
    const twZ = -18;
    const twGy = groundHeightAt(twX, twZ);
    const twHeight = 14.0;
    const towerGroup = new THREE.Group();

    // 4 Structural Angled Legs
    const legGeo = new THREE.CylinderGeometry(0.18, 0.24, twHeight, 8);
    for (let li = 0; li < 4; li++) {
      const lx = (li % 2 === 0 ? -1 : 1) * 2.1;
      const lz = (li < 2 ? -1 : 1) * 2.1;
      const leg = new THREE.Mesh(legGeo, steelTowerMat);
      leg.position.set(lx * 0.72, twHeight / 2, lz * 0.72);
      leg.castShadow = true;
      towerGroup.add(leg);
    }

    // Horizontal Steel Bracing Girders every 3.2m
    for (let by = 3.2; by < twHeight; by += 3.2) {
      const braceGeo = new THREE.BoxGeometry(4.2 * (1 - by / 35), 0.15, 0.15);
      const b1 = new THREE.Mesh(braceGeo, steelTowerMat);
      b1.position.set(0, by, -2.1 * (1 - by / 35));
      const b2 = new THREE.Mesh(braceGeo, steelTowerMat);
      b2.position.set(0, by, 2.1 * (1 - by / 35));
      towerGroup.add(b1, b2);
    }

    // Elevated Sniper Platform Deck
    const platDeck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.35, 5.2), depotCorrugatedMat);
    platDeck.position.y = twHeight;
    platDeck.castShadow = true;
    platDeck.receiveShadow = true;
    towerGroup.add(platDeck);

    // Platform Safety Railings
    const railNorth = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.9, 0.08), railMat);
    railNorth.position.set(0, twHeight + 0.45, -2.55);
    const railSouth = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.9, 0.08), railMat);
    railSouth.position.set(0, twHeight + 0.45, 2.55);
    const railWest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 5.2), railMat);
    railWest.position.set(-2.55, twHeight + 0.45, 0);
    const railEast = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 5.2), railMat);
    railEast.position.set(2.55, twHeight + 0.45, 0);
    towerGroup.add(railNorth, railSouth, railWest, railEast);

    // Tactical Sandbag Corner for Sniper Prone/Crouch
    for (let sbi = 0; sbi < 3; sbi++) {
      const sBag = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.28, 0.45), sandbagMat);
      sBag.position.set(1.6, twHeight + 0.14 + sbi * 0.28, -2.2);
      towerGroup.add(sBag);
    }

    // Slanted Tin Corrugated Roof
    const roofPillars = [
      [-2.4, -2.4],
      [2.4, -2.4],
      [-2.4, 2.4],
      [2.4, 2.4],
    ];
    roofPillars.forEach(([px, pz]) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 6), steelTowerMat);
      p.position.set(px, twHeight + 1.3, pz);
      towerGroup.add(p);
    });
    const tinRoof = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.12, 5.8), depotCorrugatedMat);
    tinRoof.position.set(0, twHeight + 2.6, 0);
    tinRoof.rotation.x = 0.05;
    tinRoof.castShadow = true;
    towerGroup.add(tinRoof);

    towerGroup.position.set(twX, twGy, twZ);
    this.scene.add(towerGroup);

    // Tower Collisions & Walkable Platform
    this.solidObstacles.push({ x: twX, z: twZ, hw: 2.6, hd: 2.6, topY: twGy + twHeight + 2.7 });
    this.walkablePlatforms.push({
      x: twX,
      z: twZ,
      hw: 2.5,
      hd: 2.5,
      rotY: 0,
      topY: twGy + twHeight + 0.18,
    });
    // Guaranteed High-Tier Sniper Chest on Watchtower
    this.spawnChest(twX, twZ, true);

    // 4. 🏘️ PEAK TACTICAL DUPLEX COMBAT HOUSES
    // House A (East Flank - Classic Red Brick Duplex)
    const hAx = 24;
    const hAz = 10;
    const hAGy = groundHeightAt(hAx, hAz);
    const houseAGroup = new THREE.Group();
    const hABody = new THREE.Mesh(new THREE.BoxGeometry(12, 7.0, 10), peakBrickMat);
    hABody.position.y = 3.5;
    hABody.castShadow = true;
    hABody.receiveShadow = true;
    const hAPorch = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.25, 2.8), stoneWallMat);
    hAPorch.position.set(0, 0.12, 5.8);
    const hARoof = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.5, 10.6), peakSlateRoofMat);
    hARoof.position.y = 7.25;
    hARoof.castShadow = true;
    const hAParapet = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.85, 0.3), peakSlateRoofMat);
    hAParapet.position.set(0, 7.85, 5.15);
    houseAGroup.add(hABody, hAPorch, hARoof, hAParapet);
    houseAGroup.position.set(hAx, hAGy, hAz);
    this.scene.add(houseAGroup);
    registerBreakableGlass(hAx - 3.2, hAGy + 2.2, hAz + 5.1, 0.9, 1.0, 0.08);
    registerBreakableGlass(hAx + 3.2, hAGy + 2.2, hAz + 5.1, 0.9, 1.0, 0.08);
    this.solidObstacles.push({ x: hAx, z: hAz, hw: 6.0, hd: 5.0, topY: hAGy + 7.5 });
    this.walkablePlatforms.push({ x: hAx, z: hAz, hw: 5.8, hd: 4.8, rotY: 0, topY: hAGy + 7.5 });
    this.spawnChest(hAx, hAz, false);

    // House B (West Flank - Stucco & Timber Duplex)
    const hBx = -24;
    const hBz = -8;
    const hBGy = groundHeightAt(hBx, hBz);
    const houseBGroup = new THREE.Group();
    const hBBody = new THREE.Mesh(new THREE.BoxGeometry(10, 7.0, 12), peakWallMat);
    hBBody.position.y = 3.5;
    hBBody.castShadow = true;
    hBBody.receiveShadow = true;
    const hBRoof = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.5, 12.6), peakSlateRoofMat);
    hBRoof.position.y = 7.25;
    hBRoof.castShadow = true;
    const hBBalcony = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.25, 4.8), stoneWallMat);
    hBBalcony.position.set(5.8, 3.8, 0);
    houseBGroup.add(hBBody, hBRoof, hBBalcony);
    houseBGroup.position.set(hBx, hBGy, hBz);
    this.scene.add(houseBGroup);
    registerBreakableGlass(hBx + 5.1, hBGy + 2.2, hBz - 2.5, 0.08, 1.0, 0.9);
    registerBreakableGlass(hBx + 5.1, hBGy + 2.2, hBz + 2.5, 0.08, 1.0, 0.9);
    this.solidObstacles.push({ x: hBx, z: hBz, hw: 5.0, hd: 6.0, topY: hBGy + 7.5 });
    this.walkablePlatforms.push({ x: hBx, z: hBz, hw: 4.8, hd: 5.8, rotY: 0, topY: hBGy + 7.5 });
    this.spawnChest(hBx, hBz, false);

    // 5. 🚗 PEAK VEHICLE GARAGE & DEPOT (كراج وسيارات بيك)
    const garX = -22;
    const garZ = 18;
    const garGy = groundHeightAt(garX, garZ);
    const garGroup = new THREE.Group();
    // Garage Concrete Foundation Pad
    const garPad = new THREE.Mesh(new THREE.BoxGeometry(11, 0.25, 13), stoneWallMat);
    garPad.position.y = 0.125;
    garPad.receiveShadow = true;
    // Back Wall
    const garBackWall = new THREE.Mesh(new THREE.BoxGeometry(11, 4.8, 0.4), peakSlateRoofMat);
    garBackWall.position.set(0, 2.4, -6.3);
    // Left Wall
    const garLeftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.8, 12.6), peakSlateRoofMat);
    garLeftWall.position.set(-5.3, 2.4, 0);
    // Right Wall (with window cutout)
    const garRightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.8, 12.6), peakSlateRoofMat);
    garRightWall.position.set(5.3, 2.4, 0);
    // Steel Overhead Rafters & Corrugated Roof
    const garRoof = new THREE.Mesh(new THREE.BoxGeometry(12, 0.35, 13.8), depotCorrugatedMat);
    garRoof.position.set(0, 5.0, 0);
    garRoof.castShadow = true;
    garGroup.add(garPad, garBackWall, garLeftWall, garRightWall, garRoof);

    // Red Fuel Barrels inside garage
    for (let bi = 0; bi < 3; bi++) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 12), airdropRedMat);
      barrel.position.set(-4.2, 0.55, -4.5 + bi * 1.1);
      barrel.castShadow = true;
      garGroup.add(barrel);
    }
    garGroup.position.set(garX, garGy, garZ);
    this.scene.add(garGroup);
    this.solidObstacles.push({ x: garX, z: garZ, hw: 5.5, hd: 6.5, topY: garGy + 5.2 });
    this.walkablePlatforms.push({ x: garX, z: garZ, hw: 5.5, hd: 6.5, rotY: 0, topY: garGy + 5.2 });
    this.spawnChest(garX, garZ - 2.5, false);

    // 6. 🎁 LEGENDARY CENTRAL AIRDROP CACHE & COURTYARD FOUNTAIN (صندوق الإمداد الأسطوري)
    const adX = 0;
    const adZ = 15;
    const adGy = groundHeightAt(adX, adZ);

    // Fountain Pedestal Base
    const fountainBase = new THREE.Mesh(
      new THREE.CylinderGeometry(3.6, 4.2, 0.65, 12),
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85 })
    );
    fountainBase.position.set(adX, adGy + 0.325, adZ);
    fountainBase.castShadow = true;
    fountainBase.receiveShadow = true;
    this.scene.add(fountainBase);

    // Legendary Airdrop Crate (Military crimson & royal blue with yellow webbing)
    const crateGroup = new THREE.Group();
    const crateBody = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.5, 1.7), airdropRedMat);
    crateBody.position.y = 0.75;
    crateBody.castShadow = true;
    const crateTop = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.3, 1.76), airdropBlueMat);
    crateTop.position.y = 1.5;
    const crateTrim = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.15, 1.82), goldCrestMat);
    crateTrim.position.y = 0.8;
    // Glowing golden beacon light on crate
    const beaconLight = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), warmLanternMat);
    beaconLight.position.y = 1.78;
    crateGroup.add(crateBody, crateTop, crateTrim, beaconLight);
    crateGroup.position.set(adX, adGy + 0.65, adZ);
    this.scene.add(crateGroup);
    this.solidObstacles.push({ x: adX, z: adZ, hw: 1.8, hd: 1.8, topY: adGy + 2.4 });
    this.walkablePlatforms.push({ x: adX, z: adZ, hw: 1.8, hd: 1.8, rotY: 0, topY: adGy + 2.4 });
    this.spawnChest(adX, adZ, true);

    // Tactical Sandbag Revetments around the central courtyard
    registerSandbagWall(-8, peakCenterGy, 16, 5.5, 0.2);
    registerSandbagWall(8, peakCenterGy, 16, 5.5, -0.2);
    registerSandbagWall(0, peakCenterGy, 23, 7.0, 0);

    // Elegant Courtyard Streetlamps
    const lampCoords = [
      [-10, 8],
      [10, 8],
      [-10, 22],
      [10, 22],
    ];
    lampCoords.forEach(([lx, lz]) => {
      const ly = groundHeightAt(lx, lz);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 3.8, 6), steelTowerMat);
      post.position.set(lx, ly + 1.9, lz);
      post.castShadow = true;
      const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.6, 0.45), warmLanternMat);
      lantern.position.set(lx, ly + 3.8, lz);
      this.scene.add(post, lantern);
    });

    // Realistic Regional POIs (Multi-part masonry homes with porches/windows/chimneys, Military Hangars, Port Containers)
    const addBuilding = (x: number, z: number, w: number, h: number, d: number, wallColor: string, roofColor: string, flatRoof = false) => {
      const gy = groundHeightAt(x, z);
      const g = new THREE.Group();
      // Concrete foundation plinth
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.6, 0.55, d + 0.6),
        new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.9 }),
      );
      plinth.position.y = 0.27;
      plinth.receiveShadow = true;
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({ map: stonePbr.map, bumpMap: stonePbr.bumpMap, bumpScale: 0.04, color: wallColor, roughness: 0.8, metalness: 0.08 }),
      );
      wall.position.y = h / 2 + 0.3;
      wall.castShadow = true;
      wall.receiveShadow = true;
      // Front entrance doorway + wooden door + overhang awning
      const doorMat = new THREE.MeshStandardMaterial({ color: '#4a2e18', roughness: 0.72 });
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.35, 0.25), doorMat);
      door.position.set(0, 1.45, d / 2 + 0.04);
      const awning = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 1.1), new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.6 }));
      awning.position.set(0, 2.85, d / 2 + 0.55);
      // Warm glowing framed windows on left/right
      for (const wx of [-w * 0.28, w * 0.28]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.15, 0.22), lobbyWarmMat);
        win.position.set(wx, h * 0.56, d / 2 + 0.05);
        g.add(win);
      }
      g.add(plinth, wall, door, awning);
      if (flatRoof) {
        const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.55, d + 0.5), new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.58, metalness: 0.45 }));
        parapet.position.y = h + 0.55;
        g.add(parapet);
      } else {
        const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.74, 3.2, 4), new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.74 }));
        roof.position.y = h + 1.85;
        roof.rotation.y = Math.PI / 4;
        roof.castShadow = true;
        const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.8, 0.85), towerConcreteMat);
        chimney.position.set(w * 0.22, h + 2.3, -d * 0.15);
        g.add(roof, chimney);
      }
      g.position.set(x, gy, z);
      this.scene.add(g);
      this.solidObstacles.push({ x, z, hw: w / 2, hd: d / 2, topY: gy + h + 0.3 });
    };

    // Village (stone/terracotta homes)
    addBuilding(-78, -50, 8, 5, 7, '#c7bfb3', '#7c3f2c');
    addBuilding(-62, -62, 7, 4.5, 6, '#b8b0a4', '#475569');
    addBuilding(-88, -68, 9, 5.5, 7, '#cfc6b8', '#6b4226');

    // Military Airbase & Concrete Runway (SW)
    addBuilding(-82, 62, 13, 6.5, 9, '#475569', '#2b323b', true);
    addBuilding(-66, 78, 9, 5, 9, '#525b66', '#334155', true);
    const runway = new THREE.Mesh(new THREE.BoxGeometry(42, 0.35, 11), roadMat);
    runway.position.set(-78, groundHeightAt(-78, 48) + 0.12, 48);
    runway.receiveShadow = true;
    this.scene.add(runway);

    // Industrial Port & Foundry Warehouses + Shipping Containers (SE)
    addBuilding(72, 58, 14, 7, 10, '#57534e', '#3f3b36', true);
    addBuilding(88, 74, 10, 6, 8, '#44403c', '#7c2d12', true);
    const containerColors = ['#7f1d1d', '#1e3a5f', '#365314', '#854d0e'];
    for (let ci = 0; ci < 4; ci++) {
      const cx = 62 + ci * 8.5;
      const cz = 46;
      const cy = groundHeightAt(cx, cz);
      const cont = new THREE.Mesh(
        new THREE.BoxGeometry(6.2, 2.7, 2.6),
        new THREE.MeshStandardMaterial({ color: containerColors[ci], roughness: 0.58, metalness: 0.42 }),
      );
      cont.position.set(cx, cy + 1.35, cz);
      cont.castShadow = true;
      cont.receiveShadow = true;
      this.scene.add(cont);
      this.solidObstacles.push({ x: cx, z: cz, hw: 3.1, hd: 1.3, topY: cy + 2.7 });
    }

    // Reinforced Concrete Bunker Arch on East cliff + NW Mountain Road Tunnel
    const vx = 112;
    const vz = 0;
    const vy = groundHeightAt(vx, vz);
    const vaultArch = new THREE.Mesh(
      new THREE.TorusGeometry(4.2, 0.9, 8, 18, Math.PI),
      new THREE.MeshStandardMaterial({ map: stonePbr.map, color: '#525860', roughness: 0.85, metalness: 0.15 }),
    );
    vaultArch.position.set(vx, vy + 0.5, vz);
    vaultArch.rotation.y = Math.PI / 2;
    this.scene.add(vaultArch);
    this.spawnChest(vx + 1.5, vz, true);

    // Mountain Road Tunnel along NW Ridge Spur (-128, -110)
    const tunX = -128;
    const tunZ = -110;
    const tunY = groundHeightAt(tunX, tunZ);
    const tunGroup = new THREE.Group();
    const tunnelShell = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 6.2, 24, 14, 1, true, 0, Math.PI),
      new THREE.MeshStandardMaterial({ map: stonePbr.map, color: '#3b4048', roughness: 0.9, side: THREE.DoubleSide }),
    );
    tunnelShell.rotation.z = Math.PI / 2;
    tunnelShell.rotation.y = Math.PI / 4;
    tunnelShell.position.set(0, 1.4, 0);
    const tunnelRoad = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.3, 25), roadMat);
    tunnelRoad.position.set(0, 0.15, 0);
    tunnelRoad.rotation.y = Math.PI / 4;
    const tunnelLamp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.25, 18), helipadTrimMat);
    tunnelLamp.position.set(0, 5.2, 0);
    tunnelLamp.rotation.y = Math.PI / 4;
    tunGroup.add(tunnelShell, tunnelRoad, tunnelLamp);
    tunGroup.position.set(tunX, tunY, tunZ);
    this.scene.add(tunGroup);

    // Season 2, Mega World & Nature 8.0 Expansion only on full-continent modes (classic / squad) so each smaller mode has its own clean unique map!
    if (mapProfile.hasMegaPois) {
      this.buildSeason2Landmarks();
      this.buildMegaWorldExpansion(stonePbr, towerConcreteMat, facadeGlassMat, roadMat);
      this.buildMegaNatureExpansion8(stonePbr, roadMat);
    }

    // Harvestable ultra-realistic multi-part trees scaled across the active island & dense forest groves
    const maxR = Math.max(42, mapProfile.radius - 28);
    const treeCount = mapProfile.hasMegaPois ? 248 : mapProfile.radius < 150 ? 36 : 92;
    for (let i = 0; i < treeCount; i++) {
      const ang = (i / treeCount) * Math.PI * 2 + (i % 7) * 0.17;
      const tNorm = i / treeCount;
      let tx = 0;
      let tz = 0;
      if (mapProfile.hasMegaPois) {
        if (i < 52) {
          const dist = 42 + i * 2.1;
          tx = Math.cos(ang) * dist;
          tz = Math.sin(ang) * dist;
        } else if (i < 176) {
          const dist = 148 + ((i - 52) / 124) * 285;
          tx = Math.cos(ang) * dist;
          tz = Math.sin(ang) * dist;
        } else if (i < 214) {
          // Dense ancient Emerald Woods forest grove around (0, -395)
          const sub = i - 176;
          const ga = sub * 2.39996;
          const gr = 16 + Math.sqrt((sub + 1) / 38) * 68;
          tx = Math.cos(ga) * gr;
          tz = -395 + Math.sin(ga) * gr;
        } else if (i < 232) {
          // Coral Isles palm grove around (395, 255)
          const sub = i - 214;
          const ga = sub * 2.39996;
          const gr = 14 + ((sub * 13) % 42);
          tx = 395 + Math.cos(ga) * gr;
          tz = 255 + Math.sin(ga) * gr;
        } else {
          // Northern Satellite Isle wild forest around (-345, -355)
          const sub = i - 232;
          const ga = sub * 2.39996;
          const gr = 12 + ((sub * 11) % 40);
          tx = -345 + Math.cos(ga) * gr;
          tz = -355 + Math.sin(ga) * gr;
        }
      } else {
        const dist = 24 + tNorm * Math.max(20, maxR - 30);
        tx = Math.cos(ang) * dist;
        tz = Math.sin(ang) * dist;
      }
      const ty = groundHeightAt(tx, tz);
      if (ty < WATER_LEVEL + 1.45) continue;
      if (mapProfile.hasMegaPois) {
        if (Math.hypot(tx + 12, tz + 88) < 28) continue;
        if (Math.hypot(tx - 198, tz + 32) < 58) continue;
        if (Math.hypot(tx + 192, tz + 168) < 48) continue;
        if (Math.hypot(tx - 32, tz + 228) < 24) continue;
        if (Math.hypot(tx + 405, tz - 16) < 42) continue; // Ironvale Village plaza clear
        if (Math.hypot(tx - 235, tz - 345) < 48) continue; // Titan Harbor docks clear
        if (Math.abs(Math.hypot(tx, tz) - 335) < 10) continue; // Outer Ring Expressway clear
        if (Math.hypot(tx, tz + 395) < 24) continue; // Emerald Woods ranger camp clear
      }
      if (this.modeDef.id === 'box_fights' && Math.hypot(tx, tz) < 38) continue;
      if (this.modeDef.id === 'creative' && Math.hypot(tx, tz) < 88) continue;

      const isPalm =
        Math.hypot(tx + 222, tz - 178) < 62 ||
        Math.hypot(tx - 395, tz - 255) < 64 ||
        Math.hypot(tx - 98, tz - 212) < 26 ||
        ty < 1.3;
      const isEmeraldRedwood = mapProfile.hasMegaPois && Math.hypot(tx, tz + 395) < 76 && i % 3 === 0;
      const isAlpinePine =
        (tx > 25 && tz < -15) ||
        tz < -120 ||
        this.modeDef.id === 'sniper_arena' ||
        this.modeDef.id === 'sniper_battle' ||
        (Math.hypot(tx + 345, tz + 355) < 55 && i % 2 === 0);
      const isBirch = !isPalm && !isAlpinePine && !isEmeraldRedwood && i % 5 === 2;

      const species: 'palm' | 'pine' | 'oak' | 'birch' | 'redwood' = isPalm
        ? 'palm'
        : isEmeraldRedwood
          ? 'redwood'
          : isAlpinePine
            ? 'pine'
            : isBirch
              ? 'birch'
              : 'oak';
      this.spawnTree(tx, ty, tz, species);
    }

    // Granite boulders & military steel crates scaled to active mode (extra natural cover in Zero Build!)
    const rockCount =
      this.modeDef.id === 'sniper_battle'
        ? 92
        : this.modeDef.id === 'zero_build'
          ? 76
          : mapProfile.hasMegaPois
            ? 86
            : 36;
    for (let i = 0; i < rockCount; i++) {
      const ang = (i / rockCount) * Math.PI * 2 + 0.21;
      const dist = mapProfile.hasMegaPois
        ? (i < 24 ? 36 + i * 4.5 : 144 + ((i - 24) / Math.max(1, rockCount - 24)) * 310)
        : 18 + (i / rockCount) * Math.max(24, maxR - 26);
      const rx = Math.cos(ang) * dist;
      const rz = Math.sin(ang) * dist;
      const ry = groundHeightAt(rx, rz);
      if (ry < WATER_LEVEL + 1.6) continue;
      if (mapProfile.hasMegaPois && Math.hypot(rx - 198, rz + 32) < 54) continue;
      if (mapProfile.hasMegaPois && Math.abs(Math.hypot(rx, rz) - 335) < 9) continue;
      if (this.modeDef.id === 'creative' && Math.hypot(rx, rz) < 76) continue;
      this.spawnRockOrMetal(rx, ry, rz, i % 3 === 0 ? 'metal' : 'stone');
    }

    // Military Supply Crates distributed cleanly across all 17 POIs (including new Nature & Harbor regions)
    if (mapProfile.hasMegaPois) {
      for (let i = 0; i < 78; i++) {
        const poi = ISLAND_POIS[i % ISLAND_POIS.length];
        const ang = (i * 2.39996) % (Math.PI * 2);
        const r = 6 + ((i * 17) % 100) * 0.01 * (poi.r * 0.68);
        const cx = poi.x + Math.cos(ang) * r;
        const cz = poi.z + Math.sin(ang) * r;
        if (groundHeightAt(cx, cz) > -0.2) {
          this.spawnChest(cx, cz, i % 8 === 0);
        }
      }
    } else {
      const chestCount = mapProfile.radius < 150 ? 14 : 38;
      for (let i = 0; i < chestCount; i++) {
        const ang = (i * 2.39996) % (Math.PI * 2);
        const r = 10 + ((i * 23) % 100) * 0.01 * Math.max(22, maxR - 36);
        const cx = Math.cos(ang) * r;
        const cz = Math.sin(ang) * r;
        if (groundHeightAt(cx, cz) > WATER_LEVEL + 1.3) {
          this.spawnChest(cx, cz, i % 7 === 0);
        }
      }
    }

    // Spawn Drivable Tactical Vehicles along classic, Mega & Outer 8.0 highways + POIs
    this.spawnVehicles();

    // Multiple Futuristic Revival Vending Machines & FF Token Pickups across the map
    this.spawnReviveMachines();
    this.spawnWorldTokenPickups(maxR, mapProfile.hasMegaPois);

    // Instanced Meadow Grass Blades, Shrubs & Wildflowers + Drifting 3D Volumetric Sky Clouds
    this.spawnMeadowGrass();
    this.spawnSkyClouds();
  }

  private buildMegaWorldExpansion(
    stonePbr: ReturnType<typeof createPbrMaterialTextures>,
    towerConcreteMat: THREE.MeshStandardMaterial,
    facadeGlassMat: THREE.Material,
    roadMat: THREE.MeshStandardMaterial,
  ) {
    const cyanNeon = new THREE.MeshBasicMaterial({ color: '#22d3ee' });
    const magentaNeon = new THREE.MeshBasicMaterial({ color: '#ec4899' });
    const goldNeon = new THREE.MeshBasicMaterial({ color: '#facc15' });
    const crimsonNeon = new THREE.MeshBasicMaterial({ color: '#ef4444' });
    const violetNeon = new THREE.MeshBasicMaterial({ color: '#a855f7' });

    const darkObsidianMat = new THREE.MeshStandardMaterial({
      map: stonePbr.map,
      color: '#1b1824',
      roughness: 0.72,
      metalness: 0.32,
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.36, metalness: 0.82 });
    const royalMarbleMat = new THREE.MeshStandardMaterial({ color: '#ece6da', roughness: 0.38, metalness: 0.12 });
    const goldTrimMat = new THREE.MeshStandardMaterial({ color: '#d4af37', roughness: 0.22, metalness: 0.88 });
    const sandstoneMat = new THREE.MeshStandardMaterial({ map: stonePbr.map, color: '#c27d4e', roughness: 0.88, metalness: 0.04 });
    const highwaySegMat = roadMat.clone();

    // Helper: lay road segment cleanly following terrain slope between (x1,z1) -> (x2,z2)
    const addHighwayRun = (x1: number, z1: number, x2: number, z2: number, width = 8.5, stepLen = 14) => {
      const dist = Math.hypot(x2 - x1, z2 - z1);
      const steps = Math.max(1, Math.round(dist / stepLen));
      const dx = (x2 - x1) / steps;
      const dz = (z2 - z1) / steps;
      const yaw = Math.atan2(dx, dz);
      for (let i = 0; i < steps; i++) {
        const ax = x1 + dx * i;
        const az = z1 + dz * i;
        const bx = ax + dx;
        const bz = az + dz;
        const mx = (ax + bx) * 0.5;
        const mz = (az + bz) * 0.5;
        const hA = groundHeightAt(ax, az);
        const hB = groundHeightAt(bx, bz);
        if (hA < WATER_LEVEL + 0.35 || hB < WATER_LEVEL + 0.35) continue;
        const segLen = Math.hypot(dx, dz) + 0.6;
        const slope = Math.atan2(hB - hA, Math.hypot(dx, dz));
        const plate = new THREE.Mesh(new THREE.BoxGeometry(width, 0.22, segLen), highwaySegMat);
        plate.position.set(mx, (hA + hB) * 0.5 + 0.09, mz);
        plate.rotation.order = 'YXZ';
        plate.rotation.y = yaw;
        plate.rotation.x = -slope;
        plate.receiveShadow = true;
        this.scene.add(plate);

        if (i % 3 === 0) {
          const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 4.2, 6), darkSteelMat);
          const sideX = mx + Math.cos(yaw) * (width * 0.55);
          const sideZ = mz - Math.sin(yaw) * (width * 0.55);
          const ly = (hA + hB) * 0.5;
          lamp.position.set(sideX, ly + 2.1, sideZ);
          const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.32), goldNeon);
          bulb.position.set(sideX, ly + 4.15, sideZ);
          this.scene.add(lamp, bulb);
        }
      }
    };

    // Ring Highway around r = 154m (skips SW ocean strait automatically where height drops!)
    const ringSegments = 38;
    const ringR = 154;
    for (let i = 0; i < ringSegments; i++) {
      const a1 = (i / ringSegments) * Math.PI * 2;
      const a2 = ((i + 1) / ringSegments) * Math.PI * 2;
      addHighwayRun(Math.cos(a1) * ringR, Math.sin(a1) * ringR, Math.cos(a2) * ringR, Math.sin(a2) * ringR, 8.2, 16);
    }

    // Arterial Expressways connecting inner POIs to the outer Mega Regions
    addHighwayRun(42, 0, 178, -28, 9.5, 16);       // Neon City -> Mega City
    addHighwayRun(8, -110, 28, -206, 8.5, 16);     // Nova Reactor -> Aurora Glacier
    addHighwayRun(-95, -80, -172, -148, 8.5, 16);  // Shadow Base -> Dark Citadel
    addHighwayRun(38, 118, 92, 188, 8.5, 16);      // Storm Valley -> Solaris Canyon
    addHighwayRun(-92, 72, -120, 96, 8.8, 14);     // Royal Outpost -> Royal Bridge Approach

    // =========================================================================
    // 1. MEGA CITY (198, -32) — Futuristic AAA Metropolis with Neon Skyscrapers
    // =========================================================================
    const mcx = 198;
    const mcz = -32;
    const mcy = groundHeightAt(mcx, mcz);
    const megaPlaza = new THREE.Mesh(new THREE.BoxGeometry(104, 0.25, 104), highwaySegMat);
    megaPlaza.position.set(mcx, mcy + 0.08, mcz);
    megaPlaza.receiveShadow = true;
    this.scene.add(megaPlaza);

    const megaTowers: Array<[number, number, number, number, number, THREE.Material]> = [
      [-26, -24, 12, 42, 12, cyanNeon],
      [26, -24, 13, 48, 11, magentaNeon],
      [-28, 24, 11, 32, 11, goldNeon],
      [26, 26, 14, 38, 12, cyanNeon],
      [0, -34, 16, 30, 10, magentaNeon],
      [0, 34, 14, 24, 10, cyanNeon],
      [-38, 0, 10, 28, 14, goldNeon],
      [38, 2, 11, 34, 13, magentaNeon],
    ];
    megaTowers.forEach(([ox, oz, w, h, d, neonMat], idx) => {
      const tx = mcx + ox;
      const tz = mcz + oz;
      const gy = groundHeightAt(tx, tz);
      const tg = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), idx % 2 === 0 ? towerConcreteMat : darkSteelMat);
      base.position.y = h / 2;
      base.castShadow = true;
      base.receiveShadow = true;
      tg.add(base);

      // Ground-floor glowing lobby + canopy + breakable glass storefront panels
      const lobby = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 3.0, d + 0.14), new THREE.MeshBasicMaterial({ color: '#bae6fd' }));
      lobby.position.y = 1.6;
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, 0.3, 2.4), darkSteelMat);
      canopy.position.set(0, 3.4, d / 2 + 1.1);
      tg.add(lobby, canopy);
      const lobbyGlass = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.66, 2.7, 0.24),
        new THREE.MeshPhysicalMaterial({ color: '#67e8f9', roughness: 0.06, transparent: true, opacity: 0.52, clearcoat: 1 }),
      );
      lobbyGlass.position.set(tx, gy + 1.6, tz + d / 2 + 0.24);
      this.scene.add(lobbyGlass);
      this.destructibleGlass.push({ mesh: lobbyGlass, x: tx, y: gy + 1.6, z: tz + d / 2 + 0.24, hw: w * 0.33, hh: 1.35, hd: 0.14, broken: false });

      for (let fy = 4.2; fy < h - 3; fy += 4.5) {
        const glass = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 2.1, d + 0.22), facadeGlassMat);
        glass.position.y = fy;
        tg.add(glass);
        if (Math.round(fy) % 9 === 0) {
          const balc = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, 0.22, 1.4), darkSteelMat);
          balc.position.set(0, fy - 1.1, d / 2 + 0.72);
          tg.add(balc);
        }
      }
      // Illuminated vertical neon spine + rooftop crown + billboard
      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.42, h - 1, d + 0.34), neonMat);
      spine.position.y = h / 2;
      const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.55, d * 0.88), neonMat);
      crown.position.y = h + 0.3;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.35, 7.5, 6), darkSteelMat);
      spire.position.y = h + 4.1;
      const heliRing = new THREE.Mesh(new THREE.RingGeometry(w * 0.2, w * 0.27, 20), neonMat);
      heliRing.rotation.x = -Math.PI / 2;
      heliRing.position.set(0, h + 0.62, 0);
      tg.add(spine, crown, spire, heliRing);
      tg.position.set(tx, gy, tz);
      this.scene.add(tg);
      this.solidObstacles.push({ x: tx, z: tz, hw: w / 2, hd: d / 2, topY: gy + h });
      this.walkablePlatforms.push({ x: tx, z: tz, hw: w / 2, hd: d / 2, rotY: 0, topY: gy + h });
    });

    // Central Mega City Holo-Ring Monument & Walkable Skybridge between twin North towers
    const holoBase = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.6, 1.2, 16), darkSteelMat);
    holoBase.position.set(mcx, mcy + 0.6, mcz);
    const holoRing = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.28, 10, 32), cyanNeon);
    holoRing.position.set(mcx, mcy + 6.5, mcz);
    const skyBridgeY = mcy + 18;
    const skyBridge = new THREE.Mesh(new THREE.BoxGeometry(36, 0.6, 4.5), darkSteelMat);
    skyBridge.position.set(mcx, skyBridgeY, mcz - 24);
    const bridgeNeon = new THREE.Mesh(new THREE.BoxGeometry(36, 0.22, 4.7), magentaNeon);
    bridgeNeon.position.set(mcx, skyBridgeY + 0.3, mcz - 24);
    this.scene.add(holoBase, holoRing, skyBridge, bridgeNeon);
    this.walkablePlatforms.push({ x: mcx, z: mcz - 24, hw: 18, hd: 2.3, rotY: 0, topY: skyBridgeY + 0.35 });
    this.spawnChest(mcx, mcz + 3.5, true);

    // =========================================================================
    // 2. ROYAL ISLAND (-222, 178) + MONUMENTAL SUSPENSION BRIDGE OVER THE STRAIT
    // =========================================================================
    const brStartX = -118;
    const brStartZ = 94;
    const brEndX = -182;
    const brEndZ = 146;
    const brDx = brEndX - brStartX;
    const brDz = brEndZ - brStartZ;
    const brLen = Math.hypot(brDx, brDz);
    const brYaw = Math.atan2(brDx, brDz);
    const bridgeSegs = 12;

    for (let i = 0; i < bridgeSegs; i++) {
      const t0 = i / bridgeSegs;
      const t1 = (i + 1) / bridgeSegs;
      const tm = (t0 + t1) * 0.5;
      const sx = brStartX + brDx * tm;
      const sz = brStartZ + brDz * tm;
      const archLift = Math.sin(tm * Math.PI) * 4.2;
      const deckY = 2.0 + archLift;
      const segLen = brLen / bridgeSegs + 0.4;

      const deck = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.6, segLen), highwaySegMat);
      deck.position.set(sx, deckY - 0.3, sz);
      deck.rotation.y = brYaw;
      deck.receiveShadow = true;
      deck.castShadow = true;

      // Golden bridge side curbs
      const curbL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.9, segLen), goldTrimMat);
      curbL.position.set(sx + Math.cos(brYaw) * 5.0, deckY + 0.35, sz - Math.sin(brYaw) * 5.0);
      curbL.rotation.y = brYaw;
      const curbR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.9, segLen), goldTrimMat);
      curbR.position.set(sx - Math.cos(brYaw) * 5.0, deckY + 0.35, sz + Math.sin(brYaw) * 5.0);
      curbR.rotation.y = brYaw;
      this.scene.add(deck, curbL, curbR);

      this.walkablePlatforms.push({ x: sx, z: sz, hw: 5.3, hd: segLen * 0.54, rotY: brYaw, topY: deckY });

      // Twin suspension towers at 1/3 and 2/3 spans
      if (i === 3 || i === 8) {
        for (const side of [-4.8, 4.8]) {
          const px = sx + Math.cos(brYaw) * side;
          const pz = sz - Math.sin(brYaw) * side;
          const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.1, 22, 1.1), royalMarbleMat);
          pylon.position.set(px, deckY + 6, pz);
          pylon.castShadow = true;
          const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.48, 8, 8), goldNeon);
          beacon.position.set(px, deckY + 17.3, pz);
          this.scene.add(pylon, beacon);
        }
        const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(10.6, 1.1, 0.9), goldTrimMat);
        crossBeam.position.set(sx, deckY + 14.5, sz);
        crossBeam.rotation.y = brYaw;
        this.scene.add(crossBeam);
      }
    }

    // Royal Island Luxury Palace Pavilion & Marina Yachts
    const rix = -222;
    const riz = 178;
    const riy = groundHeightAt(rix, riz);
    const palaceDeck = new THREE.Mesh(new THREE.CylinderGeometry(16, 17, 0.8, 12), royalMarbleMat);
    palaceDeck.position.set(rix, riy + 0.4, riz);
    palaceDeck.receiveShadow = true;
    const palaceDome = new THREE.Mesh(
      new THREE.SphereGeometry(9.5, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      goldTrimMat,
    );
    palaceDome.position.set(rix, riy + 8.5, riz);
    palaceDome.castShadow = true;
    this.scene.add(palaceDeck, palaceDome);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const colX = rix + Math.cos(a) * 11.5;
      const colZ = riz + Math.sin(a) * 11.5;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 8.6, 10), royalMarbleMat);
      col.position.set(colX, riy + 4.7, colZ);
      col.castShadow = true;
      this.scene.add(col);
      this.solidObstacles.push({ x: colX, z: colZ, hw: 0.78, hd: 0.78, topY: riy + 9.0 });
    }
    this.spawnChest(rix, riz, true);

    // Royal Marina Yachts moored off the Royal Island shore
    const woodMat = this.buildMats.wood;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.5, 22), woodMat);
    pier.position.set(-190, 0.25, 186);
    pier.rotation.y = 0.7;
    this.scene.add(pier);
    this.walkablePlatforms.push({ x: -190, z: 186, hw: 2.8, hd: 11, rotY: 0.7, topY: 0.5 });
    for (const [yx, yz, yRot] of [
      [-176, 198, 0.4],
      [-262, 196, -0.6],
    ] as const) {
      const yacht = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.0, 13.5), royalMarbleMat);
      hull.position.y = 0.4;
      const deckCabin = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.8, 6.2), facadeGlassMat);
      deckCabin.position.set(0, 2.1, -1.2);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.28, 13.6), goldTrimMat);
      stripe.position.y = 1.1;
      yacht.add(hull, deckCabin, stripe);
      yacht.position.set(yx, WATER_LEVEL + 0.35, yz);
      yacht.rotation.y = yRot;
      this.scene.add(yacht);
    }

    // =========================================================================
    // 3. DARK CITADEL (-192, -168) — Volcanic Obsidian Fortress & Magma Crater
    // =========================================================================
    const dcx = -192;
    const dcz = -168;
    const dcy = groundHeightAt(dcx, dcz);
    const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 12, 5, 8), darkObsidianMat);
    spireBase.position.set(dcx, dcy + 2.5, dcz);
    const darkSpire = new THREE.Mesh(new THREE.ConeGeometry(5.5, 34, 6), darkObsidianMat);
    darkSpire.position.set(dcx, dcy + 21, dcz);
    darkSpire.castShadow = true;
    const citadelHalo = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.35, 8, 28), crimsonNeon);
    citadelHalo.rotation.x = Math.PI / 2;
    citadelHalo.position.set(dcx, dcy + 24, dcz);
    this.scene.add(spireBase, darkSpire, citadelHalo);
    this.solidObstacles.push({ x: dcx, z: dcz, hw: 7.5, hd: 7.5, topY: dcy + 36 });
    this.spawnChest(dcx + 11, dcz, true);

    // 4 Corner Bastion Towers + Curtain Walls framing Dark Citadel
    for (const [bx, bz] of [
      [-24, -24],
      [24, -24],
      [-24, 24],
      [24, 24],
    ] as const) {
      const tx = dcx + bx;
      const tz = dcz + bz;
      const ty = groundHeightAt(tx, tz);
      const bastion = new THREE.Mesh(new THREE.BoxGeometry(8, 16, 8), darkObsidianMat);
      bastion.position.set(tx, ty + 8, tz);
      bastion.castShadow = true;
      const brazier = new THREE.Mesh(new THREE.OctahedronGeometry(1.4, 0), crimsonNeon);
      brazier.position.set(tx, ty + 17.5, tz);
      this.scene.add(bastion, brazier);
      this.solidObstacles.push({ x: tx, z: tz, hw: 4, hd: 4, topY: ty + 16 });
    }
    for (const [wx, wz, ww, wd] of [
      [0, -24, 38, 2.4],
      [0, 24, 38, 2.4],
      [-24, 0, 2.4, 38],
    ] as const) {
      const wy = groundHeightAt(dcx + wx, dcz + wz);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(ww, 9.5, wd), darkObsidianMat);
      wall.position.set(dcx + wx, wy + 4.75, dcz + wz);
      wall.castShadow = true;
      this.scene.add(wall);
      this.solidObstacles.push({ x: dcx + wx, z: dcz + wz, hw: ww / 2, hd: wd / 2, topY: wy + 9.5 });
    }

    // =========================================================================
    // 4. AURORA GLACIER (32, -228) — Alpine Research Station & Ice Spires
    // =========================================================================
    const agx = 32;
    const agz = -228;
    const agy = groundHeightAt(agx + 18, agz + 16);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(8.5, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      facadeGlassMat,
    );
    dome.position.set(agx + 18, agy + 0.5, agz + 16);
    const domeBase = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 9.2, 2.5, 16), darkSteelMat);
    domeBase.position.set(agx + 18, agy + 1.2, agz + 16);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, 10, 8), cyanNeon);
    dish.position.set(agx + 18, agy + 11, agz + 16);
    this.scene.add(dome, domeBase, dish);
    this.solidObstacles.push({ x: agx + 18, z: agz + 16, hw: 8.5, hd: 8.5, topY: agy + 8.5 });

    const iceSpireMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      roughness: 0.16,
      metalness: 0.3,
      emissive: new THREE.Color('#0284c7'),
      emissiveIntensity: 0.25,
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const sx = agx + Math.cos(a) * 28;
      const sz = agz + Math.sin(a) * 28;
      const sy = groundHeightAt(sx, sz);
      const h = 8 + (i % 3) * 4;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(3.2, h, 5), iceSpireMat);
      spire.position.set(sx, sy + h * 0.45, sz);
      spire.castShadow = true;
      this.scene.add(spire);
      this.solidObstacles.push({ x: sx, z: sz, hw: 2.2, hd: 2.2, topY: sy + h * 0.85 });
    }
    this.spawnChest(agx + 18, agz + 5, true);

    // =========================================================================
    // 5. SOLARIS CANYON (98, 212) — Sandstone Temple & Solar Collector Array
    // =========================================================================
    const scx = 98;
    const scz = 212;
    const scy = groundHeightAt(scx, scz);
    // Oasis water pool in canyon center
    const oasisWater = new THREE.Mesh(
      new THREE.CircleGeometry(10.5, 24),
      new THREE.MeshPhysicalMaterial({ color: '#0d9488', roughness: 0.08, clearcoat: 1.0 }),
    );
    oasisWater.rotation.x = -Math.PI / 2;
    oasisWater.position.set(scx, scy + 0.55, scz);
    this.scene.add(oasisWater);

    // Ancient Sandstone Temple Columns + Solar Array Towers
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = scx + Math.cos(a) * 22;
      const pz = scz + Math.sin(a) * 22;
      const py = groundHeightAt(px, pz);
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.65, 12, 8), sandstoneMat);
      pillar.position.set(px, py + 6, pz);
      pillar.castShadow = true;
      const solarOrb = new THREE.Mesh(new THREE.OctahedronGeometry(1.3, 0), i % 2 === 0 ? goldNeon : violetNeon);
      solarOrb.position.set(px, py + 13.5, pz);
      this.scene.add(pillar, solarOrb);
      this.solidObstacles.push({ x: px, z: pz, hw: 1.5, hd: 1.5, topY: py + 12 });
    }
    this.spawnChest(scx + 14, scz + 4, true);
  }

  private buildMegaNatureExpansion8(
    stonePbr: ReturnType<typeof createPbrMaterialTextures>,
    roadMat: THREE.MeshStandardMaterial,
  ) {
    const highwaySegMat = roadMat.clone();
    const woodMat = this.buildMats.wood;
    const timberWallMat = new THREE.MeshStandardMaterial({
      map: this.sharedBarkMat?.map ?? woodMat.map,
      color: '#6b472b',
      roughness: 0.88,
      metalness: 0.04,
    });
    const roofShingleMat = new THREE.MeshStandardMaterial({ color: '#3b2820', roughness: 0.84, metalness: 0.06 });
    const slateRoofMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.78, metalness: 0.14 });
    const cottagePlasterMat = new THREE.MeshStandardMaterial({
      map: stonePbr.map,
      color: '#d6cfc2',
      roughness: 0.86,
      metalness: 0.04,
    });
    const harborConcreteMat = new THREE.MeshStandardMaterial({
      map: stonePbr.map,
      color: '#64748b',
      roughness: 0.85,
      metalness: 0.1,
    });
    const steelBlueMat = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.36, metalness: 0.78 });
    const steelRustMat = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.45, metalness: 0.65 });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.78 });
    const warmWindowMat = new THREE.MeshBasicMaterial({ color: '#fde68a' });
    const beaconCyanMat = new THREE.MeshBasicMaterial({ color: '#22d3ee' });

    const addRoadRun = (x1: number, z1: number, x2: number, z2: number, width = 8.2, stepLen = 16) => {
      const dist = Math.hypot(x2 - x1, z2 - z1);
      const steps = Math.max(1, Math.round(dist / stepLen));
      const dx = (x2 - x1) / steps;
      const dz = (z2 - z1) / steps;
      const yaw = Math.atan2(dx, dz);
      for (let i = 0; i < steps; i++) {
        const ax = x1 + dx * i;
        const az = z1 + dz * i;
        const bx = ax + dx;
        const bz = az + dz;
        const mx = (ax + bx) * 0.5;
        const mz = (az + bz) * 0.5;
        const hA = groundHeightAt(ax, az);
        const hB = groundHeightAt(bx, bz);
        if (hA < WATER_LEVEL + 0.3 || hB < WATER_LEVEL + 0.3) continue;
        const segLen = Math.hypot(dx, dz) + 0.65;
        const slope = Math.atan2(hB - hA, Math.hypot(dx, dz));
        const plate = new THREE.Mesh(new THREE.BoxGeometry(width, 0.22, segLen), highwaySegMat);
        plate.position.set(mx, (hA + hB) * 0.5 + 0.1, mz);
        plate.rotation.order = 'YXZ';
        plate.rotation.y = yaw;
        plate.rotation.x = -slope;
        plate.receiveShadow = true;
        this.scene.add(plate);

        if (i % 3 === 0) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 4.2, 6), darkSteelMat);
          const lx = mx + Math.cos(yaw) * (width * 0.56);
          const lz = mz - Math.sin(yaw) * (width * 0.56);
          const ly = (hA + hB) * 0.5;
          post.position.set(lx, ly + 2.1, lz);
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), warmWindowMat);
          bulb.position.set(lx, ly + 4.25, lz);
          this.scene.add(post, bulb);
        }
      }
    };

    // 1. OUTER RING EXPRESSWAY (r = 335m) connecting the new outer regions
    const outerSegs = 36;
    for (let i = 0; i < outerSegs; i++) {
      const a1 = (i / outerSegs) * Math.PI * 2;
      const a2 = ((i + 1) / outerSegs) * Math.PI * 2;
      addRoadRun(Math.cos(a1) * 335, Math.sin(a1) * 335, Math.cos(a2) * 335, Math.sin(a2) * 335, 8.2, 22);
    }

    // 4 Radial Roads connecting Inner Network to New Regions
    addRoadRun(0, -172, 0, -372, 8.0, 16); // North -> Emerald Woods
    addRoadRun(-172, 10, -388, 16, 8.0, 16); // West -> Mountain Tunnel -> Ironvale Village
    addRoadRun(175, 110, 290, 196, 7.6, 16); // East -> Coral Isles Bridgehead
    addRoadRun(138, 198, 232, 330, 8.2, 16); // Southeast -> Titan Harbor

    // 2. MOUNTAIN ROCK TUNNEL PASS (-255, 12) along the Ironvale Expressway
    const mtX = -255;
    const mtZ = 12;
    const mtY = groundHeightAt(mtX, mtZ);
    const tunGroup = new THREE.Group();
    const rockTunnelShell = new THREE.Mesh(
      new THREE.CylinderGeometry(6.8, 7.6, 30, 14, 1, true, 0, Math.PI),
      new THREE.MeshStandardMaterial({ map: stonePbr.map, color: '#475569', roughness: 0.92, side: THREE.DoubleSide }),
    );
    rockTunnelShell.rotation.z = Math.PI / 2;
    rockTunnelShell.rotation.y = Math.PI / 2;
    rockTunnelShell.position.set(0, 1.5, 0);
    const tunnelDeck = new THREE.Mesh(new THREE.BoxGeometry(31, 0.34, 9.5), highwaySegMat);
    tunnelDeck.position.set(0, 0.16, 0);
    const tunnelStripe = new THREE.Mesh(new THREE.BoxGeometry(24, 0.24, 0.45), warmWindowMat);
    tunnelStripe.position.set(0, 6.2, 0);
    tunGroup.add(rockTunnelShell, tunnelDeck, tunnelStripe);
    tunGroup.position.set(mtX, mtY, mtZ);
    this.scene.add(tunGroup);
    this.solidObstacles.push({ x: mtX, z: mtZ - 6.4, hw: 15, hd: 1.1, topY: mtY + 7 });
    this.solidObstacles.push({ x: mtX, z: mtZ + 6.4, hw: 15, hd: 1.1, topY: mtY + 7 });
    this.spawnChest(mtX, mtZ + 3.2, false);

    // 3. CORAL ISLES TRESTLE BRIDGE spanning (290, 196) -> (356, 232) over coastal channel
    const cbx1 = 290;
    const cbz1 = 196;
    const cbx2 = 356;
    const cbz2 = 232;
    const cbdx = cbx2 - cbx1;
    const cbdz = cbz2 - cbz1;
    const cbYaw = Math.atan2(cbdx, cbdz);
    const cbLen = Math.hypot(cbdx, cbdz);
    const cbSegs = 8;
    for (let i = 0; i < cbSegs; i++) {
      const tm = (i + 0.5) / cbSegs;
      const sx = cbx1 + cbdx * tm;
      const sz = cbz1 + cbdz * tm;
      const deckY = WATER_LEVEL + 2.4 + Math.sin(tm * Math.PI) * 1.9;
      const segLen = cbLen / cbSegs + 0.35;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.48, segLen), woodMat);
      deck.position.set(sx, deckY - 0.24, sz);
      deck.rotation.y = cbYaw;
      deck.receiveShadow = true;
      deck.castShadow = true;

      const railL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.85, segLen), timberWallMat);
      railL.position.set(sx + Math.cos(cbYaw) * 4.1, deckY + 0.38, sz - Math.sin(cbYaw) * 4.1);
      railL.rotation.y = cbYaw;
      const railR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.85, segLen), timberWallMat);
      railR.position.set(sx - Math.cos(cbYaw) * 4.1, deckY + 0.38, sz + Math.sin(cbYaw) * 4.1);
      railR.rotation.y = cbYaw;
      this.scene.add(deck, railL, railR);

      if (i % 2 === 0) {
        for (const side of [-3.6, 3.6]) {
          const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, deckY + 5, 8), timberWallMat);
          piling.position.set(sx + Math.cos(cbYaw) * side, (deckY - 4) * 0.5, sz - Math.sin(cbYaw) * side);
          this.scene.add(piling);
        }
      }
      this.walkablePlatforms.push({ x: sx, z: sz, hw: 4.4, hd: segLen * 0.54, rotY: cbYaw, topY: deckY });
    }

    // 4. EMERALD WOODS (0, -395) — Timber Ranger Watchtower + 3 Forest Log Cabins
    const ewx = 0;
    const ewz = -395;
    const ewy = groundHeightAt(ewx, ewz);
    const towerDeck = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.45, 6.2), woodMat);
    towerDeck.position.set(ewx, ewy + 8.6, ewz);
    towerDeck.castShadow = true;
    const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(4.9, 3.0, 4), roofShingleMat);
    towerRoof.rotation.y = Math.PI / 4;
    towerRoof.position.set(ewx, ewy + 13.0, ewz);
    this.scene.add(towerDeck, towerRoof);
    for (const [lx, lz] of [
      [-2.5, -2.5],
      [2.5, -2.5],
      [-2.5, 2.5],
      [2.5, 2.5],
    ] as const) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 11.8, 0.5), timberWallMat);
      post.position.set(ewx + lx, ewy + 5.9, ewz + lz);
      this.scene.add(post);
    }
    this.walkablePlatforms.push({ x: ewx, z: ewz, hw: 3.1, hd: 3.1, rotY: 0, topY: ewy + 8.85 });
    this.spawnChest(ewx, ewz + 2.8, true);

    for (const [cx, cz, rot] of [
      [-15, -408, 0.25],
      [16, -404, -0.4],
      [-14, -380, 0.85],
    ] as const) {
      const cy = groundHeightAt(cx, cz);
      const cabin = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(7.6, 3.8, 6.2), timberWallMat);
      body.position.y = 1.9;
      body.castShadow = true;
      body.receiveShadow = true;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(5.8, 2.9, 4), roofShingleMat);
      roof.position.y = 5.2;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 6.32), warmWindowMat);
      win.position.set(0, 2.1, 0);
      cabin.add(body, roof, win);
      cabin.position.set(cx, cy, cz);
      cabin.rotation.y = rot;
      this.scene.add(cabin);
      this.solidObstacles.push({ x: cx, z: cz, hw: 3.8, hd: 3.8, topY: cy + 5.0 });
    }

    // 5. IRONVALE VILLAGE (-405, 16) — Town Fountain Plaza + 4 Cottages + Windmill
    const ivx = -405;
    const ivz = 16;
    const ivy = groundHeightAt(ivx, ivz);
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(16, 16.5, 0.35, 16), harborConcreteMat);
    plaza.position.set(ivx, ivy + 0.16, ivz);
    plaza.receiveShadow = true;
    const wellBase = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.6, 1.2, 12), harborConcreteMat);
    wellBase.position.set(ivx, ivy + 0.75, ivz);
    this.scene.add(plaza, wellBase);
    this.solidObstacles.push({ x: ivx, z: ivz, hw: 2.3, hd: 2.3, topY: ivy + 1.4 });
    this.spawnChest(ivx + 3.8, ivz, true);

    for (const [ox, oz, rYaw] of [
      [-18, -14, 0.1],
      [18, -16, -0.3],
      [-20, 16, 0.5],
      [17, 17, -0.2],
    ] as const) {
      const hx = ivx + ox;
      const hz = ivz + oz;
      const hy = groundHeightAt(hx, hz);
      const house = new THREE.Group();
      const walls = new THREE.Mesh(new THREE.BoxGeometry(8.2, 4.4, 7.0), cottagePlasterMat);
      walls.position.y = 2.2;
      walls.castShadow = true;
      walls.receiveShadow = true;
      const gable = new THREE.Mesh(new THREE.ConeGeometry(6.4, 3.2, 4), slateRoofMat);
      gable.position.y = 5.95;
      gable.rotation.y = Math.PI / 4;
      gable.castShadow = true;
      const winA = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 7.12), warmWindowMat);
      winA.position.set(-1.8, 2.3, 0);
      const winB = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 7.12), warmWindowMat);
      winB.position.set(1.8, 2.3, 0);
      house.add(walls, gable, winA, winB);
      house.position.set(hx, hy, hz);
      house.rotation.y = rYaw;
      this.scene.add(house);
      this.solidObstacles.push({ x: hx, z: hz, hw: 4.1, hd: 4.1, topY: hy + 5.8 });
    }

    // Ironvale Windmill Landmark
    const wmx = ivx - 28;
    const wmz = ivz - 2;
    const wmy = groundHeightAt(wmx, wmz);
    const millBody = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 3.5, 13.5, 10), cottagePlasterMat);
    millBody.position.set(wmx, wmy + 6.75, wmz);
    millBody.castShadow = true;
    const millCap = new THREE.Mesh(new THREE.ConeGeometry(2.9, 3.2, 10), slateRoofMat);
    millCap.position.set(wmx, wmy + 15.0, wmz);
    const sailA = new THREE.Mesh(new THREE.BoxGeometry(1.1, 11.5, 0.25), woodMat);
    sailA.position.set(wmx, wmy + 11.8, wmz + 2.6);
    sailA.rotation.z = 0.45;
    const sailB = new THREE.Mesh(new THREE.BoxGeometry(11.5, 1.1, 0.25), woodMat);
    sailB.position.set(wmx, wmy + 11.8, wmz + 2.6);
    sailB.rotation.z = 0.45;
    this.scene.add(millBody, millCap, sailA, sailB);
    this.solidObstacles.push({ x: wmx, z: wmz, hw: 3.1, hd: 3.1, topY: wmy + 16.0 });

    // 6. TITAN HARBOR (235, 345) — Seawall Quay, Cargo Gantry Crane & Containers
    const thx = 235;
    const thz = 345;
    const thy = Math.max(WATER_LEVEL + 1.4, groundHeightAt(thx, thz));
    const quay = new THREE.Mesh(new THREE.BoxGeometry(36, 1.8, 16), harborConcreteMat);
    quay.position.set(thx, WATER_LEVEL + 0.9, thz + 18);
    quay.receiveShadow = true;
    this.scene.add(quay);
    this.walkablePlatforms.push({ x: thx, z: thz + 18, hw: 18, hd: 8, rotY: 0, topY: WATER_LEVEL + 1.8 });

    const gantryBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 18, 2.2), steelBlueMat);
    gantryBase.position.set(thx - 10, thy + 9, thz + 6);
    gantryBase.castShadow = true;
    const gantryBoom = new THREE.Mesh(new THREE.BoxGeometry(24, 1.6, 2.0), steelBlueMat);
    gantryBoom.position.set(thx - 2, thy + 18, thz + 6);
    const gantryBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), beaconCyanMat);
    gantryBeacon.position.set(thx - 10, thy + 19.2, thz + 6);
    this.scene.add(gantryBase, gantryBoom, gantryBeacon);
    this.solidObstacles.push({ x: thx - 10, z: thz + 6, hw: 1.5, hd: 1.5, topY: thy + 18 });

    for (const [cx, cz, cyOff, mat] of [
      [thx + 6, thz - 4, 1.4, steelBlueMat],
      [thx + 6, thz - 4, 4.2, steelRustMat],
      [thx + 15, thz + 2, 1.4, steelRustMat],
    ] as const) {
      const cy = groundHeightAt(cx, cz);
      const crate = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.8, 2.9), mat);
      crate.position.set(cx, cy + cyOff, cz);
      crate.castShadow = true;
      crate.receiveShadow = true;
      this.scene.add(crate);
      this.solidObstacles.push({ x: cx, z: cz, hw: 3.4, hd: 1.45, topY: cy + cyOff + 1.4 });
    }
    this.spawnChest(thx + 11, thz + 18, true);

    // 7. CORAL ISLES (395, 255) — Coastal Jetty Dock & Beach Cabanas
    const cix = 395;
    const ciz = 255;
    const ciy = groundHeightAt(cix, ciz);
    const coralDock = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.45, 20), woodMat);
    coralDock.position.set(cix - 18, WATER_LEVEL + 1.1, ciz + 22);
    coralDock.rotation.y = 0.5;
    this.scene.add(coralDock);
    this.walkablePlatforms.push({ x: cix - 18, z: ciz + 22, hw: 2.4, hd: 10, rotY: 0.5, topY: WATER_LEVEL + 1.32 });

    for (const [bx, bz] of [
      [cix - 6, ciz - 6],
      [cix + 9, ciz + 4],
    ] as const) {
      const by = groundHeightAt(bx, bz);
      const cabanaFloor = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.4, 5.6), woodMat);
      cabanaFloor.position.set(bx, by + 0.35, bz);
      const thatch = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.4, 6), steelRustMat);
      thatch.position.set(bx, by + 4.4, bz);
      this.scene.add(cabanaFloor, thatch);
    }
    this.spawnChest(cix + 2, ciz + 1, true);
  }

  private buildSeason2Landmarks() {
    const cyanEmissive = new THREE.MeshBasicMaterial({ color: '#22d3ee' });
    const violetEmissive = new THREE.MeshBasicMaterial({ color: '#a855f7' });
    const amberEmissive = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
    const darkSteel = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.82 });
    const snowMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.55, metalness: 0.08 });
    const iceMat = new THREE.MeshStandardMaterial({ color: '#7dd3fc', roughness: 0.18, metalness: 0.35, emissive: new THREE.Color('#0284c7'), emissiveIntensity: 0.25 });

    // 1. NOVA REACTOR (-12, -88) — Floating energy core + rotating containment rings + sky rift beam
    const rx = -12;
    const rz = -88;
    const ry = Math.max(WATER_LEVEL + 0.6, groundHeightAt(rx, rz));
    const reactorBase = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 7.2, 1.8, 12), darkSteel);
    reactorBase.position.set(rx, ry + 0.9, rz);
    this.scene.add(reactorBase);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.95, 11.5, 0.95), darkSteel);
      pylon.position.set(rx + Math.cos(a) * 5.2, ry + 6.2, rz + Math.sin(a) * 5.2);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 9.2, 0.24), cyanEmissive);
      strip.position.set(rx + Math.cos(a) * 4.65, ry + 6.2, rz + Math.sin(a) * 4.65);
      this.scene.add(pylon, strip);
    }
    this.novaReactorCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(2.2, 1),
      new THREE.MeshBasicMaterial({ color: '#67e8f9' }),
    );
    this.novaReactorCore.position.set(rx, ry + 7.5, rz);
    this.scene.add(this.novaReactorCore);
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.18, 10, 36), violetEmissive);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.14, 10, 36), cyanEmissive);
    ring1.position.set(rx, ry + 7.5, rz);
    ring2.position.set(rx, ry + 7.5, rz);
    this.novaReactorRings = [ring1, ring2];
    this.scene.add(ring1, ring2);
    this.skyRiftBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 1.35, 130, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.16, side: THREE.DoubleSide }),
    );
    this.skyRiftBeam.position.set(rx, ry + 70, rz);
    this.scene.add(this.skyRiftBeam);
    this.spawnChest(rx, rz + 5.8, true);

    // 2. PEAK (0, 0) — Subtle warm gold corner braziers framing the central courtyard gate
    for (const [nx, nz] of [
      [-8, 26],
      [8, 26],
    ] as const) {
      const ny = groundHeightAt(nx, nz);
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.2, 1.1), darkSteel);
      pillar.position.set(nx, ny + 1.6, nz);
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 8), amberEmissive);
      flame.position.set(nx, ny + 3.45, nz);
      this.scene.add(pillar, flame);
      this.solidObstacles.push({ x: nx, z: nz, hw: 0.6, hd: 0.6, topY: ny + 3.4 });
    }

    // 3. FROST PEAK (70, -60) — Snow-capped glacial ridge & ice spires
    const fx = 70;
    const fz = -60;
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const sx = fx + Math.cos(ang) * (8 + (i % 2) * 5);
      const sz = fz + Math.sin(ang) * (8 + (i % 2) * 5);
      const sy = groundHeightAt(sx, sz);
      const h = 5 + (i % 3) * 2.8;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(2.1, h, 5), i % 2 === 0 ? snowMat : iceMat);
      spire.position.set(sx, sy + h * 0.45, sz);
      spire.rotation.y = i * 0.8;
      spire.castShadow = true;
      this.scene.add(spire);
      this.solidObstacles.push({ x: sx, z: sz, hw: 1.5, hd: 1.5, topY: sy + h * 0.9 });
    }

    // 4. CRYSTAL CAVES (112, 0) — Glowing violet & cyan crystal clusters framing the vault
    const crystalMatA = new THREE.MeshStandardMaterial({ color: '#c084fc', emissive: new THREE.Color('#7e22ce'), emissiveIntensity: 0.65, roughness: 0.15, metalness: 0.4 });
    const crystalMatB = new THREE.MeshStandardMaterial({ color: '#67e8f9', emissive: new THREE.Color('#0891b2'), emissiveIntensity: 0.6, roughness: 0.15, metalness: 0.4 });
    for (const [ox, oz, h, tilt, mat] of [
      [108, -5.5, 4.8, 0.22, crystalMatA],
      [115, -5.2, 5.6, -0.18, crystalMatB],
      [109, 5.8, 4.4, -0.2, crystalMatB],
      [116, 5.4, 5.2, 0.15, crystalMatA],
    ] as const) {
      const cy = groundHeightAt(ox, oz);
      const shard = new THREE.Mesh(new THREE.ConeGeometry(1.1, h, 6), mat);
      shard.position.set(ox, cy + h * 0.45, oz);
      shard.rotation.z = tilt;
      this.scene.add(shard);
    }

    // 5. SHADOW BASE (-75, -55) — Stealth radar spire with pulsing violet tip
    const sbx = -75;
    const sbz = -55;
    const sby = groundHeightAt(sbx, sbz);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.42, 13, 8), darkSteel);
    antenna.position.set(sbx + 9, sby + 6.5, sbz - 6);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 10), violetEmissive);
    tip.position.set(sbx + 9, sby + 13.2, sbz - 6);
    this.scene.add(antenna, tip);

    // 6. ROYAL OUTPOST (-80, 65) — Elevated tactical sniper watchtower
    const rtx = -70;
    const rtz = 58;
    const rty = groundHeightAt(rtx, rtz);
    const watchDeck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.5, 5.2), darkSteel);
    watchDeck.position.set(rtx, rty + 7.2, rtz);
    for (const [dx, dz] of [[-2.1, -2.1], [2.1, -2.1], [-2.1, 2.1], [2.1, 2.1]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.2, 0.45), darkSteel);
      leg.position.set(rtx + dx, rty + 3.6, rtz + dz);
      this.scene.add(leg);
    }
    this.scene.add(watchDeck);
    this.solidObstacles.push({ x: rtx, z: rtz, hw: 2.5, hd: 2.5, topY: rty + 7.5 });

    // 7. LOST HARBOR (75, 62) — Industrial gantry crane
    const hx = 68;
    const hz = 42;
    const hy = groundHeightAt(hx, hz);
    const craneMast = new THREE.Mesh(new THREE.BoxGeometry(1.1, 16, 1.1), darkSteel);
    craneMast.position.set(hx, hy + 8, hz);
    const craneBoom = new THREE.Mesh(new THREE.BoxGeometry(18, 0.9, 1.1), amberEmissive);
    craneBoom.position.set(hx + 4, hy + 15.6, hz);
    this.scene.add(craneMast, craneBoom);

    // 8. STORM VALLEY (0, 95) — Lightning collector pylons
    for (const sx of [-16, 0, 16]) {
      const sy = groundHeightAt(sx, 94);
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.65, 9.5, 8), darkSteel);
      pylon.position.set(sx, sy + 4.75, 94);
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.14, 8, 18), cyanEmissive);
      coil.rotation.x = Math.PI / 2;
      coil.position.set(sx, sy + 8.6, 94);
      this.scene.add(pylon, coil);
    }
  }

  private spawnVehicles() {
    const allSpawns: Array<{ x: number; z: number; type: 'suv' | 'buggy' | 'sports_car' | 'monster_truck' }> = [
      // PEAK Garage & Plateau Elite Vehicles
      { x: -13, z: 22, type: 'sports_car' },
      { x: 14, z: 22, type: 'monster_truck' },
      { x: -28, z: 12, type: 'suv' },
      { x: 26, z: 16, type: 'buggy' },
      // Classic Inner POI Vehicles
      { x: -58, z: 42, type: 'sports_car' },
      { x: 46, z: 32, type: 'monster_truck' },
      { x: 6, z: -48, type: 'buggy' },
      { x: -52, z: -42, type: 'suv' },
      // Mega Expansion Highway & New POI Vehicles
      { x: 158, z: -24, type: 'sports_car' },
      { x: 204, z: -12, type: 'monster_truck' },
      { x: -116, z: 92, type: 'suv' },
      { x: -196, z: 162, type: 'buggy' },
      { x: -162, z: -146, type: 'sports_car' },
      { x: 26, z: -196, type: 'monster_truck' },
      { x: 86, z: 178, type: 'suv' },
      // Nature & Map Expansion 8.0 Outer Region Vehicles
      { x: 8, z: -362, type: 'monster_truck' },
      { x: -378, z: 16, type: 'sports_car' },
      { x: 224, z: 328, type: 'suv' },
      { x: 382, z: 244, type: 'buggy' },
      { x: -240, z: -235, type: 'sports_car' },
      { x: 240, z: -235, type: 'monster_truck' },
    ];
    const spawns = allSpawns.filter(
      (s) => Math.hypot(s.x, s.z) < this.mapRadius - 22 && groundHeightAt(s.x, s.z) > WATER_LEVEL + 0.45,
    );
    const vehBodySuv = new THREE.MeshStandardMaterial({ color: '#3b4238', roughness: 0.48, metalness: 0.55 });
    const vehBodyBuggy = new THREE.MeshStandardMaterial({ color: '#786246', roughness: 0.48, metalness: 0.55 });
    const vehBodySports = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.22, metalness: 0.85 }); // Crimson Supercar
    const vehBodyMonster = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.7 }); // Monster Truck
    const vehFrameMat = new THREE.MeshStandardMaterial({ color: '#1b1e24', roughness: 0.65, metalness: 0.4 });
    const vehGlassMat = new THREE.MeshStandardMaterial({ color: '#18222e', roughness: 0.1, metalness: 0.45, envMapIntensity: 1.3 });
    const vehTireMat = new THREE.MeshStandardMaterial({ color: '#121316', roughness: 0.9 });
    const vehLampMat = new THREE.MeshBasicMaterial({ color: '#fef3c7' });

    const suvChassisGeo = new THREE.BoxGeometry(2.2, 0.9, 4.4);
    const buggyChassisGeo = new THREE.BoxGeometry(1.9, 0.65, 3.7);
    const sportsChassisGeo = new THREE.BoxGeometry(2.1, 0.55, 4.6); // Low profile sports car
    const monsterChassisGeo = new THREE.BoxGeometry(2.4, 1.2, 4.8); // Huge monster truck
    const suvCabinGeo = new THREE.BoxGeometry(2.0, 0.78, 2.4);
    const buggyRollGeo = new THREE.BoxGeometry(1.72, 0.75, 1.9);
    const sportsCabinGeo = new THREE.BoxGeometry(1.8, 0.52, 2.1);
    const monsterCabinGeo = new THREE.BoxGeometry(2.2, 0.95, 2.6);
    const vehWheelGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.34, 14);
    const monsterWheelGeo = new THREE.CylinderGeometry(0.78, 0.78, 0.62, 16); // Massive wheels
    const vehLampGeo = new THREE.BoxGeometry(0.28, 0.14, 0.08);

    for (let i = 0; i < spawns.length; i++) {
      const s = spawns[i];
      const y = groundHeightAt(s.x, s.z);
      const g = new THREE.Group();
      const wheels: THREE.Mesh[] = [];
      const vtype = s.type;

      let bodyMat = vehBodySuv;
      let chassisGeo = suvChassisGeo;
      let cabinGeo = suvCabinGeo;
      let wheelGeo = vehWheelGeo;
      let maxSpd = 25;
      let wheelRadiusY = 0.44;

      if (vtype === 'buggy') {
        bodyMat = vehBodyBuggy;
        chassisGeo = buggyChassisGeo;
        maxSpd = 30;
      } else if (vtype === 'sports_car') {
        bodyMat = vehBodySports;
        chassisGeo = sportsChassisGeo;
        cabinGeo = sportsCabinGeo;
        maxSpd = 38; // Super fast Free Fire sports car
      } else if (vtype === 'monster_truck') {
        bodyMat = vehBodyMonster;
        chassisGeo = monsterChassisGeo;
        cabinGeo = monsterCabinGeo;
        wheelGeo = monsterWheelGeo;
        maxSpd = 32;
        wheelRadiusY = 0.78;
      }

      const chassis = new THREE.Mesh(chassisGeo, bodyMat);
      chassis.position.y = vtype === 'monster_truck' ? 1.1 : (vtype === 'sports_car' ? 0.65 : 0.88);
      chassis.castShadow = true;
      chassis.receiveShadow = true;
      g.add(chassis);

      if (vtype === 'sports_car') {
        const cabin = new THREE.Mesh(cabinGeo, vehGlassMat);
        cabin.position.set(0, 1.15, -0.2);
        g.add(cabin);
        const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.5), vehFrameMat);
        spoiler.position.set(0, 1.35, -2.0);
        g.add(spoiler);
      } else if (vtype === 'monster_truck') {
        const cabin = new THREE.Mesh(cabinGeo, vehGlassMat);
        cabin.position.set(0, 2.0, -0.1);
        g.add(cabin);
      } else if (vtype === 'suv') {
        const cabin = new THREE.Mesh(suvCabinGeo, vehGlassMat);
        cabin.position.set(0, 1.68, -0.2);
        g.add(cabin);
      } else {
        const rollCage = new THREE.Mesh(buggyRollGeo, vehFrameMat);
        rollCage.position.set(0, 1.48, -0.15);
        g.add(rollCage);
      }

      const wxSpan = vtype === 'monster_truck' ? 1.3 : (vtype === 'sports_car' ? 1.15 : 1.1);
      const wzSpan = vtype === 'monster_truck' ? 1.7 : (vtype === 'sports_car' ? 1.8 : 1.4);
      for (const wx of [-wxSpan, wxSpan]) {
        for (const wz of [-wzSpan, wzSpan]) {
          const w = new THREE.Mesh(wheelGeo, vehTireMat);
          w.rotation.z = Math.PI / 2;
          w.position.set(wx, wheelRadiusY, wz);
          g.add(w);
          wheels.push(w);
        }
      }

      // Headlights
      for (const lx of [-0.72, 0.72]) {
        const lamp = new THREE.Mesh(vehLampGeo, vehLampMat);
        lamp.position.set(lx, vtype === 'monster_truck' ? 1.2 : 0.95, vtype === 'sports_car' ? 2.3 : 2.22);
        g.add(lamp);
      }

      g.position.set(s.x, y, s.z);
      this.scene.add(g);

      let vehName: LocalizedText = { ar: 'مدرعة دفع رباعي', en: 'Tactical 4x4 SUV' };
      if (vtype === 'buggy') vehName = { ar: 'عربة استطلاع صحراوية', en: 'Recon Buggy' };
      else if (vtype === 'sports_car') vehName = { ar: 'سيارة رياضية خارقة', en: 'Crimson Sports Car' };
      else if (vtype === 'monster_truck') vehName = { ar: 'شاحنة عملاقة (Monster Truck)', en: 'Monster Truck' };

      this.vehicles.push({
        id: `veh_${i}`,
        type: vtype,
        name: vehName,
        x: s.x,
        y,
        z: s.z,
        yaw: i * 1.1,
        speed: 0,
        fuel: 100,
        maxSpeed: maxSpd,
        radius: 2.3,
        mesh: g,
        wheels,
        headlight: null,
      });
      g.rotation.y = i * 1.1;
    }
  }

  private spawnMedicVehicleForBot(bot: Actor): VehicleEntity {
    const sx = bot.x + 2.4;
    const sz = bot.z + 2.4;
    const sy = this.modeDef.isTraining ? 0 : Math.max(WATER_LEVEL + 0.2, groundHeightAt(sx, sz));
    const g = new THREE.Group();
    const wheels: THREE.Mesh[] = [];

    const bodyMat = new THREE.MeshStandardMaterial({ color: '#059669', roughness: 0.28, metalness: 0.72 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.55, metalness: 0.45 });
    const neonMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
    const medicWhiteMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
    const medicRedMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
    const tireMat = new THREE.MeshStandardMaterial({ color: '#121316', roughness: 0.9 });
    const lampMat = new THREE.MeshBasicMaterial({ color: '#fef3c7' });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.58, 4.4), bodyMat);
    chassis.position.y = 0.66;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    g.add(chassis);

    const rollBar = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.14, 0.16), trimMat);
    rollBar.position.set(0, 1.42, -0.55);
    g.add(rollBar);

    for (const sxBar of [-0.86, 0.86]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.65, 0.14), trimMat);
      pillar.position.set(sxBar, 1.12, -0.55);
      g.add(pillar);
    }

    const medicBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 0.28), neonMat);
    medicBeacon.position.set(0, 1.54, -0.55);
    g.add(medicBeacon);

    const crossBg = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.04, 0.76), medicWhiteMat);
    crossBg.position.set(0, 0.97, 1.28);
    g.add(crossBg);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.05, 0.18), medicRedMat);
    crossH.position.set(0, 0.98, 1.28);
    g.add(crossH);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.52), medicRedMat);
    crossV.position.set(0, 0.98, 1.28);
    g.add(crossV);

    const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.36, 14);
    for (const wx of [-1.14, 1.14]) {
      for (const wz of [-1.52, 1.52]) {
        const w = new THREE.Mesh(wheelGeo, tireMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.45, wz);
        g.add(w);
        wheels.push(w);
      }
    }

    for (const lx of [-0.72, 0.72]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.08), lampMat);
      lamp.position.set(lx, 0.74, 2.22);
      g.add(lamp);
    }

    g.position.set(sx, sy, sz);
    g.rotation.y = bot.yaw;
    this.scene.add(g);

    const veh: VehicleEntity = {
      id: `veh_medic_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'sports_car',
      name: { ar: 'سيارة إسعاف سيمو', en: "Simo's Medic Car" },
      x: sx,
      y: sy,
      z: sz,
      yaw: bot.yaw,
      speed: 0,
      fuel: 100,
      maxSpeed: 36,
      radius: 2.25,
      mesh: g,
      wheels,
      headlight: null,
      driverActorId: bot.id,
    };
    this.vehicles.push(veh);
    return veh;
  }

  private buildTrainingArena() {
    this.scene.background = new THREE.Color('#64768a');
    this.scene.fog = new THREE.FogExp2('#6a7b8e', 0.0055);

    const asphalt = createAsphaltTexture(false);
    asphalt.map.repeat.set(16, 16);
    asphalt.bumpMap.repeat.set(16, 16);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160),
      new THREE.MeshStandardMaterial({
        map: asphalt.map,
        bumpMap: asphalt.bumpMap,
        bumpScale: 0.03,
        roughness: 0.72,
        metalness: 0.1,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(160, 40, '#64748b', '#334155');
    grid.position.y = 0.03;
    this.scene.add(grid);

    // Realistic Steel Tactical Silhouette Shooting Targets
    const targetMatBody = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.72 });
    const targetMatHead = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.35, metalness: 0.65 });
    const postMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5, metalness: 0.75 });

    const distances = this.trainingSubMode === 'sniper' ? [-45, -62, -78] : [-18, -28, -38];
    let idx = 0;
    for (const dz of distances) {
      for (const dx of [-16, -8, 0, 8, 16]) {
        const g = new THREE.Group();
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.3, 8), postMat);
        post.position.y = 0.65;
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.3, 0.22), targetMatBody.clone());
        body.position.y = 1.65;
        body.castShadow = true;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), targetMatHead.clone());
        head.position.y = 2.62;
        g.add(post, body, head);
        g.position.set(dx, 0, dz);
        this.scene.add(g);
        this.trainingTargets.push({
          id: `tt_${idx++}`,
          baseX: dx,
          baseY: 0,
          baseZ: dz,
          speed: this.trainingSubMode === 'aim' ? 1.8 + Math.random() * 1.6 : this.trainingSubMode === 'sniper' ? 0.9 : 0.4,
          amp: this.trainingSubMode === 'aim' ? 3.5 : 1.5,
          phase: Math.random() * Math.PI * 2,
          alive: true,
          respawn: 0,
          mesh: g,
          headMesh: head,
          bodyMesh: body,
        });
      }
    }

    if (this.trainingSubMode === 'build_edit') {
      for (let i = 0; i < 4; i++) {
        this.placeBuildAt('wall', 'wood', 'solid', -8 + i * 5.2, 0, -8, 0, 0, false);
      }
    }

    this.spawnChest(-12, 6, true);
    this.spawnChest(12, 6, false);

    // 3D Tactical Secret Code Platform (6-digit Terminal)
    const termGroup = new THREE.Group();
    termGroup.position.set(this.codeTerminalPos.x, 0, this.codeTerminalPos.z);

    const basePad = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 2.9, 0.22, 8),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.72 }),
    );
    basePad.position.y = 0.11;
    basePad.receiveShadow = true;
    termGroup.add(basePad);

    const innerPad = new THREE.Mesh(
      new THREE.CylinderGeometry(2.05, 2.15, 0.08, 8),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.38, metalness: 0.65 }),
    );
    innerPad.position.y = 0.24;
    termGroup.add(innerPad);

    const ringMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    this.codeTerminalRing = new THREE.Mesh(new THREE.TorusGeometry(2.18, 0.055, 8, 32), ringMat);
    this.codeTerminalRing.rotation.x = Math.PI / 2;
    this.codeTerminalRing.position.y = 0.3;
    termGroup.add(this.codeTerminalRing);

    const kioskPillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 1.35, 0.55),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.42, metalness: 0.78 }),
    );
    kioskPillar.position.set(0, 0.9, 0);
    kioskPillar.castShadow = true;
    termGroup.add(kioskPillar);

    const screenBezel = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.76, 0.12),
      new THREE.MeshStandardMaterial({ color: '#0b0e14', roughness: 0.35, metalness: 0.8 }),
    );
    screenBezel.position.set(0, 1.72, 0.08);
    screenBezel.rotation.x = -0.35;
    termGroup.add(screenBezel);

    this.codeTerminalScreenMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0ea5e9',
      emissiveIntensity: 1.3,
      roughness: 0.2,
    });
    const screenGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.62), this.codeTerminalScreenMat);
    screenGlass.position.set(0, 1.74, 0.148);
    screenGlass.rotation.x = -0.35;
    termGroup.add(screenGlass);

    const glowHalo = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 3.2, 24),
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    glowHalo.rotation.x = -Math.PI / 2;
    glowHalo.position.y = 0.28;
    termGroup.add(glowHalo);

    this.scene.add(termGroup);
    this.solidObstacles.push({
      x: this.codeTerminalPos.x,
      z: this.codeTerminalPos.z,
      hw: 0.55,
      hd: 0.55,
      topY: 2.2,
    });
  }

  private spawnTree(
    x: number,
    y: number,
    z: number,
    species: 'palm' | 'pine' | 'oak' | 'birch' | 'redwood' | boolean,
  ) {
    const resolvedSpecies: 'palm' | 'pine' | 'oak' | 'birch' | 'redwood' =
      typeof species === 'boolean'
        ? Math.hypot(x + 222, z - 178) < 62 || Math.hypot(x - 98, z - 212) < 28 || y < 1.3
          ? 'palm'
          : species
            ? 'pine'
            : 'oak'
        : species;

    if (!this.sharedTreeGeos) {
      const rootFlare = new THREE.CylinderGeometry(0.42, 0.88, 0.9, 7);
      const palmSegs = Array.from({ length: 6 }, (_, s) => new THREE.CylinderGeometry(0.3 - s * 0.028, 0.36 - s * 0.028, 1.35, 7));
      const palmFrond = new THREE.BoxGeometry(0.56, 0.06, 3.3);
      const palmCoconut = new THREE.SphereGeometry(0.22, 6, 6);
      const crownX = Math.sin(5 * 0.22) * 0.56;
      const crownY = 7.55;
      const palmBarkParts: Parameters<typeof mergeStaticGeos>[0] = [
        ...palmSegs.map((geo, s) => ({
          geo,
          pos: [Math.sin(s * 0.22) * 0.56, 0.65 + s * 1.24, 0] as [number, number, number],
          rot: [0, 0, -0.065 * s] as [number, number, number],
        })),
        ...[0, 1, 2].map((c) => {
          const ca = (c / 3) * Math.PI * 2;
          return {
            geo: palmCoconut,
            pos: [crownX + Math.sin(ca) * 0.34, crownY - 0.38, Math.cos(ca) * 0.34] as [number, number, number],
          };
        }),
      ];
      const palmLeafAParts: Parameters<typeof mergeStaticGeos>[0] = [];
      const palmLeafBParts: Parameters<typeof mergeStaticGeos>[0] = [];
      for (let f = 0; f < 9; f++) {
        const fa = (f / 9) * Math.PI * 2;
        const part = {
          geo: palmFrond,
          pos: [crownX + Math.sin(fa) * 1.55, crownY - (f % 2) * 0.14, Math.cos(fa) * 1.55] as [number, number, number],
          rot: [0.34 + (f % 3) * 0.08, fa, 0] as [number, number, number],
        };
        (f % 2 === 0 ? palmLeafAParts : palmLeafBParts).push(part);
      }

      const redwoodTrunk = new THREE.CylinderGeometry(0.38, 0.94, 9.6, 8);
      const redwoodBoughs = [
        new THREE.ConeGeometry(3.6, 3.2, 8),
        new THREE.ConeGeometry(3.05, 2.9, 8),
        new THREE.ConeGeometry(2.45, 2.6, 8),
        new THREE.ConeGeometry(1.85, 2.2, 8),
        new THREE.ConeGeometry(1.25, 1.85, 8),
        new THREE.ConeGeometry(0.75, 1.45, 7),
      ];
      const rwYs = [5.4, 7.1, 8.7, 10.1, 11.4, 12.5];

      const pineTrunk = new THREE.CylinderGeometry(0.2, 0.56, 6.0, 8);
      const pineBoughs = [
        new THREE.ConeGeometry(2.75, 2.7, 8),
        new THREE.ConeGeometry(2.25, 2.4, 8),
        new THREE.ConeGeometry(1.75, 2.1, 8),
        new THREE.ConeGeometry(1.22, 1.75, 8),
        new THREE.ConeGeometry(0.72, 1.4, 7),
      ];
      const pineYs = [3.6, 5.1, 6.45, 7.7, 8.8];
      const pineSnowCap = new THREE.ConeGeometry(0.76, 1.25, 7);
      pineSnowCap.translate(0, 8.95, 0);

      const birchTrunk = new THREE.CylinderGeometry(0.16, 0.34, 5.2, 7);
      const birchFork = new THREE.CylinderGeometry(0.08, 0.15, 2.2, 6);
      const birchLobes = [
        new THREE.IcosahedronGeometry(1.48, 1),
        new THREE.IcosahedronGeometry(1.28, 1),
        new THREE.IcosahedronGeometry(1.22, 1),
        new THREE.IcosahedronGeometry(1.12, 1),
      ];
      const birchClusters: Array<[number, number, number]> = [
        [-0.75, 5.8, 0.25],
        [0.85, 6.1, -0.2],
        [0.05, 6.9, 0.15],
        [-0.2, 5.5, -0.65],
      ];

      const oakTrunk = new THREE.CylinderGeometry(0.32, 0.62, 4.3, 8);
      const oakLimb1 = new THREE.CylinderGeometry(0.14, 0.24, 2.5, 6);
      const oakLimb2 = new THREE.CylinderGeometry(0.13, 0.22, 2.3, 6);
      const oakLimb3 = new THREE.CylinderGeometry(0.11, 0.19, 2.1, 6);
      const oakLimb4 = new THREE.CylinderGeometry(0.11, 0.18, 1.9, 6);
      const oakLobes = [
        new THREE.IcosahedronGeometry(2.15, 1),
        new THREE.IcosahedronGeometry(1.65, 1),
        new THREE.IcosahedronGeometry(1.72, 1),
        new THREE.IcosahedronGeometry(1.52, 1),
        new THREE.IcosahedronGeometry(1.45, 1),
        new THREE.IcosahedronGeometry(1.38, 1),
      ];
      const oakClusters: Array<[number, number, number]> = [
        [0, 5.8, 0],
        [-1.45, 5.0, 0.52],
        [1.48, 5.1, -0.4],
        [0.25, 4.9, 1.35],
        [-0.3, 4.8, -1.25],
        [-0.25, 6.75, -0.15],
      ];

      this.sharedTreeGeos = {
        palmBark: mergeStaticGeos(palmBarkParts),
        palmLeafA: mergeStaticGeos(palmLeafAParts),
        palmLeafB: mergeStaticGeos(palmLeafBParts),
        redwoodBark: mergeStaticGeos([
          { geo: rootFlare, pos: [0, 0.45, 0], scale: [1.45, 1.35, 1.45] },
          { geo: redwoodTrunk, pos: [0, 4.8, 0] },
        ]),
        redwoodLeafA: mergeStaticGeos(
          rwYs
            .map((ty, idx) => ({ ty, idx }))
            .filter(({ idx }) => idx % 2 === 0)
            .map(({ ty, idx }) => ({ geo: redwoodBoughs[idx], pos: [0.14, ty, 0], rot: [0, idx * 0.72, 0] })),
        ),
        redwoodLeafB: mergeStaticGeos(
          rwYs
            .map((ty, idx) => ({ ty, idx }))
            .filter(({ idx }) => idx % 2 === 1)
            .map(({ ty, idx }) => ({ geo: redwoodBoughs[idx], pos: [-0.14, ty, 0], rot: [0, idx * 0.72, 0] })),
        ),
        pineBark: mergeStaticGeos([
          { geo: rootFlare, pos: [0, 0.42, 0] },
          { geo: pineTrunk, pos: [0, 3.0, 0] },
        ]),
        pineLeafA: mergeStaticGeos(
          pineYs
            .map((ty, idx) => ({ ty, idx }))
            .filter(({ idx }) => idx % 2 === 0)
            .map(({ ty, idx }) => ({ geo: pineBoughs[idx], pos: [0.08, ty, 0], rot: [0, idx * 0.85, 0] })),
        ),
        pineLeafB: mergeStaticGeos(
          pineYs
            .map((ty, idx) => ({ ty, idx }))
            .filter(({ idx }) => idx % 2 === 1)
            .map(({ ty, idx }) => ({ geo: pineBoughs[idx], pos: [-0.08, ty, 0], rot: [0, idx * 0.85, 0] })),
        ),
        pineSnowCap,
        birchBark: mergeStaticGeos([
          { geo: birchTrunk, pos: [0, 2.6, 0] },
          { geo: birchFork, pos: [-0.45, 4.7, 0.15], rot: [0, 0, 0.42] },
          { geo: birchFork, pos: [0.45, 4.9, -0.15], rot: [0, 0, -0.38] },
        ]),
        birchLeafA: mergeStaticGeos(
          birchClusters
            .map((pos, idx) => ({ pos, idx }))
            .filter(({ idx }) => idx % 2 === 0)
            .map(({ pos, idx }) => ({ geo: birchLobes[idx], pos, scale: [1.05, 0.92, 1.05] })),
        ),
        birchLeafB: mergeStaticGeos(
          birchClusters
            .map((pos, idx) => ({ pos, idx }))
            .filter(({ idx }) => idx % 2 === 1)
            .map(({ pos, idx }) => ({ geo: birchLobes[idx], pos, scale: [1.05, 0.92, 1.05] })),
        ),
        oakBark: mergeStaticGeos([
          { geo: rootFlare, pos: [0, 0.42, 0], scale: [1.15, 1.0, 1.15] },
          { geo: oakTrunk, pos: [0, 2.15, 0] },
          { geo: oakLimb1, pos: [0.75, 4.0, 0.25], rot: [0, 0, -0.65] },
          { geo: oakLimb2, pos: [-0.72, 3.85, -0.25], rot: [0, 0, 0.6] },
          { geo: oakLimb3, pos: [0.15, 4.1, 0.72], rot: [0.58, 0, 0] },
          { geo: oakLimb4, pos: [-0.2, 4.0, -0.68], rot: [-0.55, 0, 0] },
        ]),
        oakLeafA: mergeStaticGeos(
          oakClusters
            .map((pos, idx) => ({ pos, idx }))
            .filter(({ idx }) => idx % 2 === 0)
            .map(({ pos, idx }) => ({ geo: oakLobes[idx], pos, rot: [0, idx * 0.75, 0], scale: [1.16, 0.88, 1.12] })),
        ),
        oakLeafB: mergeStaticGeos(
          oakClusters
            .map((pos, idx) => ({ pos, idx }))
            .filter(({ idx }) => idx % 2 === 1)
            .map(({ pos, idx }) => ({ geo: oakLobes[idx], pos, rot: [0, idx * 0.75, 0], scale: [1.16, 0.88, 1.12] })),
        ),
      };

      // Dispose temporary unmerged template geometries immediately
      rootFlare.dispose();
      palmSegs.forEach((p) => p.dispose());
      palmFrond.dispose();
      palmCoconut.dispose();
      redwoodTrunk.dispose();
      redwoodBoughs.forEach((b) => b.dispose());
      pineTrunk.dispose();
      pineBoughs.forEach((b) => b.dispose());
      birchTrunk.dispose();
      birchFork.dispose();
      birchLobes.forEach((l) => l.dispose());
      oakTrunk.dispose();
      oakLimb1.dispose();
      oakLimb2.dispose();
      oakLimb3.dispose();
      oakLimb4.dispose();
      oakLobes.forEach((l) => l.dispose());
    }

    const tg = this.sharedTreeGeos!;
    const g = new THREE.Group();
    const barkMat =
      this.sharedBarkMat ??
      new THREE.MeshStandardMaterial({ map: createMaterialTexture('wood'), color: '#5c4028', roughness: 0.92 });
    const deepCanopyMat =
      this.sharedDeepCanopyMat ?? new THREE.MeshStandardMaterial({ color: '#224a24', roughness: 0.82, metalness: 0.02 });
    const allowTreeShadow = !this.isSoftwareGl && this.settings.graphicsQuality !== 'low';

    if (resolvedSpecies === 'palm') {
      const palmLeafMat =
        this.sharedPalmLeafMat ?? new THREE.MeshStandardMaterial({ color: '#3b7330', roughness: 0.7, side: THREE.DoubleSide });
      const bMesh = new THREE.Mesh(tg.palmBark, barkMat);
      bMesh.castShadow = allowTreeShadow;
      const lMeshA = new THREE.Mesh(tg.palmLeafA, palmLeafMat);
      lMeshA.castShadow = allowTreeShadow;
      const lMeshB = new THREE.Mesh(tg.palmLeafB, deepCanopyMat);
      lMeshB.castShadow = allowTreeShadow;
      g.add(bMesh, lMeshA, lMeshB);
    } else if (resolvedSpecies === 'redwood') {
      const pineMat =
        this.sharedPineLeafMat ?? new THREE.MeshStandardMaterial({ color: '#1b3d24', roughness: 0.84, metalness: 0.02 });
      const bMesh = new THREE.Mesh(tg.redwoodBark, barkMat);
      bMesh.castShadow = allowTreeShadow;
      const lMeshA = new THREE.Mesh(tg.redwoodLeafA, pineMat);
      lMeshA.castShadow = allowTreeShadow;
      const lMeshB = new THREE.Mesh(tg.redwoodLeafB, deepCanopyMat);
      lMeshB.castShadow = allowTreeShadow;
      g.add(bMesh, lMeshA, lMeshB);
    } else if (resolvedSpecies === 'pine') {
      const pineMat =
        this.sharedPineLeafMat ?? new THREE.MeshStandardMaterial({ color: '#1b3d24', roughness: 0.84, metalness: 0.02 });
      const bMesh = new THREE.Mesh(tg.pineBark, barkMat);
      bMesh.castShadow = allowTreeShadow;
      const lMeshA = new THREE.Mesh(tg.pineLeafA, pineMat);
      lMeshA.castShadow = allowTreeShadow;
      const lMeshB = new THREE.Mesh(tg.pineLeafB, deepCanopyMat);
      lMeshB.castShadow = allowTreeShadow;
      g.add(bMesh, lMeshA, lMeshB);
      if (y > 9.0 && this.sharedPineSnowMat) {
        g.add(new THREE.Mesh(tg.pineSnowCap, this.sharedPineSnowMat));
      }
    } else if (resolvedSpecies === 'birch') {
      const birchBark = this.sharedBirchBarkMat ?? barkMat;
      const birchLeaf = this.sharedBirchLeafMat ?? deepCanopyMat;
      const bMesh = new THREE.Mesh(tg.birchBark, birchBark);
      bMesh.castShadow = allowTreeShadow;
      const lMeshA = new THREE.Mesh(tg.birchLeafA, birchLeaf);
      lMeshA.castShadow = allowTreeShadow;
      const lMeshB = new THREE.Mesh(tg.birchLeafB, this.sharedOakLeafMat ?? birchLeaf);
      lMeshB.castShadow = allowTreeShadow;
      g.add(bMesh, lMeshA, lMeshB);
    } else {
      const oakMat =
        this.sharedOakLeafMat ?? new THREE.MeshStandardMaterial({ color: '#2f5e2a', roughness: 0.78, metalness: 0.02 });
      const bMesh = new THREE.Mesh(tg.oakBark, barkMat);
      bMesh.castShadow = allowTreeShadow;
      const lMeshA = new THREE.Mesh(tg.oakLeafA, oakMat);
      lMeshA.castShadow = allowTreeShadow;
      const lMeshB = new THREE.Mesh(tg.oakLeafB, deepCanopyMat);
      lMeshB.castShadow = allowTreeShadow;
      g.add(bMesh, lMeshA, lMeshB);
    }

    g.position.set(x, y, z);
    const baseScale = resolvedSpecies === 'redwood' ? 1.15 : 0.92;
    const scale = baseScale + ((Math.abs(Math.sin(x * 0.17 + z * 0.23)) * 10) % 1) * 0.45;
    g.scale.setScalar(scale);
    g.rotation.y = (x + z) * 0.35;
    this.scene.add(g);
    this.windTrees.push({
      group: g,
      baseRotZ: g.rotation.z,
      baseRotX: g.rotation.x,
      phase: x * 0.13 + z * 0.19,
      gustMult: resolvedSpecies === 'palm' ? 1.55 : resolvedSpecies === 'birch' ? 1.25 : 0.95,
    });
    this.harvestNodes.push({
      id: `tree_${this.harvestNodes.length}`,
      material: 'wood',
      x,
      y,
      z,
      hp: resolvedSpecies === 'redwood' ? 140 : 100,
      mesh: g,
    });
  }

  private spawnMeadowGrass() {
    const isMega = this.mapRadius > 400;
    const isMini = this.mapRadius < 150;
    const grassCount = isMega ? (this.isSoftwareGl ? 1400 : 4200) : isMini ? 550 : 1800;
    const fernCount = isMega ? (this.isSoftwareGl ? 220 : 620) : isMini ? 110 : 280;
    const bushCount = isMega ? (this.isSoftwareGl ? 160 : 420) : isMini ? 75 : 190;
    const flowerCount = isMega ? (this.isSoftwareGl ? 180 : 480) : isMini ? 90 : 220;

    // 1. Build multi-blade 3-stem grass tuft BufferGeometry (pivot at y = 0)
    const bladesPerTuft = 3;
    const vertsPerBlade = 9; // 3 triangles forming a tapered 3D spire
    const posArr = new Float32Array(bladesPerTuft * vertsPerBlade * 3);
    const bladeDefs = [
      { ox: 0.0, oz: 0.0, h: 0.85, leanX: 0.1, leanZ: 0.06, w: 0.09 },
      { ox: -0.14, oz: 0.1, h: 0.68, leanX: -0.14, leanZ: 0.12, w: 0.08 },
      { ox: 0.13, oz: -0.09, h: 0.74, leanX: 0.13, leanZ: -0.14, w: 0.08 },
    ];
    let ptr = 0;
    const pushTri = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number) => {
      posArr[ptr++] = ax; posArr[ptr++] = ay; posArr[ptr++] = az;
      posArr[ptr++] = bx; posArr[ptr++] = by; posArr[ptr++] = bz;
      posArr[ptr++] = cx; posArr[ptr++] = cy; posArr[ptr++] = cz;
    };
    bladeDefs.forEach((b, bi) => {
      const a = bi * 2.1;
      const dx = Math.cos(a) * b.w;
      const dz = Math.sin(a) * b.w;
      const p0: [number, number, number] = [b.ox + dx, 0, b.oz + dz];
      const p1: [number, number, number] = [b.ox - dx, 0, b.oz - dz];
      const p2: [number, number, number] = [b.ox - dz * 0.85, 0, b.oz + dx * 0.85];
      const tip: [number, number, number] = [b.ox + b.leanX, b.h, b.oz + b.leanZ];
      pushTri(...p0, ...p1, ...tip);
      pushTri(...p1, ...p2, ...tip);
      pushTri(...p2, ...p0, ...tip);
    });
    const tuftGeo = new THREE.BufferGeometry();
    tuftGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    tuftGeo.computeVertexNormals();

    const grassMat = new THREE.MeshLambertMaterial({
      color: '#ffffff',
      side: THREE.DoubleSide,
    });
    grassMat.onBeforeCompile = (shader) => {
      shader.uniforms.uGrassTime = this.grassWindUniform;
      shader.uniforms.uGrassWind = this.grassWindStrengthUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform float uGrassTime;\nuniform float uGrassWind;',
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float tipMask = smoothstep(0.08, 0.85, position.y);
           #ifdef USE_INSTANCING
             vec3 wRoot = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
           #else
             vec3 wRoot = vec3(0.0);
           #endif
           float gust = sin(uGrassTime * 2.1 + wRoot.x * 0.14 + wRoot.z * 0.12) * 0.13
                      + cos(uGrassTime * 3.4 + wRoot.z * 0.25) * 0.05;
           transformed.x += gust * tipMask * uGrassWind;
           transformed.z += gust * 0.55 * tipMask * uGrassWind;`,
        );
    };

    const grassInst = new THREE.InstancedMesh(tuftGeo, grassMat, grassCount);
    grassInst.receiveShadow = false;

    const fernGeo = new THREE.ConeGeometry(0.62, 0.42, 6, 1, true);
    fernGeo.scale(1.2, 1.0, 1.2);
    fernGeo.translate(0, 0.22, 0);
    const fernMat = new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide });
    const fernInst = new THREE.InstancedMesh(fernGeo, fernMat, fernCount);
    fernInst.receiveShadow = false;

    const bushGeo = new THREE.IcosahedronGeometry(0.85, 1);
    bushGeo.scale(1.25, 0.72, 1.15);
    bushGeo.translate(0, 0.45, 0);
    const bushMat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    const bushInst = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
    bushInst.receiveShadow = !this.isSoftwareGl && this.settings.graphicsQuality !== 'low';

    const flowerGeo = new THREE.DodecahedronGeometry(0.18, 0);
    flowerGeo.translate(0, 0.48, 0);
    const flowerMat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    let placedGrass = 0;
    let placedFerns = 0;
    let placedBushes = 0;
    let placedFlowers = 0;

    const maxSpan = Math.max(48, this.mapRadius - 26);
    const isClearRoadOrPlaza = (gx: number, gz: number) => {
      if (!isMega) return false;
      if (Math.hypot(gx - 198, gz + 32) < 56) return true; // Mega City
      if (Math.hypot(gx + 192, gz + 168) < 50) return true; // Dark Citadel
      if (Math.hypot(gx + 405, gz - 16) < 28) return true; // Ironvale Plaza
      if (Math.hypot(gx - 235, gz - 345) < 34) return true; // Titan Harbor
      if (Math.abs(Math.hypot(gx, gz) - 335) < 6.5) return true; // Outer Ring Expressway
      return false;
    };

    for (let i = 0; i < grassCount * 2 && placedGrass < grassCount; i++) {
      const ang = (i * 2.39996) % (Math.PI * 2);
      const t = (i % 1000) / 1000;
      const dist = isMega
        ? i % 5 === 0
          ? 24 + ((i * 29) % 150)
          : 48 + Math.sqrt(t) * (maxSpan - 52)
        : 18 + Math.sqrt(t) * (maxSpan - 20);
      let gx = Math.cos(ang) * dist;
      let gz = Math.sin(ang) * dist;
      // Extra concentrated lush forest carpet around Emerald Woods (0, -395)
      if (isMega && i % 7 === 0) {
        const ea = i * 2.39996;
        const er = 14 + ((i * 19) % 72);
        gx = Math.cos(ea) * er;
        gz = -395 + Math.sin(ea) * er;
      }
      const gy = groundHeightAt(gx, gz);
      if (gy < WATER_LEVEL + 0.5 || gy > 14.5) continue;
      if (isClearRoadOrPlaza(gx, gz)) continue;

      dummy.position.set(gx, gy - 0.05, gz);
      dummy.rotation.set((Math.random() - 0.5) * 0.16, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.16);
      const sc = 0.78 + Math.random() * 0.92;
      dummy.scale.set(sc, sc * (0.85 + Math.random() * 0.55), sc);
      dummy.updateMatrix();
      grassInst.setMatrixAt(placedGrass, dummy.matrix);

      const inSolaris = Math.hypot(gx - 98, gz - 212) < 88 || Math.hypot(gx, gz - 95) < 52;
      const inEmerald = Math.hypot(gx, gz + 395) < 92;
      const inFrost = (gx > 35 && gz < -25) || gy > 9.5;
      if (inSolaris) {
        tint.set(i % 4 === 0 ? '#cfb062' : '#afa352');
      } else if (inEmerald) {
        tint.set(i % 3 === 0 ? '#3f873c' : '#58a346');
      } else if (inFrost) {
        tint.set('#7fa382');
      } else if (gy < 1.35) {
        tint.set('#b8b86a');
      } else {
        tint.set(i % 4 === 0 ? '#89b852' : '#6ca346');
      }
      tint.offsetHSL(0, 0, (Math.random() - 0.5) * 0.08);
      grassInst.setColorAt(placedGrass, tint);
      placedGrass++;

      // Layer 2: Ferns in wooded / shaded elevations
      if (placedFerns < fernCount && (inEmerald || (gy > 1.8 && i % 4 === 1))) {
        dummy.position.set(gx + 0.35, gy - 0.04, gz - 0.3);
        dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
        const fsc = 0.75 + Math.random() * 0.85;
        dummy.scale.set(fsc, fsc * 0.9, fsc);
        dummy.updateMatrix();
        fernInst.setMatrixAt(placedFerns, dummy.matrix);
        tint.set(inEmerald ? '#265c29' : '#2f6b2e').offsetHSL(0, 0, (Math.random() - 0.5) * 0.06);
        fernInst.setColorAt(placedFerns, tint);
        placedFerns++;
      }

      // Layer 3: Natural Shrubs & Bushes
      if (placedBushes < bushCount && i % 9 === 2 && !inSolaris) {
        dummy.position.set(gx - 0.4, gy - 0.08, gz + 0.4);
        dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
        const bsc = 0.7 + Math.random() * 0.85;
        dummy.scale.set(bsc, bsc, bsc);
        dummy.updateMatrix();
        bushInst.setMatrixAt(placedBushes, dummy.matrix);
        tint.set(inEmerald ? '#255227' : '#35662b').offsetHSL(0, 0, (Math.random() - 0.5) * 0.07);
        bushInst.setColorAt(placedBushes, tint);
        placedBushes++;
      }

      // Layer 4: Sunlit Meadow Wildflowers
      if (placedFlowers < flowerCount && i % 7 === 3 && gy < 8.5 && !inSolaris) {
        dummy.position.set(gx + 0.18, gy - 0.03, gz + 0.22);
        dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
        const flsc = 0.75 + Math.random() * 0.65;
        dummy.scale.setScalar(flsc);
        dummy.updateMatrix();
        flowerInst.setMatrixAt(placedFlowers, dummy.matrix);
        const flowerPalette = ['#facc15', '#f472b6', '#e2e8f0', '#a78bfa', '#fb923c'];
        tint.set(flowerPalette[placedFlowers % flowerPalette.length]);
        flowerInst.setColorAt(placedFlowers, tint);
        placedFlowers++;
      }
    }

    for (const [inst, cnt] of [
      [grassInst, placedGrass],
      [fernInst, placedFerns],
      [bushInst, placedBushes],
      [flowerInst, placedFlowers],
    ] as const) {
      inst.count = cnt;
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.updateMatrix();
      inst.matrixAutoUpdate = false;
      if (cnt > 0) this.scene.add(inst);
    }
  }

  private spawnSkyClouds() {
    const cloudMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.96,
      metalness: 0,
      transparent: true,
      opacity: 0.86,
    });
    const puffGeos = [
      new THREE.IcosahedronGeometry(10, 1),
      new THREE.IcosahedronGeometry(14.5, 1),
      new THREE.IcosahedronGeometry(19, 1),
    ];
    const cloudRange = Math.max(420, this.mapRadius * 1.15);
    const cloudCount = this.mapRadius > 400 ? 24 : 18;
    for (let i = 0; i < cloudCount; i++) {
      const cg = new THREE.Group();
      const puffs = 4 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const puff = new THREE.Mesh(puffGeos[p % 3], cloudMat);
        puff.scale.set(1.8, 0.42, 1.3);
        puff.position.set((p - puffs * 0.5) * 11, (p % 2) * 2.2, (p % 3 - 1) * 5);
        cg.add(puff);
      }
      cg.position.set((i - cloudCount * 0.5) * ((cloudRange * 2) / cloudCount), 156 + (i % 4) * 14, ((i * 113) % (cloudRange * 1.6)) - cloudRange * 0.8);
      cg.visible = this.settings.graphicsQuality !== 'low';
      this.scene.add(cg);
      this.cloudMeshes.push({ group: cg, speed: 2.2 + (i % 3) * 1.1, range: cloudRange });
    }
  }

  private spawnRockOrMetal(x: number, y: number, z: number, matType: 'stone' | 'metal') {
    if (!this.sharedRockGeos) {
      this.sharedRockGeos = {
        rockMain: new THREE.DodecahedronGeometry(1.75, 1),
        rockSide: new THREE.DodecahedronGeometry(1.05, 1),
        crate: new THREE.BoxGeometry(3.2, 2.2, 2.2),
        crateRib: new THREE.BoxGeometry(3.32, 0.28, 2.32),
      };
    }
    const g = new THREE.Group();
    if (matType === 'stone') {
      if (!this.sharedBoulderMat) {
        const stoneTex = createMaterialTexture('stone');
        this.sharedBoulderMat = new THREE.MeshStandardMaterial({
          map: stoneTex,
          color: '#6b7280',
          roughness: 0.88,
          metalness: 0.08,
        });
      }
      const mainRock = new THREE.Mesh(this.sharedRockGeos.rockMain, this.sharedBoulderMat);
      mainRock.scale.set(1.3, 0.8, 1.05);
      mainRock.position.y = 0.88;
      mainRock.rotation.set(0.2, x * 0.3, 0.1);
      mainRock.castShadow = true;
      mainRock.receiveShadow = true;
      const sideSlab = new THREE.Mesh(this.sharedRockGeos.rockSide, this.sharedBoulderMat);
      sideSlab.scale.set(1.1, 0.65, 0.9);
      sideSlab.position.set(1.15, 0.52, 0.55);
      sideSlab.receiveShadow = true;
      g.add(mainRock, sideSlab);
    } else {
      if (!this.sharedMetalCrateMat) {
        const metalTex = createMaterialTexture('metal');
        this.sharedMetalCrateMat = new THREE.MeshStandardMaterial({
          map: metalTex,
          color: '#475569',
          roughness: 0.4,
          metalness: 0.78,
        });
      }
      if (!this.sharedCrateRibMat) {
        this.sharedCrateRibMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.3, metalness: 0.85 });
      }
      const crate = new THREE.Mesh(this.sharedRockGeos.crate, this.sharedMetalCrateMat);
      crate.position.y = 1.1;
      crate.castShadow = true;
      crate.receiveShadow = true;
      const rib = new THREE.Mesh(this.sharedRockGeos.crateRib, this.sharedCrateRibMat);
      rib.position.y = 1.1;
      g.add(crate, rib);
    }
    g.position.set(x, y, z);
    g.updateMatrix();
    g.matrixAutoUpdate = false;
    this.scene.add(g);
    this.harvestNodes.push({ id: `node_${this.harvestNodes.length}`, material: matType, x, y, z, hp: 120, mesh: g });
  }

  private spawnChest(x: number, z: number, isMythic: boolean) {
    if (!this.sharedChestMats) {
      this.sharedChestMats = {
        normCase: new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.48 }),
        mythicCase: new THREE.MeshStandardMaterial({ color: '#7c5c20', roughness: 0.45, metalness: 0.48 }),
        normTrim: new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.25, metalness: 0.86, emissive: new THREE.Color('#0284c7'), emissiveIntensity: 0.35 }),
        mythicTrim: new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.25, metalness: 0.86, emissive: new THREE.Color('#d97706'), emissiveIntensity: 0.35 }),
        normAura: new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
        mythicAura: new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
        normBeacon: new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.28, depthWrite: false }),
        mythicBeacon: new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.28, depthWrite: false }),
        baseGeo: new THREE.BoxGeometry(1.5, 0.7, 0.98),
        strapGeo: new THREE.BoxGeometry(0.16, 0.74, 1.02),
        claspGeo: new THREE.BoxGeometry(0.26, 0.24, 0.14),
        lidGeo: new THREE.BoxGeometry(1.54, 0.28, 1.02),
        auraGeo: new THREE.RingGeometry(0.95, 1.22, 20),
        beaconGeo: new THREE.CylinderGeometry(0.08, 0.14, 7.5, 8, 1, true),
      };
    }
    const sc = this.sharedChestMats;
    const caseMat = isMythic ? sc.mythicCase : sc.normCase;
    const trimMat = isMythic ? sc.mythicTrim : sc.normTrim;

    const y = this.modeDef.isTraining ? 0 : groundHeightAt(x, z);
    const g = new THREE.Group();
    const base = new THREE.Mesh(sc.baseGeo, caseMat);
    base.position.y = 0.35;
    const strapL = new THREE.Mesh(sc.strapGeo, trimMat);
    strapL.position.set(-0.48, 0.36, 0);
    const strapR = new THREE.Mesh(sc.strapGeo, trimMat);
    strapR.position.set(0.48, 0.36, 0);
    const clasp = new THREE.Mesh(sc.claspGeo, trimMat);
    clasp.position.set(0, 0.65, 0.52);

    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.7, -0.49);
    const lid = new THREE.Mesh(sc.lidGeo, trimMat);
    lid.position.set(0, 0.14, 0.49);
    lidPivot.add(lid);

    const auraRing = new THREE.Mesh(sc.auraGeo, isMythic ? sc.mythicAura : sc.normAura);
    auraRing.rotation.x = -Math.PI / 2;
    auraRing.position.y = 0.06;

    const beacon = new THREE.Mesh(sc.beaconGeo, isMythic ? sc.mythicBeacon : sc.normBeacon);
    beacon.position.y = 4.1;

    g.add(base, strapL, strapR, clasp, lidPivot, auraRing, beacon);
    g.position.set(x, y, z);
    g.updateMatrix();
    g.matrixAutoUpdate = false;
    this.scene.add(g);
    this.chests.push({
      id: `ch_${this.chests.length}`,
      x,
      y,
      z,
      opened: false,
      mesh: g,
      isMythic,
      lidPivot,
      beacon,
      auraRing,
      openAnim: 0,
    });
  }

  private buildVendingScreenTexture(): THREE.CanvasTexture {
    if (this.vendingScreenTex) return this.vendingScreenTex;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 384;
    const ctx = canvas.getContext('2d')!;

    // Blue-to-violet glowing vending display matching attached Free Fire Vending/Revive Machine
    const grad = ctx.createLinearGradient(0, 0, 256, 384);
    grad.addColorStop(0, '#1d4ed8');
    grad.addColorStop(0.5, '#6366f1');
    grad.addColorStop(1, '#a855f7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 384);

    // Subtle HUD grid & holographic triangle reticle
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(128, 178, 86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(128, 72);
    ctx.lineTo(212, 240);
    ctx.lineTo(44, 240);
    ctx.closePath();
    ctx.stroke();

    // Glowing white assault rifle hologram silhouette in the center
    ctx.save();
    ctx.translate(128, 178);
    ctx.rotate(-0.46);
    ctx.fillStyle = '#f8fafc';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 16;
    ctx.fillRect(-70, -8, 132, 16);
    ctx.fillRect(60, -4, 34, 8);
    ctx.fillRect(-84, -4, 22, 14);
    ctx.fillRect(-16, 8, 14, 26);
    ctx.fillRect(8, 8, 14, 30);
    ctx.fillRect(-26, -18, 42, 8);
    ctx.restore();

    // Bottom REVIVE + 400 TOKENS badge
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(20, 304, 216, 56);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(20, 304, 216, 56);
    ctx.fillStyle = '#67e8f9';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('REVIVE UNIT', 128, 330);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('400 FF TOKENS', 128, 353);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.vendingScreenTex = tex;
    return tex;
  }

  private spawnReviveMachines() {
    if (
      !(this.modeDef.teamSize > 1 || this.isOpOwnerAccount) ||
      this.modeDef.isTDM ||
      this.modeDef.isTraining ||
      this.modeDef.isCreative
    ) {
      return;
    }

    const candidates: Array<{ id: string; x: number; z: number; name: LocalizedText }> = [
      { id: 'rev_peak', x: 0, z: 32, name: { ar: 'آلة إنعاش بيك', en: 'PEAK Revive Machine' } },
      { id: 'rev_factory', x: -64, z: -48, name: { ar: 'آلة إنعاش المصانع', en: 'FACTORY Revive Machine' } },
      { id: 'rev_shipyard', x: 64, z: 54, name: { ar: 'آلة إنعاش الأرصفة', en: 'SHIPYARD Revive Machine' } },
      { id: 'rev_radar', x: -68, z: 54, name: { ar: 'آلة إنعاش الرادار', en: 'RADAR Revive Machine' } },
      { id: 'rev_crystal', x: 96, z: 6, name: { ar: 'آلة إنعاش الكريستال', en: 'CRYSTAL Revive Machine' } },
      { id: 'rev_neo', x: 168, z: -26, name: { ar: 'آلة إنعاش المدينة المستقبلية', en: 'NEO Revive Machine' } },
      { id: 'rev_aurora', x: 26, z: -188, name: { ar: 'آلة إنعاش الشفق الجليدي', en: 'AURORA Revive Machine' } },
      { id: 'rev_volcano', x: -162, z: -140, name: { ar: 'آلة إنعاش القلعة البركانية', en: 'CITADEL Revive Machine' } },
      { id: 'rev_royal', x: -186, z: 148, name: { ar: 'آلة إنعاش المنتجع الملكي', en: 'RESORT Revive Machine' } },
    ];

    const maxDist = Math.max(40, this.mapRadius - 14);
    const screenTex = this.buildVendingScreenTexture();
    const chassisMat = new THREE.MeshStandardMaterial({ color: '#141b29', roughness: 0.34, metalness: 0.82 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#273248', roughness: 0.3, metalness: 0.88 });
    const screenMat = new THREE.MeshBasicMaterial({ map: screenTex });
    const cyanNeonMat = new THREE.MeshBasicMaterial({ color: '#22d3ee' });
    const magentaTrimMat = new THREE.MeshBasicMaterial({ color: '#d946ef' });
    const keypadMat = new THREE.MeshBasicMaterial({ color: '#3b82f6' });
    const tokenSlotMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });

    for (const c of candidates) {
      if (c.id !== 'rev_peak' && Math.hypot(c.x, c.z) > maxDist) continue;
      const groundY = groundHeightAt(c.x, c.z);
      const y = Math.max(WATER_LEVEL + 0.55, groundY);
      const group = new THREE.Group();

      // Solid metal platform pad when terrain is low
      if (groundY < WATER_LEVEL + 0.5) {
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.7, 10), trimMat);
        pad.position.y = -0.2;
        group.add(pad);
      }

      // Main dark futuristic kiosk body + top/bottom beveled trims
      const baseFoot = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.52, 1.38), trimMat);
      baseFoot.position.y = 0.26;
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.94, 2.38, 1.24), chassisMat);
      body.position.y = 1.68;
      body.castShadow = true;
      body.receiveShadow = true;
      const topCap = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.22, 1.3), trimMat);
      topCap.position.y = 2.94;
      group.add(baseFoot, body, topCap);

      // Left holographic blue-violet rifle/revive display (front & back so visible from all sides)
      const screenBezel = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.9, 0.08), trimMat);
      screenBezel.position.set(-0.32, 1.72, 0.62);
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 1.76), screenMat);
      screen.position.set(-0.32, 1.72, 0.67);
      const backScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 1.76), screenMat);
      backScreen.position.set(-0.32, 1.72, -0.63);
      backScreen.rotation.y = Math.PI;
      group.add(screenBezel, screen, backScreen);

      // Top-right glowing cyan circular scanner core
      const scannerHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.14, 18), trimMat);
      scannerHousing.rotation.x = Math.PI / 2;
      scannerHousing.position.set(0.54, 2.28, 0.62);
      const scannerCore = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.16, 18), cyanNeonMat);
      scannerCore.rotation.x = Math.PI / 2;
      scannerCore.position.set(0.54, 2.28, 0.63);
      group.add(scannerHousing, scannerCore);

      // Middle-right keypad + amber FF Token receptor
      const keypad = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.08), keypadMat);
      keypad.position.set(0.54, 1.54, 0.63);
      const tokenSlot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 0.09), tokenSlotMat);
      tokenSlot.position.set(0.54, 1.02, 0.63);
      group.add(keypad, tokenSlot);

      // Cyan + magenta neon side strips & glowing top edge
      for (const sx of [-0.99, 0.99]) {
        const stripC = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.16), cyanNeonMat);
        stripC.position.set(sx, 2.1, 0.25);
        const stripM = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.16), magentaTrimMat);
        stripM.position.set(sx, 1.25, -0.15);
        group.add(stripC, stripM);
      }
      const topGlow = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.14), cyanNeonMat);
      topGlow.position.set(0, 3.06, 0.45);
      group.add(topGlow);

      // Sky light beam + ground & floating cyan holographic rings
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 38, 12, 1, true), beamMat);
      beam.position.y = 19;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.11, 8, 28), cyanNeonMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.18;
      const topRing = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.08, 8, 26), cyanNeonMat);
      topRing.rotation.x = Math.PI / 2;
      topRing.position.y = 3.45;
      group.add(beam, ring, topRing);

      group.position.set(c.x, y, c.z);
      this.scene.add(group);
      this.solidObstacles.push({ x: c.x, z: c.z, hw: 1.08, hd: 0.78, topY: y + 3.1 });

      this.reviveMachines.push({
        id: c.id,
        x: c.x,
        y,
        z: c.z,
        name: c.name,
        group,
        ring,
        topRing,
      });
    }
  }

  private getNearestReviveMachine(x: number, z: number, preferSafeZone = false): ReviveMachineNode | null {
    if (this.reviveMachines.length === 0) return null;
    const activeStorm = preferSafeZone && this.hasActiveStorm();
    let bestSafe: ReviveMachineNode | null = null;
    let bestSafeSq = Infinity;
    let bestAny: ReviveMachineNode | null = null;
    let bestAnySq = Infinity;
    for (const m of this.reviveMachines) {
      const dSq = (m.x - x) * (m.x - x) + (m.z - z) * (m.z - z);
      if (dSq < bestAnySq) {
        bestAnySq = dSq;
        bestAny = m;
      }
      if (activeStorm) {
        const sDist = Math.hypot(m.x - this.stormCenterX, m.z - this.stormCenterZ);
        if (sDist <= this.stormRadius - 6 && dSq < bestSafeSq) {
          bestSafeSq = dSq;
          bestSafe = m;
        }
      }
    }
    return bestSafe ?? bestAny;
  }

  private spawnTokenPickup(x: number, z: number, amount = 200) {
    if (!this.tokenSharedMats) {
      this.tokenSharedMats = {
        coinMat: new THREE.MeshStandardMaterial({
          color: '#facc15',
          emissive: new THREE.Color('#d97706'),
          emissiveIntensity: 0.65,
          roughness: 0.22,
          metalness: 0.85,
        }),
        rimMat: new THREE.MeshStandardMaterial({
          color: '#fef08a',
          emissive: new THREE.Color('#f59e0b'),
          emissiveIntensity: 0.5,
          roughness: 0.2,
          metalness: 0.9,
        }),
        ringMat: new THREE.MeshBasicMaterial({
          color: '#facc15',
          transparent: true,
          opacity: 0.52,
          side: THREE.DoubleSide,
        }),
        coinGeo: new THREE.CylinderGeometry(0.46, 0.46, 0.14, 6),
        rimGeo: new THREE.TorusGeometry(0.5, 0.06, 6, 18),
        ringGeo: new THREE.RingGeometry(0.55, 0.78, 18),
      };
    }
    const tm = this.tokenSharedMats;
    const rawY = this.modeDef.isTraining ? 0 : groundHeightAt(x, z);
    const y = Math.max(WATER_LEVEL + 0.35, rawY);
    const g = new THREE.Group();

    const coin = new THREE.Mesh(tm.coinGeo, tm.coinMat);
    coin.rotation.x = Math.PI / 2;
    coin.position.y = 0.88;
    const rim = new THREE.Mesh(tm.rimGeo, tm.rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0, 0);
    coin.add(rim);

    const ring = new THREE.Mesh(tm.ringGeo, tm.ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;

    g.add(coin, ring);
    g.position.set(x, y, z);
    this.scene.add(g);

    this.tokenPickups.push({
      id: `tok_${this.tokenPickups.length}_${Math.round(x)}_${Math.round(z)}`,
      x,
      y,
      z,
      amount,
      collected: false,
      mesh: g,
      ring,
      coin,
    });
  }

  private spawnWorldTokenPickups(maxR: number, hasMegaPois: boolean) {
    if (
      !(this.modeDef.teamSize > 1 || this.isOpOwnerAccount) ||
      this.modeDef.isTDM ||
      this.modeDef.isTraining ||
      this.modeDef.isCreative
    ) {
      return;
    }
    if (hasMegaPois) {
      for (let i = 0; i < 64; i++) {
        const poi = ISLAND_POIS[i % ISLAND_POIS.length];
        const ang = (i * 2.39996 + 0.8) % (Math.PI * 2);
        const r = 8 + ((i * 19) % 100) * 0.01 * Math.max(18, poi.r * 0.72);
        const tx = poi.x + Math.cos(ang) * r;
        const tz = poi.z + Math.sin(ang) * r;
        if (Math.hypot(tx, tz) < this.mapRadius - 14 && groundHeightAt(tx, tz) > WATER_LEVEL + 0.45) {
          this.spawnTokenPickup(tx, tz, i % 3 === 0 ? 200 : 100);
        }
      }
    } else {
      const count = maxR < 150 ? 20 : 38;
      for (let i = 0; i < count; i++) {
        const ang = (i * 2.39996 + 0.5) % (Math.PI * 2);
        const r = 8 + ((i * 29) % 100) * 0.01 * Math.max(24, maxR - 22);
        const tx = Math.cos(ang) * r;
        const tz = Math.sin(ang) * r;
        if (groundHeightAt(tx, tz) > WATER_LEVEL + 0.45) {
          this.spawnTokenPickup(tx, tz, i % 2 === 0 ? 200 : 100);
        }
      }
    }
  }

  private ensureEmergencyTokensForReviver(bot: Actor) {
    // Only triggers if every token pickup & unopened chest inside the safe zone was already collected
    for (const offsetAng of [0.6, 2.7]) {
      const dist = 26 + Math.random() * 14;
      let tx = bot.x + Math.cos(offsetAng) * dist;
      let tz = bot.z + Math.sin(offsetAng) * dist;
      if (this.hasActiveStorm()) {
        const sd = Math.hypot(tx - this.stormCenterX, tz - this.stormCenterZ);
        if (sd > this.stormRadius - 10) {
          tx = THREE.MathUtils.lerp(bot.x, this.stormCenterX, 0.45) + Math.cos(offsetAng) * 12;
          tz = THREE.MathUtils.lerp(bot.z, this.stormCenterZ, 0.45) + Math.sin(offsetAng) * 12;
        }
      }
      const r = Math.hypot(tx, tz);
      const maxAllow = Math.max(30, this.mapRadius - 18);
      if (r > maxAllow) {
        tx = (tx / r) * maxAllow;
        tz = (tz / r) * maxAllow;
      }
      this.spawnTokenPickup(tx, tz, 200);
    }
  }

  private setupActorsAndMatch() {
    const cls = PLAYER_CLASSES.find((c) => c.id === this.save.equipped.classId) ?? PLAYER_CLASSES[0];
    this.tdmTargetScore = this.modeDef.id === 'sniper_arena' || this.modeDef.id === 'gun_game' ? 12 : 20;
    this.gunGameTier = 0;
    this.mats = this.hasInfiniteBuildMats()
      ? { wood: 9999, stone: 9999, metal: 9999 }
      : this.modeDef.id === 'sniper_battle'
        ? { wood: 0, stone: 0, metal: 0 }
        : this.modeDef.id === 'cyber_wars'
          ? { wood: 999, stone: 999, metal: 999 }
          : this.modeDef.id === 'blitz_royale' || this.modeDef.id === 'headshot_only'
            ? { wood: 450, stone: 350, metal: 250 }
            : this.modeDef.id === 'box_fights' || this.modeDef.id === 'zone_wars' || this.modeDef.id === 'duel_2v2'
              ? { wood: 500, stone: 400, metal: 300 }
                : {
                    wood: 180 + (cls.id === 'engineer' ? 120 : cls.id === 'zaid_tech' ? 60 : 0),
                    stone: 120 + (cls.id === 'engineer' ? 90 : cls.id === 'zaid_tech' ? 45 : 0),
                    metal: 80 + (cls.id === 'engineer' ? 60 : cls.id === 'zaid_tech' ? 30 : 0),
                  };

    this.glooCooldown = 0;
    this.glooTrainingRefillAccum = 0;
    this.botGlooCooldowns.clear();
    const richGlooMode =
      this.modeDef.isTraining ||
      this.modeDef.isCreative ||
      this.modeDef.id === 'box_fights' ||
      this.modeDef.id === 'zone_wars' ||
      this.modeDef.id === 'duel_2v2' ||
      this.modeDef.id === 'cyber_wars';
    this.maxGlooWalls = richGlooMode ? 12 : 10;
    this.glooWalls = richGlooMode ? 10 : this.modeDef.id === 'clash_squad' ? 4 : 3;

    // Starter loadout
    if (this.modeDef.id === 'cyber_wars') {
      this.inventory = [
        { weaponId: 'pickaxe_yos', ammoInMag: 999, reserveAmmo: 999 },
        { weaponId: 'chrono_rifle', ammoInMag: 34, reserveAmmo: 240 },
        { weaponId: 'time_shotgun', ammoInMag: 8, reserveAmmo: 56 },
        { weaponId: 'future_smg', ammoInMag: 40, reserveAmmo: 200 },
        { weaponId: 'mobility_dash', ammoInMag: 6, reserveAmmo: 6 },
      ];
    } else if (this.modeDef.id === 'gun_game') {
      const startDef = WEAPON_MAP[GUN_GAME_LADDER[0]];
      this.inventory = [
        { weaponId: 'pickaxe_yos', ammoInMag: 999, reserveAmmo: 999 },
        { weaponId: GUN_GAME_LADDER[0], ammoInMag: startDef?.magSize ?? 18, reserveAmmo: 999 },
        { weaponId: 'mobility_dash', ammoInMag: 4, reserveAmmo: 4 },
      ];
    } else if (this.modeDef.id === 'one_shot') {
      this.inventory = [
        { weaponId: 'pickaxe_yos', ammoInMag: 999, reserveAmmo: 999 },
        { weaponId: 'void_sniper', ammoInMag: 5, reserveAmmo: 45 },
        { weaponId: 'sniper_frost_precision', ammoInMag: 5, reserveAmmo: 40 },
        { weaponId: 'energy_crossbow', ammoInMag: 6, reserveAmmo: 36 },
        { weaponId: 'mobility_dash', ammoInMag: 6, reserveAmmo: 6 },
      ];
    } else if (this.modeDef.id === 'sniper_battle') {
      this.inventory = [
        { weaponId: 'pickaxe_yos', ammoInMag: 999, reserveAmmo: 999 },
        { weaponId: 'sniper_void_mythic', ammoInMag: 5, reserveAmmo: 60 },
        { weaponId: 'sniper_frost_precision', ammoInMag: 5, reserveAmmo: 60 },
        { weaponId: 'sniper_zenith_epic', ammoInMag: 5, reserveAmmo: 60 },
        { weaponId: 'shield_potion', ammoInMag: 3, reserveAmmo: 6 },
      ];
    } else if (this.modeDef.id === 'headshot_only') {
      this.inventory = [
        { weaponId: 'pickaxe_yos', ammoInMag: 999, reserveAmmo: 999 },
        { weaponId: 'chrono_rifle', ammoInMag: 34, reserveAmmo: 240 },
        { weaponId: 'sniper_void_mythic', ammoInMag: 5, reserveAmmo: 45 },
        { weaponId: 'temporal_pistol', ammoInMag: 18, reserveAmmo: 144 },
        { weaponId: 'shield_potion', ammoInMag: 3, reserveAmmo: 6 },
      ];
    } else if (this.modeDef.id === 'blitz_royale') {
      this.inventory = [
        { weaponId: 'pickaxe_yos', ammoInMag: 999, reserveAmmo: 999 },
        { weaponId: 'ar_astral_mythic', ammoInMag: 36, reserveAmmo: 240 },
        { weaponId: 'shotgun_comet_legend', ammoInMag: 8, reserveAmmo: 48 },
        { weaponId: 'explosive_orion_epic', ammoInMag: 3, reserveAmmo: 15 },
        { weaponId: 'shield_potion', ammoInMag: 3, reserveAmmo: 6 },
      ];
    } else if (this.modeDef.isLTM || this.modeDef.id === 'sniper_arena') {
      this.inventory = [
        { weaponId: 'pickaxe_yos', ammoInMag: 999, reserveAmmo: 999 },
        { weaponId: 'sniper_frost_precision', ammoInMag: 5, reserveAmmo: 40 },
        { weaponId: 'sniper_void_mythic', ammoInMag: 5, reserveAmmo: 35 },
        { weaponId: 'mobility_dash', ammoInMag: 5, reserveAmmo: 5 },
        { weaponId: 'shield_potion', ammoInMag: 2, reserveAmmo: 4 },
      ];
    } else if (this.modeDef.id === 'box_fights' || this.modeDef.id === 'zone_wars' || this.modeDef.id === 'duel_2v2') {
      this.inventory = [
        { weaponId: 'pickaxe_yos', ammoInMag: 999, reserveAmmo: 999 },
        { weaponId: 'ar_nova_energy', ammoInMag: 32, reserveAmmo: 220 },
        { weaponId: 'shotgun_comet_legend', ammoInMag: 8, reserveAmmo: 48 },
        { weaponId: 'smg_shadow_pulse', ammoInMag: 30, reserveAmmo: 150 },
        { weaponId: 'shield_potion', ammoInMag: 3, reserveAmmo: 6 },
      ];
    } else if (this.modeDef.isTraining) {
      const customW = this.testWeaponId ? WEAPON_MAP[this.testWeaponId] : undefined;
      if (customW && customW.category !== 'melee') {
        this.inventory = [
          { weaponId: 'pickaxe_yos', ammoInMag: 999, reserveAmmo: 999 },
          { weaponId: customW.id, ammoInMag: Math.max(1, customW.magSize), reserveAmmo: Math.max(10, customW.magSize * 12) },
          { weaponId: 'ar_astral_mythic', ammoInMag: 36, reserveAmmo: 360 },
          { weaponId: 'shotgun_comet_legend', ammoInMag: 8, reserveAmmo: 80 },
          { weaponId: 'shield_potion', ammoInMag: 2, reserveAmmo: 10 },
        ];
      } else {
        this.inventory = [
          { weaponId: 'pickaxe_yos', ammoInMag: 999, reserveAmmo: 999 },
          { weaponId: 'ar_astral_mythic', ammoInMag: 36, reserveAmmo: 360 },
          { weaponId: 'shotgun_comet_legend', ammoInMag: 8, reserveAmmo: 80 },
          { weaponId: 'sniper_void_mythic', ammoInMag: 5, reserveAmmo: 50 },
          { weaponId: 'shield_potion', ammoInMag: 2, reserveAmmo: 10 },
        ];
      }
    } else {
      this.inventory = [
        { weaponId: 'pickaxe_yos', ammoInMag: 999, reserveAmmo: 999 },
        { weaponId: 'ar_pulse_rare', ammoInMag: 30, reserveAmmo: 150 },
        { weaponId: 'shotgun_nova_rare', ammoInMag: 6, reserveAmmo: 30 },
        { weaponId: 'heal_medkit', ammoInMag: 2, reserveAmmo: 2 },
        { weaponId: 'shield_potion', ammoInMag: 2, reserveAmmo: 2 },
      ];
    }
    if (this.isOpOwnerAccount) {
      const makeOpItem = (weaponId: string): InventoryItem => {
        const wDef = WEAPON_MAP[weaponId];
        return {
          weaponId,
          ammoInMag: Math.max(1, wDef?.magSize ?? 30),
          reserveAmmo: 999,
        };
      };
      const isSniperOnlyMode =
        this.modeDef.id === 'sniper_battle' ||
        this.modeDef.id === 'one_shot' ||
        this.modeDef.id === 'sniper_arena' ||
        this.modeDef.id === 'ltm';
      if (isSniperOnlyMode) {
        this.inventory = [
          { weaponId: 'pickaxe_yos', ammoInMag: 999, reserveAmmo: 999 },
          makeOpItem('op_chrono_sniper'),
          makeOpItem('op_galaxy_frost_sniper'),
          makeOpItem('op_nova_vampire_sniper'),
          makeOpItem('op_apex_vortex_sniper'),
        ];
      } else if (this.modeDef.isTraining && this.testWeaponId && WEAPON_MAP[this.testWeaponId]?.category !== 'melee') {
        this.inventory = [
          { weaponId: 'pickaxe_yos', ammoInMag: 999, reserveAmmo: 999 },
          makeOpItem(this.testWeaponId),
          makeOpItem('op_god_ar'),
          makeOpItem('op_void_shotgun'),
          makeOpItem('op_celestial_smg'),
        ];
      } else if (this.modeDef.id === 'blitz_royale') {
        this.inventory = [
          { weaponId: 'pickaxe_yos', ammoInMag: 999, reserveAmmo: 999 },
          makeOpItem('op_god_ar'),
          makeOpItem('op_void_shotgun'),
          makeOpItem('op_chrono_sniper'),
          makeOpItem('op_singularity_launcher'),
        ];
      } else {
        this.inventory = [
          { weaponId: 'pickaxe_yos', ammoInMag: 999, reserveAmmo: 999 },
          makeOpItem('op_god_ar'),
          makeOpItem('op_void_shotgun'),
          makeOpItem('op_celestial_smg'),
          makeOpItem('op_chrono_sniper'),
        ];
      }
      if (this.modeDef.buildEnabled) {
        this.mats = {
          wood: Math.max(this.mats.wood, 500),
          stone: Math.max(this.mats.stone, 400),
          metal: Math.max(this.mats.metal, 300),
        };
      }
    }
    this.activeSlot = 1;

    // Create Player
    const startX = 0;
    const startZ = this.modeDef.isTraining ? 14 : 0;
    const startY = this.modeDef.isTraining ? 0 : groundHeightAt(startX, startZ);
    const playerRig = createHeroRig({
      skinId: this.save.equipped.skinId,
      pantsId: this.save.equipped.pantsId,
      pickaxeId: this.save.equipped.pickaxeId,
      backblingId: this.save.equipped.backblingId,
      gliderId: this.save.equipped.gliderId,
      wrapId: this.save.equipped.wrapId,
      showShadow: true,
      custom: this.save.equipped.custom,
    });
    playerRig.group.position.set(startX, startY, startZ);
    this.scene.add(playerRig.group);

    const isOneShotMode = this.modeDef.id === 'one_shot';
    const playerMaxHp = isOneShotMode ? 50 : 100 + cls.bonusHp;
    const playerMaxShield = isOneShotMode ? 0 : 100;
    const playerStartShield = isOneShotMode
      ? 0
      : this.isOpOwnerAccount || this.modeDef.id === 'cyber_wars' || this.modeDef.id === 'blitz_royale'
        ? 100
        : this.modeDef.id === 'headshot_only'
          ? 50
          : Math.min(100, (this.modeDef.id === 'zero_build' || this.modeDef.id === 'sniper_battle' ? 50 : 25) + cls.bonusShield);

    this.player = {
      id: 'player',
      name: this.save.displayName,
      teamId: 0,
      isPlayer: true,
      isBot: false,
      skinId: this.save.equipped.skinId,
      rig: playerRig,
      x: startX,
      y: startY,
      z: startZ,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      hp: playerMaxHp,
      maxHp: playerMaxHp,
      shield: playerStartShield,
      maxShield: playerMaxShield,
      alive: true,
      downed: false,
      reviveProgress: 0,
      grounded: true,
      gliding: false,
      weaponId: this.inventory[1].weaponId,
      fireCooldown: 0,
      aiMoveTarget: new THREE.Vector3(),
      aiTimer: 0,
      aiBuildCooldown: 0,
      hitFlashTimer: 0,
      respawnTimer: 0,
      emote: null,
      emoteTimer: 0,
      stance: 'stand',
      recoilKick: 0,
      ffTokens: 0,
    };
    this.actors.push(this.player);
    const starterDef = WEAPON_MAP[this.player.weaponId];
    if (starterDef) setHeroRigWeapon(this.player.rig, starterDef.category, starterDef.color, '#f59e0b');

    // Spawn Bots / Teammates
    const skinPool = ['skin_nox_core', 'skin_solar_valkyrie', 'skin_phantom_echo', 'skin_aqua_drift', 'skin_titan_forge'];
    const botCount = this.modeDef.isCreative
      ? 0
      : this.modeDef.isTraining
        ? this.trainingSubMode === 'duel_1v1'
          ? 1
          : 0
        : Math.max(0, this.modeDef.maxPlayers - 1);

    const liveRoom = squadClient.getState().room;
    const selfLiveId = squadClient.getState().selfId;
    const realMates = liveRoom ? liveRoom.players.filter((p) => p.id !== selfLiveId) : [];
    for (const mate of realMates) {
      this.ensureRemoteTeammate(mate.id, mate.name, mate.skinId);
    }

    const isArenaSpawnMode =
      this.modeDef.id === 'box_fights' ||
      this.modeDef.id === 'zone_wars' ||
      this.modeDef.id === 'duel_2v2' ||
      this.modeDef.id === 'sniper_arena' ||
      this.modeDef.id === 'cyber_wars' ||
      this.modeDef.id === 'gun_game' ||
      this.modeDef.id === 'one_shot' ||
      this.modeDef.id === 'headshot_only';
    const isSniperMode =
      (this.modeDef.isLTM && this.modeDef.id !== 'cyber_wars' && this.modeDef.id !== 'headshot_only') ||
      this.modeDef.id === 'sniper_arena' ||
      this.modeDef.id === 'sniper_battle' ||
      this.modeDef.id === 'one_shot';
    const activeMap = getActiveMapProfile();
    const eligiblePois = ISLAND_POIS.filter((p) => Math.hypot(p.x, p.z) <= activeMap.radius - p.r * 0.35 - 16);
    const spawnOwnerSquad =
      this.isOpOwnerAccount &&
      !this.modeDef.isTraining &&
      !this.modeDef.isCreative &&
      !this.isTournamentSpectate;
    const activePartyIds = new Set(this.save.partyMembers.map((m) => m.id));
    const activePartyNames = new Set(this.save.partyMembers.map((m) => m.name));
    const activeOwnerSquad = this.save.ownerSquadCustomized
      ? OWNER_ELITE_SQUAD.filter((spec) => activePartyIds.has(spec.id) || activePartyNames.has(spec.name))
      : OWNER_ELITE_SQUAD;
    let ownerSquadSpawned = 0;
    const tdmMateLimit = Math.max(
      0,
      Math.max(
        spawnOwnerSquad ? activeOwnerSquad.length : 0,
        Math.floor(this.modeDef.maxPlayers / 2) - 1 - realMates.length,
      ),
    );
    const brMateLimitBase = spawnOwnerSquad
      ? this.save.ownerSquadCustomized
        ? activeOwnerSquad.length
        : Math.max(activeOwnerSquad.length, this.modeDef.teamSize - 1 - realMates.length)
      : Math.max(0, this.modeDef.teamSize - 1 - realMates.length);
    for (let i = 0; i < botCount; i++) {
      const brMateLimit = brMateLimitBase;
      const isMate = this.modeDef.isTDM
        ? i < tdmMateLimit
        : (this.modeDef.teamSize > 1 || (spawnOwnerSquad && brMateLimit > 0)) && i < brMateLimit;
      const teamId = isMate
        ? 0
        : this.modeDef.isTDM
          ? 1
          : this.modeDef.teamSize > 1
            ? Math.floor((i + 1 + realMates.length - (spawnOwnerSquad ? brMateLimit : 0)) / Math.max(1, this.modeDef.teamSize)) +
              (spawnOwnerSquad ? 1 : 0)
            : i + 1;
      const poiPool = eligiblePois.length > 0 ? eligiblePois : ISLAND_POIS.slice(0, 8);
      const poiPick = poiPool[i % poiPool.length];
      const ang = (i / Math.max(1, botCount)) * Math.PI * 2 + i * 0.45;
      const distSpread = 8 + Math.random() * Math.max(14, poiPick.r * 0.65);
      let bx: number;
      let bz: number;
      if (this.modeDef.isTraining) {
        bx = 0;
        bz = -12;
      } else if (this.isTournamentSpectate) {
        // Spread tournament bots across a realistic arena ring so they don't all insta-die on frame 1
        const tourneyRing =
          this.modeDef.id === 'box_fights' ? 14 : Math.min(110, Math.max(58, this.mapRadius * 0.42));
        const jitter = (i % 4) * 14;
        bx = Math.cos(ang) * (tourneyRing + jitter);
        bz = Math.sin(ang) * (tourneyRing + jitter);
      } else if (isArenaSpawnMode) {
        const ringR =
          this.modeDef.id === 'box_fights'
            ? 10
            : this.modeDef.id === 'duel_2v2'
              ? 18
              : this.modeDef.id === 'sniper_arena'
                ? 30
                : this.modeDef.id === 'gun_game'
                  ? 34
                  : this.modeDef.id === 'cyber_wars'
                    ? 44
                    : this.modeDef.id === 'one_shot'
                      ? 48
                      : this.modeDef.id === 'headshot_only'
                        ? 42
                        : 38;
        bx = Math.cos(ang) * (isMate ? ringR * 0.42 : ringR);
        bz = Math.sin(ang) * (isMate ? ringR * 0.42 : ringR);
      } else if (this.modeDef.isTDM) {
        bx = (Math.random() - 0.5) * 90;
        bz = isMate ? 42 + Math.random() * 44 : -(42 + Math.random() * 44);
      } else if (this.modeDef.id === 'sniper_battle') {
        const ringR = 55 + ((i * 37) % Math.max(80, Math.round(activeMap.radius - 105)));
        bx = Math.cos(ang) * ringR;
        bz = Math.sin(ang) * ringR;
      } else {
        bx = poiPick.x + Math.cos(ang) * distSpread;
        bz = poiPick.z + Math.sin(ang) * distSpread;
        const maxSpawnR = Math.max(36, activeMap.radius - 26);
        const curR = Math.hypot(bx, bz);
        if (curR > maxSpawnR) {
          bx = (bx / curR) * maxSpawnR;
          bz = (bz / curR) * maxSpawnR;
        }
      }
      const ownerSquadSpec =
        spawnOwnerSquad && isMate && ownerSquadSpawned < activeOwnerSquad.length
          ? activeOwnerSquad[ownerSquadSpawned++]
          : null;
      const by = this.modeDef.isTraining ? 0 : Math.max(WATER_LEVEL + 0.5, groundHeightAt(bx, bz));
      const skinId = ownerSquadSpec ? ownerSquadSpec.skinId : skinPool[i % skinPool.length];
      const rig = createHeroRig({ skinId, showShadow: !this.isSoftwareGl && (i < 18 || Boolean(ownerSquadSpec)), isBot: !isMate });
      rig.group.position.set(bx, by, bz);
      this.scene.add(rig.group);

      const TOURNAMENT_PRO_NAMES = [
        'CHRONO_GOD_PRO',
        'OMEGA_VOID_BOT',
        'MATRIX_BOT_1',
        'TACTICAL_TITAN',
        'NINJA_BOT_99',
        'FROZEN_TITAN',
        'APEX_BUILDER',
        'KRONOS_240HZ',
        'VOID_SNIPER_X',
        'TURBO_EDIT_PRO',
        'NOVA_CLUTCH',
        'SHADOW_RETAKE',
        'HYPER_90S_AI',
        'ZENITH_MASTER',
        'RIFT_WARLORD',
        'VORTEX_KING',
      ];
      const botWeaponId =
        this.modeDef.id === 'cyber_wars'
          ? i % 3 === 0
            ? 'chrono_rifle'
            : i % 3 === 1
              ? 'time_shotgun'
              : 'future_smg'
          : this.modeDef.id === 'gun_game'
            ? GUN_GAME_LADDER[0]
            : this.modeDef.id === 'one_shot'
              ? i % 2 === 0
                ? 'sniper_frost_precision'
                : 'energy_crossbow'
              : this.modeDef.id === 'sniper_battle'
                ? i % 4 === 0
                  ? 'sniper_void_mythic'
                  : i % 4 === 1
                    ? 'sniper_frost_precision'
                    : i % 4 === 2
                      ? 'void_sniper'
                      : 'sniper_zenith_epic'
              : this.modeDef.id === 'headshot_only'
                ? i % 3 === 0
                  ? 'sniper_void_mythic'
                  : i % 3 === 1
                    ? 'chrono_rifle'
                    : 'temporal_pistol'
                : this.isTournamentMatch
                  ? isSniperMode
                    ? 'sniper_void_mythic'
                    : i % 3 === 0
                      ? 'ar_astral_mythic'
                      : i % 3 === 1
                        ? 'shotgun_comet_legend'
                        : 'smg_shadow_pulse'
                : isSniperMode
                  ? 'sniper_zenith_epic'
                  : i % 2 === 0
                    ? 'ar_nebula_common'
                    : 'smg_volt_uncommon';
      const botDef = WEAPON_MAP[botWeaponId];
      if (botDef) {
        setHeroRigWeapon(rig, botDef.category, botDef.color, isMate ? '#38bdf8' : this.isTournamentMatch ? '#facc15' : '#fb7185');
      }

      const botMaxHp = isOneShotMode ? 50 : this.isTournamentMatch ? 120 : 100;
      const botMaxShield = isOneShotMode ? 0 : 100;
      const botStartShield = isOneShotMode
        ? 0
        : this.isTournamentMatch || this.modeDef.id === 'cyber_wars' || this.modeDef.id === 'blitz_royale'
          ? 100
          : isArenaSpawnMode
            ? 80
            : 75;

      const rankBaseSkill = THREE.MathUtils.clamp(
        0.52 + (this.save.rankPoints / 6800) * 0.42 + (this.modeDef.isRanked ? 0.08 : 0),
        0.52,
        0.98,
      );
      const botSkill = this.isTournamentMatch
        ? 0.94 + Math.random() * 0.06
        : THREE.MathUtils.clamp(rankBaseSkill + ((i % 5) - 2) * 0.07, 0.48, 1.0);
      const stylePool: Array<'rusher' | 'builder' | 'tactician' | 'sniper'> = isSniperMode
        ? ['sniper', 'tactician', 'sniper', 'builder']
        : ['rusher', 'builder', 'tactician', 'sniper'];
      const botPlaystyle = stylePool[i % stylePool.length];
      const allowCloseSwap =
        !isSniperMode &&
        this.modeDef.id !== 'gun_game' &&
        this.modeDef.id !== 'headshot_only' &&
        this.modeDef.id !== 'cyber_wars';
      const closeSwapPool = ['shotgun_comet_legend', 'shotgun_nova_rare', 'smg_shadow_pulse', 'smg_volt_uncommon'];
      const botCloseWeaponId = allowCloseSwap ? closeSwapPool[i % closeSwapPool.length] : undefined;

      const finalBotWeaponId = ownerSquadSpec ? ownerSquadSpec.primaryWeapon : botWeaponId;
      const finalBotCloseId = ownerSquadSpec ? ownerSquadSpec.closeWeapon : botCloseWeaponId;
      const finalBotDef = WEAPON_MAP[finalBotWeaponId];
      if (ownerSquadSpec && finalBotDef) {
        setHeroRigWeapon(rig, finalBotDef.category, finalBotDef.color, ownerSquadSpec.role === 'revive' ? '#10b981' : '#ef4444');
      }
      const finalBotMaxHp = ownerSquadSpec ? ownerSquadSpec.maxHp : botMaxHp;
      const finalBotStartShield = ownerSquadSpec ? botMaxShield : botStartShield;
      const finalBotSkill = ownerSquadSpec ? 1.0 : botSkill;
      const finalBotPlaystyle = ownerSquadSpec ? (ownerSquadSpec.role === 'revive' ? 'tactician' : 'rusher') : botPlaystyle;

      this.actors.push({
        id: ownerSquadSpec ? ownerSquadSpec.id : `bot_${i}`,
        name: ownerSquadSpec
          ? ownerSquadSpec.name
          : this.isTournamentMatch
            ? TOURNAMENT_PRO_NAMES[i % TOURNAMENT_PRO_NAMES.length]
            : BOT_NAMES[i % BOT_NAMES.length],
        teamId: this.isTournamentSpectate ? i + 1 : teamId,
        isPlayer: false,
        isBot: true,
        skinId,
        rig,
        x: bx,
        y: by,
        z: bz,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: Math.atan2(-bx, -bz),
        hp: finalBotMaxHp,
        maxHp: finalBotMaxHp,
        shield: finalBotStartShield,
        maxShield: botMaxShield,
        alive: true,
        downed: false,
        reviveProgress: 0,
        grounded: true,
        gliding: false,
        weaponId: finalBotWeaponId,
        fireCooldown: ownerSquadSpec
          ? 0.25
          : this.isTournamentMatch
            ? 0.25 + Math.random() * 0.45
            : Math.max(0.26, 0.78 - botSkill * 0.4) + Math.random() * 0.55,
        aiMoveTarget: new THREE.Vector3(bx, by, bz),
        aiTimer: ownerSquadSpec ? 0.2 : Math.random() * (this.isTournamentMatch ? 0.5 : 1.2),
        aiBuildCooldown: 0,
        aiSkill: finalBotSkill,
        aiPlaystyle: finalBotPlaystyle,
        aiPrimaryWeaponId: finalBotWeaponId,
        aiCloseWeaponId: finalBotCloseId,
        aiHealCooldown: 0,
        aiStrafeSign: i % 2 === 0 ? 1 : -1,
        aiAggroTimer: 0,
        aiKills: 0,
        hitFlashTimer: 0,
        respawnTimer: 0,
        emote: null,
        emoteTimer: 0,
        stance: 'stand',
        recoilKick: 0,
        ffTokens: 0,
        ...(ownerSquadSpec ? { squadRole: ownerSquadSpec.role, isOwnerEliteSquad: true } : {}),
      });
    }

    // Ensure selected owner elite squadmates spawn freely on the map even in Solo / Duo modes
    if (spawnOwnerSquad) {
      const freePoiPool = eligiblePois.length > 0 ? eligiblePois : ISLAND_POIS.slice(0, 8);
      while (ownerSquadSpawned < activeOwnerSquad.length) {
        const idx = ownerSquadSpawned;
        const spec = activeOwnerSquad[ownerSquadSpawned++];
        const freePoi = freePoiPool[(idx * 3 + 1) % freePoiPool.length];
        const sqAng = idx * 2.09 + Math.random() * 1.4;
        const freeSpread = this.usesBusDrop() ? 14 + Math.random() * Math.max(18, freePoi.r * 0.7) : 16;
        let sx = this.usesBusDrop()
          ? freePoi.x + Math.cos(sqAng) * freeSpread
          : startX + Math.cos(sqAng) * freeSpread;
        let sz = this.usesBusDrop()
          ? freePoi.z + Math.sin(sqAng) * freeSpread
          : startZ + Math.sin(sqAng) * freeSpread;
        const maxSpawnR = Math.max(36, activeMap.radius - 26);
        const curR = Math.hypot(sx, sz);
        if (curR > maxSpawnR) {
          sx = (sx / curR) * maxSpawnR;
          sz = (sz / curR) * maxSpawnR;
        }
        const sy = Math.max(WATER_LEVEL + 0.5, groundHeightAt(sx, sz));
        const rig = createHeroRig({ skinId: spec.skinId, showShadow: !this.isSoftwareGl, isBot: false });
        rig.group.position.set(sx, sy, sz);
        this.scene.add(rig.group);
        const wDef = WEAPON_MAP[spec.primaryWeapon];
        if (wDef) {
          setHeroRigWeapon(rig, wDef.category, wDef.color, spec.role === 'revive' ? '#10b981' : '#ef4444');
        }
        this.actors.push({
          id: spec.id,
          name: spec.name,
          teamId: 0,
          isPlayer: false,
          isBot: true,
          skinId: spec.skinId,
          rig,
          x: sx,
          y: sy,
          z: sz,
          vx: 0,
          vy: 0,
          vz: 0,
          yaw: 0,
          hp: spec.maxHp,
          maxHp: spec.maxHp,
          shield: isOneShotMode ? 0 : 100,
          maxShield: isOneShotMode ? 0 : 100,
          alive: true,
          downed: false,
          reviveProgress: 0,
          grounded: true,
          gliding: false,
          weaponId: spec.primaryWeapon,
          fireCooldown: 0.25,
          aiMoveTarget: new THREE.Vector3(sx, sy, sz),
          aiTimer: 0.2,
          aiBuildCooldown: 0,
          aiSkill: 1.0,
          aiPlaystyle: spec.role === 'revive' ? 'tactician' : 'rusher',
          aiPrimaryWeaponId: spec.primaryWeapon,
          aiCloseWeaponId: spec.closeWeapon,
          aiHealCooldown: 0,
          aiStrafeSign: ownerSquadSpawned % 2 === 0 ? 1 : -1,
          aiAggroTimer: 0,
          aiKills: 0,
          hitFlashTimer: 0,
          respawnTimer: 0,
          emote: null,
          emoteTimer: 0,
          stance: 'stand',
          recoilKick: 0,
          ffTokens: 0,
          squadRole: spec.role,
          isOwnerEliteSquad: true,
        });
      }
    }

    // Spawn box-fight starter arena ring around center
    if (this.modeDef.id === 'box_fights') {
      const baseY = groundHeightAt(0, 0);
      for (let i = -3; i <= 3; i++) {
        this.placeBuildAt('wall', 'metal', 'solid', i * 4, baseY, -14, 0, 99, false);
        this.placeBuildAt('wall', 'metal', 'solid', i * 4, baseY, 14, 0, 99, false);
        this.placeBuildAt('wall', 'metal', 'solid', -14, baseY, i * 4, Math.PI / 2, 99, false);
        this.placeBuildAt('wall', 'metal', 'solid', 14, baseY, i * 4, Math.PI / 2, 99, false);
      }
      this.placeBuildAt('wall', 'wood', 'solid', 0, baseY, -2, 0, 0, false);
      this.placeBuildAt('wall', 'wood', 'solid', 0, baseY, 2, 0, 1, false);
    }

    this.playerMatchStartPos = { x: startX, y: startY, z: startZ };
    this.waitingBotsOriginalPos = this.actors
      .filter((a) => !a.isPlayer)
      .map((a) => ({ actor: a, x: a.x, y: a.y, z: a.z, yaw: a.yaw }));

    // Initial match phase
    const usesBus = this.usesBusDrop();
    if (this.isTournamentSpectate) {
      this.phase = 'spectating';
      this.player.alive = false;
      this.player.rig.group.visible = false;
      if (usesBus) {
        this.busProgress = 0.08;
        this.shuttleGroup.visible = true;
        this.botsBusActive = true;
        this.updateShuttlePosition();
        this.prepareBotsForBusDrop(0.12, 0.62);
        this.spectatingActor = null;
        this.camReady = false;
      } else {
        this.shuttleGroup.visible = false;
        this.botsBusActive = false;
        const aliveBots = this.actors.filter((a) => !a.isPlayer && a.alive);
        if (aliveBots.length > 0) {
          this.spectatingActor = aliveBots[0];
          this.camYaw = this.spectatingActor.yaw + Math.PI;
          this.camPitch = 0.34;
          this.shakeAmp = 0;
          this.spectateManualOrbitCooldown = 0;
          this.camReady = false;
        }
      }
    } else if (this.modeDef.isTraining || this.modeDef.isCreative) {
      this.phase = 'active';
      this.shuttleGroup.visible = false;
    } else {
      this.enterWaitingYard();
    }

    if (this.isTournamentSpectate) {
      this.stormCenterX = 0;
      this.stormCenterZ = 0;
      this.stormRadius = this.modeDef.id === 'box_fights' ? 28 : 96;
      this.nextStormRadius = 22;
      this.stormTimer = 14;
      this.stormShrinking = true;
    } else if (this.modeDef.id === 'zone_wars') {
      this.stormCenterX = (Math.random() - 0.5) * 16;
      this.stormCenterZ = (Math.random() - 0.5) * 16;
      this.stormRadius = 74;
      this.nextStormRadius = 42;
      this.stormTimer = 6;
      this.stormShrinking = true;
    } else if (this.modeDef.id === 'box_fights') {
      this.stormCenterX = 0;
      this.stormCenterZ = 0;
      this.stormRadius = 26;
      this.nextStormRadius = 10;
      this.stormTimer = 18;
      this.stormShrinking = false;
    } else if (this.modeDef.id === 'duel_2v2') {
      this.stormCenterX = 0;
      this.stormCenterZ = 0;
      this.stormRadius = 54;
      this.nextStormRadius = 22;
      this.stormTimer = 18;
      this.stormShrinking = false;
    } else if (this.modeDef.id === 'sniper_arena') {
      this.stormCenterX = 0;
      this.stormCenterZ = 0;
      this.stormRadius = 68;
      this.nextStormRadius = 38;
      this.stormTimer = 28;
      this.stormShrinking = false;
    } else if (this.modeDef.id === 'cyber_wars') {
      this.stormCenterX = 0;
      this.stormCenterZ = 0;
      this.stormRadius = 86;
      this.nextStormRadius = 24;
      this.stormTimer = 10;
      this.stormShrinking = true;
    } else if (this.modeDef.id === 'one_shot') {
      this.stormCenterX = 0;
      this.stormCenterZ = 0;
      this.stormRadius = 110;
      this.nextStormRadius = 32;
      this.stormTimer = 14;
      this.stormShrinking = true;
    } else if (this.modeDef.id === 'headshot_only') {
      this.stormCenterX = 0;
      this.stormCenterZ = 0;
      this.stormRadius = 92;
      this.nextStormRadius = 26;
      this.stormTimer = 12;
      this.stormShrinking = true;
    } else if (this.modeDef.id === 'blitz_royale') {
      this.stormCenterX = (Math.random() - 0.5) * 28;
      this.stormCenterZ = (Math.random() - 0.5) * 28;
      this.stormRadius = 140;
      this.nextStormRadius = 36;
      this.stormTimer = 6;
      this.stormShrinking = true;
    } else if (this.modeDef.id === 'sniper_battle') {
      this.stormCenterX = (Math.random() - 0.5) * 48;
      this.stormCenterZ = (Math.random() - 0.5) * 48;
      this.stormRadius = 375;
      this.nextStormRadius = 185;
      this.stormTimer = 24;
      this.stormShrinking = true;
    } else {
      const spread = Math.max(40, this.mapRadius * 0.16);
      this.stormCenterX = (Math.random() - 0.5) * spread;
      this.stormCenterZ = (Math.random() - 0.5) * spread;
      this.stormRadius = Math.max(120, this.mapRadius + 15);
      this.nextStormRadius = Math.round(this.stormRadius * 0.62);
      this.stormTimer = this.mapRadius > 400 ? 36 : 30;
      this.stormShrinking = false;
    }
    this.updateStormVisuals();
  }

  private createWaitingYard() {
    if (this.waitingYardGroup) return;
    const g = new THREE.Group();
    g.position.set(0, this.waitingFloorY, 0);
    this.waitingYardBeacons = [];
    this.waitingYardPlatforms = [];

    // Procedural tactical staging deck texture
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.48)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(256, 256, 224, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(256, 256, 112, 0, Math.PI * 2);
    ctx.stroke();
    const deckTex = new THREE.CanvasTexture(canvas);
    deckTex.colorSpace = THREE.SRGBColorSpace;
    deckTex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();

    const hullMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.72 });
    const deckMat = new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.58, metalness: 0.35 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#d97706',
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.85,
    });
    const cyanGlowMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0ea5e9',
      emissiveIntensity: 1.15,
      roughness: 0.2,
      metalness: 0.4,
    });
    const glassRailMat = new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.24,
      roughness: 0.12,
      metalness: 0.1,
      depthWrite: false,
    });

    // Main octagonal deck + lower armored skirt
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(this.waitingRadius, this.waitingRadius + 0.35, 0.9, 8), deckMat);
    deck.position.y = -0.45;
    deck.receiveShadow = true;
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(this.waitingRadius + 0.4, this.waitingRadius - 5.2, 2.4, 8), hullMat);
    skirt.position.y = -2.05;
    g.add(deck, skirt);

    // 4 underside thruster nacelles
    for (let ti = 0; ti < 4; ti++) {
      const ang = (ti / 4) * Math.PI * 2 + Math.PI / 4;
      const tx = Math.cos(ang) * 14.5;
      const tz = Math.sin(ang) * 14.5;
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.2, 1.4, 10), hullMat);
      pod.position.set(tx, -3.5, tz);
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 0.7, 0.6, 10), cyanGlowMat);
      glow.position.set(tx, -4.3, tz);
      g.add(pod, glow);
    }

    // Central raised staging dais + rotating holographic rings
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.1, 0.62, 8), hullMat);
    dais.position.y = 0.31;
    dais.receiveShadow = true;
    const daisRing = new THREE.Mesh(new THREE.TorusGeometry(4.45, 0.09, 8, 24), goldMat);
    daisRing.rotation.x = Math.PI / 2;
    daisRing.position.y = 0.63;
    g.add(dais, daisRing);
    this.waitingYardPlatforms.push({ x: 0, z: 0, hw: 3.4, hd: 3.4, topY: this.waitingFloorY + 0.62 });

    const holoRingA = new THREE.Mesh(new THREE.TorusGeometry(5.8, 0.07, 8, 36), cyanGlowMat);
    holoRingA.rotation.x = Math.PI / 2;
    holoRingA.position.y = 4.6;
    const holoRingB = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.06, 8, 32), goldMat);
    holoRingB.rotation.x = Math.PI / 2;
    holoRingB.position.y = 5.2;
    g.add(holoRingA, holoRingB);
    this.waitingYardBeacons.push(holoRingA, holoRingB);

    // 8 perimeter corner towers + glass safety railing
    const pylonCount = 8;
    const railR = this.waitingRadius - 0.85;
    for (let i = 0; i < pylonCount; i++) {
      const a0 = (i / pylonCount) * Math.PI * 2 + Math.PI / 8;
      const a1 = ((i + 1) / pylonCount) * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(a0) * railR;
      const pz = Math.sin(a0) * railR;
      const nx = Math.cos(a1) * railR;
      const nz = Math.sin(a1) * railR;

      const pylon = new THREE.Group();
      const pBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.5, 0.95), hullMat);
      pBase.position.y = 0.25;
      const pCol = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.5, 0.42), hullMat);
      pCol.position.y = 1.65;
      const pCap = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.34, 0.54), i % 2 === 0 ? goldMat : cyanGlowMat);
      pCap.position.y = 3.05;
      pylon.add(pBase, pCol, pCap);
      pylon.position.set(px, 0, pz);
      g.add(pylon);
      this.waitingYardPlatforms.push({ x: px, z: pz, hw: 0.55, hd: 0.55, topY: this.waitingFloorY + 3.22 });

      const midX = (px + nx) * 0.5;
      const midZ = (pz + nz) * 0.5;
      const segLen = Math.hypot(nx - px, nz - pz);
      const segAng = Math.atan2(nx - px, nz - pz);
      const railGlass = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.35, segLen), glassRailMat);
      railGlass.position.set(midX, 0.72, midZ);
      railGlass.rotation.y = segAng;
      const railBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, segLen), hullMat);
      railBar.position.set(midX, 1.44, midZ);
      railBar.rotation.y = segAng;
      g.add(railGlass, railBar);
    }

    // 4 walkable tactical parkour crates around the staging deck
    const crateMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.62, metalness: 0.38 });
    const crateTrimMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.38, metalness: 0.7 });
    const crateSpots: Array<[number, number, number]> = [
      [-10.5, -10.5, 1.55],
      [10.5, -10.5, 1.55],
      [-10.5, 10.5, 1.55],
      [10.5, 10.5, 1.55],
      [-7.4, -10.5, 0.85],
      [7.4, 10.5, 0.85],
    ];
    for (const [cx, cz, ch] of crateSpots) {
      const crate = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, ch, 2.6), crateMat);
      body.position.y = ch / 2;
      body.castShadow = !this.isSoftwareGl;
      body.receiveShadow = true;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.16, 2.68), crateTrimMat);
      trim.position.y = ch - 0.08;
      crate.add(body, trim);
      crate.position.set(cx, 0, cz);
      g.add(crate);
      this.waitingYardPlatforms.push({ x: cx, z: cz, hw: 1.35, hd: 1.35, topY: this.waitingFloorY + ch });
    }

    this.scene.add(g);
    this.waitingYardGroup = g;
  }

  private getWaitingSupportHeightAt(x: number, z: number, currentY: number): number {
    let supportY = this.waitingFloorY;
    for (const p of this.waitingYardPlatforms) {
      if (Math.abs(x - p.x) <= p.hw + 0.35 && Math.abs(z - p.z) <= p.hd + 0.35) {
        if (p.topY <= currentY + 0.85 && p.topY > supportY) {
          supportY = p.topY;
        }
      }
    }
    return supportY;
  }

  private resolveWaitingCollisions(actor: Actor, prevX: number, prevZ: number, actorRadius: number) {
    for (const p of this.waitingYardPlatforms) {
      if (actor.y >= p.topY - 0.25) continue;
      const halfW = p.hw + actorRadius;
      const halfD = p.hd + actorRadius;
      const dx = actor.x - p.x;
      const dz = actor.z - p.z;
      if (Math.abs(dx) < halfW && Math.abs(dz) < halfD) {
        const penX = halfW - Math.abs(dx);
        const penZ = halfD - Math.abs(dz);
        if (penX < penZ) {
          actor.x = p.x + (dx >= 0 ? halfW : -halfW);
        } else {
          actor.z = p.z + (dz >= 0 ? halfD : -halfD);
        }
      }
    }
    // Keep smoothly inside octagon perimeter
    const maxR = this.waitingRadius - 1.35;
    const rad = Math.hypot(actor.x, actor.z);
    if (rad > maxR) {
      if (Math.hypot(prevX, prevZ) <= maxR) {
        actor.x = (actor.x / rad) * maxR;
        actor.z = (actor.z / rad) * maxR;
      } else {
        actor.x = (actor.x / rad) * maxR;
        actor.z = (actor.z / rad) * maxR;
      }
    }
  }

  private enterWaitingYard() {
    this.createWaitingYard();
    if (this.waitingYardGroup) this.waitingYardGroup.visible = true;
    this.phase = 'waiting';
    this.waitingMaxTimer = 15;
    this.waitingTimer = 15;
    this.waitingJoinedPlayers = Math.min(this.actors.length, Math.max(8, Math.round(this.actors.length * 0.52)));
    this.shuttleGroup.visible = false;

    this.player.x = 0;
    this.player.z = 3.2;
    this.player.y = this.getWaitingSupportHeightAt(0, 3.2, this.waitingFloorY + 2);
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.player.yaw = Math.PI;
    this.player.grounded = true;
    this.player.gliding = false;
    this.player.rig.group.position.set(this.player.x, this.player.y, this.player.z);
    this.player.rig.group.rotation.y = this.player.yaw;
    this.player.rig.group.visible = true;

    // Place teammates first + up to 18 visible bots on the Waiting Yard so FPS stays >60
    const sortedBots = [...this.actors.filter((a) => !a.isPlayer)].sort((a, b) => {
      if (a.teamId === 0 && b.teamId !== 0) return -1;
      if (b.teamId === 0 && a.teamId !== 0) return 1;
      return 0;
    });
    const maxVisibleBots = Math.min(18, sortedBots.length);
    for (let i = 0; i < sortedBots.length; i++) {
      const bot = sortedBots[i];
      if (i < maxVisibleBots) {
        const ang = (i / Math.max(1, maxVisibleBots)) * Math.PI * 2 + 0.3;
        const r = bot.teamId === 0 ? 5.6 + (i % 3) * 1.4 : 8.5 + (i % 4) * 2.8;
        const bx = Math.cos(ang) * r;
        const bz = Math.sin(ang) * r;
        const by = this.getWaitingSupportHeightAt(bx, bz, this.waitingFloorY + 2);
        bot.x = bx;
        bot.z = bz;
        bot.y = by;
        bot.vx = 0;
        bot.vy = 0;
        bot.vz = 0;
        bot.yaw = Math.atan2(-bx, -bz);
        bot.grounded = true;
        bot.aiMoveTarget.set(bx, by, bz);
        bot.aiTimer = 0.6 + Math.random() * 1.4;
        bot.rig.group.position.set(bx, by, bz);
        bot.rig.group.rotation.y = bot.yaw;
        bot.rig.group.visible = true;
      } else {
        bot.rig.group.visible = false;
      }
    }
    this.camYaw = Math.PI;
    this.camPitch = 0.14;
    this.freeLookActive = false;
    this.freeLookYaw = 0;
    this.freeLookPitch = 0;
    this.camReady = false;
  }

  public skipWaitingYard() {
    if (this.phase !== 'waiting') return;
    this.beginMatchFromWaiting();
  }

  private beginMatchFromWaiting() {
    if (this.phase !== 'waiting') return;
    if (this.waitingYardGroup) this.waitingYardGroup.visible = false;

    for (const orig of this.waitingBotsOriginalPos) {
      const bot = orig.actor;
      bot.x = orig.x;
      bot.y = orig.y;
      bot.z = orig.z;
      bot.vx = 0;
      bot.vy = 0;
      bot.vz = 0;
      bot.yaw = orig.yaw;
      bot.hp = bot.maxHp;
      bot.alive = true;
      bot.downed = false;
      bot.grounded = true;
      bot.emote = null;
      bot.emoteTimer = 0;
      bot.aiMoveTarget.set(orig.x, orig.y, orig.z);
      bot.aiTimer = Math.random() * 0.8;
      bot.rig.group.position.set(orig.x, orig.y, orig.z);
      bot.rig.group.rotation.y = orig.yaw;
      bot.rig.group.visible = true;
    }

    // Refill player inventory mags, HP, Shield and reset warm-up stats
    for (const item of this.inventory) {
      const def = WEAPON_MAP[item.weaponId];
      if (def && def.category !== 'melee' && def.category !== 'heal' && def.category !== 'shield') {
        item.ammoInMag = def.magSize;
      }
    }
    this.player.hp = this.player.maxHp;
    this.player.shield =
      this.modeDef.id === 'box_fights' || this.modeDef.id === 'zone_wars' || this.modeDef.id === 'duel_2v2'
        ? 100
        : this.player.shield;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.player.grounded = true;
    this.player.gliding = false;
    this.player.emote = null;
    this.player.emoteTimer = 0;
    this.playerCrouch = false;
    this.playerProne = false;
    this.playerSlideTimer = 0;
    this.buildMode = false;
    this.editMode = false;
    this.ghostGroup.visible = false;
    this.isReloading = false;
    this.eliminations = 0;
    this.assists = 0;
    this.headshots = 0;
    this.damageDealt = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.matchTimer = 0;
    this.survivalSeconds = 0;
    this.hitNumbers = [];
    this.killFeed = [];

    if (this.modeDef.isTDM || this.modeDef.instantCombat) {
      this.player.x = this.playerMatchStartPos.x;
      this.player.y = this.playerMatchStartPos.y;
      this.player.z = this.playerMatchStartPos.z;
      this.player.yaw = 0;
      this.player.rig.group.position.set(this.player.x, this.player.y, this.player.z);
      this.player.rig.group.visible = true;
      this.shuttleGroup.visible = false;
      this.botsBusActive = false;
      this.phase = 'active';
      this.camReady = false;
    } else {
      this.phase = 'bus';
      this.busProgress = 0.06;
      this.shuttleGroup.visible = true;
      this.botsBusActive = true;
      this.player.rig.group.visible = false;
      this.updateShuttlePosition();
      this.prepareBotsForBusDrop(0.10, 0.85);
      this.camReady = false;
    }
    yosAudio.playStormWarn();
    this.emitHud();
  }

  private usesBusDrop(): boolean {
    return (
      !this.modeDef.isTDM &&
      !this.modeDef.instantCombat &&
      !this.modeDef.isTraining &&
      !this.modeDef.isCreative
    );
  }

  private prepareBotsForBusDrop(minProgress: number, maxProgress: number) {
    const bots = this.actors.filter((a) => a.isBot);
    const total = Math.max(1, bots.length);
    const span = Math.max(0.1, maxProgress - minProgress);
    const busY = this.mapRadius > 400 ? 122 : 110;
    for (let i = 0; i < bots.length; i++) {
      const bot = bots[i];
      const frac = total > 1 ? i / (total - 1) : 0.5;
      // Stagger jump progress across the flight path with slight natural jitter
      const jitter = ((i * 37) % 11) / 110 - 0.05;
      bot.inBus = true;
      bot.gliding = false;
      bot.grounded = false;
      bot.alive = true;
      bot.downed = false;
      bot.hp = bot.maxHp;
      bot.dropTargetX = bot.x;
      bot.dropTargetZ = bot.z;
      bot.busDropProgress = THREE.MathUtils.clamp(minProgress + frac * span + jitter, minProgress, maxProgress);
      bot.x = this.shuttleGroup.position.x;
      bot.y = busY - 2;
      bot.z = this.shuttleGroup.position.z;
      bot.vx = 0;
      bot.vy = 0;
      bot.vz = 0;
      bot.landedGraceTimer = 0;
      bot.rig.group.visible = false;
    }
  }

  private updateShuttlePosition() {
    const span = Math.max(190, this.mapRadius * 0.85);
    const zSpan = span * 0.36;
    const x = -span + this.busProgress * span * 2;
    const z = -zSpan + this.busProgress * zSpan * 2;
    const y = this.mapRadius > 400 ? 124 : 112;
    this.shuttleGroup.position.set(x, y, z);
    this.shuttleGroup.rotation.y = -Math.atan2(zSpan * 2, span * 2);
    if (this.phase === 'bus') {
      this.player.x = x;
      this.player.y = y - 2;
      this.player.z = z;
    }
  }

  private updateStormVisuals() {
    this.stormWall.position.x = this.stormCenterX;
    this.stormWall.position.z = this.stormCenterZ;
    this.stormWall.scale.set(Math.max(1, this.stormRadius), 1, Math.max(1, this.stormRadius));

    this.nextZoneRing.position.x = this.stormCenterX;
    this.nextZoneRing.position.z = this.stormCenterZ;
    this.nextZoneRing.scale.setScalar(Math.max(1, this.nextStormRadius));
  }

  private rebuildGhostMesh() {
    while (this.ghostGroup.children.length > 0) {
      this.ghostGroup.remove(this.ghostGroup.children[0]);
    }
    if (this.modeDef.isTraining && this.activeTrainingCodes.has('colored_100xp')) {
      const RAINBOW = ['#ef4444', '#f59e0b', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7', '#ec4899'];
      this.ghostMat.color.set(RAINBOW[this.coloredBuildIndex % RAINBOW.length]);
    } else {
      this.ghostMat.color.set('#38bdf8');
    }
    const piece = this.buildPieceGeometry(this.selectedBuildPiece, this.selectedEditVariant, this.ghostMat, true);
    this.ghostGroup.add(piece);
  }

  private buildPieceGeometry(
    type: BuildPieceType,
    edit: BuildEditMode,
    mat: THREE.Material,
    isGhost = false,
  ): THREE.Group {
    const g = new THREE.Group();
    const w = 4.0;
    const h = 3.4;
    const t = 0.28;

    const addBox = (bw: number, bh: number, bd: number, px: number, py: number, pz: number, rx = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
      m.position.set(px, py, pz);
      m.rotation.x = rx;
      if (!isGhost) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
      g.add(m);
    };

    if (type === 'wall') {
      if (edit === 'window') {
        addBox(w, 1.1, t, 0, 0.55, 0);
        addBox(w, 0.9, t, 0, 2.95, 0);
        addBox(1.25, 1.4, t, -1.375, 1.8, 0);
        addBox(1.25, 1.4, t, 1.375, 1.8, 0);
      } else if (edit === 'door') {
        addBox(1.3, h, t, -1.35, h / 2, 0);
        addBox(1.3, h, t, 1.35, h / 2, 0);
        addBox(1.4, 1.1, t, 0, h - 0.55, 0);
      } else if (edit === 'half') {
        addBox(w, 1.55, t, 0, 0.775, 0);
      } else if (edit === 'arch') {
        addBox(0.85, h, t, -1.575, h / 2, 0);
        addBox(0.85, h, t, 1.575, h / 2, 0);
        addBox(w, 0.85, t, 0, h - 0.425, 0);
      } else {
        addBox(w, h, t, 0, h / 2, 0);
      }
    } else if (type === 'floor') {
      addBox(w, t, w, 0, 0.14, 0);
    } else if (type === 'ramp') {
      addBox(w, t, 5.2, 0, h / 2, 0, -Math.atan2(h, w));
    } else {
      // roof pyramid cone
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.85, 1.65, 4), mat);
      cone.position.y = 0.82;
      cone.rotation.y = Math.PI / 4;
      if (!isGhost) {
        cone.castShadow = true;
        cone.receiveShadow = true;
      }
      g.add(cone);
    }
    return g;
  }

  private placeBuildAt(
    type: BuildPieceType,
    material: BuildMaterial,
    edit: BuildEditMode,
    x: number,
    y: number,
    z: number,
    rotY: number,
    teamId: number,
    spendMats: boolean,
    forcedId?: string,
    isRemote = false,
    freeCost = false,
  ): boolean {
    const cls = PLAYER_CLASSES.find((c) => c.id === this.save.equipped.classId) ?? PLAYER_CLASSES[0];
    const cost = Math.max(4, 10 - cls.buildDiscount);
    if (spendMats && this.hasIdenticalBuildAt(type, x, y, z, rotY)) return false;
    if (spendMats && !freeCost && !this.hasInfiniteBuildMats()) {
      if (this.mats[material] < cost) return false;
      this.mats[material] -= cost;
    }

    const coloredActive =
      this.modeDef.isTraining && this.activeTrainingCodes.has('colored_100xp') && spendMats;
    const RAINBOW_BUILD_COLORS = ['#ef4444', '#f59e0b', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7', '#ec4899'];
    let colorHex: string | undefined;
    let buildMat: THREE.MeshStandardMaterial = this.buildMats[material];
    if (coloredActive) {
      colorHex = RAINBOW_BUILD_COLORS[this.coloredBuildIndex % RAINBOW_BUILD_COLORS.length];
      this.coloredBuildIndex++;
      buildMat = this.buildMats[material].clone();
      buildMat.map = null;
      buildMat.color.set(colorHex);
      buildMat.emissive.set(colorHex);
      buildMat.emissiveIntensity = 0.52;
      buildMat.roughness = 0.28;
      buildMat.metalness = 0.22;
      buildMat.needsUpdate = true;
    }

    const mesh = this.buildPieceGeometry(type, edit, buildMat, false);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    this.scene.add(mesh);

    const buildId = forcedId ?? `b_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const maxHp = MAT_MAX_HP[material];
    this.builds.push({
      id: buildId,
      type,
      material,
      edit,
      teamId,
      x,
      y,
      z,
      rotY,
      cosNeg: Math.cos(-rotY),
      sinNeg: Math.sin(-rotY),
      cosPos: Math.cos(rotY),
      sinPos: Math.sin(rotY),
      hp: maxHp,
      maxHp,
      mesh,
      isColored: coloredActive,
      colorHex,
    });

    if (spendMats) {
      this.buildsPlaced++;
      const nowBuildMs = performance.now();
      if (nowBuildMs - this.acBuildsWindowStart > 1000) {
        this.acBuildsWindowStart = nowBuildMs;
        this.acBuildsWindowCount = 1;
      } else {
        this.acBuildsWindowCount++;
      }
      if (this.acBuildsWindowCount > this.acMaxBuildsPerSec) {
        this.acMaxBuildsPerSec = this.acBuildsWindowCount;
      }
      yosAudio.playBuild();
      this.spawnBurst(x, y + 1.5, z, colorHex ?? '#22d3ee', coloredActive ? 10 : 6);
      if (coloredActive) {
        this.rebuildGhostMesh();
      }
      if (!isRemote && squadClient.getState().room) {
        squadClient.sendBuild({ op: 'place', id: buildId, type, material, edit, x, y, z, rotY, hp: maxHp });
      }
      if (this.modeDef.isCreative && this.callbacks.onCreativeSave) {
        this.callbacks.onCreativeSave(
          this.builds.slice(-120).map((b) => ({
            type: b.type,
            material: b.material,
            edit: b.edit,
            x: b.x,
            y: b.y,
            z: b.z,
            rotY: b.rotY,
          })),
        );
      }
    }
    return true;
  }

  private getGlooWallTexture(): THREE.CanvasTexture {
    if (this.glooWallTex) return this.glooWallTex;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, '#bae6fd');
      grad.addColorStop(0.28, '#38bdf8');
      grad.addColorStop(0.75, '#0284c7');
      grad.addColorStop(1, '#0c4a6e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);

      // Subtle glossy cryo-hex facets
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.42)';
      ctx.lineWidth = 2;
      const stepX = 44;
      const stepY = 38;
      for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
          const cx = col * stepX + (row % 2 ? stepX * 0.5 : 0);
          const cy = row * stepY;
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const ang = (Math.PI / 3) * i + Math.PI / 6;
            const px = cx + Math.cos(ang) * 20;
            const py = cy + Math.sin(ang) * 20;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }

      // Vertical frosted ice streaks
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(36, 12, 18, 220);
      ctx.fillRect(142, 0, 12, 180);
      ctx.fillRect(204, 24, 22, 210);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.glooWallTex = tex;
    return tex;
  }

  private createGlooWallMesh(): THREE.Group {
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      map: this.getGlooWallTexture(),
      emissive: '#0ea5e9',
      emissiveIntensity: 0.48,
      roughness: 0.16,
      metalness: 0.25,
      transparent: true,
      opacity: 0.88,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: '#e0f2fe',
      emissive: '#7dd3fc',
      emissiveIntensity: 0.85,
      roughness: 0.12,
      metalness: 0.4,
    });
    const baseMat = new THREE.MeshStandardMaterial({
      color: '#0c4a6e',
      emissive: '#0284c7',
      emissiveIntensity: 0.25,
      roughness: 0.55,
      metalness: 0.35,
    });

    // Central curved-feel shield slab
    const center = new THREE.Mesh(new THREE.BoxGeometry(2.65, 3.15, 0.46), bodyMat);
    center.position.set(0, 1.58, 0);
    center.castShadow = true;
    center.receiveShadow = true;
    group.add(center);

    // Left & right angled protective wings (Free Fire Gloo Wall silhouette)
    const wingGeo = new THREE.BoxGeometry(1.42, 2.95, 0.42);
    const leftWing = new THREE.Mesh(wingGeo, bodyMat);
    leftWing.position.set(-1.78, 1.48, 0.34);
    leftWing.rotation.y = 0.46;
    leftWing.castShadow = true;
    leftWing.receiveShadow = true;
    group.add(leftWing);

    const rightWing = new THREE.Mesh(wingGeo, bodyMat);
    rightWing.position.set(1.78, 1.48, 0.34);
    rightWing.rotation.y = -0.46;
    rightWing.castShadow = true;
    rightWing.receiveShadow = true;
    group.add(rightWing);

    // Reinforced frosted bottom anchor
    const baseCenter = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.34, 0.62), baseMat);
    baseCenter.position.set(0, 0.17, 0);
    group.add(baseCenter);

    // Glowing cryo top crest + vertical ribs
    const topCrest = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.14, 0.5), rimMat);
    topCrest.position.set(0, 3.18, 0);
    group.add(topCrest);

    const ribGeo = new THREE.BoxGeometry(0.14, 3.22, 0.52);
    const leftRib = new THREE.Mesh(ribGeo, rimMat);
    leftRib.position.set(-1.26, 1.61, 0.04);
    group.add(leftRib);
    const rightRib = new THREE.Mesh(ribGeo, rimMat);
    rightRib.position.set(1.26, 1.61, 0.04);
    group.add(rightRib);

    return group;
  }

  public deployGlooWall(
    isRemote = false,
    forced?: { id: string; x: number; y: number; z: number; rotY: number; teamId?: number },
  ): boolean {
    if (!isRemote && !forced) {
      if (this.phase !== 'active' && this.phase !== 'waiting') return false;
      if (this.activeVehicle || !this.player.alive) return false;
      if (this.glooCooldown > 0 || this.glooWalls <= 0) return false;
    }

    const rotY = forced ? forced.rotY : this.camYaw;
    const dist = 3.6;
    const x = forced ? forced.x : this.player.x - Math.sin(rotY) * dist;
    const z = forced ? forced.z : this.player.z - Math.cos(rotY) * dist;
    const groundY = this.modeDef.isTraining ? 0 : Math.max(WATER_LEVEL + 0.2, groundHeightAt(x, z));
    const y = forced ? forced.y : Math.max(groundY, this.player.y - 0.15);
    const teamId = forced?.teamId ?? 0;

    const mesh = this.createGlooWallMesh();
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    mesh.scale.set(1, 0.08, 1);
    mesh.updateMatrix();
    this.scene.add(mesh);

    const buildId = forced?.id ?? `gloo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const maxHp = 600;
    this.builds.push({
      id: buildId,
      type: 'wall',
      material: 'metal',
      edit: 'solid',
      teamId,
      x,
      y,
      z,
      rotY,
      cosNeg: Math.cos(-rotY),
      sinNeg: Math.sin(-rotY),
      cosPos: Math.cos(rotY),
      sinPos: Math.sin(rotY),
      hp: maxHp,
      maxHp,
      mesh,
      isGlooWall: true,
      glooSpawnAnim: 0.01,
    });

    this.spawnBurst(x, y + 1.5, z, '#38bdf8', 12);
    this.spawnBurst(x, y + 0.6, z, '#e0f2fe', 8);

    if (!isRemote && !forced) {
      this.glooWalls = Math.max(0, this.glooWalls - 1);
      this.glooCooldown = 0.35;
      this.buildsPlaced++;
      yosAudio.playBuild();
      if (squadClient.getState().room) {
        squadClient.sendBuild({
          op: 'place',
          id: buildId,
          type: 'wall',
          material: 'gloo',
          edit: 'solid',
          x,
          y,
          z,
          rotY,
          hp: maxHp,
        });
      }
    }
    return true;
  }

  private cycleEditOnNearestBuild(): boolean {
    let best: PlacedBuild | null = null;
    let bestDist = 9.5;
    for (const b of this.builds) {
      if (b.isGlooWall) continue;
      if (b.teamId !== 0 && !this.modeDef.isCreative && !this.modeDef.isTraining) continue;
      const d = Math.hypot(b.x - this.player.x, b.z - this.player.z);
      if (d < bestDist) {
        bestDist = d;
        best = b;
      }
    }
    if (!best) return false;
    const nextIdx = (EDIT_ORDER.indexOf(best.edit) + 1) % EDIT_ORDER.length;
    best.edit = EDIT_ORDER[nextIdx];
    this.selectedEditVariant = best.edit;
    this.scene.remove(best.mesh);
    let editMat: THREE.MeshStandardMaterial = this.buildMats[best.material];
    if (best.isColored && best.colorHex) {
      editMat = this.buildMats[best.material].clone();
      editMat.map = null;
      editMat.color.set(best.colorHex);
      editMat.emissive.set(best.colorHex);
      editMat.emissiveIntensity = 0.52;
      editMat.roughness = 0.28;
      editMat.metalness = 0.22;
      editMat.needsUpdate = true;
    }
    best.mesh = this.buildPieceGeometry(best.type, best.edit, editMat, false);
    best.mesh.position.set(best.x, best.y, best.z);
    best.mesh.rotation.y = best.rotY;
    best.mesh.updateMatrix();
    best.mesh.matrixAutoUpdate = false;
    this.scene.add(best.mesh);
    this.editsMade++;
    yosAudio.playEdit();
    this.spawnBurst(best.x, best.y + 1.8, best.z, best.colorHex ?? '#facc15', 8);
    if (squadClient.getState().room) {
      squadClient.sendBuild({
        op: 'edit',
        id: best.id,
        type: best.type,
        material: best.material,
        edit: best.edit,
        x: best.x,
        y: best.y,
        z: best.z,
        rotY: best.rotY,
      });
    }
    return true;
  }

  private isKuramaDropActive(): boolean {
    return (
      Boolean(this.player?.rig?.isNaruto) ||
      this.save.equipped.gliderId === 'glider_kurama_wings'
    );
  }

  private isKuramaBaryonDrop(): boolean {
    return (
      Boolean(this.player?.rig?.isNaruto) &&
      this.player.rig.narutoRefs?.form === 'naruto_baryon'
    );
  }

  private triggerKuramaLandingWave(x: number, y: number, z: number) {
    const isBaryon = this.isKuramaBaryonDrop();
    const primaryHex = isBaryon ? 0xef4444 : 0xfbbf24;
    const coreHex = isBaryon ? 0xfef08a : 0xfffbeb;
    if (!this.kuramaLandRing) {
      this.kuramaLandRingMat = new THREE.MeshBasicMaterial({
        color: primaryHex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this.kuramaLandRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.4, 0.22, 8, 40),
        this.kuramaLandRingMat,
      );
      this.kuramaLandRing.rotation.x = Math.PI / 2;
      this.scene.add(this.kuramaLandRing);

      this.kuramaLandWave2Mat = new THREE.MeshBasicMaterial({
        color: coreHex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this.kuramaLandWave2 = new THREE.Mesh(
        new THREE.RingGeometry(0.9, 1.55, 36),
        this.kuramaLandWave2Mat,
      );
      this.kuramaLandWave2.rotation.x = -Math.PI / 2;
      this.scene.add(this.kuramaLandWave2);
    }
    this.kuramaLandRingMat!.color.setHex(primaryHex);
    this.kuramaLandWave2Mat!.color.setHex(coreHex);
    this.kuramaLandRing.position.set(x, y + 0.16, z);
    this.kuramaLandRing.scale.setScalar(0.8);
    this.kuramaLandRing.visible = true;
    this.kuramaLandWave2!.position.set(x, y + 0.12, z);
    this.kuramaLandWave2!.scale.setScalar(0.9);
    this.kuramaLandWave2!.visible = true;
    this.kuramaLandRingAge = 0;

    this.spawnBurst(x, y + 0.35, z, isBaryon ? '#ef4444' : '#fbbf24', 16);
    this.spawnBurst(x, y + 0.75, z, isBaryon ? '#f97316' : '#fef08a', 12);
    this.shakeAmp = Math.max(this.shakeAmp, 0.36);
    yosAudio.playExplosion();
  }

  // ---- PUBLIC UI ACTIONS ----
  public dropFromBus() {
    if (this.phase !== 'bus') return;
    this.phase = 'gliding';
    // Keep the airplane flying in the sky if bots are still onboard dropping
    if (!this.botsBusActive) {
      this.shuttleGroup.visible = false;
    }
    this.player.rig.group.visible = true;
    this.player.gliding = true;
    this.player.grounded = false;
    this.player.vy = -5.5;
    this.kuramaTrailAccum = 0;
    if (this.isKuramaDropActive()) {
      const isBaryon = this.isKuramaBaryonDrop();
      this.spawnBurst(
        this.player.x,
        this.player.y - 0.6,
        this.player.z,
        isBaryon ? '#ef4444' : '#fbbf24',
        16,
      );
      this.shakeAmp = Math.max(this.shakeAmp, 0.24);
    }
    yosAudio.playClick();
  }

  public togglePause() {
    if (this.phase === 'victory' || this.phase === 'defeated') return;
    if (this.phase === 'paused') {
      this.phase = this.phaseBeforePause;
    } else {
      this.phaseBeforePause = this.phase;
      this.phase = 'paused';
    }
  }

  public selectSlot(slot: number, silentFast = false) {
    if (slot < 0 || slot >= this.inventory.length) return;
    this.buildMode = false;
    this.editMode = false;
    this.activeSlot = slot;
    this.player.weaponId = this.inventory[slot].weaponId;
    this.isReloading = false;
    if (this.isKiprActive()) {
      this.player.fireCooldown = 0;
    }
    const def = WEAPON_MAP[this.player.weaponId];
    if (def) {
      setHeroRigWeapon(this.player.rig, def.category, def.color, '#f59e0b');
    }
    if (!silentFast) {
      yosAudio.playClick();
    }
  }

  public setBuildMode(enabled: boolean) {
    if (!this.modeDef.buildEnabled || this.phase === 'waiting') return;
    this.buildMode = enabled;
    if (enabled) this.editMode = false;
    this.ghostGroup.visible = this.buildMode;
    this.rebuildGhostMesh();
    if (enabled) this.updateBuildGhost();
    yosAudio.playClick();
  }

  public setBuildPiece(piece: BuildPieceType) {
    this.selectedBuildPiece = piece;
    this.setBuildMode(true);
  }

  public setBuildMaterial(mat: BuildMaterial) {
    this.selectedBuildMaterial = mat;
    yosAudio.playClick();
  }

  public toggleEditMode() {
    if (!this.modeDef.buildEnabled || this.phase === 'waiting') return;
    if (this.cycleEditOnNearestBuild()) return;
    this.editMode = !this.editMode;
    this.buildMode = false;
    this.ghostGroup.visible = false;
  }

  public repairNearestBuild(): boolean {
    if (!this.modeDef.buildEnabled) return false;
    let best: PlacedBuild | null = null;
    let bestDist = 9.5;
    for (const b of this.builds) {
      if (b.teamId !== 0 && !this.modeDef.isCreative && !this.modeDef.isTraining) continue;
      if (b.hp >= b.maxHp) continue;
      const d = Math.hypot(b.x - this.player.x, b.z - this.player.z);
      if (d < bestDist) {
        bestDist = d;
        best = b;
      }
    }
    if (!best) return false;
    if (!this.hasInfiniteBuildMats()) {
      if (this.mats[best.material] < 5) return false;
      this.mats[best.material] -= 5;
    }
    best.hp = best.maxHp;
    yosAudio.playBuild();
    this.spawnBurst(best.x, best.y + 1.5, best.z, '#4ade80', 10);
    if (squadClient.getState().room) {
      squadClient.sendBuild({
        op: 'repair',
        id: best.id,
        type: best.type,
        material: best.material,
        edit: best.edit,
        x: best.x,
        y: best.y,
        z: best.z,
        rotY: best.rotY,
        hp: best.hp,
      });
    }
    return true;
  }

  public resetNearestEdit(): boolean {
    if (!this.modeDef.buildEnabled) return false;
    let best: PlacedBuild | null = null;
    let bestDist = 9.5;
    for (const b of this.builds) {
      if (b.teamId !== 0 && !this.modeDef.isCreative && !this.modeDef.isTraining) continue;
      if (b.edit === 'solid') continue;
      const d = Math.hypot(b.x - this.player.x, b.z - this.player.z);
      if (d < bestDist) {
        bestDist = d;
        best = b;
      }
    }
    if (!best) return false;
    best.edit = 'solid';
    this.selectedEditVariant = 'solid';
    this.scene.remove(best.mesh);
    let editMat: THREE.MeshStandardMaterial = this.buildMats[best.material];
    if (best.isColored && best.colorHex) {
      editMat = this.buildMats[best.material].clone();
      editMat.map = null;
      editMat.color.set(best.colorHex);
      editMat.emissive.set(best.colorHex);
      editMat.emissiveIntensity = 0.52;
      editMat.roughness = 0.28;
      editMat.metalness = 0.22;
      editMat.needsUpdate = true;
    }
    best.mesh = this.buildPieceGeometry(best.type, 'solid', editMat, false);
    best.mesh.position.set(best.x, best.y, best.z);
    best.mesh.rotation.y = best.rotY;
    best.mesh.updateMatrix();
    best.mesh.matrixAutoUpdate = false;
    this.scene.add(best.mesh);
    this.editsMade++;
    yosAudio.playEdit();
    this.spawnBurst(best.x, best.y + 1.8, best.z, '#38bdf8', 8);
    if (squadClient.getState().room) {
      squadClient.sendBuild({
        op: 'reset',
        id: best.id,
        type: best.type,
        material: best.material,
        edit: 'solid',
        x: best.x,
        y: best.y,
        z: best.z,
        rotY: best.rotY,
      });
    }
    return true;
  }

  // ---- YOSBROS PRO BUILDER PUBLIC API ----
  public setProBuilderConfig(cfg: ProBuilderConfig, policy?: ProBuilderAdminPolicy) {
    const wasPush = this.proBuilderConfig.autoPushEnabled;
    this.proBuilderConfig = { ...cfg };
    if (policy) {
      this.proBuilderPolicy = { ...policy };
    }
    if (!wasPush && cfg.autoPushEnabled) {
      this.autoPushForceCancel = false;
      this.autoPushClimbStep = 0;
      this.autoPushStuckTimer = 0;
      this.autoPushLastPlayerX = this.player.x;
      this.autoPushLastPlayerZ = this.player.z;
    } else if (wasPush && !cfg.autoPushEnabled) {
      this.emergencyCancelAutoPush(false);
    }
  }

  public setProBuilderStatsCallback(
    cb: (delta: {
      moves?: number;
      pieces?: number;
      edits?: number;
      time90sMs?: number;
      timeBoxMs?: number;
      comboLabel?: string;
    }) => void,
  ) {
    this.onProBuilderStats = cb;
  }

  public setAutoPushTelemetryCallback(cb: (tel: AutoPushTelemetry) => void) {
    this.onAutoPushTelemetry = cb;
  }

  public getAutoPushTelemetry(): AutoPushTelemetry {
    return this.autoPushTelemetry;
  }

  public setAutoPushEnabled(enabled: boolean) {
    this.proBuilderConfig = { ...this.proBuilderConfig, autoPushEnabled: enabled };
    if (enabled) {
      this.autoPushForceCancel = false;
      this.autoPushClimbStep = 0;
      this.autoPushStuckTimer = 0;
      this.autoPushLastPlayerX = this.player.x;
      this.autoPushLastPlayerZ = this.player.z;
    } else {
      this.emergencyCancelAutoPush(false);
    }
  }

  public emergencyCancelAutoPush(disableFlag = true) {
    if (disableFlag) {
      this.proBuilderConfig = { ...this.proBuilderConfig, autoPushEnabled: false };
    }
    this.autoPushForceCancel = true;
    this.proBuildQueue.length = 0;
    this.proQueueTimer = 0;
    this.autoPushClimbStep = 0;
    this.autoPushDesiredYaw = null;
    this.autoPushLastAttackerId = null;
    this.autoPushPeekResetTimer = 0;
    this.autoPushCrouchTimer = 0;
    this.playerCrouch = false;
    this.autoPushStuckTimer = 0;
    this.autoPushMoveInput = { fwd: 0, right: 0, sprint: false, jump: false };
    this.autoPushTelemetry = { ...DEFAULT_AUTO_PUSH_TELEMETRY };
    this.onAutoPushTelemetry?.(this.autoPushTelemetry);
  }

  private hasActiveStorm(): boolean {
    return (
      this.stormWall.visible &&
      !this.modeDef.isTraining &&
      !this.modeDef.isCreative &&
      !this.modeDef.isTDM &&
      this.stormRadius > 8
    );
  }

  private getEffectiveSafeZoneLimit(): number {
    if (!this.hasActiveStorm()) return Infinity;
    return this.stormShrinking
      ? Math.min(this.stormRadius * 0.78, Math.max(10, this.nextStormRadius * 0.94))
      : Math.min(this.stormRadius * 0.84, Math.max(14, this.nextStormRadius * 1.05));
  }

  private isPositionSafeForPush(x: number, z: number, refY: number): boolean {
    const maxR = this.modeDef.isTraining ? 66 : getActiveMapRadius() - 10;
    if (Math.hypot(x, z) > maxR) return false;
    if (this.hasActiveStorm()) {
      const distStorm = Math.hypot(x - this.stormCenterX, z - this.stormCenterZ);
      const playerDistStorm = Math.hypot(this.player.x - this.stormCenterX, this.player.z - this.stormCenterZ);
      const stormMargin = Math.max(8, this.stormRadius - 4.5);
      if (distStorm > stormMargin && distStorm > playerDistStorm + 0.8) return false;
    }
    const groundY = this.modeDef.isTraining ? 0 : groundHeightAt(x, z);
    if (!this.modeDef.isTraining && groundY < WATER_LEVEL - 0.35) return false;
    if (refY - groundY > 9.5) return false;
    return true;
  }

  private pointBlockedByObstacle(x: number, z: number, feetY: number, pad = 0.85): boolean {
    for (const obs of this.solidObstacles) {
      if (obs.topY <= feetY + 0.65) continue;
      if (Math.abs(x - obs.x) < obs.hw + pad && Math.abs(z - obs.z) < obs.hd + pad) {
        return true;
      }
    }
    return false;
  }

  private hasObstacleBetween(ax: number, az: number, bx: number, bz: number, feetY: number): boolean {
    const dist = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(2, Math.min(18, Math.ceil(dist / 2.2)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = ax + (bx - ax) * t;
      const sz = az + (bz - az) * t;
      if (this.pointBlockedByObstacle(sx, sz, feetY, 0.55)) return true;
      for (const b of this.builds) {
        if (b.type !== 'wall' || b.edit === 'door' || b.edit === 'arch' || b.edit === 'window') continue;
        if (Math.abs(b.y - feetY) > 2.8) continue;
        if (Math.hypot(sx - b.x, sz - b.z) < 1.35) return true;
      }
    }
    return false;
  }

  private isEnemyBoxed(enemy: Actor): boolean {
    let wallCount = 0;
    for (const b of this.builds) {
      if (b.type !== 'wall') continue;
      if (Math.abs(b.y - enemy.y) > 2.8) continue;
      if (Math.hypot(b.x - enemy.x, b.z - enemy.z) <= 3.6) {
        wallCount++;
        if (wallCount >= 2) return true;
      }
    }
    return false;
  }

  private findBestAutoPushEnemy(): {
    actor: Actor;
    dist: number;
    dy: number;
    blocked: boolean;
    boxed: boolean;
  } | null {
    const maxDist = Math.max(15, Math.min(120, this.proBuilderConfig.pushDistance));
    const maxR = this.modeDef.isTraining ? 70 : getActiveMapRadius() - 8;
    const fx = -Math.sin(this.camYaw);
    const fz = -Math.cos(this.camYaw);
    const activeStorm = this.hasActiveStorm();
    const playerStormDist = Math.hypot(this.player.x - this.stormCenterX, this.player.z - this.stormCenterZ);

    const scanWithin = (limitDist: number) => {
      let best: { actor: Actor; score: number; dist: number; dy: number; blocked: boolean; boxed: boolean } | null = null;
      for (const a of this.actors) {
        if (a.isPlayer || !a.alive || a.teamId === 0) continue;
        if (Math.hypot(a.x, a.z) > maxR) continue;
        if (activeStorm) {
          const dStorm = Math.hypot(a.x - this.stormCenterX, a.z - this.stormCenterZ);
          if (dStorm > this.stormRadius - 1 && playerStormDist > this.stormRadius * 0.65) continue;
          if (dStorm > this.stormRadius + 8) continue;
        }
        const dx = a.x - this.player.x;
        const dz = a.z - this.player.z;
        const dist = Math.hypot(dx, dz);
        if (dist > limitDist || dist < 0.8) continue;
        const dot = (dx * fx + dz * fz) / dist;
        const inFovBonus = dot > 0.25 ? 0.72 : dot > -0.15 ? 0.92 : 1.15;
        const hpFactor = 0.82 + 0.18 * ((a.hp + a.shield) / Math.max(1, a.maxHp + a.maxShield));
        const stormSafeBonus = activeStorm
          ? Math.hypot(a.x - this.stormCenterX, a.z - this.stormCenterZ) <= this.stormRadius * 0.82
            ? 0.86
            : 1.25
          : 1;
        const attackerPriority =
          this.autoPushHitRecentTimer > 0 && this.autoPushLastAttackerId === a.id ? 0.45 : 1;
        const godLowHpBonus =
          this.proBuilderConfig.godAutoMode && a.hp + a.shield < 80 ? 0.72 : 1;
        const score = dist * inFovBonus * hpFactor * stormSafeBonus * attackerPriority * godLowHpBonus;
        if (!best || score < best.score) {
          best = {
            actor: a,
            score,
            dist,
            dy: this.player.y - a.y,
            blocked: this.hasObstacleBetween(this.player.x, this.player.z, a.x, a.z, this.player.y),
            boxed: this.isEnemyBoxed(a),
          };
        }
      }
      return best;
    };

    let best = scanWithin(this.proBuilderConfig.godAutoMode ? Math.max(maxDist, 120) : maxDist);
    // In Full Match AI or God Auto Mode during active BR/Arena matches, expand search cleanly to safe-zone targets instead of idling
    if (
      !best &&
      (this.proBuilderConfig.autoFullMatch || this.proBuilderConfig.godAutoMode) &&
      !this.modeDef.isTraining &&
      !this.modeDef.isCreative
    ) {
      best = scanWithin(Math.max(maxDist, this.mapRadius * 1.5));
    }
    return best ? { actor: best.actor, dist: best.dist, dy: best.dy, blocked: best.blocked, boxed: best.boxed } : null;
  }

  private computeSafeSteeringAngle(destX: number, destZ: number): {
    angle: number;
    detouring: boolean;
    needJump: boolean;
  } {
    const dx = destX - this.player.x;
    const dz = destZ - this.player.z;
    const directAngle = Math.atan2(-dx, -dz); // matches camYaw convention: forward = (-sin(yaw), -cos(yaw))
    if (!this.proBuilderConfig.smartPathfinding) {
      return { angle: directAngle, detouring: false, needJump: false };
    }

    const candidates = [0, 0.42, -0.42, 0.85, -0.85, 1.28, -1.28, 1.72, -1.72];
    let bestAngle = directAngle;
    let bestCost = Infinity;
    const activeStorm = this.hasActiveStorm();
    const curStormDist = Math.hypot(this.player.x - this.stormCenterX, this.player.z - this.stormCenterZ);

    for (const offset of candidates) {
      const ang = directAngle + offset;
      const dirX = -Math.sin(ang);
      const dirZ = -Math.cos(ang);
      const p1x = this.player.x + dirX * 3.1;
      const p1z = this.player.z + dirZ * 3.1;
      const p2x = this.player.x + dirX * 6.4;
      const p2z = this.player.z + dirZ * 6.4;

      let cost = Math.abs(offset) * 1.3;
      if (!this.isPositionSafeForPush(p1x, p1z, this.player.y)) cost += 110;
      if (!this.isPositionSafeForPush(p2x, p2z, this.player.y)) cost += 48;
      if (this.pointBlockedByObstacle(p1x, p1z, this.player.y, 0.85)) cost += 52;
      if (this.pointBlockedByObstacle(p2x, p2z, this.player.y, 0.85)) cost += 26;

      if (activeStorm) {
        const s1 = Math.hypot(p1x - this.stormCenterX, p1z - this.stormCenterZ);
        const s2 = Math.hypot(p2x - this.stormCenterX, p2z - this.stormCenterZ);
        const edgeBuffer = Math.max(8, this.stormRadius - 6);
        if (s1 > edgeBuffer && s1 >= curStormDist) cost += 190;
        if (s2 > edgeBuffer && s2 >= curStormDist) cost += 110;
      }

      const gAhead = this.modeDef.isTraining ? 0 : groundHeightAt(p1x, p1z);
      if (gAhead > this.player.y + 0.55 && gAhead <= this.player.y + 2.4) {
        cost += 2;
      }

      if (cost < bestCost) {
        bestCost = cost;
        bestAngle = ang;
      }
    }

    const detouring = Math.abs(bestAngle - directAngle) > 0.25;
    const fx = -Math.sin(bestAngle);
    const fz = -Math.cos(bestAngle);
    const aheadX = this.player.x + fx * 2.2;
    const aheadZ = this.player.z + fz * 2.2;
    const aheadGround = this.modeDef.isTraining ? 0 : groundHeightAt(aheadX, aheadZ);
    const needJump =
      aheadGround > this.player.y + 0.4 ||
      this.pointBlockedByObstacle(aheadX, aheadZ, this.player.y, 0.65) ||
      this.autoPushStuckTimer > 0.34;

    return { angle: bestAngle, detouring, needJump };
  }

  private computeSafePushHeading(target: Actor): { angle: number; detouring: boolean; needJump: boolean } {
    let destX = target.x;
    let destZ = target.z;
    // Keep Auto-Play on the safe-zone side of fights when near storm edge
    if (this.hasActiveStorm()) {
      const targetStormDist = Math.hypot(target.x - this.stormCenterX, target.z - this.stormCenterZ);
      if (targetStormDist > this.stormRadius * 0.72) {
        destX = THREE.MathUtils.lerp(target.x, this.stormCenterX, 0.34);
        destZ = THREE.MathUtils.lerp(target.z, this.stormCenterZ, 0.34);
      }
    }
    return this.computeSafeSteeringAngle(destX, destZ);
  }

  private ensureBestCombatWeapon(targetDist = 20): boolean {
    if (this.buildMode || this.editMode) {
      this.buildMode = false;
      this.editMode = false;
      this.ghostGroup.visible = false;
    }
    let bestSlot = -1;
    let bestScore = -1;
    for (let i = 0; i < this.inventory.length; i++) {
      const it = this.inventory[i];
      if (!it) continue;
      const def = WEAPON_MAP[it.weaponId];
      if (!def || def.category === 'melee' || def.category === 'heal' || def.category === 'shield' || def.category === 'mobility') continue;
      const hasAmmo = it.ammoInMag > 0 || it.reserveAmmo > 0;
      if (!hasAmmo) continue;

      let rangeMult = 1;
      if (targetDist <= 13) {
        rangeMult = def.category === 'shotgun' ? 1.65 : def.category === 'smg' ? 1.48 : def.category === 'ar' ? 1.15 : 0.7;
      } else if (targetDist <= 28) {
        rangeMult = def.category === 'ar' ? 1.55 : def.category === 'smg' ? 1.4 : def.category === 'shotgun' ? 0.92 : 1.05;
      } else {
        rangeMult = def.category === 'sniper' || def.category === 'crossbow' ? 1.72 : def.category === 'ar' ? 1.55 : 0.65;
      }
      const magReadyMult = it.ammoInMag > 0 ? 1.65 : 0.45;
      const dpsWeight = def.damage * Math.min(4.2, Math.max(1, def.fireRate * 0.42));
      const score = (dpsWeight + (def.isAuto ? 14 : 0)) * rangeMult * magReadyMult;
      if (score > bestScore) {
        bestScore = score;
        bestSlot = i;
      }
    }
    if (bestSlot === -1) return false;
    if (this.activeSlot !== bestSlot) {
      this.selectSlot(bestSlot);
    }
    const cur = this.inventory[this.activeSlot];
    if (cur && cur.ammoInMag <= 0 && !this.isReloading) {
      this.startReload();
    }
    return Boolean(cur && cur.ammoInMag > 0 && !this.isReloading);
  }

  private tryAutoHeal(): boolean {
    if (this.player.fireCooldown > 0) return false;
    const needHp = this.player.hp < Math.round(this.player.maxHp * 0.62);
    const needShield = this.player.maxShield > 0 && this.player.shield < Math.round(this.player.maxShield * 0.58);
    if (!needHp && !needShield) return false;
    for (let i = 0; i < this.inventory.length; i++) {
      const it = this.inventory[i];
      if (!it || it.ammoInMag <= 0) continue;
      const def = WEAPON_MAP[it.weaponId];
      if ((needHp && def?.category === 'heal') || (needShield && def?.category === 'shield')) {
        // Build a full sealed 360° protective box before healing when autoBoxHeal or autoBox is active!
        if (this.isProBuilderBuildAllowed() && this.hasAnyBuildMaterial() && this.autoPushBuildCooldown <= 0) {
          if (this.proBuilderConfig.autoBoxHeal || this.proBuilderConfig.autoBox || this.proBuilderConfig.godAutoMode) {
            this.triggerProSmartDefense(); // no attacker -> full 4-wall + floor + roof box + repair!
          } else {
            this.triggerProSmartDefense();
          }
          this.autoPushBuildCooldown = this.proBuilderConfig.godAutoMode ? 0.35 : 0.9;
        }
        this.selectSlot(i);
        this.tryPlayerAction();
        return true;
      }
    }
    return false;
  }

  private aimCameraAndCursorAtWorld(wx: number, wy: number, wz: number, dt: number, speed = 22): boolean {
    const eyeY = this.player.y + (this.playerProne ? 0.45 : this.playerCrouch ? 1.15 : 1.55);
    const dx = wx - this.player.x;
    const dy = wy - eyeY;
    const dz = wz - this.player.z;
    const horiz = Math.max(0.01, Math.hypot(dx, dz));
    const targetYaw = Math.atan2(-dx, -dz);
    const targetPitch = THREE.MathUtils.clamp(-Math.atan2(dy, horiz), -0.44, 1.04);

    if (this.proBuilderConfig.godAutoMode) {
      let dyaw = targetYaw - this.camYaw;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      this.camYaw += dyaw * Math.min(1, dt * Math.max(18, speed));
      this.camPitch = THREE.MathUtils.damp(this.camPitch, targetPitch, Math.max(16, speed), dt);
    } else {
      let dyaw = targetYaw - this.camYaw;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      this.camYaw += dyaw * Math.min(1, dt * speed * 0.65);
      this.camPitch = THREE.MathUtils.damp(this.camPitch, targetPitch, speed * 0.6, dt);
    }

    const proj = this.projectWorldToScreen(wx, wy, wz);
    if (proj.visible) {
      const cursorRate = this.proBuilderConfig.godAutoMode ? 45 : 22;
      this.cursorX = THREE.MathUtils.damp(this.cursorX, proj.x, cursorRate, dt);
      this.cursorY = THREE.MathUtils.damp(this.cursorY, proj.y, cursorRate, dt);
      return true;
    }
    return false;
  }

  private findBlockingBuildBetween(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    feetY: number,
  ): { idx: number; build: PlacedBuild; isOwn: boolean } | null {
    const dist = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(2, Math.min(18, Math.ceil(dist / 2.0)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = ax + (bx - ax) * t;
      const sz = az + (bz - az) * t;
      for (let bi = 0; bi < this.builds.length; bi++) {
        const b = this.builds[bi];
        if (b.type !== 'wall' || b.edit === 'door' || b.edit === 'arch' || b.edit === 'window') continue;
        if (Math.abs(b.y - feetY) > 2.9) continue;
        if (Math.hypot(sx - b.x, sz - b.z) < 1.5) {
          return { idx: bi, build: b, isOwn: b.teamId === 0 };
        }
      }
    }
    return null;
  }

  private findBestAutoLootTarget(): {
    kind: 'revive' | 'airdrop' | 'chest';
    x: number;
    y: number;
    z: number;
    dist: number;
    label: string;
  } | null {
    let best: { kind: 'revive' | 'airdrop' | 'chest'; x: number; y: number; z: number; dist: number; label: string; score: number } | null = null;
    const activeStorm = this.hasActiveStorm();

    // 1) Downed teammates (highest priority!)
    for (const a of this.actors) {
      if (a.isPlayer || a.teamId !== 0 || !a.downed || !a.alive) continue;
      const d = Math.hypot(a.x - this.player.x, a.z - this.player.z);
      if (d <= 28) {
        const score = d * 0.45;
        if (!best || score < best.score) {
          best = { kind: 'revive', x: a.x, y: a.y, z: a.z, dist: d, label: 'REVIVE MATE', score };
        }
      }
    }

    // 2) Landed Mythic Supply Drops
    for (const ad of this.airdrops) {
      if (ad.opened || !ad.landed) continue;
      if (activeStorm && Math.hypot(ad.x - this.stormCenterX, ad.z - this.stormCenterZ) > this.stormRadius - 4) continue;
      const d = Math.hypot(ad.x - this.player.x, ad.z - this.player.z);
      if (d <= 52) {
        const score = d * 0.6;
        if (!best || score < best.score) {
          best = { kind: 'airdrop', x: ad.x, y: ad.y, z: ad.z, dist: d, label: 'MYTHIC DROP', score };
        }
      }
    }

    // 3) Unopened Chests (Mythic chests prioritized!)
    const needsLoot = this.player.shield < this.player.maxShield * 0.8 || this.mats.wood < 180 || this.inventory.filter(Boolean).length < 4;
    const chestMaxDist = needsLoot ? 36 : 22;
    for (const ch of this.chests) {
      if (ch.opened) continue;
      if (activeStorm && Math.hypot(ch.x - this.stormCenterX, ch.z - this.stormCenterZ) > this.stormRadius - 3) continue;
      const d = Math.hypot(ch.x - this.player.x, ch.z - this.player.z);
      if (d <= chestMaxDist) {
        const score = d * (ch.isMythic ? 0.65 : 1.0);
        if (!best || score < best.score) {
          best = { kind: 'chest', x: ch.x, y: ch.y, z: ch.z, dist: d, label: ch.isMythic ? 'MYTHIC CHEST' : 'CHEST', score };
        }
      }
    }

    return best ? { kind: best.kind, x: best.x, y: best.y, z: best.z, dist: best.dist, label: best.label } : null;
  }

  private runContinuousAutoBuild(dt: number) {
    if (
      !this.proBuilderConfig.enabled ||
      !this.isProBuilderBuildAllowed() ||
      this.phase !== 'active' ||
      !this.player.alive ||
      this.activeVehicle ||
      !this.hasAnyBuildMaterial()
    ) {
      return;
    }

    const god = Boolean(this.proBuilderConfig.godAutoMode);
    this.autoBuildAssistAccum -= dt;
    this.autoRepairAccum -= dt;

    // 1) Fall-damage safety catch floor beneath player when falling fast high above ground!
    if ((this.proBuilderConfig.autoBuild || god) && this.player.vy < -8.2 && this.autoBuildAssistAccum <= 0) {
      const gY = this.modeDef.isTraining ? 0 : Math.max(WATER_LEVEL + 0.2, groundHeightAt(this.player.x, this.player.z));
      if (this.player.y - gY > 4.2) {
        const bx = Math.round(this.player.x / 4) * 4;
        const bz = Math.round(this.player.z / 4) * 4;
        const by = Math.max(gY, Math.floor((this.player.y - 0.6) / 3.4) * 3.4);
        if (this.placeProPiece('floor', bx, by, bz, 0, 'solid')) {
          this.autoBuildAssistAccum = god ? 0.08 : 0.22;
          return;
        }
      }
    }

    // 2) Auto-bridge over deep water when moving horizontally across water
    if ((this.proBuilderConfig.autoBuild || god) && this.autoBuildAssistAccum <= 0 && !this.modeDef.isTraining) {
      const fx = -Math.sin(this.camYaw);
      const fz = -Math.cos(this.camYaw);
      const speedH = Math.hypot(this.player.vx, this.player.vz);
      if (speedH > 2.2) {
        const ax = this.player.x + fx * 3.2;
        const az = this.player.z + fz * 3.2;
        if (groundHeightAt(ax, az) < WATER_LEVEL - 0.45 && this.player.y <= WATER_LEVEL + 1.4) {
          const bx = Math.round(ax / 4) * 4;
          const bz = Math.round(az / 4) * 4;
          if (this.placeProPiece('floor', bx, WATER_LEVEL + 0.35, bz, 0, 'solid')) {
            this.autoBuildAssistAccum = god ? 0.06 : 0.16;
          }
        }
      }
    }

    // 3) Reactive Overhead Cone + Threat Wall when enemy is directly above or rushing close
    if (this.proBuilderConfig.autoBuild && this.autoBuildAssistAccum <= 0 && this.proBuildQueue.length === 0) {
      let nearestThreat: Actor | null = null;
      let nearestDist = 26;
      for (const a of this.actors) {
        if (a.isPlayer || !a.alive || a.teamId === 0) continue;
        const d = Math.hypot(a.x - this.player.x, a.z - this.player.z);
        if (d < nearestDist) {
          nearestDist = d;
          nearestThreat = a;
        }
      }
      if (nearestThreat) {
        const b = this.getBuildBasis();
        // Enemy directly above us -> instant protective overhead roof/cone!
        if (nearestThreat.y - this.player.y > 3.0 && nearestDist < 16) {
          if (this.placeProPiece('roof', b.baseX, b.baseY + 3.4, b.baseZ, b.yaw, 'solid')) {
            this.autoBuildAssistAccum = god ? 0.1 : 0.32;
          }
        } else if (this.autoPushHitRecentTimer > 0 && nearestDist < 24) {
          const ang = Math.atan2(-(nearestThreat.x - this.player.x), -(nearestThreat.z - this.player.z));
          const sy = Math.round(ang / (Math.PI / 2)) * (Math.PI / 2);
          const wx = b.baseX + Math.round(-Math.sin(sy)) * 2;
          const wz = b.baseZ + Math.round(-Math.cos(sy)) * 2;
          if (this.placeProPiece('wall', wx, b.baseY, wz, sy, 'solid')) {
            this.autoBuildAssistAccum = god ? 0.09 : 0.28;
          }
        }
      }
    }

    // 4) Auto-repair damaged friendly builds nearby during fights
    if ((this.proBuilderConfig.autoBuild || this.proBuilderConfig.smartDefense || god) && this.autoRepairAccum <= 0) {
      const hasDamaged = this.builds.some(
        (b) => b.teamId === 0 && b.hp < b.maxHp * 0.72 && Math.hypot(b.x - this.player.x, b.z - this.player.z) < 7.5,
      );
      if (hasDamaged) {
        this.repairNearestBuild();
        this.autoRepairAccum = god ? 0.45 : 1.1;
      }
    }
  }

  private unstuckAndVaultForward() {
    // Open nearest wall ahead as an arch/door so player never gets trapped in own builds
    if (this.builds.length > 0 && this.isProBuilderBuildAllowed()) {
      this.editNearestWithShape('arch');
    }
    // Smooth upward vault/step-up impulse to climb cleanly onto ramps/floors without locking
    const fx = -Math.sin(this.camYaw);
    const fz = -Math.cos(this.camYaw);
    const aheadX = this.player.x + fx * 1.4;
    const aheadZ = this.player.z + fz * 1.4;
    const aheadSupport = this.modeDef.isTraining ? 0 : this.getSupportHeightAt(aheadX, aheadZ, this.player.y + 3.2);
    if (aheadSupport > this.player.y + 0.4 && aheadSupport <= this.player.y + 4.0) {
      this.player.y = aheadSupport + 0.12;
      this.player.vy = 4.5;
      this.player.grounded = false;
    } else if (this.player.grounded) {
      this.player.vy = 11.8;
      this.player.grounded = false;
    }
    this.autoPushStuckTimer = 0;
  }

  private executeProRotateTunnel(threatX?: number, threatZ?: number): boolean {
    if (!this.isProBuilderBuildAllowed() || !this.hasAnyBuildMaterial()) return false;
    const b = this.getBuildBasis();
    const mat: BuildMaterial =
      !this.hasInfiniteBuildMats() && this.mats.stone >= 20
        ? 'stone'
        : this.chooseSmartMaterial();
    let placed = 0;
    // Floor under foot + overhead cone/roof so player is shielded from above while sprinting cleanly forward
    if (this.placeProPiece('floor', b.baseX, b.baseY, b.baseZ, b.yaw, 'solid', mat)) placed++;
    if (this.placeProPiece('roof', b.baseX, b.baseY + 3.4, b.baseZ, b.yaw, 'solid', mat)) placed++;
    // Determine which flank faces the threat (or storm outside edge) and shield that side without blocking forward lane
    const refX = threatX ?? this.stormCenterX;
    const refZ = threatZ ?? this.stormCenterZ;
    const toRefX = refX - this.player.x;
    const toRefZ = refZ - this.player.z;
    const sideDot = toRefX * b.rx + toRefZ * b.rz;
    const sideSign = threatX !== undefined ? (sideDot >= 0 ? 1 : -1) : sideDot >= 0 ? -1 : 1;
    if (
      this.placeProPiece(
        'wall',
        b.baseX + b.rx * 2 * sideSign,
        b.baseY,
        b.baseZ + b.rz * 2 * sideSign,
        sideSign > 0 ? b.yaw - Math.PI / 2 : b.yaw + Math.PI / 2,
        'solid',
        mat,
      )
    ) {
      placed++;
    }
    return placed > 0;
  }

  private executeSmartPieceControl(target: Actor): boolean {
    if (!this.isProBuilderBuildAllowed() || !this.hasAnyBuildMaterial()) return false;
    const ex = Math.round(target.x / 4) * 4;
    const ez = Math.round(target.z / 4) * 4;
    const groundY = this.modeDef.isTraining ? 0 : Math.max(WATER_LEVEL + 0.5, groundHeightAt(ex, ez));
    const ey = Math.max(groundY, Math.round(target.y / 3.4) * 3.4);
    const angle = Math.atan2(-(target.x - this.player.x), -(target.z - this.player.z));
    const snapYaw = Math.round(angle / (Math.PI / 2)) * (Math.PI / 2);
    const fx = Math.round(-Math.sin(snapYaw));
    const fz = Math.round(-Math.cos(snapYaw));
    const rx = Math.round(Math.cos(snapYaw));
    const rz = Math.round(-Math.sin(snapYaw));
    const mat =
      this.proBuilderConfig.godAutoMode && !this.hasInfiniteBuildMats() && this.mats.metal >= 20
        ? 'metal'
        : this.chooseSmartMaterial();

    let placed = 0;
    // Full World-Cup Piece Control Box: floor + cone + 3 solid walls + window peek front wall (to blast headshot!) + overhead cap!
    if (this.placeProPiece('floor', ex, ey, ez, snapYaw, 'solid', mat)) placed++;
    if (this.placeProPiece('roof', ex, ey + 3.4, ez, snapYaw, 'solid', mat)) placed++;
    if (this.placeProPiece('wall', ex + fx * 2, ey, ez + fz * 2, snapYaw, 'solid', mat)) placed++;
    if (this.placeProPiece('wall', ex + rx * 2, ey, ez + rz * 2, snapYaw - Math.PI / 2, 'solid', mat)) placed++;
    if (this.placeProPiece('wall', ex - rx * 2, ey, ez - rz * 2, snapYaw + Math.PI / 2, 'solid', mat)) placed++;
    if (this.placeProPiece('wall', ex - fx * 2, ey, ez - fz * 2, snapYaw, 'window', mat)) placed++;
    // In God Auto Mode also slap a ramp cone/floor above enemy to block any upward escape + queue auto-reset!
    if (this.proBuilderConfig.godAutoMode) {
      if (this.placeProPiece('floor', ex, ey + 3.4, ez, snapYaw, 'solid', mat)) placed++;
      if (this.proBuilderConfig.autoReset) {
        this.autoPushPeekResetTimer = 0.72;
      }
    }
    return placed > 0;
  }

  private runAutoPushStep(dt: number) {
    this.autoPushHitRecentTimer = Math.max(0, this.autoPushHitRecentTimer - dt);
    this.autoPushBuildCooldown = Math.max(0, this.autoPushBuildCooldown - dt);
    this.autoPushJumpCooldown = Math.max(0, this.autoPushJumpCooldown - dt);
    this.autoPushStrafeTimer = Math.max(0, this.autoPushStrafeTimer - dt);
    if (this.autoPushPeekResetTimer > 0) {
      this.autoPushPeekResetTimer -= dt;
      if (this.autoPushPeekResetTimer <= 0 && this.proBuilderConfig.autoReset && this.isProBuilderBuildAllowed()) {
        this.resetNearestEdit();
      }
    }
    if (this.autoPushCrouchTimer > 0) {
      this.autoPushCrouchTimer -= dt;
      if (this.autoPushCrouchTimer <= 0) {
        this.playerCrouch = false;
      }
    }

    const devAutoPlay = Boolean(this.isDevAllowedInCurrentMode() && this.devConfig.autoPlayEnabled);
    const proAutoPlay = Boolean(this.proBuilderConfig.autoPushEnabled && !this.autoPushForceCancel);
    if ((!devAutoPlay && !proAutoPlay) || !this.player.alive || this.activeVehicle) {
      this.autoPushMoveInput = { fwd: 0, right: 0, sprint: false, jump: false };
      if (this.autoPushTelemetry.active) {
        this.autoPushTelemetry = { ...DEFAULT_AUTO_PUSH_TELEMETRY };
        this.onAutoPushTelemetry?.(this.autoPushTelemetry);
      }
      return;
    }

    const god = Boolean(devAutoPlay || this.proBuilderConfig.godAutoMode);
    const fullAi = Boolean(devAutoPlay || this.proBuilderConfig.autoFullMatch || god);

    // 1) Auto Bus Drop cleanly into safe combat area
    if (this.phase === 'bus') {
      if (fullAi && this.busProgress >= (god ? 0.18 : 0.25)) {
        this.dropFromBus();
      }
      this.autoPushTelemetry = {
        ...DEFAULT_AUTO_PUSH_TELEMETRY,
        active: true,
        status: 'safe_approach',
        targetName: god ? 'GOD DROP' : 'DROP ZONE',
      };
      return;
    }

    // 2) Auto Glide into safe zone center
    if (this.phase === 'gliding') {
      if (fullAi) {
        const dx = this.stormCenterX - this.player.x;
        const dz = this.stormCenterZ - this.player.z;
        const desiredYaw = Math.atan2(-dx, -dz);
        let dYaw = desiredYaw - this.camYaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        this.camYaw += dYaw * Math.min(1, dt * (god ? 9.5 : 4.5));
        this.autoPushMoveInput = { fwd: 1, right: 0, sprint: true, jump: false };
      }
      this.autoPushTelemetry = {
        ...DEFAULT_AUTO_PUSH_TELEMETRY,
        active: true,
        status: 'zone_rotate',
        targetName: 'GLIDING TO ZONE',
        distance: Math.round(Math.hypot(this.stormCenterX - this.player.x, this.stormCenterZ - this.player.z)),
      };
      return;
    }

    if (this.phase !== 'active') {
      this.autoPushMoveInput = { fwd: 0, right: 0, sprint: false, jump: false };
      return;
    }

    const activeStorm = this.hasActiveStorm();
    const distStorm = activeStorm ? Math.hypot(this.player.x - this.stormCenterX, this.player.z - this.stormCenterZ) : 0;
    const safeLimit = this.getEffectiveSafeZoneLimit();
    const outsideStormNow = activeStorm && distStorm >= this.stormRadius - 2.5;
    const needsZoneRotate = activeStorm && (outsideStormNow || distStorm > safeLimit);

    // 3) Smart Box-and-Heal (builds sealed 360° box first when hurt!)
    if (fullAi && !outsideStormNow && this.tryAutoHeal()) {
      this.autoPushMoveInput = { fwd: 0, right: 0, sprint: false, jump: false };
      this.autoPushTelemetry = {
        ...DEFAULT_AUTO_PUSH_TELEMETRY,
        active: true,
        status: 'healing',
        targetName: 'BOX & HEAL',
      };
      return;
    }

    const found = this.findBestAutoPushEnemy();
    const closeSafeEnemy =
      found &&
      found.dist <= (god ? 22 : 16) &&
      (!activeStorm || Math.hypot(found.actor.x - this.stormCenterX, found.actor.z - this.stormCenterZ) <= this.stormRadius - 2);

    // 3.5) Auto-Revive Teammates, Open Mythic Airdrops & Chests when enabled and safe
    if (this.proBuilderConfig.autoLoot && !outsideStormNow) {
      const lootTarget = this.findBestAutoLootTarget();
      if (lootTarget) {
        if (lootTarget.dist <= 5.0) {
          this.tryInteract();
        } else if (!found || found.dist > (lootTarget.kind === 'revive' ? 14 : 24)) {
          const lh = this.computeSafeSteeringAngle(lootTarget.x, lootTarget.z);
          let dYaw = lh.angle - this.camYaw;
          while (dYaw > Math.PI) dYaw -= Math.PI * 2;
          while (dYaw < -Math.PI) dYaw += Math.PI * 2;
          this.camYaw += dYaw * Math.min(1, dt * (god ? 12 : 7));
          this.autoPushMoveInput = {
            fwd: 1,
            right: 0,
            sprint: true,
            jump: Boolean(this.proBuilderConfig.autoJump && lh.needJump && this.autoPushJumpCooldown <= 0),
          };
          if (this.autoPushMoveInput.jump && this.player.grounded) {
            this.player.vy = 12.6;
            this.player.grounded = false;
            this.autoPushJumpCooldown = 0.52;
          }
          this.autoPushTelemetry = {
            ...DEFAULT_AUTO_PUSH_TELEMETRY,
            active: true,
            status: 'looting',
            targetName: lootTarget.label,
            distance: Math.round(lootTarget.dist * 10) / 10,
          };
          return;
        }
      }
    }

    // 4) Super-Intelligent Zone Avoidance & Pro Rotating Tarp/Tunnel
    if (needsZoneRotate && !closeSafeEnemy) {
      const zoneHeading = this.computeSafeSteeringAngle(this.stormCenterX, this.stormCenterZ);
      let dYaw = zoneHeading.angle - this.camYaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      this.camYaw += dYaw * Math.min(1, dt * (god ? 12 : 6.8));

      const moved = Math.hypot(this.player.x - this.autoPushLastPlayerX, this.player.z - this.autoPushLastPlayerZ);
      if (moved < 0.1) this.autoPushStuckTimer += dt;
      else this.autoPushStuckTimer = 0;
      this.autoPushLastPlayerX = this.player.x;
      this.autoPushLastPlayerZ = this.player.z;

      if (this.autoPushStuckTimer > (god ? 0.2 : 0.34)) {
        this.unstuckAndVaultForward();
      }

      const shouldJump = Boolean(this.proBuilderConfig.autoJump && zoneHeading.needJump && this.autoPushJumpCooldown <= 0);
      this.autoPushMoveInput = {
        fwd: 1,
        right: zoneHeading.detouring && this.autoPushStuckTimer > 0.18 ? (Math.sin(this.elapsed * 3.0) > 0 ? 0.72 : -0.72) : 0,
        sprint: true,
        jump: shouldJump,
      };
      if (shouldJump && this.player.grounded) {
        this.player.vy = 12.8;
        this.player.grounded = false;
        this.autoPushJumpCooldown = god ? 0.45 : 0.62;
        this.autoPushStuckTimer = 0;
      }

      let didTunnel = false;
      const underThreat =
        this.autoPushHitRecentTimer > 0 ||
        outsideStormNow ||
        Boolean(found && found.dist <= (god ? 48 : 36));
      if (
        underThreat &&
        this.isProBuilderBuildAllowed() &&
        this.hasAnyBuildMaterial() &&
        this.autoPushBuildCooldown <= 0 &&
        this.proBuildQueue.length === 0
      ) {
        didTunnel = this.executeProRotateTunnel(found?.actor.x, found?.actor.z);
        this.autoPushBuildCooldown = god ? 0.08 : Math.max(0.2, this.getProStepDelay('build') * 2.8);
      }

      // Suppress threats blocking the rotation path while still sprinting inward
      if (fullAi && found && !found.blocked && found.dist <= (god ? 85 : 44)) {
        const leadT = Math.min(0.18, found.dist / 200);
        const headX = found.actor.x + found.actor.vx * leadT;
        const headY = found.actor.y + (this.proBuilderConfig.autoHeadshotAim ? 1.66 : 1.38) + found.actor.vy * leadT;
        const headZ = found.actor.z + found.actor.vz * leadT;
        const proj = this.projectWorldToScreen(headX, headY, headZ);
        if (proj.visible) {
          this.cursorX = THREE.MathUtils.damp(this.cursorX, proj.x, god ? 42 : 18, dt);
          this.cursorY = THREE.MathUtils.damp(this.cursorY, proj.y, god ? 42 : 18, dt);
          if (this.ensureBestCombatWeapon(found.dist) && this.player.fireCooldown <= 0) {
            this.tryPlayerAction();
          }
        }
      }

      this.autoPushTelemetry = {
        ...DEFAULT_AUTO_PUSH_TELEMETRY,
        active: true,
        status: didTunnel || this.proBuilderConfig.autoTunnel ? 'tunneling' : 'zone_rotate',
        targetName: outsideStormNow ? 'ESCAPE STORM!' : 'SAFE ZONE',
        distance: Math.max(0, Math.round(distStorm - safeLimit * 0.7)),
      };
      return;
    }

    if (!found) {
      // In Training mode, flick-headshot alive training targets while building!
      if (fullAi && this.modeDef.isTraining) {
        const tt = this.trainingTargets
          .filter((t) => t.alive)
          .sort(
            (a, b) =>
              Math.hypot(a.mesh.position.x - this.player.x, a.mesh.position.z - this.player.z) -
              Math.hypot(b.mesh.position.x - this.player.x, b.mesh.position.z - this.player.z),
          )[0];
        if (tt) {
          const tDist = Math.hypot(tt.mesh.position.x - this.player.x, tt.mesh.position.z - this.player.z);
          if (this.aimCameraAndCursorAtWorld(tt.mesh.position.x, tt.mesh.position.y + 2.55, tt.mesh.position.z, dt, 24)) {
            if (this.ensureBestCombatWeapon(tDist) && this.player.fireCooldown <= 0) {
              this.tryPlayerAction();
            }
          }
        }
      }

      // In Battle Royale / Arena modes with storm, smoothly patrol the safe inner ring instead of idling or burning mats!
      if (!this.modeDef.isTraining && !this.modeDef.isCreative && activeStorm) {
        const innerTargetR = Math.max(6, Math.min(this.stormRadius * 0.42, this.nextStormRadius * 0.5));
        const patrolAng = this.elapsed * 0.16;
        const goalX = this.stormCenterX + Math.cos(patrolAng) * innerTargetR * 0.35;
        const goalZ = this.stormCenterZ + Math.sin(patrolAng) * innerTargetR * 0.35;
        const distGoal = Math.hypot(goalX - this.player.x, goalZ - this.player.z);
        const heading = this.computeSafeSteeringAngle(goalX, goalZ);
        let dYaw = heading.angle - this.camYaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        this.camYaw += dYaw * Math.min(1, dt * (god ? 10 : 5.2));

        const moved = Math.hypot(this.player.x - this.autoPushLastPlayerX, this.player.z - this.autoPushLastPlayerZ);
        if (distGoal > 6 && moved < 0.08) this.autoPushStuckTimer += dt;
        else this.autoPushStuckTimer = 0;
        this.autoPushLastPlayerX = this.player.x;
        this.autoPushLastPlayerZ = this.player.z;
        if (this.autoPushStuckTimer > (god ? 0.25 : 0.4)) this.unstuckAndVaultForward();

        this.autoPushMoveInput = {
          fwd: distGoal > 5 && this.proBuilderConfig.autoWalk ? 1 : 0,
          right: 0,
          sprint: Boolean(distGoal > 8 && this.proBuilderConfig.autoSprint),
          jump: Boolean(this.proBuilderConfig.autoJump && heading.needJump && this.autoPushJumpCooldown <= 0),
        };
        if (this.autoPushMoveInput.jump && this.player.grounded) {
          this.player.vy = 12.6;
          this.player.grounded = false;
          this.autoPushJumpCooldown = 0.55;
          this.autoPushStuckTimer = 0;
        }
        // Proactive reload while patrolling
        const curItem = this.inventory[this.activeSlot];
        if (curItem && !this.isReloading && curItem.reserveAmmo > 0) {
          const curDef = WEAPON_MAP[curItem.weaponId];
          if (curDef && curItem.ammoInMag < Math.ceil(curDef.magSize * 0.45)) {
            this.startReload();
          }
        }
        this.autoPushTelemetry = {
          ...DEFAULT_AUTO_PUSH_TELEMETRY,
          active: true,
          status: distGoal > 12 ? 'zone_rotate' : 'no_target',
          targetName: distGoal > 12 ? 'HOLD CENTER' : 'SCANNING SAFE',
          distance: Math.round(distGoal),
        };
        return;
      }

      // Pro Freestyle Showcase in Training / Creative — clean ULTRA UP tower climb & DOWN waterfall descend
      const fx = -Math.sin(this.camYaw);
      const fz = -Math.cos(this.camYaw);
      const aheadX = this.player.x + fx * 6;
      const aheadZ = this.player.z + fz * 6;
      const unsafeAhead =
        !this.isPositionSafeForPush(aheadX, aheadZ, this.player.y) ||
        this.pointBlockedByObstacle(this.player.x + fx * 2.8, this.player.z + fz * 2.8, this.player.y, 0.85);
      if (unsafeAhead) {
        if (this.autoPushDesiredYaw === null) {
          this.autoPushDesiredYaw = this.camYaw + Math.PI / 2;
        }
      }
      if (this.autoPushDesiredYaw !== null) {
        let dyaw = this.autoPushDesiredYaw - this.camYaw;
        while (dyaw > Math.PI) dyaw -= Math.PI * 2;
        while (dyaw < -Math.PI) dyaw += Math.PI * 2;
        if (Math.abs(dyaw) < 0.04) {
          this.camYaw = this.autoPushDesiredYaw;
          this.autoPushDesiredYaw = null;
        } else {
          this.camYaw += dyaw * Math.min(1, dt * (god ? 10 : 4.5));
        }
      }

      const groundY = this.modeDef.isTraining ? 0 : Math.max(WATER_LEVEL + 0.5, groundHeightAt(this.player.x, this.player.z));
      if (this.player.y >= groundY + (god ? 24 : 18.5)) {
        this.proBuildDir = 'down';
      } else if (this.player.y <= groundY + 1.8) {
        this.proBuildDir = 'up';
      }

      const moved = Math.hypot(this.player.x - this.autoPushLastPlayerX, this.player.z - this.autoPushLastPlayerZ);
      if (this.proBuilderConfig.autoWalk && moved < 0.08) {
        this.autoPushStuckTimer += dt;
      } else {
        this.autoPushStuckTimer = 0;
      }
      this.autoPushLastPlayerX = this.player.x;
      this.autoPushLastPlayerZ = this.player.z;

      if (this.autoPushStuckTimer > (god ? 0.22 : 0.45)) {
        this.unstuckAndVaultForward();
      }

      this.autoPushMoveInput = {
        fwd: this.proBuilderConfig.autoWalk && !unsafeAhead ? 1 : 0,
        right: 0,
        sprint: Boolean(this.proBuilderConfig.autoWalk && this.proBuilderConfig.autoSprint),
        jump: false,
      };

      const canBuildFreestyle =
        this.isProBuilderBuildAllowed() &&
        this.proBuilderConfig.enabled &&
        this.hasAnyBuildMaterial();
      if (
        canBuildFreestyle &&
        this.autoPushBuildCooldown <= 0 &&
        this.proBuildQueue.length === 0
      ) {
        if (this.proBuildDir === 'up') {
          this.executeProClimbStep(this.autoPushClimbStep > 0 && this.autoPushClimbStep % (god ? 2 : 3) === 0, god);
        } else {
          this.executeProDescendStep();
        }
        this.autoPushClimbStep++;
        const tacticDelay = god ? 0.055 : Math.max(0.18, this.getProStepDelay('build') * 3.2);
        this.autoPushBuildCooldown = tacticDelay;
      } else if (!this.hasAnyBuildMaterial()) {
        this.proBuildDir = 'down';
        if (this.proBuildQueue.length > 0) this.proBuildQueue.length = 0;
      }

      this.autoPushTelemetry = {
        ...DEFAULT_AUTO_PUSH_TELEMETRY,
        active: true,
        status: canBuildFreestyle ? 'showcase' : 'no_target',
        targetName: !this.hasAnyBuildMaterial()
          ? 'NO MATS — GROUND'
          : this.proBuildDir === 'up'
            ? god
              ? 'GOD CRANK ↑'
              : 'PRO UP ↑'
            : god
              ? 'GOD WATERFALL ↓'
              : 'PRO DOWN ↓',
        heightDelta: Math.round((this.player.y - groundY) * 10) / 10,
      };
      return;
    }

    const { actor: target, dist, dy, blocked, boxed } = found;
    const stopDist = Math.max(6, Math.min(24, this.proBuilderConfig.stopDistance));
    const heading = this.computeSafePushHeading(target);
    const highGroundAchieved = dy >= 2.8 && dist <= stopDist * 2.2;

    // Predicted target headshot world point
    const leadT = Math.min(0.22, dist / 185);
    const aimWorldX = target.x + target.vx * leadT;
    const aimWorldY = target.y + (this.proBuilderConfig.autoHeadshotAim ? 1.66 : 1.38) + target.vy * leadT * 0.5;
    const aimWorldZ = target.z + target.vz * leadT;

    // Smooth camera yaw + pitch tracking (full 3D headshot lock in combat range!)
    let desiredCamYaw =
      dist <= stopDist + (god ? 18 : 2) || !blocked
        ? Math.atan2(-(aimWorldX - this.player.x), -(aimWorldZ - this.player.z))
        : heading.angle;
    if (this.autoPushDesiredYaw !== null && blocked) {
      let turnDiff = this.autoPushDesiredYaw - this.camYaw;
      while (turnDiff > Math.PI) turnDiff -= Math.PI * 2;
      while (turnDiff < -Math.PI) turnDiff += Math.PI * 2;
      if (Math.abs(turnDiff) < 0.08) {
        this.autoPushDesiredYaw = null;
      } else {
        desiredCamYaw = this.autoPushDesiredYaw;
      }
    }
    let deltaYaw = desiredCamYaw - this.camYaw;
    while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
    while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
    this.camYaw += deltaYaw * Math.min(1, dt * (god ? 22 : 9.5));

    // Track pitch directly at target head when in engagement range or visible!
    if (dist <= (god ? 95 : 68)) {
      const eyeY = this.player.y + (this.playerProne ? 0.45 : this.playerCrouch ? 1.15 : 1.55);
      const horiz = Math.max(0.01, Math.hypot(aimWorldX - this.player.x, aimWorldZ - this.player.z));
      const targetPitch = THREE.MathUtils.clamp(-Math.atan2(aimWorldY - eyeY, horiz), -0.44, 1.04);
      this.camPitch = THREE.MathUtils.damp(this.camPitch, targetPitch, god ? 20 : 11, dt);
    }

    // Track stuck movement for obstacle-jump & smart vault/edit recovery (never get stuck!)
    const moved = Math.hypot(this.player.x - this.autoPushLastPlayerX, this.player.z - this.autoPushLastPlayerZ);
    if (dist > stopDist + 1 && this.proBuilderConfig.autoWalk && moved < 0.1) {
      this.autoPushStuckTimer += dt;
    } else {
      this.autoPushStuckTimer = 0;
    }
    this.autoPushLastPlayerX = this.player.x;
    this.autoPushLastPlayerZ = this.player.z;

    if (this.autoPushStuckTimer > (god ? 0.2 : 0.35)) {
      this.unstuckAndVaultForward();
    }

    // Check blocking build between us and enemy for Wall Breach / Own-Wall Window Peek!
    const blockingBuild = blocked
      ? this.findBlockingBuildBetween(this.player.x, this.player.z, target.x, target.z, this.player.y)
      : null;

    // Determine tactical AI status with crisp High Ground, Retake, Piece Control & Breach priority
    let status: AutoPushModeStatus = 'safe_approach';
    if (this.autoPushHitRecentTimer > 0 && this.isProBuilderBuildAllowed()) {
      status = 'defending';
    } else if (blockingBuild && dist <= 26 && (this.proBuilderConfig.autoBreach || this.proBuilderConfig.autoEdit || god)) {
      status = 'breaching';
    } else if ((boxed || (dist <= stopDist + 5 && dy >= 0.1)) && dist <= stopDist + 10 && this.isProBuilderBuildAllowed()) {
      status = 'piece_control';
    } else if (this.proBuilderConfig.autoRetakes && dy < -2.2 && dist <= 32 && this.isProBuilderBuildAllowed()) {
      status = 'retaking';
    } else if (
      this.proBuilderConfig.autoHighGround &&
      dist <= stopDist + 18 &&
      dy < 3.6 &&
      this.isProBuilderBuildAllowed()
    ) {
      status = dy < -0.6 || this.autoPushClimbStep >= 2 ? 'high_ground' : 'ramp_rush';
    } else if (heading.detouring || blocked) {
      status = 'detouring';
    } else if (dist <= stopDist) {
      status = 'stopped_range';
    }

    // Dynamic Pro Movement: unpredictable strafing + crouch-spam dodging + shotgun jump-shots!
    if (this.autoPushStrafeTimer <= 0) {
      this.autoPushStrafeDir = Math.random() > 0.5 ? 1 : -1;
      this.autoPushStrafeTimer = god ? 0.32 + Math.random() * 0.36 : 0.55 + Math.random() * 0.45;
    }
    const stepFx = -Math.sin(this.camYaw);
    const stepFz = -Math.cos(this.camYaw);
    const stepSafetyX = this.player.x + stepFx * 2.5;
    const stepSafetyZ = this.player.z + stepFz * 2.5;
    const safeToStepForward =
      !activeStorm ||
      Math.hypot(stepSafetyX - this.stormCenterX, stepSafetyZ - this.stormCenterZ) <= Math.max(8, this.stormRadius - 4);
    const shouldWalk = this.proBuilderConfig.autoWalk && dist > stopDist && safeToStepForward;
    const closeCombatDodge = fullAi && dist <= stopDist + (god ? 12 : 4);
    const autoJumpShot =
      this.proBuilderConfig.autoJump &&
      this.autoPushJumpCooldown <= 0 &&
      (heading.needJump || (god && dist <= 13 && !blocked && this.player.grounded && Math.random() < 0.08));

    this.autoPushMoveInput = {
      fwd: shouldWalk ? 1 : 0,
      right: closeCombatDodge
        ? this.autoPushStrafeDir * (god ? 0.92 : 0.65)
        : heading.detouring && this.autoPushStuckTimer > 0.2
          ? this.autoPushStrafeDir * 0.78
          : 0,
      sprint: Boolean(shouldWalk && this.proBuilderConfig.autoSprint && dist > stopDist + 2.5),
      jump: Boolean(autoJumpShot),
    };
    if (this.autoPushMoveInput.jump && this.player.grounded) {
      this.player.vy = god ? 13.0 : 12.6;
      this.player.grounded = false;
      this.autoPushJumpCooldown = god ? 0.42 : 0.62;
      this.autoPushStuckTimer = 0;
    }
    // God Auto tactical crouch-spam against incoming headshots in mid/close strafe duels
    if (god && closeCombatDodge && !shouldWalk && this.player.grounded && this.autoPushCrouchTimer <= 0 && Math.random() < 0.05) {
      this.playerCrouch = !this.playerCrouch;
      this.autoPushCrouchTimer = 0.28 + Math.random() * 0.2;
    }

    const hasMatsForAutoBuild = this.hasAnyBuildMaterial();
    // Execute ULTRA God-Tier Pro Build Tactics!
    if (
      hasMatsForAutoBuild &&
      this.isProBuilderBuildAllowed() &&
      this.proBuilderConfig.enabled &&
      this.autoPushBuildCooldown <= 0 &&
      this.proBuildQueue.length === 0
    ) {
      const tacticDelay = god ? 0.045 : Math.max(0.14, this.getProStepDelay('build') * 2.4);
      if (status === 'defending') {
        this.triggerProSmartDefense(target);
        this.autoPushBuildCooldown = god ? 0.18 : 0.55;
      } else if (status === 'breaching' && blockingBuild?.isOwn && (this.proBuilderConfig.autoEdit || god)) {
        // Edit a clean window through our own wall -> shoot headshot -> auto-reset!
        this.editNearestWithShape('window');
        if (this.proBuilderConfig.autoReset) this.autoPushPeekResetTimer = god ? 0.55 : 1.1;
        this.autoPushBuildCooldown = god ? 0.14 : 0.35;
      } else if (status === 'piece_control' && this.proBuilderConfig.pieceControl) {
        if (!this.executeSmartPieceControl(target)) {
          this.executeProMove('floor_cone_control', false);
        }
        this.autoPushBuildCooldown = tacticDelay + (god ? 0.06 : 0.18);
      } else if (status === 'retaking' && this.proBuilderConfig.autoRetakes) {
        this.executeProMove(Math.random() > 0.5 ? 'high_ground_retake' : 'thwifo_cone', false);
        this.autoPushBuildCooldown = tacticDelay + (god ? 0.08 : 0.2);
      } else if (this.proBuilderConfig.autoHighGround && dy > 7.4 && dist > stopDist + 1.5) {
        this.executeProDescendStep();
        this.autoPushBuildCooldown = tacticDelay;
      } else if (this.proBuilderConfig.autoHighGround && (status === 'ramp_rush' || status === 'high_ground') && dy < 3.6) {
        const doTurn90 = this.autoPushClimbStep > 0 && this.autoPushClimbStep % 2 === 1 && this.proBuilderConfig.auto90s;
        this.executeProClimbStep(doTurn90, dy < -0.5 || god);
        this.autoPushClimbStep++;
        this.autoPushBuildCooldown = tacticDelay;
      } else if (blocked && dist <= stopDist + 14) {
        this.executeProClimbStep(false, true);
        this.autoPushBuildCooldown = tacticDelay + (god ? 0.03 : 0.1);
      } else if (this.autoPushHitRecentTimer > 0 || (dist > stopDist + 10 && dist < 48 && this.proBuilderConfig.autoTunnel)) {
        this.executeProRotateTunnel(target.x, target.z);
        this.autoPushBuildCooldown = tacticDelay + (god ? 0.04 : 0.12);
      }
    } else if (!hasMatsForAutoBuild && this.proBuildQueue.length > 0) {
      this.proBuildQueue.length = 0;
    }

    // 5) GODLIKE Combat AI: Velocity-predicted 3D Headshot Lock, Auto-Breach Enemy Walls & Continuous Fire!
    if (fullAi && dist <= (god ? 110 : 72)) {
      if (!blocked) {
        const proj = this.projectWorldToScreen(aimWorldX, aimWorldY, aimWorldZ);
        if (proj.visible) {
          this.cursorX = THREE.MathUtils.damp(this.cursorX, proj.x, god ? 55 : 22, dt);
          this.cursorY = THREE.MathUtils.damp(this.cursorY, proj.y, god ? 55 : 22, dt);
          const readyToShoot = this.ensureBestCombatWeapon(dist);
          if (readyToShoot && this.player.fireCooldown <= 0) {
            this.tryPlayerAction();
          }
        }
      } else if (blockingBuild && !blockingBuild.isOwn && (this.proBuilderConfig.autoBreach || god) && dist <= 28) {
        // Spray/break enemy wall blocking our shot!
        const b = blockingBuild.build;
        const bProj = this.projectWorldToScreen(b.x, b.y + 1.6, b.z);
        if (bProj.visible) {
          this.cursorX = THREE.MathUtils.damp(this.cursorX, bProj.x, 38, dt);
          this.cursorY = THREE.MathUtils.damp(this.cursorY, bProj.y, 38, dt);
          if (dist <= 5.2) {
            // Instant pickaxe smash at point blank!
            const axeIdx = this.inventory.findIndex((it) => it && WEAPON_MAP[it.weaponId]?.category === 'melee');
            if (axeIdx >= 0) this.selectSlot(axeIdx);
            if (this.player.fireCooldown <= 0) this.tryPlayerAction();
          } else if (this.ensureBestCombatWeapon(dist) && this.player.fireCooldown <= 0) {
            this.tryPlayerAction();
          }
        }
      } else {
        // Proactive reload when blocked/repositioning & mag is low
        const curItem = this.inventory[this.activeSlot];
        if (curItem && !this.isReloading && curItem.reserveAmmo > 0) {
          const curDef = WEAPON_MAP[curItem.weaponId];
          if (curDef && curItem.ammoInMag < Math.ceil(curDef.magSize * 0.35)) {
            this.startReload();
          }
        }
      }
    }

    this.autoPushTelemetry = {
      active: true,
      status,
      targetName: target.name,
      distance: Math.round(dist * 10) / 10,
      heightDelta: Math.round(dy * 10) / 10,
      enemyBoxed: boxed,
      pathBlocked: blocked,
      highGroundAchieved,
    };
  }

  public isProBuilderBuildAllowed(): boolean {
    return Boolean(this.modeDef.buildEnabled && this.proBuilderPolicy.globalEnabled);
  }

  public isProBuilderComboAllowed(): boolean {
    return Boolean(this.proBuilderPolicy.globalEnabled);
  }

  private isPublicCompetitiveMode(): boolean {
    return ['classic', 'solo', 'duo', 'trio', 'squad', 'ranked', 'tdm'].includes(this.modeDef.id);
  }

  private getProStepDelay(kind: 'build' | 'edit' = 'build'): number {
    if (this.proBuilderConfig.godAutoMode) {
      return kind === 'edit' ? 0.006 : 0.008;
    }
    const isPub = this.isPublicCompetitiveMode();
    const maxCap = Math.max(
      1,
      Math.min(5, kind === 'edit' ? this.proBuilderPolicy.maxEditSpeed : this.proBuilderPolicy.maxBuildSpeed),
    );
    const rawSpeed = kind === 'edit' ? this.proBuilderConfig.editSpeed : this.proBuilderConfig.buildSpeed;
    const effSpeed = Math.max(1, Math.min(maxCap, rawSpeed));
    const table = [0.165, 0.125, 0.095, 0.068, 0.042];
    let delay = table[Math.round(effSpeed) - 1] ?? 0.095;
    if (isPub) {
      delay = Math.max(0.085, delay);
    } else if ((this.modeDef.isTraining || this.modeDef.isCreative) && this.proBuilderPolicy.trainingBoost) {
      delay = Math.max(0.025, delay * 0.72);
    }
    return delay;
  }

  private hasInfiniteBuildMats(): boolean {
    return Boolean(
      this.modeDef.isCreative ||
        this.modeDef.isTraining ||
        this.isTournamentMatch ||
        (this.isDevAllowedInCurrentMode() && this.devConfig.infMats),
    );
  }

  private getBuildCost(): number {
    if (this.hasInfiniteBuildMats()) return 0;
    const cls = PLAYER_CLASSES.find((c) => c.id === this.save.equipped.classId) ?? PLAYER_CLASSES[0];
    return Math.max(4, 10 - cls.buildDiscount);
  }

  private pickAffordableMaterial(preferred?: BuildMaterial): BuildMaterial | null {
    if (this.hasInfiniteBuildMats()) {
      return preferred ?? this.selectedBuildMaterial;
    }
    const cost = this.getBuildCost();
    const first = preferred ?? this.selectedBuildMaterial;
    if (this.mats[first] >= cost) return first;
    if (!this.proBuilderConfig.smartBuild) return null;
    if (this.mats.wood >= cost) return 'wood';
    if (this.mats.stone >= cost) return 'stone';
    if (this.mats.metal >= cost) return 'metal';
    return null;
  }

  private hasAnyBuildMaterial(): boolean {
    if (this.hasInfiniteBuildMats()) return true;
    const cost = this.getBuildCost();
    if (!this.proBuilderConfig.smartBuild) {
      return this.mats[this.selectedBuildMaterial] >= cost;
    }
    return this.mats.wood >= cost || this.mats.stone >= cost || this.mats.metal >= cost;
  }

  private chooseSmartMaterial(): BuildMaterial {
    if (this.hasInfiniteBuildMats() || !this.proBuilderConfig.smartBuild) {
      return this.selectedBuildMaterial;
    }
    return this.pickAffordableMaterial(this.selectedBuildMaterial) ?? this.selectedBuildMaterial;
  }

  private getBuildBasis(): {
    baseX: number;
    baseY: number;
    baseZ: number;
    yaw: number;
    fx: number;
    fz: number;
    rx: number;
    rz: number;
  } {
    const baseX = Math.round(this.player.x / 4) * 4;
    const baseZ = Math.round(this.player.z / 4) * 4;
    const groundY = this.modeDef.isTraining ? 0 : Math.max(WATER_LEVEL + 0.5, groundHeightAt(baseX, baseZ));
    const baseY = Math.max(groundY, Math.round(this.player.y / 3.4) * 3.4);
    const cardinalYaw = Math.round(this.camYaw / (Math.PI / 2)) * (Math.PI / 2);
    const fx = Math.round(-Math.sin(cardinalYaw));
    const fz = Math.round(-Math.cos(cardinalYaw));
    const rx = Math.round(Math.cos(cardinalYaw));
    const rz = Math.round(-Math.sin(cardinalYaw));
    return { baseX, baseY, baseZ, yaw: cardinalYaw, fx, fz, rx, rz };
  }

  private placeProPiece(
    type: BuildPieceType,
    x: number,
    y: number,
    z: number,
    rotY: number,
    edit: BuildEditMode = 'solid',
    matOverride?: BuildMaterial,
  ): boolean {
    if (!this.isProBuilderBuildAllowed() && !this.proComboActiveBypass) return false;
    const mat = matOverride ?? this.chooseSmartMaterial();
    const freeCost = this.proComboActiveBypass && !this.modeDef.buildEnabled;
    const ok = this.placeBuildAt(type, mat, edit, x, y, z, rotY, 0, true, undefined, false, freeCost);
    if (ok) {
      this.onProBuilderStats?.({ pieces: 1 });
    }
    return ok;
  }

  public editNearestWithShape(shape: BuildEditMode): boolean {
    if (!this.isProBuilderBuildAllowed() && !this.proComboActiveBypass) return false;
    let best: PlacedBuild | null = null;
    let bestDist = 11;
    for (const b of this.builds) {
      if (b.teamId !== 0 && !this.modeDef.isCreative && !this.modeDef.isTraining) continue;
      const d = Math.hypot(b.x - this.player.x, b.z - this.player.z);
      if (d < bestDist) {
        bestDist = d;
        best = b;
      }
    }
    if (!best) return false;
    best.edit = shape;
    this.selectedEditVariant = shape;
    this.scene.remove(best.mesh);
    const editMat = this.buildMats[best.material].clone();
    if (best.isColored && best.colorHex) {
      editMat.map = null;
      editMat.color.set(best.colorHex);
      editMat.emissive.set(best.colorHex);
      editMat.emissiveIntensity = 0.52;
      editMat.roughness = 0.28;
      editMat.metalness = 0.22;
      editMat.needsUpdate = true;
    }
    best.mesh = this.buildPieceGeometry(best.type, shape, editMat, false);
    best.mesh.position.set(best.x, best.y, best.z);
    best.mesh.rotation.y = best.rotY;
    this.scene.add(best.mesh);
    this.editsMade++;
    this.lastEditedAt = this.elapsed;
    this.autoResetTimer = 2.6;
    yosAudio.playEdit();
    this.spawnBurst(best.x, best.y + 1.8, best.z, shape === 'solid' ? '#38bdf8' : '#22d3ee', 8);
    this.onProBuilderStats?.({ edits: 1 });
    if (squadClient.getState().room) {
      squadClient.sendBuild({
        op: shape === 'solid' ? 'reset' : 'edit',
        id: best.id,
        type: best.type,
        material: best.material,
        edit: shape,
        x: best.x,
        y: best.y,
        z: best.z,
        rotY: best.rotY,
      });
    }
    return true;
  }

  private triggerProSmartDefense(attacker?: Actor): boolean {
    if (!this.isProBuilderBuildAllowed() || !this.hasAnyBuildMaterial()) return false;
    const b = this.getBuildBasis();
    const defendMat: BuildMaterial =
      !this.hasInfiniteBuildMats() && this.mats.metal >= 10
        ? 'metal'
        : this.chooseSmartMaterial();
    let placed = 0;

    if (attacker) {
      const dx = attacker.x - this.player.x;
      const dz = attacker.z - this.player.z;
      const angle = Math.atan2(-dx, -dz);
      const snapYaw = Math.round(angle / (Math.PI / 2)) * (Math.PI / 2);
      const fx = Math.round(-Math.sin(snapYaw));
      const fz = Math.round(-Math.cos(snapYaw));
      const rx = Math.round(Math.cos(snapYaw));
      const rz = Math.round(-Math.sin(snapYaw));
      const wx = b.baseX + fx * 2;
      const wz = b.baseZ + fz * 2;
      if (this.placeProPiece('wall', wx, b.baseY, wz, snapYaw, 'solid', defendMat)) placed++;
      // Protect flanks + overhead cone + back wall instantly when hurt, autoBox, or godAutoMode active!
      if (this.player.hp + this.player.shield < 140 || this.proBuilderConfig.autoBox || this.proBuilderConfig.godAutoMode) {
        if (this.placeProPiece('wall', b.baseX + rx * 2, b.baseY, b.baseZ + rz * 2, snapYaw - Math.PI / 2, 'solid', defendMat)) placed++;
        if (this.placeProPiece('wall', b.baseX - rx * 2, b.baseY, b.baseZ - rz * 2, snapYaw + Math.PI / 2, 'solid', defendMat)) placed++;
        if (this.placeProPiece('floor', b.baseX, b.baseY, b.baseZ, snapYaw, 'solid', defendMat)) placed++;
        if (this.placeProPiece('roof', b.baseX, b.baseY + 3.4, b.baseZ, 0, 'solid', defendMat)) placed++;
        if (this.proBuilderConfig.godAutoMode) {
          if (this.placeProPiece('wall', b.baseX - fx * 2, b.baseY, b.baseZ - fz * 2, snapYaw + Math.PI, 'solid', defendMat)) placed++;
          this.repairNearestBuild();
        }
      }
    } else {
      const walls: Array<[number, number, number]> = [
        [b.baseX + 2, b.baseZ, -Math.PI / 2],
        [b.baseX - 2, b.baseZ, Math.PI / 2],
        [b.baseX, b.baseZ + 2, Math.PI],
        [b.baseX, b.baseZ - 2, 0],
      ];
      for (const [wx, wz, wyaw] of walls) {
        if (this.placeProPiece('wall', wx, b.baseY, wz, wyaw, 'solid', defendMat)) placed++;
      }
      if (this.placeProPiece('floor', b.baseX, b.baseY, b.baseZ, 0, 'solid', defendMat)) placed++;
      if (this.placeProPiece('roof', b.baseX, b.baseY + 3.4, b.baseZ, 0, 'solid', defendMat)) placed++;
      this.repairNearestBuild();
    }
    return placed > 0;
  }

  public triggerSmartDefenseNow(): boolean {
    if (!this.isProBuilderBuildAllowed()) return false;
    const t0 = performance.now();
    const ok = this.triggerProSmartDefense();
    if (ok) {
      this.onProBuilderStats?.({ moves: 1, timeBoxMs: Math.round(performance.now() - t0) });
    }
    return ok;
  }

  public triggerPieceControlNow(): boolean {
    if (!this.isProBuilderBuildAllowed()) return false;
    const b = this.getBuildBasis();
    const cx = b.baseX + b.fx * 4;
    const cz = b.baseZ + b.fz * 4;
    const steps: Array<() => void> = [
      () => this.placeProPiece('floor', cx, b.baseY, cz, b.yaw),
      () => this.placeProPiece('roof', cx, b.baseY, cz, b.yaw),
      () => this.placeProPiece('wall', cx + b.rx * 2, b.baseY, cz + b.rz * 2, b.yaw - Math.PI / 2),
      () => this.placeProPiece('wall', cx - b.rx * 2, b.baseY, cz - b.rz * 2, b.yaw + Math.PI / 2),
      () => this.placeProPiece('wall', cx + b.fx * 2, b.baseY, cz + b.fz * 2, b.yaw),
      () => this.placeProPiece('roof', cx, b.baseY + 3.4, cz, b.yaw),
    ];
    this.enqueueProSteps(steps, 'build');
    this.onProBuilderStats?.({ moves: 1 });
    return true;
  }

  private enqueueProSteps(steps: Array<() => void>, kind: 'build' | 'edit' = 'build') {
    const delay = this.getProStepDelay(kind);
    for (let i = 0; i < steps.length; i++) {
      this.proBuildQueue.push({ delay: i === 0 ? 0.01 : delay, run: steps[i] });
    }
  }

  private executeProClimbStep(turn90 = false, protectedCone = false): boolean {
    // Architectural Pro UP step: strictly requires real materials + buildEnabled!
    if (!this.isProBuilderBuildAllowed() || !this.hasAnyBuildMaterial()) {
      return false;
    }

    const b = this.getBuildBasis();
    const cx = b.baseX;
    const cz = b.baseZ;
    const y = b.baseY;
    const yaw = b.yaw;
    const nextX = cx + b.fx * 4;
    const nextZ = cz + b.fz * 4;
    const nextY = y + 3.4;

    let placedSupport = false;
    const place = (type: BuildPieceType, px: number, py: number, pz: number, pyaw: number, isSupport = false) => {
      const ok = this.placeProPiece(type, px, py, pz, pyaw, 'solid');
      if (ok && isSupport) placedSupport = true;
      return ok;
    };

    // 1) Base floor + connected climbing ramp
    place('floor', cx, y, cz, yaw, true);
    const placedRamp = place('ramp', cx, y, cz, yaw, true);
    // 2) Clean side protection walls (path forward stays 100% open!)
    place('wall', cx + b.rx * 2, y, cz + b.rz * 2, yaw - Math.PI / 2);
    place('wall', cx - b.rx * 2, y, cz - b.rz * 2, yaw + Math.PI / 2);
    if (protectedCone) {
      // Thwifo/Protected roof shield behind/above climb when fighting above
      place('roof', cx, y + 3.4, cz, yaw);
    }
    // 3) Elevated landing floor ahead + corner shield wall for true 90s look
    const placedLandingFloor = place('floor', nextX, nextY, nextZ, yaw, true);
    place('wall', nextX + b.rx * 2, nextY, nextZ + b.rz * 2, yaw - Math.PI / 2);
    if (turn90) {
      place('wall', nextX + b.fx * 2, nextY, nextZ + b.fz * 2, yaw);
    }

    // Only advance & lift player upward when an actual landing floor or ramp with real support exists!
    const existingSupportAhead = this.getSupportHeightAt(nextX, nextZ, nextY + 0.6);
    const hasRealSupport = placedLandingFloor || (placedRamp && placedSupport && existingSupportAhead >= y + 0.8);
    if (!hasRealSupport) {
      return false;
    }

    const clampedSupportY = Math.min(nextY + 0.08, existingSupportAhead + 0.08);
    this.player.x = THREE.MathUtils.lerp(this.player.x, nextX, 0.35);
    this.player.z = THREE.MathUtils.lerp(this.player.z, nextZ, 0.35);
    this.player.y = Math.max(this.player.y, Math.min(clampedSupportY, this.player.y + 2.4));
    this.player.vy = 1.2;
    const groundedNow = this.getSupportHeightAt(this.player.x, this.player.z, this.player.y + 0.35);
    this.player.grounded = Math.abs(this.player.y - groundedNow) <= 0.45;
    if (turn90) {
      this.autoPushDesiredYaw = yaw + Math.PI / 2;
    }
    return true;
  }

  private executeProDescendStep(): boolean {
    // Architectural Pro DOWN Waterfall step: strictly requires real materials!
    if (!this.isProBuilderBuildAllowed() || !this.hasAnyBuildMaterial()) {
      return false;
    }

    const b = this.getBuildBasis();
    const groundY = this.modeDef.isTraining ? 0 : Math.max(WATER_LEVEL + 0.5, groundHeightAt(b.baseX + b.fx * 4, b.baseZ + b.fz * 4));
    const nextY = Math.max(groundY, b.baseY - 3.4);
    const nextX = b.baseX + b.fx * 4;
    const nextZ = b.baseZ + b.fz * 4;
    const yaw = b.yaw;

    // Upper anchor floor -> downward ramp -> catch floor below + side cover
    this.placeProPiece('floor', b.baseX, b.baseY, b.baseZ, yaw, 'solid');
    const placedCatch = this.placeProPiece('floor', nextX, nextY, nextZ, yaw, 'solid');
    this.placeProPiece('ramp', nextX, nextY, nextZ, yaw + Math.PI, 'solid');
    this.placeProPiece('wall', nextX + b.rx * 2, nextY, nextZ + b.rz * 2, yaw - Math.PI / 2, 'solid');

    const existingSupport = this.getSupportHeightAt(nextX, nextZ, nextY + 0.6);
    if (!placedCatch && existingSupport < nextY - 0.5) {
      return false;
    }

    // Smooth controlled drop onto the real catch floor with zero fall damage & zero stuck!
    this.player.x = THREE.MathUtils.damp(this.player.x, nextX, 1, 0.45);
    this.player.z = THREE.MathUtils.damp(this.player.z, nextZ, 1, 0.45);
    this.player.y = Math.max(groundY, nextY) + 0.08;
    this.player.vy = -1.5;
    this.player.grounded = true;
    return true;
  }

  private buildMoveSteps(moveId: ProBuilderMoveId): {
    steps: Array<() => void>;
    kind: 'build' | 'edit';
    bench?: '90s' | 'box';
  } {
    const b = this.getBuildBasis();
    const steps: Array<() => void> = [];
    const wallAt = (cx: number, y: number, cz: number, dirX: number, dirZ: number, yaw: number) => () =>
      this.placeProPiece('wall', cx + dirX * 2, y, cz + dirZ * 2, yaw);

    // Clean spiral 90s: side protective walls only so the ramp exit is NEVER blocked!
    const add90Level = (lvl: number) => {
      const yaw = b.yaw - lvl * (Math.PI / 2);
      const fx = Math.round(-Math.sin(yaw));
      const fz = Math.round(-Math.cos(yaw));
      const rx = Math.round(Math.cos(yaw));
      const rz = Math.round(-Math.sin(yaw));
      const y = b.baseY + lvl * 3.4;
      const cx = b.baseX + fx * lvl * 4;
      const cz = b.baseZ + fz * lvl * 4;
      steps.push(() => this.placeProPiece('floor', cx, y, cz, yaw));
      steps.push(() => this.placeProPiece('ramp', cx, y, cz, yaw));
      steps.push(wallAt(cx, y, cz, rx, rz, yaw - Math.PI / 2));
      steps.push(wallAt(cx, y, cz, -rx, -rz, yaw + Math.PI / 2));
    };

    switch (moveId) {
      case '90s':
        add90Level(0);
        return { steps, kind: 'build', bench: '90s' };
      case 'double_90s':
        add90Level(0);
        add90Level(1);
        return { steps, kind: 'build', bench: '90s' };
      case 'triple_90s':
        add90Level(0);
        add90Level(1);
        add90Level(2);
        return { steps, kind: 'build', bench: '90s' };
      case 'protected_90s':
        add90Level(0);
        steps.push(() => this.placeProPiece('roof', b.baseX + b.fx * 4, b.baseY + 3.4, b.baseZ + b.fz * 4, b.yaw));
        steps.push(wallAt(b.baseX + b.fx * 4, b.baseY + 3.4, b.baseZ + b.fz * 4, -b.rx, -b.rz, b.yaw + Math.PI / 2));
        return { steps, kind: 'build', bench: '90s' };
      case 'ramp_rush':
        for (let i = 0; i <= 2; i++) {
          const cx = b.baseX + b.fx * i * 4;
          const cz = b.baseZ + b.fz * i * 4;
          const y = b.baseY + i * 3.4;
          steps.push(() => this.placeProPiece('floor', cx, y, cz, b.yaw));
          steps.push(() => this.placeProPiece('ramp', cx, y, cz, b.yaw));
          steps.push(wallAt(cx, y, cz, b.rx, b.rz, b.yaw - Math.PI / 2));
          steps.push(wallAt(cx, y, cz, -b.rx, -b.rz, b.yaw + Math.PI / 2));
        }
        return { steps, kind: 'build' };
      case 'double_ramp_rush':
        for (let i = 0; i <= 2; i++) {
          const cx = b.baseX + b.fx * i * 4;
          const cz = b.baseZ + b.fz * i * 4;
          const y = b.baseY + i * 3.4;
          steps.push(() => this.placeProPiece('floor', cx, y, cz, b.yaw));
          steps.push(() => this.placeProPiece('ramp', cx, y, cz, b.yaw));
          steps.push(() => this.placeProPiece('ramp', cx + b.rx * 4, y, cz + b.rz * 4, b.yaw));
          steps.push(wallAt(cx, y, cz, -b.rx, -b.rz, b.yaw + Math.PI / 2));
        }
        return { steps, kind: 'build' };
      case 'high_ground_retake': {
        const cx = b.baseX + b.fx * 4;
        const cz = b.baseZ + b.fz * 4;
        steps.push(() => this.placeProPiece('floor', cx, b.baseY, cz, b.yaw));
        steps.push(() => this.placeProPiece('ramp', cx, b.baseY, cz, b.yaw));
        steps.push(() => this.placeProPiece('roof', cx, b.baseY + 3.4, cz, b.yaw));
        steps.push(wallAt(cx, b.baseY + 3.4, cz, b.fx, b.fz, b.yaw));
        steps.push(() => this.placeProPiece('floor', cx + b.rx * 4, b.baseY + 3.4, cz + b.rz * 4, b.yaw));
        steps.push(() => this.placeProPiece('ramp', cx + b.rx * 4, b.baseY + 3.4, cz + b.rz * 4, b.yaw));
        steps.push(() => this.placeProPiece('floor', cx + b.rx * 4, b.baseY + 6.8, cz + b.rz * 4, b.yaw));
        steps.push(() => this.placeProPiece('roof', cx + b.rx * 4, b.baseY + 6.8, cz + b.rz * 4, b.yaw));
        return { steps, kind: 'build' };
      }
      case 'side_jump': {
        const sx = b.baseX + b.rx * 4;
        const sz = b.baseZ + b.rz * 4;
        steps.push(() => this.placeProPiece('roof', b.baseX + b.fx * 4, b.baseY + 3.4, b.baseZ + b.fz * 4, b.yaw));
        steps.push(() => this.placeProPiece('floor', sx, b.baseY + 3.4, sz, b.yaw));
        steps.push(() => this.placeProPiece('ramp', sx, b.baseY + 3.4, sz, b.yaw));
        steps.push(wallAt(sx, b.baseY + 3.4, sz, b.fx, b.fz, b.yaw));
        return { steps, kind: 'build' };
      }
      case 'thwifo_cone': {
        const cx = b.baseX + b.fx * 4;
        const cz = b.baseZ + b.fz * 4;
        steps.push(() => this.placeProPiece('ramp', cx, b.baseY, cz, b.yaw));
        steps.push(() => this.placeProPiece('roof', cx, b.baseY + 3.4, cz, b.yaw));
        steps.push(wallAt(cx, b.baseY + 3.4, cz, b.fx, b.fz, b.yaw));
        steps.push(wallAt(cx, b.baseY + 3.4, cz, b.rx, b.rz, b.yaw - Math.PI / 2));
        steps.push(() => this.placeProPiece('ramp', b.baseX, b.baseY + 3.4, b.baseZ, b.yaw + Math.PI));
        return { steps, kind: 'build' };
      }
      case 'protected_cone_jump': {
        const cx = b.baseX + b.fx * 4;
        const cz = b.baseZ + b.fz * 4;
        steps.push(() => this.placeProPiece('roof', cx, b.baseY + 3.4, cz, b.yaw));
        steps.push(() => this.placeProPiece('floor', cx - b.rx * 4, b.baseY + 3.4, cz - b.rz * 4, b.yaw));
        steps.push(wallAt(cx - b.rx * 4, b.baseY + 3.4, cz - b.rz * 4, b.fx, b.fz, b.yaw));
        steps.push(() => this.placeProPiece('ramp', cx - b.rx * 4, b.baseY + 3.4, cz - b.rz * 4, b.yaw));
        steps.push(() => this.placeProPiece('roof', cx - b.rx * 4, b.baseY + 6.8, cz - b.rz * 4, b.yaw));
        return { steps, kind: 'build' };
      }
      case 'full_box':
        steps.push(() => this.placeProPiece('floor', b.baseX, b.baseY, b.baseZ, b.yaw));
        steps.push(wallAt(b.baseX, b.baseY, b.baseZ, b.fx, b.fz, b.yaw));
        steps.push(wallAt(b.baseX, b.baseY, b.baseZ, -b.fx, -b.fz, b.yaw + Math.PI));
        steps.push(wallAt(b.baseX, b.baseY, b.baseZ, b.rx, b.rz, b.yaw - Math.PI / 2));
        steps.push(wallAt(b.baseX, b.baseY, b.baseZ, -b.rx, -b.rz, b.yaw + Math.PI / 2));
        steps.push(() => this.placeProPiece('roof', b.baseX, b.baseY + 3.4, b.baseZ, b.yaw));
        return { steps, kind: 'build', bench: 'box' };
      case 'tunneling':
        for (let i = 1; i <= 2; i++) {
          const cx = b.baseX + b.fx * i * 4;
          const cz = b.baseZ + b.fz * i * 4;
          steps.push(() => this.placeProPiece('floor', cx, b.baseY, cz, b.yaw));
          steps.push(() => this.placeProPiece('roof', cx, b.baseY + 3.4, cz, b.yaw));
          steps.push(wallAt(cx, b.baseY, cz, b.rx, b.rz, b.yaw - Math.PI / 2));
          steps.push(wallAt(cx, b.baseY, cz, -b.rx, -b.rz, b.yaw + Math.PI / 2));
        }
        return { steps, kind: 'build' };
      case 'double_edit':
        steps.push(() => this.editNearestWithShape('window'));
        steps.push(() => this.editNearestWithShape('door'));
        return { steps, kind: 'edit' };
      case 'triple_edit':
        steps.push(() => this.editNearestWithShape('arch'));
        steps.push(() => this.editNearestWithShape('half'));
        steps.push(() => this.editNearestWithShape('window'));
        return { steps, kind: 'edit' };
      case 'retake_combo': {
        const cx = b.baseX + b.fx * 4;
        const cz = b.baseZ + b.fz * 4;
        steps.push(() => this.placeProPiece('floor', cx, b.baseY, cz, b.yaw));
        steps.push(() => this.placeProPiece('ramp', cx, b.baseY, cz, b.yaw));
        steps.push(() => this.placeProPiece('roof', cx, b.baseY + 3.4, cz, b.yaw));
        steps.push(wallAt(cx, b.baseY + 3.4, cz, b.fx, b.fz, b.yaw));
        steps.push(() => this.placeProPiece('floor', cx + b.rx * 4, b.baseY + 3.4, cz + b.rz * 4, b.yaw));
        steps.push(() => this.placeProPiece('ramp', cx + b.rx * 4, b.baseY + 3.4, cz + b.rz * 4, b.yaw));
        steps.push(wallAt(cx + b.rx * 4, b.baseY + 3.4, cz + b.rz * 4, b.rx, b.rz, b.yaw - Math.PI / 2));
        steps.push(() => this.placeProPiece('roof', cx + b.rx * 4, b.baseY + 6.8, cz + b.rz * 4, b.yaw));
        return { steps, kind: 'build' };
      }
      case 'mongraal_classic': {
        const cx = b.baseX + b.fx * 4;
        const cz = b.baseZ + b.fz * 4;
        steps.push(wallAt(b.baseX, b.baseY, b.baseZ, b.fx, b.fz, b.yaw));
        steps.push(() => this.editNearestWithShape('door'));
        steps.push(() => this.placeProPiece('ramp', cx, b.baseY, cz, b.yaw));
        steps.push(wallAt(cx, b.baseY, cz, b.rx, b.rz, b.yaw - Math.PI / 2));
        steps.push(wallAt(cx, b.baseY, cz, -b.rx, -b.rz, b.yaw + Math.PI / 2));
        return { steps, kind: 'build' };
      }
      case 'floor_cone_control': {
        const cx = b.baseX + b.fx * 4;
        const cz = b.baseZ + b.fz * 4;
        steps.push(() => this.placeProPiece('floor', cx, b.baseY, cz, b.yaw));
        steps.push(() => this.placeProPiece('roof', cx, b.baseY, cz, b.yaw));
        steps.push(() => this.placeProPiece('floor', cx, b.baseY + 3.4, cz, b.yaw));
        steps.push(() => this.placeProPiece('roof', cx, b.baseY + 3.4, cz, b.yaw));
        steps.push(wallAt(cx, b.baseY, cz, b.rx, b.rz, b.yaw - Math.PI / 2));
        steps.push(wallAt(cx, b.baseY, cz, -b.rx, -b.rz, b.yaw + Math.PI / 2));
        return { steps, kind: 'build' };
      }
    }
  }

  public executeProMove(moveId: ProBuilderMoveId, allowAnyMode = false): boolean {
    const allowed = allowAnyMode ? this.isProBuilderComboAllowed() : this.isProBuilderBuildAllowed();
    if (!allowed || this.phase !== 'active') return false;
    const { steps, kind, bench } = this.buildMoveSteps(moveId);
    if (!steps.length) return false;
    const t0 = performance.now();
    this.enqueueProSteps(
      steps.map((fn, idx) => () => {
        const prevBypass = this.proComboActiveBypass;
        if (allowAnyMode) this.proComboActiveBypass = true;
        try {
          fn();
        } finally {
          this.proComboActiveBypass = prevBypass;
        }
        if (idx === steps.length - 1) {
          const dtMs = Math.max(20, Math.round(performance.now() - t0));
          this.onProBuilderStats?.({
            time90sMs: bench === '90s' ? dtMs : undefined,
            timeBoxMs: bench === 'box' ? dtMs : undefined,
          });
        }
      }),
      kind,
    );
    this.onProBuilderStats?.({ moves: 1 });
    return true;
  }

  public executeProCombo(comboId: ProBuilderComboId): boolean {
    if (!this.isProBuilderComboAllowed() || this.phase !== 'active') return false;
    const combo = PRO_BUILDER_COMBOS.find((c) => c.id === comboId);
    if (!combo) return false;
    const t0 = performance.now();
    let has90 = false;
    let hasBox = false;
    const allSteps: Array<() => void> = [];
    for (const moveId of combo.moves) {
      const built = this.buildMoveSteps(moveId);
      if (built.bench === '90s') has90 = true;
      if (built.bench === 'box') hasBox = true;
      allSteps.push(...built.steps);
    }
    if (!allSteps.length) return false;
    this.enqueueProSteps(
      allSteps.map((fn, idx) => () => {
        const prevBypass = this.proComboActiveBypass;
        this.proComboActiveBypass = true;
        try {
          fn();
        } finally {
          this.proComboActiveBypass = prevBypass;
        }
        if (idx === allSteps.length - 1) {
          const dtMs = Math.max(30, Math.round(performance.now() - t0));
          this.onProBuilderStats?.({
            time90sMs: has90 ? dtMs : undefined,
            timeBoxMs: hasBox ? dtMs : undefined,
            comboLabel: combo.label,
          });
        }
      }),
      'build',
    );
    this.onProBuilderStats?.({ moves: combo.moves.length, comboLabel: combo.label });
    return true;
  }

  private spawnSupplyDrop() {
    const ang = Math.random() * Math.PI * 2;
    const rad = Math.random() * Math.max(16, Math.min(180, this.stormRadius * 0.6));
    const x = this.stormCenterX + Math.cos(ang) * rad;
    const z = this.stormCenterZ + Math.sin(ang) * rad;
    const targetY = Math.max(WATER_LEVEL + 0.5, groundHeightAt(x, z));
    const y = targetY + 72;

    const g = new THREE.Group();
    const crateMat = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.35, metalness: 0.65 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.25, metalness: 0.8 });
    const crate = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 2.1), crateMat);
    crate.position.y = 0.75;
    crate.castShadow = true;
    const band = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.28, 2.2), trimMat);
    band.position.y = 0.75;

    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(2.7, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.6, side: THREE.DoubleSide }),
    );
    canopy.position.y = 4.6;

    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 75, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.3, depthWrite: false }),
    );
    beacon.position.y = 37;

    g.add(crate, band, canopy, beacon);
    g.position.set(x, y, z);
    this.scene.add(g);
    this.airdrops.push({
      id: `ad_${Date.now()}`,
      x,
      y,
      z,
      targetY,
      landed: false,
      opened: false,
      mesh: g,
      canopy,
      beacon,
    });
    yosAudio.playStormWarn();
  }

  public triggerEmote() {
    const em = this.save.equipped.emoteId;
    this.player.emote = em;
    this.player.emoteTimer = 2.6;
    if (em === 'emote_dragon_roar') {
      yosAudio.playDragonRoar();
    } else if (em === 'emote_flame_transform') {
      yosAudio.playFlameTransform();
    } else if (em === 'emote_stop_universe') {
      yosAudio.playChronoStop();
    } else if (em === 'emote_time_rewind') {
      yosAudio.playTimeRewind();
    } else if (em === 'emote_take_control') {
      yosAudio.playChronoStop();
    } else if (em === 'emote_total_domination') {
      yosAudio.playDragonRoar();
    } else if (em === 'emote_ghost_protocol' || em === 'emote_unbanned') {
      yosAudio.playPhantomProtocol();
    } else if (em === 'emote_cyber_arm_holo') {
      yosAudio.playCyberArmHolo();
    } else if (em === 'emote_yos_legend_dance') {
      yosAudio.playHipHopBeat();
    } else if (em === 'emote_the_king_pose') {
      yosAudio.playKingPoseDrop();
    } else {
      yosAudio.playClick();
    }
  }

  public setPingAtCrosshair() {
    _ndc.x = (this.cursorX / Math.max(1, this.container.clientWidth)) * 2 - 1;
    _ndc.y = -(this.cursorY / Math.max(1, this.container.clientHeight)) * 2 + 1;
    _raycaster.setFromCamera(_ndc, this.camera);
    const t = (-_raycaster.ray.origin.y + this.player.y) / (Math.abs(_raycaster.ray.direction.y) > 0.01 ? _raycaster.ray.direction.y : -0.01);
    const dist = THREE.MathUtils.clamp(t > 0 ? t : 45, 5, 130);
    const px = _raycaster.ray.origin.x + _raycaster.ray.direction.x * dist;
    const pz = _raycaster.ray.origin.z + _raycaster.ray.direction.z * dist;
    this.pingPos = { x: px, z: pz };
    const py = this.modeDef.isTraining ? 0 : groundHeightAt(px, pz);
    this.pingMarker.position.set(px, py, pz);
    this.pingMarker.visible = true;
    yosAudio.playClick();
    if (squadClient.getState().room) {
      squadClient.sendPing(px, pz);
    }
  }

  public startSpectating() {
    const aliveBots = this.actors.filter((a) => !a.isPlayer && a.alive);
    if (aliveBots.length > 0) {
      this.spectatingActor = aliveBots[0];
      this.phase = 'spectating';
      this.camYaw = this.spectatingActor.yaw + Math.PI;
      this.camPitch = 0.34;
      this.shakeAmp = 0;
      this.spectateManualOrbitCooldown = 0;
      this.camReady = false;
    }
  }

  public cycleSpectate(dir: 1 | -1 = 1) {
    const aliveBots = this.actors.filter((a) => !a.isPlayer && a.alive);
    if (aliveBots.length === 0) return;
    const curIdx = this.spectatingActor ? aliveBots.findIndex((b) => b.id === this.spectatingActor!.id) : -1;
    const nextIdx = curIdx < 0 ? 0 : (curIdx + dir + aliveBots.length) % aliveBots.length;
    this.spectatingActor = aliveBots[nextIdx];
    this.camYaw = this.spectatingActor.yaw + Math.PI;
    this.camPitch = 0.34;
    this.shakeAmp = 0;
    this.spectateManualOrbitCooldown = 0;
    this.camReady = false;
    yosAudio.playClick();
  }

  public setVirtualMove(mx: number, my: number) {
    this.virtualMoveX = mx;
    this.virtualMoveY = my;
    if (Math.abs(mx) > 0.01 || Math.abs(my) > 0.01) {
      this.mobileTouchMode = true;
    }
  }

  public rotateCameraDelta(dx: number, dy: number) {
    if (this.phase === 'paused' || this.phase === 'victory' || this.phase === 'defeated') return;
    this.mobileTouchMode = true;
    const stickyFriction =
      this.stickyAimLocked && (this.firingHeld || this.stickyAimActiveTimer > 0) ? 0.68 : 1.0;
    const sens =
      (this.mobileAiming ? this.settings.aimSensitivity * 0.65 : this.settings.cameraSensitivity) *
      stickyFriction;
    if (dy < -3.5) {
      this.stickyAimDragUpTimer = 0.25;
    }
    this.camYaw -= dx * 0.0068 * sens;
    const minPitch = this.phase === 'spectating' ? 0.08 : -0.32;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0052 * sens, minPitch, 1.02);
    if (this.phase === 'spectating') {
      this.spectateManualOrbitCooldown = 5.0;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.cursorX = rect.width / 2;
    this.cursorY = rect.height / 2;
  }

  public rotateFreeLookDelta(dx: number, dy: number) {
    if (this.phase === 'paused' || this.phase === 'victory' || this.phase === 'defeated') return;
    this.freeLookActive = true;
    const sens = this.settings.cameraSensitivity;
    this.freeLookYaw -= dx * 0.0085 * sens;
    this.freeLookPitch = THREE.MathUtils.clamp(this.freeLookPitch + dy * 0.006 * sens, -0.42, 0.72);
  }

  public setFreeLookActive(active: boolean) {
    this.freeLookActive = active;
    if (!active) {
      // Smoothly damped back inside updateCamera
    }
  }

  public setMobileFireHeld(held: boolean) {
    this.mobileTouchMode = true;
    if (held) {
      yosAudio.unlock();
      if (this.codeTerminalOpen || this.phase === 'paused' || this.phase === 'victory' || this.phase === 'defeated') return;
      if (this.phase === 'bus') {
        this.dropFromBus();
        return;
      }
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.cursorX = rect.width / 2;
      this.cursorY = rect.height / 2;
      this.firingHeld = true;
      this.tryPlayerAction();
    } else {
      this.firingHeld = false;
    }
  }

  public setMobileSprint(active: boolean) {
    this.mobileSprint = active;
  }

  public setAimDownSights(active: boolean) {
    this.mobileTouchMode = true;
    this.mobileAiming = active;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.cursorX = rect.width / 2;
    this.cursorY = rect.height / 2;
  }

  public toggleAimDownSights(): boolean {
    this.setAimDownSights(!this.mobileAiming);
    return this.mobileAiming;
  }

  public toggleMobileCrouch() {
    if ((this.phase !== 'active' && this.phase !== 'waiting') || this.activeVehicle) return;
    const movingFast = Math.hypot(this.player.vx, this.player.vz) > 8.5 || this.mobileSprint;
    if (movingFast && this.player.grounded && this.playerSlideTimer <= 0 && !this.playerCrouch) {
      this.playerSlideTimer = 0.65;
      this.playerCrouch = true;
      this.playerProne = false;
      yosAudio.playSlide();
    } else {
      this.playerCrouch = !this.playerCrouch;
      if (this.playerCrouch) this.playerProne = false;
    }
  }

  public toggleMobileProne() {
    if ((this.phase !== 'active' && this.phase !== 'waiting') || this.activeVehicle) return;
    this.playerProne = !this.playerProne;
    if (this.playerProne) this.playerCrouch = false;
  }

  public mobileReload() {
    if (this.phase !== 'active' && this.phase !== 'waiting') return;
    if (this.buildMode) {
      this.buildYaw += Math.PI / 2;
    } else {
      this.startReload();
    }
  }

  public mobilePing() {
    this.setPingAtCrosshair();
  }

  public mobileEmote() {
    this.triggerEmote();
  }

  public mobileFire() {
    this.mobileTouchMode = true;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.cursorX = rect.width / 2;
    this.cursorY = rect.height / 2;
    this.tryPlayerAction();
  }

  public mobileJump() {
    if (this.phase === 'bus') {
      this.dropFromBus();
      return;
    }
    this.performJump();
  }

  public mobileInteract() {
    this.tryInteract();
  }

  public finishTrainingSession() {
    if (this.resultSent) return;
    this.resultSent = true;
    this.phase = 'victory';
    yosAudio.playVictory();
    this.callbacks.onMatchEnd({
      won: true,
      placement: 1,
      totalPlayers: 1,
      modeId: 'training',
      eliminations: this.eliminations,
      headshots: this.trainingHeadshots,
      damageDealt: this.damageDealt,
      survivalSeconds: Math.round(this.matchTimer),
      chestsOpened: this.chestsOpened,
      buildsPlaced: this.buildsPlaced,
      editsMade: this.editsMade,
      revives: 0,
      shotsFired: this.trainingShots,
      shotsHit: this.trainingHits,
      isTraining: true,
      trainingScore: this.trainingScore,
      trainingHits: this.trainingHits,
      bonusXp: this.bonusXp,
      buildsDestroyed: this.buildsDestroyed,
    });
  }

  public openCodeTerminal() {
    if (!this.modeDef.isTraining) return;
    this.codeTerminalOpen = true;
    this.codeFeedback = null;
    this.firingHeld = false;
    this.keys.clear();
    yosAudio.playClick();
  }

  public closeCodeTerminal() {
    this.codeTerminalOpen = false;
    this.codeFeedback = null;
    yosAudio.playClick();
  }

  public submitTrainingCode(rawCode: string): { ok: boolean; text: LocalizedText } {
    const code = rawCode.replace(/\D/g, '').slice(0, 6);
    if (code === '100777') {
      this.activeTrainingCodes.add('colored_100xp');
      const RAINBOW = ['#ef4444', '#f59e0b', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7', '#ec4899'];
      for (const b of this.builds) {
        const cHex = b.colorHex ?? RAINBOW[this.coloredBuildIndex++ % RAINBOW.length];
        b.isColored = true;
        b.colorHex = cHex;
        b.mesh.traverse((child) => {
          if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
            const m = child.material.clone();
            m.map = null;
            m.color.set(cHex);
            m.emissive.set(cHex);
            m.emissiveIntensity = 0.52;
            m.roughness = 0.28;
            m.metalness = 0.22;
            m.needsUpdate = true;
            child.material = m;
          }
        });
      }
      this.rebuildGhostMesh();
      if (this.codeTerminalScreenMat) {
        this.codeTerminalScreenMat.color.set('#ec4899');
        this.codeTerminalScreenMat.emissive.set('#db2777');
      }
      if (this.codeTerminalRing) {
        (this.codeTerminalRing.material as THREE.MeshStandardMaterial).color.set('#ec4899');
        (this.codeTerminalRing.material as THREE.MeshStandardMaterial).emissive.set('#db2777');
      }
      yosAudio.playLevelUp();
      this.spawnBurst(this.codeTerminalPos.x, 1.8, this.codeTerminalPos.z, '#ec4899', 18);
      this.codeFeedback = {
        ok: true,
        text: {
          ar: 'تم التفعيل! بلدات ملونة — كسّرها لتحصل على دبل 100 XP',
          en: 'Activated! Colored Builds — break them to earn 100x XP',
        },
      };
      return this.codeFeedback;
    }

    if (code === '888999') {
      this.activeTrainingCodes.add('mythic_arsenal');
      this.inventory = [
        { weaponId: 'pickaxe_yos', ammoInMag: 999, reserveAmmo: 999 },
        { weaponId: 'ar_astral_mythic', ammoInMag: 35, reserveAmmo: 999 },
        { weaponId: 'shotgun_comet_legend', ammoInMag: 8, reserveAmmo: 999 },
        { weaponId: 'sniper_zenith_epic', ammoInMag: 5, reserveAmmo: 999 },
        { weaponId: 'heal_medkit', ammoInMag: 99, reserveAmmo: 99 },
      ];
      this.selectSlot(1);
      this.player.hp = this.player.maxHp;
      this.player.shield = this.player.maxShield;
      this.mats.wood = 9999;
      this.mats.stone = 9999;
      this.mats.metal = 9999;
      yosAudio.playChest();
      this.spawnBurst(this.codeTerminalPos.x, 1.8, this.codeTerminalPos.z, '#f59e0b', 18);
      this.codeFeedback = {
        ok: true,
        text: {
          ar: 'تم التفعيل! أسلحة أسطورية + موارد 9999 + سرعة فائقة',
          en: 'Activated! Mythic Arsenal + 9999 Mats + Hyper Speed',
        },
      };
      return this.codeFeedback;
    }

    if (code === '555333') {
      this.activeTrainingCodes.add('low_grav_ammo');
      yosAudio.playChest();
      this.spawnBurst(this.codeTerminalPos.x, 1.8, this.codeTerminalPos.z, '#22d3ee', 18);
      this.codeFeedback = {
        ok: true,
        text: {
          ar: 'تم التفعيل! جاذبية منخفضة + ذخيرة لا نهائية بدون إعادة تعبئة',
          en: 'Activated! Low Gravity + Infinite Bottomless Ammo',
        },
      };
      return this.codeFeedback;
    }

    yosAudio.playClick();
    this.codeFeedback = {
      ok: false,
      text: {
        ar: 'كود غير صحيح! أدخل أحد الأكواد الصحيحة من 6 أرقام',
        en: 'Invalid code! Enter a valid 6-digit training code',
      },
    };
    return this.codeFeedback;
  }

  public updateSettings(next: GameSettings) {
    const prevQ = this.settings.graphicsQuality;
    this.settings = next;
    const resolvedQ =
      next.graphicsQuality === 'auto'
        ? this.isSoftwareGl
          ? 'low'
          : window.innerWidth <= 768
            ? 'medium'
            : 'high'
        : next.graphicsQuality;
    const highFpsCfg = next.targetFps === 0 || next.targetFps >= 240;
    this.resolvedDprCap = this.isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio || 1, highFpsCfg ? 1.0 : resolvedQ === 'ultra' ? 1.25 : resolvedQ === 'high' ? 1.15 : resolvedQ === 'medium' ? 1.0 : 0.85);
    this.adaptiveResMult = 1.0;
    const nextDpr = Math.max(0.65, this.resolvedDprCap * Math.min(1.25, next.resolutionScale));
    if (Math.abs(nextDpr - this.lastAppliedDpr) > 0.005) {
      this.lastAppliedDpr = nextDpr;
      this.renderer.setPixelRatio(nextDpr);
    }
    const shadowsAllowed = !this.isSoftwareGl && resolvedQ !== 'low';
    this.sunLight.castShadow = shadowsAllowed;
    this.renderer.shadowMap.enabled = shadowsAllowed;
    this.renderer.shadowMap.autoUpdate = false;
    if (prevQ !== next.graphicsQuality && shadowsAllowed) {
      const smRes = resolvedQ === 'ultra' ? 1536 : resolvedQ === 'high' ? 1024 : 768;
      if (this.sunLight.shadow.mapSize.x !== smRes) {
        this.sunLight.shadow.mapSize.set(smRes, smRes);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
      const sd = resolvedQ === 'ultra' ? 88 : 74;
      this.sunLight.shadow.camera.left = -sd;
      this.sunLight.shadow.camera.right = sd;
      this.sunLight.shadow.camera.top = sd;
      this.sunLight.shadow.camera.bottom = -sd;
      this.sunLight.shadow.camera.updateProjectionMatrix();
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.scene.environmentIntensity = resolvedQ === 'ultra' ? 1.15 : resolvedQ === 'low' ? 0.68 : 0.92;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = resolvedQ === 'ultra' ? 0.00105 : resolvedQ === 'low' ? 0.00165 : 0.00125;
    }
    this.camera.far = resolvedQ === 'low' ? 1250 : 1650;
    this.camera.updateProjectionMatrix();
    this.sunLight.intensity = resolvedQ === 'ultra' ? 2.55 : 2.35;
    this.renderer.toneMappingExposure = resolvedQ === 'ultra' ? 1.14 : resolvedQ === 'low' ? 1.02 : 1.08;
    for (const cm of this.cloudMeshes) {
      cm.group.visible = resolvedQ !== 'low';
    }
  }

  // ---- INPUT HANDLERS (NO AUTOMATIC POINTER LOCK!) ----
  private handleResize() {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.viewportW = w;
    this.viewportH = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private handleKeyDown(e: KeyboardEvent) {
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
      this.keys.clear();
      return;
    }
    if (this.codeTerminalOpen) {
      if (e.code === 'Escape') {
        this.closeCodeTerminal();
      }
      return;
    }
    if (e.code === 'Escape') {
      this.togglePause();
      return;
    }
    if (this.phase === 'paused' || this.phase === 'victory' || this.phase === 'defeated') return;
    if (e.code === 'Enter' && this.phase === 'waiting') {
      e.preventDefault();
      this.skipWaitingYard();
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (this.phase === 'bus') {
        this.dropFromBus();
        return;
      }
      this.performJump();
    }
    this.keys.add(e.code);

    if (e.code === 'Digit1') this.selectSlot(0);
    if (e.code === 'Digit2') this.selectSlot(1);
    if (e.code === 'Digit3') this.selectSlot(2);
    if (e.code === 'Digit4') this.selectSlot(3);
    if (e.code === 'Digit5') this.selectSlot(4);
    if (e.code === 'Digit6' || e.code === 'KeyY') {
      this.deployGlooWall();
    }
    if (e.code === this.settings.keybinds.buildToggle || e.code === 'KeyB') {
      this.setBuildMode(!this.buildMode);
    }
    if (e.code === this.settings.keybinds.editToggle || e.code === 'KeyG') {
      this.toggleEditMode();
    }
    if (e.code === 'KeyF' || e.code === this.settings.keybinds.interact) {
      this.tryInteract();
    }
    if (e.code === this.settings.keybinds.reload || e.code === 'KeyR') {
      if (this.buildMode) {
        this.buildYaw += Math.PI / 2;
      } else {
        this.startReload();
      }
    }
    if (e.code === 'KeyZ') this.setBuildPiece('wall');
    if (e.code === 'KeyX') this.setBuildPiece('floor');
    if (e.code === 'KeyC' && !(this.isDevAllowedInCurrentMode() && (this.devConfig.flyEnabled || this.devConfig.kiprMode))) {
      this.setBuildPiece('ramp');
    }
    if (e.code === 'KeyV') this.setBuildPiece('roof');
    if (e.code === 'KeyH') this.repairNearestBuild();
    if (e.code === 'KeyU') this.resetNearestEdit();
    if (e.code === 'KeyM') this.setPingAtCrosshair();
    if (e.code === 'KeyT') this.triggerEmote();
    if (e.code === 'KeyN') this.cycleWeather();
    if (e.code === 'ControlLeft' || e.code === 'ControlRight') {
      if ((this.phase === 'active' || this.phase === 'waiting') && !this.activeVehicle) {
        const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
        const moving = Math.hypot(this.player.vx, this.player.vz) > 9;
        if (sprinting && moving && this.player.grounded && this.playerSlideTimer <= 0) {
          this.playerSlideTimer = 0.65;
          this.playerCrouch = true;
          this.playerProne = false;
          yosAudio.playSlide();
        } else {
          this.playerCrouch = !this.playerCrouch;
          if (this.playerCrouch) this.playerProne = false;
        }
      }
    }
    if (e.code === 'KeyP') {
      if ((this.phase === 'active' || this.phase === 'waiting') && !this.activeVehicle) {
        this.playerProne = !this.playerProne;
        if (this.playerProne) this.playerCrouch = false;
      }
    }
  }

  public cycleWeather(forcePreset?: WeatherPreset) {
    const order: WeatherPreset[] = [
      'golden',
      'overcast_rain',
      'thunderstorm',
      'sandstorm',
      'snow',
      'dusk',
      'night',
      'reality_collapse',
    ];
    const next = forcePreset ?? order[(order.indexOf(this.weatherPreset) + 1) % order.length];
    this.weatherPreset = next;

    (this.skyMesh.material as THREE.MeshBasicMaterial).map = createRealisticSkyTexture(next);
    (this.skyMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;

    if (next === 'golden') {
      this.scene.background = new THREE.Color('#8ec2e6');
      this.scene.fog = new THREE.FogExp2('#a8cfe8', 0.00088);
      this.sunLight.color.set('#fff1cf');
      this.baseSunIntensity = 2.35;
      this.sunLight.position.set(85, 110, 55);
      this.hemiLight.color.set('#cce8ff');
      this.hemiLight.groundColor.set('#5b7246');
      this.hemiLight.intensity = 1.08;
      if (this.terrainMat) this.terrainMat.roughness = 0.9;
    } else if (next === 'overcast_rain') {
      this.scene.background = new THREE.Color('#4a5563');
      this.scene.fog = new THREE.FogExp2('#525e6d', 0.0038);
      this.sunLight.color.set('#cbd5e1');
      this.baseSunIntensity = 1.1;
      this.sunLight.position.set(45, 110, 35);
      this.hemiLight.color.set('#94a3b8');
      this.hemiLight.groundColor.set('#262c33');
      this.hemiLight.intensity = 0.85;
      if (this.terrainMat) this.terrainMat.roughness = 0.34;
    } else if (next === 'thunderstorm') {
      this.scene.background = new THREE.Color('#1f2937');
      this.scene.fog = new THREE.FogExp2('#243140', 0.0046);
      this.sunLight.color.set('#94a3b8');
      this.baseSunIntensity = 0.82;
      this.sunLight.position.set(35, 120, 20);
      this.hemiLight.color.set('#64748b');
      this.hemiLight.groundColor.set('#141c24');
      this.hemiLight.intensity = 0.72;
      if (this.terrainMat) this.terrainMat.roughness = 0.26;
    } else if (next === 'sandstorm') {
      this.scene.background = new THREE.Color('#8c6642');
      this.scene.fog = new THREE.FogExp2('#a67c52', 0.0068);
      this.sunLight.color.set('#fed7aa');
      this.baseSunIntensity = 1.55;
      this.sunLight.position.set(95, 58, 45);
      this.hemiLight.color.set('#e7c39a');
      this.hemiLight.groundColor.set('#4f3723');
      this.hemiLight.intensity = 0.82;
      if (this.terrainMat) this.terrainMat.roughness = 0.96;
    } else if (next === 'snow') {
      this.scene.background = new THREE.Color('#9ab3c9');
      this.scene.fog = new THREE.FogExp2('#b8cce0', 0.0034);
      this.sunLight.color.set('#e0f2fe');
      this.baseSunIntensity = 1.75;
      this.sunLight.position.set(55, 86, 60);
      this.hemiLight.color.set('#dbeafe');
      this.hemiLight.groundColor.set('#64748b');
      this.hemiLight.intensity = 1.05;
      if (this.terrainMat) this.terrainMat.roughness = 0.62;
    } else if (next === 'dusk') {
      this.scene.background = new THREE.Color('#4b3842');
      this.scene.fog = new THREE.FogExp2('#573f48', 0.0024);
      this.sunLight.color.set('#fb923c');
      this.baseSunIntensity = 1.65;
      this.sunLight.position.set(110, 28, -40);
      this.hemiLight.color.set('#93a4bd');
      this.hemiLight.groundColor.set('#261e1a');
      this.hemiLight.intensity = 0.72;
      if (this.terrainMat) this.terrainMat.roughness = 0.86;
    } else if (next === 'reality_collapse') {
      this.scene.background = new THREE.Color('#13072b');
      this.scene.fog = new THREE.FogExp2('#1e1240', 0.0032);
      this.sunLight.color.set('#38bdf8');
      this.baseSunIntensity = 1.35;
      this.sunLight.position.set(-20, 95, -90);
      this.hemiLight.color.set('#c084fc');
      this.hemiLight.groundColor.set('#0f172a');
      this.hemiLight.intensity = 0.92;
      if (this.terrainMat) this.terrainMat.roughness = 0.42;
    } else {
      // night ops
      this.scene.background = new THREE.Color('#09101d');
      this.scene.fog = new THREE.FogExp2('#0d1626', 0.0035);
      this.sunLight.color.set('#93b4e0');
      this.baseSunIntensity = 0.65;
      this.sunLight.position.set(-60, 88, -50);
      this.hemiLight.color.set('#3b5170');
      this.hemiLight.groundColor.set('#0b1017');
      this.hemiLight.intensity = 0.55;
      if (this.terrainMat) this.terrainMat.roughness = 0.82;
    }
    this.sunLight.intensity = this.baseSunIntensity;
    if (this.scene.background instanceof THREE.Color) {
      this.savedBgColor.copy(this.scene.background);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.savedFogColor.copy(this.scene.fog.color);
      this.savedFogDensity = this.scene.fog.density;
    }

    if (this.rainPoints) {
      const showParticles =
        (next === 'overcast_rain' ||
          next === 'thunderstorm' ||
          next === 'sandstorm' ||
          next === 'snow' ||
          next === 'reality_collapse') &&
        !this.modeDef.isTraining;
      this.rainPoints.visible = showParticles;
      const mat = this.rainPoints.material as THREE.PointsMaterial;
      if (next === 'sandstorm') {
        mat.color.set('#e5b982');
        mat.size = 0.24;
        mat.opacity = 0.55;
      } else if (next === 'snow') {
        mat.color.set('#f8fafc');
        mat.size = 0.22;
        mat.opacity = 0.78;
      } else if (next === 'reality_collapse') {
        mat.color.set('#c084fc');
        mat.size = 0.2;
        mat.opacity = 0.72;
      } else {
        mat.color.set('#cbd5e1');
        mat.size = 0.16;
        mat.opacity = 0.62;
      }
    }
    if (this.skyRiftBeam) {
      (this.skyRiftBeam.material as THREE.MeshBasicMaterial).opacity =
        next === 'reality_collapse' ? 0.34 : 0.16;
    }
    const lightsOn = next === 'dusk' || next === 'night' || next === 'thunderstorm' || next === 'reality_collapse';
    this.activeHeadlightOn = lightsOn;
    if (this.activeHeadlight && (!this.activeVehicle || !lightsOn)) {
      this.activeHeadlight.intensity = 0;
    }
  }

  private handleMouseMove(e: MouseEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.cursorX = e.clientX - rect.left;
    this.cursorY = e.clientY - rect.top;

    // Right-drag (or left-drag while spectating) smoothly orbits camera WITHOUT hiding mouse cursor!
    const stickyFriction =
      this.stickyAimLocked && (this.firingHeld || this.stickyAimActiveTimer > 0) ? 0.7 : 1.0;
    if (this.rightDragging) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      if (e.altKey && this.phase !== 'spectating') {
        this.freeLookActive = true;
        this.freeLookYaw -= dx * 0.0068 * this.settings.cameraSensitivity;
        this.freeLookPitch = THREE.MathUtils.clamp(
          this.freeLookPitch + dy * 0.0048 * this.settings.cameraSensitivity,
          -0.42,
          0.72,
        );
      } else {
        if (this.freeLookActive) this.freeLookActive = false;
        if (dy < -3.5) this.stickyAimDragUpTimer = 0.25;
        this.camYaw -= dx * 0.0055 * this.settings.cameraSensitivity * stickyFriction;
        const minPitch = this.phase === 'spectating' ? 0.08 : -0.44;
        this.camPitch = THREE.MathUtils.clamp(
          this.camPitch + dy * 0.004 * this.settings.cameraSensitivity * stickyFriction,
          minPitch,
          1.04,
        );
        if (this.phase === 'spectating') {
          this.spectateManualOrbitCooldown = 5.0;
        }
      }
    } else if (this.freeLookActive && !e.altKey && !this.mobileTouchMode) {
      this.freeLookActive = false;
    }
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;

    // Optional explicit pointer-lock mode only when user activates in Settings
    if (document.pointerLockElement === this.renderer.domElement && this.settings.usePointerLock) {
      if (e.altKey && this.phase !== 'spectating') {
        this.freeLookActive = true;
        this.freeLookYaw -= e.movementX * 0.004 * this.settings.cameraSensitivity;
        this.freeLookPitch = THREE.MathUtils.clamp(
          this.freeLookPitch + e.movementY * 0.003 * this.settings.cameraSensitivity,
          -0.42,
          0.72,
        );
      } else {
        if (this.freeLookActive) this.freeLookActive = false;
        if (e.movementY < -3.5) this.stickyAimDragUpTimer = 0.25;
        this.camYaw -= e.movementX * 0.0028 * this.settings.cameraSensitivity * stickyFriction;
        this.camPitch = THREE.MathUtils.clamp(
          this.camPitch + e.movementY * 0.0022 * this.settings.cameraSensitivity * stickyFriction,
          -0.44,
          1.04,
        );
      }
      this.cursorX = rect.width / 2;
      this.cursorY = rect.height / 2;
    }
  }

  private handleMouseDown(e: MouseEvent) {
    yosAudio.unlock();
    if (this.codeTerminalOpen || this.phase === 'paused' || this.phase === 'victory' || this.phase === 'defeated') return;
    if (this.phase === 'bus') {
      this.dropFromBus();
      return;
    }
    if (e.button === 2 || (this.phase === 'spectating' && e.button === 0)) {
      this.rightDragging = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      return;
    }
    if (e.button === 1) {
      this.setPingAtCrosshair();
      return;
    }
    if (e.button === 0) {
      if (this.settings.usePointerLock && document.pointerLockElement !== this.renderer.domElement) {
        this.renderer.domElement.requestPointerLock?.();
      }
      this.firingHeld = true;
      this.tryPlayerAction();
    }
  }

  private handleMouseUp(e: MouseEvent) {
    if (e.button === 2 || (this.phase === 'spectating' && e.button === 0)) this.rightDragging = false;
    if (e.button === 0) this.firingHeld = false;
  }

  private performJump() {
    if (this.phase !== 'active' && this.phase !== 'gliding' && this.phase !== 'waiting') return;
    if (this.isDevAllowedInCurrentMode() && (this.devConfig.flyEnabled || this.devConfig.kiprMode)) {
      this.player.vy = 14.5;
      this.player.grounded = false;
      return;
    }
    if (this.player.grounded) {
      const trainingJump = this.modeDef.isTraining && this.activeTrainingCodes.has('mythic_arsenal') ? 1.25 : 1;
      const devJump = this.isDevAllowedInCurrentMode() ? THREE.MathUtils.clamp(this.devConfig.highJumpMult || 1, 1, 3) : 1;
      this.player.vy = (this.modeDef.isLTM ? 15.8 : 11.2) * trainingJump * devJump;
      this.player.grounded = false;
    }
  }

  private startReload() {
    const item = this.inventory[this.activeSlot];
    if (!item) return;
    const def = WEAPON_MAP[item.weaponId];
    if (!def || def.reloadTime <= 0 || item.ammoInMag >= def.magSize || item.reserveAmmo <= 0) return;
    const cls = PLAYER_CLASSES.find((c) => c.id === this.save.equipped.classId);
    this.isReloading = true;
    this.reloadDuration =
      def.reloadTime * (cls?.id === 'omar_rage' ? 0.85 : cls?.id === 'assault' || cls?.id === 'layla_dash' ? 0.9 : 1);
    this.reloadTimer = this.reloadDuration;
    yosAudio.playReload();
  }

  private tryInteract() {
    if (this.phase !== 'active') return;

    // Open Training Code Platform if nearby
    if (
      this.modeDef.isTraining &&
      !this.activeVehicle &&
      Math.hypot(this.codeTerminalPos.x - this.player.x, this.codeTerminalPos.z - this.player.z) < 4.8
    ) {
      this.openCodeTerminal();
      return;
    }

    // Exit current vehicle if driving
    if (this.activeVehicle) {
      const v = this.activeVehicle;
      this.activeVehicle = null;
      this.player.x = v.x + Math.cos(v.yaw) * 2.4;
      this.player.z = v.z - Math.sin(v.yaw) * 2.4;
      this.player.y = groundHeightAt(this.player.x, this.player.z);
      this.player.rig.group.visible = true;
      yosAudio.playClick();
      return;
    }

    // Check revive downed teammate first
    for (const a of this.actors) {
      if (!a.isPlayer && a.teamId === 0 && a.downed && a.alive) {
        const d = Math.hypot(a.x - this.player.x, a.z - this.player.z);
        if (d < 4.5) {
          a.reviveProgress += 0.35;
          if (a.reviveProgress >= 1) {
            a.downed = false;
            a.hp = 60;
            a.reviveProgress = 0;
            this.revives++;
            if (a.isRemote && a.remoteId) {
              squadClient.sendRevive(a.remoteId, 'revive');
            }
            yosAudio.playChest();
          }
          return;
        }
      }
    }

    // Check nearest Squad Revival Vending Machine (requires 400 FF Tokens)
    const nearMachine = this.getNearestReviveMachine(this.player.x, this.player.z, false);
    if (nearMachine && Math.hypot(nearMachine.x - this.player.x, nearMachine.z - this.player.z) < 5.6) {
      const deadMate = this.actors.find((a) => !a.isPlayer && a.teamId === 0 && !a.alive);
      if (deadMate) {
        const curTokens = this.player.ffTokens ?? 0;
        if (curTokens < REVIVE_TOKEN_COST) {
          this.spawnHitNumber(
            new THREE.Vector3(nearMachine.x, nearMachine.y + 2.4, nearMachine.z),
            REVIVE_TOKEN_COST - curTokens,
            false,
            false,
            this.save.settings.language === 'ar' ? `تحتاج ${REVIVE_TOKEN_COST} توكن` : `NEED ${REVIVE_TOKEN_COST} TOKENS`,
          );
          yosAudio.playClick();
          return;
        }
        this.player.ffTokens = curTokens - REVIVE_TOKEN_COST;
        deadMate.alive = true;
        deadMate.downed = false;
        deadMate.hp = deadMate.maxHp;
        deadMate.shield = Math.min(deadMate.maxShield, 50);
        deadMate.x = nearMachine.x + (Math.random() - 0.5) * 2.5;
        deadMate.z = nearMachine.z + (Math.random() - 0.5) * 2.5;
        deadMate.y = Math.max(WATER_LEVEL + 0.5, groundHeightAt(deadMate.x, deadMate.z));
        deadMate.rig.group.position.set(deadMate.x, deadMate.y, deadMate.z);
        deadMate.rig.group.visible = true;
        this.revives++;
        this.bonusXp += 60;
        this.callbacks.onLiveXp?.(60);
        if (deadMate.isRemote && deadMate.remoteId) {
          squadClient.sendRevive(deadMate.remoteId, 'reboot');
        }
        this.spawnBurst(deadMate.x, deadMate.y + 1.8, deadMate.z, '#38bdf8', 18);
        yosAudio.playLevelUp();
        return;
      }
    }

    // Check landed Supply Drop open
    for (const ad of this.airdrops) {
      if (ad.opened || !ad.landed) continue;
      if (Math.hypot(ad.x - this.player.x, ad.z - this.player.z) < 5.2) {
        ad.opened = true;
        ad.mesh.visible = false;
        this.chestsOpened++;
        this.bonusXp += 75;
        this.callbacks.onLiveXp?.(75);
        this.mats.wood += 120;
        this.mats.stone += 90;
        this.mats.metal += 60;
        this.glooWalls = Math.min(this.maxGlooWalls, this.glooWalls + 3);
        if (this.reviveMachines.length > 0) {
          this.player.ffTokens = (this.player.ffTokens ?? 0) + 300;
        }
        this.player.shield = this.player.maxShield;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 50);
        const isSniperLootMode =
          this.modeDef.id === 'sniper_battle' ||
          this.modeDef.id === 'one_shot' ||
          this.modeDef.id === 'sniper_arena' ||
          this.modeDef.id === 'ltm';
        const dropPool = this.isOpOwnerAccount
          ? [...(isSniperLootMode ? OP_SNIPER_WEAPON_IDS : OP_OWNER_WEAPON_IDS)]
          : this.modeDef.id === 'sniper_battle'
            ? ['frost_scythe_mythic', 'sniper_void_mythic', 'void_sniper', 'sniper_frost_precision']
            : [...MYTHIC_WEAPON_IDS];
        const w = WEAPON_MAP[dropPool[Math.floor(Math.random() * dropPool.length)]];
        if (w) {
          const targetSlot = this.isOpOwnerAccount ? 4 : 1;
          this.inventory[targetSlot] = {
            weaponId: w.id,
            ammoInMag: w.magSize,
            reserveAmmo: this.isOpOwnerAccount ? 999 : w.magSize * 5,
          };
          this.selectSlot(targetSlot);
        }
        yosAudio.playLevelUp();
        this.spawnBurst(ad.x, ad.y + 1.6, ad.z, '#facc15', 22);
        this.spawnXpPopup(new THREE.Vector3(ad.x, ad.y + 2.6, ad.z), 75);
        return;
      }
    }

    // Check chest open (animated lid swing + floating rarity weapon preview + burst!)
    for (const ch of this.chests) {
      if (ch.opened) continue;
      if (Math.hypot(ch.x - this.player.x, ch.z - this.player.z) < 4.8) {
        ch.opened = true;
        ch.openAnim = 0.01;
        if (ch.beacon) ch.beacon.visible = false;
        if (ch.auraRing) ch.auraRing.visible = false;
        this.chestsOpened++;
        if (this.modeDef.buildEnabled) {
          this.mats.wood += 60;
          this.mats.stone += 40;
          this.mats.metal += 30;
        }
        this.glooWalls = Math.min(this.maxGlooWalls, this.glooWalls + 2);
        if (this.reviveMachines.length > 0) {
          this.player.ffTokens = (this.player.ffTokens ?? 0) + 200;
          this.spawnHitNumber(new THREE.Vector3(ch.x, ch.y + 1.8, ch.z), 200, false, false, '+200 TOKEN');
        }
        this.player.shield = Math.min(this.player.maxShield, this.player.shield + 35);
        const isSniperChestMode =
          this.modeDef.id === 'sniper_battle' ||
          this.modeDef.id === 'one_shot' ||
          this.modeDef.id === 'sniper_arena' ||
          this.modeDef.id === 'ltm';
        const opChestPool = isSniperChestMode ? OP_SNIPER_WEAPON_IDS : OP_OWNER_WEAPON_IDS;
        const lootPool =
          this.modeDef.id === 'sniper_battle'
            ? ['frost_scythe_mythic', 'sniper_void_mythic', 'sniper_frost_precision', 'void_sniper', 'sniper_zenith_epic']
            : ['ar_nova_energy', 'sniper_frost_precision', 'smg_shadow_pulse', 'shotgun_comet_legend', 'sniper_zenith_epic'];
        const lootId = this.isOpOwnerAccount
          ? opChestPool[Math.floor(Math.random() * opChestPool.length)]
          : this.modeDef.id === 'sniper_battle'
            ? lootPool[Math.floor(Math.random() * lootPool.length)]
            : ch.isMythic
              ? MYTHIC_WEAPON_IDS[Math.floor(Math.random() * MYTHIC_WEAPON_IDS.length)]
              : lootPool[Math.floor(Math.random() * lootPool.length)];
        const w = WEAPON_MAP[lootId];
        if (w) {
          const targetSlot = this.isOpOwnerAccount ? 4 : 1;
          this.inventory[targetSlot] = {
            weaponId: w.id,
            ammoInMag: w.magSize,
            reserveAmmo: this.isOpOwnerAccount ? 999 : w.magSize * 4,
          };
          this.selectSlot(targetSlot);
          const holoMat = new THREE.MeshBasicMaterial({ color: RARITY_COLORS[w.rarity].hex, transparent: true, opacity: 0.9 });
          const holo = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.28, 0.2), holoMat);
          holo.position.set(0, 1.35, 0);
          ch.mesh.add(holo);
          ch.holoWeapon = holo;
        }
        yosAudio.playChest();
        this.spawnBurst(ch.x, ch.y + 1.1, ch.z, ch.isMythic ? '#facc15' : '#38bdf8', 22);
        return;
      }
    }

    // Check nearby drivable vehicle
    for (const v of this.vehicles) {
      if (Math.hypot(v.x - this.player.x, v.z - this.player.z) < 4.8) {
        if (v.driverActorId) {
          const prevDriver = this.actors.find((a) => a.id === v.driverActorId);
          if (prevDriver) {
            prevDriver.drivingVehicle = null;
            prevDriver.aiVehicleCooldown = 2.5;
            prevDriver.x = v.x + Math.cos(v.yaw) * 2.4;
            prevDriver.z = v.z - Math.sin(v.yaw) * 2.4;
            prevDriver.y = this.modeDef.isTraining ? 0 : Math.max(WATER_LEVEL + 0.3, groundHeightAt(prevDriver.x, prevDriver.z));
            prevDriver.rig.group.position.set(prevDriver.x, prevDriver.y, prevDriver.z);
            prevDriver.rig.group.visible = true;
          }
          v.driverActorId = null;
        }
        this.activeVehicle = v;
        this.buildMode = false;
        this.editMode = false;
        this.ghostGroup.visible = false;
        this.player.rig.group.visible = false;
        this.playerCrouch = false;
        this.playerProne = false;
        yosAudio.playClick();
        return;
      }
    }
  }

  private tryPlayerAction() {
    if (this.phase !== 'active' && this.phase !== 'gliding' && this.phase !== 'waiting') return;
    if (this.buildMode && this.phase !== 'waiting') {
      this.updateBuildGhost();
      if (this.ghostValid) {
        const matToUse = this.pickAffordableMaterial(this.selectedBuildMaterial);
        if (!matToUse) return;
        this.placeBuildAt(
          this.selectedBuildPiece,
          matToUse,
          this.selectedEditVariant,
          this.ghostSnap.x,
          this.ghostSnap.y,
          this.ghostSnap.z,
          this.getEffectiveBuildYaw(this.selectedBuildPiece),
          0,
          true,
        );
      }
      return;
    }

    if (this.editMode && this.phase !== 'waiting') {
      this.cycleEditOnNearestBuild();
      return;
    }

    const item = this.inventory[this.activeSlot];
    if (!item || this.player.fireCooldown > 0 || this.isReloading) return;
    const def = WEAPON_MAP[item.weaponId];
    if (!def) return;

    const cls = PLAYER_CLASSES.find((c) => c.id === this.save.equipped.classId) ?? PLAYER_CLASSES[0];

    if (def.category === 'heal') {
      if (this.phase === 'waiting') return;
      if (item.ammoInMag <= 0 || this.player.hp >= this.player.maxHp) return;
      item.ammoInMag--;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round((def.healAmount ?? 50) * cls.healBoost));
      this.player.fireCooldown = 0.6;
      yosAudio.playWeapon('heal');
      this.spawnBurst(this.player.x, this.player.y + 1.4, this.player.z, '#4ade80', 10);
      return;
    }

    if (def.category === 'shield') {
      if (this.phase === 'waiting') return;
      if (item.ammoInMag <= 0 || this.player.shield >= this.player.maxShield) return;
      item.ammoInMag--;
      this.player.shield = Math.min(this.player.maxShield, this.player.shield + (def.shieldAmount ?? 50));
      this.player.fireCooldown = 0.6;
      yosAudio.playWeapon('shield');
      this.spawnBurst(this.player.x, this.player.y + 1.4, this.player.z, '#22d3ee', 10);
      return;
    }

    if (def.category === 'mobility') {
      if (this.phase === 'waiting') return;
      if (item.ammoInMag <= 0) return;
      item.ammoInMag--;
      const dir = this.getAimDirectionFromCursor();
      if (def.specialAbility === 'blink_strike') {
        const maxR = this.modeDef.isTraining ? 70 : this.mapRadius - 6;
        let nx = this.player.x + dir.x * 20;
        let nz = this.player.z + dir.z * 20;
        const r = Math.hypot(nx, nz);
        if (r > maxR) {
          nx = (nx / r) * maxR;
          nz = (nz / r) * maxR;
        }
        const startPos = new THREE.Vector3(this.player.x, this.player.y + 1.1, this.player.z);
        this.player.x = nx;
        this.player.z = nz;
        const ground = this.modeDef.isTraining ? 0 : groundHeightAt(nx, nz);
        this.player.y = Math.max(ground + 0.35, this.player.y);
        const endPos = new THREE.Vector3(nx, this.player.y + 1.1, nz);
        this.spawnTracer(startPos, endPos, '#c084fc');
        this.spawnBurst(nx, this.player.y + 1.2, nz, '#c084fc', 18);
        this.player.fireCooldown = 1 / Math.max(0.5, def.fireRate);
        yosAudio.playTimeDash();
        for (const a of this.actors) {
          if (a.isPlayer || !a.alive || a.teamId === 0) continue;
          const d = Math.hypot(a.x - nx, a.z - nz);
          if (d <= 8.0) {
            this.applyDamage(a, def.damage, false, this.player, def.name.en);
            const pushX = d > 0.2 ? (a.x - nx) / d : dir.x;
            const pushZ = d > 0.2 ? (a.z - nz) / d : dir.z;
            a.x += pushX * 3.5;
            a.z += pushZ * 3.5;
            this.spawnBurst(a.x, a.y + 1.2, a.z, '#e879f9', 8);
          }
        }
        return;
      }
      this.player.vx = dir.x * 28;
      this.player.vz = dir.z * 28;
      this.player.vy = 11.5;
      this.player.grounded = false;
      this.player.fireCooldown = 0.7;
      yosAudio.playWeapon('mobility');
      this.spawnBurst(this.player.x, this.player.y + 1, this.player.z, '#ec4899', 10);
      return;
    }

    if (def.category === 'melee') {
      this.player.fireCooldown = 1 / def.fireRate;
      yosAudio.playWeapon('melee');
      if (this.phase === 'waiting') {
        for (const a of this.actors) {
          if (!a.isPlayer && a.rig.group.visible && Math.hypot(a.x - this.player.x, a.z - this.player.z) < 4.5) {
            this.applyDamage(a, def.damage, false, this.player, def.name.en);
            return;
          }
        }
        return;
      }
      // Harvest closest tree/rock/metal
      for (let i = this.harvestNodes.length - 1; i >= 0; i--) {
        const node = this.harvestNodes[i];
        if (Math.hypot(node.x - this.player.x, node.z - this.player.z) < 6.0) {
          node.hp -= 35;
          this.mats[node.material] += 18;
          this.spawnBurst(node.x, node.y + 2, node.z, node.material === 'wood' ? '#b45309' : '#94a3b8', 7);
          yosAudio.playHit(false);
          if (node.hp <= 0) {
            this.scene.remove(node.mesh);
            this.harvestNodes.splice(i, 1);
            const nodeXp = 15;
            this.bonusXp += nodeXp;
            this.callbacks.onLiveXp?.(nodeXp);
            this.spawnXpPopup(new THREE.Vector3(node.x, node.y + 2.2, node.z), nodeXp);
          }
          return;
        }
      }
      // Or hit closest placed build in front/near player (destroy wood/stone/metal structures)
      let bestBuildIdx = -1;
      let bestScore = Infinity;
      const aimDir = this.getAimDirectionFromCursor();
      for (let i = 0; i < this.builds.length; i++) {
        const b = this.builds[i];
        const hd = Math.hypot(b.x - this.player.x, b.z - this.player.z);
        const vd = Math.abs(b.y - this.player.y);
        if (hd < 5.8 && vd < 4.5) {
          const toX = b.x - this.player.x;
          const toZ = b.z - this.player.z;
          const align = hd > 0.2 ? (toX * aimDir.x + toZ * aimDir.z) / hd : 1;
          const score = hd - align * 1.8;
          if (score < bestScore) {
            bestScore = score;
            bestBuildIdx = i;
          }
        }
      }
      if (bestBuildIdx >= 0) {
        this.damageBuildAtIndex(bestBuildIdx, 75, true);
        yosAudio.playHit(false);
        return;
      }
      // Or hit close enemy
      for (const a of this.actors) {
        if (!a.isPlayer && a.alive && a.teamId !== 0 && Math.hypot(a.x - this.player.x, a.z - this.player.z) < 4.8) {
          const sssHit = this.isSssAllowed();
          this.applyDamage(a, sssHit ? Math.round(def.damage * def.headshotMult) : def.damage, sssHit, this.player, def.name.en);
          return;
        }
      }
      return;
    }

    // Ranged firearm
    if (this.activeVehicle) return;
    const kiprActive = this.isKiprActive();
    const infAmmo =
      this.phase === 'waiting' ||
      kiprActive ||
      (this.modeDef.isTraining && this.activeTrainingCodes.has('low_grav_ammo')) ||
      (this.isDevAllowedInCurrentMode() && this.devConfig.infiniteAmmo);
    if (!infAmmo && item.ammoInMag <= 0) {
      this.startReload();
      return;
    }
    if (kiprActive && item.ammoInMag <= 0) {
      item.ammoInMag = Math.max(1, def.magSize);
    }
    if (!infAmmo && item.ammoInMag <= 0 && item.reserveAmmo <= 0) {
      this.acAmmoViolation = true;
    }
    const nowShotMs = performance.now();
    if (this.acLastShotMs > 0) {
      const iv = nowShotMs - this.acLastShotMs;
      if (this.acMinShotIntervalMs === null || iv < this.acMinShotIntervalMs) {
        this.acMinShotIntervalMs = iv;
      }
    }
    this.acLastShotMs = nowShotMs;
    this.acMinAllowedFireMs = Math.max(40, Math.round(1000 / Math.max(1, def.fireRate)));
    this.acMaxAllowedDmg = Math.max(120, Math.round(def.damage * def.headshotMult * (this.modeDef.id === 'one_shot' ? 3.5 : 1.35)));
    if (!infAmmo) item.ammoInMag--;
    const devAllowedShot = this.isDevAllowedInCurrentMode();
    const fireRateBoost = devAllowedShot
      ? THREE.MathUtils.clamp(this.devConfig.fireRateMult || 1, 1, 4) * (this.devConfig.rapidFire ? 1.65 : 1)
      : 1;
    const dmgBoost = devAllowedShot ? THREE.MathUtils.clamp(this.devConfig.damageMult || 1, 1, 5) : 1;
    const godAutoLaser =
      (this.isDevAllowedInCurrentMode() && this.devConfig.autoPlayEnabled) ||
      (this.proBuilderConfig.autoPushEnabled &&
        !this.autoPushForceCancel &&
        Boolean(this.proBuilderConfig.godAutoMode || this.proBuilderConfig.autoHeadshotAim));
    const noRecoilActive = (devAllowedShot && Boolean(this.devConfig.noRecoil)) || godAutoLaser;
    const baseCooldown = 1 / Math.max(0.5, def.fireRate * fireRateBoost);
    this.player.fireCooldown = kiprActive ? Math.min(baseCooldown, 0.12) : Math.max(0.03, baseCooldown);
    this.player.recoilKick = noRecoilActive ? 0 : 1.0;
    this.stickyAimActiveTimer = 0.28;
    this.camCombatTimer = 0.55;
    if (this.phase !== 'waiting') this.shotsFired++;
    if (this.modeDef.isTraining) this.trainingShots++;
    if (!noRecoilActive) {
      this.shakeAmp = Math.min(0.42, this.shakeAmp + def.recoil * 3.2);
      const kickAmt = def.category === 'shotgun' ? 0.045 : def.category === 'sniper' ? 0.052 : 0.016;
      this.camRecoilPitch = Math.min(0.085, this.camRecoilPitch + Math.max(kickAmt, def.recoil * 0.45));
    }
    yosAudio.playWeapon(def.category);

    // KIPR All-in-One: Auto-headshot every alive enemy in range simultaneously + fast weapon cycle!
    if (kiprActive) {
      const muzzleH = this.playerProne ? 0.42 : this.playerCrouch ? 1.12 : 1.52;
      const kStart = new THREE.Vector3(this.player.x, this.player.y + muzzleH, this.player.z);
      const enemyTargets = this.actors.filter(
        (a) => !a.isPlayer && a.alive && a.teamId !== 0,
      );
      const aliveTraining = this.modeDef.isTraining
        ? this.trainingTargets.filter((tt) => tt.alive)
        : [];

      if (enemyTargets.length > 0 || aliveTraining.length > 0) {
        const hsMult = Math.max(2.0, def.headshotMult);
        const dmg = Math.round(def.damage * hsMult * dmgBoost);
        let firstHead: THREE.Vector3 | null = null;
        for (const target of enemyTargets) {
          const headPos = new THREE.Vector3(target.x, target.y + 1.72, target.z);
          if (!firstHead) firstHead = headPos;
          this.spawnTracer(kStart, headPos, '#f43f5e');
          this.shotsHit++;
          this.applyDamage(target, dmg, true, this.player, `KIPR · ${def.name.en}`);
          this.spawnBurst(headPos.x, headPos.y, headPos.z, '#facc15', 8);
        }
        for (const tt of aliveTraining) {
          const headPos = new THREE.Vector3(tt.mesh.position.x, tt.mesh.position.y + 2.6, tt.mesh.position.z);
          if (!firstHead) firstHead = headPos;
          this.spawnTracer(kStart, headPos, '#f43f5e');
          tt.alive = false;
          tt.respawn = this.trainingSubMode === 'aim' ? 1.4 : 2.2;
          tt.mesh.visible = false;
          this.shotsHit++;
          this.trainingHits++;
          this.trainingHeadshots++;
          this.trainingScore += 150;
          yosAudio.playHit(true);
          this.spawnHitNumber(headPos, 150, true, false);
          this.spawnBurst(headPos.x, headPos.y, headPos.z, '#facc15', 8);
        }
        if (firstHead) {
          this.player.yaw = Math.atan2(firstHead.x - kStart.x, firstHead.z - kStart.z);
        }
        this.hitstopTimer = 0.02;
        this.cycleKiprRangedWeapon();
        return;
      }
      this.cycleKiprRangedWeapon();
    }

    // Build ray from visible cursor position directly into 3D scene with stance accuracy!
    const dir = this.getAimDirectionFromCursor();
    const stanceSpread = this.playerProne ? 0.35 : this.playerCrouch ? 0.6 : 1.0;
    const spreadRad = noRecoilActive ? 0 : def.spread * stanceSpread;
    if (spreadRad > 0) {
      dir.x += (Math.random() - 0.5) * spreadRad;
      dir.y += (Math.random() - 0.5) * spreadRad;
      dir.z += (Math.random() - 0.5) * spreadRad;
      dir.normalize();
    }
    const muzzleHeight = this.playerProne ? 0.42 : this.playerCrouch ? 1.12 : 1.52;
    const start = new THREE.Vector3(this.player.x, this.player.y + muzzleHeight, this.player.z);
    // Face player toward shot direction smoothly
    this.player.yaw = Math.atan2(dir.x, dir.z);

    // Dynamic Muzzle Flash & Brass Shell Casing Ejection
    this.muzzleFlashLight.position.set(
      start.x + dir.x * 0.9,
      start.y + 0.05,
      start.z + dir.z * 0.9,
    );
    this.muzzleFlashLight.intensity = 6.0;
    this.muzzleFlashTimer = 0.055;
    if (def.category !== 'explosive' && this.shellParticles.length > 0) {
      const slot = this.shellParticles[this.shellCursor % this.shellParticles.length];
      this.shellCursor++;
      slot.active = true;
      slot.mesh.position.set(start.x, start.y, start.z);
      slot.mesh.scale.setScalar(1);
      slot.mesh.visible = true;
      const rightX = Math.cos(this.player.yaw);
      const rightZ = -Math.sin(this.player.yaw);
      slot.vx = rightX * (2.6 + Math.random() * 1.4);
      slot.vy = 3.1 + Math.random() * 1.2;
      slot.vz = rightZ * (2.6 + Math.random() * 1.4);
      slot.life = 0.48;
    }

    let hitPoint = start.clone().addScaledVector(dir, def.range);
    let hitActor: Actor | null = null;
    let isHeadshot = false;
    let closestT = def.range;

    // Check enemy actors
    for (const a of this.actors) {
      if (a.isPlayer || !a.alive || a.teamId === 0) continue;
      const toActor = _v3A.set(a.x - start.x, 0, a.z - start.z);
      const proj = toActor.x * dir.x + toActor.z * dir.z;
      if (proj < 0 || proj > closestT) continue;
      const px = start.x + dir.x * proj;
      const py = start.y + dir.y * proj;
      const pz = start.z + dir.z * proj;
      const horizDist = Math.hypot(px - a.x, pz - a.z);
      if (horizDist < 1.15 && py >= a.y - 0.3 && py <= a.y + 2.55) {
        closestT = proj;
        hitActor = a;
        isHeadshot = py >= a.y + (this.modeDef.id === 'headshot_only' ? 1.55 : 1.65);
        hitPoint.set(px, py, pz);
      }
    }

    // Check training targets
    let hitTraining: TrainingTarget | null = null;
    if (this.modeDef.isTraining) {
      for (const tt of this.trainingTargets) {
        if (!tt.alive) continue;
        const dx = tt.mesh.position.x - start.x;
        const dz = tt.mesh.position.z - start.z;
        const proj = dx * dir.x + dz * dir.z;
        if (proj < 0 || proj > closestT) continue;
        const px = start.x + dir.x * proj;
        const py = start.y + dir.y * proj;
        const pz = start.z + dir.z * proj;
        if (Math.hypot(px - tt.mesh.position.x, pz - tt.mesh.position.z) < 1.2 && py >= 0.8 && py <= 3.25) {
          closestT = proj;
          hitTraining = tt;
          isHeadshot = py >= 2.25;
          hitPoint.set(px, py, pz);
        }
      }
    }

    // Check placed builds (walls block bullets unless shooting through opening, wallbang, or pierce_builds mythic!)
    let hitBuildIndex = -1;
    if (!(devAllowedShot && this.devConfig.wallbang) && def.specialAbility !== 'pierce_builds') {
      for (let i = 0; i < this.builds.length; i++) {
        const hitT = this.raycastBuildPiece(this.builds[i], start, dir, closestT);
        if (hitT !== null && hitT < closestT) {
          closestT = hitT;
          hitBuildIndex = i;
          hitActor = null;
          hitTraining = null;
          isHeadshot = false;
          hitPoint.copy(start).addScaledVector(dir, hitT);
        }
      }
    }

    // SSS Mode: Wherever you shoot, force a Headshot onto any opponent!
    if (this.isSssAllowed()) {
      if (hitActor) {
        isHeadshot = true;
        hitPoint.set(hitActor.x, hitActor.y + 1.72, hitActor.z);
      } else if (hitTraining) {
        isHeadshot = true;
        hitPoint.set(hitTraining.mesh.position.x, hitTraining.mesh.position.y + 2.6, hitTraining.mesh.position.z);
      } else {
        let bestActor: Actor | null = null;
        let bestDist = Infinity;
        for (const a of this.actors) {
          if (a.isPlayer || !a.alive || a.teamId === 0) continue;
          const d = Math.hypot(a.x - this.player.x, a.z - this.player.z);
          if (d <= Math.max(160, def.range) && d < bestDist) {
            bestDist = d;
            bestActor = a;
          }
        }
        if (bestActor) {
          hitBuildIndex = -1;
          hitActor = bestActor;
          isHeadshot = true;
          hitPoint.set(bestActor.x, bestActor.y + 1.72, bestActor.z);
        } else if (this.modeDef.isTraining) {
          let bestTt: TrainingTarget | null = null;
          let bestTtDist = Infinity;
          for (const tt of this.trainingTargets) {
            if (!tt.alive) continue;
            const d = Math.hypot(tt.mesh.position.x - this.player.x, tt.mesh.position.z - this.player.z);
            if (d < bestTtDist) {
              bestTtDist = d;
              bestTt = tt;
            }
          }
          if (bestTt) {
            hitBuildIndex = -1;
            hitTraining = bestTt;
            isHeadshot = true;
            hitPoint.set(bestTt.mesh.position.x, bestTt.mesh.position.y + 2.6, bestTt.mesh.position.z);
          }
        }
      }
    }

    // Spawn luminous weapon tracer & broadcast to squadmates
    const tracerCol = RARITY_COLORS[def.rarity].hex;
    this.spawnTracer(start, hitPoint, tracerCol);
    if (squadClient.getState().room) {
      squadClient.sendShot(start.x, start.y, start.z, hitPoint.x, hitPoint.y, hitPoint.z, tracerCol);
    }

    if (hitBuildIndex >= 0 && def.category !== 'explosive') {
      const hitBuild = this.builds[hitBuildIndex];
      const sparkColor = hitBuild.isGlooWall
        ? '#38bdf8'
        : hitBuild.material === 'wood'
          ? '#d97706'
          : hitBuild.material === 'stone'
            ? '#cbd5e1'
            : '#22d3ee';
      this.spawnBurst(hitPoint.x, hitPoint.y, hitPoint.z, sparkColor, hitBuild.isGlooWall ? 9 : 7);
      this.damageBuildAtIndex(hitBuildIndex, Math.round(def.damage * 0.85), true);
      yosAudio.playHit(false);
      if (item.ammoInMag === 0) this.startReload();
      return;
    }

    if (hitTraining) {
      hitTraining.alive = false;
      hitTraining.respawn = this.trainingSubMode === 'aim' ? 1.8 : 2.8;
      hitTraining.mesh.visible = false;
      this.shotsHit++;
      this.trainingHits++;
      if (isHeadshot) this.trainingHeadshots++;
      this.trainingScore += isHeadshot ? 150 : 100;
      yosAudio.playHit(isHeadshot);
      this.spawnHitNumber(hitPoint, isHeadshot ? 150 : 100, isHeadshot, false);
      this.spawnBurst(hitPoint.x, hitPoint.y, hitPoint.z, isHeadshot ? '#facc15' : '#ec4899', 10);
      return;
    }

    if (def.category === 'explosive' && def.blastRadius) {
      yosAudio.playExplosion();
      this.spawnBurst(hitPoint.x, hitPoint.y, hitPoint.z, '#f97316', 22);
      this.shakeAmp = Math.max(this.shakeAmp, 0.55);
      const blastIds = this.builds
        .filter((b) => Math.hypot(b.x - hitPoint.x, b.z - hitPoint.z) < def.blastRadius!)
        .map((b) => b.id);
      for (const bid of blastIds) {
        const bIdx = this.builds.findIndex((b) => b.id === bid);
        if (bIdx >= 0) {
          this.damageBuildAtIndex(bIdx, def.damage * 2, true);
        }
      }
      if (def.specialAbility === 'vortex_pull') {
        this.spawnBurst(hitPoint.x, hitPoint.y + 0.5, hitPoint.z, '#a855f7', 26);
        for (const a of this.actors) {
          if (!a.isPlayer && a.alive && a.teamId !== 0) {
            const d = Math.hypot(a.x - hitPoint.x, a.z - hitPoint.z);
            if (d > 1.2 && d < (def.blastRadius ?? 12.5) + 4) {
              const pull = 0.62;
              a.x = THREE.MathUtils.lerp(a.x, hitPoint.x, pull);
              a.z = THREE.MathUtils.lerp(a.z, hitPoint.z, pull);
            }
          }
        }
      }
      for (const a of this.actors) {
        if (!a.isPlayer && a.alive && a.teamId !== 0) {
          const d = Math.hypot(a.x - hitPoint.x, a.z - hitPoint.z);
          if (d < def.blastRadius) {
            this.applyDamage(
              a,
              Math.round(def.damage * (1 - (d / def.blastRadius) * 0.5) * dmgBoost),
              false,
              this.player,
              def.name.en,
            );
          }
        }
      }
      return;
    }

    // Check breakable architectural glass storefronts / windows (physics shattering!)
    for (const gp of this.destructibleGlass) {
      if (gp.broken) continue;
      const distSq = (gp.x - start.x) ** 2 + (gp.z - start.z) ** 2;
      if (distSq > closestT * closestT) continue;
      const t = ((gp.x - start.x) * dir.x + (gp.y - start.y) * dir.y + (gp.z - start.z) * dir.z);
      if (t <= 0 || t >= closestT) continue;
      const px = start.x + dir.x * t;
      const py = start.y + dir.y * t;
      const pz = start.z + dir.z * t;
      if (Math.abs(px - gp.x) <= gp.hw + 0.35 && Math.abs(py - gp.y) <= gp.hh + 0.35 && Math.abs(pz - gp.z) <= gp.hd + 0.35) {
        gp.broken = true;
        gp.mesh.visible = false;
        this.spawnBurst(px, py, pz, '#a5f3fc', 18);
        yosAudio.playHit(false);
        break;
      }
    }

    if (hitActor) {
      let dmg = Math.round(def.damage * (isHeadshot ? def.headshotMult : 1) * dmgBoost);
      if (def.specialAbility === 'shield_breaker' && hitActor.shield > 0) {
        dmg = Math.round(dmg * 1.4);
      }
      if (this.modeDef.id === 'headshot_only' && !isHeadshot) {
        this.applyDamage(hitActor, dmg, false, this.player, def.name.en);
        this.spawnBurst(hitPoint.x, hitPoint.y, hitPoint.z, '#94a3b8', 5);
      } else {
        this.shotsHit++;
        this.applyDamage(hitActor, dmg, isHeadshot, this.player, def.name.en);
        this.applyMythicAbility(def, hitActor, hitPoint, dmg, this.player);
        this.spawnBurst(hitPoint.x, hitPoint.y, hitPoint.z, isHeadshot ? '#facc15' : '#38bdf8', 9);
        if (isHeadshot) this.hitstopTimer = 0.032;
      }
    } else if (!this.modeDef.isTraining) {
      // Realistic bullet surface impact sparks on terrain or concrete towers
      for (let step = 8; step < Math.min(closestT, 120); step += 4) {
        const sx = start.x + dir.x * step;
        const sy = start.y + dir.y * step;
        const sz = start.z + dir.z * step;
        const gy = groundHeightAt(sx, sz);
        if (sy <= gy + 0.15) {
          this.spawnBurst(sx, gy + 0.12, sz, '#cbd5e1', 5);
          break;
        }
      }
    }

    if (item.ammoInMag === 0) this.startReload();
  }

  private isBuildGrounded(b: PlacedBuild): boolean {
    if (b.isGlooWall) return true;
    const terrainY = this.modeDef.isTraining ? 0 : Math.max(WATER_LEVEL + 0.5, groundHeightAt(b.x, b.z));
    return b.y <= terrainY + 0.85;
  }

  private areBuildsConnected(a: PlacedBuild, b: PlacedBuild): boolean {
    const dx = Math.abs(a.x - b.x);
    const dz = Math.abs(a.z - b.z);
    if (Math.hypot(dx, dz) > 4.45) return false;

    const dy = b.y - a.y;
    if (Math.abs(dy) <= 1.25) return true;

    const low = a.y < b.y ? a : b;
    const high = a.y < b.y ? b : a;
    const levelDiff = high.y - low.y;
    if ((low.type === 'ramp' || low.type === 'wall') && Math.abs(levelDiff - 3.4) <= 1.15) {
      return true;
    }
    return false;
  }

  private pruneUnsupportedBuilds(): number {
    const n = this.builds.length;
    if (n === 0) return 0;

    const supported = new Array<boolean>(n).fill(false);
    const queue: number[] = [];
    for (let i = 0; i < n; i++) {
      if (this.isBuildGrounded(this.builds[i])) {
        supported[i] = true;
        queue.push(i);
      }
    }

    let head = 0;
    while (head < queue.length) {
      const u = queue[head++];
      const bu = this.builds[u];
      for (let v = 0; v < n; v++) {
        if (supported[v]) continue;
        if (this.areBuildsConnected(bu, this.builds[v])) {
          supported[v] = true;
          queue.push(v);
        }
      }
    }

    let collapsed = 0;
    for (let i = n - 1; i >= 0; i--) {
      if (!supported[i]) {
        const b = this.builds[i];
        this.spawnBurst(b.x, b.y + 1.2, b.z, b.material === 'wood' ? '#d97706' : b.material === 'stone' ? '#cbd5e1' : '#38bdf8', 10);
        this.scene.remove(b.mesh);
        this.builds.splice(i, 1);
        collapsed++;
      }
    }
    return collapsed;
  }

  private damageBuildAtIndex(idx: number, dmg: number, fromPlayer = false) {
    const b = this.builds[idx];
    if (!b) return;
    b.hp -= dmg;
    if (b.isGlooWall && b.hp > 0) {
      const ratio = Math.max(0.32, b.hp / b.maxHp);
      b.mesh.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial && child.material.transparent) {
          child.material.opacity = 0.45 + ratio * 0.43;
        }
      });
    }
    if (b.hp <= 0) {
      const bx = b.x;
      const by = b.y;
      const bz = b.z;
      const wasColored = Boolean(b.isColored);
      this.spawnBurst(
        bx,
        by + 1.5,
        bz,
        b.isGlooWall ? '#bae6fd' : b.colorHex ?? (b.material === 'wood' ? '#b45309' : '#94a3b8'),
        b.isGlooWall ? 18 : 12,
      );
      this.scene.remove(b.mesh);
      this.builds.splice(idx, 1);
      if (fromPlayer && squadClient.getState().room) {
        squadClient.sendBuild({
          op: 'destroy',
          id: b.id,
          type: b.type,
          material: b.material,
          edit: b.edit,
          x: bx,
          y: by,
          z: bz,
          rotY: b.rotY,
        });
      }

      // Collapse any connected floors/structures that lost ground support!
      const collapsed = this.pruneUnsupportedBuilds();

      if (fromPlayer) {
        const totalBroken = 1 + collapsed;
        this.buildsDestroyed += totalBroken;
        const mult = wasColored || (this.modeDef.isTraining && this.activeTrainingCodes.has('colored_100xp')) ? 100 : 1;
        const xpGain = (15 + collapsed * 20) * mult;
        this.bonusXp += xpGain;
        this.callbacks.onLiveXp?.(xpGain);
        this.spawnXpPopup(new THREE.Vector3(bx, by + 2.2, bz), xpGain);
        if (collapsed > 0 || mult > 1) {
          yosAudio.playChest();
        }
      }

      if (this.modeDef.isCreative && this.callbacks.onCreativeSave) {
        this.callbacks.onCreativeSave(
          this.builds.slice(-120).map((item) => ({
            type: item.type,
            material: item.material,
            edit: item.edit,
            x: item.x,
            y: item.y,
            z: item.z,
            rotY: item.rotY,
          })),
        );
      }
    }
  }

  private raycastBuildPiece(b: PlacedBuild, origin: THREE.Vector3, dir: THREE.Vector3, maxT: number): number | null {
    const rdx = b.x - origin.x;
    const rdz = b.z - origin.z;
    const limit = maxT + 4.5;
    if (rdx * rdx + rdz * rdz > limit * limit) return null;

    // Transform ray origin & direction into build's local space (exact inverse of Three.js rotation.y = b.rotY)
    const cos = b.cosPos;
    const sin = b.sinPos;
    const ox = -rdx;
    const oz = -rdz;
    const lox = ox * cos - oz * sin;
    const loy = origin.y - b.y;
    const loz = ox * sin + oz * cos;

    const ldx = dir.x * cos - dir.z * sin;
    const ldy = dir.y;
    const ldz = dir.x * sin + dir.z * cos;

    if (b.type === 'wall') {
      if (b.isGlooWall) {
        const minT = 0.04;
        let bestT: number | null = null;
        // Central shield slab (z = 0, width 2.75m, height 3.45m)
        if (Math.abs(ldz) >= 0.0001) {
          const t = -loz / ldz;
          if (t >= minT && t <= maxT) {
            const hx = lox + ldx * t;
            const hy = loy + ldy * t;
            if (Math.abs(hx) <= 1.48 && hy >= -0.6 && hy <= 3.55) {
              bestT = t;
            }
          }
        }
        // Angled protective side wings matching createGlooWallMesh (leftWing/rightWing)
        for (const side of [-1, 1] as const) {
          const wx = side * 1.78;
          const wz = 0.34;
          const wingAngle = -side * 0.46; // left(-1): +0.46, right(+1): -0.46
          const wc = Math.cos(wingAngle);
          const ws = Math.sin(wingAngle);
          const wox = lox - wx;
          const woz = loz - wz;
          const localOx = wox * wc - woz * ws;
          const localOz = wox * ws + woz * wc;
          const localDx = ldx * wc - ldz * ws;
          const localDz = ldx * ws + ldz * wc;
          if (Math.abs(localDz) >= 0.0001) {
            const t = -localOz / localDz;
            if (t >= minT && t <= maxT && (bestT === null || t < bestT)) {
              const hx = localOx + localDx * t;
              const hy = loy + ldy * t;
              if (Math.abs(hx) <= 0.85 && hy >= -0.6 && hy <= 3.35) {
                bestT = t;
              }
            }
          }
        }
        return bestT;
      }
      if (Math.abs(ldz) < 0.0001) return null;
      const t = -loz / ldz;
      if (t < 0.25 || t > maxT) return null;
      const hx = lox + ldx * t;
      const hy = loy + ldy * t;
      if (Math.abs(hx) > 2.05 || hy < -0.1 || hy > 3.45) return null;
      if (b.edit === 'window' && Math.abs(hx) < 0.72 && hy > 1.1 && hy < 2.5) return null;
      if (b.edit === 'door' && Math.abs(hx) < 0.68 && hy < 2.3) return null;
      if (b.edit === 'arch' && Math.abs(hx) < 1.12 && hy < 2.55) return null;
      if (b.edit === 'half' && hy > 1.55) return null;
      return t;
    }

    if (b.type === 'floor') {
      if (Math.abs(ldy) < 0.0001) return null;
      const t = (0.28 - loy) / ldy;
      if (t < 0.25 || t > maxT) return null;
      const hx = lox + ldx * t;
      const hz = loz + ldz * t;
      if (Math.abs(hx) <= 2.05 && Math.abs(hz) <= 2.05) return t;
    }

    if (b.type === 'ramp') {
      const denom = ldy - 0.85 * ldz;
      if (Math.abs(denom) < 0.0001) return null;
      const t = (0.85 * loz + 1.84 - loy) / denom;
      if (t < 0.25 || t > maxT) return null;
      const hx = lox + ldx * t;
      const hz = loz + ldz * t;
      if (Math.abs(hx) <= 2.08 && Math.abs(hz) <= 2.08) return t;
    }

    if (b.type === 'roof') {
      if (Math.abs(ldy) < 0.0001) return null;
      const t = (0.82 - loy) / ldy;
      if (t < 0.25 || t > maxT) return null;
      const hx = lox + ldx * t;
      const hz = loz + ldz * t;
      if (Math.abs(hx) <= 2.05 && Math.abs(hz) <= 2.05) return t;
    }

    return null;
  }

  private getSupportHeightAt(x: number, z: number, currentY: number): number {
    let supportY = this.modeDef.isTraining ? 0 : Math.max(WATER_LEVEL + 0.5, groundHeightAt(x, z));
    for (const plat of this.walkablePlatforms) {
      if (Math.abs(x - plat.x) > plat.hw + 2.5 || Math.abs(z - plat.z) > plat.hd + 2.5) continue;
      const cos = Math.cos(-plat.rotY);
      const sin = Math.sin(-plat.rotY);
      const rx = x - plat.x;
      const rz = z - plat.z;
      const lx = rx * cos - rz * sin;
      const lz = rx * sin + rz * cos;
      if (Math.abs(lx) <= plat.hw && Math.abs(lz) <= plat.hd) {
        if (plat.topY <= currentY + 1.65 && plat.topY > supportY) {
          supportY = plat.topY;
        }
      }
    }
    const stepUp = 0.78;
    for (const b of this.builds) {
      const rx = x - b.x;
      const rz = z - b.z;
      if (rx > 3.2 || rx < -3.2 || rz > 3.2 || rz < -3.2) continue;
      const cos = b.cosPos;
      const sin = b.sinPos;
      const lx = rx * cos - rz * sin;
      const lz = rx * sin + rz * cos;

      if (b.type === 'floor') {
        if (Math.abs(lx) <= 2.15 && Math.abs(lz) <= 2.15) {
          const top = b.y + 0.28;
          if (top <= currentY + stepUp && top > supportY) supportY = top;
        }
      } else if (b.type === 'ramp') {
        if (Math.abs(lx) <= 2.15 && Math.abs(lz) <= 2.15) {
          // Ramp mesh rotated -atan2(3.4, 4.0) rises toward +lz
          const frac = THREE.MathUtils.clamp((lz + 2.0) / 4.0, 0, 1);
          const top = b.y + frac * 3.4 + 0.14;
          if (top <= currentY + stepUp && top > supportY) supportY = top;
        }
      } else if (b.type === 'roof') {
        if (Math.abs(lx) <= 2.15 && Math.abs(lz) <= 2.15) {
          const d = Math.max(Math.abs(lx), Math.abs(lz));
          const top = b.y + Math.max(0, 1 - d / 2.2) * 1.65;
          if (top <= currentY + stepUp && top > supportY) supportY = top;
        }
      } else if (b.type === 'wall') {
        const halfWallW = b.isGlooWall ? 2.35 : 2.0;
        if (Math.abs(lx) <= halfWallW && Math.abs(lz) <= 0.48) {
          const top = b.edit === 'half' ? b.y + 1.55 : b.y + 3.4;
          if (top <= currentY + stepUp && top > supportY) supportY = top;
        }
      }
    }
    return supportY;
  }

  private getCeilingHeightAt(x: number, z: number, prevY: number): number {
    let ceilingY = Infinity;
    for (const b of this.builds) {
      if (b.type !== 'floor' && b.type !== 'ramp' && b.type !== 'roof') continue;
      const rx = x - b.x;
      const rz = z - b.z;
      if (rx > 3.1 || rx < -3.1 || rz > 3.1 || rz < -3.1) continue;
      const cos = b.cosPos;
      const sin = b.sinPos;
      const lx = rx * cos - rz * sin;
      const lz = rx * sin + rz * cos;
      if (Math.abs(lx) > 2.08 || Math.abs(lz) > 2.08) continue;

      let bottom = Infinity;
      if (b.type === 'floor') {
        bottom = b.y;
      } else if (b.type === 'ramp') {
        const frac = THREE.MathUtils.clamp((lz + 2.0) / 4.0, 0, 1);
        bottom = b.y + frac * 3.4 - 0.16;
      } else if (b.type === 'roof') {
        bottom = b.y;
      }

      if (prevY + 1.72 <= bottom + 0.32 && bottom < ceilingY) {
        ceilingY = bottom;
      }
    }
    return ceilingY;
  }

  private resolveBuildOnlyCollisions(actor: { x: number; y: number; z: number }, prevX: number, prevZ: number, actorRadius = 0.58) {
    if (this.builds.length === 0) return;
    const maxReach = 3.5 + actorRadius;
    for (let pass = 0; pass < 2; pass++) {
      for (const b of this.builds) {
        const rx = actor.x - b.x;
        const rz = actor.z - b.z;
        if (rx > maxReach || rx < -maxReach || rz > maxReach || rz < -maxReach) continue;
        if (b.type === 'wall') {
          const wallTop = b.isGlooWall ? b.y + 3.45 : b.edit === 'half' ? b.y + 1.52 : b.y + 3.35;
          const wallBottom = b.isGlooWall ? b.y - 0.55 : b.y;
          if (actor.y >= wallTop - 0.18 || actor.y + 1.75 <= wallBottom) continue;

          // Exact inverse of Three.js rotation.y = b.rotY
          const cos = b.cosPos;
          const sin = b.sinPos;
          let lx = rx * cos - rz * sin;
          let lz = rx * sin + rz * cos;

          const halfW = (b.isGlooWall ? 2.48 : 2.0) + actorRadius * 0.65;
          const minLz = -(b.isGlooWall ? 0.34 : 0.18) - actorRadius;
          const maxLz = (b.isGlooWall ? (Math.abs(lx) > 1.2 ? 0.72 : 0.34) : 0.18) + actorRadius;
          if (Math.abs(lx) >= halfW || lz <= minLz || lz >= maxLz) continue;

          // Allow walking through edited doorway & arch openings
          if (b.edit === 'door' && Math.abs(lx) < 0.62 && actor.y < b.y + 2.2) continue;
          if (b.edit === 'arch' && Math.abs(lx) < 1.06 && actor.y < b.y + 2.45) continue;

          const prx = prevX - b.x;
          const prz = prevZ - b.z;
          const plx = prx * cos - prz * sin;
          const plz = prx * sin + prz * cos;
          if (b.isGlooWall && Math.abs(plx) >= halfW - 0.18) {
            lx = (plx >= 0 ? 1 : -1) * halfW;
          } else {
            lz = plz >= 0 ? maxLz : minLz;
          }

          // Exact forward Three.js rotation.y = b.rotY
          actor.x = b.x + lx * cos + lz * sin;
          actor.z = b.z - lx * sin + lz * cos;
        } else if (b.type === 'ramp') {
          const cos = b.cosPos;
          const sin = b.sinPos;
          let lx = rx * cos - rz * sin;
          let lz = rx * sin + rz * cos;

          const halfW = 2.0 + actorRadius * 0.75;
          const halfL = 2.0 + actorRadius * 0.75;
          if (Math.abs(lx) >= halfW || Math.abs(lz) >= halfL) continue;

          const frac = THREE.MathUtils.clamp((lz + 2.0) / 4.0, 0, 1);
          const rampTop = b.y + frac * 3.4 + 0.14;
          const rampBottom = rampTop - 0.34;

          // Allow walking/climbing on top OR walking freely under high overhang where headroom >= 1.72m
          if (actor.y >= rampTop - 0.78 || actor.y + 1.72 <= rampBottom) continue;

          const prx = prevX - b.x;
          const prz = prevZ - b.z;
          const plx = prx * cos - prz * sin;
          const plz = prx * sin + prz * cos;

          if (Math.abs(plx) >= halfW - 0.18) {
            lx = (plx >= 0 ? 1 : -1) * halfW;
          } else if (plz >= halfL - 0.18) {
            lz = halfL;
          } else if (plz <= -halfL + 0.18) {
            lz = -halfL;
          } else {
            // Actor walked from under the high overhang into the sloped underside: slide along safeLz
            const safeLz = ((actor.y + 1.92 - b.y) / 3.4) * 4.0 - 2.0;
            if (safeLz <= halfL) {
              lz = Math.max(lz, Math.min(halfL, safeLz));
            } else {
              lx = (plx >= 0 ? 1 : -1) * halfW;
            }
          }

          actor.x = b.x + lx * cos + lz * sin;
          actor.z = b.z - lx * sin + lz * cos;
        }
      }
    }
  }

  private resolveSolidCollisions(actor: { id?: string; x: number; y: number; z: number }, prevX: number, prevZ: number, actorRadius = 0.58) {
    // Run 2 resolution passes so ramp + wall corners cannot push actors through each other
    this.resolveBuildOnlyCollisions(actor, prevX, prevZ, actorRadius);

    // 2. Harvest nodes (tree trunks, boulders, metal crates) with fast AABB reject
    const nodeLimit = 1.85 + actorRadius;
    for (const node of this.harvestNodes) {
      if (actor.y > node.y + 2.8) continue;
      const dx = actor.x - node.x;
      const dz = actor.z - node.z;
      if (dx > nodeLimit || dx < -nodeLimit || dz > nodeLimit || dz < -nodeLimit) continue;
      const nodeRadius = node.material === 'wood' ? 0.68 : node.material === 'stone' ? 1.55 : 1.75;
      const minDist = nodeRadius + actorRadius;
      const dist = Math.hypot(dx, dz);
      if (dist < minDist) {
        if (dist > 0.001) {
          actor.x = node.x + (dx / dist) * minDist;
          actor.z = node.z + (dz / dist) * minDist;
        } else {
          actor.x = node.x + minDist;
        }
      }
    }

    // 3. Solid urban skyscrapers, airbase hangars, & shipping containers
    for (const obs of this.solidObstacles) {
      if (actor.y >= obs.topY - 0.2) continue;
      const halfW = obs.hw + actorRadius;
      const halfD = obs.hd + actorRadius;
      const dx = actor.x - obs.x;
      const dz = actor.z - obs.z;
      if (Math.abs(dx) < halfW && Math.abs(dz) < halfD) {
        const penX = halfW - Math.abs(dx);
        const penZ = halfD - Math.abs(dz);
        if (penX < penZ) {
          actor.x = obs.x + (dx >= 0 ? halfW : -halfW);
        } else {
          actor.z = obs.z + (dz >= 0 ? halfD : -halfD);
        }
      }
    }

    // 4. Parked vehicles
    for (const v of this.vehicles) {
      if (v === actor) continue;
      if (this.activeVehicle === v && actor === this.player) continue;
      if (v.driverActorId && actor.id === v.driverActorId) continue;
      const minDist = v.radius + actorRadius;
      const dx = actor.x - v.x;
      const dz = actor.z - v.z;
      if (dx > minDist || dx < -minDist || dz > minDist || dz < -minDist) continue;
      const dist = Math.hypot(dx, dz);
      if (dist < minDist) {
        if (dist > 0.001) {
          actor.x = v.x + (dx / dist) * minDist;
          actor.z = v.z + (dz / dist) * minDist;
        } else {
          actor.x = v.x + minDist;
        }
      }
    }
  }

  private getEffectiveBuildYaw(piece: BuildPieceType): number {
    if (piece === 'wall' || piece === 'ramp') {
      const snapCamYaw = Math.round(this.camYaw / (Math.PI / 2)) * (Math.PI / 2);
      return snapCamYaw + Math.PI + this.buildYaw;
    }
    return this.buildYaw;
  }

  private hasIdenticalBuildAt(type: BuildPieceType, x: number, y: number, z: number, rotY: number): boolean {
    for (const b of this.builds) {
      if (b.type !== type) continue;
      if (Math.abs(b.x - x) > 0.25 || Math.abs(b.y - y) > 0.25 || Math.abs(b.z - z) > 0.25) continue;
      if (type === 'floor' || type === 'roof') return true;
      if (type === 'wall' && Math.abs(Math.sin(b.rotY - rotY)) < 0.15) return true;
      if (type === 'ramp' && Math.abs(Math.cos(b.rotY - rotY)) > 0.85) return true;
    }
    return false;
  }

  private findStandingBuild(): PlacedBuild | null {
    let best: PlacedBuild | null = null;
    let bestDiff = 0.95;
    for (const b of this.builds) {
      const rx = this.player.x - b.x;
      const rz = this.player.z - b.z;
      if (rx > 3.4 || rx < -3.4 || rz > 3.4 || rz < -3.4) continue;
      const cos = b.cosPos;
      const sin = b.sinPos;
      const lx = rx * cos - rz * sin;
      const lz = rx * sin + rz * cos;

      let surfaceY: number | null = null;
      if (b.type === 'floor' && Math.abs(lx) <= 2.35 && Math.abs(lz) <= 2.35) {
        surfaceY = b.y + 0.28;
      } else if (b.type === 'ramp' && Math.abs(lx) <= 2.35 && Math.abs(lz) <= 2.35) {
        const frac = THREE.MathUtils.clamp((lz + 2.0) / 4.0, 0, 1);
        surfaceY = b.y + frac * 3.4 + 0.14;
      } else if (b.type === 'roof' && Math.abs(lx) <= 2.35 && Math.abs(lz) <= 2.35) {
        const d = Math.max(Math.abs(lx), Math.abs(lz));
        surfaceY = b.y + Math.max(0, 1 - d / 2.2) * 1.65;
      } else if (b.type === 'wall' && Math.abs(lx) <= 2.15 && Math.abs(lz) <= 0.65) {
        surfaceY = b.edit === 'half' ? b.y + 1.55 : b.y + 3.4;
      }
      if (surfaceY !== null) {
        const diff = Math.abs(this.player.y - surfaceY);
        if (diff <= bestDiff) {
          bestDiff = diff;
          best = b;
        }
      }
    }
    return best;
  }

  private updateBuildGhost() {
    const standing = this.findStandingBuild();
    const playerTerrainY = this.modeDef.isTraining ? 0 : Math.max(WATER_LEVEL + 0.5, groundHeightAt(this.player.x, this.player.z));
    let targetLevelY = playerTerrainY;

    if (standing) {
      if (standing.type === 'ramp') {
        const cos = Math.cos(-standing.rotY);
        const sin = Math.sin(-standing.rotY);
        const rx = this.player.x - standing.x;
        const rz = this.player.z - standing.z;
        const lz = rx * sin + rz * cos;
        const frac = THREE.MathUtils.clamp((lz + 2.0) / 4.0, 0, 1);

        if (this.selectedBuildPiece === 'wall') {
          targetLevelY = frac >= 0.45 || this.player.y >= standing.y + 1.55 ? standing.y + 3.4 : standing.y;
        } else {
          // Floors, roofs, and next ramps snap to the upper platform level once climbing up the ramp
          targetLevelY = frac >= 0.2 || this.player.y >= standing.y + 0.7 ? standing.y + 3.4 : standing.y;
        }
      } else if (standing.type === 'wall') {
        targetLevelY = standing.edit === 'half' ? standing.y + 1.55 : standing.y + 3.4;
      } else {
        targetLevelY = standing.y;
      }
    } else {
      let anchorY = playerTerrainY;
      let bestDist = 6.5;
      for (const b of this.builds) {
        const d = Math.hypot(b.x - this.player.x, b.z - this.player.z);
        if (d < bestDist) {
          bestDist = d;
          anchorY = b.y;
        }
      }
      if (this.player.y > anchorY + 1.05) {
        targetLevelY = anchorY + Math.round((this.player.y - anchorY) / 3.4) * 3.4;
      } else {
        targetLevelY = anchorY;
      }
    }

    _ndc.x = (this.cursorX / Math.max(1, this.container.clientWidth)) * 2 - 1;
    _ndc.y = -(this.cursorY / Math.max(1, this.container.clientHeight)) * 2 + 1;
    _raycaster.setFromCamera(_ndc, this.camera);

    let dx = -Math.sin(this.camYaw) * 3.9;
    let dz = -Math.cos(this.camYaw) * 3.9;
    if (_raycaster.ray.direction.y < -0.05) {
      const t = (targetLevelY - _raycaster.ray.origin.y) / _raycaster.ray.direction.y;
      if (t > 0 && t < 180) {
        const hx = _raycaster.ray.origin.x + _raycaster.ray.direction.x * t;
        const hz = _raycaster.ray.origin.z + _raycaster.ray.direction.z * t;
        dx = hx - this.player.x;
        dz = hz - this.player.z;
        const len = Math.hypot(dx, dz);
        const maxReach = 5.4;
        if (len > maxReach) {
          dx = (dx / len) * maxReach;
          dz = (dz / len) * maxReach;
        }
      }
    } else {
      const hLen = Math.hypot(_raycaster.ray.direction.x, _raycaster.ray.direction.z);
      if (hLen > 0.01) {
        dx = (_raycaster.ray.direction.x / hLen) * 3.9;
        dz = (_raycaster.ray.direction.z / hLen) * 3.9;
      }
    }

    const gx = Math.round((this.player.x + dx) / 4) * 4;
    const gz = Math.round((this.player.z + dz) / 4) * 4;
    const terrainY = this.modeDef.isTraining ? 0 : Math.max(WATER_LEVEL + 0.5, groundHeightAt(gx, gz));
    const gy = !standing && this.player.y <= terrainY + 1.05 && Math.abs(targetLevelY - terrainY) < 1.5
      ? terrainY
      : Math.max(terrainY, targetLevelY);

    const rotY = this.getEffectiveBuildYaw(this.selectedBuildPiece);
    const hasMats = this.hasAnyBuildMaterial();
    const duplicate = this.hasIdenticalBuildAt(this.selectedBuildPiece, gx, gy, gz, rotY);

    this.ghostSnap = { x: gx, y: gy, z: gz };
    this.ghostGroup.position.set(gx, gy, gz);
    this.ghostGroup.rotation.y = rotY;
    this.ghostValid = hasMats && !duplicate;
    if (!this.ghostValid) {
      this.ghostMat.color.set('#ef4444');
    } else if (this.modeDef.isTraining && this.activeTrainingCodes.has('colored_100xp')) {
      const RAINBOW = ['#ef4444', '#f59e0b', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7', '#ec4899'];
      this.ghostMat.color.set(RAINBOW[this.coloredBuildIndex % RAINBOW.length]);
    } else {
      this.ghostMat.color.set('#22d3ee');
    }
  }

  public setDevState(authenticated: boolean, cfg: DevPanelConfig) {
    this.devAuthenticated = authenticated;
    this.devConfig = authenticated ? { ...cfg } : { ...DEFAULT_DEV_PANEL_CONFIG };
    if (!authenticated) {
      this.aimbotLockedName = null;
    }
  }

  public spawnTestBots(count = 3) {
    if (!this.isDevAllowedInCurrentMode()) return;
    const skinPool = ['skin_nox_core', 'skin_solar_valkyrie', 'skin_phantom_echo', 'skin_aqua_drift', 'skin_titan_forge'];
    const actualCount = Math.max(1, Math.min(5, count));
    for (let i = 0; i < actualCount; i++) {
      const ang = (i / actualCount) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 14 + Math.random() * 14;
      const bx = this.player.x + Math.cos(ang) * dist;
      const bz = this.player.z + Math.sin(ang) * dist;
      const by = this.modeDef.isTraining ? 0 : groundHeightAt(bx, bz);
      const skinId = skinPool[i % skinPool.length];
      const rig = createHeroRig({ skinId, showShadow: true, isBot: true });
      rig.group.position.set(bx, by, bz);
      this.scene.add(rig.group);
      this.actors.push({
        id: `testbot_${Date.now()}_${i}`,
        name: `TestBot-${Math.floor(10 + Math.random() * 89)}`,
        teamId: 9,
        isPlayer: false,
        isBot: true,
        skinId,
        rig,
        x: bx,
        y: by,
        z: bz,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: Math.random() * Math.PI * 2,
        hp: 100,
        maxHp: 100,
        shield: 50,
        maxShield: 100,
        alive: true,
        downed: false,
        reviveProgress: 0,
        grounded: true,
        gliding: false,
        stance: 'stand',
        weaponId: 'ar_pulse_rare',
        fireCooldown: 0.6,
        aiMoveTarget: new THREE.Vector3(bx, by, bz),
        aiTimer: 0.4,
        aiBuildCooldown: 2,
        hitFlashTimer: 0,
        respawnTimer: 0,
        emote: null,
        emoteTimer: 0,
        recoilKick: 0,
      });
    }
  }

  public devClearTestBots(): number {
    if (!this.isDevAllowedInCurrentMode()) return 0;
    let removed = 0;
    this.actors = this.actors.filter((a) => {
      if (a.id.startsWith('testbot_')) {
        this.scene.remove(a.rig.group);
        removed++;
        return false;
      }
      return true;
    });
    return removed;
  }

  public devFullHeal(): boolean {
    if (!this.isDevAllowedInCurrentMode() || !this.player.alive) return false;
    this.player.hp = this.player.maxHp;
    this.player.shield = this.player.maxShield;
    this.spawnBurst(this.player.x, this.player.y + 1.2, this.player.z, '#22d3ee', 14);
    yosAudio.playChronoShield();
    return true;
  }

  public devMaxMaterials(): boolean {
    if (!this.isDevAllowedInCurrentMode()) return false;
    this.mats = { wood: 999, stone: 999, metal: 999 };
    this.spawnBurst(this.player.x, this.player.y + 1.1, this.player.z, '#facc15', 10);
    yosAudio.playChest();
    return true;
  }

  public devGiveMythicLoadout(): boolean {
    if (!this.isDevAllowedInCurrentMode()) return false;
    const ids = ['storm_caller_mythic', 'frost_scythe_mythic', 'phoenix_shotgun_mythic', 'vampire_smg_mythic', 'blink_blade_mythic'];
    const nextInv: InventoryItem[] = [];
    for (const id of ids) {
      const d = WEAPON_MAP[id];
      if (!d) continue;
      nextInv.push({
        weaponId: d.id,
        ammoInMag: Math.max(1, d.magSize),
        reserveAmmo: d.category === 'mobility' ? 12 : Math.max(120, d.magSize * 8),
      });
    }
    this.inventory = nextInv;
    this.isReloading = false;
    this.selectSlot(0, true);
    this.spawnBurst(this.player.x, this.player.y + 1.3, this.player.z, '#a855f7', 16);
    yosAudio.playLevelUp();
    return true;
  }

  public devGiveMythicWeapon(weaponId: string): boolean {
    if (!this.isDevAllowedInCurrentMode()) return false;
    const d = WEAPON_MAP[weaponId];
    if (!d) return false;
    const slot = this.activeSlot >= 0 && this.activeSlot < 5 ? this.activeSlot : Math.min(1, this.inventory.length);
    this.inventory[slot] = {
      weaponId: d.id,
      ammoInMag: Math.max(1, d.magSize),
      reserveAmmo: d.category === 'mobility' ? 12 : Math.max(120, d.magSize * 8),
    };
    this.isReloading = false;
    this.selectSlot(slot, true);
    this.spawnBurst(this.player.x, this.player.y + 1.25, this.player.z, d.color, 16);
    yosAudio.playChest();
    return true;
  }

  private applyMythicAbility(def: WeaponDef, target: Actor, hitPoint: THREE.Vector3, baseDmg: number, attacker: Actor): void {
    const ab = def.specialAbility;
    if (!ab) return;

    if (ab === 'chain_lightning') {
      const nearby = this.actors
        .filter(
          (a) =>
            a !== target &&
            !a.isPlayer &&
            a.alive &&
            a.teamId !== attacker.teamId &&
            Math.hypot(a.x - target.x, a.z - target.z) <= 14,
        )
        .slice(0, 2);
      const fromPt = new THREE.Vector3(target.x, target.y + 1.35, target.z);
      const arcDmg = Math.max(8, Math.round(baseDmg * 0.45));
      for (const foe of nearby) {
        const toPt = new THREE.Vector3(foe.x, foe.y + 1.35, foe.z);
        this.spawnTracer(fromPt, toPt, '#38bdf8');
        this.spawnBurst(toPt.x, toPt.y, toPt.z, '#7dd3fc', 8);
        this.applyDamage(foe, arcDmg, false, attacker, `${def.name.en} · ARC`);
      }
      return;
    }

    if (ab === 'freeze_slow' && target.alive) {
      target.slowTimer = Math.max(target.slowTimer ?? 0, 3.0);
      target.slowFactor = 0.65;
      this.spawnBurst(hitPoint.x, hitPoint.y, hitPoint.z, '#67e8f9', 14);
      return;
    }

    if (ab === 'time_slow' && target.alive) {
      target.slowTimer = Math.max(target.slowTimer ?? 0, 1.5);
      target.slowFactor = 0.4;
      this.spawnBurst(hitPoint.x, hitPoint.y, hitPoint.z, '#38bdf8', 10);
      return;
    }

    if (ab === 'solar_burn' && target.alive) {
      target.burnTimer = Math.max(target.burnTimer ?? 0, 4.0);
      target.burnTick = 0.5;
      target.burnAttacker = attacker;
      this.spawnBurst(hitPoint.x, hitPoint.y, hitPoint.z, '#fb923c', 14);
      return;
    }

    if (ab === 'lifesteal' && attacker.alive) {
      const heal = Math.max(3, Math.round(baseDmg * 0.35));
      const missingHp = attacker.maxHp - attacker.hp;
      if (missingHp > 0) {
        const addHp = Math.min(missingHp, heal);
        attacker.hp += addHp;
        const overflow = heal - addHp;
        if (overflow > 0) attacker.shield = Math.min(attacker.maxShield, attacker.shield + overflow);
      } else {
        attacker.shield = Math.min(attacker.maxShield, attacker.shield + heal);
      }
      this.spawnBurst(attacker.x, attacker.y + 1.2, attacker.z, '#f43f5e', 6);
      return;
    }

    if (ab === 'vortex_pull') {
      this.spawnBurst(hitPoint.x, hitPoint.y, hitPoint.z, '#a855f7', 14);
      for (const foe of this.actors) {
        if (foe !== target && !foe.isPlayer && foe.alive && foe.teamId !== attacker.teamId) {
          const d = Math.hypot(foe.x - hitPoint.x, foe.z - hitPoint.z);
          if (d > 1.2 && d <= 10.5) {
            foe.x = THREE.MathUtils.lerp(foe.x, hitPoint.x, 0.55);
            foe.z = THREE.MathUtils.lerp(foe.z, hitPoint.z, 0.55);
          }
        }
      }
    }
  }

  public devTeleportForward(distance = 25): boolean {
    if (!this.isDevAllowedInCurrentMode()) return false;
    const maxR = this.modeDef.isTraining ? 70 : this.mapRadius - 6;
    let nx = this.player.x - Math.sin(this.camYaw) * distance;
    let nz = this.player.z - Math.cos(this.camYaw) * distance;
    const r = Math.hypot(nx, nz);
    if (r > maxR) {
      nx = (nx / r) * maxR;
      nz = (nz / r) * maxR;
    }
    this.player.x = nx;
    this.player.z = nz;
    const ground = this.modeDef.isTraining ? 0 : groundHeightAt(nx, nz);
    this.player.y = Math.max(this.player.y, ground + 0.5);
    this.spawnBurst(nx, this.player.y + 1.1, nz, '#f43f5e', 14);
    yosAudio.playTimeDash();
    return true;
  }

  public devTeleportToZone(): boolean {
    if (!this.isDevAllowedInCurrentMode()) return false;
    const nx = this.stormCenterX;
    const nz = this.stormCenterZ;
    this.player.x = nx;
    this.player.z = nz;
    const ground = this.modeDef.isTraining ? 0 : groundHeightAt(nx, nz);
    this.player.y = Math.max(WATER_LEVEL + 0.6, ground + 1.0);
    this.spawnBurst(nx, this.player.y + 1.2, nz, '#38bdf8', 16);
    yosAudio.playTimePortal();
    return true;
  }

  public devEliminateEnemies(allVisible = false): number {
    if (!this.isDevAllowedInCurrentMode()) return 0;
    const enemies = this.actors
      .filter((a) => !a.isPlayer && a.alive && a.teamId !== 0)
      .sort(
        (a, b) =>
          Math.hypot(a.x - this.player.x, a.z - this.player.z) -
          Math.hypot(b.x - this.player.x, b.z - this.player.z),
      );
    if (enemies.length === 0) return 0;
    const targets = allVisible ? enemies.slice(0, 12) : [enemies[0]];
    const start = new THREE.Vector3(this.player.x, this.player.y + 1.5, this.player.z);
    for (const target of targets) {
      const headPos = new THREE.Vector3(target.x, target.y + 1.72, target.z);
      this.spawnTracer(start, headPos, '#ef4444');
      this.applyDamage(target, 9999, true, this.player, 'DEV STRIKE');
      this.spawnBurst(headPos.x, headPos.y, headPos.z, '#facc15', 10);
    }
    return targets.length;
  }

  public devSetWeather(preset: WeatherPreset): void {
    if (!this.isDevAllowedInCurrentMode()) return;
    this.cycleWeather(preset);
  }

  private isDevAllowedInCurrentMode(): boolean {
    return Boolean(this.devAuthenticated);
  }

  private isSssAllowed(): boolean {
    return Boolean(this.devAuthenticated && this.devConfig.sssMode);
  }

  private isKiprActive(): boolean {
    return Boolean(this.devAuthenticated && this.devConfig.kiprMode);
  }

  private cycleKiprRangedWeapon(): void {
    const rangedSlots: number[] = [];
    for (let i = 0; i < this.inventory.length; i++) {
      const d = WEAPON_MAP[this.inventory[i].weaponId];
      if (d && d.category !== 'melee' && d.category !== 'heal' && d.category !== 'shield' && d.category !== 'mobility') {
        rangedSlots.push(i);
      }
    }
    if (rangedSlots.length <= 1) return;
    const curIdx = rangedSlots.indexOf(this.activeSlot);
    const nextIdx = curIdx >= 0 ? (curIdx + 1) % rangedSlots.length : this.kiprSwapIndex % rangedSlots.length;
    this.kiprSwapIndex = nextIdx + 1;
    this.selectSlot(rangedSlots[nextIdx], true);
  }

  private projectWorldToScreen(wx: number, wy: number, wz: number): { x: number; y: number; visible: boolean } {
    _v3A.set(wx, wy, wz).project(this.camera);
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    return {
      x: (_v3A.x * 0.5 + 0.5) * w,
      y: (-_v3A.y * 0.5 + 0.5) * h,
      visible: _v3A.z > -1 && _v3A.z < 1,
    };
  }

  private computeAimAssistTarget(): { dir: THREE.Vector3 | null; lockedName: string | null } {
    const devAim = this.isDevAllowedInCurrentMode() && this.devConfig.aimbotEnabled;
    const autoHeadshot =
      (this.isDevAllowedInCurrentMode() && this.devConfig.autoPlayEnabled) ||
      (this.proBuilderConfig.autoPushEnabled &&
        !this.autoPushForceCancel &&
        (this.proBuilderConfig.autoHeadshotAim || this.proBuilderConfig.godAutoMode));
    if (!devAim && !autoHeadshot) {
      return { dir: null, lockedName: null };
    }
    const maxFov = autoHeadshot ? 9999 : Math.max(25, this.devConfig.aimbotFov);
    let bestDistPx = maxFov;
    let bestName: string | null = null;
    let bestWorld: THREE.Vector3 | null = null;
    const wantHead = autoHeadshot || this.devConfig.aimbotBone === 'head';

    // 1) All enemy targets in match
    for (const a of this.actors) {
      if (a.isPlayer || !a.alive || a.teamId === 0) continue;
      const d = Math.hypot(a.x - this.player.x, a.z - this.player.z);
      const leadT = autoHeadshot ? Math.min(0.2, d / 195) : 0;
      const aimY = (wantHead ? a.y + 1.66 : a.y + 1.12) + a.vy * leadT * 0.45;
      const ax = a.x + a.vx * leadT;
      const az = a.z + a.vz * leadT;
      const p = this.projectWorldToScreen(ax, aimY, az);
      if (!p.visible) continue;
      const dPx = Math.hypot(p.x - this.cursorX, p.y - this.cursorY);
      if (dPx < bestDistPx) {
        bestDistPx = dPx;
        bestName = a.name;
        bestWorld = new THREE.Vector3(ax, aimY, az);
      }
    }

    // 2) Moving training targets in Training mode
    if (this.modeDef.isTraining) {
      for (const tt of this.trainingTargets) {
        if (!tt.alive) continue;
        const aimY = wantHead ? tt.mesh.position.y + 2.55 : tt.mesh.position.y + 1.65;
        const p = this.projectWorldToScreen(tt.mesh.position.x, aimY, tt.mesh.position.z);
        if (!p.visible) continue;
        const dPx = Math.hypot(p.x - this.cursorX, p.y - this.cursorY);
        if (dPx < bestDistPx) {
          bestDistPx = dPx;
          bestName = 'Training Target';
          bestWorld = new THREE.Vector3(tt.mesh.position.x, aimY, tt.mesh.position.z);
        }
      }
    }

    if (!bestWorld) return { dir: null, lockedName: null };
    const muzzleH = this.playerProne ? 0.42 : this.playerCrouch ? 1.12 : 1.52;
    const origin = new THREE.Vector3(this.player.x, this.player.y + muzzleH, this.player.z);
    return {
      dir: bestWorld.sub(origin).normalize(),
      lockedName: bestName,
    };
  }

  private hasLineOfSightToPoint(origin: THREE.Vector3, target: THREE.Vector3): boolean {
    if (this.builds.length === 0) return true;
    _v3C.subVectors(target, origin);
    const dist = _v3C.length();
    if (dist <= 0.3) return true;
    _v3C.divideScalar(dist);
    for (let i = 0; i < this.builds.length; i++) {
      const hitT = this.raycastBuildPiece(this.builds[i], origin, _v3C, dist - 0.25);
      if (hitT !== null) return false;
    }
    return true;
  }

  private findStickyAimTarget(
    maxFovPx: number,
  ): { x: number; y: number; z: number; screenX: number; screenY: number; distPx: number } | null {
    if (
      this.settings.aimAssist === false ||
      this.phase !== 'active' ||
      this.buildMode ||
      this.editMode ||
      this.activeVehicle ||
      !this.player.alive
    ) {
      return null;
    }
    const activeDef = WEAPON_MAP[this.inventory[this.activeSlot]?.weaponId ?? ''];
    if (
      !activeDef ||
      activeDef.category === 'melee' ||
      activeDef.category === 'heal' ||
      activeDef.category === 'shield' ||
      activeDef.category === 'mobility'
    ) {
      return null;
    }
    const maxRange = Math.min(115, Math.max(22, activeDef.range));
    const muzzleH = this.playerProne ? 0.42 : this.playerCrouch ? 1.12 : 1.52;
    const origin = _v3D.set(this.player.x, this.player.y + muzzleH, this.player.z);

    let bestDistPx = maxFovPx;
    let best: { x: number; y: number; z: number; screenX: number; screenY: number; distPx: number } | null = null;
    const probeTarget = new THREE.Vector3();

    for (const a of this.actors) {
      if (a.isPlayer || !a.alive || a.teamId === 0) continue;
      const horizDist = Math.hypot(a.x - origin.x, a.z - origin.z);
      if (horizDist > maxRange || horizDist < 0.8) continue;
      const chestY = a.y + 1.32;
      const p = this.projectWorldToScreen(a.x, chestY, a.z);
      if (!p.visible) continue;
      const dPx = Math.hypot(p.x - this.cursorX, p.y - this.cursorY);
      if (dPx >= bestDistPx) continue;
      probeTarget.set(a.x, chestY, a.z);
      if (!this.hasLineOfSightToPoint(origin, probeTarget)) continue;
      bestDistPx = dPx;
      best = { x: a.x, y: chestY, z: a.z, screenX: p.x, screenY: p.y, distPx: dPx };
    }

    if (this.modeDef.isTraining) {
      for (const tt of this.trainingTargets) {
        if (!tt.alive) continue;
        const tx = tt.mesh.position.x;
        const ty = tt.mesh.position.y + 1.95;
        const tz = tt.mesh.position.z;
        const horizDist = Math.hypot(tx - origin.x, tz - origin.z);
        if (horizDist > maxRange || horizDist < 0.8) continue;
        const p = this.projectWorldToScreen(tx, ty, tz);
        if (!p.visible) continue;
        const dPx = Math.hypot(p.x - this.cursorX, p.y - this.cursorY);
        if (dPx >= bestDistPx) continue;
        probeTarget.set(tx, ty, tz);
        if (!this.hasLineOfSightToPoint(origin, probeTarget)) continue;
        bestDistPx = dPx;
        best = { x: tx, y: ty, z: tz, screenX: p.x, screenY: p.y, distPx: dPx };
      }
    }

    return best;
  }

  private updateStickyAim(dt: number) {
    if (this.stickyAimActiveTimer > 0) this.stickyAimActiveTimer = Math.max(0, this.stickyAimActiveTimer - dt);
    if (this.stickyAimDragUpTimer > 0) this.stickyAimDragUpTimer = Math.max(0, this.stickyAimDragUpTimer - dt);

    const devAimOverride =
      (this.isDevAllowedInCurrentMode() && (this.devConfig.aimbotEnabled || this.devConfig.kiprMode || this.devConfig.autoPlayEnabled)) ||
      (this.proBuilderConfig.autoPushEnabled &&
        !this.autoPushForceCancel &&
        (this.proBuilderConfig.autoHeadshotAim || this.proBuilderConfig.godAutoMode));

    const isFiringNow = this.firingHeld || this.stickyAimActiveTimer > 0;
    if (devAimOverride || !isFiringNow || this.settings.aimAssist === false) {
      this.stickyAimLocked = false;
      return;
    }

    const w = Math.max(320, this.container.clientWidth);
    const vpScale = THREE.MathUtils.clamp(w / 960, 0.72, 1.28);
    const fovPx = (this.mobileAiming ? 168 : 138) * vpScale;
    const hit = this.findStickyAimTarget(fovPx);
    if (!hit) {
      this.stickyAimLocked = false;
      return;
    }
    this.stickyAimLocked = true;

    const muzzleH = this.playerProne ? 0.42 : this.playerCrouch ? 1.12 : 1.52;
    const dx = hit.x - this.player.x;
    const dy = hit.y - (this.player.y + muzzleH);
    const dz = hit.z - this.player.z;
    const horiz = Math.max(0.01, Math.hypot(dx, dz));
    const desiredYaw = Math.atan2(-dx, -dz);
    const desiredPitch = THREE.MathUtils.clamp(-Math.atan2(dy, horiz), -0.42, 0.98);

    let yawDiff = desiredYaw - this.camYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

    const isLockedCenter =
      this.mobileTouchMode || document.pointerLockElement === this.renderer.domElement;

    // Gentle Free Fire-style stickiness: stronger while ADS, softer on hipfire, keeps drag-up headshots free!
    const falloff = 1 - THREE.MathUtils.clamp(hit.distPx / fovPx, 0, 0.85) * 0.55;
    const yawRate = (isLockedCenter ? (this.mobileAiming ? 5.2 : 3.6) : this.mobileAiming ? 3.2 : 2.3) * falloff;
    const maxYawStep = 0.045;
    this.camYaw += THREE.MathUtils.clamp(yawDiff * (1 - Math.exp(-yawRate * dt)), -maxYawStep, maxYawStep);

    const allowPitchPull = this.stickyAimDragUpTimer <= 0 || desiredPitch < this.camPitch;
    if (isLockedCenter && allowPitchPull) {
      const pitchRate = (this.mobileAiming ? 4.4 : 2.8) * falloff;
      const maxPitchStep = 0.032;
      const pitchStep = THREE.MathUtils.clamp(
        (desiredPitch - this.camPitch) * (1 - Math.exp(-pitchRate * dt)),
        -maxPitchStep,
        maxPitchStep,
      );
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + pitchStep, -0.44, 1.04);
    }

    if (!isLockedCenter) {
      const cRate = (this.mobileAiming ? 5.8 : 4.2) * falloff;
      this.cursorX = THREE.MathUtils.damp(this.cursorX, hit.screenX, cRate, dt);
      if (allowPitchPull) {
        this.cursorY = THREE.MathUtils.damp(this.cursorY, hit.screenY, cRate, dt);
      }
    }
  }

  private getAimDirectionFromCursor(): THREE.Vector3 {
    _ndc.x = (this.cursorX / Math.max(1, this.container.clientWidth)) * 2 - 1;
    _ndc.y = -(this.cursorY / Math.max(1, this.container.clientHeight)) * 2 + 1;
    _raycaster.setFromCamera(_ndc, this.camera);
    const point = _v3B.copy(_raycaster.ray.origin).addScaledVector(_raycaster.ray.direction, 95);
    const muzzleH = this.playerProne ? 0.42 : this.playerCrouch ? 1.12 : 1.52;
    const origin = new THREE.Vector3(this.player.x, this.player.y + muzzleH, this.player.z);
    const baseDir = point.sub(origin).normalize();

    const assist = this.computeAimAssistTarget();
    if (assist.dir) {
      this.aimbotLockedName = assist.lockedName;
      const autoFull =
        (this.isDevAllowedInCurrentMode() && this.devConfig.autoPlayEnabled) ||
        (this.proBuilderConfig.autoPushEnabled &&
          !this.autoPushForceCancel &&
          (this.proBuilderConfig.autoHeadshotAim || this.proBuilderConfig.godAutoMode));
      const smooth = autoFull ? 1.0 : THREE.MathUtils.clamp(this.devConfig.aimbotSmooth, 0.1, 1.0);
      baseDir.lerp(assist.dir, smooth).normalize();
    } else {
      this.aimbotLockedName = null;
      // Subtle Free Fire bullet magnetism while firing (never triggers cheat lock banner or auto-fire)
      if ((this.firingHeld || this.stickyAimActiveTimer > 0) && this.settings.aimAssist !== false) {
        const w = Math.max(320, this.container.clientWidth);
        const vpScale = THREE.MathUtils.clamp(w / 960, 0.72, 1.28);
        const tightCone = (this.mobileAiming ? 98 : 78) * vpScale;
        const hit = this.findStickyAimTarget(tightCone);
        if (hit) {
          const toTarget = _v3C.set(hit.x - origin.x, hit.y - origin.y, hit.z - origin.z).normalize();
          const strength = (this.mobileAiming ? 0.5 : 0.36) * (1 - (hit.distPx / tightCone) * 0.45);
          baseDir.lerp(toTarget, strength).normalize();
        }
      }
    }
    return baseDir;
  }

  private applyDamage(target: Actor, amount: number, headshot: boolean, attacker: Actor, weaponLabel: string) {
    if (!target.alive) return;
    if (this.phase === 'waiting') {
      if (attacker.isPlayer) {
        yosAudio.playHit(false);
        const warmLbl = this.save.settings.language === 'ar' ? 'إحماء' : 'WARM-UP';
        this.spawnHitNumber(new THREE.Vector3(target.x, target.y + 2.1, target.z), 0, false, true, warmLbl);
        this.spawnBurst(target.x, target.y + 1.3, target.z, '#38bdf8', 5);
      }
      return;
    }
    if (target.isPlayer && this.isDevAllowedInCurrentMode() && this.devConfig.godMode) {
      return;
    }
    if (this.modeDef.id === 'headshot_only' && !headshot) {
      if (attacker.isPlayer) {
        yosAudio.playClick();
        const bodyLbl = this.save.settings.language === 'ar' ? 'جسم 0 (رأس فقط)' : 'BODY 0 (HEAD ONLY)';
        this.spawnHitNumber(new THREE.Vector3(target.x, target.y + 1.5, target.z), 0, false, false, bodyLbl);
      }
      return;
    }
    if (target.inBus) return;
    if (target.isBot && attacker.isBot && (target.gliding || (target.landedGraceTimer ?? 0) > 0)) {
      return;
    }
    let remaining = amount;
    const hitShield = target.shield > 0;
    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, remaining);
      target.shield -= absorbed;
      remaining -= absorbed;
    }
    target.hp -= remaining;
    target.hitFlashTimer = 0.14;

    if (target.isBot && amount > 0 && attacker.id !== target.id) {
      target.aiStrafeSign = Math.random() > 0.5 ? 1 : -1;
      target.aiTimer = 0;
      target.emote = null;
      target.emoteTimer = 0;
      // Defensive Free Fire-style bot Gloo Wall when low HP
      if (
        target.hp > 0 &&
        target.hp < target.maxHp * 0.58 &&
        !target.gliding &&
        !this.modeDef.isTraining &&
        this.builds.length < 480
      ) {
        const lastCd = this.botGlooCooldowns.get(target.id) ?? 0;
        if (this.elapsed >= lastCd) {
          this.botGlooCooldowns.set(target.id, this.elapsed + 16);
          const toAttackerYaw = Math.atan2(target.x - attacker.x, target.z - attacker.z);
          const gx = target.x - Math.sin(toAttackerYaw) * 2.8;
          const gz = target.z - Math.cos(toAttackerYaw) * 2.8;
          const gy = Math.max(WATER_LEVEL + 0.2, groundHeightAt(gx, gz));
          this.deployGlooWall(true, {
            id: `botgloo_${target.id}_${Math.round(this.elapsed * 10)}`,
            x: gx,
            y: Math.max(gy, target.y - 0.1),
            z: gz,
            rotY: toAttackerYaw,
            teamId: target.teamId,
          });
        }
      }
    }
    if (attacker.isBot && amount > 0 && (target.shield <= 0 || target.hp + target.shield < 68)) {
      attacker.aiAggroTimer = 3.2;
    }

    if (attacker.isPlayer) {
      this.damageDealt += amount;
      if (amount > this.acMaxDamageHit) this.acMaxDamageHit = amount;
      if (headshot) this.headshots++;
      yosAudio.playHit(headshot);
      this.spawnHitNumber(new THREE.Vector3(target.x, target.y + 2.3, target.z), amount, headshot, hitShield && remaining === 0);
    }

    // Record recent incoming hit so Auto Push can trigger Auto Defensive Build & snap to attacker
    if (target.isPlayer && amount > 0 && attacker.id !== target.id) {
      this.autoPushHitRecentTimer = 2.4;
      this.autoPushLastAttackerId = attacker.id;
    }

    // YOSBROS PRO BUILDER — Smart Defense reactive full box/wall on incoming hit
    if (
      target.isPlayer &&
      amount > 0 &&
      attacker.id !== target.id &&
      this.proBuilderConfig.enabled &&
      (this.proBuilderConfig.smartDefense || this.proBuilderConfig.godAutoMode) &&
      this.smartDefenseCooldown <= 0 &&
      this.isProBuilderBuildAllowed()
    ) {
      this.smartDefenseCooldown = this.proBuilderConfig.godAutoMode ? 0.35 : 1.1;
      this.triggerProSmartDefense(attacker);
    }

    if (target.hp <= 0) {
      const hasStandingTeammate = this.actors.some(
        (a) => a.id !== target.id && a.teamId === target.teamId && a.alive && !a.downed,
      );
      const hasAliveReviverOnTeam = Boolean(
        this.reviveMachines.length > 0 &&
          this.actors.some(
            (a) => a.id !== target.id && a.teamId === target.teamId && a.alive && a.squadRole === 'revive',
          ),
      );
      if (
        (this.modeDef.teamSize > 1 || target.isOwnerEliteSquad || (target.isPlayer && hasStandingTeammate)) &&
        !this.modeDef.isTDM &&
        !target.downed &&
        hasStandingTeammate &&
        !hasAliveReviverOnTeam
      ) {
        target.downed = true;
        target.hp = target.isOwnerEliteSquad ? 75 : 45;
        if (target.drivingVehicle) {
          target.drivingVehicle.driverActorId = null;
          target.drivingVehicle.speed = 0;
          target.drivingVehicle = null;
        }
        return;
      }
      target.alive = false;
      target.downed = false;
      target.hp = 0;
      target.rig.group.visible = false;
      if (target.isPlayer && this.activeVehicle) {
        this.activeVehicle.speed = 0;
        this.activeVehicle = null;
      }
      if (target.drivingVehicle) {
        target.drivingVehicle.driverActorId = null;
        target.drivingVehicle.speed = 0;
        target.drivingVehicle = null;
      }
      this.spawnBurst(target.x, target.y + 1.2, target.z, '#ec4899', 18);

      // Eliminated combatants drop FF Tokens for squadmates / players to collect for Revival Machines
      if (this.reviveMachines.length > 0 && !this.modeDef.isTDM && !this.modeDef.isTraining && !this.modeDef.isCreative) {
        this.spawnTokenPickup(target.x + (Math.random() - 0.5) * 1.4, target.z + (Math.random() - 0.5) * 1.4, 200);
      }

      this.killFeed.unshift({
        id: `kf_${Date.now()}_${Math.random()}`,
        killer: attacker.name,
        victim: target.name,
        weapon: weaponLabel,
        headshot,
        at: this.elapsed,
      });
      this.killFeed = this.killFeed.slice(0, 5);

      if (target.isOwnerEliteSquad && !target.isPlayer) {
        this.emitSquadVoiceEvent(
          'died',
          target.id,
          target.name,
          `${target.name} تم إقصاؤه على يد ${attacker.name} ويحتاج إلى 400 توكن لإنعاشه عند الآلة`,
          3,
        );
      }

      if (attacker.isPlayer) {
        this.eliminations++;
        this.glooWalls = Math.min(this.maxGlooWalls, this.glooWalls + 1);
        yosAudio.playElim();
        if (squadClient.getState().room) {
          squadClient.sendKillfeed(attacker.name, target.name, weaponLabel, headshot);
        }

        // Mode-specific elimination bonuses
        if (this.modeDef.id === 'cyber_wars') {
          let siphon = 50;
          const hpNeed = Math.max(0, this.player.maxHp - this.player.hp);
          const addHp = Math.min(siphon, hpNeed);
          this.player.hp += addHp;
          siphon -= addHp;
          if (siphon > 0) {
            this.player.shield = Math.min(this.player.maxShield, this.player.shield + siphon);
          }
          this.spawnBurst(this.player.x, this.player.y + 1.2, this.player.z, '#a855f7', 12);
        } else if (this.modeDef.id === 'blitz_royale') {
          this.player.shield = Math.min(this.player.maxShield, this.player.shield + 25);
          this.spawnBurst(this.player.x, this.player.y + 1.2, this.player.z, '#38bdf8', 10);
        } else if (this.modeDef.id === 'one_shot') {
          const dashItem = this.inventory.find((it) => it.weaponId === 'mobility_dash');
          if (dashItem) {
            dashItem.ammoInMag = Math.min(8, dashItem.ammoInMag + 1);
            dashItem.reserveAmmo = dashItem.ammoInMag;
          }
        } else if (this.modeDef.id === 'headshot_only') {
          let siphon = 35;
          const hpNeed = Math.max(0, this.player.maxHp - this.player.hp);
          const addHp = Math.min(siphon, hpNeed);
          this.player.hp += addHp;
          siphon -= addHp;
          if (siphon > 0) {
            this.player.shield = Math.min(this.player.maxShield, this.player.shield + siphon);
          }
          this.spawnBurst(this.player.x, this.player.y + 1.5, this.player.z, '#f43f5e', 12);
        } else if (this.modeDef.id === 'gun_game') {
          this.gunGameTier = Math.min(GUN_GAME_LADDER.length - 1, this.gunGameTier + 1);
          if (this.isOpOwnerAccount) {
            const activeItem = this.inventory[this.activeSlot];
            const activeDef = activeItem ? WEAPON_MAP[activeItem.weaponId] : null;
            if (activeItem && activeDef && activeDef.category !== 'melee') {
              activeItem.ammoInMag = Math.max(1, activeDef.magSize);
              activeItem.reserveAmmo = 999;
            }
          } else {
            const nextWeaponId = GUN_GAME_LADDER[this.gunGameTier];
            const nextDef = WEAPON_MAP[nextWeaponId];
            this.inventory[1] = {
              weaponId: nextWeaponId,
              ammoInMag: nextDef?.magSize ?? 20,
              reserveAmmo: 999,
            };
            this.activeSlot = 1;
            this.player.weaponId = nextWeaponId;
            if (nextDef) {
              setHeroRigWeapon(this.player.rig, nextDef.category, nextDef.color, '#f97316');
            }
          }
          let heal = 35;
          const hpNeed = Math.max(0, this.player.maxHp - this.player.hp);
          const addHp = Math.min(heal, hpNeed);
          this.player.hp += addHp;
          heal -= addHp;
          if (heal > 0) {
            this.player.shield = Math.min(this.player.maxShield, this.player.shield + heal);
          }
          yosAudio.playLevelUp();
          this.spawnBurst(this.player.x, this.player.y + 1.3, this.player.z, '#f97316', 14);
        }
      } else if (attacker.isBot) {
        attacker.aiKills = (attacker.aiKills ?? 0) + 1;
        attacker.aiAggroTimer = 0;
        if (attacker.isOwnerEliteSquad) {
          this.emitSquadVoiceEvent(
            headshot ? 'headshot' : 'kill',
            attacker.id,
            attacker.name,
            headshot
              ? `${attacker.name} جاب هيدشوت وقضى على ${target.name}`
              : `${attacker.name} قضى على ${target.name}`,
            8,
          );
        }
        if (this.modeDef.id === 'gun_game') {
          const curTier = Math.max(0, GUN_GAME_LADDER.indexOf(attacker.weaponId));
          const nextTier = Math.min(GUN_GAME_LADDER.length - 1, curTier + 1);
          const nextWep = GUN_GAME_LADDER[nextTier];
          attacker.weaponId = nextWep;
          const nextDef = WEAPON_MAP[nextWep];
          if (nextDef) {
            setHeroRigWeapon(attacker.rig, nextDef.category, nextDef.color, attacker.teamId === 0 ? '#38bdf8' : '#fb7185');
          }
        } else {
          // Pro elimination siphon + loot victim weapon upgrade + brief GG flex if area clear
          let siphon =
            this.isTournamentMatch || this.modeDef.id === 'cyber_wars' || this.modeDef.id === 'blitz_royale' ? 40 : 25;
          const hpNeed = Math.max(0, attacker.maxHp - attacker.hp);
          const addHp = Math.min(siphon, hpNeed);
          attacker.hp += addHp;
          siphon -= addHp;
          if (siphon > 0 && attacker.maxShield > 0) {
            attacker.shield = Math.min(attacker.maxShield, attacker.shield + siphon);
          }
          this.tryBotUpgradeWeapon(attacker, target.weaponId);

          const hasNearbyThreat = this.actors.some(
            (a) =>
              a.alive &&
              a.teamId !== attacker.teamId &&
              a.id !== target.id &&
              (a.x - attacker.x) * (a.x - attacker.x) + (a.z - attacker.z) * (a.z - attacker.z) < 24 * 24,
          );
          if (!hasNearbyThreat) {
            attacker.emote = Math.random() < 0.5 ? 'emote_cosmic_spin' : 'emote_cyber_arm_holo';
            attacker.emoteTimer = 1.0;
          }
        }
      }
      if (this.modeDef.isTDM) {
        if (target.teamId === 1) this.tdmScoreBlue++;
        else this.tdmScoreRed++;
        target.respawnTimer = this.modeDef.id === 'gun_game' ? 1.8 : 2.8;
      } else if (this.phase === 'spectating' && this.spectatingActor?.id === target.id) {
        const nextTeamMate = this.actors.find(
          (a) => !a.isPlayer && a.teamId === 0 && a.alive && a.id !== target.id,
        );
        const nextAlive =
          nextTeamMate ??
          (attacker.isBot && attacker.alive && attacker.id !== target.id
            ? attacker
            : this.actors.find((a) => !a.isPlayer && a.alive && a.id !== target.id) ?? null);
        if (nextAlive) {
          this.spectatingActor = nextAlive;
          this.camYaw = nextAlive.yaw + Math.PI;
          this.camPitch = 0.34;
          this.shakeAmp = 0;
          this.camReady = false;
        }
      }
      if (this.modeDef.isTraining && target.isBot) {
        target.respawnTimer = 2.2;
      }
      if (target.isPlayer && !this.modeDef.isTDM) {
        const aliveReviver =
          this.actors.find((a) => !a.isPlayer && a.teamId === 0 && a.alive && a.squadRole === 'revive') ??
          this.actors.find((a) => !a.isPlayer && a.teamId === 0 && a.alive);
        if (aliveReviver && this.reviveMachines.length > 0) {
          this.simoRebootTimer = 0;
          const hasTokens = (aliveReviver.ffTokens ?? 0) >= REVIVE_TOKEN_COST;
          this.phase = 'spectating';
          this.spectatingActor = aliveReviver;
          this.camYaw = aliveReviver.yaw + Math.PI;
          this.camPitch = 0.34;
          this.shakeAmp = 0;
          this.camReady = false;
          this.killFeed.unshift({
            id: `kf_rev_go_${Date.now()}`,
            killer: aliveReviver.name,
            victim: hasTokens
              ? (this.save.settings.language === 'ar' ? 'متجه لآلة الإنعاش!' : 'Heading to Revival Machine!')
              : (this.save.settings.language === 'ar' ? 'يجمع 400 توكن للإنعاش!' : 'Collecting 400 Tokens to Revive!'),
            weapon: hasTokens ? 'REVIVE' : 'TOKENS',
            headshot: false,
            at: this.elapsed,
          });
          this.killFeed = this.killFeed.slice(0, 5);
        } else {
          this.triggerMatchEnd(false);
        }
      } else if (
        !this.resultSent &&
        !this.modeDef.isTDM &&
        !this.modeDef.isCreative &&
        !this.modeDef.isTraining &&
        target.teamId === 0 &&
        !this.player.alive &&
        !this.actors.some((a) => a.teamId === 0 && a.alive)
      ) {
        this.triggerMatchEnd(false);
      } else if (
        !this.resultSent &&
        !this.modeDef.isTDM &&
        !this.modeDef.isCreative &&
        !this.modeDef.isTraining &&
        (this.phase === 'active' || this.phase === 'gliding' || this.phase === 'spectating') &&
        target.teamId !== 0 &&
        (this.player.alive || this.actors.some((a) => !a.isPlayer && a.teamId === 0 && a.alive)) &&
        this.actors.some((a) => a.teamId !== 0)
      ) {
        const aliveEnemiesNow = this.actors.filter((a) => a.alive && a.teamId !== 0).length;
        if (aliveEnemiesNow === 0) {
          this.triggerMatchEnd(true);
        }
      }
    }
  }

  private spawnHitNumber(worldPos: THREE.Vector3, damage: number, headshot: boolean, shield: boolean, label?: string) {
    this.hitNumbers.push({
      id: this.hitCounter++,
      screenX: this.cursorX,
      screenY: this.cursorY,
      damage,
      headshot,
      shield,
      ...(label ? { label } : {}),
      life: 0.72,
      worldPos: worldPos.clone(),
    });
  }

  private spawnXpPopup(worldPos: THREE.Vector3, xpAmount: number) {
    const projected = worldPos.clone().project(this.camera);
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const sx = THREE.MathUtils.clamp((projected.x * 0.5 + 0.5) * w, 80, w - 80);
    const sy = THREE.MathUtils.clamp((-projected.y * 0.5 + 0.5) * h, 60, h - 60);
    this.hitNumbers.push({
      id: this.hitCounter++,
      screenX: sx,
      screenY: sy,
      damage: xpAmount,
      headshot: true,
      shield: false,
      label: `+${xpAmount} XP`,
      xp: true,
      life: 1.35,
      worldPos: worldPos.clone(),
    });
  }

  private initFxPools() {
    const defaultTracerMat = new THREE.LineBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.92 });
    this.tracerMatCache.set('#facc15', defaultTracerMat);
    for (let i = 0; i < 28; i++) {
      const arr = new Float32Array(6);
      const geo = new THREE.BufferGeometry();
      const posAttr = new THREE.BufferAttribute(arr, 3);
      geo.setAttribute('position', posAttr);
      const line = new THREE.Line(geo, defaultTracerMat);
      line.visible = false;
      line.frustumCulled = false;
      this.scene.add(line);
      this.tracers.push({ line, posAttr, arr, life: 0, maxLife: 0.11, active: false });
    }

    const defaultPartMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
    this.particleMatCache.set('#facc15', defaultPartMat);
    for (let i = 0; i < 48; i++) {
      const m = new THREE.Mesh(this.particleGeo, defaultPartMat);
      m.visible = false;
      m.frustumCulled = false;
      this.scene.add(m);
      this.particles.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0, active: false });
    }

    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(this.shellGeo, this.shellMat);
      m.visible = false;
      m.frustumCulled = false;
      this.scene.add(m);
      this.shellParticles.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0, active: false });
    }
  }

  private spawnTracer(from: THREE.Vector3, to: THREE.Vector3, colorHex: string) {
    if (this.tracers.length === 0) return;
    let mat = this.tracerMatCache.get(colorHex);
    if (!mat) {
      mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.92 });
      this.tracerMatCache.set(colorHex, mat);
    }
    const slot = this.tracers[this.tracerCursor % this.tracers.length];
    this.tracerCursor++;
    slot.arr[0] = from.x;
    slot.arr[1] = from.y;
    slot.arr[2] = from.z;
    slot.arr[3] = to.x;
    slot.arr[4] = to.y;
    slot.arr[5] = to.z;
    slot.posAttr.needsUpdate = true;
    slot.line.material = mat;
    slot.line.visible = true;
    slot.life = 0.11;
    slot.active = true;
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: string, count: number) {
    if (this.particles.length === 0) return;
    let mat = this.particleMatCache.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: colorHex });
      this.particleMatCache.set(colorHex, mat);
    }
    const spawnCount = Math.min(count, 16);
    for (let i = 0; i < spawnCount; i++) {
      const slot = this.particles[this.particleCursor % this.particles.length];
      this.particleCursor++;
      slot.active = true;
      slot.mesh.material = mat;
      slot.mesh.position.set(x, y, z);
      slot.mesh.scale.setScalar(1);
      slot.mesh.visible = true;
      slot.vx = (Math.random() - 0.5) * 9;
      slot.vy = Math.random() * 6 + 2;
      slot.vz = (Math.random() - 0.5) * 9;
      slot.life = 0.42 + Math.random() * 0.22;
    }
  }

  private triggerTournamentCelebration(champion: Actor) {
    this.tournamentChampionActor = champion;
    this.tournamentCelebrationActive = true;
    this.tournamentCelebrationTime = 0;
    this.tournamentFireworkAccum = 0;
    this.shakeAmp = 0.85;
    this.hitstopTimer = 0.14;
    this.spectateManualOrbitCooldown = 0;
    this.camYaw = champion.yaw + Math.PI * 0.18;
    this.camPitch = 0.24;
    this.camReady = true;
    yosAudio.playTournamentChampion();

    // Create golden sky-high spotlight pillar & pulsing aura ring
    if (!this.championBeamMesh) {
      const beamGeo = new THREE.CylinderGeometry(1.1, 2.8, 36, 20, 1, true);
      const beamMat = new THREE.MeshBasicMaterial({
        color: '#facc15',
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this.championBeamMesh = new THREE.Mesh(beamGeo, beamMat);
      this.scene.add(this.championBeamMesh);
    }
    if (!this.championRingMesh) {
      const ringGeo = new THREE.RingGeometry(1.6, 2.35, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#fef08a',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this.championRingMesh = new THREE.Mesh(ringGeo, ringMat);
      this.championRingMesh.rotation.x = -Math.PI / 2;
      this.scene.add(this.championRingMesh);
    }
    this.championBeamMesh.visible = true;
    this.championRingMesh.visible = true;
    this.championBeamMesh.position.set(champion.x, champion.y + 18, champion.z);
    this.championRingMesh.position.set(champion.x, champion.y + 0.12, champion.z);

    // Immediate opening grand firework volley
    const colors = ['#facc15', '#38bdf8', '#f43f5e', '#a855f7', '#fef08a'];
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2;
      this.spawnBurst(
        champion.x + Math.cos(ang) * 4.5,
        champion.y + 4.8 + (i % 2) * 2.2,
        champion.z + Math.sin(ang) * 4.5,
        colors[i % colors.length],
        18,
      );
    }
  }

  private updateTournamentCelebration(dt: number) {
    if (!this.tournamentCelebrationActive || !this.tournamentChampionActor) return;
    const champ = this.tournamentChampionActor;
    this.tournamentCelebrationTime += dt;
    this.tournamentFireworkAccum -= dt;

    if (this.championBeamMesh) {
      this.championBeamMesh.position.set(champ.x, champ.y + 18, champ.z);
      this.championBeamMesh.rotation.y += dt * 1.4;
      const mat = this.championBeamMesh.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.16 + Math.sin(this.tournamentCelebrationTime * 4.2) * 0.08;
    }
    if (this.championRingMesh) {
      this.championRingMesh.position.set(champ.x, champ.y + 0.14, champ.z);
      const pulse = 1 + (this.tournamentCelebrationTime * 1.35) % 1.4;
      this.championRingMesh.scale.setScalar(pulse);
      const mat = this.championRingMesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0.08, 0.9 - ((this.tournamentCelebrationTime * 1.35) % 1.4) * 0.58);
    }

    // Periodic fireworks explosions around & above the champion
    if (this.tournamentFireworkAccum <= 0) {
      this.tournamentFireworkAccum = 0.36 + Math.random() * 0.22;
      const palette = ['#facc15', '#38bdf8', '#f43f5e', '#c084fc', '#4ade80', '#ffffff'];
      const ang = Math.random() * Math.PI * 2;
      const rad = 2.8 + Math.random() * 8.5;
      const fy = champ.y + 3.8 + Math.random() * 7.2;
      this.spawnBurst(
        champ.x + Math.cos(ang) * rad,
        fy,
        champ.z + Math.sin(ang) * rad,
        palette[Math.floor(Math.random() * palette.length)],
        16,
      );
      // Golden sparks from champion feet
      this.spawnBurst(champ.x, champ.y + 0.4, champ.z, '#fef08a', 6);
    }

    // Celebrate with heroic hops for spectated champion bot
    if (champ.isBot && champ.alive) {
      if (champ.grounded && Math.sin(this.tournamentCelebrationTime * 3.8) > 0.92) {
        champ.vy = 11.2;
        champ.grounded = false;
      }
      champ.vy -= 26 * dt;
      champ.y += champ.vy * dt;
      const groundY = this.modeDef.isTraining
        ? 0
        : Math.max(WATER_LEVEL - 0.55, this.getSupportHeightAt(champ.x, champ.z, champ.y + 0.6));
      if (champ.y <= groundY) {
        champ.y = groundY;
        champ.vy = 0;
        champ.grounded = true;
      }
      champ.yaw += dt * 0.55;
      champ.rig.group.position.set(champ.x, champ.y, champ.z);
      champ.rig.group.rotation.y = champ.yaw;
      animateHeroRig(champ.rig, this.elapsed, {
        speed: 0,
        grounded: champ.grounded,
        stance: 'stand',
      });
    }
  }

  private triggerMatchEnd(won: boolean) {
    if (this.resultSent) return;
    this.resultSent = true;
    this.player.gliding = false;
    this.phase = won ? 'victory' : 'defeated';
    if (won) {
      if (this.isTournamentMatch) {
        this.triggerTournamentCelebration(this.player);
      } else if (this.save.equipped.skinId === 'skin_hiphop_legend') {
        yosAudio.playHipHopVictory();
      } else {
        yosAudio.playVictory();
      }
    }
    const aliveEnemies = this.actors.filter((a) => a.alive && a.teamId !== 0).length;
    this.callbacks.onMatchEnd({
      won,
      placement: won ? 1 : aliveEnemies + 1,
      totalPlayers: this.modeDef.maxPlayers,
      modeId: this.modeDef.id,
      eliminations: this.eliminations,
      headshots: this.headshots,
      damageDealt: this.damageDealt,
      survivalSeconds: Math.round(this.survivalSeconds),
      chestsOpened: this.chestsOpened,
      buildsPlaced: this.buildsPlaced,
      editsMade: this.editsMade,
      revives: this.revives,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      bonusXp: this.bonusXp,
      buildsDestroyed: this.buildsDestroyed,
    });
  }

  private tick() {
    if (this.disposed) return;
    const now = performance.now();
    this.lastTickStartMs = now;

    // Respect optional 30/60 FPS battery cap only when explicitly selected; 0/120/144/240 run uncapped above 60Hz
    const capFps = this.settings.targetFps;
    if (capFps === 30 || capFps === 60) {
      const minInterval = 1000 / capFps - 1.2;
      if (now - this.lastRenderTickMs < minInterval) {
        this.scheduleNext();
        return;
      }
      this.lastRenderTickMs = now;
    }

    const rawDt = (now - this.lastTime) * 0.001;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.0005), 0.05);

    const frameMs = Math.min(80, Math.max(0.5, rawDt * 1000));
    this.avgFrameMs = this.avgFrameMs * 0.88 + frameMs * 0.12;
    this.adaptiveCheckAccum += dt;
    const highFpsMode = capFps === 0 || capFps >= 120;
    const dropThresholdMs =
      capFps === 0 || capFps === 400 ? 2.7 : capFps === 240 ? 4.3 : highFpsMode ? 7.8 : 21;
    const boostThresholdMs =
      capFps === 0 || capFps === 400 ? 2.05 : capFps === 240 ? 3.4 : highFpsMode ? 5.5 : 14;
    if (!this.isSoftwareGl && this.adaptiveCheckAccum >= 0.45) {
      this.adaptiveCheckAccum = 0;
      let nextMult = this.adaptiveResMult;
      if (this.avgFrameMs > dropThresholdMs && this.adaptiveResMult > 0.5) {
        const step = this.avgFrameMs > 12 ? 0.14 : 0.08;
        nextMult = Math.max(0.5, this.adaptiveResMult - step);
      } else if (this.avgFrameMs < boostThresholdMs && this.adaptiveResMult < 1.0) {
        nextMult = Math.min(1.0, this.adaptiveResMult + 0.05);
      }
      if (Math.abs(nextMult - this.adaptiveResMult) > 0.01) {
        this.adaptiveResMult = nextMult;
        const nextDpr = Math.max(0.5, this.resolvedDprCap * this.settings.resolutionScale * this.adaptiveResMult);
        if (Math.abs(nextDpr - this.lastAppliedDpr) > 0.005) {
          this.lastAppliedDpr = nextDpr;
          this.renderer.setPixelRatio(nextDpr);
        }
      }
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.renderer.render(this.scene, this.camera);
      recordRenderedFrame();
      this.scheduleNext();
      return;
    }

    if (this.phase !== 'paused') {
      this.elapsed += dt;
      if (this.phase !== 'waiting') {
        this.matchTimer += dt;
      }
      if (this.phase === 'active' || this.phase === 'gliding') {
        this.survivalSeconds += dt;
      }
      if (this.phase === 'waiting') {
        this.waitingTimer = Math.max(0, this.waitingTimer - dt);
        const elapsedWait = this.waitingMaxTimer - this.waitingTimer;
        const fillFrac = Math.min(1, elapsedWait / Math.max(1, this.waitingMaxTimer * 0.55));
        const baseJoined = Math.max(8, Math.round(this.actors.length * 0.52));
        this.waitingJoinedPlayers = Math.min(
          this.actors.length,
          Math.round(baseJoined + (this.actors.length - baseJoined) * fillFrac),
        );
        for (let bi = 0; bi < this.waitingYardBeacons.length; bi++) {
          this.waitingYardBeacons[bi].rotation.z += dt * (bi % 2 === 0 ? 0.65 : -0.9);
        }
        if (this.waitingTimer <= 0) {
          this.beginMatchFromWaiting();
        }
      }
      this.updateGame(dt);
    }

    this.frameCounter++;
    this.updateCamera(dt);
    this.updateEffects(dt);
    this.shadowUpdateAccum += dt;
    if (this.sunLight.castShadow) {
      const movedShadow =
        Math.abs(this.player.x - this.lastShadowRenderX) > 0.65 ||
        Math.abs(this.player.z - this.lastShadowRenderZ) > 0.65;
      const shadowIntervalSec = highFpsMode ? 0.24 : this.avgFrameMs > 11 ? 0.25 : 0.14;
      if (this.shadowUpdateAccum >= shadowIntervalSec && (movedShadow || this.shadowUpdateAccum >= 0.45)) {
        this.shadowUpdateAccum = 0;
        this.lastShadowRenderX = this.player.x;
        this.lastShadowRenderZ = this.player.z;
        this.renderer.shadowMap.needsUpdate = true;
      }
    }
    this.renderer.render(this.scene, this.camera);
    recordRenderedFrame();

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.1) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    this.scheduleNext();
  }

  private scheduleNext() {
    scheduleHighFpsFrame({
      handle: this.frameHandle,
      targetFps: this.settings.targetFps,
      isSoftwareGl: this.isSoftwareGl,
      renderer: this.renderer,
      frameStartMs: this.lastTickStartMs,
      callback: () => this.tick(),
    });
  }

  private updateGame(dt: number) {
    // Camera orbit via Q / E or ArrowLeft / ArrowRight
    const orbitSpeed = 2.0 * this.settings.cameraSensitivity;
    if (this.keys.has('KeyQ') || this.keys.has('ArrowLeft')) this.camYaw += orbitSpeed * dt;
    if (this.keys.has('KeyE') || this.keys.has('ArrowRight')) this.camYaw -= orbitSpeed * dt;

    // Reload timer
    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const item = this.inventory[this.activeSlot];
        if (item) {
          const def = WEAPON_MAP[item.weaponId];
          const needed = def.magSize - item.ammoInMag;
          const take = Math.min(needed, item.reserveAmmo);
          item.ammoInMag += take;
          item.reserveAmmo -= take;
        }
        this.isReloading = false;
      }
    }

    // Cooldowns & auto-fire when holding left mouse button
    for (const a of this.actors) {
      if (a.fireCooldown > 0) a.fireCooldown -= dt;
      if (a.recoilKick > 0) a.recoilKick = Math.max(0, a.recoilKick - dt * 6.5);
      if (a.hitFlashTimer > 0) {
        a.hitFlashTimer -= dt;
        const flashing = a.hitFlashTimer > 0;
        for (const m of a.rig.hitMaterials) {
          m.emissiveIntensity = flashing ? 1.2 : 0;
        }
      }
      if (a.emoteTimer > 0) {
        a.emoteTimer -= dt;
        if (a.emoteTimer <= 0) a.emote = null;
      }
      if ((a.slowTimer ?? 0) > 0) {
        a.slowTimer = Math.max(0, (a.slowTimer ?? 0) - dt);
        if (a.slowTimer <= 0) a.slowFactor = 0;
      }
      if ((a.burnTimer ?? 0) > 0 && a.alive) {
        a.burnTimer = Math.max(0, (a.burnTimer ?? 0) - dt);
        a.burnTick = (a.burnTick ?? 0.5) - dt;
        if (a.burnTick <= 0) {
          a.burnTick = 0.5;
          this.spawnBurst(a.x, a.y + 1.1, a.z, '#fb923c', 5);
          this.applyDamage(a, 8, false, a.burnAttacker ?? this.player, 'PHOENIX BURN');
        }
      }
    }

    // Player respawn in TDM / Sniper Arena / Gun Game & bleed-out guard when downed
    if (!this.player.alive && this.modeDef.isTDM && this.phase === 'active') {
      this.player.respawnTimer -= dt;
      if (this.player.respawnTimer <= 0) {
        const spawnSpread =
          this.modeDef.id === 'sniper_arena' ? 28 : this.modeDef.id === 'gun_game' ? 40 : 54;
        const ang = Math.random() * Math.PI * 2;
        const rx = Math.cos(ang) * (spawnSpread * 0.45);
        const rz = Math.sin(ang) * (spawnSpread * 0.45);
        this.player.alive = true;
        this.player.downed = false;
        this.player.hp = this.player.maxHp;
        this.player.shield = Math.min(this.player.maxShield, 60);
        this.player.x = rx;
        this.player.z = rz;
        this.player.y = Math.max(WATER_LEVEL + 0.5, groundHeightAt(rx, rz));
        this.player.vx = 0;
        this.player.vy = 0;
        this.player.vz = 0;
        this.player.rig.group.position.set(this.player.x, this.player.y, this.player.z);
        this.player.rig.group.visible = true;
        this.spawnBurst(this.player.x, this.player.y + 1.2, this.player.z, '#38bdf8', 14);
      }
    } else if (this.player.downed && this.player.alive && this.phase === 'active') {
      const hasStandingMate = this.actors.some(
        (a) => !a.isPlayer && a.teamId === 0 && a.alive && !a.downed,
      );
      if (!hasStandingMate) {
        this.player.hp = 0;
        this.player.alive = false;
        this.player.downed = false;
        this.player.rig.group.visible = false;
        this.triggerMatchEnd(false);
      } else {
        this.player.hp -= dt * 3.5;
        if (this.player.hp <= 0) {
          this.player.hp = 0;
          this.player.alive = false;
          this.player.downed = false;
          this.player.rig.group.visible = false;
          const aliveReviver =
            this.actors.find((a) => !a.isPlayer && a.teamId === 0 && a.alive && a.squadRole === 'revive') ??
            this.actors.find((a) => !a.isPlayer && a.teamId === 0 && a.alive);
          if (aliveReviver && this.reviveMachines.length > 0) {
            this.simoRebootTimer = 0;
            this.phase = 'spectating';
            this.spectatingActor = aliveReviver;
            this.camYaw = aliveReviver.yaw + Math.PI;
            this.camPitch = 0.34;
            this.shakeAmp = 0;
            this.camReady = false;
          } else {
            this.triggerMatchEnd(false);
          }
        }
      }
    }

    // Automatic dynamic weather & day-night progression every 95 seconds (non-training)
    if (!this.modeDef.isTraining) {
      this.weatherCycleTimer += dt;
      if (this.weatherCycleTimer >= 95) {
        this.weatherCycleTimer = 0;
        this.cycleWeather();
      }
    }

    if (this.firingHeld && !this.buildMode && !this.editMode && (this.phase === 'active' || this.phase === 'waiting')) {
      const def = WEAPON_MAP[this.inventory[this.activeSlot]?.weaponId ?? ''];
      if (def?.isAuto) this.tryPlayerAction();
    }
    this.updateStickyAim(dt);

    // YOSBROS PRO BUILDER — Ultra-Fast Queue runner, Turbo Build, Smart Auto-Build, Smart Defense cooldown & Auto Reset
    if (this.smartDefenseCooldown > 0) this.smartDefenseCooldown = Math.max(0, this.smartDefenseCooldown - dt);
    if (this.proBuildQueue.length > 0 && this.phase === 'active') {
      this.proQueueTimer -= dt;
      let guard = 0;
      const maxStepsPerFrame = this.proBuilderConfig.godAutoMode ? 12 : 6;
      while (this.proBuildQueue.length > 0 && this.proQueueTimer <= 0 && guard < maxStepsPerFrame) {
        const next = this.proBuildQueue.shift()!;
        next.run();
        this.proQueueTimer = this.proBuildQueue[0]?.delay ?? 0;
        guard++;
      }
    }
    this.runContinuousAutoBuild(dt);
    if (
      this.firingHeld &&
      this.buildMode &&
      this.phase === 'active' &&
      this.proBuilderConfig.enabled &&
      this.proBuilderConfig.turboBuild &&
      this.isProBuilderBuildAllowed()
    ) {
      this.proTurboAccum -= dt;
      if (this.proTurboAccum <= 0) {
        this.proTurboAccum = this.getProStepDelay('build');
        this.updateBuildGhost();
        if (this.ghostValid) {
          const matToUse = this.pickAffordableMaterial(this.selectedBuildMaterial);
          if (matToUse) {
            const ok = this.placeBuildAt(
              this.selectedBuildPiece,
              matToUse,
              this.selectedEditVariant,
              this.ghostSnap.x,
              this.ghostSnap.y,
              this.ghostSnap.z,
              this.getEffectiveBuildYaw(this.selectedBuildPiece),
              0,
              true,
            );
            if (ok) this.onProBuilderStats?.({ pieces: 1 });
          }
        }
      }
    } else {
      this.proTurboAccum = 0;
    }
    if (
      this.proBuilderConfig.enabled &&
      this.proBuilderConfig.autoReset &&
      this.autoResetTimer > 0 &&
      !this.editMode &&
      this.phase === 'active' &&
      this.isProBuilderBuildAllowed()
    ) {
      this.autoResetTimer -= dt;
      const resetWait = this.proBuilderConfig.godAutoMode ? 0.85 : 2.0;
      if (this.autoResetTimer <= 0 && this.elapsed - this.lastEditedAt > resetWait) {
        this.resetNearestEdit();
      }
    }

    // AUTO ENEMY PUSH & HIGH GROUND AI step + throttled UI telemetry
    this.runAutoPushStep(dt);
    this.autoPushTelemetryAccum += dt;
    if (this.autoPushTelemetryAccum >= 0.14) {
      this.autoPushTelemetryAccum = 0;
      if (this.proBuilderConfig.autoPushEnabled) {
        this.onAutoPushTelemetry?.(this.autoPushTelemetry);
      }
    }

    // Sky Drop-Ship phase (crosses full Mega World)
    if (this.phase === 'bus') {
      this.busProgress += dt * 0.036;
      for (const r of this.shuttleRotors) r.rotation.y += dt * 22;
      this.updateShuttlePosition();
      // Let bots jump out of the airplane and parachute down live while player is onboard!
      this.updateBots(dt);
      this.acSampleAccum += dt;
      if (this.acSampleAccum >= 0.7 && this.callbacks.onAntiCheatSample) {
        this.acSampleAccum = 0;
        this.callbacks.onAntiCheatSample({
          modeId: this.modeDef.id,
          isTraining: Boolean(this.modeDef.isTraining),
          inBusOrGliding: true,
          inVehicle: false,
          speed: 0,
          maxAllowedSpeed: 40,
          stepJumpDist: 0,
          altitudeAboveGround: 0,
          firedIntervalMs: null,
          minAllowedFireIntervalMs: 120,
          lastDamage: 0,
          maxAllowedDamage: 240,
          buildsLastSec: 0,
          ammoUsedWithoutReserve: false,
          aimSnapRad: 0,
          activeCheatAimbot: Boolean(this.devConfig.aimbotEnabled || this.devConfig.kiprMode),
          activeCheatEsp: Boolean(this.devConfig.espEnabled),
          activeCheatFly: Boolean(this.devConfig.flyEnabled || this.devConfig.kiprMode),
          activeCheatSpeedMult: Number(this.devConfig.speedMult || 1),
          activeCheatInfiniteAmmo: Boolean(this.devConfig.infiniteAmmo || this.devConfig.kiprMode),
          activeCheatSss: Boolean(this.devConfig.sssMode || this.devConfig.kiprMode),
          activeCheatGodMode: Boolean(this.devConfig.godMode),
        });
      }
      if (this.busProgress >= 0.96) {
        this.dropFromBus();
      }
      return;
    }

    // Keep airplane flying across the sky after the player jumps (or during tournament spectate) until all bots drop
    if (this.botsBusActive) {
      this.busProgress += dt * 0.036;
      for (const r of this.shuttleRotors) r.rotation.y += dt * 22;
      this.updateShuttlePosition();
      const anyStillInBus = this.actors.some((a) => a.isBot && a.alive && a.inBus);
      if (this.busProgress >= 0.98 || !anyStillInBus) {
        for (const a of this.actors) {
          if (a.isBot && a.alive && a.inBus) {
            a.inBus = false;
            a.gliding = true;
            a.grounded = false;
            a.x = this.shuttleGroup.position.x + (Math.random() - 0.5) * 8;
            a.y = this.shuttleGroup.position.y - 2;
            a.z = this.shuttleGroup.position.z + (Math.random() - 0.5) * 8;
            a.vy = -6.5;
            a.rig.group.position.set(a.x, a.y, a.z);
            a.rig.group.visible = true;
          }
        }
        this.botsBusActive = false;
        this.shuttleGroup.visible = false;
      }
    }

    // Player movement (Vehicle driving OR On-Foot / Swim / Slide / Crouch / Prone)
    const cls = PLAYER_CLASSES.find((c) => c.id === this.save.equipped.classId) ?? PLAYER_CLASSES[0];
    if (this.player.alive && this.activeVehicle && this.phase === 'active') {
      const v = this.activeVehicle;
      let throttle = 0;
      let steer = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) throttle += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) throttle -= 0.7;
      if (this.keys.has('KeyA')) steer += 1;
      if (this.keys.has('KeyD')) steer -= 1;

      if (v.fuel <= 0) throttle = 0;
      const targetSpd = throttle * v.maxSpeed;
      v.speed = THREE.MathUtils.damp(v.speed, targetSpd, throttle !== 0 ? 3.2 : 2.2, dt);
      if (Math.abs(v.speed) > 0.6) {
        const turnSign = v.speed >= 0 ? 1 : -1;
        v.yaw += steer * turnSign * 1.9 * dt * Math.min(1, Math.abs(v.speed) / 8);
        v.fuel = Math.max(0, v.fuel - dt * 0.7);
      }

      const prevX = v.x;
      const prevZ = v.z;
      v.x += Math.sin(v.yaw) * v.speed * dt;
      v.z += Math.cos(v.yaw) * v.speed * dt;
      this.resolveSolidCollisions(v, prevX, prevZ, v.radius);

      const maxR = this.modeDef.isTraining ? 70 : this.mapRadius - 6;
      const rad = Math.hypot(v.x, v.z);
      if (rad > maxR) {
        v.x = (v.x / rad) * maxR;
        v.z = (v.z / rad) * maxR;
        v.speed *= 0.4;
      }

      v.y = Math.max(WATER_LEVEL + 0.15, this.getSupportHeightAt(v.x, v.z, v.y));
      v.mesh.position.set(v.x, v.y, v.z);
      v.mesh.rotation.y = v.yaw;
      for (const w of v.wheels) {
        w.rotation.x += v.speed * dt * 2.2;
      }

      this.player.x = v.x;
      this.player.y = v.y + 0.4;
      this.player.z = v.z;
      this.player.yaw = v.yaw;
      this.camYaw = THREE.MathUtils.damp(this.camYaw, v.yaw + Math.PI, 2.5, dt);

      if (this.activeHeadlight) {
        if (this.activeHeadlightOn) {
          this.activeHeadlight.intensity = 4.8;
          const sinY = Math.sin(v.yaw);
          const cosY = Math.cos(v.yaw);
          this.activeHeadlight.position.set(v.x + sinY * 2.2, v.y + 1.1, v.z + cosY * 2.2);
          this.activeHeadlight.target.position.set(v.x + sinY * 18, v.y + 0.4, v.z + cosY * 18);
        } else {
          this.activeHeadlight.intensity = 0;
        }
      }

      if (Math.abs(v.speed) > 2) {
        this.vehicleAudioAccum += dt;
        if (this.vehicleAudioAccum > 0.12) {
          this.vehicleAudioAccum = 0;
          yosAudio.playVehiclePulse(Math.abs(v.speed) / v.maxSpeed);
          if (Math.random() > 0.55) {
            this.spawnBurst(v.x - Math.sin(v.yaw) * 2.1, v.y + 0.25, v.z - Math.cos(v.yaw) * 2.1, '#78716c', 1);
          }
        }
      }
    } else {
      if (this.activeHeadlight && this.activeHeadlight.intensity > 0) {
        this.activeHeadlight.intensity = 0;
      }
    }
    if (!this.activeVehicle && this.player.alive && (this.phase === 'active' || this.phase === 'gliding' || this.phase === 'waiting')) {
      let fwd = 0;
      let right = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fwd += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fwd -= 1;
      if (this.keys.has('KeyD')) right += 1;
      if (this.keys.has('KeyA')) right -= 1;
      right += this.virtualMoveX;
      fwd -= this.virtualMoveY;

      const hasManualMove = Math.hypot(fwd, right) > 0.08;
      const autoSteerEnabled =
        (this.isDevAllowedInCurrentMode() && this.devConfig.autoPlayEnabled) ||
        (this.proBuilderConfig.autoPushEnabled && !this.autoPushForceCancel);
      if (
        autoSteerEnabled &&
        !hasManualMove &&
        (this.phase === 'active' || this.phase === 'gliding')
      ) {
        fwd = this.autoPushMoveInput.fwd;
        right = this.autoPushMoveInput.right;
      }

      const mag = Math.hypot(fwd, right);
      if (mag > 1) {
        fwd /= mag;
        right /= mag;
      }

      if (this.playerSlideTimer > 0) {
        this.playerSlideTimer -= dt;
        if (this.playerSlideTimer <= 0) this.playerCrouch = false;
      }

      const isWaiting = this.phase === 'waiting';
      const rawTerrainY = isWaiting ? this.waitingFloorY : this.modeDef.isTraining ? 0 : groundHeightAt(this.player.x, this.player.z);
      const supportProbeY = isWaiting
        ? this.getWaitingSupportHeightAt(this.player.x, this.player.z, this.player.y)
        : this.modeDef.isTraining
          ? 0
          : this.getSupportHeightAt(this.player.x, this.player.z, this.player.y);
      const waveY = this.waterSystem ? this.waterSystem.sampleWaterHeight(this.player.x, this.player.z, this.elapsed) : WATER_LEVEL;
      const inDeepWater =
        !isWaiting &&
        !this.modeDef.isTraining &&
        supportProbeY <= WATER_LEVEL + 0.55 &&
        rawTerrainY < WATER_LEVEL - 0.35 &&
        this.player.y <= waveY + 0.55 &&
        !this.player.gliding;

      // Water entry splash burst & wake ring
      if (inDeepWater && !this.wasInWater) {
        yosAudio.playSplash();
        this.waterSystem?.spawnWake(this.player.x, this.player.z, 1.35);
        this.spawnBurst(this.player.x, waveY + 0.25, this.player.z, '#e0f2fe', 14);
      } else if (!inDeepWater && this.wasInWater && this.player.vy > 2.2) {
        yosAudio.playSurface();
        this.waterSystem?.spawnWake(this.player.x, this.player.z, 1.0);
        this.spawnBurst(this.player.x, waveY + 0.2, this.player.z, '#e0f2fe', 8);
      }
      this.wasInWater = inDeepWater;

      const autoSprintActive =
        ((this.isDevAllowedInCurrentMode() && this.devConfig.autoPlayEnabled) ||
          (this.proBuilderConfig.autoPushEnabled && !this.autoPushForceCancel)) &&
        !hasManualMove &&
        this.autoPushMoveInput.sprint;
      const sprint =
        (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.mobileSprint || autoSprintActive) &&
        !this.playerCrouch &&
        !this.playerProne &&
        !this.mobileAiming;
      let baseSpeed = 11.4;
      if (this.player.gliding) baseSpeed = 21;
      else if (this.playerSlideTimer > 0) baseSpeed = 19.2;
      else if (inDeepWater) baseSpeed = sprint ? 11.2 : 6.4;
      else if (this.playerProne) baseSpeed = 4.6;
      else if (this.playerCrouch) baseSpeed = 6.6;
      else if (sprint) baseSpeed = 16.5;

      const modeSpeedBoost =
        this.modeDef.id === 'cyber_wars' ? 1.22 : this.modeDef.id === 'blitz_royale' ? 1.18 : 1;
      const speedBoost =
        (this.modeDef.isTraining && this.activeTrainingCodes.has('mythic_arsenal') ? 1.35 : 1) * modeSpeedBoost;
      const devAllowed = this.isDevAllowedInCurrentMode();
      const kiprActive = devAllowed && this.devConfig.kiprMode;
      const devSpeedMult = devAllowed ? THREE.MathUtils.clamp(this.devConfig.speedMult, 1, 3) : 1;
      const flyActive = devAllowed && (this.devConfig.flyEnabled || kiprActive);
      const speed = baseSpeed * cls.speedMult * speedBoost * devSpeedMult * (flyActive ? (kiprActive ? 1.55 : 1.35) : 1);

      const forwardX = -Math.sin(this.camYaw);
      const forwardZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);

      const moveX = (forwardX * fwd + rightX * right) * speed;
      const moveZ = (forwardZ * fwd + rightZ * right) * speed;

      const prevX = this.player.x;
      const prevZ = this.player.z;
      this.player.vx = THREE.MathUtils.damp(this.player.vx, moveX, this.playerSlideTimer > 0 ? 4 : 11, dt);
      this.player.vz = THREE.MathUtils.damp(this.player.vz, moveZ, this.playerSlideTimer > 0 ? 4 : 11, dt);
      this.player.x += this.player.vx * dt;
      this.player.z += this.player.vz * dt;

      // Solid collisions with waiting arena props or ground island builds/obstacles
      if (isWaiting) {
        this.resolveWaitingCollisions(this.player, prevX, prevZ, 0.58);
        this.resolveBuildOnlyCollisions(this.player, prevX, prevZ, 0.58);
      } else if (!(devAllowed && this.devConfig.noClip)) {
        this.resolveSolidCollisions(this.player, prevX, prevZ, 0.58);
      }

      // Auto HP + Shield regen if toggled
      if (devAllowed && this.devConfig.instantShieldRegen && this.player.alive) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + dt * 45);
        this.player.shield = Math.min(this.player.maxShield, this.player.shield + dt * 55);
      }

      // Keep inside active mode world bounds
      const maxR = isWaiting ? this.waitingRadius - 1.35 : this.modeDef.isTraining ? 72 : this.mapRadius - 4;
      const r = Math.hypot(this.player.x, this.player.z);
      if (r > maxR) {
        this.player.x = (this.player.x / r) * maxR;
        this.player.z = (this.player.z / r) * maxR;
      }

      // Gravity & gliding + ceiling collision + PRO SWIMMING / DIVING / BUOYANCY OR Dev Fly Mode
      const prevY = this.player.y;
      if (flyActive) {
        if (this.phase === 'gliding' || this.player.gliding) {
          this.player.gliding = false;
          this.phase = 'active';
        }
        let targetVy = 0;
        if (this.keys.has('Space')) targetVy = 16;
        else if (this.keys.has('KeyC') || this.keys.has('ControlLeft') || this.keys.has('ControlRight')) targetVy = -16;
        this.player.vy = THREE.MathUtils.damp(this.player.vy, targetVy, 12, dt);
        this.player.y = Math.min(130, this.player.y + this.player.vy * dt);
        const supportY = isWaiting
          ? this.getWaitingSupportHeightAt(this.player.x, this.player.z, this.player.y)
          : inDeepWater
            ? waveY - 0.55
            : this.getSupportHeightAt(this.player.x, this.player.z, this.player.y);
        if (this.player.y <= supportY) {
          this.player.y = supportY;
          this.player.vy = Math.max(0, this.player.vy);
          this.player.grounded = true;
        } else {
          this.player.grounded = false;
        }
      } else if (inDeepWater) {
        const diveHeld = this.keys.has('KeyC') || this.keys.has('ControlLeft') || this.keys.has('ControlRight');
        const riseHeld = this.keys.has('Space');
        const surfaceY = waveY - 0.62;
        const floorY = Math.max(rawTerrainY + 0.35, WATER_LEVEL - 4.8);
        if (diveHeld) {
          this.player.vy = THREE.MathUtils.damp(this.player.vy, -4.8, 7, dt);
          if (this.player.y + 1.1 >= WATER_LEVEL && this.player.vy < -1.8) {
            yosAudio.playDive();
          }
        } else if (riseHeld) {
          if (this.player.y >= surfaceY - 0.28) {
            // Clean dolphin jump out of the water onto shore or over waves!
            this.player.vy = 9.4;
            this.player.y = surfaceY + 0.48;
            yosAudio.playSurface();
            this.waterSystem?.spawnWake(this.player.x, this.player.z, 1.25);
          } else {
            this.player.vy = THREE.MathUtils.damp(this.player.vy, 5.6, 8, dt);
          }
        } else {
          // Gentle natural buoyancy toward wave surface (unless intentionally deep diving)
          const targetBuoy = this.player.y < surfaceY - 0.9 ? this.player.y + 0.35 : surfaceY;
          this.player.vy = THREE.MathUtils.damp(this.player.vy, (targetBuoy - this.player.y) * 4.5, 6, dt);
        }
        this.player.y = THREE.MathUtils.clamp(this.player.y + this.player.vy * dt, floorY, surfaceY + 1.6);
        this.player.grounded = this.player.y >= surfaceY - 0.35 && this.player.y <= surfaceY + 0.15;
      } else {
        const gravScale = this.modeDef.isTraining && this.activeTrainingCodes.has('low_grav_ammo') ? 0.48 : 1;
        const grav = (this.player.gliding ? 3.5 : this.modeDef.isLTM ? 16 : 26) * gravScale;
        this.player.vy -= grav * dt;
        if (this.player.gliding) this.player.vy = Math.max(-7.5, this.player.vy);
        this.player.y += this.player.vy * dt;

        if (!isWaiting && this.player.vy > 0) {
          const ceilingY = this.getCeilingHeightAt(this.player.x, this.player.z, prevY);
          if (this.player.y + 1.72 > ceilingY) {
            this.player.y = Math.max(prevY, ceilingY - 1.72);
            this.player.vy = 0;
          }
        }

        const supportY = isWaiting
          ? this.getWaitingSupportHeightAt(this.player.x, this.player.z, this.player.y)
          : this.getSupportHeightAt(this.player.x, this.player.z, this.player.y);
        if (this.player.y <= supportY) {
          this.player.y = supportY;
          this.player.vy = 0;
          this.player.grounded = true;
          if (this.player.gliding) {
            this.player.gliding = false;
            this.phase = 'active';
            if (this.isKuramaDropActive()) {
              this.triggerKuramaLandingWave(this.player.x, supportY, this.player.z);
            }
          }
        } else {
          this.player.grounded = false;
        }
        if (this.player.gliding && this.isKuramaDropActive()) {
          this.kuramaTrailAccum += dt;
          if (this.kuramaTrailAccum >= 0.07) {
            this.kuramaTrailAccum = 0;
            const isBaryon = this.isKuramaBaryonDrop();
            const backX = Math.sin(this.player.yaw);
            const backZ = Math.cos(this.player.yaw);
            this.spawnBurst(
              this.player.x - backX * 1.4,
              this.player.y - 0.75,
              this.player.z - backZ * 1.4,
              isBaryon ? '#ef4444' : '#fbbf24',
              2,
            );
          }
        }
      }

      // Underwater oxygen & subtle bubble stream
      const isHeadSubmerged = inDeepWater && this.player.y + 1.25 < WATER_LEVEL;
      if (isHeadSubmerged) {
        this.playerOxygen = Math.max(0, this.playerOxygen - dt * 6.5);
        this.bubbleAccum += dt;
        if (this.bubbleAccum >= 0.22) {
          this.bubbleAccum = 0;
          this.waterSystem?.spawnBubble(this.player.x, this.player.y + 1.35, this.player.z);
        }
        if (this.playerOxygen <= 0 && this.player.alive && this.phase === 'active') {
          this.player.hp = Math.max(1, this.player.hp - dt * 8);
        }
      } else {
        this.playerOxygen = Math.min(100, this.playerOxygen + dt * 28);
      }

      // Safety anti-void clamp (prevents falling through map or NaN corruption)
      if (!Number.isFinite(this.player.x) || !Number.isFinite(this.player.z) || !Number.isFinite(this.player.y) || this.player.y < (isWaiting ? this.waitingFloorY - 4 : -18)) {
        this.player.x = 0;
        this.player.z = isWaiting ? 3.2 : this.modeDef.isTraining ? 14 : 0;
        this.player.y = isWaiting ? this.waitingFloorY + 0.62 : Math.max(WATER_LEVEL + 0.5, this.modeDef.isTraining ? 0 : groundHeightAt(0, 0));
        this.player.vx = 0;
        this.player.vy = 0;
        this.player.vz = 0;
        this.player.grounded = true;
      }

      if (inDeepWater) this.player.stance = 'swim';
      else if (this.playerSlideTimer > 0) this.player.stance = 'slide';
      else if (this.playerProne) this.player.stance = 'prone';
      else if (this.playerCrouch) this.player.stance = 'crouch';
      else this.player.stance = 'stand';

      const hSpeed = Math.hypot(this.player.vx, this.player.vz);
      if (this.mobileAiming || this.firingHeld || this.camCombatTimer > 0.1) {
        const aimFaceYaw = this.camYaw + Math.PI;
        let fDiff = aimFaceYaw - this.player.yaw;
        while (fDiff > Math.PI) fDiff -= Math.PI * 2;
        while (fDiff < -Math.PI) fDiff += Math.PI * 2;
        this.player.yaw += fDiff * Math.min(1, dt * (this.mobileAiming || this.firingHeld ? 18 : 10));
      } else if (hSpeed > 1.2) {
        const moveYaw = Math.atan2(this.player.vx, this.player.vz);
        let mDiff = moveYaw - this.player.yaw;
        while (mDiff > Math.PI) mDiff -= Math.PI * 2;
        while (mDiff < -Math.PI) mDiff += Math.PI * 2;
        this.player.yaw += mDiff * Math.min(1, dt * 16);
      }
      if (inDeepWater && hSpeed > 0.6) {
        this.swimWakeAccum += dt * (sprint ? 2.4 : 1.35);
        if (this.swimWakeAccum >= 0.42) {
          this.swimWakeAccum = 0;
          this.waterSystem?.spawnWake(this.player.x, this.player.z, sprint ? 1.15 : 0.85);
        }
      }
      if (this.player.grounded && hSpeed > 2) {
        this.stepAccum += dt * hSpeed;
        if (this.stepAccum > 5.2) {
          this.stepAccum = 0;
          if (inDeepWater) yosAudio.playSplash();
          else yosAudio.playFootstep();
        }
      }

      this.player.rig.group.position.set(this.player.x, this.player.y, this.player.z);
      this.player.rig.group.rotation.y = this.player.yaw;
      animateHeroRig(this.player.rig, this.elapsed, {
        speed: hSpeed,
        grounded: this.player.grounded,
        gliding: this.player.gliding,
        emote: this.player.emote,
        aimPitch: this.camPitch,
        stance: this.player.stance,
        recoilKick: this.player.recoilKick,
        inMatch: true,
        aiming: this.mobileAiming,
      });

      // Track lightweight movement/altitude/snap telemetry for anti-cheat sampling
      if (this.acHasPrevPos) {
        const stepDist = Math.hypot(this.player.x - this.acPrevX, this.player.z - this.acPrevZ);
        if (stepDist > this.acMaxStepJump) this.acMaxStepJump = stepDist;
      }
      this.acPrevX = this.player.x;
      this.acPrevZ = this.player.z;
      this.acHasPrevPos = true;
      if (hSpeed > this.acMaxObservedSpeed) this.acMaxObservedSpeed = hSpeed;

      let yawDiff = Math.abs(this.camYaw - this.acPrevCamYaw);
      if (yawDiff > Math.PI) yawDiff = Math.PI * 2 - yawDiff;
      if (yawDiff > this.acMaxYawSnap) this.acMaxYawSnap = yawDiff;
      this.acPrevCamYaw = this.camYaw;

      this.acSampleAccum += dt;
      if (this.phase !== 'waiting' && this.acSampleAccum >= 0.7 && this.callbacks.onAntiCheatSample) {
        this.acSampleAccum = 0;
        const supY = this.getSupportHeightAt(this.player.x, this.player.z, this.player.y);
        const legitSpeedCap = Math.max(24, baseSpeed * cls.speedMult * speedBoost * 1.18);
        this.callbacks.onAntiCheatSample({
          modeId: this.modeDef.id,
          isTraining: Boolean(this.modeDef.isTraining),
          inBusOrGliding: this.player.gliding,
          inVehicle: Boolean(this.activeVehicle),
          speed: this.acMaxObservedSpeed,
          maxAllowedSpeed: legitSpeedCap,
          stepJumpDist: this.acMaxStepJump,
          altitudeAboveGround: this.player.y - supY,
          firedIntervalMs: this.acMinShotIntervalMs,
          minAllowedFireIntervalMs: this.acMinAllowedFireMs,
          lastDamage: this.acMaxDamageHit,
          maxAllowedDamage: this.acMaxAllowedDmg,
          buildsLastSec: this.acMaxBuildsPerSec,
          ammoUsedWithoutReserve: this.acAmmoViolation,
          aimSnapRad: this.acMaxYawSnap,
          activeCheatAimbot: Boolean(this.devConfig.aimbotEnabled || this.devConfig.kiprMode),
          activeCheatEsp: Boolean(this.devConfig.espEnabled),
          activeCheatFly: Boolean(this.devConfig.flyEnabled || this.devConfig.kiprMode),
          activeCheatSpeedMult: Number(this.devConfig.speedMult || 1),
          activeCheatInfiniteAmmo: Boolean(this.devConfig.infiniteAmmo || this.devConfig.kiprMode),
          activeCheatSss: Boolean(this.devConfig.sssMode || this.devConfig.kiprMode),
          activeCheatGodMode: Boolean(this.devConfig.godMode),
        });
        this.acMaxStepJump = 0;
        this.acMaxObservedSpeed = 0;
        this.acMinShotIntervalMs = null;
        this.acMaxDamageHit = 0;
        this.acMaxBuildsPerSec = 0;
        this.acMaxYawSnap = 0;
        this.acAmmoViolation = false;
      }
    }

    // Update ghost placement snapped to 4m grid & elevated ramp/floor levels
    if (this.buildMode) {
      this.updateBuildGhost();
    }

    // Update interact & revive prompts
    this.interactPrompt = null;
    this.revivePrompt = null;
    if (this.activeVehicle) {
      this.interactPrompt = { ar: 'اضغط F للخروج من المركبة', en: 'Press F to exit vehicle' };
    } else {
      if (
        this.modeDef.isTraining &&
        Math.hypot(this.codeTerminalPos.x - this.player.x, this.codeTerminalPos.z - this.player.z) < 4.8
      ) {
        this.interactPrompt = { ar: 'اضغط F لفتح منصة الأكواد (6 أرقام)', en: 'Press F to open Code Platform (6 digits)' };
      }
      if (!this.interactPrompt && this.reviveMachines.length > 0) {
        const hasDeadMate = this.actors.some((a) => !a.isPlayer && a.teamId === 0 && !a.alive);
        const nearM = this.getNearestReviveMachine(this.player.x, this.player.z, false);
        if (hasDeadMate && nearM && Math.hypot(nearM.x - this.player.x, nearM.z - this.player.z) < 5.6) {
          const curTok = this.player.ffTokens ?? 0;
          this.interactPrompt =
            curTok >= REVIVE_TOKEN_COST
              ? { ar: `اضغط F لإنعاش زميلك (-${REVIVE_TOKEN_COST} توكن)`, en: `Press F to Revive teammate (-${REVIVE_TOKEN_COST} Tokens)` }
              : { ar: `تحتاج ${REVIVE_TOKEN_COST} توكن للإنعاش (لديك ${curTok})`, en: `Need ${REVIVE_TOKEN_COST} Tokens to Revive (Have ${curTok})` };
        }
      }
      if (!this.interactPrompt) {
        for (const ad of this.airdrops) {
          if (!ad.opened && ad.landed && Math.hypot(ad.x - this.player.x, ad.z - this.player.z) < 5.2) {
            this.interactPrompt = { ar: 'اضغط F لفتح صندوق الإسقاط الجوي (+75 XP)', en: 'Press F to open Supply Drop (+75 XP)' };
            break;
          }
        }
      }
      if (!this.interactPrompt) {
        for (const ch of this.chests) {
          if (ch.opened) continue;
          const d = Math.hypot(ch.x - this.player.x, ch.z - this.player.z);
          if (d < 4.8) {
            const distM = Math.max(1, Math.round(d));
            this.interactPrompt = ch.isMythic
              ? { ar: `اضغط F لفتح صندوق أسطوري (${distM}m)`, en: `Press F to open Mythic Chest (${distM}m)` }
              : { ar: `اضغط F لفتح صندوق الإمدادات (${distM}m)`, en: `Press F to open Supply Chest (${distM}m)` };
            break;
          }
        }
      }
      if (!this.interactPrompt) {
        for (const v of this.vehicles) {
          if (Math.hypot(v.x - this.player.x, v.z - this.player.z) < 4.8) {
            this.interactPrompt = { ar: `اضغط F لقيادة ${v.name.ar}`, en: `Press F to drive ${v.name.en}` };
            break;
          }
        }
      }
    }
    for (const rm of this.reviveMachines) {
      rm.ring.rotation.z += dt * 1.1;
      rm.topRing.rotation.z -= dt * 1.5;
      rm.topRing.position.y = 3.45 + Math.sin(this.elapsed * 2.6) * 0.14;
    }
    if (this.tokenPickups.length > 0) {
      const pCollectRadius = this.activeVehicle ? 4.6 : 3.4;
      const pCanCollect = this.player.alive && !this.player.inBus && !this.player.gliding && this.phase === 'active';
      for (const tp of this.tokenPickups) {
        if (tp.collected) continue;
        const dx = tp.x - this.player.x;
        const dz = tp.z - this.player.z;
        const dSq = dx * dx + dz * dz;
        if (pCanCollect && dSq < pCollectRadius * pCollectRadius) {
          tp.collected = true;
          tp.mesh.visible = false;
          this.player.ffTokens = (this.player.ffTokens ?? 0) + tp.amount;
          yosAudio.playChest();
          this.spawnBurst(tp.x, tp.y + 0.9, tp.z, '#facc15', 14);
          this.spawnHitNumber(new THREE.Vector3(tp.x, tp.y + 1.5, tp.z), tp.amount, false, false, `+${tp.amount} TOKEN`);
          continue;
        }
        if (dSq < 110 * 110) {
          tp.coin.rotation.z += dt * 2.4;
          tp.coin.position.y = 0.88 + Math.sin(this.elapsed * 3.1 + tp.x) * 0.14;
          tp.ring.scale.setScalar(1 + Math.sin(this.elapsed * 3.6 + tp.z) * 0.08);
        }
      }
    }
    if (this.codeTerminalRing) {
      this.codeTerminalRing.rotation.z += dt * 1.4;
      const pulse = 1 + Math.sin(this.elapsed * 3.2) * 0.04;
      this.codeTerminalRing.scale.setScalar(pulse);
    }
    for (const a of this.actors) {
      if (!a.isPlayer && a.teamId === 0 && a.downed && a.alive && Math.hypot(a.x - this.player.x, a.z - this.player.z) < 4.8) {
        this.revivePrompt = { name: a.name, progress: a.reviveProgress };
        break;
      }
    }

    // Update Training targets (ENDLESS — counts UP until the player manually exits!)
    if (this.modeDef.isTraining) {
      this.trainingTimer += dt;
      for (const tt of this.trainingTargets) {
        if (!tt.alive) {
          tt.respawn -= dt;
          if (tt.respawn <= 0) {
            tt.alive = true;
            tt.mesh.visible = true;
          }
          continue;
        }
        tt.mesh.position.x = tt.baseX + Math.sin(this.elapsed * tt.speed + tt.phase) * tt.amp;
      }
    }

    // Dynamically track sun shadows near player across the 4.4x Mega Map (snapped every 3.5m to prevent shadow-map swimming)
    if (Math.hypot(this.player.x - this.lastShadowSnapX, this.player.z - this.lastShadowSnapZ) >= 3.5) {
      this.lastShadowSnapX = this.player.x;
      this.lastShadowSnapZ = this.player.z;
      const offX = this.sunLight.position.x - this.sunLight.target.position.x;
      const offY = this.sunLight.position.y;
      const offZ = this.sunLight.position.z - this.sunLight.target.position.z;
      this.sunLight.target.position.set(this.player.x, 0, this.player.z);
      this.sunLight.position.set(this.player.x + offX, offY, this.player.z + offZ);
    }

    // Storm circle logic
    if (this.stormWall.visible && this.phase === 'active') {
      const isTurboStorm = this.modeDef.id === 'blitz_royale' || this.modeDef.id === 'cyber_wars';
      this.stormTimer -= dt;
      if (this.stormTimer <= 0) {
        if (!this.stormShrinking) {
          this.stormShrinking = true;
          this.stormTimer = isTurboStorm ? 12 : 18;
          yosAudio.playStormWarn();
        } else {
          this.stormShrinking = false;
          this.stormPhase++;
          this.stormTimer = isTurboStorm ? 9 : 16;
          this.nextStormRadius = Math.max(12, this.stormRadius * 0.56);
        }
      }
      if (this.stormShrinking) {
        const stormShrinkRate = isTurboStorm ? 10.5 : 5.2;
        this.stormRadius = Math.max(this.nextStormRadius, this.stormRadius - dt * stormShrinkRate);
      }
      this.updateStormVisuals();

      // Storm damage tick (fairer early phases so bots rotate in instead of dying quickly)
      this.stormDmgAccum += dt;
      if (this.stormDmgAccum >= 1.2) {
        this.stormDmgAccum = 0;
        const dmg = Math.round(1 + this.stormPhase * 1.5);
        for (const a of this.actors) {
          if (!a.alive || a.inBus || a.gliding) continue;
          const dist = Math.hypot(a.x - this.stormCenterX, a.z - this.stormCenterZ);
          if (dist > this.stormRadius) {
            this.applyDamage(a, dmg, false, a, 'Storm');
          }
        }
      }

      // Periodic Supply Drops during active Battle Royale / Zone Wars matches
      if (this.airdrops.filter((a) => !a.opened).length < 2) {
        this.airdropSpawnTimer -= dt;
        if (this.airdropSpawnTimer <= 0) {
          this.airdropSpawnTimer = 34;
          this.spawnSupplyDrop();
        }
      }
    }

    // Update descending Supply Drops
    for (const ad of this.airdrops) {
      if (ad.opened || ad.landed) continue;
      ad.y -= dt * 7.5;
      ad.mesh.rotation.y += dt * 0.45;
      if (ad.y <= ad.targetY) {
        ad.y = ad.targetY;
        ad.landed = true;
        ad.canopy.visible = false;
        this.spawnBurst(ad.x, ad.y + 0.6, ad.z, '#e2e8f0', 14);
      }
      ad.mesh.position.y = ad.y;
    }

    // Smart AI Bots
    this.updateBots(dt);

    // Check Win Conditions
    if (this.isTournamentSpectate && this.phase === 'spectating' && !this.tournamentWinnerName) {
      const aliveBots = this.actors.filter((a) => !a.isPlayer && a.alive);
      if (aliveBots.length === 1) {
        this.tournamentWinnerName = aliveBots[0].name;
        this.spectatingActor = aliveBots[0];
        this.triggerTournamentCelebration(aliveBots[0]);
      }
    } else if (!this.resultSent && (this.phase === 'active' || this.phase === 'gliding')) {
      if (this.modeDef.isTDM) {
        if (this.tdmScoreBlue >= this.tdmTargetScore) this.triggerMatchEnd(true);
        else if (this.tdmScoreRed >= this.tdmTargetScore) this.triggerMatchEnd(false);
      } else if (!this.modeDef.isCreative && !this.modeDef.isTraining && this.actors.some((a) => a.teamId !== 0)) {
        const aliveEnemies = this.actors.filter((a) => a.alive && a.teamId !== 0).length;
        if (aliveEnemies === 0 && this.player.alive) {
          this.triggerMatchEnd(true);
        }
      }
    }

    // Zero Build / Sniper Battle regenerating overshield
    if ((this.modeDef.id === 'zero_build' || this.modeDef.id === 'sniper_battle') && this.player.alive && this.player.shield < 50) {
      this.player.shield = Math.min(50, this.player.shield + dt * 2.5);
    }

    // Check if crosshair is hovering an enemy or target + Optional Aim Assist Auto-Fire in Training/Private
    const dir = this.getAimDirectionFromCursor();
    this.aimingTarget = Boolean(this.aimbotLockedName || this.stickyAimLocked);
    if (!this.aimingTarget) {
      for (const a of this.actors) {
        if (a.isPlayer || !a.alive || a.teamId === 0) continue;
        const toX = a.x - this.player.x;
        const toZ = a.z - this.player.z;
        const proj = toX * dir.x + toZ * dir.z;
        if (proj > 0 && proj < 130) {
          const distSq = Math.pow(this.player.x + dir.x * proj - a.x, 2) + Math.pow(this.player.z + dir.z * proj - a.z, 2);
          if (distSq < 1.6) {
            this.aimingTarget = true;
            break;
          }
        }
      }
    }
    if (this.isKiprActive() && (this.phase === 'active' || this.phase === 'gliding') && !this.buildMode && !this.editMode && !this.activeVehicle && this.player.alive) {
      const hasEnemyInRange =
        this.actors.some((a) => !a.isPlayer && a.alive && a.teamId !== 0) ||
        (this.modeDef.isTraining && this.trainingTargets.some((tt) => tt.alive));
      if (hasEnemyInRange && this.player.fireCooldown <= 0) {
        const heldItem = this.inventory[this.activeSlot];
        const heldDef = heldItem ? WEAPON_MAP[heldItem.weaponId] : null;
        if (!heldDef || heldDef.category === 'melee' || heldDef.category === 'heal' || heldDef.category === 'shield' || heldDef.category === 'mobility') {
          this.ensureBestCombatWeapon(160);
        }
        this.isReloading = false;
        this.aimbotLockedName = 'KIPR · ALL';
        this.tryPlayerAction();
      }
    } else if (
      this.isDevAllowedInCurrentMode() &&
      this.devConfig.aimbotEnabled &&
      this.devConfig.aimbotAutoFire &&
      this.aimbotLockedName &&
      this.phase === 'active' &&
      !this.buildMode &&
      !this.editMode &&
      this.player.fireCooldown <= 0 &&
      !this.isReloading
    ) {
      const heldItem = this.inventory[this.activeSlot];
      const heldDef = heldItem ? WEAPON_MAP[heldItem.weaponId] : null;
      if (heldDef && heldDef.category !== 'melee' && heldDef.category !== 'heal' && heldDef.category !== 'shield') {
        this.tryPlayerAction();
      }
    }
    // Interpolate real remote squadmates & broadcast local state (~15Hz)
    if (this.remoteTeammates.size > 0) {
      const alpha = Math.min(1, dt * 12);
      for (const entry of this.remoteTeammates.values()) {
        const a = entry.actor;
        a.x = THREE.MathUtils.lerp(a.x, entry.targetX, alpha);
        a.y = THREE.MathUtils.lerp(a.y, entry.targetY, alpha);
        a.z = THREE.MathUtils.lerp(a.z, entry.targetZ, alpha);
        a.yaw = THREE.MathUtils.lerp(a.yaw, entry.targetYaw, alpha);
        a.rig.group.position.set(a.x, a.y, a.z);
        a.rig.group.rotation.y = a.yaw;
        animateHeroRig(a.rig, this.elapsed, {
          speed: entry.targetSpeed,
          grounded: !a.gliding,
          gliding: a.gliding,
          emote: a.emote,
          stance: a.stance,
          inMatch: true,
        });
      }
    }
    if (squadClient.getState().room) {
      this.squadSyncAccum += dt;
      if (this.squadSyncAccum >= 0.065) {
        this.squadSyncAccum = 0;
        squadClient.sendState({
          x: this.player.x,
          y: this.player.y,
          z: this.player.z,
          yaw: this.player.yaw,
          speed: Math.hypot(this.player.vx, this.player.vz),
          hp: Math.round(this.player.hp),
          shield: Math.round(this.player.shield),
          alive: this.player.alive,
          downed: this.player.downed,
          gliding: this.player.gliding,
          stance: this.player.stance,
          weaponId: this.player.weaponId,
          emote: this.player.emote,
          inVehicle: Boolean(this.activeVehicle),
        });
      }
    }

  }

  private placeBotGridPiece(
    type: BuildPieceType,
    material: BuildMaterial,
    x: number,
    y: number,
    z: number,
    rotY: number,
    teamId: number,
    edit: BuildEditMode = 'solid',
  ): boolean {
    if (this.hasIdenticalBuildAt(type, x, y, z, rotY)) return false;
    return this.placeBuildAt(type, material, edit, x, y, z, rotY, teamId, false);
  }

  private equipBotWeapon(bot: Actor, weaponId: string) {
    const def = WEAPON_MAP[weaponId];
    if (!def) return;
    bot.weaponId = weaponId;
    setHeroRigWeapon(
      bot.rig,
      def.category,
      def.color,
      bot.teamId === 0 ? '#38bdf8' : this.isTournamentMatch ? '#facc15' : '#fb7185',
    );
  }

  private tryBotUpgradeWeapon(bot: Actor, candidateId: string) {
    if (
      this.modeDef.isTraining ||
      this.modeDef.id === 'gun_game' ||
      this.modeDef.id === 'cyber_wars' ||
      this.modeDef.id === 'headshot_only'
    ) {
      return;
    }
    const candDef = WEAPON_MAP[candidateId];
    if (!candDef || candDef.category === 'melee' || candDef.category === 'heal') return;
    const isSniperOnly =
      this.modeDef.id === 'sniper_battle' || this.modeDef.id === 'one_shot' || this.modeDef.id === 'sniper_arena';
    if (isSniperOnly && candDef.category !== 'sniper') return;

    const candScore = BOT_RARITY_SCORE[candDef.rarity] ?? 1;
    if (!isSniperOnly && (candDef.category === 'shotgun' || candDef.category === 'smg')) {
      const curCloseScore = bot.aiCloseWeaponId ? (BOT_RARITY_SCORE[WEAPON_MAP[bot.aiCloseWeaponId]?.rarity ?? 'common'] ?? 1) : 0;
      if (candScore > curCloseScore) {
        bot.aiCloseWeaponId = candidateId;
      }
      return;
    }
    const curPrimId = bot.aiPrimaryWeaponId ?? bot.weaponId;
    const curPrimScore = BOT_RARITY_SCORE[WEAPON_MAP[curPrimId]?.rarity ?? 'common'] ?? 1;
    if (candScore > curPrimScore) {
      bot.aiPrimaryWeaponId = candidateId;
      if (bot.weaponId === curPrimId) {
        this.equipBotWeapon(bot, candidateId);
      }
    }
  }

  private hasBuildInCell(type: BuildPieceType, cx: number, cy: number, cz: number): boolean {
    for (const b of this.builds) {
      if (b.type !== type) continue;
      if (Math.abs(b.x - cx) < 0.35 && Math.abs(b.y - cy) < 0.5 && Math.abs(b.z - cz) < 0.35) {
        return true;
      }
    }
    return false;
  }

  private executeBotTacticalBuild(
    bot: Actor,
    enemy: Actor,
    enemyDist: number,
    isTourneyPro: boolean,
    isProMode: boolean,
    skill = isTourneyPro ? 0.96 : isProMode ? 0.78 : 0.6,
    playstyle: Actor['aiPlaystyle'] = 'tactician',
  ): boolean {
    const isHumanPro = isTourneyPro || skill >= 0.7 || playstyle === 'builder';
    const emergencyBox = bot.hp < 58 || bot.hitFlashTimer > 0.02;
    const maxTotalBuilds = isTourneyPro ? 680 : isHumanPro ? 460 : emergencyBox ? 320 : 260;
    if (this.builds.length >= maxTotalBuilds) return false;

    // Snap strictly to 4m x 4m x 3.4m cardinal grid facing the enemy
    const faceYaw = Math.atan2(enemy.x - bot.x, enemy.z - bot.z);
    const snapYaw = Math.round(faceYaw / (Math.PI / 2)) * (Math.PI / 2);
    const fx = Math.round(Math.sin(snapYaw));
    const fz = Math.round(Math.cos(snapYaw));
    const rx = fz;
    const rz = -fx;
    const sideYaw = snapYaw + Math.PI / 2;

    const cx = Math.round(bot.x / 4) * 4;
    const cz = Math.round(bot.z / 4) * 4;
    const groundY = Math.max(WATER_LEVEL + 0.5, groundHeightAt(cx, cz));

    // Align vertical level to closest existing build so pieces snap flush without gaps
    let anchorY = groundY;
    let bestAnchorDist = 4.6;
    for (const b of this.builds) {
      const dist = Math.hypot(b.x - cx, b.z - cz);
      if (dist < bestAnchorDist) {
        bestAnchorDist = dist;
        anchorY = b.y;
      }
    }
    const baseY =
      bestAnchorDist < 4.6
        ? Math.max(groundY, anchorY + Math.round((bot.y - anchorY) / 3.4) * 3.4)
        : groundY + Math.max(0, Math.round((bot.y - groundY) / 3.4)) * 3.4;

    const matPick: BuildMaterial =
      isTourneyPro || skill >= 0.82
        ? bot.hp < 58
          ? 'metal'
          : 'stone'
        : isProMode || skill >= 0.56
          ? 'stone'
          : 'wood';

    let placedCount = 0;
    const place = (
      type: BuildPieceType,
      x: number,
      y: number,
      z: number,
      rotY: number,
      edit: BuildEditMode = 'solid',
    ) => {
      if (this.placeBotGridPiece(type, matPick, x, y, z, rotY, bot.teamId, edit)) {
        placedCount++;
        return true;
      }
      return false;
    };

    if (emergencyBox) {
      // Tactical 1x1 Defensive Box-Up + Overhead Cone + Retake Ramp if enemy has height
      place('wall', cx + fx * 2, baseY, cz + fz * 2, snapYaw);
      place('wall', cx + rx * 2, baseY, cz + rz * 2, sideYaw);
      place('wall', cx - rx * 2, baseY, cz - rz * 2, sideYaw);
      if (isHumanPro && bot.hp < 54) {
        place('wall', cx - fx * 2, baseY, cz - fz * 2, snapYaw);
      }
      if (baseY > groundY + 0.45) {
        place('floor', cx, baseY, cz, 0);
      }
      if (isHumanPro && !this.hasBuildInCell('ramp', cx, baseY, cz)) {
        place('floor', cx, baseY + 3.4, cz, 0);
        if (bot.hp < 52) {
          place('roof', cx, baseY + 3.4, cz, 0);
        }
        if (enemy.y > bot.y + 2.6 && bot.hp >= 42) {
          place('ramp', cx, baseY, cz, snapYaw);
        }
      }
      if (placedCount > 0) {
        bot.aiBuildCooldown = isTourneyPro ? 0.78 : Math.max(1.15, 5.1 - skill * 3.5);
        return true;
      }
      return false;
    }

    const rampRange = playstyle === 'rusher' ? 32 : 28;
    if ((isProMode || skill >= 0.58 || playstyle === 'builder' || playstyle === 'rusher') && enemyDist < rampRange) {
      const hasRampHere = this.hasBuildInCell('ramp', cx, baseY, cz);
      // Pro 90-degree High-Ground Turn when already climbing on a ramp!
      if (hasRampHere && bot.y >= baseY + 1.8 && (playstyle === 'builder' || isHumanPro) && enemy.y >= bot.y - 0.5) {
        const turnSign = (bot.aiStrafeSign ?? 1) >= 0 ? 1 : -1;
        const turnYaw = snapYaw + turnSign * (Math.PI / 2);
        const tfx = Math.round(Math.sin(turnYaw));
        const tfz = Math.round(Math.cos(turnYaw));
        const nx = cx + tfx * 4;
        const nz = cz + tfz * 4;
        const ny = baseY + 3.4;
        place('wall', cx + fx * 2, ny, cz + fz * 2, snapYaw);
        place('wall', cx + turnSign * rx * 2, ny, cz + turnSign * rz * 2, sideYaw);
        place('floor', nx, ny, nz, 0);
        const turnedRamp = place('ramp', nx, ny, nz, turnYaw);
        if (placedCount > 0) {
          if (bot.grounded && turnedRamp) {
            bot.vy = 11.4;
            bot.grounded = false;
          }
          bot.aiBuildCooldown = isTourneyPro ? 0.72 : Math.max(1.05, 4.5 - skill * 3.2);
          return true;
        }
      }

      // Clean Connected High-Ground Ramp-Floor-Wall Rush
      const tx = hasRampHere && bot.y >= baseY + 1.8 ? cx + fx * 4 : cx;
      const tz = hasRampHere && bot.y >= baseY + 1.8 ? cz + fz * 4 : cz;
      const ty = hasRampHere && bot.y >= baseY + 1.8 ? baseY + 3.4 : baseY;
      const tGround = Math.max(WATER_LEVEL + 0.5, groundHeightAt(tx, tz));

      if (ty > tGround + 0.45) {
        place('floor', tx, ty, tz, 0);
      }
      const placedRamp = place('ramp', tx, ty, tz, snapYaw);
      if (isHumanPro && placedRamp) {
        const flank = (Math.floor(this.elapsed * 0.5) + bot.teamId) % 2 === 0 ? 1 : -1;
        place('wall', tx + flank * rx * 2, ty, tz + flank * rz * 2, sideYaw);
        if (enemy.y > bot.y + 1.5) {
          place('wall', tx + fx * 2, ty + 3.4, tz + fz * 2, snapYaw, 'half');
        }
      }
      if (placedCount > 0) {
        if (bot.grounded && placedRamp) {
          bot.vy = 11.2;
          bot.grounded = false;
        }
        bot.aiBuildCooldown = isTourneyPro ? 0.75 : Math.max(1.1, 4.6 - skill * 3.3);
        return true;
      }
      return false;
    }

    if (enemyDist >= 10 && enemyDist < 44) {
      // Pro Right-Hand Peek Edit Wall (Half-Wall / Window Peek + L-Corner flank cover)
      const usePeekEdit =
        bot.hp >= 62 && (playstyle === 'tactician' || playstyle === 'sniper' || isHumanPro);
      const frontEdit: BuildEditMode = !usePeekEdit
        ? 'solid'
        : playstyle === 'sniper' || enemyDist > 26
          ? 'half'
          : 'window';
      place('wall', cx + fx * 2, baseY, cz + fz * 2, snapYaw, frontEdit);
      if (isHumanPro) {
        const flank = (bot.aiStrafeSign ?? 1) >= 0 ? 1 : -1;
        place('wall', cx + flank * rx * 2, baseY, cz + flank * rz * 2, sideYaw, 'solid');
      }
      if (placedCount > 0) {
        bot.aiBuildCooldown = isTourneyPro ? 0.72 : Math.max(1.08, 4.4 - skill * 3.1);
        return true;
      }
    }
    return false;
  }

  private smashBlockingStructuresAround(
    bot: Actor,
    cx: number,
    cy: number,
    cz: number,
    reach: number,
    stepDt: number,
    forceAll = false,
  ): boolean {
    let hitAny = false;
    const playFx = bot.fireCooldown <= 0;

    // 1. Smash blocking placed builds (walls, ramps, gloo walls, overhead roofs/floors)
    for (let pass = 0; pass < 3; pass++) {
      let bestIdx = -1;
      let bestDistSq = reach * reach;
      for (let i = 0; i < this.builds.length; i++) {
        const b = this.builds[i];
        if (b.y > cy + 4.4 || b.y + 3.8 < cy - 1.2) continue;
        if (b.type === 'floor' && !forceAll && b.y < cy + 0.35) continue;
        const dSq = (b.x - cx) * (b.x - cx) + (b.z - cz) * (b.z - cz);
        if (dSq <= bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
      if (bestIdx < 0) break;
      hitAny = true;
      const targetBuild = this.builds[bestIdx];
      const dmg = Math.max(95, Math.round(980 * stepDt));
      if (playFx && targetBuild) {
        this.spawnBurst(
          targetBuild.x,
          targetBuild.y + 1.3,
          targetBuild.z,
          targetBuild.isGlooWall ? '#bae6fd' : targetBuild.material === 'wood' ? '#d97706' : '#cbd5e1',
          6,
        );
      }
      this.damageBuildAtIndex(bestIdx, dmg, false);
    }

    // 2. Smash blocking trees, boulders & metal crates
    for (let i = this.harvestNodes.length - 1; i >= 0; i--) {
      const node = this.harvestNodes[i];
      if (cy > node.y + 3.4) continue;
      const nodeRadius = node.material === 'wood' ? 0.68 : node.material === 'stone' ? 1.55 : 1.75;
      const maxR = reach + nodeRadius;
      const dSq = (node.x - cx) * (node.x - cx) + (node.z - cz) * (node.z - cz);
      if (dSq <= maxR * maxR) {
        hitAny = true;
        node.hp -= Math.max(55, Math.round(580 * stepDt));
        if (node.hp <= 0) {
          this.spawnBurst(node.x, node.y + 1.8, node.z, node.material === 'wood' ? '#b45309' : '#94a3b8', 10);
          this.scene.remove(node.mesh);
          this.harvestNodes.splice(i, 1);
        } else if (playFx) {
          this.spawnBurst(node.x, node.y + 1.5, node.z, node.material === 'wood' ? '#b45309' : '#94a3b8', 5);
        }
      }
    }

    if (hitAny) {
      bot.recoilKick = 0.85;
      if (playFx) {
        bot.fireCooldown = 0.22;
        if (
          this.spectatingActor === bot ||
          Math.hypot(cx - this.player.x, cz - this.player.z) < 42
        ) {
          yosAudio.playHit(false);
        }
      }
    }
    return hitAny;
  }

  private steerAroundSolidObstacles(
    x: number,
    y: number,
    z: number,
    goalX: number,
    goalZ: number,
    radius: number,
    sideSign: number,
  ): { tx: number; tz: number; blocked: boolean } {
    const dx = goalX - x;
    const dz = goalZ - z;
    const dist = Math.hypot(dx, dz);
    if (dist < 1.5 || this.solidObstacles.length === 0) {
      return { tx: goalX, tz: goalZ, blocked: false };
    }
    const ux = dx / dist;
    const uz = dz / dist;
    const lookAhead = Math.min(dist, 15.0);
    let nearestObs: { x: number; z: number; hw: number; hd: number; topY: number } | null = null;
    let bestRayStep = Infinity;

    for (const obs of this.solidObstacles) {
      if (y >= obs.topY - 0.2) continue;
      const ehw = obs.hw + radius + 1.5;
      const ehd = obs.hd + radius + 1.5;
      for (let s = 1; s <= 6; s++) {
        const t = (lookAhead * s) / 6;
        const px = x + ux * t;
        const pz = z + uz * t;
        if (Math.abs(px - obs.x) < ehw && Math.abs(pz - obs.z) < ehd) {
          if (t < bestRayStep) {
            bestRayStep = t;
            nearestObs = obs;
          }
          break;
        }
      }
    }

    if (!nearestObs) {
      return { tx: goalX, tz: goalZ, blocked: false };
    }

    const margin = radius + 2.5;
    const ox = nearestObs.hw + margin;
    const oz = nearestObs.hd + margin;
    const corners: Array<[number, number]> = [
      [nearestObs.x - ox, nearestObs.z - oz],
      [nearestObs.x + ox, nearestObs.z - oz],
      [nearestObs.x - ox, nearestObs.z + oz],
      [nearestObs.x + ox, nearestObs.z + oz],
    ];

    let bestCorner: [number, number] | null = null;
    let bestScore = Infinity;
    for (const [cx, cz] of corners) {
      // Skip paths whose midpoint still cuts directly through nearestObs
      const mx = (x + cx) * 0.5;
      const mz = (z + cz) * 0.5;
      const cutsObs =
        Math.abs(mx - nearestObs.x) < nearestObs.hw + radius * 0.7 &&
        Math.abs(mz - nearestObs.z) < nearestObs.hd + radius * 0.7;
      if (cutsObs) continue;

      let insideOther = false;
      for (const other of this.solidObstacles) {
        if (other === nearestObs || y >= other.topY - 0.2) continue;
        if (Math.abs(cx - other.x) < other.hw + radius && Math.abs(cz - other.z) < other.hd + radius) {
          insideOther = true;
          break;
        }
      }
      const tieBias = (sideSign >= 0 ? 1 : -1) * ((cx - nearestObs.x) * -uz + (cz - nearestObs.z) * ux) > 0 ? -0.6 : 0;
      const score =
        Math.hypot(cx - x, cz - z) +
        Math.hypot(goalX - cx, goalZ - cz) * 0.85 +
        (insideOther ? 28 : 0) +
        tieBias;
      if (score < bestScore) {
        bestScore = score;
        bestCorner = [cx, cz];
      }
    }

    if (bestCorner) {
      return { tx: bestCorner[0], tz: bestCorner[1], blocked: true };
    }
    const sign = sideSign >= 0 ? 1 : -1;
    return {
      tx: x + (-uz * sign) * 9,
      tz: z + (ux * sign) * 9,
      blocked: true,
    };
  }

  private updateBots(dt: number) {
    let botIdx = 0;
    for (const bot of this.actors) {
      if (!bot.isBot) continue;
      botIdx++;
      if (!bot.alive) {
        if (bot.respawnTimer > 0) {
          bot.respawnTimer -= dt;
          if (bot.respawnTimer <= 0) {
            bot.alive = true;
            bot.downed = false;
            bot.hp = bot.maxHp;
            bot.shield = this.modeDef.id === 'one_shot' ? 0 : this.modeDef.id === 'sniper_arena' ? 60 : 35;
            bot.aiHealCooldown = 0;
            bot.aiAggroTimer = 0;
            const respawnSpread =
              this.modeDef.id === 'sniper_arena'
                ? 56
                : this.modeDef.id === 'gun_game'
                  ? 68
                  : this.modeDef.isTDM
                    ? 110
                    : 220;
            bot.x = this.modeDef.isTraining ? 0 : (Math.random() - 0.5) * respawnSpread;
            bot.z = this.modeDef.isTraining ? -14 : (Math.random() - 0.5) * respawnSpread;
            bot.y = this.modeDef.isTraining ? 0 : Math.max(WATER_LEVEL + 0.5, groundHeightAt(bot.x, bot.z));
            bot.rig.group.position.set(bot.x, bot.y, bot.z);
            bot.rig.group.visible = true;
          }
        }
        continue;
      }

      if (bot.downed) continue;
      if (this.tournamentCelebrationActive && bot === this.tournamentChampionActor) continue;
      if ((bot.landedGraceTimer ?? 0) > 0) {
        bot.landedGraceTimer = Math.max(0, (bot.landedGraceTimer ?? 0) - dt);
      }

      // Airplane drop: bot waits inside the dropship until its staggered jump point
      if (bot.inBus) {
        const dropAt = bot.busDropProgress ?? 0.4;
        if (this.busProgress >= dropAt) {
          bot.inBus = false;
          bot.gliding = true;
          bot.grounded = false;
          bot.x = this.shuttleGroup.position.x + (Math.random() - 0.5) * 6;
          bot.y = this.shuttleGroup.position.y - 2.2;
          bot.z = this.shuttleGroup.position.z + (Math.random() - 0.5) * 6;
          bot.vy = -7.2;
          bot.rig.group.position.set(bot.x, bot.y, bot.z);
          bot.rig.group.visible = true;
          if (this.phase === 'spectating' && !this.spectatingActor) {
            this.spectatingActor = bot;
            this.camYaw = bot.yaw + Math.PI;
            this.camPitch = 0.34;
          }
        }
        continue;
      }

      // Parachuting / Gliding down from the airplane toward assigned island spot
      if (bot.gliding) {
        const tx = bot.dropTargetX ?? bot.x;
        const tz = bot.dropTargetZ ?? bot.z;
        const gdx = tx - bot.x;
        const gdz = tz - bot.z;
        const gDist = Math.hypot(gdx, gdz);
        const glideSpeed = bot.isOwnerEliteSquad ? 28 : 20;
        if (gDist > 1.5) {
          bot.vx = (gdx / gDist) * glideSpeed;
          bot.vz = (gdz / gDist) * glideSpeed;
          bot.x += bot.vx * dt;
          bot.z += bot.vz * dt;
          bot.yaw = Math.atan2(bot.vx, bot.vz);
        } else {
          bot.vx = 0;
          bot.vz = 0;
        }
        const maxR = Math.max(36, this.mapRadius - 20);
        const rNow = Math.hypot(bot.x, bot.z);
        if (rNow > maxR) {
          bot.x = (bot.x / rNow) * maxR;
          bot.z = (bot.z / rNow) * maxR;
        }
        bot.vy = Math.max(-11.5, bot.vy - 3.6 * dt);
        bot.y += bot.vy * dt;
        const groundY = this.modeDef.isTraining
          ? 0
          : Math.max(WATER_LEVEL + 0.3, groundHeightAt(bot.x, bot.z));
        if (bot.y <= groundY) {
          bot.y = groundY;
          bot.vy = 0;
          bot.gliding = false;
          bot.grounded = true;
          bot.landedGraceTimer = this.isTournamentMatch ? 4.5 : 3.5;
          bot.fireCooldown = 1.6 + Math.random() * 1.4;
        }
        bot.rig.group.position.set(bot.x, bot.y, bot.z);
        bot.rig.group.rotation.y = bot.yaw;
        animateHeroRig(bot.rig, this.elapsed + botIdx * 0.3, {
          speed: gDist > 1.5 ? 10 : 0,
          grounded: false,
          gliding: true,
          stance: 'stand',
          inMatch: true,
        });
        continue;
      }

      if (this.phase === 'waiting') {
        if (bot.drivingVehicle) {
          bot.drivingVehicle.driverActorId = null;
          bot.drivingVehicle = null;
        }
        if (!bot.rig.group.visible) continue;
        bot.aiTimer -= dt;
        if (bot.aiTimer <= 0) {
          bot.aiTimer = 1.1 + Math.random() * 2.2;
          const randAng = Math.random() * Math.PI * 2;
          const randRad = 4.2 + Math.random() * (this.waitingRadius - 6.5);
          bot.aiMoveTarget.set(
            Math.cos(randAng) * randRad,
            this.waitingFloorY,
            Math.sin(randAng) * randRad,
          );
          if (Math.random() < 0.28) {
            bot.emote = Math.random() < 0.5 ? 'dance_hype' : 'victory_flex';
            bot.emoteTimer = 1.4;
          } else if (bot.grounded && Math.random() < 0.35) {
            bot.vy = 9.4;
            bot.grounded = false;
          }
        }
        const dx = bot.aiMoveTarget.x - bot.x;
        const dz = bot.aiMoveTarget.z - bot.z;
        const dist = Math.hypot(dx, dz);
        const prevBotX = bot.x;
        const prevBotZ = bot.z;
        let spd = 0;
        if (dist > 0.85) {
          spd = 4.8;
          bot.vx = (dx / dist) * spd;
          bot.vz = (dz / dist) * spd;
          bot.x += bot.vx * dt;
          bot.z += bot.vz * dt;
          bot.yaw = Math.atan2(bot.vx, bot.vz);
          bot.emote = null;
        } else {
          bot.vx = 0;
          bot.vz = 0;
        }
        this.resolveWaitingCollisions(bot, prevBotX, prevBotZ, 0.48);
        bot.vy -= 26 * dt;
        bot.y += bot.vy * dt;
        const supY = this.getWaitingSupportHeightAt(bot.x, bot.z, bot.y + 0.5);
        if (bot.y <= supY) {
          bot.y = supY;
          bot.vy = 0;
          bot.grounded = true;
        } else {
          bot.grounded = false;
        }
        bot.rig.group.position.set(bot.x, bot.y, bot.z);
        bot.rig.group.rotation.y = bot.yaw;
        animateHeroRig(bot.rig, this.elapsed + botIdx * 0.4, {
          speed: spd,
          grounded: bot.grounded,
          emote: bot.emote,
          stance: 'stand',
          inMatch: true,
        });
        continue;
      }

      const focusRef =
        this.phase === 'spectating' && this.spectatingActor?.alive ? this.spectatingActor : this.player;
      const dpx = bot.x - focusRef.x;
      const dpz = bot.z - focusRef.z;
      const distPlayerSq = dpx * dpx + dpz * dpz;
      const isTourneyPro = this.isTournamentMatch;
      const skill = bot.aiSkill ?? (isTourneyPro ? 0.96 : 0.68);
      const playstyle = bot.aiPlaystyle ?? 'tactician';
      const isEliteAlly = Boolean(bot.isOwnerEliteSquad);
      const isHumanPro = isTourneyPro || skill >= 0.7 || isEliteAlly;
      const isMidHuman = isHumanPro || skill >= 0.54;

      const isVeryFarBot = !isTourneyPro && !isEliteAlly && distPlayerSq > 165 * 165;
      const isFarBot = !isTourneyPro && !isEliteAlly && distPlayerSq > 88 * 88;
      if (isVeryFarBot) {
        if ((botIdx + this.frameCounter) % 3 !== 0) continue;
      } else if (isFarBot && ((botIdx + this.frameCounter) & 1) !== 0) {
        continue;
      }
      const stepDt = isVeryFarBot ? dt * 3 : isFarBot ? dt * 2 : dt;

      bot.aiTimer -= stepDt;
      if (bot.aiBuildCooldown > 0) bot.aiBuildCooldown -= stepDt;
      if ((bot.aiHealCooldown ?? 0) > 0) bot.aiHealCooldown = Math.max(0, (bot.aiHealCooldown ?? 0) - stepDt);
      if ((bot.aiAggroTimer ?? 0) > 0) bot.aiAggroTimer = Math.max(0, (bot.aiAggroTimer ?? 0) - stepDt);

      // Human-like target selection: skip anyone still inside airplane or gliding down
      let enemy: Actor | null = null;
      const scanRange = isEliteAlly ? 125 : isTourneyPro ? 82 : 66 + skill * 26;
      let bestScoreSq = scanRange * scanRange;
      for (const other of this.actors) {
        if (!other.alive || other.teamId === bot.teamId) continue;
        if (other.inBus || other.gliding) continue;
        if ((other.landedGraceTimer ?? 0) > 0 && other.isBot) continue;
        if (other.isPlayer && (this.phase === 'bus' || this.phase === 'gliding' || this.isTournamentSpectate)) continue;
        const edx = other.x - bot.x;
        const edz = other.z - bot.z;
        const dSq = edx * edx + edz * edz;
        const scoreSq = isMidHuman && other.hp + other.shield < 68 ? dSq * 0.65 : dSq;
        if (dSq < scanRange * scanRange && scoreSq < bestScoreSq) {
          bestScoreSq = scoreSq;
          enemy = other;
        }
      }
      const enemyDist = enemy ? Math.hypot(enemy.x - bot.x, enemy.z - bot.z) : scanRange;

      const isPureReviveRole = bot.squadRole === 'revive';

      // Cancel celebration emote immediately when an opponent enters range
      if (bot.emote && enemy && enemyDist < 26) {
        bot.emote = null;
        bot.emoteTimer = 0;
      }

      // Dynamic human weapon swapping: shotgun/SMG close, primary rifle/sniper at range
      if (!isPureReviveRole && bot.aiCloseWeaponId && bot.aiPrimaryWeaponId && enemy && !isFarBot) {
        const wantWeaponId =
          enemyDist < 13.0 ? bot.aiCloseWeaponId : enemyDist > 17.5 ? bot.aiPrimaryWeaponId : bot.weaponId;
        if (wantWeaponId !== bot.weaponId && WEAPON_MAP[wantWeaponId]) {
          this.equipBotWeapon(bot, wantWeaponId);
        }
      }

      // Physical FF Token Pickups collection for every alive bot (especially Revivers)
      if (!this.modeDef.isTraining && this.tokenPickups.length > 0 && !bot.inBus && !bot.gliding) {
        const tokRadius = bot.drivingVehicle ? 5.8 : 4.2;
        const tokRadSq = tokRadius * tokRadius;
        for (const tp of this.tokenPickups) {
          if (tp.collected) continue;
          const tdx = tp.x - bot.x;
          const tdz = tp.z - bot.z;
          if (tdx * tdx + tdz * tdz < tokRadSq) {
            tp.collected = true;
            tp.mesh.visible = false;
            bot.ffTokens = (bot.ffTokens ?? 0) + tp.amount;
            if (distPlayerSq < 95 * 95) {
              this.spawnBurst(tp.x, tp.y + 0.9, tp.z, '#facc15', 10);
            }
          }
        }
      }

      // Real Chest & Landed Supply Drop Looting (Reviver also opens chests for +200 FF Tokens!)
      if (!this.modeDef.isTraining && !isFarBot && (isPureReviveRole || !enemy || enemyDist > 22)) {
        for (const ad of this.airdrops) {
          if (ad.opened || !ad.landed) continue;
          const adSq = (ad.x - bot.x) * (ad.x - bot.x) + (ad.z - bot.z) * (ad.z - bot.z);
          if (adSq < 4.8 * 4.8) {
            ad.opened = true;
            ad.mesh.visible = false;
            bot.hp = Math.min(bot.maxHp, bot.hp + 45);
            if (bot.maxShield > 0) bot.shield = bot.maxShield;
            if (this.reviveMachines.length > 0) bot.ffTokens = (bot.ffTokens ?? 0) + 300;
            if (!isPureReviveRole) {
              const isSniperDrop =
                this.modeDef.id === 'sniper_battle' || this.modeDef.id === 'one_shot' || this.modeDef.id === 'sniper_arena';
              const dropPool = isSniperDrop ? ['sniper_void_mythic', 'sniper_frost_precision', 'void_sniper'] : MYTHIC_WEAPON_IDS;
              const lootId = dropPool[Math.floor(Math.random() * dropPool.length)];
              if (lootId) this.tryBotUpgradeWeapon(bot, lootId);
            }
            if (distPlayerSq < 90 * 90) {
              this.spawnBurst(ad.x, ad.y + 1.5, ad.z, '#facc15', 14);
            }
            break;
          }
        }
        for (const ch of this.chests) {
          if (ch.opened) continue;
          const cSq = (ch.x - bot.x) * (ch.x - bot.x) + (ch.z - bot.z) * (ch.z - bot.z);
          if (cSq < 4.8 * 4.8) {
            ch.opened = true;
            ch.openAnim = 0.01;
            if (ch.beacon) ch.beacon.visible = false;
            if (ch.auraRing) ch.auraRing.visible = false;
            if (bot.maxShield > 0) bot.shield = Math.min(bot.maxShield, bot.shield + 35);
            if (this.reviveMachines.length > 0) bot.ffTokens = (bot.ffTokens ?? 0) + 200;
            if (!isPureReviveRole) {
              const isSniperLoot =
                this.modeDef.id === 'sniper_battle' || this.modeDef.id === 'one_shot' || this.modeDef.id === 'sniper_arena';
              const lootPool = isSniperLoot
                ? ['sniper_void_mythic', 'sniper_frost_precision', 'void_sniper', 'sniper_zenith_epic']
                : ['ar_nova_energy', 'sniper_frost_precision', 'smg_shadow_pulse', 'shotgun_comet_legend', 'sniper_zenith_epic'];
              const lootId = ch.isMythic && !isSniperLoot
                ? MYTHIC_WEAPON_IDS[Math.floor(Math.random() * MYTHIC_WEAPON_IDS.length)]
                : lootPool[Math.floor(Math.random() * lootPool.length)];
              if (lootId) this.tryBotUpgradeWeapon(bot, lootId);
            }
            if (distPlayerSq < 85 * 85) {
              this.spawnBurst(ch.x, ch.y + 1.1, ch.z, ch.isMythic ? '#facc15' : '#38bdf8', 10);
            }
            break;
          }
        }
      }

      // Allied Duo/Squad Teammate Revive Check (Token-gated Revival Machines)
      let downedMate: Actor | null = null;
      const hasAliveReviveRole = this.actors.some(
        (mate) => mate.teamId === bot.teamId && mate.alive && mate.squadRole === 'revive',
      );
      const isReviveSpecialist =
        bot.squadRole === 'revive' || (isEliteAlly && !hasAliveReviveRole && !this.player.alive);
      const deadSquadMates =
        isReviveSpecialist && this.reviveMachines.length > 0
          ? this.actors
              .filter((mate) => mate.id !== bot.id && mate.teamId === bot.teamId && !mate.alive)
              .sort((a, b) => (a.isPlayer ? -1 : b.isPlayer ? 1 : 0))
          : [];
      const needRebootRun = deadSquadMates.length > 0;
      const botTokens = bot.ffTokens ?? 0;
      const hasTokensToRevive = botTokens >= REVIVE_TOKEN_COST;
      const targetMachine =
        needRebootRun && hasTokensToRevive ? this.getNearestReviveMachine(bot.x, bot.z, true) : null;
      if (
        (this.modeDef.teamSize > 1 || isEliteAlly) &&
        !this.modeDef.isTDM &&
        !isPureReviveRole &&
        (isReviveSpecialist || !enemy || enemyDist > 9.5)
      ) {
        let bestMateSq = isReviveSpecialist ? 99999 * 99999 : 34 * 34;
        for (const mate of this.actors) {
          if (mate.id === bot.id || mate.teamId !== bot.teamId || !mate.alive || !mate.downed) continue;
          const mSq = (mate.x - bot.x) * (mate.x - bot.x) + (mate.z - bot.z) * (mate.z - bot.z);
          if (mSq < bestMateSq) {
            bestMateSq = mSq;
            downedMate = mate;
          }
        }
      }

      // Move toward safe zone if outside storm
      const stormDist = Math.hypot(bot.x - this.stormCenterX, bot.z - this.stormCenterZ);
      let goalX = bot.aiMoveTarget.x;
      let goalZ = bot.aiMoveTarget.z;
      const isProMode =
        isTourneyPro ||
        skill >= 0.68 ||
        this.modeDef.isRanked ||
        this.modeDef.id === 'box_fights' ||
        this.modeDef.id === 'zone_wars' ||
        this.modeDef.id === 'duel_2v2' ||
        this.modeDef.id === 'cyber_wars' ||
        this.modeDef.id === 'blitz_royale';
      const botWeaponDef = WEAPON_MAP[bot.weaponId];
      const preferClose =
        botWeaponDef?.category === 'shotgun' ||
        botWeaponDef?.category === 'smg' ||
        (playstyle === 'rusher' && botWeaponDef?.category !== 'sniper');
      const isBotSniper =
        (this.modeDef.isLTM && this.modeDef.id !== 'cyber_wars' && this.modeDef.id !== 'headshot_only') ||
        this.modeDef.id === 'sniper_arena' ||
        this.modeDef.id === 'sniper_battle' ||
        this.modeDef.id === 'one_shot' ||
        botWeaponDef?.category === 'sniper';
      const engageDist = isBotSniper ? 98 : isHumanPro ? 82 : 62 + skill * 14;
      const baseDesiredRange = preferClose ? 9 : isBotSniper ? 32 : playstyle === 'tactician' ? 17 : 13.5;
      const aggroPush = (bot.aiAggroTimer ?? 0) > 0 && bot.hp > 48;
      const desiredRange = aggroPush && !isBotSniper ? Math.max(7.5, baseDesiredRange * 0.65) : baseDesiredRange;

      // Human-like cover heal / shield pop when damaged and given breathing room
      // Assault squadmates (Abu Refai / White444) heal only out of close combat so they genuinely take damage & can die for Simo to reboot!
      const isAssaultElite = isEliteAlly && !isPureReviveRole;
      const needsHeal = isPureReviveRole
        ? bot.hp < bot.maxHp * 0.8 || (bot.maxShield > 0 && bot.shield < 70)
        : isAssaultElite
          ? bot.hp < bot.maxHp * 0.58 || (bot.maxShield > 0 && bot.shield < 42)
          : bot.hp < 78 || (bot.maxShield > 0 && bot.shield < 45);
      const canHealNow = isPureReviveRole ? enemyDist > 8 : isAssaultElite ? enemyDist > 15 : enemyDist > 12;
      if (isMidHuman && needsHeal && canHealNow && (bot.aiHealCooldown ?? 0) <= 0) {
        bot.hp = Math.min(bot.maxHp, bot.hp + (isPureReviveRole ? 32 : isAssaultElite ? 22 : isHumanPro ? 28 : 18));
        bot.shield = Math.min(bot.maxShield, bot.shield + (isPureReviveRole ? 30 : isAssaultElite ? 20 : isHumanPro ? 32 : 20));
        bot.aiHealCooldown = isPureReviveRole ? 4.5 : isAssaultElite ? 6.2 : Math.max(3.5, 6.4 - skill * 2.2);
        this.spawnBurst(bot.x, bot.y + 1.4, bot.z, bot.hp < bot.maxHp * 0.7 ? '#4ade80' : '#38bdf8', 6);
        if (!isPureReviveRole && this.modeDef.buildEnabled && !this.modeDef.isTraining && enemy && bot.aiBuildCooldown <= 0) {
          this.executeBotTacticalBuild(bot, enemy, enemyDist, isTourneyPro, isProMode, skill, playstyle);
        }
      }

      const findNearestTokenOrChest = (bx: number, bz: number): { x: number; z: number } | null => {
        const activeStorm = this.hasActiveStorm();
        let bestSafe: { x: number; z: number; dSq: number } | null = null;
        let bestAny: { x: number; z: number; dSq: number } | null = null;
        for (const tp of this.tokenPickups) {
          if (tp.collected) continue;
          const dSq = (tp.x - bx) * (tp.x - bx) + (tp.z - bz) * (tp.z - bz);
          if (!bestAny || dSq < bestAny.dSq) bestAny = { x: tp.x, z: tp.z, dSq };
          if (activeStorm) {
            if (Math.hypot(tp.x - this.stormCenterX, tp.z - this.stormCenterZ) <= this.stormRadius - 5) {
              if (!bestSafe || dSq < bestSafe.dSq) bestSafe = { x: tp.x, z: tp.z, dSq };
            }
          }
        }
        for (const ch of this.chests) {
          if (ch.opened) continue;
          const dSq = ((ch.x - bx) * (ch.x - bx) + (ch.z - bz) * (ch.z - bz)) * 1.15;
          if (!bestAny || dSq < bestAny.dSq) bestAny = { x: ch.x, z: ch.z, dSq };
          if (activeStorm) {
            if (Math.hypot(ch.x - this.stormCenterX, ch.z - this.stormCenterZ) <= this.stormRadius - 5) {
              if (!bestSafe || dSq < bestSafe.dSq) bestSafe = { x: ch.x, z: ch.z, dSq };
            }
          }
        }
        const chosen = bestSafe ?? bestAny;
        return chosen ? { x: chosen.x, z: chosen.z } : null;
      };

      if (needRebootRun && !hasTokensToRevive) {
        // Must collect FF Tokens first until >= 400 before heading to the Revival Machine!
        this.simoRebootTimer = 0;
        let tokTarget = findNearestTokenOrChest(bot.x, bot.z);
        if (!tokTarget) {
          this.ensureEmergencyTokensForReviver(bot);
          tokTarget = findNearestTokenOrChest(bot.x, bot.z);
        }
        if (tokTarget) {
          goalX = tokTarget.x;
          goalZ = tokTarget.z;
        } else {
          goalX = this.stormCenterX;
          goalZ = this.stormCenterZ;
        }
        this.reviverStatus = {
          actorId: bot.id,
          stage: 'collecting_tokens',
          targetDistM: Math.max(0, Math.round(Math.hypot(goalX - bot.x, goalZ - bot.z))),
        };
      } else if (needRebootRun && hasTokensToRevive && targetMachine) {
        // Has >= 400 FF Tokens -> sprint/drive directly to nearest Revival Machine & reboot teammates!
        const rbx = targetMachine.x;
        const rbz = targetMachine.z;
        goalX = rbx;
        goalZ = rbz;
        const beaconDist = Math.hypot(bot.x - rbx, bot.z - rbz);
        this.reviverStatus = {
          actorId: bot.id,
          stage: beaconDist < 6.0 ? 'reviving' : 'heading_to_machine',
          targetDistM: Math.max(0, Math.round(beaconDist)),
        };
        if (beaconDist < 6.0) {
          this.simoRebootTimer += stepDt;
          if (Math.random() < 0.35) {
            this.spawnBurst(rbx, groundHeightAt(rbx, rbz) + 1.6, rbz, '#38bdf8', 5);
          }
          if (this.simoRebootTimer >= 1.6) {
            this.simoRebootTimer = 0;
            const rby = Math.max(WATER_LEVEL + 0.5, groundHeightAt(rbx, rbz));
            const revivedList: Actor[] = [];
            for (const mate of deadSquadMates) {
              if ((bot.ffTokens ?? 0) < REVIVE_TOKEN_COST) break;
              bot.ffTokens = (bot.ffTokens ?? 0) - REVIVE_TOKEN_COST;
              const rx = rbx + (Math.random() - 0.5) * 3.0;
              const rz = rbz + (Math.random() - 0.5) * 3.0;
              mate.alive = true;
              mate.downed = false;
              mate.reviveProgress = 0;
              mate.hp = mate.maxHp;
              mate.shield = mate.maxShield;
              mate.x = rx;
              mate.z = rz;
              mate.y = Math.max(rby, groundHeightAt(rx, rz));
              mate.vx = 0;
              mate.vy = 0;
              mate.vz = 0;
              mate.rig.group.position.set(mate.x, mate.y, mate.z);
              mate.rig.group.visible = true;
              revivedList.push(mate);
              this.spawnBurst(mate.x, mate.y + 1.5, mate.z, '#22c55e', 20);
              if (mate.isPlayer) {
                this.phase = 'active';
                this.spectatingActor = null;
                this.camReady = false;
                this.revives++;
                this.reviverStatus = null;
                yosAudio.playVictory();
              }
              this.killFeed.unshift({
                id: `kf_reboot_${Date.now()}_${Math.random()}`,
                killer: bot.name,
                victim:
                  this.save.settings.language === 'ar'
                    ? `أعاد إنعاش ${mate.name} (-${REVIVE_TOKEN_COST} توكن)`
                    : `Rebooted ${mate.name} (-${REVIVE_TOKEN_COST} Tokens)`,
                weapon: 'REVIVE MACHINE',
                headshot: false,
                at: this.elapsed,
              });
              this.killFeed = this.killFeed.slice(0, 5);
            }
            if (revivedList.length > 0) {
              const rebootedNames = revivedList.map((m) => m.name).join(' و ');
              this.emitSquadVoiceEvent(
                'reboot_done',
                bot.id,
                bot.name,
                `${bot.name} جمع التوكن وأعاد إنعاش ${rebootedNames} عند آلة الإنعاش الآن`,
                2,
              );
            }
          }
        }
      } else if (isPureReviveRole && this.simoRebootTimer > 0) {
        this.simoRebootTimer = 0;
      } else if (downedMate && isReviveSpecialist) {
        const mateDist = Math.hypot(downedMate.x - bot.x, downedMate.z - bot.z);
        goalX = downedMate.x;
        goalZ = downedMate.z;
        if (mateDist < 4.8) {
          if (enemy && this.modeDef.buildEnabled && !this.modeDef.isTraining && bot.aiBuildCooldown <= 0) {
            this.executeBotTacticalBuild(bot, enemy, enemyDist, isTourneyPro, isProMode, skill, 'tactician');
          }
          downedMate.reviveProgress += stepDt * 1.15;
          if (downedMate.reviveProgress >= 1) {
            downedMate.downed = false;
            downedMate.hp = downedMate.maxHp;
            downedMate.shield = Math.max(downedMate.shield, Math.round(downedMate.maxShield * 0.6));
            downedMate.reviveProgress = 0;
            this.spawnBurst(downedMate.x, downedMate.y + 1.4, downedMate.z, '#4ade80', 18);
          }
        }
      } else if (this.stormWall.visible && stormDist > this.stormRadius * 0.85) {
        goalX = this.stormCenterX + (Math.random() - 0.5) * 28;
        goalZ = this.stormCenterZ + (Math.random() - 0.5) * 28;
        if (
          isHumanPro &&
          enemy &&
          enemyDist < 42 &&
          this.modeDef.buildEnabled &&
          !this.modeDef.isTraining &&
          bot.aiBuildCooldown <= 0 &&
          bot.hitFlashTimer > 0.01
        ) {
          this.executeBotTacticalBuild(bot, enemy, enemyDist, isTourneyPro, isProMode, skill, playstyle);
        }
      } else if (downedMate) {
        const mateDist = Math.hypot(downedMate.x - bot.x, downedMate.z - bot.z);
        goalX = downedMate.x;
        goalZ = downedMate.z;
        if (mateDist < 4.3) {
          if (enemy && this.modeDef.buildEnabled && !this.modeDef.isTraining && bot.aiBuildCooldown <= 0) {
            this.executeBotTacticalBuild(bot, enemy, enemyDist, isTourneyPro, isProMode, skill, 'tactician');
          }
          downedMate.reviveProgress += stepDt * 0.45;
          if (downedMate.reviveProgress >= 1) {
            downedMate.downed = false;
            downedMate.hp = 60;
            downedMate.reviveProgress = 0;
            this.spawnBurst(downedMate.x, downedMate.y + 1.4, downedMate.z, '#4ade80', 14);
          }
        }
      } else if (isPureReviveRole) {
        // سيمو never wanders aimlessly in circles: collect FF Tokens up to 800, otherwise escort squad steadily!
        if (botTokens < 800 && !this.modeDef.isTraining) {
          const tokTarget = findNearestTokenOrChest(bot.x, bot.z);
          if (tokTarget) {
            goalX = tokTarget.x;
            goalZ = tokTarget.z;
          }
        } else {
          const leader =
            (this.player.alive && this.player) ||
            this.actors.find((m) => m.teamId === bot.teamId && m.id !== bot.id && m.alive) ||
            null;
          if (leader) {
            const toLeaderDist = Math.hypot(leader.x - bot.x, leader.z - bot.z);
            if (toLeaderDist > 16) {
              const angToBot = Math.atan2(bot.z - leader.z, bot.x - leader.x);
              goalX = leader.x + Math.cos(angToBot) * 14;
              goalZ = leader.z + Math.sin(angToBot) * 14;
            } else {
              goalX = bot.x;
              goalZ = bot.z;
            }
          }
        }
      } else if (!isPureReviveRole && enemy) {
        if (enemyDist > desiredRange + 6) {
          // Approach diagonally like a real human pushing cover instead of running in a dead straight line
          if (isMidHuman) {
            const perpSign = bot.aiStrafeSign ?? (Math.sin(this.elapsed * 2.1 + botIdx * 1.7) >= 0 ? 1 : -1);
            const toAng = Math.atan2(enemy.z - bot.z, enemy.x - bot.x);
            goalX = enemy.x + Math.cos(toAng + perpSign * (0.28 + skill * 0.14)) * (desiredRange * 0.55);
            goalZ = enemy.z + Math.sin(toAng + perpSign * (0.28 + skill * 0.14)) * (desiredRange * 0.55);
          } else {
            goalX = enemy.x;
            goalZ = enemy.z;
          }
        } else if (enemyDist < desiredRange - 5 && isBotSniper) {
          const away = Math.atan2(bot.z - enemy.z, bot.x - enemy.x);
          goalX = bot.x + Math.cos(away) * 16;
          goalZ = bot.z + Math.sin(away) * 16;
        } else if (bot.aiTimer <= 0) {
          // Fast aggressive peek-strafe & unpredictable AD-AD flank around target
          if (Math.random() < 0.6) bot.aiStrafeSign = -(bot.aiStrafeSign ?? 1);
          const flankAngle = isHumanPro ? 1.42 : 1.1;
          const flip = bot.aiStrafeSign ?? (Math.random() > 0.45 ? 1 : -1);
          const ang = Math.atan2(bot.z - enemy.z, bot.x - enemy.x) + flip * flankAngle;
          const dynamicRange = isHumanPro ? desiredRange * (0.76 + Math.random() * 0.42) : desiredRange;
          goalX = enemy.x + Math.cos(ang) * dynamicRange;
          goalZ = enemy.z + Math.sin(ang) * dynamicRange;
          bot.aiTimer = isTourneyPro
            ? 0.34 + Math.random() * 0.25
            : Math.max(0.4, 1.32 - skill * 0.8) + Math.random() * 0.32;
        }
      } else if (bot.aiTimer <= 0) {
        bot.aiTimer = isHumanPro ? 1.35 : 2.1 + Math.random() * 1.9;
        let pickedLootOrMate = false;

        // 1. Prioritize nearby landed Mythic Supply Drops
        if (!this.modeDef.isTraining && this.airdrops.length > 0 && Math.random() < 0.72) {
          let bestDropSq = 115 * 115;
          let bestDrop: { x: number; z: number } | null = null;
          for (const ad of this.airdrops) {
            if (ad.opened || !ad.landed) continue;
            const adSq = (ad.x - bot.x) * (ad.x - bot.x) + (ad.z - bot.z) * (ad.z - bot.z);
            if (adSq > 9 && adSq < bestDropSq) {
              bestDropSq = adSq;
              bestDrop = ad;
            }
          }
          if (bestDrop) {
            goalX = bestDrop.x + (Math.random() - 0.5) * 2.2;
            goalZ = bestDrop.z + (Math.random() - 0.5) * 2.2;
            pickedLootOrMate = true;
          }
        }

        // 2. Seek unopened chests freely across the map
        if (!pickedLootOrMate && !this.modeDef.isTraining && this.chests.length > 0 && Math.random() < 0.56) {
          let bestChestDistSq = 95 * 95;
          let bestChest: { x: number; z: number } | null = null;
          for (const ch of this.chests) {
            if (ch.opened) continue;
            if (this.stormWall.visible && Math.hypot(ch.x - this.stormCenterX, ch.z - this.stormCenterZ) > this.stormRadius * 0.88) {
              continue;
            }
            const cSq = (ch.x - bot.x) * (ch.x - bot.x) + (ch.z - bot.z) * (ch.z - bot.z);
            if (cSq > 9 && cSq < bestChestDistSq) {
              bestChestDistSq = cSq;
              bestChest = ch;
            }
          }
          if (bestChest) {
            goalX = bestChest.x + (Math.random() - 0.5) * 2.2;
            goalZ = bestChest.z + (Math.random() - 0.5) * 2.2;
            pickedLootOrMate = true;
          }
        }

        if (!pickedLootOrMate) {
          const ang = Math.random() * Math.PI * 2;
          const rad = Math.random() * Math.min(this.mapRadius * 0.5, this.stormRadius * 0.65);
          goalX = this.stormCenterX + Math.cos(ang) * rad;
          goalZ = this.stormCenterZ + Math.sin(ang) * rad;
        }
      }

      bot.aiMoveTarget.set(goalX, 0, goalZ);
      const dx = goalX - bot.x;
      const dz = goalZ - bot.z;
      const d = Math.hypot(dx, dz);

      // سيمو (Pure Revive Driver): drives Medic Car for long rotations, parks & dismounts near Revival Machine / tokens (zero circling!)
      if (isPureReviveRole && (this.phase === 'active' || this.phase === 'spectating')) {
        bot.aiVehicleCooldown = Math.max(0, (bot.aiVehicleCooldown ?? 0) - stepDt);
        const closeToReviveTarget =
          Boolean(needRebootRun && hasTokensToRevive && targetMachine && Math.hypot(bot.x - targetMachine.x, bot.z - targetMachine.z) < 11.5);
        if (
          !closeToReviveTarget &&
          d > 18 &&
          (!bot.drivingVehicle || bot.drivingVehicle === this.activeVehicle || bot.drivingVehicle.driverActorId !== bot.id) &&
          bot.aiVehicleCooldown <= 0
        ) {
          let chosenVeh: VehicleEntity | null = null;
          let bestVehSq = 28 * 28;
          for (const v of this.vehicles) {
            if (v === this.activeVehicle || v.driverActorId || !v.id.startsWith('veh_medic_')) continue;
            const vSq = (v.x - bot.x) * (v.x - bot.x) + (v.z - bot.z) * (v.z - bot.z);
            if (vSq < bestVehSq) {
              bestVehSq = vSq;
              chosenVeh = v;
            }
          }
          if (!chosenVeh && !this.modeDef.isTraining && !this.modeDef.isCreative) {
            chosenVeh = this.spawnMedicVehicleForBot(bot);
          }
          if (chosenVeh) {
            chosenVeh.driverActorId = bot.id;
            bot.drivingVehicle = chosenVeh;
          }
        }

        const v = bot.drivingVehicle;
        if (v && v !== this.activeVehicle && v.driverActorId === bot.id) {
          if (bot.fireCooldown > 0) bot.fireCooldown = Math.max(0, bot.fireCooldown - stepDt);

          // Park cleanly and step out near the Revival Machine so Simo never circles around it!
          if (closeToReviveTarget && targetMachine) {
            v.speed = 0;
            v.driverActorId = null;
            bot.drivingVehicle = null;
            bot.aiVehicleCooldown = 4.5;
            bot.x = v.x + Math.cos(v.yaw) * 2.1;
            bot.z = v.z - Math.sin(v.yaw) * 2.1;
            bot.y = this.modeDef.isTraining ? 0 : Math.max(WATER_LEVEL + 0.3, groundHeightAt(bot.x, bot.z));
            bot.rig.group.visible = true;
            bot.rig.group.position.set(bot.x, bot.y, bot.z);
          } else {
            // Smash any builds/trees/rocks directly ahead of the Medic Car so Simo never gets trapped in boxes
            this.smashBlockingStructuresAround(bot, v.x, v.y, v.z, v.radius + 2.9, stepDt, false);

            const detour = this.steerAroundSolidObstacles(
              v.x,
              v.y,
              v.z,
              goalX,
              goalZ,
              v.radius,
              bot.aiStrafeSign ?? (botIdx % 2 === 0 ? 1 : -1),
            );
            const vdx = detour.tx - v.x;
            const vdz = detour.tz - v.z;
            const vd = Math.hypot(vdx, vdz);

            let dyaw = 0;
            if (vd > 1.2) {
              const desiredYaw = Math.atan2(vdx, vdz);
              dyaw = desiredYaw - v.yaw;
              while (dyaw > Math.PI) dyaw -= Math.PI * 2;
              while (dyaw < -Math.PI) dyaw += Math.PI * 2;
              v.yaw += dyaw * Math.min(1, stepDt * (vd < 16 ? 7.2 : 5.2));
            }

            // Anti-orbit speed controller: slow down on sharp turns & stop smoothly near target
            const alignFactor = vd < 20 && Math.abs(dyaw) > 0.45 ? Math.max(0.16, Math.cos(dyaw)) : 1;
            let targetSpd = 0;
            if (vd > 3.2) {
              const urgentDrive = needRebootRun || downedMate !== null || vd > 26 || detour.blocked;
              const rawSpd = urgentDrive
                ? Math.min(v.maxSpeed, Math.max(6.5, vd * 1.45))
                : Math.min(v.maxSpeed * 0.72, vd * 1.35);
              targetSpd = rawSpd * alignFactor;
            }

            v.speed = THREE.MathUtils.damp(v.speed, targetSpd, targetSpd > 0 ? 4.5 : 7.5, stepDt);
            v.fuel = 100;
            const prevVx = v.x;
            const prevVz = v.z;
            v.x += Math.sin(v.yaw) * v.speed * stepDt;
            v.z += Math.cos(v.yaw) * v.speed * stepDt;
            this.resolveSolidCollisions(v, prevVx, prevVz, v.radius);
            const movedV = Math.hypot(v.x - prevVx, v.z - prevVz);
            if (Math.abs(targetSpd) > 2 && movedV < Math.max(0.05, Math.abs(v.speed) * stepDt * 0.35)) {
              bot.aiStuckTimer = (bot.aiStuckTimer ?? 0) + stepDt;
              const brokeSomething = this.smashBlockingStructuresAround(bot, v.x, v.y, v.z, v.radius + 3.8, stepDt, true);
              if (!brokeSomething) {
                if (!bot.aiStrafeSign) bot.aiStrafeSign = botIdx % 2 === 0 ? 1 : -1;
                if (bot.aiStuckTimer > 0.35) {
                  const sign = bot.aiStrafeSign;
                  v.yaw += sign * 2.4 * stepDt * 3.0;
                  const sideAng = v.yaw + sign * (Math.PI * 0.5);
                  const pushStep = bot.aiStuckTimer > 1.2 ? 4.2 : 12 * stepDt;
                  const sx = v.x + Math.sin(sideAng) * pushStep - Math.sin(v.yaw) * 3.5 * stepDt;
                  const sz = v.z + Math.cos(sideAng) * pushStep - Math.cos(v.yaw) * 3.5 * stepDt;
                  const pX = v.x;
                  const pZ = v.z;
                  v.x = sx;
                  v.z = sz;
                  this.resolveSolidCollisions(v, pX, pZ, v.radius);
                  if (bot.aiStuckTimer > 1.2) {
                    bot.aiStrafeSign = -sign;
                    bot.aiStuckTimer = 0.2;
                  }
                } else {
                  v.yaw += bot.aiStrafeSign * 2.1 * stepDt * 3.0;
                  v.speed = Math.max(v.speed, v.maxSpeed * 0.65);
                }
              }
            } else {
              bot.aiStuckTimer = 0;
            }

            const maxR = this.modeDef.isTraining ? 70 : this.mapRadius - 6;
            const rad = Math.hypot(v.x, v.z);
            if (rad > maxR) {
              v.x = (v.x / rad) * maxR;
              v.z = (v.z / rad) * maxR;
              v.speed *= 0.5;
            }
            v.y = Math.max(WATER_LEVEL + 0.15, this.getSupportHeightAt(v.x, v.z, v.y));
            v.mesh.position.set(v.x, v.y, v.z);
            v.mesh.rotation.y = v.yaw;
            for (const w of v.wheels) {
              w.rotation.x += v.speed * stepDt * 2.2;
            }
            if (Math.abs(v.speed) > 6 && Math.random() < 0.3) {
              this.spawnBurst(v.x - Math.sin(v.yaw) * 2.1, v.y + 0.25, v.z - Math.cos(v.yaw) * 2.1, '#38bdf8', 1);
            }

            bot.x = v.x;
            bot.z = v.z;
            bot.y = v.y + 0.42;
            bot.yaw = v.yaw;
            bot.vx = Math.sin(v.yaw) * v.speed;
            bot.vz = Math.cos(v.yaw) * v.speed;
            bot.vy = 0;
            bot.grounded = true;
            bot.stance = 'crouch';
            bot.rig.group.visible = true;
            bot.rig.group.position.set(bot.x, bot.y, bot.z);
            bot.rig.group.rotation.y = bot.yaw;
            animateHeroRig(bot.rig, this.elapsed + botIdx * 0.2, {
              speed: 0,
              grounded: true,
              emote: null,
              stance: 'crouch',
              recoilKick: bot.recoilKick,
              inMatch: true,
            });
            continue;
          }
        }
      }
      const botRawGround = this.modeDef.isTraining ? 0 : groundHeightAt(bot.x, bot.z);
      const botInWater = !this.modeDef.isTraining && botRawGround < WATER_LEVEL - 0.35;

      // Dynamic human movement states: slide-burst, dodge-weave, crouch-peek
      const slideWave = isHumanPro && !botInWater && enemy ? Math.sin(this.elapsed * 2.8 + botIdx * 2.3) : -1;
      const isSliding =
        isHumanPro && !botInWater && bot.grounded && Boolean(enemy) && enemyDist > 8 && enemyDist < 34 && slideWave > 0.84;
      const isHitDodging = isMidHuman && bot.hitFlashTimer > 0.01 && !botInWater;
      const isCrouchPeek =
        isMidHuman &&
        !botInWater &&
        !isSliding &&
        bot.grounded &&
        Boolean(enemy) &&
        enemyDist < 26 &&
        Math.sin(this.elapsed * 5.2 + botIdx) > (isHumanPro ? 0.65 : 0.78);

      let spd = botInWater
        ? 6.6
        : enemy && enemyDist < 18
          ? 7.0 + skill * 3.1
          : 8.8 + skill * 3.6;
      const isWhite444 = bot.id === 'owner_sq_white444';
      const isM10 = bot.id === 'owner_sq_m10';
      if (needRebootRun || (downedMate && isReviveSpecialist)) spd *= 1.42;
      else if (isWhite444) spd *= 1.24;
      else if (isM10) spd *= 1.2;
      else if (isEliteAlly) spd *= 1.16;
      if (aggroPush) spd *= 1.07;
      if (isSliding) spd *= 1.4;
      if ((bot.slowTimer ?? 0) > 0) spd *= Math.max(0.25, 1 - (bot.slowFactor ?? 0));
      else if (isHitDodging) spd *= 1.24;
      else if (isCrouchPeek) spd *= 0.74;

      let actualSpeed = 0;
      if (d > 1.2) {
        const bPrevX = bot.x;
        const bPrevZ = bot.z;
        let moveDirX = dx / d;
        let moveDirZ = dz / d;

        // Lateral serpentine A/D micro-weave during fights
        if (isMidHuman && enemy && enemyDist < 38 && !botInWater) {
          const weaveAmp = isHitDodging ? 0.54 : 0.2 + skill * 0.14;
          const weave = Math.sin(this.elapsed * 6.5 + botIdx * 1.9) * weaveAmp;
          const wx = -moveDirZ * weave;
          const wz = moveDirX * weave;
          const nm = Math.hypot(moveDirX + wx, moveDirZ + wz) || 1;
          moveDirX = (moveDirX + wx) / nm;
          moveDirZ = (moveDirZ + wz) / nm;
        }

        bot.x += moveDirX * spd * stepDt;
        bot.z += moveDirZ * spd * stepDt;
        if (!isFarBot) {
          this.resolveSolidCollisions(bot, bPrevX, bPrevZ, 0.58);
        }
        const movedDist = Math.hypot(bot.x - bPrevX, bot.z - bPrevZ);
        actualSpeed = stepDt > 0 ? movedDist / stepDt : 0;

        if (isPureReviveRole || needRebootRun) {
          if (bot.fireCooldown > 0) bot.fireCooldown = Math.max(0, bot.fireCooldown - stepDt);
          this.smashBlockingStructuresAround(bot, bot.x, bot.y, bot.z, 3.8, stepDt, movedDist < spd * stepDt * 0.45);
        }

        // Smart obstacle unstuck: jump + flank sideways if blocked by a wall/rock!
        if (isMidHuman && !isFarBot && !botInWater && movedDist < spd * stepDt * 0.28) {
          if (bot.grounded) {
            bot.vy = 11.4;
            bot.grounded = false;
          }
          const sideSign = bot.aiStrafeSign ?? ((botIdx + Math.floor(this.elapsed)) % 2 === 0 ? 1 : -1);
          bot.aiMoveTarget.set(
            bot.x + (-moveDirZ * sideSign) * 9,
            0,
            bot.z + (moveDirX * sideSign) * 9,
          );
          bot.aiTimer = 0.26;
        }

        // Smooth yaw turn toward enemy (in close combat) or movement direction
        const targetYaw =
          isMidHuman && enemy && enemyDist < 36
            ? Math.atan2(enemy.x - bot.x, enemy.z - bot.z)
            : Math.atan2(moveDirX, moveDirZ);
        let dy = targetYaw - bot.yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        bot.yaw += dy * Math.min(1, stepDt * (9.0 + skill * 3.8));
      }

      if (isSliding && Math.random() < 0.28) {
        this.spawnBurst(bot.x, bot.y + 0.15, bot.z, '#e2e8f0', 2);
      }

      const botMaxR = this.modeDef.isTraining ? 68 : this.mapRadius - 6;
      const botR = Math.hypot(bot.x, bot.z);
      if (botR > botMaxR) {
        bot.x = (bot.x / botR) * botMaxR;
        bot.z = (bot.z / botR) * botMaxR;
      }

      // Real Jump / Bunny-Hop / Gravity Physics for Human-like Bots!
      if (!isFarBot && !botInWater) {
        const shouldBunnyHop =
          isHumanPro &&
          bot.grounded &&
          Boolean(enemy) &&
          enemyDist < 40 &&
          !isSliding &&
          Math.sin(this.elapsed * 3.1 + botIdx * 3.7) > 0.91;
        const shouldMidHop =
          !isHumanPro &&
          isMidHuman &&
          bot.grounded &&
          Boolean(enemy) &&
          enemyDist < 22 &&
          Math.sin(this.elapsed * 2.2 + botIdx * 2.9) > 0.95;
        if (shouldBunnyHop || shouldMidHop) {
          bot.vy = isHumanPro ? 10.6 + Math.random() * 1.4 : 9.6;
          bot.grounded = false;
        }
        bot.vy -= 26 * stepDt;
        bot.y += bot.vy * stepDt;
        const supportY = this.modeDef.isTraining
          ? 0
          : Math.max(WATER_LEVEL - 0.55, this.getSupportHeightAt(bot.x, bot.z, bot.y + (isHumanPro ? 1.2 : 0.45)));
        if (bot.y <= supportY) {
          bot.y = supportY;
          bot.vy = 0;
          bot.grounded = true;
        } else {
          bot.grounded = false;
        }
      } else {
        const rawBotY = isFarBot
          ? (this.modeDef.isTraining ? 0 : groundHeightAt(bot.x, bot.z))
          : this.getSupportHeightAt(bot.x, bot.z, bot.y);
        bot.y = this.modeDef.isTraining
          ? Math.max(0, rawBotY)
          : botInWater
            ? (this.waterSystem ? this.waterSystem.sampleWaterHeight(bot.x, bot.z, this.elapsed) : WATER_LEVEL) - 0.55
            : Math.max(WATER_LEVEL - 0.55, rawBotY);
        bot.vy = 0;
        bot.grounded = !botInWater;
      }

      bot.stance = botInWater ? 'swim' : isSliding ? 'slide' : isCrouchPeek ? 'crouch' : 'stand';
      bot.rig.group.position.set(bot.x, bot.y, bot.z);
      bot.rig.group.rotation.y = bot.yaw;
      const botAnimRangeSq = this.avgFrameMs > 10 ? 78 * 78 : 96 * 96;
      if (distPlayerSq <= botAnimRangeSq || this.isTournamentSpectate) {
        animateHeroRig(bot.rig, this.elapsed + bot.x * 0.1, {
          speed: d > 1.2 ? Math.max(actualSpeed, spd * 0.45) : 0,
          grounded: bot.grounded && !botInWater,
          emote: bot.emote,
          stance: bot.stance,
          recoilKick: bot.recoilKick,
          inMatch: true,
        });
      }

      // Bot combat with predictive lead aiming, jump-shot peeks & smart wall reaction!
      if (!isPureReviveRole && enemy && enemyDist < engageDist && bot.fireCooldown <= 0) {
        const botWeaponName = botWeaponDef?.name.en ?? (isBotSniper ? 'Zenith Sniper' : 'Nebula AR');
        bot.yaw = Math.atan2(enemy.x - bot.x, enemy.z - bot.z);
        const weaponCategory = botWeaponDef?.category;

        // Close-range shotgun jump-shot peek like a real pro player
        if (weaponCategory === 'shotgun' && enemyDist < 12.5 && bot.grounded && isMidHuman && !botInWater && Math.random() < 0.48) {
          bot.vy = 9.6;
          bot.grounded = false;
        }

        const baseCd = isBotSniper
          ? 2.45 - skill * 0.7
          : weaponCategory === 'shotgun'
            ? 1.45 - skill * 0.3
            : weaponCategory === 'smg'
              ? 0.62 - skill * 0.14
              : 1.18 - skill * 0.36;
        const isWhite444Bot = bot.id === 'owner_sq_white444';
        const isM10Bot = bot.id === 'owner_sq_m10';
        bot.fireCooldown = isWhite444Bot
          ? Math.max(0.14, baseCd * 0.4) + Math.random() * 0.1
          : isM10Bot
            ? Math.max(0.16, baseCd * 0.45) + Math.random() * 0.12
            : isEliteAlly
              ? Math.max(0.18, baseCd * 0.52) + Math.random() * 0.14
              : Math.max(0.38, baseCd) + 0.35 + Math.random() * 0.55;

        const highGroundBonus = bot.y > enemy.y + 2.2 ? 0.04 : 0;
        const isTargetAssaultElite = Boolean(enemy.isOwnerEliteSquad && enemy.squadRole === 'assault');
        const hitChance = isWhite444Bot
          ? 0.94
          : isM10Bot
            ? 0.88
            : isEliteAlly
              ? 0.84
              : (enemy.isPlayer
                  ? isBotSniper
                    ? 0.16 + skill * 0.2
                    : 0.2 + skill * 0.24
                  : isTargetAssaultElite
                    ? isBotSniper
                      ? 0.36 + skill * 0.22
                      : 0.42 + skill * 0.24
                    : isBotSniper
                      ? 0.18 + skill * 0.18
                      : 0.22 + skill * 0.2) + highGroundBonus;
        const spreadTight = Math.max(0.28, 0.8 - skill * 0.48);
        const missSpread = Math.max(1.75, 4.1 - skill * 2.15);

        // Predictive velocity lead on moving/sliding/gliding targets
        const leadTime =
          isMidHuman && enemyDist > 6
            ? Math.min(0.32, enemyDist / (isBotSniper ? 145 : 190)) * (0.35 + skill * 0.65)
            : 0;
        const predX = enemy.x + enemy.vx * leadTime;
        const predZ = enemy.z + enemy.vz * leadTime;

        const from = _v3A.set(bot.x, bot.y + 1.4, bot.z);
        const aimHeight =
          this.modeDef.id === 'headshot_only' || isWhite444Bot || isM10Bot ? 1.62 : 1.24;
        const to = _v3B.set(
          predX + (Math.random() - 0.5) * (Math.random() < hitChance ? spreadTight : missSpread),
          enemy.y + aimHeight + (Math.random() - 0.5) * Math.max(0.55, 1.32 - skill * 0.65),
          predZ + (Math.random() - 0.5) * (Math.random() < hitChance ? spreadTight : missSpread),
        );
        const shotDir = _v3C.copy(to).sub(from);
        const shotDist = shotDir.length();
        shotDir.normalize();
        let blockedT: number | null = null;
        let blockedIdx = -1;
        for (let bi = 0; bi < this.builds.length; bi++) {
          const bt = this.raycastBuildPiece(this.builds[bi], from, shotDir, shotDist);
          if (bt !== null && (blockedT === null || bt < blockedT)) {
            blockedT = bt;
            blockedIdx = bi;
          }
        }
        if (blockedT !== null && blockedIdx >= 0) {
          const stopPt = _v3D.copy(from).addScaledVector(shotDir, blockedT);
          this.spawnTracer(from, stopPt, isTourneyPro ? '#facc15' : isBotSniper ? '#38bdf8' : '#fb7185');
          this.damageBuildAtIndex(blockedIdx, Math.round(14 + skill * 22));
          // Smart reaction when blocked by a wall: flank/swap/push instead of stalling
          if (isMidHuman) {
            bot.aiTimer = Math.min(bot.aiTimer, 0.12);
            if (isBotSniper && bot.aiCloseWeaponId && WEAPON_MAP[bot.aiCloseWeaponId]) {
              this.equipBotWeapon(bot, bot.aiCloseWeaponId);
              bot.fireCooldown = Math.min(bot.fireCooldown, 0.35);
            } else if (weaponCategory === 'smg' || weaponCategory === 'ar') {
              bot.fireCooldown *= 0.68;
            }
          }
        } else {
          this.spawnTracer(from, to, isTourneyPro ? '#facc15' : isBotSniper ? '#38bdf8' : '#fb7185');
          if (Math.random() < hitChance) {
            const isCrit = isWhite444Bot
              ? Math.random() < 0.8
              : isM10Bot
                ? Math.random() < 0.6
                : isEliteAlly
                  ? Math.random() < 0.38
                  : this.modeDef.id === 'headshot_only'
                    ? Math.random() < 0.22 + skill * 0.16
                    : Math.random() < skill * 0.14 + highGroundBonus;
            const rawBaseDmg = isBotSniper
              ? Math.round(22 + skill * 12) + Math.floor(Math.random() * 12)
              : weaponCategory === 'shotgun' && enemyDist < 13.5
                ? Math.round(14 + skill * 12) + Math.floor(Math.random() * 8)
                : Math.round(8 + skill * 6) + Math.floor(Math.random() * 5);
            const botVsBotMult = isWhite444Bot
              ? 2.15
              : isM10Bot
                ? 1.9
                : isEliteAlly
                  ? bot.squadRole === 'assault'
                    ? 1.65
                    : 1.25
                  : enemy.isBot
                    ? isTargetAssaultElite
                      ? 0.95
                      : isTourneyPro
                        ? 0.5
                        : 0.58
                    : 0.85;
            const critMult = isWhite444Bot ? 1.75 : isM10Bot ? 1.6 : 1.35;
            const scaledDmg = Math.max(3, Math.round((isCrit ? rawBaseDmg * critMult : rawBaseDmg) * botVsBotMult));
            this.applyDamage(enemy, scaledDmg, isCrit, bot, botWeaponName);
          }
          // Shotgun -> SMG/AR swap follow-up after firing up close!
          if (
            weaponCategory === 'shotgun' &&
            isHumanPro &&
            enemyDist < 14 &&
            bot.aiPrimaryWeaponId &&
            WEAPON_MAP[bot.aiPrimaryWeaponId]?.category === 'smg'
          ) {
            this.equipBotWeapon(bot, bot.aiPrimaryWeaponId);
          }
        }
        // Tactical grid-snapped build when fighting or low HP
        if (
          this.modeDef.buildEnabled &&
          !botInWater &&
          !this.modeDef.isTraining &&
          bot.aiBuildCooldown <= 0 &&
          (isHumanPro ? enemyDist < 40 || bot.hp < 90 : bot.hp < 58 + skill * 24)
        ) {
          this.executeBotTacticalBuild(bot, enemy, enemyDist, isTourneyPro, isProMode, skill, playstyle);
        }
      } else if (
        !isPureReviveRole &&
        enemy &&
        this.modeDef.buildEnabled &&
        !botInWater &&
        !this.modeDef.isTraining &&
        bot.aiBuildCooldown <= 0 &&
        bot.hitFlashTimer > 0.02
      ) {
        // Immediate defensive box-up when taking fire between shots
        this.executeBotTacticalBuild(bot, enemy, enemyDist, isTourneyPro, isProMode, skill, playstyle);
      }
    }
  }

  private raycastSolidObstacle(
    obs: { x: number; z: number; hw: number; hd: number; topY: number },
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxT: number,
  ): number | null {
    const minX = obs.x - obs.hw;
    const maxX = obs.x + obs.hw;
    const minZ = obs.z - obs.hd;
    const maxZ = obs.z + obs.hd;
    const maxY = obs.topY;
    const minY = -20;

    let tMin = 0.08;
    let tMax = maxT;

    if (Math.abs(dx) < 1e-5) {
      if (ox < minX || ox > maxX) return null;
    } else {
      const inv = 1 / dx;
      let t1 = (minX - ox) * inv;
      let t2 = (maxX - ox) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tMin) tMin = t1;
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) return null;
    }

    if (Math.abs(dz) < 1e-5) {
      if (oz < minZ || oz > maxZ) return null;
    } else {
      const inv = 1 / dz;
      let t1 = (minZ - oz) * inv;
      let t2 = (maxZ - oz) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tMin) tMin = t1;
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) return null;
    }

    if (Math.abs(dy) < 1e-5) {
      if (oy < minY || oy > maxY) return null;
    } else {
      const inv = 1 / dy;
      let t1 = (minY - oy) * inv;
      let t2 = (maxY - oy) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tMin) tMin = t1;
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) return null;
    }

    return tMin <= maxT ? tMin : null;
  }

  private updateCamera(dt: number) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    this.shakeAmp = Math.max(0, this.shakeAmp - safeDt * 2.8);
    this.camCombatTimer = Math.max(0, this.camCombatTimer - safeDt);
    this.camRecoilPitch = THREE.MathUtils.damp(this.camRecoilPitch, 0, 15.0, safeDt);

    if (!this.freeLookActive && (Math.abs(this.freeLookYaw) > 0.0005 || Math.abs(this.freeLookPitch) > 0.0005)) {
      this.freeLookYaw = THREE.MathUtils.damp(this.freeLookYaw, 0, 11.5, safeDt);
      this.freeLookPitch = THREE.MathUtils.damp(this.freeLookPitch, 0, 11.5, safeDt);
    }

    // Smooth sinusoidal micro-shake (cleaner than raw per-frame Math.random jitter)
    const st = this.elapsed * 44;
    const sx = (Math.sin(st * 1.13) + Math.sin(st * 2.41) * 0.5) * this.shakeAmp * 0.38;
    const sy = (Math.cos(st * 1.37) + Math.sin(st * 2.83) * 0.45) * this.shakeAmp * 0.38;

    if (this.phase === 'bus' || (this.phase === 'spectating' && this.botsBusActive && (!this.spectatingActor || this.spectatingActor.inBus))) {
      const targetPos = _v3B.set(
        this.shuttleGroup.position.x - 16,
        this.shuttleGroup.position.y + 11,
        this.shuttleGroup.position.z + 20,
      );
      this.camera.position.lerp(targetPos, 1 - Math.exp(-5 * safeDt));
      this.camera.lookAt(this.shuttleGroup.position);
      this.camera.rotation.z = THREE.MathUtils.damp(this.camera.rotation.z, 0, 8, safeDt);
      return;
    }

    const isTourneyFinale =
      this.tournamentCelebrationActive &&
      Boolean(this.tournamentChampionActor) &&
      (this.phase === 'victory' || this.phase === 'spectating');
    const isSpectating = this.phase === 'spectating' && Boolean(this.spectatingActor?.alive);
    const focusActor =
      isTourneyFinale && this.tournamentChampionActor
        ? this.tournamentChampionActor
        : isSpectating && this.spectatingActor
          ? this.spectatingActor
          : this.player;

    if (!Number.isFinite(this.camYaw)) this.camYaw = 0;
    if (!Number.isFinite(this.camPitch)) this.camPitch = isSpectating ? 0.28 : 0.14;

    if (isTourneyFinale) {
      const orbiting =
        this.rightDragging ||
        this.keys.has('KeyQ') ||
        this.keys.has('KeyE') ||
        this.keys.has('ArrowLeft') ||
        this.keys.has('ArrowRight');
      if (orbiting) {
        this.spectateManualOrbitCooldown = 4.5;
      } else {
        this.spectateManualOrbitCooldown = Math.max(0, this.spectateManualOrbitCooldown - safeDt);
        if (this.spectateManualOrbitCooldown <= 0) {
          this.camYaw += safeDt * 0.42;
        }
      }
      this.camPitch = THREE.MathUtils.clamp(this.camPitch, 0.1, 0.72);
    } else if (isSpectating && this.spectatingActor) {
      const orbiting =
        this.rightDragging ||
        this.keys.has('KeyQ') ||
        this.keys.has('KeyE') ||
        this.keys.has('ArrowLeft') ||
        this.keys.has('ArrowRight');
      if (orbiting) {
        this.spectateManualOrbitCooldown = 5.0;
      } else {
        this.spectateManualOrbitCooldown = Math.max(0, this.spectateManualOrbitCooldown - safeDt);
        if (this.spectateManualOrbitCooldown <= 0) {
          const desiredCamYaw = this.spectatingActor.yaw + Math.PI;
          let diff = desiredCamYaw - this.camYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.camYaw += diff * Math.min(1, safeDt * 1.35);
        }
      }
      this.camPitch = THREE.MathUtils.clamp(this.camPitch, 0.08, 0.96);
    } else {
      this.camPitch = THREE.MathUtils.clamp(this.camPitch, -0.44, 1.02);
    }

    // Active weapon & stance state for crisp Free Fire over-the-shoulder framing
    const activeDef = WEAPON_MAP[this.inventory[this.activeSlot]?.weaponId ?? ''] ?? null;
    const isSniperAds = this.mobileAiming && activeDef?.category === 'sniper';
    const isSliding = this.playerSlideTimer > 0 && !isSpectating;
    const speed = Math.hypot(focusActor.vx, focusActor.vz);
    const isMovingFast = !isSpectating && !this.player.gliding && !this.activeVehicle && speed > 7.2;
    const isInCombat = !isSpectating && !this.player.gliding && !this.activeVehicle && (this.firingHeld || this.camCombatTimer > 0);
    const kuramaGlideFrame = this.player.gliding && this.isKuramaDropActive();

    // Aspect-ratio scaling keeps the player comfortably in the left third on every screen shape
    const aspect = Math.max(0.75, this.camera.aspect || 16 / 9);
    const sideAspectScale = THREE.MathUtils.clamp(aspect / 1.65, 0.56, 1.08);
    const sideSign = this.settings.leftHandedHud ? -1 : 1;

    // Tighter, grounded Free Fire over-the-shoulder distances (full body head-to-boots framed cleanly)
    const targetDist = isTourneyFinale
      ? 7.8
      : isSpectating
        ? 6.9
        : kuramaGlideFrame
          ? 12.2
          : this.player.gliding
            ? 9.8
            : this.activeVehicle
              ? 8.8 + Math.min(2.0, speed * 0.055)
              : isSniperAds
                ? 2.35
                : this.mobileAiming
                  ? 3.05
                  : isSliding
                    ? 4.35
                    : this.playerProne
                      ? 3.65
                      : this.playerCrouch
                        ? 3.95
                        : isInCombat
                          ? 4.15
                          : isMovingFast
                            ? 5.05
                            : 4.55;

    // Stronger right-shoulder offset so the player frames in the left ~30–37% with wide open crosshair sightline
    const baseSide =
      isSpectating || this.activeVehicle || isTourneyFinale
        ? 0
        : isSniperAds
          ? 0.58
          : this.mobileAiming
            ? 0.92
            : this.playerProne
              ? 0.88
              : this.playerCrouch
                ? 1.12
                : isInCombat
                  ? 1.14
                  : 1.04;
    const targetSide = baseSide * sideAspectScale * sideSign;

    // Exact orbital pivot height (shared by BOTH camera arm & lookAt -> zero pitch bias / parallax!)
    const targetPivotH = isTourneyFinale
      ? 1.65
      : isSpectating
        ? 1.55
        : this.activeVehicle
          ? 1.95
          : kuramaGlideFrame
            ? 1.15
            : this.player.gliding
              ? 1.45
              : isSniperAds
                ? (this.playerProne ? 0.62 : this.playerCrouch ? 1.18 : 1.54)
                : this.mobileAiming
                  ? (this.playerProne ? 0.62 : this.playerCrouch ? 1.14 : 1.48)
                  : this.playerProne
                    ? 0.58
                    : this.playerCrouch
                      ? 1.04
                      : isSliding
                        ? 0.9
                        : isInCombat
                          ? 1.3
                          : 1.28;

    // Smoothly damp rig parameters so ADS / crouch / combat / vehicle transitions feel silky
    this.camSmoothDist = THREE.MathUtils.damp(this.camSmoothDist, targetDist, 10.5, safeDt);
    this.camSmoothSide = THREE.MathUtils.damp(this.camSmoothSide, targetSide, 11.5, safeDt);
    this.camSmoothHeight = THREE.MathUtils.damp(this.camSmoothHeight, targetPivotH, 10.5, safeDt);

    // Subtle grounded running bob (disabled while aiming, spectating, gliding, or in vehicle)
    let bobY = 0;
    let bobX = 0;
    if (!isSpectating && !this.mobileAiming && !this.player.gliding && !this.activeVehicle && this.player.grounded && speed > 2.2) {
      const bobRate = isMovingFast ? 11.2 : 7.6;
      this.camBobPhase += safeDt * bobRate;
      const bobAmp = isMovingFast ? 0.048 : 0.022;
      bobY = Math.sin(this.camBobPhase * 2) * bobAmp;
      bobX = Math.cos(this.camBobPhase) * bobAmp * 0.45;
    }

    // Apply free-look peek & recoil kick on top of base aim angles
    const renderYaw = this.camYaw + (isSpectating || isTourneyFinale ? 0 : this.freeLookYaw);
    const renderPitch = THREE.MathUtils.clamp(
      this.camPitch + (isSpectating || isTourneyFinale ? 0 : this.freeLookPitch - this.camRecoilPitch),
      -0.44,
      1.02,
    );

    const cosP = Math.cos(renderPitch);
    const backX = Math.sin(renderYaw) * cosP;
    const backZ = Math.cos(renderYaw) * cosP;
    const backY = Math.sin(renderPitch);

    const rightX = Math.cos(renderYaw);
    const rightZ = -Math.sin(renderYaw);

    // Tightly damped actor-centered pivot (zero rubber-band swing during fast camera flicks!)
    const pivotLambda = isSpectating ? 9.0 : this.mobileAiming ? 34.0 : 28.0;
    if (!this.camReady || !Number.isFinite(this.camPivotX) || !Number.isFinite(this.camPivotY) || !Number.isFinite(this.camPivotZ)) {
      this.camPivotX = focusActor.x;
      this.camPivotY = focusActor.y + targetPivotH;
      this.camPivotZ = focusActor.z;
      this.camSmoothDist = targetDist;
      this.camSmoothSide = targetSide;
      this.camSmoothHeight = targetPivotH;
      this.camSmoothArm = targetDist;
    } else {
      this.camPivotX = THREE.MathUtils.damp(this.camPivotX, focusActor.x, pivotLambda, safeDt);
      this.camPivotY = THREE.MathUtils.damp(this.camPivotY, focusActor.y + this.camSmoothHeight, pivotLambda * 0.85, safeDt);
      this.camPivotZ = THREE.MathUtils.damp(this.camPivotZ, focusActor.z, pivotLambda, safeDt);
    }

    // Full shoulder pivot shared by camera position & lookAt target
    const shoulderSideOffset = this.camSmoothSide + bobX;
    const originX = this.camPivotX + rightX * (shoulderSideOffset * 0.35);
    const originY = this.camPivotY + bobY;
    const originZ = this.camPivotZ + rightZ * (shoulderSideOffset * 0.35);

    // Spring-arm collision check against builds/gloo walls, solid buildings/containers, & terrain slopes
    let armLen = this.camSmoothDist;
    if (!this.player.gliding) {
      const rayDir = _v3C.set(backX, backY, backZ).normalize();
      const shoulderOrigin = _v3A.set(originX, originY, originZ);
      let nearestT = this.camSmoothDist;
      let hitRoofY = -Infinity;

      // 1) Player builds & gloo walls
      if (this.builds.length > 0) {
        const searchR = this.camSmoothDist + 4.5;
        for (let bi = 0; bi < this.builds.length; bi++) {
          const b = this.builds[bi];
          if (Math.abs(b.x - focusActor.x) > searchR || Math.abs(b.z - focusActor.z) > searchR) continue;
          const bt = this.raycastBuildPiece(b, shoulderOrigin, rayDir, nearestT);
          if (bt !== null && bt > 0.25 && bt < nearestT) {
            nearestT = bt;
            hitRoofY = Math.max(hitRoofY, b.y + 3.8);
          }
        }
      }

      // 2) Solid buildings, hangars, containers, skyscrapers & walls (zero-GC slab test)
      if (this.solidObstacles.length > 0 && this.phase !== 'waiting') {
        const searchR = this.camSmoothDist + 18;
        for (let oi = 0; oi < this.solidObstacles.length; oi++) {
          const obs = this.solidObstacles[oi];
          if (
            Math.abs(obs.x - focusActor.x) > obs.hw + searchR ||
            Math.abs(obs.z - focusActor.z) > obs.hd + searchR
          ) continue;
          const ot = this.raycastSolidObstacle(
            obs,
            originX,
            originY,
            originZ,
            rayDir.x,
            rayDir.y,
            rayDir.z,
            nearestT,
          );
          if (ot !== null && ot > 0.15 && ot < nearestT) {
            nearestT = ot;
          }
        }
      }

      if (nearestT < this.camSmoothDist) {
        if (isSpectating) {
          armLen = Math.max(2.6, nearestT - 0.55);
          if (hitRoofY > -Infinity) {
            this.camSmoothHeight = Math.max(this.camSmoothHeight, hitRoofY - focusActor.y + 0.4);
          }
        } else {
          armLen = Math.max(1.15, nearestT - 0.38);
        }
      }

      // 3) Check terrain along the arm so the camera glides cleanly over hills
      if (this.phase !== 'waiting' && !this.modeDef.isTraining) {
        const steps = 3;
        for (let s = 1; s <= steps; s++) {
          const frac = s / steps;
          const sxp = originX + backX * (armLen * frac) + rightX * (shoulderSideOffset * 0.65 * frac);
          const szp = originZ + backZ * (armLen * frac) + rightZ * (shoulderSideOffset * 0.65 * frac);
          const syp = originY + backY * (armLen * frac);
          const gAt = groundHeightAt(sxp, szp) + 0.42;
          if (syp < gAt) {
            const safeT = Math.max(1.15, armLen * frac * 0.92);
            if (safeT < armLen) armLen = safeT;
            break;
          }
        }
      }
    }

    // Fast pull-in when hitting cover, smooth relax-out when clearing it
    const armRate = armLen < this.camSmoothArm ? 30 : 8.0;
    this.camSmoothArm = THREE.MathUtils.damp(this.camSmoothArm, armLen, armRate, safeDt);

    // Pull shoulder offset smoothly inward when squeezed tightly against a wall behind the player
    const squeezeFactor = isSpectating || isTourneyFinale ? 0 : THREE.MathUtils.clamp((this.camSmoothArm - 0.9) / 1.8, 0.28, 1.0);
    const finalSide = shoulderSideOffset * squeezeFactor;

    const shakeScale = this.mobileAiming ? 0.3 : 0.6;
    const pivotX = this.camPivotX + rightX * finalSide + (isSpectating ? 0 : sx * shakeScale * 0.35);
    const pivotY = this.camPivotY + bobY + (isSpectating ? 0 : sy * shakeScale * 0.35);
    const pivotZ = this.camPivotZ + rightZ * finalSide;

    const desiredX = pivotX + backX * this.camSmoothArm + (isSpectating ? 0 : sx * shakeScale);
    const desiredZ = pivotZ + backZ * this.camSmoothArm;
    const rawGroundAtCam =
      this.phase === 'waiting'
        ? this.waitingFloorY
        : this.modeDef.isTraining
          ? 0
          : groundHeightAt(desiredX, desiredZ);
    const minCamY = rawGroundAtCam + (isSpectating ? 1.45 : this.playerProne ? 0.48 : 0.68);
    const desiredY = Math.max(minCamY, pivotY + backY * this.camSmoothArm + (isSpectating ? 0 : sy * shakeScale));

    // Dynamic FOV tuned for Free Fire clarity & crisp sprint rush
    const speedFovBoost = !isSpectating && !this.mobileAiming ? Math.min(5, Math.max(0, (speed - 7.0) * 0.48)) : 0;
    const targetFov = isTourneyFinale
      ? 56
      : isSpectating
        ? 58
        : isSniperAds
          ? 28
          : this.mobileAiming
            ? 42
            : kuramaGlideFrame
              ? 70
              : this.player.gliding
                ? 66
                : this.activeVehicle
                  ? 62 + Math.min(8, speed * 0.2)
                  : isSliding
                    ? 63
                    : this.playerProne
                      ? 52
                      : this.playerCrouch
                        ? 54
                        : isInCombat
                          ? 53
                          : (this.mobileSprint ? 60 : 56) + speedFovBoost;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 13.5, safeDt);
      this.camera.updateProjectionMatrix();
    }

    if (this.mobileTouchMode && (this.phase === 'active' || this.phase === 'waiting')) {
      this.cursorX = this.viewportW * 0.5;
      this.cursorY = this.viewportH * 0.5;
    }

    this.camera.position.set(desiredX, desiredY, desiredZ);
    this.camLookY = pivotY;
    this.camLookAtX = pivotX - backX * 42;
    this.camLookAtZ = pivotZ - backZ * 42;
    this.camReady = true;

    // Exact parallel forward look target through the shoulder pivot (ZERO crosshair lag & ZERO parallax!)
    if (isSpectating || isTourneyFinale) {
      _v3A.set(this.camPivotX, pivotY, this.camPivotZ);
    } else {
      _v3A.set(this.camLookAtX, pivotY - backY * 42, this.camLookAtZ);
    }
    this.camera.lookAt(_v3A);

    // Subtle local banking roll during slides & high-speed lateral strafes (zero horizon drift)
    const strafeVel = focusActor.vx * rightX + focusActor.vz * rightZ;
    const targetRoll = isSliding && !this.mobileAiming
      ? THREE.MathUtils.clamp(-strafeVel * 0.0028, -0.036, 0.036)
      : !isSpectating && !this.mobileAiming && !this.activeVehicle && !this.player.gliding
        ? THREE.MathUtils.clamp(-strafeVel * 0.0008, -0.014, 0.014)
        : 0;
    this.camRoll = THREE.MathUtils.damp(this.camRoll, targetRoll, 11.0, safeDt);
    if (Math.abs(this.camRoll) > 0.0004) {
      this.camera.rotateZ(this.camRoll);
    }
  }

  private updateEffects(dt: number) {
    this.updateTournamentCelebration(dt);
    if (this.kuramaLandRingAge >= 0 && this.kuramaLandRing && this.kuramaLandRingMat) {
      this.kuramaLandRingAge += dt;
      const t = this.kuramaLandRingAge / 0.72;
      if (t >= 1) {
        this.kuramaLandRing.visible = false;
        if (this.kuramaLandWave2) this.kuramaLandWave2.visible = false;
        this.kuramaLandRingAge = -1;
      } else {
        const ease = 1 - Math.pow(1 - t, 3);
        this.kuramaLandRing.scale.setScalar(0.8 + ease * 10.5);
        this.kuramaLandRingMat.opacity = (1 - t) * 0.88;
        if (this.kuramaLandWave2 && this.kuramaLandWave2Mat) {
          this.kuramaLandWave2.scale.setScalar(0.9 + ease * 13.5);
          this.kuramaLandWave2Mat.opacity = (1 - t) * 0.65;
        }
      }
    }
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) this.muzzleFlashLight.intensity = 0;
    }

    this.grassWindUniform.value = this.elapsed;
    this.grassWindStrengthUniform.value =
      this.weatherPreset === 'thunderstorm' || this.weatherPreset === 'overcast_rain' || this.weatherPreset === 'sandstorm'
        ? 2.1
        : 1.0;

    if (this.waterBumpTex) {
      this.waterBumpTex.offset.x = (this.waterBumpTex.offset.x + dt * 0.03) % 1;
      this.waterBumpTex.offset.y = (this.waterBumpTex.offset.y + dt * 0.02) % 1;
    }

    // Realistic Water 2.0 update + Underwater Camera Fog & Ambient Sound
    if (this.waterSystem) {
      const sunDir = _v3A.copy(this.sunLight.position).sub(this.sunLight.target.position).normalize();
      this.waterSystem.update(dt, this.elapsed, {
        weather: this.weatherPreset,
        sunDir,
        sunColor: this.sunLight.color,
        skyHorizonColor: this.savedBgColor,
        cameraPos: this.camera.position,
      });
      const camSubmerged = !this.modeDef.isTraining && this.camera.position.y < WATER_LEVEL - 0.1;
      if (camSubmerged !== this.playerUnderwater) {
        this.playerUnderwater = camSubmerged;
        yosAudio.setUnderwaterAmbience(camSubmerged);
        if (camSubmerged) {
          this.scene.background = new THREE.Color('#06344a');
          this.scene.fog = new THREE.FogExp2('#07384f', 0.068);
        } else {
          this.scene.background = this.savedBgColor.clone();
          this.scene.fog = new THREE.FogExp2(this.savedFogColor.getHex(), this.savedFogDensity);
        }
      }
    }

    // Season 2 NOVA Reactor animation & dynamic thunderstorm lightning
    if (this.novaReactorCore) {
      this.novaReactorCore.rotation.y += dt * 0.9;
      this.novaReactorCore.rotation.x += dt * 0.45;
    }
    if (this.novaReactorRings.length >= 2) {
      this.novaReactorRings[0].rotation.x += dt * 0.75;
      this.novaReactorRings[0].rotation.y += dt * 0.35;
      this.novaReactorRings[1].rotation.z -= dt * 0.65;
      this.novaReactorRings[1].rotation.x -= dt * 0.25;
    }
    if (this.weatherPreset === 'thunderstorm' || this.weatherPreset === 'reality_collapse') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.sunLight.intensity = this.baseSunIntensity * 3.8;
        this.lightningTimer = 3.2 + Math.random() * 5.0;
      } else {
        this.sunLight.intensity = THREE.MathUtils.damp(this.sunLight.intensity, this.baseSunIntensity, 10, dt);
      }
    }

    if (this.rainPoints && this.rainPoints.visible) {
      const posAttr = this.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const count = posAttr.count;
      const isSand = this.weatherPreset === 'sandstorm';
      const isSnow = this.weatherPreset === 'snow';
      const isRift = this.weatherPreset === 'reality_collapse';
      if (isSand) {
        const dx = dt * 28;
        const dy = dt * 2.4;
        for (let i = 0; i < count; i++) {
          const idx = i * 3;
          let rx = arr[idx] + dx;
          let ry = arr[idx + 1] - dy;
          if (rx > 45) rx = -45;
          if (ry < 0) ry = 22;
          arr[idx] = rx;
          arr[idx + 1] = ry;
        }
      } else if (isSnow) {
        const dy = dt * 4.5;
        const swayPhase = this.elapsed;
        for (let i = 0; i < count; i++) {
          const idx = i * 3;
          let rx = arr[idx] + Math.sin(i + swayPhase) * dt * 2.1;
          let ry = arr[idx + 1] - dy;
          if (rx > 45) rx = -45;
          if (ry < 0) ry = 36;
          arr[idx] = rx;
          arr[idx + 1] = ry;
        }
      } else if (isRift) {
        const dy = dt * 6.5;
        for (let i = 0; i < count; i++) {
          const idx = i * 3 + 1;
          let ry = arr[idx] + dy;
          if (ry > 36) ry = 0;
          arr[idx] = ry;
        }
      } else {
        const dy = dt * (this.weatherPreset === 'thunderstorm' ? 48 : 38);
        for (let i = 0; i < count; i++) {
          const idx = i * 3 + 1;
          let ry = arr[idx] - dy;
          if (ry < 0) ry = 36;
          arr[idx] = ry;
        }
      }
      posAttr.needsUpdate = true;
      this.rainPoints.position.set(this.player.x, Math.max(0, this.player.y - 4), this.player.z);
    }

    for (let i = 0; i < this.tracers.length; i++) {
      const tr = this.tracers[i];
      if (!tr.active) continue;
      tr.life -= dt;
      if (tr.life <= 0) {
        tr.active = false;
        tr.line.visible = false;
      }
    }

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 10;
      p.mesh.rotation.z += dt * 8;
      p.mesh.scale.setScalar(Math.max(0.05, p.life * 1.8));
    }

    for (let i = 0; i < this.shellParticles.length; i++) {
      const p = this.shellParticles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 12;
      p.mesh.rotation.z += dt * 9;
    }

    for (let i = this.hitNumbers.length - 1; i >= 0; i--) {
      const hn = this.hitNumbers[i];
      hn.life -= dt;
      if (hn.xp) {
        hn.worldPos.y += dt * 1.4;
        const proj = _v3A.copy(hn.worldPos).project(this.camera);
        if (proj.z < 1) {
          const w = this.viewportW;
          const h = this.viewportH;
          hn.screenX = THREE.MathUtils.clamp((proj.x * 0.5 + 0.5) * w, 80, w - 80);
          hn.screenY = THREE.MathUtils.clamp((-proj.y * 0.5 + 0.5) * h, 60, h - 60);
        }
      }
      if (hn.life <= 0) this.hitNumbers.splice(i, 1);
    }

    const px = this.player.x;
    const pz = this.player.z;

    // Shadow-frustum castShadow optimization time-based (~4.5 Hz) so high FPS doesn't waste CPU
    this.cullCheckAccum += dt;
    if (this.cullCheckAccum >= 0.22 && this.sunLight.castShadow) {
      this.cullCheckAccum = 0;
      const shadowMaxSq = 104 * 104;
      const allowTreeShadow = !this.isSoftwareGl && this.settings.graphicsQuality !== 'low';
      for (const wt of this.windTrees) {
        const dx = wt.group.position.x - px;
        const dz = wt.group.position.z - pz;
        const wantCast = allowTreeShadow && dx * dx + dz * dz <= shadowMaxSq;
        if (this.shadowCastState.get(wt.group) !== wantCast) {
          this.shadowCastState.set(wt.group, wantCast);
          for (const child of wt.group.children) {
            child.castShadow = wantCast;
          }
        }
      }
      for (const hn of this.harvestNodes) {
        if (hn.material === 'wood' || hn.hp <= 0) continue;
        const dx = hn.x - px;
        const dz = hn.z - pz;
        const wantCast = dx * dx + dz * dz <= shadowMaxSq;
        if (this.shadowCastState.get(hn.mesh) !== wantCast) {
          this.shadowCastState.set(hn.mesh, wantCast);
          const first = hn.mesh.children[0];
          if (first) first.castShadow = wantCast;
        }
      }
      for (const a of this.actors) {
        if (!a.isBot || !a.alive) continue;
        const dx = a.x - px;
        const dz = a.z - pz;
        const wantCast = dx * dx + dz * dz <= shadowMaxSq;
        if (this.shadowCastState.get(a.rig.group) !== wantCast) {
          this.shadowCastState.set(a.rig.group, wantCast);
          a.rig.group.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              obj.castShadow = wantCast;
            }
          });
        }
      }
    }

    // Sway nearby trees smoothly using cached active subset rebuilt time-based (~3 Hz) instead of per-frame-count
    const stormWind = this.weatherPreset === 'thunderstorm' || this.weatherPreset === 'overcast_rain' ? 2.1 : 1.0;
    this.windCheckAccum += dt;
    if (this.windCheckAccum >= 0.35 || this.nearWindTrees.length === 0) {
      this.windCheckAccum = 0;
      this.nearWindTrees.length = 0;
      for (const wt of this.windTrees) {
        const dx = wt.group.position.x - px;
        const dz = wt.group.position.z - pz;
        if (dx * dx + dz * dz <= 7225) {
          if (!wt.group.matrixAutoUpdate) wt.group.matrixAutoUpdate = true;
          this.nearWindTrees.push(wt);
        } else if (wt.group.matrixAutoUpdate) {
          wt.group.rotation.z = wt.baseRotZ;
          wt.group.rotation.x = wt.baseRotX;
          wt.group.updateMatrix();
          wt.group.matrixAutoUpdate = false;
        }
      }
    }
    for (let i = 0; i < this.nearWindTrees.length; i++) {
      const wt = this.nearWindTrees[i];
      const sway = Math.sin(this.elapsed * 1.35 + wt.phase) * 0.022 * wt.gustMult * stormWind;
      wt.group.rotation.z = wt.baseRotZ + sway;
      wt.group.rotation.x = wt.baseRotX + sway * 0.55;
    }

    // Moving 3D Volumetric Cloud Layer
    for (const cm of this.cloudMeshes) {
      cm.group.position.x += cm.speed * dt;
      if (cm.group.position.x > cm.range) cm.group.position.x = -cm.range;
    }

    // Animate Chests (all chests stay 100% visible; skip sub-pixel beacon spin beyond 90m)
    for (const ch of this.chests) {
      ch.mesh.visible = true;
      if (!ch.opened) {
        const dx = ch.x - px;
        const dz = ch.z - pz;
        if (dx * dx + dz * dz > 8100) continue;
        if (ch.beacon) ch.beacon.rotation.y += dt * 0.9;
        if (ch.auraRing) ch.auraRing.scale.setScalar(1 + Math.sin(this.elapsed * 3.2) * 0.08);
      } else if (ch.openAnim && ch.openAnim > 0) {
        ch.openAnim = Math.min(1, ch.openAnim + dt * 2.4);
        if (ch.lidPivot) {
          ch.lidPivot.rotation.x = -ch.openAnim * 1.95;
        }
        if (ch.holoWeapon) {
          ch.holoWeapon.rotation.y += dt * 3.5;
          ch.holoWeapon.position.y = 1.25 + ch.openAnim * 1.45;
          if (ch.openAnim >= 1) {
            ch.mesh.remove(ch.holoWeapon);
            ch.holoWeapon = undefined;
          }
        }
      }
    }
    this.pingMarker.rotation.y += dt * 1.5;

    // Gloo Wall cooldown, pop-up deployment animation, and Training refill
    if (this.glooCooldown > 0) {
      this.glooCooldown = Math.max(0, this.glooCooldown - dt);
    }
    if (this.modeDef.isTraining && this.glooWalls < this.maxGlooWalls) {
      this.glooTrainingRefillAccum += dt;
      if (this.glooTrainingRefillAccum >= 8) {
        this.glooTrainingRefillAccum = 0;
        this.glooWalls++;
      }
    }
    for (const b of this.builds) {
      if (b.isGlooWall && b.glooSpawnAnim !== undefined && b.glooSpawnAnim < 1) {
        b.glooSpawnAnim = Math.min(1, b.glooSpawnAnim + dt * 7.2);
        const eased = 1 - Math.pow(1 - b.glooSpawnAnim, 3);
        b.mesh.scale.set(0.88 + 0.12 * eased, 0.08 + 0.92 * eased, 1);
        b.mesh.updateMatrix();
      }
    }
  }

  private getCurrentZoneName(): LocalizedText {
    if (this.modeDef.isTraining) return { ar: 'ساحة التدريب', en: 'Training Arena' };
    const profile = getActiveMapProfile();
    if (!profile.hasMegaPois) return profile.name;
    let best = ISLAND_POIS[0];
    let bestD = Infinity;
    for (const poi of ISLAND_POIS) {
      const d = Math.hypot(this.player.x - poi.x, this.player.z - poi.z);
      if (d < bestD) {
        bestD = d;
        best = poi;
      }
    }
    return best.name;
  }

  private emitSquadVoiceEvent(
    kind: 'kill' | 'headshot' | 'died' | 'reboot_done',
    actorId: string,
    actorName: string,
    detail: string,
    minCooldownSec: number,
  ): void {
    if (!this.callbacks.onSquadVoiceEvent) return;
    if (this.elapsed - this.lastSquadVoiceEventAt < minCooldownSec) return;
    this.lastSquadVoiceEventAt = this.elapsed;
    this.callbacks.onSquadVoiceEvent({ kind, actorId, actorName, detail });
  }

  private emitHud() {
    const aliveCount = this.actors.filter((a) => a.alive).length;
    const focusActor =
      this.phase === 'spectating' && this.spectatingActor?.alive ? this.spectatingActor : this.player;
    const minimapEntities: MiniMapEntity[] = [];
    minimapEntities.push({ x: focusActor.x, z: focusActor.z, type: 'player' });
    for (const a of this.actors) {
      if (a.isPlayer || !a.alive || a.id === focusActor.id) continue;
      if (a.teamId === 0 && !this.isTournamentSpectate) minimapEntities.push({ x: a.x, z: a.z, type: 'teammate', label: a.name });
      else if (Math.hypot(a.x - focusActor.x, a.z - focusActor.z) < 95) {
        minimapEntities.push({ x: a.x, z: a.z, type: 'enemy' });
      }
    }
    for (const ch of this.chests) {
      if (!ch.opened && Math.hypot(ch.x - this.player.x, ch.z - this.player.z) < 64) {
        minimapEntities.push({ x: ch.x, z: ch.z, type: 'chest' });
      }
    }
    for (const ad of this.airdrops) {
      if (!ad.opened) {
        minimapEntities.push({ x: ad.x, z: ad.z, type: 'airdrop' });
      }
    }
    for (const rm of this.reviveMachines) {
      minimapEntities.push({ x: rm.x, z: rm.z, type: 'reboot', label: rm.name[this.save.settings.language] });
    }
    const tokenMapRangeSq = this.phase === 'spectating' ? 160 * 160 : 75 * 75;
    for (const tp of this.tokenPickups) {
      if (tp.collected) continue;
      const tdx = tp.x - focusActor.x;
      const tdz = tp.z - focusActor.z;
      if (tdx * tdx + tdz * tdz < tokenMapRangeSq) {
        minimapEntities.push({ x: tp.x, z: tp.z, type: 'token' });
      }
    }
    for (const v of this.vehicles) {
      minimapEntities.push({ x: v.x, z: v.z, type: 'vehicle' });
    }
    if (this.modeDef.isTraining) {
      minimapEntities.push({ x: this.codeTerminalPos.x, z: this.codeTerminalPos.z, type: 'terminal' });
    }
    if (this.pingPos) {
      minimapEntities.push({ x: this.pingPos.x, z: this.pingPos.z, type: 'ping' });
    }

    const inStorm =
      this.stormWall.visible &&
      Math.hypot(this.player.x - this.stormCenterX, this.player.z - this.stormCenterZ) > this.stormRadius;

    this.callbacks.onHudUpdate({
      phase: this.phase,
      modeId: this.modeDef.id,
      trainingSubMode: this.trainingSubMode,
      hp: Math.round(this.player.hp),
      maxHp: this.player.maxHp,
      shield: Math.round(this.player.shield),
      maxShield: this.player.maxShield,
      aliveCount,
      totalPlayers: this.actors.length,
      eliminations: this.eliminations,
      assists: this.assists,
      damageDealt: this.damageDealt,
      headshots: this.headshots,
      chestsOpened: this.chestsOpened,
      buildsPlaced: this.buildsPlaced,
      buildsDestroyed: this.buildsDestroyed,
      editsMade: this.editsMade,
      bonusXp: this.bonusXp,
      mats: { ...this.mats },
      glooWalls: this.glooWalls,
      maxGlooWalls: this.maxGlooWalls,
      glooCooldown: this.glooCooldown,
      inventory: this.inventory.map((i) => ({ ...i })),
      activeSlot: this.activeSlot,
      isReloading: this.isReloading,
      reloadProgress: this.isReloading ? 1 - this.reloadTimer / this.reloadDuration : 0,
      buildMode: this.buildMode,
      editMode: this.editMode,
      selectedBuildPiece: this.selectedBuildPiece,
      selectedBuildMaterial: this.selectedBuildMaterial,
      selectedEditVariant: this.selectedEditVariant,
      stormPhase: this.stormPhase,
      stormRadius: this.stormRadius,
      nextStormRadius: this.nextStormRadius,
      stormCenterX: this.stormCenterX,
      stormCenterZ: this.stormCenterZ,
      stormTimer: Math.max(0, Math.round(this.stormTimer)),
      inStorm,
      stormShrinking: this.stormShrinking,
      busProgress: this.busProgress,
      waitingTimer: Math.max(0, Math.ceil(this.waitingTimer)),
      waitingMaxTimer: this.waitingMaxTimer,
      waitingJoinedPlayers: this.waitingJoinedPlayers,
      altitude: Math.max(0, Math.round(this.player.y)),
      playerX: focusActor.x,
      playerY: focusActor.y,
      playerZ: focusActor.z,
      playerYaw: this.camYaw,
      zoneName: this.getCurrentZoneName(),
      interactPrompt: this.interactPrompt,
      revivePrompt: this.revivePrompt,
      tdmScoreBlue: this.tdmScoreBlue,
      tdmScoreRed: this.tdmScoreRed,
      tdmTargetScore: this.tdmTargetScore,
      matchTimer: Math.round(this.matchTimer),
      trainingTimer: Math.round(this.trainingTimer),
      trainingScore: this.trainingScore,
      trainingHits: this.trainingHits,
      trainingShots: this.trainingShots,
      trainingHeadshots: this.trainingHeadshots,
      spectatingName: this.spectatingActor?.name ?? null,
      spectatingHp: this.spectatingActor ? Math.round(this.spectatingActor.hp) : undefined,
      spectatingShield: this.spectatingActor ? Math.round(this.spectatingActor.shield) : undefined,
      spectatingWeapon: this.spectatingActor ? WEAPON_MAP[this.spectatingActor.weaponId]?.name.en : undefined,
      spectatingReviveStatus: (() => {
        if (this.phase !== 'spectating' || this.player.alive || this.resultSent || this.reviveMachines.length === 0) {
          return null;
        }
        const aliveRev =
          this.actors.find((a) => !a.isPlayer && a.teamId === 0 && a.alive && a.squadRole === 'revive') ??
          this.actors.find((a) => !a.isPlayer && a.teamId === 0 && a.alive);
        if (!aliveRev) return null;
        const revTokens = Math.round(aliveRev.ffTokens ?? 0);
        const hasTokens = revTokens >= REVIVE_TOKEN_COST;
        const nearM = this.getNearestReviveMachine(aliveRev.x, aliveRev.z, true);
        const machineDist = nearM
          ? Math.max(0, Math.round(Math.hypot(aliveRev.x - nearM.x, aliveRev.z - nearM.z)))
          : 0;
        const liveStage =
          this.reviverStatus && this.reviverStatus.actorId === aliveRev.id
            ? this.reviverStatus.stage
            : hasTokens
              ? machineDist <= 6
                ? 'reviving'
                : 'heading_to_machine'
              : 'collecting_tokens';
        const liveDist =
          this.reviverStatus && this.reviverStatus.actorId === aliveRev.id
            ? this.reviverStatus.targetDistM
            : machineDist;
        return {
          reviverName: aliveRev.name,
          distanceM: liveDist,
          progress: Math.min(1, this.simoRebootTimer / 1.6),
          tokens: revTokens,
          tokenCost: REVIVE_TOKEN_COST,
          stage: liveStage,
        };
      })(),
      ffTokens: Math.round(this.player.ffTokens ?? 0),
      reviveTokenCost: this.reviveMachines.length > 0 ? REVIVE_TOKEN_COST : 0,
      isTournamentMatch: this.isTournamentMatch,
      isTournamentSpectate: this.isTournamentSpectate,
      tournamentWinnerName: this.tournamentWinnerName,
      minimapEntities,
      killFeed: [...this.killFeed],
      hitNumbers: this.hitNumbers.map(({ id, screenX, screenY, damage, headshot, shield, label, xp }) => ({
        id,
        screenX,
        screenY,
        damage,
        headshot,
        shield,
        label,
        xp,
      })),
      crosshairX: this.cursorX,
      crosshairY: this.cursorY,
      aimingTarget: this.aimingTarget,
      teammates: this.actors
        .filter((a) => !a.isPlayer && a.teamId === 0)
        .map((a) => ({
          name: a.name,
          hp: Math.round((a.hp / Math.max(1, a.maxHp)) * 100),
          shield: Math.round(a.shield),
          alive: a.alive,
          downed: a.downed,
          tokens: Math.round(a.ffTokens ?? 0),
          ...(a.squadRole ? { role: a.squadRole } : {}),
        })),
      activeEmote: this.player.emote,
      pingPos: this.pingPos,
      stance: this.player.stance,
      inVehicle: Boolean(this.activeVehicle),
      vehicleName: this.activeVehicle?.name ?? null,
      vehicleSpeedKmh: this.activeVehicle ? Math.round(Math.abs(this.activeVehicle.speed) * 3.6) : 0,
      vehicleFuel: this.activeVehicle ? Math.round(this.activeVehicle.fuel) : 100,
      weatherPreset: this.weatherPreset,
      codeTerminalOpen: this.codeTerminalOpen,
      activeTrainingCodes: Array.from(this.activeTrainingCodes),
      codeFeedback: this.codeFeedback,
      espEntities: this.buildDevEspEntities(),
      aimbotLockedName: this.isDevAllowedInCurrentMode() && (this.devConfig.aimbotEnabled || this.devConfig.kiprMode) ? this.aimbotLockedName : null,
      flyEnabled: this.isDevAllowedInCurrentMode() && (this.devConfig.flyEnabled || this.devConfig.kiprMode),
      devAllowedInCurrentMode: this.isDevAllowedInCurrentMode(),
      aimbotFovPx: this.devConfig.aimbotFov,
      aimbotShowFov: this.isDevAllowedInCurrentMode() && this.devConfig.aimbotEnabled && this.devConfig.aimbotShowFov,
      sssEnabled: this.isSssAllowed() || this.isKiprActive(),
      kiprEnabled: this.isKiprActive(),
      isUnderwater: this.playerUnderwater,
      waterDepth: Math.max(0, Number((WATER_LEVEL - this.player.y).toFixed(1))),
      oxygen: Math.round(this.playerOxygen),
      mapName: getActiveMapProfile().name,
    });
  }

  private buildDevEspEntities(): EspBoxEntity[] {
    if (!this.isDevAllowedInCurrentMode()) return [];
    const out: EspBoxEntity[] = [];

    const espMaxDist = THREE.MathUtils.clamp(this.devConfig.espMaxRange || 180, 50, 450);

    if (this.devConfig.espEnabled) {
      for (const a of this.actors) {
        if (a.isPlayer || !a.alive) continue;
        const dist = Math.hypot(a.x - this.player.x, a.z - this.player.z);
        if (dist > espMaxDist) continue;
        const top = this.projectWorldToScreen(a.x, a.y + 1.92, a.z);
        const bot = this.projectWorldToScreen(a.x, a.y, a.z);
        if (!top.visible || !bot.visible) continue;
        const h = Math.max(26, Math.abs(bot.y - top.y));
        const w = Math.max(16, h * 0.56);
        const x = (top.x + bot.x) * 0.5 - w * 0.5;
        const y = Math.min(top.y, bot.y);

        let skeletonPoints: Array<{ x: number; y: number }> | undefined;
        if (this.devConfig.espSkeleton) {
          const rx = Math.cos(a.yaw) * 0.28;
          const rz = -Math.sin(a.yaw) * 0.28;
          const pts = [
            this.projectWorldToScreen(a.x, a.y + 1.72, a.z), // 0 head
            this.projectWorldToScreen(a.x, a.y + 1.38, a.z), // 1 neck/chest
            this.projectWorldToScreen(a.x, a.y + 0.92, a.z), // 2 pelvis
            this.projectWorldToScreen(a.x - rx * 1.4, a.y + 1.05, a.z - rz * 1.4), // 3 left hand
            this.projectWorldToScreen(a.x + rx * 1.4, a.y + 1.05, a.z + rz * 1.4), // 4 right hand
            this.projectWorldToScreen(a.x - rx * 0.65, a.y + 0.05, a.z - rz * 0.65), // 5 left foot
            this.projectWorldToScreen(a.x + rx * 0.65, a.y + 0.05, a.z + rz * 0.65), // 6 right foot
          ];
          if (pts.every((p) => p.visible)) {
            skeletonPoints = pts.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }));
          }
        }

        out.push({
          id: a.id,
          kind: 'bot',
          name: a.name,
          x: Math.round(x),
          y: Math.round(y),
          w: Math.round(w),
          h: Math.round(h),
          dist: Math.round(dist),
          hp: Math.round(a.hp),
          maxHp: a.maxHp,
          shield: Math.round(a.shield),
          isTeammate: a.teamId === 0,
          isTarget: this.aimbotLockedName === a.name,
          skeletonPoints,
        });
      }

      if (this.modeDef.isTraining) {
        for (const tt of this.trainingTargets) {
          if (!tt.alive) continue;
          const dist = Math.hypot(tt.mesh.position.x - this.player.x, tt.mesh.position.z - this.player.z);
          if (dist > espMaxDist) continue;
          const top = this.projectWorldToScreen(tt.mesh.position.x, tt.mesh.position.y + 2.9, tt.mesh.position.z);
          const bot = this.projectWorldToScreen(tt.mesh.position.x, tt.mesh.position.y + 0.8, tt.mesh.position.z);
          if (!top.visible || !bot.visible) continue;
          const h = Math.max(22, Math.abs(bot.y - top.y));
          const w = Math.max(14, h * 0.62);
          out.push({
            id: tt.id,
            kind: 'target',
            name: 'Target Bot',
            x: Math.round((top.x + bot.x) * 0.5 - w * 0.5),
            y: Math.round(Math.min(top.y, bot.y)),
            w: Math.round(w),
            h: Math.round(h),
            dist: Math.round(dist),
            hp: 100,
            maxHp: 100,
            shield: 0,
            isTeammate: false,
            isTarget: this.aimbotLockedName === 'Training Target',
          });
        }
      }
    }

    if (this.devConfig.lootEsp) {
      const lootMaxDist = Math.min(espMaxDist, 180);
      for (const ch of this.chests) {
        if (ch.opened) continue;
        const dist = Math.hypot(ch.x - this.player.x, ch.z - this.player.z);
        if (dist > lootMaxDist) continue;
        const p = this.projectWorldToScreen(ch.x, ch.y + 0.9, ch.z);
        if (!p.visible) continue;
        out.push({
          id: ch.id,
          kind: 'loot',
          name: ch.isMythic ? 'Mythic Chest' : 'Supply Chest',
          itemInfo: ch.isMythic ? 'Mythic Weapon + 250 Mats + Shield' : 'Rare/Epic Weapon + Mats + Meds',
          x: Math.round(p.x - 12),
          y: Math.round(p.y - 12),
          w: 24,
          h: 24,
          dist: Math.round(dist),
          hp: 100,
          maxHp: 100,
          shield: 0,
          isTeammate: false,
        });
      }
      for (const ad of this.airdrops) {
        if (ad.opened) continue;
        const dist = Math.hypot(ad.x - this.player.x, ad.z - this.player.z);
        const p = this.projectWorldToScreen(ad.x, ad.y + 1.2, ad.z);
        if (!p.visible) continue;
        out.push({
          id: ad.id,
          kind: 'loot',
          name: 'Supply Drop',
          itemInfo: 'Legendary/Mythic Drop + Full Shield',
          x: Math.round(p.x - 14),
          y: Math.round(p.y - 14),
          w: 28,
          h: 28,
          dist: Math.round(dist),
          hp: 100,
          maxHp: 100,
          shield: 0,
          isTeammate: false,
        });
      }
    }

    return out;
  }

  public dispose() {
    this.disposed = true;
    this.unsubSquadMatch?.();
    this.unsubSquadMatch = null;
    if (squadClient.getState().room) {
      squadClient.sendMatchEnd();
    }
    yosAudio.stopMusic();
    cancelScheduledFrame(this.frameHandle);
    window.removeEventListener('resize', this.onResizeB);
    window.removeEventListener('keydown', this.onKeyDownB);
    window.removeEventListener('keyup', this.onKeyUpB);
    this.renderer.domElement.removeEventListener('mousemove', this.onMouseMoveB);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDownB);
    window.removeEventListener('mouseup', this.onMouseUpB);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenuB);
    window.removeEventListener('blur', this.onBlurB);
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    yosAudio.setUnderwaterAmbience(false);
    this.waterSystem?.dispose();
    this.waterSystem = null;
    for (const tr of this.tracers) {
      this.scene.remove(tr.line);
      tr.line.geometry.dispose();
    }
    this.tracers = [];
    for (const p of this.particles) this.scene.remove(p.mesh);
    this.particles = [];
    for (const s of this.shellParticles) this.scene.remove(s.mesh);
    this.shellParticles = [];
    this.particleGeo.dispose();
    this.shellGeo.dispose();
    this.shellMat.dispose();
    for (const m of this.particleMatCache.values()) m.dispose();
    this.particleMatCache.clear();
    for (const m of this.tracerMatCache.values()) m.dispose();
    this.tracerMatCache.clear();
    if (this.championBeamMesh) {
      this.scene.remove(this.championBeamMesh);
      this.championBeamMesh.geometry.dispose();
      (this.championBeamMesh.material as THREE.Material).dispose();
      this.championBeamMesh = null;
    }
    if (this.championRingMesh) {
      this.scene.remove(this.championRingMesh);
      this.championRingMesh.geometry.dispose();
      (this.championRingMesh.material as THREE.Material).dispose();
      this.championRingMesh = null;
    }
    this.vendingScreenTex?.dispose();
    this.vendingScreenTex = null;
    if (this.tokenSharedMats) {
      this.tokenSharedMats.coinMat.dispose();
      this.tokenSharedMats.rimMat.dispose();
      this.tokenSharedMats.ringMat.dispose();
      this.tokenSharedMats.coinGeo.dispose();
      this.tokenSharedMats.rimGeo.dispose();
      this.tokenSharedMats.ringGeo.dispose();
      this.tokenSharedMats = null;
    }
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
