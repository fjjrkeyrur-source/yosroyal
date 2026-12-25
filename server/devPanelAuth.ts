import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, NextFunction, Request, Response } from 'express';
import { appendAuditLog, getAdminDb, maskIp, saveAdminDb } from './adminDb.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const AUTH_FILE = path.resolve(DATA_DIR, 'dev-panel-auth.json');
const DEV_COOKIE_NAME = 'yos_dev_sid';

interface DevSession {
  id: string;
  authorizedBy: string;
  createdAt: number;
  expiresAt: number;
}

interface DevPanelAuthRecord {
  salt: string;
  passwordHash: string;
  mustChangePassword: boolean;
  allowedEmails: string[];
  sessionSecret?: string;
  sessions?: DevSession[];
  savedConfig?: Record<string, unknown>;
  updatedAt: string;
}

const DEFAULT_OWNER_EMAIL = 'fjjrkeyrur@gmail.com';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days persistent across exits/restarts
const devRateLimits = new Map<string, { failures: number; lockedUntil: number }>();

function hashPasswordScrypt(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPasswordScrypt(password: string, salt: string, expectedHex: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function getEnvAllowedEmails(): string[] {
  const raw = process.env.DEV_PANEL_ALLOWED_EMAILS || '';
  return raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

function loadOrInitAuthRecord(): DevPanelAuthRecord {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(AUTH_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf8')) as DevPanelAuthRecord;
      if (parsed && parsed.salt && parsed.passwordHash) {
        let changed = false;
        if (!Array.isArray(parsed.allowedEmails) || parsed.allowedEmails.length === 0) {
          parsed.allowedEmails = [DEFAULT_OWNER_EMAIL];
          changed = true;
        }
        if (!parsed.sessionSecret) {
          parsed.sessionSecret = crypto.randomBytes(32).toString('hex');
          changed = true;
        }
        if (!Array.isArray(parsed.sessions)) {
          parsed.sessions = [];
          changed = true;
        }
        const now = Date.now();
        const active = parsed.sessions.filter((s) => s && typeof s.id === 'string' && s.expiresAt > now);
        if (active.length !== parsed.sessions.length) {
          parsed.sessions = active;
          changed = true;
        }
        if (changed) saveAuthRecord(parsed);
        return parsed;
      }
    } catch {
      // Re-initialize corrupted file safely
    }
  }

  const initialPassword = process.env.DEV_PANEL_PASSWORD?.trim() || '555';
  const salt = crypto.randomBytes(16).toString('hex');
  const record: DevPanelAuthRecord = {
    salt,
    passwordHash: hashPasswordScrypt(initialPassword, salt),
    mustChangePassword: initialPassword === '555',
    allowedEmails: Array.from(new Set([DEFAULT_OWNER_EMAIL, ...getEnvAllowedEmails()])),
    sessionSecret: crypto.randomBytes(32).toString('hex'),
    sessions: [],
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(AUTH_FILE, JSON.stringify(record, null, 2), 'utf8');
  return record;
}

function saveAuthRecord(record: DevPanelAuthRecord): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(AUTH_FILE, JSON.stringify(record, null, 2), 'utf8');
}

function getSigningSecret(record: DevPanelAuthRecord): string {
  return process.env.ADMIN_SESSION_SECRET?.trim() || record.sessionSecret || 'fallback-init';
}

function signDevToken(sessionId: string, record: DevPanelAuthRecord): string {
  const sig = crypto.createHmac('sha256', getSigningSecret(record)).update(sessionId).digest('hex');
  return `${sessionId}.${sig}`;
}

function verifyDevToken(token: string | undefined | null, record: DevPanelAuthRecord): string | null {
  if (!token || typeof token !== 'string') return null;
  const dot = token.lastIndexOf('.');
  if (dot <= 0) return null;
  const rawId = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = crypto.createHmac('sha256', getSigningSecret(record)).update(rawId).digest('hex');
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

function setDevSessionCookie(res: Response, signedToken: string): void {
  const parts = [
    `${DEV_COOKIE_NAME}=${encodeURIComponent(signedToken)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=None',
    'Secure',
    'Partitioned',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearDevSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${DEV_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=None; Secure; Partitioned; Max-Age=0`,
  );
}

function verifyDevCsrf(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const hdr = req.headers['x-requested-with'];
  if (hdr !== 'YOSBROS-DEV-PANEL') {
    res.status(403).json({ error: 'CSRF_HEADER_REQUIRED' });
    return;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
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

function resolveSession(req: Request, record: DevPanelAuthRecord): DevSession | null {
  const cookies = parseCookies(req);
  const auth = req.headers.authorization;
  const bearer = auth?.startsWith('Bearer ') ? auth.slice(7).trim() : undefined;
  const rawToken = bearer || cookies[DEV_COOKIE_NAME];
  const sid = verifyDevToken(rawToken, record);
  if (!sid) return null;
  const list = record.sessions ?? [];
  const session = list.find((s) => s.id === sid);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    record.sessions = list.filter((s) => s.id !== sid);
    saveAuthRecord(record);
    return null;
  }
  return session;
}

function getAllAuthorizedEmails(record: DevPanelAuthRecord): Set<string> {
  const db = getAdminDb();
  const set = new Set<string>([
    DEFAULT_OWNER_EMAIL,
    ...record.allowedEmails.map((e) => e.toLowerCase()),
    ...getEnvAllowedEmails(),
  ]);
  for (const st of db.staff) {
    if (st.active && st.email) set.add(st.email.toLowerCase());
  }
  return set;
}

function checkAccountAuthorized(
  emailRaw: unknown,
  hasAdminSession: boolean,
  record: DevPanelAuthRecord,
): { eligible: boolean; reason: string } {
  if (hasAdminSession) {
    return { eligible: true, reason: 'admin_session' };
  }
  const email = typeof emailRaw === 'string' ? emailRaw.trim().toLowerCase() : '';
  const authorized = getAllAuthorizedEmails(record);
  if (email) {
    if (authorized.has(email)) {
      return { eligible: true, reason: 'authorized_email' };
    }
    return { eligible: false, reason: 'unauthorized_email' };
  }
  if (process.env.DEV_PANEL_REQUIRE_EMAIL === 'true') {
    return { eligible: false, reason: 'email_required' };
  }
  return { eligible: true, reason: 'preview_owner' };
}

function sanitizeSavedConfig(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const src = raw as Record<string, unknown>;
  const boolKeys = [
    'espEnabled',
    'espBoxes',
    'espNames',
    'espDistance',
    'espHealth',
    'espShield',
    'espSkeleton',
    'espTracers',
    'lootEsp',
    'itemInfo',
    'aimbotEnabled',
    'aimbotShowFov',
    'aimbotAutoFire',
    'sssMode',
    'kiprMode',
    'rapidFire',
    'noRecoil',
    'wallbang',
    'flyEnabled',
    'noClip',
    'godMode',
    'infiniteAmmo',
    'infMats',
    'instantShieldRegen',
  ];
  const colorKeys = ['botColor', 'targetColor', 'lootColor'];
  const out: Record<string, unknown> = {};
  for (const k of boolKeys) {
    if (typeof src[k] === 'boolean') out[k] = src[k];
  }
  for (const k of colorKeys) {
    if (typeof src[k] === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(src[k] as string)) {
      out[k] = src[k];
    }
  }
  if (src.espBoxStyle === 'full' || src.espBoxStyle === 'corners') {
    out.espBoxStyle = src.espBoxStyle;
  }
  if (typeof src.espMaxRange === 'number' && Number.isFinite(src.espMaxRange)) {
    out.espMaxRange = Math.max(50, Math.min(450, Math.round(src.espMaxRange)));
  }
  if (typeof src.aimbotFov === 'number' && Number.isFinite(src.aimbotFov)) {
    out.aimbotFov = Math.max(25, Math.min(320, Math.round(src.aimbotFov)));
  }
  if (typeof src.aimbotSmooth === 'number' && Number.isFinite(src.aimbotSmooth)) {
    out.aimbotSmooth = Math.max(0.1, Math.min(1, Number(src.aimbotSmooth.toFixed(2))));
  }
  if (src.aimbotBone === 'head' || src.aimbotBone === 'chest') {
    out.aimbotBone = src.aimbotBone;
  }
  if (typeof src.speedMult === 'number' && Number.isFinite(src.speedMult)) {
    out.speedMult = Math.max(1, Math.min(3, Number(src.speedMult.toFixed(1))));
  }
  if (typeof src.highJumpMult === 'number' && Number.isFinite(src.highJumpMult)) {
    out.highJumpMult = Math.max(1, Math.min(3, Number(src.highJumpMult.toFixed(1))));
  }
  if (typeof src.fireRateMult === 'number' && Number.isFinite(src.fireRateMult)) {
    out.fireRateMult = Math.max(1, Math.min(4, Number(src.fireRateMult.toFixed(1))));
  }
  if (typeof src.damageMult === 'number' && Number.isFinite(src.damageMult)) {
    out.damageMult = Math.max(1, Math.min(5, Number(src.damageMult.toFixed(1))));
  }
  return out;
}

export function registerDevPanelRoutes(
  app: Express,
  helpers: {
    hasValidAdminSession: (req: Request) => boolean;
    getClientIp: (req: Request) => string;
  },
): void {
  loadOrInitAuthRecord();

  app.use('/api/dev-panel', verifyDevCsrf);

  app.get('/api/dev-panel/eligibility', (req: Request, res: Response) => {
    const record = loadOrInitAuthRecord();
    const hasAdmin = helpers.hasValidAdminSession(req);
    const check = checkAccountAuthorized(req.query.email, hasAdmin, record);
    res.json({
      eligible: check.eligible,
      reason: check.reason,
      mustChangePassword: record.mustChangePassword && !process.env.DEV_PANEL_PASSWORD?.trim(),
    });
  });

  app.post('/api/dev-panel/login', (req: Request, res: Response) => {
    const record = loadOrInitAuthRecord();
    const hasAdmin = helpers.hasValidAdminSession(req);
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const check = checkAccountAuthorized(email, hasAdmin, record);
    if (!check.eligible) {
      res.status(403).json({ error: 'ACCOUNT_NOT_AUTHORIZED' });
      return;
    }

    const ip = helpers.getClientIp(req);
    const limit = devRateLimits.get(ip);
    if (limit && limit.lockedUntil > Date.now()) {
      res.status(429).json({
        error: 'TOO_MANY_ATTEMPTS',
        retryAfterSec: Math.ceil((limit.lockedUntil - Date.now()) / 1000),
      });
      return;
    }

    const password = String(req.body?.password ?? '');
    const envOverride = process.env.DEV_PANEL_PASSWORD?.trim();
    const passwordMatches = envOverride
      ? password.length > 0 &&
        Buffer.byteLength(password) === Buffer.byteLength(envOverride) &&
        crypto.timingSafeEqual(Buffer.from(password), Buffer.from(envOverride))
      : password.length > 0 && verifyPasswordScrypt(password, record.salt, record.passwordHash);

    const db = getAdminDb();
    const ipMasked = maskIp(ip, db.globalSettings.security.privacyMaskIps);

    if (!passwordMatches) {
      const failures = (limit?.failures ?? 0) + 1;
      const lockedUntil = failures >= 6 ? Date.now() + 5 * 60 * 1000 : 0;
      devRateLimits.set(ip, { failures, lockedUntil });
      appendAuditLog(db, {
        actorUsername: email || 'DEV_PANEL_USER',
        actorRole: 'ADMIN',
        action: 'DEV_PANEL_LOGIN_FAILED',
        targetAccount: 'RED_DEV_PANEL',
        beforeValue: '-',
        afterValue: `failures=${failures}`,
        reason: 'Invalid red dev panel passcode',
        result: 'FAILED',
        ipMasked,
      });
      saveAdminDb(db);
      res.status(401).json({ error: 'INVALID_PASSWORD', remainingAttempts: Math.max(0, 6 - failures) });
      return;
    }

    devRateLimits.delete(ip);
    const sid = crypto.randomBytes(24).toString('hex');
    const authorizedBy = email || (hasAdmin ? 'AdminStaff' : 'CreatorPreview');
    const newSession: DevSession = {
      id: sid,
      authorizedBy,
      createdAt: Date.now(),
      expiresAt: Date.now() + SESSION_TTL_MS,
    };
    record.sessions = [...(record.sessions ?? []).slice(-9), newSession];
    record.updatedAt = new Date().toISOString();
    saveAuthRecord(record);

    const signed = signDevToken(sid, record);
    setDevSessionCookie(res, signed);

    appendAuditLog(db, {
      actorUsername: authorizedBy,
      actorRole: 'ADMIN',
      action: 'DEV_PANEL_LOGIN_SUCCESS',
      targetAccount: 'RED_DEV_PANEL',
      beforeValue: '-',
      afterValue: check.reason,
      reason: 'Authenticated to YOSBROS Secret Red Panel',
      result: 'SUCCESS',
      ipMasked,
    });
    saveAdminDb(db);

    res.json({
      token: signed,
      authorizedBy,
      mustChangePassword: record.mustChangePassword && !envOverride,
      allowedEmails: record.allowedEmails,
      savedConfig: record.savedConfig ?? null,
    });
  });

  app.get('/api/dev-panel/session', (req: Request, res: Response) => {
    const record = loadOrInitAuthRecord();
    const session = resolveSession(req, record);
    if (!session) {
      res.status(401).json({ error: 'UNAUTHENTICATED' });
      return;
    }
    res.json({
      authenticated: true,
      authorizedBy: session.authorizedBy,
      mustChangePassword: record.mustChangePassword && !process.env.DEV_PANEL_PASSWORD?.trim(),
      allowedEmails: record.allowedEmails,
      savedConfig: record.savedConfig ?? null,
    });
  });

  app.put('/api/dev-panel/config', (req: Request, res: Response) => {
    const record = loadOrInitAuthRecord();
    const session = resolveSession(req, record);
    if (!session) {
      res.status(401).json({ error: 'UNAUTHENTICATED' });
      return;
    }
    record.savedConfig = sanitizeSavedConfig(req.body?.config);
    record.updatedAt = new Date().toISOString();
    saveAuthRecord(record);
    res.json({ ok: true, savedConfig: record.savedConfig });
  });

  app.post('/api/dev-panel/change-password', (req: Request, res: Response) => {
    const record = loadOrInitAuthRecord();
    const session = resolveSession(req, record);
    if (!session) {
      res.status(401).json({ error: 'UNAUTHENTICATED' });
      return;
    }
    if (process.env.DEV_PANEL_PASSWORD?.trim()) {
      res.status(400).json({ error: 'MANAGED_BY_ENV_SECRET' });
      return;
    }

    const currentPassword = String(req.body?.currentPassword ?? '');
    const newPassword = String(req.body?.newPassword ?? '').trim();

    if (!verifyPasswordScrypt(currentPassword, record.salt, record.passwordHash)) {
      res.status(400).json({ error: 'CURRENT_PASSWORD_INCORRECT' });
      return;
    }
    if (newPassword.length < 6 || newPassword === '555' || newPassword === currentPassword) {
      res.status(400).json({ error: 'PASSWORD_TOO_WEAK_OR_DEFAULT' });
      return;
    }

    const nextSalt = crypto.randomBytes(16).toString('hex');
    record.salt = nextSalt;
    record.passwordHash = hashPasswordScrypt(newPassword, nextSalt);
    record.mustChangePassword = false;
    record.updatedAt = new Date().toISOString();
    saveAuthRecord(record);

    const db = getAdminDb();
    appendAuditLog(db, {
      actorUsername: session.authorizedBy,
      actorRole: 'ADMIN',
      action: 'DEV_PANEL_PASSWORD_CHANGED',
      targetAccount: 'RED_DEV_PANEL',
      beforeValue: 'default_hash',
      afterValue: 'scrypt_updated',
      reason: 'Updated Secret Red Panel default password',
      result: 'SUCCESS',
      ipMasked: maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);

    res.json({ ok: true, mustChangePassword: false });
  });

  app.post('/api/dev-panel/allowed-emails', (req: Request, res: Response) => {
    const record = loadOrInitAuthRecord();
    const session = resolveSession(req, record);
    if (!session) {
      res.status(401).json({ error: 'UNAUTHENTICATED' });
      return;
    }
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const action = String(req.body?.action ?? 'add');
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'INVALID_EMAIL' });
      return;
    }
    if (action === 'remove') {
      if (email === DEFAULT_OWNER_EMAIL) {
        res.status(400).json({ error: 'CANNOT_REMOVE_OWNER' });
        return;
      }
      record.allowedEmails = record.allowedEmails.filter((e) => e !== email);
    } else if (!record.allowedEmails.includes(email)) {
      record.allowedEmails.push(email);
    }
    record.updatedAt = new Date().toISOString();
    saveAuthRecord(record);
    res.json({ ok: true, allowedEmails: record.allowedEmails });
  });

  app.post('/api/dev-panel/logout', (req: Request, res: Response) => {
    const record = loadOrInitAuthRecord();
    const cookies = parseCookies(req);
    const auth = req.headers.authorization;
    const token = (auth?.startsWith('Bearer ') ? auth.slice(7).trim() : null) || cookies[DEV_COOKIE_NAME];
    const sid = verifyDevToken(token, record);
    if (sid && Array.isArray(record.sessions)) {
      record.sessions = record.sessions.filter((s) => s.id !== sid);
      saveAuthRecord(record);
    }
    clearDevSessionCookie(res);
    res.json({ ok: true });
  });
}
