import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, NextFunction, Request, Response } from 'express';
import { appendAuditLog, getAdminDb, maskIp, saveAdminDb } from './adminDb.ts';
import type { StaffAccount } from './adminTypes.ts';
import {
  debitYosWalletAtomic,
  getEconomySnapshotForPlayer,
  getYosWalletBalance,
  unlockCosmeticAtomic,
} from './primeEconomy.ts';

// ---------------------------------------------------------------------------
// PERSISTED TABLES (data/lucky-royale/*.json) + yos_wallets via primeEconomy
// ---------------------------------------------------------------------------
const LR_DIR = path.resolve(process.cwd(), 'data', 'lucky-royale');

const FILES = {
  events: path.resolve(LR_DIR, 'lucky_royale_events.json'),
  wheels: path.resolve(LR_DIR, 'lucky_royale_wheels.json'),
  rewards: path.resolve(LR_DIR, 'lucky_royale_rewards.json'),
  probabilities: path.resolve(LR_DIR, 'lucky_royale_probabilities.json'),
  spins: path.resolve(LR_DIR, 'lucky_royale_spins.json'),
  history: path.resolve(LR_DIR, 'lucky_royale_history.json'),
  inventory: path.resolve(LR_DIR, 'reward_inventory.json'),
  tokens: path.resolve(LR_DIR, 'exchange_tokens.json'),
  exchangeTx: path.resolve(LR_DIR, 'exchange_transactions.json'),
  exchangeCatalog: path.resolve(LR_DIR, 'exchange_catalog.json'),
  magicCubeCatalog: path.resolve(LR_DIR, 'magic_cube_catalog.json'),
  evoItems: path.resolve(LR_DIR, 'evo_vault_items.json'),
  playerStates: path.resolve(LR_DIR, 'player_daily_states.json'),
} as const;

export interface BilingualText {
  ar: string;
  en: string;
}

export type LuckRarity =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythic'
  | 'ultra_mythic'
  | 'evo';

export type LuckCategoryId =
  | 'emote_collection'
  | 'evo_vault'
  | 'weapon_royale'
  | 'costume_collection'
  | 'gold_royale'
  | 'diamond_royale'
  | 'mythic_royale'
  | 'legendary_wheel'
  | 'partner_rewards';

export interface LuckRewardRecord {
  id: string;
  wheelId: string;
  cosmeticId?: string;
  rewardType: 'cosmetic' | 'token' | 'evo_material' | 'ticket' | 'coins' | 'kill_effect' | 'magic_cube' | 'cube_fragment';
  slot:
    | 'skin'
    | 'emote'
    | 'glider'
    | 'pickaxe'
    | 'backbling'
    | 'wrap'
    | 'bundle'
    | 'token'
    | 'evo_mat'
    | 'ticket'
    | 'coins'
    | 'magic_cube'
    | 'cube_fragment';
  name: BilingualText;
  description: BilingualText;
  rarity: LuckRarity;
  amount: number;
  duplicateTokens: number;
  imageUrl?: string;
  previewSkinId?: string;
  previewStyleVariant?: string;
  accentColor: string;
  isGrandPrize?: boolean;
  enabled: boolean;
}

export interface LuckProbabilityRecord {
  wheelId: string;
  rewardId: string;
  weight: number; // Relative integer weight (>= 1)
  updatedAt: string;
}

export interface LuckWheelRecord {
  id: string;
  category: LuckCategoryId;
  slug: string;
  title: BilingualText;
  subtitle: BilingualText;
  description: BilingualText;
  accentColor: string;
  secondaryColor: string;
  themeStyle: 'green_lightning' | 'obsidian_gold' | 'crimson_mythic' | 'cyan_evo' | 'violet_time' | 'royal_partner';
  featuredSkinIds: string[];
  singleSpinPriceGems: number;
  tenPlusOnePriceGems: number;
  ticketPriceGems: number;
  discountPercent: number;
  pityGuaranteedAt: number; // 0 = disabled, e.g., 50 spins guarantees a mythic/grand prize
  pityTargetRarity: LuckRarity;
  bonusPerTenSpins: number; // 1 for 10+1
  allowFreeSpin: boolean;
  published: boolean;
  eventId?: string;
  sortOrder: number;
  updatedAt: string;
}

export interface LuckEventRecord {
  id: string;
  slug: string;
  title: BilingualText;
  subtitle: BilingualText;
  description: BilingualText;
  wheelId: string;
  bannerKey: 'neon_arena' | 'evo_vault' | 'time_collapse';
  accentColor: string;
  startDate: string;
  endDate: string;
  discountPercent: number;
  conditions: BilingualText;
  featuredRewardIds: string[];
  active: boolean;
}

export interface LuckSpinRecord {
  id: string;
  idempotencyKey: string;
  playerId: string;
  wheelId: string;
  mode: 'single' | 'ten_plus_one' | 'free';
  totalSpins: number;
  costGems: number;
  ticketsUsed: number;
  createdAt: string;
}

export interface LuckHistoryEntry {
  id: string;
  spinId: string;
  playerId: string;
  wheelId: string;
  wheelTitle: BilingualText;
  rewardId: string;
  cosmeticId?: string;
  rewardName: BilingualText;
  rarity: LuckRarity;
  slot: LuckRewardRecord['slot'];
  amount: number;
  wasDuplicate: boolean;
  tokensEarned: number;
  sectorIndex: number;
  isGrandPrize: boolean;
  usedFreeSpin: boolean;
  createdAt: string;
}

export interface RewardInventoryRecord {
  playerId: string;
  cosmeticIds: string[];
  evoMaterials: number;
  killEffects: string[];
  evoLevels: Record<string, number>; // evoItemId -> 1..7
  updatedAt: string;
}

export interface ExchangeTokensRecord {
  playerId: string;
  balance: number;
  lifetimeEarned: number;
  lifetimeSpent: number;
  freeTickets: number;
  magicCubes?: number;
  cubeFragments?: number;
  dailyFreeSpinDate?: string;
  dailyLoginDate?: string;
  weeklyClaimKey?: string;
  missionProgress: {
    spinsToday: number;
    spinsTodayDate: string;
    claimedMissionIds: string[];
  };
  pityCounters: Record<string, number>; // wheelId -> spins since last grand prize
  updatedAt: string;
}

export interface ExchangeTransactionRecord {
  id: string;
  idempotencyKey: string;
  playerId: string;
  kind:
    | 'duplicate_convert'
    | 'reward_drop'
    | 'exchange_purchase'
    | 'ticket_buy'
    | 'evo_upgrade'
    | 'daily_free'
    | 'mission_reward'
    | 'cube_craft'
    | 'cube_exchange'
    | 'admin_adjust';
  tokensDelta: number;
  balanceAfter: number;
  evoMatDelta: number;
  ticketsDelta: number;
  magicCubesDelta?: number;
  cubeFragmentsDelta?: number;
  description: BilingualText;
  meta?: Record<string, string | number | boolean>;
  createdAt: string;
}

export interface ExchangeCatalogItem {
  id: string;
  cosmeticId?: string;
  rewardType: 'cosmetic' | 'evo_material' | 'ticket' | 'kill_effect';
  slot: 'skin' | 'emote' | 'glider' | 'pickaxe' | 'backbling' | 'wrap' | 'evo_mat' | 'ticket';
  name: BilingualText;
  description: BilingualText;
  rarity: LuckRarity;
  tokenPrice: number;
  amount: number;
  accentColor: string;
  stockLimit?: number; // 0 or undefined = unlimited
  enabled: boolean;
}

export interface MagicCubeCatalogItem {
  id: string;
  cosmeticId: string;
  slot: 'skin' | 'emote' | 'glider' | 'pickaxe' | 'backbling' | 'wrap';
  name: BilingualText;
  description: BilingualText;
  rarity: LuckRarity;
  cubeCost: number;
  accentColor: string;
  featuredTag?: BilingualText;
  enabled: boolean;
}

export interface EvoVaultItemRecord {
  id: string;
  cosmeticId: string;
  previewSkinId: string;
  previewStyleVariant?: string;
  itemKind: 'evo_weapon' | 'evo_skin';
  name: BilingualText;
  description: BilingualText;
  rarity: 'evo';
  accentColor: string;
  secondaryColor: string;
  maxLevel: number;
  levels: Array<{
    level: number;
    title: BilingualText;
    perks: BilingualText;
    evoMatCost: number;
    tokenCost: number;
    cosmeticBonus?: string;
    fxTag: string;
  }>;
  enabled: boolean;
}

export interface PlayerDailyState {
  playerId: string;
  lastFreeSpinAt?: string;
  lastLoginGiftAt?: string;
  lastWeeklyGiftAt?: string;
  loginStreak: number;
  updatedAt: string;
}

interface LuckyRoyaleStore {
  events: LuckEventRecord[];
  wheels: LuckWheelRecord[];
  rewards: LuckRewardRecord[];
  probabilities: LuckProbabilityRecord[];
  spins: LuckSpinRecord[];
  history: LuckHistoryEntry[];
  inventory: RewardInventoryRecord[];
  tokens: ExchangeTokensRecord[];
  exchangeTx: ExchangeTransactionRecord[];
  exchangeCatalog: ExchangeCatalogItem[];
  magicCubeCatalog: MagicCubeCatalogItem[];
  evoItems: EvoVaultItemRecord[];
  playerStates: PlayerDailyState[];
}

export const DUPLICATE_TOKEN_VALUE_BY_RARITY: Record<LuckRarity, number> = {
  common: 2,
  uncommon: 4,
  rare: 8,
  epic: 18,
  legendary: 40,
  mythic: 90,
  ultra_mythic: 160,
  evo: 120,
};

export const RARITY_ORDER: Record<LuckRarity, number> = {
  common: 1,
  uncommon: 2,
  rare: 3,
  epic: 4,
  legendary: 5,
  mythic: 6,
  evo: 7,
  ultra_mythic: 8,
};

function ensureDir(): void {
  if (!fs.existsSync(LR_DIR)) {
    fs.mkdirSync(LR_DIR, { recursive: true });
  }
}

function readJson<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath: string, value: unknown): void {
  ensureDir();
  const tmp = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

function cleanStr(v: unknown, fallback = '', max = 140): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : fallback;
}

function safeImageUrl(url: unknown): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed.slice(0, 400);
  if (/^https?:\/\//i.test(trimmed) && trimmed.length <= 512) return trimmed;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(trimmed) && trimmed.length <= 360000) return trimmed;
  return '';
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function currentWeekKey(): string {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  const diffDays = Math.floor((now.getTime() - start.getTime()) / 86400000);
  const week = Math.ceil((diffDays + start.getUTCDay() + 1) / 7);
  return `${now.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------
// DEFAULT SEED DATA (100% ORIGINAL YOSBROS ASSETS & EXISTING COSMETIC IDS)
// ---------------------------------------------------------------------------
function makeDefaultWheels(): LuckWheelRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'wheel_legendary',
      category: 'legendary_wheel',
      slug: 'yos-legendary-wheel',
      title: { ar: 'عجلة YOS الأسطورية', en: 'YOS LEGENDARY WHEEL' },
      subtitle: { ar: 'طاقة البرق الأخضر • الجوائز الكبرى', en: 'Neon Green Lightning • Grand Prizes' },
      description: {
        ar: 'العجلة الرئيسية الفاخرة! اسحب للفوز بسكنات CHRONOVEX و INFERNUS و SKELETON GOD ورموز الاستبدال النادرة.',
        en: 'The flagship Luck Royale wheel featuring Chronovex, Infernus Dragon, Skeleton God, and YOS Tokens.',
      },
      accentColor: '#22c55e',
      secondaryColor: '#facc15',
      themeStyle: 'green_lightning',
      featuredSkinIds: ['skin_chronovex', 'skin_infernus_dragon', 'skin_skeleton_god'],
      singleSpinPriceGems: 79,
      tenPlusOnePriceGems: 179,
      ticketPriceGems: 75,
      discountPercent: 0,
      pityGuaranteedAt: 50,
      pityTargetRarity: 'legendary',
      bonusPerTenSpins: 1,
      allowFreeSpin: true,
      published: true,
      eventId: 'evt_green_light',
      sortOrder: 1,
      updatedAt: now,
    },
    {
      id: 'wheel_evo_vault',
      category: 'evo_vault',
      slug: 'yos-evo-vault',
      title: { ar: 'خزنة YOS EVO', en: 'YOS EVO VAULT' },
      subtitle: { ar: 'أسلحة وسكنات قابلة للتطور • 7 مستويات', en: 'Evolvable Skins & Weapons • 7 Tiers' },
      description: {
        ar: 'اجمع بلورات EVO لتطوير أسلحتك وسكناتك إلى المستوى 7 مع تأثيرات إقصاء وحركات حصرية.',
        en: 'Spin for EVO blueprint cores, evolution crystals, and evolvable mythic bundles up to Level 7.',
      },
      accentColor: '#10b981',
      secondaryColor: '#06b6d4',
      themeStyle: 'cyan_evo',
      featuredSkinIds: ['skin_null_x', 'skin_bloodbyte_x', 'skin_phantom_elite'],
      singleSpinPriceGems: 69,
      tenPlusOnePriceGems: 299,
      ticketPriceGems: 65,
      discountPercent: 10,
      pityGuaranteedAt: 40,
      pityTargetRarity: 'evo',
      bonusPerTenSpins: 1,
      allowFreeSpin: true,
      published: true,
      eventId: 'evt_evo_weapon',
      sortOrder: 2,
      updatedAt: now,
    },
    {
      id: 'wheel_mythic',
      category: 'mythic_royale',
      slug: 'yos-mythic-royale',
      title: { ar: 'YOS ميثيك رويال', en: 'YOS MYTHIC ROYALE' },
      subtitle: { ar: 'نخبة الملوك المحظورين', en: 'Ultra Mythic Legends' },
      description: {
        ar: 'أندر عجلة في اللعبة: YOSKIRO و YOS HIP HOP LEGEND و BAN ZERO و BLOODBYTE X و NULL X!',
        en: 'Home of the rarest Ultra Mythic titans: Yoskiro, YOS Hip Hop Legend, Ban Zero, Bloodbyte X, and Null X.',
      },
      accentColor: '#a855f7',
      secondaryColor: '#facc15',
      themeStyle: 'crimson_mythic',
      featuredSkinIds: ['skin_yoskiro', 'skin_hiphop_legend', 'skin_ban_zero'],
      singleSpinPriceGems: 99,
      tenPlusOnePriceGems: 499,
      ticketPriceGems: 95,
      discountPercent: 0,
      pityGuaranteedAt: 60,
      pityTargetRarity: 'mythic',
      bonusPerTenSpins: 1,
      allowFreeSpin: true,
      published: true,
      eventId: 'evt_mythic_skin',
      sortOrder: 3,
      updatedAt: now,
    },
    {
      id: 'wheel_emote',
      category: 'emote_collection',
      slug: 'yos-emote-collection',
      title: { ar: 'مجموعة الرقصات والحركات', en: 'YOS EMOTE COLLECTION' },
      subtitle: { ar: 'رقصات أسطورية وحركات دخول', en: 'Signature Emotes & Dances' },
      description: {
        ar: 'احصل على رقصات إيقاف الزمن، زئير التنين، تحول العظام، ورقصة الهيمنة الكاملة.',
        en: 'Collect signature dances including Stop Universe, Dragon Roar, Bone Transform, and YOS Legend Dance.',
      },
      accentColor: '#34d399',
      secondaryColor: '#a855f7',
      themeStyle: 'green_lightning',
      featuredSkinIds: ['skin_hiphop_legend', 'skin_phantom_hood', 'skin_chronovex'],
      singleSpinPriceGems: 39,
      tenPlusOnePriceGems: 179,
      ticketPriceGems: 35,
      discountPercent: 0,
      pityGuaranteedAt: 25,
      pityTargetRarity: 'epic',
      bonusPerTenSpins: 1,
      allowFreeSpin: true,
      published: true,
      eventId: 'evt_hiphop',
      sortOrder: 4,
      updatedAt: now,
    },
    {
      id: 'wheel_weapon',
      category: 'weapon_royale',
      slug: 'yos-weapon-royale',
      title: { ar: 'رويال الأسلحة والمظاهر', en: 'YOS WEAPON ROYALE' },
      subtitle: { ar: 'أغلفة وفؤوس ميثيك نارية', en: 'Mythic Wraps & Pickaxes' },
      description: {
        ar: 'مظاهر أسلحة نادرة ومصفوفات طاقة وفؤوس أسطورية بتأثيرات إضاءة حصرية.',
        en: 'High-contrast weapon wraps, dimensional blades, and dragon fangs.',
      },
      accentColor: '#f97316',
      secondaryColor: '#facc15',
      themeStyle: 'obsidian_gold',
      featuredSkinIds: ['skin_infernus_dragon', 'skin_bloodbyte_x', 'skin_omega_void'],
      singleSpinPriceGems: 49,
      tenPlusOnePriceGems: 219,
      ticketPriceGems: 45,
      discountPercent: 0,
      pityGuaranteedAt: 35,
      pityTargetRarity: 'legendary',
      bonusPerTenSpins: 1,
      allowFreeSpin: true,
      published: true,
      eventId: 'evt_evo_weapon',
      sortOrder: 5,
      updatedAt: now,
    },
    {
      id: 'wheel_costume',
      category: 'costume_collection',
      slug: 'yos-costume-collection',
      title: { ar: 'مجموعة الأزياء الملكية', en: 'YOS COSTUME COLLECTION' },
      subtitle: { ar: 'سكنات الأبطال والإمبراطورية', en: 'Champions & Royal Outfits' },
      description: {
        ar: 'أزياء حصرية متكاملة مع حقائب ظهر ومظلات فاخرة.',
        en: 'Curated battle outfits including Phantom Elite, Reality Sovereign, and Time Reaper.',
      },
      accentColor: '#38bdf8',
      secondaryColor: '#22c55e',
      themeStyle: 'violet_time',
      featuredSkinIds: ['skin_phantom_elite', 'skin_time_reaper', 'skin_frost_timelord'],
      singleSpinPriceGems: 59,
      tenPlusOnePriceGems: 259,
      ticketPriceGems: 55,
      discountPercent: 0,
      pityGuaranteedAt: 40,
      pityTargetRarity: 'legendary',
      bonusPerTenSpins: 1,
      allowFreeSpin: true,
      published: true,
      eventId: 'evt_time_collapse',
      sortOrder: 6,
      updatedAt: now,
    },
    {
      id: 'wheel_gold',
      category: 'gold_royale',
      slug: 'yos-gold-royale',
      title: { ar: 'YOS جولد رويال', en: 'YOS GOLD ROYALE' },
      subtitle: { ar: 'سحوبات يومية ميسّرة ورموز وفيرة', en: 'Everyday Spins & Abundant Tokens' },
      description: {
        ar: 'عجلة يومية بسعر منخفض للحصول على سكنات ذهبية وتذاكر مجانية ورموز استبدال.',
        en: 'Accessible daily royale packed with tokens, free tickets, and classic gold skins.',
      },
      accentColor: '#facc15',
      secondaryColor: '#f59e0b',
      themeStyle: 'obsidian_gold',
      featuredSkinIds: ['skin_royal_star', 'skin_solar_valkyrie', 'skin_ancient_emperor'],
      singleSpinPriceGems: 19,
      tenPlusOnePriceGems: 89,
      ticketPriceGems: 15,
      discountPercent: 0,
      pityGuaranteedAt: 20,
      pityTargetRarity: 'rare',
      bonusPerTenSpins: 1,
      allowFreeSpin: true,
      published: true,
      sortOrder: 7,
      updatedAt: now,
    },
    {
      id: 'wheel_partner',
      category: 'partner_rewards',
      slug: 'yos-partner-rewards',
      title: { ar: 'جوائز شركاء YOS', en: 'YOS PARTNER REWARDS' },
      subtitle: { ar: 'حصريات صناع المحتوى والشركاء', en: 'Creator & Partner Exclusives' },
      description: {
        ar: 'جوائز خاصة مميزة لبرنامج الشركاء تشمل YOSKIRO الملكة وتصاميم بريق الذهب.',
        en: 'Curated partner showcase featuring Yoskiro Queen, royal wraps, and bonus tickets.',
      },
      accentColor: '#fbbf24',
      secondaryColor: '#10b981',
      themeStyle: 'royal_partner',
      featuredSkinIds: ['skin_yoskiro_queen', 'skin_yoskiro', 'skin_royal_legend'],
      singleSpinPriceGems: 59,
      tenPlusOnePriceGems: 269,
      ticketPriceGems: 55,
      discountPercent: 0,
      pityGuaranteedAt: 45,
      pityTargetRarity: 'mythic',
      bonusPerTenSpins: 1,
      allowFreeSpin: true,
      published: true,
      eventId: 'evt_yoskiro_special',
      sortOrder: 8,
      updatedAt: now,
    },
  ];
}

function makeDefaultRewardsAndProbs(): { rewards: LuckRewardRecord[]; probabilities: LuckProbabilityRecord[] } {
  const now = new Date().toISOString();
  const rewards: LuckRewardRecord[] = [];
  const probabilities: LuckProbabilityRecord[] = [];

  const push = (r: LuckRewardRecord, weight: number) => {
    rewards.push(r);
    probabilities.push({ wheelId: r.wheelId, rewardId: r.id, weight, updatedAt: now });
  };

  // 1. YOS LEGENDARY WHEEL (8 crisp rarity sectors matching prompt!)
  push({
    id: 'rw_leg_common_tok',
    wheelId: 'wheel_legendary',
    rewardType: 'token',
    slot: 'token',
    name: { ar: 'رموز YOS (×2)', en: 'YOS Tokens (×2)' },
    description: { ar: 'تُستخدم في مركز الاستبدال.', en: 'Redeemable inside Exchange Center.' },
    rarity: 'common',
    amount: 2,
    duplicateTokens: 2,
    accentColor: '#94a3b8',
    enabled: true,
  }, 30);
  push({
    id: 'rw_leg_uncommon_tok',
    wheelId: 'wheel_legendary',
    rewardType: 'token',
    slot: 'token',
    name: { ar: 'رموز YOS (×5)', en: 'YOS Tokens (×5)' },
    description: { ar: 'حزمة رموز خضراء للترقية والاستبدال.', en: 'Emerald exchange token bundle.' },
    rarity: 'uncommon',
    amount: 5,
    duplicateTokens: 5,
    accentColor: '#4ade80',
    enabled: true,
  }, 24);
  push({
    id: 'rw_leg_rare_wrap',
    wheelId: 'wheel_legendary',
    cosmeticId: 'wrap_time_matrix',
    rewardType: 'cosmetic',
    slot: 'wrap',
    name: { ar: 'غلاف مصفوفة الزمن', en: 'Time Matrix Wrap' },
    description: { ar: 'مظهر سلاح نادر بطاقة الزمن.', en: 'Rare kinetic time weapon wrap.' },
    rarity: 'rare',
    amount: 1,
    duplicateTokens: 8,
    accentColor: '#38bdf8',
    enabled: true,
  }, 16);
  push({
    id: 'rw_leg_epic_ticket',
    wheelId: 'wheel_legendary',
    rewardType: 'ticket',
    slot: 'ticket',
    name: { ar: 'تذكرة سحب مجانية (×2)', en: 'Free Spin Ticket (×2)' },
    description: { ar: 'تتيح لك سحبتين مجانيتين على أي عجلة.', en: 'Grants 2 free spins on eligible wheels.' },
    rarity: 'epic',
    amount: 2,
    duplicateTokens: 18,
    accentColor: '#a855f7',
    enabled: true,
  }, 12);
  push({
    id: 'rw_leg_legend_chronovex',
    wheelId: 'wheel_legendary',
    cosmeticId: 'skin_chronovex',
    rewardType: 'cosmetic',
    slot: 'skin',
    name: { ar: 'CHRONOVEX', en: 'CHRONOVEX' },
    description: { ar: 'سيد الزمن الأسطوري بقدرات ضوئية مذهلة.', en: 'Legendary time sovereign with dynamic halo effects.' },
    rarity: 'legendary',
    amount: 1,
    duplicateTokens: 40,
    previewSkinId: 'skin_chronovex',
    accentColor: '#f59e0b',
    isGrandPrize: true,
    enabled: true,
  }, 7);
  push({
    id: 'rw_leg_mythic_skeleton',
    wheelId: 'wheel_legendary',
    cosmeticId: 'skin_skeleton_god',
    rewardType: 'cosmetic',
    slot: 'skin',
    name: { ar: 'SKELETON GOD', en: 'SKELETON GOD' },
    description: { ar: 'إله الهياكل العظمية الأسطوري بهالة بنفسجية.', en: 'Mythic underworld champion draped in spectral flames.' },
    rarity: 'mythic',
    amount: 1,
    duplicateTokens: 90,
    previewSkinId: 'skin_skeleton_god',
    accentColor: '#ec4899',
    isGrandPrize: true,
    enabled: true,
  }, 5);
  push({
    id: 'rw_leg_ultra_infernus',
    wheelId: 'wheel_legendary',
    cosmeticId: 'skin_infernus_dragon',
    rewardType: 'cosmetic',
    slot: 'skin',
    name: { ar: 'INFERNUS DRAGON', en: 'INFERNUS DRAGON' },
    description: { ar: 'تنين الجحيم الفائق بلهب أسطوري متجدد.', en: 'Ultra Mythic dragon warlord engulfed in volcanic fire.' },
    rarity: 'ultra_mythic',
    amount: 1,
    duplicateTokens: 160,
    previewSkinId: 'skin_infernus_dragon',
    accentColor: '#ef4444',
    isGrandPrize: true,
    enabled: true,
  }, 3);
  push({
    id: 'rw_leg_evo_core',
    wheelId: 'wheel_legendary',
    rewardType: 'evo_material',
    slot: 'evo_mat',
    name: { ar: 'بلورات EVO (×3)', en: 'EVO Crystals (×3)' },
    description: { ar: 'مواد أساسية لتطوير أسلحة وسكنات EVO حتى المستوى 7.', en: 'Core crystals for evolving EVO items to Lv.7.' },
    rarity: 'evo',
    amount: 3,
    duplicateTokens: 30,
    accentColor: '#10b981',
    isGrandPrize: true,
    enabled: true,
  }, 3);

  // 2. YOS EVO VAULT
  push({
    id: 'rw_evo_tok2', wheelId: 'wheel_evo_vault', rewardType: 'token', slot: 'token',
    name: { ar: 'رموز YOS (×3)', en: 'YOS Tokens (×3)' }, description: { ar: 'رموز للاستبدال الفوري.', en: 'Tokens for Exchange Center.' },
    rarity: 'common', amount: 3, duplicateTokens: 3, accentColor: '#94a3b8', enabled: true,
  }, 28);
  push({
    id: 'rw_evo_mat1', wheelId: 'wheel_evo_vault', rewardType: 'evo_material', slot: 'evo_mat',
    name: { ar: 'بلورة EVO (×2)', en: 'EVO Crystal (×2)' }, description: { ar: 'ترفع مستوى أسلحة وسكنات EVO.', en: 'Upgrades EVO skins and weapons.' },
    rarity: 'uncommon', amount: 2, duplicateTokens: 6, accentColor: '#22c55e', enabled: true,
  }, 24);
  push({
    id: 'rw_evo_wrap_black', wheelId: 'wheel_evo_vault', cosmeticId: 'wrap_black_matrix', rewardType: 'cosmetic', slot: 'wrap',
    name: { ar: 'غلاف المصفوفة السوداء', en: 'Black Matrix Wrap' }, description: { ar: 'تصميم رقمي متطور.', en: 'Digital matte weapon wrap.' },
    rarity: 'rare', amount: 1, duplicateTokens: 8, accentColor: '#38bdf8', enabled: true,
  }, 15);
  push({
    id: 'rw_evo_pick_breaker', wheelId: 'wheel_evo_vault', cosmeticId: 'pick_system_breaker', rewardType: 'cosmetic', slot: 'pickaxe',
    name: { ar: 'كاسر النظام EVO', en: 'System Breaker EVO' }, description: { ar: 'سلاح قريب متطور بوهج إلكتروني.', en: 'Evolving digital blade pickaxe.' },
    rarity: 'epic', amount: 1, duplicateTokens: 20, accentColor: '#a855f7', enabled: true,
  }, 11);
  push({
    id: 'rw_evo_mat5', wheelId: 'wheel_evo_vault', rewardType: 'evo_material', slot: 'evo_mat',
    name: { ar: 'حزمة بلورات EVO (×6)', en: 'EVO Crystal Pack (×6)' }, description: { ar: 'كمية كبيرة لتسريع التطور.', en: 'Bulk crystals for rapid evolution.' },
    rarity: 'legendary', amount: 6, duplicateTokens: 42, accentColor: '#facc15', isGrandPrize: true, enabled: true,
  }, 8);
  push({
    id: 'rw_evo_skin_nullx', wheelId: 'wheel_evo_vault', cosmeticId: 'skin_null_x', rewardType: 'cosmetic', slot: 'skin',
    name: { ar: 'NULL X — EVO', en: 'NULL X — EVO' }, description: { ar: 'محارب النظام المتطور بـ7 مستويات.', en: 'Cyber overlord with 7 evo tiers.' },
    rarity: 'evo', amount: 1, duplicateTokens: 120, previewSkinId: 'skin_null_x', accentColor: '#06b6d4', isGrandPrize: true, enabled: true,
  }, 6);
  push({
    id: 'rw_evo_skin_bloodbyte', wheelId: 'wheel_evo_vault', cosmeticId: 'skin_bloodbyte_x', rewardType: 'cosmetic', slot: 'skin',
    name: { ar: 'BLOODBYTE X — EVO', en: 'BLOODBYTE X — EVO' }, description: { ar: 'إصدار دموي ناري قابل للترقية الكاملة.', en: 'Apocalyptic evo armor with lethal trails.' },
    rarity: 'ultra_mythic', amount: 1, duplicateTokens: 150, previewSkinId: 'skin_bloodbyte_x', accentColor: '#ef4444', isGrandPrize: true, enabled: true,
  }, 4);
  push({
    id: 'rw_evo_glider_digital', wheelId: 'wheel_evo_vault', cosmeticId: 'glider_digital_wings', rewardType: 'cosmetic', slot: 'glider',
    name: { ar: 'أجنحة رقمية EVO', en: 'Digital Wings EVO' }, description: { ar: 'مظلة ضوئية فائقة.', en: 'Animated holographic glider wings.' },
    rarity: 'mythic', amount: 1, duplicateTokens: 85, accentColor: '#10b981', enabled: true,
  }, 4);

  // 3. YOS MYTHIC ROYALE
  push({
    id: 'rw_myt_tok4', wheelId: 'wheel_mythic', rewardType: 'token', slot: 'token',
    name: { ar: 'رموز YOS (×4)', en: 'YOS Tokens (×4)' }, description: { ar: 'رموز استبدال فاخرة.', en: 'Premium exchange tokens.' },
    rarity: 'common', amount: 4, duplicateTokens: 4, accentColor: '#94a3b8', enabled: true,
  }, 29);
  push({
    id: 'rw_myt_tok10', wheelId: 'wheel_mythic', rewardType: 'token', slot: 'token',
    name: { ar: 'رموز YOS (×10)', en: 'YOS Tokens (×10)' }, description: { ar: 'دفعة كبيرة من الرموز.', en: 'Large token drop.' },
    rarity: 'uncommon', amount: 10, duplicateTokens: 10, accentColor: '#4ade80', enabled: true,
  }, 22);
  push({
    id: 'rw_myt_ticket', wheelId: 'wheel_mythic', rewardType: 'ticket', slot: 'ticket',
    name: { ar: 'تذكرة سحب ميثيك (×1)', en: 'Mythic Spin Ticket (×1)' }, description: { ar: 'سحبة مجانية إضافية.', en: 'One complimentary spin ticket.' },
    rarity: 'rare', amount: 1, duplicateTokens: 10, accentColor: '#38bdf8', enabled: true,
  }, 16);
  push({
    id: 'rw_myt_wrap_blood', wheelId: 'wheel_mythic', cosmeticId: 'wrap_bloodbyte_matrix', rewardType: 'cosmetic', slot: 'wrap',
    name: { ar: 'غلاف BLOODBYTE', en: 'Bloodbyte Matrix Wrap' }, description: { ar: 'غلاف سلاح ميثيك أحمر وأسود.', en: 'Crimson circuit mythic weapon finish.' },
    rarity: 'epic', amount: 1, duplicateTokens: 20, accentColor: '#a855f7', enabled: true,
  }, 11);
  push({
    id: 'rw_myt_phantom', wheelId: 'wheel_mythic', cosmeticId: 'skin_phantom_elite', rewardType: 'cosmetic', slot: 'skin',
    name: { ar: 'PHANTOM ELITE', en: 'PHANTOM ELITE' }, description: { ar: 'شبح النخبة بزي تكتيكي مظلم.', en: 'Stealth elite shadow operative.' },
    rarity: 'legendary', amount: 1, duplicateTokens: 45, previewSkinId: 'skin_phantom_elite', accentColor: '#f59e0b', isGrandPrize: true, enabled: true,
  }, 8);
  push({
    id: 'rw_myt_hiphop', wheelId: 'wheel_mythic', cosmeticId: 'skin_hiphop_legend', rewardType: 'cosmetic', slot: 'skin',
    name: { ar: 'YOS HIP HOP LEGEND', en: 'YOS HIP HOP LEGEND' }, description: { ar: 'أسطورة الهيب هوب الملكية بـ5 أنماط.', en: 'Street royalty with 5 exclusive styles.' },
    rarity: 'ultra_mythic', amount: 1, duplicateTokens: 160, previewSkinId: 'skin_hiphop_legend', accentColor: '#facc15', isGrandPrize: true, enabled: true,
  }, 5);
  push({
    id: 'rw_myt_yoskiro', wheelId: 'wheel_mythic', cosmeticId: 'skin_yoskiro', rewardType: 'cosmetic', slot: 'skin',
    name: { ar: 'YOSKIRO — الملك المحظور', en: 'YOSKIRO — FORBIDDEN KING' }, description: { ar: 'أندر سكن في YOSBROS ROYALE.', en: 'The legendary forbidden monarch.' },
    rarity: 'ultra_mythic', amount: 1, duplicateTokens: 180, previewSkinId: 'skin_yoskiro', accentColor: '#ef4444', isGrandPrize: true, enabled: true,
  }, 4);
  push({
    id: 'rw_myt_banzero', wheelId: 'wheel_mythic', cosmeticId: 'skin_ban_zero', rewardType: 'cosmetic', slot: 'skin',
    name: { ar: 'BAN ZERO', en: 'BAN ZERO' }, description: { ar: 'مخترق النظام الأسطوري.', en: 'Glitch sovereign with shadow mode.' },
    rarity: 'mythic', amount: 1, duplicateTokens: 110, previewSkinId: 'skin_ban_zero', accentColor: '#22c55e', isGrandPrize: true, enabled: true,
  }, 5);

  // 4. EMOTE COLLECTION
  push({
    id: 'rw_em_tok2', wheelId: 'wheel_emote', rewardType: 'token', slot: 'token',
    name: { ar: 'رموز YOS (×2)', en: 'YOS Tokens (×2)' }, description: { ar: 'للاستبدال.', en: 'Exchange tokens.' },
    rarity: 'common', amount: 2, duplicateTokens: 2, accentColor: '#94a3b8', enabled: true,
  }, 30);
  push({
    id: 'rw_em_wave', wheelId: 'wheel_emote', cosmeticId: 'emote_victory_wave', rewardType: 'cosmetic', slot: 'emote',
    name: { ar: 'تحية النصر', en: 'Victory Wave' }, description: { ar: 'حركة كلاسيكية.', en: 'Classic victory wave emote.' },
    rarity: 'uncommon', amount: 1, duplicateTokens: 5, accentColor: '#4ade80', enabled: true,
  }, 20);
  push({
    id: 'rw_em_spin', wheelId: 'wheel_emote', cosmeticId: 'emote_cosmic_spin', rewardType: 'cosmetic', slot: 'emote',
    name: { ar: 'الدوران الكوني', en: 'Cosmic Spin' }, description: { ar: 'دوران احتفالي رائع.', en: 'Stylish spinning flourish.' },
    rarity: 'rare', amount: 1, duplicateTokens: 9, accentColor: '#38bdf8', enabled: true,
  }, 16);
  push({
    id: 'rw_em_crown', wheelId: 'wheel_emote', cosmeticId: 'emote_crown_drop', rewardType: 'cosmetic', slot: 'emote',
    name: { ar: 'إسقاط التاج', en: 'Crown Drop' }, description: { ar: 'إسقاط تاج ملكي.', en: 'Drop the crown celebration.' },
    rarity: 'epic', amount: 1, duplicateTokens: 18, accentColor: '#a855f7', enabled: true,
  }, 12);
  push({
    id: 'rw_em_dragon', wheelId: 'wheel_emote', cosmeticId: 'emote_dragon_roar', rewardType: 'cosmetic', slot: 'emote',
    name: { ar: 'زئير التنين', en: 'Dragon Roar' }, description: { ar: 'زئير أسطوري ناري.', en: 'Legendary flame roar emote.' },
    rarity: 'legendary', amount: 1, duplicateTokens: 40, accentColor: '#f97316', isGrandPrize: true, enabled: true,
  }, 9);
  push({
    id: 'rw_em_bone', wheelId: 'wheel_emote', cosmeticId: 'emote_bone_transform', rewardType: 'cosmetic', slot: 'emote',
    name: { ar: 'تحوّل العظام', en: 'Bone Transform' }, description: { ar: 'تحول أسطوري مظلم.', en: 'Mythic spectral transformation.' },
    rarity: 'mythic', amount: 1, duplicateTokens: 90, accentColor: '#ec4899', isGrandPrize: true, enabled: true,
  }, 6);
  push({
    id: 'rw_em_stop', wheelId: 'wheel_emote', cosmeticId: 'emote_stop_universe', rewardType: 'cosmetic', slot: 'emote',
    name: { ar: 'إيقاف الكون', en: 'Stop Universe' }, description: { ar: 'رقصة Chronovex لإيقاف الزمن.', en: 'Time-freeze mythic signature emote.' },
    rarity: 'ultra_mythic', amount: 1, duplicateTokens: 140, accentColor: '#22c55e', isGrandPrize: true, enabled: true,
  }, 4);
  push({
    id: 'rw_em_domination', wheelId: 'wheel_emote', cosmeticId: 'emote_total_domination', rewardType: 'cosmetic', slot: 'emote',
    name: { ar: 'الهيمنة الكاملة', en: 'Total Domination' }, description: { ar: 'حركة EVO النادرة.', en: 'Rare EVO victory emote.' },
    rarity: 'evo', amount: 1, duplicateTokens: 100, accentColor: '#ef4444', enabled: true,
  }, 3);

  // 5. WEAPON ROYALE
  push({
    id: 'rw_wp_tok2', wheelId: 'wheel_weapon', rewardType: 'token', slot: 'token',
    name: { ar: 'رموز YOS (×2)', en: 'YOS Tokens (×2)' }, description: { ar: 'للاستبدال.', en: 'Exchange tokens.' },
    rarity: 'common', amount: 2, duplicateTokens: 2, accentColor: '#94a3b8', enabled: true,
  }, 28);
  push({
    id: 'rw_wp_mat1', wheelId: 'wheel_weapon', rewardType: 'evo_material', slot: 'evo_mat',
    name: { ar: 'بلورة EVO (×1)', en: 'EVO Crystal (×1)' }, description: { ar: 'ترقية الأسلحة.', en: 'Weapon evolution material.' },
    rarity: 'uncommon', amount: 1, duplicateTokens: 5, accentColor: '#4ade80', enabled: true,
  }, 22);
  push({
    id: 'rw_wp_wrap_gold', wheelId: 'wheel_weapon', cosmeticId: 'wrap_gold_rush', rewardType: 'cosmetic', slot: 'wrap',
    name: { ar: 'غلاف اندفاع الذهب', en: 'Gold Rush Wrap' }, description: { ar: 'لمعة ذهبية كلاسيكية.', en: 'Brushed liquid gold weapon finish.' },
    rarity: 'rare', amount: 1, duplicateTokens: 8, accentColor: '#facc15', enabled: true,
  }, 15);
  push({
    id: 'rw_wp_wrap_violet', wheelId: 'wheel_weapon', cosmeticId: 'wrap_neon_violet', rewardType: 'cosmetic', slot: 'wrap',
    name: { ar: 'غلاف النيون البنفسجي', en: 'Neon Violet Wrap' }, description: { ar: 'مظهر أرجواني لامع.', en: 'Electric violet sheen wrap.' },
    rarity: 'epic', amount: 1, duplicateTokens: 18, accentColor: '#a855f7', enabled: true,
  }, 12);
  push({
    id: 'rw_wp_fang', wheelId: 'wheel_weapon', cosmeticId: 'pick_dragon_fang', rewardType: 'cosmetic', slot: 'pickaxe',
    name: { ar: 'ناب التنين', en: 'Dragon Fang' }, description: { ar: 'فأس ناري أسطوري.', en: 'Legendary magma-forged blade.' },
    rarity: 'legendary', amount: 1, duplicateTokens: 40, accentColor: '#f97316', isGrandPrize: true, enabled: true,
  }, 9);
  push({
    id: 'rw_wp_magma', wheelId: 'wheel_weapon', cosmeticId: 'wrap_dragon_magma', rewardType: 'cosmetic', slot: 'wrap',
    name: { ar: 'غلاف حمم التنين', en: 'Dragon Magma Wrap' }, description: { ar: 'توهج حمم متحرك.', en: 'Animated molten dragon wrap.' },
    rarity: 'mythic', amount: 1, duplicateTokens: 85, accentColor: '#ef4444', isGrandPrize: true, enabled: true,
  }, 6);
  push({
    id: 'rw_wp_chrono_dest', wheelId: 'wheel_weapon', cosmeticId: 'pick_chrono_destroyer', rewardType: 'cosmetic', slot: 'pickaxe',
    name: { ar: 'مدمر الزمن EVO', en: 'Chrono Destroyer' }, description: { ar: 'أقوى فأس تجميلي في اللعبة.', en: 'Ultra Mythic time-cleaver.' },
    rarity: 'ultra_mythic', amount: 1, duplicateTokens: 150, accentColor: '#22c55e', isGrandPrize: true, enabled: true,
  }, 4);
  push({
    id: 'rw_wp_dim_break', wheelId: 'wheel_weapon', cosmeticId: 'pick_dimension_breaker', rewardType: 'cosmetic', slot: 'pickaxe',
    name: { ar: 'محطم الأبعاد EVO', en: 'Dimension Breaker' }, description: { ar: 'سلاح EVO كوني.', en: 'Cosmic EVO pickaxe.' },
    rarity: 'evo', amount: 1, duplicateTokens: 110, accentColor: '#06b6d4', enabled: true,
  }, 4);

  // 6. COSTUME COLLECTION
  push({
    id: 'rw_co_tok3', wheelId: 'wheel_costume', rewardType: 'token', slot: 'token',
    name: { ar: 'رموز YOS (×3)', en: 'YOS Tokens (×3)' }, description: { ar: 'للاستبدال.', en: 'Exchange tokens.' },
    rarity: 'common', amount: 3, duplicateTokens: 3, accentColor: '#94a3b8', enabled: true,
  }, 30);
  push({
    id: 'rw_co_nova', wheelId: 'wheel_costume', cosmeticId: 'skin_nova_vibe', rewardType: 'cosmetic', slot: 'skin',
    name: { ar: 'نوفا فايب', en: 'Nova Vibe' }, description: { ar: 'زي حضري خفيف.', en: 'Clean street tactical outfit.' },
    rarity: 'uncommon', amount: 1, duplicateTokens: 6, previewSkinId: 'skin_nova_vibe', accentColor: '#4ade80', enabled: true,
  }, 20);
  push({
    id: 'rw_co_aqua', wheelId: 'wheel_costume', cosmeticId: 'skin_aqua_drift', rewardType: 'cosmetic', slot: 'skin',
    name: { ar: 'أكوا دريفت', en: 'Aqua Drift' }, description: { ar: 'محارب الأمواج.', en: 'Wave-runner aquatic suit.' },
    rarity: 'rare', amount: 1, duplicateTokens: 10, previewSkinId: 'skin_aqua_drift', accentColor: '#38bdf8', enabled: true,
  }, 15);
  push({
    id: 'rw_co_hood', wheelId: 'wheel_costume', cosmeticId: 'skin_phantom_hood', rewardType: 'cosmetic', slot: 'skin',
    name: { ar: 'شبح القلنسوة', en: 'Phantom Hood' }, description: { ar: 'مخترق غامض.', en: 'Hooded cyber infiltrator.' },
    rarity: 'epic', amount: 1, duplicateTokens: 20, previewSkinId: 'skin_phantom_hood', accentColor: '#a855f7', enabled: true,
  }, 12);
  push({
    id: 'rw_co_reaper', wheelId: 'wheel_costume', cosmeticId: 'skin_time_reaper', rewardType: 'cosmetic', slot: 'skin',
    name: { ar: 'حاصد الزمن', en: 'Time Reaper' }, description: { ar: 'زي أسطوري من الموسم 3.', en: 'Legendary Season 3 reaper.' },
    rarity: 'legendary', amount: 1, duplicateTokens: 42, previewSkinId: 'skin_time_reaper', accentColor: '#f59e0b', isGrandPrize: true, enabled: true,
  }, 9);
  push({
    id: 'rw_co_reality', wheelId: 'wheel_costume', cosmeticId: 'skin_reality_mythic', rewardType: 'cosmetic', slot: 'skin',
    name: { ar: 'سيد الانهيار', en: 'Reality Sovereign' }, description: { ar: 'أيقونة ميثيك كونية.', en: 'Cosmic mythic sovereign.' },
    rarity: 'mythic', amount: 1, duplicateTokens: 90, previewSkinId: 'skin_reality_mythic', accentColor: '#ec4899', isGrandPrize: true, enabled: true,
  }, 6);
  push({
    id: 'rw_co_omega', wheelId: 'wheel_costume', cosmeticId: 'skin_omega_void', rewardType: 'cosmetic', slot: 'skin',
    name: { ar: 'OMEGA VOID', en: 'OMEGA VOID' }, description: { ar: 'إمبراطور الفراغ الكوني.', en: 'Last dimension overlord.' },
    rarity: 'ultra_mythic', amount: 1, duplicateTokens: 155, previewSkinId: 'skin_omega_void', accentColor: '#8b5cf6', isGrandPrize: true, enabled: true,
  }, 4);
  push({
    id: 'rw_co_frost', wheelId: 'wheel_costume', cosmeticId: 'skin_frost_timelord', rewardType: 'cosmetic', slot: 'skin',
    name: { ar: 'سيد الجليد الزمني', en: 'Frost Timelord' }, description: { ar: 'متخصص الجليد EVO.', en: 'Glacial EVO warlord.' },
    rarity: 'evo', amount: 1, duplicateTokens: 105, previewSkinId: 'skin_frost_timelord', accentColor: '#06b6d4', enabled: true,
  }, 4);

  // 7. GOLD ROYALE
  push({
    id: 'rw_gd_tok1', wheelId: 'wheel_gold', rewardType: 'token', slot: 'token',
    name: { ar: 'رموز YOS (×1)', en: 'YOS Tokens (×1)' }, description: { ar: 'رمز استبدال يومي.', en: 'Daily exchange token.' },
    rarity: 'common', amount: 1, duplicateTokens: 1, accentColor: '#94a3b8', enabled: true,
  }, 34);
  push({
    id: 'rw_gd_tok3', wheelId: 'wheel_gold', rewardType: 'token', slot: 'token',
    name: { ar: 'رموز YOS (×3)', en: 'YOS Tokens (×3)' }, description: { ar: 'رموز إضافية.', en: 'Bonus exchange tokens.' },
    rarity: 'uncommon', amount: 3, duplicateTokens: 3, accentColor: '#4ade80', enabled: true,
  }, 24);
  push({
    id: 'rw_gd_ticket', wheelId: 'wheel_gold', rewardType: 'ticket', slot: 'ticket',
    name: { ar: 'تذكرة سحب (×1)', en: 'Spin Ticket (×1)' }, description: { ar: 'سحب مجاني إضافي.', en: 'Free spin ticket.' },
    rarity: 'rare', amount: 1, duplicateTokens: 6, accentColor: '#38bdf8', enabled: true,
  }, 15);
  push({
    id: 'rw_gd_glider', wheelId: 'wheel_gold', cosmeticId: 'glider_starlight', rewardType: 'cosmetic', slot: 'glider',
    name: { ar: 'مظلة ضوء النجوم', en: 'Starlight Glider' }, description: { ar: 'مظلة متلألئة.', en: 'Shimmering starlight wing.' },
    rarity: 'epic', amount: 1, duplicateTokens: 16, accentColor: '#a855f7', enabled: true,
  }, 11);
  push({
    id: 'rw_gd_royal', wheelId: 'wheel_gold', cosmeticId: 'skin_royal_star', rewardType: 'cosmetic', slot: 'skin',
    name: { ar: 'النجم الملكي', en: 'Royal Star' }, description: { ar: 'زي ذهبي كلاسيكي.', en: 'Golden champion outfit.' },
    rarity: 'legendary', amount: 1, duplicateTokens: 36, previewSkinId: 'skin_royal_star', accentColor: '#facc15', isGrandPrize: true, enabled: true,
  }, 7);
  push({
    id: 'rw_gd_solar', wheelId: 'wheel_gold', cosmeticId: 'skin_solar_valkyrie', rewardType: 'cosmetic', slot: 'skin',
    name: { ar: 'فالكيري الشمس', en: 'Solar Valkyrie' }, description: { ar: 'محاربة ذهبية ميثيك.', en: 'Radiant solar armor.' },
    rarity: 'mythic', amount: 1, duplicateTokens: 75, previewSkinId: 'skin_solar_valkyrie', accentColor: '#f59e0b', isGrandPrize: true, enabled: true,
  }, 4);
  push({
    id: 'rw_gd_emperor', wheelId: 'wheel_gold', cosmeticId: 'skin_ancient_emperor', rewardType: 'cosmetic', slot: 'skin',
    name: { ar: 'الإمبراطور القديم', en: 'Ancient Emperor' }, description: { ar: 'حاكم العصر الذهبي.', en: 'Ultra golden emperor.' },
    rarity: 'ultra_mythic', amount: 1, duplicateTokens: 120, previewSkinId: 'skin_ancient_emperor', accentColor: '#eab308', isGrandPrize: true, enabled: true,
  }, 2);
  push({
    id: 'rw_gd_mat', wheelId: 'wheel_gold', rewardType: 'evo_material', slot: 'evo_mat',
    name: { ar: 'بلورة EVO (×2)', en: 'EVO Crystal (×2)' }, description: { ar: 'لتطوير أسلحتك.', en: 'Evolution crystal pack.' },
    rarity: 'evo', amount: 2, duplicateTokens: 12, accentColor: '#10b981', enabled: true,
  }, 3);

  // 8. PARTNER REWARDS
  push({
    id: 'rw_pt_tok3', wheelId: 'wheel_partner', rewardType: 'token', slot: 'token',
    name: { ar: 'رموز الشركاء (×3)', en: 'Partner Tokens (×3)' }, description: { ar: 'للاستبدال.', en: 'Redeemable tokens.' },
    rarity: 'common', amount: 3, duplicateTokens: 3, accentColor: '#94a3b8', enabled: true,
  }, 28);
  push({
    id: 'rw_pt_ticket', wheelId: 'wheel_partner', rewardType: 'ticket', slot: 'ticket',
    name: { ar: 'تذكرة شريك (×2)', en: 'Partner Ticket (×2)' }, description: { ar: 'سحبتين مجانيتين.', en: 'Two free spins.' },
    rarity: 'uncommon', amount: 2, duplicateTokens: 8, accentColor: '#4ade80', enabled: true,
  }, 22);
  push({
    id: 'rw_pt_back', wheelId: 'wheel_partner', cosmeticId: 'back_reactor', rewardType: 'cosmetic', slot: 'backbling',
    name: { ar: 'حقيبة المفاعل الذهبي', en: 'Golden Reactor' }, description: { ar: 'حقيبة طاقة حصرية.', en: 'Glowing reactor core pack.' },
    rarity: 'rare', amount: 1, duplicateTokens: 10, accentColor: '#38bdf8', enabled: true,
  }, 16);
  push({
    id: 'rw_pt_pick', wheelId: 'wheel_partner', cosmeticId: 'pick_solar_hammer', rewardType: 'cosmetic', slot: 'pickaxe',
    name: { ar: 'مطرقة الشمس', en: 'Solar Hammer' }, description: { ar: 'فأس ذهبي لامع.', en: 'Radiant golden hammer.' },
    rarity: 'epic', amount: 1, duplicateTokens: 20, accentColor: '#a855f7', enabled: true,
  }, 12);
  push({
    id: 'rw_pt_royal_leg', wheelId: 'wheel_partner', cosmeticId: 'skin_royal_legend', rewardType: 'cosmetic', slot: 'skin',
    name: { ar: 'الأسطورة الملكية', en: 'Royal Legend' }, description: { ar: 'زي صناع المحتوى الذهبي.', en: 'Creator golden battle suit.' },
    rarity: 'legendary', amount: 1, duplicateTokens: 45, previewSkinId: 'skin_royal_legend', accentColor: '#facc15', isGrandPrize: true, enabled: true,
  }, 9);
  push({
    id: 'rw_pt_queen', wheelId: 'wheel_partner', cosmeticId: 'skin_yoskiro_queen', rewardType: 'cosmetic', slot: 'skin',
    name: { ar: 'YOSKIRO QUEEN', en: 'YOSKIRO QUEEN' }, description: { ar: 'الملكة المحظورة الحصرية.', en: 'Exclusive forbidden queen.' },
    rarity: 'ultra_mythic', amount: 1, duplicateTokens: 175, previewSkinId: 'skin_yoskiro_queen', accentColor: '#fbbf24', isGrandPrize: true, enabled: true,
  }, 4);
  push({
    id: 'rw_pt_king', wheelId: 'wheel_partner', cosmeticId: 'skin_yoskiro', rewardType: 'cosmetic', slot: 'skin',
    name: { ar: 'YOSKIRO KING', en: 'YOSKIRO KING' }, description: { ar: 'ملك YOSBROS الأسطوري.', en: 'The forbidden king.' },
    rarity: 'mythic', amount: 1, duplicateTokens: 160, previewSkinId: 'skin_yoskiro', accentColor: '#ef4444', isGrandPrize: true, enabled: true,
  }, 5);
  push({
    id: 'rw_pt_evo', wheelId: 'wheel_partner', rewardType: 'evo_material', slot: 'evo_mat',
    name: { ar: 'بلورات EVO (×4)', en: 'EVO Crystals (×4)' }, description: { ar: 'ترقية الأسلحة الملكية.', en: 'Upgrade EVO items fast.' },
    rarity: 'evo', amount: 4, duplicateTokens: 35, accentColor: '#10b981', enabled: true,
  }, 4);

  return { rewards, probabilities };
}

function makeDefaultEvents(): LuckEventRecord[] {
  const now = Date.now();
  const day = 86400000;
  return [
    {
      id: 'evt_green_light',
      slug: 'green-light-royale',
      title: { ar: 'GREEN LIGHT ROYALE', en: 'GREEN LIGHT ROYALE' },
      subtitle: { ar: 'برق الزمرد • مضاعفة حظ الأسطوريات', en: 'Emerald Lightning • Flagship Grand Wheel' },
      description: {
        ar: 'فعالية الإطلاق الرسمية لنظام YOS LUCK ROYALE مع ضمان سكن أسطوري كل 50 سحبة ومكافآت يومية مجانية.',
        en: 'Official flagship event featuring Chronovex, Infernus Dragon, Skeleton God, and guaranteed Legendary pity.',
      },
      wheelId: 'wheel_legendary',
      bannerKey: 'neon_arena',
      accentColor: '#22c55e',
      startDate: new Date(now - 2 * day).toISOString(),
      endDate: new Date(now + 28 * day).toISOString(),
      discountPercent: 0,
      conditions: { ar: 'متاح لجميع اللاعبين • السحب اليومي الأول مجاني.', en: 'Open to all players • First daily spin is free.' },
      featuredRewardIds: ['rw_leg_legend_chronovex', 'rw_leg_mythic_skeleton', 'rw_leg_ultra_infernus'],
      active: true,
    },
    {
      id: 'evt_mythic_skin',
      slug: 'mythic-skin-event',
      title: { ar: 'MYTHIC SKIN EVENT', en: 'MYTHIC SKIN EVENT' },
      subtitle: { ar: 'سكنات الملوك النادرة', en: 'Apex Ultra Mythic Showcase' },
      description: {
        ar: 'فرصة حصرية للحصول على YOSKIRO و YOS HIP HOP LEGEND و BAN ZERO.',
        en: 'Limited spotlight featuring Yoskiro, YOS Hip Hop Legend, and Ban Zero.',
      },
      wheelId: 'wheel_mythic',
      bannerKey: 'neon_arena',
      accentColor: '#a855f7',
      startDate: new Date(now - day).toISOString(),
      endDate: new Date(now + 18 * day).toISOString(),
      discountPercent: 10,
      conditions: { ar: 'خصم 10% على السحبات الجماعية 10+1 طوال الفعالية.', en: '10% event discount on 10+1 multi-spins.' },
      featuredRewardIds: ['rw_myt_hiphop', 'rw_myt_yoskiro', 'rw_myt_banzero'],
      active: true,
    },
    {
      id: 'evt_evo_weapon',
      slug: 'evo-weapon-event',
      title: { ar: 'EVO WEAPON EVENT', en: 'EVO WEAPON EVENT' },
      subtitle: { ar: 'تطوير الأسلحة حتى المستوى 7', en: '7-Tier Evolution Materials' },
      description: {
        ar: 'اجمع بلورات EVO وطوّر سلاحك وسكنك لتفعيل تأثيرات القتل الخاصة.',
        en: 'Earn boosted EVO Crystals to unlock Level 7 kill effects and animated auras.',
      },
      wheelId: 'wheel_evo_vault',
      bannerKey: 'evo_vault',
      accentColor: '#10b981',
      startDate: new Date(now - 3 * day).toISOString(),
      endDate: new Date(now + 21 * day).toISOString(),
      discountPercent: 10,
      conditions: { ar: 'بلورات EVO مضمونة داخل خزنة EVO كل 40 سحبة.', en: 'Guaranteed EVO reward at 40 spins.' },
      featuredRewardIds: ['rw_evo_skin_nullx', 'rw_evo_skin_bloodbyte', 'rw_evo_mat5'],
      active: true,
    },
    {
      id: 'evt_hiphop',
      slug: 'hip-hop-collection',
      title: { ar: 'HIP HOP COLLECTION', en: 'HIP HOP COLLECTION' },
      subtitle: { ar: 'موسم الشارع والرقصات الملكية', en: 'Street Style & Signature Emotes' },
      description: {
        ar: 'اسحب لفتح أروع الرقصات وحركات الدخول المستوحاة من ثقافة الهيب هوب.',
        en: 'Unlock the most iconic dances and lobby emotes.',
      },
      wheelId: 'wheel_emote',
      bannerKey: 'neon_arena',
      accentColor: '#facc15',
      startDate: new Date(now - day).toISOString(),
      endDate: new Date(now + 14 * day).toISOString(),
      discountPercent: 0,
      conditions: { ar: 'التكرارات تتحول فوراً إلى رموز YOS.', en: 'Duplicates auto-convert into YOS Tokens.' },
      featuredRewardIds: ['rw_em_stop', 'rw_em_bone', 'rw_em_dragon'],
      active: true,
    },
    {
      id: 'evt_time_collapse',
      slug: 'time-collapse-royale',
      title: { ar: 'TIME COLLAPSE ROYALE', en: 'TIME COLLAPSE ROYALE' },
      subtitle: { ar: 'انهيار الأبعاد الزمنية', en: 'Dimensional Chrono Rift' },
      description: {
        ar: 'سكنات الزمن الكوني وحاصد الزمن في فعالية خاصة محدودة الوقت.',
        en: 'Limited rift featuring Time Reaper, Reality Sovereign, and Frost Timelord.',
      },
      wheelId: 'wheel_costume',
      bannerKey: 'time_collapse',
      accentColor: '#06b6d4',
      startDate: new Date(now - day).toISOString(),
      endDate: new Date(now + 16 * day).toISOString(),
      discountPercent: 5,
      conditions: { ar: 'احتمالات شفافة معلنة بالكامل قبل السحب.', en: 'Full transparent drop odds disclosed before every spin.' },
      featuredRewardIds: ['rw_co_reaper', 'rw_co_omega', 'rw_co_reality'],
      active: true,
    },
    {
      id: 'evt_yoskiro_special',
      slug: 'yoskiro-special-event',
      title: { ar: 'YOSKIRO SPECIAL EVENT', en: 'YOSKIRO SPECIAL EVENT' },
      subtitle: { ar: 'عرش الملك والملكة المحظورين', en: 'Forbidden King & Queen Spotlight' },
      description: {
        ar: 'أضخم فعالية لشركاء YOSBROS مع سكنات YOSKIRO و YOSKIRO QUEEN النادرة.',
        en: 'Special partner showcase celebrating Yoskiro and Yoskiro Queen.',
      },
      wheelId: 'wheel_partner',
      bannerKey: 'time_collapse',
      accentColor: '#fbbf24',
      startDate: new Date(now).toISOString(),
      endDate: new Date(now + 12 * day).toISOString(),
      discountPercent: 0,
      conditions: { ar: 'سحب تجميلي 100% دون أي أفضلية قتالية.', en: '100% cosmetic showcase with fair RNG.' },
      featuredRewardIds: ['rw_pt_queen', 'rw_pt_king', 'rw_pt_royal_leg'],
      active: true,
    },
  ];
}

function makeDefaultEvoItems(): EvoVaultItemRecord[] {
  const levels = (accentNameAr: string, accentNameEn: string) => [
    { level: 1, title: { ar: 'المستوى 1 — التأسيس', en: 'Level 1 — Awakened' }, perks: { ar: 'فتح المظهر الأساسي وتأثير دخول أولي.', en: 'Base model & subtle rim aura.' }, evoMatCost: 0, tokenCost: 0, fxTag: 'base_aura' },
    { level: 2, title: { ar: 'المستوى 2 — شرارة الطاقة', en: 'Level 2 — Spark Surge' }, perks: { ar: 'خطوط نيون متحركة وإشعار قتل مخصص.', en: 'Animated neon trim & kill-feed badge.' }, evoMatCost: 2, tokenCost: 20, fxTag: 'kill_feed' },
    { level: 3, title: { ar: 'المستوى 3 — الشكل المتطور', en: 'Level 3 — Evolved Form' }, perks: { ar: 'تطوير الشكل الهندسي ثلاثي الأبعاد واللمعان.', en: 'Upgraded 3D armor plates & visor flare.' }, evoMatCost: 4, tokenCost: 40, fxTag: 'evolved_mesh' },
    { level: 4, title: { ar: 'المستوى 4 — تأثير الضربة', en: 'Level 4 — Impact FX' }, perks: { ar: `تأثير إصابة ${accentNameAr} تجميلي مميز.`, en: `${accentNameEn} cosmetic hit-spark burst.` }, evoMatCost: 6, tokenCost: 60, fxTag: 'hit_fx' },
    { level: 5, title: { ar: 'المستوى 5 — تأثير الإقصاء', en: 'Level 5 — Kill Effect' }, perks: { ar: 'انفجار طاقة تجميلي عند إقصاء الخصم.', en: 'Cinematic elimination explosion VFX.' }, evoMatCost: 9, tokenCost: 90, fxTag: 'kill_effect' },
    { level: 6, title: { ar: 'المستوى 6 — الحركة الخاصة', en: 'Level 6 — Signature Emote' }, perks: { ar: 'فتح حركة فحص واستعراض EVO الخاصة.', en: 'Unlocks exclusive EVO showcase emote.' }, evoMatCost: 12, tokenCost: 130, fxTag: 'evo_emote' },
    { level: 7, title: { ar: 'المستوى 7 — الذروة الأسطورية', en: 'Level 7 — Apex Overdrive' }, perks: { ar: 'هالة كاملة + مؤثر دخول ملكي + شعار ذهبي.', en: 'Full overdrive aura, lobby entrance & apex crest.' }, evoMatCost: 16, tokenCost: 180, fxTag: 'apex_overdrive' },
  ];

  return [
    {
      id: 'evo_chrono_rifle',
      cosmeticId: 'wrap_time_matrix',
      previewSkinId: 'skin_chronovex',
      itemKind: 'evo_weapon',
      name: { ar: 'CHRONOVEX EVO RIFLE', en: 'CHRONOVEX EVO RIFLE' },
      description: { ar: 'بندقية الزمن المتطورة بـ7 مستويات وتأثير إيقاف الوقت التجميلي.', en: '7-tier evolving chrono rifle with emerald lightning elimination burst.' },
      rarity: 'evo',
      accentColor: '#22c55e',
      secondaryColor: '#facc15',
      maxLevel: 7,
      levels: levels('البرق الزمني', 'Chrono Lightning'),
      enabled: true,
    },
    {
      id: 'evo_infernus_drake',
      cosmeticId: 'wrap_dragon_magma',
      previewSkinId: 'skin_infernus_dragon',
      itemKind: 'evo_weapon',
      name: { ar: 'INFERNUS MAGMA EVO', en: 'INFERNUS MAGMA EVO' },
      description: { ar: 'مظهر حمم التنين القابل للترقية مع جناح لهب وانفجار بركاني.', en: 'Molten dragon weapon finish evolving into volcanic apex overdrive.' },
      rarity: 'evo',
      accentColor: '#ef4444',
      secondaryColor: '#f97316',
      maxLevel: 7,
      levels: levels('لهب التنين', 'Dragon Magma'),
      enabled: true,
    },
    {
      id: 'evo_nullx_suit',
      cosmeticId: 'skin_null_x',
      previewSkinId: 'skin_null_x',
      itemKind: 'evo_skin',
      name: { ar: 'NULL X — EVO ARMOR', en: 'NULL X — EVO ARMOR' },
      description: { ar: 'درع المصفوفة المتطور مع هالة سيبرانية خضراء وزرقاء.', en: 'Evolving cyber sovereign suit with matrix halo rings.' },
      rarity: 'evo',
      accentColor: '#06b6d4',
      secondaryColor: '#22c55e',
      maxLevel: 7,
      levels: levels('المصفوفة السيبرانية', 'Cyber Matrix'),
      enabled: true,
    },
    {
      id: 'evo_bloodbyte_suit',
      cosmeticId: 'skin_bloodbyte_x',
      previewSkinId: 'skin_bloodbyte_x',
      itemKind: 'evo_skin',
      name: { ar: 'BLOODBYTE X — EVO', en: 'BLOODBYTE X — EVO' },
      description: { ar: 'بدلة الدم الرقمي بـ7 أطوار بصرية وهالة حرب.', en: '7-stage digital crimson armor with signature rage aura.' },
      rarity: 'evo',
      accentColor: '#f43f5e',
      secondaryColor: '#a855f7',
      maxLevel: 7,
      levels: levels('الطاقة القرمزية', 'Crimson Pulse'),
      enabled: true,
    },
    {
      id: 'evo_skeleton_scythe',
      cosmeticId: 'pick_skeleton_reaper',
      previewSkinId: 'skin_skeleton_god',
      itemKind: 'evo_weapon',
      name: { ar: 'SKELETON REAPER EVO', en: 'SKELETON REAPER EVO' },
      description: { ar: 'منجل الهياكل المتطور بوميض بنفسجي ومؤثر أرواح.', en: 'Spectral evolving scythe with underworld glow.' },
      rarity: 'evo',
      accentColor: '#a855f7',
      secondaryColor: '#ec4899',
      maxLevel: 7,
      levels: levels('أطياف الظلام', 'Spectral Flame'),
      enabled: true,
    },
  ];
}

function makeDefaultExchangeCatalog(): ExchangeCatalogItem[] {
  return [
    { id: 'ex_skin_chronovex', cosmeticId: 'skin_chronovex', rewardType: 'cosmetic', slot: 'skin', name: { ar: 'CHRONOVEX', en: 'CHRONOVEX' }, description: { ar: 'سكن أسطوري متكامل بطاقة الزمن.', en: 'Legendary time sovereign skin.' }, rarity: 'legendary', tokenPrice: 220, amount: 1, accentColor: '#22c55e', enabled: true },
    { id: 'ex_skin_skeleton_god', cosmeticId: 'skin_skeleton_god', rewardType: 'cosmetic', slot: 'skin', name: { ar: 'SKELETON GOD', en: 'SKELETON GOD' }, description: { ar: 'إله الهياكل الأسطوري.', en: 'Mythic underworld god skin.' }, rarity: 'mythic', tokenPrice: 360, amount: 1, accentColor: '#ec4899', enabled: true },
    { id: 'ex_skin_hiphop', cosmeticId: 'skin_hiphop_legend', rewardType: 'cosmetic', slot: 'skin', name: { ar: 'YOS HIP HOP LEGEND', en: 'YOS HIP HOP LEGEND' }, description: { ar: 'أسطورة الشارع بـ5 ستايلات.', en: 'Ultra Mythic street king.' }, rarity: 'ultra_mythic', tokenPrice: 480, amount: 1, accentColor: '#facc15', enabled: true },
    { id: 'ex_skin_phantom', cosmeticId: 'skin_phantom_elite', rewardType: 'cosmetic', slot: 'skin', name: { ar: 'PHANTOM ELITE', en: 'PHANTOM ELITE' }, description: { ar: 'شبح النخبة المظلم.', en: 'Stealth elite operative.' }, rarity: 'legendary', tokenPrice: 200, amount: 1, accentColor: '#6366f1', enabled: true },
    { id: 'ex_skin_infernus', cosmeticId: 'skin_infernus_dragon', rewardType: 'cosmetic', slot: 'skin', name: { ar: 'INFERNUS DRAGON', en: 'INFERNUS DRAGON' }, description: { ar: 'تنين الجحيم الناري.', en: 'Volcanic dragon warlord.' }, rarity: 'ultra_mythic', tokenPrice: 450, amount: 1, accentColor: '#ef4444', enabled: true },
    { id: 'ex_skin_banzero', cosmeticId: 'skin_ban_zero', rewardType: 'cosmetic', slot: 'skin', name: { ar: 'BAN ZERO', en: 'BAN ZERO' }, description: { ar: 'ملك الاختراق الأسطوري.', en: 'Glitch mythic titan.' }, rarity: 'mythic', tokenPrice: 390, amount: 1, accentColor: '#22c55e', enabled: true },
    { id: 'ex_emote_stop', cosmeticId: 'emote_stop_universe', rewardType: 'cosmetic', slot: 'emote', name: { ar: 'رقصة إيقاف الكون', en: 'Stop Universe Emote' }, description: { ar: 'حركة Chronovex الحصرية.', en: 'Time-freeze mythic emote.' }, rarity: 'mythic', tokenPrice: 120, amount: 1, accentColor: '#22c55e', enabled: true },
    { id: 'ex_back_time', cosmeticId: 'back_time_core', rewardType: 'cosmetic', slot: 'backbling', name: { ar: 'قلب الزمن (حقيبة)', en: 'Time Core Back Bling' }, description: { ar: 'حقيبة طاقة متحركة.', en: 'Floating chrono core pack.' }, rarity: 'legendary', tokenPrice: 95, amount: 1, accentColor: '#06b6d4', enabled: true },
    { id: 'ex_glider_gate', cosmeticId: 'glider_eternal_gate', rewardType: 'cosmetic', slot: 'glider', name: { ar: 'بوابة الخلود (مظلة)', en: 'Eternal Gate Glider' }, description: { ar: 'مظلة أسطورية للهبوط.', en: 'Dimensional portal glider.' }, rarity: 'legendary', tokenPrice: 110, amount: 1, accentColor: '#a855f7', enabled: true },
    { id: 'ex_pick_chrono', cosmeticId: 'pick_chrono_destroyer', rewardType: 'cosmetic', slot: 'pickaxe', name: { ar: 'مدمر الزمن (فأس)', en: 'Chrono Destroyer Pickaxe' }, description: { ar: 'فأس طاقة خارق.', en: 'Mythic time blade.' }, rarity: 'mythic', tokenPrice: 140, amount: 1, accentColor: '#facc15', enabled: true },
    { id: 'ex_wrap_void', cosmeticId: 'wrap_void_matrix', rewardType: 'cosmetic', slot: 'wrap', name: { ar: 'غلاف مصفوفة الفراغ', en: 'Void Matrix Wrap' }, description: { ar: 'مظهر سلاح كوني.', en: 'Sleek void energy wrap.' }, rarity: 'epic', tokenPrice: 65, amount: 1, accentColor: '#8b5cf6', enabled: true },
    { id: 'ex_evo_mat_bundle', rewardType: 'evo_material', slot: 'evo_mat', name: { ar: 'بلورات EVO (×5)', en: 'EVO Crystals (×5)' }, description: { ar: '5 بلورات لتطوير أسلحة EVO.', en: '5 crystals for EVO upgrades.' }, rarity: 'evo', tokenPrice: 40, amount: 5, accentColor: '#10b981', enabled: true },
    { id: 'ex_ticket_pack', rewardType: 'ticket', slot: 'ticket', name: { ar: 'تذكرة سحب (×3)', en: 'Spin Tickets (×3)' }, description: { ar: '3 تذاكر سحب مجانية لأي عجلة.', en: '3 free Luck Royale tickets.' }, rarity: 'rare', tokenPrice: 30, amount: 3, accentColor: '#38bdf8', enabled: true },
  ];
}

function makeDefaultMagicCubeCatalog(): MagicCubeCatalogItem[] {
  return [
    {
      id: 'mc_sahrawi_legend',
      cosmeticId: 'skin_sahrawi_legend',
      slot: 'skin',
      name: { ar: 'الصحراوي الأسطوري', en: 'Sahrawi Legend' },
      description: { ar: 'حزمة الصحراوي بقناع الأوني المشتعل وبنطال المربعات الأخضر.', en: 'Flame Oni bundle with blazing torso and iconic checkered pants.' },
      rarity: 'mythic',
      cubeCost: 1,
      accentColor: '#38bdf8',
      featuredTag: { ar: 'ماجيك كيوب كلاسيك', en: 'CLASSIC CUBE' },
      enabled: true,
    },
    {
      id: 'mc_jallad',
      cosmeticId: 'skin_jallad',
      slot: 'skin',
      name: { ar: 'جلاد', en: 'Jallad' },
      description: { ar: 'حزمة جلاد بقناع الأوني الأبيض والسويتر المحبوك وبنطال الكارغو.', en: 'Jallad bundle with Oni mask, knit turtleneck, and cargo joggers.' },
      rarity: 'mythic',
      cubeCost: 1,
      accentColor: '#0ea5e9',
      featuredTag: { ar: 'حصري', en: 'EXCLUSIVE' },
      enabled: true,
    },
    {
      id: 'mc_brazili',
      cosmeticId: 'skin_brazili',
      slot: 'skin',
      name: { ar: 'برازيلي', en: 'Brazili' },
      description: { ar: 'زي برازيلي بالسترة الذهبية والرداء الأحمر والقبعة الزرقاء.', en: 'Brazili commander bundle with cape, shades, and gold trim.' },
      rarity: 'mythic',
      cubeCost: 1,
      accentColor: '#facc15',
      featuredTag: { ar: 'أسطوري', en: 'BUNDLE' },
      enabled: true,
    },
    {
      id: 'mc_qatilo',
      cosmeticId: 'skin_qatilo',
      slot: 'skin',
      name: { ar: 'قاتلو', en: 'Qatilo' },
      description: { ar: 'حزمة قاتلو بعيون زرقاء وقبضات اللهب الحمراء ووشاح المقاتل.', en: 'Qatilo bundle with icy Oni eyes, armor abs, and flame fists.' },
      rarity: 'mythic',
      cubeCost: 1,
      accentColor: '#38bdf8',
      featuredTag: { ar: 'شعبي جداً', en: 'FAN FAVORITE' },
      enabled: true,
    },
    {
      id: 'mc_motawwer_evo',
      cosmeticId: 'skin_motawwer_evo',
      slot: 'skin',
      name: { ar: 'سكن مطور', en: 'Motawwer Evo' },
      description: { ar: 'سكن مطور بطورين قابلين للتبديل مع درع الوحش ومخالب الصدر.', en: 'Dual-form Motawwer bundle with beast shoulder armor and sleeve tattoo.' },
      rarity: 'mythic',
      cubeCost: 1,
      accentColor: '#06b6d4',
      featuredTag: { ar: 'طورين', en: 'DUAL FORM' },
      enabled: true,
    },
    {
      id: 'mc_criminal_red',
      cosmeticId: 'skin_criminal_red',
      slot: 'skin',
      name: { ar: 'كرمنال الأحمر', en: 'Red Criminal' },
      description: { ar: 'البدلة الحمراء الأسطورية بقناع المهرج وحزام الكتف التكتيكي والبوت القتالي.', en: 'Iconic Red Criminal jumpsuit bundle with clown mask and tactical holsters.' },
      rarity: 'mythic',
      cubeCost: 1,
      accentColor: '#dc2626',
      featuredTag: { ar: 'كلاسيك', en: 'ICONIC' },
      enabled: true,
    },
    {
      id: 'mc_white444',
      cosmeticId: 'skin_white444',
      slot: 'skin',
      name: { ar: 'وايت 444 — الأرنب الأسطوري', en: 'White444 — Bunny Warrior' },
      description: { ar: 'قناع الأرنب الأسود المشتعل مع 4 ألوان قابلة للتبديل.', en: 'Iconic Bunny Warrior bundle with 4 elemental color styles.' },
      rarity: 'mythic',
      cubeCost: 1,
      accentColor: '#ef4444',
      featuredTag: { ar: '4 أنماط', en: '4 STYLES' },
      enabled: true,
    },
    {
      id: 'mc_crimson_fang',
      cosmeticId: 'skin_crimson_fang',
      slot: 'skin',
      name: { ar: 'الناب القرمزي', en: 'Crimson Fang' },
      description: { ar: 'درع قرمزي وأبيض بمخالب ثلاثية وقناع جمجمة نيون.', en: 'Tactical cyber-street bundle with skull mask and LED visor.' },
      rarity: 'mythic',
      cubeCost: 1,
      accentColor: '#f43f5e',
      enabled: true,
    },
    {
      id: 'mc_crown_sovereign',
      cosmeticId: 'skin_crown_sovereign',
      slot: 'skin',
      name: { ar: 'الملك المتوّج', en: 'Crown Sovereign' },
      description: { ar: 'درع السبج والذهب الخالص مع التاج والرداء الملكي.', en: 'Imperial obsidian-and-gold royal bundle.' },
      rarity: 'mythic',
      cubeCost: 1,
      accentColor: '#facc15',
      enabled: true,
    },
    {
      id: 'mc_neon_samurai',
      cosmeticId: 'skin_neon_samurai',
      slot: 'skin',
      name: { ar: 'الساموراي الرقمي X', en: 'Neon Samurai X' },
      description: { ar: 'ساموراي كربوني أسود مع شفرات ليزرية مزدوجة.', en: 'Cybernetic shadow ronin with twin plasma blades.' },
      rarity: 'mythic',
      cubeCost: 1,
      accentColor: '#22d3ee',
      enabled: true,
    },
    {
      id: 'mc_galaxy_emperor',
      cosmeticId: 'skin_galaxy_emperor',
      slot: 'skin',
      name: { ar: 'إمبراطور المجرة', en: 'Galaxy Emperor' },
      description: { ar: 'زي سديم فضائي مع هالة نجوم وكواكب متوهجة.', en: 'Astral cosmic overlord with nebula chrome armor.' },
      rarity: 'mythic',
      cubeCost: 1,
      accentColor: '#a855f7',
      enabled: true,
    },
    {
      id: 'mc_royal_star',
      cosmeticId: 'skin_royal_star',
      slot: 'skin',
      name: { ar: 'الأمير الكوني', en: 'Royal Star' },
      description: { ar: 'زي القائد الإمبراطوري الذهبي مع عباءة متوهجة.', en: 'Imperial starlit fleet commander bundle.' },
      rarity: 'legendary',
      cubeCost: 1,
      accentColor: '#f59e0b',
      enabled: true,
    },
    {
      id: 'mc_solar_valkyrie',
      cosmeticId: 'skin_solar_valkyrie',
      slot: 'skin',
      name: { ar: 'شمس فالكيرا', en: 'Solar Valkyrie' },
      description: { ar: 'محاربة الشمس الذهبية بطاقة النجوم الحارقة.', en: 'Radiant golden warrior bundle.' },
      rarity: 'legendary',
      cubeCost: 1,
      accentColor: '#fbbf24',
      enabled: true,
    },
    {
      id: 'mc_phantom_hood',
      cosmeticId: 'skin_phantom_hood',
      slot: 'skin',
      name: { ar: 'شبح القلنسوة', en: 'Phantom Hood' },
      description: { ar: 'متسلل رقمي بقلنسوة داكنة ولمسات نيون بنفسجية.', en: 'Hooded cyber infiltrator bundle.' },
      rarity: 'epic',
      cubeCost: 1,
      accentColor: '#8b5cf6',
      enabled: true,
    },
    {
      id: 'mc_ancient_emperor',
      cosmeticId: 'skin_ancient_emperor',
      slot: 'skin',
      name: { ar: 'الإمبراطور القديم', en: 'Ancient Emperor' },
      description: { ar: 'زي الحاكم الإمبراطوري الذهبي من العصور الخالدة.', en: 'Golden era ancient emperor armor bundle.' },
      rarity: 'legendary',
      cubeCost: 1,
      accentColor: '#eab308',
      enabled: true,
    },
    {
      id: 'mc_chronovex',
      cosmeticId: 'skin_chronovex',
      slot: 'skin',
      name: { ar: 'CHRONOVEX', en: 'CHRONOVEX' },
      description: { ar: 'سيد الزمن الأسطوري بهالة البرق الأخضر.', en: 'Legendary time sovereign with dynamic halo.' },
      rarity: 'legendary',
      cubeCost: 1,
      accentColor: '#22c55e',
      enabled: true,
    },
    {
      id: 'mc_skeleton_god',
      cosmeticId: 'skin_skeleton_god',
      slot: 'skin',
      name: { ar: 'SKELETON GOD', en: 'SKELETON GOD' },
      description: { ar: 'إله الهياكل العظمية بهالة اللهب الطيفي.', en: 'Mythic underworld champion draped in spectral flames.' },
      rarity: 'mythic',
      cubeCost: 1,
      accentColor: '#ec4899',
      enabled: true,
    },
  ];
}

function ensureMagicCubeDefaults(store: LuckyRoyaleStore): boolean {
  let dirty = false;
  const now = new Date().toISOString();

  // 1. Ensure Diamond Royale wheel exists (classic Free Fire Magic Cube & Fragments home!)
  if (!store.wheels.some((w) => w.id === 'wheel_diamond')) {
    store.wheels.push({
      id: 'wheel_diamond',
      category: 'diamond_royale',
      slug: 'yos-diamond-royale',
      title: { ar: 'دايموند رويال · ماجيك كيوب', en: 'DIAMOND ROYALE' },
      subtitle: { ar: 'ماجيك كيوب وأجزاء المكعب الحصرية', en: 'Magic Cube & Cube Fragments • Exclusive Bundles' },
      description: {
        ar: 'اسحب في دايموند رويال للفوز بـ الماجيك كيوب مباشرة أو جمع 100 من أجزاء المكعب وتحويلها إلى ماجيك كيوب لاستبدال أي حزمة نادرة!',
        en: 'Spin Diamond Royale to win a direct Magic Cube or collect 100 Cube Fragments to craft 1 Magic Cube for exclusive bundles!',
      },
      accentColor: '#38bdf8',
      secondaryColor: '#60a5fa',
      themeStyle: 'cyan_evo',
      featuredSkinIds: ['skin_sahrawi_legend', 'skin_white444', 'skin_crown_sovereign'],
      singleSpinPriceGems: 60,
      tenPlusOnePriceGems: 540,
      ticketPriceGems: 60,
      discountPercent: 0,
      pityGuaranteedAt: 50,
      pityTargetRarity: 'mythic',
      bonusPerTenSpins: 1,
      allowFreeSpin: true,
      published: true,
      eventId: 'evt_diamond_royale',
      sortOrder: 2,
      updatedAt: now,
    });
    dirty = true;
  }

  // 2. Ensure Diamond Royale event exists
  if (!store.events.some((e) => e.id === 'evt_diamond_royale')) {
    const day = 86400000;
    store.events.push({
      id: 'evt_diamond_royale',
      slug: 'diamond-royale-magic-cube',
      title: { ar: 'DIAMOND ROYALE — ماجيك كيوب', en: 'DIAMOND ROYALE — MAGIC CUBE' },
      subtitle: { ar: 'فرصة مضاعفة للماجيك كيوب وأجزاء المكعب', en: 'Boosted Magic Cube & Cube Fragment Drops' },
      description: {
        ar: 'احصل على الماجيك كيوب مباشرة أو اجمع 100 جزء مكعب وادمجها داخل متجر الماجيك كيوب لاستبدال أندر الحزم مقابل 1 ماجيك كيوب فقط!',
        en: 'Win a full Magic Cube directly or gather 100 Cube Fragments and craft a Magic Cube to unlock elite bundles for 1 Cube each!',
      },
      wheelId: 'wheel_diamond',
      bannerKey: 'time_collapse',
      accentColor: '#38bdf8',
      startDate: new Date(Date.now() - day).toISOString(),
      endDate: new Date(Date.now() + 30 * day).toISOString(),
      discountPercent: 0,
      conditions: { ar: '100 جزء مكعب = 1 ماجيك كيوب · استبدل أي سكن بـ 1 ماجيك كيوب.', en: '100 Cube Fragments = 1 Magic Cube · Redeem any bundle for 1 Magic Cube.' },
      featuredRewardIds: ['rw_dr_magic_cube', 'rw_dr_frag_20', 'rw_dr_skin_sahrawi'],
      active: true,
    });
    dirty = true;
  }

  // 3. Seed Magic Cube & Fragment rewards across Diamond Royale + core Luck Royale wheels
  const ensureReward = (reward: LuckRewardRecord, weight: number) => {
    if (!store.rewards.some((r) => r.id === reward.id)) {
      store.rewards.push(reward);
      dirty = true;
    }
    if (!store.probabilities.some((p) => p.wheelId === reward.wheelId && p.rewardId === reward.id)) {
      store.probabilities.push({ wheelId: reward.wheelId, rewardId: reward.id, weight, updatedAt: now });
      dirty = true;
    }
  };

  // Diamond Royale full 8-slice wheel
  ensureReward(
    {
      id: 'rw_dr_tok',
      wheelId: 'wheel_diamond',
      rewardType: 'token',
      slot: 'token',
      name: { ar: 'رموز YOS (×4)', en: 'YOS Tokens (×4)' },
      description: { ar: 'رموز للاستبدال الفوري.', en: 'Exchange tokens.' },
      rarity: 'common',
      amount: 4,
      duplicateTokens: 4,
      accentColor: '#94a3b8',
      enabled: true,
    },
    18,
  );
  ensureReward(
    {
      id: 'rw_dr_ticket',
      wheelId: 'wheel_diamond',
      rewardType: 'ticket',
      slot: 'ticket',
      name: { ar: 'تذكرة دايموند (×1)', en: 'Diamond Voucher (×1)' },
      description: { ar: 'تذكرة سحب مجانية.', en: 'Complimentary spin ticket.' },
      rarity: 'uncommon',
      amount: 1,
      duplicateTokens: 6,
      accentColor: '#4ade80',
      enabled: true,
    },
    16,
  );
  ensureReward(
    {
      id: 'rw_dr_frag_5',
      wheelId: 'wheel_diamond',
      rewardType: 'cube_fragment',
      slot: 'cube_fragment',
      name: { ar: 'أجزاء المكعب (×5)', en: 'Cube Fragments (×5)' },
      description: { ar: 'اجمع 100 جزء مكعب لتحويلها إلى 1 ماجيك كيوب.', en: 'Collect 100 fragments to craft 1 Magic Cube.' },
      rarity: 'rare',
      amount: 5,
      duplicateTokens: 10,
      accentColor: '#38bdf8',
      enabled: true,
    },
    26,
  );
  ensureReward(
    {
      id: 'rw_dr_frag_10',
      wheelId: 'wheel_diamond',
      rewardType: 'cube_fragment',
      slot: 'cube_fragment',
      name: { ar: 'أجزاء المكعب (×10)', en: 'Cube Fragments (×10)' },
      description: { ar: 'دفعة أجزاء مكعب زرقاء لتسريع صناعة الماجيك كيوب.', en: 'Blue crystal shards toward a Magic Cube.' },
      rarity: 'epic',
      amount: 10,
      duplicateTokens: 18,
      accentColor: '#60a5fa',
      enabled: true,
    },
    17,
  );
  ensureReward(
    {
      id: 'rw_dr_frag_20',
      wheelId: 'wheel_diamond',
      rewardType: 'cube_fragment',
      slot: 'cube_fragment',
      name: { ar: 'أجزاء المكعب (×20)', en: 'Cube Fragments (×20)' },
      description: { ar: 'خُمس ماجيك كيوب كامل في ضربة واحدة!', en: 'One-fifth of a full Magic Cube in a single spin!' },
      rarity: 'legendary',
      amount: 20,
      duplicateTokens: 35,
      accentColor: '#3b82f6',
      isGrandPrize: false,
      enabled: true,
    },
    9,
  );
  ensureReward(
    {
      id: 'rw_dr_skin_crown',
      wheelId: 'wheel_diamond',
      cosmeticId: 'skin_crown_sovereign',
      rewardType: 'cosmetic',
      slot: 'skin',
      name: { ar: 'الملك المتوّج', en: 'Crown Sovereign' },
      description: { ar: 'الجائزة الملكية لحزمة دايموند رويال.', en: 'Featured Diamond Royale sovereign bundle.' },
      rarity: 'legendary',
      amount: 1,
      duplicateTokens: 45,
      previewSkinId: 'skin_crown_sovereign',
      accentColor: '#facc15',
      isGrandPrize: true,
      enabled: true,
    },
    6,
  );
  ensureReward(
    {
      id: 'rw_dr_skin_sahrawi',
      wheelId: 'wheel_diamond',
      cosmeticId: 'skin_sahrawi_legend',
      rewardType: 'cosmetic',
      slot: 'skin',
      name: { ar: 'الصحراوي الأسطوري', en: 'Sahrawi Legend' },
      description: { ar: 'سكن الصحراوي بقناع الأوني وبنطال المربعات.', en: 'Flame Oni Diamond Royale flagship bundle.' },
      rarity: 'mythic',
      amount: 1,
      duplicateTokens: 90,
      previewSkinId: 'skin_sahrawi_legend',
      accentColor: '#22c55e',
      isGrandPrize: true,
      enabled: true,
    },
    4,
  );
  ensureReward(
    {
      id: 'rw_dr_magic_cube',
      wheelId: 'wheel_diamond',
      rewardType: 'magic_cube',
      slot: 'magic_cube',
      name: { ar: 'ماجيك كيوب (×1)', en: 'Magic Cube (×1)' },
      description: { ar: 'الجائزة الكبرى! استبدله فوراً بأي حزمة في متجر الماجيك كيوب.', en: 'Grand Prize! Redeem for any exclusive bundle in Magic Cube Store.' },
      rarity: 'ultra_mythic',
      amount: 1,
      duplicateTokens: 120,
      accentColor: '#38bdf8',
      isGrandPrize: true,
      enabled: true,
    },
    4,
  );

  // Add Cube Fragments & Magic Cube drops into Gold, Legendary, Mythic & Costume wheels
  ensureReward(
    {
      id: 'rw_gd_cube_frag',
      wheelId: 'wheel_gold',
      rewardType: 'cube_fragment',
      slot: 'cube_fragment',
      name: { ar: 'أجزاء المكعب (×5)', en: 'Cube Fragments (×5)' },
      description: { ar: 'اجمع 100 جزء لصنع ماجيك كيوب.', en: 'Collect 100 fragments to craft a Magic Cube.' },
      rarity: 'rare',
      amount: 5,
      duplicateTokens: 8,
      accentColor: '#38bdf8',
      enabled: true,
    },
    10,
  );
  ensureReward(
    {
      id: 'rw_gd_magic_cube',
      wheelId: 'wheel_gold',
      rewardType: 'magic_cube',
      slot: 'magic_cube',
      name: { ar: 'ماجيك كيوب (×1)', en: 'Magic Cube (×1)' },
      description: { ar: 'مكعب سحري نادر لاستبدال أي سكن في متجر الماجيك كيوب!', en: 'Rare Magic Cube drop redeemable for any bundle!' },
      rarity: 'mythic',
      amount: 1,
      duplicateTokens: 90,
      accentColor: '#38bdf8',
      isGrandPrize: true,
      enabled: true,
    },
    2,
  );
  ensureReward(
    {
      id: 'rw_leg_cube_frag',
      wheelId: 'wheel_legendary',
      rewardType: 'cube_fragment',
      slot: 'cube_fragment',
      name: { ar: 'أجزاء المكعب (×10)', en: 'Cube Fragments (×10)' },
      description: { ar: '10 أجزاء مكعب لصنع ماجيك كيوب.', en: '10 Cube Fragments toward a Magic Cube.' },
      rarity: 'rare',
      amount: 10,
      duplicateTokens: 12,
      accentColor: '#38bdf8',
      enabled: true,
    },
    9,
  );
  ensureReward(
    {
      id: 'rw_myt_magic_cube',
      wheelId: 'wheel_mythic',
      rewardType: 'magic_cube',
      slot: 'magic_cube',
      name: { ar: 'ماجيك كيوب (×1)', en: 'Magic Cube (×1)' },
      description: { ar: 'مكعب سحري أزرق لاستبدال أندر الحزم.', en: 'Mythic Magic Cube for Magic Cube Store.' },
      rarity: 'mythic',
      amount: 1,
      duplicateTokens: 100,
      accentColor: '#38bdf8',
      isGrandPrize: true,
      enabled: true,
    },
    4,
  );
  ensureReward(
    {
      id: 'rw_co_cube_frag',
      wheelId: 'wheel_costume',
      rewardType: 'cube_fragment',
      slot: 'cube_fragment',
      name: { ar: 'أجزاء المكعب (×10)', en: 'Cube Fragments (×10)' },
      description: { ar: 'أجزاء مكعب لصنع ماجيك كيوب.', en: 'Cube Fragments toward crafting 1 Magic Cube.' },
      rarity: 'epic',
      amount: 10,
      duplicateTokens: 15,
      accentColor: '#38bdf8',
      enabled: true,
    },
    8,
  );

  // 4. Ensure Magic Cube catalog exists and stays non-empty
  if (!Array.isArray(store.magicCubeCatalog) || store.magicCubeCatalog.length === 0) {
    store.magicCubeCatalog = makeDefaultMagicCubeCatalog();
    dirty = true;
  }

  // 5. Normalize magicCubes & cubeFragments fields on all token accounts
  for (const tok of store.tokens) {
    if (typeof tok.magicCubes !== 'number') {
      tok.magicCubes = 0;
      dirty = true;
    }
    if (typeof tok.cubeFragments !== 'number') {
      tok.cubeFragments = 0;
      dirty = true;
    }
  }

  return dirty;
}

const LR_OWNER_EMAIL = 'fjjrkeyrur@gmail.com';
const LR_OWNER_DEFAULT_PLAYER_ID = '2gq1X1FB7DNFu4OrGPnOLN9xzS02';

function ensureOwnerMagicCubeGrant(store: LuckyRoyaleStore, playerId: string, email?: string): boolean {
  const isOwnerEmail = Boolean(email && email.trim().toLowerCase() === LR_OWNER_EMAIL);
  const isOwnerId = playerId === LR_OWNER_DEFAULT_PLAYER_ID;
  if (!isOwnerEmail && !isOwnerId) return false;
  const idemKey = `owner_mc_5000_${playerId}`;
  if (store.exchangeTx.some((t) => t.idempotencyKey === idemKey && t.playerId === playerId)) {
    return false;
  }
  const { tok } = ensurePlayerRecords(store, playerId);
  const now = new Date().toISOString();
  tok.magicCubes = (tok.magicCubes ?? 0) + 5000;
  tok.updatedAt = now;
  store.exchangeTx.unshift({
    id: `extx_${crypto.randomBytes(6).toString('hex')}`,
    idempotencyKey: idemKey,
    playerId,
    kind: 'admin_adjust',
    tokensDelta: 0,
    balanceAfter: tok.balance,
    evoMatDelta: 0,
    ticketsDelta: 0,
    magicCubesDelta: 5000,
    description: {
      ar: `منحة المالك الرسمية: +5,000 ماجيك كيوب لـ ${LR_OWNER_EMAIL}`,
      en: `Authorized Owner Grant: +5,000 Magic Cubes for ${LR_OWNER_EMAIL}`,
    },
    meta: { ownerGrant: true, amount: 5000 },
    createdAt: now,
  });
  return true;
}

// ---------------------------------------------------------------------------
// STORE LOADER & PER-PLAYER MUTEX LOCK (ANTI-RACE-CONDITION)
// ---------------------------------------------------------------------------
let cachedStore: LuckyRoyaleStore | null = null;
const playerLocks = new Set<string>();

function loadStore(): LuckyRoyaleStore {
  if (cachedStore) return cachedStore;
  ensureDir();
  const def = makeDefaultRewardsAndProbs();
  const store: LuckyRoyaleStore = {
    events: readJson<LuckEventRecord[]>(FILES.events, makeDefaultEvents()),
    wheels: readJson<LuckWheelRecord[]>(FILES.wheels, makeDefaultWheels()),
    rewards: readJson<LuckRewardRecord[]>(FILES.rewards, def.rewards),
    probabilities: readJson<LuckProbabilityRecord[]>(FILES.probabilities, def.probabilities),
    spins: readJson<LuckSpinRecord[]>(FILES.spins, []),
    history: readJson<LuckHistoryEntry[]>(FILES.history, []),
    inventory: readJson<RewardInventoryRecord[]>(FILES.inventory, []),
    tokens: readJson<ExchangeTokensRecord[]>(FILES.tokens, []),
    exchangeTx: readJson<ExchangeTransactionRecord[]>(FILES.exchangeTx, []),
    exchangeCatalog: readJson<ExchangeCatalogItem[]>(FILES.exchangeCatalog, makeDefaultExchangeCatalog()),
    magicCubeCatalog: readJson<MagicCubeCatalogItem[]>(FILES.magicCubeCatalog, makeDefaultMagicCubeCatalog()),
    evoItems: readJson<EvoVaultItemRecord[]>(FILES.evoItems, makeDefaultEvoItems()),
    playerStates: readJson<PlayerDailyState[]>(FILES.playerStates, []),
  };
  if (store.wheels.length === 0) store.wheels = makeDefaultWheels();
  if (store.rewards.length === 0) {
    store.rewards = def.rewards;
    store.probabilities = def.probabilities;
  }
  if (store.events.length === 0) store.events = makeDefaultEvents();
  if (store.exchangeCatalog.length === 0) store.exchangeCatalog = makeDefaultExchangeCatalog();
  if (store.magicCubeCatalog.length === 0) store.magicCubeCatalog = makeDefaultMagicCubeCatalog();
  if (store.evoItems.length === 0) store.evoItems = makeDefaultEvoItems();
  ensureMagicCubeDefaults(store);
  ensureOwnerMagicCubeGrant(store, LR_OWNER_DEFAULT_PLAYER_ID, LR_OWNER_EMAIL);
  persistStore(store);
  cachedStore = store;
  return store;
}

function persistStore(store: LuckyRoyaleStore, touched?: Array<keyof typeof FILES>): void {
  const keys = touched ?? (Object.keys(FILES) as Array<keyof typeof FILES>);
  for (const k of keys) {
    writeJsonAtomic(FILES[k], store[k]);
  }
}

function ensurePlayerRecords(store: LuckyRoyaleStore, playerId: string) {
  const now = new Date().toISOString();
  let inv = store.inventory.find((x) => x.playerId === playerId);
  let tok = store.tokens.find((x) => x.playerId === playerId);
  let st = store.playerStates.find((x) => x.playerId === playerId);
  let changed = false;

  if (!inv) {
    inv = {
      playerId,
      cosmeticIds: [],
      evoMaterials: 2, // Welcome starter EVO crystals
      killEffects: [],
      evoLevels: {},
      updatedAt: now,
    };
    store.inventory.push(inv);
    changed = true;
  }
  if (!tok) {
    tok = {
      playerId,
      balance: 20, // Welcome starter tokens
      lifetimeEarned: 20,
      lifetimeSpent: 0,
      freeTickets: 2, // 2 starter free spin tickets!
      magicCubes: 0,
      cubeFragments: 0,
      missionProgress: { spinsToday: 0, spinsTodayDate: todayKey(), claimedMissionIds: [] },
      pityCounters: {},
      updatedAt: now,
    };
    store.tokens.push(tok);
    changed = true;
  }
  if (typeof tok.magicCubes !== 'number') {
    tok.magicCubes = 0;
    changed = true;
  }
  if (typeof tok.cubeFragments !== 'number') {
    tok.cubeFragments = 0;
    changed = true;
  }
  if (!tok.missionProgress) {
    tok.missionProgress = { spinsToday: 0, spinsTodayDate: todayKey(), claimedMissionIds: [] };
    changed = true;
  }
  if (tok.missionProgress.spinsTodayDate !== todayKey()) {
    tok.missionProgress.spinsTodayDate = todayKey();
    tok.missionProgress.spinsToday = 0;
    tok.missionProgress.claimedMissionIds = tok.missionProgress.claimedMissionIds.filter((id) => id.startsWith('weekly_'));
    changed = true;
  }
  if (!tok.pityCounters) {
    tok.pityCounters = {};
    changed = true;
  }
  if (!st) {
    st = { playerId, loginStreak: 0, updatedAt: now };
    store.playerStates.push(st);
    changed = true;
  }
  if (changed) {
    persistStore(store, ['inventory', 'tokens', 'playerStates']);
  }
  return { inv, tok, st };
}

function getWheelRewardsWithOdds(store: LuckyRoyaleStore, wheelId: string) {
  const wheelRewards = store.rewards.filter((r) => r.wheelId === wheelId && r.enabled);
  const items = wheelRewards.map((r) => {
    const prob = store.probabilities.find((p) => p.wheelId === wheelId && p.rewardId === r.id);
    const weight = Math.max(0, Number(prob?.weight ?? 1));
    return { reward: r, weight };
  });
  const totalWeight = items.reduce((acc, x) => acc + x.weight, 0);
  return items.map((x, idx) => ({
    ...x.reward,
    sectorIndex: idx,
    weight: x.weight,
    probabilityPercent: totalWeight > 0 ? Number(((x.weight / totalWeight) * 100).toFixed(2)) : 0,
  }));
}

function computeEffectivePrice(wheel: LuckWheelRecord, store: LuckyRoyaleStore, mode: 'single' | 'ten_plus_one'): number {
  const base = mode === 'ten_plus_one' ? wheel.tenPlusOnePriceGems : wheel.singleSpinPriceGems;
  const activeEvent = wheel.eventId
    ? store.events.find(
        (e) =>
          e.id === wheel.eventId &&
          e.active &&
          Date.now() >= new Date(e.startDate).getTime() &&
          Date.now() <= new Date(e.endDate).getTime(),
      )
    : null;
  const discount = Math.min(70, Math.max(0, Math.max(wheel.discountPercent || 0, activeEvent?.discountPercent || 0)));
  return Math.max(1, Math.round(base * (1 - discount / 100)));
}

function pickWeightedReward(
  pool: ReturnType<typeof getWheelRewardsWithOdds>,
  pityTriggerRarity?: LuckRarity | null,
) {
  const eligiblePool = pityTriggerRarity
    ? pool.filter((r) => RARITY_ORDER[r.rarity] >= RARITY_ORDER[pityTriggerRarity] || r.isGrandPrize)
    : pool;
  const activePool = eligiblePool.length > 0 ? eligiblePool : pool;
  const totalWeight = activePool.reduce((s, r) => s + Math.max(1, Math.round(r.weight * 100)), 0);
  const roll = crypto.randomInt(0, Math.max(1, totalWeight));
  let cursor = 0;
  for (const item of activePool) {
    cursor += Math.max(1, Math.round(item.weight * 100));
    if (roll < cursor) return item;
  }
  return activePool[activePool.length - 1];
}

function buildPlayerProfileSummary(store: LuckyRoyaleStore, playerId: string) {
  const history = store.history.filter((h) => h.playerId === playerId);
  const { inv, tok, st } = ensurePlayerRecords(store, playerId);
  let bestReward: LuckHistoryEntry | null = null;
  let mythicWon = 0;
  let legendaryWon = 0;
  let duplicatesCount = 0;
  for (const h of history) {
    if (h.rarity === 'mythic' || h.rarity === 'ultra_mythic' || h.rarity === 'evo') mythicWon++;
    if (h.rarity === 'legendary') legendaryWon++;
    if (h.wasDuplicate) duplicatesCount++;
    if (!bestReward || RARITY_ORDER[h.rarity] > RARITY_ORDER[bestReward.rarity]) {
      bestReward = h;
    }
  }
  return {
    totalSpins: history.length,
    totalRewards: history.length,
    mythicItemsWon: mythicWon,
    legendaryItemsWon: legendaryWon,
    duplicateRewards: duplicatesCount,
    exchangeTokens: tok.balance,
    freeTickets: tok.freeTickets,
    evoMaterials: inv.evoMaterials,
    magicCubes: tok.magicCubes ?? 0,
    cubeFragments: tok.cubeFragments ?? 0,
    pityCounters: tok.pityCounters,
    dailyFreeSpinAvailable: tok.dailyFreeSpinDate !== todayKey(),
    dailyLoginAvailable: tok.dailyLoginDate !== todayKey(),
    weeklyRewardAvailable: tok.weeklyClaimKey !== currentWeekKey(),
    loginStreak: st.loginStreak,
    spinsToday: tok.missionProgress.spinsToday,
    claimedMissionIds: tok.missionProgress.claimedMissionIds,
    bestReward,
    recentWins: history.slice(0, 30),
    inventory: inv,
    exchangeTransactions: store.exchangeTx.filter((t) => t.playerId === playerId).slice(0, 40),
  };
}

function getDailyMissions(tok: ExchangeTokensRecord) {
  const spinsToday = tok.missionProgress.spinsToday;
  const claimed = new Set(tok.missionProgress.claimedMissionIds);
  return [
    {
      id: 'daily_spin_1',
      title: { ar: 'نفّذ سحبة واحدة اليوم', en: 'Complete 1 Spin Today' },
      progress: Math.min(1, spinsToday),
      target: 1,
      rewardTokens: 8,
      rewardTickets: 0,
      claimed: claimed.has('daily_spin_1'),
    },
    {
      id: 'daily_spin_5',
      title: { ar: 'نفّذ 5 سحبات اليوم', en: 'Complete 5 Spins Today' },
      progress: Math.min(5, spinsToday),
      target: 5,
      rewardTokens: 15,
      rewardTickets: 1,
      claimed: claimed.has('daily_spin_5'),
    },
    {
      id: 'daily_spin_11',
      title: { ar: 'نفّذ سحباً جماعياً (10+1)', en: 'Perform 11 Spins Today' },
      progress: Math.min(11, spinsToday),
      target: 11,
      rewardTokens: 25,
      rewardTickets: 2,
      claimed: claimed.has('daily_spin_11'),
    },
  ];
}

// ---------------------------------------------------------------------------
// EXPRESS ROUTE REGISTRATION
// ---------------------------------------------------------------------------
export function registerLuckyRoyaleRoutes(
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

  // ---------------- PUBLIC CATALOG (WHEELS, ODDS, EVENTS, EVO, EXCHANGE) ----------------
  app.get('/api/lucky-royale/catalog', (_req: Request, res: Response) => {
    const store = loadStore();
    const nowMs = Date.now();
    const wheels = store.wheels
      .filter((w) => w.published)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((w) => {
        const rewards = getWheelRewardsWithOdds(store, w.id);
        const effSingle = computeEffectivePrice(w, store, 'single');
        const effTen = computeEffectivePrice(w, store, 'ten_plus_one');
        return {
          ...w,
          effectiveSinglePriceGems: effSingle,
          effectiveTenPlusOnePriceGems: effTen,
          rewards,
          totalWeight: rewards.reduce((acc, x) => acc + x.weight, 0),
        };
      });

    const events = store.events.map((e) => ({
      ...e,
      isLive: e.active && nowMs >= new Date(e.startDate).getTime() && nowMs <= new Date(e.endDate).getTime(),
      isExpired: nowMs > new Date(e.endDate).getTime(),
    }));

    res.json({
      wheels,
      events,
      exchangeCatalog: store.exchangeCatalog.filter((x) => x.enabled),
      magicCubeCatalog: store.magicCubeCatalog.filter((x) => x.enabled),
      evoItems: store.evoItems.filter((x) => x.enabled),
      duplicateTokenValues: DUPLICATE_TOKEN_VALUE_BY_RARITY,
    });
  });

  // ---------------- PLAYER LUCK ROYALE SNAPSHOT ----------------
  app.get('/api/lucky-royale/me', (req: Request, res: Response) => {
    const playerId = cleanStr(req.query.playerId, '', 80);
    const displayName = cleanStr(req.query.displayName, '', 48);
    const email = cleanStr(req.query.email, '', 120);
    if (!playerId) {
      res.status(400).json({ error: 'PLAYER_ID_REQUIRED' });
      return;
    }
    const store = loadStore();
    const wallet = getYosWalletBalance(playerId, displayName, email);
    const { tok } = ensurePlayerRecords(store, playerId);
    if (ensureOwnerMagicCubeGrant(store, playerId, email)) {
      persistStore(store, ['tokens', 'exchangeTx']);
    }
    const profile = buildPlayerProfileSummary(store, playerId);
    res.json({
      wallet,
      profile,
      missions: getDailyMissions(tok),
    });
  });

  // ---------------- SERVER-AUTHORITATIVE SPIN ENDPOINT ----------------
  app.post('/api/lucky-royale/spin', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, '', 80);
    const displayName = cleanStr(req.body?.displayName, '', 48);
    const email = cleanStr(req.body?.email, '', 120);
    const wheelId = cleanStr(req.body?.wheelId, '', 80);
    const mode = req.body?.mode === 'ten_plus_one' ? 'ten_plus_one' : req.body?.mode === 'free' ? 'free' : 'single';
    const useTicket = Boolean(req.body?.useTicket);
    const idempotencyKey =
      cleanStr(req.body?.idempotencyKey, '', 96) || `lr_${playerId}_${wheelId}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const ownedFromClient: string[] = Array.isArray(req.body?.ownedCosmetics)
      ? req.body.ownedCosmetics.filter((x: unknown) => typeof x === 'string' && x.length <= 64).slice(0, 400)
      : [];

    if (!playerId || !wheelId) {
      res.status(400).json({ error: 'INVALID_REQUEST' });
      return;
    }

    // Prevent concurrent double-spend network race attacks
    if (playerLocks.has(playerId)) {
      res.status(429).json({ error: 'SPIN_IN_PROGRESS' });
      return;
    }
    playerLocks.add(playerId);

    try {
      const store = loadStore();
      const existingSpin = store.spins.find((s) => s.idempotencyKey === idempotencyKey && s.playerId === playerId);
      if (existingSpin) {
        const results = store.history.filter((h) => h.spinId === existingSpin.id);
        const wallet = getYosWalletBalance(playerId, displayName, email);
        res.json({
          ok: true,
          duplicated: true,
          spin: existingSpin,
          results,
          totalTokensEarned: results.reduce((s, r) => s + r.tokensEarned, 0),
          wallet,
          economySnapshot: getEconomySnapshotForPlayer(playerId, displayName, email),
          profile: buildPlayerProfileSummary(store, playerId),
          missions: getDailyMissions(ensurePlayerRecords(store, playerId).tok),
        });
        return;
      }

      const wheel = store.wheels.find((w) => w.id === wheelId && w.published);
      if (!wheel) {
        res.status(404).json({ error: 'WHEEL_NOT_FOUND_OR_PAUSED' });
        return;
      }

      // Check linked event expiry if applicable
      if (wheel.eventId) {
        const evt = store.events.find((e) => e.id === wheel.eventId);
        if (evt && (!evt.active || Date.now() > new Date(evt.endDate).getTime())) {
          // Only block if wheel has expired event and is strictly event-gated; otherwise allow base wheel
          // Keeping published wheels safe while surfacing expired status in Events tab
        }
      }

      const pool = getWheelRewardsWithOdds(store, wheel.id);
      if (pool.length === 0) {
        res.status(400).json({ error: 'WHEEL_EMPTY' });
        return;
      }

      const { inv, tok } = ensurePlayerRecords(store, playerId);
      const totalSpins = mode === 'ten_plus_one' ? 10 + Math.max(0, wheel.bonusPerTenSpins) : 1;
      let costGems = 0;
      let ticketsUsed = 0;
      let usedDailyFree = false;

      if (mode === 'free') {
        if (!wheel.allowFreeSpin) {
          res.status(403).json({ error: 'FREE_SPIN_NOT_ALLOWED' });
          return;
        }
        if (tok.dailyFreeSpinDate !== todayKey()) {
          usedDailyFree = true;
          tok.dailyFreeSpinDate = todayKey();
        } else if (tok.freeTickets >= 1) {
          ticketsUsed = 1;
          tok.freeTickets -= 1;
        } else {
          res.status(409).json({ error: 'NO_FREE_SPIN_AVAILABLE' });
          return;
        }
      } else if (mode === 'single' && useTicket && tok.freeTickets >= 1) {
        ticketsUsed = 1;
        tok.freeTickets -= 1;
      } else {
        costGems = computeEffectivePrice(wheel, store, mode);
        // Atomic wallet check & debit using primeEconomy transactional engine
        try {
          debitYosWalletAtomic({
            playerId,
            displayName,
            email,
            amount: costGems,
            kind: 'lucky_royale_spin',
            description: {
              ar: `سحب ${mode === 'ten_plus_one' ? '10+1' : '1'} في ${wheel.title.ar}`,
              en: `${mode === 'ten_plus_one' ? '10+1' : '1'} Spin in ${wheel.title.en}`,
            },
            idempotencyKey: `lr_debit_${idempotencyKey}`,
            actor: playerId,
            meta: { wheelId: wheel.id, mode, totalSpins },
          });
        } catch (err) {
          const code = err instanceof Error ? err.message : 'WALLET_ERROR';
          res.status(code === 'INSUFFICIENT_YOS_GEMS' ? 402 : 400).json({ error: code });
          return;
        }
      }

      const spinId = `sp_${crypto.randomBytes(6).toString('hex')}`;
      const now = new Date().toISOString();
      const econOwned = new Set(getEconomySnapshotForPlayer(playerId, displayName, email).unlockedCosmetics);
      const ownedSet = new Set<string>([...inv.cosmeticIds, ...ownedFromClient, ...econOwned]);

      const spinResults: LuckHistoryEntry[] = [];
      let totalTokensEarned = 0;
      let totalEvoMatEarned = 0;
      let totalTicketsEarned = 0;
      let totalMagicCubesEarned = 0;
      let totalCubeFragmentsEarned = 0;
      const unlockedCosmeticIds: string[] = [];

      let pityCount = tok.pityCounters[wheel.id] ?? 0;

      for (let i = 0; i < totalSpins; i++) {
        pityCount += 1;
        const triggerPity = wheel.pityGuaranteedAt > 0 && pityCount >= wheel.pityGuaranteedAt;
        const chosen = pickWeightedReward(pool, triggerPity ? wheel.pityTargetRarity : null);

        if (RARITY_ORDER[chosen.rarity] >= RARITY_ORDER[wheel.pityTargetRarity] || chosen.isGrandPrize) {
          pityCount = 0;
        }

        let wasDuplicate = false;
        let tokensEarned = 0;

        if (chosen.rewardType === 'token') {
          tokensEarned = Math.max(1, chosen.amount);
        } else if (chosen.rewardType === 'evo_material') {
          totalEvoMatEarned += Math.max(1, chosen.amount);
          inv.evoMaterials += Math.max(1, chosen.amount);
        } else if (chosen.rewardType === 'ticket') {
          totalTicketsEarned += Math.max(1, chosen.amount);
          tok.freeTickets += Math.max(1, chosen.amount);
        } else if (chosen.rewardType === 'magic_cube') {
          const cubes = Math.max(1, chosen.amount);
          totalMagicCubesEarned += cubes;
          tok.magicCubes = (tok.magicCubes ?? 0) + cubes;
        } else if (chosen.rewardType === 'cube_fragment') {
          const frags = Math.max(1, chosen.amount);
          totalCubeFragmentsEarned += frags;
          tok.cubeFragments = (tok.cubeFragments ?? 0) + frags;
        } else if (chosen.rewardType === 'cosmetic' && chosen.cosmeticId) {
          if (ownedSet.has(chosen.cosmeticId)) {
            wasDuplicate = true;
            tokensEarned = Math.max(1, chosen.duplicateTokens || DUPLICATE_TOKEN_VALUE_BY_RARITY[chosen.rarity]);
          } else {
            ownedSet.add(chosen.cosmeticId);
            inv.cosmeticIds.push(chosen.cosmeticId);
            unlockedCosmeticIds.push(chosen.cosmeticId);
            unlockCosmeticAtomic({
              playerId,
              cosmeticId: chosen.cosmeticId,
              sourceId: wheel.id,
              idempotencyKey: `lr_unlock_${spinId}_${i}_${chosen.cosmeticId}`,
            });
          }
        }

        if (tokensEarned > 0) {
          totalTokensEarned += tokensEarned;
          tok.balance += tokensEarned;
          tok.lifetimeEarned += tokensEarned;
        }

        const entry: LuckHistoryEntry = {
          id: `lh_${crypto.randomBytes(6).toString('hex')}`,
          spinId,
          playerId,
          wheelId: wheel.id,
          wheelTitle: wheel.title,
          rewardId: chosen.id,
          cosmeticId: chosen.cosmeticId,
          rewardName: chosen.name,
          rarity: chosen.rarity,
          slot: chosen.slot,
          amount: chosen.amount,
          wasDuplicate,
          tokensEarned,
          sectorIndex: chosen.sectorIndex,
          isGrandPrize: Boolean(chosen.isGrandPrize),
          usedFreeSpin: mode === 'free',
          createdAt: now,
        };
        spinResults.push(entry);
        store.history.unshift(entry);
      }

      tok.pityCounters[wheel.id] = pityCount;
      tok.missionProgress.spinsToday += totalSpins;
      tok.updatedAt = now;
      inv.updatedAt = now;

      const spinRecord: LuckSpinRecord = {
        id: spinId,
        idempotencyKey,
        playerId,
        wheelId: wheel.id,
        mode,
        totalSpins,
        costGems,
        ticketsUsed,
        createdAt: now,
      };
      store.spins.unshift(spinRecord);
      if (store.spins.length > 4000) store.spins.length = 4000;
      if (store.history.length > 10000) store.history.length = 10000;

      if (
        totalTokensEarned > 0 ||
        totalEvoMatEarned > 0 ||
        totalTicketsEarned > 0 ||
        totalMagicCubesEarned > 0 ||
        totalCubeFragmentsEarned > 0
      ) {
        store.exchangeTx.unshift({
          id: `extx_${crypto.randomBytes(6).toString('hex')}`,
          idempotencyKey: `lr_drop_${spinId}`,
          playerId,
          kind: spinResults.some((r) => r.wasDuplicate) ? 'duplicate_convert' : 'reward_drop',
          tokensDelta: totalTokensEarned,
          balanceAfter: tok.balance,
          evoMatDelta: totalEvoMatEarned,
          ticketsDelta: totalTicketsEarned - ticketsUsed,
          magicCubesDelta: totalMagicCubesEarned || undefined,
          cubeFragmentsDelta: totalCubeFragmentsEarned || undefined,
          description: {
            ar: [
              `جوائز سحب ${wheel.title.ar}`,
              totalTokensEarned > 0 ? `+${totalTokensEarned} رمز` : '',
              totalMagicCubesEarned > 0 ? `+${totalMagicCubesEarned} ماجيك كيوب` : '',
              totalCubeFragmentsEarned > 0 ? `+${totalCubeFragmentsEarned} جزء مكعب` : '',
            ]
              .filter(Boolean)
              .join(' · '),
            en: [
              `${wheel.title.en} drops`,
              totalTokensEarned > 0 ? `+${totalTokensEarned} tokens` : '',
              totalMagicCubesEarned > 0 ? `+${totalMagicCubesEarned} Magic Cube` : '',
              totalCubeFragmentsEarned > 0 ? `+${totalCubeFragmentsEarned} Cube Fragments` : '',
            ]
              .filter(Boolean)
              .join(' · '),
          },
          meta: { wheelId: wheel.id, spinId, usedDailyFree },
          createdAt: now,
        });
      }

      persistStore(store, ['spins', 'history', 'inventory', 'tokens', 'exchangeTx']);

      res.json({
        ok: true,
        spin: spinRecord,
        results: spinResults,
        totalTokensEarned,
        totalEvoMatEarned,
        totalTicketsEarned,
        totalMagicCubesEarned,
        totalCubeFragmentsEarned,
        unlockedCosmeticIds,
        wallet: getYosWalletBalance(playerId, displayName, email),
        economySnapshot: getEconomySnapshotForPlayer(playerId, displayName, email),
        profile: buildPlayerProfileSummary(store, playerId),
        missions: getDailyMissions(tok),
      });
    } finally {
      playerLocks.delete(playerId);
    }
  });

  // ---------------- BUY SPIN TICKETS WITH YOS GEMS ----------------
  app.post('/api/lucky-royale/tickets/buy', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, '', 80);
    const displayName = cleanStr(req.body?.displayName, '', 48);
    const email = cleanStr(req.body?.email, '', 120);
    const wheelId = cleanStr(req.body?.wheelId, 'wheel_legendary', 80);
    const quantity = Math.min(20, Math.max(1, Math.trunc(Number(req.body?.quantity) || 1)));
    const idempotencyKey =
      cleanStr(req.body?.idempotencyKey, '', 96) || `lr_tkt_${playerId}_${quantity}_${Date.now()}`;

    if (!playerId) {
      res.status(400).json({ error: 'PLAYER_ID_REQUIRED' });
      return;
    }
    if (playerLocks.has(playerId)) {
      res.status(429).json({ error: 'OPERATION_IN_PROGRESS' });
      return;
    }
    playerLocks.add(playerId);
    try {
      const store = loadStore();
      const wheel = store.wheels.find((w) => w.id === wheelId) || store.wheels[0];
      const unitPrice = Math.max(15, wheel?.ticketPriceGems || 75);
      const totalGems = unitPrice * quantity;

      try {
        debitYosWalletAtomic({
          playerId,
          displayName,
          email,
          amount: totalGems,
          kind: 'lucky_royale_ticket',
          description: { ar: `شراء ${quantity} تذكرة سحب Luck Royale`, en: `Bought ${quantity} Luck Royale Spin Ticket(s)` },
          idempotencyKey,
          actor: playerId,
          meta: { quantity, unitPrice },
        });
      } catch (err) {
        const code = err instanceof Error ? err.message : 'WALLET_ERROR';
        res.status(code === 'INSUFFICIENT_YOS_GEMS' ? 402 : 400).json({ error: code });
        return;
      }

      const { tok } = ensurePlayerRecords(store, playerId);
      tok.freeTickets += quantity;
      tok.updatedAt = new Date().toISOString();
      store.exchangeTx.unshift({
        id: `extx_${crypto.randomBytes(6).toString('hex')}`,
        idempotencyKey: `extkt_${idempotencyKey}`,
        playerId,
        kind: 'ticket_buy',
        tokensDelta: 0,
        balanceAfter: tok.balance,
        evoMatDelta: 0,
        ticketsDelta: quantity,
        description: { ar: `شراء ${quantity} تذكرة سحب`, en: `Purchased ${quantity} ticket(s)` },
        createdAt: tok.updatedAt,
      });
      persistStore(store, ['tokens', 'exchangeTx']);

      res.json({
        ok: true,
        quantity,
        totalGems,
        wallet: getYosWalletBalance(playerId, displayName, email),
        economySnapshot: getEconomySnapshotForPlayer(playerId, displayName, email),
        profile: buildPlayerProfileSummary(store, playerId),
      });
    } finally {
      playerLocks.delete(playerId);
    }
  });

  // ---------------- EXCHANGE CENTER: BUY ITEM WITH YOS TOKENS ----------------
  app.post('/api/lucky-royale/exchange', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, '', 80);
    const displayName = cleanStr(req.body?.displayName, '', 48);
    const email = cleanStr(req.body?.email, '', 120);
    const itemId = cleanStr(req.body?.itemId, '', 80);
    const idempotencyKey =
      cleanStr(req.body?.idempotencyKey, '', 96) || `lr_ex_${playerId}_${itemId}_${Date.now()}`;

    if (!playerId || !itemId) {
      res.status(400).json({ error: 'INVALID_REQUEST' });
      return;
    }
    if (playerLocks.has(playerId)) {
      res.status(429).json({ error: 'OPERATION_IN_PROGRESS' });
      return;
    }
    playerLocks.add(playerId);
    try {
      const store = loadStore();
      if (store.exchangeTx.some((t) => t.idempotencyKey === idempotencyKey && t.playerId === playerId)) {
        res.json({
          ok: true,
          duplicated: true,
          profile: buildPlayerProfileSummary(store, playerId),
          economySnapshot: getEconomySnapshotForPlayer(playerId, displayName, email),
        });
        return;
      }

      const item = store.exchangeCatalog.find((x) => x.id === itemId && x.enabled);
      if (!item) {
        res.status(404).json({ error: 'EXCHANGE_ITEM_NOT_FOUND' });
        return;
      }

      const { inv, tok } = ensurePlayerRecords(store, playerId);
      if (item.rewardType === 'cosmetic' && item.cosmeticId && inv.cosmeticIds.includes(item.cosmeticId)) {
        res.status(409).json({ error: 'ALREADY_OWNED' });
        return;
      }
      if (tok.balance < item.tokenPrice) {
        res.status(402).json({ error: 'INSUFFICIENT_YOS_TOKENS' });
        return;
      }

      const now = new Date().toISOString();
      tok.balance -= item.tokenPrice;
      tok.lifetimeSpent += item.tokenPrice;
      tok.updatedAt = now;

      const unlockedCosmeticIds: string[] = [];
      let evoDelta = 0;
      let tktDelta = 0;

      if (item.rewardType === 'cosmetic' && item.cosmeticId) {
        inv.cosmeticIds.push(item.cosmeticId);
        unlockedCosmeticIds.push(item.cosmeticId);
        unlockCosmeticAtomic({
          playerId,
          cosmeticId: item.cosmeticId,
          sourceId: `exchange_${item.id}`,
          idempotencyKey: `lr_ex_unlock_${idempotencyKey}`,
        });
      } else if (item.rewardType === 'evo_material') {
        evoDelta = item.amount;
        inv.evoMaterials += item.amount;
      } else if (item.rewardType === 'ticket') {
        tktDelta = item.amount;
        tok.freeTickets += item.amount;
      }
      inv.updatedAt = now;

      store.exchangeTx.unshift({
        id: `extx_${crypto.randomBytes(6).toString('hex')}`,
        idempotencyKey,
        playerId,
        kind: 'exchange_purchase',
        tokensDelta: -item.tokenPrice,
        balanceAfter: tok.balance,
        evoMatDelta: evoDelta,
        ticketsDelta: tktDelta,
        description: {
          ar: `استبدال: ${item.name.ar} (-${item.tokenPrice} رمز)`,
          en: `Exchanged: ${item.name.en} (-${item.tokenPrice} tokens)`,
        },
        meta: { itemId: item.id },
        createdAt: now,
      });

      persistStore(store, ['inventory', 'tokens', 'exchangeTx']);
      res.json({
        ok: true,
        item,
        unlockedCosmeticIds,
        profile: buildPlayerProfileSummary(store, playerId),
        economySnapshot: getEconomySnapshotForPlayer(playerId, displayName, email),
      });
    } finally {
      playerLocks.delete(playerId);
    }
  });

  // ---------------- MAGIC CUBE: CRAFT (100 FRAGMENTS -> 1 MAGIC CUBE) ----------------
  app.post('/api/lucky-royale/magic-cube/craft', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, '', 80);
    const requestedCount = Math.max(1, Math.min(50, Math.trunc(Number(req.body?.count) || 1)));
    const idempotencyKey =
      cleanStr(req.body?.idempotencyKey, '', 96) || `lr_mccraft_${playerId}_${requestedCount}_${Date.now()}`;

    if (!playerId) {
      res.status(400).json({ error: 'PLAYER_ID_REQUIRED' });
      return;
    }
    if (playerLocks.has(playerId)) {
      res.status(429).json({ error: 'OPERATION_IN_PROGRESS' });
      return;
    }
    playerLocks.add(playerId);
    try {
      const store = loadStore();
      if (store.exchangeTx.some((t) => t.idempotencyKey === idempotencyKey && t.playerId === playerId)) {
        res.json({
          ok: true,
          duplicated: true,
          craftedCount: requestedCount,
          profile: buildPlayerProfileSummary(store, playerId),
        });
        return;
      }

      const { tok } = ensurePlayerRecords(store, playerId);
      const currentFrags = tok.cubeFragments ?? 0;
      const neededFrags = requestedCount * 100;
      if (currentFrags < neededFrags) {
        res.status(402).json({ error: 'INSUFFICIENT_CUBE_FRAGMENTS' });
        return;
      }

      const now = new Date().toISOString();
      tok.cubeFragments = currentFrags - neededFrags;
      tok.magicCubes = (tok.magicCubes ?? 0) + requestedCount;
      tok.updatedAt = now;

      store.exchangeTx.unshift({
        id: `extx_${crypto.randomBytes(6).toString('hex')}`,
        idempotencyKey,
        playerId,
        kind: 'cube_craft',
        tokensDelta: 0,
        balanceAfter: tok.balance,
        evoMatDelta: 0,
        ticketsDelta: 0,
        magicCubesDelta: requestedCount,
        cubeFragmentsDelta: -neededFrags,
        description: {
          ar: `دمج ${neededFrags} جزء مكعب ← +${requestedCount} ماجيك كيوب`,
          en: `Crafted ${requestedCount} Magic Cube (-${neededFrags} Cube Fragments)`,
        },
        meta: { craftedCount: requestedCount },
        createdAt: now,
      });

      persistStore(store, ['tokens', 'exchangeTx']);
      res.json({
        ok: true,
        craftedCount: requestedCount,
        profile: buildPlayerProfileSummary(store, playerId),
      });
    } finally {
      playerLocks.delete(playerId);
    }
  });

  // ---------------- MAGIC CUBE STORE: EXCHANGE 1 MAGIC CUBE FOR BUNDLE ----------------
  app.post('/api/lucky-royale/magic-cube/exchange', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, '', 80);
    const displayName = cleanStr(req.body?.displayName, '', 48);
    const email = cleanStr(req.body?.email, '', 120);
    const itemId = cleanStr(req.body?.itemId, '', 80);
    const ownedFromClient: string[] = Array.isArray(req.body?.ownedCosmetics)
      ? req.body.ownedCosmetics.filter((x: unknown) => typeof x === 'string' && x.length <= 64).slice(0, 400)
      : [];
    const idempotencyKey =
      cleanStr(req.body?.idempotencyKey, '', 96) || `lr_mcex_${playerId}_${itemId}_${Date.now()}`;

    if (!playerId || !itemId) {
      res.status(400).json({ error: 'INVALID_REQUEST' });
      return;
    }
    if (playerLocks.has(playerId)) {
      res.status(429).json({ error: 'OPERATION_IN_PROGRESS' });
      return;
    }
    playerLocks.add(playerId);
    try {
      const store = loadStore();
      const item = store.magicCubeCatalog.find((x) => x.id === itemId && x.enabled);
      if (!item) {
        res.status(404).json({ error: 'MAGIC_CUBE_ITEM_NOT_FOUND' });
        return;
      }

      if (store.exchangeTx.some((t) => t.idempotencyKey === idempotencyKey && t.playerId === playerId)) {
        res.json({
          ok: true,
          duplicated: true,
          item,
          unlockedCosmeticIds: [],
          profile: buildPlayerProfileSummary(store, playerId),
          economySnapshot: getEconomySnapshotForPlayer(playerId, displayName, email),
        });
        return;
      }

      const { inv, tok } = ensurePlayerRecords(store, playerId);
      const econOwned = new Set(getEconomySnapshotForPlayer(playerId, displayName, email).unlockedCosmetics);
      const isAlreadyOwned =
        inv.cosmeticIds.includes(item.cosmeticId) ||
        econOwned.has(item.cosmeticId) ||
        ownedFromClient.includes(item.cosmeticId);

      if (isAlreadyOwned) {
        res.status(409).json({ error: 'ALREADY_OWNED' });
        return;
      }

      const cost = Math.max(1, item.cubeCost);
      if ((tok.magicCubes ?? 0) < cost) {
        res.status(402).json({ error: 'INSUFFICIENT_MAGIC_CUBES' });
        return;
      }

      const now = new Date().toISOString();
      tok.magicCubes = (tok.magicCubes ?? 0) - cost;
      tok.updatedAt = now;
      if (!inv.cosmeticIds.includes(item.cosmeticId)) {
        inv.cosmeticIds.push(item.cosmeticId);
      }
      inv.updatedAt = now;

      unlockCosmeticAtomic({
        playerId,
        cosmeticId: item.cosmeticId,
        sourceId: `magic_cube_${item.id}`,
        idempotencyKey: `lr_mc_unlock_${idempotencyKey}`,
      });

      store.exchangeTx.unshift({
        id: `extx_${crypto.randomBytes(6).toString('hex')}`,
        idempotencyKey,
        playerId,
        kind: 'cube_exchange',
        tokensDelta: 0,
        balanceAfter: tok.balance,
        evoMatDelta: 0,
        ticketsDelta: 0,
        magicCubesDelta: -cost,
        description: {
          ar: `متجر الماجيك كيوب: ${item.name.ar} (-${cost} ماجيك كيوب)`,
          en: `Magic Cube Store: ${item.name.en} (-${cost} Magic Cube)`,
        },
        meta: { itemId: item.id, cosmeticId: item.cosmeticId },
        createdAt: now,
      });

      persistStore(store, ['inventory', 'tokens', 'exchangeTx']);
      res.json({
        ok: true,
        item,
        unlockedCosmeticIds: [item.cosmeticId],
        profile: buildPlayerProfileSummary(store, playerId),
        economySnapshot: getEconomySnapshotForPlayer(playerId, displayName, email),
      });
    } finally {
      playerLocks.delete(playerId);
    }
  });

  // ---------------- EVO VAULT: UPGRADE EVO ITEM ----------------
  app.post('/api/lucky-royale/evo/upgrade', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, '', 80);
    const evoId = cleanStr(req.body?.evoId, '', 80);
    if (!playerId || !evoId) {
      res.status(400).json({ error: 'INVALID_REQUEST' });
      return;
    }
    if (playerLocks.has(playerId)) {
      res.status(429).json({ error: 'OPERATION_IN_PROGRESS' });
      return;
    }
    playerLocks.add(playerId);
    try {
      const store = loadStore();
      const item = store.evoItems.find((x) => x.id === evoId && x.enabled);
      if (!item) {
        res.status(404).json({ error: 'EVO_ITEM_NOT_FOUND' });
        return;
      }
      const { inv, tok } = ensurePlayerRecords(store, playerId);
      const curLv = inv.evoLevels[item.id] ?? 1;
      if (curLv >= item.maxLevel) {
        res.status(409).json({ error: 'MAX_LEVEL_REACHED' });
        return;
      }
      const nextTier = item.levels.find((l) => l.level === curLv + 1);
      if (!nextTier) {
        res.status(400).json({ error: 'LEVEL_DATA_MISSING' });
        return;
      }
      if (inv.evoMaterials < nextTier.evoMatCost) {
        res.status(402).json({ error: 'INSUFFICIENT_EVO_MATERIALS' });
        return;
      }
      if (tok.balance < nextTier.tokenCost) {
        res.status(402).json({ error: 'INSUFFICIENT_YOS_TOKENS' });
        return;
      }

      const now = new Date().toISOString();
      inv.evoMaterials -= nextTier.evoMatCost;
      tok.balance -= nextTier.tokenCost;
      tok.lifetimeSpent += nextTier.tokenCost;
      inv.evoLevels[item.id] = curLv + 1;
      if (nextTier.fxTag === 'kill_effect' && !inv.killEffects.includes(item.id)) {
        inv.killEffects.push(item.id);
      }
      inv.updatedAt = now;
      tok.updatedAt = now;

      store.exchangeTx.unshift({
        id: `extx_${crypto.randomBytes(6).toString('hex')}`,
        idempotencyKey: `lr_evo_${playerId}_${item.id}_lv${curLv + 1}`,
        playerId,
        kind: 'evo_upgrade',
        tokensDelta: -nextTier.tokenCost,
        balanceAfter: tok.balance,
        evoMatDelta: -nextTier.evoMatCost,
        ticketsDelta: 0,
        description: {
          ar: `ترقية ${item.name.ar} إلى المستوى ${curLv + 1}`,
          en: `Upgraded ${item.name.en} to Level ${curLv + 1}`,
        },
        createdAt: now,
      });

      persistStore(store, ['inventory', 'tokens', 'exchangeTx']);
      res.json({
        ok: true,
        newLevel: curLv + 1,
        profile: buildPlayerProfileSummary(store, playerId),
      });
    } finally {
      playerLocks.delete(playerId);
    }
  });

  // ---------------- DAILY FREE LOGIN GIFT / WEEKLY REWARD / MISSIONS ----------------
  app.post('/api/lucky-royale/daily/claim', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, '', 80);
    const kind = req.body?.kind === 'weekly' ? 'weekly' : req.body?.kind === 'mission' ? 'mission' : 'login';
    const missionId = cleanStr(req.body?.missionId, '', 60);
    if (!playerId) {
      res.status(400).json({ error: 'PLAYER_ID_REQUIRED' });
      return;
    }
    const store = loadStore();
    const { inv, tok, st } = ensurePlayerRecords(store, playerId);
    const now = new Date().toISOString();
    let tokensAdded = 0;
    let ticketsAdded = 0;
    let evoAdded = 0;

    if (kind === 'login') {
      if (tok.dailyLoginDate === todayKey()) {
        res.status(409).json({ error: 'ALREADY_CLAIMED_TODAY' });
        return;
      }
      tok.dailyLoginDate = todayKey();
      st.loginStreak = (st.loginStreak % 7) + 1;
      st.lastLoginGiftAt = now;
      tokensAdded = 10 + st.loginStreak * 2;
      ticketsAdded = 1;
      evoAdded = st.loginStreak >= 5 ? 2 : 1;
    } else if (kind === 'weekly') {
      if (tok.weeklyClaimKey === currentWeekKey()) {
        res.status(409).json({ error: 'ALREADY_CLAIMED_THIS_WEEK' });
        return;
      }
      tok.weeklyClaimKey = currentWeekKey();
      st.lastWeeklyGiftAt = now;
      tokensAdded = 35;
      ticketsAdded = 3;
      evoAdded = 3;
    } else {
      const m = getDailyMissions(tok).find((x) => x.id === missionId);
      if (!m) {
        res.status(404).json({ error: 'MISSION_NOT_FOUND' });
        return;
      }
      if (m.claimed) {
        res.status(409).json({ error: 'MISSION_ALREADY_CLAIMED' });
        return;
      }
      if (m.progress < m.target) {
        res.status(400).json({ error: 'MISSION_NOT_COMPLETE' });
        return;
      }
      tok.missionProgress.claimedMissionIds.push(m.id);
      tokensAdded = m.rewardTokens;
      ticketsAdded = m.rewardTickets;
    }

    tok.balance += tokensAdded;
    tok.lifetimeEarned += tokensAdded;
    tok.freeTickets += ticketsAdded;
    inv.evoMaterials += evoAdded;
    tok.updatedAt = now;
    inv.updatedAt = now;
    st.updatedAt = now;

    store.exchangeTx.unshift({
      id: `extx_${crypto.randomBytes(6).toString('hex')}`,
      idempotencyKey: `lr_daily_${playerId}_${kind}_${missionId || todayKey()}_${currentWeekKey()}`,
      playerId,
      kind: kind === 'mission' ? 'mission_reward' : 'daily_free',
      tokensDelta: tokensAdded,
      balanceAfter: tok.balance,
      evoMatDelta: evoAdded,
      ticketsDelta: ticketsAdded,
      description: {
        ar: kind === 'login' ? 'هدية الدخول اليومية (Luck Royale)' : kind === 'weekly' ? 'المكافأة الأسبوعية (Luck Royale)' : 'مكافأة مهمة الحظ',
        en: kind === 'login' ? 'Daily Luck Royale Login Gift' : kind === 'weekly' ? 'Weekly Luck Royale Crate' : 'Bonus Spin Mission Reward',
      },
      createdAt: now,
    });

    persistStore(store, ['inventory', 'tokens', 'playerStates', 'exchangeTx']);
    res.json({
      ok: true,
      tokensAdded,
      ticketsAdded,
      evoAdded,
      profile: buildPlayerProfileSummary(store, playerId),
      missions: getDailyMissions(tok),
    });
  });

  // =========================================================================
  // GOD ADMIN — LUCK ROYALE MANAGER (PROTECTED BY ADMIN SESSION + AUDIT LOG)
  // =========================================================================
  const auditAdmin = (req: Request, action: string, target: string, beforeVal: string, afterVal: string, reason: string) => {
    const staff = helpers.getAdminStaff(req);
    const db = getAdminDb();
    appendAuditLog(db, {
      actorUsername: staff?.username || 'ADMIN',
      actorRole: staff?.role || 'ADMIN',
      action,
      targetAccount: target,
      beforeValue: beforeVal,
      afterValue: afterVal,
      reason: reason || 'Luck Royale Manager update',
      result: 'SUCCESS',
      ipMasked: maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);
  };

  app.get('/api/admin/lucky-royale/overview', helpers.requireAdmin('shop.read'), (_req: Request, res: Response) => {
    const store = loadStore();
    const wheels = store.wheels
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((w) => ({
        ...w,
        rewards: getWheelRewardsWithOdds(store, w.id),
      }));
    const totalGemsSpent = store.spins.reduce((s, x) => s + x.costGems, 0);
    const mythicDrops = store.history.filter((h) => h.rarity === 'mythic' || h.rarity === 'ultra_mythic' || h.rarity === 'evo').length;
    res.json({
      stats: {
        totalWheels: store.wheels.length,
        publishedWheels: store.wheels.filter((w) => w.published).length,
        totalRewards: store.rewards.length,
        totalSpins: store.spins.reduce((s, x) => s + x.totalSpins, 0),
        totalSpinOrders: store.spins.length,
        totalGemsSpent,
        mythicDrops,
        activeEvents: store.events.filter((e) => e.active).length,
        totalTokensInCirculation: store.tokens.reduce((s, t) => s + t.balance, 0),
      },
      wheels,
      events: store.events,
      exchangeCatalog: store.exchangeCatalog,
      evoItems: store.evoItems,
      recentSpins: store.spins.slice(0, 60),
      recentHistory: store.history.slice(0, 80),
      recentExchangeTx: store.exchangeTx.slice(0, 60),
    });
  });

  // Create Wheel
  app.post('/api/admin/lucky-royale/wheels', helpers.requireAdmin('shop.write'), (req: Request, res: Response) => {
    const store = loadStore();
    const titleAr = cleanStr(req.body?.titleAr, '', 60);
    const titleEn = cleanStr(req.body?.titleEn, '', 60);
    if (!titleAr && !titleEn) {
      res.status(400).json({ error: 'TITLE_REQUIRED' });
      return;
    }
    const id = `wheel_${crypto.randomBytes(4).toString('hex')}`;
    const wheel: LuckWheelRecord = {
      id,
      category: (cleanStr(req.body?.category, 'legendary_wheel', 40) as LuckCategoryId),
      slug: id,
      title: { ar: titleAr || titleEn, en: titleEn || titleAr },
      subtitle: {
        ar: cleanStr(req.body?.subtitleAr, 'عجلة حظ مخصصة', 80),
        en: cleanStr(req.body?.subtitleEn, 'Custom Luck Royale Wheel', 80),
      },
      description: {
        ar: cleanStr(req.body?.descAr, 'عجلة جوائز حصرية من إدارة YOSBROS.', 200),
        en: cleanStr(req.body?.descEn, 'Exclusive prize wheel managed by YOS God Admin.', 200),
      },
      accentColor: cleanStr(req.body?.accentColor, '#22c55e', 20),
      secondaryColor: cleanStr(req.body?.secondaryColor, '#facc15', 20),
      themeStyle: 'green_lightning',
      featuredSkinIds: Array.isArray(req.body?.featuredSkinIds) ? req.body.featuredSkinIds.slice(0, 3) : ['skin_chronovex'],
      singleSpinPriceGems: Math.max(1, Math.trunc(Number(req.body?.singleSpinPriceGems) || 79)),
      tenPlusOnePriceGems: Math.max(1, Math.trunc(Number(req.body?.tenPlusOnePriceGems) || 179)),
      ticketPriceGems: Math.max(1, Math.trunc(Number(req.body?.ticketPriceGems) || 75)),
      discountPercent: Math.min(70, Math.max(0, Math.trunc(Number(req.body?.discountPercent) || 0))),
      pityGuaranteedAt: Math.max(0, Math.trunc(Number(req.body?.pityGuaranteedAt) || 50)),
      pityTargetRarity: 'legendary',
      bonusPerTenSpins: Math.min(5, Math.max(0, Math.trunc(Number(req.body?.bonusPerTenSpins ?? 1)))),
      allowFreeSpin: req.body?.allowFreeSpin !== false,
      published: Boolean(req.body?.published),
      sortOrder: store.wheels.length + 1,
      updatedAt: new Date().toISOString(),
    };
    store.wheels.push(wheel);
    persistStore(store, ['wheels']);
    auditAdmin(req, 'LR_WHEEL_CREATE', id, '-', wheel.title.en, 'Created new wheel');
    res.json({ ok: true, wheel });
  });

  // Update Wheel (prices, publish/unpublish, discount, pity, 10+1 bonus)
  app.put('/api/admin/lucky-royale/wheels/:id', helpers.requireAdmin('shop.write'), (req: Request, res: Response) => {
    const store = loadStore();
    const w = store.wheels.find((x) => x.id === req.params.id);
    if (!w) {
      res.status(404).json({ error: 'WHEEL_NOT_FOUND' });
      return;
    }
    const before = `${w.singleSpinPriceGems}/${w.tenPlusOnePriceGems} pub=${w.published}`;
    if (typeof req.body?.titleAr === 'string') w.title.ar = cleanStr(req.body.titleAr, w.title.ar, 60);
    if (typeof req.body?.titleEn === 'string') w.title.en = cleanStr(req.body.titleEn, w.title.en, 60);
    if (typeof req.body?.singleSpinPriceGems === 'number') w.singleSpinPriceGems = Math.max(1, Math.trunc(req.body.singleSpinPriceGems));
    if (typeof req.body?.tenPlusOnePriceGems === 'number') w.tenPlusOnePriceGems = Math.max(1, Math.trunc(req.body.tenPlusOnePriceGems));
    if (typeof req.body?.ticketPriceGems === 'number') w.ticketPriceGems = Math.max(1, Math.trunc(req.body.ticketPriceGems));
    if (typeof req.body?.discountPercent === 'number') w.discountPercent = Math.min(70, Math.max(0, Math.trunc(req.body.discountPercent)));
    if (typeof req.body?.pityGuaranteedAt === 'number') w.pityGuaranteedAt = Math.max(0, Math.trunc(req.body.pityGuaranteedAt));
    if (typeof req.body?.bonusPerTenSpins === 'number') w.bonusPerTenSpins = Math.min(5, Math.max(0, Math.trunc(req.body.bonusPerTenSpins)));
    if (typeof req.body?.allowFreeSpin === 'boolean') w.allowFreeSpin = req.body.allowFreeSpin;
    if (typeof req.body?.published === 'boolean') w.published = req.body.published;
    if (typeof req.body?.accentColor === 'string') w.accentColor = cleanStr(req.body.accentColor, w.accentColor, 20);
    w.updatedAt = new Date().toISOString();
    persistStore(store, ['wheels']);
    auditAdmin(req, 'LR_WHEEL_UPDATE', w.id, before, `${w.singleSpinPriceGems}/${w.tenPlusOnePriceGems} pub=${w.published}`, cleanStr(req.body?.reason, 'Updated wheel', 120));
    res.json({ ok: true, wheel: w });
  });

  // Add Reward to Wheel
  app.post('/api/admin/lucky-royale/rewards', helpers.requireAdmin('shop.write'), (req: Request, res: Response) => {
    const store = loadStore();
    const wheelId = cleanStr(req.body?.wheelId, '', 80);
    const wheel = store.wheels.find((w) => w.id === wheelId);
    if (!wheel) {
      res.status(404).json({ error: 'WHEEL_NOT_FOUND' });
      return;
    }
    const rarity = (RARITY_ORDER[req.body?.rarity as LuckRarity] ? req.body.rarity : 'rare') as LuckRarity;
    const rewardId = `rw_${crypto.randomBytes(4).toString('hex')}`;
    const reward: LuckRewardRecord = {
      id: rewardId,
      wheelId,
      cosmeticId: cleanStr(req.body?.cosmeticId, '', 80) || undefined,
      rewardType: (cleanStr(req.body?.rewardType, 'cosmetic', 30) as LuckRewardRecord['rewardType']),
      slot: (cleanStr(req.body?.slot, 'skin', 30) as LuckRewardRecord['slot']),
      name: {
        ar: cleanStr(req.body?.nameAr, cleanStr(req.body?.nameEn, 'جائزة جديدة', 60), 60),
        en: cleanStr(req.body?.nameEn, cleanStr(req.body?.nameAr, 'New Reward', 60), 60),
      },
      description: {
        ar: cleanStr(req.body?.descAr, 'جائزة من عجلة YOS LUCK ROYALE.', 160),
        en: cleanStr(req.body?.descEn, 'YOS Luck Royale prize.', 160),
      },
      rarity,
      amount: Math.max(1, Math.trunc(Number(req.body?.amount) || 1)),
      duplicateTokens: Math.max(1, Math.trunc(Number(req.body?.duplicateTokens) || DUPLICATE_TOKEN_VALUE_BY_RARITY[rarity])),
      imageUrl: safeImageUrl(req.body?.imageUrl) || undefined,
      previewSkinId: cleanStr(req.body?.previewSkinId, '', 80) || undefined,
      accentColor: cleanStr(req.body?.accentColor, '#22c55e', 20),
      isGrandPrize: Boolean(req.body?.isGrandPrize),
      enabled: true,
    };
    const weight = Math.max(1, Math.min(1000, Number(req.body?.weight) || 10));
    store.rewards.push(reward);
    store.probabilities.push({ wheelId, rewardId, weight, updatedAt: new Date().toISOString() });
    persistStore(store, ['rewards', 'probabilities']);
    auditAdmin(req, 'LR_REWARD_ADD', rewardId, '-', `${reward.name.en} (w=${weight})`, 'Added wheel reward');
    res.json({ ok: true, reward, weight });
  });

  // Update Reward & Probability Weight
  app.put('/api/admin/lucky-royale/rewards/:id', helpers.requireAdmin('shop.write'), (req: Request, res: Response) => {
    const store = loadStore();
    const r = store.rewards.find((x) => x.id === req.params.id);
    if (!r) {
      res.status(404).json({ error: 'REWARD_NOT_FOUND' });
      return;
    }
    if (typeof req.body?.nameAr === 'string') r.name.ar = cleanStr(req.body.nameAr, r.name.ar, 60);
    if (typeof req.body?.nameEn === 'string') r.name.en = cleanStr(req.body.nameEn, r.name.en, 60);
    if (RARITY_ORDER[req.body?.rarity as LuckRarity]) r.rarity = req.body.rarity as LuckRarity;
    if (typeof req.body?.duplicateTokens === 'number') r.duplicateTokens = Math.max(0, Math.trunc(req.body.duplicateTokens));
    if (typeof req.body?.amount === 'number') r.amount = Math.max(1, Math.trunc(req.body.amount));
    if (typeof req.body?.isGrandPrize === 'boolean') r.isGrandPrize = req.body.isGrandPrize;
    if (typeof req.body?.enabled === 'boolean') r.enabled = req.body.enabled;
    if (typeof req.body?.imageUrl === 'string') r.imageUrl = safeImageUrl(req.body.imageUrl) || undefined;
    if (typeof req.body?.previewSkinId === 'string') r.previewSkinId = cleanStr(req.body.previewSkinId, '', 80) || undefined;
    if (typeof req.body?.weight === 'number') {
      const p = store.probabilities.find((x) => x.wheelId === r.wheelId && x.rewardId === r.id);
      const nw = Math.max(1, Math.min(1000, Number(req.body.weight)));
      if (p) {
        p.weight = nw;
        p.updatedAt = new Date().toISOString();
      } else {
        store.probabilities.push({ wheelId: r.wheelId, rewardId: r.id, weight: nw, updatedAt: new Date().toISOString() });
      }
    }
    persistStore(store, ['rewards', 'probabilities']);
    auditAdmin(req, 'LR_REWARD_UPDATE', r.id, '-', `rarity=${r.rarity}`, 'Updated reward/odds');
    res.json({ ok: true, reward: r });
  });

  // Delete Reward
  app.delete('/api/admin/lucky-royale/rewards/:id', helpers.requireAdmin('shop.write'), (req: Request, res: Response) => {
    const store = loadStore();
    store.rewards = store.rewards.filter((x) => x.id !== req.params.id);
    store.probabilities = store.probabilities.filter((x) => x.rewardId !== req.params.id);
    persistStore(store, ['rewards', 'probabilities']);
    auditAdmin(req, 'LR_REWARD_DELETE', req.params.id, 'present', 'deleted', 'Removed reward');
    res.json({ ok: true });
  });

  // Create / Update Event
  app.post('/api/admin/lucky-royale/events', helpers.requireAdmin('shop.write'), (req: Request, res: Response) => {
    const store = loadStore();
    const id = cleanStr(req.body?.id, '', 60) || `evt_${crypto.randomBytes(4).toString('hex')}`;
    const existing = store.events.find((e) => e.id === id);
    const titleAr = cleanStr(req.body?.titleAr, existing?.title.ar || 'فعالية حظ جديدة', 70);
    const titleEn = cleanStr(req.body?.titleEn, existing?.title.en || 'New Luck Event', 70);
    const next: LuckEventRecord = {
      id,
      slug: existing?.slug || id,
      title: { ar: titleAr, en: titleEn },
      subtitle: {
        ar: cleanStr(req.body?.subtitleAr, existing?.subtitle.ar || 'فعالية محدودة الوقت', 90),
        en: cleanStr(req.body?.subtitleEn, existing?.subtitle.en || 'Limited-time event', 90),
      },
      description: {
        ar: cleanStr(req.body?.descAr, existing?.description.ar || 'مكافآت حصرية لفترة محدودة.', 200),
        en: cleanStr(req.body?.descEn, existing?.description.en || 'Exclusive limited-time prizes.', 200),
      },
      wheelId: cleanStr(req.body?.wheelId, existing?.wheelId || 'wheel_legendary', 80),
      bannerKey: (req.body?.bannerKey === 'evo_vault' || req.body?.bannerKey === 'time_collapse' ? req.body.bannerKey : existing?.bannerKey || 'neon_arena'),
      accentColor: cleanStr(req.body?.accentColor, existing?.accentColor || '#22c55e', 20),
      startDate: cleanStr(req.body?.startDate, existing?.startDate || new Date().toISOString(), 40),
      endDate: cleanStr(req.body?.endDate, existing?.endDate || new Date(Date.now() + 14 * 86400000).toISOString(), 40),
      discountPercent: Math.min(70, Math.max(0, Math.trunc(Number(req.body?.discountPercent ?? existing?.discountPercent ?? 0)))),
      conditions: existing?.conditions || { ar: 'الاحتمالات معلنة بوضوح.', en: 'Drop rates transparently disclosed.' },
      featuredRewardIds: existing?.featuredRewardIds || [],
      active: typeof req.body?.active === 'boolean' ? req.body.active : existing?.active ?? true,
    };
    if (existing) Object.assign(existing, next);
    else store.events.push(next);
    persistStore(store, ['events']);
    auditAdmin(req, 'LR_EVENT_SAVE', id, '-', `${next.title.en} active=${next.active}`, 'Saved Luck Royale event');
    res.json({ ok: true, event: next });
  });

  // Update Exchange Store Item
  app.put('/api/admin/lucky-royale/exchange/:id', helpers.requireAdmin('shop.write'), (req: Request, res: Response) => {
    const store = loadStore();
    const item = store.exchangeCatalog.find((x) => x.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'EXCHANGE_ITEM_NOT_FOUND' });
      return;
    }
    if (typeof req.body?.tokenPrice === 'number') item.tokenPrice = Math.max(1, Math.trunc(req.body.tokenPrice));
    if (typeof req.body?.enabled === 'boolean') item.enabled = req.body.enabled;
    persistStore(store, ['exchangeCatalog']);
    auditAdmin(req, 'LR_EXCHANGE_UPDATE', item.id, '-', `price=${item.tokenPrice}`, 'Updated exchange price');
    res.json({ ok: true, item });
  });

  // Admin: Adjust player YOS Tokens / Tickets / EVO Materials
  app.post('/api/admin/lucky-royale/player/adjust', helpers.requireAdmin('shop.write'), (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, '', 80);
    const tokensDelta = Math.trunc(Number(req.body?.tokensDelta) || 0);
    const ticketsDelta = Math.trunc(Number(req.body?.ticketsDelta) || 0);
    const evoDelta = Math.trunc(Number(req.body?.evoDelta) || 0);
    const reason = cleanStr(req.body?.reason, 'Admin Luck Royale Grant', 120);
    if (!playerId) {
      res.status(400).json({ error: 'PLAYER_ID_REQUIRED' });
      return;
    }
    const store = loadStore();
    const { inv, tok } = ensurePlayerRecords(store, playerId);
    tok.balance = Math.max(0, tok.balance + tokensDelta);
    if (tokensDelta > 0) tok.lifetimeEarned += tokensDelta;
    tok.freeTickets = Math.max(0, tok.freeTickets + ticketsDelta);
    inv.evoMaterials = Math.max(0, inv.evoMaterials + evoDelta);
    const now = new Date().toISOString();
    tok.updatedAt = now;
    inv.updatedAt = now;

    store.exchangeTx.unshift({
      id: `extx_${crypto.randomBytes(6).toString('hex')}`,
      idempotencyKey: `lr_adm_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      playerId,
      kind: 'admin_adjust',
      tokensDelta,
      balanceAfter: tok.balance,
      evoMatDelta: evoDelta,
      ticketsDelta,
      description: { ar: `تعديل إداري: ${reason}`, en: `Admin Adjust: ${reason}` },
      createdAt: now,
    });

    persistStore(store, ['inventory', 'tokens', 'exchangeTx']);
    auditAdmin(req, 'LR_PLAYER_ADJUST', playerId, '-', `tok=${tokensDelta}, tkt=${ticketsDelta}, evo=${evoDelta}`, reason);
    res.json({ ok: true, profile: buildPlayerProfileSummary(store, playerId) });
  });
}
