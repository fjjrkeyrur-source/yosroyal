export type StaffRole =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'MODERATOR'
  | 'SUPPORT'
  | 'CONTENT_MANAGER'
  | 'ANALYST';

export interface LocalizedLabel {
  ar: string;
  en: string;
}

export interface StaffAccount {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: StaffRole;
  passwordHash: string;
  mustChangePassword: boolean;
  active: boolean;
  mfaEnabled: boolean;
  mfaSecret: string;
  customPermissions: string[];
  revokedPermissions: string[];
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AdminPenaltyRecord {
  id: string;
  type: 'warning' | 'suspend' | 'ban' | 'unban' | 'xp_deduct' | 'reset';
  reason: string;
  actor: string;
  expiresAt: string | null;
  createdAt: string;
}

export interface AdminMatchHistorySummary {
  matchId: string;
  modeId: string;
  placement: number;
  eliminations: number;
  xpEarned: number;
  at: string;
}

export interface AdminPlayerRecord {
  id: string;
  displayName: string;
  email: string;
  level: number;
  xp: number;
  totalXp: number;
  yosCoins: number;
  rankPoints: number;
  rankTier: string;
  status: 'active' | 'suspended' | 'banned';
  suspendedUntil: string | null;
  onlineNow: boolean;
  joinedAt: string;
  lastActiveAt: string;
  matchesPlayed: number;
  wins: number;
  eliminations: number;
  headshots: number;
  ownedCosmetics: string[];
  ownedWeapons?: string[];
  hasPremiumPass?: boolean;
  battlePassTier?: number;
  completedQuests?: string[];
  giftInbox?: Array<{
    id: string;
    title: string;
    coins: number;
    xp: number;
    itemId?: string;
    at: string;
  }>;
  matchHistory: AdminMatchHistorySummary[];
  penalties: AdminPenaltyRecord[];
}

export interface XpLevelRewardRule {
  level: number;
  coinReward: number;
  bonusTitleAr: string;
  bonusTitleEn: string;
}

export interface XpControlConfig {
  baseXpPerLevel: number;
  xpStepPerLevel: number;
  maxLevel: number;
  matchBaseXp: number;
  eliminationXp: number;
  headshotXp: number;
  victoryXp: number;
  trainingHitXp: number;
  questMultiplier: number;
  abnormalXpThresholdPerMatch: number;
  antiTamperClampMax: number;
  levelRewards: XpLevelRewardRule[];
}

export interface AdminBattlePassTier {
  tier: number;
  xpRequired: number;
  freeType: string;
  freeLabelAr: string;
  freeLabelEn: string;
  freeAmount?: number;
  freeCosmeticId?: string;
  premiumType: string;
  premiumLabelAr: string;
  premiumLabelEn: string;
  premiumAmount?: number;
  premiumCosmeticId?: string;
}

export interface BattlePassSeasonConfig {
  seasonNumber: number;
  title: LocalizedLabel;
  startDate: string;
  endDate: string;
  active: boolean;
  published: boolean;
  premiumPrice: number;
  xpPerTier: number;
  tiers: AdminBattlePassTier[];
}

export interface AdminShopItem {
  id: string;
  name: LocalizedLabel;
  description: LocalizedLabel;
  slot: 'skin' | 'pickaxe' | 'glider' | 'backbling' | 'emote' | 'wrap';
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic' | 'exclusive';
  price: number;
  discountPercent: number;
  imageUrl: string;
  model3dTag: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  offerType: 'standard' | 'daily' | 'special' | 'featured';
  visible: boolean;
  scheduleStart: string;
  scheduleEnd: string;
}

export interface AdminShopBundle {
  id: string;
  name: LocalizedLabel;
  itemIds: string[];
  bundlePrice: number;
  active: boolean;
  expiresAt: string;
}

export interface ShopPurchaseRecord {
  id: string;
  playerId: string;
  playerName: string;
  itemId: string;
  itemName: string;
  amountCoins: number;
  status: 'completed' | 'refunded';
  refundReason?: string;
  at: string;
}

export interface AdminWeaponConfig {
  id: string;
  name: LocalizedLabel;
  category: 'melee' | 'ar' | 'smg' | 'shotgun' | 'sniper' | 'pistol' | 'explosive' | 'heal' | 'shield' | 'mobility';
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';
  damage: number;
  headshotMult: number;
  fireRate: number;
  reloadTime: number;
  magSize: number;
  range: number;
  spread: number;
  recoil: number;
  enabled: boolean;
  attachments: string[];
  version: number;
  updatedAt: string;
}

export interface AdminMapZone {
  id: string;
  name: LocalizedLabel;
  x: number;
  z: number;
  radius: number;
  enabled: boolean;
  lootDensity: number;
  secretBunker: boolean;
}

export interface AdminMapConfig {
  id: string;
  name: LocalizedLabel;
  version: string;
  published: boolean;
  weather: 'golden' | 'overcast_rain' | 'dusk' | 'night' | 'sandstorm' | 'thunderstorm' | 'snow' | 'reality_collapse';
  timeOfDay: string;
  stormSpeedMult: number;
  stormDamageMult: number;
  dropRouteAngleDeg: number;
  dropPoints: Array<{ id: string; label: string; x: number; z: number }>;
  zones: AdminMapZone[];
  updatedAt: string;
}

export interface AdminGameModeConfig {
  id: string;
  name: LocalizedLabel;
  enabled: boolean;
  teamSize: number;
  maxPlayers: number;
  buildEnabled: boolean;
  matchmakingRegion: string;
  minRankPoints: number;
  fillBots: boolean;
}

export interface AdminQuestConfig {
  id: string;
  category: 'daily' | 'weekly' | 'seasonal' | 'training' | 'event' | 'squad';
  title: LocalizedLabel;
  description: LocalizedLabel;
  metric: string;
  target: number;
  xpReward: number;
  coinReward: number;
  enabled: boolean;
  scheduleStart: string;
  scheduleEnd: string;
  completionsCount: number;
  totalAssignedCount: number;
}

export interface RankedTierRule {
  id: string;
  name: LocalizedLabel;
  minPoints: number;
  difficultyMult: number;
  color: string;
}

export interface RankedAdminConfig {
  seasonName: LocalizedLabel;
  winPointsBonus: number;
  elimPoints: number;
  placementLossPoints: number;
  antiWinTradeCheck: boolean;
  tiers: RankedTierRule[];
}

export interface AdminMatchRecord {
  id: string;
  modeId: string;
  serverNodeId: string;
  status: 'active' | 'completed' | 'cancelled' | 'crashed';
  playerCount: number;
  teamCount: number;
  startedAt: string;
  endedAt: string | null;
  winnerName: string | null;
  overrideReason?: string;
  crashReport?: string;
  matchSettings?: {
    isPrivate: boolean;
    roomCode: string;
    buildEnabled: boolean;
    maxPlayers: number;
    mapId: string;
    stormSpeedMult: number;
  };
  eventsLog: Array<{ at: string; text: string }>;
}

export interface SquadModerationCase {
  id: string;
  squadName: string;
  leaderName: string;
  memberNames: string[];
  issueType: 'offensive_name' | 'chat_abuse' | 'invite_spam' | 'team_griefing';
  flaggedText: string;
  status: 'open' | 'resolved' | 'renamed';
  createdAt: string;
}

export interface AdminEventConfig {
  id: string;
  title: LocalizedLabel;
  description: LocalizedLabel;
  type: 'seasonal' | 'special' | 'limited_challenge';
  modeId: string;
  minLevel: number;
  rewardXp: number;
  rewardCoins: number;
  startDate: string;
  endDate: string;
  active: boolean;
  participants: number;
  completions: number;
}

export interface AntiCheatFlag {
  id: string;
  playerId: string;
  playerName: string;
  indicator: 'abnormal_xp' | 'speed_hack' | 'suspicious_accuracy' | 'client_tamper';
  severity: 'low' | 'medium' | 'high';
  scoreDelta: string;
  evidence: string[];
  status: 'under_review' | 'cleared' | 'penalized';
  reviewedBy: string | null;
  createdAt: string;
}

export interface AdminAnnouncement {
  id: string;
  title: LocalizedLabel;
  body: LocalizedLabel;
  audience: 'all' | 'ranked' | 'new_players' | 'vip';
  kind: 'news' | 'broadcast' | 'maintenance' | 'season' | 'event';
  imageUrl: string;
  scheduledAt: string;
  published: boolean;
  createdBy: string;
}

export interface SupportTicketReply {
  id: string;
  sender: string;
  senderRole: string;
  message: string;
  at: string;
}

export interface SupportTicket {
  id: string;
  playerId: string;
  playerName: string;
  category: 'cheating' | 'chat_abuse' | 'bug' | 'billing' | 'squad';
  subject: string;
  status: 'open' | 'investigating' | 'escalated' | 'resolved';
  priority: 'low' | 'medium' | 'high' | 'critical';
  assignedStaff: string | null;
  replies: SupportTicketReply[];
  createdAt: string;
}

export interface ServerNode {
  id: string;
  name: string;
  region: 'ME-Central' | 'EU-West' | 'NA-East' | 'Asia-South';
  status: 'online' | 'degraded' | 'maintenance' | 'offline';
  playersOnline: number;
  maxCapacity: number;
  cpuPercent: number;
  memoryPercent: number;
  pingMs: number;
  errorRatePercent: number;
  disconnectsLastHour: number;
  lastCrashLog: string | null;
}

export interface GlobalSettingsConfig {
  gameName: string;
  logoTag: string;
  defaultLanguage: 'ar' | 'en';
  maintenanceMode: boolean;
  maintenanceMessage: LocalizedLabel;
  matchmakingTimeoutSec: number;
  xpGlobalMultiplier: number;
  coinDropMultiplier: number;
  preventDuplicateShopPurchase: boolean;
  battlePassAutoGrant: boolean;
  security: {
    idleTimeoutMinutes: number;
    maxLoginAttempts: number;
    lockoutMinutes: number;
    enforceStaffMfa: boolean;
    privacyMaskIps: boolean;
  };
  notificationsEnabled: boolean;
}

export interface AdminAuditEntry {
  id: string;
  actorUsername: string;
  actorRole: StaffRole | 'SYSTEM';
  action: string;
  targetAccount: string;
  beforeValue: string;
  afterValue: string;
  reason: string;
  result: 'SUCCESS' | 'DENIED' | 'FAILED';
  ipMasked: string;
  timestamp: string;
}

export interface LoginAttemptRecord {
  id: string;
  username: string;
  ipMasked: string;
  success: boolean;
  reason: string;
  at: string;
}

export type CheatViolationType =
  | 'aimbot'
  | 'wallhack'
  | 'player_esp'
  | 'speed_hack'
  | 'fly_hack'
  | 'no_clip'
  | 'teleport_hack'
  | 'damage_hack'
  | 'infinite_ammo'
  | 'rapid_fire'
  | 'auto_build_exploit'
  | 'xp_exploit'
  | 'currency_exploit'
  | 'memory_modification'
  | 'modified_game_files'
  | 'unauthorized_scripts';

export interface BanEvidenceItem {
  id: string;
  violationType: CheatViolationType;
  severity: 'low' | 'medium' | 'high' | 'critical';
  confidence: number;
  summary: string;
  metrics: Record<string, string | number | boolean>;
  detectedAt: string;
  source: 'server_validation' | 'telemetry_engine' | 'admin_manual' | 'integrity_guard';
}

export interface BanRecord {
  id: string;
  caseNumber: string;
  playerId: string;
  playerName: string;
  reason: string;
  violationTypes: CheatViolationType[];
  banType: 'temporary' | 'permanent';
  status: 'active' | 'expired' | 'unbanned' | 'under_appeal' | 'overturned' | 'recovered';
  durationHours: number | null;
  startedAt: string;
  expiresAt: string | null;
  evidence: BanEvidenceItem[];
  issuedBy: string;
  unbannedBy: string | null;
  unbanReason: string | null;
  falsePositiveOverturned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BanAppealRecord {
  id: string;
  caseNumber: string;
  banId: string;
  playerId: string;
  playerName: string;
  reason: string;
  evidenceNotes: string;
  status: 'pending' | 'accepted' | 'rejected';
  reviewerUsername: string | null;
  reviewDecisionNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface RecoveryCodeRecord {
  id: string;
  codeSalt: string;
  codeHash: string;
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
}

export interface SuspiciousEventRecord {
  id: string;
  playerId: string;
  playerName: string;
  violationType: CheatViolationType;
  severity: 'low' | 'medium' | 'high' | 'critical';
  confidence: number;
  scoreAdded: number;
  totalPlayerScore: number;
  confirmed: boolean;
  summary: string;
  metrics: Record<string, string | number | boolean>;
  status: 'queued' | 'cleared_innocent' | 'escalated_ban';
  reviewedBy: string | null;
  reviewNote: string | null;
  detectedAt: string;
}

export interface PlayerNotificationRecord {
  id: string;
  playerId: string;
  titleAr: string;
  titleEn: string;
  messageAr: string;
  messageEn: string;
  tone: 'info' | 'warning' | 'success' | 'danger';
  caseNumber?: string;
  read: boolean;
  createdAt: string;
}

export interface AdminDatabase {
  staff: StaffAccount[];
  players: AdminPlayerRecord[];
  xpControl: XpControlConfig;
  battlePass: BattlePassSeasonConfig;
  shopItems: AdminShopItem[];
  shopBundles: AdminShopBundle[];
  shopPurchases: ShopPurchaseRecord[];
  weapons: AdminWeaponConfig[];
  maps: AdminMapConfig[];
  gameModes: AdminGameModeConfig[];
  quests: AdminQuestConfig[];
  ranked: RankedAdminConfig;
  matches: AdminMatchRecord[];
  squadCases: SquadModerationCase[];
  events: AdminEventConfig[];
  antiCheatFlags: AntiCheatFlag[];
  banRecords: BanRecord[];
  banAppeals: BanAppealRecord[];
  recoveryCodes: RecoveryCodeRecord[];
  suspiciousEvents: SuspiciousEventRecord[];
  playerNotifications: PlayerNotificationRecord[];
  announcements: AdminAnnouncement[];
  supportTickets: SupportTicket[];
  servers: ServerNode[];
  globalSettings: GlobalSettingsConfig;
  auditLogs: AdminAuditEntry[];
  loginAttempts: LoginAttemptRecord[];
  analyticsSeries: {
    daily: Array<{ label: string; players: number; matches: number; revenue: number }>;
    weekly: Array<{ label: string; players: number; matches: number; revenue: number }>;
    monthly: Array<{ label: string; players: number; matches: number; revenue: number }>;
  };
}
