import {
  COSMETIC_MAP,
  COSMETICS,
  GRANDMASTER_MIN_POINTS,
  INITIAL_EVENTS,
  INITIAL_FRIENDS,
  INITIAL_NEWS,
  INITIAL_QUESTS,
  PROFANITY_FILTER,
  xpForLevel,
} from './data';
import { VAULT_50_SKINS } from './vault50Catalog';
import {
  AdminReportEntry,
  GameModeId,
  GameSettings,
  MatchResultSummary,
  PlayerClassId,
  PlayerSave,
  QuestItem,
} from './types';

export const OWNER_ACCOUNT_EMAIL = 'fjjrkeyrur@gmail.com';

export const OWNER_ELITE_PARTY: Array<{
  id: string;
  name: string;
  skinId: string;
  role: 'revive' | 'assault';
}> = [
  { id: 'owner_sq_simo', name: 'سيمو', skinId: 'skin_cyber_angel', role: 'revive' },
  { id: 'owner_sq_abu_refai', name: 'ابو رفاعي', skinId: 'skin_abu_refai', role: 'assault' },
  { id: 'owner_sq_white444', name: 'وايت444', skinId: 'skin_white444', role: 'assault' },
  { id: 'owner_sq_m10', name: 'M10', skinId: 'skin_m10_imperial', role: 'assault' },
];

const CORE_FRIEND_IDS = ['f_white444', 'f_simo', 'f_abu_refai', 'f_m10'] as const;
const REMOVED_PLACEHOLDER_FRIEND_IDS = new Set(['f_1', 'f_2', 'f_3', 'f_4', 'f_5']);
const REMOVED_PLACEHOLDER_FRIEND_NAMES = new Set([
  'sayed_storm',
  'layla_nova',
  'omar_sniper',
  'kareem_build',
  'noor_apex',
]);

export function mergeCoreFriends(existing: PlayerSave['friends']): PlayerSave['friends'] {
  const cleaned = existing.filter(
    (f) =>
      !REMOVED_PLACEHOLDER_FRIEND_IDS.has(f.id) &&
      !REMOVED_PLACEHOLDER_FRIEND_NAMES.has(f.name.trim().toLowerCase()),
  );
  const removedAny = cleaned.length !== existing.length;
  const coreDefaults = INITIAL_FRIENDS.filter((f) =>
    (CORE_FRIEND_IDS as readonly string[]).includes(f.id),
  );
  const existingIds = new Set(cleaned.map((f) => f.id));
  const existingNames = new Set(cleaned.map((f) => f.name.trim().toLowerCase()));
  const missing = coreDefaults.filter(
    (f) => !existingIds.has(f.id) && !existingNames.has(f.name.trim().toLowerCase()),
  );
  if (missing.length === 0 && !removedAny) return existing;
  return [...missing.map((f) => ({ ...f })), ...cleaned];
}
const CODE_SKINS_PURGE_KEY = 'yosbros_code_skins_purged_v1';
const OWNER_M10_SQUAD_JOIN_KEY = 'yosbros_owner_m10_squad_v1';

export const REDEEM_CODE_SKIN_IDS = new Set<string>([
  // 10 Mythic Skin Codes + accessories
  'skin_skeleton_god',
  'pick_skeleton_reaper',
  'glider_dark_wings',
  'back_skeleton_skull',
  'emote_bone_transform',
  'skin_omega_void',
  'back_void_core',
  'pick_dimension_breaker',
  'glider_cosmic_wings',
  'emote_universe_collapse',
  'wrap_void_matrix',
  'skin_infernus_dragon',
  'back_infernus_wings',
  'pick_dragon_fang',
  'glider_infernus_wyvern',
  'emote_dragon_roar',
  'emote_flame_transform',
  'wrap_dragon_magma',
  'skin_chronovex',
  'back_time_core',
  'pick_chrono_destroyer',
  'glider_eternal_gate',
  'emote_stop_universe',
  'emote_time_rewind',
  'wrap_time_matrix',
  'skin_null_x',
  'back_cyber_core',
  'pick_system_breaker',
  'glider_digital_wings',
  'emote_take_control',
  'wrap_black_matrix',
  'skin_bloodbyte_x',
  'back_war_core',
  'pick_blood_reaper',
  'glider_apocalyptic_wings',
  'emote_total_domination',
  'wrap_bloodbyte_matrix',
  'skin_phantom_elite',
  'back_phantom_core',
  'pick_silent_edge',
  'glider_night_veil',
  'emote_ghost_protocol',
  'wrap_shadow_matrix',
  'skin_phantom_hood',
  'back_hacker_pack',
  'pick_cyber_violet_blade',
  'glider_shadow_violet',
  'emote_cyber_arm_holo',
  'wrap_matte_violet',
  'skin_ban_zero',
  'back_ban_core',
  'pick_ban_hammer',
  'glider_digital_reaper',
  'emote_unbanned',
  'wrap_zero_matrix',
  'skin_frost_reaper',
  'skin_solar_titan',
  // YOSKIRO Code Bundle
  'skin_yoskiro',
  'skin_yoskiro_queen',
  // YOS HIP HOP LEGEND Code Bundle
  'skin_hiphop_legend',
  'back_yos_street_pack',
  'pick_yos_beatshot',
  'glider_hiphop_board',
  'emote_yos_legend_dance',
  'emote_the_king_pose',
  'wrap_yos_street_style',
  // All 50 Vault Unreleased Code Skins
  ...VAULT_50_SKINS.map((s) => s.id),
]);

export function stripUnredeemedCodeSkins(save: PlayerSave): { nextSave: PlayerSave; removedCount: number } {
  const filtered = save.ownedCosmetics.filter((id) => !REDEEM_CODE_SKIN_IDS.has(id));
  const removedCount = save.ownedCosmetics.length - filtered.length;
  const ensured = filtered.length > 0 ? filtered : ['skin_nova_vibe', 'pick_photon', 'glider_comet', 'back_wings_mini', 'emote_victory_wave', 'wrap_neon_violet'];
  const nextEq = { ...save.equipped };
  let eqChanged = false;
  if (REDEEM_CODE_SKIN_IDS.has(nextEq.skinId)) { nextEq.skinId = 'skin_nova_vibe'; eqChanged = true; }
  if (REDEEM_CODE_SKIN_IDS.has(nextEq.pickaxeId)) { nextEq.pickaxeId = 'pick_photon'; eqChanged = true; }
  if (REDEEM_CODE_SKIN_IDS.has(nextEq.gliderId)) { nextEq.gliderId = 'glider_comet'; eqChanged = true; }
  if (REDEEM_CODE_SKIN_IDS.has(nextEq.backblingId)) { nextEq.backblingId = 'back_wings_mini'; eqChanged = true; }
  if (REDEEM_CODE_SKIN_IDS.has(nextEq.emoteId)) { nextEq.emoteId = 'emote_victory_wave'; eqChanged = true; }
  if (REDEEM_CODE_SKIN_IDS.has(nextEq.wrapId)) { nextEq.wrapId = 'wrap_neon_violet'; eqChanged = true; }
  if (removedCount === 0 && !eqChanged) {
    return { nextSave: save, removedCount: 0 };
  }
  const nextParty = save.partyMembers.map((m) =>
    m.id === 'self' && REDEEM_CODE_SKIN_IDS.has(m.skinId) ? { ...m, skinId: nextEq.skinId } : m,
  );
  return {
    removedCount,
    nextSave: {
      ...save,
      ownedCosmetics: ensured,
      equipped: nextEq,
      partyMembers: nextParty,
    },
  };
}

const STORAGE_KEY = 'yosbros_royale_save_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  language: 'ar',
  graphicsQuality: 'high',
  resolutionScale: 1,
  lobby8kMode: true,
  targetFps: 0,
  fullscreen: false,
  cameraSensitivity: 1.0,
  aimSensitivity: 1.0,
  buildSensitivity: 1.1,
  masterVolume: 0.7,
  sfxVolume: 0.8,
  musicVolume: 0.15,
  muted: false,
  leftHandedHud: false,
  colorblindMode: 'none',
  highContrastCrosshair: true,
  aimAssist: true,
  privacyMode: 'public',
  usePointerLock: false, // GUARANTEED visible mouse cursor by default!
  showControlsHint: true,
  keybinds: {
    forward: 'KeyW',
    back: 'KeyS',
    left: 'KeyA',
    right: 'KeyD',
    jump: 'Space',
    sprint: 'ShiftLeft',
    buildToggle: 'KeyB',
    editToggle: 'KeyG',
    reload: 'KeyR',
    interact: 'KeyE',
  },
};

export function createInitialSave(): PlayerSave {
  return {
    id: `yos_guest_${Math.floor(10000 + Math.random() * 89999)}`,
    displayName: 'YOS_Player',
    isGuest: true,
    level: 1,
    xp: 0,
    totalXp: 0,
    yosCoins: 1050,
    rankPoints: 120,
    grandmasterStars: 0,
    grandmasterStarsSeeded: false,
    hasPremiumPass: false,
    claimedFreeTiers: [],
    claimedPremiumTiers: [],
    hasSeason3PremiumPass: false,
    claimedSeason3FreeTiers: [],
    claimedSeason3PremiumTiers: [],
    season3EventStage: 1,
    discoveredPortals: [],
    timeShardsCollected: 0,
    rankedSeason3Claimed: [],
    season3IntroSeen: false,
    creativePresetId: 'free_build',
    ownedCosmetics: [
      'skin_nova_vibe',
      'skin_crimson_fang',
      'skin_jallad',
      'skin_brazili',
      'skin_qatilo',
      'skin_motawwer_evo',
      'skin_criminal_red',
      'skin_abu_refai',
      'skin_void_eclipse',
      'skin_m10_imperial',
      'skin_s10_flame',
      'skin_cyber_angel',
      'skin_f_captain',
      'skin_sv_flame',
      'skin_brazil_samurai',
      'pants_default',
      'pants_angelic_cream',
      'pants_angelic_green',
      'pants_crimson_blaze',
      'pants_volt_cargo',
      'pants_violet_phantom',
      'pants_ice_blue',
      'pants_angelic_silver',
      'pants_angelic_tri',
      'pants_shadow_camo',
      'pick_photon',
      'glider_comet',
      'back_wings_mini',
      'emote_victory_wave',
      'wrap_neon_violet',
    ],
    equipped: {
      skinId: 'skin_nova_vibe',
      pantsId: 'pants_default',
      pickaxeId: 'pick_photon',
      gliderId: 'glider_comet',
      backblingId: 'back_wings_mini',
      emoteId: 'emote_victory_wave',
      wrapId: 'wrap_neon_violet',
      classId: 'assault',
    },
    presets: [
      {
        id: 'preset_1',
        name: 'Nova Starter',
        skinId: 'skin_nova_vibe',
        pickaxeId: 'pick_photon',
        gliderId: 'glider_comet',
        backblingId: 'back_wings_mini',
        emoteId: 'emote_victory_wave',
        wrapId: 'wrap_neon_violet',
        classId: 'assault',
      },
    ],
    selectedMode: 'zero_build',
    trainingSubMode: 'aim',
    quests: structuredClone(INITIAL_QUESTS),
    friends: structuredClone(INITIAL_FRIENDS),
    partyMembers: [
      { id: 'self', name: 'YOS_Player', skinId: 'skin_nova_vibe', isLeader: true, isBot: false, ready: true },
    ],
    privateRoomCode: null,
    chatMessages: [
      {
        id: 'msg_welcome',
        sender: 'SYSTEM',
        text: 'مرحباً بك في YOSBROS ROYALE! الوضع المحلي مع Bots ذكية نشط.',
        at: new Date().toISOString(),
        system: true,
      },
    ],
    stats: {
      matchesPlayed: 0,
      wins: 0,
      eliminations: 0,
      headshots: 0,
      damageDealt: 0,
      chestsOpened: 0,
      buildsPlaced: 0,
      editsMade: 0,
      revives: 0,
      trainingBestScore: 0,
      trainingBestAccuracy: 0,
      survivalSeconds: 0,
      shotsFired: 0,
      shotsHit: 0,
    },
    notifications: [
      {
        id: 'notif_1',
        text: { ar: 'هدية الترحيب: حصلت على 1,050 عملة YOS وزي نوفا فايبر!', en: 'Welcome gift: 1,050 YOS Coins & Nova Vibe skin unlocked!' },
        read: false,
        at: new Date().toISOString(),
      },
      {
        id: 'notif_2',
        text: { ar: 'الموسم 3: TIME COLLAPSE — عصر الزمن و100 مستوى وبوابات الأبعاد متاحة الآن!', en: 'Season 3: TIME COLLAPSE — 100 tiers, Time Portals & 10 Time POIs live now!' },
        read: false,
        at: new Date().toISOString(),
      },
    ],
    rewardLog: [
      {
        id: 'rw_init',
        text: { ar: 'مكافأة البداية', en: 'Starter Welcome Bonus' },
        xp: 0,
        coins: 1050,
        at: new Date().toISOString(),
      },
    ],
    newsOverrides: structuredClone(INITIAL_NEWS),
    eventOverrides: structuredClone(INITIAL_EVENTS),
    reports: [
      {
        id: 'rep_1',
        targetName: 'Echo_Prime',
        reporterName: 'Sayed_Storm',
        reason: 'سلوك غير رياضي تجريبي (عينة)',
        status: 'open',
        createdAt: new Date().toISOString(),
      },
    ],
    auditLogs: [
      {
        id: 'aud_1',
        actor: 'System',
        action: 'BOOTSTRAP',
        detail: 'Initialized Season 2: Reality Reborn local progression catalog.',
        at: new Date().toISOString(),
      },
    ],
    creativeStructures: [],
    settings: structuredClone(DEFAULT_SETTINGS),
    antiCheatFlags: 0,
    lastSavedAt: new Date().toISOString(),
  };
}

export function loadSave(): PlayerSave {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSave();
    const parsed = JSON.parse(raw) as Partial<PlayerSave>;
    const base = createInitialSave();
    const safeNonNeg = (val: unknown, fallback: number): number => {
      const n = Number(val);
      return Number.isFinite(n) && n >= 0 ? n : fallback;
    };
    const defaultMythics = [
      'skin_crimson_fang',
      'skin_jallad',
      'skin_brazili',
      'skin_qatilo',
      'skin_motawwer_evo',
      'skin_criminal_red',
      'skin_abu_refai',
      'skin_void_eclipse',
      'skin_m10_imperial',
      'skin_s10_flame',
      'skin_cyber_angel',
      'skin_f_captain',
      'skin_sv_flame',
      'skin_brazil_samurai',
      'pants_default',
      'pants_angelic_cream',
      'pants_angelic_green',
      'pants_crimson_blaze',
      'pants_volt_cargo',
      'pants_violet_phantom',
      'pants_ice_blue',
      'pants_angelic_silver',
      'pants_angelic_tri',
      'pants_shadow_camo',
    ];
    const rawOwned = Array.isArray(parsed.ownedCosmetics)
      ? Array.from(
          new Set([
            ...parsed.ownedCosmetics.filter((id) => typeof id === 'string' && id.length > 0),
            ...defaultMythics,
          ]),
        )
      : base.ownedCosmetics;
    const needsCodeSkinPurge = localStorage.getItem(CODE_SKINS_PURGE_KEY) !== '1';
    const mergedOwned = needsCodeSkinPurge
      ? rawOwned.filter((id) => !REDEEM_CODE_SKIN_IDS.has(id))
      : rawOwned;
    if (needsCodeSkinPurge) {
      localStorage.setItem(CODE_SKINS_PURGE_KEY, '1');
    }
    const mergedFree = Array.isArray(parsed.claimedFreeTiers)
      ? Array.from(new Set(parsed.claimedFreeTiers.map((t) => Number(t)).filter((t) => Number.isFinite(t) && t >= 1)))
      : [];
    const mergedPrem = Array.isArray(parsed.claimedPremiumTiers)
      ? Array.from(new Set(parsed.claimedPremiumTiers.map((t) => Number(t)).filter((t) => Number.isFinite(t) && t >= 1)))
      : [];
    const mergedS3Free = Array.isArray(parsed.claimedSeason3FreeTiers)
      ? Array.from(new Set(parsed.claimedSeason3FreeTiers.map((t) => Number(t)).filter((t) => Number.isFinite(t) && t >= 1)))
      : [];
    const mergedS3Prem = Array.isArray(parsed.claimedSeason3PremiumTiers)
      ? Array.from(new Set(parsed.claimedSeason3PremiumTiers.map((t) => Number(t)).filter((t) => Number.isFinite(t) && t >= 1)))
      : [];
    const existingQuests = Array.isArray(parsed.quests) && parsed.quests.length > 0 ? parsed.quests : [];
    const existingQuestIds = new Set(existingQuests.map((q) => q.id));
    const mergedQuests = [
      ...existingQuests,
      ...base.quests.filter((q) => !existingQuestIds.has(q.id)),
    ];
    const mergedStats = { ...base.stats, ...(parsed.stats ?? {}) };
    const loadedRankPoints = safeNonNeg(parsed.rankPoints, base.rankPoints);
    const loadedWins = Math.floor(safeNonNeg(mergedStats.wins, 0));
    const rawStars = Math.floor(safeNonNeg(parsed.grandmasterStars, 0));
    const isSeeded = Boolean(parsed.grandmasterStarsSeeded);
    const shouldSeedNow = !isSeeded && loadedRankPoints >= GRANDMASTER_MIN_POINTS;
    const resolvedStars = shouldSeedNow ? Math.max(rawStars, loadedWins) : rawStars;
    const resolvedSeeded = isSeeded || shouldSeedNow;
    const resolvedSave: PlayerSave = {
      ...base,
      ...parsed,
      level: Math.max(1, Math.min(1000, Math.floor(safeNonNeg(parsed.level, base.level)))),
      xp: safeNonNeg(parsed.xp, base.xp),
      totalXp: safeNonNeg(parsed.totalXp, base.totalXp),
      yosCoins: safeNonNeg(parsed.yosCoins, base.yosCoins),
      rankPoints: loadedRankPoints,
      grandmasterStars: resolvedStars,
      grandmasterStarsSeeded: resolvedSeeded,
      claimedFreeTiers: mergedFree,
      claimedPremiumTiers: mergedPrem,
      hasSeason3PremiumPass: Boolean(parsed.hasSeason3PremiumPass),
      claimedSeason3FreeTiers: mergedS3Free,
      claimedSeason3PremiumTiers: mergedS3Prem,
      season3EventStage: ([1, 2, 3, 4, 5].includes(Number(parsed.season3EventStage)) ? Number(parsed.season3EventStage) : 1) as 1 | 2 | 3 | 4 | 5,
      discoveredPortals: Array.isArray(parsed.discoveredPortals) ? parsed.discoveredPortals.filter((x) => typeof x === 'string') : [],
      timeShardsCollected: safeNonNeg(parsed.timeShardsCollected, 0),
      rankedSeason3Claimed: Array.isArray(parsed.rankedSeason3Claimed) ? parsed.rankedSeason3Claimed.filter((x) => typeof x === 'string') : [],
      season3IntroSeen: Boolean(parsed.season3IntroSeen),
      creativePresetId: typeof parsed.creativePresetId === 'string' ? parsed.creativePresetId : 'free_build',
      equipped: (() => {
        const eq = { ...base.equipped, ...(parsed.equipped ?? {}) };
        if (needsCodeSkinPurge) {
          if (REDEEM_CODE_SKIN_IDS.has(eq.skinId)) eq.skinId = 'skin_nova_vibe';
          if (REDEEM_CODE_SKIN_IDS.has(eq.pickaxeId)) eq.pickaxeId = 'pick_photon';
          if (REDEEM_CODE_SKIN_IDS.has(eq.gliderId)) eq.gliderId = 'glider_comet';
          if (REDEEM_CODE_SKIN_IDS.has(eq.backblingId)) eq.backblingId = 'back_wings_mini';
          if (REDEEM_CODE_SKIN_IDS.has(eq.emoteId)) eq.emoteId = 'emote_victory_wave';
          if (REDEEM_CODE_SKIN_IDS.has(eq.wrapId)) eq.wrapId = 'wrap_neon_violet';
        }
        return eq;
      })(),
      stats: mergedStats,
      settings: (() => {
        const mergedSettings = {
          ...base.settings,
          ...(parsed.settings ?? {}),
          keybinds: { ...base.settings.keybinds, ...(parsed.settings?.keybinds ?? {}) },
        };
        if (
          typeof localStorage !== 'undefined' &&
          localStorage.getItem('yosbros_uncap_fps_v2') !== '1'
        ) {
          localStorage.setItem('yosbros_uncap_fps_v2', '1');
          if (mergedSettings.targetFps === 60) {
            mergedSettings.targetFps = 0;
          }
        }
        return mergedSettings;
      })(),
      ownedCosmetics: mergedOwned.length > 0 ? mergedOwned : base.ownedCosmetics,
      quests: mergedQuests.length > 0 ? mergedQuests : base.quests,
      friends: mergeCoreFriends(Array.isArray(parsed.friends) ? parsed.friends : base.friends),
      partyMembers: syncOwnerElitePartySkins(
        Array.isArray(parsed.partyMembers) && parsed.partyMembers.length > 0 ? parsed.partyMembers : base.partyMembers,
      ),
      ownerSquadCustomized: Boolean(parsed.ownerSquadCustomized),
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : base.notifications,
      rewardLog: Array.isArray(parsed.rewardLog) ? parsed.rewardLog : base.rewardLog,
      newsOverrides: Array.isArray(parsed.newsOverrides) && parsed.newsOverrides.length > 0 ? parsed.newsOverrides : base.newsOverrides,
      eventOverrides: Array.isArray(parsed.eventOverrides) && parsed.eventOverrides.length > 0 ? parsed.eventOverrides : base.eventOverrides,
      reports: Array.isArray(parsed.reports) ? parsed.reports : base.reports,
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : base.auditLogs,
      creativeStructures: Array.isArray(parsed.creativeStructures) ? parsed.creativeStructures : [],
      presets: Array.isArray(parsed.presets) && parsed.presets.length > 0 ? parsed.presets : base.presets,
    };
    return ensureOwnerEliteParty(resolvedSave, resolvedSave.cloudLinkedEmail);
  } catch {
    return createInitialSave();
  }
}

export function persistSave(save: PlayerSave): void {
  try {
    const updated: PlayerSave = { ...save, lastSavedAt: new Date().toISOString() };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // storage quota ignored
  }
}

export function applyXpAndLevel(save: PlayerSave, rawXp: number): { save: PlayerSave; leveledUp: boolean } {
  // Server-style sanity clamp (anti-cheat guardrail, allows 100x colored-build training XP)
  const safeXp = Math.max(0, Math.min(Math.round(rawXp), 25000));
  let xp = save.xp + safeXp;
  let totalXp = save.totalXp + safeXp;
  let level = save.level;
  let coins = save.yosCoins;
  let leveledUp = false;
  const newNotifications = [...save.notifications];

  while (xp >= xpForLevel(level) && level < 1000) {
    xp -= xpForLevel(level);
    level++;
    coins += 50;
    leveledUp = true;
    newNotifications.unshift({
      id: `notif_lvl_${level}_${Date.now()}`,
      text: {
        ar: `ترقية! وصلت إلى المستوى ${level} (+50 عملة YOS)`,
        en: `Level Up! Reached Level ${level} (+50 YOS Coins)`,
      },
      read: false,
      at: new Date().toISOString(),
    });
  }

  return {
    save: {
      ...save,
      level,
      xp,
      totalXp,
      yosCoins: coins,
      notifications: newNotifications.slice(0, 30),
    },
    leveledUp,
  };
}

export function progressQuests(
  quests: QuestItem[],
  delta: {
    matches?: number;
    eliminations?: number;
    headshots?: number;
    builds?: number;
    chests?: number;
    damage?: number;
    wins?: number;
    training_hits?: number;
    survival_sec?: number;
    revives?: number;
    edits?: number;
    portals_used?: number;
    time_shards?: number;
    towers_activated?: number;
    guardian_elims?: number;
  },
): QuestItem[] {
  return quests.map((q) => {
    const inc = delta[q.metric] ?? 0;
    if (!inc || q.claimed) return q;
    return { ...q, progress: Math.min(q.target, q.progress + inc) };
  });
}

export function applyMatchOutcome(
  save: PlayerSave,
  input: {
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
    xpMultiplier?: number;
    coinMultiplier?: number;
    portalsUsed?: number;
    timeShardsMatch?: number;
    towersActivated?: number;
    guardianElims?: number;
    discoveredPortals?: string[];
  },
): { nextSave: PlayerSave; summary: MatchResultSummary } {
  const safeElims = Math.max(0, Math.min(30, Math.round(input.eliminations)));
  const safeDamage = Math.max(0, Math.min(6000, Math.round(input.damageDealt)));
  const safeSurvival = Math.max(0, Math.min(3600, Math.round(input.survivalSeconds)));
  const safeBonusXp = Math.max(0, Math.min(5000, Math.round(input.bonusXp ?? 0)));
  const xpMult = Number.isFinite(input.xpMultiplier) ? Math.max(0.5, Math.min(5, input.xpMultiplier!)) : 1;
  const coinMult = Number.isFinite(input.coinMultiplier) ? Math.max(0.5, Math.min(5, input.coinMultiplier!)) : 1;

  let xpEarned = 0;
  let coinsEarned = 0;
  let rankDelta = 0;

  if (input.isTraining) {
    xpEarned = Math.min(600, Math.round((40 + (input.trainingHits ?? 0) * 12 + input.editsMade * 10) * xpMult));
    coinsEarned = Math.min(200, Math.round((15 + Math.floor((input.trainingHits ?? 0) * 3)) * coinMult));
  } else {
    const baseXp =
      60 +
      safeElims * 55 +
      input.headshots * 25 +
      Math.floor(safeSurvival * 1.4) +
      input.chestsOpened * 18 +
      (input.timeShardsMatch ?? 0) * 28 +
      (input.towersActivated ?? 0) * 65 +
      Math.min(120, input.buildsPlaced * 4) +
      (input.won ? 280 : 0);
    xpEarned = Math.round(baseXp * xpMult);
    coinsEarned = Math.round((20 + safeElims * 18 + (input.timeShardsMatch ?? 0) * 6 + (input.won ? 120 : 0)) * coinMult);
    if (input.modeId === 'ranked') {
      rankDelta = input.won ? 110 + safeElims * 15 : safeElims * 12 - (input.placement > 8 ? 35 : 5);
    } else if (input.modeId !== 'creative') {
      rankDelta = input.won ? 45 : 10;
    }
  }
  const totalXpAward = xpEarned + safeBonusXp;

  const accuracy = input.shotsFired > 0 ? Math.round((input.shotsHit / input.shotsFired) * 100) : 0;

  const updatedQuests = progressQuests(save.quests, {
    matches: input.isTraining ? 0 : 1,
    eliminations: safeElims,
    headshots: input.headshots,
    builds: input.buildsPlaced,
    chests: input.chestsOpened,
    damage: safeDamage,
    wins: input.won && !input.isTraining ? 1 : 0,
    training_hits: input.trainingHits ?? 0,
    survival_sec: safeSurvival,
    revives: input.revives,
    edits: input.editsMade,
    portals_used: input.portalsUsed ?? 0,
    time_shards: input.timeShardsMatch ?? 0,
    towers_activated: input.towersActivated ?? 0,
    guardian_elims: input.guardianElims ?? 0,
  });

  const mergedPortals = Array.from(new Set([...(save.discoveredPortals ?? []), ...(input.discoveredPortals ?? [])]));

  const nextRankPoints = Math.max(0, save.rankPoints + rankDelta);
  const isRealMatch = !input.isTraining && input.modeId !== 'creative';
  const prevWins = Math.max(0, Math.floor(save.stats.wins));
  const nextWins = prevWins + (input.won && !input.isTraining ? 1 : 0);
  const wasGrandmaster = save.rankPoints >= GRANDMASTER_MIN_POINTS;
  const isGrandmasterAfter = nextRankPoints >= GRANDMASTER_MIN_POINTS;

  let nextGrandmasterStars = save.grandmasterStarsSeeded
    ? Math.max(0, Math.floor(save.grandmasterStars ?? 0))
    : Math.max(0, Math.floor(save.grandmasterStars ?? 0), wasGrandmaster ? prevWins : 0);
  let nextGrandmasterStarsSeeded = Boolean(save.grandmasterStarsSeeded);
  let grandmasterStarEarned = 0;

  if (isRealMatch) {
    if (wasGrandmaster) {
      const currentStars = save.grandmasterStarsSeeded
        ? Math.max(0, Math.floor(save.grandmasterStars ?? 0))
        : Math.max(0, Math.floor(save.grandmasterStars ?? 0), prevWins);
      const updatedStars = Math.max(0, currentStars + (input.won ? 1 : -1));
      grandmasterStarEarned = updatedStars - currentStars;
      nextGrandmasterStars = updatedStars;
      nextGrandmasterStarsSeeded = true;
    } else if (isGrandmasterAfter) {
      const seededStars = Math.max(0, nextWins);
      grandmasterStarEarned = seededStars;
      nextGrandmasterStars = seededStars;
      nextGrandmasterStarsSeeded = true;
    }
  }

  const withStats: PlayerSave = {
    ...save,
    yosCoins: save.yosCoins + coinsEarned,
    rankPoints: nextRankPoints,
    grandmasterStars: nextGrandmasterStars,
    grandmasterStarsSeeded: nextGrandmasterStarsSeeded,
    timeShardsCollected: (save.timeShardsCollected ?? 0) + (input.timeShardsMatch ?? 0),
    discoveredPortals: mergedPortals,
    quests: updatedQuests,
    stats: {
      matchesPlayed: save.stats.matchesPlayed + (input.isTraining ? 0 : 1),
      wins: save.stats.wins + (input.won && !input.isTraining ? 1 : 0),
      eliminations: save.stats.eliminations + safeElims,
      headshots: save.stats.headshots + input.headshots,
      damageDealt: save.stats.damageDealt + safeDamage,
      chestsOpened: save.stats.chestsOpened + input.chestsOpened,
      buildsPlaced: save.stats.buildsPlaced + input.buildsPlaced,
      editsMade: save.stats.editsMade + input.editsMade,
      revives: save.stats.revives + input.revives,
      trainingBestScore: Math.max(save.stats.trainingBestScore, input.trainingScore ?? 0),
      trainingBestAccuracy: Math.max(save.stats.trainingBestAccuracy, input.isTraining ? accuracy : 0),
      survivalSeconds: save.stats.survivalSeconds + safeSurvival,
      shotsFired: save.stats.shotsFired + input.shotsFired,
      shotsHit: save.stats.shotsHit + input.shotsHit,
    },
    rewardLog: [
      {
        id: `rw_${Date.now()}`,
        text: input.isTraining
          ? { ar: `إكمال جلسة التدريب (${input.trainingHits ?? 0} إصابة)`, en: `Training session (${input.trainingHits ?? 0} hits)` }
          : input.won
            ? { ar: `Victory Royale — ${safeElims} إقصاءات`, en: `Victory Royale — ${safeElims} eliminations` }
            : { ar: `مباراة #${input.placement} — ${safeElims} إقصاءات`, en: `Match #${input.placement} — ${safeElims} eliminations` },
        xp: totalXpAward,
        coins: coinsEarned,
        at: new Date().toISOString(),
      },
      ...save.rewardLog.slice(0, 29),
    ],
  };

  const { save: leveledSave, leveledUp } = applyXpAndLevel(withStats, totalXpAward);
  const summary: MatchResultSummary = {
    won: input.won,
    placement: input.placement,
    totalPlayers: input.totalPlayers,
    modeId: input.modeId,
    eliminations: safeElims,
    headshots: input.headshots,
    damageDealt: safeDamage,
    survivalSeconds: safeSurvival,
    chestsOpened: input.chestsOpened,
    buildsPlaced: input.buildsPlaced,
    buildsDestroyed: input.buildsDestroyed ?? 0,
    editsMade: input.editsMade,
    revives: input.revives,
    shotsFired: input.shotsFired,
    shotsHit: input.shotsHit,
    xpEarned: totalXpAward,
    coinsEarned,
    rankDelta,
    grandmasterStarEarned,
    totalGrandmasterStars: nextGrandmasterStars,
    leveledUp,
    newLevel: leveledSave.level,
    isTraining: input.isTraining,
    trainingScore: input.trainingScore,
    trainingAccuracy: accuracy,
  };

  return { nextSave: leveledSave, summary };
}

export function sanitizeChatText(input: string): string {
  let clean = input.trim().slice(0, 140);
  for (const word of PROFANITY_FILTER) {
    const rx = new RegExp(word, 'gi');
    clean = clean.replace(rx, '***');
  }
  return clean;
}

export function purchaseCosmetic(save: PlayerSave, itemId: string): { ok: boolean; save: PlayerSave; reason?: string } {
  const item = COSMETIC_MAP[itemId];
  if (!item) return { ok: false, save, reason: 'missing' };
  if (save.ownedCosmetics.includes(itemId)) return { ok: false, save, reason: 'owned' };
  if (save.yosCoins < item.price) return { ok: false, save, reason: 'funds' };

  const nextSave: PlayerSave = {
    ...save,
    yosCoins: save.yosCoins - item.price,
    ownedCosmetics: [...save.ownedCosmetics, itemId],
    rewardLog: [
      {
        id: `rw_buy_${Date.now()}`,
        text: { ar: `شراء ${item.name.ar}`, en: `Purchased ${item.name.en}` },
        xp: 0,
        coins: -item.price,
        at: new Date().toISOString(),
      },
      ...save.rewardLog.slice(0, 29),
    ],
  };
  return { ok: true, save: nextSave };
}

export function appendAudit(save: PlayerSave, actor: string, action: string, detail: string): PlayerSave {
  return {
    ...save,
    auditLogs: [
      { id: `aud_${Date.now()}`, actor, action, detail, at: new Date().toISOString() },
      ...save.auditLogs.slice(0, 49),
    ],
  };
}

export function addPlayerReport(save: PlayerSave, targetName: string, reason: string): PlayerSave {
  const entry: AdminReportEntry = {
    id: `rep_${Date.now()}`,
    targetName,
    reporterName: save.displayName,
    reason,
    status: 'open',
    createdAt: new Date().toISOString(),
  };
  return appendAudit(
    { ...save, reports: [entry, ...save.reports] },
    save.displayName,
    'REPORT',
    `Reported ${targetName}: ${reason}`,
  );
}

export function setLoadoutClass(save: PlayerSave, classId: PlayerClassId): PlayerSave {
  return {
    ...save,
    equipped: { ...save.equipped, classId },
  };
}

function syncOwnerElitePartySkins(partyMembers: PlayerSave['partyMembers']): PlayerSave['partyMembers'] {
  return partyMembers.map((m) => {
    const isLegacyMemo = m.id === 'owner_sq_memo' || m.name === 'ميمو';
    const spec = isLegacyMemo
      ? OWNER_ELITE_PARTY.find((e) => e.id === 'owner_sq_white444')
      : OWNER_ELITE_PARTY.find((e) => e.id === m.id || e.name === m.name);
    if (!spec) return m;
    if (m.id === spec.id && m.name === spec.name && m.skinId === spec.skinId) return m;
    return { ...m, id: spec.id, name: spec.name, skinId: spec.skinId };
  });
}

export function ensureOwnerEliteParty(save: PlayerSave, email?: string | null): PlayerSave {
  const effectiveEmail = (email ?? save.cloudLinkedEmail ?? '').trim().toLowerCase();
  if (effectiveEmail !== OWNER_ACCOUNT_EMAIL) return save;
  const mergedFriends = mergeCoreFriends(save.friends);
  const friendsChanged = mergedFriends !== save.friends;
  if (save.ownerSquadCustomized) {
    let syncedCustomized = syncOwnerElitePartySkins(save.partyMembers);
    let changed = syncedCustomized.some((m, idx) => m !== save.partyMembers[idx]) || friendsChanged;
    const needsM10Join =
      typeof localStorage !== 'undefined' &&
      localStorage.getItem(OWNER_M10_SQUAD_JOIN_KEY) !== '1';
    if (needsM10Join) {
      localStorage.setItem(OWNER_M10_SQUAD_JOIN_KEY, '1');
      const m10Spec = OWNER_ELITE_PARTY.find((e) => e.id === 'owner_sq_m10');
      const hasM10 = syncedCustomized.some(
        (m) => m.id === 'owner_sq_m10' || m.name.toUpperCase() === 'M10',
      );
      if (m10Spec && !hasM10 && syncedCustomized.length < 5) {
        syncedCustomized = [
          ...syncedCustomized,
          {
            id: m10Spec.id,
            name: m10Spec.name,
            skinId: m10Spec.skinId,
            isLeader: false,
            isBot: true,
            ready: true,
          },
        ];
        changed = true;
      }
    }
    return changed ? { ...save, friends: mergedFriends, partyMembers: syncedCustomized } : save;
  }
  if (typeof localStorage !== 'undefined' && localStorage.getItem(OWNER_M10_SQUAD_JOIN_KEY) !== '1') {
    localStorage.setItem(OWNER_M10_SQUAD_JOIN_KEY, '1');
  }

  const selfEntry = save.partyMembers.find((m) => m.id === 'self') ?? {
    id: 'self',
    name: save.displayName,
    skinId: save.equipped.skinId,
    isLeader: true,
    isBot: false,
    ready: true,
  };
  const desiredParty = [
    selfEntry,
    ...OWNER_ELITE_PARTY.map((m) => ({
      id: m.id,
      name: m.name,
      skinId: m.skinId,
      isLeader: false,
      isBot: true,
      ready: true,
    })),
  ];

  const alreadySynced =
    save.partyMembers.length === desiredParty.length &&
    desiredParty.every(
      (d, idx) =>
        save.partyMembers[idx]?.id === d.id &&
        save.partyMembers[idx]?.name === d.name &&
        save.partyMembers[idx]?.skinId === d.skinId,
    );
  if (alreadySynced && !friendsChanged) return save;

  return {
    ...save,
    friends: mergedFriends,
    partyMembers: desiredParty,
  };
}

export function setOwnerEliteSquadSelection(save: PlayerSave, selectedIds: string[]): PlayerSave {
  const idSet = new Set(selectedIds);
  const selfEntry = save.partyMembers.find((m) => m.id === 'self') ?? {
    id: 'self',
    name: save.displayName,
    skinId: save.equipped.skinId,
    isLeader: true,
    isBot: false,
    ready: true,
  };
  const chosenElite = OWNER_ELITE_PARTY.filter((m) => idSet.has(m.id)).map((m) => ({
    id: m.id,
    name: m.name,
    skinId: m.skinId,
    isLeader: false,
    isBot: true,
    ready: true,
  }));
  return {
    ...save,
    ownerSquadCustomized: true,
    partyMembers: [selfEntry, ...chosenElite],
  };
}

export function toggleOwnerEliteMember(save: PlayerSave, memberId: string): PlayerSave {
  const spec = OWNER_ELITE_PARTY.find((m) => m.id === memberId);
  if (!spec) return save;
  const activeIds = new Set(
    save.partyMembers.filter((m) => m.id !== 'self').map((m) => m.id),
  );
  if (activeIds.has(memberId)) {
    activeIds.delete(memberId);
  } else {
    activeIds.add(memberId);
  }
  return setOwnerEliteSquadSelection(save, Array.from(activeIds));
}

const OWNER_VOID_ECLIPSE_GRANT_KEY = 'yosbros_owner_void_eclipse_granted_v1';
const OWNER_COSMIC_BUNNY_GRANT_KEY = 'yosbros_owner_cosmic_bunny_granted_v1';
const OWNER_CRIMSON_ECLIPSE_GRANT_KEY = 'yosbros_owner_crimson_eclipse_granted_v1';

export function ensureOwnerAccountCosmetics(
  save: PlayerSave,
  email?: string | null,
  emailVerified?: boolean,
): { nextSave: PlayerSave; addedCount: number; equippedVoidEclipse: boolean } {
  if (!emailVerified || !email || email.toLowerCase() !== OWNER_ACCOUNT_EMAIL) {
    return { nextSave: save, addedCount: 0, equippedVoidEclipse: false };
  }
  const ownedSet = new Set(save.ownedCosmetics);
  const missingIds = COSMETICS.map((c) => c.id).filter(
    (id) => !ownedSet.has(id) && !REDEEM_CODE_SKIN_IDS.has(id),
  );
  const needsVoidEquip =
    typeof localStorage !== 'undefined' &&
    localStorage.getItem(OWNER_VOID_ECLIPSE_GRANT_KEY) !== '1';
  if (needsVoidEquip && typeof localStorage !== 'undefined') {
    localStorage.setItem(OWNER_VOID_ECLIPSE_GRANT_KEY, '1');
  }
  const needsCosmicBunnyEquip =
    typeof localStorage !== 'undefined' &&
    localStorage.getItem(OWNER_COSMIC_BUNNY_GRANT_KEY) !== '1';
  if (needsCosmicBunnyEquip && typeof localStorage !== 'undefined') {
    localStorage.setItem(OWNER_COSMIC_BUNNY_GRANT_KEY, '1');
  }
  const needsCrimsonEclipseEquip =
    typeof localStorage !== 'undefined' &&
    localStorage.getItem(OWNER_CRIMSON_ECLIPSE_GRANT_KEY) !== '1';
  if (needsCrimsonEclipseEquip && typeof localStorage !== 'undefined') {
    localStorage.setItem(OWNER_CRIMSON_ECLIPSE_GRANT_KEY, '1');
  }
  const needsLevel600 = save.level < 600;
  const partySynced = ensureOwnerEliteParty(save, email);
  const partyChanged = partySynced !== save;
  if (
    missingIds.length === 0 &&
    !needsLevel600 &&
    !partyChanged &&
    !needsVoidEquip &&
    !needsCosmicBunnyEquip &&
    !needsCrimsonEclipseEquip
  ) {
    return { nextSave: save, addedCount: 0, equippedVoidEclipse: false };
  }
  const merged = missingIds.length > 0 ? [...save.ownedCosmetics, ...missingIds] : save.ownedCosmetics;
  const nextLevel = Math.max(save.level, 600);
  const nextTotalXp = Math.max(save.totalXp, 1_350_000);
  const nextEquipped = needsCrimsonEclipseEquip
    ? {
        ...partySynced.equipped,
        skinId: 'skin_crimson_eclipse',
        pantsId: 'pants_default',
        ...(partySynced.equipped.custom?.mixPantsSkinId
          ? { custom: { ...partySynced.equipped.custom, mixPantsSkinId: undefined } }
          : {}),
      }
    : needsCosmicBunnyEquip
      ? {
          ...partySynced.equipped,
          skinId: 'skin_cosmic_bunny_zero',
          pantsId: 'pants_default',
          ...(partySynced.equipped.custom?.mixPantsSkinId
            ? { custom: { ...partySynced.equipped.custom, mixPantsSkinId: undefined } }
            : {}),
        }
      : needsVoidEquip
        ? {
            ...partySynced.equipped,
            skinId: 'skin_void_eclipse',
            pantsId: 'pants_default',
            ...(partySynced.equipped.custom?.mixPantsSkinId
              ? { custom: { ...partySynced.equipped.custom, mixPantsSkinId: undefined } }
              : {}),
          }
        : partySynced.equipped;
  const nextPartyMembers =
    needsCrimsonEclipseEquip || needsCosmicBunnyEquip || needsVoidEquip
      ? partySynced.partyMembers.map((m) =>
          m.id === 'self' ? { ...m, skinId: nextEquipped.skinId } : m,
        )
      : partySynced.partyMembers;
  return {
    addedCount: missingIds.length,
    equippedVoidEclipse: needsVoidEquip,
    nextSave: {
      ...partySynced,
      level: nextLevel,
      totalXp: nextTotalXp,
      ownedCosmetics: merged,
      equipped: nextEquipped,
      partyMembers: nextPartyMembers,
      rewardLog:
        missingIds.length > 0 || needsVoidEquip
          ? [
              {
                id: `rw_owner_skins_${Date.now()}`,
                text: {
                  ar: needsVoidEquip
                    ? 'إضافة وتجهيز سكن الثقب الأسود (VOID ECLIPSE) لحساب المالك'
                    : `فتح ${missingIds.length} عنصر وسكن مفقود وحصري لحساب المالك`,
                  en: needsVoidEquip
                    ? 'Added & equipped VOID ECLIPSE skin for owner account'
                    : `Unlocked ${missingIds.length} missing & exclusive cosmetics for owner account`,
                },
                xp: 0,
                coins: 0,
                at: new Date().toISOString(),
              },
              ...save.rewardLog.slice(0, 29),
            ]
          : save.rewardLog,
    },
  };
}

export function exportSaveToCode(save: PlayerSave): string {
  try {
    const json = JSON.stringify(save);
    return 'YOS-SAVE-' + btoa(encodeURIComponent(json));
  } catch {
    return '';
  }
}

export function importSaveFromCode(code: string): PlayerSave | null {
  try {
    const trimmed = code.trim();
    const payload = trimmed.startsWith('YOS-SAVE-') ? trimmed.slice('YOS-SAVE-'.length) : trimmed;
    const json = decodeURIComponent(atob(payload));
    const parsed = JSON.parse(json) as Partial<PlayerSave>;
    if (!parsed || typeof parsed !== 'object' || !parsed.id || !parsed.displayName) {
      return null;
    }
    const base = createInitialSave();
    return {
      ...base,
      ...parsed,
      settings: {
        ...base.settings,
        ...(parsed.settings || {}),
      },
      stats: {
        ...base.stats,
        ...(parsed.stats || {}),
      },
      equipped: {
        ...base.equipped,
        ...(parsed.equipped || {}),
      },
      ownedCosmetics: Array.isArray(parsed.ownedCosmetics) ? parsed.ownedCosmetics : base.ownedCosmetics,
    };
  } catch {
    return null;
  }
}
