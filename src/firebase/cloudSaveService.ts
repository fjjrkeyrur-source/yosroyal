import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import type { PlayerSave } from '../game/types';
import { GRANDMASTER_MIN_POINTS } from '../game/data';
import { REDEEM_CODE_SKIN_IDS } from '../game/saveStore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';

const MAX_COSMETICS = 400;
const MAX_TIERS = 120;

const clampNum = (val: number, min: number, max: number): number => {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
};

const clampInt = (val: number, min: number, max: number): number =>
  Math.trunc(clampNum(val, min, max));

const safeId = (val: string, fallback: string, maxLen = 64): string => {
  const cleaned = String(val || '')
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
};

const safeDisplayName = (val: string, fallback = 'YOS_Player'): string => {
  const trimmed = String(val || '').trim().slice(0, 24);
  return trimmed.length > 0 ? trimmed : fallback;
};

export interface CloudSavePayload {
  ownerId: string;
  displayName: string;
  level: number;
  xp: number;
  totalXp: number;
  yosCoins: number;
  rankPoints: number;
  grandmasterStars?: number;
  grandmasterStarsSeeded?: boolean;
  hasPremiumPass: boolean;
  claimedFreeTiers: number[];
  claimedPremiumTiers: number[];
  ownedCosmetics: string[];
  equipped: {
    skinId: string;
    pantsId?: string;
    pickaxeId: string;
    gliderId: string;
    backblingId: string;
    emoteId: string;
    wrapId: string;
    classId: string;
    custom?: PlayerSave['equipped']['custom'];
  };
  selectedMode: string;
  trainingSubMode: string;
  stats: PlayerSave['stats'];
  settings: {
    language: 'ar' | 'en';
    graphicsQuality: 'low' | 'medium' | 'high' | 'ultra' | 'auto';
    resolutionScale: number;
    targetFps: 0 | 30 | 60 | 120 | 144 | 240 | 400;
    cameraSensitivity: number;
    aimSensitivity: number;
    buildSensitivity: number;
    masterVolume: number;
    sfxVolume: number;
    musicVolume: number;
    muted: boolean;
    usePointerLock: boolean;
    yoskiroIntroEnabled?: boolean;
    lobby8kMode?: boolean;
  };
  saveVersion: 1;
}

function serializeSave(save: PlayerSave, uid: string): CloudSavePayload {
  const safeCosmetics = Array.from(
    new Set(
      (save.ownedCosmetics || [])
        .map((id) => String(id).trim().slice(0, 64))
        .filter((id) => id.length > 0),
    ),
  ).slice(0, MAX_COSMETICS);

  const safeFreeTiers = Array.from(
    new Set((save.claimedFreeTiers || []).map((t) => clampInt(t, 1, 500))),
  ).slice(0, MAX_TIERS);

  const safePremTiers = Array.from(
    new Set((save.claimedPremiumTiers || []).map((t) => clampInt(t, 1, 500))),
  ).slice(0, MAX_TIERS);

  const rawFps = save.settings.targetFps;
  const targetFps: 0 | 30 | 60 | 120 | 144 | 240 | 400 =
    rawFps === 0 || rawFps === 30 || rawFps === 60 || rawFps === 120 || rawFps === 144 || rawFps === 240 || rawFps === 400
      ? rawFps
      : 0;

  return {
    ownerId: uid,
    displayName: safeDisplayName(save.displayName),
    level: clampInt(save.level, 1, 1000),
    xp: clampNum(save.xp, 0, 100_000_000),
    totalXp: clampNum(save.totalXp, 0, 1_000_000_000),
    yosCoins: clampNum(save.yosCoins, 0, 100_000_000),
    rankPoints: clampNum(save.rankPoints, 0, 1_000_000),
    grandmasterStars: clampInt(save.grandmasterStars ?? 0, 0, 100_000),
    grandmasterStarsSeeded: Boolean(save.grandmasterStarsSeeded),
    hasPremiumPass: Boolean(save.hasPremiumPass),
    claimedFreeTiers: safeFreeTiers,
    claimedPremiumTiers: safePremTiers,
    ownedCosmetics: safeCosmetics,
    equipped: {
      skinId: safeId(save.equipped.skinId, 'skin_nova_vibe'),
      pantsId: safeId(save.equipped.pantsId || 'pants_default', 'pants_default'),
      pickaxeId: safeId(save.equipped.pickaxeId, 'pick_photon'),
      gliderId: safeId(save.equipped.gliderId, 'glider_comet'),
      backblingId: safeId(save.equipped.backblingId, 'back_wings_mini'),
      emoteId: safeId(save.equipped.emoteId, 'emote_victory_wave'),
      wrapId: safeId(save.equipped.wrapId, 'wrap_neon_violet'),
      classId: safeId(save.equipped.classId, 'assault', 32),
      ...(save.equipped.custom
        ? {
            custom: {
              ...(save.equipped.custom.hairStyle ? { hairStyle: safeId(save.equipped.custom.hairStyle, 'default', 24) as NonNullable<PlayerSave['equipped']['custom']>['hairStyle'] } : {}),
              ...(save.equipped.custom.hairColor ? { hairColor: String(save.equipped.custom.hairColor).slice(0, 16) } : {}),
              ...(save.equipped.custom.maskStyle ? { maskStyle: safeId(save.equipped.custom.maskStyle, 'none', 24) as NonNullable<PlayerSave['equipped']['custom']>['maskStyle'] } : {}),
              ...(save.equipped.custom.gloveStyle ? { gloveStyle: safeId(save.equipped.custom.gloveStyle, 'default', 24) as NonNullable<PlayerSave['equipped']['custom']>['gloveStyle'] } : {}),
              ...(save.equipped.custom.bootStyle ? { bootStyle: safeId(save.equipped.custom.bootStyle, 'default', 24) as NonNullable<PlayerSave['equipped']['custom']>['bootStyle'] } : {}),
              ...(save.equipped.custom.accentOverride ? { accentOverride: String(save.equipped.custom.accentOverride).slice(0, 16) } : {}),
              ...(save.equipped.custom.expression ? { expression: safeId(save.equipped.custom.expression, 'neutral', 24) as NonNullable<PlayerSave['equipped']['custom']>['expression'] } : {}),
              ...(save.equipped.custom.skinStyleVariant &&
              [
                'dark_legend',
                'purple_god',
                'shadow_mythic',
                'void_emperor',
                'celestial_overlord',
                'chaos_destroyer',
                'infernus_fire',
                'frozen_dragon',
                'golden_emperor',
                'time_emperor',
                'frozen_time',
                'void_clock',
                'eternal_sovereign',
                'reaper_eclipse',
                'reaper_chrono',
                'reaper_abyss',
                'cmd_vanguard',
                'cmd_cyber',
                'cmd_nova',
                'emp_solar',
                'emp_obsidian',
                'emp_astral',
                'clock_astral',
                'clock_bronze',
                'clock_rift',
                'frost_glacial',
                'frost_aurora',
                'frost_zero',
                'nullx_overlord',
                'nullx_phantom',
                'nullx_godmode',
                'bloodbyte_war',
                'bloodbyte_phantom',
                'bloodbyte_apocalypse',
                'phantom_elite',
                'phantom_shadow',
                'phantom_royal',
                'banzero_original',
                'banzero_godmode',
                'banzero_shadow',
                'yoskiro_forbidden',
                'yoskiro_zero',
                'yoskiro_dark',
                'yoskiro_emperor',
                'hiphop_god',
                'hiphop_ice',
                'hiphop_fire',
                'hiphop_toxic',
                'hiphop_chrome',
                'white444_crimson',
                'white444_violet',
                'white444_toxic',
                'white444_frost',
                'motawwer_blue',
                'motawwer_crimson',
              ].includes(save.equipped.custom.skinStyleVariant)
                ? { skinStyleVariant: save.equipped.custom.skinStyleVariant }
                : {}),
            },
          }
        : {}),
    },
    selectedMode: safeId(save.selectedMode, 'zero_build', 32),
    trainingSubMode: safeId(save.trainingSubMode, 'aim', 32),
    stats: {
      matchesPlayed: clampNum(save.stats.matchesPlayed, 0, 1_000_000),
      wins: clampNum(save.stats.wins, 0, 1_000_000),
      eliminations: clampNum(save.stats.eliminations, 0, 10_000_000),
      headshots: clampNum(save.stats.headshots, 0, 10_000_000),
      damageDealt: clampNum(save.stats.damageDealt, 0, 1_000_000_000),
      chestsOpened: clampNum(save.stats.chestsOpened, 0, 10_000_000),
      buildsPlaced: clampNum(save.stats.buildsPlaced, 0, 10_000_000),
      editsMade: clampNum(save.stats.editsMade, 0, 10_000_000),
      revives: clampNum(save.stats.revives, 0, 10_000_000),
      trainingBestScore: clampNum(save.stats.trainingBestScore, 0, 1_000_000),
      trainingBestAccuracy: clampNum(save.stats.trainingBestAccuracy, 0, 100),
      survivalSeconds: clampNum(save.stats.survivalSeconds, 0, 100_000_000),
      shotsFired: clampNum(save.stats.shotsFired, 0, 100_000_000),
      shotsHit: clampNum(save.stats.shotsHit, 0, 100_000_000),
    },
    settings: {
      language: save.settings.language === 'en' ? 'en' : 'ar',
      graphicsQuality: ['low', 'medium', 'high', 'ultra', 'auto'].includes(save.settings.graphicsQuality)
        ? save.settings.graphicsQuality
        : 'high',
      resolutionScale: clampNum(save.settings.resolutionScale, 0.5, 2.0),
      targetFps,
      cameraSensitivity: clampNum(save.settings.cameraSensitivity, 0.1, 4.0),
      aimSensitivity: clampNum(save.settings.aimSensitivity, 0.1, 4.0),
      buildSensitivity: clampNum(save.settings.buildSensitivity, 0.1, 4.0),
      masterVolume: clampNum(save.settings.masterVolume, 0, 1),
      sfxVolume: clampNum(save.settings.sfxVolume, 0, 1),
      musicVolume: clampNum(save.settings.musicVolume, 0, 1),
      muted: Boolean(save.settings.muted),
      usePointerLock: Boolean(save.settings.usePointerLock),
      yoskiroIntroEnabled: save.settings.yoskiroIntroEnabled !== false,
      lobby8kMode: save.settings.lobby8kMode !== false,
    },
    saveVersion: 1,
  };
}

export async function signInWithGooglePopup(): Promise<User> {
  const res = await signInWithPopup(auth, googleProvider);
  return res.user;
}

export async function signOutCloud(): Promise<void> {
  await signOut(auth);
}

export async function loadCloudSave(uid: string): Promise<{
  data: CloudSavePayload | null;
  updatedAtIso: string | null;
}> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) {
      return { data: null, updatedAtIso: null };
    }
    const raw = snap.data() as CloudSavePayload & { updatedAt?: Timestamp };
    const updatedAtIso =
      raw.updatedAt && typeof raw.updatedAt.toDate === 'function'
        ? raw.updatedAt.toDate().toISOString()
        : null;
    return { data: raw, updatedAtIso };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudProgress(
  user: User,
  save: PlayerSave,
): Promise<{ savedAtIso: string }> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const infoPath = `users/${uid}/private/info`;
  const payload = serializeSave(save, uid);
  const nowIso = new Date().toISOString();

  try {
    const userRef = doc(db, 'users', uid);
    const infoRef = doc(db, 'users', uid, 'private', 'info');
    const existingSnap = await getDoc(userRef);

    const batch = writeBatch(db);
    if (!existingSnap.exists()) {
      batch.set(userRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(infoRef, {
        ownerId: uid,
        email: String(user.email || '').slice(0, 254),
        photoURL: String(user.photoURL || '').slice(0, 512),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(
        userRef,
        {
          ...payload,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
      batch.set(
        infoRef,
        {
          ownerId: uid,
          email: String(user.email || '').slice(0, 254),
          photoURL: String(user.photoURL || '').slice(0, 512),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    }
    await batch.commit();
    return { savedAtIso: nowIso };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${userPath} | ${infoPath}`);
  }
}

export function mergeCloudIntoLocal(
  localSave: PlayerSave,
  cloud: CloudSavePayload,
  user: User,
  updatedAtIso?: string | null,
): PlayerSave {
  const mergedStats = { ...localSave.stats, ...(cloud.stats || {}) };
  const mergedWins = clampInt(mergedStats.wins ?? 0, 0, 1_000_000);
  const rawCloudStars = clampInt(cloud.grandmasterStars ?? localSave.grandmasterStars ?? 0, 0, 100_000);
  const wasSeeded = Boolean(cloud.grandmasterStarsSeeded ?? localSave.grandmasterStarsSeeded);
  const shouldSeedNow = !wasSeeded && cloud.rankPoints >= GRANDMASTER_MIN_POINTS;
  const resolvedStars = shouldSeedNow ? Math.max(rawCloudStars, mergedWins) : rawCloudStars;
  const resolvedSeeded = wasSeeded || shouldSeedNow;

  return {
    ...localSave,
    id: user.uid,
    isGuest: false,
    cloudLinkedEmail: user.email || localSave.cloudLinkedEmail,
    displayName: cloud.displayName || localSave.displayName,
    level: cloud.level,
    xp: cloud.xp,
    totalXp: cloud.totalXp,
    yosCoins: cloud.yosCoins,
    rankPoints: cloud.rankPoints,
    grandmasterStars: resolvedStars,
    grandmasterStarsSeeded: resolvedSeeded,
    hasPremiumPass: cloud.hasPremiumPass,
    claimedFreeTiers: Array.from(
      new Set([
        ...(Array.isArray(cloud.claimedFreeTiers) ? cloud.claimedFreeTiers : []),
        ...(Array.isArray(localSave.claimedFreeTiers) ? localSave.claimedFreeTiers : []),
      ]),
    ).slice(0, MAX_TIERS),
    claimedPremiumTiers: Array.from(
      new Set([
        ...(Array.isArray(cloud.claimedPremiumTiers) ? cloud.claimedPremiumTiers : []),
        ...(Array.isArray(localSave.claimedPremiumTiers) ? localSave.claimedPremiumTiers : []),
      ]),
    ).slice(0, MAX_TIERS),
    ownedCosmetics: (() => {
      const merged = Array.from(
        new Set([
          ...(Array.isArray(localSave.ownedCosmetics) ? localSave.ownedCosmetics.filter((id) => id.startsWith('pants_')) : []),
          ...(Array.isArray(cloud.ownedCosmetics) ? cloud.ownedCosmetics : []),
          ...(Array.isArray(localSave.ownedCosmetics) ? localSave.ownedCosmetics : []),
        ]),
      ).slice(0, MAX_COSMETICS);
      if (typeof localStorage !== 'undefined' && localStorage.getItem('yosbros_code_skins_cloud_purged_v1') !== '1') {
        localStorage.setItem('yosbros_code_skins_cloud_purged_v1', '1');
        return merged.filter((id) => !REDEEM_CODE_SKIN_IDS.has(id));
      }
      return merged;
    })(),
    equipped: {
      skinId: REDEEM_CODE_SKIN_IDS.has(cloud.equipped.skinId) ? 'skin_nova_vibe' : (cloud.equipped.skinId || localSave.equipped.skinId),
      pantsId: (cloud.equipped as { pantsId?: string }).pantsId || localSave.equipped.pantsId || 'pants_default',
      pickaxeId: REDEEM_CODE_SKIN_IDS.has(cloud.equipped.pickaxeId) ? 'pick_photon' : (cloud.equipped.pickaxeId || localSave.equipped.pickaxeId),
      gliderId: REDEEM_CODE_SKIN_IDS.has(cloud.equipped.gliderId) ? 'glider_comet' : (cloud.equipped.gliderId || localSave.equipped.gliderId),
      backblingId: REDEEM_CODE_SKIN_IDS.has(cloud.equipped.backblingId) ? 'back_wings_mini' : (cloud.equipped.backblingId || localSave.equipped.backblingId),
      emoteId: REDEEM_CODE_SKIN_IDS.has(cloud.equipped.emoteId) ? 'emote_victory_wave' : (cloud.equipped.emoteId || localSave.equipped.emoteId),
      wrapId: REDEEM_CODE_SKIN_IDS.has(cloud.equipped.wrapId) ? 'wrap_neon_violet' : (cloud.equipped.wrapId || localSave.equipped.wrapId),
      classId: (cloud.equipped.classId as PlayerSave['equipped']['classId']) || localSave.equipped.classId,
      custom: cloud.equipped.custom
        ? { ...(localSave.equipped.custom ?? {}), ...cloud.equipped.custom }
        : localSave.equipped.custom,
    },
    selectedMode: (cloud.selectedMode as PlayerSave['selectedMode']) || localSave.selectedMode,
    trainingSubMode: (cloud.trainingSubMode as PlayerSave['trainingSubMode']) || localSave.trainingSubMode,
    stats: mergedStats,
    settings: (() => {
      const merged = {
        ...localSave.settings,
        ...(cloud.settings || {}),
      };
      if (
        typeof localStorage !== 'undefined' &&
        localStorage.getItem('yosbros_uncap_fps_cloud_v2') !== '1'
      ) {
        localStorage.setItem('yosbros_uncap_fps_cloud_v2', '1');
        if (merged.targetFps === 60) merged.targetFps = 0;
      }
      return merged;
    })(),
    partyMembers: localSave.partyMembers.map((m) =>
      m.id === 'self'
        ? { ...m, name: cloud.displayName || m.name, skinId: cloud.equipped.skinId || m.skinId }
        : m,
    ),
    lastSavedAt: updatedAtIso || new Date().toISOString(),
  };
}
