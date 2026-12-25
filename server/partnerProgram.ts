import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, NextFunction, Request, Response } from 'express';
import { appendAuditLog, getAdminDb, maskIp, saveAdminDb } from './adminDb.ts';
import type { StaffAccount } from './adminTypes.ts';
import {
  creditYosWalletAtomic,
  getEconomySnapshotForPlayer,
  listEconomyPlayersBasic,
  unlockCosmeticAtomic,
  type BilingualText,
} from './primeEconomy.ts';

// ---------------------------------------------------------------------------
// PERSISTED TABLES (data/yos-partners/*.json)
// ---------------------------------------------------------------------------
const PARTNER_DIR = path.resolve(process.cwd(), 'data', 'yos-partners');

const FILES = {
  partners: path.resolve(PARTNER_DIR, 'partners.json'),
  applications: path.resolve(PARTNER_DIR, 'partner_applications.json'),
  roles: path.resolve(PARTNER_DIR, 'partner_roles.json'),
  sessions: path.resolve(PARTNER_DIR, 'partner_activity_sessions.json'),
  cycles: path.resolve(PARTNER_DIR, 'partner_reward_cycles.json'),
  rewardTxs: path.resolve(PARTNER_DIR, 'partner_reward_transactions.json'),
  codes: path.resolve(PARTNER_DIR, 'partner_codes.json'),
  messages: path.resolve(PARTNER_DIR, 'partner_messages.json'),
  missions: path.resolve(PARTNER_DIR, 'partner_missions.json'),
  submissions: path.resolve(PARTNER_DIR, 'partner_mission_submissions.json'),
  badges: path.resolve(PARTNER_DIR, 'partner_badges.json'),
  auditLogs: path.resolve(PARTNER_DIR, 'partner_audit_logs.json'),
  notifications: path.resolve(PARTNER_DIR, 'partner_notifications.json'),
  settings: path.resolve(PARTNER_DIR, 'partner_settings.json'),
} as const;

export type PartnerType = 'creator' | 'developer';
export type PartnerLevelId = 'partner' | 'pro' | 'elite' | 'legend' | 'god';
export type PartnerPlatform = 'YouTube' | 'TikTok' | 'Twitch' | 'Facebook' | 'Instagram' | 'GitHub' | 'Portfolio';
export type PartnerStatus = 'active' | 'suspended' | 'revoked';
export type ApplicationStatus = 'pending' | 'approved' | 'rejected';

export type PartnerMessageType =
  | 'YOS BONUS CODE'
  | 'MYTHIC SKIN CODE'
  | 'EXCLUSIVE WEAPON SKIN CODE'
  | 'PARTNER REWARD'
  | 'SECRET COSMETIC CODE'
  | 'SEASON SPECIAL CODE'
  | 'LEGENDARY ITEM CODE'
  | 'PRIME GIFT CODE';

export interface PartnerRoleDef {
  id: PartnerLevelId;
  rank: number;
  title: BilingualText;
  badgeColor: string;
  accentColor: string;
  minQualifiedHours: number;
  minMissionsCompleted: number;
  bonusGemsMultiplier: number;
  perks: BilingualText[];
  requirement: BilingualText;
}

export interface PartnerRecord {
  partnerId: string; // e.g. YOS-P-1001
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
  achievements: BilingualText[];
  suspiciousFlags: string[];
  updatedAt: string;
}

export interface PartnerApplicationRecord {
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
  status: ApplicationStatus;
  reviewNote: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  ipMasked: string;
  createdAt: string;
}

export interface PartnerActivitySession {
  id: string;
  partnerId: string;
  playerId: string;
  activityKind: 'match' | 'lab' | 'lobby_active' | 'creator_work' | 'dev_work';
  startedAt: string;
  lastPingAt: string;
  qualifiedMs: number;
  pingCount: number;
  rejectedPings: number;
  dayKey: string;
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

export interface PartnerRewardTransaction {
  id: string;
  cycleId: string;
  partnerId: string;
  playerId: string;
  amount: number;
  walletTxId: string;
  walletTxRef: string;
  balanceAfter: number;
  kind: 'cycle_reward' | 'code_bonus' | 'mission_reward' | 'admin_bonus';
  note: BilingualText;
  idempotencyKey: string;
  createdAt: string;
}

export interface PartnerCodeRecord {
  id: string;
  code: string;
  ownerPlayerId: string;
  ownerPartnerId: string;
  messageType: PartnerMessageType;
  title: BilingualText;
  description: BilingualText;
  rewardKind: 'cosmetic' | 'gems' | 'bundle';
  cosmeticId?: string;
  cosmeticName?: BilingualText;
  gemsAmount: number;
  rarity: 'rare' | 'epic' | 'legendary' | 'mythic' | 'exclusive';
  accent: string;
  sentAt: string;
  expiresAt: string;
  redeemedAt: string | null;
  redeemedBy: string | null;
  status: 'active' | 'redeemed' | 'expired' | 'revoked';
  campaignId: string;
}

export interface PartnerMessageRecord {
  id: string;
  partnerId: string;
  playerId: string;
  messageType: PartnerMessageType;
  subject: BilingualText;
  body: BilingualText;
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
  externalRef?: string;
}

export interface PartnerMissionDef {
  id: string;
  partnerType: PartnerType;
  title: BilingualText;
  description: BilingualText;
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
  reviewedBy: string | null;
  rewardPaid: boolean;
  createdAt: string;
  reviewedAt: string | null;
}

export interface PartnerBadgeRecord {
  partnerId: string;
  playerId: string;
  displayName: string;
  badgeName: 'Y GOLD PARTNER';
  levelId: PartnerLevelId;
  partnerType: PartnerType;
  verified: boolean;
  grantedAt: string;
  achievements: BilingualText[];
}

export interface PartnerAuditEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
  ipMasked: string;
  createdAt: string;
}

export interface PartnerNotificationRecord {
  id: string;
  playerId: string;
  partnerId: string;
  category:
    | 'reward_arrived'
    | 'reward_nearing'
    | 'cycle_complete'
    | 'new_code'
    | 'new_skin'
    | 'app_approved'
    | 'level_promoted'
    | 'code_expiring'
    | 'system';
  title: BilingualText;
  body: BilingualText;
  read: boolean;
  createdAt: string;
}

export interface PartnerSettings {
  rewardAmount: number;
  rewardIntervalMs: number;
  autoReward: boolean;
  recurringReward: boolean;
  campaignActive: boolean;
  codeIntervalMs: number;
  codeExpiryMinutes: number;
  minPingGapMs: number;
  maxPingDeltaMs: number;
  maxDailyQualifiedMs: number;
  availableCodePoolEnabled: boolean;
}

interface PartnerStore {
  partners: PartnerRecord[];
  applications: PartnerApplicationRecord[];
  roles: PartnerRoleDef[];
  sessions: PartnerActivitySession[];
  cycles: PartnerRewardCycle[];
  rewardTxs: PartnerRewardTransaction[];
  codes: PartnerCodeRecord[];
  messages: PartnerMessageRecord[];
  missions: PartnerMissionDef[];
  submissions: PartnerMissionSubmission[];
  badges: PartnerBadgeRecord[];
  auditLogs: PartnerAuditEntry[];
  notifications: PartnerNotificationRecord[];
  settings: PartnerSettings;
}

// ---------------------------------------------------------------------------
// DEFAULT SEED DATA (real COSMETIC IDs verified in src/game/data.ts)
// ---------------------------------------------------------------------------
interface RealRewardItem {
  cosmeticId: string;
  messageType: PartnerMessageType;
  name: BilingualText;
  description: BilingualText;
  rarity: 'rare' | 'epic' | 'legendary' | 'mythic' | 'exclusive';
  accent: string;
  gemsBonus: number;
}

const REAL_PARTNER_REWARD_POOL: RealRewardItem[] = [
  {
    cosmeticId: 'skin_crown_sovereign',
    messageType: 'MYTHIC SKIN CODE',
    name: { ar: 'سكن الملك المتوّج', en: 'Crown Sovereign Skin' },
    description: { ar: 'سكن أسطوري حصري يفتح مباشرة في الخزانة مع هدية جواهر.', en: 'Mythic royal outfit unlocked directly in your Locker plus bonus gems.' },
    rarity: 'mythic',
    accent: '#facc15',
    gemsBonus: 2500,
  },
  {
    cosmeticId: 'wrap_prime_royal',
    messageType: 'EXCLUSIVE WEAPON SKIN CODE',
    name: { ar: 'غلاف الملوك الأسود والذهبي', en: 'Royal Obsidian Wrap' },
    description: { ar: 'غلاف سلاح أسود وذهبي فاخر خاص بشركاء YOS.', en: 'Luxury obsidian-and-gold weapon wrap crafted for YOS Partners.' },
    rarity: 'legendary',
    accent: '#f59e0b',
    gemsBonus: 1500,
  },
  {
    cosmeticId: 'skin_galaxy_emperor',
    messageType: 'MYTHIC SKIN CODE',
    name: { ar: 'سكن إمبراطور المجرة', en: 'Galaxy Emperor Skin' },
    description: { ar: 'مظهر كوني أسطوري نادر يضاف فوراً إلى حسابك.', en: 'Rare cosmic emperor outfit added straight to your Locker.' },
    rarity: 'mythic',
    accent: '#a855f7',
    gemsBonus: 3000,
  },
  {
    cosmeticId: 'wrap_reality_fracture',
    messageType: 'EXCLUSIVE WEAPON SKIN CODE',
    name: { ar: 'غلاف تصدّع الواقع', en: 'Reality Fracture Wrap' },
    description: { ar: 'غلاف أسلحة متوهج بطاقة الشق الزمني الحصري.', en: 'Glowing rift-energy weapon wrap from the secret vault.' },
    rarity: 'mythic',
    accent: '#c084fc',
    gemsBonus: 1800,
  },
  {
    cosmeticId: 'skin_prime_gold',
    messageType: 'PRIME GIFT CODE',
    name: { ar: 'سكن الإمبراطور الذهبي PRIME', en: 'PRIME Sovereign Gold' },
    description: { ar: 'هدية PRIME خاصة لشركاء YOS المعتمدين.', en: 'Special PRIME Sovereign gift exclusively for approved partners.' },
    rarity: 'legendary',
    accent: '#eab308',
    gemsBonus: 2000,
  },
  {
    cosmeticId: 'wrap_void_matrix',
    messageType: 'SECRET COSMETIC CODE',
    name: { ar: 'غلاف مصفوفة الفراغ', en: 'Void Matrix Wrap' },
    description: { ar: 'غلاف سري نادر يظهر لأول مرة عبر صندوق الشركاء.', en: 'Secret vault weapon wrap released via Partner Mail.' },
    rarity: 'exclusive',
    accent: '#8b5cf6',
    gemsBonus: 1200,
  },
  {
    cosmeticId: 'skin_chronovex',
    messageType: 'SEASON SPECIAL CODE',
    name: { ar: 'سكن كرونوفيكس الزمني', en: 'Chronovex Skin' },
    description: { ar: 'سكن الموسم الخاص بتأثيرات الزمن والطاقة.', en: 'Seasonal special champion forged from collapsed time.' },
    rarity: 'mythic',
    accent: '#38bdf8',
    gemsBonus: 2500,
  },
  {
    cosmeticId: 'back_prime_crest',
    messageType: 'LEGENDARY ITEM CODE',
    name: { ar: 'حقيبة شعار التاج الملكي', en: 'Royal Crown Crest' },
    description: { ar: 'حقيبة ظهر ثلاثية الأبعاد بتاج ذهبي متوهج.', en: 'Floating gilded crest back bling emitting golden sparks.' },
    rarity: 'legendary',
    accent: '#fbbf24',
    gemsBonus: 1500,
  },
  {
    cosmeticId: 'emote_prime_crown',
    messageType: 'PARTNER REWARD',
    name: { ar: 'رقصة تحية التاج الملكية', en: 'Crown Salute Emote' },
    description: { ar: 'حركة احتفالية ملكية حصرية لمجتمع الشركاء.', en: 'Signature royal flourish reserved for YOS Partners.' },
    rarity: 'epic',
    accent: '#f59e0b',
    gemsBonus: 1000,
  },
  {
    cosmeticId: 'glider_prime_throne',
    messageType: 'LEGENDARY ITEM CODE',
    name: { ar: 'مظلة العرش الذهبي', en: 'Golden Sovereign Glider' },
    description: { ar: 'أجنحة ذهبية ملكية تنشر لمعان الجواهر عند الهبوط.', en: 'Gilded royal wings scattering shimmering gem dust on descent.' },
    rarity: 'mythic',
    accent: '#fde047',
    gemsBonus: 2200,
  },
  {
    cosmeticId: 'pick_prime_scepter',
    messageType: 'SECRET COSMETIC CODE',
    name: { ar: 'فأس صولجان الإمبراطور', en: 'Imperial Scepter Pickaxe' },
    description: { ar: 'صولجان ملكي من الذهب والسبج الأسود بجوهرة بنفسجية.', en: 'Ceremonial gold-and-obsidian scepter crowned with amethyst.' },
    rarity: 'mythic',
    accent: '#c084fc',
    gemsBonus: 2000,
  },
  {
    cosmeticId: 'wrap_gold_rush',
    messageType: 'YOS BONUS CODE',
    name: { ar: 'غلاف حمّى الذهب + بونص جواهر', en: 'Gold Rush Wrap + Gem Bonus' },
    description: { ar: 'كود مكافأة خاص يفتح غلاف الذهب مع دفعة YOS GEMS فورية.', en: 'Bonus reward unlocking Gold Rush wrap with instant YOS GEMS.' },
    rarity: 'legendary',
    accent: '#facc15',
    gemsBonus: 5000,
  },
  {
    cosmeticId: 'skin_neon_samurai',
    messageType: 'SEASON SPECIAL CODE',
    name: { ar: 'سكن ساموراي النيون', en: 'Neon Samurai Skin' },
    description: { ar: 'إصدار خاص يجمع بين الهيبة الكلاسيكية وطاقة النيون.', en: 'Special edition warrior blending armor mastery and neon glow.' },
    rarity: 'legendary',
    accent: '#ec4899',
    gemsBonus: 1800,
  },
  {
    cosmeticId: 'wrap_time_matrix',
    messageType: 'EXCLUSIVE WEAPON SKIN CODE',
    name: { ar: 'غلاف مصفوفة الزمن', en: 'Time Matrix Wrap' },
    description: { ar: 'غلاف سلاح زمني متطور خاص بحملات الشركاء.', en: 'Chrono-matrix weapon finish from partner campaigns.' },
    rarity: 'exclusive',
    accent: '#22d3ee',
    gemsBonus: 1600,
  },
  {
    cosmeticId: 'skin_royal_legend',
    messageType: 'MYTHIC SKIN CODE',
    name: { ar: 'سكن الأسطورة الملكية', en: 'Royal Legend Skin' },
    description: { ar: 'أحد أرقى أزياء اللعبة مخصص للشركاء الموثقين.', en: 'Prestigious royal legend skin reserved for verified partners.' },
    rarity: 'mythic',
    accent: '#fde047',
    gemsBonus: 2800,
  },
  {
    cosmeticId: 'wrap_dragon_magma',
    messageType: 'EXCLUSIVE WEAPON SKIN CODE',
    name: { ar: 'غلاف لهب التنين', en: 'Dragon Magma Wrap' },
    description: { ar: 'حمم بركانية متدفقة تزيّن أسلحتك داخل المباريات.', en: 'Molten dragon finish flowing across every equipped weapon.' },
    rarity: 'legendary',
    accent: '#f97316',
    gemsBonus: 1500,
  },
];

const DEFAULT_ROLES: PartnerRoleDef[] = [
  {
    id: 'partner',
    rank: 1,
    title: { ar: 'YOS PARTNER', en: 'YOS PARTNER' },
    badgeColor: '#eab308',
    accentColor: '#ca8a04',
    minQualifiedHours: 0,
    minMissionsCompleted: 0,
    bonusGemsMultiplier: 1,
    requirement: { ar: 'قبول الطلب والتحقق من القناة أو المشروع.', en: 'Approved application and verified channel or project.' },
    perks: [
      { ar: 'شارة Y GOLD PARTNER الرسمية', en: 'Official Y GOLD PARTNER badge' },
      { ar: '100,000 YOS GEMS كل 3 ساعات نشاط مؤهل', en: '100,000 YOS GEMS every 3h qualified activity' },
      { ar: 'صندوق YOS PARTNER MAIL وأكواد الحملات كل دقيقتين', en: 'Private Partner Mail & campaign codes every 2 min' },
    ],
  },
  {
    id: 'pro',
    rank: 2,
    title: { ar: 'YOS PRO PARTNER', en: 'YOS PRO PARTNER' },
    badgeColor: '#facc15',
    accentColor: '#a855f7',
    minQualifiedHours: 12,
    minMissionsCompleted: 3,
    bonusGemsMultiplier: 1.05,
    requirement: { ar: '12 ساعة نشاط مؤهل + إتمام 3 مهام.', en: '12 qualified hours + 3 completed missions.' },
    perks: [
      { ar: 'إطار ذهبي محسّن بلمعان بنفسجي', en: 'Enhanced gold-violet shimmering frame' },
      { ar: 'أولوية الوصول لأكواد السكنات الأسطورية', en: 'Priority drops for Legendary skin codes' },
      { ar: 'مهام Pro بمكافآت جواهر أعلى', en: 'Unlock Pro-tier missions with bigger payouts' },
    ],
  },
  {
    id: 'elite',
    rank: 3,
    title: { ar: 'YOS ELITE PARTNER', en: 'YOS ELITE PARTNER' },
    badgeColor: '#fde047',
    accentColor: '#c084fc',
    minQualifiedHours: 36,
    minMissionsCompleted: 6,
    bonusGemsMultiplier: 1.1,
    requirement: { ar: '36 ساعة نشاط مؤهل + إتمام 6 مهام.', en: '36 qualified hours + 6 completed missions.' },
    perks: [
      { ar: 'لقب Elite Partner في اللوبي والبطولات', en: 'Elite Partner title in Lobby & Tournaments' },
      { ar: 'وصول مبكر للأسلحة والخرائط الجديدة', en: 'Early access to upcoming weapons & maps' },
      { ar: 'صناديق أكواد حصرية أسبوعية', en: 'Weekly exclusive cosmetic drop codes' },
    ],
  },
  {
    id: 'legend',
    rank: 4,
    title: { ar: 'YOS LEGEND PARTNER', en: 'YOS LEGEND PARTNER' },
    badgeColor: '#fef08a',
    accentColor: '#9333ea',
    minQualifiedHours: 75,
    minMissionsCompleted: 10,
    bonusGemsMultiplier: 1.15,
    requirement: { ar: '75 ساعة نشاط مؤهل + إتمام 10 مهام.', en: '75 qualified hours + 10 completed missions.' },
    perks: [
      { ar: 'تأثير دخول لوبي ذهبي أسطوري', en: 'Legendary golden lobby entrance aura' },
      { ar: 'حزم سكنات Mythic حصرية مخصصة', en: 'Custom Mythic cosmetic bundles' },
      { ar: 'دعوة رسمية لاستضافة بطولات YOSBROS', en: 'Official invite to host YOSBROS tournaments' },
    ],
  },
  {
    id: 'god',
    rank: 5,
    title: { ar: 'YOS GOD PARTNER', en: 'YOS GOD PARTNER' },
    badgeColor: '#fde047',
    accentColor: '#d946ef',
    minQualifiedHours: 150,
    minMissionsCompleted: 15,
    bonusGemsMultiplier: 1.25,
    requirement: { ar: '150 ساعة نشاط مؤهل + 15 مهمة + ترقية إدارية.', en: '150 qualified hours + 15 missions + Admin elevation.' },
    perks: [
      { ar: 'أعلى شارة ورتبة ملكية في YOSBROS ROYALE', en: 'Supreme Partner rank & animated crest' },
      { ar: 'مشاركة مباشرة في تصميم المواسم والشخصيات', en: 'Direct influence on seasons & character design' },
      { ar: 'دعم مباشر من فريق التطوير والإدارة العليا', en: 'Direct executive & developer channel access' },
    ],
  },
];

const DEFAULT_MISSIONS: PartnerMissionDef[] = [
  // 8 CREATOR MISSIONS
  { id: 'mis_cr_video', partnerType: 'creator', title: { ar: 'نشر فيديو عن اللعبة', en: 'Publish a Game Video' }, description: { ar: 'انشر فيديو تعريفي أو لقطات احترافية من YOSBROS ROYALE على قناتك.', en: 'Publish a showcase or highlight video of YOSBROS ROYALE on your channel.' }, rewardGems: 15000, rewardCosmeticId: 'wrap_gold_rush', repeatable: true, difficulty: 'normal', enabled: true },
  { id: 'mis_cr_skin', partnerType: 'creator', title: { ar: 'مراجعة سكن', en: 'Review a Skin' }, description: { ar: 'صوّر مراجعة كاملة لأحد السكنات الأسطورية أو Mythic داخل اللوبي والمباراة.', en: 'Record a detailed review of any Legendary or Mythic skin in-game.' }, rewardGems: 12000, repeatable: true, difficulty: 'normal', enabled: true },
  { id: 'mis_cr_match', partnerType: 'creator', title: { ar: 'تصوير مباراة', en: 'Record a Full Match' }, description: { ar: 'ارفع فيديو مباراة كاملة مع تعليقك الصوتي أو إبراز الفوز.', en: 'Upload a full match recording showcasing gameplay and Victory Royale.' }, rewardGems: 18000, repeatable: true, difficulty: 'normal', enabled: true },
  { id: 'mis_cr_live', partnerType: 'creator', title: { ar: 'بث مباشر', en: 'Host a Livestream' }, description: { ar: 'قدّم بثاً مباشراً لا يقل عن 45 دقيقة على YouTube أو Twitch أو TikTok.', en: 'Stream YOSBROS ROYALE live for at least 45 minutes on any partner platform.' }, rewardGems: 25000, rewardCosmeticId: 'emote_prime_crown', repeatable: true, difficulty: 'pro', enabled: true },
  { id: 'mis_cr_season', partnerType: 'creator', title: { ar: 'شرح الموسم', en: 'Season Breakdown Guide' }, description: { ar: 'اشرح ميزات الموسم الجديد وتذكرة القتال والأحداث الحصرية لمتابعيك.', en: 'Create a guide covering the active season, Battle Pass, and events.' }, rewardGems: 20000, repeatable: false, difficulty: 'pro', enabled: true },
  { id: 'mis_cr_event', partnerType: 'creator', title: { ar: 'الترويج لحدث رسمي', en: 'Promote Official Event' }, description: { ar: 'شارك إعلان فعالية رسمية من اللعبة عبر منشور أو فيديو قصير.', en: 'Promote an official YOSBROS event via short video or community post.' }, rewardGems: 10000, repeatable: true, difficulty: 'normal', enabled: true },
  { id: 'mis_cr_creative', partnerType: 'creator', title: { ar: 'استعراض خريطة Creative', en: 'Showcase Creative Map' }, description: { ar: 'استعرض تصميماً مميزاً داخل طور البناء الحر / Creative.', en: 'Showcase a custom build or arena inside Creative mode.' }, rewardGems: 16000, repeatable: true, difficulty: 'pro', enabled: true },
  { id: 'mis_cr_tourney', partnerType: 'creator', title: { ar: 'المشاركة في بطولة', en: 'Join a Tournament' }, description: { ar: 'شارك في إحدى بطولات YOSBROS ROYALE الرسمية ووثّق مشاركتك.', en: 'Compete in an official YOSBROS tournament and submit proof.' }, rewardGems: 35000, rewardCosmeticId: 'skin_royal_legend', repeatable: true, difficulty: 'elite', enabled: true },

  // 10 DEVELOPER MISSIONS
  { id: 'mis_dv_bug', partnerType: 'developer', title: { ar: 'إصلاح Bug', en: 'Fix a Bug' }, description: { ar: 'حدّد وأصلح خطأً برمجياً أو بصرياً في اللعبة مع إرفاق رابط التحقق.', en: 'Identify and resolve a gameplay or UI bug with verification proof.' }, rewardGems: 25000, repeatable: true, difficulty: 'pro', enabled: true },
  { id: 'mis_dv_mode', partnerType: 'developer', title: { ar: 'اختبار طور', en: 'Test a Game Mode' }, description: { ar: 'نفّذ اختباراً شاملاً لأحد الأطوار وأرسل تقريراً بالنتائج والملاحظات.', en: 'Playtest a mode thoroughly and submit a structured QA report.' }, rewardGems: 15000, repeatable: true, difficulty: 'normal', enabled: true },
  { id: 'mis_dv_map', partnerType: 'developer', title: { ar: 'تطوير خريطة', en: 'Develop a Map' }, description: { ar: 'صمّم أو طوّر منطقة/خريطة قتال جديدة بتوازن بصري وتكتيكي ممتاز.', en: 'Design or refine a map zone with balanced sightlines and cover.' }, rewardGems: 40000, rewardCosmeticId: 'skin_chronovex', repeatable: true, difficulty: 'elite', enabled: true },
  { id: 'mis_dv_char', partnerType: 'developer', title: { ar: 'إضافة شخصية', en: 'Add a Character' }, description: { ar: 'شارك في إضافة أو تصميم شخصية/سكن جديد ثلاثي الأبعاد.', en: 'Contribute a new playable character concept or 3D skin rig.' }, rewardGems: 45000, rewardCosmeticId: 'skin_galaxy_emperor', repeatable: true, difficulty: 'elite', enabled: true },
  { id: 'mis_dv_item', partnerType: 'developer', title: { ar: 'تصميم عنصر', en: 'Design a Cosmetic Item' }, description: { ar: 'صمّم غلاف سلاح أو حقيبة ظهر أو مظلة أو رقصة جديدة.', en: 'Design a weapon wrap, back bling, glider, or emote asset.' }, rewardGems: 22000, rewardCosmeticId: 'wrap_void_matrix', repeatable: true, difficulty: 'pro', enabled: true },
  { id: 'mis_dv_mp', partnerType: 'developer', title: { ar: 'اختبار Multiplayer', en: 'Test Multiplayer' }, description: { ar: 'اختبر غرف السكواد والأونلاين وحالات انقطاع الاتصال وإعادة الربط.', en: 'Validate squad rooms, sync stability, and reconnect behavior.' }, rewardGems: 20000, repeatable: true, difficulty: 'pro', enabled: true },
  { id: 'mis_dv_fps', partnerType: 'developer', title: { ar: 'تحسين FPS', en: 'Optimize FPS' }, description: { ar: 'اقترح أو طبّق تحسيناً ملموساً لمعدل الإطارات وتقليل استهلاك الذاكرة.', en: 'Deliver measurable frame-rate or rendering performance gains.' }, rewardGems: 30000, repeatable: true, difficulty: 'pro', enabled: true },
  { id: 'mis_dv_bots', partnerType: 'developer', title: { ar: 'تطوير Bots', en: 'Improve AI Bots' }, description: { ar: 'حسّن ذكاء البوتات في القتال والبناء والتمركز.', en: 'Upgrade bot combat, building, and tactical positioning logic.' }, rewardGems: 28000, repeatable: true, difficulty: 'pro', enabled: true },
  { id: 'mis_dv_ui', partnerType: 'developer', title: { ar: 'تطوير واجهة', en: 'Upgrade Game UI' }, description: { ar: 'حسّن تجربة المستخدم والخطوط العربية والاستجابة للشاشات.', en: 'Polish HUD, Arabic typography, and responsive screen layouts.' }, rewardGems: 24000, repeatable: true, difficulty: 'normal', enabled: true },
  { id: 'mis_dv_release', partnerType: 'developer', title: { ar: 'تسليم تحديث', en: 'Ship an Update' }, description: { ar: 'أكمل وسلّم حزمة تحديث متكاملة جاهزة للنشر داخل اللعبة.', en: 'Complete and deliver a release-ready feature update.' }, rewardGems: 50000, rewardCosmeticId: 'skin_prime_gold', repeatable: true, difficulty: 'elite', enabled: true },
];

const DEFAULT_SETTINGS: PartnerSettings = {
  rewardAmount: 100_000,
  rewardIntervalMs: 3 * 60 * 60 * 1000, // 3 Hours
  autoReward: true,
  recurringReward: true,
  campaignActive: true,
  codeIntervalMs: 2 * 60 * 1000, // 2 Minutes
  codeExpiryMinutes: 24 * 60, // 24 Hours
  minPingGapMs: 10_000, // Minimum 10s between accepted pings
  maxPingDeltaMs: 120_000, // Clamp max credit per heartbeat to 2 minutes
  maxDailyQualifiedMs: 16 * 60 * 60 * 1000, // 16h cap/day anti-abuse
  availableCodePoolEnabled: true,
};

// ---------------------------------------------------------------------------
// STORAGE HELPERS
// ---------------------------------------------------------------------------
function ensureDir(): void {
  if (!fs.existsSync(PARTNER_DIR)) fs.mkdirSync(PARTNER_DIR, { recursive: true });
}

function readJson<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  ensureDir();
  const tmp = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

let cachedStore: PartnerStore | null = null;
let campaignTimerStarted = false;

function persist(store: PartnerStore, keys?: Array<keyof typeof FILES>): void {
  const target = keys ?? (Object.keys(FILES) as Array<keyof typeof FILES>);
  for (const k of target) {
    if (k === 'partners') writeJsonAtomic(FILES.partners, store.partners);
    else if (k === 'applications') writeJsonAtomic(FILES.applications, store.applications);
    else if (k === 'roles') writeJsonAtomic(FILES.roles, store.roles);
    else if (k === 'sessions') writeJsonAtomic(FILES.sessions, store.sessions);
    else if (k === 'cycles') writeJsonAtomic(FILES.cycles, store.cycles);
    else if (k === 'rewardTxs') writeJsonAtomic(FILES.rewardTxs, store.rewardTxs);
    else if (k === 'codes') writeJsonAtomic(FILES.codes, store.codes);
    else if (k === 'messages') writeJsonAtomic(FILES.messages, store.messages);
    else if (k === 'missions') writeJsonAtomic(FILES.missions, store.missions);
    else if (k === 'submissions') writeJsonAtomic(FILES.submissions, store.submissions);
    else if (k === 'badges') writeJsonAtomic(FILES.badges, store.badges);
    else if (k === 'auditLogs') writeJsonAtomic(FILES.auditLogs, store.auditLogs);
    else if (k === 'notifications') writeJsonAtomic(FILES.notifications, store.notifications);
    else if (k === 'settings') writeJsonAtomic(FILES.settings, store.settings);
  }
}

function loadStore(): PartnerStore {
  if (cachedStore) return cachedStore;
  ensureDir();
  const store: PartnerStore = {
    partners: readJson<PartnerRecord[]>(FILES.partners, []),
    applications: readJson<PartnerApplicationRecord[]>(FILES.applications, []),
    roles: readJson<PartnerRoleDef[]>(FILES.roles, DEFAULT_ROLES),
    sessions: readJson<PartnerActivitySession[]>(FILES.sessions, []),
    cycles: readJson<PartnerRewardCycle[]>(FILES.cycles, []),
    rewardTxs: readJson<PartnerRewardTransaction[]>(FILES.rewardTxs, []),
    codes: readJson<PartnerCodeRecord[]>(FILES.codes, []),
    messages: readJson<PartnerMessageRecord[]>(FILES.messages, []),
    missions: readJson<PartnerMissionDef[]>(FILES.missions, DEFAULT_MISSIONS),
    submissions: readJson<PartnerMissionSubmission[]>(FILES.submissions, []),
    badges: readJson<PartnerBadgeRecord[]>(FILES.badges, []),
    auditLogs: readJson<PartnerAuditEntry[]>(FILES.auditLogs, []),
    notifications: readJson<PartnerNotificationRecord[]>(FILES.notifications, []),
    settings: { ...DEFAULT_SETTINGS, ...readJson<Partial<PartnerSettings>>(FILES.settings, {}) },
  };
  if (store.roles.length === 0) store.roles = DEFAULT_ROLES;
  if (store.missions.length === 0) store.missions = DEFAULT_MISSIONS;
  ensureOwnerPartnerEnrollment(store);
  ensurePreApprovedPartnerEnrollment(store);
  persist(store);
  cachedStore = store;
  return store;
}

const OWNER_PARTNER_EMAIL = 'fjjrkeyrur@gmail.com';
const OWNER_DEFAULT_PLAYER_ID = '2gq1X1FB7DNFu4OrGPnOLN9xzS02';

function ensureOwnerPartnerEnrollment(store: PartnerStore, emailOverride?: string, playerIdOverride?: string, displayNameOverride?: string): boolean {
  const knownPlayers = listEconomyPlayersBasic();
  const ownerEcon = knownPlayers.find(
    (p) =>
      (p.email && p.email.trim().toLowerCase() === OWNER_PARTNER_EMAIL) ||
      p.playerId === OWNER_DEFAULT_PLAYER_ID,
  );
  const emailMatch = emailOverride && emailOverride.trim().toLowerCase() === OWNER_PARTNER_EMAIL;
  const targetPlayerId = emailMatch && playerIdOverride ? playerIdOverride : ownerEcon?.playerId || OWNER_DEFAULT_PLAYER_ID;
  const targetName = displayNameOverride || ownerEcon?.displayName || 'YOSSEF';

  const existing = store.partners.find((p) => p.playerId === targetPlayerId);
  if (existing) {
    if (!existing.verified || !existing.goldenBadgeGranted || existing.status !== 'active' || existing.levelId !== 'god') {
      existing.verified = true;
      existing.goldenBadgeGranted = true;
      existing.status = 'active';
      existing.levelId = 'god';
      existing.displayName = targetName;
      existing.updatedAt = new Date().toISOString();
      syncBadgeRecord(store, existing);
      ensureActiveCycle(store, existing);
      return true;
    }
    return false;
  }

  const enrolled = createPartnerFromApplication(store, {
    playerId: targetPlayerId,
    displayName: targetName,
    partnerType: 'developer',
    platform: 'Portfolio',
    channelUrl: 'https://yosbros-royale.official/owner',
    bio: 'Official YOSBROS ROYALE Founder & GOD Partner',
    actor: 'OWNER_ENROLLMENT',
    levelId: 'god',
  });
  enrolled.achievements.unshift({
    ar: 'المؤسس الرسمي — YOS GOD PARTNER',
    en: 'Official Founder — YOS GOD PARTNER',
  });
  syncBadgeRecord(store, enrolled);
  pushAudit(store, 'OWNER_ENROLLMENT', 'PARTNER_OWNER_ENROLLED', enrolled.partnerId, `${targetName} (${OWNER_PARTNER_EMAIL}) -> god/active`);
  return true;
}

const PRE_APPROVED_PARTNER_EMAILS: Array<{
  email: string;
  partnerType: PartnerType;
  levelId: PartnerLevelId;
  defaultName: string;
}> = [
  {
    email: 'zxcvxc1208@gmail.com',
    partnerType: 'creator',
    levelId: 'partner',
    defaultName: 'ZXCVXC1208',
  },
];

function ensurePreApprovedPartnerEnrollment(
  store: PartnerStore,
  emailOverride?: string,
  playerIdOverride?: string,
  displayNameOverride?: string,
): boolean {
  const knownPlayers = listEconomyPlayersBasic();
  const normalizedOverride = emailOverride?.trim().toLowerCase() ?? '';
  let changed = false;

  for (const entry of PRE_APPROVED_PARTNER_EMAILS) {
    const emailMatch = normalizedOverride === entry.email;
    const econ = knownPlayers.find(
      (p) => p.email && p.email.trim().toLowerCase() === entry.email,
    );
    const targetPlayerId = emailMatch && playerIdOverride ? playerIdOverride : econ?.playerId;
    if (!targetPlayerId) continue;

    const targetName = displayNameOverride || econ?.displayName || entry.defaultName;
    const existing = store.partners.find((p) => p.playerId === targetPlayerId);
    if (existing) {
      if (!existing.verified || !existing.goldenBadgeGranted || existing.status !== 'active') {
        existing.verified = true;
        existing.goldenBadgeGranted = true;
        existing.status = 'active';
        existing.updatedAt = new Date().toISOString();
        syncBadgeRecord(store, existing);
        ensureActiveCycle(store, existing);
        changed = true;
      }
      continue;
    }

    const enrolled = createPartnerFromApplication(store, {
      playerId: targetPlayerId,
      displayName: targetName,
      partnerType: entry.partnerType,
      platform: 'YouTube',
      channelUrl: 'https://yosbros-royale.official/partner',
      bio: `Official YOSBROS ROYALE Partner (${entry.email})`,
      actor: 'PRE_APPROVED_ENROLLMENT',
      levelId: entry.levelId,
    });
    syncBadgeRecord(store, enrolled);
    pushAudit(
      store,
      'PRE_APPROVED_ENROLLMENT',
      'PARTNER_PRE_APPROVED_ENROLLED',
      enrolled.partnerId,
      `${targetName} (${entry.email}) -> ${entry.levelId}/active`,
    );
    changed = true;
  }

  return changed;
}

function cleanStr(v: unknown, max = 180): string {
  return typeof v === 'string' ? v.trim().replace(/[<>]/g, '').slice(0, max) : '';
}

function safeHttpUrl(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const trimmed = v.trim();
  if (!trimmed || trimmed.length > 400) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function makePartnerCodeStr(prefix: string): string {
  const bytes = crypto.randomBytes(6).toString('hex').toUpperCase();
  return `${prefix}-${bytes.slice(0, 4)}-${bytes.slice(4, 8)}-${bytes.slice(8, 12)}`;
}

function pushAudit(store: PartnerStore, actor: string, action: string, target: string, detail: string, ipMasked = 'internal'): void {
  store.auditLogs.unshift({
    id: `paud_${crypto.randomBytes(5).toString('hex')}`,
    actor,
    action,
    target,
    detail: detail.slice(0, 260),
    ipMasked,
    createdAt: new Date().toISOString(),
  });
  if (store.auditLogs.length > 2000) store.auditLogs.length = 2000;
}

function pushNotif(
  store: PartnerStore,
  partner: PartnerRecord,
  category: PartnerNotificationRecord['category'],
  title: BilingualText,
  body: BilingualText,
): void {
  store.notifications.unshift({
    id: `pnot_${crypto.randomBytes(5).toString('hex')}`,
    playerId: partner.playerId,
    partnerId: partner.partnerId,
    category,
    title,
    body,
    read: false,
    createdAt: new Date().toISOString(),
  });
  if (store.notifications.length > 2000) store.notifications.length = 2000;
}

function syncBadgeRecord(store: PartnerStore, partner: PartnerRecord): void {
  const idx = store.badges.findIndex((b) => b.playerId === partner.playerId);
  if (partner.goldenBadgeGranted && partner.verified && partner.status === 'active') {
    const rec: PartnerBadgeRecord = {
      partnerId: partner.partnerId,
      playerId: partner.playerId,
      displayName: partner.displayName,
      badgeName: 'Y GOLD PARTNER',
      levelId: partner.levelId,
      partnerType: partner.partnerType,
      verified: true,
      grantedAt: partner.approvedAt,
      achievements: partner.achievements,
    };
    if (idx >= 0) store.badges[idx] = rec;
    else store.badges.push(rec);
  } else if (idx >= 0) {
    store.badges.splice(idx, 1);
  }
}

function ensureActiveCycle(store: PartnerStore, partner: PartnerRecord): PartnerRewardCycle {
  const existing = store.cycles.find((c) => c.partnerId === partner.partnerId && c.status === 'active');
  if (existing) {
    if (existing.targetMs !== store.settings.rewardIntervalMs && existing.qualifiedMs < existing.targetMs) {
      existing.targetMs = store.settings.rewardIntervalMs;
    }
    if (existing.rewardAmount !== store.settings.rewardAmount && !existing.paidAt) {
      existing.rewardAmount = store.settings.rewardAmount;
    }
    return existing;
  }
  const prevMax = store.cycles
    .filter((c) => c.partnerId === partner.partnerId)
    .reduce((m, c) => Math.max(m, c.cycleNumber), 0);
  const cycle: PartnerRewardCycle = {
    id: `cyc_${partner.partnerId}_${prevMax + 1}_${crypto.randomBytes(3).toString('hex')}`,
    partnerId: partner.partnerId,
    playerId: partner.playerId,
    cycleNumber: prevMax + 1,
    startedAt: new Date().toISOString(),
    targetMs: store.settings.rewardIntervalMs,
    qualifiedMs: 0,
    rewardAmount: store.settings.rewardAmount,
    status: 'active',
    nearingNotified: false,
    completedAt: null,
    paidAt: null,
    txId: null,
  };
  store.cycles.unshift(cycle);
  return cycle;
}

function maybeCheckLevelPromotion(store: PartnerStore, partner: PartnerRecord): boolean {
  const hours = partner.totalQualifiedMs / (60 * 60 * 1000);
  const ordered = [...store.roles].filter((r) => r.id !== 'god').sort((a, b) => b.rank - a.rank);
  const currentRole = store.roles.find((r) => r.id === partner.levelId);
  if (!currentRole || currentRole.id === 'god') return false;
  for (const r of ordered) {
    if (r.rank > currentRole.rank && hours >= r.minQualifiedHours && partner.totalMissionsCompleted >= r.minMissionsCompleted) {
      partner.levelId = r.id;
      partner.achievements.unshift({
        ar: `ترقية إلى ${r.title.ar}`,
        en: `Promoted to ${r.title.en}`,
      });
      pushNotif(
        store,
        partner,
        'level_promoted',
        { ar: `تهانينا! ترقية إلى ${r.title.ar}`, en: `Promoted to ${r.title.en}!` },
        { ar: 'ارتفع مستوى شراكتك بفضل نشاطك وإنجازاتك المؤهلة.', en: 'Your partnership tier increased through qualified activity & missions.' },
      );
      pushAudit(store, 'SYSTEM', 'PARTNER_LEVEL_PROMOTED', partner.partnerId, `-> ${r.id}`);
      syncBadgeRecord(store, partner);
      return true;
    }
  }
  return false;
}

function payoutCompletedCycle(store: PartnerStore, partner: PartnerRecord, cycle: PartnerRewardCycle): boolean {
  if (cycle.status === 'paid' || cycle.paidAt) return false;
  if (!partner.verified || partner.status !== 'active') return false;
  const idemKey = `partner_cycle_${cycle.id}`;
  if (store.rewardTxs.some((t) => t.idempotencyKey === idemKey)) return false;

  const now = new Date().toISOString();
  const amount = Math.max(0, Math.trunc(cycle.rewardAmount));
  if (amount <= 0) return false;

  const { tx, wallet, duplicated } = creditYosWalletAtomic({
    playerId: partner.playerId,
    displayName: partner.displayName,
    amount,
    kind: 'partner_reward',
    description: {
      ar: `مكافأة شريك YOS (الدورة #${cycle.cycleNumber}): +${amount.toLocaleString()} جوهرة`,
      en: `YOS Partner Reward (Cycle #${cycle.cycleNumber}): +${amount.toLocaleString()} GEMS`,
    },
    idempotencyKey: idemKey,
    actor: 'YOS_PARTNER_ENGINE',
    meta: { partnerId: partner.partnerId, cycleId: cycle.id, cycleNumber: cycle.cycleNumber },
  });

  if (duplicated) return false;

  cycle.status = 'paid';
  cycle.completedAt = cycle.completedAt ?? now;
  cycle.paidAt = now;
  cycle.txId = tx.id;

  partner.totalGemsEarned += amount;
  partner.totalCyclesCompleted += 1;
  partner.updatedAt = now;

  store.rewardTxs.unshift({
    id: `prtx_${crypto.randomBytes(5).toString('hex')}`,
    cycleId: cycle.id,
    partnerId: partner.partnerId,
    playerId: partner.playerId,
    amount,
    walletTxId: tx.id,
    walletTxRef: tx.txRef,
    balanceAfter: wallet.balance,
    kind: 'cycle_reward',
    note: {
      ar: `اكتمال ${Math.round(cycle.targetMs / 3600000)} ساعة نشاط مؤهل — الدورة #${cycle.cycleNumber}`,
      en: `Completed ${Math.round(cycle.targetMs / 3600000)}h qualified activity — Cycle #${cycle.cycleNumber}`,
    },
    idempotencyKey: idemKey,
    createdAt: now,
  });

  pushNotif(
    store,
    partner,
    'reward_arrived',
    { ar: `وصلت ${amount.toLocaleString()} YOS GEMS!`, en: `${amount.toLocaleString()} YOS GEMS Arrived!` },
    {
      ar: `تم إضافة مكافأة الدورة #${cycle.cycleNumber} مباشرة إلى محفظة YOS Wallet الخاصة بك.`,
      en: `Cycle #${cycle.cycleNumber} reward was credited directly to your YOS Wallet.`,
    },
  );
  pushAudit(store, 'YOS_PARTNER_ENGINE', 'PARTNER_CYCLE_PAID', partner.partnerId, `Cycle #${cycle.cycleNumber} +${amount} GEMS (${tx.txRef})`);

  if (store.settings.recurringReward) {
    ensureActiveCycle(store, partner);
  }
  return true;
}

function expireOldCodes(store: PartnerStore): boolean {
  const nowMs = Date.now();
  let changed = false;
  for (const c of store.codes) {
    if (c.status === 'active' && new Date(c.expiresAt).getTime() <= nowMs) {
      c.status = 'expired';
      changed = true;
      const partner = store.partners.find((p) => p.partnerId === c.ownerPartnerId);
      if (partner) {
        pushNotif(
          store,
          partner,
          'code_expiring',
          { ar: 'انتهت صلاحية كود شريك', en: 'Partner Code Expired' },
          { ar: `انتهت صلاحية الكود ${c.code} (${c.title.ar}).`, en: `Code ${c.code} (${c.title.en}) has expired.` },
        );
      }
    }
  }
  return changed;
}

function issuePartnerCodeAndMail(
  store: PartnerStore,
  partner: PartnerRecord,
  options: {
    rewardItem?: RealRewardItem;
    customTitle?: BilingualText;
    customDesc?: BilingualText;
    messageType?: PartnerMessageType;
    cosmeticId?: string;
    gemsAmount?: number;
    rarity?: PartnerCodeRecord['rarity'];
    accent?: string;
    expiryMinutes?: number;
    campaignId?: string;
    actor?: string;
  },
): { code: PartnerCodeRecord; message: PartnerMessageRecord } | null {
  if (!partner.verified || partner.status !== 'active') return null;

  const picked = options.rewardItem ?? null;
  const cosmeticId = options.cosmeticId ?? picked?.cosmeticId;
  const gemsAmount = Math.max(0, Math.trunc(options.gemsAmount ?? picked?.gemsBonus ?? 0));
  if (!cosmeticId && gemsAmount <= 0) return null; // Never issue fake empty codes

  const messageType: PartnerMessageType = options.messageType ?? picked?.messageType ?? 'YOS BONUS CODE';
  const title: BilingualText = options.customTitle ?? picked?.name ?? { ar: 'مكافأة شريك YOS', en: 'YOS Partner Reward' };
  const description: BilingualText =
    options.customDesc ?? picked?.description ?? { ar: 'كود رسمي مخصص لحسابك فقط.', en: 'Official code bound exclusively to your account.' };
  const rarity = options.rarity ?? picked?.rarity ?? 'legendary';
  const accent = options.accent ?? picked?.accent ?? '#facc15';
  const expiryMin = Math.max(5, options.expiryMinutes ?? store.settings.codeExpiryMinutes ?? 1440);

  const prefix = cosmeticId?.startsWith('skin_')
    ? 'YSKN'
    : cosmeticId?.startsWith('wrap_')
      ? 'YWRP'
      : cosmeticId
        ? 'YCOS'
        : 'YGEM';

  let codeStr = makePartnerCodeStr(prefix);
  while (store.codes.some((c) => c.code === codeStr)) {
    codeStr = makePartnerCodeStr(prefix);
  }

  const nowMs = Date.now();
  const sentAt = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + expiryMin * 60 * 1000).toISOString();

  const codeRec: PartnerCodeRecord = {
    id: `pcd_${crypto.randomBytes(5).toString('hex')}`,
    code: codeStr,
    ownerPlayerId: partner.playerId,
    ownerPartnerId: partner.partnerId,
    messageType,
    title,
    description,
    rewardKind: cosmeticId && gemsAmount > 0 ? 'bundle' : cosmeticId ? 'cosmetic' : 'gems',
    cosmeticId,
    cosmeticName: picked?.name,
    gemsAmount,
    rarity,
    accent,
    sentAt,
    expiresAt,
    redeemedAt: null,
    redeemedBy: null,
    status: 'active',
    campaignId: options.campaignId ?? 'camp_auto',
  };

  const messageRec: PartnerMessageRecord = {
    id: `pmsg_${crypto.randomBytes(5).toString('hex')}`,
    partnerId: partner.partnerId,
    playerId: partner.playerId,
    messageType,
    subject: title,
    body: description,
    codeId: codeRec.id,
    code: codeRec.code,
    cosmeticId,
    gemsAmount,
    rarity,
    accent,
    sentAt,
    expiresAt,
    readAt: null,
    from: options.actor ?? 'YOS PARTNER MAIL',
  };

  store.codes.unshift(codeRec);
  store.messages.unshift(messageRec);
  if (store.codes.length > 3000) store.codes.length = 3000;
  if (store.messages.length > 3000) store.messages.length = 3000;

  partner.codesReceivedCount += 1;
  partner.lastCampaignMailAt = sentAt;
  partner.updatedAt = sentAt;

  pushNotif(
    store,
    partner,
    cosmeticId?.startsWith('skin_') ? 'new_skin' : 'new_code',
    { ar: `وصل كود جديد: ${messageType}`, en: `New Code: ${messageType}` },
    { ar: `${title.ar} — افتح YOS PARTNER MAIL لاسترداده الآن.`, en: `${title.en} — Open YOS PARTNER MAIL to redeem.` },
  );
  pushAudit(store, options.actor ?? 'AUTO_MAILER', 'PARTNER_CODE_ISSUED', partner.partnerId, `${messageType} (${codeStr})`);
  return { code: codeRec, message: messageRec };
}

function runCampaignTickForPartner(store: PartnerStore, partner: PartnerRecord): boolean {
  if (!store.settings.campaignActive || !store.settings.availableCodePoolEnabled) return false;
  if (!partner.verified || partner.status !== 'active') return false;
  if (REAL_PARTNER_REWARD_POOL.length === 0) return false;

  const intervalMs = Math.max(30_000, store.settings.codeIntervalMs || 120_000);
  const lastMs = partner.lastCampaignMailAt ? new Date(partner.lastCampaignMailAt).getTime() : 0;
  if (Date.now() - lastMs < intervalMs) return false;

  const pickIndex = (partner.codesReceivedCount + Math.floor(Math.random() * 3)) % REAL_PARTNER_REWARD_POOL.length;
  const item = REAL_PARTNER_REWARD_POOL[pickIndex];
  const issued = issuePartnerCodeAndMail(store, partner, {
    rewardItem: item,
    campaignId: `camp_auto_${todayKey()}`,
    actor: 'YOS PARTNER MAIL',
  });
  return Boolean(issued);
}

function runGlobalCampaignTick(): void {
  const store = loadStore();
  let changed = expireOldCodes(store);
  if (store.settings.campaignActive && store.settings.availableCodePoolEnabled) {
    for (const partner of store.partners) {
      if (partner.status !== 'active' || !partner.verified) continue;
      // Auto-deliver campaign mail every 2 minutes to active partners
      if (runCampaignTickForPartner(store, partner)) {
        changed = true;
      }
      // Also ensure pending completed cycles are auto-paid if Auto Reward is ON
      if (store.settings.autoReward) {
        const cycle = store.cycles.find(
          (c) => c.partnerId === partner.partnerId && c.status === 'completed' && !c.paidAt,
        );
        if (cycle && payoutCompletedCycle(store, partner, cycle)) {
          changed = true;
        }
      }
    }
  }
  if (changed) {
    persist(store, ['partners', 'cycles', 'rewardTxs', 'codes', 'messages', 'notifications', 'auditLogs']);
  }
}

function detectSuspiciousPartnerSignals(store: PartnerStore, partner: PartnerRecord): string[] {
  const flags: string[] = [];
  const dupChannel = store.partners.filter(
    (p) => p.partnerId !== partner.partnerId && p.channelUrl.toLowerCase() === partner.channelUrl.toLowerCase(),
  );
  if (dupChannel.length > 0) flags.push('DUPLICATE_CHANNEL_URL');

  const partnerSessions = store.sessions.filter((s) => s.partnerId === partner.partnerId);
  const rejectedTotal = partnerSessions.reduce((sum, s) => sum + s.rejectedPings, 0);
  if (rejectedTotal >= 5) flags.push(`HIGH_REJECTED_PINGS:${rejectedTotal}`);

  const todayMs = partnerSessions
    .filter((s) => s.dayKey === todayKey())
    .reduce((sum, s) => sum + s.qualifiedMs, 0);
  if (todayMs >= store.settings.maxDailyQualifiedMs * 0.95) flags.push('NEAR_DAILY_CAP');

  return flags;
}

function buildPartnerMePayload(store: PartnerStore, playerId: string) {
  const partner = store.partners.find((p) => p.playerId === playerId) ?? null;
  const application =
    store.applications.find((a) => a.playerId === playerId && a.status === 'pending') ??
    store.applications.find((a) => a.playerId === playerId) ??
    null;

  if (!partner) {
    return {
      isPartner: false,
      partner: null,
      application,
      role: null,
      activeCycle: null,
      rewardHistory: [],
      codes: [],
      messages: [],
      missions: store.missions.filter((m) => m.enabled),
      submissions: [],
      notifications: [],
      settings: {
        rewardAmount: store.settings.rewardAmount,
        rewardIntervalMs: store.settings.rewardIntervalMs,
        autoReward: store.settings.autoReward,
        recurringReward: store.settings.recurringReward,
        campaignActive: store.settings.campaignActive,
        codeIntervalMs: store.settings.codeIntervalMs,
      },
      roles: store.roles,
    };
  }

  let changed = expireOldCodes(store);
  if (partner.status === 'active' && partner.verified && store.settings.campaignActive) {
    if (runCampaignTickForPartner(store, partner)) changed = true;
  }
  const activeCycle = ensureActiveCycle(store, partner);
  if (changed) {
    persist(store, ['partners', 'cycles', 'codes', 'messages', 'notifications', 'auditLogs']);
  }

  const role = store.roles.find((r) => r.id === partner.levelId) ?? store.roles[0];
  const partnerCodes = store.codes.filter((c) => c.ownerPlayerId === playerId).slice(0, 80);
  const partnerMessages = store.messages.filter((m) => m.playerId === playerId).slice(0, 120);
  const mergedCodes: PartnerCodeRecord[] = [...partnerCodes];
  if (externalCodeStatusResolver) {
    for (const msg of partnerMessages) {
      if (!msg.code || !msg.codeId || !msg.codeId.startsWith('sc_')) continue;
      if (mergedCodes.some((c) => c.id === msg.codeId || c.code === msg.code)) continue;
      const ext = externalCodeStatusResolver(msg.code);
      if (!ext) continue;
      mergedCodes.push({
        id: msg.codeId,
        code: msg.code,
        ownerPlayerId: msg.playerId,
        ownerPartnerId: msg.partnerId,
        messageType: msg.messageType,
        title: msg.subject,
        description: msg.body,
        rewardKind: 'cosmetic',
        cosmeticId: msg.cosmeticId,
        gemsAmount: msg.gemsAmount ?? 0,
        rarity: msg.rarity,
        accent: msg.accent,
        sentAt: msg.sentAt,
        expiresAt: ext.expiresAt ?? msg.expiresAt ?? msg.sentAt,
        redeemedAt: ext.redeemedAt ?? null,
        redeemedBy: ext.status === 'redeemed' ? msg.playerId : null,
        status: ext.status,
        campaignId: 'mythic_10_skins',
      });
    }
  }
  const nextCampaignInMs =
    store.settings.campaignActive && partner.lastCampaignMailAt
      ? Math.max(0, store.settings.codeIntervalMs - (Date.now() - new Date(partner.lastCampaignMailAt).getTime()))
      : store.settings.campaignActive
        ? 0
        : null;

  return {
    isPartner: true,
    partner,
    application,
    role,
    roles: store.roles,
    activeCycle,
    nextCampaignInMs,
    rewardHistory: store.rewardTxs.filter((t) => t.playerId === playerId).slice(0, 60),
    codes: mergedCodes,
    messages: partnerMessages,
    missions: store.missions.filter((m) => m.enabled),
    submissions: store.submissions.filter((s) => s.playerId === playerId).slice(0, 50),
    notifications: store.notifications.filter((n) => n.playerId === playerId).slice(0, 40),
    settings: {
      rewardAmount: store.settings.rewardAmount,
      rewardIntervalMs: store.settings.rewardIntervalMs,
      autoReward: store.settings.autoReward,
      recurringReward: store.settings.recurringReward,
      campaignActive: store.settings.campaignActive,
      codeIntervalMs: store.settings.codeIntervalMs,
    },
  };
}

function createPartnerFromApplication(
  store: PartnerStore,
  params: {
    playerId: string;
    displayName: string;
    partnerType: PartnerType;
    platform: PartnerPlatform;
    channelUrl: string;
    bio: string;
    actor: string;
    levelId?: PartnerLevelId;
  },
): PartnerRecord {
  const existing = store.partners.find((p) => p.playerId === params.playerId);
  const now = new Date().toISOString();
  if (existing) {
    existing.status = 'active';
    existing.verified = true;
    existing.goldenBadgeGranted = true;
    existing.displayName = params.displayName || existing.displayName;
    existing.partnerType = params.partnerType;
    existing.platform = params.platform;
    existing.channelUrl = params.channelUrl;
    existing.bio = params.bio || existing.bio;
    if (params.levelId) existing.levelId = params.levelId;
    existing.updatedAt = now;
    syncBadgeRecord(store, existing);
    ensureActiveCycle(store, existing);
    return existing;
  }

  const nextNum = 1001 + store.partners.length;
  const partner: PartnerRecord = {
    partnerId: `YOS-P-${nextNum}`,
    playerId: params.playerId,
    displayName: params.displayName || params.playerId,
    partnerType: params.partnerType,
    levelId: params.levelId ?? 'partner',
    status: 'active',
    verified: true,
    goldenBadgeGranted: true,
    platform: params.platform,
    channelUrl: params.channelUrl,
    bio: params.bio,
    approvedAt: now,
    approvedBy: params.actor,
    totalQualifiedMs: 0,
    totalGemsEarned: 0,
    totalCyclesCompleted: 0,
    totalMissionsCompleted: 0,
    codesReceivedCount: 0,
    codesRedeemedCount: 0,
    lastActivityAt: null,
    lastCampaignMailAt: null,
    achievements: [
      {
        ar: 'شريك رسمي معتمد — Y GOLD PARTNER',
        en: 'Official Verified Partner — Y GOLD PARTNER',
      },
    ],
    suspiciousFlags: [],
    updatedAt: now,
  };
  store.partners.unshift(partner);
  syncBadgeRecord(store, partner);
  ensureActiveCycle(store, partner);

  // Welcome notification & initial welcome gift code during active campaigns
  pushNotif(
    store,
    partner,
    'app_approved',
    { ar: 'تم قبولك في برنامج YOS PARTNER!', en: 'Approved for YOS PARTNER PROGRAM!' },
    {
      ar: `أهلاً بك ${partner.displayName}! تم تفعيل شارة Y GOLD PARTNER وبدأت دورة مكافأة 100,000 YOS GEMS.`,
      en: `Welcome ${partner.displayName}! Your Y GOLD PARTNER badge is live and your 100,000 GEMS cycle started.`,
    },
  );
  if (store.settings.campaignActive && store.settings.availableCodePoolEnabled) {
    issuePartnerCodeAndMail(store, partner, {
      rewardItem: REAL_PARTNER_REWARD_POOL[0],
      campaignId: 'camp_welcome',
      actor: 'YOS PARTNER TEAM',
    });
  }
  return partner;
}

// ---------------------------------------------------------------------------
// EXTERNAL INTEGRATION HELPERS (MYTHIC 10-SKIN CODE DELIVERY)
// ---------------------------------------------------------------------------
type ExternalCodeStatusResolver = (code: string) => {
  status: 'active' | 'redeemed' | 'expired' | 'revoked';
  expiresAt?: string;
  redeemedAt?: string | null;
} | null;

let externalCodeStatusResolver: ExternalCodeStatusResolver | null = null;

export function setExternalCodeStatusResolver(fn: ExternalCodeStatusResolver): void {
  externalCodeStatusResolver = fn;
}

export function getOwnerPartnerTarget(): { playerId: string; partnerId: string; displayName: string; email: string } {
  const store = loadStore();
  ensureOwnerPartnerEnrollment(store);
  const partner =
    store.partners.find((p) => p.playerId === OWNER_DEFAULT_PLAYER_ID) ??
    store.partners.find((p) => p.status === 'active' && p.verified);
  return {
    playerId: partner?.playerId ?? OWNER_DEFAULT_PLAYER_ID,
    partnerId: partner?.partnerId ?? 'YOS-P-1001',
    displayName: partner?.displayName ?? 'YOSSEF',
    email: OWNER_PARTNER_EMAIL,
  };
}

export function listActivePartnersBasic(): Array<{ partnerId: string; playerId: string; displayName: string; levelId: PartnerLevelId }> {
  const store = loadStore();
  return store.partners
    .filter((p) => p.status === 'active' && p.verified)
    .map((p) => ({
      partnerId: p.partnerId,
      playerId: p.playerId,
      displayName: p.displayName,
      levelId: p.levelId,
    }));
}

export function hasPartnerMessageByExternalRef(externalRef: string): boolean {
  const store = loadStore();
  return store.messages.some((m) => m.externalRef === externalRef);
}

export function deliverExternalPartnerMail(params: {
  playerId?: string;
  partnerId?: string;
  messageType: PartnerMessageType;
  subject: BilingualText;
  body: BilingualText;
  code: string;
  codeId: string;
  cosmeticId: string;
  rarity: PartnerCodeRecord['rarity'];
  accent: string;
  expiresAt: string;
  externalRef?: string;
  actor?: string;
  suppressNotification?: boolean;
}): PartnerMessageRecord | null {
  const store = loadStore();
  const partner =
    (params.partnerId ? store.partners.find((p) => p.partnerId === params.partnerId) : undefined) ??
    (params.playerId ? store.partners.find((p) => p.playerId === params.playerId) : undefined) ??
    store.partners.find((p) => p.playerId === OWNER_DEFAULT_PLAYER_ID);

  if (!partner) return null;

  if (params.externalRef) {
    const existing = store.messages.find((m) => m.externalRef === params.externalRef);
    if (existing) return existing;
  }

  const now = new Date().toISOString();
  const messageRec: PartnerMessageRecord = {
    id: `pmsg_${crypto.randomBytes(5).toString('hex')}`,
    partnerId: partner.partnerId,
    playerId: partner.playerId,
    messageType: params.messageType,
    subject: params.subject,
    body: params.body,
    codeId: params.codeId,
    code: params.code,
    cosmeticId: params.cosmeticId,
    gemsAmount: 0,
    rarity: params.rarity,
    accent: params.accent,
    sentAt: now,
    expiresAt: params.expiresAt,
    readAt: null,
    from: params.actor ?? 'MYTHIC SKIN VAULT',
    externalRef: params.externalRef,
  };

  store.messages.unshift(messageRec);
  if (store.messages.length > 3500) store.messages.length = 3500;
  partner.codesReceivedCount += 1;
  partner.updatedAt = now;

  if (!params.suppressNotification) {
    pushNotif(
      store,
      partner,
      'new_skin',
      { ar: `كود سكن أسطوري جديد: ${params.subject.ar}`, en: `New Mythic Skin Code: ${params.subject.en}` },
      { ar: 'افتح YOS PARTNER MAIL لنسخ الكود واسترداده الآن.', en: 'Open YOS PARTNER MAIL to copy and redeem your code.' },
    );
  }
  pushAudit(store, params.actor ?? 'MYTHIC_SKIN_VAULT', 'SKIN_CODE_MAIL_DELIVERED', partner.partnerId, `${params.cosmeticId} (${params.codeId})`);
  persist(store, ['partners', 'messages', 'notifications', 'auditLogs']);
  return messageRec;
}

export function incrementPartnerExternalRedemption(playerId: string, cosmeticId: string, codeId: string): void {
  const store = loadStore();
  const partner = store.partners.find((p) => p.playerId === playerId);
  if (!partner) return;
  partner.codesRedeemedCount += 1;
  partner.updatedAt = new Date().toISOString();
  pushAudit(store, playerId, 'MYTHIC_SKIN_CODE_REDEEMED', codeId, `Unlocked ${cosmeticId}`);
  persist(store, ['partners', 'auditLogs']);
}

// ---------------------------------------------------------------------------
// ROUTE REGISTRATION
// ---------------------------------------------------------------------------
export function registerPartnerProgramRoutes(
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

  if (!campaignTimerStarted) {
    campaignTimerStarted = true;
    const interval = setInterval(() => {
      try {
        runGlobalCampaignTick();
      } catch (err) {
        console.error('[partnerProgram] campaign tick error:', err);
      }
    }, 30_000);
    if (typeof interval.unref === 'function') interval.unref();
  }

  // ---------------- PUBLIC PROGRAM OVERVIEW ----------------
  app.get('/api/partners/overview', (_req: Request, res: Response) => {
    const store = loadStore();
    res.json({
      roles: store.roles,
      missions: store.missions.filter((m) => m.enabled),
      settings: {
        rewardAmount: store.settings.rewardAmount,
        rewardIntervalMs: store.settings.rewardIntervalMs,
        autoReward: store.settings.autoReward,
        recurringReward: store.settings.recurringReward,
        campaignActive: store.settings.campaignActive,
        codeIntervalMs: store.settings.codeIntervalMs,
      },
      stats: {
        totalApprovedPartners: store.partners.filter((p) => p.status === 'active' && p.verified).length,
        creatorsCount: store.partners.filter((p) => p.status === 'active' && p.partnerType === 'creator').length,
        developersCount: store.partners.filter((p) => p.status === 'active' && p.partnerType === 'developer').length,
        totalGemsDistributed: store.rewardTxs.reduce((s, t) => s + t.amount, 0),
      },
      rewardPoolPreview: REAL_PARTNER_REWARD_POOL.slice(0, 8),
    });
  });

  // ---------------- PUBLIC VERIFIED GOLDEN Y BADGES (NO EMAILS/SECRETS) ----------------
  app.get('/api/partners/badges', (_req: Request, res: Response) => {
    const store = loadStore();
    res.json({
      badges: store.badges,
    });
  });

  // ---------------- PUBLIC APPLICATION STATUS LOOKUP ----------------
  app.get('/api/partners/application-status', (req: Request, res: Response) => {
    const q = cleanStr(req.query.code || req.query.playerId, 80);
    if (!q) {
      res.status(400).json({ error: 'QUERY_REQUIRED' });
      return;
    }
    const store = loadStore();
    const appRec = store.applications.find(
      (a) => a.applicationCode.toLowerCase() === q.toLowerCase() || a.playerId === q,
    );
    if (!appRec) {
      res.status(404).json({ error: 'APPLICATION_NOT_FOUND' });
      return;
    }
    res.json({
      application: {
        applicationCode: appRec.applicationCode,
        displayName: appRec.displayName,
        partnerType: appRec.partnerType,
        platform: appRec.platform,
        status: appRec.status,
        reviewNote: appRec.reviewNote,
        createdAt: appRec.createdAt,
        reviewedAt: appRec.reviewedAt,
      },
    });
  });

  // ---------------- SUBMIT PARTNER APPLICATION ----------------
  app.post('/api/partners/apply', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, 80);
    const displayName = cleanStr(req.body?.displayName, 48);
    const partnerType: PartnerType = req.body?.partnerType === 'developer' ? 'developer' : 'creator';
    const validPlatforms: PartnerPlatform[] = ['YouTube', 'TikTok', 'Twitch', 'Facebook', 'Instagram', 'GitHub', 'Portfolio'];
    const platformRaw = cleanStr(req.body?.platform, 24) as PartnerPlatform;
    const platform: PartnerPlatform = validPlatforms.includes(platformRaw)
      ? platformRaw
      : partnerType === 'developer'
        ? 'GitHub'
        : 'YouTube';
    const channelUrl = safeHttpUrl(req.body?.channelUrl);
    const audienceOrProjects = cleanStr(req.body?.audienceOrProjects, 240);
    const reason = cleanStr(req.body?.reason, 500);
    const ownershipProof = cleanStr(req.body?.ownershipProof, 240);

    if (!playerId || !displayName || !channelUrl || reason.length < 10) {
      res.status(400).json({ error: 'INVALID_APPLICATION_FIELDS' });
      return;
    }

    const store = loadStore();
    if (store.partners.some((p) => p.playerId === playerId && p.status === 'active')) {
      res.status(409).json({ error: 'ALREADY_PARTNER' });
      return;
    }
    if (store.applications.some((a) => a.playerId === playerId && a.status === 'pending')) {
      res.status(409).json({ error: 'PENDING_APPLICATION_EXISTS' });
      return;
    }
    if (
      store.applications.some(
        (a) => a.channelUrl.toLowerCase() === channelUrl.toLowerCase() && a.status !== 'rejected',
      )
    ) {
      res.status(409).json({ error: 'DUPLICATE_CHANNEL_URL' });
      return;
    }

    const db = getAdminDb();
    const ipMasked = maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps);

    const appRec: PartnerApplicationRecord = {
      id: `papp_${crypto.randomBytes(5).toString('hex')}`,
      applicationCode: `YAPP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      playerId,
      displayName,
      partnerType,
      platform,
      channelUrl,
      audienceOrProjects,
      reason,
      ownershipProof: ownershipProof || 'Verification pending',
      status: 'pending',
      reviewNote: '',
      reviewedBy: null,
      reviewedAt: null,
      ipMasked,
      createdAt: new Date().toISOString(),
    };
    store.applications.unshift(appRec);
    pushAudit(store, playerId, 'PARTNER_APPLY', appRec.applicationCode, `${partnerType}/${platform} -> ${channelUrl}`, ipMasked);
    persist(store, ['applications', 'auditLogs']);
    res.status(201).json({ ok: true, application: appRec });
  });

  // ---------------- PARTNER DASHBOARD SNAPSHOT ----------------
  app.get('/api/partners/me', (req: Request, res: Response) => {
    const playerId = cleanStr(req.query.playerId, 80);
    const email = cleanStr(req.query.email, 120);
    const displayName = cleanStr(req.query.displayName, 48);
    if (!playerId) {
      res.status(400).json({ error: 'PLAYER_ID_REQUIRED' });
      return;
    }
    const store = loadStore();
    if (email && email.toLowerCase() === OWNER_PARTNER_EMAIL) {
      if (ensureOwnerPartnerEnrollment(store, email, playerId, displayName || undefined)) {
        persist(store, ['partners', 'badges', 'cycles', 'codes', 'messages', 'notifications', 'auditLogs']);
      }
    } else if (email && ensurePreApprovedPartnerEnrollment(store, email, playerId, displayName || undefined)) {
      persist(store, ['partners', 'badges', 'cycles', 'codes', 'messages', 'notifications', 'auditLogs']);
    }
    res.json(buildPartnerMePayload(store, playerId));
  });

  // ---------------- QUALIFIED SERVER-TRACKED ACTIVITY HEARTBEAT ----------------
  app.post('/api/partners/activity', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, 80);
    const interacted = Boolean(req.body?.interacted);
    const rawKind = cleanStr(req.body?.activityKind, 24);
    const allowedKinds: PartnerActivitySession['activityKind'][] = [
      'match',
      'lab',
      'lobby_active',
      'creator_work',
      'dev_work',
    ];
    const activityKind: PartnerActivitySession['activityKind'] = allowedKinds.includes(
      rawKind as PartnerActivitySession['activityKind'],
    )
      ? (rawKind as PartnerActivitySession['activityKind'])
      : 'lobby_active';

    if (!playerId) {
      res.status(400).json({ error: 'PLAYER_ID_REQUIRED' });
      return;
    }
    if (!interacted) {
      res.json({ ok: false, creditedMs: 0, reason: 'IDLE_ACTIVITY_IGNORED' });
      return;
    }

    const store = loadStore();
    const partner = store.partners.find((p) => p.playerId === playerId);
    if (!partner || !partner.verified || partner.status !== 'active') {
      res.status(403).json({ error: 'PARTNER_NOT_ACTIVE' });
      return;
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const today = todayKey();

    let session = store.sessions.find((s) => s.partnerId === partner.partnerId && s.dayKey === today);
    if (!session) {
      session = {
        id: `pses_${crypto.randomBytes(5).toString('hex')}`,
        partnerId: partner.partnerId,
        playerId,
        activityKind,
        startedAt: nowIso,
        lastPingAt: nowIso,
        qualifiedMs: 0,
        pingCount: 0,
        rejectedPings: 0,
        dayKey: today,
      };
      store.sessions.unshift(session);
    }

    const elapsedMs = session.pingCount > 0 ? nowMs - new Date(session.lastPingAt).getTime() : 30_000;
    if (session.pingCount > 0 && elapsedMs < store.settings.minPingGapMs) {
      session.rejectedPings += 1;
      partner.suspiciousFlags = detectSuspiciousPartnerSignals(store, partner);
      persist(store, ['sessions', 'partners']);
      res.status(429).json({ ok: false, creditedMs: 0, reason: 'PING_TOO_FREQUENT' });
      return;
    }

    const dailyRemaining = Math.max(0, store.settings.maxDailyQualifiedMs - session.qualifiedMs);
    if (dailyRemaining <= 0) {
      res.json({ ok: true, creditedMs: 0, reason: 'DAILY_QUALIFIED_CAP_REACHED' });
      return;
    }

    // Clamp delta to prevent client time manipulation
    const creditedMs = Math.min(Math.max(10_000, elapsedMs), store.settings.maxPingDeltaMs, dailyRemaining);
    session.activityKind = activityKind;
    session.lastPingAt = nowIso;
    session.qualifiedMs += creditedMs;
    session.pingCount += 1;

    partner.totalQualifiedMs += creditedMs;
    partner.lastActivityAt = nowIso;
    partner.updatedAt = nowIso;

    const cycle = ensureActiveCycle(store, partner);
    cycle.qualifiedMs = Math.min(cycle.targetMs, cycle.qualifiedMs + creditedMs);

    let paidOut = false;
    const progressRatio = cycle.targetMs > 0 ? cycle.qualifiedMs / cycle.targetMs : 0;

    if (!cycle.nearingNotified && progressRatio >= 0.85 && progressRatio < 1) {
      cycle.nearingNotified = true;
      pushNotif(
        store,
        partner,
        'reward_nearing',
        { ar: 'اقتربت مكافأة 100,000 جوهرة!', en: '100,000 GEMS Reward Almost Ready!' },
        {
          ar: `أكملت ${Math.round(progressRatio * 100)}% من الدورة #${cycle.cycleNumber}. استمر بالنشاط المؤهل!`,
          en: `You reached ${Math.round(progressRatio * 100)}% of Cycle #${cycle.cycleNumber}. Keep going!`,
        },
      );
    }

    if (cycle.qualifiedMs >= cycle.targetMs && cycle.status === 'active') {
      cycle.status = 'completed';
      cycle.completedAt = nowIso;
      pushNotif(
        store,
        partner,
        'cycle_complete',
        { ar: `اكتملت دورة المكافأة #${cycle.cycleNumber}!`, en: `Reward Cycle #${cycle.cycleNumber} Complete!` },
        { ar: 'تم استحقاق مكافأة الشراكة وجارٍ إيداعها في محفظة YOS Wallet.', en: 'Your partner reward is qualified and being credited to your YOS Wallet.' },
      );
      if (store.settings.autoReward) {
        paidOut = payoutCompletedCycle(store, partner, cycle);
      }
    }

    maybeCheckLevelPromotion(store, partner);
    partner.suspiciousFlags = detectSuspiciousPartnerSignals(store, partner);
    if (store.settings.campaignActive) {
      runCampaignTickForPartner(store, partner);
    }

    persist(store, ['partners', 'sessions', 'cycles', 'rewardTxs', 'codes', 'messages', 'badges', 'notifications', 'auditLogs']);

    res.json({
      ok: true,
      creditedMs,
      paidOut,
      activeCycle: ensureActiveCycle(store, partner),
      economySnapshot: paidOut ? getEconomySnapshotForPlayer(playerId) : undefined,
      me: buildPartnerMePayload(store, playerId),
    });
  });

  // ---------------- REDEEM PARTNER CODE (ACCOUNT-BOUND, SINGLE-USE) ----------------
  app.post('/api/partners/codes/redeem', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, 80);
    const rawCode = cleanStr(req.body?.code, 60).toUpperCase();
    if (!playerId || !rawCode) {
      res.status(400).json({ error: 'CODE_AND_PLAYER_REQUIRED' });
      return;
    }

    const store = loadStore();
    expireOldCodes(store);
    const codeRec = store.codes.find((c) => c.code.toUpperCase() === rawCode);
    if (!codeRec) {
      res.status(404).json({ error: 'CODE_NOT_FOUND' });
      return;
    }
    if (codeRec.ownerPlayerId !== playerId) {
      pushAudit(store, playerId, 'CODE_CROSS_ACCOUNT_BLOCKED', codeRec.code, `Owned by ${codeRec.ownerPartnerId}`);
      persist(store, ['auditLogs']);
      res.status(403).json({ error: 'CODE_WRONG_OWNER' });
      return;
    }
    if (codeRec.status === 'redeemed' || codeRec.redeemedAt) {
      res.status(409).json({ error: 'CODE_ALREADY_REDEEMED' });
      return;
    }
    if (codeRec.status === 'expired' || new Date(codeRec.expiresAt).getTime() <= Date.now()) {
      codeRec.status = 'expired';
      persist(store, ['codes']);
      res.status(410).json({ error: 'CODE_EXPIRED' });
      return;
    }
    if (codeRec.status === 'revoked') {
      res.status(403).json({ error: 'CODE_REVOKED' });
      return;
    }

    const partner = store.partners.find((p) => p.playerId === playerId);
    if (!partner || partner.status !== 'active' || !partner.verified) {
      res.status(403).json({ error: 'PARTNER_NOT_ACTIVE' });
      return;
    }

    const now = new Date().toISOString();
    codeRec.status = 'redeemed';
    codeRec.redeemedAt = now;
    codeRec.redeemedBy = playerId;
    partner.codesRedeemedCount += 1;
    partner.updatedAt = now;

    const unlockedCosmeticIds: string[] = [];
    if (codeRec.cosmeticId) {
      unlockCosmeticAtomic({
        playerId,
        cosmeticId: codeRec.cosmeticId,
        sourceId: `partner_code_${codeRec.id}`,
        idempotencyKey: `pcode_cos_${codeRec.id}_${playerId}`,
      });
      unlockedCosmeticIds.push(codeRec.cosmeticId);
    }

    let gemsCredited = 0;
    if (codeRec.gemsAmount > 0) {
      const idemKey = `pcode_gem_${codeRec.id}_${playerId}`;
      const { tx, wallet, duplicated } = creditYosWalletAtomic({
        playerId,
        displayName: partner.displayName,
        amount: codeRec.gemsAmount,
        kind: 'partner_code',
        description: {
          ar: `استرداد كود شريك ${codeRec.code}: ${codeRec.title.ar}`,
          en: `Redeemed Partner Code ${codeRec.code}: ${codeRec.title.en}`,
        },
        idempotencyKey: idemKey,
        actor: 'YOS_PARTNER_CODE',
        meta: { codeId: codeRec.id, messageType: codeRec.messageType },
      });
      if (!duplicated) {
        gemsCredited = codeRec.gemsAmount;
        partner.totalGemsEarned += codeRec.gemsAmount;
        store.rewardTxs.unshift({
          id: `prtx_${crypto.randomBytes(5).toString('hex')}`,
          cycleId: codeRec.id,
          partnerId: partner.partnerId,
          playerId,
          amount: codeRec.gemsAmount,
          walletTxId: tx.id,
          walletTxRef: tx.txRef,
          balanceAfter: wallet.balance,
          kind: 'code_bonus',
          note: {
            ar: `بونص كود ${codeRec.messageType} (${codeRec.code})`,
            en: `Code bonus ${codeRec.messageType} (${codeRec.code})`,
          },
          idempotencyKey: idemKey,
          createdAt: now,
        });
      }
    }

    pushAudit(store, playerId, 'PARTNER_CODE_REDEEMED', codeRec.code, `cosmetics=${unlockedCosmeticIds.join(',')} gems=${gemsCredited}`);
    persist(store, ['partners', 'codes', 'rewardTxs', 'auditLogs']);

    res.json({
      ok: true,
      code: codeRec,
      unlockedCosmeticIds,
      gemsCredited,
      economySnapshot: getEconomySnapshotForPlayer(playerId),
      me: buildPartnerMePayload(store, playerId),
    });
  });

  // ---------------- MARK MAIL / NOTIFICATIONS READ ----------------
  app.post('/api/partners/messages/:id/read', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, 80);
    const store = loadStore();
    const msg = store.messages.find((m) => m.id === req.params.id && m.playerId === playerId);
    if (msg && !msg.readAt) {
      msg.readAt = new Date().toISOString();
      persist(store, ['messages']);
    }
    res.json({ ok: true });
  });

  app.post('/api/partners/notifications/read-all', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, 80);
    const store = loadStore();
    for (const n of store.notifications) {
      if (n.playerId === playerId) n.read = true;
    }
    persist(store, ['notifications']);
    res.json({ ok: true });
  });

  // ---------------- SUBMIT CREATOR / DEVELOPER MISSION PROOF ----------------
  app.post('/api/partners/missions/submit', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, 80);
    const missionId = cleanStr(req.body?.missionId, 60);
    const proofUrl = safeHttpUrl(req.body?.proofUrl);
    const notes = cleanStr(req.body?.notes, 400);

    if (!playerId || !missionId || !proofUrl) {
      res.status(400).json({ error: 'INVALID_SUBMISSION' });
      return;
    }

    const store = loadStore();
    const partner = store.partners.find((p) => p.playerId === playerId && p.status === 'active' && p.verified);
    if (!partner) {
      res.status(403).json({ error: 'PARTNER_NOT_ACTIVE' });
      return;
    }
    const mission = store.missions.find((m) => m.id === missionId && m.enabled);
    if (!mission) {
      res.status(404).json({ error: 'MISSION_NOT_FOUND' });
      return;
    }
    if (!mission.repeatable && store.submissions.some((s) => s.playerId === playerId && s.missionId === missionId && s.status !== 'rejected')) {
      res.status(409).json({ error: 'MISSION_ALREADY_SUBMITTED' });
      return;
    }

    const sub: PartnerMissionSubmission = {
      id: `pmsub_${crypto.randomBytes(5).toString('hex')}`,
      missionId: mission.id,
      partnerId: partner.partnerId,
      playerId,
      displayName: partner.displayName,
      proofUrl,
      notes,
      status: 'pending',
      reviewNote: '',
      reviewedBy: null,
      rewardPaid: false,
      createdAt: new Date().toISOString(),
      reviewedAt: null,
    };
    store.submissions.unshift(sub);
    pushAudit(store, playerId, 'MISSION_SUBMITTED', mission.id, proofUrl);
    persist(store, ['submissions', 'auditLogs']);
    res.status(201).json({ ok: true, submission: sub, me: buildPartnerMePayload(store, playerId) });
  });

  // ---------------------------------------------------------------------------
  // GOD ADMIN — PARTNER CENTER ROUTES (/api/admin/partners/*)
  // ---------------------------------------------------------------------------
  app.get('/api/admin/partners/overview', helpers.requireAdmin('dashboard.read'), (_req: Request, res: Response) => {
    const store = loadStore();
    expireOldCodes(store);
    const totalGemsPaid = store.rewardTxs.reduce((s, t) => s + t.amount, 0);
    const suspiciousPartners = store.partners.filter((p) => p.suspiciousFlags.length > 0);
    const knownPlayers = listEconomyPlayersBasic();

    res.json({
      stats: {
        totalPartners: store.partners.length,
        activePartners: store.partners.filter((p) => p.status === 'active').length,
        pendingApplications: store.applications.filter((a) => a.status === 'pending').length,
        pendingSubmissions: store.submissions.filter((s) => s.status === 'pending').length,
        totalGemsPaid,
        totalCodesIssued: store.codes.length,
        totalCodesRedeemed: store.codes.filter((c) => c.status === 'redeemed').length,
        suspiciousCount: suspiciousPartners.length,
      },
      settings: store.settings,
      roles: store.roles,
      partners: store.partners.map((p) => ({
        ...p,
        activeCycle: store.cycles.find((c) => c.partnerId === p.partnerId && c.status === 'active') ?? null,
      })),
      applications: store.applications,
      missions: store.missions,
      submissions: store.submissions,
      codes: store.codes.slice(0, 120),
      rewardTxs: store.rewardTxs.slice(0, 120),
      auditLogs: store.auditLogs.slice(0, 120),
      rewardPool: REAL_PARTNER_REWARD_POOL,
      knownPlayers,
    });
  });

  // Admin: Update Reward / Campaign Settings (100k, 3h, Auto, Recurring, 2-min interval, Campaign ON/OFF)
  app.put('/api/admin/partners/settings', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
    const staff = helpers.getAdminStaff(req);
    const store = loadStore();
    const b = req.body ?? {};
    if (typeof b.rewardAmount === 'number') store.settings.rewardAmount = Math.max(0, Math.min(5_000_000, Math.trunc(b.rewardAmount)));
    if (typeof b.rewardIntervalMinutes === 'number') store.settings.rewardIntervalMs = Math.max(1, Math.min(10_080, b.rewardIntervalMinutes)) * 60 * 1000;
    if (typeof b.autoReward === 'boolean') store.settings.autoReward = b.autoReward;
    if (typeof b.recurringReward === 'boolean') store.settings.recurringReward = b.recurringReward;
    if (typeof b.campaignActive === 'boolean') store.settings.campaignActive = b.campaignActive;
    if (typeof b.codeIntervalSeconds === 'number') store.settings.codeIntervalMs = Math.max(30, Math.min(86_400, b.codeIntervalSeconds)) * 1000;
    if (typeof b.codeExpiryMinutes === 'number') store.settings.codeExpiryMinutes = Math.max(5, Math.min(43_200, Math.trunc(b.codeExpiryMinutes)));
    if (typeof b.availableCodePoolEnabled === 'boolean') store.settings.availableCodePoolEnabled = b.availableCodePoolEnabled;

    // Update active un-paid cycles to reflect new reward config
    for (const c of store.cycles) {
      if (c.status === 'active' && !c.paidAt) {
        c.targetMs = store.settings.rewardIntervalMs;
        c.rewardAmount = store.settings.rewardAmount;
      }
    }

    const db = getAdminDb();
    const ipMasked = maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps);
    pushAudit(store, staff?.username || 'ADMIN', 'PARTNER_SETTINGS_UPDATED', 'GLOBAL', JSON.stringify(store.settings), ipMasked);
    appendAuditLog(db, {
      actorUsername: staff?.username || 'ADMIN',
      actorRole: staff?.role || 'ADMIN',
      action: 'PARTNER_SETTINGS_UPDATED',
      targetAccount: 'YOS_PARTNER_PROGRAM',
      beforeValue: '-',
      afterValue: `amt=${store.settings.rewardAmount}, intMs=${store.settings.rewardIntervalMs}, camp=${store.settings.campaignActive}`,
      reason: cleanStr(b.reason, 140) || 'Admin updated Partner Program settings',
      result: 'SUCCESS',
      ipMasked,
    });
    saveAdminDb(db);
    persist(store, ['settings', 'cycles', 'auditLogs']);
    res.json({ ok: true, settings: store.settings });
  });

  // Admin: Approve or Reject Application
  app.post('/api/admin/partners/applications/:id/review', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
    const staff = helpers.getAdminStaff(req);
    const store = loadStore();
    const appRec = store.applications.find((a) => a.id === req.params.id);
    if (!appRec) {
      res.status(404).json({ error: 'APPLICATION_NOT_FOUND' });
      return;
    }
    const decision = req.body?.decision === 'approve' ? 'approved' : 'rejected';
    const note = cleanStr(req.body?.note, 220);
    appRec.status = decision;
    appRec.reviewNote = note;
    appRec.reviewedBy = staff?.username || 'ADMIN';
    appRec.reviewedAt = new Date().toISOString();

    let partner: PartnerRecord | null = null;
    if (decision === 'approved') {
      partner = createPartnerFromApplication(store, {
        playerId: appRec.playerId,
        displayName: appRec.displayName,
        partnerType: appRec.partnerType,
        platform: appRec.platform,
        channelUrl: appRec.channelUrl,
        bio: appRec.audienceOrProjects,
        actor: staff?.username || 'ADMIN',
      });
    }

    const db = getAdminDb();
    const ipMasked = maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps);
    pushAudit(store, staff?.username || 'ADMIN', `PARTNER_APP_${decision.toUpperCase()}`, appRec.applicationCode, `${appRec.displayName}: ${note}`, ipMasked);
    persist(store, ['applications', 'partners', 'badges', 'cycles', 'codes', 'messages', 'notifications', 'auditLogs']);
    res.json({ ok: true, application: appRec, partner });
  });

  // Admin: Directly Enroll & Verify a Player as Partner (skip application queue)
  app.post('/api/admin/partners/enroll', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
    const staff = helpers.getAdminStaff(req);
    const playerId = cleanStr(req.body?.playerId, 80);
    const displayName = cleanStr(req.body?.displayName, 48) || playerId;
    const partnerType: PartnerType = req.body?.partnerType === 'developer' ? 'developer' : 'creator';
    const levelId = (cleanStr(req.body?.levelId, 20) || 'partner') as PartnerLevelId;
    const platform = (cleanStr(req.body?.platform, 24) || (partnerType === 'developer' ? 'GitHub' : 'YouTube')) as PartnerPlatform;
    const channelUrl = safeHttpUrl(req.body?.channelUrl) ?? 'https://yosbros-royale.official/partner';
    if (!playerId) {
      res.status(400).json({ error: 'PLAYER_ID_REQUIRED' });
      return;
    }

    const store = loadStore();
    const validLevel = store.roles.some((r) => r.id === levelId) ? levelId : 'partner';
    const partner = createPartnerFromApplication(store, {
      playerId,
      displayName,
      partnerType,
      platform,
      channelUrl,
      bio: cleanStr(req.body?.bio, 200) || 'Official YOSBROS Partner',
      actor: staff?.username || 'ADMIN',
      levelId: validLevel,
    });
    pushAudit(store, staff?.username || 'ADMIN', 'PARTNER_DIRECT_ENROLL', partner.partnerId, `${playerId} (${partnerType}/${validLevel})`);
    persist(store, ['partners', 'badges', 'cycles', 'codes', 'messages', 'notifications', 'auditLogs']);
    res.json({ ok: true, partner });
  });

  // Admin: Update Partner (status, level, Golden Y Badge, verify, force-pay current cycle)
  app.patch('/api/admin/partners/:partnerId', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
    const staff = helpers.getAdminStaff(req);
    const store = loadStore();
    const partner = store.partners.find((p) => p.partnerId === req.params.partnerId || p.playerId === req.params.partnerId);
    if (!partner) {
      res.status(404).json({ error: 'PARTNER_NOT_FOUND' });
      return;
    }
    const b = req.body ?? {};
    if (b.status === 'active' || b.status === 'suspended' || b.status === 'revoked') {
      partner.status = b.status;
    }
    if (typeof b.verified === 'boolean') partner.verified = b.verified;
    if (typeof b.goldenBadgeGranted === 'boolean') partner.goldenBadgeGranted = b.goldenBadgeGranted;
    if (b.levelId && store.roles.some((r) => r.id === b.levelId) && partner.levelId !== b.levelId) {
      partner.levelId = b.levelId;
      pushNotif(
        store,
        partner,
        'level_promoted',
        { ar: `تم تعديل رتبتك إلى ${b.levelId.toUpperCase()}`, en: `Partner Level Updated: ${b.levelId.toUpperCase()}` },
        { ar: 'تم تحديث مستوى شراكتك من لوحة الإدارة الرسمية.', en: 'Your partnership level was updated by YOS Admin.' },
      );
    }
    if (b.partnerType === 'creator' || b.partnerType === 'developer') {
      partner.partnerType = b.partnerType;
    }
    partner.updatedAt = new Date().toISOString();
    syncBadgeRecord(store, partner);
    pushAudit(store, staff?.username || 'ADMIN', 'PARTNER_UPDATED', partner.partnerId, cleanStr(JSON.stringify(b), 200));
    persist(store, ['partners', 'badges', 'notifications', 'auditLogs']);
    res.json({ ok: true, partner });
  });

  // Admin: Grant Manual Partner Reward Cycle Payout (for verified payout / admin bonus)
  app.post('/api/admin/partners/:partnerId/grant-reward', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
    const staff = helpers.getAdminStaff(req);
    const store = loadStore();
    const partner = store.partners.find((p) => p.partnerId === req.params.partnerId || p.playerId === req.params.partnerId);
    if (!partner || partner.status !== 'active' || !partner.verified) {
      res.status(404).json({ error: 'ACTIVE_PARTNER_REQUIRED' });
      return;
    }
    const mode = req.body?.mode === 'bonus' ? 'bonus' : 'complete_cycle';
    if (mode === 'complete_cycle') {
      const cycle = ensureActiveCycle(store, partner);
      cycle.qualifiedMs = cycle.targetMs;
      cycle.status = 'completed';
      cycle.completedAt = new Date().toISOString();
      const paid = payoutCompletedCycle(store, partner, cycle);
      persist(store, ['partners', 'cycles', 'rewardTxs', 'notifications', 'auditLogs']);
      res.json({ ok: paid, paidOut: paid, economySnapshot: getEconomySnapshotForPlayer(partner.playerId) });
      return;
    }
    const amount = Math.max(100, Math.min(2_000_000, Math.trunc(Number(req.body?.amount ?? store.settings.rewardAmount))));
    const reason = cleanStr(req.body?.reason, 180) || 'Admin Partner Bonus';
    const idemKey = `adm_pbonus_${partner.partnerId}_${Date.now()}`;
    const { tx, wallet } = creditYosWalletAtomic({
      playerId: partner.playerId,
      displayName: partner.displayName,
      amount,
      kind: 'partner_reward',
      description: { ar: `مكافأة إدارية للشريك: ${reason}`, en: `Admin partner bonus: ${reason}` },
      idempotencyKey: idemKey,
      actor: staff?.username || 'ADMIN',
    });
    partner.totalGemsEarned += amount;
    store.rewardTxs.unshift({
      id: `prtx_${crypto.randomBytes(5).toString('hex')}`,
      cycleId: 'admin_bonus',
      partnerId: partner.partnerId,
      playerId: partner.playerId,
      amount,
      walletTxId: tx.id,
      walletTxRef: tx.txRef,
      balanceAfter: wallet.balance,
      kind: 'admin_bonus',
      note: { ar: reason, en: reason },
      idempotencyKey: idemKey,
      createdAt: new Date().toISOString(),
    });
    pushNotif(
      store,
      partner,
      'reward_arrived',
      { ar: `مكافأة إضافية: +${amount.toLocaleString()} جوهرة`, en: `Bonus Reward: +${amount.toLocaleString()} GEMS` },
      { ar: reason, en: reason },
    );
    pushAudit(store, staff?.username || 'ADMIN', 'PARTNER_MANUAL_BONUS', partner.partnerId, `+${amount} GEMS (${reason})`);
    persist(store, ['partners', 'rewardTxs', 'notifications', 'auditLogs']);
    res.json({ ok: true, tx, economySnapshot: getEconomySnapshotForPlayer(partner.playerId) });
  });

  // Admin: Review Mission Submission (Approve pays real Gems + Cosmetic!)
  app.post('/api/admin/partners/submissions/:id/review', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
    const staff = helpers.getAdminStaff(req);
    const store = loadStore();
    const sub = store.submissions.find((s) => s.id === req.params.id);
    if (!sub) {
      res.status(404).json({ error: 'SUBMISSION_NOT_FOUND' });
      return;
    }
    const decision = req.body?.decision === 'approve' ? 'approved' : 'rejected';
    sub.status = decision;
    sub.reviewNote = cleanStr(req.body?.note, 200);
    sub.reviewedBy = staff?.username || 'ADMIN';
    sub.reviewedAt = new Date().toISOString();

    if (decision === 'approved' && !sub.rewardPaid) {
      const partner = store.partners.find((p) => p.partnerId === sub.partnerId);
      const mission = store.missions.find((m) => m.id === sub.missionId);
      if (partner && mission) {
        const idemKey = `pmis_${sub.id}`;
        const { tx, wallet, duplicated } = creditYosWalletAtomic({
          playerId: partner.playerId,
          displayName: partner.displayName,
          amount: mission.rewardGems,
          kind: 'partner_mission',
          description: {
            ar: `مكافأة مهمة شريك: ${mission.title.ar}`,
            en: `Partner Mission Reward: ${mission.title.en}`,
          },
          idempotencyKey: idemKey,
          actor: staff?.username || 'ADMIN',
        });
        if (!duplicated) {
          sub.rewardPaid = true;
          partner.totalGemsEarned += mission.rewardGems;
          partner.totalMissionsCompleted += 1;
          store.rewardTxs.unshift({
            id: `prtx_${crypto.randomBytes(5).toString('hex')}`,
            cycleId: sub.id,
            partnerId: partner.partnerId,
            playerId: partner.playerId,
            amount: mission.rewardGems,
            walletTxId: tx.id,
            walletTxRef: tx.txRef,
            balanceAfter: wallet.balance,
            kind: 'mission_reward',
            note: mission.title,
            idempotencyKey: idemKey,
            createdAt: new Date().toISOString(),
          });
        }
        if (mission.rewardCosmeticId) {
          unlockCosmeticAtomic({
            playerId: partner.playerId,
            cosmeticId: mission.rewardCosmeticId,
            sourceId: `partner_mission_${mission.id}`,
            idempotencyKey: `pmis_cos_${sub.id}`,
          });
        }
        pushNotif(
          store,
          partner,
          'reward_arrived',
          { ar: `تم قبول مهمة: ${mission.title.ar}`, en: `Mission Approved: ${mission.title.en}` },
          { ar: `تم إضافة +${mission.rewardGems.toLocaleString()} YOS GEMS إلى محفظتك.`, en: `+${mission.rewardGems.toLocaleString()} YOS GEMS credited.` },
        );
        maybeCheckLevelPromotion(store, partner);
      }
    }

    pushAudit(store, staff?.username || 'ADMIN', `MISSION_${decision.toUpperCase()}`, sub.id, `${sub.displayName} (${sub.missionId})`);
    persist(store, ['submissions', 'partners', 'rewardTxs', 'badges', 'notifications', 'auditLogs']);
    res.json({ ok: true, submission: sub });
  });

  // Admin: Generate Single or Bulk Unique Codes + Send Partner Mail
  app.post('/api/admin/partners/codes/send', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
    const staff = helpers.getAdminStaff(req);
    const store = loadStore();
    const target = cleanStr(req.body?.target, 80) || 'all';
    const cosmeticId = cleanStr(req.body?.cosmeticId, 60) || undefined;
    const gemsAmount = Math.max(0, Math.min(1_000_000, Math.trunc(Number(req.body?.gemsAmount ?? 0))));
    const expiryMinutes = Math.max(5, Math.min(43_200, Math.trunc(Number(req.body?.expiryMinutes ?? store.settings.codeExpiryMinutes))));
    const messageType = (cleanStr(req.body?.messageType, 40) || 'YOS BONUS CODE') as PartnerMessageType;
    const customTitleAr = cleanStr(req.body?.titleAr, 100);
    const customTitleEn = cleanStr(req.body?.titleEn, 100);
    const customDescAr = cleanStr(req.body?.descAr, 260);
    const customDescEn = cleanStr(req.body?.descEn, 260);

    const poolItem = cosmeticId ? REAL_PARTNER_REWARD_POOL.find((r) => r.cosmeticId === cosmeticId) : undefined;
    const targets =
      target === 'all'
        ? store.partners.filter((p) => p.status === 'active' && p.verified)
        : store.partners.filter((p) => (p.partnerId === target || p.playerId === target) && p.status === 'active');

    if (targets.length === 0) {
      res.status(404).json({ error: 'NO_ELIGIBLE_PARTNERS' });
      return;
    }

    let sentCount = 0;
    const createdCodes: PartnerCodeRecord[] = [];
    for (const p of targets) {
      const issued = issuePartnerCodeAndMail(store, p, {
        rewardItem: poolItem,
        cosmeticId: cosmeticId || poolItem?.cosmeticId,
        gemsAmount,
        messageType,
        customTitle: customTitleAr || customTitleEn ? { ar: customTitleAr || customTitleEn, en: customTitleEn || customTitleAr } : undefined,
        customDesc: customDescAr || customDescEn ? { ar: customDescAr || customDescEn, en: customDescEn || customDescAr } : undefined,
        expiryMinutes,
        campaignId: `camp_admin_${Date.now()}`,
        actor: staff?.username || 'ADMIN',
      });
      if (issued) {
        sentCount++;
        createdCodes.push(issued.code);
      }
    }

    if (sentCount === 0) {
      res.status(400).json({ error: 'EMPTY_CODE_REWARD_BLOCKED' });
      return;
    }

    persist(store, ['partners', 'codes', 'messages', 'notifications', 'auditLogs']);
    res.json({ ok: true, sentCount, codes: createdCodes });
  });

  // Admin: Send Plain Partner Mail Message (no code)
  app.post('/api/admin/partners/messages/send', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
    const staff = helpers.getAdminStaff(req);
    const store = loadStore();
    const target = cleanStr(req.body?.target, 80) || 'all';
    const subjectAr = cleanStr(req.body?.subjectAr, 120);
    const subjectEn = cleanStr(req.body?.subjectEn, 120);
    const bodyAr = cleanStr(req.body?.bodyAr, 500);
    const bodyEn = cleanStr(req.body?.bodyEn, 500);
    if (!subjectAr && !subjectEn) {
      res.status(400).json({ error: 'SUBJECT_REQUIRED' });
      return;
    }
    const targets =
      target === 'all'
        ? store.partners.filter((p) => p.status === 'active')
        : store.partners.filter((p) => p.partnerId === target || p.playerId === target);

    const now = new Date().toISOString();
    for (const p of targets) {
      store.messages.unshift({
        id: `pmsg_${crypto.randomBytes(5).toString('hex')}`,
        partnerId: p.partnerId,
        playerId: p.playerId,
        messageType: 'PARTNER REWARD',
        subject: { ar: subjectAr || subjectEn, en: subjectEn || subjectAr },
        body: { ar: bodyAr || bodyEn, en: bodyEn || bodyAr },
        codeId: null,
        code: null,
        rarity: 'rare',
        accent: '#a855f7',
        sentAt: now,
        expiresAt: null,
        readAt: null,
        from: staff?.username || 'YOS ADMIN',
      });
      pushNotif(
        store,
        p,
        'system',
        { ar: `رسالة جديدة: ${subjectAr || subjectEn}`, en: `New Mail: ${subjectEn || subjectAr}` },
        { ar: bodyAr || bodyEn, en: bodyEn || bodyAr },
      );
    }
    pushAudit(store, staff?.username || 'ADMIN', 'PARTNER_MAIL_SENT', target, `count=${targets.length} (${subjectEn || subjectAr})`);
    persist(store, ['messages', 'notifications', 'auditLogs']);
    res.json({ ok: true, sentCount: targets.length });
  });

  // Admin: Export Partner Reports (JSON or CSV)
  app.get('/api/admin/partners/export', helpers.requireAdmin('reports.export'), (req: Request, res: Response) => {
    const store = loadStore();
    const format = req.query.format === 'csv' ? 'csv' : 'json';
    if (format === 'csv') {
      const header = 'partnerId,playerId,displayName,type,level,status,verified,qualifiedHours,gemsEarned,cycles,missions,codesReceived,codesRedeemed,flags';
      const lines = store.partners.map((p) =>
        [
          p.partnerId,
          p.playerId,
          `"${p.displayName.replace(/"/g, '""')}"`,
          p.partnerType,
          p.levelId,
          p.status,
          p.verified,
          (p.totalQualifiedMs / 3600000).toFixed(2),
          p.totalGemsEarned,
          p.totalCyclesCompleted,
          p.totalMissionsCompleted,
          p.codesReceivedCount,
          p.codesRedeemedCount,
          `"${p.suspiciousFlags.join('|')}"`,
        ].join(','),
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="yos-partners-report.csv"');
      res.send([header, ...lines].join('\n'));
      return;
    }
    res.json({
      exportedAt: new Date().toISOString(),
      settings: store.settings,
      partners: store.partners,
      applications: store.applications,
      rewardTxs: store.rewardTxs,
      codes: store.codes,
      submissions: store.submissions,
    });
  });
}
