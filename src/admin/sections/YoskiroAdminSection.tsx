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
  Users,
} from 'lucide-react';
import type { SanitizedStaff } from '../adminApi';
import { AdminCard, StatusBadge, type AdminLang, type ConfirmRequest } from '../adminUi';
import {
  yoskiroApi,
  type AdminYoskiroOverviewPayload,
  type YoskiroStyleId,
} from '../../game/yoskiroApi';

export const YoskiroAdminSection: React.FC<{
  lang: AdminLang;
  staff: SanitizedStaff;
  notify: (msg: string, tone?: 'ok' | 'err') => void;
  askConfirm: (req: ConfirmRequest) => void;
}> = ({ lang, notify, askConfirm }) => {
  const [data, setData] = useState<AdminYoskiroOverviewPayload | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Code Generator form state
  const [genGrantMode, setGenGrantMode] = useState<'full_collection' | 'skin_only'>('full_collection');
  const [genPlayerId, setGenPlayerId] = useState('');
  const [genExpiryDays, setGenExpiryDays] = useState(30);
  const [genMaxUses, setGenMaxUses] = useState(1);
  const [genSendMail, setGenSendMail] = useState(true);

  // Grant form state
  const [grantPlayerId, setGrantPlayerId] = useState('');
  const [grantMode, setGrantMode] = useState<'full_collection' | 'skin_only'>('full_collection');

  // Config draft
  const [releaseDateInput, setReleaseDateInput] = useState('');
  const [dropRateInput, setDropRateInput] = useState('0.01');
  const [cooldownInput, setCooldownInput] = useState('60');

  const refresh = useCallback(async () => {
    setBusy(true);
    try {
      const res = await yoskiroApi.adminOverview();
      setData(res);
      setReleaseDateInput(res.config.releaseDate.slice(0, 10));
      setDropRateInput(String(res.config.vaultDropRatePercent));
      setCooldownInput(String(res.config.vaultCooldownSec));
      if (!genPlayerId && res.ownerTarget?.playerId) {
        setGenPlayerId(res.ownerTarget.playerId);
      }
      if (!grantPlayerId && res.ownerTarget?.playerId) {
        setGrantPlayerId(res.ownerTarget.playerId);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load YOSKIRO data', 'err');
    } finally {
      setBusy(false);
    }
  }, [genPlayerId, grantPlayerId, notify]);

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateConfigPatch = async (patch: Parameters<typeof yoskiroApi.adminUpdateConfig>[0], label: string) => {
    try {
      await yoskiroApi.adminUpdateConfig(patch);
      notify(label, 'ok');
      void refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', 'err');
    }
  };

  const toggleStyle = (styleId: YoskiroStyleId) => {
    if (!data) return;
    const exists = data.config.enabledStyles.includes(styleId);
    const next = exists
      ? data.config.enabledStyles.filter((s) => s !== styleId)
      : [...data.config.enabledStyles, styleId];
    if (next.length === 0) {
      notify(lang === 'ar' ? 'يجب إبقاء نمط واحد على الأقل مفعلاً.' : 'At least 1 style must stay enabled.', 'err');
      return;
    }
    void updateConfigPatch(
      { enabledStyles: next },
      lang === 'ar' ? 'تم تحديث أنماط YOSKIRO' : 'Updated YOSKIRO styles',
    );
  };

  const toggleCosmetic = (cosmeticId: string) => {
    if (!data) return;
    if (cosmeticId === 'skin_yoskiro' || cosmeticId === 'skin_yoskiro_queen') return;
    const exists = data.config.enabledCosmetics.includes(cosmeticId);
    const next = exists
      ? data.config.enabledCosmetics.filter((id) => id !== cosmeticId)
      : [...data.config.enabledCosmetics, cosmeticId];
    void updateConfigPatch(
      { enabledCosmetics: next },
      lang === 'ar' ? 'تم تحديث عناصر المجموعة' : 'Updated collection items',
    );
  };

  const handleGenerateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await yoskiroApi.adminGenerateCode({
        grantMode: genGrantMode,
        assignedPlayerId: genPlayerId.trim() || null,
        expiryDays: genExpiryDays,
        maxUses: genMaxUses,
        sendToPartnerMail: genSendMail,
      });
      notify(
        lang === 'ar'
          ? `تم توليد كود YKING (${res.code.code})${res.mailed ? ' وإرساله لبريد الشريك' : ''}`
          : `Generated ${res.code.code}${res.mailed ? ' and sent to Partner Mail' : ''}`,
        'ok',
      );
      void refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Generation failed', 'err');
    }
  };

  const handleDirectGrant = () => {
    const pid = grantPlayerId.trim();
    if (!pid) {
      notify(lang === 'ar' ? 'حدد معرف اللاعب أولاً.' : 'Select a player ID first.', 'err');
      return;
    }
    askConfirm({
      title: lang === 'ar' ? 'منح YOSKIRO — الملك المحظور' : 'Grant YOSKIRO — Forbidden King',
      description:
        lang === 'ar'
          ? `سيتم منح ${grantMode === 'full_collection' ? 'المجموعة الكاملة (6 عناصر)' : 'السكن فقط'} للحساب: ${pid}.`
          : `Grant ${grantMode === 'full_collection' ? 'full 6-item collection' : 'skin only'} to player: ${pid}.`,
      confirmLabel: lang === 'ar' ? 'تأكيد المنح' : 'Confirm Grant',
      onConfirm: async () => {
        await yoskiroApi.adminGrant({ playerId: pid, grantMode });
        notify(lang === 'ar' ? 'تم منح YOSKIRO بنجاح!' : 'Granted YOSKIRO!', 'ok');
        void refresh();
      },
    });
  };

  const handleCopy = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1500);
  };

  if (!data) {
    return (
      <div className="p-8 text-center text-slate-300 text-sm">
        {lang === 'ar' ? 'جاري تحميل لوحة تحكم YOSKIRO...' : 'Loading YOSKIRO control panel...'}
      </div>
    );
  }

  return (
    <div className="space-y-6 text-xs">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          [lang === 'ar' ? 'المالكون الحقيقيون' : 'Real Owners', data.stats.realOwners, 'text-amber-300'],
          [lang === 'ar' ? 'الأكواد النشطة' : 'Active Codes', data.stats.activeCodes, 'text-emerald-300'],
          [lang === 'ar' ? 'الأكواد المستردة' : 'Redeemed', data.stats.redeemedCodes, 'text-purple-300'],
          [lang === 'ar' ? 'محاولات الصندوق' : 'Vault Rolls', data.stats.totalVaultRolls, 'text-sky-300'],
          [lang === 'ar' ? 'انتصارات 0.01%' : 'Vault Wins', data.stats.vaultWins, 'text-amber-300'],
          [lang === 'ar' ? 'الحالة' : 'Status', data.config.enabled ? 'LIVE' : 'OFF', data.config.enabled ? 'text-emerald-300' : 'text-rose-300'],
        ].map(([label, val, tone]) => (
          <div key={String(label)} className="p-3.5 rounded-2xl bg-[#0d111a] border border-purple-500/25">
            <div className="text-[11px] text-slate-400">{label}</div>
            <div className={`font-num font-black text-xl mt-1 ${tone}`}>{val}</div>
          </div>
        ))}
      </div>

      {/* Master Switches, Release Date & Transparent Odds */}
      <AdminCard
        title={lang === 'ar' ? 'التحكم الرئيسي في YOSKIRO — الملك المحظور' : 'YOSKIRO Master Control'}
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
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  void updateConfigPatch(
                    { enabled: !data.config.enabled },
                    data.config.enabled
                      ? lang === 'ar' ? 'تم إيقاف YOSKIRO' : 'YOSKIRO disabled'
                      : lang === 'ar' ? 'تم تفعيل YOSKIRO' : 'YOSKIRO enabled',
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
                  void updateConfigPatch(
                    { eventActive: !data.config.eventActive },
                    lang === 'ar' ? 'تم تحديث حالة الفعالية' : 'Updated event status',
                  )
                }
                className={`px-3.5 py-2 rounded-xl font-black flex items-center gap-1.5 border ${
                  data.config.eventActive
                    ? 'bg-purple-500/25 border-purple-400/50 text-purple-200'
                    : 'bg-slate-600/20 border-slate-500/40 text-slate-300'
                }`}
              >
                <Crown className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? (data.config.eventActive ? 'الفعالية نشطة' : 'الفعالية متوقفة') : data.config.eventActive ? 'Event ACTIVE' : 'Event CLOSED'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400 font-bold">
                  {lang === 'ar' ? 'تاريخ الإصدار' : 'Release Date'}
                </span>
                <input
                  type="date"
                  value={releaseDateInput}
                  onChange={(e) => setReleaseDateInput(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400 font-bold">
                  {lang === 'ar' ? 'نسبة الصندوق %' : 'Vault Odds %'}
                </span>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  max="100"
                  value={dropRateInput}
                  onChange={(e) => setDropRateInput(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400 font-bold">
                  {lang === 'ar' ? 'التهدئة (ث)' : 'Cooldown (s)'}
                </span>
                <input
                  type="number"
                  min="5"
                  max="86400"
                  value={cooldownInput}
                  onChange={(e) => setCooldownInput(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white font-mono"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={() =>
                void updateConfigPatch(
                  {
                    releaseDate: releaseDateInput ? `${releaseDateInput}T00:00:00.000Z` : undefined,
                    vaultDropRatePercent: Number(dropRateInput) || 0.01,
                    vaultCooldownSec: Number(cooldownInput) || 60,
                  },
                  lang === 'ar' ? 'تم حفظ إعدادات الإصدار والاحتمالات' : 'Saved release date & odds',
                )
              }
              className="px-4 py-2 rounded-xl bg-amber-400 text-[#090710] font-black"
            >
              {lang === 'ar' ? 'حفظ الإعدادات' : 'Save Settings'}
            </button>
          </div>

          {/* Toggle 4 Styles & 6 Linked Items */}
          <div className="space-y-3">
            <div>
              <div className="font-bold text-slate-300 mb-1.5">
                {lang === 'ar' ? 'الأنماط الإلهية الأربعة:' : '4 Divine Styles:'}
              </div>
              <div className="grid grid-cols-2 gap-2">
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
                {lang === 'ar' ? 'العناصر المرتبطة بالمجموعة:' : 'Linked Collection Items:'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {data.collection.map((c) => {
                  const on = data.config.enabledCosmetics.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={c.id === 'skin_yoskiro' || c.id === 'skin_yoskiro_queen'}
                      onClick={() => toggleCosmetic(c.id)}
                      className={`px-2 py-1.5 rounded-lg border text-start text-[10px] font-bold flex items-center justify-between gap-1 disabled:opacity-80 ${
                        on ? 'bg-amber-500/15 border-amber-400/45 text-amber-100' : 'bg-[#07090f] border-white/10 text-slate-400'
                      }`}
                    >
                      <span className="truncate">
                        {c.id === 'skin_yoskiro'
                          ? 'KING'
                          : c.id === 'skin_yoskiro_queen'
                            ? 'QUEEN'
                            : c.slot.toUpperCase()}
                      </span>
                      <span>{on ? '✓' : '—'}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </AdminCard>

      {/* Grant to Player & Issue YKING Code */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <AdminCard title={lang === 'ar' ? 'منح مباشر للاعب' : 'Direct Grant to Player'}>
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-[10px] text-slate-400 font-bold">{lang === 'ar' ? 'معرف اللاعب' : 'Player ID'}</span>
              <input
                list="yoskiro-known-players"
                value={grantPlayerId}
                onChange={(e) => setGrantPlayerId(e.target.value)}
                placeholder="Player ID..."
                className="w-full px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white font-mono"
              />
              <datalist id="yoskiro-known-players">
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
            <div className="flex gap-2">
              <select
                value={grantMode}
                onChange={(e) => setGrantMode(e.target.value as 'full_collection' | 'skin_only')}
                className="flex-1 px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white"
              >
                <option value="full_collection">
                  {lang === 'ar' ? 'المجموعة الكاملة (7 عناصر)' : 'Full Collection (7 items)'}
                </option>
                <option value="skin_only">
                  {lang === 'ar' ? 'السكنين فقط (الملك + الملكة)' : 'Skins Only (King + Queen)'}
                </option>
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

        <AdminCard title={lang === 'ar' ? 'إصدار كود استرداد YKING حصري' : 'Issue Exclusive YKING Code'}>
          <form onSubmit={handleGenerateCode} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400 font-bold">{lang === 'ar' ? 'ربط بحساب (اختياري)' : 'Bind Player (optional)'}</span>
                <input
                  list="yoskiro-known-players"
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
                  <option value="full_collection">{lang === 'ar' ? 'المجموعة الكاملة (6)' : 'Full Collection (6)'}</option>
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
                <span className="text-[10px] text-slate-400 font-bold">{lang === 'ar' ? 'عدد الاستخدامات' : 'Max Uses'}</span>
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
                <span>{lang === 'ar' ? 'إرسال لبريد الشريك تلقائياً' : 'Deliver to Partner Mail'}</span>
              </label>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-black flex items-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'توليد كود' : 'Generate Code'}</span>
              </button>
            </div>
          </form>
        </AdminCard>
      </div>

      {/* Codes Table */}
      <AdminCard title={lang === 'ar' ? `أكواد YOSKIRO (${data.codes.length})` : `YOSKIRO Codes (${data.codes.length})`}>
        {data.codes.length === 0 ? (
          <div className="text-slate-400 py-4 text-center">
            {lang === 'ar' ? 'لم يتم إصدار أكواد YKING بعد.' : 'No YKING codes issued yet.'}
          </div>
        ) : (
          <div className="overflow-x-auto yos-scroll">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="text-slate-400 border-b border-white/10 text-[11px]">
                  <th className="py-2 px-2 text-start">Code</th>
                  <th className="py-2 px-2 text-start">Mode</th>
                  <th className="py-2 px-2 text-start">Bound</th>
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
                          await yoskiroApi.adminToggleCode(c.id, !c.disabled);
                          void refresh();
                        }}
                        className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] font-bold"
                      >
                        {c.disabled ? 'Enable' : 'Disable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>

      {/* Real Owners & Redemptions */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <AdminCard
          title={lang === 'ar' ? `المالكون الفعليون (${data.stats.realOwners})` : `Real Owners (${data.stats.realOwners})`}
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
                  <StatusBadge tone={o.source === 'vault_001' ? 'amber' : 'purple'} label={o.source.toUpperCase()} />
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
