import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  KeyRound,
  Mail,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type { SanitizedStaff } from '../adminApi';
import { AdminCard, StatusBadge, type AdminLang, type ConfirmRequest } from '../adminUi';
import { vault50Api, type AdminVault50OverviewPayload } from '../../game/vault50Api';
import { VAULT50_DIVISIONS, VAULT_50_MAP, type Vault50Division } from '../../game/vault50Catalog';

export const Vault50AdminSection: React.FC<{
  lang: AdminLang;
  staff: SanitizedStaff;
  notify: (msg: string, tone?: 'ok' | 'err') => void;
  askConfirm: (req: ConfirmRequest) => void;
}> = ({ lang, notify, askConfirm }) => {
  const [data, setData] = useState<AdminVault50OverviewPayload | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [division, setDivision] = useState<'all' | Vault50Division>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'redeemed' | 'revoked' | 'expired'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  // Batch generator
  const [assignedPlayerId, setAssignedPlayerId] = useState('');
  const [expiryDays, setExpiryDays] = useState(180);
  const [sendToMail, setSendToMail] = useState(false);

  const refresh = useCallback(async () => {
    setBusy(true);
    try {
      const res = await vault50Api.adminOverview();
      setData(res);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load Vault 50', 'err');
    } finally {
      setBusy(false);
    }
  }, [notify]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const filteredCodes = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.codes.filter((c) => {
      const skin = VAULT_50_MAP[c.skinId];
      if (division !== 'all' && skin?.division !== division) return false;
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.code.toLowerCase().includes(q) ||
        c.codeLabel.toLowerCase().includes(q) ||
        c.skinId.toLowerCase().includes(q) ||
        (skin?.name.en.toLowerCase().includes(q) ?? false) ||
        (skin?.name.ar.toLowerCase().includes(q) ?? false)
      );
    });
  }, [data, query, division, statusFilter]);

  const handleCopyOne = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1400);
  };

  const handleCopyAllVisible = () => {
    const lines = filteredCodes
      .filter((c) => c.status === 'active')
      .map((c) => {
        const skin = VAULT_50_MAP[c.skinId];
        return `${c.codeLabel} | ${skin?.name.en ?? c.skinId} | ${c.code}`;
      });
    void navigator.clipboard?.writeText(lines.join('\n'));
    setCopiedAll(true);
    notify(
      lang === 'ar'
        ? `تم نسخ ${lines.length} كود نشط!`
        : `Copied ${lines.length} active codes!`,
      'ok',
    );
    window.setTimeout(() => setCopiedAll(false), 1800);
  };

  const handleGenerateSet = () => {
    askConfirm({
      title: lang === 'ar' ? 'توليد مجموعة جديدة من 50 كود' : 'Generate Fresh 50-Code Set',
      description:
        lang === 'ar'
          ? `سيتم توليد 50 كوداً فريداً جديداً (كود لكل سكن غير منزّل)${sendToMail ? ' وإرسالها لبريد الشريك' : ''}.`
          : `Generate 50 brand-new unique codes (1 per unreleased skin)${sendToMail ? ' and deliver to Partner Mail' : ''}.`,
      confirmLabel: lang === 'ar' ? 'توليد 50 كود' : 'Generate 50',
      onConfirm: async () => {
        const res = await vault50Api.adminGenerateSet({
          assignedPlayerId: assignedPlayerId.trim() || null,
          expiryDays,
          maxUses: 1,
          sendToPartnerMail: sendToMail,
        });
        notify(
          lang === 'ar'
            ? `تم توليد ${res.count} كود جديد بنجاح!`
            : `Generated ${res.count} unique codes!`,
          'ok',
        );
        void refresh();
      },
    });
  };

  const handleExport = (format: 'csv' | 'json') => {
    window.open(`/api/admin/vault-50/export?format=${format}`, '_blank', 'noopener');
  };

  if (!data) {
    return (
      <div className="p-8 text-center text-slate-300 text-sm">
        {lang === 'ar' ? 'جاري تحميل خزنة الـ50 سكن...' : 'Loading Vault 50...'}
      </div>
    );
  }

  return (
    <div className="space-y-6 text-xs">
      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          [lang === 'ar' ? 'سكنات غير منزّلة' : 'Unreleased Skins', data.stats.totalSkins, 'text-amber-300'],
          [lang === 'ar' ? 'إجمالي الأكواد' : 'Total Codes', data.stats.totalCodes, 'text-white'],
          [lang === 'ar' ? 'أكواد نشطة' : 'Active', data.stats.activeCodes, 'text-emerald-300'],
          [lang === 'ar' ? 'مستردة' : 'Redeemed', data.stats.redeemedCodes, 'text-purple-300'],
          [lang === 'ar' ? 'معطّلة' : 'Revoked', data.stats.revokedCodes, 'text-rose-300'],
          [lang === 'ar' ? 'عمليات الفتح' : 'Unlocks', data.stats.totalRedemptions, 'text-sky-300'],
        ].map(([label, val, tone]) => (
          <div key={String(label)} className="p-3.5 rounded-2xl bg-[#0d111a] border border-amber-400/20">
            <div className="text-[11px] text-slate-400">{label}</div>
            <div className={`font-num font-black text-xl mt-1 ${tone}`}>{val}</div>
          </div>
        ))}
      </div>

      {/* Batch Controls */}
      <AdminCard
        title={lang === 'ar' ? 'إدارة أكواد الـ50 سكن أسطوري (غير منزّلة)' : 'Vault 50 Unreleased Code Manager'}
        right={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopyAllVisible}
              className="px-3 py-1.5 rounded-lg bg-amber-400 text-[#090710] font-black flex items-center gap-1.5"
            >
              {copiedAll ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{lang === 'ar' ? 'نسخ كل الأكواد النشطة' : 'Copy Active Codes'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport('csv')}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 font-bold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport('json')}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 font-bold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>
            <button
              type="button"
              onClick={() => void refresh()}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 font-bold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            </button>
          </div>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400 font-bold">
              {lang === 'ar' ? 'ربط بحساب لاعب (اختياري)' : 'Bind Player (optional)'}
            </span>
            <input
              list="vault50-players"
              value={assignedPlayerId}
              onChange={(e) => setAssignedPlayerId(e.target.value)}
              placeholder="PUBLIC if empty"
              className="w-full px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white font-mono"
            />
            <datalist id="vault50-players">
              {data.ownerTarget?.playerId && (
                <option value={data.ownerTarget.playerId}>
                  {data.ownerTarget.displayName} (OWNER)
                </option>
              )}
              {data.knownPlayers.map((p) => (
                <option key={p.playerId} value={p.playerId}>
                  {p.displayName}
                </option>
              ))}
            </datalist>
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400 font-bold">
              {lang === 'ar' ? 'الصلاحية (أيام)' : 'Expiry Days'}
            </span>
            <input
              type="number"
              min={1}
              max={365}
              value={expiryDays}
              onChange={(e) => setExpiryDays(Number(e.target.value) || 180)}
              className="w-full px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white font-mono"
            />
          </label>
          <label className="flex items-center gap-2 py-2 text-slate-200 font-bold">
            <input
              type="checkbox"
              checked={sendToMail}
              onChange={(e) => setSendToMail(e.target.checked)}
            />
            <Mail className="w-3.5 h-3.5 text-amber-300" />
            <span>{lang === 'ar' ? 'إرسال لبريد الشريك' : 'Send to Partner Mail'}</span>
          </label>
          <button
            type="button"
            onClick={handleGenerateSet}
            className="px-4 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-black flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'ar' ? 'توليد دفعة 50 كود' : 'Generate 50 Set'}</span>
          </button>
        </div>
      </AdminCard>

      {/* Filter & 50 Codes Table */}
      <AdminCard
        title={lang === 'ar' ? `جدول الأكواد (${filteredCodes.length})` : `Codes Table (${filteredCodes.length})`}
        right={<KeyRound className="w-4 h-4 text-amber-300" />}
      >
        <div className="flex flex-wrap gap-2 mb-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute top-2.5 start-2.5" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === 'ar' ? 'بحث بالكود أو السكن...' : 'Search code or skin...'}
              className="w-full ps-8 pe-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white"
            />
          </div>
          <select
            value={division}
            onChange={(e) => setDivision(e.target.value as 'all' | Vault50Division)}
            className="px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white"
          >
            <option value="all">{lang === 'ar' ? 'كل الفئات (50)' : 'All Divisions'}</option>
            {VAULT50_DIVISIONS.map((d) => (
              <option key={d.id} value={d.id}>
                {lang === 'ar' ? d.ar : d.en}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white"
          >
            <option value="all">All Status</option>
            <option value="active">ACTIVE</option>
            <option value="redeemed">REDEEMED</option>
            <option value="revoked">REVOKED</option>
            <option value="expired">EXPIRED</option>
          </select>
        </div>

        <div className="overflow-x-auto yos-scroll max-h-[520px]">
          <table className="w-full text-start border-collapse">
            <thead className="sticky top-0 bg-[#0d111a]">
              <tr className="text-slate-400 border-b border-white/10 text-[11px]">
                <th className="py-2 px-2 text-start">Slot</th>
                <th className="py-2 px-2 text-start">Skin</th>
                <th className="py-2 px-2 text-start">Code</th>
                <th className="py-2 px-2 text-start">Status</th>
                <th className="py-2 px-2 text-start">Uses</th>
                <th className="py-2 px-2 text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredCodes.map((c) => {
                const skin = VAULT_50_MAP[c.skinId];
                return (
                  <tr key={c.id} className="border-b border-white/5 hover:bg-white/5">
                    <td className="py-2 px-2 font-mono font-bold text-slate-300 whitespace-nowrap">{c.codeLabel}</td>
                    <td className="py-2 px-2 font-bold text-white whitespace-nowrap">{skin?.name[lang] ?? c.skinId}</td>
                    <td className="py-2 px-2 font-mono font-bold text-amber-200 whitespace-nowrap">{c.code}</td>
                    <td className="py-2 px-2">
                      <StatusBadge
                        tone={c.status === 'active' ? 'emerald' : c.status === 'redeemed' ? 'purple' : c.status === 'expired' ? 'amber' : 'rose'}
                        label={c.status.toUpperCase()}
                      />
                    </td>
                    <td className="py-2 px-2 font-mono">{c.usesUsed}/{c.maxUses}</td>
                    <td className="py-2 px-2 text-end whitespace-nowrap space-x-1 rtl:space-x-reverse">
                      <button
                        type="button"
                        onClick={() => handleCopyOne(c.id, c.code)}
                        className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] font-bold"
                      >
                        {copiedId === c.id ? <Check className="w-3 h-3 inline" /> : <Copy className="w-3 h-3 inline" />}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await vault50Api.adminToggleCode(c.id, !c.disabled);
                          void refresh();
                        }}
                        className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] font-bold"
                      >
                        {c.disabled ? 'Enable' : 'Disable'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </AdminCard>

      {/* Redemption Log */}
      <AdminCard
        title={lang === 'ar' ? `سجل استردادات خزنة 50 (${data.redemptions.length})` : `Vault 50 Redemptions (${data.redemptions.length})`}
        right={<ShieldCheck className="w-4 h-4 text-emerald-300" />}
      >
        {data.redemptions.length === 0 ? (
          <div className="text-slate-400 text-center py-4">
            {lang === 'ar' ? 'لم يُسترد أي كود من الخزنة بعد.' : 'No vault codes redeemed yet.'}
          </div>
        ) : (
          <div className="space-y-1.5">
            {data.redemptions.map((r) => (
              <div key={r.id} className="p-2.5 rounded-xl bg-[#07090f] border border-white/10 flex items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-white">{r.displayName}</span>{' '}
                  <span className="text-purple-300 font-semibold">→ {VAULT_50_MAP[r.skinId]?.name[lang] ?? r.skinId}</span>
                  <div className="font-mono text-[10px] text-amber-200">{r.code}</div>
                </div>
                <span className="font-mono text-[10px] text-slate-400">{r.redeemedAt.slice(0, 19).replace('T', ' ')}</span>
              </div>
            ))}
          </div>
        )}
      </AdminCard>
    </div>
  );
};
