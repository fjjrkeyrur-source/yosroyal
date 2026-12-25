import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, NextFunction, Request, Response } from 'express';
import { appendAuditLog, getAdminDb, maskIp, saveAdminDb } from './adminDb.ts';
import type { StaffAccount } from './adminTypes.ts';
import {
  deliverExternalPartnerMail,
  getOwnerPartnerTarget,
  incrementPartnerExternalRedemption,
  listActivePartnersBasic,
} from './partnerProgram.ts';
import {
  getEconomySnapshotForPlayer,
  listEconomyPlayersBasic,
  unlockCosmeticAtomic,
} from './primeEconomy.ts';
import { VAULT_50_MAP, VAULT_50_SKINS, type Vault50SkinDef } from '../src/game/vault50Catalog.ts';

// ---------------------------------------------------------------------------
// PERSISTED TABLES (data/yos-vault-50/*.json)
// ---------------------------------------------------------------------------
const VAULT50_DIR = path.resolve(process.cwd(), 'data', 'yos-vault-50');

const FILES = {
  codes: path.resolve(VAULT50_DIR, 'codes.json'),
  redemptions: path.resolve(VAULT50_DIR, 'redemptions.json'),
  owners: path.resolve(VAULT50_DIR, 'owners.json'),
} as const;

export type Vault50CodeStatus = 'active' | 'redeemed' | 'expired' | 'revoked';

export interface Vault50CodeRecord {
  id: string;
  code: string; // YVLT-XXXX-XXXX-XXXX
  codeLabel: string; // VAULT 01..VAULT 50
  skinId: string;
  assignedPlayerId: string | null;
  assignedDisplayName: string | null;
  maxUses: number;
  usesUsed: number;
  status: Vault50CodeStatus;
  disabled: boolean;
  batchId: string;
  createdAt: string;
  expiresAt: string;
  createdBy: string;
  mailDeliveredAt: string | null;
  lastRedeemedAt: string | null;
  lastRedeemedBy: string | null;
}

export interface Vault50RedemptionRecord {
  id: string;
  codeId: string;
  code: string;
  skinId: string;
  playerId: string;
  displayName: string;
  redeemedAt: string;
  ipMasked: string;
}

export interface Vault50OwnerRecord {
  playerId: string;
  unlockedSkinIds: string[];
  updatedAt: string;
}

interface Vault50Store {
  codes: Vault50CodeRecord[];
  redemptions: Vault50RedemptionRecord[];
  owners: Vault50OwnerRecord[];
}

function ensureDir(): void {
  if (!fs.existsSync(VAULT50_DIR)) fs.mkdirSync(VAULT50_DIR, { recursive: true });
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

function cleanStr(v: unknown, max = 160): string {
  return typeof v === 'string' ? v.trim().replace(/[<>]/g, '').slice(0, max) : '';
}

function makeCodeString(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(12);
  let raw = '';
  for (let i = 0; i < 12; i++) {
    raw += alphabet[bytes[i] % alphabet.length];
  }
  return `YVLT-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

function generateUniqueCode(store: Vault50Store): string {
  let code = makeCodeString();
  while (store.codes.some((c) => c.code === code)) {
    code = makeCodeString();
  }
  return code;
}

function computeStatus(c: Vault50CodeRecord): Vault50CodeStatus {
  if (c.disabled || c.status === 'revoked') return 'revoked';
  if (c.usesUsed >= c.maxUses || c.status === 'redeemed') return 'redeemed';
  if (new Date(c.expiresAt).getTime() <= Date.now()) return 'expired';
  return 'active';
}

function syncStatuses(store: Vault50Store): boolean {
  let changed = false;
  for (const c of store.codes) {
    const next = computeStatus(c);
    if (next !== c.status) {
      c.status = next;
      changed = true;
    }
  }
  return changed;
}

let cachedStore: Vault50Store | null = null;
let redeemLock = false;

function persist(store: Vault50Store, keys?: Array<keyof typeof FILES>): void {
  const target = keys ?? (Object.keys(FILES) as Array<keyof typeof FILES>);
  for (const k of target) {
    if (k === 'codes') writeJsonAtomic(FILES.codes, store.codes);
    else if (k === 'redemptions') writeJsonAtomic(FILES.redemptions, store.redemptions);
    else if (k === 'owners') writeJsonAtomic(FILES.owners, store.owners);
  }
}

function ensureInitial50Codes(store: Vault50Store): boolean {
  if (store.codes.some((c) => c.batchId === 'initial_vault_50_set')) return false;
  const nowMs = Date.now();
  const expiresAt = new Date(nowMs + 180 * 24 * 60 * 60 * 1000).toISOString();

  // Create in reverse order so unshift leaves VAULT 01 at index 0
  for (let i = VAULT_50_SKINS.length - 1; i >= 0; i--) {
    const skin = VAULT_50_SKINS[i];
    store.codes.unshift({
      id: `v50_${crypto.randomBytes(6).toString('hex')}`,
      code: generateUniqueCode(store),
      codeLabel: skin.codeLabel,
      skinId: skin.id,
      assignedPlayerId: null,
      assignedDisplayName: null,
      maxUses: 1,
      usesUsed: 0,
      status: 'active',
      disabled: false,
      batchId: 'initial_vault_50_set',
      createdAt: new Date(nowMs + i * 20).toISOString(),
      expiresAt,
      createdBy: 'YOS_VAULT50_INIT',
      mailDeliveredAt: null,
      lastRedeemedAt: null,
      lastRedeemedBy: null,
    });
  }
  return true;
}

function loadStore(): Vault50Store {
  if (cachedStore) return cachedStore;
  ensureDir();
  const store: Vault50Store = {
    codes: readJson<Vault50CodeRecord[]>(FILES.codes, []),
    redemptions: readJson<Vault50RedemptionRecord[]>(FILES.redemptions, []),
    owners: readJson<Vault50OwnerRecord[]>(FILES.owners, []),
  };
  let dirty = syncStatuses(store);
  if (ensureInitial50Codes(store)) dirty = true;
  if (dirty || !fs.existsSync(FILES.codes)) {
    persist(store);
  }
  cachedStore = store;
  return store;
}

function recordOwnerUnlock(store: Vault50Store, playerId: string, skinId: string): void {
  const now = new Date().toISOString();
  let rec = store.owners.find((o) => o.playerId === playerId);
  if (!rec) {
    rec = { playerId, unlockedSkinIds: [], updatedAt: now };
    store.owners.push(rec);
  }
  if (!rec.unlockedSkinIds.includes(skinId)) rec.unlockedSkinIds.push(skinId);
  rec.updatedAt = now;
}

function deliverSingleToPartnerMail(
  rec: Vault50CodeRecord,
  skin: Vault50SkinDef,
  actor: string,
  suppressNotification: boolean,
): boolean {
  const targetPlayer = rec.assignedPlayerId ?? getOwnerPartnerTarget().playerId;
  const msg = deliverExternalPartnerMail({
    playerId: targetPlayer,
    messageType: 'SECRET COSMETIC CODE',
    subject: {
      ar: `${rec.codeLabel} — ${skin.name.ar} (غير منزّل)`,
      en: `${rec.codeLabel} — ${skin.name.en} (Unreleased)`,
    },
    body: {
      ar: `${skin.description.ar}`,
      en: `${skin.description.en}`,
    },
    code: rec.code,
    codeId: rec.id,
    cosmeticId: skin.id,
    rarity: 'legendary',
    accent: skin.accent,
    expiresAt: rec.expiresAt,
    actor,
    suppressNotification,
  });
  if (msg) {
    rec.mailDeliveredAt = rec.mailDeliveredAt ?? msg.sentAt;
    return true;
  }
  return false;
}

export function registerVault50Routes(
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

  // ---------------- PUBLIC CATALOG (NO CODES LEAKED!) ----------------
  app.get('/api/vault-50/catalog', (req: Request, res: Response) => {
    const store = loadStore();
    const playerId = cleanStr(req.query.playerId, 80);
    const ownerRec = playerId ? store.owners.find((o) => o.playerId === playerId) : null;
    const econ = playerId ? getEconomySnapshotForPlayer(playerId) : null;
    const ownedSet = new Set<string>([
      ...(ownerRec?.unlockedSkinIds ?? []),
      ...(econ?.unlockedCosmetics ?? []),
    ]);

    res.json({
      totalSkins: VAULT_50_SKINS.length,
      unreleased: true,
      codeOnly: true,
      skins: VAULT_50_SKINS.map((s) => ({
        ...s,
        owned: ownedSet.has(s.id),
      })),
    });
  });

  // ---------------- ATOMIC CODE REDEMPTION ----------------
  app.post('/api/vault-50/redeem', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, 80);
    const displayName = cleanStr(req.body?.displayName, 48) || playerId;
    const rawCode = cleanStr(req.body?.code, 64).toUpperCase();

    if (!playerId || !rawCode) {
      res.status(400).json({
        error: 'INVALID_CODE',
        message: { ar: 'أدخل كود YVLT صالح للاسترداد.', en: 'Enter a valid YVLT redeem code.' },
      });
      return;
    }

    if (redeemLock) {
      res.status(409).json({
        error: 'BUSY',
        message: { ar: 'تتم معالجة كود حالياً، حاول بعد لحظة.', en: 'Redemption in progress.' },
      });
      return;
    }

    redeemLock = true;
    try {
      const store = loadStore();
      syncStatuses(store);

      const rec = store.codes.find((c) => c.code.toUpperCase() === rawCode);
      if (!rec) {
        res.status(404).json({
          error: 'INVALID_CODE',
          message: { ar: 'INVALID CODE: كود الخزنة غير صالح.', en: 'INVALID CODE: Vault code not found.' },
        });
        return;
      }
      if (rec.disabled || rec.status === 'revoked') {
        res.status(410).json({
          error: 'REVOKED',
          message: { ar: 'تم تعطيل هذا الكود من الإدارة.', en: 'This code has been disabled.' },
        });
        return;
      }
      if (rec.assignedPlayerId && rec.assignedPlayerId !== playerId) {
        res.status(403).json({
          error: 'WRONG_OWNER',
          message: {
            ar: 'هذا الكود مخصص لحساب لاعب آخر فقط.',
            en: 'This code is bound to another account.',
          },
        });
        return;
      }
      if (new Date(rec.expiresAt).getTime() <= Date.now()) {
        rec.status = 'expired';
        persist(store, ['codes']);
        res.status(410).json({
          error: 'EXPIRED',
          message: { ar: 'انتهت صلاحية الكود.', en: 'This code has expired.' },
        });
        return;
      }
      if (rec.usesUsed >= rec.maxUses || rec.status === 'redeemed') {
        res.status(409).json({
          error: 'ALREADY_USED',
          message: { ar: 'ALREADY USED: تم استخدام الكود مسبقاً.', en: 'ALREADY USED: Already redeemed.' },
        });
        return;
      }

      const skin = VAULT_50_MAP[rec.skinId];
      if (!skin) {
        res.status(404).json({
          error: 'SKIN_NOT_FOUND',
          message: { ar: 'السكن المرتبط غير موجود.', en: 'Linked skin missing.' },
        });
        return;
      }

      const { alreadyOwned } = unlockCosmeticAtomic({
        playerId,
        cosmeticId: skin.id,
        sourceId: `vault50_${rec.id}`,
        idempotencyKey: `v50_${rec.id}_${playerId}_${rec.usesUsed}`,
      });

      if (alreadyOwned) {
        recordOwnerUnlock(store, playerId, skin.id);
        persist(store, ['owners']);
        res.status(409).json({
          error: 'ALREADY_OWNED',
          skin,
          message: { ar: 'ALREADY OWNED: تملك هذا السكن بالفعل.', en: 'ALREADY OWNED: You already own this skin.' },
        });
        return;
      }

      const now = new Date().toISOString();
      const db = getAdminDb();
      const ipMasked = maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps);

      rec.usesUsed += 1;
      rec.lastRedeemedAt = now;
      rec.lastRedeemedBy = playerId;
      if (rec.usesUsed >= rec.maxUses) rec.status = 'redeemed';

      recordOwnerUnlock(store, playerId, skin.id);
      store.redemptions.unshift({
        id: `v50r_${crypto.randomBytes(6).toString('hex')}`,
        codeId: rec.id,
        code: rec.code,
        skinId: skin.id,
        playerId,
        displayName,
        redeemedAt: now,
        ipMasked,
      });
      if (store.redemptions.length > 5000) store.redemptions.length = 5000;

      persist(store, ['codes', 'redemptions', 'owners']);
      incrementPartnerExternalRedemption(playerId, skin.id, rec.id);

      appendAuditLog(db, {
        actorUsername: displayName,
        actorRole: 'SYSTEM',
        action: 'VAULT50_CODE_REDEEMED',
        targetAccount: `${playerId} -> ${skin.id}`,
        beforeValue: 'locked',
        afterValue: `unlocked (${rec.id})`,
        reason: `Redeemed unreleased ${rec.codeLabel}`,
        result: 'SUCCESS',
        ipMasked,
      });
      saveAdminDb(db);

      res.json({
        ok: true,
        skin,
        unlockedCosmeticId: skin.id,
        message: {
          ar: `تم فتح السكن الحصري: ${skin.name.ar}`,
          en: `Unlocked exclusive skin: ${skin.name.en}`,
        },
        economySnapshot: getEconomySnapshotForPlayer(playerId),
      });
    } finally {
      redeemLock = false;
    }
  });

  // ---------------------------------------------------------------------------
  // GOD ADMIN — VAULT 50 UNRELEASED SKINS MANAGER (/api/admin/vault-50/*)
  // ---------------------------------------------------------------------------
  app.get('/api/admin/vault-50/overview', helpers.requireAdmin('dashboard.read'), (_req: Request, res: Response) => {
    const store = loadStore();
    if (syncStatuses(store)) persist(store, ['codes']);

    res.json({
      stats: {
        totalSkins: VAULT_50_SKINS.length,
        totalCodes: store.codes.length,
        activeCodes: store.codes.filter((c) => computeStatus(c) === 'active').length,
        redeemedCodes: store.codes.filter((c) => computeStatus(c) === 'redeemed').length,
        expiredCodes: store.codes.filter((c) => computeStatus(c) === 'expired').length,
        revokedCodes: store.codes.filter((c) => computeStatus(c) === 'revoked').length,
        totalRedemptions: store.redemptions.length,
      },
      skins: VAULT_50_SKINS,
      codes: store.codes.slice(0, 600),
      redemptions: store.redemptions.slice(0, 150),
      knownPlayers: listEconomyPlayersBasic(),
      activePartners: listActivePartnersBasic(),
      ownerTarget: getOwnerPartnerTarget(),
    });
  });

  app.post('/api/admin/vault-50/generate-set', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
    const staff = helpers.getAdminStaff(req);
    const store = loadStore();
    const assignedPlayerId = cleanStr(req.body?.assignedPlayerId, 80) || null;
    const expiryDays = Math.max(1, Math.min(365, Math.trunc(Number(req.body?.expiryDays ?? 180))));
    const maxUses = Math.max(1, Math.min(1000, Math.trunc(Number(req.body?.maxUses ?? 1))));
    const sendToPartnerMail = Boolean(req.body?.sendToPartnerMail);

    const ownerTarget = getOwnerPartnerTarget();
    const known = assignedPlayerId
      ? listEconomyPlayersBasic().find((p) => p.playerId === assignedPlayerId) ??
        (assignedPlayerId === ownerTarget.playerId ? { displayName: ownerTarget.displayName } : null)
      : null;

    const batchId = `v50set_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    const nowMs = Date.now();
    const expiresAt = new Date(nowMs + expiryDays * 24 * 60 * 60 * 1000).toISOString();
    const created: Vault50CodeRecord[] = [];
    let mailedCount = 0;

    for (let i = VAULT_50_SKINS.length - 1; i >= 0; i--) {
      const skin = VAULT_50_SKINS[i];
      const rec: Vault50CodeRecord = {
        id: `v50_${crypto.randomBytes(6).toString('hex')}`,
        code: generateUniqueCode(store),
        codeLabel: skin.codeLabel,
        skinId: skin.id,
        assignedPlayerId,
        assignedDisplayName: known?.displayName ?? (assignedPlayerId ? assignedPlayerId : null),
        maxUses,
        usesUsed: 0,
        status: 'active',
        disabled: false,
        batchId,
        createdAt: new Date(nowMs + i * 5).toISOString(),
        expiresAt,
        createdBy: staff?.username || 'ADMIN',
        mailDeliveredAt: null,
        lastRedeemedAt: null,
        lastRedeemedBy: null,
      };
      store.codes.unshift(rec);
      created.push(rec);
      if (sendToPartnerMail) {
        if (deliverSingleToPartnerMail(rec, skin, staff?.username || 'VAULT 50', i > 0)) {
          mailedCount += 1;
        }
      }
    }

    persist(store, ['codes']);
    const db = getAdminDb();
    appendAuditLog(db, {
      actorUsername: staff?.username || 'ADMIN',
      actorRole: staff?.role || 'ADMIN',
      action: 'VAULT50_BATCH_50_GENERATED',
      targetAccount: assignedPlayerId ?? 'PUBLIC',
      beforeValue: '-',
      afterValue: `batch=${batchId}, count=${created.length}, mailed=${mailedCount}`,
      reason: 'Generated 50 unique unreleased skin codes',
      result: 'SUCCESS',
      ipMasked: maskIp(helpers.getClientIp(req), db.globalSettings.security.privacyMaskIps),
    });
    saveAdminDb(db);

    res.status(201).json({ ok: true, batchId, count: created.length, mailedCount });
  });

  app.post('/api/admin/vault-50/generate', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
    const staff = helpers.getAdminStaff(req);
    const store = loadStore();
    const skinId = cleanStr(req.body?.skinId, 60);
    const skin = VAULT_50_MAP[skinId];
    if (!skin) {
      res.status(404).json({ error: 'SKIN_NOT_FOUND' });
      return;
    }

    const quantity = Math.max(1, Math.min(20, Math.trunc(Number(req.body?.quantity ?? 1))));
    const expiryDays = Math.max(1, Math.min(365, Math.trunc(Number(req.body?.expiryDays ?? 90))));
    const maxUses = Math.max(1, Math.min(1000, Math.trunc(Number(req.body?.maxUses ?? 1))));
    const assignedPlayerId = cleanStr(req.body?.assignedPlayerId, 80) || null;
    const sendToPartnerMail = Boolean(req.body?.sendToPartnerMail);

    const ownerTarget = getOwnerPartnerTarget();
    const known = assignedPlayerId
      ? listEconomyPlayersBasic().find((p) => p.playerId === assignedPlayerId) ??
        (assignedPlayerId === ownerTarget.playerId ? { displayName: ownerTarget.displayName } : null)
      : null;

    const batchId = `v50c_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    const expiresAt = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000).toISOString();
    const created: Vault50CodeRecord[] = [];
    let mailedCount = 0;

    for (let i = 0; i < quantity; i++) {
      const rec: Vault50CodeRecord = {
        id: `v50_${crypto.randomBytes(6).toString('hex')}`,
        code: generateUniqueCode(store),
        codeLabel: skin.codeLabel,
        skinId: skin.id,
        assignedPlayerId,
        assignedDisplayName: known?.displayName ?? (assignedPlayerId ? assignedPlayerId : null),
        maxUses,
        usesUsed: 0,
        status: 'active',
        disabled: false,
        batchId,
        createdAt: new Date().toISOString(),
        expiresAt,
        createdBy: staff?.username || 'ADMIN',
        mailDeliveredAt: null,
        lastRedeemedAt: null,
        lastRedeemedBy: null,
      };
      store.codes.unshift(rec);
      created.push(rec);
      if (sendToPartnerMail && deliverSingleToPartnerMail(rec, skin, staff?.username || 'VAULT 50', false)) {
        mailedCount += 1;
      }
    }

    persist(store, ['codes']);
    res.status(201).json({ ok: true, created, mailedCount });
  });

  app.post('/api/admin/vault-50/:id/toggle', helpers.requireAdmin('players.moderate'), (req: Request, res: Response) => {
    const store = loadStore();
    const rec = store.codes.find((c) => c.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'CODE_NOT_FOUND' });
      return;
    }
    rec.disabled = typeof req.body?.disabled === 'boolean' ? req.body.disabled : !rec.disabled;
    rec.status = computeStatus(rec);
    persist(store, ['codes']);
    res.json({ ok: true, code: rec });
  });

  app.get('/api/admin/vault-50/export', helpers.requireAdmin('reports.export'), (req: Request, res: Response) => {
    const store = loadStore();
    const format = req.query.format === 'csv' ? 'csv' : 'json';
    if (format === 'csv') {
      const header = 'codeLabel,skinId,skinNameEn,code,status,usesUsed,maxUses,assignedPlayerId,expiresAt';
      const lines = store.codes.map((c) => {
        const skin = VAULT_50_MAP[c.skinId];
        return [
          c.codeLabel,
          c.skinId,
          `"${(skin?.name.en ?? c.skinId).replace(/"/g, '""')}"`,
          c.code,
          computeStatus(c),
          c.usesUsed,
          c.maxUses,
          c.assignedPlayerId ?? 'PUBLIC',
          c.expiresAt,
        ].join(',');
      });
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="yos-vault-50-unreleased-codes.csv"');
      res.send([header, ...lines].join('\n'));
      return;
    }
    res.json({
      exportedAt: new Date().toISOString(),
      skins: VAULT_50_SKINS,
      codes: store.codes,
      redemptions: store.redemptions,
    });
  });
}
