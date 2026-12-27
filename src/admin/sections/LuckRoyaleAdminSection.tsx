import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Coins,
  Eye,
  EyeOff,
  History,
  Plus,
  RefreshCw,
  Save,
  ShoppingBag,
  Sparkles,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type { SanitizedStaff } from '../adminApi';
import { AdminCard, StatusBadge, type AdminLang, type ConfirmRequest } from '../adminUi';
import {
  adminLuckApi,
  RARITY_META,
  type AdminLuckOverview,
  type LuckCategoryId,
  type LuckEventView,
  type LuckRarity,
  type LuckRewardView,
  type LuckWheelView,
} from '../../game/luckyRoyaleApi';

type SubTab = 'wheels' | 'rewards' | 'events' | 'exchange' | 'grant' | 'logs';

const RARITY_LIST: LuckRarity[] = [
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
  'mythic',
  'ultra_mythic',
  'evo',
];

const CATEGORY_LIST: Array<{ id: LuckCategoryId; ar: string; en: string }> = [
  { id: 'legendary_wheel', ar: 'العجلة الأسطورية', en: 'Legendary Wheel' },
  { id: 'diamond_royale', ar: 'دايموند رويال', en: 'Diamond Royale' },
  { id: 'evo_vault', ar: 'خزنة EVO', en: 'EVO Vault' },
  { id: 'mythic_royale', ar: 'ميثيك رويال', en: 'Mythic Royale' },
  { id: 'emote_collection', ar: 'مجموعة الرقصات', en: 'Emote Collection' },
  { id: 'weapon_royale', ar: 'عجلة الأسلحة', en: 'Weapon Royale' },
  { id: 'costume_collection', ar: 'مجموعة الأزياء', en: 'Costume Collection' },
  { id: 'gold_royale', ar: 'جولد رويال', en: 'Gold Royale' },
  { id: 'partner_rewards', ar: 'مكافآت الشركاء', en: 'Partner Rewards' },
];

const SLOT_LIST: LuckRewardView['slot'][] = [
  'skin',
  'emote',
  'glider',
  'pickaxe',
  'backbling',
  'wrap',
  'bundle',
  'token',
  'evo_mat',
  'ticket',
  'coins',
  'magic_cube',
  'cube_fragment',
];

export const LuckRoyaleAdminSection: React.FC<{
  lang: AdminLang;
  staff: SanitizedStaff;
  notify: (msg: string, tone?: 'ok' | 'err') => void;
  askConfirm: (req: ConfirmRequest) => void;
}> = ({ lang, notify, askConfirm }) => {
  const isAr = lang === 'ar';
  const [data, setData] = useState<AdminLuckOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [subTab, setSubTab] = useState<SubTab>('wheels');
  const [selectedWheelId, setSelectedWheelId] = useState<string>('wheel_legendary');

  // New Wheel Form
  const [showNewWheel, setShowNewWheel] = useState(false);
  const [nwTitleAr, setNwTitleAr] = useState('');
  const [nwTitleEn, setNwTitleEn] = useState('');
  const [nwCategory, setNwCategory] = useState<LuckCategoryId>('legendary_wheel');
  const [nwSingle, setNwSingle] = useState(50);
  const [nwTen, setNwTen] = useState(450);
  const [nwTicket, setNwTicket] = useState(50);
  const [nwDiscount, setNwDiscount] = useState(0);
  const [nwPity, setNwPity] = useState(50);

  // Selected Wheel Edit Draft
  const [wheelDraft, setWheelDraft] = useState<Record<string, {
    singleSpinPriceGems: number;
    tenPlusOnePriceGems: number;
    ticketPriceGems: number;
    discountPercent: number;
    pityGuaranteedAt: number;
    bonusPerTenSpins: number;
    allowFreeSpin: boolean;
    published: boolean;
  }>>({});

  // New Reward Form
  const [nrNameAr, setNrNameAr] = useState('');
  const [nrNameEn, setNrNameEn] = useState('');
  const [nrCosmeticId, setNrCosmeticId] = useState('');
  const [nrPreviewSkinId, setNrPreviewSkinId] = useState('');
  const [nrImageUrl, setNrImageUrl] = useState('');
  const [nrSlot, setNrSlot] = useState<LuckRewardView['slot']>('skin');
  const [nrRarity, setNrRarity] = useState<LuckRarity>('epic');
  const [nrAmount, setNrAmount] = useState(1);
  const [nrWeight, setNrWeight] = useState(10);
  const [nrDupTokens, setNrDupTokens] = useState(40);
  const [nrGrand, setNrGrand] = useState(false);

  // Inline Reward Edits
  const [rewardDrafts, setRewardDrafts] = useState<Record<string, { weight: number; duplicateTokens: number; rarity: LuckRarity; enabled: boolean; isGrandPrize: boolean }>>({});

  // Event Edit Draft
  const [eventDrafts, setEventDrafts] = useState<Record<string, {
    titleAr: string;
    titleEn: string;
    startDate: string;
    endDate: string;
    discountPercent: number;
    active: boolean;
  }>>({});

  // New Event Form
  const [showNewEvent, setShowNewEvent] = useState(false);
  const [neTitleAr, setNeTitleAr] = useState('');
  const [neTitleEn, setNeTitleEn] = useState('');
  const [neWheelId, setNeWheelId] = useState('wheel_legendary');
  const [neStart, setNeStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [neEnd, setNeEnd] = useState(() => new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10));
  const [neDiscount, setNeDiscount] = useState(15);

  // Exchange Drafts
  const [exchangeDrafts, setExchangeDrafts] = useState<Record<string, { tokenPrice: number; enabled: boolean }>>({});

  // Player Grant Form
  const [grantPlayerId, setGrantPlayerId] = useState('');
  const [grantTokens, setGrantTokens] = useState(0);
  const [grantTickets, setGrantTickets] = useState(0);
  const [grantEvo, setGrantEvo] = useState(0);
  const [grantReason, setGrantReason] = useState('');

  const hydrateDrafts = useCallback((res: AdminLuckOverview) => {
    const wDraft: typeof wheelDraft = {};
    const rDraft: typeof rewardDrafts = {};
    for (const w of res.wheels) {
      wDraft[w.id] = {
        singleSpinPriceGems: w.singleSpinPriceGems,
        tenPlusOnePriceGems: w.tenPlusOnePriceGems,
        ticketPriceGems: w.ticketPriceGems,
        discountPercent: w.discountPercent,
        pityGuaranteedAt: w.pityGuaranteedAt,
        bonusPerTenSpins: w.bonusPerTenSpins,
        allowFreeSpin: w.allowFreeSpin,
        published: w.published,
      };
      for (const r of w.rewards) {
        rDraft[r.id] = {
          weight: r.weight,
          duplicateTokens: r.duplicateTokens,
          rarity: r.rarity,
          enabled: r.enabled,
          isGrandPrize: Boolean(r.isGrandPrize),
        };
      }
    }
    const eDraft: typeof eventDrafts = {};
    for (const ev of res.events) {
      eDraft[ev.id] = {
        titleAr: ev.title.ar,
        titleEn: ev.title.en,
        startDate: ev.startDate.slice(0, 10),
        endDate: ev.endDate.slice(0, 10),
        discountPercent: ev.discountPercent,
        active: ev.active,
      };
    }
    const exDraft: typeof exchangeDrafts = {};
    for (const ex of res.exchangeCatalog) {
      exDraft[ex.id] = {
        tokenPrice: ex.tokenPrice,
        enabled: ex.enabled,
      };
    }
    setWheelDraft(wDraft);
    setRewardDrafts(rDraft);
    setEventDrafts(eDraft);
    setExchangeDrafts(exDraft);
  }, []);

  const refresh = useCallback(async () => {
    setBusy(true);
    try {
      const res = await adminLuckApi.getOverview();
      setData(res);
      hydrateDrafts(res);
      if (res.wheels.length > 0 && !res.wheels.some((w) => w.id === selectedWheelId)) {
        setSelectedWheelId(res.wheels[0].id);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load Luck Royale', 'err');
    } finally {
      setBusy(false);
      setLoading(false);
    }
  }, [notify, hydrateDrafts, selectedWheelId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const activeWheel: LuckWheelView | null = useMemo(
    () => data?.wheels.find((w) => w.id === selectedWheelId) ?? data?.wheels[0] ?? null,
    [data, selectedWheelId],
  );

  const activeWheelTotalWeight = useMemo(() => {
    if (!activeWheel) return 0;
    return activeWheel.rewards.reduce((sum, r) => {
      const d = rewardDrafts[r.id];
      const enabled = d ? d.enabled : r.enabled;
      const w = d ? Number(d.weight) || 0 : r.weight;
      return enabled ? sum + Math.max(0, w) : sum;
    }, 0);
  }, [activeWheel, rewardDrafts]);

  const handleSaveWheel = async (w: LuckWheelView) => {
    const d = wheelDraft[w.id];
    if (!d) return;
    setBusy(true);
    try {
      await adminLuckApi.updateWheel(w.id, d);
      notify(isAr ? `تم حفظ إعدادات ${w.title.ar}` : `Saved ${w.title.en}`, 'ok');
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleWheelPublish = async (w: LuckWheelView) => {
    setBusy(true);
    try {
      await adminLuckApi.updateWheel(w.id, { published: !w.published });
      notify(
        isAr
          ? w.published
            ? `تم إيقاف العجلة: ${w.title.ar}`
            : `تم نشر العجلة: ${w.title.ar}`
          : w.published
            ? `Paused wheel: ${w.title.en}`
            : `Published wheel: ${w.title.en}`,
        'ok',
      );
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateWheel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nwTitleAr.trim() || !nwTitleEn.trim()) return;
    setBusy(true);
    try {
      const res = await adminLuckApi.createWheel({
        category: nwCategory,
        title: { ar: nwTitleAr.trim(), en: nwTitleEn.trim() },
        subtitle: { ar: 'عجلة مخصصة من الإدارة', en: 'Custom Admin Wheel' },
        description: { ar: 'تم إنشاؤها من لوحة التحكم.', en: 'Created from God Admin.' },
        singleSpinPriceGems: Number(nwSingle) || 50,
        tenPlusOnePriceGems: Number(nwTen) || 450,
        ticketPriceGems: Number(nwTicket) || 50,
        discountPercent: Math.min(90, Math.max(0, Number(nwDiscount) || 0)),
        pityGuaranteedAt: Math.max(5, Number(nwPity) || 50),
        published: true,
      });
      setNwTitleAr('');
      setNwTitleEn('');
      setShowNewWheel(false);
      setSelectedWheelId(res.wheel.id);
      notify(isAr ? 'تم إنشاء العجلة الجديدة بنجاح!' : 'New wheel created!', 'ok');
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Create failed', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleAddReward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWheel || !nrNameAr.trim() || !nrNameEn.trim()) return;
    setBusy(true);
    try {
      const rewardType =
        nrSlot === 'token'
          ? 'token'
          : nrSlot === 'evo_mat'
            ? 'evo_material'
            : nrSlot === 'ticket'
              ? 'ticket'
              : nrSlot === 'coins'
                ? 'coins'
                : 'cosmetic';
      await adminLuckApi.addReward({
        wheelId: activeWheel.id,
        name: { ar: nrNameAr.trim(), en: nrNameEn.trim() },
        description: { ar: nrNameAr.trim(), en: nrNameEn.trim() },
        rewardType,
        slot: nrSlot,
        cosmeticId: nrCosmeticId.trim() || undefined,
        previewSkinId: nrPreviewSkinId.trim() || undefined,
        imageUrl: nrImageUrl.trim() || undefined,
        rarity: nrRarity,
        amount: Math.max(1, Number(nrAmount) || 1),
        weight: Math.max(1, Number(nrWeight) || 10),
        duplicateTokens: Math.max(0, Number(nrDupTokens) || 0),
        accentColor: RARITY_META[nrRarity].border,
        isGrandPrize: nrGrand,
        enabled: true,
      });
      setNrNameAr('');
      setNrNameEn('');
      setNrCosmeticId('');
      setNrPreviewSkinId('');
      setNrImageUrl('');
      setNrGrand(false);
      notify(isAr ? 'تمت إضافة الجائزة بنجاح!' : 'Reward added!', 'ok');
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Add reward failed', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveReward = async (r: LuckRewardView) => {
    const d = rewardDrafts[r.id];
    if (!d) return;
    setBusy(true);
    try {
      await adminLuckApi.updateReward(r.id, {
        weight: Math.max(0, Number(d.weight) || 0),
        duplicateTokens: Math.max(0, Number(d.duplicateTokens) || 0),
        rarity: d.rarity,
        enabled: d.enabled,
        isGrandPrize: d.isGrandPrize,
      });
      notify(isAr ? `تم تحديث ${r.name.ar}` : `Updated ${r.name.en}`, 'ok');
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteReward = (r: LuckRewardView) => {
    askConfirm({
      title: isAr ? 'حذف الجائزة' : 'Delete Reward',
      description: isAr
        ? `هل أنت متأكد من حذف "${r.name.ar}" من العجلة؟`
        : `Delete "${r.name.en}" from this wheel?`,
      confirmLabel: isAr ? 'حذف' : 'Delete',
      danger: true,
      onConfirm: async () => {
        await adminLuckApi.deleteReward(r.id);
        notify(isAr ? 'تم حذف الجائزة' : 'Reward deleted', 'ok');
        await refresh();
      },
    });
  };

  const handleSaveEvent = async (ev: LuckEventView) => {
    const d = eventDrafts[ev.id];
    if (!d) return;
    setBusy(true);
    try {
      await adminLuckApi.saveEvent({
        id: ev.id,
        title: { ar: d.titleAr, en: d.titleEn },
        startDate: new Date(`${d.startDate}T00:00:00.000Z`).toISOString(),
        endDate: new Date(`${d.endDate}T23:59:59.000Z`).toISOString(),
        discountPercent: Math.min(90, Math.max(0, Number(d.discountPercent) || 0)),
        active: d.active,
      });
      notify(isAr ? `تم تحديث الفعالية: ${d.titleAr}` : `Saved event: ${d.titleEn}`, 'ok');
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Event save failed', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!neTitleAr.trim() || !neTitleEn.trim()) return;
    setBusy(true);
    try {
      await adminLuckApi.saveEvent({
        title: { ar: neTitleAr.trim(), en: neTitleEn.trim() },
        subtitle: { ar: 'فعالية حظ محدودة الوقت', en: 'Limited-Time Luck Event' },
        description: { ar: 'تم إنشاؤها من لوحة التحكم.', en: 'Created from God Admin.' },
        wheelId: neWheelId,
        bannerKey: 'neon_arena',
        accentColor: '#10b981',
        startDate: new Date(`${neStart}T00:00:00.000Z`).toISOString(),
        endDate: new Date(`${neEnd}T23:59:59.000Z`).toISOString(),
        discountPercent: Math.min(90, Math.max(0, Number(neDiscount) || 0)),
        active: true,
      });
      setNeTitleAr('');
      setNeTitleEn('');
      setShowNewEvent(false);
      notify(isAr ? 'تم إنشاء الفعالية!' : 'Event created!', 'ok');
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Create event failed', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveExchange = async (id: string) => {
    const d = exchangeDrafts[id];
    if (!d) return;
    setBusy(true);
    try {
      await adminLuckApi.updateExchangeItem(id, {
        tokenPrice: Math.max(1, Number(d.tokenPrice) || 1),
        enabled: d.enabled,
      });
      notify(isAr ? 'تم تحديث عنصر الاستبدال' : 'Exchange item updated', 'ok');
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleGrantPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    const pid = grantPlayerId.trim();
    if (!pid || !grantReason.trim()) {
      notify(isAr ? 'أدخل معرّف اللاعب وسبب التعديل' : 'Enter player ID and reason', 'err');
      return;
    }
    setBusy(true);
    try {
      const res = await adminLuckApi.adjustPlayer({
        playerId: pid,
        tokensDelta: Number(grantTokens) || 0,
        ticketsDelta: Number(grantTickets) || 0,
        evoDelta: Number(grantEvo) || 0,
        reason: grantReason.trim(),
      });
      notify(
        isAr
          ? `تم التحديث — التوكنات: ${res.profile.exchangeTokens} | التذاكر: ${res.profile.freeTickets} | EVO: ${res.profile.evoMaterials}`
          : `Updated — Tokens: ${res.profile.exchangeTokens} | Tickets: ${res.profile.freeTickets} | EVO: ${res.profile.evoMaterials}`,
        'ok',
      );
      setGrantTokens(0);
      setGrantTickets(0);
      setGrantEvo(0);
      setGrantReason('');
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Grant failed', 'err');
    } finally {
      setBusy(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="p-8 text-center text-emerald-300 text-sm">
        {isAr ? 'جاري تحميل إدارة YOS LUCK ROYALE...' : 'Loading Luck Royale Manager...'}
      </div>
    );
  }

  const tabs: Array<{ id: SubTab; ar: string; en: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'wheels', ar: 'العجلات والأسعار', en: 'Wheels & Pricing', icon: Sparkles },
    { id: 'rewards', ar: 'الجوائز والاحتمالات', en: 'Rewards & Odds', icon: Coins },
    { id: 'events', ar: 'الفعاليات', en: 'Events', icon: Calendar },
    { id: 'exchange', ar: 'مركز الاستبدال', en: 'Exchange Store', icon: ShoppingBag },
    { id: 'grant', ar: 'رصيد اللاعبين', en: 'Player Grant', icon: UserPlus },
    { id: 'logs', ar: 'سجل السحوبات', en: 'Spin & Gem Logs', icon: History },
  ];

  return (
    <div className="space-y-6 text-xs">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        {[
          [isAr ? 'العجلات' : 'Wheels', `${data.stats.publishedWheels}/${data.stats.totalWheels}`, 'text-emerald-300'],
          [isAr ? 'الجوائز' : 'Rewards', data.stats.totalRewards, 'text-white'],
          [isAr ? 'إجمالي السحوبات' : 'Total Spins', data.stats.totalSpins.toLocaleString(), 'text-sky-300'],
          [isAr ? 'طلبات السحب' : 'Spin Orders', data.stats.totalSpinOrders.toLocaleString(), 'text-indigo-300'],
          [isAr ? 'الجواهر المصروفة' : 'Gems Spent', data.stats.totalGemsSpent.toLocaleString(), 'text-amber-300'],
          [isAr ? 'دروبات ميثيك' : 'Mythic Drops', data.stats.mythicDrops.toLocaleString(), 'text-pink-300'],
          [isAr ? 'فعاليات نشطة' : 'Live Events', data.stats.activeEvents, 'text-emerald-300'],
          [isAr ? 'توكنات متداولة' : 'Tokens Pool', data.stats.totalTokensInCirculation.toLocaleString(), 'text-teal-300'],
        ].map(([label, val, tone]) => (
          <div key={String(label)} className="p-3 rounded-2xl bg-[#0b1310] border border-emerald-500/25">
            <div className="text-[10px] text-slate-400 truncate">{label}</div>
            <div className={`font-num font-black text-lg mt-1 ${tone}`}>{val}</div>
          </div>
        ))}
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-3 py-2 rounded-xl font-bold flex items-center gap-1.5 transition ${
                  active
                    ? 'bg-emerald-500 text-[#04110b] shadow-lg shadow-emerald-500/20'
                    : 'bg-[#0d111a] border border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{isAr ? t.ar : t.en}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={busy}
          className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
          <span>{isAr ? 'تحديث' : 'Refresh'}</span>
        </button>
      </div>

      {/* TAB 1: WHEELS & PRICING */}
      {subTab === 'wheels' && (
        <AdminCard
          title={isAr ? 'إدارة العجلات والأسعار والضمان (Pity)' : 'Wheels, Pricing & Pity Controls'}
          right={
            <button
              type="button"
              onClick={() => setShowNewWheel((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-emerald-500 text-[#04110b] font-black flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? 'عجلة جديدة' : 'New Wheel'}</span>
            </button>
          }
        >
          {showNewWheel && (
            <form onSubmit={handleCreateWheel} className="mb-4 p-4 rounded-xl bg-[#070f0c] border border-emerald-500/35 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                value={nwTitleAr}
                onChange={(e) => setNwTitleAr(e.target.value)}
                placeholder={isAr ? 'اسم العجلة (عربي)' : 'Title AR'}
                required
                className="px-3 py-2 rounded-lg bg-[#05080b] border border-white/15 text-white"
              />
              <input
                value={nwTitleEn}
                onChange={(e) => setNwTitleEn(e.target.value)}
                placeholder="Title EN"
                required
                className="px-3 py-2 rounded-lg bg-[#05080b] border border-white/15 text-white"
              />
              <select
                value={nwCategory}
                onChange={(e) => setNwCategory(e.target.value as LuckCategoryId)}
                className="px-3 py-2 rounded-lg bg-[#05080b] border border-white/15 text-white"
              >
                {CATEGORY_LIST.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isAr ? c.ar : c.en}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={0}
                value={nwSingle}
                onChange={(e) => setNwSingle(Number(e.target.value))}
                placeholder="1 Spin Gems"
                className="px-3 py-2 rounded-lg bg-[#05080b] border border-white/15 text-white font-mono"
              />
              <input
                type="number"
                min={0}
                value={nwTen}
                onChange={(e) => setNwTen(Number(e.target.value))}
                placeholder="10+1 Gems"
                className="px-3 py-2 rounded-lg bg-[#05080b] border border-white/15 text-white font-mono"
              />
              <input
                type="number"
                min={0}
                value={nwTicket}
                onChange={(e) => setNwTicket(Number(e.target.value))}
                placeholder="Ticket Gems"
                className="px-3 py-2 rounded-lg bg-[#05080b] border border-white/15 text-white font-mono"
              />
              <input
                type="number"
                min={0}
                max={90}
                value={nwDiscount}
                onChange={(e) => setNwDiscount(Number(e.target.value))}
                placeholder="Discount %"
                className="px-3 py-2 rounded-lg bg-[#05080b] border border-white/15 text-white font-mono"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  min={5}
                  value={nwPity}
                  onChange={(e) => setNwPity(Number(e.target.value))}
                  placeholder="Pity"
                  className="flex-1 px-3 py-2 rounded-lg bg-[#05080b] border border-white/15 text-white font-mono"
                />
                <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-emerald-500 text-[#04110b] font-black">
                  {isAr ? 'إنشاء' : 'Create'}
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {data.wheels.map((w) => {
              const d = wheelDraft[w.id];
              if (!d) return null;
              return (
                <div key={w.id} className="p-3.5 rounded-xl bg-[#07090f] border border-white/10 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: w.accentColor }} />
                      <span className="font-black text-sm text-white">{isAr ? w.title.ar : w.title.en}</span>
                      <span className="font-mono text-[10px] text-slate-400">({w.id})</span>
                      <StatusBadge tone={w.published ? 'emerald' : 'amber'} label={w.published ? 'LIVE' : 'PAUSED'} />
                      <span className="text-[11px] text-slate-400">
                        {w.rewards.length} {isAr ? 'جائزة' : 'rewards'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedWheelId(w.id);
                          setSubTab('rewards');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold"
                      >
                        {isAr ? 'تعديل الجوائز' : 'Edit Rewards'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleWheelPublish(w)}
                        className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold flex items-center gap-1"
                      >
                        {w.published ? <EyeOff className="w-3.5 h-3.5 text-amber-300" /> : <Eye className="w-3.5 h-3.5 text-emerald-300" />}
                        <span>{w.published ? (isAr ? 'إيقاف' : 'Pause') : (isAr ? 'نشر' : 'Publish')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveWheel(w)}
                        disabled={busy}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500 text-[#04110b] font-black flex items-center gap-1"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{isAr ? 'حفظ' : 'Save'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-400">{isAr ? 'سعر 1 سحب' : '1 Spin Gems'}</span>
                      <input
                        type="number"
                        min={0}
                        value={d.singleSpinPriceGems}
                        onChange={(e) => setWheelDraft((prev) => ({ ...prev, [w.id]: { ...d, singleSpinPriceGems: Number(e.target.value) } }))}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 font-mono text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-400">{isAr ? 'سعر 10+1' : '10+1 Gems'}</span>
                      <input
                        type="number"
                        min={0}
                        value={d.tenPlusOnePriceGems}
                        onChange={(e) => setWheelDraft((prev) => ({ ...prev, [w.id]: { ...d, tenPlusOnePriceGems: Number(e.target.value) } }))}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 font-mono text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-400">{isAr ? 'سعر التذكرة' : 'Ticket Gems'}</span>
                      <input
                        type="number"
                        min={0}
                        value={d.ticketPriceGems}
                        onChange={(e) => setWheelDraft((prev) => ({ ...prev, [w.id]: { ...d, ticketPriceGems: Number(e.target.value) } }))}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 font-mono text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-400">{isAr ? 'الخصم %' : 'Discount %'}</span>
                      <input
                        type="number"
                        min={0}
                        max={90}
                        value={d.discountPercent}
                        onChange={(e) => setWheelDraft((prev) => ({ ...prev, [w.id]: { ...d, discountPercent: Number(e.target.value) } }))}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 font-mono text-emerald-300"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-400">{isAr ? 'ضمان Pity' : 'Pity At'}</span>
                      <input
                        type="number"
                        min={5}
                        value={d.pityGuaranteedAt}
                        onChange={(e) => setWheelDraft((prev) => ({ ...prev, [w.id]: { ...d, pityGuaranteedAt: Number(e.target.value) } }))}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 font-mono text-amber-300"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-400">{isAr ? 'مكافأة لكل 10' : 'Bonus / 10'}</span>
                      <input
                        type="number"
                        min={0}
                        max={5}
                        value={d.bonusPerTenSpins}
                        onChange={(e) => setWheelDraft((prev) => ({ ...prev, [w.id]: { ...d, bonusPerTenSpins: Number(e.target.value) } }))}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 font-mono text-white"
                      />
                    </label>
                    <label className="flex items-center gap-2 pt-4 text-slate-200 font-bold">
                      <input
                        type="checkbox"
                        checked={d.allowFreeSpin}
                        onChange={(e) => setWheelDraft((prev) => ({ ...prev, [w.id]: { ...d, allowFreeSpin: e.target.checked } }))}
                      />
                      <span>{isAr ? 'سحب مجاني' : 'Free Spin'}</span>
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </AdminCard>
      )}

      {/* TAB 2: REWARDS & ODDS */}
      {subTab === 'rewards' && activeWheel && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {data.wheels.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setSelectedWheelId(w.id)}
                className={`px-3 py-1.5 rounded-lg font-bold border transition ${
                  w.id === activeWheel.id
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-[#0d111a] border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                {isAr ? w.title.ar : w.title.en}
              </button>
            ))}
          </div>

          <AdminCard title={isAr ? `إضافة جائزة إلى: ${activeWheel.title.ar}` : `Add Reward to: ${activeWheel.title.en}`}>
            <form onSubmit={handleAddReward} className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 items-end">
              <input
                value={nrNameAr}
                onChange={(e) => setNrNameAr(e.target.value)}
                placeholder={isAr ? 'الاسم عربي' : 'Name AR'}
                required
                className="px-2.5 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white"
              />
              <input
                value={nrNameEn}
                onChange={(e) => setNrNameEn(e.target.value)}
                placeholder="Name EN"
                required
                className="px-2.5 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white"
              />
              <select
                value={nrSlot}
                onChange={(e) => setNrSlot(e.target.value as LuckRewardView['slot'])}
                className="px-2.5 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white"
              >
                {SLOT_LIST.map((s) => (
                  <option key={s} value={s}>
                    {s.toUpperCase()}
                  </option>
                ))}
              </select>
              <select
                value={nrRarity}
                onChange={(e) => setNrRarity(e.target.value as LuckRarity)}
                className="px-2.5 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white"
              >
                {RARITY_LIST.map((r) => (
                  <option key={r} value={r}>
                    {RARITY_META[r][lang]}
                  </option>
                ))}
              </select>
              <input
                value={nrCosmeticId}
                onChange={(e) => setNrCosmeticId(e.target.value)}
                placeholder="cosmeticId (optional)"
                className="px-2.5 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white font-mono"
              />
              <input
                value={nrPreviewSkinId}
                onChange={(e) => setNrPreviewSkinId(e.target.value)}
                placeholder="previewSkinId"
                className="px-2.5 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white font-mono"
              />
              <input
                value={nrImageUrl}
                onChange={(e) => setNrImageUrl(e.target.value)}
                placeholder="imageUrl (optional)"
                className="px-2.5 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white col-span-2"
              />
              <input
                type="number"
                min={1}
                value={nrAmount}
                onChange={(e) => setNrAmount(Number(e.target.value))}
                placeholder="Amount"
                className="px-2.5 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white font-mono"
              />
              <input
                type="number"
                min={1}
                value={nrWeight}
                onChange={(e) => setNrWeight(Number(e.target.value))}
                placeholder="Weight"
                className="px-2.5 py-2 rounded-lg bg-[#07090f] border border-white/15 text-emerald-300 font-mono"
              />
              <input
                type="number"
                min={0}
                value={nrDupTokens}
                onChange={(e) => setNrDupTokens(Number(e.target.value))}
                placeholder="Dup Tokens"
                className="px-2.5 py-2 rounded-lg bg-[#07090f] border border-white/15 text-amber-300 font-mono"
              />
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1 text-[11px] font-bold text-amber-300 whitespace-nowrap">
                  <input type="checkbox" checked={nrGrand} onChange={(e) => setNrGrand(e.target.checked)} />
                  <span>{isAr ? 'كبرى' : 'Grand'}</span>
                </label>
                <button type="submit" disabled={busy} className="flex-1 py-2 rounded-lg bg-emerald-500 text-[#04110b] font-black">
                  <Plus className="w-3.5 h-3.5 inline me-1" />
                  {isAr ? 'إضافة' : 'Add'}
                </button>
              </div>
            </form>
          </AdminCard>

          <AdminCard
            title={isAr ? `جدول الاحتمالات الشفاف (${activeWheel.rewards.length})` : `Transparent Odds Table (${activeWheel.rewards.length})`}
            right={
              <span className="font-mono text-[11px] text-emerald-300">
                {isAr ? 'مجموع الأوزان:' : 'Total Weight:'} {activeWheelTotalWeight}
              </span>
            }
          >
            <div className="overflow-x-auto yos-scroll">
              <table className="w-full text-start border-collapse">
                <thead>
                  <tr className="text-slate-400 border-b border-white/10 text-[11px]">
                    <th className="py-2 px-2 text-start">#</th>
                    <th className="py-2 px-2 text-start">{isAr ? 'الجائزة' : 'Reward'}</th>
                    <th className="py-2 px-2 text-start">{isAr ? 'الندرة' : 'Rarity'}</th>
                    <th className="py-2 px-2 text-start">{isAr ? 'الوزن' : 'Weight'}</th>
                    <th className="py-2 px-2 text-start">{isAr ? 'النسبة الحقيقية' : 'Live %'}</th>
                    <th className="py-2 px-2 text-start">{isAr ? 'توكن التكرار' : 'Dup Tokens'}</th>
                    <th className="py-2 px-2 text-start">{isAr ? 'مفعّلة / كبرى' : 'On / Grand'}</th>
                    <th className="py-2 px-2 text-end">{isAr ? 'إجراء' : 'Action'}</th>
                  </tr>
                </thead>
                <tbody>
                  {activeWheel.rewards.map((r) => {
                    const d = rewardDrafts[r.id];
                    if (!d) return null;
                    const livePct =
                      d.enabled && activeWheelTotalWeight > 0
                        ? ((Math.max(0, d.weight) / activeWheelTotalWeight) * 100).toFixed(2)
                        : '0.00';
                    return (
                      <tr key={r.id} className="border-b border-white/5 hover:bg-white/5">
                        <td className="py-2 px-2 font-mono text-slate-400">{r.sectorIndex + 1}</td>
                        <td className="py-2 px-2">
                          <div className="font-bold text-white">{isAr ? r.name.ar : r.name.en}</div>
                          <div className="font-mono text-[10px] text-slate-400">
                            {r.slot} · ×{r.amount} {r.cosmeticId ? `· ${r.cosmeticId}` : ''}
                          </div>
                        </td>
                        <td className="py-2 px-2">
                          <select
                            value={d.rarity}
                            onChange={(e) => setRewardDrafts((prev) => ({ ...prev, [r.id]: { ...d, rarity: e.target.value as LuckRarity } }))}
                            className="px-2 py-1 rounded bg-[#07090f] border border-white/15 font-bold"
                            style={{ color: RARITY_META[d.rarity].color }}
                          >
                            {RARITY_LIST.map((rk) => (
                              <option key={rk} value={rk}>
                                {RARITY_META[rk][lang]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min={0}
                            value={d.weight}
                            onChange={(e) => setRewardDrafts((prev) => ({ ...prev, [r.id]: { ...d, weight: Number(e.target.value) } }))}
                            className="w-20 px-2 py-1 rounded bg-[#07090f] border border-white/15 font-mono text-white"
                          />
                        </td>
                        <td className="py-2 px-2 font-mono font-black text-emerald-300">{livePct}%</td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min={0}
                            value={d.duplicateTokens}
                            onChange={(e) => setRewardDrafts((prev) => ({ ...prev, [r.id]: { ...d, duplicateTokens: Number(e.target.value) } }))}
                            className="w-20 px-2 py-1 rounded bg-[#07090f] border border-white/15 font-mono text-amber-300"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={d.enabled}
                              title="Enabled"
                              onChange={(e) => setRewardDrafts((prev) => ({ ...prev, [r.id]: { ...d, enabled: e.target.checked } }))}
                            />
                            <input
                              type="checkbox"
                              checked={d.isGrandPrize}
                              title="Grand Prize"
                              onChange={(e) => setRewardDrafts((prev) => ({ ...prev, [r.id]: { ...d, isGrandPrize: e.target.checked } }))}
                            />
                          </div>
                        </td>
                        <td className="py-2 px-2 text-end whitespace-nowrap space-x-1 rtl:space-x-reverse">
                          <button
                            type="button"
                            onClick={() => void handleSaveReward(r)}
                            className="px-2 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 font-bold"
                          >
                            <Save className="w-3.5 h-3.5 inline" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteReward(r)}
                            className="px-2 py-1 rounded bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 font-bold"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </AdminCard>
        </div>
      )}

      {/* TAB 3: EVENTS */}
      {subTab === 'events' && (
        <AdminCard
          title={isAr ? 'إدارة فعاليات الحظ المحدودة الوقت' : 'Limited-Time Luck Events'}
          right={
            <button
              type="button"
              onClick={() => setShowNewEvent((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-emerald-500 text-[#04110b] font-black flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? 'فعالية جديدة' : 'New Event'}</span>
            </button>
          }
        >
          {showNewEvent && (
            <form onSubmit={handleCreateEvent} className="mb-4 p-4 rounded-xl bg-[#070f0c] border border-emerald-500/35 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <input value={neTitleAr} onChange={(e) => setNeTitleAr(e.target.value)} placeholder="Title AR" required className="px-2.5 py-2 rounded-lg bg-[#05080b] border border-white/15 text-white" />
              <input value={neTitleEn} onChange={(e) => setNeTitleEn(e.target.value)} placeholder="Title EN" required className="px-2.5 py-2 rounded-lg bg-[#05080b] border border-white/15 text-white" />
              <select value={neWheelId} onChange={(e) => setNeWheelId(e.target.value)} className="px-2.5 py-2 rounded-lg bg-[#05080b] border border-white/15 text-white">
                {data.wheels.map((w) => (
                  <option key={w.id} value={w.id}>{isAr ? w.title.ar : w.title.en}</option>
                ))}
              </select>
              <input type="date" value={neStart} onChange={(e) => setNeStart(e.target.value)} className="px-2.5 py-2 rounded-lg bg-[#05080b] border border-white/15 text-white" />
              <input type="date" value={neEnd} onChange={(e) => setNeEnd(e.target.value)} className="px-2.5 py-2 rounded-lg bg-[#05080b] border border-white/15 text-white" />
              <div className="flex gap-2">
                <input type="number" min={0} max={90} value={neDiscount} onChange={(e) => setNeDiscount(Number(e.target.value))} placeholder="%" className="w-16 px-2 py-2 rounded-lg bg-[#05080b] border border-white/15 font-mono text-white" />
                <button type="submit" disabled={busy} className="flex-1 rounded-lg bg-emerald-500 text-[#04110b] font-black">{isAr ? 'إنشاء' : 'Add'}</button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {data.events.map((ev) => {
              const d = eventDrafts[ev.id];
              if (!d) return null;
              return (
                <div key={ev.id} className="p-3.5 rounded-xl bg-[#07090f] border border-white/10 grid grid-cols-1 md:grid-cols-6 gap-2.5 items-center">
                  <div className="md:col-span-2 space-y-1">
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        tone={ev.isLive ? 'emerald' : ev.isExpired ? 'rose' : 'amber'}
                        label={ev.isLive ? 'LIVE' : ev.isExpired ? 'EXPIRED' : 'PAUSED'}
                      />
                      <span className="font-mono text-[10px] text-slate-400">{ev.wheelId}</span>
                    </div>
                    <input
                      value={d.titleAr}
                      onChange={(e) => setEventDrafts((prev) => ({ ...prev, [ev.id]: { ...d, titleAr: e.target.value } }))}
                      className="w-full px-2.5 py-1.5 rounded bg-[#0d111a] border border-white/15 text-white font-bold"
                    />
                    <input
                      value={d.titleEn}
                      onChange={(e) => setEventDrafts((prev) => ({ ...prev, [ev.id]: { ...d, titleEn: e.target.value } }))}
                      className="w-full px-2.5 py-1 rounded bg-[#0d111a] border border-white/10 text-slate-300 text-[11px]"
                    />
                  </div>
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400">{isAr ? 'البداية' : 'Start'}</span>
                    <input type="date" value={d.startDate} onChange={(e) => setEventDrafts((prev) => ({ ...prev, [ev.id]: { ...d, startDate: e.target.value } }))} className="w-full px-2 py-1.5 rounded bg-[#0d111a] border border-white/15 text-white" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400">{isAr ? 'النهاية' : 'End'}</span>
                    <input type="date" value={d.endDate} onChange={(e) => setEventDrafts((prev) => ({ ...prev, [ev.id]: { ...d, endDate: e.target.value } }))} className="w-full px-2 py-1.5 rounded bg-[#0d111a] border border-white/15 text-white" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400">{isAr ? 'الخصم %' : 'Discount %'}</span>
                    <input type="number" min={0} max={90} value={d.discountPercent} onChange={(e) => setEventDrafts((prev) => ({ ...prev, [ev.id]: { ...d, discountPercent: Number(e.target.value) } }))} className="w-full px-2 py-1.5 rounded bg-[#0d111a] border border-white/15 font-mono text-emerald-300" />
                  </label>
                  <div className="flex items-center justify-end gap-2">
                    <label className="flex items-center gap-1 text-slate-200 font-bold">
                      <input type="checkbox" checked={d.active} onChange={(e) => setEventDrafts((prev) => ({ ...prev, [ev.id]: { ...d, active: e.target.checked } }))} />
                      <span>{isAr ? 'نشطة' : 'On'}</span>
                    </label>
                    <button type="button" onClick={() => void handleSaveEvent(ev)} className="px-3 py-1.5 rounded-lg bg-emerald-500 text-[#04110b] font-black">
                      <Save className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </AdminCard>
      )}

      {/* TAB 4: EXCHANGE STORE */}
      {subTab === 'exchange' && (
        <AdminCard title={isAr ? 'أسعار متجر الاستبدال (YOS TOKENS)' : 'Exchange Center Prices (YOS TOKENS)'}>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.exchangeCatalog.map((item) => {
              const d = exchangeDrafts[item.id];
              if (!d) return null;
              return (
                <div key={item.id} className="p-3 rounded-xl bg-[#07090f] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white truncate">{isAr ? item.name.ar : item.name.en}</span>
                    <span className="text-[10px] font-black uppercase" style={{ color: RARITY_META[item.rarity].color }}>
                      {RARITY_META[item.rarity][lang]}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      value={d.tokenPrice}
                      onChange={(e) => setExchangeDrafts((prev) => ({ ...prev, [item.id]: { ...d, tokenPrice: Number(e.target.value) } }))}
                      className="flex-1 px-2.5 py-1.5 rounded bg-[#0d111a] border border-white/15 font-mono text-amber-300"
                    />
                    <label className="flex items-center gap-1 font-bold text-slate-300">
                      <input type="checkbox" checked={d.enabled} onChange={(e) => setExchangeDrafts((prev) => ({ ...prev, [item.id]: { ...d, enabled: e.target.checked } }))} />
                      <span>{isAr ? 'مفعّل' : 'On'}</span>
                    </label>
                    <button type="button" onClick={() => void handleSaveExchange(item.id)} className="px-3 py-1.5 rounded-lg bg-emerald-500 text-[#04110b] font-black">
                      <Save className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </AdminCard>
      )}

      {/* TAB 5: PLAYER GRANT */}
      {subTab === 'grant' && (
        <AdminCard title={isAr ? 'تعديل توكنات / تذاكر / مواد EVO للاعب' : 'Adjust Player Tokens, Tickets & EVO Materials'}>
          <form onSubmit={handleGrantPlayer} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <label className="space-y-1">
              <span className="text-[10px] text-slate-400 font-bold">{isAr ? 'معرّف اللاعب (Player ID)' : 'Player ID'}</span>
              <input value={grantPlayerId} onChange={(e) => setGrantPlayerId(e.target.value)} required placeholder="yos_..." className="w-full px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 font-mono text-white" />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] text-slate-400 font-bold">{isAr ? 'تغيير التوكنات (+/-)' : 'Tokens Delta'}</span>
              <input type="number" value={grantTokens} onChange={(e) => setGrantTokens(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 font-mono text-emerald-300" />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] text-slate-400 font-bold">{isAr ? 'تغيير التذاكر (+/-)' : 'Tickets Delta'}</span>
              <input type="number" value={grantTickets} onChange={(e) => setGrantTickets(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 font-mono text-sky-300" />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] text-slate-400 font-bold">{isAr ? 'تغيير بلورات EVO (+/-)' : 'EVO Materials Delta'}</span>
              <input type="number" value={grantEvo} onChange={(e) => setGrantEvo(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 font-mono text-amber-300" />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] text-slate-400 font-bold">{isAr ? 'السبب (إلزامي)' : 'Reason (Required)'}</span>
              <input value={grantReason} onChange={(e) => setGrantReason(e.target.value)} required placeholder={isAr ? 'مكافأة فعالية' : 'Event compensation'} className="w-full px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white" />
            </label>
            <div className="sm:col-span-2 lg:col-span-5 flex justify-end">
              <button type="submit" disabled={busy} className="px-5 py-2.5 rounded-xl bg-emerald-500 text-[#04110b] font-black">
                {isAr ? 'تطبيق التعديل وتسجيله في التدقيق' : 'Apply & Audit Grant'}
              </button>
            </div>
          </form>
        </AdminCard>
      )}

      {/* TAB 6: LOGS */}
      {subTab === 'logs' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <AdminCard title={isAr ? `أحدث الجوائز (${data.recentHistory.length})` : `Recent Reward Drops (${data.recentHistory.length})`}>
            <div className="space-y-1.5 max-h-[420px] overflow-y-auto yos-scroll">
              {data.recentHistory.length === 0 ? (
                <div className="text-slate-400 py-4 text-center">{isAr ? 'لا توجد سحوبات بعد' : 'No drops yet'}</div>
              ) : (
                data.recentHistory.map((h) => (
                  <div key={h.id} className="p-2.5 rounded-xl bg-[#07090f] border border-white/8 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold truncate" style={{ color: RARITY_META[h.rarity].color }}>
                        {isAr ? h.rewardName.ar : h.rewardName.en}
                        {h.wasDuplicate && <span className="text-amber-300 ms-1">(+{h.tokensEarned} TOK)</span>}
                      </div>
                      <div className="font-mono text-[10px] text-slate-400 truncate">
                        {h.playerId} · {h.wheelId} {h.usedFreeSpin ? '· FREE' : ''}
                      </div>
                    </div>
                    <span className="font-mono text-[10px] text-slate-500 shrink-0">{h.createdAt.slice(5, 19).replace('T', ' ')}</span>
                  </div>
                ))
              )}
            </div>
          </AdminCard>

          <AdminCard title={isAr ? `سجل التوكنات والاستبدال (${data.recentExchangeTx.length})` : `Exchange & Token Ledger (${data.recentExchangeTx.length})`}>
            <div className="space-y-1.5 max-h-[420px] overflow-y-auto yos-scroll">
              {data.recentExchangeTx.length === 0 ? (
                <div className="text-slate-400 py-4 text-center">{isAr ? 'لا توجد معاملات بعد' : 'No transactions yet'}</div>
              ) : (
                data.recentExchangeTx.map((tx) => (
                  <div key={tx.id} className="p-2.5 rounded-xl bg-[#07090f] border border-white/8 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">{isAr ? tx.description.ar : tx.description.en}</div>
                      <div className="font-mono text-[10px] text-slate-400 truncate">
                        {tx.playerId} · {tx.kind}
                      </div>
                    </div>
                    <div className="text-end shrink-0">
                      <div className={`font-mono font-black ${tx.tokensDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                        {tx.tokensDelta >= 0 ? `+${tx.tokensDelta}` : tx.tokensDelta} TOK
                      </div>
                      <div className="font-mono text-[10px] text-slate-500">{tx.createdAt.slice(5, 16).replace('T', ' ')}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </AdminCard>
        </div>
      )}
    </div>
  );
};
