import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, NextFunction, Request, Response } from 'express';
import { appendAuditLog, getAdminDb, maskIp, saveAdminDb } from './adminDb.ts';
import type { StaffAccount } from './adminTypes.ts';
import {
  deliverExternalPartnerMail,
  getOwnerPartnerTarget,
  hasPartnerMessageByExternalRef,
  incrementPartnerExternalRedemption,
  listActivePartnersBasic,
  setExternalCodeStatusResolver,
} from './partnerProgram.ts';
import {
  getEconomySnapshotForPlayer,
  listEconomyPlayersBasic,
  unlockCosmeticAtomic,
  type BilingualText,
} from './primeEconomy.ts';

// ---------------------------------------------------------------------------
// PERSISTED TABLES (data/yos-skin-codes/*.json)
// ---------------------------------------------------------------------------
const SKIN_CODES_DIR = path.resolve(process.cwd(), 'data', 'yos-skin-codes');

const FILES = {
  skins: path.resolve(SKIN_CODES_DIR, 'skins.json'),
  styles: path.resolve(SKIN_CODES_DIR, 'skin_styles.json'),
  codes: path.resolve(SKIN_CODES_DIR, 'redeem_codes.json'),
  redemptions: path.resolve(SKIN_CODES_DIR, 'code_redemptions.json'),
  inventory: path.resolve(SKIN_CODES_DIR, 'player_inventory.json'),
} as const;

export interface MythicSkinDef {
  slotIndex: number; // 1..10
  codeLabel: string; // "CODE 01".."CODE 10"
  id: string;
  name: BilingualText;
  subtitle: BilingualText;
  description: BilingualText;
  rarity: 'mythic' | 'exclusive';
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  glowColor: string;
  highlights: BilingualText[];
}

export interface MythicSkinStyleDef {
  id: string;
  skinId: string;
  variantKey: string;
  name: BilingualText;
  accentColor: string;
  isDefault: boolean;
}

export type SkinCodeStatus = 'active' | 'redeemed' | 'expired' | 'revoked';

export interface MythicSkinCodeRecord {
  id: string; // sc_...
  code: string; // YMYTH-XXXX-XXXX-XXXX
  codeLabel: string; // CODE 01..CODE 10 or CUSTOM
  skinId: string;
  rarity: 'mythic' | 'exclusive';
  assignedPlayerId: string | null;
  assignedDisplayName: string | null;
  singleUse: boolean;
  maxUses: number;
  usesUsed: number;
  status: SkinCodeStatus;
  disabled: boolean;
  createdAt: string;
  expiresAt: string;
  createdBy: string;
  batchId: string;
  mailDeliveredAt: string | null;
  lastRedeemedAt: string | null;
  lastRedeemedBy: string | null;
  reissuedFromId?: string | null;
}

export interface SkinCodeRedemptionRecord {
  id: string;
  codeId: string;
  code: string;
  skinId: string;
  playerId: string;
  displayName: string;
  result: 'SUCCESS' | 'ALREADY_OWNED';
  redeemedAt: string;
  ipMasked: string;
}

export interface PlayerSkinInventoryRecord {
  playerId: string;
  unlockedSkinIds: string[];
  updatedAt: string;
}

interface SkinCodesStore {
  skins: MythicSkinDef[];
  styles: MythicSkinStyleDef[];
  codes: MythicSkinCodeRecord[];
  redemptions: SkinCodeRedemptionRecord[];
  inventory: PlayerSkinInventoryRecord[];
}

// ---------------------------------------------------------------------------
// THE 10 EXCLUSIVE MYTHIC SKINS COLLECTION
// ---------------------------------------------------------------------------
const DEFAULT_MYTHIC_SKINS: MythicSkinDef[] = [
  {
    slotIndex: 1,
    codeLabel: 'CODE 01',
    id: 'skin_skeleton_god',
    name: { ar: 'SKELETON GOD — الأسطورة المظلمة', en: 'SKELETON GOD — DARK LEGEND' },
    subtitle: { ar: 'سكن أسطوري مظلم بطاقة بنفسجية', en: 'Dark Legend with Violet Energy' },
    description: {
      ar: 'درع أسود ملكي، إضاءة بنفسجية متوهجة، خوذة وذراع بتصميم آلي، وتأثيرات طاقة بنفسجية.',
      en: 'Obsidian armor, violet reactor glow, robotic helm and arm, and swirling purple energy.',
    },
    rarity: 'mythic',
    primaryColor: '#0c0b14',
    secondaryColor: '#25173d',
    accentColor: '#a855f7',
    glowColor: '#c084fc',
    highlights: [
      { ar: 'درع أسود مصفّح', en: 'Obsidian Armor' },
      { ar: 'خوذة وذراع آلية', en: 'Robotic Helm & Arm' },
      { ar: 'هالة طاقة بنفسجية', en: 'Violet Energy Aura' },
    ],
  },
  {
    slotIndex: 2,
    codeLabel: 'CODE 02',
    id: 'skin_chronovex',
    name: { ar: 'CHRONOVEX — إله الزمن', en: 'CHRONOVEX — TIME GOD' },
    subtitle: { ar: 'حارس الساعة الكونية', en: 'Cosmic Clockwork Guardian' },
    description: {
      ar: 'درع أسود وذهبي فاخر، قلب ساعة كوني نابض، كريستالات زرقاء وبنفسجية وهالة زمنية متحركة.',
      en: 'Black-and-gold armor, cosmic clock core, cyan-violet crystals, and orbiting temporal aura.',
    },
    rarity: 'mythic',
    primaryColor: '#111018',
    secondaryColor: '#2a2210',
    accentColor: '#facc15',
    glowColor: '#38bdf8',
    highlights: [
      { ar: 'قلب ساعة كوني', en: 'Cosmic Clock Core' },
      { ar: 'درع أسود وذهبي', en: 'Obsidian & Gold Armor' },
      { ar: 'هالة زمنية دوّارة', en: 'Temporal Aura' },
    ],
  },
  {
    slotIndex: 3,
    codeLabel: 'CODE 03',
    id: 'skin_null_x',
    name: { ar: 'NULL X — الهاكر الأعلى', en: 'NULL X — SUPREME HACKER' },
    subtitle: { ar: 'تشفير رقمي مطلق', en: 'Absolute Digital Cipher' },
    description: {
      ar: 'خوذة رقمية سوداء، عيون بنفسجية حادة، درع كرومي عاكس، ورموز إلكترونية متحركة.',
      en: 'Black digital helmet, neon violet eyes, chrome stealth armor, and animated data glyphs.',
    },
    rarity: 'mythic',
    primaryColor: '#0e111a',
    secondaryColor: '#1e2436',
    accentColor: '#9333ea',
    glowColor: '#d946ef',
    highlights: [
      { ar: 'خوذة رقمية سوداء', en: 'Digital Black Helm' },
      { ar: 'درع كرومي', en: 'Chrome Plate' },
      { ar: 'رموز إلكترونية متحركة', en: 'Animated Cyber Glyphs' },
    ],
  },
  {
    slotIndex: 4,
    codeLabel: 'CODE 04',
    id: 'skin_infernus_dragon',
    name: { ar: 'INFERNUS — ملك التنانين', en: 'INFERNUS — DRAGON KING' },
    subtitle: { ar: 'لهب الأجنحة الميكانيكية', en: 'Mecha-Dragon Ember Lord' },
    description: {
      ar: 'درع أسود وأحمر، حراشف تنين نارية، أجنحة ميكانيكية متوهجة وطاقة لهب حارقة.',
      en: 'Black-and-crimson armor, dragon scales, mechanical blazing wings, and fiery ember aura.',
    },
    rarity: 'mythic',
    primaryColor: '#140b0e',
    secondaryColor: '#361016',
    accentColor: '#ef4444',
    glowColor: '#f97316',
    highlights: [
      { ar: 'حراشف تنين مدرّعة', en: 'Dragon Scale Armor' },
      { ar: 'أجنحة ميكانيكية', en: 'Mechanical Wings' },
      { ar: 'طاقة نارية متوهجة', en: 'Inferno Flame FX' },
    ],
  },
  {
    slotIndex: 5,
    codeLabel: 'CODE 05',
    id: 'skin_phantom_elite',
    name: { ar: 'PHANTOM ELITE — الشبح النخبة', en: 'PHANTOM ELITE' },
    subtitle: { ar: 'أناقة الظلال الفضية', en: 'Silver-Edged Shadow Coat' },
    description: {
      ar: 'معطف أسود فاخر، خوذة غامضة، عيون بنفسجية، وتفاصيل فضية مع لمسة هاكر خفيفة.',
      en: 'Tailored obsidian coat, enigmatic visor helm, violet optics, and sleek silver cyber trim.',
    },
    rarity: 'mythic',
    primaryColor: '#0c0d14',
    secondaryColor: '#1e2230',
    accentColor: '#a855f7',
    glowColor: '#e2e8f0',
    highlights: [
      { ar: 'معطف أسود فاخر', en: 'Luxury Tactical Coat' },
      { ar: 'تفاصيل فضية', en: 'Silver Accent Trim' },
      { ar: 'عيون بنفسجية', en: 'Violet Optics' },
    ],
  },
  {
    slotIndex: 6,
    codeLabel: 'CODE 06',
    id: 'skin_bloodbyte_x',
    name: { ar: 'BLOODBYTE X — شفرة الدم', en: 'BLOODBYTE X' },
    subtitle: { ar: 'قلب الطاقة القرمزي', en: 'Crimson War Cyborg' },
    description: {
      ar: 'درع قتالي أسود وأحمر، قلب طاقة قرمزي مشتعل، ذراع ميكانيكية وأكتاف مدرّعة ثقيلة.',
      en: 'Black-and-red combat armor, blazing crimson core, cybernetic arm, and heavy pauldrons.',
    },
    rarity: 'mythic',
    primaryColor: '#12090d',
    secondaryColor: '#2d0f17',
    accentColor: '#dc2626',
    glowColor: '#fb7185',
    highlights: [
      { ar: 'قلب طاقة قرمزي', en: 'Crimson Energy Core' },
      { ar: 'ذراع ميكانيكية', en: 'Mechanical Arm' },
      { ar: 'أكتاف قتالية مدرّعة', en: 'Heavy Armored Shoulders' },
    ],
  },
  {
    slotIndex: 7,
    codeLabel: 'CODE 07',
    id: 'skin_omega_void',
    name: { ar: 'OMEGA VOID — فراغ أوميغا', en: 'OMEGA VOID' },
    subtitle: { ar: 'البُعد الكوني الأخير', en: 'The Last Dimension' },
    description: {
      ar: 'درع أسود كرومي، قلب طاقة كوني، عباءة شفافة أثيرية، وتأثيرات زرقاء وذهبية.',
      en: 'Obsidian chrome armor, cosmic void core, translucent cloak, and blue-gold rift effects.',
    },
    rarity: 'exclusive',
    primaryColor: '#090b16',
    secondaryColor: '#1b203a',
    accentColor: '#38bdf8',
    glowColor: '#facc15',
    highlights: [
      { ar: 'درع أسود كرومي', en: 'Obsidian Chrome Plate' },
      { ar: 'عباءة شفافة كونية', en: 'Translucent Void Cloak' },
      { ar: 'تأثيرات زرقاء وذهبية', en: 'Blue & Gold Rift FX' },
    ],
  },
  {
    slotIndex: 8,
    codeLabel: 'CODE 08',
    id: 'skin_ban_zero',
    name: { ar: 'BAN ZERO — صفر الحظر', en: 'BAN ZERO' },
    subtitle: { ar: 'تأثيرات Glitch رقمية', en: 'Glitch Security Protocol' },
    description: {
      ar: 'خوذة رقمية متطورة، درع أسود وفضي، شعار مضيء في الصدر وتأثيرات Glitch متحركة.',
      en: 'Digital visor helm, black-and-silver armor, illuminated crest emblem, and Glitch FX.',
    },
    rarity: 'mythic',
    primaryColor: '#0b0e14',
    secondaryColor: '#222834',
    accentColor: '#e2e8f0',
    glowColor: '#38bdf8',
    highlights: [
      { ar: 'درع أسود وفضي', en: 'Black & Silver Armor' },
      { ar: 'شعار صدري مضيء', en: 'Glowing Emblem' },
      { ar: 'تأثيرات Glitch', en: 'Glitch Energy FX' },
    ],
  },
  {
    slotIndex: 9,
    codeLabel: 'CODE 09',
    id: 'skin_frost_reaper',
    name: { ar: 'FROST REAPER — حاصد الجليد', en: 'FROST REAPER' },
    subtitle: { ar: 'سيد البلورات المتجمدة', en: 'Cryo Crystal Sovereign' },
    description: {
      ar: 'درع جليدي فضي وأزرق، خوذة كريستالية متوجة، طاقة متجمدة وبلورات ثلجية دائرة حول الجسد.',
      en: 'Silver-and-ice armor, crystalline crown helm, frozen cryo core, and orbiting frost shards.',
    },
    rarity: 'mythic',
    primaryColor: '#0b1829',
    secondaryColor: '#dbeafe',
    accentColor: '#38bdf8',
    glowColor: '#7dd3fc',
    highlights: [
      { ar: 'خوذة كريستالية متوجة', en: 'Crystal Crown Helm' },
      { ar: 'درع جليدي فضي وأزرق', en: 'Silver-Ice Armor' },
      { ar: 'بلورات ثلجية دائرة', en: 'Orbiting Frost Shards' },
    ],
  },
  {
    slotIndex: 10,
    codeLabel: 'CODE 10',
    id: 'skin_solar_titan',
    name: { ar: 'SOLAR TITAN — عملاق الشمس', en: 'SOLAR TITAN' },
    subtitle: { ar: 'أجنحة النور الذهبي', en: 'Radiant Solar Monarch' },
    description: {
      ar: 'درع ملكي ذهبي وأسود، قلب شمسي متوهج، تاج ضوئي عائم وأجنحة طاقة ذهبية.',
      en: 'Royal gold-and-obsidian armor, blazing solar fusion core, floating halo crown, and golden wings.',
    },
    rarity: 'mythic',
    primaryColor: '#120f0b',
    secondaryColor: '#eab308',
    accentColor: '#fde047',
    glowColor: '#f59e0b',
    highlights: [
      { ar: 'تاج ضوئي عائم', en: 'Floating Light Crown' },
      { ar: 'قلب شمسي متوهج', en: 'Solar Fusion Core' },
      { ar: 'أجنحة طاقة ذهبية', en: 'Golden Energy Wings' },
    ],
  },
];

const DEFAULT_STYLES: MythicSkinStyleDef[] = DEFAULT_MYTHIC_SKINS.map((s) => ({
  id: `sty_${s.id}_default`,
  skinId: s.id,
  variantKey: 'default',
  name: { ar: 'الإصدار الأساسي', en: 'Prime Edition' },
  accentColor: s.accentColor,
  isDefault: true,
}));

// ---------------------------------------------------------------------------
// STORAGE HELPERS & MUTEX
// ---------------------------------------------------------------------------
function ensureDir(): void {
  if (!fs.existsSync(SKIN_CODES_DIR)) fs.mkdirSync(SKIN_CODES_DIR, { recursive: true });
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

let cachedStore: SkinCodesStore | null = null;
let redeemLock = false;

function persist(store: SkinCodesStore, keys?: Array<keyof typeof FILES>): void {
  const target = keys ?? (Object.keys(FILES) as Array<keyof typeof FILES>);
  for (const k of target) {
    if (k === 'skins') writeJsonAtomic(FILES.skins, store.skins);
    else if (k === 'styles') writeJsonAtomic(FILES.styles, store.styles);
    else if (k === 'codes') writeJsonAtomic(FILES.codes, store.codes);
    else if (k === 'redemptions') writeJsonAtomic(FILES.redemptions, store.redemptions);
    else if (k === 'inventory') writeJsonAtomic(FILES.inventory, store.inventory);
  }
}

function cleanStr(v: unknown, max = 180): string {
  return typeof v === 'string' ? v.trim().replace(/[<>]/g, '').slice(0, max) : '';
}

function makeSecureSkinCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(12);
  let raw = '';
  for (let i = 0; i < 12; i++) {
    raw += alphabet[bytes[i] % alphabet.length];
  }
  return `YMYTH-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

function generateUniqueCode(store: SkinCodesStore): string {
  let code = makeSecureSkinCode();
  while (store.codes.some((c) => c.code === code)) {
    code = makeSecureSkinCode();
  }
  return code;
}

function computeEffectiveStatus(c: MythicSkinCodeRecord): SkinCodeStatus {
  if (c.disabled || c.status === 'revoked') return 'revoked';
  if (c.usesUsed >= c.maxUses || c.status === 'redeemed') return 'redeemed';
  if (new Date(c.expiresAt).getTime() <= Date.now()) return 'expired';
  return 'active';
}

function syncExpiryStatuses(store: SkinCodesStore): boolean {
  let changed = false;
  for (const c of store.codes) {
    const next = computeEffectiveStatus(c);
    if (next !== c.status) {
      c.status = next;
      changed = true;
    }
  }
  return changed;
}

function deliverCodeToPartnerMail(
  codeRec: MythicSkinCodeRecord,
  skin: MythicSkinDef,
  options?: { externalRef?: string; actor?: string; suppressNotification?: boolean },
): boolean {
  const targetPlayer = codeRec.assignedPlayerId ?? getOwnerPartnerTarget().playerId;
  const msg = deliverExternalPartnerMail({
    playerId: targetPlayer,
    messageType: 'MYTHIC SKIN CODE',
    subject: {
      ar: `${codeRec.codeLabel} — ${skin.name.ar}`,
      en: `${codeRec.codeLabel} — ${skin.name.en}`,
    },
    body: {
      ar: `${skin.description.ar} (رسالة مستقلة مخصصة لحسابك فقط)`,
      en: `${skin.description.en} (Individual account-bound skin code)`,
    },
    code: codeRec.code,
    codeId: codeRec.id,
    cosmeticId: skin.id,
    rarity: skin.rarity,
    accent: skin.accentColor,
    expiresAt: codeRec.expiresAt,
    externalRef: options?.externalRef,
    actor: options?.actor ?? 'MYTHIC SKIN VAULT',
    suppressNotification: options?.suppressNotification,
  });
  if (msg) {
    codeRec.mailDeliveredAt = codeRec.mailDeliveredAt ?? msg.sentAt;
    return true;
  }
  return false;
}

function ensureInitialTenCodesAndMail(store: SkinCodesStore): boolean {
  const owner = getOwnerPartnerTarget();
  let changed = false;
  const nowMs = Date.now();
  const expiresAt = new Date(nowMs + 30 * 24 * 60 * 60 * 1000).toISOString();

  // Check each of the 10 skins independently using externalRef so restarts never duplicate messages
  for (const skin of store.skins) {
    const initRef = `mythic_init_skin_${String(skin.slotIndex).padStart(2, '0')}`;
    const alreadyMailed = hasPartnerMessageByExternalRef(initRef);
    let existingCode = store.codes.find(
      (c) => c.batchId === 'initial_10_mythic_set' && c.skinId === skin.id,
    );

    if (!existingCode) {
      existingCode = {
        id: `sc_${crypto.randomBytes(6).toString('hex')}`,
        code: generateUniqueCode(store),
        codeLabel: skin.codeLabel,
        skinId: skin.id,
        rarity: skin.rarity,
        assignedPlayerId: owner.playerId,
        assignedDisplayName: owner.displayName,
        singleUse: true,
        maxUses: 1,
        usesUsed: 0,
        status: 'active',
        disabled: false,
        createdAt: new Date(nowMs + skin.slotIndex * 100).toISOString(),
        expiresAt,
        createdBy: 'YOS_SKIN_VAULT_INIT',
        batchId: 'initial_10_mythic_set',
        mailDeliveredAt: null,
        lastRedeemedAt: null,
        lastRedeemedBy: null,
      };
      store.codes.unshift(existingCode);
      changed = true;
    }

    if (!alreadyMailed) {
      const delivered = deliverCodeToPartnerMail(existingCode, skin, {
        externalRef: initRef,
        actor: 'MYTHIC SKIN VAULT',
        suppressNotification: skin.slotIndex < 10, // One clean summary-friendly notification on #10 + 10 separate inbox messages
      });
      if (delivered) changed = true;
    }
  }
  return changed;
}

function loadStore(): SkinCodesStore {
  if (cachedStore) return cachedStore;
  ensureDir();
  const store: SkinCodesStore = {
    skins: readJson<MythicSkinDef[]>(FILES.skins, DEFAULT_MYTHIC_SKINS),
    styles: readJson<MythicSkinStyleDef[]>(FILES.styles, DEFAULT_STYLES),
    codes: readJson<MythicSkinCodeRecord[]>(FILES.codes, []),
    redemptions: readJson<SkinCodeRedemptionRecord[]>(FILES.redemptions, []),
    inventory: readJson<PlayerSkinInventoryRecord[]>(FILES.inventory, []),
  };
  if (store.skins.length !== DEFAULT_MYTHIC_SKINS.length) {
    store.skins = DEFAULT_MYTHIC_SKINS;
  }
  if (store.styles.length === 0) {
    store.styles = DEFAULT_STYLES;
  }
  syncExpiryStatuses(store);
  persist(store);
  cachedStore = store;

  // Register live status callback with Partner Mail so messages reflect redeemed/expired/revoked state in real time
  setExternalCodeStatusResolver((rawCode: string) => {
    const rec = store.codes.find((c) => c.code.toUpperCase() === rawCode.toUpperCase());
    if (!rec) return null;
    return {
      status: computeEffectiveStatus(rec),
      expiresAt: rec.expiresAt,
      redeemedAt: rec.lastRedeemedAt,
    };
  });

  if (ensureInitialTenCodesAndMail(store)) {
    persist(store, ['codes']);
  }
  return store;
}

function recordPlayerInventoryUnlock(store: SkinCodesStore, playerId: string, skinId: string): void {
  const now = new Date().toISOString();
  let inv = store.inventory.find((r) => r.playerId === playerId);
  if (!inv) {
    inv = { playerId, unlockedSkinIds: [], updatedAt: now };
    store.inventory.push(inv);
  }
  if (!inv.unlockedSkinIds.includes(skinId)) {
    inv.unlockedSkinIds.push(skinId);
  }
  inv.updatedAt = now;
}

// ---------------------------------------------------------------------------
// ROUTE REGISTRATION
// ---------------------------------------------------------------------------
export function registerSkinCodeRoutes(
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

  // ---------------- PUBLIC CATALOG (NO CODES EXPOSED!) ----------------
  app.get('/api/skin-codes/catalog', (req: Request, res: Response) => {
    const store = loadStore();
    const playerId = cleanStr(req.query.playerId, 80);
    const inv = playerId ? store.inventory.find((r) => r.playerId === playerId) : null;
    const econSnap = playerId ? getEconomySnapshotForPlayer(playerId) : null;
    const ownedSet = new Set<string>([
      ...(inv?.unlockedSkinIds ?? []),
      ...(econSnap?.unlockedCosmetics ?? []),
    ]);

    res.json({
      skins: store.skins.map((s) => ({
        ...s,
        owned: ownedSet.has(s.id),
      })),
      styles: store.styles,
    });
  });

  // ---------------- PUBLIC CODE PREVIEW LOOKUP (SINGLE CODE ONLY) ----------------
  app.post('/api/skin-codes/lookup', (req: Request, res: Response) => {
    const rawCode = cleanStr(req.body?.code, 64).toUpperCase();
    const playerId = cleanStr(req.body?.playerId, 80);
    if (!rawCode) {
      res.status(400).json({ error: 'INVALID_CODE', message: { ar: 'أدخل كود استرداد صالح.', en: 'Enter a valid redeem code.' } });
      return;
    }

    const store = loadStore();
    const rec = store.codes.find((c) => c.code.toUpperCase() === rawCode);
    if (!rec) {
      res.status(404).json({
        error: 'INVALID_CODE',
        status: 'INVALID CODE',
        message: { ar: 'INVALID CODE: الكود غير صالح.', en: 'INVALID CODE: This code is invalid.' },
      });
      return;
    }

    const skin = store.skins.find((s) => s.id === rec.skinId) ?? null;
    const status = computeEffectiveStatus(rec);
    const wrongOwner = Boolean(playerId && rec.assignedPlayerId && rec.assignedPlayerId !== playerId);

    res.json({
      found: true,
      skin,
      codeLabel: rec.codeLabel,
      rarity: rec.rarity,
      status: wrongOwner ? 'WRONG_OWNER' : status.toUpperCase(),
      expiresAt: rec.expiresAt,
      usesUsed: rec.usesUsed,
      maxUses: rec.maxUses,
      boundToAccount: Boolean(rec.assignedPlayerId),
    });
  });

  // ---------------- ATOMIC CODE REDEMPTION ----------------
  app.post('/api/skin-codes/redeem', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, 80);
    const displayName = cleanStr(req.body?.displayName, 48) || playerId;
    const rawCode = cleanStr(req.body?.code, 64).toUpperCase();

    if (!playerId || !rawCode) {
      res.status(400).json({
        error: 'INVALID_CODE',
        status: 'INVALID CODE',
        message: { ar: 'INVALID CODE: الكود غير صالح.', en: 'INVALID CODE: Code is required.' },
      });
      return;
    }

    // Atomic critical-section guard against concurrent double-redeem races
    if (redeemLock) {
      res.status(409).json({
        error: 'ALREADY_USED',
        status: 'ALREADY USED',
        message: { ar: 'ALREADY USED: تتم معالجة الكود حالياً، حاول بعد لحظة.', en: 'ALREADY USED: Redemption already in progress.' },
      });
      return;
    }

    redeemLock = true;
    try {
      const store = loadStore();
      syncExpiryStatuses(store);

      const rec = store.codes.find((c) => c.code.toUpperCase() === rawCode);
      if (!rec) {
        res.status(404).json({
          error: 'INVALID_CODE',
          status: 'INVALID CODE',
          message: { ar: 'INVALID CODE: الكود غير صالح.', en: 'INVALID CODE: Code not found or invalid.' },
        });
        return;
      }

      if (rec.disabled || rec.status === 'revoked') {
        res.status(410).json({
          error: 'EXPIRED',
          status: 'EXPIRED',
          message: { ar: 'EXPIRED: تم تعطيل الكود أو انتهت صلاحيته.', en: 'EXPIRED: This code has been disabled.' },
        });
        return;
      }

      if (rec.assignedPlayerId && rec.assignedPlayerId !== playerId) {
        const db = getAdminDb();
        const ipMasked = maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps);
        appendAuditLog(db, {
          actorUsername: playerId,
          actorRole: 'SYSTEM',
          action: 'SKIN_CODE_CROSS_ACCOUNT_BLOCKED',
          targetAccount: rec.id,
          beforeValue: rec.assignedPlayerId,
          afterValue: playerId,
          reason: `Blocked cross-account redeem for ${rec.skinId}`,
          result: 'DENIED',
          ipMasked,
        });
        saveAdminDb(db);
        res.status(403).json({
          error: 'CODE_WRONG_OWNER',
          status: 'WRONG OWNER',
          message: {
            ar: 'هذا الكود مخصص لحساب لاعب آخر ولا يمكن استخدامه من هذا الحساب.',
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
          status: 'EXPIRED',
          message: { ar: 'EXPIRED: انتهت صلاحية الكود.', en: 'EXPIRED: This code has expired.' },
        });
        return;
      }

      if (rec.usesUsed >= rec.maxUses || rec.status === 'redeemed') {
        res.status(409).json({
          error: 'ALREADY_USED',
          status: 'ALREADY USED',
          message: { ar: 'ALREADY USED: الكود مستخدم مسبقًا.', en: 'ALREADY USED: This code has already been used.' },
        });
        return;
      }

      const skin = store.skins.find((s) => s.id === rec.skinId);
      if (!skin) {
        res.status(404).json({
          error: 'INVALID_CODE',
          status: 'INVALID CODE',
          message: { ar: 'INVALID CODE: السكن المرتبط غير متوفر.', en: 'INVALID CODE: Linked skin missing.' },
        });
        return;
      }

      // Check existing ownership & unlock in real server-authoritative economy
      const { alreadyOwned } = unlockCosmeticAtomic({
        playerId,
        cosmeticId: skin.id,
        sourceId: `skin_code_${rec.id}`,
        idempotencyKey: `skc_${rec.id}_${playerId}_${rec.usesUsed}`,
      });

      const db = getAdminDb();
      const ipMasked = maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps);

      if (alreadyOwned) {
        recordPlayerInventoryUnlock(store, playerId, skin.id);
        persist(store, ['inventory']);
        res.status(409).json({
          error: 'ALREADY_OWNED',
          status: 'ALREADY OWNED',
          skin,
          message: { ar: 'ALREADY OWNED: السكن موجود في حسابك.', en: 'ALREADY OWNED: You already own this skin.' },
        });
        return;
      }

      const now = new Date().toISOString();
      rec.usesUsed += 1;
      rec.lastRedeemedAt = now;
      rec.lastRedeemedBy = playerId;
      if (rec.usesUsed >= rec.maxUses) {
        rec.status = 'redeemed';
      }

      recordPlayerInventoryUnlock(store, playerId, skin.id);
      store.redemptions.unshift({
        id: `sred_${crypto.randomBytes(6).toString('hex')}`,
        codeId: rec.id,
        code: rec.code,
        skinId: skin.id,
        playerId,
        displayName,
        result: 'SUCCESS',
        redeemedAt: now,
        ipMasked,
      });
      if (store.redemptions.length > 3000) store.redemptions.length = 3000;

      persist(store, ['codes', 'redemptions', 'inventory']);
      incrementPartnerExternalRedemption(playerId, skin.id, rec.id);

      appendAuditLog(db, {
        actorUsername: displayName,
        actorRole: 'SYSTEM',
        action: 'MYTHIC_SKIN_CODE_REDEEMED',
        targetAccount: `${playerId} -> ${skin.id}`,
        beforeValue: 'locked',
        afterValue: `unlocked (${rec.id})`,
        reason: `Redeemed ${rec.codeLabel}`,
        result: 'SUCCESS',
        ipMasked,
      });
      saveAdminDb(db);

      res.json({
        ok: true,
        status: 'SUCCESS',
        skin,
        unlockedCosmeticId: skin.id,
        codeLabel: rec.codeLabel,
        message: { ar: 'SUCCESS: تم فتح السكن بنجاح!', en: 'SUCCESS: Skin unlocked successfully!' },
        economySnapshot: getEconomySnapshotForPlayer(playerId),
      });
    } finally {
      redeemLock = false;
    }
  });

  // ---------------------------------------------------------------------------
  // GOD ADMIN — MYTHIC SKIN CODE MANAGER (/api/admin/skin-codes/*)
  // ---------------------------------------------------------------------------
  app.get('/api/admin/skin-codes/overview', helpers.requireAdmin('dashboard.read'), (_req: Request, res: Response) => {
    const store = loadStore();
    if (syncExpiryStatuses(store)) persist(store, ['codes']);
    const knownPlayers = listEconomyPlayersBasic();
    const activePartners = listActivePartnersBasic();

    res.json({
      stats: {
        totalSkins: store.skins.length,
        totalCodes: store.codes.length,
        activeCodes: store.codes.filter((c) => computeEffectiveStatus(c) === 'active').length,
        redeemedCodes: store.codes.filter((c) => computeEffectiveStatus(c) === 'redeemed').length,
        expiredCodes: store.codes.filter((c) => computeEffectiveStatus(c) === 'expired').length,
        revokedCodes: store.codes.filter((c) => computeEffectiveStatus(c) === 'revoked').length,
        totalRedemptions: store.redemptions.length,
      },
      skins: store.skins,
      codes: store.codes.slice(0, 300),
      redemptions: store.redemptions.slice(0, 120),
      knownPlayers,
      activePartners,
      ownerTarget: getOwnerPartnerTarget(),
    });
  });

  // Admin: Generate a brand-new set of 10 unique codes (1 per Mythic skin)
  app.post('/api/admin/skin-codes/generate-set', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
    const staff = helpers.getAdminStaff(req);
    const store = loadStore();
    const owner = getOwnerPartnerTarget();
    const assignedPlayerId = cleanStr(req.body?.assignedPlayerId, 80) || null;
    const expiryDays = Math.max(1, Math.min(365, Math.trunc(Number(req.body?.expiryDays ?? 30))));
    const maxUses = Math.max(1, Math.min(1000, Math.trunc(Number(req.body?.maxUses ?? 1))));
    const sendToPartnerMail = Boolean(req.body?.sendToPartnerMail);

    const knownPlayers = listEconomyPlayersBasic();
    const assignedPlayer = assignedPlayerId
      ? knownPlayers.find((p) => p.playerId === assignedPlayerId) ??
        (assignedPlayerId === owner.playerId ? { displayName: owner.displayName } : null)
      : null;

    const batchId = `set_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    const nowMs = Date.now();
    const expiresAt = new Date(nowMs + expiryDays * 24 * 60 * 60 * 1000).toISOString();
    const created: MythicSkinCodeRecord[] = [];
    let mailedCount = 0;

    for (const skin of store.skins) {
      const rec: MythicSkinCodeRecord = {
        id: `sc_${crypto.randomBytes(6).toString('hex')}`,
        code: generateUniqueCode(store),
        codeLabel: skin.codeLabel,
        skinId: skin.id,
        rarity: skin.rarity,
        assignedPlayerId,
        assignedDisplayName: assignedPlayer?.displayName ?? (assignedPlayerId ? assignedPlayerId : null),
        singleUse: maxUses === 1,
        maxUses,
        usesUsed: 0,
        status: 'active',
        disabled: false,
        createdAt: new Date(nowMs + skin.slotIndex * 10).toISOString(),
        expiresAt,
        createdBy: staff?.username || 'ADMIN',
        batchId,
        mailDeliveredAt: null,
        lastRedeemedAt: null,
        lastRedeemedBy: null,
      };
      store.codes.unshift(rec);
      created.push(rec);

      if (sendToPartnerMail) {
        const ok = deliverCodeToPartnerMail(rec, skin, {
          actor: staff?.username || 'MYTHIC SKIN VAULT',
          suppressNotification: skin.slotIndex < store.skins.length,
        });
        if (ok) mailedCount += 1;
      }
    }

    persist(store, ['codes']);
    const db = getAdminDb();
    appendAuditLog(db, {
      actorUsername: staff?.username || 'ADMIN',
      actorRole: staff?.role || 'ADMIN',
      action: 'MYTHIC_SKIN_CODES_BATCH_10',
      targetAccount: assignedPlayerId ?? 'PUBLIC',
      beforeValue: '-',
      afterValue: `batch=${batchId}, count=${created.length}, mailed=${mailedCount}`,
      reason: 'Generated 10 unique mythic skin redeem codes',
      result: 'SUCCESS',
      ipMasked: maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);

    res.status(201).json({ ok: true, batchId, created, mailedCount });
  });

  // Admin: Generate single or bulk custom codes for a chosen skin
  app.post('/api/admin/skin-codes/generate', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
    const staff = helpers.getAdminStaff(req);
    const store = loadStore();
    const skinId = cleanStr(req.body?.skinId, 60);
    const skin = store.skins.find((s) => s.id === skinId);
    if (!skin) {
      res.status(404).json({ error: 'SKIN_NOT_FOUND' });
      return;
    }

    const quantity = Math.max(1, Math.min(50, Math.trunc(Number(req.body?.quantity ?? 1))));
    const maxUses = Math.max(1, Math.min(10000, Math.trunc(Number(req.body?.maxUses ?? 1))));
    const expiryDays = Math.max(1, Math.min(365, Math.trunc(Number(req.body?.expiryDays ?? 30))));
    const assignedPlayerId = cleanStr(req.body?.assignedPlayerId, 80) || null;
    const sendToPartnerMail = Boolean(req.body?.sendToPartnerMail);
    const owner = getOwnerPartnerTarget();
    const knownPlayers = listEconomyPlayersBasic();
    const assignedPlayer = assignedPlayerId
      ? knownPlayers.find((p) => p.playerId === assignedPlayerId) ??
        (assignedPlayerId === owner.playerId ? { displayName: owner.displayName } : null)
      : null;

    const batchId = `custom_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    const expiresAt = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000).toISOString();
    const created: MythicSkinCodeRecord[] = [];
    let mailedCount = 0;

    for (let i = 0; i < quantity; i++) {
      const rec: MythicSkinCodeRecord = {
        id: `sc_${crypto.randomBytes(6).toString('hex')}`,
        code: generateUniqueCode(store),
        codeLabel: quantity > 1 ? `${skin.codeLabel} #${i + 1}` : skin.codeLabel,
        skinId: skin.id,
        rarity: skin.rarity,
        assignedPlayerId,
        assignedDisplayName: assignedPlayer?.displayName ?? (assignedPlayerId ? assignedPlayerId : null),
        singleUse: maxUses === 1,
        maxUses,
        usesUsed: 0,
        status: 'active',
        disabled: false,
        createdAt: new Date().toISOString(),
        expiresAt,
        createdBy: staff?.username || 'ADMIN',
        batchId,
        mailDeliveredAt: null,
        lastRedeemedAt: null,
        lastRedeemedBy: null,
      };
      store.codes.unshift(rec);
      created.push(rec);
      if (sendToPartnerMail) {
        if (deliverCodeToPartnerMail(rec, skin, { actor: staff?.username || 'MYTHIC SKIN VAULT' })) {
          mailedCount += 1;
        }
      }
    }

    persist(store, ['codes']);
    res.status(201).json({ ok: true, created, mailedCount });
  });

  // Admin: Disable or Enable a code
  app.post('/api/admin/skin-codes/:id/toggle', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
    const staff = helpers.getAdminStaff(req);
    const store = loadStore();
    const rec = store.codes.find((c) => c.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'CODE_NOT_FOUND' });
      return;
    }
    const disabled = typeof req.body?.disabled === 'boolean' ? req.body.disabled : !rec.disabled;
    rec.disabled = disabled;
    rec.status = computeEffectiveStatus(rec);
    persist(store, ['codes']);

    const db = getAdminDb();
    appendAuditLog(db, {
      actorUsername: staff?.username || 'ADMIN',
      actorRole: staff?.role || 'ADMIN',
      action: disabled ? 'SKIN_CODE_DISABLED' : 'SKIN_CODE_ENABLED',
      targetAccount: rec.id,
      beforeValue: String(!disabled),
      afterValue: String(disabled),
      reason: 'Admin toggled mythic skin code status',
      result: 'SUCCESS',
      ipMasked: maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);
    res.json({ ok: true, code: rec });
  });

  // Admin: Reissue a replacement code (disables old code safely)
  app.post('/api/admin/skin-codes/:id/reissue', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
    const staff = helpers.getAdminStaff(req);
    const store = loadStore();
    const oldRec = store.codes.find((c) => c.id === req.params.id);
    if (!oldRec) {
      res.status(404).json({ error: 'CODE_NOT_FOUND' });
      return;
    }
    const skin = store.skins.find((s) => s.id === oldRec.skinId);
    if (!skin) {
      res.status(404).json({ error: 'SKIN_NOT_FOUND' });
      return;
    }

    oldRec.disabled = true;
    oldRec.status = 'revoked';

    const expiryDays = Math.max(1, Math.min(365, Math.trunc(Number(req.body?.expiryDays ?? 30))));
    const sendMail = Boolean(req.body?.sendToPartnerMail ?? true);
    const newRec: MythicSkinCodeRecord = {
      id: `sc_${crypto.randomBytes(6).toString('hex')}`,
      code: generateUniqueCode(store),
      codeLabel: oldRec.codeLabel,
      skinId: oldRec.skinId,
      rarity: oldRec.rarity,
      assignedPlayerId: oldRec.assignedPlayerId,
      assignedDisplayName: oldRec.assignedDisplayName,
      singleUse: oldRec.singleUse,
      maxUses: oldRec.maxUses,
      usesUsed: 0,
      status: 'active',
      disabled: false,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000).toISOString(),
      createdBy: staff?.username || 'ADMIN',
      batchId: `reissue_${oldRec.id}`,
      mailDeliveredAt: null,
      lastRedeemedAt: null,
      lastRedeemedBy: null,
      reissuedFromId: oldRec.id,
    };
    store.codes.unshift(newRec);

    let mailed = false;
    if (sendMail) {
      mailed = deliverCodeToPartnerMail(newRec, skin, { actor: staff?.username || 'MYTHIC SKIN VAULT' });
    }
    persist(store, ['codes']);
    res.json({ ok: true, oldCode: oldRec, newCode: newRec, mailed });
  });

  // Admin: Deliver an individual code message to Partner Mail
  app.post('/api/admin/skin-codes/:id/send-mail', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
    const staff = helpers.getAdminStaff(req);
    const store = loadStore();
    const rec = store.codes.find((c) => c.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'CODE_NOT_FOUND' });
      return;
    }
    const skin = store.skins.find((s) => s.id === rec.skinId);
    if (!skin) {
      res.status(404).json({ error: 'SKIN_NOT_FOUND' });
      return;
    }
    const delivered = deliverCodeToPartnerMail(rec, skin, { actor: staff?.username || 'MYTHIC SKIN VAULT' });
    persist(store, ['codes']);
    res.json({ ok: delivered, code: rec });
  });

  // Admin: Delete a code record (handy for QA cleanup / revoked entries)
  app.delete('/api/admin/skin-codes/:id', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
    const store = loadStore();
    const idx = store.codes.findIndex((c) => c.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'CODE_NOT_FOUND' });
      return;
    }
    store.codes.splice(idx, 1);
    persist(store, ['codes']);
    res.json({ ok: true });
  });

  // Admin: Export Codes List (CSV or JSON)
  app.get('/api/admin/skin-codes/export', helpers.requireAdmin('reports.export'), (req: Request, res: Response) => {
    const store = loadStore();
    const format = req.query.format === 'csv' ? 'csv' : 'json';
    if (format === 'csv') {
      const header = 'id,codeLabel,skinId,code,status,usesUsed,maxUses,assignedPlayerId,expiresAt,mailDeliveredAt';
      const lines = store.codes.map((c) =>
        [
          c.id,
          `"${c.codeLabel.replace(/"/g, '""')}"`,
          c.skinId,
          c.code,
          computeEffectiveStatus(c),
          c.usesUsed,
          c.maxUses,
          c.assignedPlayerId ?? 'PUBLIC',
          c.expiresAt,
          c.mailDeliveredAt ?? '',
        ].join(','),
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="yos-mythic-skin-codes.csv"');
      res.send([header, ...lines].join('\n'));
      return;
    }
    res.json({
      exportedAt: new Date().toISOString(),
      skins: store.skins,
      codes: store.codes,
      redemptions: store.redemptions,
    });
  });
}
