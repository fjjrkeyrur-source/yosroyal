import type {
  AdminAnnouncement,
  AdminAuditEntry,
  AdminEventConfig,
  AdminGameModeConfig,
  AdminMapConfig,
  AdminMatchRecord,
  AdminPlayerRecord,
  AdminQuestConfig,
  AdminShopBundle,
  AdminShopItem,
  AdminWeaponConfig,
  AntiCheatFlag,
  BanAppealRecord,
  BanRecord,
  BattlePassSeasonConfig,
  CheatViolationType,
  GlobalSettingsConfig,
  LoginAttemptRecord,
  PlayerNotificationRecord,
  RankedAdminConfig,
  ServerNode,
  ShopPurchaseRecord,
  SquadModerationCase,
  StaffRole,
  SupportTicket,
  SuspiciousEventRecord,
  XpControlConfig,
} from '../../server/adminTypes';
import { auth } from '../firebase/firebase';

async function getFirebaseAuthHeaders(): Promise<Record<string, string>> {
  try {
    const user = auth.currentUser;
    if (!user) return {};
    const token = await user.getIdToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

let memoryBearerToken: string | null = null;

export interface SanitizedStaff {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: StaffRole;
  mustChangePassword: boolean;
  active: boolean;
  mfaEnabled: boolean;
  customPermissions: string[];
  revokedPermissions: string[];
  effectivePermissions: string[];
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AdminOverviewPayload {
  kpis: {
    totalPlayers: number;
    onlineNow: number;
    newPlayersToday: number;
    activeMatches: number;
    completedMatches: number;
    onlineServers: number;
    totalServers: number;
    totalXpEarned: number;
    coinsCirculating: number;
    shopItemsVisible: number;
    shopRevenueCoins: number;
    battlePassSeason: number;
    battlePassActive: boolean;
    newReports: number;
    cheatFlagsOpen: number;
  };
  charts: {
    daily: Array<{ label: string; players: number; matches: number; revenue: number }>;
    weekly: Array<{ label: string; players: number; matches: number; revenue: number }>;
    monthly: Array<{ label: string; players: number; matches: number; revenue: number }>;
  };
  servers: ServerNode[];
  recentAuditLogs: AdminAuditEntry[];
}

export interface PublicGameConfig {
  gameName: string;
  logoTag: string;
  defaultLanguage: 'ar' | 'en';
  maintenanceMode: boolean;
  maintenanceMessage: { ar: string; en: string };
  xpGlobalMultiplier: number;
  coinDropMultiplier: number;
  gameModes: AdminGameModeConfig[];
  weapons: AdminWeaponConfig[];
  shopItems: AdminShopItem[];
  shopBundles: AdminShopBundle[];
  battlePass: BattlePassSeasonConfig | null;
  quests: AdminQuestConfig[];
  events: AdminEventConfig[];
  announcements: AdminAnnouncement[];
  ranked: RankedAdminConfig;
  activeMap: AdminMapConfig | null;
}

export class AdminApiError extends Error {
  status: number;
  code: string;
  retryAfterSec?: number;
  remainingAttempts?: number;

  constructor(status: number, code: string, extra?: { retryAfterSec?: number; remainingAttempts?: number }) {
    super(code);
    this.status = status;
    this.code = code;
    this.retryAfterSec = extra?.retryAfterSec;
    this.remainingAttempts = extra?.remainingAttempts;
  }
}

export function setMemoryAdminToken(token: string | null): void {
  memoryBearerToken = token;
}

export function clearMemoryAdminToken(): void {
  memoryBearerToken = null;
}

export async function adminFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'YOSBROS-GOD-ADMIN');
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryBearerToken) {
    headers.set('Authorization', `Bearer ${memoryBearerToken}`);
  }

  const res = await fetch(path, {
    ...init,
    headers,
    credentials: 'include',
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new AdminApiError(res.status, payload.error || `HTTP_${res.status}`, {
      retryAfterSec: payload.retryAfterSec,
      remainingAttempts: payload.remainingAttempts,
    });
  }
  return payload as T;
}

export type LoginResponse =
  | {
      mfaRequired: true;
      challengeToken: string;
      username: string;
    }
  | {
      mfaRequired?: false;
      staff: SanitizedStaff;
      token?: string;
      idleTimeoutMinutes: number;
    };

export const adminApi = {
  getPublicConfig: () => fetch('/api/game-config').then((r) => (r.ok ? (r.json() as Promise<PublicGameConfig>) : null)),

  submitPublicReport: (playerName: string, targetName: string, reason: string) =>
    fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerName, targetName, reason }),
    }),

  login: async (body: {
    username?: string;
    password?: string;
    rememberMe?: boolean;
    challengeToken?: string;
    mfaCode?: string;
  }) => {
    const res = await adminFetch<LoginResponse>('/api/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    if (!('mfaRequired' in res && res.mfaRequired) && res.token) {
      setMemoryAdminToken(res.token);
    }
    return res;
  },

  getSession: () =>
    adminFetch<{ staff: SanitizedStaff; idleTimeoutMinutes: number; rememberMe: boolean }>('/api/admin/auth/session'),

  logout: async () => {
    try {
      await adminFetch<{ ok: boolean }>('/api/admin/auth/logout', { method: 'POST' });
    } finally {
      clearMemoryAdminToken();
    }
  },

  changePassword: (currentPassword: string, newPassword: string) =>
    adminFetch<{ ok: boolean; staff: SanitizedStaff }>('/api/admin/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  mfaSetup: (payload: { action: 'preview' | 'enable' | 'disable'; code?: string; currentPassword?: string }) =>
    adminFetch<{
      ok?: boolean;
      mfaEnabled?: boolean;
      secret?: string;
      otpauthUrl?: string;
      currentCodeHint?: string;
      staff?: SanitizedStaff;
    }>('/api/admin/auth/mfa-setup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getOverview: () => adminFetch<AdminOverviewPayload>('/api/admin/overview'),

  getPlayers: (q = '', status = 'all') =>
    adminFetch<{ players: AdminPlayerRecord[] }>(
      `/api/admin/players?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status)}`,
    ),
  renamePlayer: (id: string, displayName: string, reason: string) =>
    adminFetch<{ player: AdminPlayerRecord }>(`/api/admin/players/${id}/rename`, {
      method: 'PATCH',
      body: JSON.stringify({ displayName, reason }),
    }),
  adjustPlayerXp: (id: string, delta: number, reason: string) =>
    adminFetch<{ player: AdminPlayerRecord }>(`/api/admin/players/${id}/xp`, {
      method: 'POST',
      body: JSON.stringify({ delta, reason }),
    }),
  adjustPlayerCoins: (id: string, delta: number, reason: string) =>
    adminFetch<{ player: AdminPlayerRecord }>(`/api/admin/players/${id}/coins`, {
      method: 'POST',
      body: JSON.stringify({ delta, reason }),
    }),
  addPlayerCosmetic: (id: string, cosmeticId: string, reason: string) =>
    adminFetch<{ player: AdminPlayerRecord }>(`/api/admin/players/${id}/cosmetics`, {
      method: 'POST',
      body: JSON.stringify({ cosmeticId, reason }),
    }),
  removePlayerCosmetic: (id: string, cosmeticId: string, reason: string) =>
    adminFetch<{ player: AdminPlayerRecord }>(`/api/admin/players/${id}/cosmetics/${encodeURIComponent(cosmeticId)}`, {
      method: 'DELETE',
      body: JSON.stringify({ reason, confirmAction: true }),
    }),
  moderatePlayer: (
    id: string,
    action: 'suspend' | 'ban' | 'unban' | 'reset',
    reason: string,
    durationHours?: number,
  ) =>
    adminFetch<{ player: AdminPlayerRecord }>(`/api/admin/players/${id}/moderate`, {
      method: 'POST',
      body: JSON.stringify({ action, reason, durationHours, confirmAction: true }),
    }),
  exportPlayer: (id: string) =>
    adminFetch<{ exportedAt: string; player: AdminPlayerRecord }>(`/api/admin/players/${id}/export`),

  getXp: () => adminFetch<{ xpControl: XpControlConfig; xpLogs: AdminAuditEntry[] }>('/api/admin/xp'),
  updateXp: (xpControl: XpControlConfig, reason: string) =>
    adminFetch<{ xpControl: XpControlConfig }>('/api/admin/xp', {
      method: 'PUT',
      body: JSON.stringify({ xpControl, reason }),
    }),

  getBattlePass: () => adminFetch<{ battlePass: BattlePassSeasonConfig }>('/api/admin/battlepass'),
  updateBattlePass: (battlePass: BattlePassSeasonConfig, reason: string) =>
    adminFetch<{ battlePass: BattlePassSeasonConfig }>('/api/admin/battlepass', {
      method: 'PUT',
      body: JSON.stringify({ battlePass, reason }),
    }),
  compensateBattlePass: (coins: number, xp: number, reason: string) =>
    adminFetch<{ ok: boolean; affected: number }>('/api/admin/battlepass/compensate', {
      method: 'POST',
      body: JSON.stringify({ coins, xp, reason, confirmAction: true }),
    }),

  getShop: () =>
    adminFetch<{ items: AdminShopItem[]; bundles: AdminShopBundle[]; purchases: ShopPurchaseRecord[] }>(
      '/api/admin/shop',
    ),
  createShopItem: (item: Partial<AdminShopItem>) =>
    adminFetch<{ item: AdminShopItem }>('/api/admin/shop/items', {
      method: 'POST',
      body: JSON.stringify(item),
    }),
  updateShopItem: (id: string, patch: Partial<AdminShopItem> & { reason?: string }) =>
    adminFetch<{ item: AdminShopItem }>(`/api/admin/shop/items/${id}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
  deleteShopItem: (id: string, reason: string) =>
    adminFetch<{ ok: boolean }>(`/api/admin/shop/items/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({ reason, confirmAction: true }),
    }),
  createShopBundle: (bundle: Partial<AdminShopBundle>) =>
    adminFetch<{ bundle: AdminShopBundle }>('/api/admin/shop/bundles', {
      method: 'POST',
      body: JSON.stringify(bundle),
    }),
  refundPurchase: (purchaseId: string, reason: string) =>
    adminFetch<{ purchase: ShopPurchaseRecord }>(`/api/admin/shop/purchases/${purchaseId}/refund`, {
      method: 'POST',
      body: JSON.stringify({ reason, confirmAction: true }),
    }),

  getWeapons: () => adminFetch<{ weapons: AdminWeaponConfig[] }>('/api/admin/weapons'),
  createWeapon: (weapon: Partial<AdminWeaponConfig>) =>
    adminFetch<{ weapon: AdminWeaponConfig }>('/api/admin/weapons', {
      method: 'POST',
      body: JSON.stringify(weapon),
    }),
  updateWeapon: (id: string, patch: Partial<AdminWeaponConfig> & { reason?: string }) =>
    adminFetch<{ weapon: AdminWeaponConfig }>(`/api/admin/weapons/${id}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
  deleteWeapon: (id: string, reason: string) =>
    adminFetch<{ ok: boolean }>(`/api/admin/weapons/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({ reason, confirmAction: true }),
    }),

  getMaps: () => adminFetch<{ maps: AdminMapConfig[] }>('/api/admin/maps'),
  createMap: (mapCfg: Partial<AdminMapConfig>) =>
    adminFetch<{ map: AdminMapConfig }>('/api/admin/maps', {
      method: 'POST',
      body: JSON.stringify(mapCfg),
    }),
  updateMap: (id: string, patch: Partial<AdminMapConfig> & { reason?: string }) =>
    adminFetch<{ map: AdminMapConfig }>(`/api/admin/maps/${id}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  getModes: () => adminFetch<{ modes: AdminGameModeConfig[] }>('/api/admin/modes'),
  updateMode: (id: string, patch: Partial<AdminGameModeConfig> & { reason?: string }) =>
    adminFetch<{ mode: AdminGameModeConfig }>(`/api/admin/modes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  getQuests: () => adminFetch<{ quests: AdminQuestConfig[] }>('/api/admin/quests'),
  createQuest: (quest: Partial<AdminQuestConfig>) =>
    adminFetch<{ quest: AdminQuestConfig }>('/api/admin/quests', {
      method: 'POST',
      body: JSON.stringify(quest),
    }),
  updateQuest: (id: string, patch: Partial<AdminQuestConfig> & { reason?: string }) =>
    adminFetch<{ quest: AdminQuestConfig }>(`/api/admin/quests/${id}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
  deleteQuest: (id: string, reason: string) =>
    adminFetch<{ ok: boolean }>(`/api/admin/quests/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({ reason, confirmAction: true }),
    }),

  getRanked: () =>
    adminFetch<{
      ranked: RankedAdminConfig;
      leaderboard: Array<{
        id: string;
        displayName: string;
        rankPoints: number;
        rankTier: string;
        wins: number;
        matchesPlayed: number;
        winRate: number;
      }>;
    }>('/api/admin/ranked'),
  updateRanked: (ranked: RankedAdminConfig, reason: string) =>
    adminFetch<{ ranked: RankedAdminConfig }>('/api/admin/ranked', {
      method: 'PUT',
      body: JSON.stringify({ ranked, reason }),
    }),

  getMatches: () => adminFetch<{ matches: AdminMatchRecord[] }>('/api/admin/matches'),
  matchAction: (
    id: string,
    action: 'force_end' | 'cancel' | 'override_result',
    reason: string,
    winnerName?: string,
  ) =>
    adminFetch<{ match: AdminMatchRecord }>(`/api/admin/matches/${id}/action`, {
      method: 'POST',
      body: JSON.stringify({ action, reason, winnerName, confirmAction: true }),
    }),

  getSquads: () => adminFetch<{ squadCases: SquadModerationCase[] }>('/api/admin/squads'),
  resolveSquadCase: (id: string, reason: string, newSquadName?: string) =>
    adminFetch<{ squadCase: SquadModerationCase }>(`/api/admin/squads/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ reason, newSquadName }),
    }),

  getEvents: () => adminFetch<{ events: AdminEventConfig[] }>('/api/admin/events'),
  createEvent: (ev: Partial<AdminEventConfig>) =>
    adminFetch<{ event: AdminEventConfig }>('/api/admin/events', {
      method: 'POST',
      body: JSON.stringify(ev),
    }),
  updateEvent: (id: string, patch: Partial<AdminEventConfig> & { reason?: string }) =>
    adminFetch<{ event: AdminEventConfig }>(`/api/admin/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  getAntiCheat: () => adminFetch<{ flags: AntiCheatFlag[] }>('/api/admin/anticheat'),
  reviewAntiCheat: (id: string, decision: 'clear' | 'penalize', reason: string, humanReviewed: boolean) =>
    adminFetch<{ flag: AntiCheatFlag }>(`/api/admin/anticheat/${id}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, reason, humanReviewed, confirmAction: true }),
    }),

  getAnnouncements: () => adminFetch<{ announcements: AdminAnnouncement[] }>('/api/admin/announcements'),
  createAnnouncement: (ann: Partial<AdminAnnouncement>) =>
    adminFetch<{ announcement: AdminAnnouncement }>('/api/admin/announcements', {
      method: 'POST',
      body: JSON.stringify(ann),
    }),
  updateAnnouncement: (id: string, patch: Partial<AdminAnnouncement>) =>
    adminFetch<{ announcement: AdminAnnouncement }>(`/api/admin/announcements/${id}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  getSupport: () => adminFetch<{ tickets: SupportTicket[] }>('/api/admin/support'),
  replyTicket: (id: string, message: string) =>
    adminFetch<{ ticket: SupportTicket }>(`/api/admin/support/${id}/reply`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),
  updateTicketStatus: (id: string, status: SupportTicket['status'], assignedStaff?: string | null) =>
    adminFetch<{ ticket: SupportTicket }>(`/api/admin/support/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, assignedStaff }),
    }),

  getServers: () => adminFetch<{ servers: ServerNode[] }>('/api/admin/servers'),
  createServer: (name: string, region: ServerNode['region'], maxCapacity: number, reason: string) =>
    adminFetch<{ server: ServerNode }>('/api/admin/servers', {
      method: 'POST',
      body: JSON.stringify({ name, region, maxCapacity, reason }),
    }),
  serverAction: (
    id: string,
    action: 'restart' | 'maintenance',
    reason: string,
    adminPasswordConfirm: string,
  ) =>
    adminFetch<{ server: ServerNode }>(`/api/admin/servers/${id}/action`, {
      method: 'POST',
      body: JSON.stringify({ action, reason, adminPasswordConfirm, confirmAction: true }),
    }),

  getStaff: () =>
    adminFetch<{ staff: SanitizedStaff[]; roleMatrix: Record<StaffRole, string[]> }>('/api/admin/staff'),
  createStaff: (payload: {
    username: string;
    displayName: string;
    email: string;
    role: StaffRole;
    password: string;
    mfaEnabled: boolean;
    reason: string;
  }) =>
    adminFetch<{ staff: SanitizedStaff }>('/api/admin/staff', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateStaff: (
    id: string,
    patch: { role?: StaffRole; active?: boolean; customPermissions?: string[]; revokedPermissions?: string[]; reason: string },
  ) =>
    adminFetch<{ staff: SanitizedStaff }>(`/api/admin/staff/${id}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  getSettings: () => adminFetch<{ settings: GlobalSettingsConfig }>('/api/admin/settings'),
  updateSettings: (settings: GlobalSettingsConfig, reason: string) =>
    adminFetch<{ settings: GlobalSettingsConfig }>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({ settings, reason }),
    }),
  downloadEncryptedBackup: () =>
    adminFetch<{
      algorithm: string;
      salt: string;
      iv: string;
      tag: string;
      ciphertext: string;
      createdAt: string;
    }>('/api/admin/security/backup'),

  restoreEncryptedBackup: (
    backup: { algorithm: string; salt: string; iv: string; tag: string; ciphertext: string },
    reason: string,
    adminPasswordConfirm: string,
  ) =>
    adminFetch<{ ok: boolean; restoredFrom: string; playersCount: number }>('/api/admin/security/restore', {
      method: 'POST',
      body: JSON.stringify({ backup, reason, adminPasswordConfirm, confirmAction: true }),
    }),

  superCoins: (payload: {
    scope: 'single' | 'all';
    playerId?: string;
    amount: number;
    reason: string;
    confirmAction?: boolean;
  }) =>
    adminFetch<{ ok: boolean; affected: number; players: AdminPlayerRecord[] }>('/api/admin/super-tools/coins', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  superXp: (payload: {
    scope: 'single' | 'all';
    playerId?: string;
    amount: number;
    reason: string;
    confirmAction?: boolean;
  }) =>
    adminFetch<{ ok: boolean; affected: number; players: AdminPlayerRecord[] }>('/api/admin/super-tools/xp', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  superLevel: (payload: { playerId: string; level: number; reason: string }) =>
    adminFetch<{ ok: boolean; player: AdminPlayerRecord; players: AdminPlayerRecord[] }>(
      '/api/admin/super-tools/level',
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  superBattlePass: (payload: {
    scope: 'single' | 'all';
    playerId?: string;
    unlockPremium: boolean;
    setTier: number;
    grantRewards: boolean;
    reason: string;
    confirmAction?: boolean;
  }) =>
    adminFetch<{
      ok: boolean;
      affected: number;
      coinsAwarded: number;
      itemsAwarded: number;
      players: AdminPlayerRecord[];
    }>('/api/admin/super-tools/battlepass', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  superGrantItem: (payload: {
    scope: 'single' | 'all';
    playerId?: string;
    itemType: 'skin' | 'weapon' | 'emote' | 'glider' | 'pickaxe' | 'backbling' | 'wrap' | 'cosmetic';
    itemId: string;
    reason: string;
    confirmAction?: boolean;
  }) =>
    adminFetch<{ ok: boolean; affected: number; itemId: string; players: AdminPlayerRecord[] }>(
      '/api/admin/super-tools/grant-item',
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  superCompleteQuests: (payload: {
    scope: 'single' | 'all';
    playerId?: string;
    category: 'daily' | 'weekly' | 'all';
    reason: string;
    confirmAction?: boolean;
  }) =>
    adminFetch<{ ok: boolean; completedNow: number; affected: number; players: AdminPlayerRecord[] }>(
      '/api/admin/super-tools/complete-quests',
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  superSetRank: (payload: { playerId: string; rankTier: string; rankPoints: number; reason: string }) =>
    adminFetch<{ ok: boolean; player: AdminPlayerRecord; players: AdminPlayerRecord[] }>(
      '/api/admin/super-tools/rank',
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  superEditStats: (payload: {
    playerId: string;
    matchesPlayed?: number;
    wins?: number;
    eliminations?: number;
    headshots?: number;
    reason: string;
  }) =>
    adminFetch<{ ok: boolean; player: AdminPlayerRecord; players: AdminPlayerRecord[] }>(
      '/api/admin/super-tools/stats',
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  superDistributeGift: (payload: {
    scope: 'all' | 'active_only' | 'rank_tier' | 'single';
    playerId?: string;
    rankTier?: string;
    title: string;
    coins: number;
    xp: number;
    itemId?: string;
    reason: string;
    confirmAction: true;
  }) =>
    adminFetch<{ ok: boolean; affected: number; players: AdminPlayerRecord[] }>(
      '/api/admin/super-tools/gift',
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  superSeason: (payload: {
    action: 'extend' | 'new_season';
    extendDays?: number;
    titleAr?: string;
    titleEn?: string;
    reason: string;
    confirmAction: true;
  }) =>
    adminFetch<{ ok: boolean; battlePass: BattlePassSeasonConfig; ranked: RankedAdminConfig }>(
      '/api/admin/super-tools/season',
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  superCreatePrivateMatch: (payload: {
    roomCode?: string;
    modeId: string;
    maxPlayers: number;
    buildEnabled: boolean;
    mapId?: string;
    stormSpeedMult: number;
    reason: string;
  }) =>
    adminFetch<{ ok: boolean; match: AdminMatchRecord }>('/api/admin/super-tools/private-match', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  superBroadcast: (payload: {
    titleAr: string;
    titleEn: string;
    bodyAr: string;
    bodyEn: string;
    reason: string;
  }) =>
    adminFetch<{ ok: boolean; announcement: AdminAnnouncement }>('/api/admin/super-tools/broadcast', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  superMaintenance: (payload: {
    enabled: boolean;
    messageAr?: string;
    messageEn?: string;
    reason: string;
    confirmAction: true;
  }) =>
    adminFetch<{ ok: boolean; maintenanceMode: boolean; maintenanceMessage: { ar: string; en: string } }>(
      '/api/admin/super-tools/maintenance',
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  superUnlockAll: (payload: {
    scope: 'single' | 'all';
    playerId?: string;
    pack: 'skins' | 'emotes' | 'gear' | 'weapons' | 'all_rewards';
    reason: string;
    confirmAction: true;
  }) =>
    adminFetch<{
      ok: boolean;
      affected: number;
      itemsAddedTotal: number;
      coinsAddedTotal: number;
      players: AdminPlayerRecord[];
    }>('/api/admin/super-tools/unlock-all', { method: 'POST', body: JSON.stringify(payload) }),

  getAuditLogs: (q = '') =>
    adminFetch<{ auditLogs: AdminAuditEntry[]; loginAttempts: LoginAttemptRecord[] }>(
      `/api/admin/audit-logs?q=${encodeURIComponent(q)}`,
    ),

  // ---------------- GOD ANTI-CHEAT & BAN MANAGEMENT (ADMIN) ----------------
  getBanDashboard: (q = '', status = 'all') =>
    adminFetch<{
      bans: Array<BanRecord & { durationLabel: string }>;
      appeals: BanAppealRecord[];
      suspiciousEvents: SuspiciousEventRecord[];
      recoveryCodes: Array<{
        id: string;
        codePreview: string;
        boundPlayerId: string;
        boundPlayerName: string;
        caseNumber: string | null;
        grantScope: 'unban' | 'review_unlock';
        maxUses: number;
        usesUsed: number;
        expiresAt: string;
        createdBy: string;
        revoked: boolean;
        createdAt: string;
        lastUsedAt: string | null;
      }>;
      banAuditLogs: AdminAuditEntry[];
      cheatCatalog: Record<
        CheatViolationType,
        { ar: string; en: string; baseWeight: number; defaultSeverity: string }
      >;
      players: Array<{ id: string; displayName: string; status: string; level: number }>;
    }>(`/api/admin/bans?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status)}`),

  issueBan: (payload: {
    playerId: string;
    playerName?: string;
    banType: 'temporary' | 'permanent';
    durationHours?: number;
    violationTypes: CheatViolationType[];
    evidenceSummary?: string;
    reason: string;
  }) =>
    adminFetch<{ ban: BanRecord & { durationLabel: string } }>('/api/admin/bans', {
      method: 'POST',
      body: JSON.stringify({ ...payload, confirmAction: true }),
    }),

  unbanRecord: (banId: string, reason: string, falsePositive = false) =>
    adminFetch<{ ban: BanRecord & { durationLabel: string } }>(`/api/admin/bans/${banId}/unban`, {
      method: 'POST',
      body: JSON.stringify({ reason, falsePositive, confirmAction: true }),
    }),

  modifyBan: (banId: string, action: 'extend' | 'make_permanent', reason: string, extraHours?: number) =>
    adminFetch<{ ban: BanRecord & { durationLabel: string } }>(`/api/admin/bans/${banId}/modify`, {
      method: 'POST',
      body: JSON.stringify({ action, reason, extraHours, confirmAction: true }),
    }),

  reviewBanAppeal: (
    appealId: string,
    decision: 'accept' | 'reject',
    reason: string,
    falsePositive = false,
  ) =>
    adminFetch<{ appeal: BanAppealRecord; ban: (BanRecord & { durationLabel: string }) | null }>(
      `/api/admin/bans/appeals/${appealId}/review`,
      {
        method: 'POST',
        body: JSON.stringify({ decision, reason, falsePositive, confirmAction: true }),
      },
    ),

  issueRecoveryCode: (payload: {
    playerId: string;
    caseNumber?: string;
    grantScope: 'unban' | 'review_unlock';
    maxUses: number;
    expiresInHours: number;
    reason: string;
  }) =>
    adminFetch<{
      ok: boolean;
      plaintextCode: string;
      recoveryCode: {
        id: string;
        codePreview: string;
        boundPlayerId: string;
        boundPlayerName: string;
        caseNumber: string | null;
        grantScope: 'unban' | 'review_unlock';
        maxUses: number;
        usesUsed: number;
        expiresAt: string;
        createdBy: string;
        revoked: boolean;
        createdAt: string;
      };
    }>('/api/admin/bans/recovery-codes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  revokeRecoveryCode: (codeId: string, reason: string) =>
    adminFetch<{ ok: boolean }>(`/api/admin/bans/recovery-codes/${codeId}/revoke`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  resolveSuspiciousEvent: (
    eventId: string,
    decision: 'clear_innocent' | 'escalate_temp' | 'escalate_perm',
    reason: string,
    durationHours?: number,
  ) =>
    adminFetch<{ event: SuspiciousEventRecord; ban: (BanRecord & { durationLabel: string }) | null }>(
      `/api/admin/bans/suspicious/${eventId}/resolve`,
      {
        method: 'POST',
        body: JSON.stringify({ decision, reason, durationHours, confirmAction: true }),
      },
    ),
};

export interface PlayerBanStatusPayload {
  banned: boolean;
  ban: (BanRecord & { durationLabel: string }) | null;
  latestClosedBan: {
    caseNumber: string;
    status: string;
    unbanReason: string | null;
    updatedAt: string;
  } | null;
  appeal: BanAppealRecord | null;
  notifications: PlayerNotificationRecord[];
  isLocalTestEnv: boolean;
}

export const antiCheatApi = {
  getStatus: async (playerId: string, playerName?: string): Promise<PlayerBanStatusPayload | null> => {
    const qs = new URLSearchParams({ playerId });
    if (playerName) qs.set('playerName', playerName);
    const authHeaders = await getFirebaseAuthHeaders();
    const res = await fetch(`/api/anticheat/status?${qs.toString()}`, {
      headers: authHeaders,
    });
    if (!res.ok) return null;
    return res.json() as Promise<PlayerBanStatusPayload>;
  },

  syncPlayer: async (payload: {
    playerId: string;
    playerName: string;
    email?: string;
    level: number;
    totalXp: number;
    yosCoins: number;
  }) => {
    const authHeaders = await getFirebaseAuthHeaders();
    const res = await fetch('/api/anticheat/sync-player', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    return res.json() as Promise<{
      ok: boolean;
      banned: boolean;
      ban: (BanRecord & { durationLabel: string }) | null;
      notifications: PlayerNotificationRecord[];
    }>;
  },

  sendTelemetry: async (payload: {
    playerId: string;
    playerName: string;
    email?: string;
    signals?: Array<{
      violationType: CheatViolationType;
      confidence?: number;
      confirmed?: boolean;
      summary: string;
      metrics?: Record<string, string | number | boolean>;
      source?: 'server_validation' | 'telemetry_engine' | 'integrity_guard';
    }>;
    snapshot?: Record<string, unknown>;
  }) => {
    const authHeaders = await getFirebaseAuthHeaders();
    const res = await fetch('/api/anticheat/telemetry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    return res.json() as Promise<{
      ok: boolean;
      actionTaken: string;
      totalRiskScore: number;
      banned: boolean;
      ban: (BanRecord & { durationLabel: string }) | null;
    }>;
  },

  validateMatch: async (payload: {
    playerId: string;
    playerName: string;
    modeId: string;
    placement: number;
    won: boolean;
    eliminations: number;
    headshots: number;
    damageDealt: number;
    survivalSeconds: number;
    chestsOpened: number;
    buildsPlaced: number;
    isTraining?: boolean;
    xpClaimed: number;
    coinsClaimed: number;
  }) => {
    const authHeaders = await getFirebaseAuthHeaders();
    const res = await fetch('/api/anticheat/validate-match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, ...data };
  },

  submitAppeal: async (payload: {
    playerId: string;
    caseNumber: string;
    reason: string;
    evidenceNotes?: string;
  }) => {
    const res = await fetch('/api/bans/appeal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new AdminApiError(res.status, data.error || 'APPEAL_FAILED', { retryAfterSec: data.retryAfterSec });
    return data as { ok: boolean; appeal: BanAppealRecord; ban: BanRecord & { durationLabel: string } };
  },

  submitBanSupport: async (payload: {
    playerId: string;
    playerName: string;
    caseNumber: string;
    message: string;
  }) => {
    const res = await fetch('/api/bans/support', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new AdminApiError(res.status, data.error || 'SUPPORT_FAILED');
    return data as { ok: boolean; ticketId: string };
  },

  redeemRecoveryCode: async (playerId: string, code: string) => {
    const res = await fetch('/api/bans/recover', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId, code }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new AdminApiError(res.status, data.error || 'RECOVERY_FAILED', {
        retryAfterSec: data.retryAfterSec,
        remainingAttempts: data.remainingAttempts,
      });
    }
    return data as {
      ok: boolean;
      mode: 'local_test' | 'production_code';
      lifted: boolean;
      scope?: string;
      caseNumber: string;
      messageAr: string;
      messageEn: string;
    };
  },

  triggerLocalTestBan: async (playerId: string, playerName: string, banType: 'temporary' | 'permanent' = 'temporary') => {
    const authHeaders = await getFirebaseAuthHeaders();
    const res = await fetch('/api/bans/local-test-trigger', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ playerId, playerName, banType }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new AdminApiError(res.status, data.error || 'LOCAL_TEST_ONLY');
    return data as { ok: boolean; ban: BanRecord & { durationLabel: string } };
  },
};

export function hasClientPerm(staff: SanitizedStaff | null, perm: string): boolean {
  if (!staff) return false;
  return staff.effectivePermissions.includes('*') || staff.effectivePermissions.includes(perm);
}
