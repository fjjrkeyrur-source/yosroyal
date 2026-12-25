import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Coins,
  Download,
  Eye,
  EyeOff,
  Gift,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  UserX,
} from 'lucide-react';
import type {
  AdminAuditEntry,
  AdminPlayerRecord,
  AdminShopBundle,
  AdminShopItem,
  BattlePassSeasonConfig,
  ShopPurchaseRecord,
  XpControlConfig,
} from '../../../server/adminTypes';
import { adminApi, hasClientPerm, type SanitizedStaff } from '../adminApi';
import { AdminCard, StatusBadge, type AdminLang, type ConfirmRequest } from '../adminUi';

interface SectionCommonProps {
  lang: AdminLang;
  staff: SanitizedStaff;
  notify: (msg: string, tone?: 'ok' | 'err') => void;
  askConfirm: (req: ConfirmRequest) => void;
}

/* ============================================================================
 * 3. PLAYERS MANAGEMENT SECTION
 * ============================================================================ */
export const PlayersSection: React.FC<SectionCommonProps> = ({ lang, staff, notify, askConfirm }) => {
  const [players, setPlayers] = useState<AdminPlayerRecord[]>([]);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'level' | 'rankPoints' | 'yosCoins' | 'matchesPlayed'>('level');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Action inputs
  const [renameVal, setRenameVal] = useState('');
  const [renameReason, setRenameReason] = useState('');
  const [xpDelta, setXpDelta] = useState(500);
  const [xpReason, setXpReason] = useState('');
  const [coinDelta, setCoinDelta] = useState(250);
  const [coinReason, setCoinReason] = useState('');
  const [cosmeticInput, setCosmeticInput] = useState('skin_royal_star');
  const [cosmeticReason, setCosmeticReason] = useState('');

  const canWrite = hasClientPerm(staff, 'players.write');
  const canModerate = hasClientPerm(staff, 'players.moderate');
  const canExport = hasClientPerm(staff, 'reports.export');

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminApi.getPlayers(q, statusFilter);
      setPlayers(res.players);
      if (!selectedId && res.players.length > 0) {
        setSelectedId(res.players[0].id);
        setRenameVal(res.players[0].displayName);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed loading players', 'err');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  const sortedPlayers = useMemo(() => {
    const filtered = players.filter((p) => {
      if (!q.trim()) return true;
      const needle = q.toLowerCase();
      return (
        p.displayName.toLowerCase().includes(needle) ||
        p.id.toLowerCase().includes(needle) ||
        p.email.toLowerCase().includes(needle)
      );
    });
    return [...filtered].sort((a, b) => b[sortBy] - a[sortBy]);
  }, [players, q, sortBy]);

  const selected = players.find((p) => p.id === selectedId) || sortedPlayers[0] || null;

  const replacePlayer = (updated: AdminPlayerRecord) => {
    setPlayers((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const exportCsv = () => {
    const header = ['id', 'displayName', 'level', 'totalXp', 'yosCoins', 'rankTier', 'rankPoints', 'status', 'matches', 'wins', 'eliminations'];
    const rows = sortedPlayers.map((p) => [
      p.id,
      p.displayName,
      p.level,
      p.totalXp,
      p.yosCoins,
      p.rankTier,
      p.rankPoints,
      p.status,
      p.matchesPlayed,
      p.wins,
      p.eliminations,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `yosbros-players-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify(lang === 'ar' ? 'تم تصدير تقرير اللاعبين CSV' : 'Exported players CSV');
  };

  const exportSingleJson = async (id: string) => {
    try {
      const res = await adminApi.exportPlayer(id);
      const blob = new Blob([JSON.stringify(res, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `player-${id}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify(lang === 'ar' ? 'تم تصدير ملف اللاعب' : 'Player report downloaded');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export failed', 'err');
    }
  };

  return (
    <div className="space-y-5">
      <AdminCard
        title={lang === 'ar' ? 'دليل وحسابات اللاعبين' : 'Player Directory & Account Control'}
        subtitle={lang === 'ar' ? 'بحث، فرز، تعديل XP والعملات، العناصر التجميلية، والعقوبات' : 'Search, sort, modify XP/coins, cosmetics, and moderation'}
        right={
          <div className="flex flex-wrap items-center gap-2">
            {canExport && (
              <button
                onClick={exportCsv}
                className="px-3 py-1.5 rounded-xl bg-blue-600/20 border border-blue-400/35 text-blue-200 text-xs font-bold flex items-center gap-1.5 hover:bg-blue-600/30"
              >
                <Download className="w-3.5 h-3.5" />
                {lang === 'ar' ? 'تصدير CSV' : 'Export CSV'}
              </button>
            )}
            <button
              onClick={load}
              className="p-2 rounded-xl bg-white/8 hover:bg-white/15 text-slate-200"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4 text-xs">
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute top-2.5 start-3" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={lang === 'ar' ? 'ابحث باسم اللاعب أو المعرف أو البريد...' : 'Search by name, player ID, or email...'}
              className="w-full ps-9 pe-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white outline-none focus:border-purple-400"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
          >
            <option value="all">{lang === 'ar' ? 'كل الحالات' : 'All Statuses'}</option>
            <option value="active">{lang === 'ar' ? 'نشط' : 'Active'}</option>
            <option value="suspended">{lang === 'ar' ? 'موقوف مؤقتاً' : 'Suspended'}</option>
            <option value="banned">{lang === 'ar' ? 'محظور' : 'Banned'}</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
          >
            <option value="level">{lang === 'ar' ? 'ترتيب: المستوى' : 'Sort: Level'}</option>
            <option value="rankPoints">{lang === 'ar' ? 'ترتيب: نقاط التصنيف' : 'Sort: Rank Points'}</option>
            <option value="yosCoins">{lang === 'ar' ? 'ترتيب: عملات YOS' : 'Sort: YOS Coins'}</option>
            <option value="matchesPlayed">{lang === 'ar' ? 'ترتيب: المباريات' : 'Sort: Matches'}</option>
          </select>
        </div>

        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-xs">
            <thead className="bg-white/5 text-slate-300">
              <tr>
                <th className="py-2.5 px-3 text-start">ID</th>
                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'اللاعب' : 'Player'}</th>
                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'المستوى / XP' : 'Level / XP'}</th>
                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'الرتبة' : 'Rank'}</th>
                <th className="py-2.5 px-3 text-end">YOS Coins</th>
                <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {sortedPlayers.map((p) => {
                const isSelected = selected?.id === p.id;
                return (
                  <tr
                    key={p.id}
                    onClick={() => {
                      setSelectedId(p.id);
                      setRenameVal(p.displayName);
                    }}
                    className={`cursor-pointer transition ${
                      isSelected ? 'bg-purple-600/20' : 'hover:bg-white/5'
                    }`}
                  >
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-400">{p.id}</td>
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-white flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            p.onlineNow ? 'bg-emerald-400' : 'bg-slate-600'
                          }`}
                        />
                        {p.displayName}
                      </div>
                      <div className="text-[10px] text-slate-400">{p.email}</div>
                    </td>
                    <td className="py-2.5 px-3 font-num text-purple-200">
                      Lv.{p.level} · {p.totalXp.toLocaleString()} XP
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="uppercase font-bold text-blue-300">{p.rankTier}</span>{' '}
                      <span className="text-slate-400 font-num">({p.rankPoints})</span>
                    </td>
                    <td className="py-2.5 px-3 text-end font-num font-bold text-amber-300">
                      {p.yosCoins.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusBadge
                        tone={p.status === 'active' ? 'emerald' : p.status === 'suspended' ? 'amber' : 'rose'}
                        label={p.status.toUpperCase()}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </AdminCard>

      {selected && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          {/* Profile + Stats + History */}
          <AdminCard
            title={`${selected.displayName} (${selected.id})`}
            subtitle={`${selected.email} · Joined ${selected.joinedAt.slice(0, 10)}`}
            right={
              canExport && (
                <button
                  onClick={() => exportSingleJson(selected.id)}
                  className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] font-bold text-slate-200 flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  JSON
                </button>
              )
            }
            className="xl:col-span-2"
          >
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  [lang === 'ar' ? 'المستوى' : 'Level', `Lv.${selected.level}`],
                  [lang === 'ar' ? 'الانتصارات' : 'Wins', `${selected.wins}/${selected.matchesPlayed}`],
                  [lang === 'ar' ? 'الإقصاءات' : 'Eliminations', selected.eliminations],
                  [lang === 'ar' ? 'إصابات الرأس' : 'Headshots', selected.headshots],
                ].map(([label, val]) => (
                  <div key={String(label)} className="p-3 rounded-xl bg-[#07090f] border border-white/10">
                    <div className="text-[10px] text-slate-400">{label}</div>
                    <div className="font-num font-black text-base text-white mt-0.5">{val}</div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl bg-[#07090f] border border-white/10 space-y-2">
                  <div className="font-bold text-slate-200">
                    {lang === 'ar' ? 'العناصر التجميلية المملوكة' : 'Owned Cosmetics'} ({selected.ownedCosmetics.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selected.ownedCosmetics.map((cid) => (
                      <span
                        key={cid}
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-purple-500/15 border border-purple-400/25 text-purple-200 text-[11px]"
                      >
                        {cid}
                        {canWrite && (
                          <button
                            onClick={() =>
                              askConfirm({
                                title: lang === 'ar' ? 'إزالة عنصر تجميلي' : 'Remove Cosmetic Item',
                                description: `${cid} -> ${selected.displayName}`,
                                requireReason: true,
                                danger: true,
                                onConfirm: async (reason) => {
                                  const r = await adminApi.removePlayerCosmetic(selected.id, cid, reason);
                                  replacePlayer(r.player);
                                  notify(lang === 'ar' ? 'تمت إزالة العنصر' : 'Cosmetic removed');
                                },
                              })
                            }
                            className="text-rose-300 hover:text-rose-200 font-bold"
                            title="Remove"
                          >
                            ×
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                  {canWrite && (
                    <div className="pt-2 flex flex-wrap gap-1.5">
                      <input
                        value={cosmeticInput}
                        onChange={(e) => setCosmeticInput(e.target.value)}
                        placeholder="cosmetic_id"
                        className="flex-1 min-w-[110px] px-2.5 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 text-white"
                      />
                      <input
                        value={cosmeticReason}
                        onChange={(e) => setCosmeticReason(e.target.value)}
                        placeholder={lang === 'ar' ? 'السبب...' : 'Reason...'}
                        className="flex-1 min-w-[110px] px-2.5 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 text-white"
                      />
                      <button
                        onClick={async () => {
                          if (!cosmeticReason.trim()) {
                            notify(lang === 'ar' ? 'أدخل سبب المنح' : 'Reason required', 'err');
                            return;
                          }
                          try {
                            const r = await adminApi.addPlayerCosmetic(selected.id, cosmeticInput, cosmeticReason);
                            replacePlayer(r.player);
                            setCosmeticReason('');
                            notify(lang === 'ar' ? 'تمت إضافة العنصر' : 'Cosmetic added');
                          } catch (err) {
                            notify(err instanceof Error ? err.message : 'Failed', 'err');
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-purple-600 text-white font-bold"
                      >
                        + {lang === 'ar' ? 'منح' : 'Add'}
                      </button>
                    </div>
                  )}
                </div>

                <div className="p-3.5 rounded-xl bg-[#07090f] border border-white/10 space-y-2">
                  <div className="font-bold text-slate-200">
                    {lang === 'ar' ? 'سجل المباريات والعقوبات' : 'Match History & Penalties'}
                  </div>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto yos-scroll">
                    {selected.matchHistory.map((m) => (
                      <div key={m.matchId} className="flex justify-between text-[11px] py-1 border-b border-white/5">
                        <span className="text-slate-300">
                          {m.matchId} ({m.modeId}) · #{m.placement}
                        </span>
                        <span className="font-num text-blue-300">
                          {m.eliminations} elims · +{m.xpEarned} XP
                        </span>
                      </div>
                    ))}
                    {selected.penalties.map((pen) => (
                      <div key={pen.id} className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/20 text-[11px]">
                        <span className="font-bold text-rose-300 uppercase">[{pen.type}]</span>{' '}
                        <span className="text-slate-200">{pen.reason}</span>
                        <div className="text-[10px] text-slate-400">
                          By {pen.actor} · {pen.createdAt.slice(0, 16).replace('T', ' ')}
                        </div>
                      </div>
                    ))}
                    {selected.matchHistory.length === 0 && selected.penalties.length === 0 && (
                      <div className="text-slate-500">{lang === 'ar' ? 'لا يوجد سجل إضافي' : 'No records yet'}</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </AdminCard>

          {/* Economy & Moderation Actions */}
          <AdminCard title={lang === 'ar' ? 'إجراءات الحساب والعقوبات' : 'Account Actions & Moderation'}>
            <div className="space-y-3.5 text-xs">
              {canWrite && (
                <>
                  <div className="p-3 rounded-xl bg-[#07090f] border border-white/10 space-y-2">
                    <div className="font-bold text-slate-200">{lang === 'ar' ? 'تعديل الاسم وفق السياسة' : 'Policy Rename'}</div>
                    <input
                      value={renameVal}
                      onChange={(e) => setRenameVal(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 text-white"
                    />
                    <input
                      value={renameReason}
                      onChange={(e) => setRenameReason(e.target.value)}
                      placeholder={lang === 'ar' ? 'سبب تعديل الاسم...' : 'Rename reason...'}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 text-white"
                    />
                    <button
                      onClick={async () => {
                        if (renameReason.trim().length < 3) {
                          notify(lang === 'ar' ? 'أدخل السبب' : 'Reason required', 'err');
                          return;
                        }
                        try {
                          const r = await adminApi.renamePlayer(selected.id, renameVal, renameReason);
                          replacePlayer(r.player);
                          setRenameReason('');
                          notify(lang === 'ar' ? 'تم تعديل الاسم' : 'Display name updated');
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Rename failed', 'err');
                        }
                      }}
                      className="w-full py-1.5 rounded-lg bg-blue-600 text-white font-bold"
                    >
                      {lang === 'ar' ? 'حفظ الاسم' : 'Save Name'}
                    </button>
                  </div>

                  <div className="p-3 rounded-xl bg-[#07090f] border border-white/10 space-y-2">
                    <div className="font-bold text-purple-200 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      {lang === 'ar' ? 'منح / خصم XP' : 'Adjust XP'}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        value={xpDelta}
                        onChange={(e) => setXpDelta(Number(e.target.value))}
                        className="w-28 px-2.5 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 text-white font-num"
                      />
                      <input
                        value={xpReason}
                        onChange={(e) => setXpReason(e.target.value)}
                        placeholder={lang === 'ar' ? 'السبب...' : 'Reason...'}
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 text-white"
                      />
                    </div>
                    <button
                      onClick={async () => {
                        if (xpReason.trim().length < 3) {
                          notify(lang === 'ar' ? 'السبب مطلوب' : 'Reason required', 'err');
                          return;
                        }
                        try {
                          const r = await adminApi.adjustPlayerXp(selected.id, xpDelta, xpReason);
                          replacePlayer(r.player);
                          setXpReason('');
                          notify(lang === 'ar' ? 'تم تحديث XP' : 'XP updated');
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'XP failed', 'err');
                        }
                      }}
                      className="w-full py-1.5 rounded-lg bg-purple-600 text-white font-bold"
                    >
                      {lang === 'ar' ? 'تطبيق XP' : 'Apply XP'}
                    </button>
                  </div>

                  <div className="p-3 rounded-xl bg-[#07090f] border border-white/10 space-y-2">
                    <div className="font-bold text-amber-300 flex items-center gap-1.5">
                      <Coins className="w-3.5 h-3.5" />
                      {lang === 'ar' ? 'منح / خصم عملات YOS' : 'Adjust YOS Coins'}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        value={coinDelta}
                        onChange={(e) => setCoinDelta(Number(e.target.value))}
                        className="w-28 px-2.5 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 text-white font-num"
                      />
                      <input
                        value={coinReason}
                        onChange={(e) => setCoinReason(e.target.value)}
                        placeholder={lang === 'ar' ? 'السبب...' : 'Reason...'}
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 text-white"
                      />
                    </div>
                    <button
                      onClick={async () => {
                        if (coinReason.trim().length < 3) {
                          notify(lang === 'ar' ? 'السبب مطلوب' : 'Reason required', 'err');
                          return;
                        }
                        try {
                          const r = await adminApi.adjustPlayerCoins(selected.id, coinDelta, coinReason);
                          replacePlayer(r.player);
                          setCoinReason('');
                          notify(lang === 'ar' ? 'تم تحديث العملات' : 'Coins updated');
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Coins failed', 'err');
                        }
                      }}
                      className="w-full py-1.5 rounded-lg bg-amber-500 text-slate-950 font-black"
                    >
                      {lang === 'ar' ? 'تطبيق العملات' : 'Apply Coins'}
                    </button>
                  </div>
                </>
              )}

              {canModerate && (
                <div className="p-3 rounded-xl bg-rose-500/8 border border-rose-500/25 space-y-2">
                  <div className="font-bold text-rose-300 flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    {lang === 'ar' ? 'العقوبات والاسترداد' : 'Moderation & Recovery'}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() =>
                        askConfirm({
                          title: lang === 'ar' ? 'تعليق مؤقت (72 ساعة)' : 'Suspend Player (72h)',
                          description: `${selected.displayName} (${selected.id})`,
                          requireReason: true,
                          danger: true,
                          onConfirm: async (reason) => {
                            const r = await adminApi.moderatePlayer(selected.id, 'suspend', reason, 72);
                            replacePlayer(r.player);
                            notify(lang === 'ar' ? 'تم تعليق الحساب' : 'Player suspended');
                          },
                        })
                      }
                      className="py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/35 text-amber-200 font-bold"
                    >
                      {lang === 'ar' ? 'تعليق 72س' : 'Suspend 72h'}
                    </button>
                    {selected.status === 'banned' || selected.status === 'suspended' ? (
                      <button
                        onClick={() =>
                          askConfirm({
                            title: lang === 'ar' ? 'رفع الحظر / التعليق' : 'Lift Ban / Suspension',
                            description: `${selected.displayName} -> ACTIVE`,
                            requireReason: true,
                            onConfirm: async (reason) => {
                              const r = await adminApi.moderatePlayer(selected.id, 'unban', reason);
                              replacePlayer(r.player);
                              notify(lang === 'ar' ? 'تم رفع الحظر' : 'Ban lifted');
                            },
                          })
                        }
                        className="py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 font-bold flex items-center justify-center gap-1"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        {lang === 'ar' ? 'رفع الحظر' : 'Unban'}
                      </button>
                    ) : (
                      <button
                        onClick={() =>
                          askConfirm({
                            title: lang === 'ar' ? 'حظر الحساب نهائياً' : 'Permanent Account Ban',
                            description: `${selected.displayName} (${selected.id})`,
                            requireReason: true,
                            danger: true,
                            onConfirm: async (reason) => {
                              const r = await adminApi.moderatePlayer(selected.id, 'ban', reason);
                              replacePlayer(r.player);
                              notify(lang === 'ar' ? 'تم حظر الحساب' : 'Player banned');
                            },
                          })
                        }
                        className="py-1.5 rounded-lg bg-rose-600 text-white font-bold flex items-center justify-center gap-1"
                      >
                        <UserX className="w-3.5 h-3.5" />
                        {lang === 'ar' ? 'حظر' : 'Ban'}
                      </button>
                    )}
                    <button
                      onClick={() =>
                        askConfirm({
                          title: lang === 'ar' ? 'إعادة تعيين بيانات الحساب' : 'Reset Account Recovery Policy',
                          description:
                            lang === 'ar'
                              ? 'سيتم تصفير المستوى و XP وإرجاع الرصيد الافتراضي (500 YOS).'
                              : 'Resets player Level & XP to 1 and restores baseline 500 YOS.',
                          requireReason: true,
                          danger: true,
                          onConfirm: async (reason) => {
                            const r = await adminApi.moderatePlayer(selected.id, 'reset', reason);
                            replacePlayer(r.player);
                            notify(lang === 'ar' ? 'تمت إعادة التعيين' : 'Account reset');
                          },
                        })
                      }
                      className="col-span-2 py-1.5 rounded-lg bg-white/8 hover:bg-rose-500/20 text-slate-300 font-bold flex items-center justify-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {lang === 'ar' ? 'إعادة تعيين وفق سياسة الاسترداد' : 'Recovery Account Reset'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </AdminCard>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 4. XP & LEVEL CONTROL SECTION
 * ============================================================================ */
export const XpControlSection: React.FC<SectionCommonProps> = ({ lang, staff, notify }) => {
  const [xpControl, setXpControl] = useState<XpControlConfig | null>(null);
  const [xpLogs, setXpLogs] = useState<AdminAuditEntry[]>([]);
  const [reason, setReason] = useState('');
  const canWrite = hasClientPerm(staff, 'xp.write');

  const load = async () => {
    try {
      const res = await adminApi.getXp();
      setXpControl(res.xpControl);
      setXpLogs(res.xpLogs);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed loading XP config', 'err');
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (!xpControl) return null;

  const setField = <K extends keyof XpControlConfig>(k: K, v: XpControlConfig[K]) => {
    setXpControl((prev) => (prev ? { ...prev, [k]: v } : prev));
  };

  const sampleLevels = [1, 5, 10, 25, 50, 100];

  return (
    <div className="space-y-5">
      <AdminCard
        title={lang === 'ar' ? 'التحكم الكامل في نظام XP والمستويات' : 'XP Curve, Match Rewards & Anti-Tamper'}
        subtitle={lang === 'ar' ? 'ضبط معادلة XP، مكافآت اللعب والتدريب، ومنع التلاعب بالخبرة' : 'Configure progression math, rewards, and abnormal XP clamps'}
        right={
          canWrite && (
            <div className="flex items-center gap-2">
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={lang === 'ar' ? 'سبب التعديل...' : 'Audit reason...'}
                className="px-3 py-1.5 rounded-xl bg-[#07090f] border border-white/15 text-xs text-white"
              />
              <button
                onClick={async () => {
                  if (reason.trim().length < 3) {
                    notify(lang === 'ar' ? 'اكتب سبب التعديل أولاً' : 'Reason required', 'err');
                    return;
                  }
                  try {
                    const r = await adminApi.updateXp(xpControl, reason);
                    setXpControl(r.xpControl);
                    setReason('');
                    await load();
                    notify(lang === 'ar' ? 'تم حفظ إعدادات XP' : 'XP configuration saved');
                  } catch (err) {
                    notify(err instanceof Error ? err.message : 'Save failed', 'err');
                  }
                }}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-xs font-black text-white"
              >
                {lang === 'ar' ? 'حفظ المعادلة' : 'Publish XP Rules'}
              </button>
            </div>
          )
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {(
            [
              ['baseXpPerLevel', lang === 'ar' ? 'أساس XP للمستوى 1' : 'Base XP / Level'],
              ['xpStepPerLevel', lang === 'ar' ? 'زيادة XP لكل مستوى' : 'XP Step / Level'],
              ['maxLevel', lang === 'ar' ? 'أقصى مستوى' : 'Max Level Cap'],
              ['matchBaseXp', lang === 'ar' ? 'مكافأة المباراة الأساسية' : 'Match Base XP'],
              ['eliminationXp', lang === 'ar' ? 'مكافأة كل إقصاء' : 'Elimination XP'],
              ['headshotXp', lang === 'ar' ? 'مكافأة إصابة الرأس' : 'Headshot Bonus XP'],
              ['victoryXp', lang === 'ar' ? 'مكافأة الفوز (Victory)' : 'Victory Royale XP'],
              ['trainingHitXp', lang === 'ar' ? 'XP تدريب / هدف' : 'Training Hit XP'],
              ['questMultiplier', lang === 'ar' ? 'مضاعف المهام' : 'Quest XP Multiplier'],
              ['abnormalXpThresholdPerMatch', lang === 'ar' ? 'حد XP الشاذ للمباراة (تنبيه)' : 'Abnormal XP Alert Threshold'],
              ['antiTamperClampMax', lang === 'ar' ? 'سقف الحماية للمنح اليدوي' : 'Anti-Tamper Grant Clamp'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="block p-3 rounded-xl bg-[#07090f] border border-white/10 space-y-1">
              <span className="text-slate-400">{label}</span>
              <input
                type="number"
                step={key === 'questMultiplier' ? 0.1 : 1}
                value={xpControl[key]}
                disabled={!canWrite}
                onChange={(e) => setField(key, Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 text-white font-num font-bold"
              />
            </label>
          ))}
        </div>

        <div className="mt-5 grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-[#07090f] border border-white/10 space-y-2.5">
            <div className="font-bold text-purple-200 flex items-center gap-1.5">
              <Award className="w-4 h-4" />
              {lang === 'ar' ? 'معاينة منحنى المستويات ومكافآتها' : 'Level Curve & Milestone Rewards'}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {sampleLevels.map((lv) => (
                <div key={lv} className="p-2 rounded-lg bg-white/5 flex justify-between">
                  <span className="text-slate-300 font-bold">Lv.{lv}</span>
                  <span className="font-num text-blue-300">
                    {(xpControl.baseXpPerLevel + lv * xpControl.xpStepPerLevel).toLocaleString()} XP
                  </span>
                </div>
              ))}
            </div>
            <div className="space-y-1.5 pt-2">
              {xpControl.levelRewards.map((rw, idx) => (
                <div key={rw.level} className="flex items-center gap-2">
                  <span className="w-14 font-num font-bold text-amber-300">Lv.{rw.level}</span>
                  <input
                    type="number"
                    value={rw.coinReward}
                    disabled={!canWrite}
                    onChange={(e) => {
                      const next = [...xpControl.levelRewards];
                      next[idx] = { ...rw, coinReward: Number(e.target.value) };
                      setField('levelRewards', next);
                    }}
                    className="w-24 px-2 py-1 rounded bg-[#0d111a] border border-white/15 text-white font-num"
                  />
                  <span className="text-slate-400">YOS · {lang === 'ar' ? rw.bonusTitleAr : rw.bonusTitleEn}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#07090f] border border-white/10 space-y-2">
            <div className="font-bold text-blue-200">{lang === 'ar' ? 'سجل تعديلات XP' : 'XP Operations Audit Log'}</div>
            <div className="max-h-56 overflow-y-auto yos-scroll space-y-1.5">
              {xpLogs.map((l) => (
                <div key={l.id} className="p-2 rounded-lg bg-white/5 text-[11px] flex justify-between gap-2">
                  <div>
                    <span className="font-bold text-purple-300">[{l.action}]</span> {l.targetAccount} — {l.reason}
                  </div>
                  <span className="font-num text-slate-400 shrink-0">{l.timestamp.slice(0, 16).replace('T', ' ')}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </AdminCard>
    </div>
  );
};

/* ============================================================================
 * 5. BATTLE PASS MANAGEMENT SECTION (100+ TIERS & COMPENSATION)
 * ============================================================================ */
export const BattlePassSection: React.FC<SectionCommonProps> = ({ lang, staff, notify, askConfirm }) => {
  const [bp, setBp] = useState<BattlePassSeasonConfig | null>(null);
  const [tierFilter, setTierFilter] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [compCoins, setCompCoins] = useState(200);
  const [compXp, setCompXp] = useState(500);
  const canWrite = hasClientPerm(staff, 'battlepass.write');

  useEffect(() => {
    adminApi
      .getBattlePass()
      .then((r) => setBp(r.battlePass))
      .catch((err) => notify(err instanceof Error ? err.message : 'Failed loading Battle Pass', 'err'));
  }, []);

  if (!bp) return null;

  const visibleTiers = bp.tiers.filter((t) => !tierFilter || String(t.tier).includes(tierFilter.trim())).slice(0, 30);

  const addTier = () => {
    const nextNum = bp.tiers.length + 1;
    setBp({
      ...bp,
      tiers: [
        ...bp.tiers,
        {
          tier: nextNum,
          xpRequired: nextNum * bp.xpPerTier,
          freeType: 'coins',
          freeLabelAr: '100 عملة YOS',
          freeLabelEn: '100 YOS Coins',
          freeAmount: 100,
          premiumType: 'cosmetic',
          premiumLabelAr: `مكافأة إضافية #${nextNum}`,
          premiumLabelEn: `Overtime Bonus #${nextNum}`,
        },
      ],
    });
  };

  return (
    <div className="space-y-5">
      <AdminCard
        title={lang === 'ar' ? `إدارة Battle Pass — الموسم ${bp.seasonNumber}` : `Battle Pass Manager — Season ${bp.seasonNumber}`}
        subtitle={`${bp.tiers.length} ${lang === 'ar' ? 'مستوى (مجاني ومميز)' : 'tiers configured (Free & Premium)'}`}
        right={
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setPreviewOpen((v) => !v)}
              className="px-3 py-1.5 rounded-xl bg-blue-600/20 border border-blue-400/35 text-blue-200 text-xs font-bold flex items-center gap-1"
            >
              <Eye className="w-3.5 h-3.5" />
              {lang === 'ar' ? 'معاينة قبل النشر' : 'Preview'}
            </button>
            {canWrite && (
              <button
                onClick={() =>
                  askConfirm({
                    title: lang === 'ar' ? 'إرسال مكافأة تعويضية للاعبين' : 'Send Compensation Reward',
                    description: `${compCoins} YOS + ${compXp} XP -> all non-banned players`,
                    requireReason: true,
                    onConfirm: async (r) => {
                      const res = await adminApi.compensateBattlePass(compCoins, compXp, r);
                      notify(
                        lang === 'ar'
                          ? `تم إرسال التعويض لـ ${res.affected} لاعب`
                          : `Sent compensation to ${res.affected} players`,
                      );
                    },
                  })
                }
                className="px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/35 text-amber-200 text-xs font-bold flex items-center gap-1"
              >
                <Gift className="w-3.5 h-3.5" />
                {lang === 'ar' ? 'تعويض اللاعبين' : 'Compensate'}
              </button>
            )}
          </div>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs mb-4">
          <label className="p-3 rounded-xl bg-[#07090f] border border-white/10 space-y-1">
            <span className="text-slate-400">{lang === 'ar' ? 'رقم الموسم' : 'Season #'}</span>
            <input
              type="number"
              value={bp.seasonNumber}
              disabled={!canWrite}
              onChange={(e) => setBp({ ...bp, seasonNumber: Number(e.target.value) })}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 text-white font-num"
            />
          </label>
          <label className="p-3 rounded-xl bg-[#07090f] border border-white/10 space-y-1">
            <span className="text-slate-400">{lang === 'ar' ? 'اسم الموسم (AR)' : 'Title (EN)'}</span>
            <input
              value={lang === 'ar' ? bp.title.ar : bp.title.en}
              disabled={!canWrite}
              onChange={(e) =>
                setBp({
                  ...bp,
                  title: lang === 'ar' ? { ...bp.title, ar: e.target.value } : { ...bp.title, en: e.target.value },
                })
              }
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 text-white"
            />
          </label>
          <label className="p-3 rounded-xl bg-[#07090f] border border-white/10 space-y-1">
            <span className="text-slate-400">{lang === 'ar' ? 'تاريخ البداية / النهاية' : 'Start / End Dates'}</span>
            <div className="flex gap-1.5">
              <input
                type="date"
                value={bp.startDate}
                disabled={!canWrite}
                onChange={(e) => setBp({ ...bp, startDate: e.target.value })}
                className="w-1/2 px-1.5 py-1 rounded bg-[#0d111a] border border-white/15 text-white text-[11px]"
              />
              <input
                type="date"
                value={bp.endDate}
                disabled={!canWrite}
                onChange={(e) => setBp({ ...bp, endDate: e.target.value })}
                className="w-1/2 px-1.5 py-1 rounded bg-[#0d111a] border border-white/15 text-white text-[11px]"
              />
            </div>
          </label>
          <div className="p-3 rounded-xl bg-[#07090f] border border-white/10 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-slate-300 font-bold">{lang === 'ar' ? 'تفعيل الموسم' : 'Season Active'}</span>
              <input
                type="checkbox"
                checked={bp.active}
                disabled={!canWrite}
                onChange={(e) => setBp({ ...bp, active: e.target.checked })}
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-300 font-bold">{lang === 'ar' ? 'منشور للاعبين' : 'Published Live'}</span>
              <input
                type="checkbox"
                checked={bp.published}
                disabled={!canWrite}
                onChange={(e) => setBp({ ...bp, published: e.target.checked })}
              />
            </div>
          </div>
        </div>

        {/* Compensation presets */}
        {canWrite && (
          <div className="mb-4 p-3 rounded-xl bg-[#07090f] border border-amber-400/20 flex flex-wrap items-center gap-3 text-xs">
            <span className="font-bold text-amber-300">
              {lang === 'ar' ? 'إعداد حزمة التعويض:' : 'Compensation Preset:'}
            </span>
            <label className="flex items-center gap-1.5">
              <span>YOS:</span>
              <input
                type="number"
                value={compCoins}
                onChange={(e) => setCompCoins(Number(e.target.value))}
                className="w-20 px-2 py-1 rounded bg-[#0d111a] border border-white/15 text-white font-num"
              />
            </label>
            <label className="flex items-center gap-1.5">
              <span>XP:</span>
              <input
                type="number"
                value={compXp}
                onChange={(e) => setCompXp(Number(e.target.value))}
                className="w-20 px-2 py-1 rounded bg-[#0d111a] border border-white/15 text-white font-num"
              />
            </label>
            <div className="ms-auto flex items-center gap-2">
              <button
                onClick={addTier}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white font-bold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                {lang === 'ar' ? 'إضافة مستوى' : 'Add Tier'} ({bp.tiers.length + 1})
              </button>
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={lang === 'ar' ? 'سبب الحفظ...' : 'Audit reason...'}
                className="px-2.5 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 text-white"
              />
              <button
                onClick={async () => {
                  if (reason.trim().length < 3) {
                    notify(lang === 'ar' ? 'اكتب سبب التعديل' : 'Reason required', 'err');
                    return;
                  }
                  try {
                    const res = await adminApi.updateBattlePass(bp, reason);
                    setBp(res.battlePass);
                    setReason('');
                    notify(lang === 'ar' ? 'تم نشر Battle Pass' : 'Battle Pass saved');
                  } catch (err) {
                    notify(err instanceof Error ? err.message : 'Save failed', 'err');
                  }
                }}
                className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 text-white font-black"
              >
                {lang === 'ar' ? 'حفظ ونشر' : 'Save & Publish'}
              </button>
            </div>
          </div>
        )}

        {previewOpen && (
          <div className="mb-4 p-4 rounded-xl bg-gradient-to-r from-purple-900/40 via-[#0d111a] to-blue-900/35 border border-purple-400/35 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <div className="font-black text-base text-white">{bp.title[lang]}</div>
              <StatusBadge tone={bp.active ? 'emerald' : 'slate'} label={bp.active ? 'ACTIVE' : 'PAUSED'} />
            </div>
            <div className="text-slate-300">
              {bp.startDate} → {bp.endDate} · {bp.premiumPrice} YOS · {bp.tiers.length} Tiers
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {bp.tiers.slice(0, 12).map((t) => (
                <div key={t.tier} className="min-w-[130px] p-2.5 rounded-xl bg-[#07090f] border border-white/15">
                  <div className="font-num font-black text-purple-300">Tier {t.tier}</div>
                  <div className="text-[10px] text-slate-400 mt-1">Free: {lang === 'ar' ? t.freeLabelAr : t.freeLabelEn}</div>
                  <div className="text-[10px] text-amber-300 mt-0.5">
                    VIP: {lang === 'ar' ? t.premiumLabelAr : t.premiumLabelEn}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 mb-3 text-xs">
          <input
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
            placeholder={lang === 'ar' ? 'تصفية برقم المستوى (مثلاً 25 أو 100)...' : 'Filter by tier # (e.g. 25, 100)...'}
            className="w-64 px-3 py-1.5 rounded-xl bg-[#07090f] border border-white/15 text-white"
          />
          <span className="text-slate-400">
            {lang === 'ar' ? `عرض ${visibleTiers.length} من ${bp.tiers.length} مستوى` : `Showing ${visibleTiers.length} of ${bp.tiers.length} tiers`}
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-white/10 max-h-96 overflow-y-auto yos-scroll">
          <table className="w-full text-xs">
            <thead className="bg-white/5 text-slate-300 sticky top-0">
              <tr>
                <th className="py-2 px-3 text-start">Tier</th>
                <th className="py-2 px-3 text-start">XP Req</th>
                <th className="py-2 px-3 text-start">{lang === 'ar' ? 'المكافأة المجانية' : 'Free Reward'}</th>
                <th className="py-2 px-3 text-start">{lang === 'ar' ? 'المكافأة المميزة (Premium)' : 'Premium Reward'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {visibleTiers.map((t) => {
                const idx = bp.tiers.findIndex((x) => x.tier === t.tier);
                return (
                  <tr key={t.tier} className="hover:bg-white/5">
                    <td className="py-2 px-3 font-num font-bold text-purple-300">#{t.tier}</td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        value={t.xpRequired}
                        disabled={!canWrite}
                        onChange={(e) => {
                          const next = [...bp.tiers];
                          next[idx] = { ...t, xpRequired: Number(e.target.value) };
                          setBp({ ...bp, tiers: next });
                        }}
                        className="w-24 px-2 py-1 rounded bg-[#07090f] border border-white/15 text-white font-num"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        value={lang === 'ar' ? t.freeLabelAr : t.freeLabelEn}
                        disabled={!canWrite}
                        onChange={(e) => {
                          const next = [...bp.tiers];
                          next[idx] =
                            lang === 'ar'
                              ? { ...t, freeLabelAr: e.target.value }
                              : { ...t, freeLabelEn: e.target.value };
                          setBp({ ...bp, tiers: next });
                        }}
                        className="w-full px-2 py-1 rounded bg-[#07090f] border border-white/15 text-slate-200"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        value={lang === 'ar' ? t.premiumLabelAr : t.premiumLabelEn}
                        disabled={!canWrite}
                        onChange={(e) => {
                          const next = [...bp.tiers];
                          next[idx] =
                            lang === 'ar'
                              ? { ...t, premiumLabelAr: e.target.value }
                              : { ...t, premiumLabelEn: e.target.value };
                          setBp({ ...bp, tiers: next });
                        }}
                        className="w-full px-2 py-1 rounded bg-[#07090f] border border-amber-400/25 text-amber-200"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </AdminCard>
    </div>
  );
};

/* ============================================================================
 * 6. SHOP MANAGEMENT SECTION
 * ============================================================================ */
export const ShopSection: React.FC<SectionCommonProps> = ({ lang, staff, notify, askConfirm }) => {
  const [items, setItems] = useState<AdminShopItem[]>([]);
  const [bundles, setBundles] = useState<AdminShopBundle[]>([]);
  const [purchases, setPurchases] = useState<ShopPurchaseRecord[]>([]);
  const [draft, setDraft] = useState({
    nameAr: '',
    nameEn: '',
    slot: 'skin' as AdminShopItem['slot'],
    rarity: 'epic' as AdminShopItem['rarity'],
    price: 1200,
    discountPercent: 0,
    offerType: 'featured' as AdminShopItem['offerType'],
    model3dTag: 'hero_cyber',
    imageUrl: '',
  });
  const canWrite = hasClientPerm(staff, 'shop.write');

  const load = async () => {
    try {
      const res = await adminApi.getShop();
      setItems(res.items);
      setBundles(res.bundles);
      setPurchases(res.purchases);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed loading shop', 'err');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      notify(lang === 'ar' ? 'الصور المدعومة PNG/JPG/WEBP فقط' : 'Only PNG/JPG/WEBP allowed', 'err');
      return;
    }
    if (file.size > 250 * 1024) {
      notify(lang === 'ar' ? 'الحد الأقصى لحجم الصورة 250KB' : 'Max image size 250KB', 'err');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraft((d) => ({ ...d, imageUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-5">
      {canWrite && (
        <AdminCard
          title={lang === 'ar' ? 'إضافة عنصر جديد للمتجر' : 'Create Shop Item & 3D Preview Tag'}
          subtitle={lang === 'ar' ? 'دعم رفع الصور الآمن، التسعير، الندرة، والجدولة' : 'Image upload/URL validation, rarity, discounts & schedules'}
        >
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <input
              value={draft.nameAr}
              onChange={(e) => setDraft({ ...draft, nameAr: e.target.value })}
              placeholder="الاسم بالعربية..."
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
            />
            <input
              value={draft.nameEn}
              onChange={(e) => setDraft({ ...draft, nameEn: e.target.value })}
              placeholder="Item Name (EN)..."
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
            />
            <select
              value={draft.slot}
              onChange={(e) => setDraft({ ...draft, slot: e.target.value as AdminShopItem['slot'] })}
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
            >
              <option value="skin">Skin</option>
              <option value="pickaxe">Pickaxe</option>
              <option value="glider">Glider</option>
              <option value="backbling">Back Bling</option>
              <option value="emote">Emote</option>
              <option value="wrap">Weapon Wrap</option>
            </select>
            <select
              value={draft.rarity}
              onChange={(e) => setDraft({ ...draft, rarity: e.target.value as AdminShopItem['rarity'] })}
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
            >
              <option value="common">Common</option>
              <option value="uncommon">Uncommon</option>
              <option value="rare">Rare</option>
              <option value="epic">Epic</option>
              <option value="legendary">Legendary</option>
              <option value="mythic">Mythic</option>
              <option value="exclusive">Exclusive</option>
            </select>
            <input
              type="number"
              value={draft.price}
              onChange={(e) => setDraft({ ...draft, price: Number(e.target.value) })}
              placeholder="Price YOS"
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white font-num"
            />
            <input
              type="number"
              value={draft.discountPercent}
              onChange={(e) => setDraft({ ...draft, discountPercent: Number(e.target.value) })}
              placeholder="Discount %"
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white font-num"
            />
            <input
              value={draft.model3dTag}
              onChange={(e) => setDraft({ ...draft, model3dTag: e.target.value })}
              placeholder="3D Model Tag (e.g. hero_cyber)"
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
            />
            <label className="flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 cursor-pointer font-bold">
              <Upload className="w-4 h-4 text-purple-300" />
              <span>{draft.imageUrl ? (lang === 'ar' ? 'تم تحميل الصورة ✓' : 'Image Ready ✓') : (lang === 'ar' ? 'رفع صورة' : 'Upload Image')}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => handleFileUpload(e.target.files?.[0])}
              />
            </label>
          </div>
          <div className="mt-3 flex justify-end">
            <button
              onClick={async () => {
                if (!draft.nameEn.trim() && !draft.nameAr.trim()) {
                  notify(lang === 'ar' ? 'أدخل اسم العنصر' : 'Item name required', 'err');
                  return;
                }
                try {
                  const res = await adminApi.createShopItem({
                    name: { ar: draft.nameAr || draft.nameEn, en: draft.nameEn || draft.nameAr },
                    slot: draft.slot,
                    rarity: draft.rarity,
                    price: draft.price,
                    discountPercent: draft.discountPercent,
                    offerType: draft.offerType,
                    model3dTag: draft.model3dTag,
                    imageUrl: draft.imageUrl,
                  });
                  setItems((prev) => [res.item, ...prev]);
                  setDraft({ ...draft, nameAr: '', nameEn: '', imageUrl: '' });
                  notify(lang === 'ar' ? 'تمت إضافة العنصر للمتجر' : 'Shop item created');
                } catch (err) {
                  notify(err instanceof Error ? err.message : 'Create failed', 'err');
                }
              }}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-xs font-black text-white flex items-center gap-1.5"
            >
              <ShoppingBag className="w-4 h-4" />
              {lang === 'ar' ? 'نشر في المتجر' : 'Publish Item'}
            </button>
          </div>
        </AdminCard>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <AdminCard title={`${lang === 'ar' ? 'عناصر المتجر' : 'Catalog Items'} (${items.length})`} className="xl:col-span-2">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {items.map((item) => (
              <div key={item.id} className="p-3.5 rounded-xl bg-[#07090f] border border-white/10 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-white">{item.name[lang]}</div>
                    <div className="text-[10px] text-slate-400">
                      {item.slot} · {item.rarity.toUpperCase()} · 3D: {item.model3dTag}
                    </div>
                  </div>
                  <StatusBadge
                    tone={item.visible ? 'emerald' : 'slate'}
                    label={item.visible ? 'VISIBLE' : 'HIDDEN'}
                  />
                </div>
                {item.imageUrl && (
                  <img src={item.imageUrl} alt={item.name.en} className="w-full h-24 object-cover rounded-lg border border-white/10" />
                )}
                <div className="flex items-center justify-between pt-1">
                  <span className="font-num font-black text-amber-300">
                    {item.price} YOS {item.discountPercent > 0 ? `(-${item.discountPercent}%)` : ''}
                  </span>
                  {canWrite && (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={async () => {
                          const r = await adminApi.updateShopItem(item.id, { visible: !item.visible, reason: 'Toggle visibility' });
                          setItems((prev) => prev.map((x) => (x.id === item.id ? r.item : x)));
                        }}
                        className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-slate-200"
                        title={item.visible ? 'Hide' : 'Show'}
                      >
                        {item.visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        onClick={() =>
                          askConfirm({
                            title: lang === 'ar' ? 'حذف عنصر من المتجر' : 'Delete Shop Item',
                            description: `${item.name[lang]} (${item.id})`,
                            requireReason: true,
                            danger: true,
                            onConfirm: async (reason) => {
                              await adminApi.deleteShopItem(item.id, reason);
                              setItems((prev) => prev.filter((x) => x.id !== item.id));
                              notify(lang === 'ar' ? 'تم الحذف' : 'Deleted');
                            },
                          })
                        }
                        className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </AdminCard>

        <AdminCard title={lang === 'ar' ? 'سجل المشتريات والاسترداد والحزم' : 'Bundles, Purchases & Refunds'}>
          <div className="space-y-4 text-xs">
            <div className="space-y-2">
              <div className="font-bold text-purple-200">{lang === 'ar' ? 'الحزم الترويجية' : 'Active Bundles'}</div>
              {bundles.map((b) => (
                <div key={b.id} className="p-2.5 rounded-xl bg-[#07090f] border border-white/10">
                  <div className="font-bold text-white">{b.name[lang]}</div>
                  <div className="text-[11px] text-amber-300 font-num">{b.bundlePrice} YOS · {b.itemIds.length} items</div>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <div className="font-bold text-blue-200">{lang === 'ar' ? 'أحدث عمليات الشراء' : 'Recent Purchases'}</div>
              {purchases.map((pur) => (
                <div key={pur.id} className="p-2.5 rounded-xl bg-[#07090f] border border-white/10 space-y-1">
                  <div className="flex justify-between font-bold">
                    <span className="text-white">{pur.playerName}</span>
                    <span className="font-num text-amber-300">{pur.amountCoins} YOS</span>
                  </div>
                  <div className="text-[11px] text-slate-400">{pur.itemName}</div>
                  <div className="flex items-center justify-between pt-1">
                    <StatusBadge
                      tone={pur.status === 'completed' ? 'emerald' : 'rose'}
                      label={pur.status.toUpperCase()}
                    />
                    {canWrite && pur.status === 'completed' && (
                      <button
                        onClick={() =>
                          askConfirm({
                            title: lang === 'ar' ? 'استرداد وفق سياسة المتجر' : 'Issue Policy Refund',
                            description: `${pur.playerName} -> +${pur.amountCoins} YOS (${pur.itemName})`,
                            requireReason: true,
                            danger: true,
                            onConfirm: async (reason) => {
                              const r = await adminApi.refundPurchase(pur.id, reason);
                              setPurchases((prev) => prev.map((x) => (x.id === pur.id ? r.purchase : x)));
                              notify(lang === 'ar' ? 'تم استرداد العملات' : 'Purchase refunded');
                            },
                          })
                        }
                        className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 font-bold"
                      >
                        {lang === 'ar' ? 'استرداد' : 'Refund'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </AdminCard>
      </div>
    </div>
  );
};
