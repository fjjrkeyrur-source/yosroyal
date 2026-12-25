import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Crown,
  Gem,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import {
  adminPrimeApi,
  type AdminEconomyOverview,
  type PrimeTierId,
} from '../../game/primeApi';
import type { SanitizedStaff } from '../adminApi';
import { AdminCard, type AdminLang, type ConfirmRequest } from '../adminUi';

interface Props {
  lang: AdminLang;
  staff: SanitizedStaff;
  notify: (msg: string, tone?: 'ok' | 'err') => void;
  askConfirm: (req: ConfirmRequest | null) => void;
}

type SubTab = 'overview' | 'prime' | 'gems' | 'ledger';

export const PrimeEconomySection: React.FC<Props> = ({ lang, notify, askConfirm }) => {
  const [tab, setTab] = useState<SubTab>('overview');
  const [data, setData] = useState<AdminEconomyOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchId, setSearchId] = useState('');

  // Membership grant controls
  const [targetPlayerId, setTargetPlayerId] = useState('');
  const [memberAction, setMemberAction] = useState<'grant' | 'trial' | 'extend' | 'revoke'>('grant');
  const [memberTier, setMemberTier] = useState<PrimeTierId>('gold');
  const [memberDays, setMemberDays] = useState(30);
  const [memberReason, setMemberReason] = useState('Admin PRIME grant');

  // Wallet adjustment controls
  const [walletPlayerId, setWalletPlayerId] = useState('');
  const [walletMode, setWalletMode] = useState<'delta' | 'set'>('delta');
  const [walletAmount, setWalletAmount] = useState(500);
  const [walletReason, setWalletReason] = useState('Admin economy adjustment');

  // Bulk grant
  const [bulkAmount, setBulkAmount] = useState(200);
  const [bulkReason, setBulkReason] = useState('Seasonal YOS GEMS gift');

  // New Benefit form
  const [benTitleAr, setBenTitleAr] = useState('');
  const [benTitleEn, setBenTitleEn] = useState('');
  const [benTier, setBenTier] = useState<PrimeTierId>('silver');

  const load = async () => {
    setLoading(true);
    try {
      const ov = await adminPrimeApi.getOverview();
      setData(ov);
    } catch {
      notify(lang === 'ar' ? 'تعذر تحميل بيانات PRIME والجواهر' : 'Failed to load PRIME & Gems overview', 'err');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filteredPlayers = (data?.players ?? []).filter((p) => {
    if (!searchId.trim()) return true;
    const q = searchId.trim().toLowerCase();
    return (
      p.playerId.toLowerCase().includes(q) ||
      p.displayName.toLowerCase().includes(q) ||
      (p.email || '').toLowerCase().includes(q)
    );
  });

  const handleManageMembership = async () => {
    if (!targetPlayerId.trim()) {
      notify(lang === 'ar' ? 'أدخل Player ID أولاً' : 'Enter Player ID first', 'err');
      return;
    }
    try {
      await adminPrimeApi.manageMembership({
        playerId: targetPlayerId.trim(),
        action: memberAction,
        tierId: memberTier,
        days: memberDays,
        reason: memberReason.trim() || 'Admin PRIME action',
      });
      notify(lang === 'ar' ? 'تم تحديث عضوية اللاعب بنجاح' : 'Player PRIME membership updated', 'ok');
      load();
    } catch {
      notify(lang === 'ar' ? 'فشل تحديث العضوية' : 'Failed to update membership', 'err');
    }
  };

  const handleAdjustWallet = async () => {
    if (!walletPlayerId.trim()) {
      notify(lang === 'ar' ? 'أدخل Player ID أولاً' : 'Enter Player ID first', 'err');
      return;
    }
    try {
      await adminPrimeApi.adjustWallet({
        playerId: walletPlayerId.trim(),
        mode: walletMode,
        amount: walletAmount,
        reason: walletReason.trim() || 'Admin gem adjust',
      });
      notify(lang === 'ar' ? 'تم تعديل رصيد YOS GEMS بنجاح' : 'YOS GEMS wallet updated', 'ok');
      load();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Wallet adjust failed', 'err');
    }
  };

  const handleBulkGrant = () => {
    askConfirm({
      title: lang === 'ar' ? 'منح جواهر جماعية للجميع' : 'Bulk Grant YOS GEMS',
      description:
        lang === 'ar'
          ? `سيتم منح +${bulkAmount} YOS GEMS لكل محافظ اللاعبين المسجلين (${data?.stats.totalPlayers ?? 0}).`
          : `Grant +${bulkAmount} YOS GEMS to all ${data?.stats.totalPlayers ?? 0} registered wallets.`,
      confirmLabel: lang === 'ar' ? 'تأكيد المنح الجماعي' : 'Confirm Bulk Grant',
      onConfirm: async () => {
        try {
          const res = await adminPrimeApi.bulkGrant({
            amount: bulkAmount,
            reason: bulkReason.trim() || 'Community gift',
            confirmed: true,
          });
          notify(
            lang === 'ar'
              ? `تم منح +${res.amount} جوهرة لـ ${res.count} لاعب!`
              : `Granted +${res.amount} gems to ${res.count} players!`,
            'ok',
          );
          load();
        } catch {
          notify(lang === 'ar' ? 'فشل المنح الجماعي' : 'Bulk grant failed', 'err');
        }
      },
    });
  };

  const handleAddBenefit = async () => {
    if (!benTitleAr.trim() && !benTitleEn.trim()) return;
    try {
      await adminPrimeApi.addBenefit({
        titleAr: benTitleAr.trim(),
        titleEn: benTitleEn.trim(),
        descAr: 'ميزة تجميلية حصرية لأعضاء PRIME.',
        descEn: 'Exclusive cosmetic PRIME benefit.',
        minTier: benTier,
      });
      setBenTitleAr('');
      setBenTitleEn('');
      notify(lang === 'ar' ? 'تمت إضافة الميزة' : 'Benefit added', 'ok');
      load();
    } catch {
      notify(lang === 'ar' ? 'فشل إضافة الميزة' : 'Failed to add benefit', 'err');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Crown className="w-5 h-5 text-amber-400" />
          <h2 className="text-lg font-black text-white">
            {lang === 'ar' ? 'إدارة YOS PRIME & YOS GEMS' : 'YOS PRIME & YOS GEMS CONTROL'}
          </h2>
        </div>
        <button
          onClick={load}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-white"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {lang === 'ar' ? 'تحديث' : 'Refresh'}
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['overview', 'نظرة عامة & التنبيهات', 'Overview & Anomalies'],
            ['prime', 'إدارة PRIME والمستويات', 'PRIME Tiers & Members'],
            ['gems', 'المحافظ والباقات', 'Wallets & Packages'],
            ['ledger', 'المعاملات والمدفوعات', 'Ledger & Payments'],
          ] as const
        ).map(([k, ar, en]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
              tab === k
                ? 'bg-amber-400 text-slate-950 border-amber-200'
                : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
            }`}
          >
            {lang === 'ar' ? ar : en}
          </button>
        ))}
      </div>

      {data && (
        <>
          {/* ==================== OVERVIEW ==================== */}
          {tab === 'overview' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <AdminCard>
                  <div className="text-xs text-slate-400">{lang === 'ar' ? 'إجمالي الجواهر المتداولة' : 'Gems in Circulation'}</div>
                  <div className="text-2xl font-num font-black text-cyan-300 flex items-center gap-1.5 mt-1">
                    <Gem className="w-5 h-5" />
                    {data.stats.totalGemsInCirculation.toLocaleString()}
                  </div>
                </AdminCard>
                <AdminCard>
                  <div className="text-xs text-slate-400">{lang === 'ar' ? 'مشتركو PRIME النشطون' : 'Active PRIME Members'}</div>
                  <div className="text-2xl font-num font-black text-amber-300 flex items-center gap-1.5 mt-1">
                    <Crown className="w-5 h-5" />
                    {data.stats.activePrimeCount}
                  </div>
                </AdminCard>
                <AdminCard>
                  <div className="text-xs text-slate-400">{lang === 'ar' ? 'إجمالي المحافظ' : 'Total Wallets'}</div>
                  <div className="text-2xl font-num font-black text-white flex items-center gap-1.5 mt-1">
                    <Users className="w-5 h-5 text-sky-400" />
                    {data.stats.totalPlayers}
                  </div>
                </AdminCard>
                <AdminCard>
                  <div className="text-xs text-slate-400">{lang === 'ar' ? 'معاملات غير طبيعية' : 'Flagged Anomalies'}</div>
                  <div className="text-2xl font-num font-black text-rose-400 flex items-center gap-1.5 mt-1">
                    <AlertTriangle className="w-5 h-5" />
                    {data.stats.anomaliesCount}
                  </div>
                </AdminCard>
              </div>

              <AdminCard title={lang === 'ar' ? 'هدية جواهر جماعية' : 'Bulk Community Gem Grant'}>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    value={bulkAmount}
                    onChange={(e) => setBulkAmount(Number(e.target.value))}
                    className="w-32 px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
                    placeholder="Amount"
                  />
                  <input
                    value={bulkReason}
                    onChange={(e) => setBulkReason(e.target.value)}
                    className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
                    placeholder={lang === 'ar' ? 'السبب...' : 'Reason...'}
                  />
                  <button
                    onClick={handleBulkGrant}
                    className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-purple-500 to-cyan-500 text-white text-xs font-black"
                  >
                    {lang === 'ar' ? 'منح للجميع' : 'Grant All'}
                  </button>
                </div>
              </AdminCard>

              <AdminCard title={lang === 'ar' ? 'البحث عن اللاعبين (Player ID)' : 'Players, Wallets & PRIME Status'}>
                <div className="flex items-center gap-2 mb-3">
                  <Search className="w-4 h-4 text-slate-400" />
                  <input
                    value={searchId}
                    onChange={(e) => setSearchId(e.target.value)}
                    placeholder={lang === 'ar' ? 'ابحث بـ Player ID أو الاسم...' : 'Search by Player ID, name, or email...'}
                    className="flex-1 px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
                  />
                </div>
                <div className="max-h-72 overflow-y-auto yos-scroll divide-y divide-white/5 text-xs">
                  {filteredPlayers.map((p) => (
                    <div key={p.playerId} className="py-2 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-white">{p.displayName}</span>
                        <span className="ms-2 font-mono text-[10px] text-slate-400">{p.playerId}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-num font-bold text-cyan-300">
                          💎 {(p.wallet?.balance ?? 0).toLocaleString()}
                        </span>
                        <span className="text-[10px] font-bold uppercase text-amber-300">
                          {p.membership?.status === 'active'
                            ? `${p.membership.tierId} (${p.membership.expiresAt.slice(0, 10)})`
                            : 'FREE'}
                        </span>
                        <button
                          onClick={() => {
                            setTargetPlayerId(p.playerId);
                            setWalletPlayerId(p.playerId);
                            setTab('prime');
                          }}
                          className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px]"
                        >
                          {lang === 'ar' ? 'إدارة' : 'Manage'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </AdminCard>
            </div>
          )}

          {/* ==================== PRIME MANAGEMENT ==================== */}
          {tab === 'prime' && (
            <div className="space-y-4">
              <AdminCard title={lang === 'ar' ? 'منح / تمديد / إلغاء عضوية لاعب' : 'Manage Player PRIME Membership'}>
                <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
                  <input
                    value={targetPlayerId}
                    onChange={(e) => setTargetPlayerId(e.target.value)}
                    placeholder="Player ID"
                    className="px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
                  />
                  <select
                    value={memberAction}
                    onChange={(e) => setMemberAction(e.target.value as 'grant' | 'trial' | 'extend' | 'revoke')}
                    className="px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
                  >
                    <option value="grant">Grant</option>
                    <option value="trial">Trial</option>
                    <option value="extend">Extend</option>
                    <option value="revoke">Revoke / Cancel</option>
                  </select>
                  <select
                    value={memberTier}
                    onChange={(e) => setMemberTier(e.target.value as PrimeTierId)}
                    className="px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
                  >
                    <option value="silver">Silver</option>
                    <option value="gold">Gold</option>
                    <option value="diamond">Diamond</option>
                    <option value="god">GOD</option>
                  </select>
                  <input
                    type="number"
                    value={memberDays}
                    onChange={(e) => setMemberDays(Number(e.target.value))}
                    placeholder="Days"
                    className="px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
                  />
                  <button
                    onClick={handleManageMembership}
                    className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-black text-xs"
                  >
                    {lang === 'ar' ? 'تنفيذ' : 'Apply'}
                  </button>
                </div>
                <input
                  value={memberReason}
                  onChange={(e) => setMemberReason(e.target.value)}
                  placeholder={lang === 'ar' ? 'سبب موثق للعملية...' : 'Documented audit reason...'}
                  className="mt-2 w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
                />
              </AdminCard>

              <AdminCard title={lang === 'ar' ? 'تعديل أسعار ومستويات PRIME' : 'Edit PRIME Tiers'}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  {data.tiers.map((tier) => (
                    <div key={tier.id} className="p-3 rounded-xl bg-black/40 border border-white/10 space-y-2">
                      <div className="font-black text-amber-300 uppercase">{tier.name[lang]}</div>
                      <div className="grid grid-cols-3 gap-2">
                        <label className="space-y-0.5">
                          <span className="text-[10px] text-slate-400">Monthly Gems</span>
                          <input
                            type="number"
                            defaultValue={tier.monthlyGemsPrice}
                            onBlur={(e) =>
                              adminPrimeApi
                                .updateTier(tier.id, { monthlyGemsPrice: Number(e.target.value) })
                                .then(() => notify('Tier updated', 'ok'))
                            }
                            className="w-full px-2 py-1 rounded bg-black/60 border border-white/15 text-white"
                          />
                        </label>
                        <label className="space-y-0.5">
                          <span className="text-[10px] text-slate-400">Yearly Gems</span>
                          <input
                            type="number"
                            defaultValue={tier.yearlyGemsPrice}
                            onBlur={(e) =>
                              adminPrimeApi
                                .updateTier(tier.id, { yearlyGemsPrice: Number(e.target.value) })
                                .then(() => notify('Tier updated', 'ok'))
                            }
                            className="w-full px-2 py-1 rounded bg-black/60 border border-white/15 text-white"
                          />
                        </label>
                        <label className="space-y-0.5">
                          <span className="text-[10px] text-slate-400">Monthly Stipend</span>
                          <input
                            type="number"
                            defaultValue={tier.monthlyGemStipend}
                            onBlur={(e) =>
                              adminPrimeApi
                                .updateTier(tier.id, { monthlyGemStipend: Number(e.target.value) })
                                .then(() => notify('Tier updated', 'ok'))
                            }
                            className="w-full px-2 py-1 rounded bg-black/60 border border-white/15 text-white"
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </AdminCard>

              <AdminCard title={lang === 'ar' ? 'إدارة مزايا PRIME (إضافة / حذف)' : 'PRIME Benefits'}>
                <div className="flex flex-wrap gap-2 mb-3">
                  <input
                    value={benTitleAr}
                    onChange={(e) => setBenTitleAr(e.target.value)}
                    placeholder="الميزة بالعربية"
                    className="flex-1 min-w-[140px] px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
                  />
                  <input
                    value={benTitleEn}
                    onChange={(e) => setBenTitleEn(e.target.value)}
                    placeholder="Benefit in English"
                    className="flex-1 min-w-[140px] px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
                  />
                  <select
                    value={benTier}
                    onChange={(e) => setBenTier(e.target.value as PrimeTierId)}
                    className="px-2 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
                  >
                    <option value="silver">Silver</option>
                    <option value="gold">Gold</option>
                    <option value="diamond">Diamond</option>
                    <option value="god">GOD</option>
                  </select>
                  <button
                    onClick={handleAddBenefit}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-black text-xs flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {lang === 'ar' ? 'إضافة' : 'Add'}
                  </button>
                </div>
                <div className="max-h-56 overflow-y-auto yos-scroll divide-y divide-white/5 text-xs">
                  {data.benefits.map((b) => (
                    <div key={b.id} className="py-1.5 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-white font-semibold">{b.title[lang]}</span>
                        <span className="ms-2 text-[10px] uppercase text-amber-300">{b.minTier}</span>
                      </div>
                      <button
                        onClick={() => adminPrimeApi.deleteBenefit(b.id).then(load)}
                        className="p-1 rounded hover:bg-rose-500/20 text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </AdminCard>
            </div>
          )}

          {/* ==================== GEMS WALLETS & PACKAGES ==================== */}
          {tab === 'gems' && (
            <div className="space-y-4">
              <AdminCard title={lang === 'ar' ? 'تعديل رصيد محفظة لاعب' : 'Adjust Player YOS GEMS Wallet'}>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                  <input
                    value={walletPlayerId}
                    onChange={(e) => setWalletPlayerId(e.target.value)}
                    placeholder="Player ID"
                    className="px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
                  />
                  <select
                    value={walletMode}
                    onChange={(e) => setWalletMode(e.target.value as 'delta' | 'set')}
                    className="px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
                  >
                    <option value="delta">{lang === 'ar' ? 'إضافة / خصم (+/-)' : 'Add / Deduct (+/-)'}</option>
                    <option value="set">{lang === 'ar' ? 'تحديد رصيد ثابت' : 'Set Exact Balance'}</option>
                  </select>
                  <input
                    type="number"
                    value={walletAmount}
                    onChange={(e) => setWalletAmount(Number(e.target.value))}
                    className="px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
                  />
                  <button
                    onClick={handleAdjustWallet}
                    className="px-3 py-1.5 rounded-lg bg-cyan-400 text-slate-950 font-black text-xs"
                  >
                    {lang === 'ar' ? 'تحديث الرصيد' : 'Update Wallet'}
                  </button>
                </div>
                <input
                  value={walletReason}
                  onChange={(e) => setWalletReason(e.target.value)}
                  placeholder={lang === 'ar' ? 'سبب التعديل...' : 'Audit reason...'}
                  className="mt-2 w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
                />
              </AdminCard>

              <AdminCard title={lang === 'ar' ? 'تعديل باقات YOS GEMS والأسعار' : 'Edit YOS GEMS Packages'}>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  {data.packages.map((pkg) => (
                    <div key={pkg.id} className="p-3 rounded-xl bg-black/40 border border-white/10 space-y-2">
                      <div className="font-black text-cyan-300">{pkg.code} — {pkg.name[lang]}</div>
                      <div className="grid grid-cols-3 gap-2">
                        <label className="space-y-0.5">
                          <span className="text-[10px] text-slate-400">Gems</span>
                          <input
                            type="number"
                            defaultValue={pkg.gems}
                            onBlur={(e) =>
                              adminPrimeApi
                                .updatePackage(pkg.id, { gems: Number(e.target.value) })
                                .then(() => notify('Package saved', 'ok'))
                            }
                            className="w-full px-2 py-1 rounded bg-black/60 border border-white/15 text-white"
                          />
                        </label>
                        <label className="space-y-0.5">
                          <span className="text-[10px] text-slate-400">Bonus</span>
                          <input
                            type="number"
                            defaultValue={pkg.bonusGems}
                            onBlur={(e) =>
                              adminPrimeApi
                                .updatePackage(pkg.id, { bonusGems: Number(e.target.value) })
                                .then(() => notify('Package saved', 'ok'))
                            }
                            className="w-full px-2 py-1 rounded bg-black/60 border border-white/15 text-white"
                          />
                        </label>
                        <label className="space-y-0.5">
                          <span className="text-[10px] text-slate-400">USD</span>
                          <input
                            type="number"
                            step="0.5"
                            defaultValue={pkg.priceUsd}
                            onBlur={(e) =>
                              adminPrimeApi
                                .updatePackage(pkg.id, { priceUsd: Number(e.target.value) })
                                .then(() => notify('Package saved', 'ok'))
                            }
                            className="w-full px-2 py-1 rounded bg-black/60 border border-white/15 text-white"
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </AdminCard>
            </div>
          )}

          {/* ==================== LEDGER & PAYMENTS ==================== */}
          {tab === 'ledger' && (
            <div className="space-y-4">
              <AdminCard title={lang === 'ar' ? 'آخر معاملات YOS GEMS' : 'Recent YOS GEMS Ledger'}>
                <div className="max-h-72 overflow-y-auto yos-scroll divide-y divide-white/5 text-xs">
                  {data.transactions.map((t) => (
                    <div key={t.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] text-slate-400 me-2">{t.txRef}</span>
                        <span className="font-bold text-white">{t.playerId}</span>
                        <span className="ms-2 text-slate-300">{t.description[lang]}</span>
                        {t.flaggedAnomaly && (
                          <span className="ms-2 px-1.5 py-0.5 rounded bg-rose-500/25 text-rose-300 text-[10px] font-bold">
                            ANOMALY
                          </span>
                        )}
                      </div>
                      <div className={`font-num font-black ${t.amount >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                        {t.amount >= 0 ? `+${t.amount}` : t.amount}
                      </div>
                    </div>
                  ))}
                </div>
              </AdminCard>

              <AdminCard title={lang === 'ar' ? 'سجل مدفوعات واشتراكات PRIME' : 'PRIME Subscription Payments'}>
                <div className="max-h-56 overflow-y-auto yos-scroll divide-y divide-white/5 text-xs">
                  {data.payments.map((p) => (
                    <div key={p.id} className="py-1.5 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-white">{p.playerId}</span>
                        <span className="ms-2 text-amber-300 uppercase">{p.tierId}</span>
                        <span className="ms-2 text-slate-400">{p.status} · {p.note}</span>
                      </div>
                      <span className="font-num font-bold text-cyan-300">{p.amountGems} GEMS</span>
                    </div>
                  ))}
                </div>
              </AdminCard>
            </div>
          )}
        </>
      )}
    </div>
  );
};
