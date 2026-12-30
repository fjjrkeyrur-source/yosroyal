import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, Request, Response } from 'express';
import {
  debitYosWalletAtomic,
  getEconomySnapshotForPlayer,
  getYosWalletBalance,
  unlockCosmeticAtomic,
} from './primeEconomy.ts';
import { adjustClaimedAccountGems } from './accountShop.ts';

export const COSMIC_BUNNY_SKIN_ID = 'skin_cosmic_bunny_zero';
export const OWNER_PLAYER_ID = '2gq1X1FB7DNFu4OrGPnOLN9xzS02';
export const OWNER_EMAIL = 'fjjrkeyrur@gmail.com';
export const OWNER_DISPLAY_NAME = 'YOSSEF';
export const SPIN_COST_SINGLE = 450;
export const SPIN_COST_TEN = 4000;
export const PITY_MAX = 30;
export const TOKENS_REQUIRED = 100;

const DATA_DIR = path.resolve(process.cwd(), 'data', 'yos-cosmic-bunny');
const STATE_FILE = path.join(DATA_DIR, 'state.json');

export interface CosmicBunnyClaim {
  serial: number;
  serialFormatted: string;
  ownerId: string;
  ownerName: string;
  isRichVip: boolean;
  tierLabel: string;
  gemsSpent: number;
  spinsUsed: number;
  claimedAt: string;
}

export interface CosmicBunnyBurnLog {
  id: string;
  actorId: string;
  actorName: string;
  isRichVip: boolean;
  kind: 'spin' | 'claim';
  spinsCount: number;
  gemsSpent: number;
  serial?: number;
  serialFormatted?: string;
  at: string;
}

interface PlayerEventProgress {
  spins: number;
  gemsSpent: number;
  tokens: number;
  pity: number;
  claimedSerial: number | null;
}

interface CosmicBunnyState {
  nextSerial: number;
  totalSpins: number;
  totalGemsBurned: number;
  claims: CosmicBunnyClaim[];
  burnFeed: CosmicBunnyBurnLog[];
  players: Record<string, PlayerEventProgress>;
}

const RICH_VIP_WHALES = [
  { id: 'soc_rich_4', name: 'امبراطور_السكواد', tierLabel: 'بليونير' },
  { id: 'soc_rich_1', name: 'شيخ_الجواهر', tierLabel: 'VIP' },
  { id: 'soc_rich_7', name: 'تاجر_التوبات', tierLabel: 'ستريمر VIP' },
  { id: 'soc_rich_3', name: 'فيصل_البليونير', tierLabel: 'VIP' },
  { id: 'soc_rich_2', name: 'سلطان_الميثيك', tierLabel: 'ملك التوب' },
  { id: 'soc_rich_8', name: 'ملك_الباص', tierLabel: 'ميثيك' },
  { id: 'soc_rich_5', name: 'ريان_الذهبي', tierLabel: 'أسطورة' },
  { id: 'soc_rich_6', name: 'حمزة_الروم', tierLabel: 'VIP' },
  { id: 'soc_rich_9', name: 'أنس_الكينج', tierLabel: 'VIP' },
] as const;

export function formatEditionSerial(serial: number): string {
  return `NO.${String(Math.max(1, Math.floor(serial))).padStart(5, '0')}`;
}

function cleanStr(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function ensureStateDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function createInitialState(): CosmicBunnyState {
  return {
    nextSerial: 1,
    totalSpins: 0,
    totalGemsBurned: 0,
    claims: [],
    burnFeed: [],
    players: {},
  };
}

function ensureOwnerClaim(state: CosmicBunnyState): boolean {
  const existing = state.players[OWNER_PLAYER_ID];
  if (existing?.claimedSerial) return false;

  const prog = getOrCreateProgress(state, OWNER_PLAYER_ID);
  const claimed = assignSerialClaim(state, {
    ownerId: OWNER_PLAYER_ID,
    ownerName: OWNER_DISPLAY_NAME,
    isRichVip: false,
    tierLabel: 'المالك الأسطوري',
    gemsSpent: 0,
    spinsUsed: 0,
  });
  prog.claimedSerial = claimed.serial;
  prog.pity = 0;
  return true;
}

function loadState(): CosmicBunnyState {
  ensureStateDir();
  if (!fs.existsSync(STATE_FILE)) {
    const fresh = createInitialState();
    ensureOwnerClaim(fresh);
    saveState(fresh);
    return fresh;
  }
  try {
    const raw = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as Partial<CosmicBunnyState>;
    const parsed: CosmicBunnyState = {
      nextSerial: Math.max(1, Math.floor(Number(raw.nextSerial) || 1)),
      totalSpins: Math.max(0, Math.floor(Number(raw.totalSpins) || 0)),
      totalGemsBurned: Math.max(0, Math.floor(Number(raw.totalGemsBurned) || 0)),
      claims: Array.isArray(raw.claims) ? raw.claims : [],
      burnFeed: Array.isArray(raw.burnFeed) ? raw.burnFeed.slice(0, 60) : [],
      players: raw.players && typeof raw.players === 'object' ? raw.players : {},
    };
    if (ensureOwnerClaim(parsed)) {
      saveState(parsed);
    }
    return parsed;
  } catch {
    const fresh = createInitialState();
    ensureOwnerClaim(fresh);
    saveState(fresh);
    return fresh;
  }
}

function saveState(state: CosmicBunnyState) {
  ensureStateDir();
  const trimmed: CosmicBunnyState = {
    ...state,
    burnFeed: state.burnFeed.slice(0, 60),
    claims: state.claims.slice(-500),
  };
  fs.writeFileSync(STATE_FILE, JSON.stringify(trimmed, null, 2), 'utf8');
}

function getOrCreateProgress(state: CosmicBunnyState, key: string): PlayerEventProgress {
  if (!state.players[key]) {
    state.players[key] = {
      spins: 0,
      gemsSpent: 0,
      tokens: 0,
      pity: 0,
      claimedSerial: null,
    };
  }
  return state.players[key];
}

function assignSerialClaim(
  state: CosmicBunnyState,
  opts: {
    ownerId: string;
    ownerName: string;
    isRichVip: boolean;
    tierLabel: string;
    gemsSpent: number;
    spinsUsed: number;
  },
): CosmicBunnyClaim {
  const serial = state.nextSerial++;
  const serialFormatted = formatEditionSerial(serial);
  const claim: CosmicBunnyClaim = {
    serial,
    serialFormatted,
    ownerId: opts.ownerId,
    ownerName: opts.ownerName,
    isRichVip: opts.isRichVip,
    tierLabel: opts.tierLabel,
    gemsSpent: opts.gemsSpent,
    spinsUsed: opts.spinsUsed,
    claimedAt: new Date().toISOString(),
  };
  state.claims.push(claim);
  state.burnFeed.unshift({
    id: `cb_claim_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    actorId: opts.ownerId,
    actorName: opts.ownerName,
    isRichVip: opts.isRichVip,
    kind: 'claim',
    spinsCount: opts.spinsUsed,
    gemsSpent: opts.gemsSpent,
    serial,
    serialFormatted,
    at: claim.claimedAt,
  });
  return claim;
}

function runOneRichBurnRound(state: CosmicBunnyState): {
  logs: CosmicBunnyBurnLog[];
  claimed: CosmicBunnyClaim | null;
} {
  // Prefer rich VIPs who haven't claimed yet, otherwise let whales keep flexing alt burns
  const unclaimed = RICH_VIP_WHALES.filter((w) => !state.players[w.id]?.claimedSerial);
  const pool = unclaimed.length > 0 ? unclaimed : RICH_VIP_WHALES;
  const whale = pool[crypto.randomInt(0, pool.length)];
  const prog = getOrCreateProgress(state, whale.id);

  const count = crypto.randomInt(0, 100) < 75 ? 10 : 5;
  const cost = count === 10 ? SPIN_COST_TEN : count * SPIN_COST_SINGLE;

  prog.spins += count;
  prog.gemsSpent += cost;
  prog.pity += count;
  state.totalSpins += count;
  state.totalGemsBurned += cost;

  const spinLog: CosmicBunnyBurnLog = {
    id: `cb_spin_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    actorId: whale.id,
    actorName: whale.name,
    isRichVip: true,
    kind: 'spin',
    spinsCount: count,
    gemsSpent: cost,
    at: new Date().toISOString(),
  };
  state.burnFeed.unshift(spinLog);

  let won = false;
  if (!prog.claimedSerial) {
    // Realistic drop chance scaling with pity, guaranteed at pity 25 for whales burning heavily
    const dropChance = prog.pity >= 25 ? 100 : Math.min(45, 8 + prog.pity * 2);
    if (crypto.randomInt(0, 100) < dropChance) {
      won = true;
    }
  }

  let claimed: CosmicBunnyClaim | null = null;
  if (won) {
    claimed = assignSerialClaim(state, {
      ownerId: whale.id,
      ownerName: whale.name,
      isRichVip: true,
      tierLabel: whale.tierLabel,
      gemsSpent: prog.gemsSpent,
      spinsUsed: prog.spins,
    });
    prog.claimedSerial = claimed.serial;
    prog.pity = 0;
  }

  return { logs: [spinLog], claimed };
}

function buildPublicPayload(state: CosmicBunnyState, scopeKey: string) {
  const progress = state.players[scopeKey] ?? {
    spins: 0,
    gemsSpent: 0,
    tokens: 0,
    pity: 0,
    claimedSerial: null,
  };
  const playerClaim = progress.claimedSerial
    ? state.claims.find((c) => c.serial === progress.claimedSerial) ?? null
    : null;

  return {
    ok: true,
    skinId: COSMIC_BUNNY_SKIN_ID,
    nextSerial: state.nextSerial,
    nextSerialFormatted: formatEditionSerial(state.nextSerial),
    totalClaims: state.claims.length,
    totalSpins: state.totalSpins,
    totalGemsBurned: state.totalGemsBurned,
    spinCostSingle: SPIN_COST_SINGLE,
    spinCostTen: SPIN_COST_TEN,
    pityMax: PITY_MAX,
    tokensRequired: TOKENS_REQUIRED,
    progress,
    playerClaim,
    recentClaims: [...state.claims].reverse().slice(0, 50),
    burnFeed: state.burnFeed.slice(0, 40),
  };
}

let lastAutoRichBurnAt = 0;

function resolveCosmicScopeKey(
  playerId: string,
  email: string | undefined,
  isTrialAccount: boolean,
  accountEmail: string,
): string {
  if (isTrialAccount) return `trial:${accountEmail || playerId}`;
  if (playerId === OWNER_PLAYER_ID || (email && email.toLowerCase() === OWNER_EMAIL)) {
    return OWNER_PLAYER_ID;
  }
  return playerId;
}

export function registerCosmicBunnyRoutes(app: Express): void {
  app.get('/api/cosmic-bunny/state', (req: Request, res: Response) => {
    const playerId = cleanStr(req.query.playerId, 80) || 'guest';
    const email = cleanStr(req.query.email, 120).toLowerCase() || undefined;
    const isTrialAccount = req.query.isTrialAccount === '1';
    const accountEmail = cleanStr(req.query.accountEmail, 120).toLowerCase();
    const scopeKey = resolveCosmicScopeKey(playerId, email, isTrialAccount, accountEmail);

    const state = loadState();
    res.json(buildPublicPayload(state, scopeKey));
  });

  app.post('/api/cosmic-bunny/spin', (req: Request, res: Response) => {
    try {
      const playerId = cleanStr(req.body?.playerId, 80);
      const displayName = cleanStr(req.body?.displayName, 40) || 'Player';
      const email = cleanStr(req.body?.email, 120) || undefined;
      const mode = req.body?.mode === 'ten' ? 'ten' : 'single';
      const isTrialAccount = Boolean(req.body?.isTrialAccount);
      const accountEmail = cleanStr(req.body?.accountEmail, 120).toLowerCase();
      const syncToken = cleanStr(req.body?.syncToken, 96);

      if (!playerId) {
        res.status(400).json({ ok: false, error: 'MISSING_PLAYER_ID' });
        return;
      }

      const count = mode === 'ten' ? 10 : 1;
      const cost = mode === 'ten' ? SPIN_COST_TEN : SPIN_COST_SINGLE;
      const scopeKey = resolveCosmicScopeKey(playerId, email, isTrialAccount, accountEmail);

      const state = loadState();
      const prog = getOrCreateProgress(state, scopeKey);

      let trialGemsBalance: number | undefined;

      if (isTrialAccount) {
        if (accountEmail && syncToken) {
          const nextBal = adjustClaimedAccountGems(accountEmail, syncToken, -cost);
          if (nextBal === null) {
            res.status(400).json({ ok: false, error: 'INSUFFICIENT_GEMS' });
            return;
          }
          trialGemsBalance = nextBal;
        }
      } else {
        const wallet = getYosWalletBalance(playerId, displayName, email);
        if (!wallet.infinite && wallet.balance < cost) {
          res.status(400).json({ ok: false, error: 'INSUFFICIENT_GEMS', balance: wallet.balance });
          return;
        }
        if (!wallet.infinite) {
          debitYosWalletAtomic({
            playerId,
            displayName,
            email,
            amount: cost,
            kind: 'lucky_royale_spin',
            description: {
              ar: `سحب حدث أرنب الكوزموس (${count}×) — ${cost.toLocaleString()} جوهرة`,
              en: `Cosmic Bunny Event Spin (${count}x) — ${cost.toLocaleString()} gems`,
            },
            idempotencyKey: `cb_spin_${playerId}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
            actor: playerId,
            meta: { source: 'cosmic_bunny', count },
          });
        }
      }

      prog.spins += count;
      prog.gemsSpent += cost;
      state.totalSpins += count;
      state.totalGemsBurned += cost;

      let tokensGained = 0;
      let wonDirect = false;
      const rewards: Array<{ labelAr: string; labelEn: string; kind: 'grand' | 'tokens' | 'bonus' }> = [];

      for (let i = 0; i < count; i++) {
        prog.pity += 1;
        const dropChance = prog.claimedSerial ? 0 : prog.pity >= PITY_MAX ? 100 : 2.5 + prog.pity * 0.65;
        if (!prog.claimedSerial && crypto.randomInt(0, 1000) < Math.round(dropChance * 10)) {
          wonDirect = true;
          rewards.push({
            labelAr: 'أرنب الكوزموس الخارق!',
            labelEn: 'COSMIC BUNNY ZERO!',
            kind: 'grand',
          });
          break;
        }
        const tok = crypto.randomInt(3, 9); // avg ~5.5 tokens per spin -> 10x gives ~55 tokens!
        tokensGained += tok;
        rewards.push({
          labelAr: `+${tok} رمز كوزموس`,
          labelEn: `+${tok} Cosmic Tokens`,
          kind: 'tokens',
        });
      }
      prog.tokens += tokensGained;

      state.burnFeed.unshift({
        id: `cb_pspin_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        actorId: scopeKey,
        actorName: displayName,
        isRichVip: false,
        kind: 'spin',
        spinsCount: count,
        gemsSpent: cost,
        at: new Date().toISOString(),
      });

      let newClaim: CosmicBunnyClaim | null = null;
      if (wonDirect && !prog.claimedSerial) {
        newClaim = assignSerialClaim(state, {
          ownerId: scopeKey,
          ownerName: displayName,
          isRichVip: false,
          tierLabel: isTrialAccount ? 'لاعب' : 'أسطورة',
          gemsSpent: prog.gemsSpent,
          spinsUsed: prog.spins,
        });
        prog.claimedSerial = newClaim.serial;
        prog.pity = 0;
        if (!isTrialAccount) {
          unlockCosmeticAtomic({
            playerId,
            cosmeticId: COSMIC_BUNNY_SKIN_ID,
            sourceId: 'cosmic_bunny_event',
            idempotencyKey: `cb_unlock_${playerId}_${newClaim.serial}`,
          });
        }
      }

      saveState(state);

      const economySnapshot = isTrialAccount
        ? undefined
        : getEconomySnapshotForPlayer(playerId, displayName, email);

      res.json({
        ...buildPublicPayload(state, scopeKey),
        tokensGained,
        rewards,
        newClaim,
        costGems: cost,
        ...(typeof trialGemsBalance === 'number' ? { trialGemsBalance } : {}),
        ...(economySnapshot ? { economySnapshot } : {}),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'SPIN_FAILED';
      res.status(400).json({ ok: false, error: msg });
    }
  });

  app.post('/api/cosmic-bunny/exchange', (req: Request, res: Response) => {
    try {
      const playerId = cleanStr(req.body?.playerId, 80);
      const displayName = cleanStr(req.body?.displayName, 40) || 'Player';
      const email = cleanStr(req.body?.email, 120) || undefined;
      const isTrialAccount = Boolean(req.body?.isTrialAccount);
      const accountEmail = cleanStr(req.body?.accountEmail, 120).toLowerCase();
      const scopeKey = resolveCosmicScopeKey(playerId, email, isTrialAccount, accountEmail);

      if (!playerId) {
        res.status(400).json({ ok: false, error: 'MISSING_PLAYER_ID' });
        return;
      }

      const state = loadState();
      const prog = getOrCreateProgress(state, scopeKey);
      if (prog.claimedSerial) {
        res.status(400).json({ ok: false, error: 'ALREADY_CLAIMED' });
        return;
      }
      if (prog.tokens < TOKENS_REQUIRED) {
        res.status(400).json({ ok: false, error: 'NOT_ENOUGH_TOKENS' });
        return;
      }

      prog.tokens -= TOKENS_REQUIRED;
      const newClaim = assignSerialClaim(state, {
        ownerId: scopeKey,
        ownerName: displayName,
        isRichVip: false,
        tierLabel: isTrialAccount ? 'لاعب' : 'أسطورة',
        gemsSpent: prog.gemsSpent,
        spinsUsed: prog.spins,
      });
      prog.claimedSerial = newClaim.serial;
      prog.pity = 0;

      if (!isTrialAccount) {
        unlockCosmeticAtomic({
          playerId,
          cosmeticId: COSMIC_BUNNY_SKIN_ID,
          sourceId: 'cosmic_bunny_event',
          idempotencyKey: `cb_unlock_${playerId}_${newClaim.serial}`,
        });
      }
      saveState(state);

      const economySnapshot = isTrialAccount
        ? undefined
        : getEconomySnapshotForPlayer(playerId, displayName, email);

      res.json({
        ...buildPublicPayload(state, scopeKey),
        newClaim,
        ...(economySnapshot ? { economySnapshot } : {}),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'EXCHANGE_FAILED';
      res.status(400).json({ ok: false, error: msg });
    }
  });

  app.post('/api/cosmic-bunny/rich-burn', (req: Request, res: Response) => {
    const playerId = cleanStr(req.body?.playerId, 80) || 'guest';
    const email = cleanStr(req.body?.email, 120).toLowerCase() || undefined;
    const isTrialAccount = Boolean(req.body?.isTrialAccount);
    const accountEmail = cleanStr(req.body?.accountEmail, 120).toLowerCase();
    const scopeKey = resolveCosmicScopeKey(playerId, email, isTrialAccount, accountEmail);
    const isAuto = Boolean(req.body?.auto);
    const burst = Math.min(5, Math.max(1, Math.trunc(Number(req.body?.burst) || 1)));

    const now = Date.now();
    if (isAuto && now - lastAutoRichBurnAt < 4500) {
      const state = loadState();
      res.json({ ...buildPublicPayload(state, scopeKey), newRichClaims: [] });
      return;
    }
    lastAutoRichBurnAt = now;

    const state = loadState();
    const newRichClaims: CosmicBunnyClaim[] = [];
    for (let i = 0; i < burst; i++) {
      const round = runOneRichBurnRound(state);
      if (round.claimed) newRichClaims.push(round.claimed);
    }
    saveState(state);

    res.json({
      ...buildPublicPayload(state, scopeKey),
      newRichClaims,
    });
  });
}
