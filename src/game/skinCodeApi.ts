import { adminFetch } from '../admin/adminApi';
import type { PlayerEconomySnapshot } from './primeApi';

export interface BilingualText {
  ar: string;
  en: string;
}

export interface MythicSkinCatalogItem {
  slotIndex: number;
  codeLabel: string;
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
  owned?: boolean;
}

export interface MythicSkinCodeRecord {
  id: string;
  code: string;
  codeLabel: string;
  skinId: string;
  rarity: 'mythic' | 'exclusive';
  assignedPlayerId: string | null;
  assignedDisplayName: string | null;
  singleUse: boolean;
  maxUses: number;
  usesUsed: number;
  status: 'active' | 'redeemed' | 'expired' | 'revoked';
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

export interface SkinCodeLookupResponse {
  found: boolean;
  skin: MythicSkinCatalogItem | null;
  codeLabel: string;
  rarity: string;
  status: string;
  expiresAt: string;
  usesUsed: number;
  maxUses: number;
  boundToAccount: boolean;
}

export interface SkinCodeRedeemSuccess {
  ok: true;
  status: 'SUCCESS';
  skin: MythicSkinCatalogItem;
  unlockedCosmeticId: string;
  codeLabel: string;
  message: BilingualText;
  economySnapshot: PlayerEconomySnapshot;
}

export interface AdminSkinCodesOverviewPayload {
  stats: {
    totalSkins: number;
    totalCodes: number;
    activeCodes: number;
    redeemedCodes: number;
    expiredCodes: number;
    revokedCodes: number;
    totalRedemptions: number;
  };
  skins: MythicSkinCatalogItem[];
  codes: MythicSkinCodeRecord[];
  redemptions: SkinCodeRedemptionRecord[];
  knownPlayers: Array<{ playerId: string; displayName: string; email?: string; walletBalance: number }>;
  activePartners: Array<{ partnerId: string; playerId: string; displayName: string; levelId: string }>;
  ownerTarget: { playerId: string; partnerId: string; displayName: string; email: string };
}

export class SkinCodeApiError extends Error {
  status: number;
  code: string;
  label: string;
  localized: BilingualText;
  skin?: MythicSkinCatalogItem;

  constructor(
    status: number,
    payload: { error?: string; status?: string; message?: BilingualText; skin?: MythicSkinCatalogItem },
  ) {
    super(payload.error || `HTTP_${status}`);
    this.status = status;
    this.code = payload.error || `HTTP_${status}`;
    this.label = payload.status || this.code;
    this.localized = payload.message ?? {
      ar: 'INVALID CODE: الكود غير صالح.',
      en: 'INVALID CODE: Request failed.',
    };
    this.skin = payload.skin;
  }
}

async function reqJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new SkinCodeApiError(res.status, data);
  }
  return data as T;
}

export const skinCodeApi = {
  getCatalog: (playerId?: string) => {
    const qs = playerId ? `?playerId=${encodeURIComponent(playerId)}` : '';
    return reqJson<{ skins: MythicSkinCatalogItem[] }>(`/api/skin-codes/catalog${qs}`);
  },
  lookup: (code: string, playerId?: string) =>
    reqJson<SkinCodeLookupResponse>('/api/skin-codes/lookup', {
      method: 'POST',
      body: JSON.stringify({ code, playerId }),
    }),
  redeem: (playerId: string, code: string, displayName?: string) =>
    reqJson<SkinCodeRedeemSuccess>('/api/skin-codes/redeem', {
      method: 'POST',
      body: JSON.stringify({ playerId, code, displayName }),
    }),

  // Admin Mythic Skin Code Manager
  adminOverview: () => adminFetch<AdminSkinCodesOverviewPayload>('/api/admin/skin-codes/overview'),
  adminGenerateSet: (payload: {
    assignedPlayerId?: string | null;
    expiryDays?: number;
    maxUses?: number;
    sendToPartnerMail?: boolean;
  }) =>
    adminFetch<{ ok: boolean; batchId: string; created: MythicSkinCodeRecord[]; mailedCount: number }>(
      '/api/admin/skin-codes/generate-set',
      { method: 'POST', body: JSON.stringify(payload) },
    ),
  adminGenerate: (payload: {
    skinId: string;
    quantity?: number;
    maxUses?: number;
    expiryDays?: number;
    assignedPlayerId?: string | null;
    sendToPartnerMail?: boolean;
  }) =>
    adminFetch<{ ok: boolean; created: MythicSkinCodeRecord[]; mailedCount: number }>(
      '/api/admin/skin-codes/generate',
      { method: 'POST', body: JSON.stringify(payload) },
    ),
  adminToggle: (id: string, disabled?: boolean) =>
    adminFetch<{ ok: boolean; code: MythicSkinCodeRecord }>(
      `/api/admin/skin-codes/${encodeURIComponent(id)}/toggle`,
      { method: 'POST', body: JSON.stringify({ disabled }) },
    ),
  adminReissue: (id: string, payload?: { expiryDays?: number; sendToPartnerMail?: boolean }) =>
    adminFetch<{ ok: boolean; oldCode: MythicSkinCodeRecord; newCode: MythicSkinCodeRecord; mailed: boolean }>(
      `/api/admin/skin-codes/${encodeURIComponent(id)}/reissue`,
      { method: 'POST', body: JSON.stringify(payload ?? {}) },
    ),
  adminSendMail: (id: string) =>
    adminFetch<{ ok: boolean; code: MythicSkinCodeRecord }>(
      `/api/admin/skin-codes/${encodeURIComponent(id)}/send-mail`,
      { method: 'POST' },
    ),
};
