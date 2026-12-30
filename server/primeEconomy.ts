import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, NextFunction, Request, Response } from 'express';
import { appendAuditLog, getAdminDb, maskIp, saveAdminDb } from './adminDb.ts';
import type { StaffAccount } from './adminTypes.ts';

// ---------------------------------------------------------------------------
// PERSISTED TABLES (data/yos-economy/*.json)
// ---------------------------------------------------------------------------
const ECON_DIR = path.resolve(process.cwd(), 'data', 'yos-economy');

const FILES = {
  players: path.resolve(ECON_DIR, 'players.json'),
  wallets: path.resolve(ECON_DIR, 'yos_wallets.json'),
  transactions: path.resolve(ECON_DIR, 'yos_transactions.json'),
  packages: path.resolve(ECON_DIR, 'yos_gem_packages.json'),
  tiers: path.resolve(ECON_DIR, 'prime_tiers.json'),
  benefits: path.resolve(ECON_DIR, 'prime_benefits.json'),
  memberships: path.resolve(ECON_DIR, 'prime_memberships.json'),
  rewards: path.resolve(ECON_DIR, 'prime_rewards.json'),
  shopItems: path.resolve(ECON_DIR, 'shop_items.json'),
  purchases: path.resolve(ECON_DIR, 'purchases.json'),
  payments: path.resolve(ECON_DIR, 'subscription_payments.json'),
  gifts: path.resolve(ECON_DIR, 'gifts.json'),
} as const;

export type PrimeTierId = 'silver' | 'gold' | 'diamond' | 'god';
export type BillingCycle = 'monthly' | 'yearly';

export interface BilingualText {
  ar: string;
  en: string;
}

export interface EconPlayerRecord {
  playerId: string;
  displayName: string;
  email?: string;
  createdAt: string;
  lastSeenAt: string;
}

export interface YosWalletRecord {
  playerId: string;
  balance: number;
  infinite?: boolean;
  lifetimeEarned: number;
  lifetimeSpent: number;
  updatedAt: string;
}

export type TransactionKind =
  | 'credit'
  | 'debit'
  | 'purchase'
  | 'gift_sent'
  | 'gift_received'
  | 'daily_reward'
  | 'monthly_reward'
  | 'subscription'
  | 'admin_adjust'
  | 'sandbox_topup'
  | 'partner_reward'
  | 'partner_code'
  | 'partner_mission'
  | 'lucky_royale_spin'
  | 'lucky_royale_ticket'
  | 'lucky_royale_reward';

export interface YosTransactionRecord {
  id: string;
  txRef: string;
  playerId: string;
  kind: TransactionKind;
  amount: number; // positive credit, negative debit
  balanceBefore: number;
  balanceAfter: number;
  description: BilingualText;
  idempotencyKey?: string;
  actor: string;
  flaggedAnomaly: boolean;
  meta?: Record<string, string | number | boolean>;
  createdAt: string;
}

export interface YosGemPackage {
  id: string;
  code: string;
  name: BilingualText;
  gems: number;
  bonusGems: number;
  priceUsd: number;
  tag?: BilingualText;
  seasonal?: boolean;
  enabled: boolean;
  accent: string;
  sortOrder: number;
}

export interface PrimeBenefitDef {
  id: string;
  title: BilingualText;
  description: BilingualText;
  minTier: PrimeTierId;
  cosmeticOnly: true;
  enabled: boolean;
}

export interface PrimeTierDef {
  id: PrimeTierId;
  name: BilingualText;
  badgeTitle: BilingualText;
  tagline: BilingualText;
  monthlyGemsPrice: number;
  yearlyGemsPrice: number;
  displayUsdMonthly: number;
  displayUsdYearly: number;
  monthlyGemStipend: number;
  durationDaysMonthly: number;
  durationDaysYearly: number;
  primaryColor: string;
  accentColor: string;
  frameStyle: 'silver' | 'gold' | 'diamond' | 'god';
  exclusiveCosmetics: string[];
  enabled: boolean;
}

export interface PrimeMembershipRecord {
  playerId: string;
  tierId: PrimeTierId;
  billingCycle: BillingCycle;
  status: 'active' | 'expired' | 'cancelled';
  autoRenew: boolean;
  isTrial?: boolean;
  startedAt: string;
  expiresAt: string;
  lastMonthlyClaimAt?: string;
  updatedAt: string;
  note?: string;
}

export interface DailyRewardTrackState {
  playerId: string;
  streak: number;
  lastClaimDate?: string; // YYYY-MM-DD
  claimedDays: number[]; // 1..7 in current cycle
  updatedAt: string;
}

export interface DailyRewardDef {
  day: number;
  label: BilingualText;
  gems: number;
  xp: number;
  primeBonusGems: number;
  primeBonusXp: number;
  cosmeticId?: string;
  isMythicChest?: boolean;
}

export interface EconomyShopItem {
  id: string;
  cosmeticId: string;
  name: BilingualText;
  description: BilingualText;
  slot: 'skin' | 'emote' | 'glider' | 'pickaxe' | 'backbling' | 'wrap' | 'bundle';
  rarity: 'rare' | 'epic' | 'legendary' | 'mythic';
  priceGems: number;
  requiredPrimeTier?: PrimeTierId | null;
  bundleItems?: string[];
  seasonal?: boolean;
  dailyOffer?: boolean;
  enabled: boolean;
  accent: string;
}

export interface PurchaseRecord {
  id: string;
  idempotencyKey: string;
  playerId: string;
  recipientPlayerId?: string;
  shopItemId: string;
  cosmeticId: string;
  priceGems: number;
  createdAt: string;
}

export interface SubscriptionPaymentRecord {
  id: string;
  idempotencyKey: string;
  playerId: string;
  tierId: PrimeTierId;
  billingCycle: BillingCycle;
  amountGems: number;
  status: 'completed' | 'trial' | 'admin_grant' | 'cancelled' | 'renewed';
  note: string;
  actor: string;
  createdAt: string;
}

export type GiftWrapTheme = 'gold_royal' | 'neon_cyber' | 'ruby_legend' | 'galaxy_cosmic';
export type GiftKind = 'cosmetic' | 'gems' | 'prime_pass';

export interface YosGiftRecord {
  id: string;
  idempotencyKey: string;
  senderPlayerId: string;
  senderName: string;
  senderEmail?: string;
  recipientPlayerId: string;
  recipientName: string;
  recipientEmail?: string;
  giftType: GiftKind;
  shopItemId?: string;
  cosmeticId?: string;
  bundleItems?: string[];
  itemName: BilingualText;
  rarity?: string;
  gemsAmount?: number;
  primeTierId?: PrimeTierId;
  wrapTheme: GiftWrapTheme;
  message?: string;
  costGems: number;
  status: 'pending' | 'claimed';
  createdAt: string;
  claimedAt?: string;
}

interface EconomyStore {
  players: EconPlayerRecord[];
  wallets: YosWalletRecord[];
  transactions: YosTransactionRecord[];
  packages: YosGemPackage[];
  tiers: PrimeTierDef[];
  benefits: PrimeBenefitDef[];
  memberships: PrimeMembershipRecord[];
  dailyStates: DailyRewardTrackState[];
  dailyTrack: DailyRewardDef[];
  shopItems: EconomyShopItem[];
  purchases: PurchaseRecord[];
  payments: SubscriptionPaymentRecord[];
  gifts: YosGiftRecord[];
}

const TIER_RANK: Record<PrimeTierId, number> = {
  silver: 1,
  gold: 2,
  diamond: 3,
  god: 4,
};

const DEFAULT_PACKAGES: YosGemPackage[] = [
  {
    id: 'pkg_starter',
    code: 'STARTER',
    name: { ar: 'باقة البداية', en: 'STARTER PACK' },
    gems: 100,
    bonusGems: 0,
    priceUsd: 0.99,
    enabled: true,
    accent: '#60a5fa',
    sortOrder: 1,
  },
  {
    id: 'pkg_basic',
    code: 'BASIC',
    name: { ar: 'الباقة الأساسية', en: 'BASIC PACK' },
    gems: 500,
    bonusGems: 25,
    priceUsd: 4.49,
    tag: { ar: '+25 هدية', en: '+25 BONUS' },
    enabled: true,
    accent: '#38bdf8',
    sortOrder: 2,
  },
  {
    id: 'pkg_premium',
    code: 'PREMIUM',
    name: { ar: 'باقة بريميوم', en: 'PREMIUM PACK' },
    gems: 1000,
    bonusGems: 120,
    priceUsd: 8.49,
    tag: { ar: 'الأكثر طلباً', en: 'POPULAR' },
    seasonal: true,
    enabled: true,
    accent: '#818cf8',
    sortOrder: 3,
  },
  {
    id: 'pkg_epic',
    code: 'EPIC',
    name: { ar: 'الباقة الملحمية', en: 'EPIC PACK' },
    gems: 2500,
    bonusGems: 400,
    priceUsd: 19.99,
    tag: { ar: 'أفضل قيمة', en: 'BEST VALUE' },
    enabled: true,
    accent: '#a855f7',
    sortOrder: 4,
  },
  {
    id: 'pkg_legendary',
    code: 'LEGENDARY',
    name: { ar: 'الباقة الأسطورية', en: 'LEGENDARY PACK' },
    gems: 5000,
    bonusGems: 900,
    priceUsd: 36.99,
    tag: { ar: 'عرض موسمي', en: 'SEASONAL' },
    seasonal: true,
    enabled: true,
    accent: '#f59e0b',
    sortOrder: 5,
  },
  {
    id: 'pkg_ultimate',
    code: 'ULTIMATE',
    name: { ar: 'باقة ألتيميت الملكية', en: 'ULTIMATE PACK' },
    gems: 10000,
    bonusGems: 2200,
    priceUsd: 69.99,
    tag: { ar: 'مكافأة +2,200 💎', en: '+2,200 BONUS' },
    seasonal: true,
    enabled: true,
    accent: '#facc15',
    sortOrder: 6,
  },
];

const DEFAULT_BENEFITS: PrimeBenefitDef[] = [
  { id: 'ben_badge', title: { ar: 'شارة PRIME بجانب الاسم', en: 'PRIME Badge Beside Name' }, description: { ar: 'شارة ملكية تظهر في اللوبي والملف الشخصي.', en: 'Animated emblem visible in lobby and profile.' }, minTier: 'silver', cosmeticOnly: true, enabled: true },
  { id: 'ben_frame', title: { ar: 'إطار ملف شخصي حصري', en: 'Exclusive Profile Frame' }, description: { ar: 'إطار فضي/ذهبي/كريستالي/ملكي لبطاقة حسابك.', en: 'Silver, Gold, Diamond, or GOD glowing avatar border.' }, minTier: 'silver', cosmeticOnly: true, enabled: true },
  { id: 'ben_monthly_cos', title: { ar: 'مكافآت تجميلية شهرية', en: 'Monthly Cosmetic Rewards' }, description: { ar: 'عناصر موسمية حصرية لأعضاء PRIME.', en: 'Seasonal cosmetic drops reserved for members.' }, minTier: 'silver', cosmeticOnly: true, enabled: true },
  { id: 'ben_daily_extra', title: { ar: 'مكافآت تسجيل دخول إضافية', en: 'Extra Daily Login Bonuses' }, description: { ar: 'جواهر وXP إضافية يومياً على خط المكافآت.', en: 'Bonus gems and XP on every day of the 7-day track.' }, minTier: 'silver', cosmeticOnly: true, enabled: true },
  { id: 'ben_prime_store', title: { ar: 'عروض ومتجر PRIME الخاص', en: 'Exclusive PRIME Store Access' }, description: { ar: 'شراء سكنات وحزم PRIME الحصرية.', en: 'Unlock member-only bundles and daily offers.' }, minTier: 'silver', cosmeticOnly: true, enabled: true },
  { id: 'ben_member_page', title: { ar: 'صفحة عضوية خاصة', en: 'Dedicated PRIME Hub' }, description: { ar: 'إدارة الاشتراك والهدايا وسجل المدفوعات.', en: 'Manage tier, renewals, rewards, and payment history.' }, minTier: 'silver', cosmeticOnly: true, enabled: true },
  { id: 'ben_skin', title: { ar: 'سكن PRIME حصري', en: 'Exclusive PRIME Skin' }, description: { ar: 'سكنات فاخرة بالأسود والذهبي والكريستالي.', en: 'Luxury obsidian-gold and celestial outfits.' }, minTier: 'gold', cosmeticOnly: true, enabled: true },
  { id: 'ben_emote', title: { ar: 'رقصة خاصة وحركات احتفالية', en: 'Signature PRIME Emote' }, description: { ar: 'تحية التاج الملكي الاحتفالية.', en: 'Exclusive Crown Salute celebration emote.' }, minTier: 'gold', cosmeticOnly: true, enabled: true },
  { id: 'ben_back', title: { ar: 'حقيبة ظهر حصرية', en: 'Exclusive Back Bling' }, description: { ar: 'شعار التاج الملكي المضيء.', en: 'Radiant Royal Crest back accessory.' }, minTier: 'gold', cosmeticOnly: true, enabled: true },
  { id: 'ben_monthly_gems', title: { ar: 'هدايا YOS GEMS شهرية', en: 'Monthly YOS GEMS Stipend' }, description: { ar: 'جواهر مجانية كل شهر حسب مستواك.', en: 'Claimable monthly gem drops based on your tier.' }, minTier: 'gold', cosmeticOnly: true, enabled: true },
  { id: 'ben_quests', title: { ar: 'مهام PRIME خاصة', en: 'Special PRIME Quests' }, description: { ar: 'مكافآت XP وجواهر تجميلية إضافية.', en: 'Bonus cosmetic quest rewards (zero combat advantage).' }, minTier: 'gold', cosmeticOnly: true, enabled: true },
  { id: 'ben_glider', title: { ar: 'مظلة PRIME الفاخرة', en: 'Exclusive PRIME Glider' }, description: { ar: 'مظلة العرش الذهبي للهبوط.', en: 'Golden Sovereign glider trail.' }, minTier: 'diamond', cosmeticOnly: true, enabled: true },
  { id: 'ben_lobby_fx', title: { ar: 'تأثير دخول اللوبي', en: 'Lobby Entrance Aura' }, description: { ar: 'توهج ملكي خاص حول شخصيتك في اللوبي.', en: 'Glowing crown aura on your lobby pedestal.' }, minTier: 'diamond', cosmeticOnly: true, enabled: true },
  { id: 'ben_early_preview', title: { ar: 'معاينات مبكرة للعناصر الجديدة', en: 'Early Item Previews' }, description: { ar: 'معاينة 3D قبل نزول العناصر في المتجر العام.', en: 'Early 3D showcase access for upcoming cosmetics.' }, minTier: 'diamond', cosmeticOnly: true, enabled: true },
  { id: 'ben_god_title', title: { ar: 'لقب GOD PRIME وشارة متحركة', en: 'GOD PRIME Title & Animated Crest' }, description: { ar: 'أعلى لقب ملكي تجميلي في YOSBROS ROYALE.', en: 'Supreme animated royal title (cosmetic only).' }, minTier: 'god', cosmeticOnly: true, enabled: true },
];

const DEFAULT_TIERS: PrimeTierDef[] = [
  {
    id: 'silver',
    name: { ar: 'YOS PRIME SILVER', en: 'YOS PRIME SILVER' },
    badgeTitle: { ar: 'SILVER PRIME', en: 'SILVER PRIME' },
    tagline: { ar: 'انطلاقة فاخرة بشارة فضية وإطار حصري.', en: 'Sleek silver badge, frame & monthly cosmetic drops.' },
    monthlyGemsPrice: 250,
    yearlyGemsPrice: 2400,
    displayUsdMonthly: 2.99,
    displayUsdYearly: 24.99,
    monthlyGemStipend: 75,
    durationDaysMonthly: 30,
    durationDaysYearly: 365,
    primaryColor: '#cbd5e1',
    accentColor: '#94a3b8',
    frameStyle: 'silver',
    exclusiveCosmetics: ['skin_prime_silver', 'wrap_prime_royal'],
    enabled: true,
  },
  {
    id: 'gold',
    name: { ar: 'YOS PRIME GOLD', en: 'YOS PRIME GOLD' },
    badgeTitle: { ar: 'GOLD PRIME', en: 'GOLD PRIME' },
    tagline: { ar: 'التاج الذهبي وسكن حصري وهدايا جواهر شهرية.', en: 'Golden crown, exclusive skin, emote & monthly gems.' },
    monthlyGemsPrice: 550,
    yearlyGemsPrice: 5200,
    displayUsdMonthly: 5.99,
    displayUsdYearly: 52.99,
    monthlyGemStipend: 200,
    durationDaysMonthly: 30,
    durationDaysYearly: 365,
    primaryColor: '#facc15',
    accentColor: '#f59e0b',
    frameStyle: 'gold',
    exclusiveCosmetics: ['skin_prime_silver', 'skin_prime_gold', 'back_prime_crest', 'emote_prime_crown', 'wrap_prime_royal'],
    enabled: true,
  },
  {
    id: 'diamond',
    name: { ar: 'YOS PRIME DIAMOND', en: 'YOS PRIME DIAMOND' },
    badgeTitle: { ar: 'DIAMOND PRIME', en: 'DIAMOND PRIME' },
    tagline: { ar: 'فخامة كريستالية ومظلة حصرية وتأثير دخول ملكي.', en: 'Crystal aura, legendary glider, lobby FX & early peeks.' },
    monthlyGemsPrice: 1100,
    yearlyGemsPrice: 10500,
    displayUsdMonthly: 11.99,
    displayUsdYearly: 99.99,
    monthlyGemStipend: 450,
    durationDaysMonthly: 30,
    durationDaysYearly: 365,
    primaryColor: '#38bdf8',
    accentColor: '#a855f7',
    frameStyle: 'diamond',
    exclusiveCosmetics: ['skin_prime_silver', 'skin_prime_gold', 'skin_prime_diamond', 'back_prime_crest', 'emote_prime_crown', 'glider_prime_throne', 'wrap_prime_royal'],
    enabled: true,
  },
  {
    id: 'god',
    name: { ar: 'YOS PRIME GOD', en: 'YOS PRIME GOD' },
    badgeTitle: { ar: 'GOD PRIME', en: 'GOD PRIME' },
    tagline: { ar: 'القمة المطلقة — مجموعة تجميلية كاملة ولقب GOD PRIME.', en: 'Ultimate animated crest, full royal suite & GOD PRIME title.' },
    monthlyGemsPrice: 2000,
    yearlyGemsPrice: 19000,
    displayUsdMonthly: 19.99,
    displayUsdYearly: 169.99,
    monthlyGemStipend: 900,
    durationDaysMonthly: 30,
    durationDaysYearly: 365,
    primaryColor: '#fde047',
    accentColor: '#c084fc',
    frameStyle: 'god',
    exclusiveCosmetics: ['skin_prime_silver', 'skin_prime_gold', 'skin_prime_diamond', 'skin_prime_god', 'back_prime_crest', 'pick_prime_scepter', 'glider_prime_throne', 'emote_prime_crown', 'wrap_prime_royal'],
    enabled: true,
  },
];

const DEFAULT_DAILY_TRACK: DailyRewardDef[] = [
  { day: 1, label: { ar: 'اليوم 1', en: 'Day 1' }, gems: 15, xp: 150, primeBonusGems: 20, primeBonusXp: 150 },
  { day: 2, label: { ar: 'اليوم 2', en: 'Day 2' }, gems: 20, xp: 200, primeBonusGems: 25, primeBonusXp: 200 },
  { day: 3, label: { ar: 'اليوم 3', en: 'Day 3' }, gems: 30, xp: 250, primeBonusGems: 40, primeBonusXp: 250 },
  { day: 4, label: { ar: 'اليوم 4', en: 'Day 4' }, gems: 35, xp: 300, primeBonusGems: 45, primeBonusXp: 300 },
  { day: 5, label: { ar: 'اليوم 5', en: 'Day 5' }, gems: 45, xp: 400, primeBonusGems: 60, primeBonusXp: 350 },
  { day: 6, label: { ar: 'اليوم 6', en: 'Day 6' }, gems: 60, xp: 500, primeBonusGems: 80, primeBonusXp: 450 },
  { day: 7, label: { ar: 'اليوم 7 — صندوق ملكي!', en: 'Day 7 — Royal Chest!' }, gems: 150, xp: 1000, primeBonusGems: 200, primeBonusXp: 800, cosmeticId: 'wrap_prime_royal', isMythicChest: true },
];

const DEFAULT_SHOP_ITEMS: EconomyShopItem[] = [
  {
    id: 'gem_skin_prime_silver',
    cosmeticId: 'skin_prime_silver',
    name: { ar: 'حارس برايم الفضي', en: 'PRIME SILVER VANGUARD' },
    description: { ar: 'درع فضي مصقول بلمسات سوداء لامعة وإضاءة زرقاء.', en: 'Polished obsidian-silver vanguard suit with sapphire edge.' },
    slot: 'skin',
    rarity: 'epic',
    priceGems: 380,
    requiredPrimeTier: 'silver',
    dailyOffer: true,
    enabled: true,
    accent: '#cbd5e1',
  },
  {
    id: 'gem_skin_prime_gold',
    cosmeticId: 'skin_prime_gold',
    name: { ar: 'الإمبراطور الذهبي PRIME', en: 'PRIME SOVEREIGN GOLD' },
    description: { ar: 'درع أسود مطفي مطلي بالذهب الخالص مع هالة ملكية.', en: 'Matte-obsidian armor inlaid with 24K liquid gold plating.' },
    slot: 'skin',
    rarity: 'legendary',
    priceGems: 720,
    requiredPrimeTier: 'gold',
    enabled: true,
    accent: '#facc15',
  },
  {
    id: 'gem_skin_prime_diamond',
    cosmeticId: 'skin_prime_diamond',
    name: { ar: 'سيد الكريستال DIAMOND', en: 'DIAMOND CELESTIAL PRIME' },
    description: { ar: 'بدلة بلورية زرقاء-بنفسجية متوهجة بنجوم متحركة.', en: 'Crystalline violet-azure suit pulsing with starlight refraction.' },
    slot: 'skin',
    rarity: 'mythic',
    priceGems: 1150,
    requiredPrimeTier: 'diamond',
    seasonal: true,
    enabled: true,
    accent: '#38bdf8',
  },
  {
    id: 'gem_skin_prime_god',
    cosmeticId: 'skin_prime_god',
    name: { ar: 'GOD PRIME — الملك الأعلى', en: 'GOD PRIME — SUPREME CROWN' },
    description: { ar: 'أندر سكن ملكي أسود وذهبي بتاج مضيء وطاقة بنفسجية.', en: 'Rarest royal obsidian-gold champion with floating halo crown.' },
    slot: 'skin',
    rarity: 'mythic',
    priceGems: 1800,
    requiredPrimeTier: 'god',
    seasonal: true,
    enabled: true,
    accent: '#fde047',
  },
  {
    id: 'gem_back_prime_crest',
    cosmeticId: 'back_prime_crest',
    name: { ar: 'شعار التاج الملكي', en: 'ROYAL CROWN CREST' },
    description: { ar: 'حقيبة ظهر ثلاثية الأبعاد بتاج ذهبي متوهج.', en: 'Floating gilded crest back bling emitting golden sparks.' },
    slot: 'backbling',
    rarity: 'legendary',
    priceGems: 320,
    requiredPrimeTier: 'gold',
    enabled: true,
    accent: '#f59e0b',
  },
  {
    id: 'gem_pick_prime_scepter',
    cosmeticId: 'pick_prime_scepter',
    name: { ar: 'صولجان الإمبراطور', en: 'IMPERIAL SCEPTER' },
    description: { ar: 'فأس ملكي من الذهب والسبج الأسود بجوهرة بنفسجية.', en: 'Ceremonial gold-and-obsidian scepter crowned with an amethyst gem.' },
    slot: 'pickaxe',
    rarity: 'mythic',
    priceGems: 480,
    requiredPrimeTier: 'god',
    enabled: true,
    accent: '#c084fc',
  },
  {
    id: 'gem_glider_prime_throne',
    cosmeticId: 'glider_prime_throne',
    name: { ar: 'مظلة العرش الذهبي', en: 'GOLDEN SOVEREIGN GLIDER' },
    description: { ar: 'أجنحة ذهبية ملكية تنشر لمعان الجواهر عند الهبوط.', en: 'Gilded royal wings scattering shimmering gem dust on descent.' },
    slot: 'glider',
    rarity: 'mythic',
    priceGems: 540,
    requiredPrimeTier: 'diamond',
    enabled: true,
    accent: '#facc15',
  },
  {
    id: 'gem_emote_prime_crown',
    cosmeticId: 'emote_prime_crown',
    name: { ar: 'رقصة تحية التاج', en: 'CROWN SALUTE EMOTE' },
    description: { ar: 'حركة احتفالية ملكية حصرية لأعضاء PRIME.', en: 'Signature royal flourish reserved for YOS PRIME members.' },
    slot: 'emote',
    rarity: 'epic',
    priceGems: 220,
    requiredPrimeTier: 'gold',
    dailyOffer: true,
    enabled: true,
    accent: '#fbbf24',
  },
  {
    id: 'gem_wrap_prime_royal',
    cosmeticId: 'wrap_prime_royal',
    name: { ar: 'غلاف الملوك الأسود والذهبي', en: 'ROYAL OBSIDIAN WRAP' },
    description: { ar: 'غلاف سلاح متاح لجميع اللاعبين بالجواهر.', en: 'Sleek obsidian-and-gold weapon wrap available to all players.' },
    slot: 'wrap',
    rarity: 'legendary',
    priceGems: 260,
    requiredPrimeTier: null,
    dailyOffer: true,
    enabled: true,
    accent: '#f59e0b',
  },
  {
    id: 'gem_skin_crown_sovereign',
    cosmeticId: 'skin_crown_sovereign',
    name: { ar: 'الملك المتوّج', en: 'CROWN SOVEREIGN' },
    description: { ar: 'سكن أسطوري متاح للجميع عبر متجر YOS GEMS.', en: 'Mythic royal champion available in the YOS GEMS Shop.' },
    slot: 'skin',
    rarity: 'mythic',
    priceGems: 950,
    requiredPrimeTier: null,
    seasonal: true,
    enabled: true,
    accent: '#10b981',
  },
  {
    id: 'gem_skin_galaxy_emperor',
    cosmeticId: 'skin_galaxy_emperor',
    name: { ar: 'إمبراطور المجرة', en: 'GALAXY EMPEROR' },
    description: { ar: 'كائن كوني مهيب متاح عبر جواهر YOS.', en: 'Cosmic overlord unlockable directly with YOS GEMS.' },
    slot: 'skin',
    rarity: 'mythic',
    priceGems: 1050,
    requiredPrimeTier: null,
    seasonal: true,
    enabled: true,
    accent: '#a855f7',
  },
  {
    id: 'gem_bundle_prime_royal',
    cosmeticId: 'skin_prime_gold',
    bundleItems: ['skin_prime_gold', 'back_prime_crest', 'emote_prime_crown', 'wrap_prime_royal'],
    name: { ar: 'حزمة الملوك PRIME الكاملة', en: 'PRIME ROYAL BUNDLE' },
    description: { ar: '4 عناصر ملكية معاً بخصم خاص +25%!', en: '4 royal cosmetics bundled together with 25% savings!' },
    slot: 'bundle',
    rarity: 'mythic',
    priceGems: 1120,
    requiredPrimeTier: 'gold',
    seasonal: true,
    enabled: true,
    accent: '#fde047',
  },
];

function ensureDir(): void {
  if (!fs.existsSync(ECON_DIR)) {
    fs.mkdirSync(ECON_DIR, { recursive: true });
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

let cachedStore: EconomyStore | null = null;

function loadStore(): EconomyStore {
  if (cachedStore) return cachedStore;
  ensureDir();
  const store: EconomyStore = {
    players: readJson<EconPlayerRecord[]>(FILES.players, []),
    wallets: readJson<YosWalletRecord[]>(FILES.wallets, []),
    transactions: readJson<YosTransactionRecord[]>(FILES.transactions, []),
    packages: readJson<YosGemPackage[]>(FILES.packages, DEFAULT_PACKAGES),
    tiers: readJson<PrimeTierDef[]>(FILES.tiers, DEFAULT_TIERS),
    benefits: readJson<PrimeBenefitDef[]>(FILES.benefits, DEFAULT_BENEFITS),
    memberships: readJson<PrimeMembershipRecord[]>(FILES.memberships, []),
    dailyStates: readJson<DailyRewardTrackState[]>(FILES.rewards, []),
    dailyTrack: DEFAULT_DAILY_TRACK,
    shopItems: readJson<EconomyShopItem[]>(FILES.shopItems, DEFAULT_SHOP_ITEMS),
    purchases: readJson<PurchaseRecord[]>(FILES.purchases, []),
    payments: readJson<SubscriptionPaymentRecord[]>(FILES.payments, []),
    gifts: readJson<YosGiftRecord[]>(FILES.gifts, []),
  };
  if (store.packages.length === 0) store.packages = DEFAULT_PACKAGES;
  if (store.tiers.length === 0) store.tiers = DEFAULT_TIERS;
  if (store.benefits.length === 0) store.benefits = DEFAULT_BENEFITS;
  if (store.shopItems.length === 0) store.shopItems = DEFAULT_SHOP_ITEMS;
  for (const p of store.players) {
    ensureOwnerGemGrant(store, p);
  }
  persistStore(store);
  cachedStore = store;
  return store;
}

const OWNER_ACCOUNT_EMAIL = 'fjjrkeyrur@gmail.com';
const OWNER_GRANTS: Array<{ key: string; amount: number; ar: string; en: string }> = [
  {
    key: 'owner_grant_700k_',
    amount: 700_000,
    ar: `منحة المالك الرسمية: +700,000 YOS GEMS لـ ${OWNER_ACCOUNT_EMAIL}`,
    en: `Authorized Owner Grant: +700,000 YOS GEMS for ${OWNER_ACCOUNT_EMAIL}`,
  },
  {
    key: 'owner_grant_700k_r2_',
    amount: 700_000,
    ar: `منحة المالك الإضافية: +700,000 YOS GEMS لـ ${OWNER_ACCOUNT_EMAIL}`,
    en: `Additional Owner Grant: +700,000 YOS GEMS for ${OWNER_ACCOUNT_EMAIL}`,
  },
  {
    key: 'owner_grant_500m_',
    amount: 500_000_000,
    ar: `منحة المالك الكبرى: +500,000,000 جوهرة YOS لـ ${OWNER_ACCOUNT_EMAIL}`,
    en: `Authorized Owner Mega Grant: +500,000,000 YOS GEMS for ${OWNER_ACCOUNT_EMAIL}`,
  },
  {
    key: 'owner_grant_7_5t_',
    amount: 7_500_000_000_000,
    ar: `منحة المالك الفائقة: +7,500,000,000,000 جوهرة YOS لـ ${OWNER_ACCOUNT_EMAIL}`,
    en: `Authorized Owner Grant: +7,500,000,000,000 YOS GEMS for ${OWNER_ACCOUNT_EMAIL}`,
  },
];

const OWNER_COSMETIC_GRANTS: Array<{ key: string; cosmeticId: string }> = [
  { key: 'owner_skin_crimson_fang_', cosmeticId: 'skin_crimson_fang' },
  { key: 'owner_skin_itachi_', cosmeticId: 'skin_itachi' },
  { key: 'owner_back_crow_spirit_', cosmeticId: 'back_crow_spirit' },
  { key: 'owner_pick_totsuka_blade_', cosmeticId: 'pick_totsuka_blade' },
  { key: 'owner_glider_crow_storm_', cosmeticId: 'glider_crow_storm' },
  { key: 'owner_emote_mangekyo_', cosmeticId: 'emote_mangekyo_awakening' },
  { key: 'owner_emote_susanoo_', cosmeticId: 'emote_susanoo_awakening' },
  { key: 'owner_wrap_akatsuki_', cosmeticId: 'wrap_akatsuki_flame' },
  { key: 'owner_skin_naruto_', cosmeticId: 'skin_naruto' },
  { key: 'owner_back_sage_scroll_', cosmeticId: 'back_sage_scroll' },
  { key: 'owner_pick_truth_staff_', cosmeticId: 'pick_truth_staff' },
  { key: 'owner_glider_kurama_wings_', cosmeticId: 'glider_kurama_wings' },
  { key: 'owner_emote_sage_awakening_', cosmeticId: 'emote_sage_awakening' },
  { key: 'owner_emote_kurama_link_', cosmeticId: 'emote_kurama_link' },
  { key: 'owner_emote_baryon_', cosmeticId: 'emote_baryon_awakening' },
  { key: 'owner_wrap_kurama_flare_', cosmeticId: 'wrap_kurama_flare' },
  { key: 'owner_skin_cosmic_bunny_zero_', cosmeticId: 'skin_cosmic_bunny_zero' },
  { key: 'owner_skin_crimson_eclipse_', cosmeticId: 'skin_crimson_eclipse' },
];

const INFINITE_GEM_EMAILS = new Set<string>(['zxcvxc1208@gmail.com']);
const INFINITE_GEM_BALANCE = 999_999_999_999;

function isInfiniteGemEmail(email?: string): boolean {
  return Boolean(email && INFINITE_GEM_EMAILS.has(email.trim().toLowerCase()));
}

function isInfiniteGemPlayer(store: EconomyStore, playerId: string, email?: string): boolean {
  if (isInfiniteGemEmail(email)) return true;
  const p = store.players.find((x) => x.playerId === playerId);
  return isInfiniteGemEmail(p?.email);
}

function ensureOwnerGemGrant(store: EconomyStore, player: EconPlayerRecord): boolean {
  const emailLower = (player.email || '').trim().toLowerCase();
  if (!emailLower) return false;

  let appliedAny = false;
  if (isInfiniteGemEmail(emailLower)) {
    const { wallet } = ensurePlayerAndWallet(store, player.playerId, player.displayName, player.email);
    const now = new Date().toISOString();
    const idemKey = `infinite_gems_enabled_${player.playerId}`;
    const alreadyLogged = store.transactions.some(
      (t) => t.idempotencyKey === idemKey && t.playerId === player.playerId,
    );
    if (!wallet.infinite || wallet.balance !== INFINITE_GEM_BALANCE || !alreadyLogged) {
      const before = wallet.balance;
      wallet.infinite = true;
      wallet.balance = INFINITE_GEM_BALANCE;
      wallet.updatedAt = now;
      if (!alreadyLogged) {
        store.transactions.unshift({
          id: `tx_${crypto.randomBytes(6).toString('hex')}`,
          txRef: makeTxRef(),
          playerId: player.playerId,
          kind: 'admin_adjust',
          amount: 0,
          balanceBefore: before,
          balanceAfter: INFINITE_GEM_BALANCE,
          description: {
            ar: `تفعيل الجواهر اللانهائية (∞) لـ ${emailLower}`,
            en: `Infinite YOS GEMS (∞) enabled for ${emailLower}`,
          },
          idempotencyKey: idemKey,
          actor: 'ADMIN_GRANT',
          flaggedAnomaly: false,
          meta: { email: emailLower, infiniteGems: true },
          createdAt: now,
        });
      }
      appliedAny = true;
    }
  }

  if (emailLower !== OWNER_ACCOUNT_EMAIL) {
    return appliedAny;
  }
  for (const grant of OWNER_GRANTS) {
    const idemKey = `${grant.key}${player.playerId}`;
    if (store.transactions.some((t) => t.idempotencyKey === idemKey && t.playerId === player.playerId)) {
      continue;
    }
    const { wallet } = ensurePlayerAndWallet(store, player.playerId, player.displayName, player.email);
    const now = new Date().toISOString();
    const before = wallet.balance;
    const after = before + grant.amount;
    wallet.balance = after;
    wallet.lifetimeEarned += grant.amount;
    wallet.updatedAt = now;
    store.transactions.unshift({
      id: `tx_${crypto.randomBytes(6).toString('hex')}`,
      txRef: makeTxRef(),
      playerId: player.playerId,
      kind: 'admin_adjust',
      amount: grant.amount,
      balanceBefore: before,
      balanceAfter: after,
      description: { ar: grant.ar, en: grant.en },
      idempotencyKey: idemKey,
      actor: 'OWNER_GRANT',
      flaggedAnomaly: false,
      meta: { email: OWNER_ACCOUNT_EMAIL, ownerGrant: true },
      createdAt: now,
    });
    appliedAny = true;
  }
  for (const skinGrant of OWNER_COSMETIC_GRANTS) {
    const idemKey = `${skinGrant.key}${player.playerId}`;
    const alreadyOwned = store.purchases.some(
      (p) =>
        p.idempotencyKey === idemKey ||
        ((p.recipientPlayerId || p.playerId) === player.playerId && p.cosmeticId === skinGrant.cosmeticId),
    );
    if (alreadyOwned) continue;
    store.purchases.unshift({
      id: `pur_owner_${crypto.randomBytes(5).toString('hex')}`,
      idempotencyKey: idemKey,
      playerId: player.playerId,
      shopItemId: 'owner_skin_grant',
      cosmeticId: skinGrant.cosmeticId,
      priceGems: 0,
      createdAt: new Date().toISOString(),
    });
    appliedAny = true;
  }
  return appliedAny;
}

function persistStore(store: EconomyStore, touched?: Array<keyof typeof FILES>): void {
  const keys = touched ?? (Object.keys(FILES) as Array<keyof typeof FILES>);
  for (const k of keys) {
    if (k === 'players') writeJsonAtomic(FILES.players, store.players);
    else if (k === 'wallets') writeJsonAtomic(FILES.wallets, store.wallets);
    else if (k === 'transactions') writeJsonAtomic(FILES.transactions, store.transactions);
    else if (k === 'packages') writeJsonAtomic(FILES.packages, store.packages);
    else if (k === 'tiers') writeJsonAtomic(FILES.tiers, store.tiers);
    else if (k === 'benefits') writeJsonAtomic(FILES.benefits, store.benefits);
    else if (k === 'memberships') writeJsonAtomic(FILES.memberships, store.memberships);
    else if (k === 'rewards') writeJsonAtomic(FILES.rewards, store.dailyStates);
    else if (k === 'shopItems') writeJsonAtomic(FILES.shopItems, store.shopItems);
    else if (k === 'purchases') writeJsonAtomic(FILES.purchases, store.purchases);
    else if (k === 'payments') writeJsonAtomic(FILES.payments, store.payments);
    else if (k === 'gifts') writeJsonAtomic(FILES.gifts, store.gifts);
  }
}

function cleanStr(v: unknown, fallback = '', max = 120): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : fallback;
}

function makeTxRef(): string {
  return `YOS-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function isLocalSandboxEnv(req: Request): boolean {
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().toLowerCase();
  return (
    process.env.NODE_ENV !== 'production' ||
    host.includes('localhost') ||
    host.includes('127.0.0.1') ||
    host.includes('ais-dev')
  );
}

function ensurePlayerAndWallet(
  store: EconomyStore,
  playerId: string,
  displayName?: string,
  email?: string,
): { player: EconPlayerRecord; wallet: YosWalletRecord; changed: boolean } {
  const now = new Date().toISOString();
  let changed = false;
  let player = store.players.find((p) => p.playerId === playerId);
  if (!player) {
    player = {
      playerId,
      displayName: cleanStr(displayName, playerId, 48) || playerId,
      email: email ? cleanStr(email, '', 120) : undefined,
      createdAt: now,
      lastSeenAt: now,
    };
    store.players.push(player);
    changed = true;
  } else {
    player.lastSeenAt = now;
    if (displayName && displayName.trim() && player.displayName !== displayName.trim()) {
      player.displayName = displayName.trim().slice(0, 48);
      changed = true;
    }
    if (email && !player.email) {
      player.email = cleanStr(email, '', 120);
      changed = true;
    }
  }
  let wallet = store.wallets.find((w) => w.playerId === playerId);
  if (!wallet) {
    wallet = {
      playerId,
      balance: 0,
      lifetimeEarned: 0,
      lifetimeSpent: 0,
      updatedAt: now,
    };
    store.wallets.push(wallet);
    changed = true;
  }
  return { player, wallet, changed };
}

function syncMembershipExpiry(store: EconomyStore, playerId: string): PrimeMembershipRecord | null {
  const m = store.memberships.find((x) => x.playerId === playerId);
  if (!m) return null;
  if (m.status === 'active' && Date.now() > new Date(m.expiresAt).getTime()) {
    m.status = 'expired';
    m.updatedAt = new Date().toISOString();
    persistStore(store, ['memberships']);
  }
  return m;
}

function recordTx(
  store: EconomyStore,
  params: {
    playerId: string;
    kind: TransactionKind;
    amount: number; // positive credit, negative debit
    description: BilingualText;
    idempotencyKey?: string;
    actor: string;
    meta?: Record<string, string | number | boolean>;
  },
): { tx: YosTransactionRecord; wallet: YosWalletRecord; duplicated: boolean } {
  if (params.idempotencyKey) {
    const existing = store.transactions.find(
      (t) => t.idempotencyKey === params.idempotencyKey && t.playerId === params.playerId,
    );
    if (existing) {
      const { wallet } = ensurePlayerAndWallet(store, params.playerId);
      return { tx: existing, wallet, duplicated: true };
    }
  }

  const { wallet } = ensurePlayerAndWallet(store, params.playerId);
  const infinite = isInfiniteGemPlayer(store, params.playerId);
  const delta = Math.trunc(params.amount);
  const before = infinite ? INFINITE_GEM_BALANCE : wallet.balance;
  const after = infinite ? INFINITE_GEM_BALANCE : before + delta;
  if (!infinite && after < 0) {
    throw new Error('INSUFFICIENT_YOS_GEMS');
  }
  const now = new Date().toISOString();
  wallet.balance = after;
  if (infinite) wallet.infinite = true;
  if (delta > 0) wallet.lifetimeEarned += delta;
  if (delta < 0) wallet.lifetimeSpent += Math.abs(delta);
  wallet.updatedAt = now;

  // Anomaly check: unusually large single adjustment or >10 tx in 15s
  const recentCount = store.transactions.filter(
    (t) => t.playerId === params.playerId && Date.now() - new Date(t.createdAt).getTime() < 15_000,
  ).length;
  const flaggedAnomaly = !infinite && (Math.abs(delta) >= 25_000 || recentCount >= 10);

  const tx: YosTransactionRecord = {
    id: `tx_${crypto.randomBytes(6).toString('hex')}`,
    txRef: makeTxRef(),
    playerId: params.playerId,
    kind: params.kind,
    amount: delta,
    balanceBefore: before,
    balanceAfter: after,
    description: params.description,
    idempotencyKey: params.idempotencyKey,
    actor: params.actor,
    flaggedAnomaly,
    meta: infinite ? { ...(params.meta || {}), infiniteGems: true } : params.meta,
    createdAt: now,
  };
  store.transactions.unshift(tx);
  if (store.transactions.length > 5000) store.transactions.length = 5000;
  return { tx, wallet, duplicated: false };
}

function buildPlayerSnapshot(store: EconomyStore, playerId: string, displayName?: string, email?: string) {
  const { player, wallet, changed } = ensurePlayerAndWallet(store, playerId, displayName, email);
  const grantedOwner = ensureOwnerGemGrant(store, player);
  if (changed || grantedOwner) {
    persistStore(
      store,
      grantedOwner ? ['players', 'wallets', 'transactions', 'purchases'] : ['players', 'wallets'],
    );
  }
  const effectiveEmail = (email || player.email || '').trim().toLowerCase() || undefined;
  if (effectiveEmail) {
    for (const hook of playerEmailSyncHooks) {
      try {
        hook(player.playerId, effectiveEmail, player.displayName);
      } catch {
        // Non-fatal sync hook
      }
    }
  }

  const membership = syncMembershipExpiry(store, playerId);
  const activeMembership = membership && membership.status === 'active' ? membership : null;
  const msRemaining = activeMembership ? Math.max(0, new Date(activeMembership.expiresAt).getTime() - Date.now()) : 0;
  const daysRemaining = activeMembership ? Math.ceil(msRemaining / (24 * 60 * 60 * 1000)) : 0;
  const expiringSoon = Boolean(activeMembership && daysRemaining <= 3 && !activeMembership.autoRenew);

  const canClaimMonthly = Boolean(
    activeMembership &&
      (!activeMembership.lastMonthlyClaimAt ||
        Date.now() - new Date(activeMembership.lastMonthlyClaimAt).getTime() >= 28 * 24 * 60 * 60 * 1000),
  );

  let dailyState = store.dailyStates.find((d) => d.playerId === playerId);
  if (!dailyState) {
    dailyState = { playerId, streak: 0, claimedDays: [], updatedAt: new Date().toISOString() };
  }
  const canClaimDaily = dailyState.lastClaimDate !== todayKey();

  const unlockedCosmetics = new Set<string>();
  for (const p of store.purchases) {
    if ((p.recipientPlayerId || p.playerId) === playerId) {
      unlockedCosmetics.add(p.cosmeticId);
      const item = store.shopItems.find((s) => s.id === p.shopItemId);
      if (item?.bundleItems) {
        for (const b of item.bundleItems) unlockedCosmetics.add(b);
      }
    }
  }
  if (activeMembership) {
    const tierDef = store.tiers.find((t) => t.id === activeMembership.tierId);
    if (tierDef) {
      for (const cid of tierDef.exclusiveCosmetics) unlockedCosmetics.add(cid);
    }
  }

  const pendingGiftsCount = store.gifts.filter(
    (g) =>
      g.status === 'pending' &&
      (g.recipientPlayerId === playerId ||
        (effectiveEmail && g.recipientEmail?.toLowerCase() === effectiveEmail)),
  ).length;

  const infiniteWallet = isInfiniteGemPlayer(store, playerId, email);
  return {
    player,
    wallet: infiniteWallet ? { ...wallet, balance: INFINITE_GEM_BALANCE, infinite: true } : wallet,
    membership,
    activeTier: activeMembership ? store.tiers.find((t) => t.id === activeMembership.tierId) ?? null : null,
    daysRemaining,
    expiringSoon,
    canClaimMonthly,
    dailyState,
    canClaimDaily,
    unlockedCosmetics: Array.from(unlockedCosmetics),
    pendingGiftsCount,
    transactions: store.transactions.filter((t) => t.playerId === playerId).slice(0, 60),
    purchases: store.purchases.filter((p) => p.playerId === playerId || p.recipientPlayerId === playerId).slice(0, 50),
    payments: store.payments.filter((p) => p.playerId === playerId).slice(0, 30),
  };
}

export function registerPrimeAndGemsRoutes(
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

  // ---------------- PUBLIC CATALOG ----------------
  app.get('/api/economy/catalog', (req: Request, res: Response) => {
    const store = loadStore();
    res.json({
      packages: store.packages.filter((p) => p.enabled).sort((a, b) => a.sortOrder - b.sortOrder),
      tiers: store.tiers.filter((t) => t.enabled),
      benefits: store.benefits.filter((b) => b.enabled),
      shopItems: store.shopItems.filter((s) => s.enabled),
      dailyTrack: store.dailyTrack,
      localSandboxEnabled: isLocalSandboxEnv(req),
    });
  });

  // ---------------- PLAYER WALLET & MEMBERSHIP SNAPSHOT ----------------
  app.get('/api/economy/me', (req: Request, res: Response) => {
    const playerId = cleanStr(req.query.playerId, '', 80);
    if (!playerId) {
      res.status(400).json({ error: 'PLAYER_ID_REQUIRED' });
      return;
    }
    const displayName = cleanStr(req.query.displayName, '', 48);
    const email = cleanStr(req.query.email, '', 120);
    const store = loadStore();
    res.json({
      ...buildPlayerSnapshot(store, playerId, displayName, email),
      localSandboxEnabled: isLocalSandboxEnv(req),
    });
  });

  // ---------------- LOCAL SANDBOX GEM PACKAGE TEST (BLOCKED IN REAL PROD) ----------------
  app.post('/api/economy/wallet/sandbox-topup', (req: Request, res: Response) => {
    if (!isLocalSandboxEnv(req)) {
      res.status(403).json({
        error: 'PAYMENT_GATEWAY_REQUIRED',
        message: 'Real payment gateway integration is required in production.',
      });
      return;
    }
    const playerId = cleanStr(req.body?.playerId, '', 80);
    const packageId = cleanStr(req.body?.packageId, '', 60);
    const idempotencyKey = cleanStr(req.body?.idempotencyKey, '', 80) || undefined;
    if (!playerId || !packageId) {
      res.status(400).json({ error: 'INVALID_REQUEST' });
      return;
    }
    const store = loadStore();
    const pkg = store.packages.find((p) => p.id === packageId && p.enabled);
    if (!pkg) {
      res.status(404).json({ error: 'PACKAGE_NOT_FOUND' });
      return;
    }
    const total = pkg.gems + pkg.bonusGems;
    const { tx, wallet, duplicated } = recordTx(store, {
      playerId,
      kind: 'sandbox_topup',
      amount: total,
      description: {
        ar: `شحن تجريبي محلي: ${pkg.name.ar} (+${pkg.bonusGems} هدية)`,
        en: `Local sandbox top-up: ${pkg.name.en} (+${pkg.bonusGems} bonus)`,
      },
      idempotencyKey,
      actor: 'LOCAL_SANDBOX',
      meta: { packageId: pkg.id, baseGems: pkg.gems, bonusGems: pkg.bonusGems },
    });
    if (!duplicated) persistStore(store, ['players', 'wallets', 'transactions']);
    res.json({ ok: true, tx, wallet, duplicated, snapshot: buildPlayerSnapshot(store, playerId) });
  });

  // ---------------- GEM SHOP & PRIME STORE PURCHASE / GIFT ----------------
  app.post('/api/economy/shop/purchase', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, '', 80);
    const shopItemId = cleanStr(req.body?.shopItemId, '', 80);
    const recipientPlayerId = cleanStr(req.body?.recipientPlayerId, '', 80) || undefined;
    const idempotencyKey =
      cleanStr(req.body?.idempotencyKey, '', 90) || `buy_${playerId}_${shopItemId}_${recipientPlayerId || 'self'}`;
    if (!playerId || !shopItemId) {
      res.status(400).json({ error: 'INVALID_REQUEST' });
      return;
    }
    const store = loadStore();
    const existing = store.purchases.find((p) => p.idempotencyKey === idempotencyKey);
    if (existing) {
      res.json({ ok: true, purchase: existing, duplicated: true, snapshot: buildPlayerSnapshot(store, playerId) });
      return;
    }

    const item = store.shopItems.find((s) => s.id === shopItemId && s.enabled);
    if (!item) {
      res.status(404).json({ error: 'ITEM_NOT_FOUND' });
      return;
    }

    // Server-side PRIME tier gate check
    if (item.requiredPrimeTier) {
      const m = syncMembershipExpiry(store, playerId);
      const userRank = m && m.status === 'active' ? TIER_RANK[m.tierId] : 0;
      if (userRank < TIER_RANK[item.requiredPrimeTier]) {
        res.status(403).json({
          error: 'PRIME_TIER_REQUIRED',
          requiredTier: item.requiredPrimeTier,
        });
        return;
      }
    }

    // Prevent buying already owned item for self
    const targetPlayerId = recipientPlayerId && recipientPlayerId !== playerId ? recipientPlayerId : playerId;
    if (targetPlayerId === playerId) {
      const alreadyOwned = store.purchases.some(
        (p) => (p.recipientPlayerId || p.playerId) === playerId && p.shopItemId === item.id,
      );
      if (alreadyOwned) {
        res.status(409).json({ error: 'ALREADY_OWNED' });
        return;
      }
    }

    try {
      const isGift = targetPlayerId !== playerId;
      const { tx } = recordTx(store, {
        playerId,
        kind: isGift ? 'gift_sent' : 'purchase',
        amount: -item.priceGems,
        description: isGift
          ? { ar: `هدية لـ ${targetPlayerId}: ${item.name.ar}`, en: `Gift to ${targetPlayerId}: ${item.name.en}` }
          : { ar: `شراء: ${item.name.ar}`, en: `Purchase: ${item.name.en}` },
        idempotencyKey,
        actor: playerId,
        meta: { shopItemId: item.id, cosmeticId: item.cosmeticId, isGift },
      });

      if (isGift) {
        ensurePlayerAndWallet(store, targetPlayerId);
        recordTx(store, {
          playerId: targetPlayerId,
          kind: 'gift_received',
          amount: 0,
          description: {
            ar: `استلام هدية من ${playerId}: ${item.name.ar}`,
            en: `Received gift from ${playerId}: ${item.name.en}`,
          },
          idempotencyKey: `gift_rx_${idempotencyKey}`,
          actor: playerId,
          meta: { shopItemId: item.id, cosmeticId: item.cosmeticId },
        });
      }

      const purchase: PurchaseRecord = {
        id: `pur_${crypto.randomBytes(6).toString('hex')}`,
        idempotencyKey,
        playerId,
        recipientPlayerId: isGift ? targetPlayerId : undefined,
        shopItemId: item.id,
        cosmeticId: item.cosmeticId,
        priceGems: item.priceGems,
        createdAt: new Date().toISOString(),
      };
      store.purchases.unshift(purchase);
      persistStore(store, ['players', 'wallets', 'transactions', 'purchases']);

      res.json({
        ok: true,
        purchase,
        tx,
        unlockedCosmeticIds: item.bundleItems?.length ? item.bundleItems : [item.cosmeticId],
        snapshot: buildPlayerSnapshot(store, playerId),
      });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'PURCHASE_FAILED';
      res.status(code === 'INSUFFICIENT_YOS_GEMS' ? 402 : 400).json({ error: code });
    }
  });

  // ---------------- YOS PRIME SUBSCRIPTION ----------------
  app.post('/api/economy/prime/subscribe', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, '', 80);
    const tierId = cleanStr(req.body?.tierId, '', 20) as PrimeTierId;
    const billingCycle: BillingCycle = req.body?.billingCycle === 'yearly' ? 'yearly' : 'monthly';
    const autoRenew = req.body?.autoRenew !== false;
    const idempotencyKey =
      cleanStr(req.body?.idempotencyKey, '', 90) || `sub_${playerId}_${tierId}_${billingCycle}_${todayKey()}`;

    if (!playerId || !TIER_RANK[tierId]) {
      res.status(400).json({ error: 'INVALID_TIER' });
      return;
    }

    const store = loadStore();
    const tier = store.tiers.find((t) => t.id === tierId && t.enabled);
    if (!tier) {
      res.status(404).json({ error: 'TIER_NOT_FOUND' });
      return;
    }

    const dupPayment = store.payments.find((p) => p.idempotencyKey === idempotencyKey);
    if (dupPayment) {
      res.json({ ok: true, payment: dupPayment, duplicated: true, snapshot: buildPlayerSnapshot(store, playerId) });
      return;
    }

    const price = billingCycle === 'yearly' ? tier.yearlyGemsPrice : tier.monthlyGemsPrice;
    const durationDays = billingCycle === 'yearly' ? tier.durationDaysYearly : tier.durationDaysMonthly;

    try {
      recordTx(store, {
        playerId,
        kind: 'subscription',
        amount: -price,
        description: {
          ar: `اشتراك ${tier.name.ar} (${billingCycle === 'yearly' ? 'سنوي' : 'شهري'})`,
          en: `${tier.name.en} subscription (${billingCycle})`,
        },
        idempotencyKey,
        actor: playerId,
        meta: { tierId, billingCycle },
      });

      const nowMs = Date.now();
      const existing = syncMembershipExpiry(store, playerId);
      const extendBase =
        existing && existing.status === 'active' && new Date(existing.expiresAt).getTime() > nowMs && existing.tierId === tierId
          ? new Date(existing.expiresAt).getTime()
          : nowMs;

      const expiresAt = new Date(extendBase + durationDays * 24 * 60 * 60 * 1000).toISOString();
      const startedAt = existing && existing.status === 'active' ? existing.startedAt : new Date(nowMs).toISOString();

      const updatedMembership: PrimeMembershipRecord = {
        playerId,
        tierId,
        billingCycle,
        status: 'active',
        autoRenew,
        isTrial: false,
        startedAt,
        expiresAt,
        lastMonthlyClaimAt: existing?.lastMonthlyClaimAt,
        updatedAt: new Date(nowMs).toISOString(),
      };
      const idx = store.memberships.findIndex((m) => m.playerId === playerId);
      if (idx >= 0) store.memberships[idx] = updatedMembership;
      else store.memberships.push(updatedMembership);

      const payment: SubscriptionPaymentRecord = {
        id: `pay_${crypto.randomBytes(6).toString('hex')}`,
        idempotencyKey,
        playerId,
        tierId,
        billingCycle,
        amountGems: price,
        status: existing && existing.status === 'active' ? 'renewed' : 'completed',
        note: `Subscribed to ${tier.name.en} (${billingCycle})`,
        actor: playerId,
        createdAt: new Date(nowMs).toISOString(),
      };
      store.payments.unshift(payment);
      persistStore(store, ['players', 'wallets', 'transactions', 'memberships', 'payments']);

      res.json({
        ok: true,
        payment,
        membership: updatedMembership,
        unlockedCosmeticIds: tier.exclusiveCosmetics,
        snapshot: buildPlayerSnapshot(store, playerId),
      });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'SUBSCRIPTION_FAILED';
      res.status(code === 'INSUFFICIENT_YOS_GEMS' ? 402 : 400).json({ error: code });
    }
  });

  app.post('/api/economy/prime/auto-renew', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, '', 80);
    const autoRenew = Boolean(req.body?.autoRenew);
    const store = loadStore();
    const m = syncMembershipExpiry(store, playerId);
    if (!m) {
      res.status(404).json({ error: 'MEMBERSHIP_NOT_FOUND' });
      return;
    }
    m.autoRenew = autoRenew;
    m.updatedAt = new Date().toISOString();
    persistStore(store, ['memberships']);
    res.json({ ok: true, membership: m, snapshot: buildPlayerSnapshot(store, playerId) });
  });

  app.post('/api/economy/prime/claim-monthly', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, '', 80);
    const store = loadStore();
    const m = syncMembershipExpiry(store, playerId);
    if (!m || m.status !== 'active') {
      res.status(403).json({ error: 'PRIME_ACTIVE_REQUIRED' });
      return;
    }
    const tier = store.tiers.find((t) => t.id === m.tierId);
    if (!tier || tier.monthlyGemStipend <= 0) {
      res.status(400).json({ error: 'NO_STIPEND_CONFIGURED' });
      return;
    }
    if (m.lastMonthlyClaimAt && Date.now() - new Date(m.lastMonthlyClaimAt).getTime() < 28 * 24 * 60 * 60 * 1000) {
      res.status(409).json({ error: 'ALREADY_CLAIMED_THIS_MONTH' });
      return;
    }
    const monthKey = new Date().toISOString().slice(0, 7);
    const { tx } = recordTx(store, {
      playerId,
      kind: 'monthly_reward',
      amount: tier.monthlyGemStipend,
      description: {
        ar: `مكافأة ${tier.badgeTitle.ar} الشهرية`,
        en: `${tier.badgeTitle.en} monthly gem stipend`,
      },
      idempotencyKey: `monthly_${playerId}_${monthKey}_${tier.id}`,
      actor: 'PRIME_SYSTEM',
      meta: { tierId: tier.id },
    });
    m.lastMonthlyClaimAt = new Date().toISOString();
    m.updatedAt = m.lastMonthlyClaimAt;
    persistStore(store, ['wallets', 'transactions', 'memberships']);
    res.json({ ok: true, tx, stipend: tier.monthlyGemStipend, snapshot: buildPlayerSnapshot(store, playerId) });
  });

  // ---------------- 7-DAY DAILY REWARDS (+ PRIME BONUS) ----------------
  app.post('/api/economy/daily/claim', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, '', 80);
    if (!playerId) {
      res.status(400).json({ error: 'PLAYER_ID_REQUIRED' });
      return;
    }
    const store = loadStore();
    ensurePlayerAndWallet(store, playerId);
    const today = todayKey();
    let ds = store.dailyStates.find((d) => d.playerId === playerId);
    if (!ds) {
      ds = { playerId, streak: 0, claimedDays: [], updatedAt: new Date().toISOString() };
      store.dailyStates.push(ds);
    }
    if (ds.lastClaimDate === today) {
      res.status(409).json({ error: 'DAILY_ALREADY_CLAIMED' });
      return;
    }
    const nextDay = ds.claimedDays.length >= 7 ? 1 : ds.claimedDays.length + 1;
    if (nextDay === 1) ds.claimedDays = [];
    const def = store.dailyTrack.find((d) => d.day === nextDay) ?? store.dailyTrack[0];
    const m = syncMembershipExpiry(store, playerId);
    const hasPrime = Boolean(m && m.status === 'active');
    const totalGems = def.gems + (hasPrime ? def.primeBonusGems : 0);
    const totalXp = def.xp + (hasPrime ? def.primeBonusXp : 0);

    const { tx } = recordTx(store, {
      playerId,
      kind: 'daily_reward',
      amount: totalGems,
      description: {
        ar: `مكافأة اليوم ${def.day}${hasPrime ? ' + بونص PRIME' : ''}`,
        en: `Day ${def.day} Login Reward${hasPrime ? ' + PRIME Bonus' : ''}`,
      },
      idempotencyKey: `daily_${playerId}_${today}`,
      actor: 'DAILY_SYSTEM',
      meta: { day: def.day, hasPrime, totalXp },
    });

    ds.streak += 1;
    ds.lastClaimDate = today;
    ds.claimedDays.push(def.day);
    ds.updatedAt = new Date().toISOString();

    const unlockedCosmeticIds: string[] = [];
    if (def.cosmeticId) {
      unlockedCosmeticIds.push(def.cosmeticId);
      const purIdem = `daily_cos_${playerId}_${def.cosmeticId}`;
      if (!store.purchases.some((p) => p.idempotencyKey === purIdem)) {
        store.purchases.unshift({
          id: `pur_${crypto.randomBytes(6).toString('hex')}`,
          idempotencyKey: purIdem,
          playerId,
          shopItemId: `daily_day_${def.day}`,
          cosmeticId: def.cosmeticId,
          priceGems: 0,
          createdAt: new Date().toISOString(),
        });
      }
    }
    persistStore(store, ['players', 'wallets', 'transactions', 'rewards', 'purchases']);
    res.json({
      ok: true,
      tx,
      day: def.day,
      gemsEarned: totalGems,
      xpEarned: totalXp,
      hasPrime,
      unlockedCosmeticIds,
      snapshot: buildPlayerSnapshot(store, playerId),
    });
  });

  // ---------------- YOS GIFT CENTER ----------------
  const COSMETIC_GIFT_PRICE_BY_RARITY: Record<string, number> = {
    common: 150,
    uncommon: 250,
    rare: 400,
    epic: 750,
    legendary: 1200,
    mythic: 1850,
    exclusive: 2400,
  };

  function maskGiftEmail(email?: string): string | undefined {
    if (!email || !email.includes('@')) return undefined;
    const [u, dom] = email.split('@');
    if (!u || !dom) return undefined;
    const visible = u.slice(0, Math.min(2, u.length));
    return `${visible}***@${dom}`;
  }

  function isGiftForRecipient(gift: YosGiftRecord, playerId: string, email?: string): boolean {
    if (gift.recipientPlayerId === playerId) return true;
    const cleanEmail = (email || '').trim().toLowerCase();
    return Boolean(cleanEmail && gift.recipientEmail?.toLowerCase() === cleanEmail);
  }

  function resolveGiftRecipient(
    store: EconomyStore,
    rawQuery: string,
  ): { playerId: string; displayName: string; email?: string } | null {
    const q = rawQuery.trim();
    if (!q) return null;
    const qLower = q.toLowerCase();
    const byId = store.players.find((p) => p.playerId === q);
    if (byId) return { playerId: byId.playerId, displayName: byId.displayName, email: byId.email };
    const byEmail = store.players.find((p) => p.email?.trim().toLowerCase() === qLower);
    if (byEmail) return { playerId: byEmail.playerId, displayName: byEmail.displayName, email: byEmail.email };
    const byName = store.players.find((p) => p.displayName.trim().toLowerCase() === qLower);
    if (byName) return { playerId: byName.playerId, displayName: byName.displayName, email: byName.email };
    if (qLower.includes('@') && qLower.includes('.')) {
      return {
        playerId: `email:${qLower}`,
        displayName: qLower.split('@')[0].slice(0, 32) || 'Player',
        email: qLower,
      };
    }
    return null;
  }

  function claimSingleGift(
    store: EconomyStore,
    gift: YosGiftRecord,
    playerId: string,
    email?: string,
  ): { unlockedCosmeticIds: string[]; gemsGranted: number; primeTierId?: PrimeTierId } {
    const now = new Date().toISOString();
    gift.status = 'claimed';
    gift.claimedAt = now;
    gift.recipientPlayerId = playerId;
    if (email && !gift.recipientEmail) {
      gift.recipientEmail = email.trim().toLowerCase();
    }

    const unlockedCosmeticIds: string[] = [];
    let gemsGranted = 0;

    if (gift.giftType === 'gems' && gift.gemsAmount && gift.gemsAmount > 0) {
      gemsGranted = gift.gemsAmount;
      recordTx(store, {
        playerId,
        kind: 'gift_received',
        amount: gemsGranted,
        description: {
          ar: `🎁 استلام هدية ${gemsGranted.toLocaleString()} جوهرة من ${gift.senderName}`,
          en: `🎁 Claimed ${gemsGranted.toLocaleString()} YOS GEMS gift from ${gift.senderName}`,
        },
        idempotencyKey: `gift_claim_${gift.id}`,
        actor: gift.senderPlayerId,
        meta: { giftId: gift.id, giftType: 'gems' },
      });
    } else if (gift.giftType === 'cosmetic' && gift.cosmeticId) {
      const ids = gift.bundleItems?.length ? gift.bundleItems : [gift.cosmeticId];
      for (const cid of ids) unlockedCosmeticIds.push(cid);
      const purIdem = `gift_claim_${gift.id}`;
      if (!store.purchases.some((p) => p.idempotencyKey === purIdem)) {
        store.purchases.unshift({
          id: `pur_${crypto.randomBytes(6).toString('hex')}`,
          idempotencyKey: purIdem,
          playerId: gift.senderPlayerId,
          recipientPlayerId: playerId,
          shopItemId: gift.shopItemId || `gift_${gift.cosmeticId}`,
          cosmeticId: gift.cosmeticId,
          priceGems: gift.costGems,
          createdAt: now,
        });
      }
      recordTx(store, {
        playerId,
        kind: 'gift_received',
        amount: 0,
        description: {
          ar: `🎁 فتح هدية ${gift.itemName.ar} من ${gift.senderName}`,
          en: `🎁 Claimed ${gift.itemName.en} gift from ${gift.senderName}`,
        },
        idempotencyKey: `gift_claim_rx_${gift.id}`,
        actor: gift.senderPlayerId,
        meta: { giftId: gift.id, cosmeticId: gift.cosmeticId },
      });
    } else if (gift.giftType === 'prime_pass' && gift.primeTierId) {
      const tier = store.tiers.find((t) => t.id === gift.primeTierId);
      if (tier) {
        for (const cid of tier.exclusiveCosmetics) unlockedCosmeticIds.push(cid);
        const nowMs = Date.now();
        const existing = syncMembershipExpiry(store, playerId);
        const extendBase =
          existing &&
          existing.status === 'active' &&
          new Date(existing.expiresAt).getTime() > nowMs &&
          existing.tierId === tier.id
            ? new Date(existing.expiresAt).getTime()
            : nowMs;
        const expiresAt = new Date(extendBase + tier.durationDaysMonthly * 24 * 60 * 60 * 1000).toISOString();
        const startedAt =
          existing && existing.status === 'active' ? existing.startedAt : new Date(nowMs).toISOString();
        const updatedMembership: PrimeMembershipRecord = {
          playerId,
          tierId: tier.id,
          billingCycle: 'monthly',
          status: 'active',
          autoRenew: false,
          isTrial: false,
          startedAt,
          expiresAt,
          lastMonthlyClaimAt: existing?.lastMonthlyClaimAt,
          updatedAt: new Date(nowMs).toISOString(),
          note: `Gift from ${gift.senderName}`,
        };
        const mIdx = store.memberships.findIndex((m) => m.playerId === playerId);
        if (mIdx >= 0) store.memberships[mIdx] = updatedMembership;
        else store.memberships.push(updatedMembership);
        recordTx(store, {
          playerId,
          kind: 'gift_received',
          amount: 0,
          description: {
            ar: `👑 فتح هدية عضوية ${tier.name.ar} من ${gift.senderName}`,
            en: `👑 Claimed ${tier.name.en} Pass gift from ${gift.senderName}`,
          },
          idempotencyKey: `gift_claim_rx_${gift.id}`,
          actor: gift.senderPlayerId,
          meta: { giftId: gift.id, primeTierId: tier.id },
        });
      }
    }

    return { unlockedCosmeticIds, gemsGranted, primeTierId: gift.primeTierId };
  }

  app.get('/api/economy/gifts/recipients', (req: Request, res: Response) => {
    const q = cleanStr(req.query.q, '', 100).toLowerCase();
    const excludeId = cleanStr(req.query.excludePlayerId, '', 80);
    const store = loadStore();
    const seen = new Set<string>();
    const list = store.players
      .filter((p) => {
        if (p.playerId === excludeId) return false;
        if (!q) return true;
        return (
          p.playerId.toLowerCase().includes(q) ||
          p.displayName.toLowerCase().includes(q) ||
          Boolean(p.email && p.email.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt))
      .filter((p) => {
        const key = (p.email || p.playerId).toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 16)
      .map((p) => ({
        playerId: p.playerId,
        displayName: p.displayName,
        emailHint: maskGiftEmail(p.email),
      }));
    res.json({ recipients: list });
  });

  app.get('/api/economy/gifts/me', (req: Request, res: Response) => {
    const playerId = cleanStr(req.query.playerId, '', 80);
    if (!playerId) {
      res.status(400).json({ error: 'PLAYER_ID_REQUIRED' });
      return;
    }
    const displayName = cleanStr(req.query.displayName, '', 48);
    const email = cleanStr(req.query.email, '', 120).toLowerCase();
    const store = loadStore();
    ensurePlayerAndWallet(store, playerId, displayName, email || undefined);
    const incoming = store.gifts.filter((g) => isGiftForRecipient(g, playerId, email));
    const sent = store.gifts.filter(
      (g) =>
        g.senderPlayerId === playerId ||
        Boolean(email && g.senderEmail?.toLowerCase() === email),
    );
    const pendingCount = incoming.filter((g) => g.status === 'pending').length;
    res.json({ incoming, sent, pendingCount });
  });

  app.post('/api/economy/gifts/send', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, '', 80);
    const senderName = cleanStr(req.body?.senderName, '', 48);
    const senderEmail = cleanStr(req.body?.senderEmail, '', 120).toLowerCase() || undefined;
    const recipientQuery = cleanStr(req.body?.recipientQuery, '', 120);
    const giftType = cleanStr(req.body?.giftType, '', 24) as GiftKind;
    const wrapTheme = (cleanStr(req.body?.wrapTheme, 'gold_royal', 30) || 'gold_royal') as GiftWrapTheme;
    const message = cleanStr(req.body?.message, '', 140) || undefined;
    const idempotencyKey =
      cleanStr(req.body?.idempotencyKey, '', 90) ||
      `gift_${playerId}_${giftType}_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;

    if (!playerId || !recipientQuery || !['cosmetic', 'gems', 'prime_pass'].includes(giftType)) {
      res.status(400).json({ error: 'INVALID_GIFT_REQUEST' });
      return;
    }

    const store = loadStore();
    const existing = store.gifts.find((g) => g.idempotencyKey === idempotencyKey);
    if (existing) {
      res.json({ ok: true, gift: existing, duplicated: true, snapshot: buildPlayerSnapshot(store, playerId, senderName, senderEmail) });
      return;
    }

    const { player: sender } = ensurePlayerAndWallet(store, playerId, senderName, senderEmail);
    const effectiveSenderEmail = (senderEmail || sender.email || '').trim().toLowerCase() || undefined;
    const recipient = resolveGiftRecipient(store, recipientQuery);
    if (!recipient) {
      res.status(404).json({ error: 'RECIPIENT_NOT_FOUND' });
      return;
    }
    if (
      recipient.playerId === playerId ||
      (effectiveSenderEmail && recipient.email?.toLowerCase() === effectiveSenderEmail)
    ) {
      res.status(400).json({ error: 'CANNOT_GIFT_SELF' });
      return;
    }

    const allowedWrap: GiftWrapTheme = ['gold_royal', 'neon_cyber', 'ruby_legend', 'galaxy_cosmic'].includes(wrapTheme)
      ? wrapTheme
      : 'gold_royal';

    let costGems = 0;
    let itemName: BilingualText = { ar: 'هدية', en: 'Gift' };
    let shopItemId: string | undefined;
    let cosmeticId: string | undefined;
    let bundleItems: string[] | undefined;
    let rarity: string | undefined;
    let gemsAmount: number | undefined;
    let primeTierId: PrimeTierId | undefined;

    if (giftType === 'gems') {
      const amt = Math.trunc(Number(req.body?.gemsAmount ?? 0));
      if (!Number.isSafeInteger(amt) || amt < 1 || amt > 1_000_000_000_000) {
        res.status(400).json({ error: 'INVALID_GEMS_AMOUNT' });
        return;
      }
      gemsAmount = amt;
      costGems = amt;
      itemName = { ar: `${amt.toLocaleString()} جوهرة YOS`, en: `${amt.toLocaleString()} YOS GEMS` };
      rarity = 'mythic';
    } else if (giftType === 'prime_pass') {
      const tId = cleanStr(req.body?.primeTierId, '', 20) as PrimeTierId;
      const tier = store.tiers.find((t) => t.id === tId && t.enabled);
      if (!tier) {
        res.status(404).json({ error: 'TIER_NOT_FOUND' });
        return;
      }
      primeTierId = tier.id;
      costGems = tier.monthlyGemsPrice;
      itemName = { ar: `عضوية ${tier.name.ar} (شهر)`, en: `${tier.name.en} Pass (30d)` };
      rarity = tier.id === 'god' ? 'mythic' : tier.id === 'diamond' ? 'legendary' : 'epic';
    } else {
      const rawShopId = cleanStr(req.body?.shopItemId, '', 80);
      const rawCosmeticId = cleanStr(req.body?.cosmeticId, '', 80);
      const shopItem = rawShopId ? store.shopItems.find((s) => s.id === rawShopId && s.enabled) : undefined;
      if (shopItem) {
        shopItemId = shopItem.id;
        cosmeticId = shopItem.cosmeticId;
        bundleItems = shopItem.bundleItems;
        itemName = shopItem.name;
        rarity = shopItem.rarity;
        costGems = shopItem.priceGems;
      } else if (rawCosmeticId) {
        cosmeticId = rawCosmeticId;
        const reqRarity = cleanStr(req.body?.rarity, 'epic', 24).toLowerCase();
        rarity = COSMETIC_GIFT_PRICE_BY_RARITY[reqRarity] ? reqRarity : 'epic';
        costGems = COSMETIC_GIFT_PRICE_BY_RARITY[rarity];
        const nameAr = cleanStr(req.body?.itemNameAr, rawCosmeticId, 60) || rawCosmeticId;
        const nameEn = cleanStr(req.body?.itemNameEn, rawCosmeticId, 60) || rawCosmeticId;
        itemName = { ar: nameAr, en: nameEn };
      } else {
        res.status(400).json({ error: 'ITEM_REQUIRED' });
        return;
      }
    }

    try {
      recordTx(store, {
        playerId,
        kind: 'gift_sent',
        amount: -costGems,
        description: {
          ar: `🎁 إرسال هدية إلى ${recipient.displayName}: ${itemName.ar}`,
          en: `🎁 Sent gift to ${recipient.displayName}: ${itemName.en}`,
        },
        idempotencyKey,
        actor: playerId,
        meta: { giftType, recipientPlayerId: recipient.playerId, costGems },
      });

      const gift: YosGiftRecord = {
        id: `gift_${crypto.randomBytes(6).toString('hex')}`,
        idempotencyKey,
        senderPlayerId: playerId,
        senderName: sender.displayName || senderName || playerId,
        senderEmail: effectiveSenderEmail,
        recipientPlayerId: recipient.playerId,
        recipientName: recipient.displayName,
        recipientEmail: recipient.email?.toLowerCase(),
        giftType,
        shopItemId,
        cosmeticId,
        bundleItems,
        itemName,
        rarity,
        gemsAmount,
        primeTierId,
        wrapTheme: allowedWrap,
        message,
        costGems,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      store.gifts.unshift(gift);
      if (store.gifts.length > 2000) store.gifts.length = 2000;
      persistStore(store, ['players', 'wallets', 'transactions', 'gifts']);

      res.json({
        ok: true,
        gift,
        snapshot: buildPlayerSnapshot(store, playerId, senderName, effectiveSenderEmail),
      });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'GIFT_SEND_FAILED';
      res.status(code === 'INSUFFICIENT_YOS_GEMS' ? 402 : 400).json({ error: code });
    }
  });

  app.post('/api/economy/gifts/claim', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, '', 80);
    const giftId = cleanStr(req.body?.giftId, '', 80);
    const email = cleanStr(req.body?.email, '', 120).toLowerCase() || undefined;
    if (!playerId || !giftId) {
      res.status(400).json({ error: 'INVALID_REQUEST' });
      return;
    }
    const store = loadStore();
    ensurePlayerAndWallet(store, playerId, undefined, email);
    const gift = store.gifts.find((g) => g.id === giftId);
    if (!gift) {
      res.status(404).json({ error: 'GIFT_NOT_FOUND' });
      return;
    }
    if (!isGiftForRecipient(gift, playerId, email)) {
      res.status(403).json({ error: 'GIFT_FORBIDDEN' });
      return;
    }
    if (gift.status === 'claimed') {
      res.json({
        ok: true,
        alreadyClaimed: true,
        gift,
        unlockedCosmeticIds: [],
        gemsGranted: 0,
        snapshot: buildPlayerSnapshot(store, playerId, undefined, email),
      });
      return;
    }

    const result = claimSingleGift(store, gift, playerId, email);
    persistStore(store, ['players', 'wallets', 'transactions', 'purchases', 'memberships', 'gifts']);
    res.json({
      ok: true,
      gift,
      unlockedCosmeticIds: result.unlockedCosmeticIds,
      gemsGranted: result.gemsGranted,
      primeTierId: result.primeTierId,
      snapshot: buildPlayerSnapshot(store, playerId, undefined, email),
    });
  });

  app.post('/api/economy/gifts/claim-all', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, '', 80);
    const email = cleanStr(req.body?.email, '', 120).toLowerCase() || undefined;
    if (!playerId) {
      res.status(400).json({ error: 'INVALID_REQUEST' });
      return;
    }
    const store = loadStore();
    ensurePlayerAndWallet(store, playerId, undefined, email);
    const pending = store.gifts.filter((g) => g.status === 'pending' && isGiftForRecipient(g, playerId, email));
    const allUnlocked = new Set<string>();
    let totalGems = 0;
    for (const g of pending) {
      const r = claimSingleGift(store, g, playerId, email);
      for (const cid of r.unlockedCosmeticIds) allUnlocked.add(cid);
      totalGems += r.gemsGranted;
    }
    if (pending.length > 0) {
      persistStore(store, ['players', 'wallets', 'transactions', 'purchases', 'memberships', 'gifts']);
    }
    res.json({
      ok: true,
      claimedCount: pending.length,
      unlockedCosmeticIds: Array.from(allUnlocked),
      gemsGranted: totalGems,
      snapshot: buildPlayerSnapshot(store, playerId, undefined, email),
    });
  });

  // ---------------- GOD ADMIN ECONOMY, PRIME & GEMS CONTROL ----------------
  app.get('/api/admin/economy/overview', helpers.requireAdmin('dashboard.read'), (_req: Request, res: Response) => {
    const store = loadStore();
    for (const m of store.memberships) {
      if (m.status === 'active' && Date.now() > new Date(m.expiresAt).getTime()) {
        m.status = 'expired';
      }
    }
    const activeMembers = store.memberships.filter((m) => m.status === 'active');
    const totalGems = store.wallets.reduce((sum, w) => sum + w.balance, 0);
    const byTier: Record<PrimeTierId, number> = { silver: 0, gold: 0, diamond: 0, god: 0 };
    for (const m of activeMembers) byTier[m.tierId]++;
    const anomalies = store.transactions.filter((t) => t.flaggedAnomaly).slice(0, 30);

    res.json({
      stats: {
        totalPlayers: store.players.length,
        totalGemsInCirculation: totalGems,
        activePrimeCount: activeMembers.length,
        byTier,
        totalTransactions: store.transactions.length,
        totalPurchases: store.purchases.length,
        anomaliesCount: anomalies.length,
      },
      players: store.players.map((p) => {
        const w = store.wallets.find((x) => x.playerId === p.playerId);
        const m = store.memberships.find((x) => x.playerId === p.playerId) ?? null;
        return { ...p, wallet: w ?? null, membership: m };
      }),
      packages: store.packages,
      tiers: store.tiers,
      benefits: store.benefits,
      shopItems: store.shopItems,
      transactions: store.transactions.slice(0, 100),
      anomalies,
      purchases: store.purchases.slice(0, 80),
      payments: store.payments.slice(0, 80),
    });
  });

  // Admin: Adjust/Set Player Gems Wallet
  app.post(
    '/api/admin/economy/wallet/adjust',
    helpers.requireAdmin('players.moderate', { requireReason: true }),
    (req: Request, res: Response) => {
      const staff = helpers.getAdminStaff(req);
      const playerId = cleanStr(req.body?.playerId, '', 80);
      const mode = req.body?.mode === 'set' ? 'set' : 'delta';
      const value = Math.trunc(Number(req.body?.amount ?? 0));
      const reason = cleanStr(req.body?.reason, 'Admin economy adjustment', 180);
      if (!playerId || !Number.isFinite(value)) {
        res.status(400).json({ error: 'INVALID_REQUEST' });
        return;
      }
      const store = loadStore();
      const { wallet } = ensurePlayerAndWallet(store, playerId);
      const delta = mode === 'set' ? value - wallet.balance : value;
      try {
        const { tx } = recordTx(store, {
          playerId,
          kind: 'admin_adjust',
          amount: delta,
          description: { ar: `تعديل إداري: ${reason}`, en: `Admin adjust: ${reason}` },
          actor: staff?.username || 'ADMIN',
        });
        persistStore(store, ['players', 'wallets', 'transactions']);

        const db = getAdminDb();
        appendAuditLog(db, {
          actorUsername: staff?.username || 'ADMIN',
          actorRole: staff?.role || 'ADMIN',
          action: 'YOS_GEMS_ADJUST',
          targetAccount: playerId,
          beforeValue: String(tx.balanceBefore),
          afterValue: String(tx.balanceAfter),
          reason,
          result: 'SUCCESS',
          ipMasked: maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps),
        });
        saveAdminDb(db);
        res.json({ ok: true, tx, wallet });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'ADJUST_FAILED' });
      }
    },
  );

  // Admin: Bulk grant gems to all registered wallets
  app.post(
    '/api/admin/economy/wallet/bulk-grant',
    helpers.requireAdmin('players.moderate', { requireReason: true, requireConfirm: true }),
    (req: Request, res: Response) => {
      const staff = helpers.getAdminStaff(req);
      const amount = Math.trunc(Number(req.body?.amount ?? 0));
      const reason = cleanStr(req.body?.reason, 'Seasonal community gift', 160);
      if (!Number.isFinite(amount) || amount <= 0 || amount > 50_000) {
        res.status(400).json({ error: 'INVALID_AMOUNT' });
        return;
      }
      const store = loadStore();
      let count = 0;
      for (const p of store.players) {
        recordTx(store, {
          playerId: p.playerId,
          kind: 'admin_adjust',
          amount,
          description: { ar: `هدية جماعية: ${reason}`, en: `Bulk gift: ${reason}` },
          actor: staff?.username || 'ADMIN',
        });
        count++;
      }
      persistStore(store, ['wallets', 'transactions']);
      res.json({ ok: true, count, amount });
    },
  );

  // Admin: Grant / Trial / Extend / Cancel Player PRIME Membership
  app.post(
    '/api/admin/economy/prime/membership',
    helpers.requireAdmin('players.moderate', { requireReason: true }),
    (req: Request, res: Response) => {
      const staff = helpers.getAdminStaff(req);
      const playerId = cleanStr(req.body?.playerId, '', 80);
      const action = cleanStr(req.body?.action, 'grant', 20);
      const tierId = (cleanStr(req.body?.tierId, 'gold', 20) || 'gold') as PrimeTierId;
      const days = Math.max(1, Math.min(3650, Math.trunc(Number(req.body?.days ?? 30))));
      const reason = cleanStr(req.body?.reason, 'Admin PRIME action', 180);
      if (!playerId || !TIER_RANK[tierId]) {
        res.status(400).json({ error: 'INVALID_REQUEST' });
        return;
      }

      const store = loadStore();
      ensurePlayerAndWallet(store, playerId);
      const nowMs = Date.now();
      let m = syncMembershipExpiry(store, playerId);

      if (action === 'revoke' || action === 'cancel') {
        if (m) {
          m.status = 'cancelled';
          m.autoRenew = false;
          m.note = reason;
          m.updatedAt = new Date(nowMs).toISOString();
        }
        store.payments.unshift({
          id: `pay_${crypto.randomBytes(6).toString('hex')}`,
          idempotencyKey: `adm_cancel_${Date.now()}`,
          playerId,
          tierId: m?.tierId ?? tierId,
          billingCycle: m?.billingCycle ?? 'monthly',
          amountGems: 0,
          status: 'cancelled',
          note: reason,
          actor: staff?.username || 'ADMIN',
          createdAt: new Date(nowMs).toISOString(),
        });
      } else {
        const baseMs =
          action === 'extend' && m && m.status === 'active' && new Date(m.expiresAt).getTime() > nowMs
            ? new Date(m.expiresAt).getTime()
            : nowMs;
        const next: PrimeMembershipRecord = {
          playerId,
          tierId,
          billingCycle: days >= 300 ? 'yearly' : 'monthly',
          status: 'active',
          autoRenew: false,
          isTrial: action === 'trial',
          startedAt: action === 'extend' && m ? m.startedAt : new Date(nowMs).toISOString(),
          expiresAt: new Date(baseMs + days * 24 * 60 * 60 * 1000).toISOString(),
          lastMonthlyClaimAt: m?.lastMonthlyClaimAt,
          updatedAt: new Date(nowMs).toISOString(),
          note: reason,
        };
        const idx = store.memberships.findIndex((x) => x.playerId === playerId);
        if (idx >= 0) store.memberships[idx] = next;
        else store.memberships.push(next);
        m = next;
        store.payments.unshift({
          id: `pay_${crypto.randomBytes(6).toString('hex')}`,
          idempotencyKey: `adm_grant_${Date.now()}`,
          playerId,
          tierId,
          billingCycle: next.billingCycle,
          amountGems: 0,
          status: action === 'trial' ? 'trial' : 'admin_grant',
          note: `${action}: +${days}d (${reason})`,
          actor: staff?.username || 'ADMIN',
          createdAt: new Date(nowMs).toISOString(),
        });
      }

      persistStore(store, ['players', 'memberships', 'payments']);
      const db = getAdminDb();
      appendAuditLog(db, {
        actorUsername: staff?.username || 'ADMIN',
        actorRole: staff?.role || 'ADMIN',
        action: `PRIME_${action.toUpperCase()}`,
        targetAccount: playerId,
        beforeValue: '-',
        afterValue: `${tierId} (${days}d)`,
        reason,
        result: 'SUCCESS',
        ipMasked: maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);

      res.json({ ok: true, membership: m });
    },
  );

  // Admin: Update / Create Gem Package
  app.put('/api/admin/economy/packages/:id', helpers.requireAdmin('shop.write'), (req: Request, res: Response) => {
    const store = loadStore();
    const pkg = store.packages.find((p) => p.id === req.params.id);
    if (!pkg) {
      res.status(404).json({ error: 'PACKAGE_NOT_FOUND' });
      return;
    }
    if (typeof req.body?.gems === 'number') pkg.gems = Math.max(10, Math.trunc(req.body.gems));
    if (typeof req.body?.bonusGems === 'number') pkg.bonusGems = Math.max(0, Math.trunc(req.body.bonusGems));
    if (typeof req.body?.priceUsd === 'number') pkg.priceUsd = Math.max(0.49, Number(req.body.priceUsd.toFixed(2)));
    if (typeof req.body?.enabled === 'boolean') pkg.enabled = req.body.enabled;
    if (typeof req.body?.seasonal === 'boolean') pkg.seasonal = req.body.seasonal;
    persistStore(store, ['packages']);
    res.json({ ok: true, package: pkg });
  });

  // Admin: Update PRIME Tier pricing/duration/stipend
  app.put('/api/admin/economy/tiers/:id', helpers.requireAdmin('shop.write'), (req: Request, res: Response) => {
    const store = loadStore();
    const tier = store.tiers.find((t) => t.id === req.params.id);
    if (!tier) {
      res.status(404).json({ error: 'TIER_NOT_FOUND' });
      return;
    }
    if (typeof req.body?.monthlyGemsPrice === 'number') tier.monthlyGemsPrice = Math.max(10, Math.trunc(req.body.monthlyGemsPrice));
    if (typeof req.body?.yearlyGemsPrice === 'number') tier.yearlyGemsPrice = Math.max(50, Math.trunc(req.body.yearlyGemsPrice));
    if (typeof req.body?.monthlyGemStipend === 'number') tier.monthlyGemStipend = Math.max(0, Math.trunc(req.body.monthlyGemStipend));
    if (typeof req.body?.durationDaysMonthly === 'number') tier.durationDaysMonthly = Math.max(1, Math.trunc(req.body.durationDaysMonthly));
    if (typeof req.body?.enabled === 'boolean') tier.enabled = req.body.enabled;
    persistStore(store, ['tiers']);
    res.json({ ok: true, tier });
  });

  // Admin: Add / Remove PRIME Benefit
  app.post('/api/admin/economy/benefits', helpers.requireAdmin('shop.write'), (req: Request, res: Response) => {
    const store = loadStore();
    const titleAr = cleanStr(req.body?.titleAr, '', 80);
    const titleEn = cleanStr(req.body?.titleEn, '', 80);
    const minTier = (TIER_RANK[req.body?.minTier as PrimeTierId] ? req.body.minTier : 'silver') as PrimeTierId;
    if (!titleAr && !titleEn) {
      res.status(400).json({ error: 'TITLE_REQUIRED' });
      return;
    }
    const ben: PrimeBenefitDef = {
      id: `ben_${crypto.randomBytes(4).toString('hex')}`,
      title: { ar: titleAr || titleEn, en: titleEn || titleAr },
      description: {
        ar: cleanStr(req.body?.descAr, 'ميزة تجميلية حصرية لأعضاء PRIME.', 160),
        en: cleanStr(req.body?.descEn, 'Exclusive cosmetic PRIME benefit.', 160),
      },
      minTier,
      cosmeticOnly: true,
      enabled: true,
    };
    store.benefits.push(ben);
    persistStore(store, ['benefits']);
    res.json({ ok: true, benefit: ben });
  });

  app.delete('/api/admin/economy/benefits/:id', helpers.requireAdmin('shop.write'), (req: Request, res: Response) => {
    const store = loadStore();
    store.benefits = store.benefits.filter((b) => b.id !== req.params.id);
    persistStore(store, ['benefits']);
    res.json({ ok: true });
  });
}

// ---------------------------------------------------------------------------
// AUTHORITATIVE IN-MEMORY HELPERS (SHARED WITH YOS PARTNER PROGRAM)
// ---------------------------------------------------------------------------
export function creditYosWalletAtomic(params: {
  playerId: string;
  displayName?: string;
  email?: string;
  amount: number;
  kind: TransactionKind;
  description: BilingualText;
  idempotencyKey?: string;
  actor: string;
  meta?: Record<string, string | number | boolean>;
}): { tx: YosTransactionRecord; wallet: YosWalletRecord; duplicated: boolean } {
  const store = loadStore();
  ensurePlayerAndWallet(store, params.playerId, params.displayName, params.email);
  const result = recordTx(store, {
    playerId: params.playerId,
    kind: params.kind,
    amount: Math.max(0, Math.trunc(params.amount)),
    description: params.description,
    idempotencyKey: params.idempotencyKey,
    actor: params.actor,
    meta: params.meta,
  });
  if (!result.duplicated) {
    persistStore(store, ['players', 'wallets', 'transactions']);
  }
  return result;
}

export function unlockCosmeticAtomic(params: {
  playerId: string;
  cosmeticId: string;
  sourceId: string;
  idempotencyKey: string;
}): { alreadyOwned: boolean; unlocked: boolean } {
  const store = loadStore();
  ensurePlayerAndWallet(store, params.playerId);
  const already = store.purchases.some(
    (p) =>
      p.idempotencyKey === params.idempotencyKey ||
      ((p.recipientPlayerId || p.playerId) === params.playerId && p.cosmeticId === params.cosmeticId),
  );
  if (already) return { alreadyOwned: true, unlocked: false };
  store.purchases.unshift({
    id: `pur_${crypto.randomBytes(6).toString('hex')}`,
    idempotencyKey: params.idempotencyKey,
    playerId: params.playerId,
    shopItemId: params.sourceId,
    cosmeticId: params.cosmeticId,
    priceGems: 0,
    createdAt: new Date().toISOString(),
  });
  persistStore(store, ['players', 'purchases']);
  return { alreadyOwned: false, unlocked: true };
}

export function getEconomySnapshotForPlayer(playerId: string, displayName?: string, email?: string) {
  const store = loadStore();
  return buildPlayerSnapshot(store, playerId, displayName, email);
}

export type EconomyPlayerEmailSyncHook = (
  playerId: string,
  email?: string,
  displayName?: string,
) => void;

const playerEmailSyncHooks: EconomyPlayerEmailSyncHook[] = [];

export function registerEconomyPlayerSyncHook(fn: EconomyPlayerEmailSyncHook): void {
  playerEmailSyncHooks.push(fn);
}

export function listEconomyPlayersBasic(): Array<{ playerId: string; displayName: string; email?: string; walletBalance: number }> {
  const store = loadStore();
  return store.players.map((p) => {
    const w = store.wallets.find((x) => x.playerId === p.playerId);
    return {
      playerId: p.playerId,
      displayName: p.displayName,
      email: p.email,
      walletBalance: w?.balance ?? 0,
    };
  });
}

export function getYosWalletBalance(playerId: string, displayName?: string, email?: string): YosWalletRecord {
  const store = loadStore();
  const { player, wallet, changed } = ensurePlayerAndWallet(store, playerId, displayName, email);
  const granted = ensureOwnerGemGrant(store, player);
  if (changed || granted) {
    persistStore(
      store,
      granted ? ['players', 'wallets', 'transactions', 'purchases'] : ['players', 'wallets'],
    );
  }
  if (isInfiniteGemPlayer(store, playerId, email)) {
    return { ...wallet, balance: INFINITE_GEM_BALANCE, infinite: true };
  }
  return { ...wallet };
}

export function debitYosWalletAtomic(params: {
  playerId: string;
  displayName?: string;
  email?: string;
  amount: number;
  kind: TransactionKind;
  description: BilingualText;
  idempotencyKey: string;
  actor: string;
  meta?: Record<string, string | number | boolean>;
}): { tx: YosTransactionRecord; wallet: YosWalletRecord; duplicated: boolean } {
  const debitAmount = Math.trunc(params.amount);
  if (debitAmount < 0) throw new Error('INVALID_DEBIT_AMOUNT');
  const store = loadStore();
  const { player, changed } = ensurePlayerAndWallet(store, params.playerId, params.displayName, params.email);
  const granted = ensureOwnerGemGrant(store, player);
  if (granted) {
    persistStore(store, ['players', 'wallets', 'transactions', 'purchases']);
  }
  const result = recordTx(store, {
    playerId: params.playerId,
    kind: params.kind,
    amount: -debitAmount,
    description: params.description,
    idempotencyKey: params.idempotencyKey,
    actor: params.actor,
    meta: params.meta,
  });
  if (!result.duplicated || changed) {
    persistStore(store, ['players', 'wallets', 'transactions']);
  }
  return result;
}

