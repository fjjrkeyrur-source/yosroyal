import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, NextFunction, Request, Response } from 'express';
import { appendAuditLog, getAdminDb, maskIp, saveAdminDb } from './adminDb.ts';
import type { StaffAccount } from './adminTypes.ts';
import {
  deliverExternalPartnerMail,
  getOwnerPartnerTarget,
  incrementPartnerExternalRedemption,
  listActivePartnersBasic,
} from './partnerProgram.ts';
import {
  getEconomySnapshotForPlayer,
  listEconomyPlayersBasic,
  registerEconomyPlayerSyncHook,
  unlockCosmeticAtomic,
  type BilingualText,
} from './primeEconomy.ts';

// ---------------------------------------------------------------------------
// PERSISTED TABLES (data/yos-yoskiro/*.json)
// ---------------------------------------------------------------------------
const YOSKIRO_DIR = path.resolve(process.cwd(), 'data', 'yos-yoskiro');

const FILES = {
  config: path.resolve(YOSKIRO_DIR, 'config.json'),
  owners: path.resolve(YOSKIRO_DIR, 'owners.json'),
  codes: path.resolve(YOSKIRO_DIR, 'codes.json'),
  redemptions: path.resolve(YOSKIRO_DIR, 'redemptions.json'),
  vaultRolls: path.resolve(YOSKIRO_DIR, 'vault_rolls.json'),
} as const;

export type YoskiroStyleId =
  | 'yoskiro_forbidden'
  | 'yoskiro_zero'
  | 'yoskiro_dark'
  | 'yoskiro_emperor';

export const YOSKIRO_SKIN_ID = 'skin_yoskiro';
export const YOSKIRO_QUEEN_SKIN_ID = 'skin_yoskiro_queen';
export const YOSKIRO_SKIN_IDS = [YOSKIRO_SKIN_ID, YOSKIRO_QUEEN_SKIN_ID];

export interface YoskiroStyleMeta {
  id: YoskiroStyleId;
  name: BilingualText;
  subtitle: BilingualText;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  glowColor: string;
}

export interface YoskiroCosmeticMeta {
  id: string;
  slot: 'skin' | 'backbling' | 'pickaxe' | 'glider' | 'emote' | 'wrap';
  name: BilingualText;
  description: BilingualText;
  accentColor: string;
}

export const YOSKIRO_STYLES: YoskiroStyleMeta[] = [
  {
    id: 'yoskiro_forbidden',
    name: { ar: 'YOSKIRO — الملك المحظور', en: 'YOSKIRO — FORBIDDEN KING' },
    subtitle: {
      ar: 'درع أسود وذهبي، عينان بنفسجيتان، وهالة ملكية.',
      en: 'Obsidian chrome & gold armor, violet slit eyes, royal crown aura.',
    },
    primaryColor: '#0b0b12',
    secondaryColor: '#d4af37',
    accentColor: '#a855f7',
    glowColor: '#e9d5ff',
  },
  {
    id: 'yoskiro_zero',
    name: { ar: 'YOSKIRO — الصفر المطلق', en: 'YOSKIRO — ABSOLUTE ZERO' },
    subtitle: {
      ar: 'درع فضي وأزرق جليدي، كريستالات متجمدة وتأثيرات باردة.',
      en: 'Silver & glacial ice-blue armor, frozen crystals and frost aura.',
    },
    primaryColor: '#0f172a',
    secondaryColor: '#cbd5e1',
    accentColor: '#38bdf8',
    glowColor: '#bae6fd',
  },
  {
    id: 'yoskiro_dark',
    name: { ar: 'YOSKIRO — الصعود المظلم', en: 'YOSKIRO — DARK ASCENSION' },
    subtitle: {
      ar: 'درع أسود بالكامل، عينان بنفسجيتان، عباءة مظلمة وطاقة خفية.',
      en: 'Full obsidian stealth plate, amethyst optics, shadow cloak.',
    },
    primaryColor: '#07070c',
    secondaryColor: '#1f162e',
    accentColor: '#9333ea',
    glowColor: '#d8b4fe',
  },
  {
    id: 'yoskiro_emperor',
    name: { ar: 'YOSKIRO — الإمبراطور الإلهي', en: 'YOSKIRO — GOD EMPEROR' },
    subtitle: {
      ar: 'درع أبيض وذهبي، تاج ضخم، شظايا كريستالية وهالة سماوية.',
      en: 'Pearl-white & royal gold armor, grand crown, celestial halo.',
    },
    primaryColor: '#f8fafc',
    secondaryColor: '#eab308',
    accentColor: '#fde047',
    glowColor: '#fef9c3',
  },
];

export const YOSKIRO_COLLECTION_ITEMS: YoskiroCosmeticMeta[] = [
  {
    id: 'skin_yoskiro',
    slot: 'skin',
    name: { ar: 'YOSKIRO — الملك المحظور', en: 'YOSKIRO — THE FORBIDDEN KING' },
    description: {
      ar: 'سكن أسطوري فريد (ONE OF ONE LEGEND) بـ 4 أنماط إلهية و8 حركات حصرية دون أي أفضلية قتالية.',
      en: 'One-of-one Ultra Secret Mythic outfit with 4 divine styles, 8 animations, and balanced hitbox.',
    },
    accentColor: '#a855f7',
  },
  {
    id: 'skin_yoskiro_queen',
    slot: 'skin',
    name: { ar: 'YOSKIRO — الملكة المحظورة (بنت)', en: 'YOSKIRO — THE FORBIDDEN QUEEN' },
    description: {
      ar: 'النسخة الأنثوية الملكية من YOSKIRO بدرع منحوت وتاج إمبراطوري مجنح وضفيرة بنفسجية و4 أنماط إلهية.',
      en: 'Female imperial counterpart of YOSKIRO with sculpted empress armor, winged tiara-crown, cosmic ponytail, and 4 divine styles.',
    },
    accentColor: '#c084fc',
  },
  {
    id: 'back_forbidden_heart',
    slot: 'backbling',
    name: { ar: 'القلب المحظور', en: 'FORBIDDEN HEART' },
    description: {
      ar: 'قلب كريستالي بنفسجي عائم محاط بحلقات ذهبية إمبراطورية.',
      en: 'Floating faceted violet crystal core framed by golden imperial rings.',
    },
    accentColor: '#c084fc',
  },
  {
    id: 'pick_kings_judgment',
    slot: 'pickaxe',
    name: { ar: 'حُكم الملك', en: "KING'S JUDGMENT" },
    description: {
      ar: 'أداة حصاد ملكية بحدّ كرومي أسود وشفرة طاقة بنفسجية-ذهبية.',
      en: 'Royal obsidian blade etched with gold filigree and violet plasma edge.',
    },
    accentColor: '#facc15',
  },
  {
    id: 'glider_throne_gods',
    slot: 'glider',
    name: { ar: 'عرش الآلهة', en: 'THRONE OF THE GODS' },
    description: {
      ar: 'مظلة عرش كوني طائر بأجنحة شظايا كريستالية وهالة ملكية.',
      en: 'Astral floating throne glider flanked by crystalline energy wings.',
    },
    accentColor: '#38bdf8',
  },
  {
    id: 'emote_yoskiro_ascension',
    slot: 'emote',
    name: { ar: 'صعود يوسكيرو', en: 'YOSKIRO ASCENSION' },
    description: {
      ar: 'رقصة تحول كريستالي مع هالة تاج ملكي وشظايا عائمة.',
      en: 'Signature crystalline ascension emote with hovering crown rings.',
    },
    accentColor: '#d946ef',
  },
  {
    id: 'wrap_forbidden_matrix',
    slot: 'wrap',
    name: { ar: 'المصفوفة المحظورة', en: 'FORBIDDEN MATRIX' },
    description: {
      ar: 'غلاف أسلحة أسود كرومي بخطوط ذهبية ونبض بنفسجي متوهج.',
      en: 'Obsidian chrome weapon wrap with gold seams and violet pulse.',
    },
    accentColor: '#a855f7',
  },
];

export interface YoskiroConfig {
  enabled: boolean;
  eventActive: boolean;
  releaseDate: string;
  vaultDropRatePercent: number; // default 0.01 (1 in 10,000)
  vaultCooldownSec: number; // free optional trial cooldown
  enabledStyles: YoskiroStyleId[];
  enabledCosmetics: string[];
  updatedAt: string;
}

export interface YoskiroOwnerRecord {
  playerId: string;
  displayName: string;
  source: 'code' | 'admin_grant' | 'vault_001' | 'event_reward';
  cosmeticIds: string[];
  unlockedAt: string;
}

export type YoskiroCodeStatus = 'active' | 'redeemed' | 'expired' | 'revoked';

export interface YoskiroCodeRecord {
  id: string;
  code: string; // YKING-XXXX-XXXX-XXXX
  grantMode: 'full_collection' | 'skin_only';
  assignedPlayerId: string | null;
  assignedDisplayName: string | null;
  maxUses: number;
  usesUsed: number;
  status: YoskiroCodeStatus;
  disabled: boolean;
  createdAt: string;
  expiresAt: string;
  createdBy: string;
  mailDeliveredAt: string | null;
  lastRedeemedAt: string | null;
  lastRedeemedBy: string | null;
}

export interface YoskiroRedemptionRecord {
  id: string;
  codeId: string;
  code: string;
  playerId: string;
  displayName: string;
  grantMode: 'full_collection' | 'skin_only';
  cosmeticIds: string[];
  redeemedAt: string;
  ipMasked: string;
}

export interface YoskiroVaultRollRecord {
  id: string;
  playerId: string;
  displayName: string;
  rollValue: number; // 0..9999 (0 = win at 0.01%)
  threshold: number; // 1 for 0.01%
  won: boolean;
  rolledAt: string;
}

interface YoskiroStore {
  config: YoskiroConfig;
  owners: YoskiroOwnerRecord[];
  codes: YoskiroCodeRecord[];
  redemptions: YoskiroRedemptionRecord[];
  vaultRolls: YoskiroVaultRollRecord[];
}

const ALL_STYLE_IDS: YoskiroStyleId[] = YOSKIRO_STYLES.map((s) => s.id);
const ALL_COSMETIC_IDS: string[] = YOSKIRO_COLLECTION_ITEMS.map((c) => c.id);

const DEFAULT_CONFIG: YoskiroConfig = {
  enabled: true,
  eventActive: true,
  releaseDate: '2026-12-24T00:00:00.000Z',
  vaultDropRatePercent: 0.01,
  vaultCooldownSec: 60,
  enabledStyles: [...ALL_STYLE_IDS],
  enabledCosmetics: [...ALL_COSMETIC_IDS],
  updatedAt: new Date().toISOString(),
};

// ---------------------------------------------------------------------------
// STORAGE HELPERS & MUTEX
// ---------------------------------------------------------------------------
function ensureDir(): void {
  if (!fs.existsSync(YOSKIRO_DIR)) fs.mkdirSync(YOSKIRO_DIR, { recursive: true });
}

function readJson<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  ensureDir();
  const tmp = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

let cachedStore: YoskiroStore | null = null;
let actionLock = false;

function persist(store: YoskiroStore, keys?: Array<keyof typeof FILES>): void {
  const target = keys ?? (Object.keys(FILES) as Array<keyof typeof FILES>);
  for (const k of target) {
    if (k === 'config') writeJsonAtomic(FILES.config, store.config);
    else if (k === 'owners') writeJsonAtomic(FILES.owners, store.owners);
    else if (k === 'codes') writeJsonAtomic(FILES.codes, store.codes);
    else if (k === 'redemptions') writeJsonAtomic(FILES.redemptions, store.redemptions);
    else if (k === 'vaultRolls') writeJsonAtomic(FILES.vaultRolls, store.vaultRolls);
  }
}

function cleanStr(v: unknown, max = 160): string {
  return typeof v === 'string' ? v.trim().replace(/[<>]/g, '').slice(0, max) : '';
}

function makeYoskiroCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(12);
  let raw = '';
  for (let i = 0; i < 12; i++) {
    raw += alphabet[bytes[i] % alphabet.length];
  }
  return `YKING-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

function generateUniqueCode(store: YoskiroStore): string {
  let code = makeYoskiroCode();
  while (store.codes.some((c) => c.code === code)) {
    code = makeYoskiroCode();
  }
  return code;
}

function computeCodeStatus(c: YoskiroCodeRecord): YoskiroCodeStatus {
  if (c.disabled || c.status === 'revoked') return 'revoked';
  if (c.usesUsed >= c.maxUses || c.status === 'redeemed') return 'redeemed';
  if (new Date(c.expiresAt).getTime() <= Date.now()) return 'expired';
  return 'active';
}

function syncCodeStatuses(store: YoskiroStore): boolean {
  let changed = false;
  for (const c of store.codes) {
    const next = computeCodeStatus(c);
    if (next !== c.status) {
      c.status = next;
      changed = true;
    }
  }
  return changed;
}

function loadStore(): YoskiroStore {
  if (cachedStore) return cachedStore;
  ensureDir();
  const rawConfig = readJson<Partial<YoskiroConfig>>(FILES.config, {});
  const config: YoskiroConfig = {
    enabled: typeof rawConfig.enabled === 'boolean' ? rawConfig.enabled : DEFAULT_CONFIG.enabled,
    eventActive: typeof rawConfig.eventActive === 'boolean' ? rawConfig.eventActive : DEFAULT_CONFIG.eventActive,
    releaseDate: typeof rawConfig.releaseDate === 'string' && rawConfig.releaseDate ? rawConfig.releaseDate : DEFAULT_CONFIG.releaseDate,
    vaultDropRatePercent:
      typeof rawConfig.vaultDropRatePercent === 'number' &&
      rawConfig.vaultDropRatePercent >= 0.001 &&
      rawConfig.vaultDropRatePercent <= 100
        ? rawConfig.vaultDropRatePercent
        : DEFAULT_CONFIG.vaultDropRatePercent,
    vaultCooldownSec:
      typeof rawConfig.vaultCooldownSec === 'number' && rawConfig.vaultCooldownSec >= 5 && rawConfig.vaultCooldownSec <= 86400
        ? Math.trunc(rawConfig.vaultCooldownSec)
        : DEFAULT_CONFIG.vaultCooldownSec,
    enabledStyles: Array.isArray(rawConfig.enabledStyles)
      ? rawConfig.enabledStyles.filter((s): s is YoskiroStyleId => ALL_STYLE_IDS.includes(s as YoskiroStyleId))
      : [...ALL_STYLE_IDS],
    enabledCosmetics: Array.isArray(rawConfig.enabledCosmetics)
      ? rawConfig.enabledCosmetics.filter((id): id is string => ALL_COSMETIC_IDS.includes(id))
      : [...ALL_COSMETIC_IDS],
    updatedAt: typeof rawConfig.updatedAt === 'string' ? rawConfig.updatedAt : DEFAULT_CONFIG.updatedAt,
  };
  if (config.enabledStyles.length === 0) config.enabledStyles = ['yoskiro_forbidden'];
  if (!config.enabledCosmetics.includes(YOSKIRO_SKIN_ID)) config.enabledCosmetics.unshift(YOSKIRO_SKIN_ID);
  if (!config.enabledCosmetics.includes(YOSKIRO_QUEEN_SKIN_ID)) {
    const idx = config.enabledCosmetics.indexOf(YOSKIRO_SKIN_ID);
    config.enabledCosmetics.splice(idx >= 0 ? idx + 1 : 0, 0, YOSKIRO_QUEEN_SKIN_ID);
  }

  const store: YoskiroStore = {
    config,
    owners: readJson<YoskiroOwnerRecord[]>(FILES.owners, []),
    codes: readJson<YoskiroCodeRecord[]>(FILES.codes, []),
    redemptions: readJson<YoskiroRedemptionRecord[]>(FILES.redemptions, []),
    vaultRolls: readJson<YoskiroVaultRollRecord[]>(FILES.vaultRolls, []),
  };
  for (const owner of store.owners) {
    if (
      owner.cosmeticIds.includes(YOSKIRO_SKIN_ID) &&
      !owner.cosmeticIds.includes(YOSKIRO_QUEEN_SKIN_ID)
    ) {
      owner.cosmeticIds.push(YOSKIRO_QUEEN_SKIN_ID);
      unlockCosmeticAtomic({
        playerId: owner.playerId,
        cosmeticId: YOSKIRO_QUEEN_SKIN_ID,
        sourceId: 'yoskiro_queen_sync',
        idempotencyKey: `yk_queen_sync_${owner.playerId}`,
      });
    }
  }
  syncCodeStatuses(store);
  persist(store);
  cachedStore = store;
  return store;
}

function grantYoskiroCosmetics(
  store: YoskiroStore,
  params: {
    playerId: string;
    displayName: string;
    cosmeticIds: string[];
    source: YoskiroOwnerRecord['source'];
    sourceId: string;
  },
): { unlockedNow: string[]; alreadyOwnedAll: boolean } {
  const unlockedNow: string[] = [];
  for (const cosmeticId of params.cosmeticIds) {
    const res = unlockCosmeticAtomic({
      playerId: params.playerId,
      cosmeticId,
      sourceId: params.sourceId,
      idempotencyKey: `yk_${params.sourceId}_${params.playerId}_${cosmeticId}`,
    });
    if (!res.alreadyOwned) {
      unlockedNow.push(cosmeticId);
    }
  }

  const now = new Date().toISOString();
  let owner = store.owners.find((o) => o.playerId === params.playerId);
  if (!owner) {
    owner = {
      playerId: params.playerId,
      displayName: params.displayName || params.playerId,
      source: params.source,
      cosmeticIds: [...params.cosmeticIds],
      unlockedAt: now,
    };
    store.owners.unshift(owner);
  } else {
    owner.displayName = params.displayName || owner.displayName;
    for (const cid of params.cosmeticIds) {
      if (!owner.cosmeticIds.includes(cid)) owner.cosmeticIds.push(cid);
    }
  }
  return { unlockedNow, alreadyOwnedAll: unlockedNow.length === 0 };
}

const DIRECT_YOSKIRO_EMAIL_GRANTS: Array<{
  email: string;
  grantMode: 'full_collection' | 'skin_only';
  note: string;
}> = [
  {
    email: 'zxcvxc1208@gmail.com',
    grantMode: 'full_collection',
    note: 'Direct authorized YOSKIRO skin gift to zxcvxc1208@gmail.com',
  },
];

export function ensureYoskiroDirectEmailGrants(
  playerId: string,
  email?: string,
  displayName?: string,
): boolean {
  const normalized = (email || '').trim().toLowerCase();
  if (!playerId || !normalized) return false;
  const entry = DIRECT_YOSKIRO_EMAIL_GRANTS.find((g) => g.email === normalized);
  if (!entry) return false;

  const store = loadStore();
  const cosmeticIds = entry.grantMode === 'skin_only' ? [...YOSKIRO_SKIN_IDS] : [...ALL_COSMETIC_IDS];
  const res = grantYoskiroCosmetics(store, {
    playerId,
    displayName: displayName || playerId,
    cosmeticIds,
    source: 'admin_grant',
    sourceId: `yoskiro_direct_${entry.email}`,
  });

  if (res.unlockedNow.length > 0) {
    persist(store, ['owners']);
    const db = getAdminDb();
    appendAuditLog(db, {
      actorUsername: 'OWNER',
      actorRole: 'SYSTEM',
      action: 'YOSKIRO_DIRECT_EMAIL_GIFT',
      targetAccount: `${playerId} (${entry.email})`,
      beforeValue: 'locked',
      afterValue: `unlocked (${cosmeticIds.length} items)`,
      reason: entry.note,
      result: 'SUCCESS',
      ipMasked: 'internal',
    });
    saveAdminDb(db);
    return true;
  }
  return false;
}

function getCallerOwnership(store: YoskiroStore, playerId: string): string[] {
  if (!playerId) return [];
  const owner = store.owners.find((o) => o.playerId === playerId);
  const econ = getEconomySnapshotForPlayer(playerId);
  const set = new Set<string>([
    ...(owner?.cosmeticIds ?? []),
    ...(econ?.unlockedCosmetics?.filter((id) => ALL_COSMETIC_IDS.includes(id)) ?? []),
  ]);
  return Array.from(set);
}

// ---------------------------------------------------------------------------
// ROUTE REGISTRATION
// ---------------------------------------------------------------------------
export function registerYoskiroRoutes(
  app: Express,
  helpers: {
    getClientIp: (req: Request) => string;
    requireAdmin: (
      permission: string,
      opts?: { requireReason?: boolean; requireConfirm?: boolean },
    ) => (req: Request, res: Response, next: NextFunction) => void;
    getAdminStaff: (req: Request) => StaffAccount | undefined;
  },
): void {
  loadStore();
  for (const p of listEconomyPlayersBasic()) {
    if (p.email) ensureYoskiroDirectEmailGrants(p.playerId, p.email, p.displayName);
  }
  registerEconomyPlayerSyncHook((playerId, email, displayName) => {
    ensureYoskiroDirectEmailGrants(playerId, email, displayName);
  });

  // ---------------- PUBLIC OVERVIEW (NO CODES EXPOSED!) ----------------
  app.get('/api/yoskiro/overview', (req: Request, res: Response) => {
    const store = loadStore();
    const playerId = cleanStr(req.query.playerId, 80);
    const queryEmail = cleanStr(req.query.email, 120);
    if (playerId) {
      const known = listEconomyPlayersBasic().find((p) => p.playerId === playerId);
      const emailToCheck = queryEmail || known?.email;
      if (emailToCheck) {
        ensureYoskiroDirectEmailGrants(playerId, emailToCheck, known?.displayName);
      }
    }
    const ownedCosmeticIds = playerId ? getCallerOwnership(store, playerId) : [];

    const lastRoll = playerId
      ? store.vaultRolls.find((r) => r.playerId === playerId)
      : undefined;
    const cooldownMs = store.config.vaultCooldownSec * 1000;
    const nextRollAt = lastRoll
      ? Math.max(0, new Date(lastRoll.rolledAt).getTime() + cooldownMs)
      : 0;
    const playerRollCount = playerId
      ? store.vaultRolls.filter((r) => r.playerId === playerId).length
      : 0;

    res.json({
      rarity: 'ULTRA SECRET MYTHIC',
      classification: 'ONE OF ONE LEGEND',
      config: store.config,
      styles: YOSKIRO_STYLES.map((s) => ({
        ...s,
        enabled: store.config.enabledStyles.includes(s.id),
      })),
      collection: YOSKIRO_COLLECTION_ITEMS.map((c) => ({
        ...c,
        enabled: store.config.enabledCosmetics.includes(c.id),
        owned: ownedCosmeticIds.includes(c.id),
      })),
      ownerCount: store.owners.length,
      totalVaultRolls: store.vaultRolls.length,
      player: {
        ownsSkin:
          ownedCosmeticIds.includes(YOSKIRO_SKIN_ID) ||
          ownedCosmeticIds.includes('skin_yoskiro_queen'),
        ownedCosmeticIds,
        rollCount: playerRollCount,
        nextRollAtMs: nextRollAt,
      },
      disclosure: {
        vaultDropRatePercent: store.config.vaultDropRatePercent,
        oddsFraction: `1 in ${Math.round(100 / Math.max(0.001, store.config.vaultDropRatePercent)).toLocaleString()}`,
        randomPurchaseRequired: false,
        combatAdvantage: false,
        hitboxBalanced: { radius: 0.42, height: 1.92 },
        alternativePaths: [
          {
            id: 'season_achievement',
            title: { ar: 'إنجاز موسمي أسطوري', en: 'Legendary Seasonal Achievement' },
            detail: { ar: 'تحقيق متطلبات الموسم الكاملة دون شراء عشوائي.', en: 'Complete peak seasonal mastery milestones.' },
          },
          {
            id: 'limited_event',
            title: { ar: 'فعالية محدودة عالمية', en: 'Limited Global Event' },
            detail: { ar: 'المشاركة وإتمام تحديات حدث YOSKIRO.', en: 'Clear the official YOSKIRO limited-time event.' },
          },
          {
            id: 'secret_mission',
            title: { ar: 'مهمة سرية مخفية', en: 'Hidden Secret Mission' },
            detail: { ar: 'حل ألغاز الخريطة وإتمام المهمة الملكية.', en: 'Discover and complete the hidden royal contract.' },
          },
          {
            id: 'tournament_reward',
            title: { ar: 'جائزة بطولة رسمية', en: 'Official Tournament Reward' },
            detail: { ar: 'الفوز في إحدى بطولات YOSBROS المعتمدة.', en: 'Claim victory in an official YOSBROS championship.' },
          },
          {
            id: 'exclusive_code',
            title: { ar: 'كود استرداد حصري (YKING)', en: 'Exclusive YKING Redeem Code' },
            detail: { ar: 'أكواد رسمية صادرة من إدارة YOSBROS فقط.', en: 'Single-use server-issued codes granted by staff.' },
          },
        ],
      },
    });
  });

  // ---------------- ATOMIC EXCLUSIVE CODE REDEMPTION ----------------
  app.post('/api/yoskiro/redeem', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, 80);
    const displayName = cleanStr(req.body?.displayName, 48) || playerId;
    const rawCode = cleanStr(req.body?.code, 64).toUpperCase();

    if (!playerId || !rawCode) {
      res.status(400).json({
        error: 'INVALID_CODE',
        message: { ar: 'أدخل كود YKING صالح للاسترداد.', en: 'Enter a valid YKING redeem code.' },
      });
      return;
    }

    if (actionLock) {
      res.status(409).json({
        error: 'BUSY',
        message: { ar: 'جارٍ التحقق من الكود، حاول بعد لحظة.', en: 'Redemption in progress, retry shortly.' },
      });
      return;
    }

    actionLock = true;
    try {
      const store = loadStore();
      if (!store.config.enabled) {
        res.status(403).json({
          error: 'YOSKIRO_DISABLED',
          message: { ar: 'تم إيقاف سكن YOSKIRO مؤقتاً من الإدارة.', en: 'YOSKIRO is currently disabled by staff.' },
        });
        return;
      }

      syncCodeStatuses(store);
      const rec = store.codes.find((c) => c.code.toUpperCase() === rawCode);
      if (!rec) {
        res.status(404).json({
          error: 'INVALID_CODE',
          message: { ar: 'INVALID CODE: كود YOSKIRO غير صالح.', en: 'INVALID CODE: YOSKIRO code not found.' },
        });
        return;
      }
      if (rec.disabled || rec.status === 'revoked') {
        res.status(410).json({
          error: 'REVOKED',
          message: { ar: 'تم تعطيل هذا الكود من الإدارة.', en: 'This code has been disabled.' },
        });
        return;
      }
      if (rec.assignedPlayerId && rec.assignedPlayerId !== playerId) {
        res.status(403).json({
          error: 'WRONG_OWNER',
          message: {
            ar: 'هذا الكود مخصص لحساب لاعب آخر فقط.',
            en: 'This code is bound to another account.',
          },
        });
        return;
      }
      if (new Date(rec.expiresAt).getTime() <= Date.now()) {
        rec.status = 'expired';
        persist(store, ['codes']);
        res.status(410).json({
          error: 'EXPIRED',
          message: { ar: 'انتهت صلاحية هذا الكود.', en: 'This code has expired.' },
        });
        return;
      }
      if (rec.usesUsed >= rec.maxUses || rec.status === 'redeemed') {
        res.status(409).json({
          error: 'ALREADY_USED',
          message: { ar: 'تم استخدام هذا الكود مسبقاً.', en: 'This code has already been redeemed.' },
        });
        return;
      }

      const cosmeticIds =
        rec.grantMode === 'skin_only'
          ? [...YOSKIRO_SKIN_IDS]
          : store.config.enabledCosmetics.length > 0
            ? [...store.config.enabledCosmetics]
            : [...ALL_COSMETIC_IDS];

      const grant = grantYoskiroCosmetics(store, {
        playerId,
        displayName,
        cosmeticIds,
        source: 'code',
        sourceId: `yoskiro_code_${rec.id}`,
      });

      if (grant.alreadyOwnedAll) {
        persist(store, ['owners']);
        res.status(409).json({
          error: 'ALREADY_OWNED',
          message: {
            ar: 'مجموعة YOSKIRO موجودة بالفعل في حسابك.',
            en: 'You already own this YOSKIRO collection.',
          },
        });
        return;
      }

      const now = new Date().toISOString();
      const db = getAdminDb();
      const ipMasked = maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps);

      rec.usesUsed += 1;
      rec.lastRedeemedAt = now;
      rec.lastRedeemedBy = playerId;
      if (rec.usesUsed >= rec.maxUses) rec.status = 'redeemed';

      store.redemptions.unshift({
        id: `ykred_${crypto.randomBytes(6).toString('hex')}`,
        codeId: rec.id,
        code: rec.code,
        playerId,
        displayName,
        grantMode: rec.grantMode,
        cosmeticIds,
        redeemedAt: now,
        ipMasked,
      });
      if (store.redemptions.length > 2000) store.redemptions.length = 2000;

      persist(store, ['codes', 'owners', 'redemptions']);
      incrementPartnerExternalRedemption(playerId, YOSKIRO_SKIN_ID, rec.id);

      appendAuditLog(db, {
        actorUsername: displayName,
        actorRole: 'SYSTEM',
        action: 'YOSKIRO_CODE_REDEEMED',
        targetAccount: `${playerId} -> ${rec.grantMode}`,
        beforeValue: 'locked',
        afterValue: `unlocked (${cosmeticIds.length} items)`,
        reason: `Redeemed YOSKIRO code ${rec.id}`,
        result: 'SUCCESS',
        ipMasked,
      });
      saveAdminDb(db);

      res.json({
        ok: true,
        unlockedCosmeticIds: cosmeticIds,
        grantMode: rec.grantMode,
        ownerCount: store.owners.length,
        message: {
          ar: '👑 تم فتح YOSKIRO — الملك المحظور في حسابك بنجاح!',
          en: '👑 YOSKIRO — THE FORBIDDEN KING unlocked!',
        },
        economySnapshot: getEconomySnapshotForPlayer(playerId),
      });
    } finally {
      actionLock = false;
    }
  });

  // ---------------- OPTIONAL FREE TRANSPARENT 0.01% VAULT TRIAL ----------------
  app.post('/api/yoskiro/vault-open', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, 80);
    const displayName = cleanStr(req.body?.displayName, 48) || playerId || 'Guest';

    if (!playerId) {
      res.status(400).json({
        error: 'PLAYER_REQUIRED',
        message: { ar: 'معرف اللاعب مطلوب.', en: 'Player ID is required.' },
      });
      return;
    }

    if (actionLock) {
      res.status(409).json({
        error: 'BUSY',
        message: { ar: 'جارٍ معالجة المحاولة.', en: 'Roll in progress.' },
      });
      return;
    }

    actionLock = true;
    try {
      const store = loadStore();
      if (!store.config.enabled || !store.config.eventActive) {
        res.status(403).json({
          error: 'VAULT_CLOSED',
          message: {
            ar: 'صندوق الفعالية مغلق حالياً.',
            en: 'The optional event vault is currently closed.',
          },
        });
        return;
      }

      const lastRoll = store.vaultRolls.find((r) => r.playerId === playerId);
      const cooldownMs = store.config.vaultCooldownSec * 1000;
      if (lastRoll) {
        const elapsed = Date.now() - new Date(lastRoll.rolledAt).getTime();
        if (elapsed < cooldownMs) {
          const waitSec = Math.ceil((cooldownMs - elapsed) / 1000);
          res.status(429).json({
            error: 'COOLDOWN',
            waitSec,
            nextRollAtMs: new Date(lastRoll.rolledAt).getTime() + cooldownMs,
            message: {
              ar: `المحاولة المجانية التالية متاحة خلال ${waitSec} ثانية.`,
              en: `Next free trial roll available in ${waitSec}s.`,
            },
          });
          return;
        }
      }

      // True server-authoritative cryptographic roll out of 100,000 for 0.001% precision
      const scale = 100000;
      const threshold = Math.max(1, Math.round((store.config.vaultDropRatePercent / 100) * scale));
      const rollValue = crypto.randomInt(0, scale);
      const won = rollValue < threshold;
      const now = new Date().toISOString();

      const rollRec: YoskiroVaultRollRecord = {
        id: `ykroll_${crypto.randomBytes(5).toString('hex')}`,
        playerId,
        displayName,
        rollValue,
        threshold,
        won,
        rolledAt: now,
      };
      store.vaultRolls.unshift(rollRec);
      if (store.vaultRolls.length > 5000) store.vaultRolls.length = 5000;

      let unlockedCosmeticIds: string[] = [];
      let economySnapshot = getEconomySnapshotForPlayer(playerId);

      if (won) {
        unlockedCosmeticIds =
          store.config.enabledCosmetics.length > 0
            ? [...store.config.enabledCosmetics]
            : [...ALL_COSMETIC_IDS];
        grantYoskiroCosmetics(store, {
          playerId,
          displayName,
          cosmeticIds: unlockedCosmeticIds,
          source: 'vault_001',
          sourceId: `yoskiro_vault_${rollRec.id}`,
        });
        economySnapshot = getEconomySnapshotForPlayer(playerId);

        const db = getAdminDb();
        appendAuditLog(db, {
          actorUsername: displayName,
          actorRole: 'SYSTEM',
          action: 'YOSKIRO_VAULT_001_WON',
          targetAccount: playerId,
          beforeValue: `roll=${rollValue}/${scale}`,
          afterValue: `won=true (<${threshold})`,
          reason: `Transparent ${store.config.vaultDropRatePercent}% vault win`,
          result: 'SUCCESS',
          ipMasked: maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps),
        });
        saveAdminDb(db);
        persist(store, ['owners', 'vaultRolls']);
      } else {
        persist(store, ['vaultRolls']);
      }

      res.json({
        ok: true,
        won,
        rollValue,
        scale,
        threshold,
        dropRatePercent: store.config.vaultDropRatePercent,
        nextRollAtMs: Date.now() + cooldownMs,
        unlockedCosmeticIds,
        ownerCount: store.owners.length,
        totalVaultRolls: store.vaultRolls.length,
        economySnapshot,
        message: won
          ? {
              ar: 'مستحيل!! ربحت YOSKIRO — الملك المحظور بنسبة 0.01%!',
              en: 'LEGENDARY! You pulled YOSKIRO — THE FORBIDDEN KING (0.01%)!',
            }
          : {
              ar: `نتيجة المحاولة: ${(rollValue + 1).toLocaleString()} / ${scale.toLocaleString()} — لم يُفتح الصندوق هذه المرة (النسبة الشفافة ${store.config.vaultDropRatePercent}%).`,
              en: `Roll result: ${(rollValue + 1).toLocaleString()} / ${scale.toLocaleString()} — No drop this time (transparent ${store.config.vaultDropRatePercent}% odds).`,
            },
      });
    } finally {
      actionLock = false;
    }
  });

  // ---------------------------------------------------------------------------
  // GOD ADMIN — YOSKIRO CONTROL (/api/admin/yoskiro/*)
  // ---------------------------------------------------------------------------
  app.get('/api/admin/yoskiro/overview', helpers.requireAdmin('dashboard.read'), (_req: Request, res: Response) => {
    const store = loadStore();
    if (syncCodeStatuses(store)) persist(store, ['codes']);
    res.json({
      config: store.config,
      styles: YOSKIRO_STYLES,
      collection: YOSKIRO_COLLECTION_ITEMS,
      stats: {
        realOwners: store.owners.length,
        activeCodes: store.codes.filter((c) => computeCodeStatus(c) === 'active').length,
        redeemedCodes: store.codes.filter((c) => computeCodeStatus(c) === 'redeemed').length,
        totalCodes: store.codes.length,
        totalRedemptions: store.redemptions.length,
        totalVaultRolls: store.vaultRolls.length,
        vaultWins: store.vaultRolls.filter((r) => r.won).length,
      },
      owners: store.owners.slice(0, 200),
      codes: store.codes.slice(0, 200),
      redemptions: store.redemptions.slice(0, 120),
      knownPlayers: listEconomyPlayersBasic(),
      activePartners: listActivePartnersBasic(),
      ownerTarget: getOwnerPartnerTarget(),
    });
  });

  app.put('/api/admin/yoskiro/config', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
    const staff = helpers.getAdminStaff(req);
    const store = loadStore();
    const b = req.body ?? {};
    const prev = JSON.stringify(store.config);

    if (typeof b.enabled === 'boolean') store.config.enabled = b.enabled;
    if (typeof b.eventActive === 'boolean') store.config.eventActive = b.eventActive;
    if (typeof b.releaseDate === 'string' && b.releaseDate.trim()) {
      const parsed = Date.parse(b.releaseDate.trim());
      if (!Number.isNaN(parsed)) {
        store.config.releaseDate = new Date(parsed).toISOString();
      }
    }
    if (typeof b.vaultDropRatePercent === 'number' && Number.isFinite(b.vaultDropRatePercent)) {
      store.config.vaultDropRatePercent = Math.max(0.001, Math.min(100, b.vaultDropRatePercent));
    }
    if (typeof b.vaultCooldownSec === 'number' && Number.isFinite(b.vaultCooldownSec)) {
      store.config.vaultCooldownSec = Math.max(5, Math.min(86400, Math.trunc(b.vaultCooldownSec)));
    }
    if (Array.isArray(b.enabledStyles)) {
      const clean = b.enabledStyles.filter((s: unknown): s is YoskiroStyleId =>
        ALL_STYLE_IDS.includes(s as YoskiroStyleId),
      );
      store.config.enabledStyles = clean.length > 0 ? clean : ['yoskiro_forbidden'];
    }
    if (Array.isArray(b.enabledCosmetics)) {
      const clean = b.enabledCosmetics.filter((id: unknown): id is string =>
        ALL_COSMETIC_IDS.includes(id as string),
      );
      if (!clean.includes(YOSKIRO_SKIN_ID)) clean.unshift(YOSKIRO_SKIN_ID);
      if (!clean.includes(YOSKIRO_QUEEN_SKIN_ID)) clean.splice(1, 0, YOSKIRO_QUEEN_SKIN_ID);
      store.config.enabledCosmetics = clean;
    }
    store.config.updatedAt = new Date().toISOString();
    persist(store, ['config']);

    const db = getAdminDb();
    appendAuditLog(db, {
      actorUsername: staff?.username || 'ADMIN',
      actorRole: staff?.role || 'ADMIN',
      action: 'YOSKIRO_CONFIG_UPDATED',
      targetAccount: YOSKIRO_SKIN_ID,
      beforeValue: prev.slice(0, 140),
      afterValue: JSON.stringify(store.config).slice(0, 140),
      reason: 'Admin updated YOSKIRO controls',
      result: 'SUCCESS',
      ipMasked: maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);

    res.json({ ok: true, config: store.config });
  });

  app.post('/api/admin/yoskiro/grant', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
    const staff = helpers.getAdminStaff(req);
    const store = loadStore();
    const playerId = cleanStr(req.body?.playerId, 80);
    const grantMode: 'full_collection' | 'skin_only' =
      req.body?.grantMode === 'skin_only' ? 'skin_only' : 'full_collection';

    if (!playerId) {
      res.status(400).json({ error: 'PLAYER_ID_REQUIRED' });
      return;
    }

    const ownerTarget = getOwnerPartnerTarget();
    const known = listEconomyPlayersBasic().find((p) => p.playerId === playerId);
    const displayName =
      cleanStr(req.body?.displayName, 48) ||
      known?.displayName ||
      (playerId === ownerTarget.playerId ? ownerTarget.displayName : playerId);

    const cosmeticIds =
      grantMode === 'skin_only' ? [...YOSKIRO_SKIN_IDS] : [...ALL_COSMETIC_IDS];

    const result = grantYoskiroCosmetics(store, {
      playerId,
      displayName,
      cosmeticIds,
      source: 'admin_grant',
      sourceId: `yoskiro_admin_${Date.now()}`,
    });
    persist(store, ['owners']);

    const db = getAdminDb();
    appendAuditLog(db, {
      actorUsername: staff?.username || 'ADMIN',
      actorRole: staff?.role || 'ADMIN',
      action: 'YOSKIRO_ADMIN_GRANT',
      targetAccount: `${playerId} (${displayName})`,
      beforeValue: result.alreadyOwnedAll ? 'owned' : 'locked',
      afterValue: `${grantMode} (${cosmeticIds.length} items)`,
      reason: 'Direct staff grant of YOSKIRO Forbidden King',
      result: 'SUCCESS',
      ipMasked: maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);

    res.json({
      ok: true,
      grantedCosmetics: cosmeticIds,
      alreadyOwnedAll: result.alreadyOwnedAll,
      ownerCount: store.owners.length,
    });
  });

  app.post('/api/admin/yoskiro/codes/generate', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
    const staff = helpers.getAdminStaff(req);
    const store = loadStore();
    const grantMode: 'full_collection' | 'skin_only' =
      req.body?.grantMode === 'skin_only' ? 'skin_only' : 'full_collection';
    const assignedPlayerId = cleanStr(req.body?.assignedPlayerId, 80) || null;
    const expiryDays = Math.max(1, Math.min(365, Math.trunc(Number(req.body?.expiryDays ?? 30))));
    const maxUses = Math.max(1, Math.min(100, Math.trunc(Number(req.body?.maxUses ?? 1))));
    const sendToPartnerMail = Boolean(req.body?.sendToPartnerMail);

    const ownerTarget = getOwnerPartnerTarget();
    const known = assignedPlayerId
      ? listEconomyPlayersBasic().find((p) => p.playerId === assignedPlayerId) ??
        (assignedPlayerId === ownerTarget.playerId ? { displayName: ownerTarget.displayName } : null)
      : null;

    const rec: YoskiroCodeRecord = {
      id: `ykc_${crypto.randomBytes(6).toString('hex')}`,
      code: generateUniqueCode(store),
      grantMode,
      assignedPlayerId,
      assignedDisplayName: known?.displayName ?? (assignedPlayerId ? assignedPlayerId : null),
      maxUses,
      usesUsed: 0,
      status: 'active',
      disabled: false,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000).toISOString(),
      createdBy: staff?.username || 'ADMIN',
      mailDeliveredAt: null,
      lastRedeemedAt: null,
      lastRedeemedBy: null,
    };

    let mailed = false;
    if (sendToPartnerMail) {
      const targetPlayer = rec.assignedPlayerId ?? ownerTarget.playerId;
      const msg = deliverExternalPartnerMail({
        playerId: targetPlayer,
        messageType: 'MYTHIC SKIN CODE',
        subject: {
          ar: '👑 YOSKIRO — الملك المحظور (كود حصري)',
          en: '👑 YOSKIRO — THE FORBIDDEN KING (Exclusive Code)',
        },
        body: {
          ar:
            grantMode === 'full_collection'
              ? 'يفتح مجموعة YOSKIRO الكاملة (السكن + القلب المحظور + حُكم الملك + عرش الآلهة + رقصة الصعود + الغلاف).'
              : 'يفتح سكن YOSKIRO — الملك المحظور بجميع أنماطه الإلهية الأربعة.',
          en:
            grantMode === 'full_collection'
              ? 'Unlocks the complete YOSKIRO Forbidden Collection (6 exclusive cosmetics).'
              : 'Unlocks YOSKIRO — THE FORBIDDEN KING with all 4 divine styles.',
        },
        code: rec.code,
        codeId: rec.id,
        cosmeticId: YOSKIRO_SKIN_ID,
        rarity: 'exclusive',
        accent: '#a855f7',
        expiresAt: rec.expiresAt,
        actor: staff?.username || 'YOSKIRO VAULT',
      });
      if (msg) {
        rec.mailDeliveredAt = msg.sentAt;
        mailed = true;
      }
    }

    store.codes.unshift(rec);
    persist(store, ['codes']);

    const db = getAdminDb();
    appendAuditLog(db, {
      actorUsername: staff?.username || 'ADMIN',
      actorRole: staff?.role || 'ADMIN',
      action: 'YOSKIRO_CODE_GENERATED',
      targetAccount: assignedPlayerId ?? 'PUBLIC',
      beforeValue: '-',
      afterValue: `${rec.id} (${grantMode}, mailed=${mailed})`,
      reason: 'Staff generated exclusive YKING code',
      result: 'SUCCESS',
      ipMasked: maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);

    res.status(201).json({ ok: true, code: rec, mailed });
  });

  app.post('/api/admin/yoskiro/codes/:id/toggle', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
    const staff = helpers.getAdminStaff(req);
    const store = loadStore();
    const rec = store.codes.find((c) => c.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'CODE_NOT_FOUND' });
      return;
    }
    rec.disabled = typeof req.body?.disabled === 'boolean' ? req.body.disabled : !rec.disabled;
    rec.status = computeCodeStatus(rec);
    persist(store, ['codes']);

    const db = getAdminDb();
    appendAuditLog(db, {
      actorUsername: staff?.username || 'ADMIN',
      actorRole: staff?.role || 'ADMIN',
      action: rec.disabled ? 'YOSKIRO_CODE_DISABLED' : 'YOSKIRO_CODE_ENABLED',
      targetAccount: rec.id,
      beforeValue: String(!rec.disabled),
      afterValue: String(rec.disabled),
      reason: 'Staff toggled YOSKIRO redeem code',
      result: 'SUCCESS',
      ipMasked: maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);

    res.json({ ok: true, code: rec });
  });
}
