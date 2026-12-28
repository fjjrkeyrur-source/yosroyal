import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Check,
  Crown,
  Filter,
  Gem,
  Gift,
  History,
  Lock,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { CrystalAndCrown3D } from './CrystalAndCrown3D';
import { COSMETIC_MAP } from '../game/data';
import {
  EconomyApiError,
  formatYosGems,
  PRIME_TIER_RANK,
  PRIME_TIER_STYLE,
  primeApi,
  type BillingCycle,
  type EconomyCatalog,
  type EconomyShopItem,
  type PlayerEconomySnapshot,
  type PrimeTierId,
} from '../game/primeApi';
import type { Language, PlayerSave } from '../game/types';

export type PrimeHubTab = 'prime' | 'packages' | 'store' | 'daily' | 'wallet';

interface PrimeAndGemsScreenProps {
  save: PlayerSave;
  snapshot: PlayerEconomySnapshot | null;
  initialTab?: PrimeHubTab;
  onSnapshotUpdate: (next: PlayerEconomySnapshot, unlockedCosmeticIds?: string[], xpEarned?: number) => void;
  onPreviewSkin?: (skinId: string | null) => void;
  onToast: (msg: string) => void;
}

const RARITY_BADGE: Record<string, string> = {
  rare: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
  epic: 'bg-purple-500/20 text-purple-300 border-purple-400/40',
  legendary: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
  mythic: 'bg-rose-500/20 text-rose-300 border-rose-400/40',
};

const SLOT_LABELS: Record<string, { ar: string; en: string }> = {
  all: { ar: 'الكل', en: 'All' },
  skin: { ar: 'سكنات', en: 'Skins' },
  emote: { ar: 'رقصات', en: 'Emotes' },
  glider: { ar: 'مظلات', en: 'Gliders' },
  pickaxe: { ar: 'فؤوس', en: 'Pickaxes' },
  backbling: { ar: 'حقائب', en: 'Back Blings' },
  wrap: { ar: 'أغلفة أسلحة', en: 'Wraps' },
  bundle: { ar: 'حزم', en: 'Bundles' },
};

function makeIdemKey(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export const PrimeAndGemsScreen: React.FC<PrimeAndGemsScreenProps> = ({
  save,
  snapshot,
  initialTab = 'prime',
  onSnapshotUpdate,
  onPreviewSkin,
  onToast,
}) => {
  const lang: Language = save.settings.language;
  const [tab, setTab] = useState<PrimeHubTab>(initialTab);
  const [catalog, setCatalog] = useState<EconomyCatalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [gemPulse, setGemPulse] = useState(false);

  // Store filters
  const [slotFilter, setSlotFilter] = useState('all');
  const [rarityFilter, setRarityFilter] = useState('all');
  const [primeOnly, setPrimeOnly] = useState(false);
  const [sortPrice, setSortPrice] = useState<'default' | 'asc' | 'desc'>('default');
  const [giftItem, setGiftItem] = useState<EconomyShopItem | null>(null);
  const [giftRecipientId, setGiftRecipientId] = useState('');

  // Wallet filters
  const [txFilter, setTxFilter] = useState<'all' | 'credit' | 'debit' | 'gift'>('all');

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([
      primeApi.getCatalog(),
      primeApi.getMe(save.id, save.displayName, save.cloudLinkedEmail),
    ])
      .then(([cat, snap]) => {
        if (!alive) return;
        setCatalog(cat);
        onSnapshotUpdate(snap);
      })
      .catch(() => {
        if (!alive) return;
        onToast(lang === 'ar' ? 'تعذر تحميل نظام YOS PRIME والجواهر' : 'Failed to load YOS PRIME & Gems');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [save.id]);

  const pulseBalance = () => {
    setGemPulse(true);
    setTimeout(() => setGemPulse(false), 900);
  };

  const activeTierId: PrimeTierId | null =
    snapshot?.membership?.status === 'active' ? snapshot.membership.tierId : null;
  const userTierRank = activeTierId ? PRIME_TIER_RANK[activeTierId] : 0;
  const balance = snapshot?.wallet.balance ?? 0;
  const isInfiniteBalance = Boolean(snapshot?.wallet.infinite);

  const ownedSet = useMemo(() => {
    const s = new Set<string>(save.ownedCosmetics);
    if (snapshot?.unlockedCosmetics) {
      for (const c of snapshot.unlockedCosmetics) s.add(c);
    }
    return s;
  }, [save.ownedCosmetics, snapshot?.unlockedCosmetics]);

  const filteredShop = useMemo(() => {
    let list = catalog?.shopItems
      ? catalog.shopItems.filter((i) => !(i.slot === 'skin' && i.rarity === 'rare'))
      : [];
    if (slotFilter !== 'all') list = list.filter((i) => i.slot === slotFilter);
    if (rarityFilter !== 'all') list = list.filter((i) => i.rarity === rarityFilter);
    if (primeOnly) list = list.filter((i) => Boolean(i.requiredPrimeTier));
    if (sortPrice === 'asc') list.sort((a, b) => a.priceGems - b.priceGems);
    if (sortPrice === 'desc') list.sort((a, b) => b.priceGems - a.priceGems);
    return list;
  }, [catalog?.shopItems, slotFilter, rarityFilter, primeOnly, sortPrice]);

  const filteredTx = useMemo(() => {
    const list = snapshot?.transactions ?? [];
    if (txFilter === 'credit') return list.filter((t) => t.amount > 0);
    if (txFilter === 'debit') return list.filter((t) => t.amount < 0);
    if (txFilter === 'gift') return list.filter((t) => t.kind === 'gift_sent' || t.kind === 'gift_received');
    return list;
  }, [snapshot?.transactions, txFilter]);

  const handleSubscribe = async (tierId: PrimeTierId) => {
    setBusyKey(`sub_${tierId}`);
    try {
      const res = await primeApi.subscribePrime({
        playerId: save.id,
        tierId,
        billingCycle,
        autoRenew: true,
        idempotencyKey: makeIdemKey(`sub_${tierId}`),
      });
      onSnapshotUpdate(res.snapshot, res.unlockedCosmeticIds);
      onToast(
        lang === 'ar'
          ? `تم تفعيل عضوية YOS PRIME ${tierId.toUpperCase()} بنجاح!`
          : `YOS PRIME ${tierId.toUpperCase()} activated!`,
      );
    } catch (err) {
      if (err instanceof EconomyApiError && err.code === 'INSUFFICIENT_YOS_GEMS') {
        onToast(lang === 'ar' ? 'رصيد YOS GEMS غير كافٍ — انتقل لباقات الجواهر' : 'Insufficient YOS GEMS — visit Packages');
        setTab('packages');
      } else {
        onToast(lang === 'ar' ? 'فشل تفعيل الاشتراك' : 'Subscription failed');
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleAutoRenew = async () => {
    if (!snapshot?.membership) return;
    setBusyKey('autorenew');
    try {
      const res = await primeApi.setAutoRenew(save.id, !snapshot.membership.autoRenew);
      onSnapshotUpdate(res.snapshot);
      onToast(
        res.membership.autoRenew
          ? lang === 'ar'
            ? 'تم تفعيل التجديد التلقائي'
            : 'Auto-renew enabled'
          : lang === 'ar'
            ? 'تم إلغاء التجديد التلقائي'
            : 'Auto-renew cancelled',
      );
    } catch {
      onToast(lang === 'ar' ? 'تعذر تحديث التجديد' : 'Failed to update auto-renew');
    } finally {
      setBusyKey(null);
    }
  };

  const handleClaimMonthly = async () => {
    setBusyKey('monthly');
    try {
      const res = await primeApi.claimMonthlyStipend(save.id);
      onSnapshotUpdate(res.snapshot);
      pulseBalance();
      onToast(
        lang === 'ar'
          ? `تم استلام +${res.stipend.toLocaleString()} YOS GEMS مكافأة شهرية!`
          : `Claimed +${res.stipend.toLocaleString()} YOS GEMS monthly stipend!`,
      );
    } catch {
      onToast(lang === 'ar' ? 'تم استلام مكافأة هذا الشهر مسبقاً' : 'Monthly stipend already claimed');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSandboxTopup = async (packageId: string) => {
    setBusyKey(`pkg_${packageId}`);
    try {
      const res = await primeApi.sandboxTopup(save.id, packageId, makeIdemKey(`sbx_${packageId}`));
      onSnapshotUpdate(res.snapshot);
      pulseBalance();
      onToast(
        lang === 'ar'
          ? `تمت إضافة +${res.tx.amount.toLocaleString()} YOS GEMS (شحن تجريبي محلي)`
          : `Added +${res.tx.amount.toLocaleString()} YOS GEMS (local sandbox)`,
      );
    } catch (err) {
      if (err instanceof EconomyApiError && err.code === 'PAYMENT_GATEWAY_REQUIRED') {
        onToast(
          lang === 'ar'
            ? 'تتطلب المشتريات الحقيقية ربط بوابة دفع آمنة في الإنتاج'
            : 'Real purchases require a verified payment gateway in production',
        );
      } else {
        onToast(lang === 'ar' ? 'تعذر إتمام الشحن التجريبي' : 'Sandbox top-up failed');
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handlePurchase = async (item: EconomyShopItem, recipientId?: string) => {
    setBusyKey(`buy_${item.id}`);
    try {
      const res = await primeApi.purchaseItem({
        playerId: save.id,
        shopItemId: item.id,
        recipientPlayerId: recipientId || undefined,
        idempotencyKey: makeIdemKey(`buy_${item.id}_${recipientId || 'self'}`),
      });
      onSnapshotUpdate(res.snapshot, recipientId ? [] : res.unlockedCosmeticIds);
      setGiftItem(null);
      setGiftRecipientId('');
      onToast(
        recipientId
          ? lang === 'ar'
            ? `تم إرسال هدية ${item.name.ar} إلى ${recipientId}!`
            : `Sent ${item.name.en} gift to ${recipientId}!`
          : lang === 'ar'
            ? `تم شراء ${item.name.ar} وإضافته للخزانة!`
            : `Purchased ${item.name.en}! Added to Locker.`,
      );
    } catch (err) {
      if (err instanceof EconomyApiError) {
        if (err.code === 'INSUFFICIENT_YOS_GEMS') {
          onToast(lang === 'ar' ? 'رصيد الجواهر غير كافٍ' : 'Insufficient YOS GEMS');
        } else if (err.code === 'PRIME_TIER_REQUIRED') {
          onToast(
            lang === 'ar'
              ? `يتطلب هذا العنصر عضوية PRIME ${err.requiredTier?.toUpperCase() || ''}`
              : `Requires PRIME ${err.requiredTier?.toUpperCase() || ''}`,
          );
        } else if (err.code === 'ALREADY_OWNED') {
          onToast(lang === 'ar' ? 'تمتلك هذا العنصر بالفعل' : 'Already owned');
        } else {
          onToast(err.code);
        }
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleClaimDaily = async () => {
    setBusyKey('daily');
    try {
      const res = await primeApi.claimDailyReward(save.id);
      onSnapshotUpdate(res.snapshot, res.unlockedCosmeticIds, res.xpEarned);
      pulseBalance();
      onToast(
        lang === 'ar'
          ? `اليوم ${res.day}: +${res.gemsEarned} جوهرة و +${res.xpEarned} XP!`
          : `Day ${res.day}: +${res.gemsEarned} GEMS & +${res.xpEarned} XP!`,
      );
    } catch {
      onToast(lang === 'ar' ? 'استلمت مكافأة اليوم بالفعل، عد غداً!' : 'Already claimed today — come back tomorrow!');
    } finally {
      setBusyKey(null);
    }
  };

  const navTabs: Array<{ id: PrimeHubTab; ar: string; en: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'prime', ar: 'عضوية PRIME', en: 'YOS PRIME', icon: Crown },
    { id: 'packages', ar: 'باقات الجواهر', en: 'Gem Packages', icon: Gem },
    { id: 'store', ar: 'متجر الجواهر وPRIME', en: 'PRIME & Gems Store', icon: ShoppingBag },
    { id: 'daily', ar: 'المكافآت اليومية', en: 'Daily Rewards', icon: Calendar },
    { id: 'wallet', ar: 'المحفظة والسجل', en: 'Wallet & Ledger', icon: Wallet },
  ];

  const isLocalSandbox = Boolean(catalog?.localSandboxEnabled ?? snapshot?.localSandboxEnabled);

  return (
    <div
      className="fixed inset-0 z-20 pt-12 sm:pt-16 pb-2 sm:pb-6 px-2 sm:px-4 md:px-8 flex flex-col pointer-events-none"
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
    >
      <div className="pointer-events-auto flex-1 max-w-6xl w-full mx-auto rounded-2xl border border-amber-400/35 bg-gradient-to-br from-[#07070c]/96 via-[#120b22]/96 to-[#0a0912]/96 shadow-[0_24px_80px_rgba(0,0,0,0.85)] backdrop-blur-xl flex flex-col overflow-hidden">
        {/* Luxury Top Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-amber-400/20 bg-gradient-to-r from-[#09080f] via-[#1c102e]/80 to-[#09080f] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-300 via-yellow-500 to-purple-600 p-[1.5px] shadow-[0_0_24px_rgba(250,204,21,0.35)]">
              <div className="w-full h-full rounded-[10px] bg-[#0a0812] flex items-center justify-center">
                <Crown className="w-5 h-5 text-amber-300" />
              </div>
            </div>
            <div>
              <h2 className="font-display font-black text-base sm:text-xl tracking-wide bg-gradient-to-r from-amber-200 via-yellow-400 to-purple-300 bg-clip-text text-transparent">
                YOS PRIME &amp; YOS GEMS
              </h2>
              <p className="text-[10px] sm:text-xs text-slate-300/80">
                {lang === 'ar'
                  ? 'العضوية الملكية الفاخرة وعملة الجواهر الرسمية — مزايا تجميلية 100%'
                  : 'Official Luxury Membership & Gem Currency — 100% Cosmetic Only'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {activeTierId && (
              <span
                className={`px-2.5 py-1 rounded-lg text-[10px] sm:text-xs font-black tracking-wider flex items-center gap-1 ${PRIME_TIER_STYLE[activeTierId].badgeBg} ${PRIME_TIER_STYLE[activeTierId].badgeText}`}
              >
                <Crown className="w-3.5 h-3.5" />
                {PRIME_TIER_STYLE[activeTierId].label}
              </span>
            )}
            <button
              onClick={() => setTab('wallet')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-purple-950/90 to-indigo-950/90 border border-purple-400/50 hover:border-amber-300 transition-all ${
                gemPulse ? 'scale-110 shadow-[0_0_28px_rgba(168,85,247,0.85)]' : ''
              }`}
            >
              <Gem className="w-4 h-4 text-cyan-300" />
              <span className="font-num font-black text-sm sm:text-base text-white">
                {formatYosGems(balance, isInfiniteBalance)}
              </span>
              <span className="text-[10px] font-bold text-purple-200">YOS GEMS</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 px-3 sm:px-6 py-2 border-b border-white/10 bg-black/35 overflow-x-auto yos-scroll">
          {navTabs.map((nt) => {
            const Icon = nt.icon;
            const active = tab === nt.id;
            return (
              <button
                key={nt.id}
                onClick={() => setTab(nt.id)}
                className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs font-black whitespace-nowrap shrink-0 transition-all border ${
                  active
                    ? nt.id === 'packages' || nt.id === 'wallet'
                      ? 'bg-gradient-to-r from-purple-600 to-blue-600 border-cyan-300/60 text-white shadow-[0_0_18px_rgba(124,58,237,0.45)]'
                      : 'bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 border-yellow-200 text-slate-950 shadow-[0_0_20px_rgba(250,204,21,0.4)]'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? nt.ar : nt.en}</span>
                {nt.id === 'daily' && snapshot?.canClaimDaily && (
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                )}
              </button>
            );
          })}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto yos-scroll p-3 sm:p-6 space-y-5">
          {loading ? (
            <div className="flex items-center justify-center py-20 text-amber-300 gap-2 text-sm font-bold">
              <RefreshCw className="w-5 h-5 animate-spin" />
              {lang === 'ar' ? 'جاري تحميل النظام الاقتصادي...' : 'Loading Economy System...'}
            </div>
          ) : (
            <>
              {/* ==================== TAB 1: YOS PRIME ==================== */}
              {tab === 'prime' && (
                <div className="space-y-5">
                  {/* Hero 3D Crown Banner */}
                  <div className="relative overflow-hidden rounded-2xl border border-amber-400/40 bg-gradient-to-br from-[#0c0a12] via-[#1c1306] to-[#170b2b] p-4 sm:p-6 flex flex-col md:flex-row items-center gap-5">
                    <div className="shrink-0">
                      <CrystalAndCrown3D mode="crown" tierId={activeTierId ?? 'god'} size={160} />
                    </div>
                    <div className="flex-1 text-center md:text-start space-y-2.5">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-400/15 border border-amber-300/40 text-amber-300 text-[11px] font-black">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {lang === 'ar' ? 'بدون أفضلية قتالية — تجميلي 100%' : 'Zero Pay-to-Win — 100% Cosmetic VIP'}
                      </div>
                      <h3 className="text-2xl sm:text-3xl font-black text-white">
                        {activeTierId
                          ? lang === 'ar'
                            ? `عضويتك النشطة: ${PRIME_TIER_STYLE[activeTierId].label}`
                            : `Active Membership: ${PRIME_TIER_STYLE[activeTierId].label}`
                          : lang === 'ar'
                            ? 'انضم إلى النخبة — YOS PRIME'
                            : 'Join the Royal Elite — YOS PRIME'}
                      </h3>
                      <p className="text-xs sm:text-sm text-amber-100/80 max-w-2xl">
                        {lang === 'ar'
                          ? 'سكنات حصرية، رقصة التاج الملكي، مظلة العرش، إطار ملف شخصي ذهبي وكريستالي، جواهر YOS GEMS شهرية، ومكافآت يومية مضاعفة.'
                          : 'Exclusive skins, Crown Salute emote, Throne glider, gilded profile frames, monthly YOS GEMS stipends, and bonus daily rewards.'}
                      </p>

                      {snapshot?.membership && snapshot.membership.status === 'active' && (
                        <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-2">
                          <span className="px-3 py-1.5 rounded-xl bg-black/50 border border-white/15 text-xs text-slate-200 font-semibold">
                            {lang === 'ar'
                              ? `متبقي ${snapshot.daysRemaining} يوم · ينتهي ${snapshot.membership.expiresAt.slice(0, 10)}`
                              : `${snapshot.daysRemaining}d left · Expires ${snapshot.membership.expiresAt.slice(0, 10)}`}
                          </span>
                          <button
                            onClick={handleToggleAutoRenew}
                            disabled={busyKey === 'autorenew'}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                              snapshot.membership.autoRenew
                                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/30'
                                : 'bg-white/10 border-white/20 text-slate-200 hover:bg-white/20'
                            }`}
                          >
                            {snapshot.membership.autoRenew
                              ? lang === 'ar'
                                ? 'التجديد: مفعّل (إلغاء)'
                                : 'Auto-Renew: ON (Cancel)'
                              : lang === 'ar'
                                ? 'التجديد: متوقف (تفعيل)'
                                : 'Auto-Renew: OFF (Enable)'}
                          </button>
                          {snapshot.canClaimMonthly && (
                            <button
                              onClick={handleClaimMonthly}
                              disabled={busyKey === 'monthly'}
                              className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-amber-300 to-yellow-500 text-slate-950 text-xs font-black shadow-lg hover:brightness-110"
                            >
                              {lang === 'ar'
                                ? `استلم +${snapshot.activeTier?.monthlyGemStipend ?? 0} جوهرة شهرية!`
                                : `Claim +${snapshot.activeTier?.monthlyGemStipend ?? 0} Monthly GEMS!`}
                            </button>
                          )}
                        </div>
                      )}

                      {snapshot?.expiringSoon && (
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/45 text-rose-200 text-xs font-bold">
                          <AlertTriangle className="w-4 h-4" />
                          {lang === 'ar'
                            ? 'تنبيه: عضوية PRIME قاربت على الانتهاء! جدّدها للاحتفاظ بالمزايا.'
                            : 'Warning: Your PRIME membership expires soon! Renew to keep your perks.'}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Billing Cycle Toggle */}
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h4 className="font-black text-base text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-400" />
                      {lang === 'ar' ? 'مستويات العضوية — PRIME TIERS' : 'PRIME TIERS'}
                    </h4>
                    <div className="inline-flex rounded-xl bg-black/50 p-1 border border-white/15">
                      <button
                        onClick={() => setBillingCycle('monthly')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all ${
                          billingCycle === 'monthly' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {lang === 'ar' ? 'شهري (30 يوم)' : 'Monthly (30d)'}
                      </button>
                      <button
                        onClick={() => setBillingCycle('yearly')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all ${
                          billingCycle === 'yearly' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {lang === 'ar' ? 'سنوي (خصم ضخم)' : 'Yearly (Best Value)'}
                      </button>
                    </div>
                  </div>

                  {/* 4 Tier Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                    {(catalog?.tiers ?? []).map((tier) => {
                      const style = PRIME_TIER_STYLE[tier.id];
                      const price = billingCycle === 'yearly' ? tier.yearlyGemsPrice : tier.monthlyGemsPrice;
                      const isCurrent = activeTierId === tier.id;
                      const tierBenefits = (catalog?.benefits ?? []).filter(
                        (b) => PRIME_TIER_RANK[b.minTier] <= PRIME_TIER_RANK[tier.id],
                      );
                      return (
                        <div
                          key={tier.id}
                          className={`rounded-2xl border p-4 bg-gradient-to-b ${style.glow} bg-[#0e0c18] flex flex-col justify-between gap-4 transition-transform hover:-translate-y-0.5 ${style.border}`}
                        >
                          <div className="space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`px-2.5 py-0.5 rounded-md text-[10px] font-black tracking-wider ${style.badgeBg} ${style.badgeText}`}
                              >
                                {tier.badgeTitle[lang]}
                              </span>
                              {isCurrent && (
                                <span className="text-[10px] font-black text-emerald-300 flex items-center gap-1">
                                  <Check className="w-3.5 h-3.5" />
                                  {lang === 'ar' ? 'نشطة' : 'ACTIVE'}
                                </span>
                              )}
                            </div>

                            <div>
                              <div className="text-lg font-black text-white">{tier.name[lang]}</div>
                              <div className="text-[11px] text-slate-300/80 mt-0.5">{tier.tagline[lang]}</div>
                            </div>

                            <div className="p-3 rounded-xl bg-black/45 border border-white/10">
                              <div className="flex items-baseline gap-1.5">
                                <Gem className="w-4 h-4 text-cyan-300 self-center" />
                                <span className="font-num font-black text-2xl text-white">{price.toLocaleString()}</span>
                                <span className="text-[10px] text-purple-200 font-bold">YOS GEMS</span>
                              </div>
                              <div className="text-[10px] text-amber-300 font-bold mt-1">
                                +{tier.monthlyGemStipend.toLocaleString()} {lang === 'ar' ? 'جوهرة/شهر هدية' : 'GEMS/month stipend'}
                              </div>
                            </div>

                            <div className="space-y-1.5 max-h-44 overflow-y-auto yos-scroll pe-1">
                              {tierBenefits.map((b) => (
                                <div key={b.id} className="flex items-start gap-1.5 text-[11px] text-slate-200">
                                  <Check className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                                  <span>{b.title[lang]}</span>
                                </div>
                              ))}
                            </div>
                          </div>

                          <button
                            onClick={() => handleSubscribe(tier.id)}
                            disabled={busyKey === `sub_${tier.id}`}
                            className={`w-full py-2.5 rounded-xl font-black text-xs tracking-wide transition-all disabled:opacity-50 ${style.badgeBg} ${style.badgeText} hover:brightness-110 shadow-lg`}
                          >
                            {busyKey === `sub_${tier.id}`
                              ? lang === 'ar'
                                ? 'جاري التفعيل...'
                                : 'Activating...'
                              : isCurrent
                                ? lang === 'ar'
                                  ? 'تمديد الاشتراك'
                                  : 'EXTEND PLAN'
                                : lang === 'ar'
                                  ? 'اشترك في PRIME'
                                  : 'JOIN PRIME'}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Subscription Payment History */}
                  {(snapshot?.payments?.length ?? 0) > 0 && (
                    <div className="rounded-2xl border border-white/10 bg-black/35 p-4 space-y-2.5">
                      <div className="flex items-center gap-2 text-sm font-black text-amber-300">
                        <History className="w-4 h-4" />
                        {lang === 'ar' ? 'سجل مدفوعات وتجديدات PRIME' : 'PRIME Subscription History'}
                      </div>
                      <div className="space-y-1.5 max-h-44 overflow-y-auto yos-scroll">
                        {snapshot?.payments.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-2 text-xs px-3 py-2 rounded-xl bg-white/5 border border-white/5"
                          >
                            <div>
                              <span className="font-bold text-white uppercase">{p.tierId}</span>{' '}
                              <span className="text-slate-400">({p.billingCycle})</span>
                              <span className="ms-2 text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 uppercase">
                                {p.status}
                              </span>
                            </div>
                            <div className="font-num font-bold text-cyan-300">
                              {p.amountGems > 0 ? `-${p.amountGems.toLocaleString()} GEMS` : p.note}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ==================== TAB 2: GEM PACKAGES ==================== */}
              {tab === 'packages' && (
                <div className="space-y-5">
                  <div className="rounded-2xl border border-purple-400/40 bg-gradient-to-br from-[#13072b] via-[#0c1636] to-[#1a092e] p-4 sm:p-6 flex flex-col md:flex-row items-center gap-5">
                    <div className="shrink-0">
                      <CrystalAndCrown3D mode="gem" size={160} />
                    </div>
                    <div className="flex-1 text-center md:text-start space-y-2">
                      <h3 className="text-2xl sm:text-3xl font-black bg-gradient-to-r from-purple-200 via-cyan-200 to-amber-300 bg-clip-text text-transparent">
                        YOS GEMS — {lang === 'ar' ? 'العملة الكريستالية الرسمية' : 'Official Crystal Currency'}
                      </h3>
                      <p className="text-xs sm:text-sm text-indigo-100/85">
                        {lang === 'ar'
                          ? 'استخدم جواهر YOS لشراء السكنات، الرقصات، المظلات، الهدايا للأصدقاء، وتفعيل عضوية YOS PRIME.'
                          : 'Use YOS GEMS for skins, emotes, gliders, gifting friends, and unlocking YOS PRIME tiers.'}
                      </p>
                      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/50 border border-amber-400/35 text-[11px] text-amber-200 font-semibold">
                        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                        {isLocalSandbox
                          ? lang === 'ar'
                            ? 'وضع الاختبار المحلي مفعّل: يمكنك تجربة شحن الجواهر بدون دفع مالي حقيقي.'
                            : 'Local Sandbox Active: Test gem top-ups safely with no real-money charges.'
                          : lang === 'ar'
                            ? 'الدفع الحقيقي معطل مؤقتاً حتى ربط بوابة دفع آمنة ومعتمدة.'
                            : 'Real-money checkout is safely disabled until a verified payment gateway is connected.'}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {(catalog?.packages ?? []).map((pkg) => (
                      <div
                        key={pkg.id}
                        className="rounded-2xl border border-purple-300/30 bg-gradient-to-b from-[#1a1038]/90 to-[#0b0c18]/95 p-5 flex flex-col justify-between gap-4 hover:border-cyan-300/60 transition-all shadow-lg"
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="px-2.5 py-0.5 rounded-md text-[10px] font-black text-slate-950"
                              style={{ background: pkg.accent }}
                            >
                              {pkg.code}
                            </span>
                            {pkg.seasonal && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/40">
                                {lang === 'ar' ? 'عرض موسمي' : 'SEASONAL'}
                              </span>
                            )}
                          </div>
                          <div>
                            <div className="text-lg font-black text-white">{pkg.name[lang]}</div>
                            <div className="flex items-baseline gap-2 mt-2">
                              <Gem className="w-6 h-6 text-cyan-300 self-center" />
                              <span className="font-num font-black text-3xl text-white">
                                {pkg.gems.toLocaleString()}
                              </span>
                              {pkg.bonusGems > 0 && (
                                <span className="text-xs font-black text-emerald-300">
                                  +{pkg.bonusGems.toLocaleString()} {lang === 'ar' ? 'هدية' : 'BONUS'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs text-slate-300">
                            <span>{lang === 'ar' ? 'السعر المرجعي' : 'Reference Price'}</span>
                            <span className="font-num font-black text-amber-300">${pkg.priceUsd.toFixed(2)}</span>
                          </div>
                          <button
                            onClick={() => handleSandboxTopup(pkg.id)}
                            disabled={!isLocalSandbox || busyKey === `pkg_${pkg.id}`}
                            className={`w-full py-2.5 rounded-xl font-black text-xs transition-all ${
                              isLocalSandbox
                                ? 'bg-gradient-to-r from-purple-500 via-indigo-500 to-cyan-500 text-white hover:brightness-110 shadow-[0_0_20px_rgba(99,102,241,0.4)]'
                                : 'bg-white/10 text-slate-400 cursor-not-allowed border border-white/10'
                            }`}
                          >
                            {busyKey === `pkg_${pkg.id}`
                              ? lang === 'ar'
                                ? 'جاري الشحن...'
                                : 'Processing...'
                              : isLocalSandbox
                                ? lang === 'ar'
                                  ? `تجربة شحن +${(pkg.gems + pkg.bonusGems).toLocaleString()} جوهرة`
                                  : `Sandbox Add +${(pkg.gems + pkg.bonusGems).toLocaleString()} GEMS`
                                : lang === 'ar'
                                  ? 'بوابة الدفع قيد الربط'
                                  : 'Gateway Required'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ==================== TAB 3: PRIME & GEMS STORE ==================== */}
              {tab === 'store' && (
                <div className="space-y-4">
                  {/* Filters */}
                  <div className="rounded-xl border border-white/10 bg-black/40 p-3 flex flex-wrap items-center gap-2">
                    <Filter className="w-4 h-4 text-amber-400" />
                    <select
                      value={slotFilter}
                      onChange={(e) => setSlotFilter(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#141024] border border-white/15 text-xs text-white"
                    >
                      {Object.entries(SLOT_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v[lang]}
                        </option>
                      ))}
                    </select>
                    <select
                      value={rarityFilter}
                      onChange={(e) => setRarityFilter(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#141024] border border-white/15 text-xs text-white"
                    >
                      <option value="all">{lang === 'ar' ? 'كل الندرات' : 'All Rarities'}</option>
                      <option value="rare">Rare</option>
                      <option value="epic">Epic</option>
                      <option value="legendary">Legendary</option>
                      <option value="mythic">Mythic</option>
                    </select>
                    <select
                      value={sortPrice}
                      onChange={(e) => setSortPrice(e.target.value as 'default' | 'asc' | 'desc')}
                      className="px-2.5 py-1.5 rounded-lg bg-[#141024] border border-white/15 text-xs text-white"
                    >
                      <option value="default">{lang === 'ar' ? 'الترتيب الافتراضي' : 'Default Sort'}</option>
                      <option value="asc">{lang === 'ar' ? 'الأرخص أولاً' : 'Price: Low → High'}</option>
                      <option value="desc">{lang === 'ar' ? 'الأغلى أولاً' : 'Price: High → Low'}</option>
                    </select>
                    <button
                      onClick={() => setPrimeOnly((v) => !v)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors flex items-center gap-1 ${
                        primeOnly
                          ? 'bg-amber-400 text-slate-950 border-amber-200'
                          : 'bg-white/5 text-amber-200 border-amber-400/35 hover:bg-amber-400/15'
                      }`}
                    >
                      <Crown className="w-3.5 h-3.5" />
                      {lang === 'ar' ? 'حصري لـ PRIME' : 'PRIME Only'}
                    </button>
                  </div>

                  {/* Store Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredShop.map((item) => {
                      const owned = item.bundleItems?.length
                        ? item.bundleItems.every((b) => ownedSet.has(b))
                        : ownedSet.has(item.cosmeticId);
                      const lockedByTier =
                        item.requiredPrimeTier && userTierRank < PRIME_TIER_RANK[item.requiredPrimeTier];
                      const cosmetic = COSMETIC_MAP[item.cosmeticId];
                      return (
                        <div
                          key={item.id}
                          className="rounded-2xl border border-white/15 bg-gradient-to-b from-[#171226] to-[#0a0a12] overflow-hidden flex flex-col justify-between hover:border-amber-300/60 transition-all"
                        >
                          <div
                            className="h-28 relative p-3 flex flex-col justify-between"
                            style={{
                              background: `linear-gradient(135deg, ${item.accent}44 0%, #0b0b14 78%)`,
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`px-2 py-0.5 rounded-md border text-[10px] font-black uppercase ${
                                  RARITY_BADGE[item.rarity] ?? RARITY_BADGE.rare
                                }`}
                              >
                                {item.rarity}
                              </span>
                              {item.requiredPrimeTier && (
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase flex items-center gap-1 ${
                                    PRIME_TIER_STYLE[item.requiredPrimeTier].badgeBg
                                  } ${PRIME_TIER_STYLE[item.requiredPrimeTier].badgeText}`}
                                >
                                  <Crown className="w-3 h-3" />
                                  {item.requiredPrimeTier}
                                </span>
                              )}
                            </div>
                            <div className="flex items-end justify-between">
                              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-black/55 text-slate-200">
                                {SLOT_LABELS[item.slot]?.[lang] ?? item.slot}
                              </span>
                              {cosmetic && cosmetic.slot === 'skin' && onPreviewSkin && (
                                <button
                                  onClick={() => onPreviewSkin(cosmetic.id)}
                                  className="text-[10px] font-bold px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-white"
                                >
                                  {lang === 'ar' ? 'معاينة 3D' : '3D Preview'}
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                            <div>
                              <h4 className="font-black text-white text-sm">{item.name[lang]}</h4>
                              <p className="text-[11px] text-slate-300/80 mt-1">{item.description[lang]}</p>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                disabled={owned || Boolean(lockedByTier) || busyKey === `buy_${item.id}`}
                                onClick={() => handlePurchase(item)}
                                className={`flex-1 py-2 px-3 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 transition-all ${
                                  owned
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                                    : lockedByTier
                                      ? 'bg-white/10 text-amber-200/80 border border-amber-400/25 cursor-not-allowed'
                                      : 'bg-gradient-to-r from-purple-600 to-cyan-600 hover:brightness-110 text-white'
                                }`}
                              >
                                {owned ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    {lang === 'ar' ? 'مملوك' : 'OWNED'}
                                  </>
                                ) : lockedByTier ? (
                                  <>
                                    <Lock className="w-3.5 h-3.5" />
                                    {lang === 'ar'
                                      ? `يتطلب ${item.requiredPrimeTier}`
                                      : `Need ${item.requiredPrimeTier?.toUpperCase()}`}
                                  </>
                                ) : (
                                  <>
                                    <Gem className="w-3.5 h-3.5" />
                                    {item.priceGems.toLocaleString()}
                                  </>
                                )}
                              </button>
                              {!lockedByTier && (
                                <button
                                  onClick={() => setGiftItem(item)}
                                  title={lang === 'ar' ? 'إهداء لصديق' : 'Gift to friend'}
                                  className="p-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-300"
                                >
                                  <Gift className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ==================== TAB 4: 7-DAY DAILY REWARDS ==================== */}
              {tab === 'daily' && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-amber-400/35 bg-gradient-to-r from-[#1c1306] via-[#170b2b] to-[#0b1328] p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-black text-amber-300">
                        {lang === 'ar'
                          ? `سلسلة الدخول: ${snapshot?.dailyState.streak ?? 0} يوم`
                          : `Login Streak: ${snapshot?.dailyState.streak ?? 0} days`}
                      </div>
                      <h3 className="text-xl font-black text-white mt-0.5">
                        {lang === 'ar' ? 'مكافآت الدخول اليومية (7 أيام)' : '7-Day Royal Login Rewards'}
                      </h3>
                      <p className="text-xs text-slate-300/80">
                        {activeTierId
                          ? lang === 'ar'
                            ? 'عضوية PRIME نشطة: تحصل تلقائياً على بونص الجواهر والـ XP!'
                            : 'PRIME Active: Bonus GEMS & XP automatically unlocked!'
                          : lang === 'ar'
                            ? 'أعضاء PRIME يحصلون على جواهر وXP إضافية يومياً مع صندوق اليوم السابع.'
                            : 'PRIME members earn bonus daily GEMS & XP plus the Day 7 Royal Chest.'}
                      </p>
                    </div>
                    <button
                      onClick={handleClaimDaily}
                      disabled={!snapshot?.canClaimDaily || busyKey === 'daily'}
                      className={`px-5 py-2.5 rounded-xl font-black text-xs sm:text-sm transition-all ${
                        snapshot?.canClaimDaily
                          ? 'bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-slate-950 shadow-[0_0_24px_rgba(250,204,21,0.45)] hover:brightness-110'
                          : 'bg-white/10 text-slate-400 border border-white/10 cursor-not-allowed'
                      }`}
                    >
                      {busyKey === 'daily'
                        ? lang === 'ar'
                          ? 'جاري الاستلام...'
                          : 'Claiming...'
                        : snapshot?.canClaimDaily
                          ? lang === 'ar'
                            ? 'استلم مكافأة اليوم!'
                            : 'CLAIM TODAY'
                          : lang === 'ar'
                            ? 'تم الاستلام اليوم ✓'
                            : 'CLAIMED TODAY ✓'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                    {(catalog?.dailyTrack ?? []).map((d) => {
                      const claimed = snapshot?.dailyState.claimedDays.includes(d.day);
                      const isNext = !claimed && (snapshot?.dailyState.claimedDays.length ?? 0) + 1 === d.day;
                      return (
                        <div
                          key={d.day}
                          className={`rounded-2xl border p-3 flex flex-col justify-between gap-2 text-center ${
                            d.isMythicChest
                              ? 'border-amber-300 bg-gradient-to-b from-amber-500/20 via-purple-600/15 to-[#0b0a14]'
                              : claimed
                                ? 'border-emerald-400/50 bg-emerald-500/10'
                                : isNext && snapshot?.canClaimDaily
                                  ? 'border-cyan-300 bg-cyan-500/15 shadow-[0_0_18px_rgba(34,211,238,0.25)]'
                                  : 'border-white/10 bg-black/40'
                          }`}
                        >
                          <div className="text-[11px] font-black text-amber-300">
                            {lang === 'ar' ? `اليوم ${d.day}` : `DAY ${d.day}`}
                          </div>
                          <div className="space-y-1">
                            <div className="flex items-center justify-center gap-1 font-num font-black text-lg text-white">
                              <Gem className="w-4 h-4 text-cyan-300" />
                              {d.gems}
                            </div>
                            <div className="text-[10px] text-purple-200 font-bold">
                              +{d.primeBonusGems} PRIME
                            </div>
                            <div className="text-[10px] text-slate-300">+{d.xp} XP</div>
                            {d.cosmeticId && (
                              <div className="text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-400/25 text-amber-200 mt-1">
                                {lang === 'ar' ? 'غلاف ملكي!' : 'Royal Wrap!'}
                              </div>
                            )}
                          </div>
                          <div className="text-[10px] font-bold">
                            {claimed ? (
                              <span className="text-emerald-300">✓ {lang === 'ar' ? 'تم' : 'Done'}</span>
                            ) : isNext && snapshot?.canClaimDaily ? (
                              <span className="text-cyan-300">{lang === 'ar' ? 'جاهز' : 'READY'}</span>
                            ) : (
                              <span className="text-slate-500">{lang === 'ar' ? 'مغلق' : 'Locked'}</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ==================== TAB 5: WALLET & LEDGER ==================== */}
              {tab === 'wallet' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="rounded-2xl border border-purple-400/45 bg-gradient-to-br from-purple-950/70 to-indigo-950/70 p-4">
                      <div className="text-xs text-purple-200 font-bold">
                        {lang === 'ar' ? 'الرصيد الحالي' : 'Current Balance'}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <Gem className="w-6 h-6 text-cyan-300" />
                        <span className="font-num font-black text-3xl text-white">
                          {formatYosGems(balance, isInfiniteBalance)}
                        </span>
                      </div>
                    </div>
                    <div className="rounded-2xl border border-emerald-400/30 bg-[#0d191a] p-4">
                      <div className="text-xs text-emerald-200 font-bold">
                        {lang === 'ar' ? 'إجمالي المكتسب' : 'Lifetime Earned'}
                      </div>
                      <div className="font-num font-black text-2xl text-emerald-300 mt-1">
                        +{(snapshot?.wallet.lifetimeEarned ?? 0).toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-rose-400/30 bg-[#1a0d16] p-4">
                      <div className="text-xs text-rose-200 font-bold">
                        {lang === 'ar' ? 'إجمالي المصروف' : 'Lifetime Spent'}
                      </div>
                      <div className="font-num font-black text-2xl text-rose-300 mt-1">
                        -{(snapshot?.wallet.lifetimeSpent ?? 0).toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(
                      [
                        ['all', 'الكل', 'All'],
                        ['credit', 'إضافات', 'Credits'],
                        ['debit', 'خصومات ومشتريات', 'Debits & Purchases'],
                        ['gift', 'الهدايا', 'Gifts'],
                      ] as const
                    ).map(([k, ar, en]) => (
                      <button
                        key={k}
                        onClick={() => setTxFilter(k)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                          txFilter === k
                            ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                            : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                        }`}
                      >
                        {lang === 'ar' ? ar : en}
                      </button>
                    ))}
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-black/40 overflow-hidden">
                    <div className="max-h-96 overflow-y-auto yos-scroll divide-y divide-white/5">
                      {filteredTx.length === 0 ? (
                        <div className="p-8 text-center text-xs text-slate-400">
                          {lang === 'ar' ? 'لا توجد معاملات بعد.' : 'No transactions recorded yet.'}
                        </div>
                      ) : (
                        filteredTx.map((tx) => (
                          <div
                            key={tx.id}
                            className="p-3 sm:px-4 flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-white/5"
                          >
                            <div className="flex items-start gap-2.5">
                              <div
                                className={`p-1.5 rounded-lg mt-0.5 ${
                                  tx.amount >= 0 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                                }`}
                              >
                                {tx.amount >= 0 ? (
                                  <ArrowDownLeft className="w-3.5 h-3.5" />
                                ) : (
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                )}
                              </div>
                              <div>
                                <div className="font-bold text-white">{tx.description[lang]}</div>
                                <div className="text-[10px] text-slate-400 font-mono flex flex-wrap items-center gap-2">
                                  <span>{tx.txRef}</span>
                                  <span>·</span>
                                  <span>
                                    {tx.balanceBefore.toLocaleString()} → {tx.balanceAfter.toLocaleString()}
                                  </span>
                                  <span>·</span>
                                  <span>{tx.createdAt.slice(0, 16).replace('T', ' ')}</span>
                                </div>
                              </div>
                            </div>
                            <div
                              className={`font-num font-black text-sm ${
                                tx.amount >= 0 ? 'text-emerald-300' : 'text-rose-300'
                              }`}
                            >
                              {tx.amount >= 0 ? `+${tx.amount.toLocaleString()}` : tx.amount.toLocaleString()}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Gift Friend Modal */}
      {giftItem && (
        <div className="fixed inset-0 z-50 pointer-events-auto bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-amber-400/45 bg-[#120d22] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-amber-300 font-black">
                <Gift className="w-5 h-5" />
                {lang === 'ar' ? 'إهداء عنصر لصديق' : 'Send Gift to Friend'}
              </div>
              <button onClick={() => setGiftItem(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-xs text-slate-200">
              {giftItem.name[lang]} ·{' '}
              <span className="font-num font-black text-cyan-300">{giftItem.priceGems.toLocaleString()} YOS GEMS</span>
            </div>
            <input
              value={giftRecipientId}
              onChange={(e) => setGiftRecipientId(e.target.value)}
              placeholder={lang === 'ar' ? 'أدخل Player ID للصديق...' : 'Enter friend Player ID...'}
              className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-xs text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setGiftItem(null)}
                className="px-4 py-2 rounded-xl bg-white/10 text-xs font-bold text-slate-200"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                disabled={!giftRecipientId.trim() || busyKey === `buy_${giftItem.id}`}
                onClick={() => handlePurchase(giftItem, giftRecipientId.trim())}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 text-xs font-black disabled:opacity-50"
              >
                {lang === 'ar' ? 'إرسال الهدية' : 'Send Gift'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
