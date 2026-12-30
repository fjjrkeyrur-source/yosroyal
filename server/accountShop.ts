import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import type { Express, Request, Response } from 'express';
import {
  debitYosWalletAtomic,
  getEconomySnapshotForPlayer,
  getYosWalletBalance,
} from './primeEconomy.ts';

interface ServerAccountTier {
  priceGems: number;
  trialGems: number;
  labelAr: string;
  labelEn: string;
  skinIds: string[];
}

const SERVER_ACCOUNT_TIERS: Record<string, ServerAccountTier> = {
  poor: {
    priceGems: 150,
    trialGems: 20,
    labelAr: 'حساب فقير',
    labelEn: 'Poor Account',
    skinIds: ['skin_aqua_drift', 'skin_storm_explorer'],
  },
  medium: {
    priceGems: 750,
    trialGems: 1200,
    labelAr: 'حساب متوسط',
    labelEn: 'Medium Account',
    skinIds: ['skin_phantom_echo', 'skin_solar_valkyrie', 'skin_frost_guardian'],
  },
  super: {
    priceGems: 2500,
    trialGems: 15000,
    labelAr: 'حساب خارق',
    labelEn: 'Super Account',
    skinIds: ['skin_nox_core', 'skin_titan_forge', 'skin_nova_commander', 'skin_criminal_red'],
  },
  legendary: {
    priceGems: 8000,
    trialGems: 250000,
    labelAr: 'حساب أسطوري',
    labelEn: 'Legendary Account',
    skinIds: [
      'skin_white444',
      'skin_m10_imperial',
      'skin_chronovex',
      'skin_sahrawi_legend',
      'skin_crimson_fang',
    ],
  },
  og: {
    priceGems: 150000,
    trialGems: 5000000,
    labelAr: 'حساب أوجي',
    labelEn: 'OG Account',
    skinIds: [
      'skin_hiphop_legend',
      'skin_sahrawi_legend',
      'skin_white444',
      'skin_m10_imperial',
      'skin_chronovex',
      'skin_void_eclipse',
      'skin_crimson_fang',
      'skin_galaxy_emperor',
    ],
  },
};

export interface ClaimedAccountState {
  displayName: string;
  level: number;
  rankPoints: number;
  yosCoins: number;
  trialGems: number;
  hasPremiumPass: boolean;
  hasSeason3PremiumPass: boolean;
  ownedCosmetics: string[];
  equipped: Record<string, unknown>;
  partyMembers: Array<Record<string, unknown>>;
}

interface ClaimedAccountRecord {
  accountEmail: string;
  tierId: string;
  ownerPlayerId: string;
  passwordHash: string;
  syncTokenHash: string;
  createdAt: string;
  updatedAt: string;
  account: ClaimedAccountState;
}

const DATA_DIR = path.join(process.cwd(), 'data', 'yos-account-shop');
const CLAIMS_FILE = path.join(DATA_DIR, 'claimed_accounts.json');
const PURCHASES_FILE = path.join(DATA_DIR, 'purchases.json');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  ensureDataDir();
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

function loadClaims(): Record<string, ClaimedAccountRecord> {
  try {
    if (!fs.existsSync(CLAIMS_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(CLAIMS_FILE, 'utf8'));
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, ClaimedAccountRecord>) : {};
  } catch {
    return {};
  }
}

function saveClaims(claims: Record<string, ClaimedAccountRecord>): void {
  writeJsonAtomic(CLAIMS_FILE, claims);
}

function loadPurchases(): Record<string, string[]> {
  try {
    if (!fs.existsSync(PURCHASES_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(PURCHASES_FILE, 'utf8'));
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string[]>) : {};
  } catch {
    return {};
  }
}

function recordPurchase(playerId: string, tierId: string): void {
  const all = loadPurchases();
  const cur = Array.isArray(all[playerId]) ? all[playerId] : [];
  if (!cur.includes(tierId)) {
    all[playerId] = [...cur, tierId];
    writeJsonAtomic(PURCHASES_FILE, all);
  }
}

function cleanStr(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLen);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function clampNum(raw: unknown, min: number, max: number, fallback: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(n)));
}

function sanitizeAccountState(raw: unknown, tier: ServerAccountTier): ClaimedAccountState {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const ownedRaw = Array.isArray(obj.ownedCosmetics) ? obj.ownedCosmetics : tier.skinIds;
  const ownedCosmetics = Array.from(
    new Set(
      ownedRaw
        .filter((x): x is string => typeof x === 'string' && /^[a-z0-9_]{2,64}$/i.test(x))
        .slice(0, 450),
    ),
  );
  const equippedRaw = obj.equipped && typeof obj.equipped === 'object' ? (obj.equipped as Record<string, unknown>) : {};
  const partyRaw = Array.isArray(obj.partyMembers) ? obj.partyMembers.slice(0, 5) : [];

  return {
    displayName: cleanStr(obj.displayName, 32) || tier.labelEn,
    level: clampNum(obj.level, 1, 100, 1),
    rankPoints: clampNum(obj.rankPoints, 0, 50000, 0),
    yosCoins: clampNum(obj.yosCoins, 0, 10_000_000, 0),
    trialGems: clampNum(obj.trialGems, 0, tier.trialGems, tier.trialGems),
    hasPremiumPass: Boolean(obj.hasPremiumPass),
    hasSeason3PremiumPass: Boolean(obj.hasSeason3PremiumPass),
    ownedCosmetics,
    equipped: equippedRaw,
    partyMembers: partyRaw.filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object')),
  };
}

export function adjustClaimedAccountGems(
  accountEmailRaw: string,
  syncTokenRaw: string,
  delta: number,
): number | null {
  const accountEmail = cleanStr(accountEmailRaw, 120).toLowerCase();
  const syncToken = cleanStr(syncTokenRaw, 96);
  const safeDelta = Math.trunc(Number(delta) || 0);
  if (!accountEmail || !syncToken) return null;

  const claims = loadClaims();
  const record = claims[accountEmail];
  if (!record || record.syncTokenHash !== hashToken(syncToken)) return null;

  const current = Math.max(0, Math.floor(Number(record.account.trialGems) || 0));
  const next = current + safeDelta;
  if (next < 0) return null;

  record.account.trialGems = Math.min(50_000_000, next);
  record.updatedAt = new Date().toISOString();
  claims[accountEmail] = record;
  saveClaims(claims);
  return record.account.trialGems;
}

function generateUniqueAccountEmail(tierId: string, claims: Record<string, ClaimedAccountRecord>): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  for (let attempt = 0; attempt < 40; attempt++) {
    let suffix = '';
    const bytes = crypto.randomBytes(5);
    for (let i = 0; i < 5; i++) {
      suffix += alphabet[bytes[i] % alphabet.length];
    }
    const candidate = `${tierId}_${suffix}@yosbros.gg`;
    if (!claims[candidate]) return candidate;
  }
  return `${tierId}_${Date.now().toString(36)}@yosbros.gg`;
}

function generatePassword(): string {
  const digits = crypto.randomInt(1000, 9999);
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const b = crypto.randomBytes(3);
  const tail = `${chars[b[0] % chars.length]}${chars[b[1] % chars.length]}${chars[b[2] % chars.length]}`;
  return `YOS-${digits}-${tail}`;
}

export function registerAccountShopRoutes(app: Express): void {
  app.post('/api/account-shop/buy', (req: Request, res: Response) => {
    try {
      const playerId = cleanStr(req.body?.playerId, 80);
      const displayName = cleanStr(req.body?.displayName, 40) || 'Player';
      const email = cleanStr(req.body?.email, 120) || undefined;
      const tierId = cleanStr(req.body?.tierId, 24);
      const idempotencyKey =
        cleanStr(req.body?.idempotencyKey, 96) ||
        `acc_shop_${playerId}_${tierId}_${crypto.randomBytes(4).toString('hex')}`;

      if (!playerId) {
        res.status(400).json({ ok: false, error: 'MISSING_PLAYER_ID' });
        return;
      }

      const tier = SERVER_ACCOUNT_TIERS[tierId];
      if (!tier) {
        res.status(400).json({ ok: false, error: 'INVALID_ACCOUNT_TIER' });
        return;
      }

      const wallet = getYosWalletBalance(playerId, displayName, email);
      if (!wallet.infinite && wallet.balance < tier.priceGems) {
        res.status(400).json({
          ok: false,
          error: 'INSUFFICIENT_GEMS',
          balance: wallet.balance,
          required: tier.priceGems,
        });
        return;
      }

      if (!wallet.infinite) {
        debitYosWalletAtomic({
          playerId,
          displayName,
          email,
          amount: tier.priceGems,
          kind: 'purchase',
          description: {
            ar: `شراء ${tier.labelAr} (${tier.priceGems.toLocaleString()} جوهرة)`,
            en: `Purchased ${tier.labelEn} (${tier.priceGems.toLocaleString()} gems)`,
          },
          idempotencyKey,
          actor: playerId,
          meta: { tierId, source: 'account_shop' },
        });
      }

      recordPurchase(playerId, tierId);

      const economySnapshot = getEconomySnapshotForPlayer(playerId, displayName, email);
      res.json({
        ok: true,
        tierId,
        priceGems: tier.priceGems,
        trialSkinIds: tier.skinIds,
        economySnapshot,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PURCHASE_FAILED';
      res.status(400).json({ ok: false, error: msg });
    }
  });

  app.get('/api/account-shop/my-claims', (req: Request, res: Response) => {
    const playerId = cleanStr(req.query?.playerId, 80);
    if (!playerId) {
      res.json({ ok: true, claims: [] });
      return;
    }
    const claims = loadClaims();
    const list = Object.values(claims)
      .filter((c) => c.ownerPlayerId === playerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((c) => ({
        accountEmail: c.accountEmail,
        tierId: c.tierId,
        displayName: c.account.displayName,
        level: c.account.level,
        trialGems: c.account.trialGems,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      }));
    res.json({ ok: true, claims: list });
  });

  app.post('/api/account-shop/claim', (req: Request, res: Response) => {
    try {
      const playerId = cleanStr(req.body?.playerId, 80);
      const tierId = cleanStr(req.body?.tierId, 24);
      const resetPassword = Boolean(req.body?.resetPassword);
      if (!playerId) {
        res.status(400).json({ ok: false, error: 'MISSING_PLAYER_ID' });
        return;
      }
      const tier = SERVER_ACCOUNT_TIERS[tierId];
      if (!tier) {
        res.status(400).json({ ok: false, error: 'INVALID_ACCOUNT_TIER' });
        return;
      }

      const claims = loadClaims();
      const existing = Object.values(claims).find(
        (c) => c.ownerPlayerId === playerId && c.tierId === tierId,
      );
      const nowIso = new Date().toISOString();

      if (existing && !resetPassword) {
        res.json({
          ok: true,
          alreadyClaimed: true,
          accountEmail: existing.accountEmail,
          tierId: existing.tierId,
          createdAt: existing.createdAt,
          account: existing.account,
        });
        return;
      }

      const password = generatePassword();
      const passwordHash = bcrypt.hashSync(password, 10);
      const syncToken = crypto.randomBytes(24).toString('hex');
      const syncTokenHash = hashToken(syncToken);

      if (existing && resetPassword) {
        existing.passwordHash = passwordHash;
        existing.syncTokenHash = syncTokenHash;
        existing.updatedAt = nowIso;
        claims[existing.accountEmail] = existing;
        saveClaims(claims);
        res.json({
          ok: true,
          reset: true,
          accountEmail: existing.accountEmail,
          password,
          tierId: existing.tierId,
          createdAt: existing.createdAt,
          account: existing.account,
          syncToken,
        });
        return;
      }

      const accountEmail = generateUniqueAccountEmail(tierId, claims);
      const sanitizedState = sanitizeAccountState(req.body?.snapshot, tier);
      const record: ClaimedAccountRecord = {
        accountEmail,
        tierId,
        ownerPlayerId: playerId,
        passwordHash,
        syncTokenHash,
        createdAt: nowIso,
        updatedAt: nowIso,
        account: sanitizedState,
      };
      claims[accountEmail] = record;
      saveClaims(claims);
      recordPurchase(playerId, tierId);

      res.json({
        ok: true,
        accountEmail,
        password,
        tierId,
        createdAt: nowIso,
        account: sanitizedState,
        syncToken,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'CLAIM_FAILED';
      res.status(400).json({ ok: false, error: msg });
    }
  });

  app.post('/api/account-shop/login', (req: Request, res: Response) => {
    try {
      const accountEmail = cleanStr(req.body?.accountEmail, 120).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
      if (!accountEmail || !password) {
        res.status(400).json({ ok: false, error: 'MISSING_CREDENTIALS' });
        return;
      }

      const claims = loadClaims();
      const record = claims[accountEmail];
      if (!record || !bcrypt.compareSync(password, record.passwordHash)) {
        res.status(401).json({ ok: false, error: 'INVALID_CREDENTIALS' });
        return;
      }

      const syncToken = crypto.randomBytes(24).toString('hex');
      record.syncTokenHash = hashToken(syncToken);
      record.updatedAt = new Date().toISOString();
      claims[accountEmail] = record;
      saveClaims(claims);

      res.json({
        ok: true,
        accountEmail: record.accountEmail,
        tierId: record.tierId,
        createdAt: record.createdAt,
        account: record.account,
        syncToken,
      });
    } catch {
      res.status(400).json({ ok: false, error: 'LOGIN_FAILED' });
    }
  });

  app.post('/api/account-shop/sync', (req: Request, res: Response) => {
    try {
      const accountEmail = cleanStr(req.body?.accountEmail, 120).toLowerCase();
      const syncToken = cleanStr(req.body?.syncToken, 96);
      if (!accountEmail || !syncToken) {
        res.status(401).json({ ok: false, error: 'UNAUTHORIZED' });
        return;
      }

      const claims = loadClaims();
      const record = claims[accountEmail];
      if (!record || record.syncTokenHash !== hashToken(syncToken)) {
        res.status(401).json({ ok: false, error: 'UNAUTHORIZED' });
        return;
      }

      const tier = SERVER_ACCOUNT_TIERS[record.tierId] ?? SERVER_ACCOUNT_TIERS.poor;
      const serverGems = Math.max(0, Math.floor(Number(record.account.trialGems) || 0));
      const sanitized = sanitizeAccountState(req.body?.account, tier);
      // Preserve server-authoritative gems earned via rich squad top-ups / gifts; never let client inflate them
      sanitized.trialGems = serverGems;
      record.account = sanitized;
      record.updatedAt = new Date().toISOString();
      claims[accountEmail] = record;
      saveClaims(claims);

      res.json({ ok: true, updatedAt: record.updatedAt, trialGems: serverGems });
    } catch {
      res.status(400).json({ ok: false, error: 'SYNC_FAILED' });
    }
  });
}
