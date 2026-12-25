import { adminFetch } from '../admin/adminApi';
import type { BilingualText, PlayerEconomySnapshot } from './primeApi';

export type YoskiroStyleId =
  | 'yoskiro_forbidden'
  | 'yoskiro_zero'
  | 'yoskiro_dark'
  | 'yoskiro_emperor';

export interface YoskiroConfig {
  enabled: boolean;
  eventActive: boolean;
  releaseDate: string;
  vaultDropRatePercent: number;
  vaultCooldownSec: number;
  enabledStyles: YoskiroStyleId[];
  enabledCosmetics: string[];
  updatedAt: string;
}

export interface YoskiroStyleMeta {
  id: YoskiroStyleId;
  name: BilingualText;
  subtitle: BilingualText;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  glowColor: string;
  enabled?: boolean;
}

export interface YoskiroCosmeticMeta {
  id: string;
  slot: 'skin' | 'backbling' | 'pickaxe' | 'glider' | 'emote' | 'wrap';
  name: BilingualText;
  description: BilingualText;
  accentColor: string;
  enabled?: boolean;
  owned?: boolean;
}

export interface YoskiroOverviewPayload {
  rarity: string;
  classification: string;
  config: YoskiroConfig;
  styles: YoskiroStyleMeta[];
  collection: YoskiroCosmeticMeta[];
  ownerCount: number;
  totalVaultRolls: number;
  player: {
    ownsSkin: boolean;
    ownedCosmeticIds: string[];
    rollCount: number;
    nextRollAtMs: number;
  };
  disclosure: {
    vaultDropRatePercent: number;
    oddsFraction: string;
    randomPurchaseRequired: boolean;
    combatAdvantage: boolean;
    hitboxBalanced: { radius: number; height: number };
    alternativePaths: Array<{
      id: string;
      title: BilingualText;
      detail: BilingualText;
    }>;
  };
}

export interface YoskiroVaultRollResponse {
  ok: true;
  won: boolean;
  rollValue: number;
  scale: number;
  threshold: number;
  dropRatePercent: number;
  nextRollAtMs: number;
  unlockedCosmeticIds: string[];
  ownerCount: number;
  totalVaultRolls: number;
  economySnapshot: PlayerEconomySnapshot | null;
  message: BilingualText;
}

export interface YoskiroRedeemResponse {
  ok: true;
  unlockedCosmeticIds: string[];
  grantMode: 'full_collection' | 'skin_only';
  ownerCount: number;
  message: BilingualText;
  economySnapshot: PlayerEconomySnapshot | null;
}

export interface YoskiroOwnerRecord {
  playerId: string;
  displayName: string;
  source: 'code' | 'admin_grant' | 'vault_001' | 'event_reward';
  cosmeticIds: string[];
  unlockedAt: string;
}

export interface YoskiroCodeRecord {
  id: string;
  code: string;
  grantMode: 'full_collection' | 'skin_only';
  assignedPlayerId: string | null;
  assignedDisplayName: string | null;
  maxUses: number;
  usesUsed: number;
  status: 'active' | 'redeemed' | 'expired' | 'revoked';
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

export interface AdminYoskiroOverviewPayload {
  config: YoskiroConfig;
  styles: YoskiroStyleMeta[];
  collection: YoskiroCosmeticMeta[];
  stats: {
    realOwners: number;
    activeCodes: number;
    redeemedCodes: number;
    totalCodes: number;
    totalRedemptions: number;
    totalVaultRolls: number;
    vaultWins: number;
  };
  owners: YoskiroOwnerRecord[];
  codes: YoskiroCodeRecord[];
  redemptions: YoskiroRedemptionRecord[];
  knownPlayers: Array<{ playerId: string; displayName: string; email?: string; walletBalance: number }>;
  activePartners: Array<{ partnerId: string; playerId: string; displayName: string; levelId: string }>;
  ownerTarget: { playerId: string; partnerId: string; displayName: string; email: string };
}

export class YoskiroApiError extends Error {
  status: number;
  code: string;
  localized: BilingualText;
  waitSec?: number;

  constructor(
    status: number,
    payload: { error?: string; message?: BilingualText; waitSec?: number },
  ) {
    super(payload.error || `HTTP_${status}`);
    this.status = status;
    this.code = payload.error || `HTTP_${status}`;
    this.localized = payload.message ?? {
      ar: 'تعذّر تنفيذ الطلب.',
      en: 'Request failed.',
    };
    this.waitSec = payload.waitSec;
  }
}

async function reqJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new YoskiroApiError(res.status, data);
  }
  return data as T;
}

export const yoskiroApi = {
  getOverview: (playerId?: string) => {
    const qs = playerId ? `?playerId=${encodeURIComponent(playerId)}` : '';
    return reqJson<YoskiroOverviewPayload>(`/api/yoskiro/overview${qs}`);
  },
  redeemCode: (playerId: string, code: string, displayName?: string) =>
    reqJson<YoskiroRedeemResponse>('/api/yoskiro/redeem', {
      method: 'POST',
      body: JSON.stringify({ playerId, code, displayName }),
    }),
  openVaultTrial: (playerId: string, displayName?: string) =>
    reqJson<YoskiroVaultRollResponse>('/api/yoskiro/vault-open', {
      method: 'POST',
      body: JSON.stringify({ playerId, displayName }),
    }),

  // Admin
  adminOverview: () => adminFetch<AdminYoskiroOverviewPayload>('/api/admin/yoskiro/overview'),
  adminUpdateConfig: (payload: Partial<YoskiroConfig>) =>
    adminFetch<{ ok: boolean; config: YoskiroConfig }>('/api/admin/yoskiro/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  adminGrant: (payload: {
    playerId: string;
    displayName?: string;
    grantMode: 'full_collection' | 'skin_only';
  }) =>
    adminFetch<{ ok: boolean; grantedCosmetics: string[]; alreadyOwnedAll: boolean; ownerCount: number }>(
      '/api/admin/yoskiro/grant',
      { method: 'POST', body: JSON.stringify(payload) },
    ),
  adminGenerateCode: (payload: {
    grantMode: 'full_collection' | 'skin_only';
    assignedPlayerId?: string | null;
    expiryDays?: number;
    maxUses?: number;
    sendToPartnerMail?: boolean;
  }) =>
    adminFetch<{ ok: boolean; code: YoskiroCodeRecord; mailed: boolean }>(
      '/api/admin/yoskiro/codes/generate',
      { method: 'POST', body: JSON.stringify(payload) },
    ),
  adminToggleCode: (id: string, disabled?: boolean) =>
    adminFetch<{ ok: boolean; code: YoskiroCodeRecord }>(
      `/api/admin/yoskiro/codes/${encodeURIComponent(id)}/toggle`,
      { method: 'POST', body: JSON.stringify({ disabled }) },
    ),
};
