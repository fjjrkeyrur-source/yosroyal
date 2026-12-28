import { adminFetch } from '../admin/adminApi';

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

export function formatYosGems(balance: number, infinite?: boolean): string {
  if (infinite) return '∞';
  return (balance ?? 0).toLocaleString();
}

export interface YosTransactionRecord {
  id: string;
  txRef: string;
  playerId: string;
  kind:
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
  amount: number;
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
  lastClaimDate?: string;
  claimedDays: number[];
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

export interface EconomyCatalog {
  packages: YosGemPackage[];
  tiers: PrimeTierDef[];
  benefits: PrimeBenefitDef[];
  shopItems: EconomyShopItem[];
  dailyTrack: DailyRewardDef[];
  localSandboxEnabled: boolean;
}

export interface PlayerEconomySnapshot {
  player: EconPlayerRecord;
  wallet: YosWalletRecord;
  membership: PrimeMembershipRecord | null;
  activeTier: PrimeTierDef | null;
  daysRemaining: number;
  expiringSoon: boolean;
  canClaimMonthly: boolean;
  dailyState: DailyRewardTrackState;
  canClaimDaily: boolean;
  unlockedCosmetics: string[];
  pendingGiftsCount?: number;
  transactions: YosTransactionRecord[];
  purchases: PurchaseRecord[];
  payments: SubscriptionPaymentRecord[];
  localSandboxEnabled?: boolean;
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

export interface GiftRecipientCandidate {
  playerId: string;
  displayName: string;
  emailHint?: string;
}

export interface AdminEconomyOverview {
  stats: {
    totalPlayers: number;
    totalGemsInCirculation: number;
    activePrimeCount: number;
    byTier: Record<PrimeTierId, number>;
    totalTransactions: number;
    totalPurchases: number;
    anomaliesCount: number;
  };
  players: Array<
    EconPlayerRecord & {
      wallet: YosWalletRecord | null;
      membership: PrimeMembershipRecord | null;
    }
  >;
  packages: YosGemPackage[];
  tiers: PrimeTierDef[];
  benefits: PrimeBenefitDef[];
  shopItems: EconomyShopItem[];
  transactions: YosTransactionRecord[];
  anomalies: YosTransactionRecord[];
  purchases: PurchaseRecord[];
  payments: SubscriptionPaymentRecord[];
}

export class EconomyApiError extends Error {
  status: number;
  code: string;
  requiredTier?: PrimeTierId;

  constructor(status: number, code: string, requiredTier?: PrimeTierId) {
    super(code);
    this.status = status;
    this.code = code;
    this.requiredTier = requiredTier;
  }
}

async function econFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(url, { ...init, headers, credentials: 'include' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new EconomyApiError(res.status, data.error || `HTTP_${res.status}`, data.requiredTier);
  }
  return data as T;
}

export const PRIME_TIER_RANK: Record<PrimeTierId, number> = {
  silver: 1,
  gold: 2,
  diamond: 3,
  god: 4,
};

export const PRIME_TIER_STYLE: Record<
  PrimeTierId,
  { border: string; badgeBg: string; badgeText: string; glow: string; label: string }
> = {
  silver: {
    border: 'border-slate-300/70 shadow-[0_0_24px_rgba(203,213,225,0.22)]',
    badgeBg: 'bg-gradient-to-r from-slate-200 to-slate-400',
    badgeText: 'text-slate-950',
    glow: 'from-slate-400/20 via-slate-200/10 to-transparent',
    label: 'PRIME SILVER',
  },
  gold: {
    border: 'border-amber-400/80 shadow-[0_0_30px_rgba(250,204,21,0.3)]',
    badgeBg: 'bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500',
    badgeText: 'text-slate-950',
    glow: 'from-amber-400/25 via-yellow-300/10 to-transparent',
    label: 'PRIME GOLD',
  },
  diamond: {
    border: 'border-cyan-300/80 shadow-[0_0_32px_rgba(34,211,238,0.35)]',
    badgeBg: 'bg-gradient-to-r from-cyan-300 via-sky-400 to-purple-400',
    badgeText: 'text-slate-950',
    glow: 'from-cyan-400/25 via-purple-400/15 to-transparent',
    label: 'PRIME DIAMOND',
  },
  god: {
    border: 'border-yellow-300/90 shadow-[0_0_40px_rgba(250,204,21,0.45),0_0_20px_rgba(168,85,247,0.4)]',
    badgeBg: 'bg-gradient-to-r from-yellow-300 via-amber-400 to-purple-500',
    badgeText: 'text-slate-950',
    glow: 'from-yellow-400/30 via-purple-500/20 to-transparent',
    label: 'GOD PRIME',
  },
};

export const primeApi = {
  getCatalog: () => econFetch<EconomyCatalog>('/api/economy/catalog'),

  getMe: (playerId: string, displayName?: string, email?: string) => {
    const qs = new URLSearchParams({ playerId });
    if (displayName) qs.set('displayName', displayName);
    if (email) qs.set('email', email);
    return econFetch<PlayerEconomySnapshot>(`/api/economy/me?${qs.toString()}`);
  },

  sandboxTopup: (playerId: string, packageId: string, idempotencyKey?: string) =>
    econFetch<{ ok: boolean; duplicated?: boolean; tx: YosTransactionRecord; wallet: YosWalletRecord; snapshot: PlayerEconomySnapshot }>(
      '/api/economy/wallet/sandbox-topup',
      {
        method: 'POST',
        body: JSON.stringify({ playerId, packageId, idempotencyKey }),
      },
    ),

  purchaseItem: (body: {
    playerId: string;
    shopItemId: string;
    recipientPlayerId?: string;
    idempotencyKey?: string;
  }) =>
    econFetch<{
      ok: boolean;
      duplicated?: boolean;
      purchase: PurchaseRecord;
      tx?: YosTransactionRecord;
      unlockedCosmeticIds?: string[];
      snapshot: PlayerEconomySnapshot;
    }>('/api/economy/shop/purchase', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  subscribePrime: (body: {
    playerId: string;
    tierId: PrimeTierId;
    billingCycle: BillingCycle;
    autoRenew?: boolean;
    idempotencyKey?: string;
  }) =>
    econFetch<{
      ok: boolean;
      duplicated?: boolean;
      payment: SubscriptionPaymentRecord;
      membership?: PrimeMembershipRecord;
      unlockedCosmeticIds?: string[];
      snapshot: PlayerEconomySnapshot;
    }>('/api/economy/prime/subscribe', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  setAutoRenew: (playerId: string, autoRenew: boolean) =>
    econFetch<{ ok: boolean; membership: PrimeMembershipRecord; snapshot: PlayerEconomySnapshot }>(
      '/api/economy/prime/auto-renew',
      {
        method: 'POST',
        body: JSON.stringify({ playerId, autoRenew }),
      },
    ),

  claimMonthlyStipend: (playerId: string) =>
    econFetch<{ ok: boolean; stipend: number; tx: YosTransactionRecord; snapshot: PlayerEconomySnapshot }>(
      '/api/economy/prime/claim-monthly',
      {
        method: 'POST',
        body: JSON.stringify({ playerId }),
      },
    ),

  claimDailyReward: (playerId: string) =>
    econFetch<{
      ok: boolean;
      day: number;
      gemsEarned: number;
      xpEarned: number;
      hasPrime: boolean;
      unlockedCosmeticIds: string[];
      tx: YosTransactionRecord;
      snapshot: PlayerEconomySnapshot;
    }>('/api/economy/daily/claim', {
      method: 'POST',
      body: JSON.stringify({ playerId }),
    }),

  getGiftsMe: (playerId: string, displayName?: string, email?: string) => {
    const qs = new URLSearchParams({ playerId });
    if (displayName) qs.set('displayName', displayName);
    if (email) qs.set('email', email);
    return econFetch<{ incoming: YosGiftRecord[]; sent: YosGiftRecord[]; pendingCount: number }>(
      `/api/economy/gifts/me?${qs.toString()}`,
    );
  },

  searchGiftRecipients: (q: string, excludePlayerId?: string) => {
    const qs = new URLSearchParams();
    if (q) qs.set('q', q);
    if (excludePlayerId) qs.set('excludePlayerId', excludePlayerId);
    return econFetch<{ recipients: GiftRecipientCandidate[] }>(`/api/economy/gifts/recipients?${qs.toString()}`);
  },

  sendGift: (body: {
    playerId: string;
    senderName: string;
    senderEmail?: string;
    recipientQuery: string;
    giftType: GiftKind;
    shopItemId?: string;
    cosmeticId?: string;
    rarity?: string;
    itemNameAr?: string;
    itemNameEn?: string;
    gemsAmount?: number;
    primeTierId?: PrimeTierId;
    wrapTheme?: GiftWrapTheme;
    message?: string;
    idempotencyKey?: string;
  }) =>
    econFetch<{ ok: boolean; duplicated?: boolean; gift: YosGiftRecord; snapshot: PlayerEconomySnapshot }>(
      '/api/economy/gifts/send',
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    ),

  claimGift: (body: { playerId: string; giftId: string; email?: string }) =>
    econFetch<{
      ok: boolean;
      alreadyClaimed?: boolean;
      gift: YosGiftRecord;
      unlockedCosmeticIds: string[];
      gemsGranted: number;
      primeTierId?: PrimeTierId;
      snapshot: PlayerEconomySnapshot;
    }>('/api/economy/gifts/claim', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  claimAllGifts: (body: { playerId: string; email?: string }) =>
    econFetch<{
      ok: boolean;
      claimedCount: number;
      unlockedCosmeticIds: string[];
      gemsGranted: number;
      snapshot: PlayerEconomySnapshot;
    }>('/api/economy/gifts/claim-all', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};

export const adminPrimeApi = {
  getOverview: () => adminFetch<AdminEconomyOverview>('/api/admin/economy/overview'),

  adjustWallet: (body: { playerId: string; mode: 'delta' | 'set'; amount: number; reason: string }) =>
    adminFetch<{ ok: boolean; tx: YosTransactionRecord; wallet: YosWalletRecord }>(
      '/api/admin/economy/wallet/adjust',
      { method: 'POST', body: JSON.stringify(body) },
    ),

  bulkGrant: (body: { amount: number; reason: string; confirmed: boolean }) =>
    adminFetch<{ ok: boolean; count: number; amount: number }>('/api/admin/economy/wallet/bulk-grant', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  manageMembership: (body: {
    playerId: string;
    action: 'grant' | 'trial' | 'extend' | 'revoke' | 'cancel';
    tierId: PrimeTierId;
    days: number;
    reason: string;
  }) =>
    adminFetch<{ ok: boolean; membership: PrimeMembershipRecord | null }>('/api/admin/economy/prime/membership', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updatePackage: (
    id: string,
    body: { gems?: number; bonusGems?: number; priceUsd?: number; enabled?: boolean; seasonal?: boolean },
  ) =>
    adminFetch<{ ok: boolean; package: YosGemPackage }>(`/api/admin/economy/packages/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  updateTier: (
    id: PrimeTierId,
    body: {
      monthlyGemsPrice?: number;
      yearlyGemsPrice?: number;
      monthlyGemStipend?: number;
      durationDaysMonthly?: number;
      enabled?: boolean;
    },
  ) =>
    adminFetch<{ ok: boolean; tier: PrimeTierDef }>(`/api/admin/economy/tiers/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  addBenefit: (body: { titleAr: string; titleEn: string; descAr: string; descEn: string; minTier: PrimeTierId }) =>
    adminFetch<{ ok: boolean; benefit: PrimeBenefitDef }>('/api/admin/economy/benefits', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  deleteBenefit: (id: string) =>
    adminFetch<{ ok: boolean }>(`/api/admin/economy/benefits/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};
