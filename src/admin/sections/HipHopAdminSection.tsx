import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Gift,
  KeyRound,
  Mail,
  Power,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Ticket,
  Users,
} from 'lucide-react';
import type { SanitizedStaff } from '../adminApi';
import { AdminCard, StatusBadge, type AdminLang, type ConfirmRequest } from '../adminUi';
import {
  hiphopApi,
  type AdminHipHopOverviewPayload,
  type HipHopStyleId,
} from '../../game/hiphopApi';

export const HipHopAdminSection: React.FC<{
  lang: AdminLang;
  staff: SanitizedStaff;
  notify: (msg: string, tone?: 'ok' | 'err') => void;
  askConfirm: (req: ConfirmRequest) => void;
}> = ({ lang, notify, askConfirm }) => {
  const [data, setData] = useState<AdminHipHopOverviewPayload | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Config inputs
  const [rarityInput, setRarityInput] = useState<'exclusive' | 'mythic' | 'legendary'>('exclusive');
  const [priceInput, setPriceInput] = useState('2800');
  const [shopStartInput, setShopStartInput] = useState('');
  const [shopEndInput, setShopEndInput] = useState('');
  const [bpTierInput, setBpTierInput] = useState('');

  // Grant form
  const [grantPlayerId, setGrantPlayerId] = useState('');
  const [grantMode, setGrantMode] = useState<'full_collection' | 'skin_only'>('full_collection');

  // Code generator form
  const [genGrantMode, setGenGrantMode] = useState<'full_collection' | 'skin_only'>('full_collection');
  const [genPlayerId, setGenPlayerId] = useState('');
  const [genExpiryDays, setGenExpiryDays] = useState(30);
  const [genMaxUses, setGenMaxUses] = useState(1);
  const [genSendMail, setGenSendMail] = useState(true);

  const refresh = useCallback(async () => {
    setBusy(true);
    try {
      const res = await hiphopApi.adminOverview();
      setData(res);
      setRarityInput(res.config.rarity);
      setPriceInput(String(res.config.price));
      setShopStartInput(res.config.shopScheduleStart.slice(0, 10));
      setShopEndInput(res.config.shopScheduleEnd.slice(0, 10));
      setBpTierInput(res.config.battlePassTier ? String(res.config.battlePassTier) : '');
      if (!grantPlayerId && res.ownerTarget?.playerId) {
        setGrantPlayerId(res.ownerTarget.playerId);
      }
      if (!genPlayerId && res.ownerTarget?.playerId) {
        setGenPlayerId(res.ownerTarget.playerId);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load Hip Hop control panel', 'err');
    } finally {
      setBusy(false);
    }
  }, [genPlayerId, grantPlayerId, notify]);

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updatePatch = async (patch: Parameters<typeof hiphopApi.adminUpdateConfig>[0], label: string) => {
    try {
      await hiphopApi.adminUpdateConfig(patch);
      notify(label, 'ok');
      void refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', 'err');
    }
  };

  const toggleStyle = (styleId: HipHopStyleId) => {
    if (!data) return;
    const exists = data.config.enabledStyles.includes(styleId);
    const next = exists
      ? data.config.enabledStyles.filter((s) => s !== styleId)
      : [...data.config.enabledStyles, styleId];
    if (next.length === 0) {
      notify(lang === 'ar' ? 'يجب إبقاء شكل واحد على الأقل مفعلاً.' : 'Keep at least 1 style enabled.', 'err');
      return;
    }
    void updatePatch({ enabledStyles: next }, lang === 'ar' ? 'تم تحديث الأشكال الخمسة' : 'Updated 5 styles');
  };

  const toggleCosmetic = (cosmeticId: string) => {
    if (!data || cosmeticId === 'skin_hiphop_legend') return;
    const exists = data.config.enabledCosmetics.includes(cosmeticId);
    const next = exists
      ? data.config.enabledCosmetics.filter((id) => id !== cosmeticId)
      : [...data.config.enabledCosmetics, cosmeticId];
    void updatePatch({ enabledCosmetics: next }, lang === 'ar' ? 'تم تحديث عناصر المجموعة' : 'Updated collection items');
  };

  const handleDirectGrant = () => {
    const pid = grantPlayerId.trim();
    if (!pid) {
      notify(lang === 'ar' ? 'أدخل معرف اللاعب أولاً.' : 'Enter player ID first.', 'err');
      return;
    }
    askConfirm({
      title: lang === 'ar' ? 'منح YOS HIP HOP LEGEND' : 'Grant YOS HIP HOP LEGEND',
      description:
        lang === 'ar'
          ? `سيتم منح ${grantMode === 'full_collection' ? 'المجموعة الكاملة (7 عناصر)' : 'السكن الأساسي فقط'} إلى الحساب: ${pid}.`
          : `Grant ${grantMode === 'full_collection' ? 'Full 7-Item Collection' : 'Base Skin Only'} to ${pid}.`,
      confirmLabel: lang === 'ar' ? 'تأكيد المنح' : 'Confirm Grant',
      onConfirm: async () => {
        await hiphopApi.adminGrant({ playerId: pid, grantMode });
        notify(lang === 'ar' ? 'تم منح YOS HIP HOP LEGEND بنجاح!' : 'Granted YOS HIP HOP LEGEND!', 'ok');
        void refresh();
      },
    });
  };

  const handleGenerateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await hiphopApi.adminGenerateCode({
        grantMode: genGrantMode,
        assignedPlayerId: genPlayerId.trim() || null,
        expiryDays: genExpiryDays,
        maxUses: genMaxUses,
        sendToPartnerMail: genSendMail,
      });
      notify(
        lang === 'ar'
          ? `تم إصدار كود ${res.code.code}${res.mailed ? ' وإرساله لبريد الشريك' : ''}`
          : `Issued ${res.code.code}${res.mailed ? ' & sent to Partner Mail' : ''}`,
        'ok',
      );
      void refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Code generation failed', 'err');
    }
  };

  const handleCopy = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1500);
  };

  if (!data) {
    return (
      <div className="p-8 text-center text-slate-300 text-sm">
        {lang === 'ar' ? 'جاري تحميل إدارة YOS HIP HOP LEGEND...' : 'Loading YOS HIP HOP LEGEND controls...'}
      </div>
    );
  }

  return (
    <div className="space-y-6 text-xs">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          [lang === 'ar' ? 'المالكون الفعليون' : 'Real Owners', data.stats.realOwners, 'text-amber-300'],
          [lang === 'ar' ? 'الأكواد النشطة' : 'Active Codes', data.stats.activeCodes, 'text-emerald-300'],
          [lang === 'ar' ? 'المستردة' : 'Redeemed', data.stats.redeemedCodes, 'text-purple-300'],
          [lang === 'ar' ? 'المتجر' : 'Shop', data.config.shopPublished ? 'PUBLISHED' : 'HIDDEN', data.config.shopPublished ? 'text-cyan-300' : 'text-slate-400'],
          [lang === 'ar' ? 'Battle Pass' : 'Battle Pass', data.config.battlePassTier ? `TIER #${data.config.battlePassTier}` : 'NONE', 'text-amber-200'],
          [lang === 'ar' ? 'الحالة' : 'Status', data.config.enabled ? 'ENABLED' : 'DISABLED', data.config.enabled ? 'text-emerald-300' : 'text-rose-300'],
        ].map(([label, val, tone]) => (
          <div key={String(label)} className="p-3.5 rounded-2xl bg-[#0d111a] border border-amber-400/25">
            <div className="text-[11px] text-slate-400">{label}</div>
            <div className={`font-num font-black text-xl mt-1 ${tone}`}>{val}</div>
          </div>
        ))}
      </div>

      {/* Master Control + 5 Styles + 7 Collection Items + Shop & BP Sync */}
      <AdminCard
        title={lang === 'ar' ? 'التحكم الكامل في YOS HIP HOP LEGEND' : 'YOS HIP HOP LEGEND — Master Controls'}
        right={
          <button
            type="button"
            onClick={() => void refresh()}
            className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 flex items-center gap-1.5 font-bold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
          </button>
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-3.5">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  void updatePatch(
                    { enabled: !data.config.enabled },
                    data.config.enabled
                      ? lang === 'ar' ? 'تم تعطيل السكن' : 'Skin disabled'
                      : lang === 'ar' ? 'تم تفعيل السكن' : 'Skin enabled',
                  )
                }
                className={`px-3.5 py-2 rounded-xl font-black flex items-center gap-1.5 border ${
                  data.config.enabled
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                    : 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? (data.config.enabled ? 'السكن مفعّل' : 'السكن معطّل') : data.config.enabled ? 'Skin ENABLED' : 'Skin DISABLED'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  void updatePatch(
                    { shopPublished: !data.config.shopPublished },
                    data.config.shopPublished
                      ? lang === 'ar' ? 'تم إخفاء السكن من المتجر' : 'Removed from Shop'
                      : lang === 'ar' ? 'تم نشر السكن في المتجر!' : 'Published in Shop!',
                  )
                }
                className={`px-3.5 py-2 rounded-xl font-black flex items-center gap-1.5 border ${
                  data.config.shopPublished
                    ? 'bg-amber-500/25 border-amber-400/50 text-amber-200'
                    : 'bg-slate-600/20 border-slate-500/40 text-slate-300'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? (data.config.shopPublished ? 'منشور في المتجر' : 'نشر في المتجر') : data.config.shopPublished ? 'Published in Shop' : 'Publish to Shop'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400 font-bold">{lang === 'ar' ? 'الندرة' : 'Rarity'}</span>
                <select
                  value={rarityInput}
                  onChange={(e) => setRarityInput(e.target.value as 'exclusive' | 'mythic' | 'legendary')}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white"
                >
                  <option value="exclusive">ULTRA MYTHIC (Exclusive)</option>
                  <option value="mythic">MYTHIC</option>
                  <option value="legendary">LEGENDARY</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[10px] text-slate-400 font-bold">{lang === 'ar' ? 'السعر (YOS)' : 'Price (YOS)'}</span>
                <input
                  type="number"
                  min={0}
                  max={50000}
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white font-mono"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[10px] text-slate-400 font-bold flex items-center gap-1">
                  <Ticket className="w-3 h-3 text-purple-300" />
                  {lang === 'ar' ? 'مستوى Battle Pass' : 'Battle Pass Tier'}
                </span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  placeholder="1-100 / empty"
                  value={bpTierInput}
                  onChange={(e) => setBpTierInput(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white font-mono"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400 font-bold">{lang === 'ar' ? 'بدء العرض في المتجر' : 'Shop Schedule Start'}</span>
                <input
                  type="date"
                  value={shopStartInput}
                  onChange={(e) => setShopStartInput(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400 font-bold">{lang === 'ar' ? 'نهاية العرض في المتجر' : 'Shop Schedule End'}</span>
                <input
                  type="date"
                  value={shopEndInput}
                  onChange={(e) => setShopEndInput(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  void updatePatch(
                    {
                      rarity: rarityInput,
                      price: Math.max(0, Number(priceInput) || 0),
                      shopScheduleStart: shopStartInput || undefined,
                      shopScheduleEnd: shopEndInput || undefined,
                      battlePassTier: bpTierInput.trim() ? Math.min(100, Math.max(1, Number(bpTierInput) || 100)) : null,
                    },
                    lang === 'ar' ? 'تم حفظ الندرة والسعر والجدولة وBattle Pass' : 'Saved rarity, price, schedule & Battle Pass',
                  )
                }
                className="px-4 py-2 rounded-xl bg-amber-400 text-[#090710] font-black"
              >
                {lang === 'ar' ? 'حفظ ومزامنة المتجر والـ Battle Pass' : 'Save & Sync Shop / Battle Pass'}
              </button>
              {data.config.battlePassTier && (
                <button
                  type="button"
                  onClick={() =>
                    void updatePatch(
                      { battlePassTier: null },
                      lang === 'ar' ? 'تمت إزالة السكن من Battle Pass' : 'Removed from Battle Pass',
                    )
                  }
                  className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 font-bold"
                >
                  {lang === 'ar' ? 'إزالة من BP' : 'Clear BP Tier'}
                </button>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <div className="font-bold text-slate-300 mb-1.5">
                {lang === 'ar' ? 'الأشكال الأسطورية الخمسة:' : '5 Legendary Styles:'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {data.styles.map((s) => {
                  const on = data.config.enabledStyles.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggleStyle(s.id)}
                      className={`px-2.5 py-2 rounded-lg border text-start font-bold flex items-center justify-between gap-2 ${
                        on ? 'bg-purple-500/20 border-purple-400/50 text-white' : 'bg-[#07090f] border-white/10 text-slate-400'
                      }`}
                    >
                      <span className="truncate">{s.name[lang]}</span>
                      <StatusBadge tone={on ? 'emerald' : 'slate'} label={on ? 'ON' : 'OFF'} />
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="font-bold text-slate-300 mb-1.5">
                {lang === 'ar' ? 'عناصر المجموعة الحصرية (7):' : 'Collection Items (7):'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {data.collection.map((c) => {
                  const on = data.config.enabledCosmetics.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={c.id === 'skin_hiphop_legend'}
                      onClick={() => toggleCosmetic(c.id)}
                      className={`px-2 py-1.5 rounded-lg border text-start text-[10px] font-bold flex items-center justify-between gap-1 disabled:opacity-80 ${
                        on ? 'bg-amber-500/15 border-amber-400/45 text-amber-100' : 'bg-[#07090f] border-white/10 text-slate-400'
                      }`}
                    >
                      <span className="truncate">{c.name.en}</span>
                      <span>{on ? '✓' : '—'}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </AdminCard>

      {/* Grant & Secret Code Issuance */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <AdminCard title={lang === 'ar' ? 'منح السكن أو المجموعة للاعب' : 'Grant Skin / Collection to Player'}>
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-[10px] text-slate-400 font-bold">{lang === 'ar' ? 'معرف اللاعب (UID)' : 'Player ID'}</span>
              <input
                list="hiphop-known-players"
                value={grantPlayerId}
                onChange={(e) => setGrantPlayerId(e.target.value)}
                placeholder="Player ID..."
                className="w-full px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white font-mono"
              />
              <datalist id="hiphop-known-players">
                {data.ownerTarget?.playerId && (
                  <option value={data.ownerTarget.playerId}>{data.ownerTarget.displayName} (OWNER)</option>
                )}
                {data.knownPlayers.map((p) => (
                  <option key={p.playerId} value={p.playerId}>{p.displayName}</option>
                ))}
              </datalist>
            </label>
            <div className="flex gap-2">
              <select
                value={grantMode}
                onChange={(e) => setGrantMode(e.target.value as 'full_collection' | 'skin_only')}
                className="flex-1 px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white"
              >
                <option value="full_collection">{lang === 'ar' ? 'المجموعة الكاملة (7 عناصر)' : 'Full Collection (7 items)'}</option>
                <option value="skin_only">{lang === 'ar' ? 'السكن الأساسي فقط' : 'Base Skin Only'}</option>
              </select>
              <button
                type="button"
                onClick={handleDirectGrant}
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-amber-400 to-purple-500 text-[#090710] font-black flex items-center gap-1.5"
              >
                <Gift className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'منح الآن' : 'Grant'}</span>
              </button>
            </div>
          </div>
        </AdminCard>

        <AdminCard title={lang === 'ar' ? 'إصدار كود سري فريد (YHIPHOP-...)' : 'Issue Unique Secret Code (YHIPHOP-...)'}>
          <form onSubmit={handleGenerateCode} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400 font-bold">{lang === 'ar' ? 'تخصيص لحساب (اختياري)' : 'Lock to Account (optional)'}</span>
                <input
                  list="hiphop-known-players"
                  value={genPlayerId}
                  onChange={(e) => setGenPlayerId(e.target.value)}
                  placeholder="PUBLIC if empty"
                  className="w-full px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400 font-bold">{lang === 'ar' ? 'المحتوى' : 'Grant Mode'}</span>
                <select
                  value={genGrantMode}
                  onChange={(e) => setGenGrantMode(e.target.value as 'full_collection' | 'skin_only')}
                  className="w-full px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white"
                >
                  <option value="full_collection">{lang === 'ar' ? 'المجموعة الكاملة (7)' : 'Full Collection (7)'}</option>
                  <option value="skin_only">{lang === 'ar' ? 'السكن فقط' : 'Skin Only'}</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400 font-bold">{lang === 'ar' ? 'الصلاحية (أيام)' : 'Expiry Days'}</span>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={genExpiryDays}
                  onChange={(e) => setGenExpiryDays(Number(e.target.value) || 30)}
                  className="w-full px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400 font-bold">{lang === 'ar' ? 'الحد الأقصى للاستخدام' : 'Max Uses'}</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={genMaxUses}
                  onChange={(e) => setGenMaxUses(Number(e.target.value) || 1)}
                  className="w-full px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white font-mono"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-slate-300 font-bold">
                <input
                  type="checkbox"
                  checked={genSendMail}
                  onChange={(e) => setGenSendMail(e.target.checked)}
                />
                <Mail className="w-3.5 h-3.5 text-amber-300" />
                <span>{lang === 'ar' ? 'إرسال لبريد الشريك' : 'Deliver to Partner Mail'}</span>
              </label>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-black flex items-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'توليد كود فريد' : 'Issue Unique Code'}</span>
              </button>
            </div>
          </form>
        </AdminCard>
      </div>

      {/* Issued Codes Table */}
      <AdminCard title={lang === 'ar' ? `أكواد YOS HIP HOP (${data.codes.length})` : `Issued Hip Hop Codes (${data.codes.length})`}>
        {data.codes.length === 0 ? (
          <div className="text-slate-400 py-4 text-center">
            {lang === 'ar' ? 'لا توجد أكواد صادرة بعد.' : 'No codes issued yet.'}
          </div>
        ) : (
          <div className="overflow-x-auto yos-scroll">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="text-slate-400 border-b border-white/10 text-[11px]">
                  <th className="py-2 px-2 text-start">Code</th>
                  <th className="py-2 px-2 text-start">Mode</th>
                  <th className="py-2 px-2 text-start">Bound Account</th>
                  <th className="py-2 px-2 text-start">Uses</th>
                  <th className="py-2 px-2 text-start">Status</th>
                  <th className="py-2 px-2 text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.codes.map((c) => (
                  <tr key={c.id} className="border-b border-white/5 hover:bg-white/5">
                    <td className="py-2 px-2 font-mono font-bold text-amber-200 whitespace-nowrap">{c.code}</td>
                    <td className="py-2 px-2">{c.grantMode}</td>
                    <td className="py-2 px-2 font-mono text-[10px]">{c.assignedDisplayName || c.assignedPlayerId || 'PUBLIC'}</td>
                    <td className="py-2 px-2 font-mono">{c.usesUsed}/{c.maxUses}</td>
                    <td className="py-2 px-2">
                      <StatusBadge
                        tone={c.status === 'active' ? 'emerald' : c.status === 'redeemed' ? 'purple' : c.status === 'expired' ? 'amber' : 'rose'}
                        label={c.status.toUpperCase()}
                      />
                    </td>
                    <td className="py-2 px-2 text-end whitespace-nowrap space-x-1 rtl:space-x-reverse">
                      <button
                        type="button"
                        onClick={() => handleCopy(c.id, c.code)}
                        className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] font-bold"
                      >
                        {copiedId === c.id ? <Check className="w-3 h-3 inline" /> : <Copy className="w-3 h-3 inline" />}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await hiphopApi.adminToggleCode(c.id, !c.disabled);
                          void refresh();
                        }}
                        className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] font-bold"
                      >
                        {c.disabled ? (lang === 'ar' ? 'تفعيل' : 'Restore') : (lang === 'ar' ? 'إلغاء' : 'Revoke')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>

      {/* Real Owners & Redemptions Log */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <AdminCard
          title={lang === 'ar' ? `عدد المالكين (${data.stats.realOwners})` : `Owners Count (${data.stats.realOwners})`}
          right={<Users className="w-4 h-4 text-amber-300" />}
        >
          {data.owners.length === 0 ? (
            <div className="text-slate-400 text-center py-3">
              {lang === 'ar' ? 'لا يوجد مالكون بعد.' : 'No owners yet.'}
            </div>
          ) : (
            <div className="space-y-1.5">
              {data.owners.map((o) => (
                <div key={o.playerId} className="p-2.5 rounded-xl bg-[#07090f] border border-white/10 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-white">{o.displayName}</div>
                    <div className="font-mono text-[10px] text-slate-400">{o.playerId} · {o.cosmeticIds.length} items</div>
                  </div>
                  <StatusBadge tone="amber" label={o.source.toUpperCase()} />
                </div>
              ))}
            </div>
          )}
        </AdminCard>

        <AdminCard
          title={lang === 'ar' ? `سجل الاستردادات (${data.redemptions.length})` : `Redemption Log (${data.redemptions.length})`}
          right={<ShieldCheck className="w-4 h-4 text-emerald-300" />}
        >
          {data.redemptions.length === 0 ? (
            <div className="text-slate-400 text-center py-3">
              {lang === 'ar' ? 'لا توجد عمليات استرداد مسجلة بعد.' : 'No redemptions recorded yet.'}
            </div>
          ) : (
            <div className="space-y-1.5">
              {data.redemptions.map((r) => (
                <div key={r.id} className="p-2.5 rounded-xl bg-[#07090f] border border-white/10 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-white">{r.displayName}</div>
                    <div className="font-mono text-[10px] text-amber-200">{r.code}</div>
                  </div>
                  <span className="font-mono text-[10px] text-slate-400">{r.redeemedAt.slice(0, 19).replace('T', ' ')}</span>
                </div>
              ))}
            </div>
          )}
        </AdminCard>
      </div>
    </div>
  );
};
