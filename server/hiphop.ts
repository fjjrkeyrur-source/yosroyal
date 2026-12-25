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
// PERSISTED TABLES (data/yos-hiphop/*.json)
// ---------------------------------------------------------------------------
const HIPHOP_DIR = path.resolve(process.cwd(), 'data', 'yos-hiphop');

const FILES = {
  config: path.resolve(HIPHOP_DIR, 'config.json'),
  owners: path.resolve(HIPHOP_DIR, 'owners.json'),
  codes: path.resolve(HIPHOP_DIR, 'codes.json'),
  redemptions: path.resolve(HIPHOP_DIR, 'redemptions.json'),
} as const;

export type HipHopStyleId =
  | 'hiphop_god'
  | 'hiphop_ice'
  | 'hiphop_fire'
  | 'hiphop_toxic'
  | 'hiphop_chrome';

export const HIPHOP_SKIN_ID = 'skin_hiphop_legend';

export interface HipHopStyleMeta {
  id: HipHopStyleId;
  name: BilingualText;
  subtitle: BilingualText;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  glowColor: string;
}

export interface HipHopCosmeticMeta {
  id: string;
  slot: 'skin' | 'backbling' | 'pickaxe' | 'glider' | 'emote' | 'wrap';
  name: BilingualText;
  description: BilingualText;
  accentColor: string;
}

export const HIPHOP_STYLES: HipHopStyleMeta[] = [
  {
    id: 'hiphop_god',
    name: { ar: 'STYLE 1 — GOD MODE', en: 'STYLE 1 — GOD MODE' },
    subtitle: {
      ar: 'سترة سوداء وذهبية، سلسلة ذهبية ضخمة، عيون ذهبية وبنفسجية وهالة ملكية.',
      en: 'Black & gold jacket, chunky gold chain, gold/violet optics & royal aura.',
    },
    primaryColor: '#09090d',
    secondaryColor: '#facc15',
    accentColor: '#a855f7',
    glowColor: '#fde047',
  },
  {
    id: 'hiphop_ice',
    name: { ar: 'STYLE 2 — ICE FLOW', en: 'STYLE 2 — ICE FLOW' },
    subtitle: {
      ar: 'سترة سوداء وزرقاء، خطوط طاقة جليدية، سلسلة فضية وبلورات ثلجية.',
      en: 'Black & icy blue jacket, frost energy seams, silver chain & ice crystals.',
    },
    primaryColor: '#070c14',
    secondaryColor: '#38bdf8',
    accentColor: '#e2e8f0',
    glowColor: '#bae6fd',
  },
  {
    id: 'hiphop_fire',
    name: { ar: 'STYLE 3 — FIRE BEAT', en: 'STYLE 3 — FIRE BEAT' },
    subtitle: {
      ar: 'سترة سوداء وحمراء، خطوط طاقة نارية، سلسلة حمراء وذهبية ودخان ناري.',
      en: 'Black & crimson jacket, ember energy trim, red-gold chain & cosmetic sparks.',
    },
    primaryColor: '#0e0709',
    secondaryColor: '#ef4444',
    accentColor: '#f59e0b',
    glowColor: '#fca5a5',
  },
  {
    id: 'hiphop_toxic',
    name: { ar: 'STYLE 4 — TOXIC VIBE', en: 'STYLE 4 — TOXIC VIBE' },
    subtitle: {
      ar: 'سترة سوداء وخضراء، إضاءة خضراء نيون، سلسلة خضراء وجزيئات رقمية.',
      en: 'Black & neon-green streetwear, toxic trim lights, green chain & digital motes.',
    },
    primaryColor: '#070d09',
    secondaryColor: '#22c55e',
    accentColor: '#4ade80',
    glowColor: '#86efac',
  },
  {
    id: 'hiphop_chrome',
    name: { ar: 'STYLE 5 — CHROME SOUL', en: 'STYLE 5 — CHROME SOUL' },
    subtitle: {
      ar: 'سترة سوداء وفضية، معدن كرومي عاكس، عيون بيضاء مضيئة وانعكاسات فضية.',
      en: 'Black & reflective liquid chrome trim, luminous white eyes & silver glints.',
    },
    primaryColor: '#0a0b10',
    secondaryColor: '#e2e8f0',
    accentColor: '#94a3b8',
    glowColor: '#ffffff',
  },
];

export const HIPHOP_COLLECTION_ITEMS: HipHopCosmeticMeta[] = [
  {
    id: 'skin_hiphop_legend',
    slot: 'skin',
    name: { ar: 'YOS HIP HOP LEGEND', en: 'YOS HIP HOP LEGEND' },
    description: {
      ar: 'سكن ULTRA MYTHIC حصري بتصميم Hip Hop مستقبلي، 5 أنماط أسطورية و10 حركات احترافية.',
      en: 'ULTRA MYTHIC — SECRET LIMITED EDITION streetwear legend with 5 styles and 10 signature animations.',
    },
    accentColor: '#facc15',
  },
  {
    id: 'back_yos_street_pack',
    slot: 'backbling',
    name: { ar: 'YOS STREET PACK', en: 'YOS STREET PACK' },
    description: {
      ar: 'حقيبة سوداء فاخرة تحمل شعار Y مع إضاءة بنفسجية خفيفة.',
      en: 'Luxury black backpack emblazoned with golden Y crest and violet underglow.',
    },
    accentColor: '#a855f7',
  },
  {
    id: 'pick_yos_beatshot',
    slot: 'pickaxe',
    name: { ar: 'YOS BEATSHOT', en: 'YOS BEATSHOT' },
    description: {
      ar: 'أداة تعدين أصلية بتصميم ميكروفون موسيقي ممزوج بتصميم معدني قتالي.',
      en: 'Musical microphone harvester fused with brushed metallic combat blades.',
    },
    accentColor: '#f59e0b',
  },
  {
    id: 'glider_hiphop_board',
    slot: 'glider',
    name: { ar: 'HIP HOP BOARD', en: 'HIP HOP BOARD' },
    description: {
      ar: 'لوح طيران مستقبلي أسود وذهبي مع تأثيرات موسيقية مضيئة.',
      en: 'Futuristic black & gold hoverboard glider with illuminated musical bars.',
    },
    accentColor: '#fde047',
  },
  {
    id: 'emote_yos_legend_dance',
    slot: 'emote',
    name: { ar: 'YOS LEGEND DANCE', en: 'YOS LEGEND DANCE' },
    description: {
      ar: 'رقصة Hip Hop احترافية بحركات قدمين ويدين متناسقة وإيقاع حصري.',
      en: 'Pro Hip Hop choreography with crisp footwork & hand groove synced to custom beat.',
    },
    accentColor: '#c084fc',
  },
  {
    id: 'emote_the_king_pose',
    slot: 'emote',
    name: { ar: 'THE KING POSE', en: 'THE KING POSE' },
    description: {
      ar: 'الشخصية تضع يدها على القبعة ثم تظهر علامة Y ذهبية متوهجة خلفها.',
      en: 'Character tips their cap while a blazing golden Y hologram rises behind them.',
    },
    accentColor: '#facc15',
  },
  {
    id: 'wrap_yos_street_style',
    slot: 'wrap',
    name: { ar: 'YOS STREET STYLE', en: 'YOS STREET STYLE' },
    description: {
      ar: 'مظهر سلاح أسود مع خطوط ذهبية وشعار Y متحرك.',
      en: 'Matte-black weapon finish with golden trim lines and animated Y emblem.',
    },
    accentColor: '#eab308',
  },
];

export interface HipHopConfig {
  enabled: boolean;
  rarity: 'exclusive' | 'mythic' | 'legendary';
  price: number;
  shopPublished: boolean;
  shopScheduleStart: string;
  shopScheduleEnd: string;
  battlePassTier: number | null;
  enabledStyles: HipHopStyleId[];
  enabledCosmetics: string[];
  updatedAt: string;
}

export interface HipHopOwnerRecord {
  playerId: string;
  displayName: string;
  source: 'code' | 'admin_grant' | 'battle_pass' | 'shop';
  cosmeticIds: string[];
  unlockedAt: string;
}

export type HipHopCodeStatus = 'active' | 'redeemed' | 'expired' | 'revoked';

export interface HipHopCodeRecord {
  id: string;
  code: string; // YHIPHOP-XXXX-XXXX-XXXX
  grantMode: 'full_collection' | 'skin_only';
  assignedPlayerId: string | null;
  assignedDisplayName: string | null;
  maxUses: number;
  usesUsed: number;
  status: HipHopCodeStatus;
  disabled: boolean;
  createdAt: string;
  expiresAt: string;
  createdBy: string;
  mailDeliveredAt: string | null;
  lastRedeemedAt: string | null;
  lastRedeemedBy: string | null;
}

export interface HipHopRedemptionRecord {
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

interface HipHopStore {
  config: HipHopConfig;
  owners: HipHopOwnerRecord[];
  codes: HipHopCodeRecord[];
  redemptions: HipHopRedemptionRecord[];
}

const ALL_STYLE_IDS: HipHopStyleId[] = HIPHOP_STYLES.map((s) => s.id);
const ALL_COSMETIC_IDS: string[] = HIPHOP_COLLECTION_ITEMS.map((c) => c.id);

const DEFAULT_CONFIG: HipHopConfig = {
  enabled: true,
  rarity: 'exclusive',
  price: 0,
  shopPublished: false,
  shopScheduleStart: new Date().toISOString().slice(0, 10),
  shopScheduleEnd: new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10),
  battlePassTier: null,
  enabledStyles: [...ALL_STYLE_IDS],
  enabledCosmetics: [...ALL_COSMETIC_IDS],
  updatedAt: new Date().toISOString(),
};

// ---------------------------------------------------------------------------
// STORAGE HELPERS & MUTEX
// ---------------------------------------------------------------------------
function ensureDir(): void {
  if (!fs.existsSync(HIPHOP_DIR)) fs.mkdirSync(HIPHOP_DIR, { recursive: true });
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

let cachedStore: HipHopStore | null = null;
let actionLock = false;

function persist(store: HipHopStore, keys?: Array<keyof typeof FILES>): void {
  const target = keys ?? (Object.keys(FILES) as Array<keyof typeof FILES>);
  for (const k of target) {
    if (k === 'config') writeJsonAtomic(FILES.config, store.config);
    else if (k === 'owners') writeJsonAtomic(FILES.owners, store.owners);
    else if (k === 'codes') writeJsonAtomic(FILES.codes, store.codes);
    else if (k === 'redemptions') writeJsonAtomic(FILES.redemptions, store.redemptions);
  }
}

function cleanStr(v: unknown, max = 160): string {
  return typeof v === 'string' ? v.trim().replace(/[<>]/g, '').slice(0, max) : '';
}

function makeHipHopCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(12);
  let raw = '';
  for (let i = 0; i < 12; i++) {
    raw += alphabet[bytes[i] % alphabet.length];
  }
  return `YHIPHOP-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

function generateUniqueCode(store: HipHopStore): string {
  let code = makeHipHopCode();
  while (store.codes.some((c) => c.code === code)) {
    code = makeHipHopCode();
  }
  return code;
}

function computeCodeStatus(c: HipHopCodeRecord): HipHopCodeStatus {
  if (c.disabled || c.status === 'revoked') return 'revoked';
  if (c.usesUsed >= c.maxUses || c.status === 'redeemed') return 'redeemed';
  if (new Date(c.expiresAt).getTime() <= Date.now()) return 'expired';
  return 'active';
}

function syncCodeStatuses(store: HipHopStore): boolean {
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

function loadStore(): HipHopStore {
  if (cachedStore) return cachedStore;
  ensureDir();
  const rawConfig = readJson<Partial<HipHopConfig>>(FILES.config, {});
  const config: HipHopConfig = {
    enabled: typeof rawConfig.enabled === 'boolean' ? rawConfig.enabled : DEFAULT_CONFIG.enabled,
    rarity:
      rawConfig.rarity === 'mythic' || rawConfig.rarity === 'legendary' || rawConfig.rarity === 'exclusive'
        ? rawConfig.rarity
        : DEFAULT_CONFIG.rarity,
    price: typeof rawConfig.price === 'number' && Number.isFinite(rawConfig.price) ? Math.max(0, Math.trunc(rawConfig.price)) : 0,
    shopPublished: typeof rawConfig.shopPublished === 'boolean' ? rawConfig.shopPublished : false,
    shopScheduleStart:
      typeof rawConfig.shopScheduleStart === 'string' && rawConfig.shopScheduleStart
        ? rawConfig.shopScheduleStart
        : DEFAULT_CONFIG.shopScheduleStart,
    shopScheduleEnd:
      typeof rawConfig.shopScheduleEnd === 'string' && rawConfig.shopScheduleEnd
        ? rawConfig.shopScheduleEnd
        : DEFAULT_CONFIG.shopScheduleEnd,
    battlePassTier:
      typeof rawConfig.battlePassTier === 'number' && rawConfig.battlePassTier >= 1 && rawConfig.battlePassTier <= 100
        ? Math.trunc(rawConfig.battlePassTier)
        : null,
    enabledStyles: Array.isArray(rawConfig.enabledStyles)
      ? rawConfig.enabledStyles.filter((s): s is HipHopStyleId => ALL_STYLE_IDS.includes(s as HipHopStyleId))
      : [...ALL_STYLE_IDS],
    enabledCosmetics: Array.isArray(rawConfig.enabledCosmetics)
      ? rawConfig.enabledCosmetics.filter((id): id is string => ALL_COSMETIC_IDS.includes(id))
      : [...ALL_COSMETIC_IDS],
    updatedAt: typeof rawConfig.updatedAt === 'string' ? rawConfig.updatedAt : DEFAULT_CONFIG.updatedAt,
  };
  if (config.enabledStyles.length === 0) config.enabledStyles = ['hiphop_god'];
  if (!config.enabledCosmetics.includes(HIPHOP_SKIN_ID)) config.enabledCosmetics.unshift(HIPHOP_SKIN_ID);

  const store: HipHopStore = {
    config,
    owners: readJson<HipHopOwnerRecord[]>(FILES.owners, []),
    codes: readJson<HipHopCodeRecord[]>(FILES.codes, []),
    redemptions: readJson<HipHopRedemptionRecord[]>(FILES.redemptions, []),
  };
  syncCodeStatuses(store);
  persist(store);
  cachedStore = store;
  return store;
}

function syncShopAndBattlePassToAdminDb(config: HipHopConfig): void {
  const db = getAdminDb();
  const idx = db.shopItems.findIndex((i) => i.id === HIPHOP_SKIN_ID);
  const shopEntry = {
    id: HIPHOP_SKIN_ID,
    name: { ar: 'YOS HIP HOP LEGEND — الأسطورة', en: 'YOS HIP HOP LEGEND' },
    description: {
      ar: 'سكن ULTRA MYTHIC حصري بـ 5 أنماط أسطورية (GOD / ICE / FIRE / TOXIC / CHROME).',
      en: 'ULTRA MYTHIC — SECRET LIMITED EDITION Hip Hop Legend with 5 iconic styles.',
    },
    slot: 'skin' as const,
    rarity: config.rarity,
    price: config.price > 0 ? config.price : 2800,
    discountPercent: 0,
    imageUrl: '',
    model3dTag: HIPHOP_SKIN_ID,
    primaryColor: '#09090d',
    secondaryColor: '#facc15',
    accentColor: '#a855f7',
    offerType: 'featured' as const,
    visible: config.enabled && config.shopPublished,
    scheduleStart: config.shopScheduleStart,
    scheduleEnd: config.shopScheduleEnd,
  };
  if (idx >= 0) {
    db.shopItems[idx] = shopEntry;
  } else if (config.shopPublished) {
    db.shopItems.unshift(shopEntry);
  }

  // Sync Battle Pass tier placement
  for (const tier of db.battlePass.tiers) {
    if (tier.premiumCosmeticId === HIPHOP_SKIN_ID && tier.tier !== config.battlePassTier) {
      tier.premiumType = tier.tier % 10 === 0 ? 'coins' : 'victory_fx';
      tier.premiumCosmeticId = undefined;
      tier.premiumLabelAr = tier.tier % 10 === 0 ? '200 عملة YOS' : `مؤثر فوز #${tier.tier}`;
      tier.premiumLabelEn = tier.tier % 10 === 0 ? '200 YOS Coins' : `Victory FX #${tier.tier}`;
    }
    if (config.battlePassTier !== null && tier.tier === config.battlePassTier) {
      tier.premiumType = 'cosmetic';
      tier.premiumCosmeticId = HIPHOP_SKIN_ID;
      tier.premiumAmount = undefined;
      tier.premiumLabelAr = 'YOS HIP HOP LEGEND (فائق الأسطورية)';
      tier.premiumLabelEn = 'YOS HIP HOP LEGEND (ULTRA MYTHIC)';
    }
  }
  saveAdminDb(db);
}

function grantHipHopCosmetics(
  store: HipHopStore,
  params: {
    playerId: string;
    displayName: string;
    cosmeticIds: string[];
    source: HipHopOwnerRecord['source'];
    sourceId: string;
  },
): { unlockedNow: string[]; alreadyOwnedAll: boolean } {
  const unlockedNow: string[] = [];
  for (const cosmeticId of params.cosmeticIds) {
    const res = unlockCosmeticAtomic({
      playerId: params.playerId,
      cosmeticId,
      sourceId: params.sourceId,
      idempotencyKey: `hh_${params.sourceId}_${params.playerId}_${cosmeticId}`,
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

registerEconomyPlayerSyncHook((playerId, _email, _displayName) => {
  const store = loadStore();
  const snap = getEconomySnapshotForPlayer(playerId);
  if (snap.unlockedCosmetics.includes(HIPHOP_SKIN_ID)) {
    const owned = store.owners.find((o) => o.playerId === playerId);
    if (owned && owned.cosmeticIds.length > 0) {
      for (const cid of owned.cosmeticIds) {
        unlockCosmeticAtomic({
          playerId,
          cosmeticId: cid,
          sourceId: 'hiphop_sync',
          idempotencyKey: `hh_sync_${playerId}_${cid}`,
        });
      }
    }
  }
});

// ---------------------------------------------------------------------------
// ROUTE REGISTRATION
// ---------------------------------------------------------------------------
export interface HipHopRouteHelpers {
  getClientIp: (req: Request) => string;
  requireAdmin: (permission: string) => (req: Request, res: Response, next: NextFunction) => void;
  getAdminStaff: (req: Request) => StaffAccount | undefined;
}

export function registerHipHopRoutes(app: Express, helpers: HipHopRouteHelpers): void {
  loadStore();

  // ---------------- PUBLIC OVERVIEW FOR PLAYER SHOWCASE ----------------
  app.get('/api/hiphop/overview', (req: Request, res: Response) => {
    const store = loadStore();
    if (syncCodeStatuses(store)) persist(store, ['codes']);

    const playerId = cleanStr(req.query.playerId, 80);
    const snap = playerId ? getEconomySnapshotForPlayer(playerId) : null;
    const ownerRec = playerId ? store.owners.find((o) => o.playerId === playerId) : undefined;
    const unlockedSet = new Set<string>([
      ...(snap?.unlockedCosmetics ?? []),
      ...(ownerRec?.cosmeticIds ?? []),
    ]);

    const ownsSkin = unlockedSet.has(HIPHOP_SKIN_ID);
    const ownedCollectionIds = ALL_COSMETIC_IDS.filter((id) => unlockedSet.has(id));

    res.json({
      config: {
        enabled: store.config.enabled,
        rarity: store.config.rarity,
        price: store.config.price,
        shopPublished: store.config.shopPublished,
        battlePassTier: store.config.battlePassTier,
        enabledStyles: store.config.enabledStyles,
        enabledCosmetics: store.config.enabledCosmetics,
      },
      styles: HIPHOP_STYLES,
      collection: HIPHOP_COLLECTION_ITEMS,
      stats: {
        totalOwners: store.owners.length,
        activeCodes: store.codes.filter((c) => computeCodeStatus(c) === 'active').length,
      },
      player: {
        ownsSkin,
        ownedCosmeticIds: ownedCollectionIds,
      },
      sampleCodeTemplate: 'YOS-HIPHOP-LEGEND',
    });
  });

  // ---------------- REDEEM EXCLUSIVE YHIPHOP CODE ----------------
  app.post('/api/hiphop/redeem', (req: Request, res: Response) => {
    const rawCode = cleanStr(req.body?.code, 64).toUpperCase();
    const playerId = cleanStr(req.body?.playerId, 80);
    const displayName = cleanStr(req.body?.displayName, 48) || playerId || 'Guest';

    if (!playerId) {
      res.status(400).json({
        error: 'PLAYER_REQUIRED',
        message: { ar: 'معرف اللاعب مطلوب للاسترداد.', en: 'Player ID is required.' },
      });
      return;
    }

    if (rawCode === 'YOS-HIPHOP-LEGEND') {
      const store = loadStore();
      const promoRec = store.codes.find((c) => c.code === 'YOS-HIPHOP-LEGEND');
      if (!promoRec) {
        res.status(404).json({
          error: 'SAMPLE_CODE_TEMPLATE',
          message: {
            ar: 'YOS-HIPHOP-LEGEND هو الاسم التجريبي للكود — يرجى إدخال الكود الفريد الصادر لك من الخادم (YHIPHOP-XXXX-XXXX-XXXX).',
            en: 'YOS-HIPHOP-LEGEND is the template name. Please enter your unique server-issued YHIPHOP-XXXX-XXXX-XXXX code.',
          },
        });
        return;
      }
    }

    if (!rawCode) {
      res.status(400).json({
        error: 'INVALID_CODE',
        message: { ar: 'أدخل كود استرداد صحيح.', en: 'Please enter a valid code.' },
      });
      return;
    }

    if (actionLock) {
      res.status(409).json({
        error: 'BUSY',
        message: { ar: 'جارٍ التحقق من الكود، حاول ثانيةً.', en: 'Redemption in progress, please retry.' },
      });
      return;
    }

    actionLock = true;
    try {
      const store = loadStore();
      syncCodeStatuses(store);

      if (!store.config.enabled) {
        res.status(403).json({
          error: 'HIPHOP_DISABLED',
          message: {
            ar: 'مجموعة YOS HIP HOP LEGEND متوقفة مؤقتاً من الإدارة.',
            en: 'YOS HIP HOP LEGEND is currently disabled by Admin.',
          },
        });
        return;
      }

      const rec = store.codes.find((c) => c.code.toUpperCase() === rawCode);
      if (!rec) {
        res.status(404).json({
          error: 'CODE_NOT_FOUND',
          message: { ar: 'الكود غير موجود أو غير صحيح.', en: 'Invalid or unknown Hip Hop code.' },
        });
        return;
      }

      const status = computeCodeStatus(rec);
      if (status === 'revoked') {
        res.status(403).json({
          error: 'CODE_REVOKED',
          message: { ar: 'تم إيقاف هذا الكود من الإدارة.', en: 'This code was revoked by Admin.' },
        });
        return;
      }
      if (status === 'expired') {
        res.status(410).json({
          error: 'CODE_EXPIRED',
          message: { ar: 'انتهت صلاحية هذا الكود.', en: 'This code has expired.' },
        });
        return;
      }
      if (status === 'redeemed') {
        res.status(409).json({
          error: 'CODE_ALREADY_REDEEMED',
          message: { ar: 'تم استخدام هذا الكود مسبقاً.', en: 'This code has already been redeemed.' },
        });
        return;
      }

      // Single-account lock verification
      if (rec.assignedPlayerId && rec.assignedPlayerId !== playerId) {
        res.status(403).json({
          error: 'ACCOUNT_MISMATCH',
          message: {
            ar: `هذا الكود مخصص حصرياً للحساب: ${rec.assignedDisplayName ?? rec.assignedPlayerId}.`,
            en: `This code is bound exclusively to account: ${rec.assignedDisplayName ?? rec.assignedPlayerId}.`,
          },
        });
        return;
      }

      // Anti-duplicate guard for this account + code
      const duplicateByPlayer = store.redemptions.some(
        (r) => r.codeId === rec.id && r.playerId === playerId,
      );
      if (duplicateByPlayer) {
        res.status(409).json({
          error: 'ALREADY_REDEEMED_BY_YOU',
          message: {
            ar: 'لقد استرددت هذا الكود مسبقاً في حسابك.',
            en: 'You already redeemed this code on your account.',
          },
        });
        return;
      }

      const cosmeticIds =
        rec.grantMode === 'skin_only'
          ? [HIPHOP_SKIN_ID]
          : store.config.enabledCosmetics.length > 0
            ? [...store.config.enabledCosmetics]
            : [...ALL_COSMETIC_IDS];

      // Block duplicate unlock if already owns all target cosmetics
      const snap = getEconomySnapshotForPlayer(playerId);
      const alreadyOwnsAllTarget = cosmeticIds.every((id) => snap.unlockedCosmetics.includes(id));
      if (alreadyOwnsAllTarget) {
        res.status(409).json({
          error: 'ALREADY_OWNED',
          message: {
            ar: 'أنت تمتلك جميع عناصر YOS HIP HOP LEGEND بالفعل!',
            en: 'You already own the full YOS HIP HOP LEGEND items!',
          },
        });
        return;
      }

      grantHipHopCosmetics(store, {
        playerId,
        displayName,
        cosmeticIds,
        source: 'code',
        sourceId: rec.id,
      });

      const now = new Date().toISOString();
      const db = getAdminDb();
      const ipMasked = maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps);

      rec.usesUsed += 1;
      rec.lastRedeemedAt = now;
      rec.lastRedeemedBy = `${displayName} (${playerId})`;
      rec.status = computeCodeStatus(rec);

      store.redemptions.unshift({
        id: `hhr_${crypto.randomBytes(6).toString('hex')}`,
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

      persist(store, ['owners', 'codes', 'redemptions']);
      incrementPartnerExternalRedemption(playerId, HIPHOP_SKIN_ID, rec.id);

      appendAuditLog(db, {
        actorUsername: displayName,
        actorRole: 'SYSTEM',
        action: 'HIPHOP_CODE_REDEEMED',
        targetAccount: `${playerId} -> ${rec.grantMode}`,
        beforeValue: 'locked',
        afterValue: `unlocked (${cosmeticIds.length} items)`,
        reason: `Redeemed Hip Hop code ${rec.id}`,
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
          ar: '👑 تم فتح YOS HIP HOP LEGEND والمجموعة الحصرية في حسابك بنجاح!',
          en: '👑 YOS HIP HOP LEGEND unlocked in your Vault!',
        },
        economySnapshot: getEconomySnapshotForPlayer(playerId),
      });
    } finally {
      actionLock = false;
    }
  });

  // ---------------------------------------------------------------------------
  // YOS GOD ADMIN — HIP HOP LEGEND CONTROL (/api/admin/hiphop/*)
  // ---------------------------------------------------------------------------
  app.get('/api/admin/hiphop/overview', helpers.requireAdmin('dashboard.read'), (_req: Request, res: Response) => {
    const store = loadStore();
    if (syncCodeStatuses(store)) persist(store, ['codes']);
    res.json({
      config: store.config,
      styles: HIPHOP_STYLES,
      collection: HIPHOP_COLLECTION_ITEMS,
      stats: {
        realOwners: store.owners.length,
        activeCodes: store.codes.filter((c) => computeCodeStatus(c) === 'active').length,
        redeemedCodes: store.codes.filter((c) => computeCodeStatus(c) === 'redeemed').length,
        totalCodes: store.codes.length,
        totalRedemptions: store.redemptions.length,
      },
      owners: store.owners.slice(0, 200),
      codes: store.codes.slice(0, 200),
      redemptions: store.redemptions.slice(0, 150),
      knownPlayers: listEconomyPlayersBasic(),
      activePartners: listActivePartnersBasic(),
      ownerTarget: getOwnerPartnerTarget(),
    });
  });

  app.put('/api/admin/hiphop/config', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
    const staff = helpers.getAdminStaff(req);
    const store = loadStore();
    const b = req.body ?? {};
    const prev = JSON.stringify(store.config);

    if (typeof b.enabled === 'boolean') store.config.enabled = b.enabled;
    if (b.rarity === 'exclusive' || b.rarity === 'mythic' || b.rarity === 'legendary') {
      store.config.rarity = b.rarity;
    }
    if (typeof b.price === 'number' && Number.isFinite(b.price)) {
      store.config.price = Math.max(0, Math.min(50000, Math.trunc(b.price)));
    }
    if (typeof b.shopPublished === 'boolean') store.config.shopPublished = b.shopPublished;
    if (typeof b.shopScheduleStart === 'string' && b.shopScheduleStart.trim()) {
      store.config.shopScheduleStart = b.shopScheduleStart.trim().slice(0, 40);
    }
    if (typeof b.shopScheduleEnd === 'string' && b.shopScheduleEnd.trim()) {
      store.config.shopScheduleEnd = b.shopScheduleEnd.trim().slice(0, 40);
    }
    if (b.battlePassTier === null) {
      store.config.battlePassTier = null;
    } else if (typeof b.battlePassTier === 'number' && Number.isFinite(b.battlePassTier)) {
      store.config.battlePassTier = Math.max(1, Math.min(100, Math.trunc(b.battlePassTier)));
    }
    if (Array.isArray(b.enabledStyles)) {
      const clean = b.enabledStyles.filter((s: unknown): s is HipHopStyleId =>
        ALL_STYLE_IDS.includes(s as HipHopStyleId),
      );
      store.config.enabledStyles = clean.length > 0 ? clean : ['hiphop_god'];
    }
    if (Array.isArray(b.enabledCosmetics)) {
      const clean = b.enabledCosmetics.filter((id: unknown): id is string =>
        ALL_COSMETIC_IDS.includes(id as string),
      );
      if (!clean.includes(HIPHOP_SKIN_ID)) clean.unshift(HIPHOP_SKIN_ID);
      store.config.enabledCosmetics = clean;
    }

    store.config.updatedAt = new Date().toISOString();
    persist(store, ['config']);
    syncShopAndBattlePassToAdminDb(store.config);

    const db = getAdminDb();
    appendAuditLog(db, {
      actorUsername: staff?.username || 'ADMIN',
      actorRole: staff?.role || 'ADMIN',
      action: 'HIPHOP_CONFIG_UPDATED',
      targetAccount: HIPHOP_SKIN_ID,
      beforeValue: prev.slice(0, 140),
      afterValue: JSON.stringify(store.config).slice(0, 140),
      reason: 'Admin updated YOS HIP HOP LEGEND controls',
      result: 'SUCCESS',
      ipMasked: maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);

    res.json({ ok: true, config: store.config });
  });

  app.post('/api/admin/hiphop/grant', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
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

    const cosmeticIds = grantMode === 'skin_only' ? [HIPHOP_SKIN_ID] : [...ALL_COSMETIC_IDS];
    const result = grantHipHopCosmetics(store, {
      playerId,
      displayName,
      cosmeticIds,
      source: 'admin_grant',
      sourceId: `hiphop_admin_${Date.now()}`,
    });
    persist(store, ['owners']);

    const db = getAdminDb();
    appendAuditLog(db, {
      actorUsername: staff?.username || 'ADMIN',
      actorRole: staff?.role || 'ADMIN',
      action: 'HIPHOP_ADMIN_GRANT',
      targetAccount: `${playerId} (${displayName})`,
      beforeValue: result.alreadyOwnedAll ? 'owned' : 'locked',
      afterValue: `${grantMode} (${cosmeticIds.length} items)`,
      reason: 'Direct staff grant of YOS HIP HOP LEGEND',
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

  app.post('/api/admin/hiphop/codes/generate', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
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

    const rec: HipHopCodeRecord = {
      id: `hhc_${crypto.randomBytes(6).toString('hex')}`,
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
          ar: '🎧 YOS HIP HOP LEGEND — كود حصري فائق الأسطورية',
          en: '🎧 YOS HIP HOP LEGEND — Exclusive Ultra Mythic Code',
        },
        body: {
          ar:
            grantMode === 'full_collection'
              ? 'يفتح مجموعة YOS HIP HOP COLLECTION الكاملة (السكن بـ 5 أنماط + الحقيبة + الميكروفون + لوح الطيران + الرقصتان + الغلاف).'
              : 'يفتح سكن YOS HIP HOP LEGEND بجميع أنماطه الأسطورية الخمسة.',
          en:
            grantMode === 'full_collection'
              ? 'Unlocks the complete YOS HIP HOP COLLECTION (7 exclusive items & 5 styles).'
              : 'Unlocks YOS HIP HOP LEGEND with all 5 legendary styles.',
        },
        code: rec.code,
        codeId: rec.id,
        cosmeticId: HIPHOP_SKIN_ID,
        rarity: store.config.rarity,
        accent: '#facc15',
        expiresAt: rec.expiresAt,
        actor: staff?.username || 'HIP HOP VAULT',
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
      action: 'HIPHOP_CODE_GENERATED',
      targetAccount: assignedPlayerId ?? 'PUBLIC',
      beforeValue: '-',
      afterValue: `${rec.id} (${grantMode}, mailed=${mailed})`,
      reason: 'Staff generated unique YHIPHOP redeem code',
      result: 'SUCCESS',
      ipMasked: maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);

    res.status(201).json({ ok: true, code: rec, mailed });
  });

  app.post('/api/admin/hiphop/codes/:id/toggle', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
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
      action: rec.disabled ? 'HIPHOP_CODE_REVOKED' : 'HIPHOP_CODE_ENABLED',
      targetAccount: rec.id,
      beforeValue: String(!rec.disabled),
      afterValue: String(rec.disabled),
      reason: 'Staff toggled YOS HIP HOP LEGEND redeem code',
      result: 'SUCCESS',
      ipMasked: maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);

    res.json({ ok: true, code: rec });
  });
}
