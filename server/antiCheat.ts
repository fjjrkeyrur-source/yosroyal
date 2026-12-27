import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, NextFunction, Request, Response } from 'express';
import { appendAuditLog, getAdminDb, maskIp, saveAdminDb } from './adminDb.ts';
import type {
  AdminDatabase,
  AdminPlayerRecord,
  BanAppealRecord,
  BanEvidenceItem,
  BanRecord,
  CheatViolationType,
  PlayerNotificationRecord,
  RecoveryCodeRecord,
  StaffAccount,
  SuspiciousEventRecord,
} from './adminTypes.ts';

const PROTECTED_OWNER_EMAIL = 'fjjrkeyrur@gmail.com';
const verifiedProtectedOwnerIds = new Set<string>();

let cachedFirebaseProjectId: string | null = null;
function getFirebaseProjectId(): string {
  if (cachedFirebaseProjectId) return cachedFirebaseProjectId;
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
      if (parsed.projectId && typeof parsed.projectId === 'string') {
        cachedFirebaseProjectId = parsed.projectId;
        return cachedFirebaseProjectId;
      }
    }
  } catch {
    // Fallback to configured project ID below
  }
  cachedFirebaseProjectId = 'gen-lang-client-0636940864';
  return cachedFirebaseProjectId;
}

const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
let certCache: { certs: Record<string, string>; fetchedAt: number; expiresAt: number } = {
  certs: {},
  fetchedAt: 0,
  expiresAt: 0,
};

async function getFirebasePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && now < certCache.expiresAt && Object.keys(certCache.certs).length > 0) {
    return certCache.certs;
  }
  try {
    const res = await fetch(FIREBASE_CERTS_URL);
    if (!res.ok) return certCache.certs;
    const certs = (await res.json()) as Record<string, string>;
    const cc = res.headers.get('cache-control') || '';
    const maxAgeMatch = cc.match(/max-age=(\d+)/i);
    const maxAgeMs = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) * 1000 : 3600_000;
    certCache = { certs, fetchedAt: now, expiresAt: now + maxAgeMs };
    return certs;
  } catch {
    return certCache.certs;
  }
}

async function verifyFirebaseProtectedOwner(
  req: Request,
): Promise<{ uid: string; email: string } | null> {
  try {
    const authHeader = String(req.headers.authorization || '');
    if (!authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.slice(7).trim();
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;

    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
      return null;
    }

    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      aud?: unknown;
      iss?: unknown;
      sub?: unknown;
      exp?: unknown;
      iat?: unknown;
      email?: unknown;
      email_verified?: unknown;
    };

    const projectId = getFirebaseProjectId();
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== projectId ||
      payload.iss !== `https://securetoken.google.com/${projectId}` ||
      typeof payload.sub !== 'string' ||
      payload.sub.length === 0 ||
      payload.sub.length > 128 ||
      typeof payload.exp !== 'number' ||
      !Number.isFinite(payload.exp) ||
      payload.exp <= nowSec ||
      typeof payload.iat !== 'number' ||
      !Number.isFinite(payload.iat) ||
      payload.iat > nowSec + 300 ||
      payload.email_verified !== true ||
      typeof payload.email !== 'string' ||
      payload.email.toLowerCase() !== PROTECTED_OWNER_EMAIL
    ) {
      return null;
    }

    let certs = await getFirebasePublicCerts(false);
    let certPem = certs[header.kid];
    if (!certPem && Date.now() - certCache.fetchedAt > 30_000) {
      certs = await getFirebasePublicCerts(true);
      certPem = certs[header.kid];
    }
    if (!certPem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const valid = verifier.verify(certPem, Buffer.from(sigB64, 'base64url'));
    if (!valid) return null;

    verifiedProtectedOwnerIds.add(payload.sub);
    return { uid: payload.sub, email: PROTECTED_OWNER_EMAIL };
  } catch {
    return null;
  }
}

export function isProtectedOwnerPlayer(
  db: AdminDatabase,
  playerId: string,
  verifiedOwnerUid?: string | null,
): boolean {
  const cleanId = String(playerId || '').trim();
  if (!cleanId) return false;
  if (verifiedOwnerUid && cleanId === verifiedOwnerUid) return true;
  if (verifiedProtectedOwnerIds.has(cleanId)) return true;
  const player = db.players.find((p) => p.id === cleanId);
  return Boolean(player?.email && player.email.toLowerCase() === PROTECTED_OWNER_EMAIL);
}

export const ALL_CHEAT_VIOLATION_TYPES: readonly CheatViolationType[] = [
  'aimbot',
  'wallhack',
  'player_esp',
  'speed_hack',
  'fly_hack',
  'no_clip',
  'teleport_hack',
  'damage_hack',
  'infinite_ammo',
  'rapid_fire',
  'auto_build_exploit',
  'xp_exploit',
  'currency_exploit',
  'memory_modification',
  'modified_game_files',
  'unauthorized_scripts',
] as const;

export const CHEAT_METADATA: Record<
  CheatViolationType,
  { ar: string; en: string; baseWeight: number; defaultSeverity: 'low' | 'medium' | 'high' | 'critical' }
> = {
  aimbot: { ar: 'تصويب آلي (Aimbot)', en: 'Aimbot', baseWeight: 55, defaultSeverity: 'high' },
  wallhack: { ar: 'رؤية/اختراق الجدران (Wallhack)', en: 'Wallhack', baseWeight: 50, defaultSeverity: 'high' },
  player_esp: { ar: 'كشف مواقع اللاعبين (Player ESP)', en: 'Player ESP', baseWeight: 50, defaultSeverity: 'high' },
  speed_hack: { ar: 'تسريع الحركة (Speed Hack)', en: 'Speed Hack', baseWeight: 50, defaultSeverity: 'high' },
  fly_hack: { ar: 'الطيران غير المشروع (Fly Hack)', en: 'Fly Hack', baseWeight: 55, defaultSeverity: 'high' },
  no_clip: { ar: 'اختراق الأجسام (No Clip)', en: 'No Clip', baseWeight: 55, defaultSeverity: 'high' },
  teleport_hack: { ar: 'الانتقال اللحظي (Teleport Hack)', en: 'Teleport Hack', baseWeight: 60, defaultSeverity: 'critical' },
  damage_hack: { ar: 'تعديل الضرر (Damage Hack)', en: 'Damage Hack', baseWeight: 60, defaultSeverity: 'critical' },
  infinite_ammo: { ar: 'ذخيرة لا نهائية (Infinite Ammo)', en: 'Infinite Ammo', baseWeight: 50, defaultSeverity: 'high' },
  rapid_fire: { ar: 'إطلاق نار خارق السرعة (Rapid Fire)', en: 'Rapid Fire', baseWeight: 50, defaultSeverity: 'high' },
  auto_build_exploit: { ar: 'استغلال البناء التلقائي (Auto Build)', en: 'Auto Build Exploit', baseWeight: 42, defaultSeverity: 'medium' },
  xp_exploit: { ar: 'تلاعب بنقاط الخبرة (XP Exploit)', en: 'XP Exploit', baseWeight: 65, defaultSeverity: 'critical' },
  currency_exploit: { ar: 'تلاعب بالعملات (Currency Exploit)', en: 'Currency Exploit', baseWeight: 65, defaultSeverity: 'critical' },
  memory_modification: { ar: 'تعديل الذاكرة (Memory Modification)', en: 'Memory Modification', baseWeight: 70, defaultSeverity: 'critical' },
  modified_game_files: { ar: 'ملفات لعبة معدلة (Modified Game Files)', en: 'Modified Game Files', baseWeight: 70, defaultSeverity: 'critical' },
  unauthorized_scripts: { ar: 'سكربتات غير مصرح بها (Unauthorized Scripts)', en: 'Unauthorized Scripts', baseWeight: 65, defaultSeverity: 'critical' },
};

// Strict in-memory rate limiters (per-IP & per-player)
const telemetryRateLimits = new Map<string, { count: number; resetAt: number }>();
const recoveryRateLimits = new Map<string, { failures: number; lockedUntil: number; resetAt: number }>();
const appealRateLimits = new Map<string, { count: number; resetAt: number }>();

function checkFixedWindowRate(
  store: Map<string, { count: number; resetAt: number }>,
  key: string,
  maxRequests: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = store.get(key);
  if (!entry || now > entry.resetAt) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= maxRequests) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export function isLocalTestEnvironment(req: Request): boolean {
  if (process.env.NODE_ENV === 'production') return false;
  if (process.env.FORCE_PRODUCTION_RECOVERY === 'true') return false;
  const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
  const originHeader = String(req.headers.origin || '').toLowerCase();
  const combined = `${hostHeader} ${originHeader}`;
  if (combined.includes('ais-pre-')) return false;
  return (
    hostHeader.startsWith('localhost') ||
    hostHeader.startsWith('127.0.0.1') ||
    hostHeader.startsWith('0.0.0.0') ||
    hostHeader.startsWith('[::1]') ||
    hostHeader.includes('ais-dev-')
  );
}

function generateCaseNumber(db: AdminDatabase): string {
  const year = new Date().getUTCFullYear();
  for (let i = 0; i < 20; i++) {
    const num = Math.floor(1000 + Math.random() * 9000);
    const candidate = `CASE-${year}-${num}`;
    if (!db.banRecords.some((b) => b.caseNumber === candidate)) {
      return candidate;
    }
  }
  return `CASE-${year}-${Date.now().toString().slice(-5)}`;
}

function hashRecoveryCode(code: string, salt: string): string {
  return crypto.scryptSync(code.trim().toUpperCase(), salt, 32).toString('hex');
}

function verifyRecoveryCodeHash(candidate: string, salt: string, expectedHex: string): boolean {
  try {
    const derived = crypto.scryptSync(candidate.trim().toUpperCase(), salt, 32);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function pushPlayerNotification(
  db: AdminDatabase,
  notif: Omit<PlayerNotificationRecord, 'id' | 'read' | 'createdAt'>,
): PlayerNotificationRecord {
  const entry: PlayerNotificationRecord = {
    id: `pnotif_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    read: false,
    createdAt: new Date().toISOString(),
    ...notif,
  };
  db.playerNotifications.unshift(entry);
  if (db.playerNotifications.length > 400) {
    db.playerNotifications.length = 400;
  }
  return entry;
}

export function registerOrSyncPlayer(
  db: AdminDatabase,
  input: {
    playerId: string;
    playerName?: string;
    email?: string;
    level?: number;
    totalXp?: number;
    yosCoins?: number;
  },
  options?: { verifiedOwnerEmail?: boolean },
): AdminPlayerRecord {
  const cleanId = String(input.playerId || '').trim().slice(0, 80);
  const cleanName = String(input.playerName || 'YOS_Player')
    .trim()
    .replace(/[<>]/g, '')
    .slice(0, 28) || 'YOS_Player';
  const rawEmail = typeof input.email === 'string' ? input.email.trim().slice(0, 120) : '';
  const safeEmail =
    rawEmail &&
    rawEmail.includes('@') &&
    (rawEmail.toLowerCase() !== PROTECTED_OWNER_EMAIL || options?.verifiedOwnerEmail)
      ? rawEmail
      : undefined;
  const now = new Date().toISOString();

  let player = db.players.find((p) => p.id === cleanId);
  if (!player && cleanName) {
    // Also match by exact email if Firebase user already had a record (never match protected owner email without verification)
    if (safeEmail) {
      player = db.players.find((p) => p.email.toLowerCase() === safeEmail.toLowerCase());
    }
  }
  if (!player) {
    player = {
      id: cleanId,
      displayName: cleanName,
      email: safeEmail || `${cleanId}@player.yosbros.gg`,
      level: Math.max(1, Math.min(1000, Math.trunc(Number(input.level ?? 1)))),
      xp: 0,
      totalXp: Math.max(0, Math.trunc(Number(input.totalXp ?? 0))),
      yosCoins: Math.max(0, Math.trunc(Number(input.yosCoins ?? 1050))),
      rankPoints: 120,
      rankTier: 'bronze',
      status: 'active',
      suspendedUntil: null,
      onlineNow: true,
      joinedAt: now,
      lastActiveAt: now,
      matchesPlayed: 0,
      wins: 0,
      eliminations: 0,
      headshots: 0,
      ownedCosmetics: [],
      matchHistory: [],
      penalties: [],
    };
    db.players.unshift(player);
  } else {
    player.lastActiveAt = now;
    player.onlineNow = player.status === 'active';
    if (cleanName && player.displayName !== cleanName && cleanName.length >= 2) {
      player.displayName = cleanName;
    }
    if (safeEmail) {
      player.email = safeEmail;
    }
  }
  return player;
}

export function expireElapsedBans(db: AdminDatabase): boolean {
  const nowMs = Date.now();
  let changed = false;
  for (const ban of db.banRecords) {
    if (
      (ban.status === 'active' || ban.status === 'under_appeal') &&
      ban.banType === 'temporary' &&
      ban.expiresAt
    ) {
      const expMs = new Date(ban.expiresAt).getTime();
      if (Number.isFinite(expMs) && expMs <= nowMs) {
        ban.status = 'expired';
        ban.updatedAt = new Date().toISOString();
        const player = db.players.find((p) => p.id === ban.playerId);
        if (player) {
          const stillActiveOtherBan = db.banRecords.some(
            (b) =>
              b.id !== ban.id &&
              b.playerId === ban.playerId &&
              (b.status === 'active' || b.status === 'under_appeal'),
          );
          if (!stillActiveOtherBan) {
            player.status = 'active';
            player.suspendedUntil = null;
          }
        }
        changed = true;
      }
    }
  }
  return changed;
}

export function getActiveBanForPlayer(db: AdminDatabase, playerId: string): BanRecord | null {
  expireElapsedBans(db);
  return (
    db.banRecords.find(
      (b) => b.playerId === playerId && (b.status === 'active' || b.status === 'under_appeal'),
    ) || null
  );
}

function formatDurationLabel(ban: BanRecord): string {
  if (ban.banType === 'permanent' || ban.durationHours === null) {
    return 'Permanent / دائم';
  }
  if (ban.durationHours >= 24 && ban.durationHours % 24 === 0) {
    const days = ban.durationHours / 24;
    return `${days} ${days === 1 ? 'Day / يوم' : 'Days / أيام'} (${ban.durationHours}h)`;
  }
  return `${ban.durationHours} Hours / ساعة`;
}

export function issueOrUpdateBan(
  db: AdminDatabase,
  params: {
    playerId: string;
    playerName: string;
    reason: string;
    violationTypes: CheatViolationType[];
    banType: 'temporary' | 'permanent';
    durationHours: number | null;
    evidence: BanEvidenceItem[];
    issuedBy: string;
    ipMasked: string;
  },
): BanRecord {
  const now = new Date().toISOString();
  const player = registerOrSyncPlayer(db, { playerId: params.playerId, playerName: params.playerName });
  const existingActive = getActiveBanForPlayer(db, player.id);

  const expiresAt =
    params.banType === 'temporary'
      ? new Date(Date.now() + Math.max(1, params.durationHours ?? 72) * 3600 * 1000).toISOString()
      : null;

  let banRecord: BanRecord;
  if (existingActive) {
    existingActive.violationTypes = Array.from(
      new Set([...existingActive.violationTypes, ...params.violationTypes]),
    );
    existingActive.evidence = [...params.evidence, ...existingActive.evidence].slice(0, 40);
    if (params.banType === 'permanent') {
      existingActive.banType = 'permanent';
      existingActive.durationHours = null;
      existingActive.expiresAt = null;
    } else if (existingActive.banType === 'temporary' && expiresAt) {
      existingActive.durationHours = params.durationHours;
      existingActive.expiresAt = expiresAt;
    }
    existingActive.reason = params.reason;
    existingActive.updatedAt = now;
    banRecord = existingActive;
  } else {
    banRecord = {
      id: `ban_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      caseNumber: generateCaseNumber(db),
      playerId: player.id,
      playerName: player.displayName,
      reason: params.reason,
      violationTypes: Array.from(new Set(params.violationTypes)),
      banType: params.banType,
      status: 'active',
      durationHours: params.banType === 'permanent' ? null : Math.max(1, params.durationHours ?? 72),
      startedAt: now,
      expiresAt,
      evidence: params.evidence.slice(0, 40),
      issuedBy: params.issuedBy,
      unbannedBy: null,
      unbanReason: null,
      falsePositiveOverturned: false,
      createdAt: now,
      updatedAt: now,
    };
    db.banRecords.unshift(banRecord);
  }

  player.status = params.banType === 'permanent' ? 'banned' : 'suspended';
  player.onlineNow = false;
  player.suspendedUntil = banRecord.expiresAt;
  player.penalties.unshift({
    id: `pen_${Date.now()}`,
    type: params.banType === 'permanent' ? 'ban' : 'suspend',
    reason: `[${banRecord.caseNumber}] ${params.reason}`,
    actor: params.issuedBy,
    expiresAt: banRecord.expiresAt,
    createdAt: now,
  });

  pushPlayerNotification(db, {
    playerId: player.id,
    caseNumber: banRecord.caseNumber,
    tone: 'danger',
    titleAr: params.banType === 'permanent' ? 'حظر دائم للحساب' : 'تعليق مؤقت للحساب',
    titleEn: params.banType === 'permanent' ? 'Account Permanently Banned' : 'Account Temporarily Suspended',
    messageAr: `تم تطبيق إجراء أمني (${banRecord.caseNumber}): ${params.reason}`,
    messageEn: `Enforcement issued (${banRecord.caseNumber}): ${params.reason}`,
  });

  appendAuditLog(db, {
    actorUsername: params.issuedBy,
    actorRole: params.issuedBy === 'SYSTEM_GUARD' ? 'SYSTEM' : 'ADMIN',
    action: params.banType === 'permanent' ? 'BAN_ISSUED_PERMANENT' : 'BAN_ISSUED_TEMPORARY',
    targetAccount: `${player.displayName} (${player.id}) [${banRecord.caseNumber}]`,
    beforeValue: 'active',
    afterValue: `${player.status} (${formatDurationLabel(banRecord)})`,
    reason: params.reason,
    result: 'SUCCESS',
    ipMasked: params.ipMasked,
  });

  return banRecord;
}

export function liftBanRecord(
  db: AdminDatabase,
  ban: BanRecord,
  options: {
    actor: string;
    reason: string;
    targetStatus: 'unbanned' | 'overturned' | 'recovered';
    falsePositive?: boolean;
    ipMasked: string;
  },
): BanRecord {
  const now = new Date().toISOString();
  ban.status = options.targetStatus;
  ban.unbannedBy = options.actor;
  ban.unbanReason = options.reason;
  ban.falsePositiveOverturned = Boolean(options.falsePositive);
  ban.updatedAt = now;

  if (options.falsePositive) {
    for (const s of db.suspiciousEvents) {
      if (s.playerId === ban.playerId && s.status !== 'cleared_innocent') {
        s.status = 'cleared_innocent';
        s.reviewedBy = options.actor;
        s.reviewNote = `Overturned false positive (${ban.caseNumber}): ${options.reason}`;
      }
    }
  }

  const player = db.players.find((p) => p.id === ban.playerId);
  if (player) {
    const otherActive = db.banRecords.some(
      (b) => b.id !== ban.id && b.playerId === ban.playerId && (b.status === 'active' || b.status === 'under_appeal'),
    );
    if (!otherActive) {
      player.status = 'active';
      player.suspendedUntil = null;
    }
    player.penalties.unshift({
      id: `pen_unban_${Date.now()}`,
      type: 'unban',
      reason: `[${ban.caseNumber}] ${options.reason}`,
      actor: options.actor,
      expiresAt: null,
      createdAt: now,
    });
  }

  pushPlayerNotification(db, {
    playerId: ban.playerId,
    caseNumber: ban.caseNumber,
    tone: 'success',
    titleAr: options.falsePositive ? 'تمت تبرئة الحساب ورفع الحظر' : 'تم رفع الحظر عن حسابك',
    titleEn: options.falsePositive ? 'Ban Overturned (Cleared)' : 'Account Ban Lifted',
    messageAr: `القضية ${ban.caseNumber}: ${options.reason}`,
    messageEn: `Case ${ban.caseNumber}: ${options.reason}`,
  });

  appendAuditLog(db, {
    actorUsername: options.actor,
    actorRole: options.actor === 'SYSTEM_RECOVERY' ? 'SYSTEM' : 'ADMIN',
    action: options.falsePositive ? 'BAN_OVERTURNED_FALSE_POSITIVE' : `BAN_${options.targetStatus.toUpperCase()}`,
    targetAccount: `${ban.playerName} (${ban.playerId}) [${ban.caseNumber}]`,
    beforeValue: ban.banType,
    afterValue: options.targetStatus,
    reason: options.reason,
    result: 'SUCCESS',
    ipMasked: options.ipMasked,
  });

  return ban;
}

export interface IncomingTelemetrySignal {
  violationType: CheatViolationType;
  confidence?: number;
  confirmed?: boolean;
  summary: string;
  metrics?: Record<string, string | number | boolean>;
  source?: 'server_validation' | 'telemetry_engine' | 'integrity_guard';
}

export function ingestTelemetrySignals(
  db: AdminDatabase,
  input: {
    playerId: string;
    playerName: string;
    email?: string;
    signals: IncomingTelemetrySignal[];
  },
  ipMasked: string,
  options?: { verifiedOwnerUid?: string | null },
): {
  recordedEvents: SuspiciousEventRecord[];
  actionTaken: 'none' | 'queued_review' | 'temp_suspended' | 'permanent_banned';
  activeBan: BanRecord | null;
  totalRiskScore: number;
} {
  const verifiedOwnerEmail = Boolean(
    options?.verifiedOwnerUid && options.verifiedOwnerUid === input.playerId,
  );
  const player = registerOrSyncPlayer(
    db,
    {
      playerId: input.playerId,
      playerName: input.playerName,
      email: input.email,
    },
    { verifiedOwnerEmail },
  );

  if (isProtectedOwnerPlayer(db, player.id, options?.verifiedOwnerUid)) {
    const strayBan = getActiveBanForPlayer(db, player.id);
    if (strayBan) {
      liftBanRecord(db, strayBan, {
        actor: 'PROTECTED_OWNER_GUARD',
        reason: 'Protected owner account exemption',
        targetStatus: 'overturned',
        falsePositive: true,
        ipMasked,
      });
    }
    return {
      recordedEvents: [],
      actionTaken: 'none',
      activeBan: null,
      totalRiskScore: 0,
    };
  }

  const existingBan = getActiveBanForPlayer(db, player.id);
  const sixHoursAgo = Date.now() - 6 * 3600 * 1000;

  let rollingScore = db.suspiciousEvents
    .filter((e) => e.playerId === player.id && e.status === 'queued' && new Date(e.detectedAt).getTime() >= sixHoursAgo)
    .reduce((acc, e) => acc + e.scoreAdded, 0);

  const recordedEvents: SuspiciousEventRecord[] = [];
  const newEvidence: BanEvidenceItem[] = [];
  const now = new Date().toISOString();

  for (const sig of input.signals) {
    if (!ALL_CHEAT_VIOLATION_TYPES.includes(sig.violationType)) continue;
    const meta = CHEAT_METADATA[sig.violationType];
    const confidence = Math.max(15, Math.min(100, Math.round(Number(sig.confidence ?? 65))));
    const confirmed = Boolean(sig.confirmed && confidence >= 80);
    const weight = Math.round(meta.baseWeight * (confidence / 100) * (confirmed ? 1.15 : 0.68));
    rollingScore += weight;

    const cleanMetrics: Record<string, string | number | boolean> = {};
    if (sig.metrics && typeof sig.metrics === 'object') {
      for (const [k, v] of Object.entries(sig.metrics).slice(0, 10)) {
        if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
          cleanMetrics[String(k).slice(0, 40)] = typeof v === 'string' ? v.slice(0, 120) : v;
        }
      }
    }

    const susp: SuspiciousEventRecord = {
      id: `susp_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      playerId: player.id,
      playerName: player.displayName,
      violationType: sig.violationType,
      severity: meta.defaultSeverity,
      confidence,
      scoreAdded: weight,
      totalPlayerScore: rollingScore,
      confirmed,
      summary: String(sig.summary || meta.en).slice(0, 220),
      metrics: cleanMetrics,
      status: 'queued',
      reviewedBy: null,
      reviewNote: null,
      detectedAt: now,
    };
    db.suspiciousEvents.unshift(susp);
    recordedEvents.push(susp);

    newEvidence.push({
      id: `evd_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      violationType: sig.violationType,
      severity: meta.defaultSeverity,
      confidence,
      summary: susp.summary,
      metrics: cleanMetrics,
      detectedAt: now,
      source: sig.source || 'telemetry_engine',
    });
  }

  if (db.suspiciousEvents.length > 500) {
    db.suspiciousEvents.length = 500;
  }

  if (recordedEvents.length === 0) {
    return {
      recordedEvents: [],
      actionTaken: existingBan ? (existingBan.banType === 'permanent' ? 'permanent_banned' : 'temp_suspended') : 'none',
      activeBan: existingBan,
      totalRiskScore: rollingScore,
    };
  }

  // Gather recent queued events for multi-signal evaluation
  const activeQueued = db.suspiciousEvents.filter(
    (e) => e.playerId === player.id && e.status === 'queued' && new Date(e.detectedAt).getTime() >= sixHoursAgo,
  );
  const distinctTypes = Array.from(new Set(activeQueued.map((e) => e.violationType)));
  const confirmedCount = activeQueued.filter((e) => e.confirmed).length;
  const totalSignalsCount = activeQueued.length;

  // Sync legacy antiCheatFlags view so existing AntiCheatSection also sees suspicious events
  const latest = recordedEvents[0];
  const mappedLegacy: 'abnormal_xp' | 'speed_hack' | 'suspicious_accuracy' | 'client_tamper' =
    latest.violationType === 'xp_exploit' || latest.violationType === 'currency_exploit'
      ? 'abnormal_xp'
      : latest.violationType === 'speed_hack' ||
          latest.violationType === 'fly_hack' ||
          latest.violationType === 'no_clip' ||
          latest.violationType === 'teleport_hack'
        ? 'speed_hack'
        : latest.violationType === 'aimbot' || latest.violationType === 'damage_hack'
          ? 'suspicious_accuracy'
          : 'client_tamper';

  db.antiCheatFlags.unshift({
    id: `ac_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    playerId: player.id,
    playerName: player.displayName,
    indicator: mappedLegacy,
    severity: latest.severity === 'critical' ? 'high' : latest.severity,
    scoreDelta: `${latest.violationType} (${latest.confidence}% conf · risk=${rollingScore})`,
    evidence: recordedEvents.map((r) => `${r.violationType}: ${r.summary}`),
    status: 'under_review',
    reviewedBy: null,
    createdAt: now,
  });
  if (db.antiCheatFlags.length > 200) db.antiCheatFlags.length = 200;

  let actionTaken: 'none' | 'queued_review' | 'temp_suspended' | 'permanent_banned' = 'queued_review';
  let resultBan: BanRecord | null = existingBan;

  // MULTI-SIGNAL & CONFIRMED EXTERNAL-HACK ENFORCEMENT THRESHOLD:
  // Rule: Never permanently ban on a single unconfirmed signal!
  const priorBansCount = db.banRecords.filter((b) => b.playerId === player.id && !b.falsePositiveOverturned).length;
  const externalHackTypes: ReadonlySet<CheatViolationType> = new Set([
    'memory_modification',
    'unauthorized_scripts',
    'modified_game_files',
  ]);
  const hasConfirmedExternalHack = activeQueued.some(
    (e) => e.confirmed && e.confidence >= 92 && externalHackTypes.has(e.violationType),
  );

  if (
    hasConfirmedExternalHack ||
    (confirmedCount >= 2 && distinctTypes.length >= 2 && rollingScore >= 115)
  ) {
    // Confirmed external hack injection/memory tamper OR confirmed multi-vector cheating -> Permanent Ban
    const labels = distinctTypes.map((t) => CHEAT_METADATA[t].en).join(' + ');
    resultBan = issueOrUpdateBan(db, {
      playerId: player.id,
      playerName: player.displayName,
      reason: hasConfirmedExternalHack
        ? `Confirmed External Hack / Tampering Violation: ${labels}`
        : `Confirmed Multi-Vector Anti-Cheat Violation: ${labels}`,
      violationTypes: distinctTypes,
      banType: 'permanent',
      durationHours: null,
      evidence: newEvidence,
      issuedBy: 'SYSTEM_GUARD',
      ipMasked,
    });
    for (const s of activeQueued) {
      s.status = 'escalated_ban';
      s.reviewedBy = 'SYSTEM_GUARD';
      s.reviewNote = `Auto-escalated to Permanent Ban (${resultBan.caseNumber})`;
    }
    actionTaken = 'permanent_banned';
  } else if (
    (confirmedCount >= 1 && rollingScore >= 45) ||
    (totalSignalsCount >= 2 && rollingScore >= 90) ||
    (priorBansCount >= 1 && rollingScore >= 60)
  ) {
    // Confirmed single-vector cheat OR multi-signal suspicion -> Temporary Suspension (innocent-player protection against permaban)
    const durationHours = priorBansCount > 0 ? 168 : 72;
    const labels = distinctTypes.map((t) => CHEAT_METADATA[t].en).join(' + ');
    resultBan = issueOrUpdateBan(db, {
      playerId: player.id,
      playerName: player.displayName,
      reason: `Anti-Cheat Suspension (${durationHours}h Under Review): ${labels}`,
      violationTypes: distinctTypes,
      banType: 'temporary',
      durationHours,
      evidence: newEvidence,
      issuedBy: 'SYSTEM_GUARD',
      ipMasked,
    });
    for (const s of activeQueued) {
      s.status = 'escalated_ban';
      s.reviewedBy = 'SYSTEM_GUARD';
      s.reviewNote = `Temporary suspension pending human review (${resultBan.caseNumber})`;
    }
    actionTaken = 'temp_suspended';
  } else {
    // Single signal / sub-threshold -> Queue for human inspection, do NOT permaban
    appendAuditLog(db, {
      actorUsername: 'SYSTEM_GUARD',
      actorRole: 'SYSTEM',
      action: 'ANTICHEAT_SIGNAL_QUEUED',
      targetAccount: `${player.displayName} (${player.id})`,
      beforeValue: `risk=${rollingScore - recordedEvents.reduce((a, b) => a + b.scoreAdded, 0)}`,
      afterValue: `risk=${rollingScore} (queued, no permaban)`,
      reason: recordedEvents.map((r) => `${r.violationType}: ${r.summary}`).join('; ').slice(0, 180),
      result: 'SUCCESS',
      ipMasked,
    });
  }

  return {
    recordedEvents,
    actionTaken,
    activeBan: resultBan,
    totalRiskScore: rollingScore,
  };
}

export function registerAntiCheatAndBanRoutes(
  app: Express,
  helpers: {
    getClientIp: (req: Request) => string;
    requireAdmin: (
      permission: string,
      options?: {
        requireSuperAdmin?: boolean;
        requireReason?: boolean;
        requireConfirm?: boolean;
        requirePasswordConfirm?: boolean;
      },
    ) => (req: Request, res: Response, next: NextFunction) => void;
    getAdminStaff: (req: Request) => StaffAccount | undefined;
  },
): void {
  // ---------------- 1. PLAYER BAN & NOTIFICATION STATUS ----------------
  app.get('/api/anticheat/status', async (req: Request, res: Response) => {
    const playerId = String(req.query.playerId ?? '').trim().slice(0, 80);
    if (!playerId) {
      res.status(400).json({ error: 'PLAYER_ID_REQUIRED' });
      return;
    }
    const verifiedOwner = await verifyFirebaseProtectedOwner(req);
    const db = getAdminDb();
    let changed = expireElapsedBans(db);
    const playerName = String(req.query.playerName ?? '').trim().slice(0, 28);
    if (playerName || (verifiedOwner && verifiedOwner.uid === playerId)) {
      registerOrSyncPlayer(
        db,
        {
          playerId,
          playerName: playerName || undefined,
          email: verifiedOwner && verifiedOwner.uid === playerId ? verifiedOwner.email : undefined,
        },
        { verifiedOwnerEmail: Boolean(verifiedOwner && verifiedOwner.uid === playerId) },
      );
      changed = true;
    }
    if (isProtectedOwnerPlayer(db, playerId, verifiedOwner?.uid)) {
      const protectedActive = getActiveBanForPlayer(db, playerId);
      if (protectedActive) {
        liftBanRecord(db, protectedActive, {
          actor: 'PROTECTED_OWNER_GUARD',
          reason: 'Protected owner account verified',
          targetStatus: 'overturned',
          falsePositive: true,
          ipMasked: maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps),
        });
        changed = true;
      }
    }
    const activeBan = isProtectedOwnerPlayer(db, playerId, verifiedOwner?.uid)
      ? null
      : getActiveBanForPlayer(db, playerId);
    const latestBan =
      activeBan ||
      db.banRecords.find((b) => b.playerId === playerId) ||
      null;
    const latestAppeal =
      (latestBan && db.banAppeals.find((a) => a.banId === latestBan.id)) ||
      db.banAppeals.find((a) => a.playerId === playerId) ||
      null;
    const notifications = db.playerNotifications
      .filter((n) => n.playerId === playerId)
      .slice(0, 15);

    if (changed || playerName) {
      saveAdminDb(db);
    }

    res.json({
      banned: Boolean(activeBan),
      ban: activeBan
        ? {
            ...activeBan,
            durationLabel: formatDurationLabel(activeBan),
          }
        : null,
      latestClosedBan:
        !activeBan && latestBan
          ? {
              caseNumber: latestBan.caseNumber,
              status: latestBan.status,
              unbanReason: latestBan.unbanReason,
              updatedAt: latestBan.updatedAt,
            }
          : null,
      appeal: latestAppeal,
      notifications,
      isLocalTestEnv: isLocalTestEnvironment(req),
    });
  });

  // ---------------- 2. PLAYER PROFILE SYNC (ENSURES ALL ACCOUNTS EXIST ON SERVER) ----------------
  app.post('/api/anticheat/sync-player', async (req: Request, res: Response) => {
    const ip = helpers.getClientIp(req);
    const rate = checkFixedWindowRate(telemetryRateLimits, `sync:${ip}`, 40, 60_000);
    if (!rate.allowed) {
      res.status(429).json({ error: 'RATE_LIMITED', retryAfterSec: rate.retryAfterSec });
      return;
    }
    const playerId = String(req.body?.playerId ?? '').trim().slice(0, 80);
    if (!playerId) {
      res.status(400).json({ error: 'PLAYER_ID_REQUIRED' });
      return;
    }
    const verifiedOwner = await verifyFirebaseProtectedOwner(req);
    const verifiedOwnerForPlayer = Boolean(verifiedOwner && verifiedOwner.uid === playerId);
    const db = getAdminDb();
    const player = registerOrSyncPlayer(
      db,
      {
        playerId,
        playerName: req.body?.playerName,
        email: verifiedOwnerForPlayer ? verifiedOwner!.email : req.body?.email,
        level: req.body?.level,
        totalXp: req.body?.totalXp,
        yosCoins: req.body?.yosCoins,
      },
      { verifiedOwnerEmail: verifiedOwnerForPlayer },
    );
    if (isProtectedOwnerPlayer(db, player.id, verifiedOwner?.uid)) {
      const strayBan = getActiveBanForPlayer(db, player.id);
      if (strayBan) {
        liftBanRecord(db, strayBan, {
          actor: 'PROTECTED_OWNER_GUARD',
          reason: 'Protected owner account exemption',
          targetStatus: 'overturned',
          falsePositive: true,
          ipMasked: maskIp(ip, db.globalSettings.security.privacyMaskIps),
        });
      }
    }
    const activeBan = isProtectedOwnerPlayer(db, player.id, verifiedOwner?.uid)
      ? null
      : getActiveBanForPlayer(db, player.id);
    saveAdminDb(db);
    res.json({
      ok: true,
      banned: Boolean(activeBan),
      ban: activeBan ? { ...activeBan, durationLabel: formatDurationLabel(activeBan) } : null,
      notifications: db.playerNotifications.filter((n) => n.playerId === player.id).slice(0, 10),
    });
  });

  // ---------------- 3. LIVE TELEMETRY & 16-VECTOR CHEAT INGESTION ----------------
  app.post('/api/anticheat/telemetry', async (req: Request, res: Response) => {
    const ip = helpers.getClientIp(req);
    const rate = checkFixedWindowRate(telemetryRateLimits, `tel:${ip}`, 60, 60_000);
    if (!rate.allowed) {
      res.status(429).json({ error: 'TELEMETRY_RATE_LIMITED', retryAfterSec: rate.retryAfterSec });
      return;
    }
    const playerId = String(req.body?.playerId ?? '').trim().slice(0, 80);
    const playerName = String(req.body?.playerName ?? 'YOS_Player').trim().slice(0, 28);
    if (!playerId) {
      res.status(400).json({ error: 'PLAYER_ID_REQUIRED' });
      return;
    }
    const signalsRaw = Array.isArray(req.body?.signals) ? req.body.signals.slice(0, 12) : [];
    const db = getAdminDb();
    const ipMasked = maskIp(ip, db.globalSettings.security.privacyMaskIps);

    const parsedSignals: IncomingTelemetrySignal[] = signalsRaw
      .filter((s: unknown) => s && typeof s === 'object')
      .map((s: Record<string, unknown>) => ({
        violationType: String(s.violationType ?? '') as CheatViolationType,
        confidence: Number(s.confidence ?? 60),
        confirmed: Boolean(s.confirmed),
        summary: String(s.summary ?? 'Telemetry anomaly detected').slice(0, 220),
        metrics: (s.metrics && typeof s.metrics === 'object' ? s.metrics : {}) as Record<string, string | number | boolean>,
        source:
          s.source === 'integrity_guard' || s.source === 'server_validation'
            ? s.source
            : 'telemetry_engine',
      }));

    // Also run server-side sanity checks on optional physics/combat frame snapshot
    const snapshot = req.body?.snapshot as Record<string, unknown> | undefined;
    if (snapshot && typeof snapshot === 'object') {
      const speedMps = Number(snapshot.speedMps ?? 0);
      const altitude = Number(snapshot.altitude ?? 0);
      const teleportDelta = Number(snapshot.teleportDelta ?? 0);
      const buildsPerSec = Number(snapshot.buildsPerSec ?? 0);
      const fireRateObserved = Number(snapshot.fireRateObserved ?? 0);
      const claimedDamage = Number(snapshot.claimedDamage ?? 0);

      if (Number.isFinite(speedMps) && speedMps > 24 && !snapshot.inVehicle) {
        parsedSignals.push({
          violationType: 'speed_hack',
          confidence: speedMps > 32 ? 92 : 76,
          confirmed: speedMps > 32,
          summary: `Server velocity check: ${speedMps.toFixed(1)} m/s exceeded foot movement cap`,
          metrics: { speedMps: Number(speedMps.toFixed(1)), capMps: 21 },
          source: 'server_validation',
        });
      }
      if (Number.isFinite(teleportDelta) && teleportDelta > 38 && !snapshot.inVehicle && !snapshot.portalUsed) {
        parsedSignals.push({
          violationType: 'teleport_hack',
          confidence: 90,
          confirmed: true,
          summary: `Server position jump check: ${teleportDelta.toFixed(1)}m instant delta`,
          metrics: { teleportDelta: Number(teleportDelta.toFixed(1)) },
          source: 'server_validation',
        });
      }
      if (Number.isFinite(altitude) && altitude > 95 && !snapshot.gliding && !snapshot.busPhase) {
        parsedSignals.push({
          violationType: 'fly_hack',
          confidence: 86,
          confirmed: altitude > 130,
          summary: `Sustained unauthorized altitude ${altitude.toFixed(1)}m outside glider/bus phase`,
          metrics: { altitude: Number(altitude.toFixed(1)) },
          source: 'server_validation',
        });
      }
      if (Number.isFinite(buildsPerSec) && buildsPerSec > 18) {
        parsedSignals.push({
          violationType: 'auto_build_exploit',
          confidence: 82,
          confirmed: buildsPerSec > 26,
          summary: `Build cadence ${buildsPerSec.toFixed(1)} pieces/s exceeded human rate limit`,
          metrics: { buildsPerSec: Number(buildsPerSec.toFixed(1)) },
          source: 'server_validation',
        });
      }
      if (Number.isFinite(fireRateObserved) && fireRateObserved > 18) {
        parsedSignals.push({
          violationType: 'rapid_fire',
          confidence: 88,
          confirmed: fireRateObserved > 24,
          summary: `Observed fire rate ${fireRateObserved.toFixed(1)} shots/s exceeded max weapon cap`,
          metrics: { fireRateObserved: Number(fireRateObserved.toFixed(1)) },
          source: 'server_validation',
        });
      }
      if (Number.isFinite(claimedDamage) && claimedDamage > 280) {
        parsedSignals.push({
          violationType: 'damage_hack',
          confidence: 91,
          confirmed: claimedDamage > 400,
          summary: `Single-hit damage ${claimedDamage} exceeded weapon ceiling`,
          metrics: { claimedDamage },
          source: 'server_validation',
        });
      }
    }

    const verifiedOwner = await verifyFirebaseProtectedOwner(req);
    const result = ingestTelemetrySignals(
      db,
      {
        playerId,
        playerName,
        email: typeof req.body?.email === 'string' ? req.body.email : undefined,
        signals: parsedSignals,
      },
      ipMasked,
      { verifiedOwnerUid: verifiedOwner?.uid },
    );

    saveAdminDb(db);
    res.json({
      ok: true,
      actionTaken: result.actionTaken,
      totalRiskScore: result.totalRiskScore,
      banned: Boolean(result.activeBan),
      ban: result.activeBan
        ? { ...result.activeBan, durationLabel: formatDurationLabel(result.activeBan) }
        : null,
    });
  });

  // ---------------- 4. SERVER-SIDE MATCH OUTCOME, XP & COINS VALIDATION ----------------
  app.post('/api/anticheat/validate-match', async (req: Request, res: Response) => {
    const ip = helpers.getClientIp(req);
    const rate = checkFixedWindowRate(telemetryRateLimits, `match:${ip}`, 25, 60_000);
    if (!rate.allowed) {
      res.status(429).json({ error: 'MATCH_VALIDATION_RATE_LIMITED', retryAfterSec: rate.retryAfterSec });
      return;
    }

    const b = req.body || {};
    const playerId = String(b.playerId ?? '').trim().slice(0, 80);
    const playerName = String(b.playerName ?? 'YOS_Player').trim().slice(0, 28);
    if (!playerId) {
      res.status(400).json({ error: 'PLAYER_ID_REQUIRED' });
      return;
    }

    const verifiedOwner = await verifyFirebaseProtectedOwner(req);
    const db = getAdminDb();
    const ipMasked = maskIp(ip, db.globalSettings.security.privacyMaskIps);
    const player = registerOrSyncPlayer(db, { playerId, playerName });
    const ownerExempt = isProtectedOwnerPlayer(db, player.id, verifiedOwner?.uid);

    // Prevent match result credits while banned/suspended (protected owner is exempt)
    const existingBan = ownerExempt ? null : getActiveBanForPlayer(db, player.id);
    if (existingBan) {
      saveAdminDb(db);
      res.status(403).json({
        error: 'ACCOUNT_SUSPENDED',
        banned: true,
        ban: { ...existingBan, durationLabel: formatDurationLabel(existingBan) },
      });
      return;
    }

    const isTraining = Boolean(b.isTraining);
    const eliminations = Math.max(0, Math.min(60, Math.trunc(Number(b.eliminations ?? 0))));
    const headshots = Math.max(0, Math.min(60, Math.trunc(Number(b.headshots ?? 0))));
    const damageDealt = Math.max(0, Math.min(20000, Math.trunc(Number(b.damageDealt ?? 0))));
    const survivalSeconds = Math.max(0, Math.min(7200, Math.trunc(Number(b.survivalSeconds ?? 0))));
    const chestsOpened = Math.max(0, Math.min(50, Math.trunc(Number(b.chestsOpened ?? 0))));
    const buildsPlaced = Math.max(0, Math.min(2000, Math.trunc(Number(b.buildsPlaced ?? 0))));
    const won = Boolean(b.won);
    const xpClaimed = Math.max(0, Math.trunc(Number(b.xpClaimed ?? 0)));
    const coinsClaimed = Math.max(0, Math.trunc(Number(b.coinsClaimed ?? 0)));

    const xpMult = db.globalSettings.xpGlobalMultiplier || 1;
    const coinMult = db.globalSettings.coinDropMultiplier || 1;
    const expectedMaxXp = isTraining
      ? Math.round((600 + 2500) * xpMult)
      : Math.round(
          (db.xpControl.matchBaseXp +
            eliminations * db.xpControl.eliminationXp +
            headshots * db.xpControl.headshotXp +
            Math.floor(survivalSeconds * 1.4) +
            chestsOpened * 18 +
            Math.min(120, buildsPlaced * 4) +
            (won ? db.xpControl.victoryXp : 0) +
            2500) *
            xpMult,
        );
    const expectedMaxCoins = isTraining
      ? Math.round(250 * coinMult)
      : Math.round((20 + eliminations * 18 + (won ? 120 : 0) + 120) * coinMult);

    const signals: IncomingTelemetrySignal[] = [];

    if (xpClaimed > Math.max(expectedMaxXp * 1.5, db.xpControl.abnormalXpThresholdPerMatch)) {
      signals.push({
        violationType: 'xp_exploit',
        confidence: 92,
        confirmed: true,
        summary: `Match XP claim (${xpClaimed}) exceeded authoritative server ceiling (${expectedMaxXp})`,
        metrics: { xpClaimed, expectedMaxXp, modeId: String(b.modeId || 'unknown') },
        source: 'server_validation',
      });
    }
    if (coinsClaimed > expectedMaxCoins * 1.8 + 100) {
      signals.push({
        violationType: 'currency_exploit',
        confidence: 94,
        confirmed: true,
        summary: `Match Coins claim (${coinsClaimed}) exceeded authoritative reward cap (${expectedMaxCoins})`,
        metrics: { coinsClaimed, expectedMaxCoins },
        source: 'server_validation',
      });
    }
    if (!isTraining && eliminations >= 12 && headshots / Math.max(1, eliminations) > 0.92) {
      signals.push({
        violationType: 'aimbot',
        confidence: 78,
        confirmed: false,
        summary: `Statistical headshot ratio anomaly (${headshots}/${eliminations})`,
        metrics: { eliminations, headshots },
        source: 'server_validation',
      });
    }
    if (!isTraining && survivalSeconds > 10 && damageDealt > eliminations * 480 + 1800) {
      signals.push({
        violationType: 'damage_hack',
        confidence: 82,
        confirmed: damageDealt > eliminations * 700 + 3000,
        summary: `Total match damage (${damageDealt}) inconsistent with ${eliminations} eliminations`,
        metrics: { damageDealt, eliminations, survivalSeconds },
        source: 'server_validation',
      });
    }

    const approvedXp = Math.min(xpClaimed, expectedMaxXp);
    const approvedCoins = Math.min(coinsClaimed, expectedMaxCoins);

    // Sync legitimate match progression onto server player record (protected owner never receives anti-cheat bans)
    if (signals.length === 0 || ownerExempt) {
      player.matchesPlayed += isTraining ? 0 : 1;
      if (won && !isTraining) player.wins += 1;
      player.eliminations += eliminations;
      player.headshots += headshots;
      player.totalXp += approvedXp;
      player.xp += approvedXp;
      player.yosCoins += approvedCoins;
      while (player.xp >= db.xpControl.baseXpPerLevel + player.level * db.xpControl.xpStepPerLevel) {
        player.xp -= db.xpControl.baseXpPerLevel + player.level * db.xpControl.xpStepPerLevel;
        player.level = Math.min(db.xpControl.maxLevel, player.level + 1);
      }
      player.matchHistory.unshift({
        matchId: `m_${Date.now()}`,
        modeId: String(b.modeId || 'zero_build').slice(0, 32),
        placement: Math.max(1, Math.trunc(Number(b.placement ?? (won ? 1 : 2)))),
        eliminations,
        xpEarned: approvedXp,
        at: new Date().toISOString(),
      });
      if (player.matchHistory.length > 25) player.matchHistory.length = 25;
      saveAdminDb(db);
      res.json({
        ok: true,
        tamperDetected: false,
        approvedXp,
        approvedCoins,
        banned: false,
      });
      return;
    }

    const acRes = ingestTelemetrySignals(
      db,
      { playerId: player.id, playerName: player.displayName, signals },
      ipMasked,
      { verifiedOwnerUid: verifiedOwner?.uid },
    );
    saveAdminDb(db);
    res.json({
      ok: true,
      tamperDetected: true,
      approvedXp: acRes.activeBan ? 0 : approvedXp,
      approvedCoins: acRes.activeBan ? 0 : approvedCoins,
      actionTaken: acRes.actionTaken,
      banned: Boolean(acRes.activeBan),
      ban: acRes.activeBan
        ? { ...acRes.activeBan, durationLabel: formatDurationLabel(acRes.activeBan) }
        : null,
    });
  });

  // ---------------- 5. BAN APPEAL SUBMISSION ----------------
  app.post('/api/bans/appeal', (req: Request, res: Response) => {
    const ip = helpers.getClientIp(req);
    const rate = checkFixedWindowRate(appealRateLimits, `apl:${ip}`, 6, 15 * 60_000);
    if (!rate.allowed) {
      res.status(429).json({ error: 'TOO_MANY_APPEALS', retryAfterSec: rate.retryAfterSec });
      return;
    }

    const playerId = String(req.body?.playerId ?? '').trim().slice(0, 80);
    const caseNumber = String(req.body?.caseNumber ?? '').trim().toUpperCase().slice(0, 32);
    const reason = String(req.body?.reason ?? '').trim().slice(0, 800);
    const evidenceNotes = String(req.body?.evidenceNotes ?? '').trim().slice(0, 600);

    if (!playerId || !caseNumber || reason.length < 10) {
      res.status(400).json({ error: 'APPEAL_FIELDS_REQUIRED' });
      return;
    }

    const db = getAdminDb();
    const ban = db.banRecords.find((b) => b.caseNumber === caseNumber && b.playerId === playerId);
    if (!ban) {
      res.status(404).json({ error: 'BAN_CASE_NOT_FOUND' });
      return;
    }
    if (ban.status !== 'active' && ban.status !== 'under_appeal') {
      res.status(400).json({ error: 'BAN_NOT_ACTIVE_FOR_APPEAL' });
      return;
    }
    const existingPending = db.banAppeals.find(
      (a) => a.banId === ban.id && a.status === 'pending',
    );
    if (existingPending) {
      res.status(409).json({ error: 'APPEAL_ALREADY_PENDING', appeal: existingPending });
      return;
    }

    const now = new Date().toISOString();
    const appeal: BanAppealRecord = {
      id: `apl_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      caseNumber: ban.caseNumber,
      banId: ban.id,
      playerId: ban.playerId,
      playerName: ban.playerName,
      reason,
      evidenceNotes,
      status: 'pending',
      reviewerUsername: null,
      reviewDecisionNote: null,
      reviewedAt: null,
      createdAt: now,
    };
    db.banAppeals.unshift(appeal);
    ban.status = 'under_appeal';
    ban.updatedAt = now;

    pushPlayerNotification(db, {
      playerId: ban.playerId,
      caseNumber: ban.caseNumber,
      tone: 'info',
      titleAr: 'تم استلام طلب الاستئناف',
      titleEn: 'Ban Appeal Submitted',
      messageAr: `تم إرسال استئنافك للقضية ${ban.caseNumber} وهو قيد المراجعة الإدارية الآن.`,
      messageEn: `Your appeal for ${ban.caseNumber} has been queued for security review.`,
    });

    appendAuditLog(db, {
      actorUsername: ban.playerName,
      actorRole: 'SYSTEM',
      action: 'BAN_APPEAL_SUBMITTED',
      targetAccount: `${ban.playerName} [${ban.caseNumber}]`,
      beforeValue: 'active',
      afterValue: 'under_appeal',
      reason: reason.slice(0, 140),
      result: 'SUCCESS',
      ipMasked: maskIp(ip, db.globalSettings.security.privacyMaskIps),
    });

    saveAdminDb(db);
    res.status(201).json({ ok: true, appeal, ban: { ...ban, durationLabel: formatDurationLabel(ban) } });
  });

  // ---------------- 6. BAN SUPPORT TICKET SUBMISSION ----------------
  app.post('/api/bans/support', (req: Request, res: Response) => {
    const ip = helpers.getClientIp(req);
    const rate = checkFixedWindowRate(appealRateLimits, `sup:${ip}`, 8, 15 * 60_000);
    if (!rate.allowed) {
      res.status(429).json({ error: 'TOO_MANY_REQUESTS', retryAfterSec: rate.retryAfterSec });
      return;
    }

    const playerId = String(req.body?.playerId ?? '').trim().slice(0, 80);
    const playerName = String(req.body?.playerName ?? 'Player').trim().slice(0, 32);
    const caseNumber = String(req.body?.caseNumber ?? '').trim().toUpperCase().slice(0, 32);
    const message = String(req.body?.message ?? '').trim().slice(0, 600);
    if (!playerId || !message || message.length < 5) {
      res.status(400).json({ error: 'SUPPORT_MESSAGE_REQUIRED' });
      return;
    }

    const db = getAdminDb();
    const ticket = {
      id: `tkt_ban_${Date.now()}`,
      playerId,
      playerName: playerName || 'Player',
      category: 'cheating' as const,
      subject: `[BAN SUPPORT ${caseNumber || 'GENERAL'}] ${playerName} (${playerId})`,
      status: 'open' as const,
      priority: 'high' as const,
      assignedStaff: null,
      replies: [
        {
          id: `rep_${Date.now()}`,
          sender: playerName || playerId,
          senderRole: 'PLAYER',
          message,
          at: new Date().toISOString(),
        },
      ],
      createdAt: new Date().toISOString(),
    };
    db.supportTickets.unshift(ticket);
    saveAdminDb(db);
    res.status(201).json({ ok: true, ticketId: ticket.id });
  });

  // ---------------- 7. BAN RECOVERY CODE REDEMPTION (000 LOCAL TEST ONLY / ADMIN SCOPED IN PROD) ----------------
  app.post('/api/bans/recover', (req: Request, res: Response) => {
    const ip = helpers.getClientIp(req);
    const playerId = String(req.body?.playerId ?? '').trim().slice(0, 80);
    const code = String(req.body?.code ?? '').trim();
    const rateKey = `${ip}:${playerId || 'anon'}`;
    const now = Date.now();

    const rate = recoveryRateLimits.get(rateKey);
    if (rate && rate.lockedUntil > now) {
      res.status(429).json({
        error: 'TOO_MANY_RECOVERY_ATTEMPTS',
        retryAfterSec: Math.ceil((rate.lockedUntil - now) / 1000),
      });
      return;
    }

    if (!playerId || !code) {
      res.status(400).json({ error: 'PLAYER_ID_AND_CODE_REQUIRED' });
      return;
    }

    const db = getAdminDb();
    const ipMasked = maskIp(ip, db.globalSettings.security.privacyMaskIps);
    const ban = getActiveBanForPlayer(db, playerId);

    if (!ban) {
      res.status(404).json({ error: 'NO_ACTIVE_BAN_FOR_ACCOUNT' });
      return;
    }

    const isLocalTest = isLocalTestEnvironment(req);

    // Local Test Code: 000 -> STRICTLY allowed ONLY in local/dev test runtime!
    if (code === '000') {
      if (!isLocalTest) {
        const failures = (rate?.failures ?? 0) + 1;
        const lockedUntil = failures >= 5 ? now + 15 * 60_000 : 0;
        recoveryRateLimits.set(rateKey, { failures, lockedUntil, resetAt: now + 15 * 60_000 });
        appendAuditLog(db, {
          actorUsername: ban.playerName,
          actorRole: 'SYSTEM',
          action: 'RECOVERY_TEST_CODE_BLOCKED_PROD',
          targetAccount: `${ban.playerName} (${playerId}) [${ban.caseNumber}]`,
          beforeValue: 'code=000',
          afterValue: 'DENIED_NON_LOCAL',
          reason: 'Rejected test recovery code 000 outside local test environment',
          result: 'DENIED',
          ipMasked,
        });
        saveAdminDb(db);
        res.status(403).json({
          error: 'TEST_CODE_DISABLED_IN_PRODUCTION',
          remainingAttempts: Math.max(0, 5 - failures),
        });
        return;
      }

      recoveryRateLimits.delete(rateKey);
      liftBanRecord(db, ban, {
        actor: 'LOCAL_TEST_RECOVERY_000',
        reason: 'Local development test recovery code (000) verified',
        targetStatus: 'recovered',
        falsePositive: false,
        ipMasked,
      });
      saveAdminDb(db);
      res.json({
        ok: true,
        mode: 'local_test',
        lifted: true,
        caseNumber: ban.caseNumber,
        messageAr: 'تم التحقق من كود الاختبار المحلي (000) ورفع الحظر للمراجعة بنجاح.',
        messageEn: 'Local test recovery code (000) verified — ban lifted.',
      });
      return;
    }

    // Production / Server-Issued Scoped Recovery Code Validation
    const matchingRecords = db.recoveryCodes.filter(
      (rc) =>
        !rc.revoked &&
        rc.boundPlayerId === playerId &&
        (!rc.caseNumber || rc.caseNumber === ban.caseNumber) &&
        rc.usesUsed < rc.maxUses &&
        new Date(rc.expiresAt).getTime() > now,
    );

    let matchedCode: RecoveryCodeRecord | null = null;
    for (const rc of matchingRecords) {
      if (verifyRecoveryCodeHash(code, rc.codeSalt, rc.codeHash)) {
        matchedCode = rc;
        break;
      }
    }

    if (!matchedCode) {
      const failures = (rate?.failures ?? 0) + 1;
      const lockedUntil = failures >= 5 ? now + 15 * 60_000 : 0;
      recoveryRateLimits.set(rateKey, { failures, lockedUntil, resetAt: now + 15 * 60_000 });
      appendAuditLog(db, {
        actorUsername: ban.playerName,
        actorRole: 'SYSTEM',
        action: 'RECOVERY_CODE_FAILED',
        targetAccount: `${ban.playerName} (${playerId}) [${ban.caseNumber}]`,
        beforeValue: `attempt=${failures}/5`,
        afterValue: lockedUntil ? 'LOCKED_15M' : 'INVALID_OR_EXPIRED',
        reason: 'Invalid, expired, revoked, or mismatched ban recovery code',
        result: 'FAILED',
        ipMasked,
      });
      saveAdminDb(db);
      if (lockedUntil) {
        res.status(429).json({
          error: 'TOO_MANY_RECOVERY_ATTEMPTS',
          retryAfterSec: Math.ceil((lockedUntil - now) / 1000),
        });
      } else {
        res.status(401).json({
          error: 'INVALID_OR_EXPIRED_RECOVERY_CODE',
          remainingAttempts: Math.max(0, 5 - failures),
        });
      }
      return;
    }

    recoveryRateLimits.delete(rateKey);
    matchedCode.usesUsed += 1;
    matchedCode.lastUsedAt = new Date().toISOString();

    if (matchedCode.grantScope === 'unban') {
      liftBanRecord(db, ban, {
        actor: `RECOVERY_CODE:${matchedCode.createdBy}`,
        reason: `Redeemed server-issued recovery code ${matchedCode.codePreview}`,
        targetStatus: 'recovered',
        falsePositive: false,
        ipMasked,
      });
    } else {
      // review_unlock: places case into priority appeal review and creates ticket/appeal
      ban.status = 'under_appeal';
      ban.updatedAt = new Date().toISOString();
      const pendingAppeal = db.banAppeals.find((a) => a.banId === ban.id && a.status === 'pending');
      if (!pendingAppeal) {
        db.banAppeals.unshift({
          id: `apl_rec_${Date.now()}`,
          caseNumber: ban.caseNumber,
          banId: ban.id,
          playerId: ban.playerId,
          playerName: ban.playerName,
          reason: `Verified Recovery Code (${matchedCode.codePreview}) — Priority Admin Review Requested`,
          evidenceNotes: `Issued by ${matchedCode.createdBy}`,
          status: 'pending',
          reviewerUsername: null,
          reviewDecisionNote: null,
          reviewedAt: null,
          createdAt: new Date().toISOString(),
        });
      }
      pushPlayerNotification(db, {
        playerId: ban.playerId,
        caseNumber: ban.caseNumber,
        tone: 'info',
        titleAr: 'تم تفعيل كود الاسترداد — أولوية المراجعة',
        titleEn: 'Recovery Code Verified — Priority Review',
        messageAr: `تم قبول كود الاسترداد الخاص بك (${ban.caseNumber}) وإرساله للمراجعة الفورية من الإدارة.`,
        messageEn: `Recovery code accepted for ${ban.caseNumber}. Escalated for immediate admin clearance.`,
      });
      appendAuditLog(db, {
        actorUsername: ban.playerName,
        actorRole: 'SYSTEM',
        action: 'RECOVERY_CODE_PRIORITY_REVIEW',
        targetAccount: `${ban.playerName} [${ban.caseNumber}]`,
        beforeValue: 'active',
        afterValue: 'under_appeal (priority)',
        reason: `Redeemed recovery code ${matchedCode.codePreview} (scope=review_unlock)`,
        result: 'SUCCESS',
        ipMasked,
      });
    }

    saveAdminDb(db);
    res.json({
      ok: true,
      mode: 'production_code',
      lifted: matchedCode.grantScope === 'unban',
      scope: matchedCode.grantScope,
      caseNumber: ban.caseNumber,
      messageAr:
        matchedCode.grantScope === 'unban'
          ? 'تم التحقق من كود الاسترداد المعتمد ورفع الحظر عن حسابك بنجاح.'
          : 'تم التحقق من الكود وإحالة القضية للمراجعة العاجلة من الإدارة.',
      messageEn:
        matchedCode.grantScope === 'unban'
          ? 'Recovery code verified — your account suspension has been lifted.'
          : 'Recovery code accepted — your case is now prioritized for admin clearance.',
    });
  });

  // ---------------- 8. DEV TEST HELPER (LOCAL TEST ENV ONLY): TRIGGER SAMPLE BAN FOR TESTING ----------------
  app.post('/api/bans/local-test-trigger', async (req: Request, res: Response) => {
    if (!isLocalTestEnvironment(req)) {
      res.status(403).json({ error: 'LOCAL_TEST_ONLY' });
      return;
    }
    const playerId = String(req.body?.playerId ?? '').trim().slice(0, 80);
    const playerName = String(req.body?.playerName ?? 'YOS_Player').trim().slice(0, 28);
    if (!playerId) {
      res.status(400).json({ error: 'PLAYER_ID_REQUIRED' });
      return;
    }
    const verifiedOwner = await verifyFirebaseProtectedOwner(req);
    const db = getAdminDb();
    if (isProtectedOwnerPlayer(db, playerId, verifiedOwner?.uid)) {
      res.status(403).json({ error: 'PROTECTED_OWNER_IMMUNE' });
      return;
    }
    const ipMasked = maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps);
    const banType = req.body?.banType === 'permanent' ? 'permanent' : 'temporary';
    const ban = issueOrUpdateBan(db, {
      playerId,
      playerName,
      reason: String(
        req.body?.reason ||
          'Anti-Cheat Sandbox Simulation: Multi-Vector Speed & Memory Tamper Check',
      ).slice(0, 200),
      violationTypes: ['speed_hack', 'memory_modification'],
      banType,
      durationHours: banType === 'permanent' ? null : 72,
      evidence: [
        {
          id: `evd_sim_${Date.now()}`,
          violationType: 'speed_hack',
          severity: 'high',
          confidence: 95,
          summary: 'Simulated velocity delta anomaly (31.5 m/s vs 21.0 m/s limit)',
          metrics: { measuredSpeed: 31.5, limit: 21.0 },
          detectedAt: new Date().toISOString(),
          source: 'telemetry_engine',
        },
        {
          id: `evd_sim2_${Date.now()}`,
          violationType: 'memory_modification',
          severity: 'critical',
          confidence: 96,
          summary: 'Simulated client memory checksum validation mismatch',
          metrics: { integrityCheck: false },
          detectedAt: new Date().toISOString(),
          source: 'integrity_guard',
        },
      ],
      issuedBy: 'SYSTEM_GUARD',
      ipMasked,
    });
    saveAdminDb(db);
    res.json({ ok: true, ban: { ...ban, durationLabel: formatDurationLabel(ban) } });
  });

  // ============================================================================
  // GOD ADMIN -> BAN MANAGEMENT SECTION ROUTES (RBAC + AUDIT + CONFIRMATION)
  // ============================================================================
  app.get('/api/admin/bans', helpers.requireAdmin('anticheat.read'), (req: Request, res: Response) => {
    const db = getAdminDb();
    if (expireElapsedBans(db)) {
      saveAdminDb(db);
    }
    const q = String(req.query.q ?? '').trim().toLowerCase();
    const statusFilter = String(req.query.status ?? 'all');

    const bans = db.banRecords
      .filter((b) => {
        if (statusFilter !== 'all' && b.status !== statusFilter) return false;
        if (!q) return true;
        return (
          b.playerId.toLowerCase().includes(q) ||
          b.playerName.toLowerCase().includes(q) ||
          b.caseNumber.toLowerCase().includes(q) ||
          b.reason.toLowerCase().includes(q)
        );
      })
      .map((b) => ({
        ...b,
        durationLabel: formatDurationLabel(b),
      }));

    const appeals = db.banAppeals.filter((a) => {
      if (!q) return true;
      return (
        a.playerId.toLowerCase().includes(q) ||
        a.playerName.toLowerCase().includes(q) ||
        a.caseNumber.toLowerCase().includes(q)
      );
    });

    const suspiciousEvents = db.suspiciousEvents.filter((s) => {
      if (!q) return true;
      return (
        s.playerId.toLowerCase().includes(q) ||
        s.playerName.toLowerCase().includes(q) ||
        s.violationType.toLowerCase().includes(q)
      );
    });

    const recoveryCodes = db.recoveryCodes
      .map(({ codeHash: _h, codeSalt: _s, ...safe }) => safe)
      .filter((rc) => {
        if (!q) return true;
        return (
          rc.boundPlayerId.toLowerCase().includes(q) ||
          rc.boundPlayerName.toLowerCase().includes(q) ||
          (rc.caseNumber || '').toLowerCase().includes(q)
        );
      });

    const banAuditLogs = db.auditLogs
      .filter(
        (l) =>
          l.action.includes('BAN') ||
          l.action.includes('ANTICHEAT') ||
          l.action.includes('RECOVERY') ||
          l.action.includes('APPEAL') ||
          l.action.includes('PLAYER_SUSPEND') ||
          l.action.includes('PLAYER_UNBAN'),
      )
      .slice(0, 120);

    res.json({
      bans,
      appeals,
      suspiciousEvents,
      recoveryCodes,
      banAuditLogs,
      cheatCatalog: CHEAT_METADATA,
      players: db.players.map((p) => ({
        id: p.id,
        displayName: p.displayName,
        status: p.status,
        level: p.level,
      })),
    });
  });

  // Manual Admin Ban / Temp Suspend
  app.post(
    '/api/admin/bans',
    helpers.requireAdmin('players.moderate', { requireReason: true, requireConfirm: true }),
    (req: Request, res: Response) => {
      const staff = helpers.getAdminStaff(req)!;
      const db = getAdminDb();
      const ipMasked = maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps);

      const playerId = String(req.body?.playerId ?? '').trim();
      const playerNameInput = String(req.body?.playerName ?? '').trim();
      const banType = req.body?.banType === 'permanent' ? 'permanent' : 'temporary';
      const durationHours =
        banType === 'permanent' ? null : Math.max(1, Math.min(8760, Math.trunc(Number(req.body?.durationHours ?? 72))));
      const reason = String(req.body.reason).trim();
      const violationsRaw: CheatViolationType[] = Array.isArray(req.body?.violationTypes)
        ? req.body.violationTypes.filter((v: unknown) => ALL_CHEAT_VIOLATION_TYPES.includes(v as CheatViolationType))
        : [];
      const violationTypes: CheatViolationType[] =
        violationsRaw.length > 0 ? violationsRaw : ['unauthorized_scripts'];

      if (!playerId) {
        res.status(400).json({ error: 'PLAYER_ID_REQUIRED' });
        return;
      }

      if (isProtectedOwnerPlayer(db, playerId)) {
        res.status(403).json({
          error: 'PROTECTED_OWNER_IMMUNE',
          message: 'Protected owner account is immune to bans',
        });
        return;
      }

      const existingPlayer = db.players.find((p) => p.id === playerId);
      const evidence: BanEvidenceItem[] = [
        {
          id: `evd_adm_${Date.now()}`,
          violationType: violationTypes[0],
          severity: banType === 'permanent' ? 'critical' : 'high',
          confidence: 100,
          summary: String(req.body?.evidenceSummary || reason).slice(0, 220),
          metrics: { reviewedBy: staff.username, manualEnforcement: true },
          detectedAt: new Date().toISOString(),
          source: 'admin_manual',
        },
      ];

      const ban = issueOrUpdateBan(db, {
        playerId,
        playerName: existingPlayer?.displayName || playerNameInput || playerId,
        reason,
        violationTypes,
        banType,
        durationHours,
        evidence,
        issuedBy: staff.username,
        ipMasked,
      });
      saveAdminDb(db);
      res.status(201).json({ ban: { ...ban, durationLabel: formatDurationLabel(ban) } });
    },
  );

  // Unban / Overturn False Positive
  app.post(
    '/api/admin/bans/:banId/unban',
    helpers.requireAdmin('players.moderate', { requireReason: true, requireConfirm: true }),
    (req: Request, res: Response) => {
      const staff = helpers.getAdminStaff(req)!;
      const db = getAdminDb();
      const ban = db.banRecords.find((b) => b.id === req.params.banId);
      if (!ban) {
        res.status(404).json({ error: 'BAN_RECORD_NOT_FOUND' });
        return;
      }
      const falsePositive = Boolean(req.body?.falsePositive);
      const ipMasked = maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps);

      liftBanRecord(db, ban, {
        actor: staff.username,
        reason: String(req.body.reason).trim(),
        targetStatus: falsePositive ? 'overturned' : 'unbanned',
        falsePositive,
        ipMasked,
      });
      saveAdminDb(db);
      res.json({ ban: { ...ban, durationLabel: formatDurationLabel(ban) } });
    },
  );

  // Extend Ban or Convert to Permanent
  app.post(
    '/api/admin/bans/:banId/modify',
    helpers.requireAdmin('players.moderate', { requireReason: true, requireConfirm: true }),
    (req: Request, res: Response) => {
      const staff = helpers.getAdminStaff(req)!;
      const db = getAdminDb();
      const ban = db.banRecords.find((b) => b.id === req.params.banId);
      if (!ban) {
        res.status(404).json({ error: 'BAN_RECORD_NOT_FOUND' });
        return;
      }
      const action = String(req.body?.action ?? '') as 'extend' | 'make_permanent';
      const now = new Date().toISOString();
      const before = `${ban.banType} (${ban.expiresAt || 'permanent'})`;

      if (action === 'extend') {
        const extraHours = Math.max(1, Math.min(8760, Math.trunc(Number(req.body?.extraHours ?? 24))));
        const baseMs = ban.expiresAt ? Math.max(Date.now(), new Date(ban.expiresAt).getTime()) : Date.now();
        ban.banType = 'temporary';
        ban.status = 'active';
        ban.durationHours = (ban.durationHours ?? 0) + extraHours;
        ban.expiresAt = new Date(baseMs + extraHours * 3600 * 1000).toISOString();
        ban.updatedAt = now;
        const player = db.players.find((p) => p.id === ban.playerId);
        if (player) {
          player.status = 'suspended';
          player.suspendedUntil = ban.expiresAt;
        }
      } else if (action === 'make_permanent') {
        ban.banType = 'permanent';
        ban.status = 'active';
        ban.durationHours = null;
        ban.expiresAt = null;
        ban.updatedAt = now;
        const player = db.players.find((p) => p.id === ban.playerId);
        if (player) {
          player.status = 'banned';
          player.suspendedUntil = null;
        }
      } else {
        res.status(400).json({ error: 'INVALID_BAN_MODIFY_ACTION' });
        return;
      }

      pushPlayerNotification(db, {
        playerId: ban.playerId,
        caseNumber: ban.caseNumber,
        tone: 'warning',
        titleAr: action === 'make_permanent' ? 'تحويل الحظر إلى دائم' : 'تمديد مدة الحظر',
        titleEn: action === 'make_permanent' ? 'Ban Escalated to Permanent' : 'Ban Duration Extended',
        messageAr: `القضية ${ban.caseNumber}: ${String(req.body.reason)}`,
        messageEn: `Case ${ban.caseNumber}: ${String(req.body.reason)}`,
      });

      appendAuditLog(db, {
        actorUsername: staff.username,
        actorRole: staff.role,
        action: action === 'make_permanent' ? 'BAN_ESCALATED_PERMANENT' : 'BAN_DURATION_EXTENDED',
        targetAccount: `${ban.playerName} (${ban.playerId}) [${ban.caseNumber}]`,
        beforeValue: before,
        afterValue: `${ban.banType} (${ban.expiresAt || 'permanent'})`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });

      saveAdminDb(db);
      res.json({ ban: { ...ban, durationLabel: formatDurationLabel(ban) } });
    },
  );

  // Accept / Reject Ban Appeal
  app.post(
    '/api/admin/bans/appeals/:appealId/review',
    helpers.requireAdmin('players.moderate', { requireReason: true, requireConfirm: true }),
    (req: Request, res: Response) => {
      const staff = helpers.getAdminStaff(req)!;
      const db = getAdminDb();
      const appeal = db.banAppeals.find((a) => a.id === req.params.appealId);
      if (!appeal) {
        res.status(404).json({ error: 'APPEAL_NOT_FOUND' });
        return;
      }
      const decision = String(req.body?.decision ?? '') as 'accept' | 'reject';
      if (decision !== 'accept' && decision !== 'reject') {
        res.status(400).json({ error: 'INVALID_APPEAL_DECISION' });
        return;
      }

      const now = new Date().toISOString();
      const note = String(req.body.reason).trim();
      appeal.status = decision === 'accept' ? 'accepted' : 'rejected';
      appeal.reviewerUsername = staff.username;
      appeal.reviewDecisionNote = note;
      appeal.reviewedAt = now;

      const ban = db.banRecords.find((b) => b.id === appeal.banId);
      const ipMasked = maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps);

      if (decision === 'accept' && ban) {
        liftBanRecord(db, ban, {
          actor: staff.username,
          reason: `Appeal accepted: ${note}`,
          targetStatus: Boolean(req.body?.falsePositive) ? 'overturned' : 'unbanned',
          falsePositive: Boolean(req.body?.falsePositive),
          ipMasked,
        });
      } else if (ban) {
        ban.status = 'active';
        ban.updatedAt = now;
        pushPlayerNotification(db, {
          playerId: appeal.playerId,
          caseNumber: appeal.caseNumber,
          tone: 'danger',
          titleAr: 'تم رفض طلب الاستئناف',
          titleEn: 'Ban Appeal Rejected',
          messageAr: `القضية ${appeal.caseNumber}: ${note}`,
          messageEn: `Case ${appeal.caseNumber}: ${note}`,
        });
      }

      appendAuditLog(db, {
        actorUsername: staff.username,
        actorRole: staff.role,
        action: decision === 'accept' ? 'BAN_APPEAL_ACCEPTED' : 'BAN_APPEAL_REJECTED',
        targetAccount: `${appeal.playerName} (${appeal.playerId}) [${appeal.caseNumber}]`,
        beforeValue: 'pending',
        afterValue: appeal.status,
        reason: note,
        result: 'SUCCESS',
        ipMasked,
      });

      saveAdminDb(db);
      res.json({ appeal, ban: ban ? { ...ban, durationLabel: formatDurationLabel(ban) } : null });
    },
  );

  // Issue Admin-Scoped Expiring Limited-Use Recovery Code
  app.post(
    '/api/admin/bans/recovery-codes',
    helpers.requireAdmin('players.moderate', { requireReason: true }),
    (req: Request, res: Response) => {
      const staff = helpers.getAdminStaff(req)!;
      const db = getAdminDb();

      const boundPlayerId = String(req.body?.playerId ?? '').trim();
      const caseNumber = String(req.body?.caseNumber ?? '').trim().toUpperCase() || null;
      const grantScope = req.body?.grantScope === 'review_unlock' ? 'review_unlock' : 'unban';
      const maxUses = Math.max(1, Math.min(5, Math.trunc(Number(req.body?.maxUses ?? 1))));
      const expiresInHours = Math.max(1, Math.min(720, Math.trunc(Number(req.body?.expiresInHours ?? 24))));

      if (!boundPlayerId) {
        res.status(400).json({ error: 'PLAYER_ID_REQUIRED' });
        return;
      }
      const player = db.players.find((p) => p.id === boundPlayerId);
      const banForName = db.banRecords.find((b) => b.playerId === boundPlayerId);
      const boundPlayerName = player?.displayName || banForName?.playerName || boundPlayerId;

      const seg1 = crypto.randomBytes(3).toString('hex').toUpperCase();
      const seg2 = crypto.randomBytes(3).toString('hex').toUpperCase();
      const plaintextCode = `YOS-${seg1}-${seg2}`;
      const codeSalt = crypto.randomBytes(16).toString('hex');
      const codeHash = hashRecoveryCode(plaintextCode, codeSalt);
      const now = new Date().toISOString();
      const expiresAt = new Date(Date.now() + expiresInHours * 3600 * 1000).toISOString();

      const rec: RecoveryCodeRecord = {
        id: `rc_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        codeSalt,
        codeHash,
        codePreview: `YOS-***-${seg2.slice(-4)}`,
        boundPlayerId,
        boundPlayerName,
        caseNumber,
        grantScope,
        maxUses,
        usesUsed: 0,
        expiresAt,
        createdBy: staff.username,
        revoked: false,
        createdAt: now,
        lastUsedAt: null,
      };
      db.recoveryCodes.unshift(rec);

      appendAuditLog(db, {
        actorUsername: staff.username,
        actorRole: staff.role,
        action: 'RECOVERY_CODE_ISSUED',
        targetAccount: `${boundPlayerName} (${boundPlayerId})`,
        beforeValue: '-',
        afterValue: `${rec.codePreview} (uses=${maxUses}, exp=${expiresInHours}h, scope=${grantScope})`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });

      saveAdminDb(db);
      const { codeHash: _h, codeSalt: _s, ...safeRec } = rec;
      res.status(201).json({
        ok: true,
        plaintextCode,
        recoveryCode: safeRec,
      });
    },
  );

  // Revoke an issued recovery code
  app.post(
    '/api/admin/bans/recovery-codes/:codeId/revoke',
    helpers.requireAdmin('players.moderate', { requireReason: true }),
    (req: Request, res: Response) => {
      const staff = helpers.getAdminStaff(req)!;
      const db = getAdminDb();
      const rc = db.recoveryCodes.find((c) => c.id === req.params.codeId);
      if (!rc) {
        res.status(404).json({ error: 'RECOVERY_CODE_NOT_FOUND' });
        return;
      }
      rc.revoked = true;
      appendAuditLog(db, {
        actorUsername: staff.username,
        actorRole: staff.role,
        action: 'RECOVERY_CODE_REVOKED',
        targetAccount: `${rc.boundPlayerName} (${rc.codePreview})`,
        beforeValue: 'active',
        afterValue: 'revoked',
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ ok: true });
    },
  );

  // Resolve Suspicious Queue Item (Clear as Innocent OR Escalate to Temp/Perm Ban)
  app.post(
    '/api/admin/bans/suspicious/:eventId/resolve',
    helpers.requireAdmin('players.moderate', { requireReason: true, requireConfirm: true }),
    (req: Request, res: Response) => {
      const staff = helpers.getAdminStaff(req)!;
      const db = getAdminDb();
      const ev = db.suspiciousEvents.find((s) => s.id === req.params.eventId);
      if (!ev) {
        res.status(404).json({ error: 'SUSPICIOUS_EVENT_NOT_FOUND' });
        return;
      }
      const decision = String(req.body?.decision ?? '') as 'clear_innocent' | 'escalate_temp' | 'escalate_perm';
      const note = String(req.body.reason).trim();
      const ipMasked = maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps);

      if (decision === 'clear_innocent') {
        ev.status = 'cleared_innocent';
        ev.reviewedBy = staff.username;
        ev.reviewNote = note;
        appendAuditLog(db, {
          actorUsername: staff.username,
          actorRole: staff.role,
          action: 'SUSPICIOUS_EVENT_CLEARED_INNOCENT',
          targetAccount: `${ev.playerName} (${ev.playerId})`,
          beforeValue: `${ev.violationType} (risk=${ev.scoreAdded})`,
          afterValue: 'cleared_innocent',
          reason: note,
          result: 'SUCCESS',
          ipMasked,
        });
        saveAdminDb(db);
        res.json({ event: ev, ban: null });
        return;
      }

      if (decision === 'escalate_temp' || decision === 'escalate_perm') {
        if (isProtectedOwnerPlayer(db, ev.playerId)) {
          res.status(403).json({
            error: 'PROTECTED_OWNER_IMMUNE',
            message: 'Protected owner account is immune to bans',
          });
          return;
        }
        ev.status = 'escalated_ban';
        ev.reviewedBy = staff.username;
        ev.reviewNote = note;
        const banType = decision === 'escalate_perm' ? 'permanent' : 'temporary';
        const durationHours = banType === 'permanent' ? null : Math.max(1, Math.trunc(Number(req.body?.durationHours ?? 72)));
        const ban = issueOrUpdateBan(db, {
          playerId: ev.playerId,
          playerName: ev.playerName,
          reason: note,
          violationTypes: [ev.violationType],
          banType,
          durationHours,
          evidence: [
            {
              id: `evd_esc_${Date.now()}`,
              violationType: ev.violationType,
              severity: ev.severity,
              confidence: ev.confidence,
              summary: ev.summary,
              metrics: ev.metrics,
              detectedAt: ev.detectedAt,
              source: 'telemetry_engine',
            },
          ],
          issuedBy: staff.username,
          ipMasked,
        });
        saveAdminDb(db);
        res.json({ event: ev, ban: { ...ban, durationLabel: formatDurationLabel(ban) } });
        return;
      }

      res.status(400).json({ error: 'INVALID_RESOLUTION_DECISION' });
    },
  );
}
