import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import type { Express, Request, Response } from 'express';
import {
  creditYosWalletAtomic,
  debitYosWalletAtomic,
  getEconomySnapshotForPlayer,
  getYosWalletBalance,
} from './primeEconomy.ts';
import { adjustClaimedAccountGems } from './accountShop.ts';

const SOCIAL_MODELS = ['gemini-flash-lite-latest', 'gemini-3.5-flash-lite'];
const ALLOWED_GIFT_AMOUNTS = new Set([100, 500, 1000, 2500]);
const TOPUP_COOLDOWN_MS = 45_000;
const topupCooldowns = new Map<string, number>();

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

function cleanText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

async function generateShortReply(systemPrompt: string, userPrompt: string, fallback: string): Promise<string> {
  if (!process.env.GEMINI_API_KEY) return fallback;
  for (const model of SOCIAL_MODELS) {
    try {
      const result = await Promise.race([
        ai.models.generateContent({
          model,
          contents: userPrompt,
          config: {
            systemInstruction: systemPrompt,
            temperature: 0.9,
            maxOutputTokens: 90,
          },
        }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('TIMEOUT')), 5500)),
      ]);
      const text = cleanText((result as { text?: string }).text, 180);
      if (text) return text;
    } catch {
      // try next model or fallback immediately
    }
  }
  return fallback;
}

export function registerSocialSquadRoutes(app: Express): void {
  // Real YOS Gems gift from player to a poor squad member
  app.post('/api/social-squads/gift', (req: Request, res: Response) => {
    try {
      const playerId = cleanText(req.body?.playerId, 80);
      const displayName = cleanText(req.body?.displayName, 40) || 'Player';
      const email = cleanText(req.body?.email, 120) || undefined;
      const recipientName = cleanText(req.body?.recipientName, 40) || 'Rookie';
      const amountGems = Math.trunc(Number(req.body?.amountGems) || 0);
      const idempotencyKey =
        cleanText(req.body?.idempotencyKey, 96) || `soc_gift_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

      const isTrialAccount = Boolean(req.body?.isTrialAccount);
      const accountEmail = cleanText(req.body?.accountEmail, 120).toLowerCase();
      const syncToken = cleanText(req.body?.syncToken, 96);

      if (!playerId) {
        res.status(400).json({ ok: false, error: 'MISSING_PLAYER_ID' });
        return;
      }
      if (!ALLOWED_GIFT_AMOUNTS.has(amountGems)) {
        res.status(400).json({ ok: false, error: 'INVALID_GIFT_AMOUNT' });
        return;
      }

      // Trial / claimed permanent accounts keep their own isolated gem balance
      if (isTrialAccount) {
        if (accountEmail && syncToken) {
          const nextTrialGems = adjustClaimedAccountGems(accountEmail, syncToken, -amountGems);
          if (nextTrialGems === null) {
            res.status(400).json({ ok: false, error: 'INSUFFICIENT_GEMS' });
            return;
          }
          res.json({
            ok: true,
            amountGems,
            isTrialAccount: true,
            trialGemsBalance: nextTrialGems,
          });
          return;
        }
        res.json({
          ok: true,
          amountGems,
          isTrialAccount: true,
        });
        return;
      }

      const wallet = getYosWalletBalance(playerId, displayName, email);
      if (!wallet.infinite && wallet.balance < amountGems) {
        res.status(400).json({
          ok: false,
          error: 'INSUFFICIENT_GEMS',
          balance: wallet.balance,
        });
        return;
      }

      if (!wallet.infinite) {
        debitYosWalletAtomic({
          playerId,
          displayName,
          email,
          amount: amountGems,
          kind: 'gift_sent',
          description: {
            ar: `هدية ${amountGems.toLocaleString()} جوهرة للاعب ${recipientName}`,
            en: `Gifted ${amountGems.toLocaleString()} gems to ${recipientName}`,
          },
          idempotencyKey,
          actor: playerId,
          meta: { recipientName, source: 'social_squads' },
        });
      }

      const economySnapshot = getEconomySnapshotForPlayer(playerId, displayName, email);
      res.json({
        ok: true,
        amountGems,
        economySnapshot,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'GIFT_FAILED';
      res.status(400).json({ ok: false, error: msg });
    }
  });

  // Server-authoritative luck-based top-up request from a Rich Squad VIP
  app.post('/api/social-squads/request-topup', async (req: Request, res: Response) => {
    try {
      const playerId = cleanText(req.body?.playerId, 80);
      const displayName = cleanText(req.body?.displayName, 40) || 'Player';
      const email = cleanText(req.body?.email, 120) || undefined;
      const donorId = cleanText(req.body?.donorId, 64) || 'vip';
      const donorName = cleanText(req.body?.donorName, 40) || 'VIP';
      const generosity = req.body?.generosity === 'high' ? 'high' : req.body?.generosity === 'low' ? 'low' : 'mid';
      const lang = req.body?.lang === 'en' ? 'en' : 'ar';
      const karmaRaw = Number(req.body?.karmaBonus);
      const karmaBonus = Number.isFinite(karmaRaw) ? Math.min(18, Math.max(0, Math.floor(karmaRaw))) : 0;
      const playerMsg = cleanText(req.body?.message, 160);
      const isTrialAccount = Boolean(req.body?.isTrialAccount);
      const accountEmail = cleanText(req.body?.accountEmail, 120).toLowerCase();
      const syncToken = cleanText(req.body?.syncToken, 96);

      if (!playerId) {
        res.status(400).json({ ok: false, error: 'MISSING_PLAYER_ID' });
        return;
      }

      const scopeKey = isTrialAccount ? (accountEmail || 'trial') : 'main';
      const cdKey = `${playerId}:${scopeKey}:${donorId}`;
      const now = Date.now();
      const prevUntil = topupCooldowns.get(cdKey) ?? 0;
      if (prevUntil > now) {
        res.status(429).json({
          ok: false,
          error: 'COOLDOWN',
          cooldownUntil: prevUntil,
          remainingSec: Math.ceil((prevUntil - now) / 1000),
        });
        return;
      }

      const cooldownUntil = now + TOPUP_COOLDOWN_MS;
      topupCooldowns.set(cdKey, cooldownUntil);

      const genBoost = generosity === 'high' ? 10 : generosity === 'low' ? -8 : 0;
      const rawRoll = crypto.randomInt(0, 100);
      const effectiveRoll = Math.min(99, Math.max(0, rawRoll + karmaBonus + genBoost));

      let outcome: 'jackpot' | 'big' | 'small' | 'challenge' | 'decline';
      let gemsAwarded = 0;

      if (effectiveRoll >= 90) {
        outcome = 'jackpot';
        gemsAwarded = crypto.randomInt(25, 101) * 100; // 2,500 - 10,000
      } else if (effectiveRoll >= 68) {
        outcome = 'big';
        gemsAwarded = crypto.randomInt(10, 21) * 100; // 1,000 - 2,000
      } else if (effectiveRoll >= 38) {
        outcome = 'small';
        gemsAwarded = crypto.randomInt(5, 13) * 50; // 250 - 600
      } else if (effectiveRoll >= 16) {
        outcome = 'challenge';
        gemsAwarded = 0;
      } else {
        outcome = 'decline';
        gemsAwarded = 0;
      }

      let trialGemsBalance: number | undefined;
      if (gemsAwarded > 0) {
        if (isTrialAccount) {
          if (accountEmail && syncToken) {
            const nextBal = adjustClaimedAccountGems(accountEmail, syncToken, gemsAwarded);
            if (nextBal !== null) {
              trialGemsBalance = nextBal;
            }
          }
        } else {
          creditYosWalletAtomic({
            playerId,
            displayName,
            email,
            amount: gemsAwarded,
            kind: 'gift_received',
            description: {
              ar: `شحنة حظ من ${donorName} (+${gemsAwarded.toLocaleString()} جوهرة)`,
              en: `Lucky top-up from ${donorName} (+${gemsAwarded.toLocaleString()} gems)`,
            },
            idempotencyKey: `soc_topup_${playerId}_${donorId}_${now}`,
            actor: `vip_${donorId}`,
            meta: { donorName, outcome, roll: effectiveRoll },
          });
        }
      }

      const fallbackMap: Record<typeof outcome, { ar: string; en: string }> = {
        jackpot: {
          ar: `والله حظك أسطوري يا ${displayName}! شحنتلك ${gemsAwarded.toLocaleString()} جوهرة دفعة وحدة، بصحتك!`,
          en: `Legendary luck ${displayName}! Just topped you up with ${gemsAwarded.toLocaleString()} gems!`,
        },
        big: {
          ar: `تستاهل يا غالي! حوّلتلك ${gemsAwarded.toLocaleString()} جوهرة على الحساب، يلا ننزل قيم!`,
          en: `You deserve it bro! Sent ${gemsAwarded.toLocaleString()} gems to your wallet, let us drop in!`,
        },
        small: {
          ar: `خُد لك ${gemsAwarded.toLocaleString()} جوهرة على الماشي يا بطل، الجايات أكثر لو لعبت معانا حلو!`,
          en: `Here is ${gemsAwarded.toLocaleString()} gems for now champ, more coming if we clutch!`,
        },
        challenge: {
          ar: `ههه مش بالساهل! خلّنا نلعب قيم مع بعض الأول وإذا جبت لعب حلو نشحنلك فوراً!`,
          en: `Haha not that easy! Play a match with us first and impress me for a top-up!`,
        },
        decline: {
          ar: `آسف خويا اليوم الجيب مسكّر شوية… جرب حظك مع واحد ثاني من السكواد أو ارجع بعدين!`,
          en: `Sorry bro wallet is closed for a moment… try your luck with someone else in the squad!`,
        },
      };

      const sysPrompt =
        lang === 'ar'
          ? `أنت لاعب غني مشهور اسمه "${donorName}" داخل لعبة باتل رويال. رد بجملة واحدة قصيرة ومرحة باللهجة العربية/المغربية على طلب "${displayName}". النتيجة: ${
              gemsAwarded > 0 ? `أعطيته فعلاً ${gemsAwarded} جوهرة (${outcome})` : outcome === 'challenge' ? 'لم تشحن له الآن وتحديته يلعب معك قيم أولاً' : 'رفضت بلطف ومزاح هذه المرة'
            }. بدون رموز أو تنسيق.`
          : `You are a rich VIP gamer named "${donorName}" in a battle royale lobby. Reply in ONE short fun sentence to "${displayName}". Result: ${
              gemsAwarded > 0 ? `you actually sent ${gemsAwarded} gems (${outcome})` : outcome === 'challenge' ? 'you challenged them to play a match first (0 gems now)' : 'you playfully declined this time (0 gems)'
            }. No markdown.`;

      const userLine = playerMsg || (lang === 'ar' ? 'ممكن شحنة جواهر يا غالي؟' : 'Could you top up some gems for me?');
      const reply = await generateShortReply(sysPrompt, userLine, fallbackMap[outcome][lang]);
      const economySnapshot = isTrialAccount
        ? undefined
        : getEconomySnapshotForPlayer(playerId, displayName, email);

      res.json({
        ok: true,
        outcome,
        gemsAwarded,
        roll: effectiveRoll,
        karmaBonus,
        reply,
        cooldownUntil,
        ...(isTrialAccount ? { isTrialAccount: true } : {}),
        ...(typeof trialGemsBalance === 'number' ? { trialGemsBalance } : {}),
        ...(economySnapshot ? { economySnapshot } : {}),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'TOPUP_FAILED';
      res.status(500).json({ ok: false, error: msg });
    }
  });

  // Lively chat with Poor or Rich squad members
  app.post('/api/social-squads/chat', async (req: Request, res: Response) => {
    const tier = req.body?.tier === 'rich' ? 'rich' : 'poor';
    const memberName = cleanText(req.body?.memberName, 40) || 'Player';
    const playerName = cleanText(req.body?.playerName, 32) || 'Player';
    const message = cleanText(req.body?.message, 260);
    const dressedInMySkin = Boolean(req.body?.dressedInMySkin);
    const lang = req.body?.lang === 'en' ? 'en' : 'ar';

    if (!message) {
      res.status(400).json({ ok: false, error: 'EMPTY_MESSAGE' });
      return;
    }

    const poorFallbacksAr = dressedInMySkin
      ? [
          `يا خويا ${playerName} والله سكنك عليّ طالع خيالي! جاهز أخش وياك أي قيم!`,
          'تسلملي على السكن الفخم والله فرحتني، يلا نجلد السيرفر!',
        ]
      : [
          `خويا ${playerName} ما عنديش جواهر والله… ممكن هدية ولا تلبّسني سكنك؟`,
          'بليز يا بطل لو تقدر تشحنلي حتى 100 جوهرة أو تلبّسني سكنك أكون ممتن!',
        ];
    const richFallbacksAr = [
      `هلا والله بـ ${playerName}! اضغط زر "اطلب شحنة" وشوف حظك معاي اليوم!`,
      'أسلوبك محترم خويا، خلّنا نشوف حظك فالشحن أو ننزل قيم أسطوري سوا!',
    ];
    const poorFallbacksEn = dressedInMySkin
      ? [`Bro ${playerName} your skin looks insane on me! Ready to clutch every match!`]
      : [`Bro ${playerName} I am totally broke… can you send a gift or dress me in your skin?`];
    const richFallbacksEn = [`Hey ${playerName}! Hit the Top-Up Luck button and see what you pull today!`];

    const pool =
      lang === 'ar'
        ? tier === 'rich'
          ? richFallbacksAr
          : poorFallbacksAr
        : tier === 'rich'
          ? richFallbacksEn
          : poorFallbacksEn;
    const fallback = pool[crypto.randomInt(0, pool.length)];

    const sysPrompt =
      lang === 'ar'
        ? tier === 'poor'
          ? `أنت لاعب مبتدئ فقير داخل لعبة باتل رويال اسمك "${memberName}" وتتحدث مع "${playerName}" باللهجة العربية/المغربية الودودة والمضحكة. ${
              dressedInMySkin
                ? 'لقد ألبسك اللاعب سكنه الأسطوري الآن وأنت في قمة السعادة والامتنان وتشكره بحماس.'
                : 'اطلب بلطف ومزاح هدية أو شحنة جواهر أو أن يلبّسك سكنه الفخم.'
            } رد بجملة واحدة قصيرة فقط بدون تنسيق.`
          : `أنت لاعب غني VIP داخل لعبة باتل رويال اسمك "${memberName}" وتتحدث مع "${playerName}" بمرح وثقة باللهجة العربية/المغربية. تفاعل معه بجملة واحدة قصيرة، وذكّره بلطف أنه يقدر يضغط زر "اطلب شحنة" ليجرب حظه أو يلعب معك قيم. لا تعده بمبلغ معين.`
        : tier === 'poor'
          ? `You are a friendly broke rookie named "${memberName}" chatting with "${playerName}" in a battle royale lobby. ${
              dressedInMySkin ? 'The player just dressed you in their mythic skin and you are thrilled!' : 'Playfully ask for a gift, gems, or to wear their cool skin.'
            } Reply in ONE short casual sentence.`
          : `You are a wealthy VIP gamer named "${memberName}" chatting with "${playerName}" in a battle royale lobby. Reply in ONE short fun sentence and remind them to hit the Lucky Top-Up button or queue a match together.`;

    const reply = await generateShortReply(sysPrompt, message, fallback);
    res.json({ ok: true, reply });
  });
}
