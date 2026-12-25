import { adminFetch } from '../admin/adminApi';
import type { PlayerEconomySnapshot } from './primeApi';

export type PartnerType = 'creator' | 'developer';
export type PartnerLevelId = 'partner' | 'pro' | 'elite' | 'legend' | 'god';
export type PartnerPlatform = 'YouTube' | 'TikTok' | 'Twitch' | 'Facebook' | 'Instagram' | 'GitHub' | 'Portfolio';
export type PartnerStatus = 'active' | 'suspended' | 'revoked';

export interface PartnerBilingual {
  ar: string;
  en: string;
}

export interface PartnerRoleDef {
  id: PartnerLevelId;
  rank: number;
  title: PartnerBilingual;
  badgeColor: string;
  accentColor: string;
  minQualifiedHours: number;
  minMissionsCompleted: number;
  bonusGemsMultiplier: number;
  perks: PartnerBilingual[];
  requirement: PartnerBilingual;
}

export interface PartnerBadgePublic {
  partnerId: string;
  playerId: string;
  displayName: string;
  badgeName: 'Y GOLD PARTNER';
  levelId: PartnerLevelId;
  partnerType: PartnerType;
  verified: boolean;
  grantedAt: string;
  achievements: PartnerBilingual[];
}

export interface PartnerRecord {
  partnerId: string;
  playerId: string;
  displayName: string;
  partnerType: PartnerType;
  levelId: PartnerLevelId;
  status: PartnerStatus;
  verified: boolean;
  goldenBadgeGranted: boolean;
  platform: PartnerPlatform;
  channelUrl: string;
  bio: string;
  approvedAt: string;
  approvedBy: string;
  totalQualifiedMs: number;
  totalGemsEarned: number;
  totalCyclesCompleted: number;
  totalMissionsCompleted: number;
  codesReceivedCount: number;
  codesRedeemedCount: number;
  lastActivityAt: string | null;
  lastCampaignMailAt: string | null;
  achievements: PartnerBilingual[];
  suspiciousFlags: string[];
  updatedAt: string;
  activeCycle?: PartnerRewardCycle | null;
}

export interface PartnerApplication {
  id: string;
  applicationCode: string;
  playerId: string;
  displayName: string;
  partnerType: PartnerType;
  platform: PartnerPlatform;
  channelUrl: string;
  audienceOrProjects: string;
  reason: string;
  ownershipProof: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewNote: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface PartnerRewardCycle {
  id: string;
  partnerId: string;
  playerId: string;
  cycleNumber: number;
  startedAt: string;
  targetMs: number;
  qualifiedMs: number;
  rewardAmount: number;
  status: 'active' | 'completed' | 'paid' | 'paused';
  nearingNotified: boolean;
  completedAt: string | null;
  paidAt: string | null;
  txId: string | null;
}

export interface PartnerRewardTx {
  id: string;
  cycleId: string;
  partnerId: string;
  playerId: string;
  amount: number;
  walletTxId: string;
  walletTxRef: string;
  balanceAfter: number;
  kind: 'cycle_reward' | 'code_bonus' | 'mission_reward' | 'admin_bonus';
  note: PartnerBilingual;
  createdAt: string;
}

export interface PartnerCode {
  id: string;
  code: string;
  ownerPlayerId: string;
  ownerPartnerId: string;
  messageType: string;
  title: PartnerBilingual;
  description: PartnerBilingual;
  rewardKind: 'cosmetic' | 'gems' | 'bundle';
  cosmeticId?: string;
  cosmeticName?: PartnerBilingual;
  gemsAmount: number;
  rarity: 'rare' | 'epic' | 'legendary' | 'mythic' | 'exclusive';
  accent: string;
  sentAt: string;
  expiresAt: string;
  redeemedAt: string | null;
  status: 'active' | 'redeemed' | 'expired' | 'revoked';
}

export interface PartnerMessage {
  id: string;
  partnerId: string;
  playerId: string;
  messageType: string;
  subject: PartnerBilingual;
  body: PartnerBilingual;
  codeId: string | null;
  code: string | null;
  cosmeticId?: string;
  gemsAmount?: number;
  rarity: 'rare' | 'epic' | 'legendary' | 'mythic' | 'exclusive';
  accent: string;
  sentAt: string;
  expiresAt: string | null;
  readAt: string | null;
  from: string;
}

export interface PartnerMission {
  id: string;
  partnerType: PartnerType;
  title: PartnerBilingual;
  description: PartnerBilingual;
  rewardGems: number;
  rewardCosmeticId?: string;
  repeatable: boolean;
  difficulty: 'normal' | 'pro' | 'elite';
  enabled: boolean;
}

export interface PartnerMissionSubmission {
  id: string;
  missionId: string;
  partnerId: string;
  playerId: string;
  displayName: string;
  proofUrl: string;
  notes: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewNote: string;
  rewardPaid: boolean;
  createdAt: string;
  reviewedAt: string | null;
}

export interface PartnerNotification {
  id: string;
  playerId: string;
  partnerId: string;
  category: string;
  title: PartnerBilingual;
  body: PartnerBilingual;
  read: boolean;
  createdAt: string;
}

export interface PartnerPublicSettings {
  rewardAmount: number;
  rewardIntervalMs: number;
  autoReward: boolean;
  recurringReward: boolean;
  campaignActive: boolean;
  codeIntervalMs: number;
}

export interface PartnerFullSettings extends PartnerPublicSettings {
  codeExpiryMinutes: number;
  availableCodePoolEnabled: boolean;
}

export interface PartnerMePayload {
  isPartner: boolean;
  partner: PartnerRecord | null;
  application: PartnerApplication | null;
  role: PartnerRoleDef | null;
  roles: PartnerRoleDef[];
  activeCycle: PartnerRewardCycle | null;
  nextCampaignInMs?: number | null;
  rewardHistory: PartnerRewardTx[];
  codes: PartnerCode[];
  messages: PartnerMessage[];
  missions: PartnerMission[];
  submissions: PartnerMissionSubmission[];
  notifications: PartnerNotification[];
  settings: PartnerPublicSettings;
}

export interface PartnerOverviewPayload {
  roles: PartnerRoleDef[];
  missions: PartnerMission[];
  settings: PartnerPublicSettings;
  stats: {
    totalApprovedPartners: number;
    creatorsCount: number;
    developersCount: number;
    totalGemsDistributed: number;
  };
  rewardPoolPreview: Array<{
    cosmeticId: string;
    messageType: string;
    name: PartnerBilingual;
    description: PartnerBilingual;
    rarity: string;
    accent: string;
    gemsBonus: number;
  }>;
}

export interface AdminPartnerOverviewPayload {
  stats: {
    totalPartners: number;
    activePartners: number;
    pendingApplications: number;
    pendingSubmissions: number;
    totalGemsPaid: number;
    totalCodesIssued: number;
    totalCodesRedeemed: number;
    suspiciousCount: number;
  };
  settings: PartnerFullSettings;
  roles: PartnerRoleDef[];
  partners: PartnerRecord[];
  applications: PartnerApplication[];
  missions: PartnerMission[];
  submissions: PartnerMissionSubmission[];
  codes: PartnerCode[];
  rewardTxs: PartnerRewardTx[];
  auditLogs: Array<{
    id: string;
    actor: string;
    action: string;
    target: string;
    detail: string;
    createdAt: string;
  }>;
  rewardPool: Array<{
    cosmeticId: string;
    messageType: string;
    name: PartnerBilingual;
    gemsBonus: number;
    rarity: string;
  }>;
  knownPlayers: Array<{
    playerId: string;
    displayName: string;
    email?: string;
    walletBalance: number;
  }>;
}

export const PARTNER_LEVEL_META: Record<PartnerLevelId, { label: string; color: string; bg: string; border: string }> = {
  partner: { label: 'YOS PARTNER', color: 'text-amber-300', bg: 'bg-amber-500/15', border: 'border-amber-400/50' },
  pro: { label: 'YOS PRO PARTNER', color: 'text-yellow-300', bg: 'bg-purple-500/20', border: 'border-purple-400/55' },
  elite: { label: 'YOS ELITE PARTNER', color: 'text-yellow-200', bg: 'bg-fuchsia-500/20', border: 'border-fuchsia-400/60' },
  legend: { label: 'YOS LEGEND PARTNER', color: 'text-amber-200', bg: 'bg-gradient-to-r from-amber-500/25 to-purple-600/25', border: 'border-yellow-300/70' },
  god: { label: 'YOS GOD PARTNER', color: 'text-yellow-100', bg: 'bg-gradient-to-r from-amber-400/30 via-fuchsia-600/30 to-purple-600/30', border: 'border-yellow-200/85' },
};

async function reqJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `HTTP_${res.status}`);
  }
  return data as T;
}

export const partnerApi = {
  getOverview: () => reqJson<PartnerOverviewPayload>('/api/partners/overview'),
  getBadges: () => reqJson<{ badges: PartnerBadgePublic[] }>('/api/partners/badges'),
  getMe: (playerId: string, email?: string, displayName?: string) => {
    const qs = new URLSearchParams({ playerId });
    if (email) qs.set('email', email);
    if (displayName) qs.set('displayName', displayName);
    return reqJson<PartnerMePayload>(`/api/partners/me?${qs.toString()}`);
  },
  checkStatus: (query: string) =>
    reqJson<{ application: Partial<PartnerApplication> }>(`/api/partners/application-status?code=${encodeURIComponent(query)}`),
  apply: (payload: {
    playerId: string;
    displayName: string;
    partnerType: PartnerType;
    platform: PartnerPlatform;
    channelUrl: string;
    audienceOrProjects: string;
    reason: string;
    ownershipProof: string;
  }) => reqJson<{ ok: boolean; application: PartnerApplication }>('/api/partners/apply', { method: 'POST', body: JSON.stringify(payload) }),
  sendActivity: (payload: {
    playerId: string;
    interacted: boolean;
    activityKind: 'match' | 'lab' | 'lobby_active' | 'creator_work' | 'dev_work';
  }) =>
    reqJson<{
      ok: boolean;
      creditedMs: number;
      paidOut?: boolean;
      activeCycle?: PartnerRewardCycle;
      economySnapshot?: PlayerEconomySnapshot;
      me?: PartnerMePayload;
    }>('/api/partners/activity', { method: 'POST', body: JSON.stringify(payload) }),
  redeemCode: (playerId: string, code: string) =>
    reqJson<{
      ok: boolean;
      code: PartnerCode;
      unlockedCosmeticIds: string[];
      gemsCredited: number;
      economySnapshot: PlayerEconomySnapshot;
      me: PartnerMePayload;
    }>('/api/partners/codes/redeem', { method: 'POST', body: JSON.stringify({ playerId, code }) }),
  markMessageRead: (messageId: string, playerId: string) =>
    reqJson<{ ok: boolean }>(`/api/partners/messages/${encodeURIComponent(messageId)}/read`, {
      method: 'POST',
      body: JSON.stringify({ playerId }),
    }),
  readAllNotifications: (playerId: string) =>
    reqJson<{ ok: boolean }>('/api/partners/notifications/read-all', {
      method: 'POST',
      body: JSON.stringify({ playerId }),
    }),
  submitMission: (payload: { playerId: string; missionId: string; proofUrl: string; notes: string }) =>
    reqJson<{ ok: boolean; submission: PartnerMissionSubmission; me: PartnerMePayload }>('/api/partners/missions/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Admin Partner Center
  adminOverview: () => adminFetch<AdminPartnerOverviewPayload>('/api/admin/partners/overview'),
  adminUpdateSettings: (patch: {
    rewardAmount?: number;
    rewardIntervalMinutes?: number;
    autoReward?: boolean;
    recurringReward?: boolean;
    campaignActive?: boolean;
    codeIntervalSeconds?: number;
    codeExpiryMinutes?: number;
    availableCodePoolEnabled?: boolean;
    reason?: string;
  }) => adminFetch<{ ok: boolean; settings: PartnerFullSettings }>('/api/admin/partners/settings', { method: 'PUT', body: JSON.stringify(patch) }),
  adminReviewApplication: (id: string, decision: 'approve' | 'reject', note: string) =>
    adminFetch<{ ok: boolean; application: PartnerApplication; partner: PartnerRecord | null }>(
      `/api/admin/partners/applications/${encodeURIComponent(id)}/review`,
      { method: 'POST', body: JSON.stringify({ decision, note }) },
    ),
  adminEnrollPartner: (payload: {
    playerId: string;
    displayName: string;
    partnerType: PartnerType;
    levelId: PartnerLevelId;
    platform: PartnerPlatform;
    channelUrl: string;
    bio?: string;
  }) => adminFetch<{ ok: boolean; partner: PartnerRecord }>('/api/admin/partners/enroll', { method: 'POST', body: JSON.stringify(payload) }),
  adminUpdatePartner: (
    partnerId: string,
    patch: { status?: PartnerStatus; verified?: boolean; goldenBadgeGranted?: boolean; levelId?: PartnerLevelId; partnerType?: PartnerType },
  ) =>
    adminFetch<{ ok: boolean; partner: PartnerRecord }>(`/api/admin/partners/${encodeURIComponent(partnerId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  adminGrantReward: (partnerId: string, payload: { mode: 'complete_cycle' | 'bonus'; amount?: number; reason?: string }) =>
    adminFetch<{ ok: boolean; paidOut?: boolean; economySnapshot?: PlayerEconomySnapshot }>(
      `/api/admin/partners/${encodeURIComponent(partnerId)}/grant-reward`,
      { method: 'POST', body: JSON.stringify(payload) },
    ),
  adminReviewSubmission: (id: string, decision: 'approve' | 'reject', note: string) =>
    adminFetch<{ ok: boolean; submission: PartnerMissionSubmission }>(
      `/api/admin/partners/submissions/${encodeURIComponent(id)}/review`,
      { method: 'POST', body: JSON.stringify({ decision, note }) },
    ),
  adminSendCodes: (payload: {
    target: string;
    cosmeticId?: string;
    gemsAmount?: number;
    expiryMinutes?: number;
    messageType?: string;
    titleAr?: string;
    titleEn?: string;
    descAr?: string;
    descEn?: string;
  }) => adminFetch<{ ok: boolean; sentCount: number; codes: PartnerCode[] }>('/api/admin/partners/codes/send', { method: 'POST', body: JSON.stringify(payload) }),
  adminSendMail: (payload: { target: string; subjectAr: string; subjectEn: string; bodyAr: string; bodyEn: string }) =>
    adminFetch<{ ok: boolean; sentCount: number }>('/api/admin/partners/messages/send', { method: 'POST', body: JSON.stringify(payload) }),
};
