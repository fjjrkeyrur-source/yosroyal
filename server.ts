import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import express, { type NextFunction, type Request, type Response } from 'express';
import { attachSquadWebSocketServer } from './server/squadWs.ts';
import { registerDevPanelRoutes } from './server/devPanelAuth.ts';
import { registerPrimeAndGemsRoutes } from './server/primeEconomy.ts';
import { registerPartnerProgramRoutes } from './server/partnerProgram.ts';
import { registerSkinCodeRoutes } from './server/skinCodes.ts';
import { registerYoskiroRoutes } from './server/yoskiro.ts';
import { registerHipHopRoutes } from './server/hiphop.ts';
import { registerVault50Routes } from './server/vault50.ts';
import { registerLuckyRoyaleRoutes } from './server/luckyRoyale.ts';
import { registerSquadChatRoutes } from './server/squadChat.ts';
import { registerSocialSquadRoutes } from './server/socialSquads.ts';
import { registerAccountShopRoutes } from './server/accountShop.ts';
import { registerCosmicBunnyRoutes } from './server/cosmicBunny.ts';
import { registerCrimsonEclipseRoutes } from './server/crimsonEclipse.ts';
import { isProtectedOwnerPlayer, issueOrUpdateBan, liftBanRecord, registerAntiCheatAndBanRoutes } from './server/antiCheat.ts';
import {
  appendAuditLog,
  createEncryptedBackup,
  decryptEncryptedBackup,
  generateBase32Secret,
  generateTotpCode,
  getAdminDb,
  getEffectivePermissions,
  hasPermission,
  maskIp,
  ROLE_PERMISSIONS,
  saveAdminDb,
  verifyTotpCode,
} from './server/adminDb.ts';
import type {
  AdminBattlePassTier,
  AdminEventConfig,
  AdminGameModeConfig,
  AdminMapConfig,
  AdminPlayerRecord,
  AdminQuestConfig,
  AdminShopBundle,
  AdminShopItem,
  AdminWeaponConfig,
  StaffAccount,
  StaffRole,
} from './server/adminTypes.ts';

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const COOKIE_NAME = 'yos_admin_sid';

interface SessionRecord {
  id: string;
  staffId: string;
  username: string;
  role: StaffRole;
  rememberMe: boolean;
  createdAt: number;
  lastActivityAt: number;
  expiresAt: number;
}

interface LoginRateRecord {
  failures: number;
  lockedUntil: number;
  lastFailureAt: number;
}

interface MfaChallengeRecord {
  staffId: string;
  rememberMe: boolean;
  expiresAt: number;
}

const sessions = new Map<string, SessionRecord>();
const loginRateLimits = new Map<string, LoginRateRecord>();
const mfaChallenges = new Map<string, MfaChallengeRecord>();

function signToken(rawId: string): string {
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(rawId).digest('hex');
  return `${rawId}.${sig}`;
}

function verifySignedToken(token: string | undefined | null): string | null {
  if (!token || typeof token !== 'string') return null;
  const dot = token.lastIndexOf('.');
  if (dot <= 0) return null;
  const rawId = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(rawId).digest('hex');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return null;
  return crypto.timingSafeEqual(a, b) ? rawId : null;
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function getClientIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || '127.0.0.1';
}

function setSessionCookie(res: Response, signedToken: string, maxAgeMs: number): void {
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(signedToken)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=None',
    'Secure',
    'Partitioned',
    `Max-Age=${Math.max(60, Math.floor(maxAgeMs / 1000))}`,
  ];
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=None; Secure; Partitioned; Max-Age=0`,
  );
}

function sanitizeStaff(staff: StaffAccount) {
  return {
    id: staff.id,
    username: staff.username,
    displayName: staff.displayName,
    email: staff.email,
    role: staff.role,
    mustChangePassword: staff.mustChangePassword,
    active: staff.active,
    mfaEnabled: staff.mfaEnabled,
    customPermissions: staff.customPermissions,
    revokedPermissions: staff.revokedPermissions,
    effectivePermissions: getEffectivePermissions(staff),
    lastLoginAt: staff.lastLoginAt,
    createdAt: staff.createdAt,
  };
}

function computeOverview(db: ReturnType<typeof getAdminDb>) {
  const totalPlayers = db.players.length + 14820;
  const liveInDb = db.players.filter((p) => p.onlineNow).length;
  const serverOnline = db.servers.reduce((acc, s) => acc + s.playersOnline, 0);
  const onlineNow = serverOnline + liveInDb;
  const newPlayersToday = 342;
  const activeMatches = db.matches.filter((m) => m.status === 'active').length;
  const completedMatches = db.matches.filter((m) => m.status === 'completed').length + 9637;
  const totalXpEarned = db.players.reduce((acc, p) => acc + p.totalXp, 0) + 18420000;
  const coinsCirculating = db.players.reduce((acc, p) => acc + p.yosCoins, 0) + 4120000;
  const shopRevenueCoins = db.shopPurchases
    .filter((p) => p.status === 'completed')
    .reduce((acc, p) => acc + p.amountCoins, 0);
  const newReports = db.supportTickets.filter((t) => t.status === 'open').length;
  const cheatFlagsOpen = db.antiCheatFlags.filter((f) => f.status === 'under_review').length;
  const bpSeasonActive = db.battlePass.active && db.battlePass.published;

  return {
    kpis: {
      totalPlayers,
      onlineNow,
      newPlayersToday,
      activeMatches,
      completedMatches,
      onlineServers: db.servers.filter((s) => s.status === 'online').length,
      totalServers: db.servers.length,
      totalXpEarned,
      coinsCirculating,
      shopItemsVisible: db.shopItems.filter((i) => i.visible).length,
      shopRevenueCoins,
      battlePassSeason: db.battlePass.seasonNumber,
      battlePassActive: bpSeasonActive,
      newReports,
      cheatFlagsOpen,
    },
    charts: db.analyticsSeries,
    servers: db.servers,
    recentAuditLogs: db.auditLogs.slice(0, 12),
  };
}

function validateImageUrl(url: unknown): string | null {
  if (url === undefined || url === null || url === '') return '';
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:image/')) {
    if (!/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(trimmed)) return null;
    if (trimmed.length > 360000) return null;
    return trimmed;
  }
  if (/^https?:\/\//i.test(trimmed) && trimmed.length <= 1024) {
    return trimmed;
  }
  return null;
}

function verifyCsrf(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const requestedWith = req.headers['x-requested-with'];
  if (requestedWith !== 'YOSBROS-GOD-ADMIN') {
    res.status(403).json({ error: 'CSRF_HEADER_REQUIRED' });
    return;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) {
        res.status(403).json({ error: 'CSRF_ORIGIN_MISMATCH' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'INVALID_ORIGIN' });
      return;
    }
  }
  next();
}

interface AuthedRequest extends Request {
  adminStaff?: StaffAccount;
  adminSession?: SessionRecord;
}

function resolveSession(req: AuthedRequest): { staff: StaffAccount; session: SessionRecord } | null {
  const db = getAdminDb();
  const cookies = parseCookies(req);
  const authHeader = req.headers.authorization;
  const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
  const rawToken = bearer || cookies[COOKIE_NAME];
  const sessionId = verifySignedToken(rawToken);
  if (!sessionId) return null;
  const session = sessions.get(sessionId);
  if (!session) return null;

  const now = Date.now();
  const idleMs = Math.max(1, db.globalSettings.security.idleTimeoutMinutes) * 60 * 1000;
  if (now > session.expiresAt || now - session.lastActivityAt > idleMs) {
    sessions.delete(sessionId);
    return null;
  }

  const staff = db.staff.find((s) => s.id === session.staffId && s.active);
  if (!staff) {
    sessions.delete(sessionId);
    return null;
  }

  session.lastActivityAt = now;
  return { staff, session };
}

function requireAdmin(
  permission: string,
  options?: {
    allowDuringPasswordReset?: boolean;
    requireSuperAdmin?: boolean;
    requireReason?: boolean;
    requireConfirm?: boolean;
    requirePasswordConfirm?: boolean;
  },
) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const resolved = resolveSession(req);
    if (!resolved) {
      res.status(401).json({ error: 'SESSION_EXPIRED_OR_UNAUTHENTICATED' });
      return;
    }
    const { staff, session } = resolved;
    const db = getAdminDb();
    const ipMasked = maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps);

    if (options?.requireSuperAdmin && staff.role !== 'SUPER_ADMIN') {
      appendAuditLog(db, {
        actorUsername: staff.username,
        actorRole: staff.role,
        action: `DENIED:${req.method}:${req.path}`,
        targetAccount: 'SYSTEM',
        beforeValue: '-',
        afterValue: '-',
        reason: 'Super Admin role required',
        result: 'DENIED',
        ipMasked,
      });
      saveAdminDb(db);
      res.status(403).json({ error: 'SUPER_ADMIN_REQUIRED' });
      return;
    }

    if (permission !== '*' && !hasPermission(staff, permission)) {
      appendAuditLog(db, {
        actorUsername: staff.username,
        actorRole: staff.role,
        action: `DENIED:${permission}`,
        targetAccount: req.params?.id || 'SYSTEM',
        beforeValue: '-',
        afterValue: '-',
        reason: `Missing permission ${permission}`,
        result: 'DENIED',
        ipMasked,
      });
      saveAdminDb(db);
      res.status(403).json({ error: 'INSUFFICIENT_PERMISSIONS', permission });
      return;
    }

    if (options?.requireConfirm && req.body?.confirmAction !== true) {
      res.status(400).json({ error: 'CONFIRMATION_REQUIRED' });
      return;
    }

    if (options?.requireReason) {
      const reason = String(req.body?.reason ?? '').trim();
      if (reason.length < 3) {
        res.status(400).json({ error: 'REASON_REQUIRED' });
        return;
      }
    }

    if (options?.requirePasswordConfirm) {
      const pwd = String(req.body?.adminPasswordConfirm ?? '');
      if (!pwd || !bcrypt.compareSync(pwd, staff.passwordHash)) {
        appendAuditLog(db, {
          actorUsername: staff.username,
          actorRole: staff.role,
          action: `FAILED_REAUTH:${req.path}`,
          targetAccount: req.params?.id || 'SERVER',
          beforeValue: '-',
          afterValue: '-',
          reason: 'Invalid re-authentication password for critical action',
          result: 'DENIED',
          ipMasked,
        });
        saveAdminDb(db);
        res.status(403).json({ error: 'ADMIN_PASSWORD_CONFIRM_FAILED' });
        return;
      }
    }

    req.adminStaff = staff;
    req.adminSession = session;
    next();
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  // Ensure DB is initialized cleanly at boot
  getAdminDb();

  // ---------------- PUBLIC READ-ONLY SANITIZED GAME CONFIG ----------------
  app.get('/api/game-config', (_req, res) => {
    const db = getAdminDb();
    res.json({
      gameName: db.globalSettings.gameName,
      logoTag: db.globalSettings.logoTag,
      defaultLanguage: db.globalSettings.defaultLanguage,
      maintenanceMode: db.globalSettings.maintenanceMode,
      maintenanceMessage: db.globalSettings.maintenanceMessage,
      xpControl: {
        baseXpPerLevel: db.xpControl.baseXpPerLevel,
        xpStepPerLevel: db.xpControl.xpStepPerLevel,
        maxLevel: db.xpControl.maxLevel,
        matchBaseXp: db.xpControl.matchBaseXp,
        eliminationXp: db.xpControl.eliminationXp,
        headshotXp: db.xpControl.headshotXp,
        victoryXp: db.xpControl.victoryXp,
        trainingHitXp: db.xpControl.trainingHitXp,
        questMultiplier: db.xpControl.questMultiplier,
      },
      xpGlobalMultiplier: db.globalSettings.xpGlobalMultiplier,
      coinDropMultiplier: db.globalSettings.coinDropMultiplier,
      gameModes: db.gameModes,
      weapons: db.weapons.filter((w) => w.enabled),
      shopItems: db.shopItems.filter((i) => i.visible),
      shopBundles: db.shopBundles.filter((b) => b.active),
      battlePass: db.battlePass.published ? db.battlePass : null,
      quests: db.quests.filter((q) => q.enabled),
      events: db.events.filter((e) => e.active),
      announcements: db.announcements.filter((a) => a.published),
      ranked: db.ranked,
      activeMap: db.maps.find((m) => m.published) || db.maps[0] || null,
    });
  });

  // Public player report submission endpoint -> enters Support queue
  app.post('/api/reports', (req, res) => {
    const playerName = String(req.body?.playerName ?? 'Guest').trim().slice(0, 32);
    const targetName = String(req.body?.targetName ?? 'Unknown').trim().slice(0, 32);
    const reason = String(req.body?.reason ?? 'Player report').trim().slice(0, 200);
    if (!targetName || !reason) {
      res.status(400).json({ error: 'INVALID_REPORT' });
      return;
    }
    const db = getAdminDb();
    const ticket = {
      id: `tkt_${Date.now()}`,
      playerId: 'plr_guest',
      playerName: playerName || 'Guest',
      category: 'cheating' as const,
      subject: `Player Report vs ${targetName}: ${reason}`,
      status: 'open' as const,
      priority: 'medium' as const,
      assignedStaff: null,
      replies: [],
      createdAt: new Date().toISOString(),
    };
    db.supportTickets.unshift(ticket);
    saveAdminDb(db);
    res.status(201).json({ ok: true, ticketId: ticket.id });
  });

  // Enforce CSRF check for all /api/admin mutations
  app.use('/api/admin', verifyCsrf);

  // ---------------- IMMUTABLE AUDIT LOG GUARD ----------------
  app.all('/api/admin/audit-logs*', (req: AuthedRequest, res, next) => {
    if (req.method === 'GET' || req.method === 'OPTIONS' || req.method === 'HEAD') {
      next();
      return;
    }
    const db = getAdminDb();
    const resolved = resolveSession(req);
    appendAuditLog(db, {
      actorUsername: resolved?.staff.username || 'UNKNOWN',
      actorRole: resolved?.staff.role || 'SYSTEM',
      action: `TAMPER_BLOCKED:${req.method}_AUDIT_LOG`,
      targetAccount: 'auditLogs',
      beforeValue: 'immutable',
      afterValue: 'blocked',
      reason: 'Attempted modification of append-only audit log',
      result: 'DENIED',
      ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);
    res.status(403).json({ error: 'AUDIT_LOG_IMMUTABLE' });
  });

  // ---------------- AUTH ROUTES ----------------
  app.post('/api/admin/auth/login', (req, res) => {
    const db = getAdminDb();
    const ip = getClientIp(req);
    const ipMasked = maskIp(ip, db.globalSettings.security.privacyMaskIps);

    // Phase 2: MFA Challenge verification
    const challengeToken = String(req.body?.challengeToken ?? '').trim();
    const mfaCode = String(req.body?.mfaCode ?? '').trim();

    if (challengeToken) {
      const challengeId = verifySignedToken(challengeToken);
      const challenge = challengeId ? mfaChallenges.get(challengeId) : undefined;
      if (!challenge || Date.now() > challenge.expiresAt) {
        res.status(401).json({ error: 'MFA_CHALLENGE_EXPIRED' });
        return;
      }
      const staff = db.staff.find((s) => s.id === challenge.staffId && s.active);
      if (!staff || !verifyTotpCode(staff.mfaSecret, mfaCode)) {
        db.loginAttempts.unshift({
          id: `la_${Date.now()}`,
          username: staff?.username || 'unknown',
          ipMasked,
          success: false,
          reason: 'Invalid 2FA code',
          at: new Date().toISOString(),
        });
        saveAdminDb(db);
        res.status(401).json({ error: 'INVALID_MFA_CODE' });
        return;
      }
      mfaChallenges.delete(challengeId!);

      const sessionId = crypto.randomBytes(24).toString('hex');
      const ttlMs = challenge.rememberMe ? 7 * 24 * 60 * 60 * 1000 : 8 * 60 * 60 * 1000;
      const session: SessionRecord = {
        id: sessionId,
        staffId: staff.id,
        username: staff.username,
        role: staff.role,
        rememberMe: challenge.rememberMe,
        createdAt: Date.now(),
        lastActivityAt: Date.now(),
        expiresAt: Date.now() + ttlMs,
      };
      sessions.set(sessionId, session);
      const signed = signToken(sessionId);
      if (challenge.rememberMe) {
        setSessionCookie(res, signed, ttlMs);
      }

      staff.lastLoginAt = new Date().toISOString();
      db.loginAttempts.unshift({
        id: `la_${Date.now()}`,
        username: staff.username,
        ipMasked,
        success: true,
        reason: 'MFA login verified',
        at: staff.lastLoginAt,
      });
      appendAuditLog(db, {
        actorUsername: staff.username,
        actorRole: staff.role,
        action: 'ADMIN_LOGIN_MFA',
        targetAccount: staff.username,
        beforeValue: '-',
        afterValue: `rememberMe=${challenge.rememberMe}`,
        reason: 'Staff session authenticated with 2FA',
        result: 'SUCCESS',
        ipMasked,
      });
      saveAdminDb(db);
      res.json({
        staff: sanitizeStaff(staff),
        token: challenge.rememberMe ? undefined : signed,
        idleTimeoutMinutes: db.globalSettings.security.idleTimeoutMinutes,
      });
      return;
    }

    // Phase 1: Password-only (or optional username + password)
    const username = String(req.body?.username ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const rememberMe = Boolean(req.body?.rememberMe);
    const rateKey = `${ip}:${username || 'admin-pw'}`;

    const maxAttempts = db.globalSettings.security.maxLoginAttempts || 5;
    const lockoutMs = (db.globalSettings.security.lockoutMinutes || 15) * 60 * 1000;
    const currentLimit = loginRateLimits.get(rateKey);

    if (currentLimit && currentLimit.lockedUntil > Date.now()) {
      const retryAfterSec = Math.ceil((currentLimit.lockedUntil - Date.now()) / 1000);
      res.status(429).json({
        error: 'TOO_MANY_LOGIN_ATTEMPTS',
        retryAfterSec,
      });
      return;
    }

    const staff = username
      ? db.staff.find((s) => s.username.toLowerCase() === username && s.active)
      : db.staff.find((s) => s.active && bcrypt.compareSync(password, s.passwordHash)) ||
        db.staff.find((s) => s.username.toLowerCase() === 'admin');
    const passwordOk = Boolean(staff && staff.active && password.length > 0 && bcrypt.compareSync(password, staff.passwordHash));

    if (!passwordOk || !staff) {
      const nextFailures = (currentLimit?.failures ?? 0) + 1;
      const lockedUntil = nextFailures >= maxAttempts ? Date.now() + lockoutMs : 0;
      loginRateLimits.set(rateKey, {
        failures: nextFailures,
        lockedUntil,
        lastFailureAt: Date.now(),
      });
      db.loginAttempts.unshift({
        id: `la_${Date.now()}`,
        username: username || 'empty',
        ipMasked,
        success: false,
        reason: lockedUntil ? 'Rate limited after failed attempts' : 'Invalid credentials',
        at: new Date().toISOString(),
      });
      if (db.loginAttempts.length > 100) db.loginAttempts.length = 100;
      appendAuditLog(db, {
        actorUsername: username || 'UNKNOWN',
        actorRole: staff?.role || 'SYSTEM',
        action: 'ADMIN_LOGIN_FAILED',
        targetAccount: username || 'UNKNOWN',
        beforeValue: '-',
        afterValue: `attempt=${nextFailures}/${maxAttempts}`,
        reason: 'Invalid username or password',
        result: 'FAILED',
        ipMasked,
      });
      saveAdminDb(db);
      if (lockedUntil) {
        res.status(429).json({
          error: 'TOO_MANY_LOGIN_ATTEMPTS',
          retryAfterSec: Math.ceil(lockoutMs / 1000),
        });
      } else {
        res.status(401).json({
          error: 'INVALID_CREDENTIALS',
          remainingAttempts: Math.max(0, maxAttempts - nextFailures),
        });
      }
      return;
    }

    loginRateLimits.delete(rateKey);

    if (staff.mfaEnabled) {
      const chId = crypto.randomBytes(18).toString('hex');
      mfaChallenges.set(chId, {
        staffId: staff.id,
        rememberMe,
        expiresAt: Date.now() + 5 * 60 * 1000,
      });
      res.json({
        mfaRequired: true,
        challengeToken: signToken(chId),
        username: staff.username,
      });
      return;
    }

    const sessionId = crypto.randomBytes(24).toString('hex');
    const ttlMs = rememberMe ? 7 * 24 * 60 * 60 * 1000 : 8 * 60 * 60 * 1000;
    const session: SessionRecord = {
      id: sessionId,
      staffId: staff.id,
      username: staff.username,
      role: staff.role,
      rememberMe,
      createdAt: Date.now(),
      lastActivityAt: Date.now(),
      expiresAt: Date.now() + ttlMs,
    };
    sessions.set(sessionId, session);
    const signed = signToken(sessionId);
    if (rememberMe) {
      setSessionCookie(res, signed, ttlMs);
    }

    staff.lastLoginAt = new Date().toISOString();
    db.loginAttempts.unshift({
      id: `la_${Date.now()}`,
      username: staff.username,
      ipMasked,
      success: true,
      reason: 'Authenticated',
      at: staff.lastLoginAt,
    });
    if (db.loginAttempts.length > 100) db.loginAttempts.length = 100;
    appendAuditLog(db, {
      actorUsername: staff.username,
      actorRole: staff.role,
      action: 'ADMIN_LOGIN',
      targetAccount: staff.username,
      beforeValue: '-',
      afterValue: `rememberMe=${rememberMe}`,
      reason: 'Staff session created',
      result: 'SUCCESS',
      ipMasked,
    });
    saveAdminDb(db);

    res.json({
      staff: sanitizeStaff(staff),
      token: rememberMe ? undefined : signed,
      idleTimeoutMinutes: db.globalSettings.security.idleTimeoutMinutes,
    });
  });

  app.get('/api/admin/auth/session', (req: AuthedRequest, res) => {
    const resolved = resolveSession(req);
    if (!resolved) {
      res.status(401).json({ error: 'UNAUTHENTICATED' });
      return;
    }
    const db = getAdminDb();
    res.json({
      staff: sanitizeStaff(resolved.staff),
      idleTimeoutMinutes: db.globalSettings.security.idleTimeoutMinutes,
      rememberMe: resolved.session.rememberMe,
    });
  });

  app.post('/api/admin/auth/logout', (req: AuthedRequest, res) => {
    const cookies = parseCookies(req);
    const authHeader = req.headers.authorization;
    const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    const sid = verifySignedToken(bearer || cookies[COOKIE_NAME]);
    if (sid) {
      const s = sessions.get(sid);
      sessions.delete(sid);
      if (s) {
        const db = getAdminDb();
        appendAuditLog(db, {
          actorUsername: s.username,
          actorRole: s.role,
          action: 'ADMIN_LOGOUT',
          targetAccount: s.username,
          beforeValue: 'active',
          afterValue: 'signed_out',
          reason: 'Manual logout',
          result: 'SUCCESS',
          ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
        });
        saveAdminDb(db);
      }
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.post(
    '/api/admin/auth/change-password',
    requireAdmin('*', { allowDuringPasswordReset: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const staff = db.staff.find((s) => s.id === req.adminStaff!.id)!;
      const currentPassword = String(req.body?.currentPassword ?? '');
      const newPassword = String(req.body?.newPassword ?? '');

      if (!bcrypt.compareSync(currentPassword, staff.passwordHash)) {
        res.status(400).json({ error: 'CURRENT_PASSWORD_INCORRECT' });
        return;
      }
      if (newPassword.length < 8 || currentPassword === newPassword) {
        res.status(400).json({ error: 'WEAK_OR_REUSED_PASSWORD' });
        return;
      }
      if (!/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
        res.status(400).json({ error: 'PASSWORD_COMPLEXITY_REQUIRED' });
        return;
      }

      const wasForced = staff.mustChangePassword;
      staff.passwordHash = bcrypt.hashSync(newPassword, 10);
      staff.mustChangePassword = false;
      appendAuditLog(db, {
        actorUsername: staff.username,
        actorRole: staff.role,
        action: wasForced ? 'FIRST_LOGIN_PASSWORD_UPDATED' : 'ADMIN_PASSWORD_CHANGED',
        targetAccount: staff.username,
        beforeValue: `mustChangePassword=${wasForced}`,
        afterValue: 'mustChangePassword=false, hash=bcrypt',
        reason: 'Credential hardening update',
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ ok: true, staff: sanitizeStaff(staff) });
    },
  );

  app.post('/api/admin/auth/mfa-setup', requireAdmin('*'), (req: AuthedRequest, res) => {
    const db = getAdminDb();
    const staff = db.staff.find((s) => s.id === req.adminStaff!.id)!;
    const action = String(req.body?.action ?? 'preview');

    if (action === 'preview') {
      if (!staff.mfaSecret) staff.mfaSecret = generateBase32Secret();
      saveAdminDb(db);
      res.json({
        mfaEnabled: staff.mfaEnabled,
        secret: staff.mfaSecret,
        otpauthUrl: `otpauth://totp/YOSBROS-ADMIN:${encodeURIComponent(staff.username)}?secret=${staff.mfaSecret}&issuer=YOSBROS%20ROYALE`,
        currentCodeHint: generateTotpCode(staff.mfaSecret),
      });
      return;
    }

    if (action === 'enable') {
      const code = String(req.body?.code ?? '');
      if (!verifyTotpCode(staff.mfaSecret, code)) {
        res.status(400).json({ error: 'INVALID_MFA_VERIFICATION_CODE' });
        return;
      }
      staff.mfaEnabled = true;
      appendAuditLog(db, {
        actorUsername: staff.username,
        actorRole: staff.role,
        action: 'MFA_ENABLED',
        targetAccount: staff.username,
        beforeValue: 'mfa=false',
        afterValue: 'mfa=true',
        reason: '2FA verified & activated',
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ ok: true, staff: sanitizeStaff(staff) });
      return;
    }

    if (action === 'disable') {
      const pwd = String(req.body?.currentPassword ?? '');
      if (!bcrypt.compareSync(pwd, staff.passwordHash)) {
        res.status(403).json({ error: 'PASSWORD_REQUIRED_FOR_MFA_DISABLE' });
        return;
      }
      staff.mfaEnabled = false;
      staff.mfaSecret = generateBase32Secret();
      appendAuditLog(db, {
        actorUsername: staff.username,
        actorRole: staff.role,
        action: 'MFA_DISABLED',
        targetAccount: staff.username,
        beforeValue: 'mfa=true',
        afterValue: 'mfa=false',
        reason: 'Staff disabled 2FA after password check',
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ ok: true, staff: sanitizeStaff(staff) });
      return;
    }

    res.status(400).json({ error: 'UNKNOWN_MFA_ACTION' });
  });

  // ---------------- DASHBOARD OVERVIEW ----------------
  app.get('/api/admin/overview', requireAdmin('dashboard.read'), (_req, res) => {
    const db = getAdminDb();
    res.json(computeOverview(db));
  });

  // ---------------- PLAYERS MANAGEMENT ----------------
  app.get('/api/admin/players', requireAdmin('players.read'), (req, res) => {
    const db = getAdminDb();
    const q = String(req.query.q ?? '').trim().toLowerCase();
    const statusFilter = String(req.query.status ?? 'all');
    const list = db.players.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.id.toLowerCase().includes(q) ||
        p.displayName.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q)
      );
    });
    res.json({ players: list });
  });

  app.patch(
    '/api/admin/players/:id/rename',
    requireAdmin('players.write', { requireReason: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const player = db.players.find((p) => p.id === req.params.id);
      if (!player) {
        res.status(404).json({ error: 'PLAYER_NOT_FOUND' });
        return;
      }
      const nextName = String(req.body?.displayName ?? '').trim().replace(/[<>]/g, '');
      if (nextName.length < 3 || nextName.length > 24) {
        res.status(400).json({ error: 'INVALID_DISPLAY_NAME' });
        return;
      }
      const before = player.displayName;
      player.displayName = nextName;
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'PLAYER_RENAME',
        targetAccount: `${player.id} (${before})`,
        beforeValue: before,
        afterValue: nextName,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ player });
    },
  );

  app.post(
    '/api/admin/players/:id/xp',
    requireAdmin('xp.write', { requireReason: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const player = db.players.find((p) => p.id === req.params.id);
      if (!player) {
        res.status(404).json({ error: 'PLAYER_NOT_FOUND' });
        return;
      }
      const delta = Math.trunc(Number(req.body?.delta ?? 0));
      if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > db.xpControl.antiTamperClampMax) {
        res.status(400).json({ error: 'XP_DELTA_OUT_OF_GUARDRAIL_RANGE' });
        return;
      }
      const before = `Lv.${player.level} (${player.totalXp} XP)`;
      player.totalXp = Math.max(0, player.totalXp + delta);
      player.xp = Math.max(0, player.xp + delta);
      while (player.xp >= db.xpControl.baseXpPerLevel + player.level * db.xpControl.xpStepPerLevel) {
        player.xp -= db.xpControl.baseXpPerLevel + player.level * db.xpControl.xpStepPerLevel;
        player.level = Math.min(db.xpControl.maxLevel, player.level + 1);
      }
      if (delta < 0) {
        player.penalties.unshift({
          id: `pen_${Date.now()}`,
          type: 'xp_deduct',
          reason: String(req.body.reason),
          actor: req.adminStaff!.username,
          expiresAt: null,
          createdAt: new Date().toISOString(),
        });
      }
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: delta > 0 ? 'PLAYER_GRANT_XP' : 'PLAYER_DEDUCT_XP',
        targetAccount: player.displayName,
        beforeValue: before,
        afterValue: `Lv.${player.level} (${player.totalXp} XP)`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ player });
    },
  );

  app.post(
    '/api/admin/players/:id/coins',
    requireAdmin('players.write', { requireReason: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const player = db.players.find((p) => p.id === req.params.id);
      if (!player) {
        res.status(404).json({ error: 'PLAYER_NOT_FOUND' });
        return;
      }
      const delta = Math.trunc(Number(req.body?.delta ?? 0));
      if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 50000) {
        res.status(400).json({ error: 'INVALID_COIN_DELTA' });
        return;
      }
      const before = String(player.yosCoins);
      player.yosCoins = Math.max(0, player.yosCoins + delta);
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: delta > 0 ? 'PLAYER_GRANT_COINS' : 'PLAYER_DEDUCT_COINS',
        targetAccount: player.displayName,
        beforeValue: before,
        afterValue: String(player.yosCoins),
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ player });
    },
  );

  app.post(
    '/api/admin/players/:id/cosmetics',
    requireAdmin('players.write', { requireReason: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const player = db.players.find((p) => p.id === req.params.id);
      if (!player) {
        res.status(404).json({ error: 'PLAYER_NOT_FOUND' });
        return;
      }
      const cosmeticId = String(req.body?.cosmeticId ?? '').trim();
      if (!cosmeticId) {
        res.status(400).json({ error: 'COSMETIC_ID_REQUIRED' });
        return;
      }
      if (!player.ownedCosmetics.includes(cosmeticId)) {
        player.ownedCosmetics.push(cosmeticId);
      }
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'PLAYER_ADD_COSMETIC',
        targetAccount: player.displayName,
        beforeValue: '-',
        afterValue: cosmeticId,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ player });
    },
  );

  app.delete(
    '/api/admin/players/:id/cosmetics/:cosmeticId',
    requireAdmin('players.write', { requireReason: true, requireConfirm: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const player = db.players.find((p) => p.id === req.params.id);
      if (!player) {
        res.status(404).json({ error: 'PLAYER_NOT_FOUND' });
        return;
      }
      player.ownedCosmetics = player.ownedCosmetics.filter((c) => c !== req.params.cosmeticId);
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'PLAYER_REMOVE_COSMETIC',
        targetAccount: player.displayName,
        beforeValue: req.params.cosmeticId,
        afterValue: 'removed',
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ player });
    },
  );

  app.post(
    '/api/admin/players/:id/moderate',
    requireAdmin('players.moderate', { requireReason: true, requireConfirm: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const player = db.players.find((p) => p.id === req.params.id);
      if (!player) {
        res.status(404).json({ error: 'PLAYER_NOT_FOUND' });
        return;
      }
      const action = String(req.body?.action ?? '') as 'suspend' | 'ban' | 'unban' | 'reset';
      if ((action === 'suspend' || action === 'ban') && isProtectedOwnerPlayer(db, player.id)) {
        res.status(403).json({
          error: 'PROTECTED_OWNER_IMMUNE',
          message: 'Protected owner account is immune to bans',
        });
        return;
      }
      const before = `${player.status} Lv.${player.level} Coins.${player.yosCoins}`;

      if (action === 'suspend') {
        const hours = Math.max(1, Math.min(720, Number(req.body?.durationHours ?? 72)));
        issueOrUpdateBan(db, {
          playerId: player.id,
          playerName: player.displayName,
          reason: String(req.body.reason),
          violationTypes: ['unauthorized_scripts'],
          banType: 'temporary',
          durationHours: hours,
          evidence: [
            {
              id: `evd_mod_${Date.now()}`,
              violationType: 'unauthorized_scripts',
              severity: 'medium',
              confidence: 100,
              summary: String(req.body.reason),
              metrics: { durationHours: hours },
              detectedAt: new Date().toISOString(),
              source: 'admin_manual',
            },
          ],
          issuedBy: req.adminStaff!.username,
          ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
        });
      } else if (action === 'ban') {
        issueOrUpdateBan(db, {
          playerId: player.id,
          playerName: player.displayName,
          reason: String(req.body.reason),
          violationTypes: ['unauthorized_scripts'],
          banType: 'permanent',
          durationHours: null,
          evidence: [
            {
              id: `evd_mod_${Date.now()}`,
              violationType: 'unauthorized_scripts',
              severity: 'critical',
              confidence: 100,
              summary: String(req.body.reason),
              metrics: { permanent: true },
              detectedAt: new Date().toISOString(),
              source: 'admin_manual',
            },
          ],
          issuedBy: req.adminStaff!.username,
          ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
        });
      } else if (action === 'unban') {
        const activeBans = db.banRecords.filter(
          (b) => b.playerId === player.id && (b.status === 'active' || b.status === 'under_appeal'),
        );
        if (activeBans.length > 0) {
          for (const b of activeBans) {
            liftBanRecord(db, b, {
              actor: req.adminStaff!.username,
              reason: String(req.body.reason),
              targetStatus: 'unbanned',
              falsePositive: false,
              ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
            });
          }
        } else {
          player.status = 'active';
          player.suspendedUntil = null;
          player.penalties.unshift({
            id: `pen_${Date.now()}`,
            type: 'unban',
            reason: String(req.body.reason),
            actor: req.adminStaff!.username,
            expiresAt: null,
            createdAt: new Date().toISOString(),
          });
        }
      } else if (action === 'reset') {
        player.level = 1;
        player.xp = 0;
        player.totalXp = 0;
        player.yosCoins = 500;
        player.rankPoints = 0;
        player.rankTier = 'bronze';
        player.penalties.unshift({
          id: `pen_${Date.now()}`,
          type: 'reset',
          reason: String(req.body.reason),
          actor: req.adminStaff!.username,
          expiresAt: null,
          createdAt: new Date().toISOString(),
        });
      } else {
        res.status(400).json({ error: 'INVALID_MODERATION_ACTION' });
        return;
      }

      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: `PLAYER_${action.toUpperCase()}`,
        targetAccount: player.displayName,
        beforeValue: before,
        afterValue: `${player.status} Lv.${player.level} Coins.${player.yosCoins}`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ player });
    },
  );

  app.get('/api/admin/players/:id/export', requireAdmin('reports.export'), (req: AuthedRequest, res) => {
    const db = getAdminDb();
    const player: AdminPlayerRecord | undefined = db.players.find((p) => p.id === req.params.id);
    if (!player) {
      res.status(404).json({ error: 'PLAYER_NOT_FOUND' });
      return;
    }
    appendAuditLog(db, {
      actorUsername: req.adminStaff!.username,
      actorRole: req.adminStaff!.role,
      action: 'PLAYER_EXPORT_REPORT',
      targetAccount: player.displayName,
      beforeValue: '-',
      afterValue: 'JSON',
      reason: 'Administrator exported player compliance report',
      result: 'SUCCESS',
      ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);
    res.json({ exportedAt: new Date().toISOString(), player });
  });

  // ---------------- XP & LEVEL CONTROL ----------------
  app.get('/api/admin/xp', requireAdmin('xp.read'), (_req, res) => {
    const db = getAdminDb();
    const xpLogs = db.auditLogs.filter((l) => l.action.includes('XP'));
    res.json({ xpControl: db.xpControl, xpLogs });
  });

  app.put(
    '/api/admin/xp',
    requireAdmin('xp.write', { requireReason: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const before = JSON.stringify(db.xpControl);
      const next = req.body?.xpControl;
      if (!next || typeof next !== 'object') {
        res.status(400).json({ error: 'INVALID_XP_CONFIG' });
        return;
      }
      db.xpControl = {
        ...db.xpControl,
        baseXpPerLevel: Math.max(50, Number(next.baseXpPerLevel ?? db.xpControl.baseXpPerLevel)),
        xpStepPerLevel: Math.max(10, Number(next.xpStepPerLevel ?? db.xpControl.xpStepPerLevel)),
        maxLevel: Math.max(100, Math.min(2000, Number(next.maxLevel ?? db.xpControl.maxLevel))),
        matchBaseXp: Math.max(0, Number(next.matchBaseXp ?? db.xpControl.matchBaseXp)),
        eliminationXp: Math.max(0, Number(next.eliminationXp ?? db.xpControl.eliminationXp)),
        headshotXp: Math.max(0, Number(next.headshotXp ?? db.xpControl.headshotXp)),
        victoryXp: Math.max(0, Number(next.victoryXp ?? db.xpControl.victoryXp)),
        trainingHitXp: Math.max(0, Number(next.trainingHitXp ?? db.xpControl.trainingHitXp)),
        questMultiplier: Math.max(0.5, Math.min(10, Number(next.questMultiplier ?? db.xpControl.questMultiplier))),
        abnormalXpThresholdPerMatch: Math.max(500, Number(next.abnormalXpThresholdPerMatch ?? db.xpControl.abnormalXpThresholdPerMatch)),
        antiTamperClampMax: Math.max(1000, Number(next.antiTamperClampMax ?? db.xpControl.antiTamperClampMax)),
        levelRewards: Array.isArray(next.levelRewards) ? next.levelRewards : db.xpControl.levelRewards,
      };
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'XP_CURVE_UPDATED',
        targetAccount: 'xpControl',
        beforeValue: before.slice(0, 140),
        afterValue: JSON.stringify(db.xpControl).slice(0, 140),
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ xpControl: db.xpControl });
    },
  );

  // ---------------- BATTLE PASS ----------------
  app.get('/api/admin/battlepass', requireAdmin('battlepass.read'), (_req, res) => {
    const db = getAdminDb();
    res.json({ battlePass: db.battlePass });
  });

  app.put(
    '/api/admin/battlepass',
    requireAdmin('battlepass.write', { requireReason: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const next = req.body?.battlePass;
      if (!next || !Array.isArray(next.tiers) || next.tiers.length < 1) {
        res.status(400).json({ error: 'INVALID_BATTLEPASS_PAYLOAD' });
        return;
      }
      const before = `Season ${db.battlePass.seasonNumber} (${db.battlePass.tiers.length} tiers, active=${db.battlePass.active})`;
      db.battlePass = {
        ...db.battlePass,
        seasonNumber: Math.max(1, Number(next.seasonNumber ?? db.battlePass.seasonNumber)),
        title: next.title || db.battlePass.title,
        startDate: String(next.startDate ?? db.battlePass.startDate),
        endDate: String(next.endDate ?? db.battlePass.endDate),
        active: Boolean(next.active),
        published: Boolean(next.published),
        premiumPrice: Math.max(0, Number(next.premiumPrice ?? db.battlePass.premiumPrice)),
        xpPerTier: Math.max(50, Number(next.xpPerTier ?? db.battlePass.xpPerTier)),
        tiers: next.tiers as AdminBattlePassTier[],
      };
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'BATTLEPASS_UPDATED',
        targetAccount: `Season ${db.battlePass.seasonNumber}`,
        beforeValue: before,
        afterValue: `Season ${db.battlePass.seasonNumber} (${db.battlePass.tiers.length} tiers, active=${db.battlePass.active}, published=${db.battlePass.published})`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ battlePass: db.battlePass });
    },
  );

  app.post(
    '/api/admin/battlepass/compensate',
    requireAdmin('battlepass.write', { requireReason: true, requireConfirm: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const coins = Math.max(0, Math.min(5000, Math.trunc(Number(req.body?.coins ?? 0))));
      const xp = Math.max(0, Math.min(10000, Math.trunc(Number(req.body?.xp ?? 0))));
      if (coins === 0 && xp === 0) {
        res.status(400).json({ error: 'EMPTY_COMPENSATION' });
        return;
      }
      let affected = 0;
      for (const p of db.players) {
        if (p.status === 'banned') continue;
        p.yosCoins += coins;
        p.xp += xp;
        p.totalXp += xp;
        affected++;
      }
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'BATTLEPASS_COMPENSATION_GRANTED',
        targetAccount: `${affected} active/non-banned players`,
        beforeValue: '-',
        afterValue: `+${coins} YOS, +${xp} XP`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ ok: true, affected });
    },
  );

  // ---------------- SHOP ----------------
  app.get('/api/admin/shop', requireAdmin('shop.read'), (_req, res) => {
    const db = getAdminDb();
    res.json({
      items: db.shopItems,
      bundles: db.shopBundles,
      purchases: db.shopPurchases,
    });
  });

  app.post('/api/admin/shop/items', requireAdmin('shop.write'), (req: AuthedRequest, res) => {
    const db = getAdminDb();
    const b = req.body || {};
    const validImg = validateImageUrl(b.imageUrl);
    if (validImg === null) {
      res.status(400).json({ error: 'INVALID_IMAGE_URL_OR_SIZE' });
      return;
    }
    const item: AdminShopItem = {
      id: b.id ? String(b.id).trim() : `shop_${Date.now()}`,
      name: { ar: String(b.name?.ar ?? 'عنصر جديد'), en: String(b.name?.en ?? 'New Item') },
      description: { ar: String(b.description?.ar ?? ''), en: String(b.description?.en ?? '') },
      slot: b.slot || 'skin',
      rarity: b.rarity || 'epic',
      price: Math.max(0, Number(b.price ?? 800)),
      discountPercent: Math.max(0, Math.min(90, Number(b.discountPercent ?? 0))),
      imageUrl: validImg,
      model3dTag: String(b.model3dTag ?? 'hero_cyber'),
      primaryColor: String(b.primaryColor ?? '#7c3aed'),
      secondaryColor: String(b.secondaryColor ?? '#0f172a'),
      accentColor: String(b.accentColor ?? '#38bdf8'),
      offerType: b.offerType || 'standard',
      visible: b.visible !== false,
      scheduleStart: String(b.scheduleStart ?? new Date().toISOString().slice(0, 10)),
      scheduleEnd: String(b.scheduleEnd ?? '2027-03-01'),
    };
    db.shopItems.unshift(item);
    appendAuditLog(db, {
      actorUsername: req.adminStaff!.username,
      actorRole: req.adminStaff!.role,
      action: 'SHOP_ITEM_CREATED',
      targetAccount: item.id,
      beforeValue: '-',
      afterValue: `${item.name.en} (${item.price} YOS)`,
      reason: String(b.reason || 'Added new shop catalog item'),
      result: 'SUCCESS',
      ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);
    res.status(201).json({ item });
  });

  app.put('/api/admin/shop/items/:id', requireAdmin('shop.write'), (req: AuthedRequest, res) => {
    const db = getAdminDb();
    const idx = db.shopItems.findIndex((i) => i.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'SHOP_ITEM_NOT_FOUND' });
      return;
    }
    const validImg = validateImageUrl(req.body?.imageUrl ?? db.shopItems[idx].imageUrl);
    if (validImg === null) {
      res.status(400).json({ error: 'INVALID_IMAGE_URL_OR_SIZE' });
      return;
    }
    const before = `${db.shopItems[idx].price} YOS visible=${db.shopItems[idx].visible}`;
    db.shopItems[idx] = {
      ...db.shopItems[idx],
      ...req.body,
      id: db.shopItems[idx].id,
      imageUrl: validImg,
      price: Math.max(0, Number(req.body?.price ?? db.shopItems[idx].price)),
      discountPercent: Math.max(0, Math.min(90, Number(req.body?.discountPercent ?? db.shopItems[idx].discountPercent))),
    };
    appendAuditLog(db, {
      actorUsername: req.adminStaff!.username,
      actorRole: req.adminStaff!.role,
      action: 'SHOP_ITEM_UPDATED',
      targetAccount: db.shopItems[idx].id,
      beforeValue: before,
      afterValue: `${db.shopItems[idx].price} YOS visible=${db.shopItems[idx].visible}`,
      reason: String(req.body?.reason || 'Updated shop item configuration'),
      result: 'SUCCESS',
      ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);
    res.json({ item: db.shopItems[idx] });
  });

  app.delete(
    '/api/admin/shop/items/:id',
    requireAdmin('shop.write', { requireConfirm: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const item = db.shopItems.find((i) => i.id === req.params.id);
      if (!item) {
        res.status(404).json({ error: 'SHOP_ITEM_NOT_FOUND' });
        return;
      }
      db.shopItems = db.shopItems.filter((i) => i.id !== req.params.id);
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'SHOP_ITEM_DELETED',
        targetAccount: item.id,
        beforeValue: item.name.en,
        afterValue: 'deleted',
        reason: String(req.body?.reason || 'Removed shop item'),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ ok: true });
    },
  );

  app.post('/api/admin/shop/bundles', requireAdmin('shop.write'), (req: AuthedRequest, res) => {
    const db = getAdminDb();
    const b = req.body || {};
    const bundle: AdminShopBundle = {
      id: `bnd_${Date.now()}`,
      name: { ar: String(b.name?.ar ?? 'حزمة جديدة'), en: String(b.name?.en ?? 'New Bundle') },
      itemIds: Array.isArray(b.itemIds) ? b.itemIds : [],
      bundlePrice: Math.max(0, Number(b.bundlePrice ?? 1600)),
      active: b.active !== false,
      expiresAt: String(b.expiresAt ?? '2027-02-01'),
    };
    db.shopBundles.unshift(bundle);
    appendAuditLog(db, {
      actorUsername: req.adminStaff!.username,
      actorRole: req.adminStaff!.role,
      action: 'SHOP_BUNDLE_CREATED',
      targetAccount: bundle.id,
      beforeValue: '-',
      afterValue: `${bundle.name.en} (${bundle.bundlePrice} YOS)`,
      reason: 'Created promotional shop bundle',
      result: 'SUCCESS',
      ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);
    res.status(201).json({ bundle });
  });

  app.post(
    '/api/admin/shop/purchases/:id/refund',
    requireAdmin('shop.write', { requireReason: true, requireConfirm: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const pur = db.shopPurchases.find((p) => p.id === req.params.id);
      if (!pur) {
        res.status(404).json({ error: 'PURCHASE_NOT_FOUND' });
        return;
      }
      if (pur.status === 'refunded') {
        res.status(409).json({ error: 'ALREADY_REFUNDED' });
        return;
      }
      pur.status = 'refunded';
      pur.refundReason = String(req.body.reason);
      const player = db.players.find((pl) => pl.id === pur.playerId);
      if (player) {
        player.yosCoins += pur.amountCoins;
        player.ownedCosmetics = player.ownedCosmetics.filter((c) => c !== pur.itemId);
      }
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'SHOP_PURCHASE_REFUNDED',
        targetAccount: pur.playerName,
        beforeValue: `${pur.itemId} (${pur.amountCoins} YOS)`,
        afterValue: 'refunded',
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ purchase: pur });
    },
  );

  // ---------------- WEAPONS ----------------
  app.get('/api/admin/weapons', requireAdmin('weapons.read'), (_req, res) => {
    const db = getAdminDb();
    res.json({ weapons: db.weapons });
  });

  app.post('/api/admin/weapons', requireAdmin('weapons.write'), (req: AuthedRequest, res) => {
    const db = getAdminDb();
    const b = req.body || {};
    const weapon: AdminWeaponConfig = {
      id: b.id ? String(b.id).trim() : `wpn_${Date.now()}`,
      name: { ar: String(b.name?.ar ?? 'سلاح جديد'), en: String(b.name?.en ?? 'New Weapon') },
      category: b.category || 'ar',
      rarity: b.rarity || 'rare',
      damage: Math.max(1, Number(b.damage ?? 28)),
      headshotMult: Math.max(1, Number(b.headshotMult ?? 1.65)),
      fireRate: Math.max(0.2, Number(b.fireRate ?? 6.5)),
      reloadTime: Math.max(0.4, Number(b.reloadTime ?? 1.8)),
      magSize: Math.max(1, Number(b.magSize ?? 30)),
      range: Math.max(5, Number(b.range ?? 140)),
      spread: Math.max(0, Number(b.spread ?? 0.015)),
      recoil: Math.max(0, Number(b.recoil ?? 0.008)),
      enabled: b.enabled !== false,
      attachments: Array.isArray(b.attachments) ? b.attachments : ['Standard Barrel'],
      version: 1,
      updatedAt: new Date().toISOString(),
    };
    db.weapons.unshift(weapon);
    appendAuditLog(db, {
      actorUsername: req.adminStaff!.username,
      actorRole: req.adminStaff!.role,
      action: 'WEAPON_CREATED',
      targetAccount: weapon.id,
      beforeValue: '-',
      afterValue: `${weapon.name.en} DMG=${weapon.damage}`,
      reason: 'Added new weapon blueprint',
      result: 'SUCCESS',
      ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);
    res.status(201).json({ weapon });
  });

  app.put('/api/admin/weapons/:id', requireAdmin('weapons.write'), (req: AuthedRequest, res) => {
    const db = getAdminDb();
    const idx = db.weapons.findIndex((w) => w.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'WEAPON_NOT_FOUND' });
      return;
    }
    const prev = db.weapons[idx];
    const updated: AdminWeaponConfig = {
      ...prev,
      ...req.body,
      id: prev.id,
      version: prev.version + 1,
      updatedAt: new Date().toISOString(),
    };
    db.weapons[idx] = updated;
    appendAuditLog(db, {
      actorUsername: req.adminStaff!.username,
      actorRole: req.adminStaff!.role,
      action: 'WEAPON_BALANCED',
      targetAccount: updated.id,
      beforeValue: `DMG=${prev.damage}, FR=${prev.fireRate}, v${prev.version}`,
      afterValue: `DMG=${updated.damage}, FR=${updated.fireRate}, v${updated.version}`,
      reason: String(req.body?.reason || 'Published weapon balance update'),
      result: 'SUCCESS',
      ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);
    res.json({ weapon: updated });
  });

  app.delete(
    '/api/admin/weapons/:id',
    requireAdmin('weapons.write', { requireConfirm: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const target = db.weapons.find((w) => w.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'WEAPON_NOT_FOUND' });
        return;
      }
      db.weapons = db.weapons.filter((w) => w.id !== req.params.id);
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'WEAPON_DELETED',
        targetAccount: target.id,
        beforeValue: target.name.en,
        afterValue: 'deleted',
        reason: String(req.body?.reason || 'Removed weapon'),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ ok: true });
    },
  );

  // ---------------- MAPS ----------------
  app.get('/api/admin/maps', requireAdmin('maps.read'), (_req, res) => {
    const db = getAdminDb();
    res.json({ maps: db.maps });
  });

  app.post('/api/admin/maps', requireAdmin('maps.write'), (req: AuthedRequest, res) => {
    const db = getAdminDb();
    const b = req.body || {};
    const mapCfg: AdminMapConfig = {
      id: `map_${Date.now()}`,
      name: { ar: String(b.name?.ar ?? 'خريطة جديدة'), en: String(b.name?.en ?? 'New Arena Map') },
      version: String(b.version ?? 'v1.0.0'),
      published: Boolean(b.published),
      weather: b.weather || 'golden',
      timeOfDay: String(b.timeOfDay ?? '17:00 Dusk'),
      stormSpeedMult: Math.max(0.5, Number(b.stormSpeedMult ?? 1.0)),
      stormDamageMult: Math.max(0.5, Number(b.stormDamageMult ?? 1.0)),
      dropRouteAngleDeg: Number(b.dropRouteAngleDeg ?? 0),
      dropPoints: Array.isArray(b.dropPoints)
        ? b.dropPoints
        : [{ id: 'dp_a', label: 'Center Drop', x: 0, z: 0 }],
      zones: Array.isArray(b.zones)
        ? b.zones
        : [{ id: 'z_1', name: { ar: 'المنطقة المركزية', en: 'Central Hub' }, x: 0, z: 0, radius: 40, enabled: true, lootDensity: 80, secretBunker: false }],
      updatedAt: new Date().toISOString(),
    };
    db.maps.unshift(mapCfg);
    appendAuditLog(db, {
      actorUsername: req.adminStaff!.username,
      actorRole: req.adminStaff!.role,
      action: 'MAP_CREATED',
      targetAccount: mapCfg.id,
      beforeValue: '-',
      afterValue: `${mapCfg.name.en} (${mapCfg.version})`,
      reason: 'Created new island/arena configuration',
      result: 'SUCCESS',
      ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);
    res.status(201).json({ map: mapCfg });
  });

  app.put('/api/admin/maps/:id', requireAdmin('maps.write'), (req: AuthedRequest, res) => {
    const db = getAdminDb();
    const idx = db.maps.findIndex((m) => m.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'MAP_NOT_FOUND' });
      return;
    }
    const prev = db.maps[idx];
    db.maps[idx] = {
      ...prev,
      ...req.body,
      id: prev.id,
      updatedAt: new Date().toISOString(),
    };
    appendAuditLog(db, {
      actorUsername: req.adminStaff!.username,
      actorRole: req.adminStaff!.role,
      action: 'MAP_UPDATED',
      targetAccount: prev.id,
      beforeValue: `${prev.version} published=${prev.published}`,
      afterValue: `${db.maps[idx].version} published=${db.maps[idx].published}`,
      reason: String(req.body?.reason || 'Updated map zones/weather/storm settings'),
      result: 'SUCCESS',
      ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);
    res.json({ map: db.maps[idx] });
  });

  // ---------------- GAME MODES (ALL 11 MODES) ----------------
  app.get('/api/admin/modes', requireAdmin('modes.read'), (_req, res) => {
    const db = getAdminDb();
    res.json({ modes: db.gameModes });
  });

  app.put('/api/admin/modes/:id', requireAdmin('modes.write'), (req: AuthedRequest, res) => {
    const db = getAdminDb();
    const idx = db.gameModes.findIndex((m) => m.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'MODE_NOT_FOUND' });
      return;
    }
    const prev = db.gameModes[idx];
    const next: AdminGameModeConfig = {
      ...prev,
      ...req.body,
      id: prev.id,
      teamSize: Math.max(1, Math.min(8, Number(req.body?.teamSize ?? prev.teamSize))),
      maxPlayers: Math.max(1, Math.min(100, Number(req.body?.maxPlayers ?? prev.maxPlayers))),
    };
    db.gameModes[idx] = next;
    appendAuditLog(db, {
      actorUsername: req.adminStaff!.username,
      actorRole: req.adminStaff!.role,
      action: 'GAMEMODE_UPDATED',
      targetAccount: next.id,
      beforeValue: `enabled=${prev.enabled}, max=${prev.maxPlayers}`,
      afterValue: `enabled=${next.enabled}, max=${next.maxPlayers}, build=${next.buildEnabled}`,
      reason: String(req.body?.reason || 'Updated mode rules'),
      result: 'SUCCESS',
      ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);
    res.json({ mode: next });
  });

  // ---------------- QUESTS ----------------
  app.get('/api/admin/quests', requireAdmin('quests.read'), (_req, res) => {
    const db = getAdminDb();
    res.json({ quests: db.quests });
  });

  app.post('/api/admin/quests', requireAdmin('quests.write'), (req: AuthedRequest, res) => {
    const db = getAdminDb();
    const b = req.body || {};
    const quest: AdminQuestConfig = {
      id: `q_${Date.now()}`,
      category: b.category || 'daily',
      title: { ar: String(b.title?.ar ?? 'مهمة جديدة'), en: String(b.title?.en ?? 'New Quest') },
      description: { ar: String(b.description?.ar ?? ''), en: String(b.description?.en ?? '') },
      metric: String(b.metric ?? 'eliminations'),
      target: Math.max(1, Number(b.target ?? 3)),
      xpReward: Math.max(10, Number(b.xpReward ?? 250)),
      coinReward: Math.max(0, Number(b.coinReward ?? 50)),
      enabled: b.enabled !== false,
      scheduleStart: String(b.scheduleStart ?? new Date().toISOString().slice(0, 10)),
      scheduleEnd: String(b.scheduleEnd ?? '2027-02-01'),
      completionsCount: 0,
      totalAssignedCount: 100,
    };
    db.quests.unshift(quest);
    appendAuditLog(db, {
      actorUsername: req.adminStaff!.username,
      actorRole: req.adminStaff!.role,
      action: 'QUEST_CREATED',
      targetAccount: quest.id,
      beforeValue: '-',
      afterValue: `${quest.title.en} (${quest.xpReward} XP)`,
      reason: 'Created quest mission',
      result: 'SUCCESS',
      ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);
    res.status(201).json({ quest });
  });

  app.put('/api/admin/quests/:id', requireAdmin('quests.write'), (req: AuthedRequest, res) => {
    const db = getAdminDb();
    const idx = db.quests.findIndex((q) => q.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'QUEST_NOT_FOUND' });
      return;
    }
    db.quests[idx] = { ...db.quests[idx], ...req.body, id: db.quests[idx].id };
    appendAuditLog(db, {
      actorUsername: req.adminStaff!.username,
      actorRole: req.adminStaff!.role,
      action: 'QUEST_UPDATED',
      targetAccount: db.quests[idx].id,
      beforeValue: '-',
      afterValue: `enabled=${db.quests[idx].enabled}, xp=${db.quests[idx].xpReward}`,
      reason: String(req.body?.reason || 'Updated quest configuration'),
      result: 'SUCCESS',
      ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);
    res.json({ quest: db.quests[idx] });
  });

  app.delete(
    '/api/admin/quests/:id',
    requireAdmin('quests.write', { requireConfirm: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      db.quests = db.quests.filter((q) => q.id !== req.params.id);
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'QUEST_DELETED',
        targetAccount: req.params.id,
        beforeValue: req.params.id,
        afterValue: 'deleted',
        reason: String(req.body?.reason || 'Deleted quest'),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ ok: true });
    },
  );

  // ---------------- RANKED ----------------
  app.get('/api/admin/ranked', requireAdmin('ranked.read'), (_req, res) => {
    const db = getAdminDb();
    const leaderboard = [...db.players]
      .sort((a, b) => b.rankPoints - a.rankPoints)
      .map((p) => ({
        id: p.id,
        displayName: p.displayName,
        rankPoints: p.rankPoints,
        rankTier: p.rankTier,
        wins: p.wins,
        matchesPlayed: p.matchesPlayed,
        winRate: p.matchesPlayed ? Math.round((p.wins / p.matchesPlayed) * 100) : 0,
      }));
    res.json({ ranked: db.ranked, leaderboard });
  });

  app.put(
    '/api/admin/ranked',
    requireAdmin('ranked.write', { requireReason: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const next = req.body?.ranked;
      if (!next) {
        res.status(400).json({ error: 'INVALID_RANKED_CONFIG' });
        return;
      }
      db.ranked = { ...db.ranked, ...next };
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'RANKED_RULES_UPDATED',
        targetAccount: 'ranked',
        beforeValue: '-',
        afterValue: `${db.ranked.seasonName.en}, win=+${db.ranked.winPointsBonus}`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ ranked: db.ranked });
    },
  );

  // ---------------- MATCH CONTROL ----------------
  app.get('/api/admin/matches', requireAdmin('matches.read'), (_req, res) => {
    const db = getAdminDb();
    res.json({ matches: db.matches });
  });

  app.post(
    '/api/admin/matches/:id/action',
    requireAdmin('matches.write', { requireReason: true, requireConfirm: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const match = db.matches.find((m) => m.id === req.params.id);
      if (!match) {
        res.status(404).json({ error: 'MATCH_NOT_FOUND' });
        return;
      }
      const action = String(req.body?.action ?? '');
      const before = `${match.status} winner=${match.winnerName || 'none'}`;

      if (action === 'force_end' || action === 'cancel') {
        match.status = 'cancelled';
        match.endedAt = new Date().toISOString();
        match.overrideReason = String(req.body.reason);
        match.eventsLog.push({
          at: match.endedAt,
          text: `Match cancelled by ${req.adminStaff!.username}: ${req.body.reason}`,
        });
      } else if (action === 'override_result') {
        const winnerName = String(req.body?.winnerName ?? '').trim();
        if (!winnerName) {
          res.status(400).json({ error: 'WINNER_NAME_REQUIRED' });
          return;
        }
        match.status = 'completed';
        match.endedAt = match.endedAt || new Date().toISOString();
        match.winnerName = winnerName;
        match.overrideReason = String(req.body.reason);
        match.eventsLog.push({
          at: new Date().toISOString(),
          text: `Result overridden to ${winnerName} by ${req.adminStaff!.username}: ${req.body.reason}`,
        });
      } else {
        res.status(400).json({ error: 'INVALID_MATCH_ACTION' });
        return;
      }

      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: `MATCH_${action.toUpperCase()}`,
        targetAccount: match.id,
        beforeValue: before,
        afterValue: `${match.status} winner=${match.winnerName || 'none'}`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ match });
    },
  );

  // ---------------- SQUAD & SOCIAL MODERATION ----------------
  app.get('/api/admin/squads', requireAdmin('squad.read'), (_req, res) => {
    const db = getAdminDb();
    res.json({ squadCases: db.squadCases });
  });

  app.post(
    '/api/admin/squads/:id/resolve',
    requireAdmin('squad.write', { requireReason: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const item = db.squadCases.find((c) => c.id === req.params.id);
      if (!item) {
        res.status(404).json({ error: 'SQUAD_CASE_NOT_FOUND' });
        return;
      }
      const before = `${item.squadName} (${item.status})`;
      const newName = String(req.body?.newSquadName ?? '').trim();
      if (newName) {
        item.squadName = newName;
        item.status = 'renamed';
      } else {
        item.status = 'resolved';
      }
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: newName ? 'SQUAD_RENAMED' : 'SQUAD_CASE_RESOLVED',
        targetAccount: item.id,
        beforeValue: before,
        afterValue: `${item.squadName} (${item.status})`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ squadCase: item });
    },
  );

  // ---------------- EVENTS ----------------
  app.get('/api/admin/events', requireAdmin('events.read'), (_req, res) => {
    const db = getAdminDb();
    res.json({ events: db.events });
  });

  app.post('/api/admin/events', requireAdmin('events.write'), (req: AuthedRequest, res) => {
    const db = getAdminDb();
    const b = req.body || {};
    const ev: AdminEventConfig = {
      id: `ev_${Date.now()}`,
      title: { ar: String(b.title?.ar ?? 'فعالية جديدة'), en: String(b.title?.en ?? 'New Event') },
      description: { ar: String(b.description?.ar ?? ''), en: String(b.description?.en ?? '') },
      type: b.type || 'special',
      modeId: String(b.modeId ?? 'zero_build'),
      minLevel: Math.max(1, Number(b.minLevel ?? 1)),
      rewardXp: Math.max(0, Number(b.rewardXp ?? 500)),
      rewardCoins: Math.max(0, Number(b.rewardCoins ?? 150)),
      startDate: String(b.startDate ?? new Date().toISOString().slice(0, 10)),
      endDate: String(b.endDate ?? '2027-01-31'),
      active: b.active !== false,
      participants: 0,
      completions: 0,
    };
    db.events.unshift(ev);
    appendAuditLog(db, {
      actorUsername: req.adminStaff!.username,
      actorRole: req.adminStaff!.role,
      action: 'EVENT_CREATED',
      targetAccount: ev.id,
      beforeValue: '-',
      afterValue: `${ev.title.en} (active=${ev.active})`,
      reason: 'Scheduled new live event',
      result: 'SUCCESS',
      ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);
    res.status(201).json({ event: ev });
  });

  app.put('/api/admin/events/:id', requireAdmin('events.write'), (req: AuthedRequest, res) => {
    const db = getAdminDb();
    const idx = db.events.findIndex((e) => e.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'EVENT_NOT_FOUND' });
      return;
    }
    db.events[idx] = { ...db.events[idx], ...req.body, id: db.events[idx].id };
    appendAuditLog(db, {
      actorUsername: req.adminStaff!.username,
      actorRole: req.adminStaff!.role,
      action: 'EVENT_UPDATED',
      targetAccount: db.events[idx].id,
      beforeValue: '-',
      afterValue: `active=${db.events[idx].active}`,
      reason: String(req.body?.reason || 'Updated event configuration'),
      result: 'SUCCESS',
      ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);
    res.json({ event: db.events[idx] });
  });

  // ---------------- ANTI-CHEAT (HUMAN-IN-THE-LOOP GUARDRAIL) ----------------
  app.get('/api/admin/anticheat', requireAdmin('anticheat.read'), (_req, res) => {
    const db = getAdminDb();
    res.json({ flags: db.antiCheatFlags });
  });

  app.post(
    '/api/admin/anticheat/:id/review',
    requireAdmin('anticheat.write', { requireReason: true, requireConfirm: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const flag = db.antiCheatFlags.find((f) => f.id === req.params.id);
      if (!flag) {
        res.status(404).json({ error: 'FLAG_NOT_FOUND' });
        return;
      }
      const decision = String(req.body?.decision ?? '') as 'clear' | 'penalize';
      if (decision === 'penalize' && req.body?.humanReviewed !== true) {
        res.status(400).json({ error: 'HUMAN_REVIEW_CONFIRMATION_REQUIRED' });
        return;
      }
      const before = flag.status;
      flag.reviewedBy = req.adminStaff!.username;
      if (decision === 'clear') {
        flag.status = 'cleared';
      } else if (decision === 'penalize') {
        if (isProtectedOwnerPlayer(db, flag.playerId)) {
          res.status(403).json({
            error: 'PROTECTED_OWNER_IMMUNE',
            message: 'Protected owner account is immune to bans',
          });
          return;
        }
        flag.status = 'penalized';
        const player = db.players.find((p) => p.id === flag.playerId);
        if (player) {
          player.status = 'suspended';
          player.onlineNow = false;
          player.suspendedUntil = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
          player.penalties.unshift({
            id: `pen_${Date.now()}`,
            type: 'suspend',
            reason: `Anti-cheat review (${flag.indicator}): ${req.body.reason}`,
            actor: req.adminStaff!.username,
            expiresAt: player.suspendedUntil,
            createdAt: new Date().toISOString(),
          });
        }
      } else {
        res.status(400).json({ error: 'INVALID_DECISION' });
        return;
      }
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: `ANTICHEAT_${decision.toUpperCase()}`,
        targetAccount: flag.playerName,
        beforeValue: before,
        afterValue: flag.status,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ flag });
    },
  );

  // ---------------- ANNOUNCEMENTS & NEWS ----------------
  app.get('/api/admin/announcements', requireAdmin('announcements.read'), (_req, res) => {
    const db = getAdminDb();
    res.json({ announcements: db.announcements });
  });

  app.post('/api/admin/announcements', requireAdmin('announcements.write'), (req: AuthedRequest, res) => {
    const db = getAdminDb();
    const b = req.body || {};
    const validImg = validateImageUrl(b.imageUrl);
    if (validImg === null) {
      res.status(400).json({ error: 'INVALID_IMAGE_URL_OR_SIZE' });
      return;
    }
    const item = {
      id: `ann_${Date.now()}`,
      title: { ar: String(b.title?.ar ?? 'إعلان جديد'), en: String(b.title?.en ?? 'New Announcement') },
      body: { ar: String(b.body?.ar ?? ''), en: String(b.body?.en ?? '') },
      audience: b.audience || 'all',
      kind: b.kind || 'news',
      imageUrl: validImg,
      scheduledAt: String(b.scheduledAt ?? new Date().toISOString().slice(0, 10)),
      published: b.published !== false,
      createdBy: req.adminStaff!.username,
    };
    db.announcements.unshift(item);
    appendAuditLog(db, {
      actorUsername: req.adminStaff!.username,
      actorRole: req.adminStaff!.role,
      action: 'ANNOUNCEMENT_CREATED',
      targetAccount: item.id,
      beforeValue: '-',
      afterValue: `${item.title.en} (${item.audience})`,
      reason: 'Published player broadcast/news',
      result: 'SUCCESS',
      ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);
    res.status(201).json({ announcement: item });
  });

  app.put('/api/admin/announcements/:id', requireAdmin('announcements.write'), (req: AuthedRequest, res) => {
    const db = getAdminDb();
    const idx = db.announcements.findIndex((a) => a.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'ANNOUNCEMENT_NOT_FOUND' });
      return;
    }
    db.announcements[idx] = { ...db.announcements[idx], ...req.body, id: db.announcements[idx].id };
    appendAuditLog(db, {
      actorUsername: req.adminStaff!.username,
      actorRole: req.adminStaff!.role,
      action: 'ANNOUNCEMENT_UPDATED',
      targetAccount: db.announcements[idx].id,
      beforeValue: '-',
      afterValue: `published=${db.announcements[idx].published}`,
      reason: 'Updated announcement status',
      result: 'SUCCESS',
      ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);
    res.json({ announcement: db.announcements[idx] });
  });

  // ---------------- SUPPORT & REPORTS ----------------
  app.get('/api/admin/support', requireAdmin('support.read'), (_req, res) => {
    const db = getAdminDb();
    res.json({ tickets: db.supportTickets });
  });

  app.post('/api/admin/support/:id/reply', requireAdmin('support.write'), (req: AuthedRequest, res) => {
    const db = getAdminDb();
    const ticket = db.supportTickets.find((t) => t.id === req.params.id);
    if (!ticket) {
      res.status(404).json({ error: 'TICKET_NOT_FOUND' });
      return;
    }
    const msg = String(req.body?.message ?? '').trim();
    if (!msg) {
      res.status(400).json({ error: 'EMPTY_REPLY' });
      return;
    }
    ticket.replies.push({
      id: `rep_${Date.now()}`,
      sender: req.adminStaff!.username,
      senderRole: req.adminStaff!.role,
      message: msg,
      at: new Date().toISOString(),
    });
    if (!ticket.assignedStaff) ticket.assignedStaff = req.adminStaff!.username;
    if (ticket.status === 'open') ticket.status = 'investigating';
    appendAuditLog(db, {
      actorUsername: req.adminStaff!.username,
      actorRole: req.adminStaff!.role,
      action: 'SUPPORT_TICKET_REPLIED',
      targetAccount: ticket.id,
      beforeValue: '-',
      afterValue: msg.slice(0, 80),
      reason: 'Staff responded to player ticket',
      result: 'SUCCESS',
      ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);
    res.json({ ticket });
  });

  app.patch('/api/admin/support/:id/status', requireAdmin('support.write'), (req: AuthedRequest, res) => {
    const db = getAdminDb();
    const ticket = db.supportTickets.find((t) => t.id === req.params.id);
    if (!ticket) {
      res.status(404).json({ error: 'TICKET_NOT_FOUND' });
      return;
    }
    const before = ticket.status;
    ticket.status = req.body?.status || ticket.status;
    if (req.body?.assignedStaff !== undefined) {
      ticket.assignedStaff = req.body.assignedStaff || null;
    }
    appendAuditLog(db, {
      actorUsername: req.adminStaff!.username,
      actorRole: req.adminStaff!.role,
      action: 'SUPPORT_TICKET_STATUS',
      targetAccount: ticket.id,
      beforeValue: before,
      afterValue: ticket.status,
      reason: String(req.body?.reason || 'Updated ticket status'),
      result: 'SUCCESS',
      ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);
    res.json({ ticket });
  });

  // ---------------- SERVER MANAGEMENT (SUPER_ADMIN PROTECTED FOR CRITICAL OPS) ----------------
  app.get('/api/admin/servers', requireAdmin('servers.read'), (_req, res) => {
    const db = getAdminDb();
    res.json({ servers: db.servers });
  });

  app.post(
    '/api/admin/servers',
    requireAdmin('servers.manage', { requireSuperAdmin: true, requireReason: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const b = req.body || {};
      const node = {
        id: `srv_${Date.now()}`,
        name: String(b.name ?? 'ME-Edge-02'),
        region: b.region || 'ME-Central',
        status: 'online' as const,
        playersOnline: 0,
        maxCapacity: Math.max(100, Number(b.maxCapacity ?? 800)),
        cpuPercent: 18,
        memoryPercent: 28,
        pingMs: 25,
        errorRatePercent: 0.0,
        disconnectsLastHour: 0,
        lastCrashLog: null,
      };
      db.servers.push(node);
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'SERVER_NODE_ADDED',
        targetAccount: node.id,
        beforeValue: '-',
        afterValue: `${node.name} (${node.region})`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.status(201).json({ server: node });
    },
  );

  app.post(
    '/api/admin/servers/:id/action',
    requireAdmin('servers.manage', {
      requireSuperAdmin: true,
      requireConfirm: true,
      requireReason: true,
      requirePasswordConfirm: true,
    }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const server = db.servers.find((s) => s.id === req.params.id);
      if (!server) {
        res.status(404).json({ error: 'SERVER_NOT_FOUND' });
        return;
      }
      const action = String(req.body?.action ?? '');
      const before = `${server.status} cpu=${server.cpuPercent}%`;
      if (action === 'restart') {
        server.status = 'online';
        server.cpuPercent = 24;
        server.memoryPercent = 36;
        server.errorRatePercent = 0.02;
        server.disconnectsLastHour = 0;
        server.lastCrashLog = null;
      } else if (action === 'maintenance') {
        server.status = server.status === 'maintenance' ? 'online' : 'maintenance';
        if (server.status === 'maintenance') server.playersOnline = 0;
      } else {
        res.status(400).json({ error: 'INVALID_SERVER_ACTION' });
        return;
      }
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: `SERVER_${action.toUpperCase()}`,
        targetAccount: server.name,
        beforeValue: before,
        afterValue: `${server.status} cpu=${server.cpuPercent}%`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ server });
    },
  );

  // ---------------- STAFF & RBAC ----------------
  app.get('/api/admin/staff', requireAdmin('staff.manage'), (_req, res) => {
    const db = getAdminDb();
    res.json({
      staff: db.staff.map(sanitizeStaff),
      roleMatrix: ROLE_PERMISSIONS,
    });
  });

  app.post(
    '/api/admin/staff',
    requireAdmin('staff.manage', { requireSuperAdmin: true, requireReason: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const b = req.body || {};
      const username = String(b.username ?? '').trim().toLowerCase();
      const tempPassword = String(b.password ?? '');
      if (!username || username.length < 3 || db.staff.some((s) => s.username.toLowerCase() === username)) {
        res.status(400).json({ error: 'INVALID_OR_DUPLICATE_USERNAME' });
        return;
      }
      if (tempPassword.length < 8) {
        res.status(400).json({ error: 'TEMP_PASSWORD_MIN_8_CHARS' });
        return;
      }
      const role: StaffRole = b.role && ROLE_PERMISSIONS[b.role as StaffRole] ? b.role : 'MODERATOR';
      const newStaff: StaffAccount = {
        id: `stf_${Date.now()}`,
        username,
        displayName: String(b.displayName ?? username),
        email: String(b.email ?? `${username}@yosbros.gg`),
        role,
        passwordHash: bcrypt.hashSync(tempPassword, 10),
        mustChangePassword: false,
        active: true,
        mfaEnabled: Boolean(b.mfaEnabled),
        mfaSecret: generateBase32Secret(),
        customPermissions: Array.isArray(b.customPermissions) ? b.customPermissions : [],
        revokedPermissions: [],
        lastLoginAt: null,
        createdAt: new Date().toISOString(),
      };
      db.staff.push(newStaff);
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'STAFF_CREATED',
        targetAccount: newStaff.username,
        beforeValue: '-',
        afterValue: `role=${newStaff.role}`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.status(201).json({ staff: sanitizeStaff(newStaff) });
    },
  );

  app.put(
    '/api/admin/staff/:id',
    requireAdmin('staff.manage', { requireSuperAdmin: true, requireReason: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const target = db.staff.find((s) => s.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'STAFF_NOT_FOUND' });
        return;
      }
      if (target.id === req.adminStaff!.id && req.body?.active === false) {
        res.status(400).json({ error: 'CANNOT_DISABLE_SELF' });
        return;
      }
      const before = `role=${target.role}, active=${target.active}`;
      if (req.body?.role && ROLE_PERMISSIONS[req.body.role as StaffRole]) {
        target.role = req.body.role;
      }
      if (typeof req.body?.active === 'boolean') {
        target.active = req.body.active;
      }
      if (Array.isArray(req.body?.customPermissions)) {
        target.customPermissions = req.body.customPermissions;
      }
      if (Array.isArray(req.body?.revokedPermissions)) {
        target.revokedPermissions = req.body.revokedPermissions;
      }
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'STAFF_ROLE_UPDATED',
        targetAccount: target.username,
        beforeValue: before,
        afterValue: `role=${target.role}, active=${target.active}`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ staff: sanitizeStaff(target) });
    },
  );

  // ---------------- GLOBAL SETTINGS & ENCRYPTED BACKUP ----------------
  app.get('/api/admin/settings', requireAdmin('settings.manage'), (_req, res) => {
    const db = getAdminDb();
    res.json({ settings: db.globalSettings });
  });

  app.put(
    '/api/admin/settings',
    requireAdmin('settings.manage', { requireSuperAdmin: true, requireReason: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const before = `maint=${db.globalSettings.maintenanceMode}, xpMult=${db.globalSettings.xpGlobalMultiplier}`;
      db.globalSettings = {
        ...db.globalSettings,
        ...req.body?.settings,
        security: {
          ...db.globalSettings.security,
          ...(req.body?.settings?.security || {}),
        },
      };
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'GLOBAL_SETTINGS_UPDATED',
        targetAccount: 'globalSettings',
        beforeValue: before,
        afterValue: `maint=${db.globalSettings.maintenanceMode}, xpMult=${db.globalSettings.xpGlobalMultiplier}`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ settings: db.globalSettings });
    },
  );

  app.get(
    '/api/admin/security/backup',
    requireAdmin('settings.manage', { requireSuperAdmin: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const encrypted = createEncryptedBackup(db, SESSION_SECRET);
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'ENCRYPTED_BACKUP_EXPORTED',
        targetAccount: 'database',
        beforeValue: '-',
        afterValue: encrypted.algorithm,
        reason: 'Super Admin exported encrypted database snapshot',
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json(encrypted);
    },
  );

  // ---------------- SUPER TOOLS: BACKUP RESTORE ----------------
  app.post(
    '/api/admin/security/restore',
    requireAdmin('settings.manage', {
      requireSuperAdmin: true,
      requireConfirm: true,
      requireReason: true,
      requirePasswordConfirm: true,
    }),
    (req: AuthedRequest, res) => {
      const currentDb = getAdminDb();
      const ipMasked = maskIp(getClientIp(req), currentDb.globalSettings.security.privacyMaskIps);
      try {
        const backup = req.body?.backup;
        if (!backup || typeof backup !== 'object') {
          res.status(400).json({ error: 'INVALID_BACKUP_FILE' });
          return;
        }
        const restored = decryptEncryptedBackup(backup, SESSION_SECRET);
        // Preserve existing append-only audit logs so restoring never wipes accountability history
        const preservedAudit = currentDb.auditLogs;
        const nextDb = restored.database;
        nextDb.auditLogs = preservedAudit;
        appendAuditLog(nextDb, {
          actorUsername: req.adminStaff!.username,
          actorRole: req.adminStaff!.role,
          action: 'DATABASE_RESTORED',
          targetAccount: 'database',
          beforeValue: `players=${currentDb.players.length}`,
          afterValue: `players=${nextDb.players.length}, snapshot=${restored.exportedAt}`,
          reason: String(req.body.reason),
          result: 'SUCCESS',
          ipMasked,
        });
        saveAdminDb(nextDb);
        res.json({ ok: true, restoredFrom: restored.exportedAt, playersCount: nextDb.players.length });
      } catch (err) {
        const code = err instanceof Error ? err.message : 'RESTORE_FAILED';
        res.status(400).json({ error: code });
      }
    },
  );

  // ---------------- SUPER TOOLS SUITE (ALL 20 POWERS) ----------------
  function resolveSuperToolTargets(
    db: ReturnType<typeof getAdminDb>,
    scope: string,
    playerIdOrName: string,
    rankTierFilter?: string,
  ): AdminPlayerRecord[] {
    if (scope === 'all') {
      return db.players;
    }
    if (scope === 'active_only') {
      return db.players.filter((p) => p.status === 'active');
    }
    if (scope === 'rank_tier' && rankTierFilter) {
      return db.players.filter((p) => p.rankTier === rankTierFilter);
    }
    const needle = playerIdOrName.trim().toLowerCase();
    if (!needle) return [];
    const found = db.players.find(
      (p) => p.id.toLowerCase() === needle || p.displayName.toLowerCase() === needle,
    );
    return found ? [found] : [];
  }

  // 1. Add / Deduct Coins (Single or ALL)
  app.post(
    '/api/admin/super-tools/coins',
    requireAdmin('players.write', { requireReason: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const scope = String(req.body?.scope ?? 'single');
      if (scope === 'all' && req.body?.confirmAction !== true) {
        res.status(400).json({ error: 'CONFIRMATION_REQUIRED' });
        return;
      }
      const delta = Math.trunc(Number(req.body?.amount ?? 0));
      if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 1000000) {
        res.status(400).json({ error: 'INVALID_COIN_AMOUNT' });
        return;
      }
      const targets = resolveSuperToolTargets(db, scope, String(req.body?.playerId ?? ''));
      if (targets.length === 0) {
        res.status(404).json({ error: 'TARGET_PLAYER_NOT_FOUND' });
        return;
      }
      for (const p of targets) {
        p.yosCoins = Math.max(0, p.yosCoins + delta);
      }
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: delta > 0 ? 'SUPER_GRANT_COINS' : 'SUPER_DEDUCT_COINS',
        targetAccount: scope === 'all' ? `ALL (${targets.length} players)` : targets[0].displayName,
        beforeValue: scope === 'all' ? 'bulk' : String(targets[0].yosCoins - delta),
        afterValue: scope === 'all' ? `${delta >= 0 ? '+' : ''}${delta} YOS` : String(targets[0].yosCoins),
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ ok: true, affected: targets.length, players: db.players });
    },
  );

  // 2. Direct XP Grant / Deduct (Single or ALL)
  app.post(
    '/api/admin/super-tools/xp',
    requireAdmin('xp.write', { requireReason: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const scope = String(req.body?.scope ?? 'single');
      if (scope === 'all' && req.body?.confirmAction !== true) {
        res.status(400).json({ error: 'CONFIRMATION_REQUIRED' });
        return;
      }
      const delta = Math.trunc(Number(req.body?.amount ?? 0));
      if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 500000) {
        res.status(400).json({ error: 'INVALID_XP_AMOUNT' });
        return;
      }
      const targets = resolveSuperToolTargets(db, scope, String(req.body?.playerId ?? ''));
      if (targets.length === 0) {
        res.status(404).json({ error: 'TARGET_PLAYER_NOT_FOUND' });
        return;
      }
      for (const p of targets) {
        p.totalXp = Math.max(0, p.totalXp + delta);
        p.xp = Math.max(0, p.xp + delta);
        while (p.xp >= db.xpControl.baseXpPerLevel + p.level * db.xpControl.xpStepPerLevel) {
          p.xp -= db.xpControl.baseXpPerLevel + p.level * db.xpControl.xpStepPerLevel;
          p.level = Math.min(db.xpControl.maxLevel, p.level + 1);
        }
      }
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: delta > 0 ? 'SUPER_GRANT_XP' : 'SUPER_DEDUCT_XP',
        targetAccount: scope === 'all' ? `ALL (${targets.length} players)` : targets[0].displayName,
        beforeValue: '-',
        afterValue: `${delta >= 0 ? '+' : ''}${delta} XP`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ ok: true, affected: targets.length, players: db.players });
    },
  );

  // 3. Set / Raise Exact Level
  app.post(
    '/api/admin/super-tools/level',
    requireAdmin('xp.write', { requireReason: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const targetLevel = Math.trunc(Number(req.body?.level ?? 1));
      if (!Number.isFinite(targetLevel) || targetLevel < 1 || targetLevel > db.xpControl.maxLevel) {
        res.status(400).json({ error: 'INVALID_LEVEL_RANGE' });
        return;
      }
      const targets = resolveSuperToolTargets(db, 'single', String(req.body?.playerId ?? ''));
      if (targets.length === 0) {
        res.status(404).json({ error: 'TARGET_PLAYER_NOT_FOUND' });
        return;
      }
      const p = targets[0];
      const before = `Lv.${p.level}`;
      p.level = targetLevel;
      p.xp = 0;
      p.totalXp = Math.max(p.totalXp, targetLevel * db.xpControl.baseXpPerLevel);
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'SUPER_SET_LEVEL',
        targetAccount: p.displayName,
        beforeValue: before,
        afterValue: `Lv.${p.level}`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ ok: true, player: p, players: db.players });
    },
  );

  // 4. Battle Pass Power (Unlock Premium + Set Tier + Grant Rewards)
  app.post(
    '/api/admin/super-tools/battlepass',
    requireAdmin('battlepass.write', { requireReason: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const scope = String(req.body?.scope ?? 'single');
      if (scope === 'all' && req.body?.confirmAction !== true) {
        res.status(400).json({ error: 'CONFIRMATION_REQUIRED' });
        return;
      }
      const targets = resolveSuperToolTargets(db, scope, String(req.body?.playerId ?? ''));
      if (targets.length === 0) {
        res.status(404).json({ error: 'TARGET_PLAYER_NOT_FOUND' });
        return;
      }
      const unlockPremium = Boolean(req.body?.unlockPremium);
      const grantTiers = Math.max(0, Math.min(db.battlePass.tiers.length, Math.trunc(Number(req.body?.setTier ?? 0))));
      const claimRewards = Boolean(req.body?.grantRewards);

      let coinsAwarded = 0;
      let itemsAwarded = 0;

      for (const p of targets) {
        if (unlockPremium) p.hasPremiumPass = true;
        if (grantTiers > 0) {
          p.battlePassTier = grantTiers;
        }
        if (claimRewards && grantTiers > 0) {
          const tiers = db.battlePass.tiers.filter((t) => t.tier <= grantTiers);
          for (const t of tiers) {
            if (t.freeAmount) {
              p.yosCoins += t.freeAmount;
              coinsAwarded += t.freeAmount;
            }
            if (t.freeCosmeticId && !p.ownedCosmetics.includes(t.freeCosmeticId)) {
              p.ownedCosmetics.push(t.freeCosmeticId);
              itemsAwarded++;
            }
            if (p.hasPremiumPass) {
              if (t.premiumAmount) {
                p.yosCoins += t.premiumAmount;
                coinsAwarded += t.premiumAmount;
              }
              if (t.premiumCosmeticId && !p.ownedCosmetics.includes(t.premiumCosmeticId)) {
                p.ownedCosmetics.push(t.premiumCosmeticId);
                itemsAwarded++;
              }
            }
          }
        }
      }

      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'SUPER_BATTLEPASS_GRANT',
        targetAccount: scope === 'all' ? `ALL (${targets.length})` : targets[0].displayName,
        beforeValue: '-',
        afterValue: `premium=${unlockPremium}, tier=${grantTiers}, rewards=${claimRewards} (+${coinsAwarded} YOS, +${itemsAwarded} items)`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ ok: true, affected: targets.length, coinsAwarded, itemsAwarded, players: db.players });
    },
  );

  // 5-9. Grant Skin / Weapon / Wrap / Emote / Glider / Pickaxe / BackBling / Custom Item
  app.post(
    '/api/admin/super-tools/grant-item',
    requireAdmin('players.write', { requireReason: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const scope = String(req.body?.scope ?? 'single');
      if (scope === 'all' && req.body?.confirmAction !== true) {
        res.status(400).json({ error: 'CONFIRMATION_REQUIRED' });
        return;
      }
      const itemType = String(req.body?.itemType ?? 'cosmetic'); // 'skin' | 'weapon' | 'emote' | 'glider' | 'pickaxe' | 'backbling' | 'wrap' | 'cosmetic'
      const itemId = String(req.body?.itemId ?? '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
      if (!itemId) {
        res.status(400).json({ error: 'ITEM_ID_REQUIRED' });
        return;
      }
      const targets = resolveSuperToolTargets(db, scope, String(req.body?.playerId ?? ''));
      if (targets.length === 0) {
        res.status(404).json({ error: 'TARGET_PLAYER_NOT_FOUND' });
        return;
      }
      for (const p of targets) {
        if (itemType === 'weapon') {
          if (!Array.isArray(p.ownedWeapons)) p.ownedWeapons = [];
          if (!p.ownedWeapons.includes(itemId)) p.ownedWeapons.push(itemId);
        } else {
          if (!p.ownedCosmetics.includes(itemId)) p.ownedCosmetics.push(itemId);
        }
      }
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: `SUPER_GRANT_${itemType.toUpperCase()}`,
        targetAccount: scope === 'all' ? `ALL (${targets.length})` : targets[0].displayName,
        beforeValue: '-',
        afterValue: itemId,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ ok: true, affected: targets.length, itemId, players: db.players });
    },
  );

  // 10. Complete Daily / Weekly / All Quests
  app.post(
    '/api/admin/super-tools/complete-quests',
    requireAdmin('quests.write', { requireReason: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const scope = String(req.body?.scope ?? 'single');
      if (scope === 'all' && req.body?.confirmAction !== true) {
        res.status(400).json({ error: 'CONFIRMATION_REQUIRED' });
        return;
      }
      const category = String(req.body?.category ?? 'daily'); // 'daily' | 'weekly' | 'all'
      const matchedQuests = db.quests.filter((q) => q.enabled && (category === 'all' || q.category === category));
      if (matchedQuests.length === 0) {
        res.status(404).json({ error: 'NO_MATCHING_QUESTS' });
        return;
      }
      const targets = resolveSuperToolTargets(db, scope, String(req.body?.playerId ?? ''));
      if (targets.length === 0) {
        res.status(404).json({ error: 'TARGET_PLAYER_NOT_FOUND' });
        return;
      }
      let completedNow = 0;
      for (const p of targets) {
        if (!Array.isArray(p.completedQuests)) p.completedQuests = [];
        for (const q of matchedQuests) {
          if (!p.completedQuests.includes(q.id)) {
            p.completedQuests.push(q.id);
            p.xp += q.xpReward;
            p.totalXp += q.xpReward;
            p.yosCoins += q.coinReward;
            q.completionsCount += 1;
            completedNow++;
          }
        }
      }
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'SUPER_COMPLETE_QUESTS',
        targetAccount: scope === 'all' ? `ALL (${targets.length})` : targets[0].displayName,
        beforeValue: `category=${category}`,
        afterValue: `completed=${completedNow} quests`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ ok: true, completedNow, affected: targets.length, players: db.players });
    },
  );

  // 11. Change Rank Tier & Rank Points
  app.post(
    '/api/admin/super-tools/rank',
    requireAdmin('ranked.write', { requireReason: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const targets = resolveSuperToolTargets(db, 'single', String(req.body?.playerId ?? ''));
      if (targets.length === 0) {
        res.status(404).json({ error: 'TARGET_PLAYER_NOT_FOUND' });
        return;
      }
      const p = targets[0];
      const rankTier = String(req.body?.rankTier ?? p.rankTier);
      const rankPoints = Math.max(0, Math.min(50000, Math.trunc(Number(req.body?.rankPoints ?? p.rankPoints))));
      const before = `${p.rankTier} (${p.rankPoints} RP)`;
      p.rankTier = rankTier;
      p.rankPoints = rankPoints;
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'SUPER_SET_RANK',
        targetAccount: p.displayName,
        beforeValue: before,
        afterValue: `${p.rankTier} (${p.rankPoints} RP)`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ ok: true, player: p, players: db.players });
    },
  );

  // 13. Modify Player Statistics
  app.post(
    '/api/admin/super-tools/stats',
    requireAdmin('players.write', { requireReason: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const targets = resolveSuperToolTargets(db, 'single', String(req.body?.playerId ?? ''));
      if (targets.length === 0) {
        res.status(404).json({ error: 'TARGET_PLAYER_NOT_FOUND' });
        return;
      }
      const p = targets[0];
      const before = `M=${p.matchesPlayed},W=${p.wins},E=${p.eliminations},HS=${p.headshots}`;
      if (req.body?.matchesPlayed !== undefined) p.matchesPlayed = Math.max(0, Math.trunc(Number(req.body.matchesPlayed)));
      if (req.body?.wins !== undefined) p.wins = Math.max(0, Math.trunc(Number(req.body.wins)));
      if (req.body?.eliminations !== undefined) p.eliminations = Math.max(0, Math.trunc(Number(req.body.eliminations)));
      if (req.body?.headshots !== undefined) p.headshots = Math.max(0, Math.trunc(Number(req.body.headshots)));
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'SUPER_EDIT_STATS',
        targetAccount: p.displayName,
        beforeValue: before,
        afterValue: `M=${p.matchesPlayed},W=${p.wins},E=${p.eliminations},HS=${p.headshots}`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ ok: true, player: p, players: db.players });
    },
  );

  // 14. Distribute Gift Package to All / Active / Rank Tier / Single
  app.post(
    '/api/admin/super-tools/gift',
    requireAdmin('players.write', { requireReason: true, requireConfirm: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const scope = String(req.body?.scope ?? 'all');
      const title = String(req.body?.title ?? 'Admin Gift Package').trim().slice(0, 80);
      const coins = Math.max(0, Math.min(50000, Math.trunc(Number(req.body?.coins ?? 0))));
      const xp = Math.max(0, Math.min(100000, Math.trunc(Number(req.body?.xp ?? 0))));
      const itemId = String(req.body?.itemId ?? '').trim();
      const rankTierFilter = String(req.body?.rankTier ?? '');
      const targets = resolveSuperToolTargets(db, scope, String(req.body?.playerId ?? ''), rankTierFilter);
      if (targets.length === 0) {
        res.status(404).json({ error: 'NO_TARGETS_FOUND' });
        return;
      }
      const now = new Date().toISOString();
      for (const p of targets) {
        p.yosCoins += coins;
        p.xp += xp;
        p.totalXp += xp;
        if (itemId && !p.ownedCosmetics.includes(itemId)) {
          p.ownedCosmetics.push(itemId);
        }
        if (!Array.isArray(p.giftInbox)) p.giftInbox = [];
        p.giftInbox.unshift({
          id: `gift_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
          title,
          coins,
          xp,
          itemId: itemId || undefined,
          at: now,
        });
      }
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'SUPER_DISTRIBUTE_GIFT',
        targetAccount: `${scope}${rankTierFilter ? `:${rankTierFilter}` : ''} (${targets.length})`,
        beforeValue: '-',
        afterValue: `${title}: +${coins} YOS, +${xp} XP${itemId ? `, +${itemId}` : ''}`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ ok: true, affected: targets.length, players: db.players });
    },
  );

  // 16. Season Manager (Start New Season or Extend Current Season)
  app.post(
    '/api/admin/super-tools/season',
    requireAdmin('battlepass.write', { requireReason: true, requireConfirm: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const action = String(req.body?.action ?? 'extend'); // 'extend' | 'new_season'
      const before = `S${db.battlePass.seasonNumber} (${db.battlePass.startDate} → ${db.battlePass.endDate})`;
      if (action === 'extend') {
        const days = Math.max(1, Math.min(180, Math.trunc(Number(req.body?.extendDays ?? 14))));
        const curEnd = new Date(db.battlePass.endDate);
        if (Number.isNaN(curEnd.getTime())) {
          curEnd.setTime(Date.now());
        }
        curEnd.setDate(curEnd.getDate() + days);
        db.battlePass.endDate = curEnd.toISOString().slice(0, 10);
      } else if (action === 'new_season') {
        const nextNum = db.battlePass.seasonNumber + 1;
        const start = new Date();
        const end = new Date();
        end.setDate(end.getDate() + 90);
        db.battlePass.seasonNumber = nextNum;
        db.battlePass.title = {
          ar: String(req.body?.titleAr ?? `الموسم ${nextNum}: صعود الأساطير`),
          en: String(req.body?.titleEn ?? `Season ${nextNum}: Rise of Legends`),
        };
        db.battlePass.startDate = start.toISOString().slice(0, 10);
        db.battlePass.endDate = end.toISOString().slice(0, 10);
        db.battlePass.active = true;
        db.battlePass.published = true;
        db.ranked.seasonName = {
          ar: `موسم التصنيف ${nextNum}`,
          en: `Ranked Season ${nextNum}`,
        };
        for (const p of db.players) {
          p.battlePassTier = 1;
        }
      } else {
        res.status(400).json({ error: 'INVALID_SEASON_ACTION' });
        return;
      }
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: `SUPER_SEASON_${action.toUpperCase()}`,
        targetAccount: `Season ${db.battlePass.seasonNumber}`,
        beforeValue: before,
        afterValue: `S${db.battlePass.seasonNumber} (${db.battlePass.startDate} → ${db.battlePass.endDate})`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ ok: true, battlePass: db.battlePass, ranked: db.ranked });
    },
  );

  // 17. Create Custom / Private Match
  app.post(
    '/api/admin/super-tools/private-match',
    requireAdmin('matches.write', { requireReason: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const roomCode = String(req.body?.roomCode || `YOS-${Math.floor(1000 + Math.random() * 9000)}`)
        .toUpperCase()
        .replace(/[^A-Z0-9-]/g, '')
        .slice(0, 14);
      const modeId = String(req.body?.modeId ?? 'ltm');
      const maxPlayers = Math.max(2, Math.min(100, Math.trunc(Number(req.body?.maxPlayers ?? 16))));
      const buildEnabled = req.body?.buildEnabled !== false;
      const mapId = String(req.body?.mapId ?? db.maps[0]?.id ?? 'map_prime_island');
      const stormSpeedMult = Math.max(0.5, Math.min(4, Number(req.body?.stormSpeedMult ?? 1.0)));
      const now = new Date().toISOString();
      const match = {
        id: `match_priv_${Date.now()}`,
        modeId,
        serverNodeId: String(req.body?.serverNodeId ?? db.servers[0]?.id ?? 'srv_me_1'),
        status: 'active' as const,
        playerCount: 0,
        teamCount: Math.max(1, Math.ceil(maxPlayers / 4)),
        startedAt: now,
        endedAt: null,
        winnerName: null,
        matchSettings: {
          isPrivate: true,
          roomCode,
          buildEnabled,
          maxPlayers,
          mapId,
          stormSpeedMult,
        },
        eventsLog: [
          {
            at: now,
            text: `Private room ${roomCode} created by ${req.adminStaff!.username} (mode=${modeId}, max=${maxPlayers}, build=${buildEnabled})`,
          },
        ],
      };
      db.matches.unshift(match);
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'SUPER_PRIVATE_MATCH_CREATED',
        targetAccount: `${match.id} (${roomCode})`,
        beforeValue: '-',
        afterValue: `mode=${modeId}, max=${maxPlayers}, build=${buildEnabled}, storm=${stormSpeedMult}x`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.status(201).json({ ok: true, match });
    },
  );

  // 18. Instant Global Broadcast Message
  app.post(
    '/api/admin/super-tools/broadcast',
    requireAdmin('announcements.write', { requireReason: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const titleAr = String(req.body?.titleAr ?? '').trim();
      const titleEn = String(req.body?.titleEn ?? '').trim();
      const bodyAr = String(req.body?.bodyAr ?? '').trim();
      const bodyEn = String(req.body?.bodyEn ?? '').trim();
      if (!titleAr && !titleEn && !bodyAr && !bodyEn) {
        res.status(400).json({ error: 'BROADCAST_CONTENT_REQUIRED' });
        return;
      }
      const ann = {
        id: `ann_bcast_${Date.now()}`,
        title: { ar: titleAr || titleEn, en: titleEn || titleAr },
        body: { ar: bodyAr || titleAr || titleEn, en: bodyEn || titleEn || titleAr },
        audience: 'all' as const,
        kind: 'broadcast' as const,
        imageUrl: '',
        scheduledAt: new Date().toISOString().slice(0, 10),
        published: true,
        createdBy: req.adminStaff!.username,
      };
      db.announcements.unshift(ann);
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: 'SUPER_GLOBAL_BROADCAST',
        targetAccount: 'ALL_PLAYERS',
        beforeValue: '-',
        afterValue: ann.title.en.slice(0, 80),
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.status(201).json({ ok: true, announcement: ann });
    },
  );

  // 19. Quick Maintenance Mode Switch
  app.post(
    '/api/admin/super-tools/maintenance',
    requireAdmin('settings.manage', { requireSuperAdmin: true, requireReason: true, requireConfirm: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const enabled = Boolean(req.body?.enabled);
      const before = `maintenanceMode=${db.globalSettings.maintenanceMode}`;
      db.globalSettings.maintenanceMode = enabled;
      if (typeof req.body?.messageAr === 'string' && req.body.messageAr.trim()) {
        db.globalSettings.maintenanceMessage.ar = req.body.messageAr.trim().slice(0, 180);
      }
      if (typeof req.body?.messageEn === 'string' && req.body.messageEn.trim()) {
        db.globalSettings.maintenanceMessage.en = req.body.messageEn.trim().slice(0, 180);
      }
      appendAuditLog(db, {
        actorUsername: req.adminStaff!.username,
        actorRole: req.adminStaff!.role,
        action: enabled ? 'SUPER_MAINTENANCE_ENABLED' : 'SUPER_MAINTENANCE_DISABLED',
        targetAccount: 'globalSettings',
        beforeValue: before,
        afterValue: `maintenanceMode=${enabled}`,
        reason: String(req.body.reason),
        result: 'SUCCESS',
        ipMasked: maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps),
      });
      saveAdminDb(db);
      res.json({ ok: true, maintenanceMode: enabled, maintenanceMessage: db.globalSettings.maintenanceMessage });
    },
  );

  // 21. Atomic Unlock-All Quick Commands (Allowed In-Game Catalog Only)
  const ALLOWED_SKINS = [
    'skin_nova_vibe',
    'skin_nox_core',
    'skin_solar_valkyrie',
    'skin_phantom_echo',
    'skin_aqua_drift',
    'skin_titan_forge',
    'skin_royal_star',
    'skin_nova_commander',
    'skin_storm_explorer',
    'skin_frost_guardian',
    'skin_future_engineer',
    'skin_shadow_warrior',
    'skin_elite_sniper',
    'skin_cyber_phantom',
    'skin_royal_legend',
    'skin_reality_mythic',
  ];
  const ALLOWED_EMOTES = ['emote_victory_wave', 'emote_cosmic_spin', 'emote_crown_drop', 'emote_reality_surge'];
  const ALLOWED_GEAR_AND_WRAPS = [
    'glider_comet',
    'glider_starlight',
    'glider_nova_wing',
    'pick_photon',
    'pick_plasma_scythe',
    'pick_solar_hammer',
    'pick_rift_blade',
    'back_wings_mini',
    'back_reactor',
    'back_rift_core',
    'wrap_neon_violet',
    'wrap_gold_rush',
    'wrap_reality_fracture',
  ];

  app.post(
    '/api/admin/super-tools/unlock-all',
    requireAdmin('players.write', { requireReason: true }),
    (req: AuthedRequest, res) => {
      const db = getAdminDb();
      const scope = String(req.body?.scope ?? 'single');
      if (scope === 'all' && req.body?.confirmAction !== true) {
        res.status(400).json({ error: 'CONFIRMATION_REQUIRED' });
        return;
      }
      const pack = String(req.body?.pack ?? '');
      if (!['skins', 'emotes', 'gear', 'weapons', 'all_rewards'].includes(pack)) {
        res.status(400).json({ error: 'INVALID_UNLOCK_PACK' });
        return;
      }
      const targets = resolveSuperToolTargets(db, scope, String(req.body?.playerId ?? ''));
      if (targets.length === 0) {
        res.status(404).json({ error: 'PLAYER_NOT_FOUND' });
        return;
      }
      const ipMasked = maskIp(getClientIp(req), db.globalSettings.security.privacyMaskIps);
      const reason = String(req.body.reason);
      let itemsAddedTotal = 0;
      let coinsAddedTotal = 0;

      const addUnique = (arr: string[], items: string[]) => {
        let added = 0;
        for (const id of items) {
          if (!arr.includes(id)) {
            arr.push(id);
            added++;
          }
        }
        return added;
      };

      for (const p of targets) {
        if (!Array.isArray(p.ownedWeapons)) p.ownedWeapons = [];
        const beforeSummary = `cosmetics=${p.ownedCosmetics.length},weapons=${p.ownedWeapons.length},coins=${p.yosCoins},bp=${p.hasPremiumPass ? 'VIP' : 'Free'}:T${p.battlePassTier ?? 1}`;
        let addedThisPlayer = 0;
        let coinsThisPlayer = 0;

        if (pack === 'skins' || pack === 'all_rewards') {
          addedThisPlayer += addUnique(p.ownedCosmetics, ALLOWED_SKINS);
        }
        if (pack === 'emotes' || pack === 'all_rewards') {
          addedThisPlayer += addUnique(p.ownedCosmetics, ALLOWED_EMOTES);
        }
        if (pack === 'gear' || pack === 'all_rewards') {
          addedThisPlayer += addUnique(p.ownedCosmetics, ALLOWED_GEAR_AND_WRAPS);
        }
        if (pack === 'weapons' || pack === 'all_rewards') {
          addedThisPlayer += addUnique(
            p.ownedWeapons,
            db.weapons.map((w) => w.id),
          );
        }
        if (pack === 'all_rewards') {
          const maxTier = Math.max(1, db.battlePass.tiers.length || 100);
          p.hasPremiumPass = true;
          p.battlePassTier = maxTier;
          for (const tier of db.battlePass.tiers) {
            if (tier.freeAmount) coinsThisPlayer += tier.freeAmount;
            if (tier.freeCosmeticId) {
              addedThisPlayer += addUnique(p.ownedCosmetics, [tier.freeCosmeticId]);
            }
            if (tier.premiumAmount) coinsThisPlayer += tier.premiumAmount;
            if (tier.premiumCosmeticId) {
              addedThisPlayer += addUnique(p.ownedCosmetics, [tier.premiumCosmeticId]);
            }
          }
          coinsThisPlayer += 1000;
          p.yosCoins += coinsThisPlayer;
          p.totalXp += 10000;
          p.xp += 10000;
          while (p.xp >= db.xpControl.baseXpPerLevel + p.level * db.xpControl.xpStepPerLevel) {
            p.xp -= db.xpControl.baseXpPerLevel + p.level * db.xpControl.xpStepPerLevel;
            p.level = Math.min(db.xpControl.maxLevel, p.level + 1);
          }
        }

        itemsAddedTotal += addedThisPlayer;
        coinsAddedTotal += coinsThisPlayer;
        const afterSummary = `cosmetics=${p.ownedCosmetics.length},weapons=${p.ownedWeapons.length},coins=${p.yosCoins},bp=${p.hasPremiumPass ? 'VIP' : 'Free'}:T${p.battlePassTier ?? 1}`;

        appendAuditLog(db, {
          actorUsername: req.adminStaff!.username,
          actorRole: req.adminStaff!.role,
          action: `SUPER_UNLOCK_${pack.toUpperCase()}`,
          targetAccount: `${p.displayName} (${p.id})`,
          beforeValue: beforeSummary,
          afterValue: afterSummary,
          reason,
          result: 'SUCCESS',
          ipMasked,
        });
      }

      saveAdminDb(db);
      res.json({
        ok: true,
        affected: targets.length,
        itemsAddedTotal,
        coinsAddedTotal,
        players: db.players,
      });
    },
  );

  // ---------------- AUDIT LOGS READ ----------------
  app.get('/api/admin/audit-logs', requireAdmin('audit.read'), (req, res) => {
    const db = getAdminDb();
    const q = String(req.query.q ?? '').trim().toLowerCase();
    const logs = q
      ? db.auditLogs.filter(
          (l) =>
            l.actorUsername.toLowerCase().includes(q) ||
            l.action.toLowerCase().includes(q) ||
            l.targetAccount.toLowerCase().includes(q) ||
            l.reason.toLowerCase().includes(q),
        )
      : db.auditLogs;
    res.json({ auditLogs: logs, loginAttempts: db.loginAttempts.slice(0, 40) });
  });

  // ---------------- GOD ANTI-CHEAT, BANS, APPEALS & RECOVERY CODES ----------------
  registerAntiCheatAndBanRoutes(app, {
    getClientIp,
    requireAdmin,
    getAdminStaff: (req) => (req as AuthedRequest).adminStaff,
  });

  // ---------------- SECRET RED DEV PANEL AUTH ----------------
  registerDevPanelRoutes(app, {
    hasValidAdminSession: (req) => Boolean(resolveSession(req as AuthedRequest)),
    getClientIp,
  });

  // ---------------- YOS PRIME & YOS GEMS ECONOMY SYSTEM ----------------
  registerPrimeAndGemsRoutes(app, {
    getClientIp,
    requireAdmin,
    getAdminStaff: (req) => (req as AuthedRequest).adminStaff,
  });

  // ---------------- YOS PARTNER PROGRAM (CREATOR & DEV PARTNERS) ----------------
  registerPartnerProgramRoutes(app, {
    getClientIp,
    requireAdmin,
    getAdminStaff: (req) => (req as AuthedRequest).adminStaff,
  });

  // ---------------- YOS 10 EXCLUSIVE MYTHIC SKINS CODE SYSTEM ----------------
  registerSkinCodeRoutes(app, {
    getClientIp,
    requireAdmin,
    getAdminStaff: (req) => (req as AuthedRequest).adminStaff,
  });

  // ---------------- YOSKIRO — THE FORBIDDEN KING (ULTRA SECRET MYTHIC) ----------------
  registerYoskiroRoutes(app, {
    getClientIp,
    requireAdmin,
    getAdminStaff: (req) => (req as AuthedRequest).adminStaff,
  });

  // ---------------- YOS HIP HOP LEGEND (ULTRA MYTHIC SECRET COLLECTION) ----------------
  registerHipHopRoutes(app, {
    getClientIp,
    requireAdmin,
    getAdminStaff: (req) => (req as AuthedRequest).adminStaff,
  });

  // ---------------- VAULT 50 — UNRELEASED CODE-ONLY LEGENDARY SKINS ----------------
  registerVault50Routes(app, {
    getClientIp,
    requireAdmin,
    getAdminStaff: (req) => (req as AuthedRequest).adminStaff,
  });

  // ---------------- YOS LUCK ROYALE — SERVER-AUTHORITATIVE SPIN SYSTEM ----------------
  registerLuckyRoyaleRoutes(app, {
    getClientIp,
    requireAdmin,
    getAdminStaff: (req) => (req as AuthedRequest).adminStaff,
  });

  // ---------------- DYNAMIC AI SQUAD CHAT ----------------
  registerSquadChatRoutes(app);

  // ---------------- POOR & RICH SOCIAL SQUADS (GIFTS & LUCKY TOP-UPS) ----------------
  registerSocialSquadRoutes(app);

  // ---------------- ACCOUNT SHOP (POOR / MEDIUM / SUPER / LEGENDARY) ----------------
  registerAccountShopRoutes(app);

  // ---------------- COSMIC BUNNY ZERO — FIRST-EDITION COUNTER & RICH VIP BURN ----------------
  registerCosmicBunnyRoutes(app);

  // ---------------- CRIMSON ECLIPSE ZERO — NUMBERED SUIT ON WHITE444 BODY ----------------
  registerCrimsonEclipseRoutes(app);

  // Return 404 JSON for unknown /api/* routes so SPA fallback does not swallow them
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API_ENDPOINT_NOT_FOUND' });
  });

  // ---------------- STATIC BUNDLE SERVING (SINGLE-BUNDLE, ZERO 429 RATE-LIMITING) ----------------
  const distDir = path.resolve(process.cwd(), 'dist');
  const distIndex = path.resolve(distDir, 'index.html');

  const getLatestMtimeMs = (target: string): number => {
    if (!fs.existsSync(target)) return 0;
    const st = fs.statSync(target);
    if (!st.isDirectory()) return st.mtimeMs;
    let max = st.mtimeMs;
    for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
      const sub = path.join(target, entry.name);
      const t = getLatestMtimeMs(sub);
      if (t > max) max = t;
    }
    return max;
  };

  if (process.env.NODE_ENV !== 'production') {
    const distMtime = fs.existsSync(distIndex) ? fs.statSync(distIndex).mtimeMs : 0;
    const srcMtime = Math.max(
      getLatestMtimeMs(path.resolve(process.cwd(), 'src')),
      getLatestMtimeMs(path.resolve(process.cwd(), 'index.html')),
      getLatestMtimeMs(path.resolve(process.cwd(), 'vite.config.ts')),
      getLatestMtimeMs(path.resolve(process.cwd(), 'firebase-applet-config.json')),
    );
    if (!distMtime || srcMtime > distMtime + 500) {
      console.log('[YOSBROS] Building fresh client bundle into dist/ ...');
      const { build } = await import('vite');
      await build();
    }
  }

  const gzipCache = new Map<string, Buffer>();
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) {
      next();
      return;
    }
    const acceptsGzip = /\bgzip\b/i.test(String(req.headers['accept-encoding'] || ''));
    if (!acceptsGzip) {
      next();
      return;
    }

    const reqPath = req.path === '/' ? '/index.html' : decodeURIComponent(req.path);
    const candidate = path.resolve(distDir, '.' + reqPath);
    const targetFile =
      candidate.startsWith(distDir) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()
        ? candidate
        : !path.extname(reqPath) && fs.existsSync(distIndex)
          ? distIndex
          : null;

    if (!targetFile) {
      next();
      return;
    }

    const ext = path.extname(targetFile).toLowerCase();
    const mimeMap: Record<string, string> = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8',
      '.mjs': 'application/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.svg': 'image/svg+xml',
    };
    const ct = mimeMap[ext];
    if (!ct) {
      next();
      return;
    }

    const st = fs.statSync(targetFile);
    const cacheKey = `${targetFile}:${st.mtimeMs}:${st.size}`;
    let gz = gzipCache.get(cacheKey);
    if (!gz) {
      gz = zlib.gzipSync(fs.readFileSync(targetFile), { level: 6 });
      if (gzipCache.size > 64) gzipCache.clear();
      gzipCache.set(cacheKey, gz);
    }

    res.setHeader('Content-Type', ct);
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('Content-Length', String(gz.length));
    if (ext === '.html') {
      res.setHeader('Cache-Control', 'no-cache');
    } else if (reqPath.startsWith('/assets/')) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=300');
    }
    res.send(gz);
  });

  app.use(
    '/assets',
    express.static(path.join(distDir, 'assets'), {
      maxAge: '1y',
      immutable: true,
    }),
  );
  app.use(express.static(distDir, { maxAge: '5m' }));
  app.get('*', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(distIndex);
  });

  const httpServer = http.createServer(app);
  attachSquadWebSocketServer(httpServer);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`YOSBROS ROYALE server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
