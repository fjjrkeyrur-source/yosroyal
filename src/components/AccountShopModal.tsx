import React, { useEffect, useState } from 'react';
import {
  Check,
  Coins,
  Copy,
  Crown,
  Flame,
  Gem,
  KeyRound,
  Loader2,
  LogIn,
  Mail,
  RefreshCw,
  RotateCcw,
  Shield,
  Sparkles,
  Trophy,
  UserCheck,
  X,
  Zap,
} from 'lucide-react';
import {
  ACCOUNT_SHOP_MAP,
  ACCOUNT_SHOP_TIERS,
  OG_TRIAL_ALL_COSMETIC_IDS,
  type AccountShopTierDef,
  type AccountTierId,
} from '../game/accountShopData';
import { COSMETIC_MAP } from '../game/data';
import type { PlayerEconomySnapshot } from '../game/primeApi';
import type { Language, PlayerSave } from '../game/types';

export interface ClaimedAccountStatePayload {
  displayName: string;
  level: number;
  rankPoints: number;
  yosCoins: number;
  trialGems: number;
  hasPremiumPass: boolean;
  hasSeason3PremiumPass: boolean;
  ownedCosmetics: string[];
  equipped: PlayerSave['equipped'];
  partyMembers: PlayerSave['partyMembers'];
}

export interface PermanentLoginPayload {
  accountEmail: string;
  tierId: AccountTierId;
  syncToken: string;
  account: ClaimedAccountStatePayload;
}

interface ClaimSummaryItem {
  accountEmail: string;
  tierId: AccountTierId;
  displayName: string;
  level: number;
  trialGems: number;
  createdAt: string;
  updatedAt: string;
}

interface RevealedCredentials {
  accountEmail: string;
  password: string;
  tierId: AccountTierId;
}

interface AccountShopModalProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  save: PlayerSave;
  yosGems: number;
  yosGemsInfinite: boolean;
  ownedTiers: AccountTierId[];
  activeTierId: AccountTierId | null;
  activePermanentEmail?: string | null;
  hasOriginalBackup: boolean;
  onPurchaseSuccess: (tier: AccountShopTierDef, snapshot: PlayerEconomySnapshot | null) => void;
  onActivateTier: (tier: AccountShopTierDef) => void;
  onPermanentLoginSuccess: (payload: PermanentLoginPayload) => void;
  onRestoreOriginal: () => void;
  onToast: (msg: string) => void;
}

function getTierIcon(id: AccountTierId) {
  if (id === 'og') return <Flame className="w-5 h-5 text-rose-300" />;
  if (id === 'legendary') return <Crown className="w-5 h-5 text-amber-300" />;
  if (id === 'super') return <Zap className="w-5 h-5 text-purple-300" />;
  if (id === 'medium') return <Shield className="w-5 h-5 text-sky-300" />;
  return <UserCheck className="w-5 h-5 text-slate-300" />;
}

function formatCompactCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`;
  return n.toLocaleString();
}

export const AccountShopModal: React.FC<AccountShopModalProps> = ({
  open,
  onClose,
  lang,
  save,
  yosGems,
  yosGemsInfinite,
  ownedTiers,
  activeTierId,
  activePermanentEmail = null,
  hasOriginalBackup,
  onPurchaseSuccess,
  onActivateTier,
  onPermanentLoginSuccess,
  onRestoreOriginal,
  onToast,
}) => {
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<'shop' | 'login'>('shop');
  const [buyingTier, setBuyingTier] = useState<AccountTierId | null>(null);
  const [claimingTier, setClaimingTier] = useState<AccountTierId | null>(null);
  const [myClaims, setMyClaims] = useState<ClaimSummaryItem[]>([]);
  const [revealed, setRevealed] = useState<RevealedCredentials | null>(null);
  const [copiedField, setCopiedField] = useState<'email' | 'password' | null>(null);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    fetch(`/api/account-shop/my-claims?playerId=${encodeURIComponent(save.id)}`)
      .then((r) => r.json())
      .then((data) => {
        if (!alive || !data?.ok || !Array.isArray(data.claims)) return;
        setMyClaims(data.claims as ClaimSummaryItem[]);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [open, save.id]);

  if (!open) return null;

  const copyText = async (value: string, field: 'email' | 'password') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField((c) => (c === field ? null : c)), 1800);
      onToast(
        field === 'email'
          ? isAr ? 'تم نسخ الإيميل!' : 'Email copied!'
          : isAr ? 'تم نسخ كلمة السر!' : 'Password copied!',
      );
    } catch {
      onToast(isAr ? 'انسخ النص يدوياً' : 'Please copy manually');
    }
  };

  const handleBuy = async (tier: AccountShopTierDef) => {
    if (buyingTier) return;
    if (!yosGemsInfinite && yosGems < tier.priceGems) {
      onToast(
        isAr
          ? `رصيد الجواهر غير كافٍ (${yosGems.toLocaleString()} / ${tier.priceGems.toLocaleString()})`
          : `Not enough gems (${yosGems.toLocaleString()} / ${tier.priceGems.toLocaleString()})`,
      );
      return;
    }

    setBuyingTier(tier.id);
    try {
      const res = await fetch('/api/account-shop/buy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: save.id,
          displayName: save.displayName,
          email: save.cloudLinkedEmail,
          tierId: tier.id,
          idempotencyKey: `acc_buy_${save.id}_${tier.id}_${Date.now()}`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        onToast(
          data.error === 'INSUFFICIENT_GEMS'
            ? isAr
              ? `تحتاج ${tier.priceGems.toLocaleString()} جوهرة لشراء ${tier.nameAr}`
              : `Need ${tier.priceGems.toLocaleString()} gems for ${tier.nameEn}`
            : isAr
              ? 'تعذر إتمام شراء الحساب الآن'
              : 'Could not buy account right now',
        );
        return;
      }

      onPurchaseSuccess(tier, (data.economySnapshot as PlayerEconomySnapshot) ?? null);
    } catch {
      onToast(isAr ? 'خطأ في الاتصال بالسيرفر' : 'Network error');
    } finally {
      setBuyingTier(null);
    }
  };

  const handleClaimForever = async (tier: AccountShopTierDef, resetPassword = false) => {
    if (claimingTier) return;
    setClaimingTier(tier.id);
    try {
      const isCurrentlyActive = activeTierId === tier.id;
      const baseCosmetics = tier.includeAllCosmetics ? OG_TRIAL_ALL_COSMETIC_IDS : tier.skinIds;
      const trialCosmetics = Array.from(
        new Set([
          ...baseCosmetics,
          'pants_default',
          'pick_photon',
          'glider_comet',
          'back_wings_mini',
          'emote_victory_wave',
          'wrap_neon_violet',
        ]),
      );
      const trialName = isAr ? tier.displayNameTagAr : tier.displayNameTagEn;
      const snapshot = isCurrentlyActive
        ? {
            displayName: save.displayName,
            level: save.level,
            rankPoints: save.rankPoints,
            yosCoins: save.yosCoins,
            trialGems: tier.trialGems,
            hasPremiumPass: save.hasPremiumPass,
            hasSeason3PremiumPass: save.hasSeason3PremiumPass,
            ownedCosmetics: save.ownedCosmetics,
            equipped: save.equipped,
            partyMembers: save.partyMembers,
          }
        : {
            displayName: trialName,
            level: tier.level,
            rankPoints: tier.rankPoints,
            yosCoins: tier.bonusCoins,
            trialGems: tier.trialGems,
            hasPremiumPass: tier.hasPremiumPass,
            hasSeason3PremiumPass: tier.hasSeason3PremiumPass,
            ownedCosmetics: trialCosmetics,
            equipped: {
              skinId: tier.primarySkinId,
              pantsId: 'pants_default',
              pickaxeId: 'pick_photon',
              gliderId: 'glider_comet',
              backblingId: 'back_wings_mini',
              emoteId: 'emote_victory_wave',
              wrapId: 'wrap_neon_violet',
              classId: 'assault',
            },
            partyMembers: [
              { id: 'self', name: trialName, skinId: tier.primarySkinId, isLeader: true, isBot: false, ready: true },
            ],
          };

      const res = await fetch('/api/account-shop/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: save.id,
          tierId: tier.id,
          resetPassword,
          snapshot,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        onToast(isAr ? 'تعذر إنشاء إيميل دائم الآن' : 'Could not create permanent email');
        return;
      }

      if (data.password) {
        setRevealed({
          accountEmail: data.accountEmail,
          password: data.password,
          tierId: tier.id,
        });
        setLoginEmail(data.accountEmail);
        setLoginPassword(data.password);
        onToast(
          data.reset
            ? isAr ? 'تم تجديد كلمة السر بنجاح!' : 'Password reset!'
            : isAr ? 'تم إنشاء إيميل دائم لحسابك بنجاح!' : 'Permanent email created!',
        );
      } else {
        setLoginEmail(data.accountEmail);
        setTab('login');
        onToast(
          isAr
            ? `الإيميل مُنشأ مسبقاً: ${data.accountEmail} — يمكنك تجديد كلمة السر إذا نسيتها`
            : `Email already claimed: ${data.accountEmail}`,
        );
      }

      setMyClaims((prev) => {
        const exists = prev.some((c) => c.accountEmail === data.accountEmail);
        if (exists) return prev;
        return [
          {
            accountEmail: data.accountEmail,
            tierId: tier.id,
            displayName: snapshot.displayName,
            level: snapshot.level,
            trialGems: snapshot.trialGems,
            createdAt: data.createdAt || new Date().toISOString(),
            updatedAt: data.createdAt || new Date().toISOString(),
          },
          ...prev,
        ];
      });
    } catch {
      onToast(isAr ? 'خطأ في الاتصال بالسيرفر' : 'Network error');
    } finally {
      setClaimingTier(null);
    }
  };

  const handlePermanentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loginBusy) return;
    setLoginError(null);
    if (!loginEmail.trim() || !loginPassword.trim()) {
      setLoginError(isAr ? 'أدخل الإيميل وكلمة السر' : 'Enter email and password');
      return;
    }
    setLoginBusy(true);
    try {
      const res = await fetch('/api/account-shop/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountEmail: loginEmail.trim().toLowerCase(),
          password: loginPassword.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setLoginError(
          data.error === 'INVALID_CREDENTIALS'
            ? isAr ? 'الإيميل أو كلمة السر غير صحيحة' : 'Invalid email or password'
            : isAr ? 'تعذر تسجيل الدخول' : 'Login failed',
        );
        return;
      }

      onPermanentLoginSuccess({
        accountEmail: data.accountEmail,
        tierId: (data.tierId as AccountTierId) in ACCOUNT_SHOP_MAP ? (data.tierId as AccountTierId) : 'poor',
        syncToken: data.syncToken,
        account: data.account as ClaimedAccountStatePayload,
      });
      setLoginPassword('');
      onClose();
    } catch {
      setLoginError(isAr ? 'خطأ في الاتصال بالسيرفر' : 'Network error');
    } finally {
      setLoginBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-2.5 sm:p-5"
      dir={isAr ? 'rtl' : 'ltr'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl max-h-[90vh] rounded-2xl bg-[#0b101b] border border-amber-400/45 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 bg-[#141c2f] border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-white truncate">
                {isAr ? 'حسابات تجربة ودخول دائم بالإيميل' : 'Trial Accounts & Permanent Email Login'}
              </h2>
              <div className="flex items-center gap-2 text-[11px] text-slate-300">
                <span className="inline-flex items-center gap-1 text-cyan-300 font-bold">
                  <Gem className="w-3 h-3" />
                  {yosGemsInfinite ? '∞' : yosGems.toLocaleString()} {isAr ? 'جوهرة' : 'Gems'}
                </span>
                <span className="text-slate-500">·</span>
                <span className="truncate">
                  {activePermanentEmail
                    ? isAr ? `متصل بـ: ${activePermanentEmail}` : `Signed in: ${activePermanentEmail}`
                    : isAr ? `المستوى الحالي: ${save.level}` : `Current Level: ${save.level}`}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasOriginalBackup && (activeTierId !== null || activePermanentEmail) && (
              <button
                type="button"
                onClick={onRestoreOriginal}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-[11px] font-black text-white"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isAr ? 'خروج لحسابي' : 'Exit Trial'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="flex items-center gap-2 px-4 py-2 bg-[#0f1626] border-b border-white/10">
          <button
            type="button"
            onClick={() => setTab('shop')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-colors ${
              tab === 'shop'
                ? 'bg-amber-400 text-[#0b0e14]'
                : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isAr ? 'حسابات التجربة' : 'Trial Accounts'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('login')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-colors ${
              tab === 'login'
                ? 'bg-emerald-400 text-[#051a0f]'
                : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>{isAr ? 'دخول بإيميل دائم' : 'Sign In Forever'}</span>
            {myClaims.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-black/25 text-[10px] font-black">
                {myClaims.length}
              </span>
            )}
          </button>
        </div>

        {/* Revealed Permanent Credentials Banner */}
        {revealed && (
          <div className="mx-3 sm:mx-4 mt-3 p-3.5 rounded-xl bg-gradient-to-r from-emerald-950/90 via-[#0e2620] to-emerald-950/90 border border-emerald-400/60 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-200 font-black text-xs sm:text-sm">
                <KeyRound className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>
                  {isAr
                    ? `تم حفظ إيميل دائم لحساب (${ACCOUNT_SHOP_MAP[revealed.tierId].nameAr})! احفظه لتسجل به دخولك للأبد:`
                    : `Permanent email ready for (${ACCOUNT_SHOP_MAP[revealed.tierId].nameEn})! Save these to sign in forever:`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setRevealed(null)}
                className="text-slate-300 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-black/45 border border-emerald-400/30">
                <div className="min-w-0">
                  <div className="text-[10px] text-emerald-300/80 font-bold">{isAr ? 'الإيميل' : 'Email'}</div>
                  <div className="text-xs font-mono font-bold text-white truncate" dir="ltr">
                    {revealed.accountEmail}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText(revealed.accountEmail, 'email')}
                  className="px-2 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 text-[11px] font-black flex items-center gap-1 shrink-0"
                >
                  {copiedField === 'email' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{isAr ? 'نسخ' : 'Copy'}</span>
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-black/45 border border-amber-400/30">
                <div className="min-w-0">
                  <div className="text-[10px] text-amber-300/80 font-bold">{isAr ? 'كلمة السر' : 'Password'}</div>
                  <div className="text-xs font-mono font-bold text-amber-200 truncate" dir="ltr">
                    {revealed.password}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText(revealed.password, 'password')}
                  className="px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 text-[11px] font-black flex items-center gap-1 shrink-0"
                >
                  {copiedField === 'password' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{isAr ? 'نسخ' : 'Copy'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'shop' ? (
          <>
            {/* Subtitle note */}
            <div className="px-4 py-2 text-[11px] text-slate-300 border-b border-white/5">
              {isAr
                ? 'اشترِ وجرّب أي حساب (فقير / متوسط / خارق / أسطوري / أوجي)، وإذا أعجبك اضغط "إيميل للابد" لتحصل على إيميل وكلمة سر تسجل بها دخولك لهذا الحساب للأبد مع حفظ تقدمه!'
                : 'Buy & try any account. If you love it, tap "Claim Email" to get a permanent email & password to sign into it forever with saved progress!'}
            </div>

            {/* 5 Tier Cards */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
              {ACCOUNT_SHOP_TIERS.map((tier) => {
                const owned = ownedTiers.includes(tier.id);
                const active = activeTierId === tier.id;
                const busy = buyingTier === tier.id;
                const claiming = claimingTier === tier.id;
                const canAfford = yosGemsInfinite || yosGems >= tier.priceGems;
                const claimedRec = myClaims.find((c) => c.tierId === tier.id);

                return (
                  <div
                    key={tier.id}
                    className={`rounded-2xl border p-3.5 flex flex-col gap-2.5 transition-colors ${tier.cardBg} ${
                      active ? 'ring-2 ring-emerald-400 border-emerald-400' : tier.borderCls
                    }`}
                  >
                    {/* Top badge + icon */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-black/40 border border-white/15 flex items-center justify-center shrink-0">
                          {getTierIcon(tier.id)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-black text-white truncate">
                            {isAr ? tier.nameAr : tier.nameEn}
                          </div>
                          <span
                            className={`inline-block mt-0.5 px-1.5 py-0.5 rounded border text-[9px] font-black leading-none ${tier.badgeCls}`}
                          >
                            {isAr ? tier.badgeAr : tier.badgeEn}
                          </span>
                        </div>
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-300 leading-snug min-h-[34px]">
                      {isAr ? tier.taglineAr : tier.taglineEn}
                    </p>

                    {/* Stats */}
                    <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                      <div className="px-2 py-1.5 rounded-lg bg-black/35 border border-white/5 flex items-center gap-1.5 text-white font-bold">
                        <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span>{isAr ? `لفل ${tier.level}` : `Lvl ${tier.level}`}</span>
                      </div>
                      <div className="px-2 py-1.5 rounded-lg bg-black/35 border border-white/5 flex items-center gap-1.5 text-white font-bold">
                        <Trophy className="w-3.5 h-3.5 text-yellow-300 shrink-0" />
                        <span>{tier.rankPoints.toLocaleString()}</span>
                      </div>
                      <div
                        title={`${tier.trialGems.toLocaleString()} ${isAr ? 'جوهرة' : 'Gems'}`}
                        className="px-2 py-1.5 rounded-lg bg-black/35 border border-white/5 flex items-center gap-1.5 text-cyan-200 font-bold"
                      >
                        <Gem className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                        <span className="truncate">{formatCompactCount(tier.trialGems)}</span>
                      </div>
                      <div
                        title={`+${tier.bonusCoins.toLocaleString()}`}
                        className="px-2 py-1.5 rounded-lg bg-black/35 border border-white/5 flex items-center gap-1.5 text-amber-200 font-bold"
                      >
                        <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="truncate">+{formatCompactCount(tier.bonusCoins)}</span>
                      </div>
                    </div>

                    {/* Skins Preview */}
                    <div>
                      <div className="text-[10px] font-black text-slate-400 mb-1">
                        {tier.includeAllCosmetics
                          ? isAr
                            ? `تقريباً كل السكنات (${tier.skinIds.length}+):`
                            : `Almost All Skins (${tier.skinIds.length}+):`
                          : isAr
                            ? `السكنات المرفقة (${tier.skinIds.length}):`
                            : `Bundled Skins (${tier.skinIds.length}):`}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {tier.skinIds.slice(0, 10).map((skinId) => {
                          const sk = COSMETIC_MAP[skinId];
                          return (
                            <div
                              key={skinId}
                              title={sk?.name[lang] ?? skinId}
                              className="w-7 h-7 rounded-lg border flex items-center justify-center text-[8px] font-black text-white shadow"
                              style={{
                                background: sk
                                  ? `linear-gradient(135deg, ${sk.primaryColor}, ${sk.secondaryColor || sk.accentColor})`
                                  : '#334155',
                                borderColor: sk?.accentColor ?? '#64748b',
                              }}
                            />
                          );
                        })}
                        {tier.skinIds.length > 10 && (
                          <div className="h-7 px-2 rounded-lg bg-rose-500/20 border border-rose-400/50 flex items-center justify-center text-[10px] font-black text-rose-200">
                            +{tier.skinIds.length - 10}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Pass tags */}
                    {(tier.hasPremiumPass || tier.hasSeason3PremiumPass) && (
                      <div className="flex flex-wrap gap-1">
                        {tier.hasPremiumPass && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[9px] font-black text-emerald-200">
                            {isAr ? 'باس مميز S2' : 'Premium Pass S2'}
                          </span>
                        )}
                        {tier.hasSeason3PremiumPass && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/45 text-[9px] font-black text-amber-200">
                            {isAr ? 'باس مميز S3' : 'Premium Pass S3'}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div className="mt-auto pt-1 flex flex-col gap-1.5">
                      {active ? (
                        <button
                          type="button"
                          onClick={() => {
                            onRestoreOriginal();
                            onClose();
                          }}
                          className="w-full py-2 rounded-xl bg-rose-600 hover:bg-rose-500 border border-rose-300/70 text-white text-xs font-black flex items-center justify-center gap-1.5 transition-transform active:scale-95"
                        >
                          <RotateCcw className="w-4 h-4" />
                          <span>{isAr ? 'خروج من التجربة' : 'Exit Trial'}</span>
                        </button>
                      ) : owned ? (
                        <button
                          type="button"
                          onClick={() => {
                            onActivateTier(tier);
                            onClose();
                          }}
                          className="w-full py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#051a0f] text-xs font-black flex items-center justify-center gap-1.5 transition-transform active:scale-95"
                        >
                          <UserCheck className="w-4 h-4" />
                          <span>{isAr ? 'دخول حساب التجربة' : 'Enter Trial'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={Boolean(buyingTier)}
                          onClick={() => void handleBuy(tier)}
                          className={`w-full py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-transform active:scale-95 disabled:opacity-55 ${
                            canAfford ? tier.btnCls : 'bg-slate-700 text-slate-300'
                          }`}
                        >
                          {busy ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Gem className="w-4 h-4" />
                          )}
                          <span>
                            {isAr
                              ? `شراء وتجربة · ${tier.priceGems.toLocaleString()} جوهرة`
                              : `Buy Trial · ${tier.priceGems.toLocaleString()} Gems`}
                          </span>
                        </button>
                      )}

                      {(owned || active) && (
                        claimedRec ? (
                          <button
                            type="button"
                            disabled={claiming}
                            onClick={() => void handleClaimForever(tier, true)}
                            className="w-full py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/45 text-cyan-200 text-[10.5px] font-black flex items-center justify-center gap-1 transition-colors"
                            title={claimedRec.accountEmail}
                          >
                            {claiming ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <RefreshCw className="w-3 h-3" />
                            )}
                            <span className="truncate">
                              {isAr ? 'إيميلك جاهز · كلمة سر جديدة' : 'Claimed · Reset Pass'}
                            </span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={claiming}
                            onClick={() => void handleClaimForever(tier, false)}
                            className="w-full py-1.5 rounded-xl bg-amber-500/18 hover:bg-amber-500/30 border border-amber-400/55 text-amber-200 text-[10.5px] font-black flex items-center justify-center gap-1 transition-colors"
                          >
                            {claiming ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Mail className="w-3.5 h-3.5" />
                            )}
                            <span>{isAr ? 'احصل على إيميل للابد' : 'Claim Email Forever'}</span>
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          /* Permanent Email Sign-In Tab */
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
            <form
              onSubmit={handlePermanentLogin}
              className="rounded-2xl bg-[#121a2b] border border-emerald-400/35 p-4 flex flex-col gap-3"
            >
              <div className="flex items-center gap-2 text-emerald-300 font-black text-sm">
                <LogIn className="w-4 h-4" />
                <span>{isAr ? 'تسجيل الدخول بإيميل دائم' : 'Sign In with Permanent Email'}</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                {isAr
                  ? 'أدخل الإيميل وكلمة السر التي حصلت عليها من أي حساب اشتريته لتعود له في أي وقت مع حفظ كامل تقدمه وسكناته وجواهره!'
                  : 'Enter the email and password you claimed from any purchased account to return to it anytime with all saved progress!'}
              </p>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-bold text-slate-300">{isAr ? 'الإيميل' : 'Account Email'}</span>
                <input
                  type="email"
                  dir="ltr"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="og_xxxxx@yosbros.gg"
                  className="px-3 py-2 rounded-xl bg-black/45 border border-white/15 focus:border-emerald-400 outline-none text-sm text-white font-mono"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-bold text-slate-300">{isAr ? 'كلمة السر' : 'Password'}</span>
                <input
                  type="text"
                  dir="ltr"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="YOS-0000-XXX"
                  className="px-3 py-2 rounded-xl bg-black/45 border border-white/15 focus:border-emerald-400 outline-none text-sm text-amber-200 font-mono"
                />
              </label>

              {loginError && (
                <div className="px-3 py-2 rounded-lg bg-rose-500/20 border border-rose-400/45 text-rose-200 text-xs font-bold">
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                disabled={loginBusy}
                className="mt-1 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#051a0f] text-xs font-black flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                {loginBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                <span>{isAr ? 'دخول للحساب الدائم' : 'Sign In Forever'}</span>
              </button>
            </form>

            {/* Saved Claimed Emails List */}
            <div className="rounded-2xl bg-[#121a2b] border border-white/10 p-4 flex flex-col gap-2.5">
              <div className="flex items-center gap-2 text-amber-300 font-black text-sm">
                <Mail className="w-4 h-4" />
                <span>{isAr ? 'إيميلاتك الدائمة المحفوظة' : 'Your Claimed Permanent Emails'}</span>
              </div>

              {myClaims.length === 0 ? (
                <div className="text-xs text-slate-400 bg-black/25 border border-white/5 rounded-xl p-4 text-center">
                  {isAr
                    ? 'لم تستلم إيميلاً دائماً بعد. اشترِ أي حساب من تبويب "حسابات التجربة" ثم اضغط "احصل على إيميل للابد".'
                    : 'No claimed emails yet. Buy any account in "Trial Accounts" and tap "Claim Email Forever".'}
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {myClaims.map((item) => {
                    const tier = ACCOUNT_SHOP_MAP[item.tierId];
                    return (
                      <div
                        key={item.accountEmail}
                        className="p-2.5 rounded-xl bg-black/35 border border-white/10 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-black text-white">
                              {isAr ? tier?.nameAr ?? item.tierId : tier?.nameEn ?? item.tierId}
                            </span>
                            <span className="text-[10px] text-cyan-300 font-bold">
                              Lv.{item.level} · {formatCompactCount(item.trialGems)} 💎
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-emerald-300 truncate" dir="ltr">
                            {item.accountEmail}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setLoginEmail(item.accountEmail)}
                          className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-black text-white shrink-0"
                        >
                          {isAr ? 'تعبئة' : 'Fill'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
