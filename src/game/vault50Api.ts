import { adminFetch } from '../admin/adminApi';
import type { BilingualText, PlayerEconomySnapshot } from './primeApi';
import type { Vault50SkinDef } from './vault50Catalog';

export interface Vault50CatalogItem extends Vault50SkinDef {
  owned: boolean;
}

export interface Vault50CodeRecord {
  id: string;
  code: string;
  codeLabel: string;
  skinId: string;
  assignedPlayerId: string | null;
  assignedDisplayName: string | null;
  maxUses: number;
  usesUsed: number;
  status: 'active' | 'redeemed' | 'expired' | 'revoked';
  disabled: boolean;
  batchId: string;
  createdAt: string;
  expiresAt: string;
  createdBy: string;
  mailDeliveredAt: string | null;
  lastRedeemedAt: string | null;
  lastRedeemedBy: string | null;
}

export interface Vault50RedemptionRecord {
  id: string;
  codeId: string;
  code: string;
  skinId: string;
  playerId: string;
  displayName: string;
  redeemedAt: string;
  ipMasked: string;
}

export interface AdminVault50OverviewPayload {
  stats: {
    totalSkins: number;
    totalCodes: number;
    activeCodes: number;
    redeemedCodes: number;
    expiredCodes: number;
    revokedCodes: number;
    totalRedemptions: number;
  };
  skins: Vault50SkinDef[];
  codes: Vault50CodeRecord[];
  redemptions: Vault50RedemptionRecord[];
  knownPlayers: Array<{ playerId: string; displayName: string; email?: string; walletBalance: number }>;
  activePartners: Array<{ partnerId: string; playerId: string; displayName: string; levelId: string }>;
  ownerTarget: { playerId: string; partnerId: string; displayName: string; email: string };
}

export class Vault50ApiError extends Error {
  status: number;
  code: string;
  localized: BilingualText;

  constructor(status: number, payload: { error?: string; message?: BilingualText }) {
    super(payload.error || `HTTP_${status}`);
    this.status = status;
    this.code = payload.error || `HTTP_${status}`;
    this.localized = payload.message ?? {
      ar: 'INVALID CODE: كود الخزنة غير صالح.',
      en: 'INVALID CODE: Vault request failed.',
    };
  }
}

async function reqJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Vault50ApiError(res.status, data);
  return data as T;
}

export const vault50Api = {
  getCatalog: (playerId?: string) => {
    const qs = playerId ? `?playerId=${encodeURIComponent(playerId)}` : '';
    return reqJson<{
      totalSkins: number;
      unreleased: boolean;
      codeOnly: boolean;
      skins: Vault50CatalogItem[];
    }>(`/api/vault-50/catalog${qs}`);
  },
  redeemCode: (playerId: string, code: string, displayName?: string) =>
    reqJson<{
      ok: true;
      skin: Vault50SkinDef;
      unlockedCosmeticId: string;
      message: BilingualText;
      economySnapshot: PlayerEconomySnapshot;
    }>('/api/vault-50/redeem', {
      method: 'POST',
      body: JSON.stringify({ playerId, code, displayName }),
    }),

  // Admin
  adminOverview: () => adminFetch<AdminVault50OverviewPayload>('/api/admin/vault-50/overview'),
  adminGenerateSet: (payload: {
    assignedPlayerId?: string | null;
    expiryDays?: number;
    maxUses?: number;
    sendToPartnerMail?: boolean;
  }) =>
    adminFetch<{ ok: boolean; batchId: string; count: number; mailedCount: number }>(
      '/api/admin/vault-50/generate-set',
      { method: 'POST', body: JSON.stringify(payload) },
    ),
  adminGenerate: (payload: {
    skinId: string;
    quantity?: number;
    expiryDays?: number;
    maxUses?: number;
    assignedPlayerId?: string | null;
    sendToPartnerMail?: boolean;
  }) =>
    adminFetch<{ ok: boolean; created: Vault50CodeRecord[]; mailedCount: number }>(
      '/api/admin/vault-50/generate',
      { method: 'POST', body: JSON.stringify(payload) },
    ),
  adminToggleCode: (id: string, disabled?: boolean) =>
    adminFetch<{ ok: boolean; code: Vault50CodeRecord }>(
      `/api/admin/vault-50/${encodeURIComponent(id)}/toggle`,
      { method: 'POST', body: JSON.stringify({ disabled }) },
    ),
};
