export type Language = 'ar' | 'en';

export type ScreenId =
  | 'lobby'
  | 'battlepass'
  | 'magic_cube'
  | 'locker'
  | 'quests'
  | 'ranked'
  | 'squad'
  | 'events'
  | 'news'
  | 'profile'
  | 'guild'
  | 'tournaments'
  | 'settings'
  | 'prime'
  | 'gifts'
  | 'partners'
  | 'redeem'
  | 'yoskiro'
  | 'itachi'
  | 'naruto'
  | 'hiphop'
  | 'cosmic_bunny'
  | 'crimson_eclipse'
  | 'vault50'
  | 'luck_royale'
  | 'lab'
  | 'admin'
  | 'playing';

export type GameModeId =
  | 'solo'
  | 'duo'
  | 'trio'
  | 'squad'
  | 'clash_squad'
  | 'classic'
  | 'zero_build'
  | 'tdm'
  | 'box_fights'
  | 'zone_wars'
  | 'duel_2v2'
  | 'sniper_arena'
  | 'creative'
  | 'ranked'
  | 'ltm'
  | 'time_heist'
  | 'chrono_tactical'
  | 'cyber_wars'
  | 'gun_game'
  | 'one_shot'
  | 'headshot_only'
  | 'sniper_battle'
  | 'blitz_royale'
  | 'training';

export type PlayerClassId =
  | 'assault'
  | 'defender'
  | 'medic'
  | 'scout'
  | 'engineer'
  | 'misha_ff'
  | 'maxim_ff'
  | 'layla_dash'
  | 'nora_pulse'
  | 'sara_scan'
  | 'karim_shield'
  | 'omar_rage'
  | 'zaid_tech';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic' | 'exclusive';

export type FacialExpression = 'neutral' | 'happy' | 'angry' | 'surprised' | 'focused' | 'sad';

export type HairStyleId = 'default' | 'short' | 'ponytail' | 'mohawk' | 'long' | 'hood';
export type MaskStyleId = 'default' | 'none' | 'tactical' | 'cyber' | 'ghost';
export type GearStyleId = 'default' | 'armored' | 'stealth';

export interface CharacterCustomization {
  hairStyle?: HairStyleId;
  hairColor?: string;
  maskStyle?: MaskStyleId;
  gloveStyle?: GearStyleId;
  bootStyle?: GearStyleId;
  accentOverride?: string;
  expression?: FacialExpression;
  mixHeadSkinId?: string;
  mixTopSkinId?: string;
  mixPantsSkinId?: string;
  mixShoesSkinId?: string;
  skinStyleVariant?:
    | 'dark_legend'
    | 'purple_god'
    | 'shadow_mythic'
    | 'void_emperor'
    | 'celestial_overlord'
    | 'chaos_destroyer'
    | 'infernus_fire'
    | 'frozen_dragon'
    | 'golden_emperor'
    | 'time_emperor'
    | 'frozen_time'
    | 'void_clock'
    | 'eternal_sovereign'
    | 'reaper_eclipse'
    | 'reaper_chrono'
    | 'reaper_abyss'
    | 'cmd_vanguard'
    | 'cmd_cyber'
    | 'cmd_nova'
    | 'emp_solar'
    | 'emp_obsidian'
    | 'emp_astral'
    | 'clock_astral'
    | 'clock_bronze'
    | 'clock_rift'
    | 'frost_glacial'
    | 'frost_aurora'
    | 'frost_zero'
    | 'nullx_overlord'
    | 'nullx_phantom'
    | 'nullx_godmode'
    | 'bloodbyte_war'
    | 'bloodbyte_phantom'
    | 'bloodbyte_apocalypse'
    | 'phantom_elite'
    | 'phantom_shadow'
    | 'phantom_royal'
    | 'banzero_original'
    | 'banzero_godmode'
    | 'banzero_shadow'
    | 'yoskiro_forbidden'
    | 'yoskiro_zero'
    | 'yoskiro_dark'
    | 'yoskiro_emperor'
    | 'hiphop_god'
    | 'hiphop_ice'
    | 'hiphop_fire'
    | 'hiphop_toxic'
    | 'hiphop_chrome'
    | 'itachi_black'
    | 'itachi_white'
    | 'naruto_normal'
    | 'naruto_sage'
    | 'naruto_kurama'
    | 'naruto_baryon'
    | 'white444_crimson'
    | 'white444_violet'
    | 'white444_toxic'
    | 'white444_frost'
    | 'motawwer_blue'
    | 'motawwer_crimson';
  hiphopShades?: boolean;
}

export type WeaponCategory =
  | 'ar'
  | 'smg'
  | 'shotgun'
  | 'sniper'
  | 'pistol'
  | 'crossbow'
  | 'explosive'
  | 'melee'
  | 'heal'
  | 'shield'
  | 'mobility';

export type BuildPieceType = 'wall' | 'floor' | 'ramp' | 'roof';
export type BuildMaterial = 'wood' | 'stone' | 'metal';
export type BuildEditMode = 'solid' | 'window' | 'door' | 'half' | 'arch';

export type CosmeticSlot = 'skin' | 'pants' | 'pickaxe' | 'glider' | 'backbling' | 'emote' | 'wrap';

export type RankTierId =
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'platinum'
  | 'diamond'
  | 'elite'
  | 'champion'
  | 'legend'
  | 'grandmaster';

export type QuestCategory = 'daily' | 'weekly' | 'seasonal' | 'event' | 'training' | 'squad';

export type TrainingSubMode = 'aim' | 'range' | 'sniper' | 'build_edit' | 'duel_1v1';

export interface LocalizedText {
  ar: string;
  en: string;
}

export interface GameModeDef {
  id: GameModeId;
  name: LocalizedText;
  description: LocalizedText;
  teamSize: number;
  maxPlayers: number;
  buildEnabled: boolean;
  isRanked?: boolean;
  isTraining?: boolean;
  isCreative?: boolean;
  isTDM?: boolean;
  isLTM?: boolean;
  isArena?: boolean;
  isClashSquad?: boolean;
  instantCombat?: boolean;
  ltmTag?: LocalizedText;
  accent: string;
}

export interface ClashSquadShopItem {
  id: string;
  category: 'weapon' | 'armor' | 'utility';
  weaponId?: string;
  shieldAmount?: number;
  matsAmount?: number;
  name: LocalizedText;
  subtitle: LocalizedText;
  price: number;
  rarity: Rarity;
}

export interface ClashSquadHudState {
  round: number;
  maxRounds: number;
  winsNeeded: number;
  blueScore: number;
  redScore: number;
  csPhase: 'buy' | 'combat' | 'round_end';
  phaseTimer: number;
  cash: number;
  blueAlive: number;
  blueTotal: number;
  redAlive: number;
  redTotal: number;
  lastRoundWinner: 'blue' | 'red' | null;
  purchasedIds: string[];
  primaryWeaponId: string;
}

export interface PlayerClassDef {
  id: PlayerClassId;
  name: LocalizedText;
  role: LocalizedText;
  passive: LocalizedText;
  bonusHp: number;
  bonusShield: number;
  speedMult: number;
  buildDiscount: number;
  healBoost: number;
  color: string;
  gender?: 'male' | 'female';
  isActiveCharacter?: boolean;
  activeSkillName?: LocalizedText;
  activeSkillDesc?: LocalizedText;
  cooldownSec?: number;
}

export type MythicAbilityType =
  | 'chain_lightning'
  | 'freeze_slow'
  | 'solar_burn'
  | 'lifesteal'
  | 'vortex_pull'
  | 'blink_strike'
  | 'shield_breaker'
  | 'pierce_builds'
  | 'time_slow';

export interface WeaponDef {
  id: string;
  name: LocalizedText;
  category: WeaponCategory;
  rarity: Rarity;
  damage: number;
  headshotMult: number;
  fireRate: number; // shots per second
  reloadTime: number; // seconds
  magSize: number;
  range: number;
  spread: number;
  recoil: number;
  color: string;
  healAmount?: number;
  shieldAmount?: number;
  blastRadius?: number;
  isAuto?: boolean;
  specialAbility?: MythicAbilityType;
  abilityName?: LocalizedText;
  abilityDesc?: LocalizedText;
}

export interface InventoryItem {
  weaponId: string;
  ammoInMag: number;
  reserveAmmo: number;
}

export interface CosmeticItem {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  slot: CosmeticSlot;
  rarity: Rarity;
  price: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  skinStyle?: 'cyber' | 'nova' | 'ranger' | 'titan' | 'phantom' | 'solar' | 'aqua' | 'royal';
  featured?: boolean;
  dailyOffer?: boolean;
  limitedTime?: boolean;
  unreleased?: boolean;
  source?: 'shop' | 'battlepass' | 'default' | 'code_only';
}

export interface LoadoutPreset {
  id: string;
  name: string;
  skinId: string;
  pantsId?: string;
  pickaxeId: string;
  gliderId: string;
  backblingId: string;
  emoteId: string;
  wrapId: string;
  classId: PlayerClassId;
  custom?: CharacterCustomization;
}

export interface BattlePassReward {
  tier: number;
  xpRequired: number;
  freeReward: {
    type: 'coins' | 'xp_boost' | 'cosmetic' | 'spray' | 'banner';
    label: LocalizedText;
    amount?: number;
    cosmeticId?: string;
  };
  premiumReward: {
    type: 'coins' | 'cosmetic' | 'emote' | 'victory_fx' | 'loading';
    label: LocalizedText;
    amount?: number;
    cosmeticId?: string;
  };
}

export interface QuestItem {
  id: string;
  category: QuestCategory;
  title: LocalizedText;
  description: LocalizedText;
  target: number;
  progress: number;
  xpReward: number;
  coinReward: number;
  claimed: boolean;
  metric:
    | 'matches'
    | 'eliminations'
    | 'headshots'
    | 'builds'
    | 'chests'
    | 'damage'
    | 'wins'
    | 'training_hits'
    | 'survival_sec'
    | 'revives'
    | 'edits'
    | 'portals_used'
    | 'time_shards'
    | 'towers_activated'
    | 'guardian_elims';
}

export type TimeAbilityId =
  | 'time_dash'
  | 'chrono_shield'
  | 'time_scanner'
  | 'temporal_grenade'
  | 'time_jump'
  | 'portal_device';

export type CreativePresetId =
  | 'free_build'
  | 'future_city'
  | 'past_temple'
  | 'time_arena'
  | 'portal_challenge'
  | 'future_race'
  | 'training_world';

export interface Season3Config {
  enabled: boolean;
  seasonNumber: number;
  title: LocalizedText;
  subtitle: LocalizedText;
  startDate: string;
  endDate: string;
  activeEventStage: 1 | 2 | 3 | 4 | 5;
  portalsEnabled: boolean;
  timeAbilitiesEnabled: boolean;
  rankedCooldownMult: number;
  mapVersionTag: string;
  weatherOverride: string | null;
}

export interface TimeAbilityHudSlot {
  id: TimeAbilityId;
  keyLabel: string;
  name: LocalizedText;
  cooldownLeft: number;
  cooldownMax: number;
  activeLeft: number;
  color: string;
}

export interface TimeEventStageInfo {
  stage: 1 | 2 | 3 | 4 | 5;
  codeName: string;
  title: LocalizedText;
  description: LocalizedText;
  clockHandAngle: number;
  accent: string;
  weather: string;
}

export interface FriendEntry {
  id: string;
  name: string;
  level: number;
  rank: RankTierId;
  status: 'online' | 'in_match' | 'lobby' | 'offline';
  skinId: string;
  isRequest?: boolean;
  isBlocked?: boolean;
}

export interface NewsEntry {
  id: string;
  title: LocalizedText;
  summary: LocalizedText;
  date: string;
  tag: LocalizedText;
  accent: string;
}

export interface EventEntry {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  endsIn: LocalizedText;
  rewardXp: number;
  rewardCoins: number;
  modeId: GameModeId;
  active: boolean;
  accent: string;
}

export interface RankTierDef {
  id: RankTierId;
  name: LocalizedText;
  minPoints: number;
  color: string;
}

export interface RewardLogEntry {
  id: string;
  text: LocalizedText;
  xp: number;
  coins: number;
  at: string;
}

export interface AdminReportEntry {
  id: string;
  targetName: string;
  reporterName: string;
  reason: string;
  status: 'open' | 'reviewed' | 'resolved';
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  detail: string;
  at: string;
}

export interface GameSettings {
  language: Language;
  graphicsQuality: 'low' | 'medium' | 'high' | 'ultra' | 'auto';
  resolutionScale: number; // 0.65 - 2.0 (up to 8K SSAA)
  lobby8kMode?: boolean;
  targetFps: 0 | 30 | 60 | 120 | 144 | 240 | 400;
  fullscreen: boolean;
  cameraSensitivity: number; // 0.3 - 2.5
  aimSensitivity: number; // 0.3 - 2.5
  buildSensitivity: number; // 0.3 - 2.5
  masterVolume: number; // 0 - 1
  sfxVolume: number; // 0 - 1
  musicVolume: number; // 0 - 1
  muted: boolean;
  leftHandedHud: boolean;
  colorblindMode: 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia';
  highContrastCrosshair: boolean;
  aimAssist?: boolean; // Free Fire-style subtle sticky aim assist when firing (default true)
  privacyMode: 'public' | 'friends' | 'private';
  usePointerLock: boolean; // ALWAYS defaults to false so mouse cursor NEVER disappears!
  showControlsHint: boolean;
  yoskiroIntroEnabled?: boolean;
  keybinds: {
    forward: string;
    back: string;
    left: string;
    right: string;
    jump: string;
    sprint: string;
    buildToggle: string;
    editToggle: string;
    reload: string;
    interact: string;
  };
}

export interface GuildState {
  id: string;
  name: string;
  tag: string;
  division: string;
  region: string;
  level: number;
  xp: number;
  xpTarget: number;
  notice: string;
  memberCount: number;
  maxMembers: number;
  weeklyActivityPoints: number;
  claimedRewards: number[];
  lastGiftClaimAt?: string;
  warReady: boolean;
}

export interface PlayerSave {
  id: string;
  displayName: string;
  isGuest: boolean;
  cloudLinkedEmail?: string;
  level: number;
  xp: number;
  totalXp: number;
  yosCoins: number;
  rankPoints: number;
  grandmasterStars?: number;
  grandmasterStarsSeeded?: boolean;
  profileLikes?: number;
  profileBio?: string;
  showcaseWeaponIds?: string[];
  guild?: GuildState;
  hasPremiumPass: boolean;
  claimedFreeTiers: number[];
  claimedPremiumTiers: number[];
  // Season 3: Time Collapse preserved progression (stored alongside Season 2)
  hasSeason3PremiumPass: boolean;
  claimedSeason3FreeTiers: number[];
  claimedSeason3PremiumTiers: number[];
  season3EventStage: 1 | 2 | 3 | 4 | 5;
  discoveredPortals: string[];
  timeShardsCollected: number;
  rankedSeason3Claimed: string[];
  season3IntroSeen: boolean;
  creativePresetId: CreativePresetId;
  ownedCosmetics: string[];
  equipped: {
    skinId: string;
    pantsId?: string;
    pickaxeId: string;
    gliderId: string;
    backblingId: string;
    emoteId: string;
    wrapId: string;
    classId: PlayerClassId;
    custom?: CharacterCustomization;
  };
  presets: LoadoutPreset[];
  selectedMode: GameModeId;
  trainingSubMode: TrainingSubMode;
  quests: QuestItem[];
  friends: FriendEntry[];
  partyMembers: Array<{ id: string; name: string; skinId: string; isLeader: boolean; isBot: boolean; ready: boolean }>;
  ownerSquadCustomized?: boolean;
  privateRoomCode: string | null;
  chatMessages: Array<{ id: string; sender: string; text: string; at: string; system?: boolean; memberId?: string }>;
  stats: {
    matchesPlayed: number;
    wins: number;
    eliminations: number;
    headshots: number;
    damageDealt: number;
    chestsOpened: number;
    buildsPlaced: number;
    editsMade: number;
    revives: number;
    trainingBestScore: number;
    trainingBestAccuracy: number;
    survivalSeconds: number;
    shotsFired: number;
    shotsHit: number;
  };
  notifications: Array<{ id: string; text: LocalizedText; read: boolean; at: string }>;
  rewardLog: RewardLogEntry[];
  newsOverrides: NewsEntry[];
  eventOverrides: EventEntry[];
  reports: AdminReportEntry[];
  auditLogs: AuditLogEntry[];
  creativeStructures: Array<{
    type: BuildPieceType;
    material: BuildMaterial;
    edit: BuildEditMode;
    x: number;
    y: number;
    z: number;
    rotY: number;
  }>;
  settings: GameSettings;
  antiCheatFlags: number;
  lastSavedAt: string;
}

export type MatchPhase =
  | 'waiting'
  | 'bus'
  | 'gliding'
  | 'active'
  | 'spectating'
  | 'victory'
  | 'defeated'
  | 'paused';

export type TrainingCodeEffectId = 'colored_100xp' | 'mythic_arsenal' | 'low_grav_ammo';

export interface MiniMapEntity {
  x: number;
  z: number;
  type: 'player' | 'teammate' | 'enemy' | 'chest' | 'ping' | 'vehicle' | 'terminal' | 'airdrop' | 'reboot' | 'token' | 'portal' | 'shard' | 'tower';
  label?: string;
}

export interface KillFeedItem {
  id: string;
  killer: string;
  victim: string;
  weapon: string;
  headshot?: boolean;
  at: number;
}

export interface HudHitNumber {
  id: number;
  screenX: number;
  screenY: number;
  damage: number;
  headshot: boolean;
  shield: boolean;
  label?: string;
  xp?: boolean;
}

export interface HudSnapshot {
  phase: MatchPhase;
  modeId: GameModeId;
  trainingSubMode: TrainingSubMode;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  aliveCount: number;
  totalPlayers: number;
  eliminations: number;
  assists: number;
  damageDealt: number;
  headshots: number;
  chestsOpened: number;
  buildsPlaced: number;
  buildsDestroyed: number;
  editsMade: number;
  bonusXp: number;
  mats: {
    wood: number;
    stone: number;
    metal: number;
  };
  glooWalls?: number;
  maxGlooWalls?: number;
  glooCooldown?: number;
  inventory: InventoryItem[];
  activeSlot: number;
  isReloading: boolean;
  reloadProgress: number;
  buildMode: boolean;
  editMode: boolean;
  selectedBuildPiece: BuildPieceType;
  selectedBuildMaterial: BuildMaterial;
  selectedEditVariant: BuildEditMode;
  stormPhase: number;
  stormRadius: number;
  nextStormRadius: number;
  stormCenterX: number;
  stormCenterZ: number;
  stormTimer: number;
  inStorm: boolean;
  stormShrinking: boolean;
  busProgress: number;
  waitingTimer: number;
  waitingMaxTimer: number;
  waitingJoinedPlayers: number;
  altitude: number;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  zoneName: LocalizedText;
  interactPrompt: LocalizedText | null;
  revivePrompt: { name: string; progress: number } | null;
  tdmScoreBlue: number;
  tdmScoreRed: number;
  tdmTargetScore: number;
  matchTimer: number;
  trainingTimer: number;
  trainingScore: number;
  trainingHits: number;
  trainingShots: number;
  trainingHeadshots: number;
  spectatingName: string | null;
  spectatingHp?: number;
  spectatingShield?: number;
  spectatingWeapon?: string;
  spectatingReviveStatus?: {
    reviverName: string;
    distanceM: number;
    progress: number;
    tokens: number;
    tokenCost: number;
    stage: 'collecting_tokens' | 'heading_to_machine' | 'reviving';
  } | null;
  ffTokens?: number;
  reviveTokenCost?: number;
  isTournamentMatch?: boolean;
  isTournamentSpectate?: boolean;
  tournamentWinnerName?: string | null;
  minimapEntities: MiniMapEntity[];
  killFeed: KillFeedItem[];
  hitNumbers: HudHitNumber[];
  crosshairX: number; // screen pixels for free-cursor aiming
  crosshairY: number;
  aimingTarget: boolean;
  teammates: Array<{ name: string; hp: number; shield: number; alive: boolean; downed: boolean; role?: 'revive' | 'assault'; tokens?: number }>;
  activeEmote: string | null;
  pingPos: { x: number; z: number } | null;
  stance: 'stand' | 'crouch' | 'prone' | 'slide' | 'swim' | 'mantle';
  inVehicle: boolean;
  vehicleName: LocalizedText | null;
  vehicleSpeedKmh: number;
  vehicleFuel: number;
  weatherPreset:
    | 'golden'
    | 'overcast_rain'
    | 'dusk'
    | 'night'
    | 'sandstorm'
    | 'thunderstorm'
    | 'snow'
    | 'reality_collapse'
    | 'time_storm'
    | 'crystal_rain'
    | 'temporal_night';
  codeTerminalOpen: boolean;
  activeTrainingCodes: TrainingCodeEffectId[];
  codeFeedback: { ok: boolean; text: LocalizedText } | null;
  espEntities: EspBoxEntity[];
  aimbotLockedName: string | null;
  flyEnabled: boolean;
  devAllowedInCurrentMode: boolean;
  aimbotFovPx: number;
  aimbotShowFov: boolean;
  sssEnabled?: boolean;
  kiprEnabled?: boolean;
  isUnderwater?: boolean;
  waterDepth?: number;
  oxygen?: number;
  mapName?: LocalizedText;
  timeAbilities?: TimeAbilityHudSlot[];
  seasonEventStage?: 1 | 2 | 3 | 4 | 5;
  seasonEventBanner?: LocalizedText | null;
  timeShardsMatch?: number;
  portalsUsedMatch?: number;
  scannerActive?: boolean;
  chronoShieldActive?: boolean;
  creativePresetId?: CreativePresetId;
  clashSquad?: ClashSquadHudState;
}

export interface DevPanelConfig {
  espEnabled: boolean;
  espBoxes: boolean;
  espBoxStyle: 'full' | 'corners';
  espNames: boolean;
  espDistance: boolean;
  espHealth: boolean;
  espShield: boolean;
  espSkeleton: boolean;
  espTracers: boolean;
  espMaxRange: number;
  lootEsp: boolean;
  itemInfo: boolean;
  botColor: string;
  targetColor: string;
  lootColor: string;
  aimbotEnabled: boolean;
  aimbotFov: number;
  aimbotShowFov: boolean;
  aimbotSmooth: number;
  aimbotBone: 'head' | 'chest';
  aimbotAutoFire: boolean;
  sssMode: boolean;
  kiprMode: boolean;
  rapidFire: boolean;
  fireRateMult: number;
  damageMult: number;
  noRecoil: boolean;
  wallbang: boolean;
  flyEnabled: boolean;
  noClip: boolean;
  speedMult: number;
  highJumpMult: number;
  godMode: boolean;
  infiniteAmmo: boolean;
  infMats: boolean;
  instantShieldRegen: boolean;
  autoEnterMatch: boolean;
  autoPlayEnabled: boolean;
}

export interface AssistModFlags {
  esp: boolean;
  aimbot: boolean;
  fly: boolean;
}

export interface EspBoxEntity {
  id: string;
  kind: 'bot' | 'loot' | 'target';
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  dist: number;
  hp: number;
  maxHp: number;
  shield: number;
  isTeammate: boolean;
  isTarget?: boolean;
  itemInfo?: string;
  skeletonPoints?: Array<{ x: number; y: number }>; // [head, neck, pelvis, lHand, rHand, lFoot, rFoot]
}

export interface MatchResultSummary {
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
  xpEarned: number;
  coinsEarned: number;
  rankDelta: number;
  grandmasterStarEarned?: number;
  totalGrandmasterStars?: number;
  leveledUp: boolean;
  newLevel: number;
  buildsDestroyed?: number;
  isTraining?: boolean;
  trainingScore?: number;
  trainingAccuracy?: number;
}
