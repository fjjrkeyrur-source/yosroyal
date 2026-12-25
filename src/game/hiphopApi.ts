import type { BilingualText, PlayerEconomySnapshot } from './primeApi';
import { adminFetch } from '../admin/adminApi';

export type HipHopStyleId =
  | 'hiphop_god'
  | 'hiphop_ice'
  | 'hiphop_fire'
  | 'hiphop_toxic'
  | 'hiphop_chrome';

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

export interface HipHopPublicConfig {
  enabled: boolean;
  rarity: 'exclusive' | 'mythic' | 'legendary';
  price: number;
  shopPublished: boolean;
  battlePassTier: number | null;
  enabledStyles: HipHopStyleId[];
  enabledCosmetics: string[];
}

export interface HipHopAdminConfig extends HipHopPublicConfig {
  shopScheduleStart: string;
  shopScheduleEnd: string;
  updatedAt: string;
}

export interface HipHopOverviewPayload {
  config: HipHopPublicConfig;
  styles: HipHopStyleMeta[];
  collection: HipHopCosmeticMeta[];
  stats: {
    totalOwners: number;
    activeCodes: number;
  };
  player: {
    ownsSkin: boolean;
    ownedCosmeticIds: string[];
  };
  sampleCodeTemplate: string;
}

export interface HipHopRedeemResponse {
  ok: boolean;
  unlockedCosmeticIds: string[];
  grantMode: 'full_collection' | 'skin_only';
  ownerCount: number;
  message: BilingualText;
  economySnapshot: PlayerEconomySnapshot;
}

export interface HipHopCodeRecord {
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

export interface HipHopOwnerRecord {
  playerId: string;
  displayName: string;
  source: 'code' | 'admin_grant' | 'battle_pass' | 'shop';
  cosmeticIds: string[];
  unlockedAt: string;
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

export interface AdminHipHopOverviewPayload {
  config: HipHopAdminConfig;
  styles: HipHopStyleMeta[];
  collection: HipHopCosmeticMeta[];
  stats: {
    realOwners: number;
    activeCodes: number;
    redeemedCodes: number;
    totalCodes: number;
    totalRedemptions: number;
  };
  owners: HipHopOwnerRecord[];
  codes: HipHopCodeRecord[];
  redemptions: HipHopRedemptionRecord[];
  knownPlayers: Array<{ playerId: string; displayName: string; email?: string }>;
  activePartners: Array<{ partnerId: string; playerId: string; displayName: string; levelId: string }>;
  ownerTarget: { playerId: string; displayName: string; email: string };
}

export class HipHopApiError extends Error {
  status: number;
  code: string;
  localizedMessage?: BilingualText;

  constructor(status: number, code: string, msg?: string, localizedMessage?: BilingualText) {
    super(msg || code);
    this.status = status;
    this.code = code;
    this.localizedMessage = localizedMessage;
  }
}

async function req<T>(url: string, opts?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((opts?.headers as Record<string, string> | undefined) ?? {}),
  };
  const res = await fetch(url, {
    credentials: 'include',
    ...opts,
    headers,
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const loc =
      data.message && typeof data.message === 'object'
        ? (data.message as BilingualText)
        : undefined;
    throw new HipHopApiError(
      res.status,
      String(data.error || 'HIPHOP_ERROR'),
      loc?.en || String(data.error || 'Request failed'),
      loc,
    );
  }
  return data as T;
}

export const hiphopApi = {
  getOverview(playerId: string): Promise<HipHopOverviewPayload> {
    const q = new URLSearchParams({ playerId });
    return req<HipHopOverviewPayload>(`/api/hiphop/overview?${q.toString()}`);
  },

  redeemCode(payload: {
    code: string;
    playerId: string;
    displayName: string;
  }): Promise<HipHopRedeemResponse> {
    return req<HipHopRedeemResponse>('/api/hiphop/redeem', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  adminOverview(): Promise<AdminHipHopOverviewPayload> {
    return adminFetch<AdminHipHopOverviewPayload>('/api/admin/hiphop/overview');
  },

  adminUpdateConfig(patch: {
    enabled?: boolean;
    rarity?: 'exclusive' | 'mythic' | 'legendary';
    price?: number;
    shopPublished?: boolean;
    shopScheduleStart?: string;
    shopScheduleEnd?: string;
    battlePassTier?: number | null;
    enabledStyles?: HipHopStyleId[];
    enabledCosmetics?: string[];
  }): Promise<{ ok: boolean; config: HipHopAdminConfig }> {
    return adminFetch('/api/admin/hiphop/config', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  },

  adminGrant(payload: {
    playerId: string;
    displayName?: string;
    grantMode: 'full_collection' | 'skin_only';
  }): Promise<{ ok: boolean; grantedCosmetics: string[]; alreadyOwnedAll: boolean; ownerCount: number }> {
    return adminFetch('/api/admin/hiphop/grant', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  adminGenerateCode(payload: {
    grantMode: 'full_collection' | 'skin_only';
    assignedPlayerId?: string | null;
    expiryDays: number;
    maxUses: number;
    sendToPartnerMail: boolean;
  }): Promise<{ ok: boolean; code: HipHopCodeRecord; mailed: boolean }> {
    return adminFetch('/api/admin/hiphop/codes/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  adminToggleCode(
    id: string,
    disabled?: boolean,
  ): Promise<{ ok: boolean; code: HipHopCodeRecord }> {
    return adminFetch(`/api/admin/hiphop/codes/${encodeURIComponent(id)}/toggle`, {
      method: 'POST',
      body: JSON.stringify({ disabled }),
    });
  },
};
