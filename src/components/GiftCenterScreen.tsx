import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Crown,
  Gem,
  Gift,
  Inbox,
  PackageOpen,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { COSMETICS, RARITY_COLORS } from '../game/data';
import {
  EconomyApiError,
  formatYosGems,
  PRIME_TIER_STYLE,
  primeApi,
  type EconomyCatalog,
  type EconomyShopItem,
  type GiftKind,
  type GiftRecipientCandidate,
  type GiftWrapTheme,
  type PlayerEconomySnapshot,
  type PrimeTierId,
  type YosGiftRecord,
} from '../game/primeApi';
import type { CosmeticItem, Language, PlayerSave } from '../game/types';

interface GiftCenterScreenProps {
  save: PlayerSave;
  userEmail?: string | null;
  snapshot: PlayerEconomySnapshot | null;
  onSnapshotUpdate: (next: PlayerEconomySnapshot, unlockedCosmeticIds?: string[], xpEarned?: number) => void;
  onToast: (msg: string) => void;
}

type GiftHubTab = 'send' | 'inbox' | 'sent';

const COSMETIC_GIFT_PRICE_BY_RARITY: Record<string, number> = {
  common: 150,
  uncommon: 250,
  rare: 400,
  epic: 750,
  legendary: 1200,
  mythic: 1850,
  exclusive: 2400,
};

const WRAP_THEMES: Array<{
  id: GiftWrapTheme;
  ar: string;
  en: string;
  cardClass: string;
  badgeClass: string;
}> = [
  {
    id: 'gold_royal',
    ar: 'ملكي ذهبي',
    en: 'Royal Gold',
    cardClass: 'border-amber-400/55 bg-gradient-to-br from-[#231805] via-[#150f1e] to-[#0a0b12]',
    badgeClass: 'bg-amber-400/20 text-amber-300 border-amber-400/40',
  },
  {
    id: 'neon_cyber',
    ar: 'سايبر نيون',
    en: 'Cyber Neon',
    cardClass: 'border-cyan-400/55 bg-gradient-to-br from-[#06212c] via-[#0c1324] to-[#090b12]',
    badgeClass: 'bg-cyan-400/20 text-cyan-300 border-cyan-400/40',
  },
  {
    id: 'ruby_legend',
    ar: 'ياقوت أسطوري',
    en: 'Ruby Legend',
    cardClass: 'border-rose-400/55 bg-gradient-to-br from-[#2a0918] via-[#160b1d] to-[#090b12]',
    badgeClass: 'bg-rose-400/20 text-rose-300 border-rose-400/40',
  },
  {
    id: 'galaxy_cosmic',
    ar: 'مجري كوني',
    en: 'Galaxy Cosmic',
    cardClass: 'border-purple-400/55 bg-gradient-to-br from-[#1f0b36] via-[#110e24] to-[#080a12]',
    badgeClass: 'bg-purple-400/20 text-purple-300 border-purple-400/40',
  },
];

const GEM_PRESETS = [100, 500, 1000, 2500, 5000, 10000];

const SLOT_FILTERS: Array<{ id: string; ar: string; en: string }> = [
  { id: 'all', ar: 'الكل', en: 'All' },
  { id: 'skin', ar: 'سكنات', en: 'Skins' },
  { id: 'emote', ar: 'رقصات', en: 'Emotes' },
  { id: 'pickaxe', ar: 'فؤوس', en: 'Pickaxes' },
  { id: 'glider', ar: 'مظلات', en: 'Gliders' },
  { id: 'backbling', ar: 'حقائب', en: 'Back Blings' },
];

type GiftCatalogChoice =
  | {
      kind: 'shop';
      key: string;
      shopItem: EconomyShopItem;
      name: { ar: string; en: string };
      slot: string;
      rarity: string;
      priceGems: number;
    }
  | {
      kind: 'cosmetic';
      key: string;
      cosmetic: CosmeticItem;
      name: { ar: string; en: string };
      slot: string;
      rarity: string;
      priceGems: number;
    };

function makeIdemKey(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export const GiftCenterScreen: React.FC<GiftCenterScreenProps> = ({
  save,
  userEmail,
  snapshot,
  onSnapshotUpdate,
  onToast,
}) => {
  const lang: Language = save.settings.language;
  const effectiveEmail = (userEmail ?? save.cloudLinkedEmail ?? '').trim() || undefined;

  const [tab, setTab] = useState<GiftHubTab>('send');
  const [loading, setLoading] = useState(true);
  const [catalog, setCatalog] = useState<EconomyCatalog | null>(null);
  const [incoming, setIncoming] = useState<YosGiftRecord[]>([]);
  const [sent, setSent] = useState<YosGiftRecord[]>([]);
  const [recipients, setRecipients] = useState<GiftRecipientCandidate[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Send gift form state
  const [recipientQuery, setRecipientQuery] = useState('');
  const [giftType, setGiftType] = useState<GiftKind>('cosmetic');
  const [wrapTheme, setWrapTheme] = useState<GiftWrapTheme>('gold_royal');
  const [message, setMessage] = useState('');
  const [gemsAmount, setGemsAmount] = useState<number>(500);
  const [selectedTierId, setSelectedTierId] = useState<PrimeTierId>('gold');
  const [itemSearch, setItemSearch] = useState('');
  const [slotFilter, setSlotFilter] = useState('all');
  const [selectedChoiceKey, setSelectedChoiceKey] = useState<string>('');

  const loadAll = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [cat, snap, giftData, recData] = await Promise.all([
        primeApi.getCatalog(),
        primeApi.getMe(save.id, save.displayName, effectiveEmail),
        primeApi.getGiftsMe(save.id, save.displayName, effectiveEmail),
        primeApi.searchGiftRecipients('', save.id),
      ]);
      setCatalog(cat);
      onSnapshotUpdate(snap);
      setIncoming(giftData.incoming);
      setSent(giftData.sent);
      setRecipients(recData.recipients);
      if (giftData.pendingCount > 0 && !silent) {
        setTab('inbox');
      }
    } catch {
      onToast(lang === 'ar' ? 'تعذر تحميل مركز الهدايا' : 'Failed to load YOS Gift Center');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [save.id, effectiveEmail]);

  useEffect(() => {
    const q = recipientQuery.trim();
    const timer = window.setTimeout(() => {
      primeApi
        .searchGiftRecipients(q, save.id)
        .then((res) => setRecipients(res.recipients))
        .catch(() => {});
    }, 180);
    return () => window.clearTimeout(timer);
  }, [recipientQuery, save.id]);

  const giftChoices = useMemo<GiftCatalogChoice[]>(() => {
    const list: GiftCatalogChoice[] = [];
    const seenCosmeticIds = new Set<string>();
    for (const si of catalog?.shopItems ?? []) {
      seenCosmeticIds.add(si.cosmeticId);
      list.push({
        kind: 'shop',
        key: `shop_${si.id}`,
        shopItem: si,
        name: si.name,
        slot: si.slot,
        rarity: si.rarity,
        priceGems: si.priceGems,
      });
    }
    for (const c of COSMETICS) {
      if (seenCosmeticIds.has(c.id)) continue;
      if (c.id.startsWith('skin_vault_') || c.id.startsWith('skin_yoskiro')) continue;
      list.push({
        kind: 'cosmetic',
        key: `cos_${c.id}`,
        cosmetic: c,
        name: c.name,
        slot: c.slot,
        rarity: c.rarity,
        priceGems: COSMETIC_GIFT_PRICE_BY_RARITY[c.rarity] ?? 750,
      });
    }
    return list;
  }, [catalog?.shopItems]);

  const filteredChoices = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return giftChoices.filter((ch) => {
      if (slotFilter !== 'all' && ch.slot !== slotFilter) return false;
      if (!q) return true;
      return ch.name.ar.toLowerCase().includes(q) || ch.name.en.toLowerCase().includes(q);
    });
  }, [giftChoices, itemSearch, slotFilter]);

  useEffect(() => {
    if (!selectedChoiceKey && giftChoices.length > 0) {
      setSelectedChoiceKey(giftChoices[0].key);
    }
  }, [giftChoices, selectedChoiceKey]);

  const selectedChoice = useMemo(
    () => giftChoices.find((c) => c.key === selectedChoiceKey) ?? filteredChoices[0] ?? null,
    [giftChoices, filteredChoices, selectedChoiceKey],
  );

  const selectedTier = useMemo(
    () => (catalog?.tiers ?? []).find((t) => t.id === selectedTierId) ?? catalog?.tiers?.[0] ?? null,
    [catalog?.tiers, selectedTierId],
  );

  const pendingIncoming = useMemo(() => incoming.filter((g) => g.status === 'pending'), [incoming]);
  const balance = snapshot?.wallet.balance ?? 0;
  const isInfiniteBalance = Boolean(snapshot?.wallet.infinite);

  const currentCostGems =
    giftType === 'gems'
      ? Math.max(0, Math.trunc(gemsAmount || 0))
      : giftType === 'prime_pass'
        ? selectedTier?.monthlyGemsPrice ?? 0
        : selectedChoice?.priceGems ?? 0;

  const handleSendGift = async () => {
    const target = recipientQuery.trim();
    if (!target) {
      onToast(lang === 'ar' ? 'أدخل اسم أو بريد أو ID المستلم' : 'Enter recipient name, email, or Player ID');
      return;
    }
    if (giftType === 'cosmetic' && !selectedChoice) {
      onToast(lang === 'ar' ? 'اختر عنصراً للإهداء' : 'Select a cosmetic item to gift');
      return;
    }
    if (giftType === 'gems' && (!Number.isSafeInteger(Math.trunc(gemsAmount)) || gemsAmount < 1 || gemsAmount > 1_000_000_000_000)) {
      onToast(
        lang === 'ar'
          ? 'أدخل رقم جواهر صحيح (أكبر من 0)'
          : 'Enter a valid gem amount greater than 0',
      );
      return;
    }

    setBusyKey('send');
    try {
      const res = await primeApi.sendGift({
        playerId: save.id,
        senderName: save.displayName,
        senderEmail: effectiveEmail,
        recipientQuery: target,
        giftType,
        ...(giftType === 'cosmetic' && selectedChoice
          ? selectedChoice.kind === 'shop'
            ? { shopItemId: selectedChoice.shopItem.id }
            : {
                cosmeticId: selectedChoice.cosmetic.id,
                rarity: selectedChoice.rarity,
                itemNameAr: selectedChoice.name.ar,
                itemNameEn: selectedChoice.name.en,
              }
          : {}),
        ...(giftType === 'gems' ? { gemsAmount: Math.trunc(gemsAmount) } : {}),
        ...(giftType === 'prime_pass' ? { primeTierId: selectedTierId } : {}),
        wrapTheme,
        message: message.trim() || undefined,
        idempotencyKey: makeIdemKey(`gift_${giftType}`),
      });
      onSnapshotUpdate(res.snapshot);
      setSent((prev) => [res.gift, ...prev.filter((g) => g.id !== res.gift.id)]);
      setMessage('');
      onToast(
        lang === 'ar'
          ? `🎁 تم إرسال الهدية إلى ${res.gift.recipientName} بنجاح!`
          : `🎁 Gift sent to ${res.gift.recipientName}!`,
      );
      setTab('sent');
    } catch (err) {
      if (err instanceof EconomyApiError) {
        if (err.code === 'INSUFFICIENT_YOS_GEMS') {
          onToast(lang === 'ar' ? 'رصيد YOS GEMS غير كافٍ' : 'Insufficient YOS GEMS');
        } else if (err.code === 'RECIPIENT_NOT_FOUND') {
          onToast(
            lang === 'ar'
              ? 'لم يتم العثور على اللاعب — جرّب كتابة البريد الإلكتروني الكامل'
              : 'Player not found — try entering their email address',
          );
        } else if (err.code === 'CANNOT_GIFT_SELF') {
          onToast(lang === 'ar' ? 'لا يمكنك إرسال هدية لنفسك' : 'Cannot send gift to yourself');
        } else {
          onToast(err.code);
        }
      } else {
        onToast(lang === 'ar' ? 'فشل إرسال الهدية' : 'Failed to send gift');
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleClaimGift = async (gift: YosGiftRecord) => {
    setBusyKey(`claim_${gift.id}`);
    try {
      const res = await primeApi.claimGift({
        playerId: save.id,
        giftId: gift.id,
        email: effectiveEmail,
      });
      onSnapshotUpdate(res.snapshot, res.unlockedCosmeticIds);
      setIncoming((prev) => prev.map((g) => (g.id === gift.id ? res.gift : g)));
      onToast(
        lang === 'ar'
          ? `🎉 تم فتح واستلام: ${gift.itemName.ar}!`
          : `🎉 Claimed gift: ${gift.itemName.en}!`,
      );
    } catch {
      onToast(lang === 'ar' ? 'تعذر استلام الهدية' : 'Failed to claim gift');
    } finally {
      setBusyKey(null);
    }
  };

  const handleClaimAll = async () => {
    if (pendingIncoming.length === 0) return;
    setBusyKey('claim_all');
    try {
      const res = await primeApi.claimAllGifts({
        playerId: save.id,
        email: effectiveEmail,
      });
      onSnapshotUpdate(res.snapshot, res.unlockedCosmeticIds);
      await loadAll(true);
      onToast(
        lang === 'ar'
          ? `🎉 تم استلام ${res.claimedCount} هدية بنجاح!`
          : `🎉 Claimed ${res.claimedCount} gifts!`,
      );
    } catch {
      onToast(lang === 'ar' ? 'تعذر فتح الهدايا' : 'Failed to claim gifts');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="relative z-20 flex-1 overflow-y-auto yos-scroll p-2.5 sm:p-5">
      <div className="max-w-7xl mx-auto rounded-2xl border border-amber-400/30 bg-[#0b0a16]/92 backdrop-blur-xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 bg-gradient-to-r from-[#1a112d] via-[#1b1224] to-[#111c33] border-b border-amber-400/25">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-400 via-rose-500 to-purple-600 p-[2px] shadow-lg">
              <div className="w-full h-full rounded-[10px] bg-[#0b0914] flex items-center justify-center">
                <Gift className="w-5 h-5 text-amber-300" />
              </div>
            </div>
            <div>
              <h2 className="font-display font-black text-lg sm:text-2xl tracking-wide bg-gradient-to-r from-amber-200 via-rose-300 to-cyan-300 bg-clip-text text-transparent">
                {lang === 'ar' ? 'YOS Gift Center · مركز إرسال الهدايا' : 'YOS Gift Center'}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300/80">
                {lang === 'ar'
                  ? 'أرسل السكنات والجواهر وعضويات PRIME لأصدقائك عبر البريد أو الاسم أو ID'
                  : 'Send cosmetics, YOS GEMS, and PRIME passes to friends by email, name, or Player ID'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-[11px] text-slate-300">
              ID: <span className="font-mono font-bold text-amber-200">{save.id}</span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-purple-950/90 to-indigo-950/90 border border-purple-400/50">
              <Gem className="w-4 h-4 text-cyan-300" />
              <span className="font-num font-black text-sm text-white">{formatYosGems(balance, isInfiniteBalance)}</span>
              <span className="text-[10px] font-bold text-purple-200">YOS GEMS</span>
            </div>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex items-center gap-2 px-4 sm:px-6 py-2.5 border-b border-white/10 bg-black/35 overflow-x-auto yos-scroll">
          <button
            onClick={() => setTab('send')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black whitespace-nowrap border transition-all ${
              tab === 'send'
                ? 'bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 border-yellow-200 text-slate-950 shadow-lg'
                : 'bg-white/5 border-white/10 text-slate-300 hover:text-white hover:bg-white/10'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'إرسال هدية' : 'Send Gift'}</span>
          </button>

          <button
            onClick={() => setTab('inbox')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black whitespace-nowrap border transition-all ${
              tab === 'inbox'
                ? 'bg-gradient-to-r from-rose-500 to-purple-600 border-rose-300/60 text-white shadow-lg'
                : 'bg-white/5 border-white/10 text-slate-300 hover:text-white hover:bg-white/10'
            }`}
          >
            <Inbox className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'الهدايا الواردة' : 'Incoming Gifts'}</span>
            {pendingIncoming.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-md bg-amber-300 text-slate-950 text-[10px] font-num font-black animate-pulse">
                {pendingIncoming.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setTab('sent')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black whitespace-nowrap border transition-all ${
              tab === 'sent'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 border-cyan-300/60 text-white shadow-lg'
                : 'bg-white/5 border-white/10 text-slate-300 hover:text-white hover:bg-white/10'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? `سجل الهدايا المرسلة (${sent.length})` : `Sent History (${sent.length})`}</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6">
          {loading ? (
            <div className="flex items-center justify-center py-20 text-amber-300 gap-2 text-sm font-bold">
              <RefreshCw className="w-5 h-5 animate-spin" />
              {lang === 'ar' ? 'جاري تحميل مركز الهدايا...' : 'Loading Gift Center...'}
            </div>
          ) : tab === 'send' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left 8 Cols: Recipient & Gift Selection */}
              <div className="lg:col-span-8 space-y-5">
                {/* 1. Recipient */}
                <div className="rounded-2xl border border-white/12 bg-black/40 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-black text-amber-300">
                      <Users className="w-4 h-4" />
                      {lang === 'ar' ? '1. اختر المستلم' : '1. Choose Recipient'}
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {lang === 'ar' ? 'البريد الإلكتروني أو اسم اللاعب أو ID' : 'Email, display name, or Player ID'}
                    </span>
                  </div>

                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={recipientQuery}
                      onChange={(e) => setRecipientQuery(e.target.value)}
                      placeholder={
                        lang === 'ar'
                          ? 'مثال: zxcvxc1208@gmail.com أو اسم اللاعب...'
                          : 'e.g. friend@gmail.com, Display Name, or Player ID...'
                      }
                      className="w-full ps-9 pe-3 py-2.5 rounded-xl bg-[#070811] border border-white/15 focus:border-amber-400 outline-none text-xs sm:text-sm text-white"
                    />
                  </div>

                  {recipients.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-bold text-slate-400">
                        {lang === 'ar' ? 'لاعبون مسجلون:' : 'Registered players:'}
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto yos-scroll">
                        {recipients.map((r) => {
                          const selected =
                            recipientQuery.trim().toLowerCase() === r.playerId.toLowerCase() ||
                            recipientQuery.trim().toLowerCase() === r.displayName.toLowerCase();
                          return (
                            <button
                              key={r.playerId}
                              type="button"
                              onClick={() => setRecipientQuery(r.playerId)}
                              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                                selected
                                  ? 'bg-amber-400/20 border-amber-300 text-amber-200'
                                  : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                              }`}
                            >
                              <UserCheck className="w-3 h-3 text-cyan-300" />
                              <span>{r.displayName}</span>
                              {r.emailHint && <span className="text-[10px] text-slate-400">({r.emailHint})</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. Gift Type Tabs */}
                <div className="rounded-2xl border border-white/12 bg-black/40 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-black text-amber-300">
                      <Gift className="w-4 h-4" />
                      {lang === 'ar' ? '2. نوع الهدية' : '2. Select Gift'}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {(
                        [
                          ['cosmetic', 'سكنات وعناصر', 'Cosmetics'],
                          ['gems', 'جواهر YOS', 'YOS GEMS'],
                          ['prime_pass', 'عضوية PRIME', 'PRIME Pass'],
                        ] as const
                      ).map(([k, ar, en]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setGiftType(k)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-black border transition-all ${
                            giftType === k
                              ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                              : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                          }`}
                        >
                          {lang === 'ar' ? ar : en}
                        </button>
                      ))}
                    </div>
                  </div>

                  {giftType === 'cosmetic' && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative flex-1 min-w-[180px]">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                          <input
                            value={itemSearch}
                            onChange={(e) => setItemSearch(e.target.value)}
                            placeholder={lang === 'ar' ? 'ابحث عن سكن أو رقصة...' : 'Search skins, emotes...'}
                            className="w-full ps-8 pe-3 py-1.5 rounded-lg bg-[#070811] border border-white/15 text-xs text-white"
                          />
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {SLOT_FILTERS.map((sf) => (
                            <button
                              key={sf.id}
                              type="button"
                              onClick={() => setSlotFilter(sf.id)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                                slotFilter === sf.id
                                  ? 'bg-amber-400 text-slate-950 border-amber-200'
                                  : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                              }`}
                            >
                              {sf[lang]}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 max-h-[340px] overflow-y-auto yos-scroll pe-1">
                        {filteredChoices.slice(0, 60).map((ch) => {
                          const isSelected = selectedChoice?.key === ch.key;
                          const rc = RARITY_COLORS[ch.rarity as keyof typeof RARITY_COLORS] ?? RARITY_COLORS.epic;
                          return (
                            <button
                              key={ch.key}
                              type="button"
                              onClick={() => setSelectedChoiceKey(ch.key)}
                              className={`text-start p-3 rounded-xl border transition-all flex flex-col justify-between gap-2 ${
                                isSelected
                                  ? 'border-amber-300 bg-amber-400/15 shadow-[0_0_18px_rgba(250,204,21,0.25)]'
                                  : 'border-white/10 bg-[#0d101c] hover:border-white/25'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="font-bold text-xs text-white truncate">{ch.name[lang]}</div>
                                  <div className="text-[10px] text-slate-400 uppercase mt-0.5">{ch.slot}</div>
                                </div>
                                <span
                                  className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase shrink-0 border"
                                  style={{
                                    color: rc.hex,
                                    borderColor: rc.border,
                                    backgroundColor: rc.bg,
                                  }}
                                >
                                  {lang === 'ar' ? rc.labelAr : rc.labelEn}
                                </span>
                              </div>
                              <div className="flex items-center justify-between pt-1 border-t border-white/10">
                                <span className="flex items-center gap-1 font-num font-black text-xs text-cyan-300">
                                  <Gem className="w-3.5 h-3.5" />
                                  {ch.priceGems.toLocaleString()}
                                </span>
                                {isSelected && <Check className="w-4 h-4 text-amber-300" />}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {giftType === 'gems' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                        {GEM_PRESETS.map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => setGemsAmount(amt)}
                            className={`py-2.5 px-2 rounded-xl border font-num font-black text-xs flex flex-col items-center gap-1 transition-all ${
                              gemsAmount === amt
                                ? 'bg-cyan-400/20 border-cyan-300 text-cyan-200'
                                : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                            }`}
                          >
                            <Gem className="w-4 h-4 text-cyan-300" />
                            <span>{amt.toLocaleString()}</span>
                          </button>
                        ))}
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-300 mb-1">
                          {lang === 'ar' ? 'كمية مخصصة (اكتب أي رقم تريده):' : 'Custom YOS GEMS amount (any amount):'}
                        </label>
                        <input
                          type="number"
                          min={1}
                          step={1}
                          inputMode="numeric"
                          placeholder={lang === 'ar' ? 'اكتب عدد الجواهر...' : 'Enter gems amount...'}
                          value={gemsAmount > 0 ? gemsAmount : ''}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (!raw) {
                              setGemsAmount(0);
                              return;
                            }
                            const parsed = Math.trunc(Number(raw));
                            if (Number.isSafeInteger(parsed) && parsed >= 0 && parsed <= 1_000_000_000_000) {
                              setGemsAmount(parsed);
                            }
                          }}
                          className="w-full px-3 py-2 rounded-xl bg-[#070811] border border-white/15 text-sm font-num font-black text-cyan-300"
                        />
                      </div>
                    </div>
                  )}

                  {giftType === 'prime_pass' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {(catalog?.tiers ?? []).map((tier) => {
                        const st = PRIME_TIER_STYLE[tier.id];
                        const active = selectedTierId === tier.id;
                        return (
                          <button
                            key={tier.id}
                            type="button"
                            onClick={() => setSelectedTierId(tier.id)}
                            className={`p-3.5 rounded-xl border text-start transition-all space-y-2 ${
                              active ? `${st.border} bg-white/10` : 'border-white/10 bg-[#0d101c] hover:border-white/25'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-black ${st.badgeBg} ${st.badgeText}`}
                              >
                                {tier.name[lang]}
                              </span>
                              <span className="flex items-center gap-1 font-num font-black text-sm text-cyan-300">
                                <Gem className="w-3.5 h-3.5" />
                                {tier.monthlyGemsPrice.toLocaleString()}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-300">{tier.tagline[lang]}</div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Right 4 Cols: Wrap Theme, Note, Confirm */}
              <div className="lg:col-span-4 space-y-4">
                <div className={`rounded-2xl border p-4 space-y-4 ${WRAP_THEMES.find((w) => w.id === wrapTheme)?.cardClass}`}>
                  <div className="text-sm font-black text-white flex items-center gap-2">
                    <PackageOpen className="w-4 h-4 text-amber-300" />
                    {lang === 'ar' ? '3. تغليف الهدية والرسالة' : '3. Gift Wrap & Message'}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {WRAP_THEMES.map((wt) => (
                      <button
                        key={wt.id}
                        type="button"
                        onClick={() => setWrapTheme(wt.id)}
                        className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold transition-all ${
                          wrapTheme === wt.id
                            ? `${wt.badgeClass} ring-1 ring-white/40`
                            : 'bg-black/35 border-white/10 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {wt[lang]}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      {lang === 'ar' ? 'رسالة إهداء (اختياري):' : 'Gift Message (Optional):'}
                    </label>
                    <textarea
                      rows={3}
                      maxLength={140}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder={lang === 'ar' ? 'اكتب كلمة حلوة لصديقك...' : 'Write a personal note...'}
                      className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-xs text-white resize-none"
                    />
                  </div>

                  <div className="rounded-xl bg-black/45 border border-white/10 p-3 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-slate-300">
                      <span>{lang === 'ar' ? 'المستلم:' : 'To:'}</span>
                      <span className="font-bold text-white truncate max-w-[170px]">
                        {recipientQuery.trim() || (lang === 'ar' ? '—' : '—')}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-300">
                      <span>{lang === 'ar' ? 'الهدية:' : 'Gift:'}</span>
                      <span className="font-bold text-amber-200 truncate max-w-[170px]">
                        {giftType === 'gems'
                          ? `${Math.max(0, gemsAmount).toLocaleString()} YOS GEMS`
                          : giftType === 'prime_pass'
                            ? selectedTier?.name[lang] ?? 'PRIME'
                            : selectedChoice?.name[lang] ?? '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-1.5 border-t border-white/10">
                      <span className="font-bold text-slate-200">{lang === 'ar' ? 'التكلفة:' : 'Cost:'}</span>
                      <span className="flex items-center gap-1 font-num font-black text-base text-cyan-300">
                        <Gem className="w-4 h-4" />
                        {currentCostGems.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busyKey === 'send' || !recipientQuery.trim() || currentCostGems <= 0}
                    onClick={handleSendGift}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-rose-500 text-slate-950 font-black text-sm shadow-[0_0_24px_rgba(250,204,21,0.35)] hover:brightness-110 disabled:opacity-45 transition-all flex items-center justify-center gap-2"
                  >
                    <Send className="w-4 h-4" />
                    {busyKey === 'send'
                      ? lang === 'ar'
                        ? 'جاري الإرسال...'
                        : 'Sending...'
                      : lang === 'ar'
                        ? 'إرسال الهدية الآن'
                        : 'Send Gift Now'}
                  </button>
                </div>
              </div>
            </div>
          ) : tab === 'inbox' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-black text-white">
                  {lang === 'ar'
                    ? `صندوق الهدايا الواردة (${pendingIncoming.length} بانتظار الفتح)`
                    : `Incoming Gifts (${pendingIncoming.length} awaiting open)`}
                </div>
                {pendingIncoming.length > 0 && (
                  <button
                    type="button"
                    disabled={busyKey === 'claim_all'}
                    onClick={handleClaimAll}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-rose-500 text-slate-950 font-black text-xs shadow-lg hover:brightness-110"
                  >
                    {lang === 'ar' ? '🎁 فتح واستلام جميع الهدايا' : '🎁 Claim All Gifts'}
                  </button>
                )}
              </div>

              {incoming.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-black/35 p-12 text-center text-sm text-slate-400">
                  {lang === 'ar' ? 'لا توجد هدايا واردة لحسابك حالياً.' : 'No incoming gifts yet.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {incoming.map((g) => {
                    const wt = WRAP_THEMES.find((w) => w.id === g.wrapTheme) ?? WRAP_THEMES[0];
                    const isClaimed = g.status === 'claimed';
                    return (
                      <div key={g.id} className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 ${wt.cardClass}`}>
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-black border ${wt.badgeClass}`}>
                              {wt[lang]}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">{g.createdAt.slice(0, 10)}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {g.giftType === 'prime_pass' ? (
                              <Crown className="w-5 h-5 text-amber-300 shrink-0" />
                            ) : g.giftType === 'gems' ? (
                              <Gem className="w-5 h-5 text-cyan-300 shrink-0" />
                            ) : (
                              <Gift className="w-5 h-5 text-rose-300 shrink-0" />
                            )}
                            <div className="font-black text-sm text-white">{g.itemName[lang]}</div>
                          </div>
                          <div className="text-xs text-slate-300">
                            {lang === 'ar' ? 'من:' : 'From:'}{' '}
                            <span className="font-bold text-amber-200">{g.senderName}</span>
                          </div>
                          {g.message && (
                            <div className="p-2.5 rounded-xl bg-black/45 border border-white/10 text-xs text-slate-200 italic">
                              “{g.message}”
                            </div>
                          )}
                        </div>

                        {isClaimed ? (
                          <div className="py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-black flex items-center justify-center gap-1.5">
                            <Check className="w-4 h-4" />
                            {lang === 'ar' ? 'تم استلام الهدية ✓' : 'Claimed ✓'}
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busyKey === `claim_${g.id}`}
                            onClick={() => handleClaimGift(g)}
                            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-slate-950 font-black text-xs hover:brightness-110 shadow-md"
                          >
                            {busyKey === `claim_${g.id}`
                              ? lang === 'ar'
                                ? 'جاري الفتح...'
                                : 'Opening...'
                              : lang === 'ar'
                                ? '🎁 فتح واستلام الهدية'
                                : '🎁 Open & Claim Gift'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {sent.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-black/35 p-12 text-center text-sm text-slate-400">
                  {lang === 'ar' ? 'لم ترسل أي هدايا بعد.' : 'You have not sent any gifts yet.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {sent.map((g) => {
                    const wt = WRAP_THEMES.find((w) => w.id === g.wrapTheme) ?? WRAP_THEMES[0];
                    return (
                      <div key={g.id} className={`rounded-2xl border p-4 space-y-2 ${wt.cardClass}`}>
                        <div className="flex items-center justify-between text-[10px]">
                          <span className={`px-2 py-0.5 rounded-md font-black border ${wt.badgeClass}`}>{wt[lang]}</span>
                          <span
                            className={`px-2 py-0.5 rounded-md font-black ${
                              g.status === 'claimed'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {g.status === 'claimed'
                              ? lang === 'ar'
                                ? 'تم الاستلام ✓'
                                : 'Claimed ✓'
                              : lang === 'ar'
                                ? 'بانتظار الفتح'
                                : 'Pending'}
                          </span>
                        </div>
                        <div className="font-black text-sm text-white">{g.itemName[lang]}</div>
                        <div className="text-xs text-slate-300">
                          {lang === 'ar' ? 'إلى:' : 'To:'}{' '}
                          <span className="font-bold text-cyan-200">{g.recipientName}</span>
                        </div>
                        {g.message && (
                          <div className="p-2 rounded-lg bg-black/40 border border-white/10 text-[11px] text-slate-300">
                            “{g.message}”
                          </div>
                        )}
                        <div className="flex items-center justify-between pt-1.5 border-t border-white/10 text-[11px] text-slate-400">
                          <span className="font-num font-bold text-rose-300">
                            -{g.costGems.toLocaleString()} YOS GEMS
                          </span>
                          <span className="font-mono">{g.createdAt.slice(0, 10)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
