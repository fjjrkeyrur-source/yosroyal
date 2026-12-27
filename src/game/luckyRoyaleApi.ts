import { adminFetch } from '../admin/adminApi';
import type { BilingualText, PlayerEconomySnapshot, YosWalletRecord } from './primeApi';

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

export interface LuckRewardView {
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
  sectorIndex: number;
  weight: number;
  probabilityPercent: number;
}

export interface LuckWheelView {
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
  effectiveSinglePriceGems: number;
  effectiveTenPlusOnePriceGems: number;
  ticketPriceGems: number;
  discountPercent: number;
  pityGuaranteedAt: number;
  pityTargetRarity: LuckRarity;
  bonusPerTenSpins: number;
  allowFreeSpin: boolean;
  published: boolean;
  eventId?: string;
  sortOrder: number;
  rewards: LuckRewardView[];
  totalWeight: number;
}

export interface LuckEventView {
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
  isLive: boolean;
  isExpired: boolean;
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
  slot: LuckRewardView['slot'];
  amount: number;
  wasDuplicate: boolean;
  tokensEarned: number;
  sectorIndex: number;
  isGrandPrize: boolean;
  usedFreeSpin: boolean;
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

export interface EvoVaultItem {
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
    fxTag: string;
  }>;
  enabled: boolean;
}

export interface LuckMission {
  id: string;
  title: BilingualText;
  progress: number;
  target: number;
  rewardTokens: number;
  rewardTickets: number;
  claimed: boolean;
}

export interface ExchangeTransactionRecord {
  id: string;
  playerId: string;
  kind: string;
  tokensDelta: number;
  balanceAfter: number;
  evoMatDelta: number;
  ticketsDelta: number;
  magicCubesDelta?: number;
  cubeFragmentsDelta?: number;
  description: BilingualText;
  createdAt: string;
}

export interface LuckPlayerProfile {
  totalSpins: number;
  totalRewards: number;
  mythicItemsWon: number;
  legendaryItemsWon: number;
  duplicateRewards: number;
  exchangeTokens: number;
  freeTickets: number;
  evoMaterials: number;
  magicCubes: number;
  cubeFragments: number;
  pityCounters: Record<string, number>;
  dailyFreeSpinAvailable: boolean;
  dailyLoginAvailable: boolean;
  weeklyRewardAvailable: boolean;
  loginStreak: number;
  spinsToday: number;
  claimedMissionIds: string[];
  bestReward: LuckHistoryEntry | null;
  recentWins: LuckHistoryEntry[];
  inventory: {
    playerId: string;
    cosmeticIds: string[];
    evoMaterials: number;
    killEffects: string[];
    evoLevels: Record<string, number>;
  };
  exchangeTransactions: ExchangeTransactionRecord[];
}

export interface LuckCatalogPayload {
  wheels: LuckWheelView[];
  events: LuckEventView[];
  exchangeCatalog: ExchangeCatalogItem[];
  magicCubeCatalog: MagicCubeCatalogItem[];
  evoItems: EvoVaultItem[];
  duplicateTokenValues: Record<LuckRarity, number>;
}

export interface LuckSpinResponse {
  ok: boolean;
  duplicated?: boolean;
  spin: {
    id: string;
    wheelId: string;
    mode: 'single' | 'ten_plus_one' | 'free';
    totalSpins: number;
    costGems: number;
    ticketsUsed: number;
    createdAt: string;
  };
  results: LuckHistoryEntry[];
  totalTokensEarned: number;
  totalEvoMatEarned: number;
  totalTicketsEarned: number;
  totalMagicCubesEarned?: number;
  totalCubeFragmentsEarned?: number;
  unlockedCosmeticIds: string[];
  wallet: YosWalletRecord;
  economySnapshot: PlayerEconomySnapshot;
  profile: LuckPlayerProfile;
  missions: LuckMission[];
}

export interface AdminLuckOverview {
  stats: {
    totalWheels: number;
    publishedWheels: number;
    totalRewards: number;
    totalSpins: number;
    totalSpinOrders: number;
    totalGemsSpent: number;
    mythicDrops: number;
    activeEvents: number;
    totalTokensInCirculation: number;
  };
  wheels: LuckWheelView[];
  events: LuckEventView[];
  exchangeCatalog: ExchangeCatalogItem[];
  evoItems: EvoVaultItem[];
  recentSpins: Array<{
    id: string;
    playerId: string;
    wheelId: string;
    mode: string;
    totalSpins: number;
    costGems: number;
    ticketsUsed: number;
    createdAt: string;
  }>;
  recentHistory: LuckHistoryEntry[];
  recentExchangeTx: ExchangeTransactionRecord[];
}

export const RARITY_META: Record<
  LuckRarity,
  { ar: string; en: string; color: string; bg: string; border: string; glow: string }
> = {
  common: { ar: 'عادي', en: 'COMMON', color: '#cbd5e1', bg: 'rgba(100,116,139,0.22)', border: '#64748b', glow: 'rgba(148,163,184,0.25)' },
  uncommon: { ar: 'غير شائع', en: 'UNCOMMON', color: '#4ade80', bg: 'rgba(34,197,94,0.18)', border: '#22c55e', glow: 'rgba(34,197,94,0.38)' },
  rare: { ar: 'نادر', en: 'RARE', color: '#38bdf8', bg: 'rgba(14,165,233,0.18)', border: '#0ea5e9', glow: 'rgba(56,189,248,0.4)' },
  epic: { ar: 'ملحمي', en: 'EPIC', color: '#c084fc', bg: 'rgba(168,85,247,0.22)', border: '#a855f7', glow: 'rgba(168,85,247,0.45)' },
  legendary: { ar: 'أسطوري', en: 'LEGENDARY', color: '#facc15', bg: 'rgba(245,158,11,0.22)', border: '#f59e0b', glow: 'rgba(250,204,21,0.52)' },
  mythic: { ar: 'ميثيك', en: 'MYTHIC', color: '#f472b6', bg: 'rgba(236,72,153,0.24)', border: '#ec4899', glow: 'rgba(236,72,153,0.55)' },
  ultra_mythic: { ar: 'ألترا ميثيك', en: 'ULTRA MYTHIC', color: '#fb7185', bg: 'rgba(239,68,68,0.28)', border: '#ef4444', glow: 'rgba(239,68,68,0.68)' },
  evo: { ar: 'EVO متطور', en: 'EVO REWARD', color: '#34d399', bg: 'rgba(16,185,129,0.24)', border: '#10b981', glow: 'rgba(16,185,129,0.62)' },
};

export class LuckRoyaleApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

async function lrFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(url, { ...init, headers, credentials: 'include' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new LuckRoyaleApiError(res.status, data.error || `HTTP_${res.status}`);
  }
  return data as T;
}

export const luckyRoyaleApi = {
  getCatalog: () => lrFetch<LuckCatalogPayload>('/api/lucky-royale/catalog'),

  getMe: (playerId: string, displayName?: string, email?: string) => {
    const qs = new URLSearchParams({ playerId });
    if (displayName) qs.set('displayName', displayName);
    if (email) qs.set('email', email);
    return lrFetch<{ wallet: YosWalletRecord; profile: LuckPlayerProfile; missions: LuckMission[] }>(
      `/api/lucky-royale/me?${qs.toString()}`,
    );
  },

  spin: (body: {
    playerId: string;
    displayName?: string;
    email?: string;
    wheelId: string;
    mode: 'single' | 'ten_plus_one' | 'free';
    useTicket?: boolean;
    ownedCosmetics: string[];
    idempotencyKey: string;
  }) =>
    lrFetch<LuckSpinResponse>('/api/lucky-royale/spin', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  buyTickets: (body: {
    playerId: string;
    displayName?: string;
    email?: string;
    wheelId: string;
    quantity: number;
    idempotencyKey: string;
  }) =>
    lrFetch<{
      ok: boolean;
      quantity: number;
      totalGems: number;
      wallet: YosWalletRecord;
      economySnapshot: PlayerEconomySnapshot;
      profile: LuckPlayerProfile;
    }>('/api/lucky-royale/tickets/buy', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  exchange: (body: {
    playerId: string;
    displayName?: string;
    email?: string;
    itemId: string;
    idempotencyKey: string;
  }) =>
    lrFetch<{
      ok: boolean;
      item: ExchangeCatalogItem;
      unlockedCosmeticIds: string[];
      profile: LuckPlayerProfile;
      economySnapshot: PlayerEconomySnapshot;
    }>('/api/lucky-royale/exchange', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  craftMagicCube: (body: {
    playerId: string;
    count?: number;
    idempotencyKey?: string;
  }) =>
    lrFetch<{
      ok: boolean;
      craftedCount: number;
      profile: LuckPlayerProfile;
    }>('/api/lucky-royale/magic-cube/craft', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  exchangeMagicCube: (body: {
    playerId: string;
    displayName?: string;
    email?: string;
    itemId: string;
    ownedCosmetics?: string[];
    idempotencyKey: string;
  }) =>
    lrFetch<{
      ok: boolean;
      item: MagicCubeCatalogItem;
      unlockedCosmeticIds: string[];
      profile: LuckPlayerProfile;
      economySnapshot: PlayerEconomySnapshot;
    }>('/api/lucky-royale/magic-cube/exchange', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  upgradeEvo: (playerId: string, evoId: string) =>
    lrFetch<{ ok: boolean; newLevel: number; profile: LuckPlayerProfile }>('/api/lucky-royale/evo/upgrade', {
      method: 'POST',
      body: JSON.stringify({ playerId, evoId }),
    }),

  claimDaily: (body: { playerId: string; kind: 'login' | 'weekly' | 'mission'; missionId?: string }) =>
    lrFetch<{
      ok: boolean;
      tokensAdded: number;
      ticketsAdded: number;
      evoAdded: number;
      profile: LuckPlayerProfile;
      missions: LuckMission[];
    }>('/api/lucky-royale/daily/claim', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};

export const adminLuckApi = {
  getOverview: () => adminFetch<AdminLuckOverview>('/api/admin/lucky-royale/overview'),

  createWheel: (body: Record<string, unknown>) =>
    adminFetch<{ ok: boolean; wheel: LuckWheelView }>('/api/admin/lucky-royale/wheels', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateWheel: (id: string, body: Record<string, unknown>) =>
    adminFetch<{ ok: boolean; wheel: LuckWheelView }>(`/api/admin/lucky-royale/wheels/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  addReward: (body: Record<string, unknown>) =>
    adminFetch<{ ok: boolean; reward: LuckRewardView; weight: number }>('/api/admin/lucky-royale/rewards', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateReward: (id: string, body: Record<string, unknown>) =>
    adminFetch<{ ok: boolean; reward: LuckRewardView }>(`/api/admin/lucky-royale/rewards/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  deleteReward: (id: string) =>
    adminFetch<{ ok: boolean }>(`/api/admin/lucky-royale/rewards/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  saveEvent: (body: Record<string, unknown>) =>
    adminFetch<{ ok: boolean; event: LuckEventView }>('/api/admin/lucky-royale/events', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateExchangeItem: (id: string, body: { tokenPrice?: number; enabled?: boolean }) =>
    adminFetch<{ ok: boolean; item: ExchangeCatalogItem }>(`/api/admin/lucky-royale/exchange/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  adjustPlayer: (body: { playerId: string; tokensDelta: number; ticketsDelta: number; evoDelta: number; reason: string }) =>
    adminFetch<{ ok: boolean; profile: LuckPlayerProfile }>('/api/admin/lucky-royale/player/adjust', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};
