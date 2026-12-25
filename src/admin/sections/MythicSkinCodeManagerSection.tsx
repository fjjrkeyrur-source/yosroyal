import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  KeyRound,
  Mail,
  RefreshCw,
  ShieldBan,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AdminCard, StatusBadge, type AdminLang, type ConfirmRequest } from '../adminUi';
import type { SanitizedStaff } from '../adminApi';
import {
  skinCodeApi,
  type AdminSkinCodesOverviewPayload,
} from '../../game/skinCodeApi';

interface Props {
  lang: AdminLang;
  staff: SanitizedStaff;
  notify: (msg: string, tone?: 'ok' | 'err') => void;
  askConfirm: (req: ConfirmRequest) => void;
}

export const MythicSkinCodeManagerSection: React.FC<Props> = ({
  lang,
  notify,
  askConfirm,
}) => {
  const isAr = lang === 'ar';
  const [data, setData] = useState<AdminSkinCodesOverviewPayload | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [skinFilter, setSkinFilter] = useState<string>('all');

  // Batch 10 generator controls
  const [batchTargetPlayer, setBatchTargetPlayer] = useState<string>('');
  const [batchExpiryDays, setBatchExpiryDays] = useState<number>(30);
  const [batchMaxUses, setBatchMaxUses] = useState<number>(1);
  const [batchSendMail, setBatchSendMail] = useState<boolean>(true);

  // Single / Custom generator controls
  const [customSkinId, setCustomSkinId] = useState<string>('skin_skeleton_god');
  const [customQty, setCustomQty] = useState<number>(1);
  const [customMaxUses, setCustomMaxUses] = useState<number>(1);
  const [customExpiryDays, setCustomExpiryDays] = useState<number>(30);
  const [customPlayer, setCustomPlayer] = useState<string>('');
  const [customSendMail, setCustomSendMail] = useState<boolean>(true);

  const load = useCallback(async () => {
    try {
      const ov = await skinCodeApi.adminOverview();
      setData(ov);
      if (!batchTargetPlayer && ov.ownerTarget?.playerId) {
        setBatchTargetPlayer(ov.ownerTarget.playerId);
      }
    } catch {
      notify(isAr ? 'تعذر تحميل إدارة أكواد السكنات.' : 'Failed to load skin code manager.', 'err');
    }
  }, [batchTargetPlayer, isAr, notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      notify(isAr ? 'تم نسخ الكود.' : 'Code copied.');
      window.setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1600);
    } catch {
      notify(text);
    }
  };

  const handleGenerateSet10 = () => {
    askConfirm({
      title: isAr ? 'توليد 10 أكواد أسطورية جديدة' : 'Generate 10 New Mythic Skin Codes',
      description: batchSendMail
        ? isAr
          ? 'سيتم توليد 10 أكواد فريدة وإرسالها كـ 10 رسائل منفصلة في YOS PARTNER MAIL.'
          : 'Creates 10 unique codes and delivers 10 separate messages to YOS PARTNER MAIL.'
        : isAr
          ? 'سيتم توليد 10 أكواد جديدة وحفظها في النظام.'
          : 'Creates 10 unique codes in the database.',
      confirmLabel: isAr ? 'توليد 10 أكواد' : 'Generate 10 Codes',
      onConfirm: async () => {
        setBusy(true);
        try {
          const res = await skinCodeApi.adminGenerateSet({
            assignedPlayerId: batchTargetPlayer || null,
            expiryDays: batchExpiryDays,
            maxUses: batchMaxUses,
            sendToPartnerMail: batchSendMail,
          });
          notify(
            isAr
              ? `تم إنشاء ${res.created.length} أكواد (أُرسلت ${res.mailedCount} رسالة منفصلة).`
              : `Created ${res.created.length} codes (${res.mailedCount} separate mails delivered).`,
          );
          await load();
        } catch {
          notify(isAr ? 'فشل توليد الأكواد.' : 'Failed to generate batch.', 'err');
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const handleGenerateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await skinCodeApi.adminGenerate({
        skinId: customSkinId,
        quantity: customQty,
        maxUses: customMaxUses,
        expiryDays: customExpiryDays,
        assignedPlayerId: customPlayer || null,
        sendToPartnerMail: customSendMail,
      });
      notify(
        isAr
          ? `تم توليد ${res.created.length} كود جديد (بريد: ${res.mailedCount}).`
          : `Generated ${res.created.length} code(s) (mailed: ${res.mailedCount}).`,
      );
      await load();
    } catch {
      notify(isAr ? 'فشل توليد الكود.' : 'Failed to generate code.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const filteredCodes = (data?.codes ?? []).filter((c) =>
    skinFilter === 'all' ? true : c.skinId === skinFilter,
  );

  return (
    <div className="space-y-5 text-xs">
      {/* Stats KPIs */}
      {data && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            [isAr ? 'السكنات الحصرية' : 'Mythic Skins', data.stats.totalSkins, 'text-amber-300'],
            [isAr ? 'إجمالي الأكواد' : 'Total Codes', data.stats.totalCodes, 'text-white'],
            [isAr ? 'نشطة' : 'Active', data.stats.activeCodes, 'text-emerald-300'],
            [isAr ? 'مستخدمة' : 'Redeemed', data.stats.redeemedCodes, 'text-purple-300'],
            [isAr ? 'منتهية' : 'Expired', data.stats.expiredCodes, 'text-amber-400'],
            [isAr ? 'معطّلة' : 'Revoked', data.stats.revokedCodes, 'text-rose-300'],
          ].map(([lbl, val, cls]) => (
            <div key={String(lbl)} className="p-3.5 rounded-2xl bg-[#0d111a] border border-purple-500/20">
              <div className="text-[10.5px] text-slate-400">{lbl}</div>
              <div className={`font-num font-black text-xl mt-0.5 ${cls}`}>{val}</div>
            </div>
          ))}
        </div>
      )}

      {/* Batch 10 Generator + Custom Generator */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <AdminCard
          title={isAr ? 'توليد مجموعة 10 أكواد أسطورية وإرسالها منفصلة' : 'Generate & Mail Set of 10 Unique Codes'}
          right={
            <button
              type="button"
              onClick={() => void load()}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200"
              title="Refresh"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          }
        >
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[10.5px] text-slate-400 mb-1">
                  {isAr ? 'تخصيص للاعب' : 'Bind to Player'}
                </label>
                <select
                  value={batchTargetPlayer}
                  onChange={(e) => setBatchTargetPlayer(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
                >
                  <option value="">{isAr ? 'عام (أي لاعب)' : 'Public (Any Player)'}</option>
                  {(data?.knownPlayers ?? []).map((p) => (
                    <option key={p.playerId} value={p.playerId}>
                      {p.displayName} ({p.email || p.playerId.slice(0, 8)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10.5px] text-slate-400 mb-1">
                  {isAr ? 'صلاحية (أيام)' : 'Expiry (Days)'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={batchExpiryDays}
                  onChange={(e) => setBatchExpiryDays(Number(e.target.value) || 30)}
                  className="w-full px-2.5 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
                />
              </div>
              <div>
                <label className="block text-[10.5px] text-slate-400 mb-1">
                  {isAr ? 'مرات الاستخدام' : 'Max Uses'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={batchMaxUses}
                  onChange={(e) => setBatchMaxUses(Number(e.target.value) || 1)}
                  className="w-full px-2.5 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-slate-300">
              <input
                type="checkbox"
                checked={batchSendMail}
                onChange={(e) => setBatchSendMail(e.target.checked)}
              />
              {isAr
                ? 'إرسال الـ 10 أكواد كـ 10 رسائل منفصلة في YOS PARTNER MAIL'
                : 'Deliver as 10 separate messages to YOS PARTNER MAIL'}
            </label>

            <button
              type="button"
              disabled={busy}
              onClick={handleGenerateSet10}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-500 to-purple-500 text-[#0c0a09] font-black flex items-center justify-center gap-2 hover:brightness-110 disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              {isAr ? 'إنشاء 10 أكواد جديدة الآن' : 'Generate 10 New Codes Now'}
            </button>
          </div>
        </AdminCard>

        <AdminCard title={isAr ? 'توليد أكواد فردية أو جماعية مخصصة' : 'Custom Single / Bulk Code Generator'}>
          <form onSubmit={handleGenerateCustom} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                value={customSkinId}
                onChange={(e) => setCustomSkinId(e.target.value)}
                className="px-2.5 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
              >
                {(data?.skins ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.codeLabel} — {s.name.en}
                  </option>
                ))}
              </select>
              <select
                value={customPlayer}
                onChange={(e) => setCustomPlayer(e.target.value)}
                className="px-2.5 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
              >
                <option value="">{isAr ? 'عام (أي لاعب)' : 'Public (Any Player)'}</option>
                {(data?.knownPlayers ?? []).map((p) => (
                  <option key={p.playerId} value={p.playerId}>
                    {p.displayName} ({p.email || p.playerId.slice(0, 8)})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <input
                type="number"
                min={1}
                max={50}
                value={customQty}
                onChange={(e) => setCustomQty(Number(e.target.value) || 1)}
                placeholder="Qty"
                className="px-2.5 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
                title={isAr ? 'الكمية' : 'Quantity'}
              />
              <input
                type="number"
                min={1}
                max={10000}
                value={customMaxUses}
                onChange={(e) => setCustomMaxUses(Number(e.target.value) || 1)}
                placeholder="Max Uses"
                className="px-2.5 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
                title={isAr ? 'مرات الاستخدام' : 'Max Uses'}
              />
              <input
                type="number"
                min={1}
                max={365}
                value={customExpiryDays}
                onChange={(e) => setCustomExpiryDays(Number(e.target.value) || 30)}
                placeholder="Days"
                className="px-2.5 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
                title={isAr ? 'الصلاحية بالأيام' : 'Expiry Days'}
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-slate-300">
                <input
                  type="checkbox"
                  checked={customSendMail}
                  onChange={(e) => setCustomSendMail(e.target.checked)}
                />
                {isAr ? 'إرسال بالبريد الداخلي' : 'Send via Partner Mail'}
              </label>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-black flex items-center gap-1.5 disabled:opacity-50"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {isAr ? 'توليد' : 'Generate'}
              </button>
            </div>
          </form>
        </AdminCard>
      </div>

      {/* Codes Table */}
      <AdminCard
        title={isAr ? 'سجل أكواد السكنات الأسطورية' : 'Mythic Skin Codes Registry'}
        right={
          <div className="flex items-center gap-2">
            <select
              value={skinFilter}
              onChange={(e) => setSkinFilter(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-[#07090f] border border-white/15 text-white text-[11px]"
            >
              <option value="all">{isAr ? 'كل السكنات (10)' : 'All Skins (10)'}</option>
              {(data?.skins ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.codeLabel} — {s.name.en.split('—')[0].trim()}
                </option>
              ))}
            </select>
            <a
              href="/api/admin/skin-codes/export?format=csv"
              className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold text-[11px] flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </a>
          </div>
        }
      >
        <div className="overflow-x-auto yos-scroll">
          <table className="w-full text-[11px]">
            <thead className="bg-white/8 text-amber-200">
              <tr>
                <th className="py-2 px-2 text-start">{isAr ? 'الرمز' : 'Code'}</th>
                <th className="py-2 px-2 text-start">{isAr ? 'السكن' : 'Skin'}</th>
                <th className="py-2 px-2 text-start">{isAr ? 'الحساب' : 'Bound To'}</th>
                <th className="py-2 px-2 text-center">{isAr ? 'الحالة' : 'Status'}</th>
                <th className="py-2 px-2 text-center">{isAr ? 'الاستخدام' : 'Uses'}</th>
                <th className="py-2 px-2 text-center">{isAr ? 'الانتهاء' : 'Expires'}</th>
                <th className="py-2 px-2 text-end">{isAr ? 'إجراءات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredCodes.map((c) => {
                const skin = data?.skins.find((s) => s.id === c.skinId);
                return (
                  <tr key={c.id} className="hover:bg-white/[0.03]">
                    <td className="py-2 px-2 font-mono font-black text-amber-300 whitespace-nowrap">
                      {c.code}
                    </td>
                    <td className="py-2 px-2 text-white whitespace-nowrap">
                      <span className="text-purple-300 font-bold me-1">{c.codeLabel}</span>
                      {skin?.name.en.split('—')[0].trim() ?? c.skinId}
                    </td>
                    <td className="py-2 px-2 text-slate-300 whitespace-nowrap">
                      {c.assignedDisplayName || (isAr ? 'عام' : 'PUBLIC')}
                    </td>
                    <td className="py-2 px-2 text-center">
                      <StatusBadge
                        tone={
                          c.status === 'active'
                            ? 'emerald'
                            : c.status === 'redeemed'
                              ? 'purple'
                              : c.status === 'expired'
                                ? 'amber'
                                : 'rose'
                        }
                        label={c.status.toUpperCase()}
                      />
                    </td>
                    <td className="py-2 px-2 text-center font-mono text-slate-200">
                      {c.usesUsed}/{c.maxUses}
                    </td>
                    <td className="py-2 px-2 text-center font-mono text-slate-400">
                      {c.expiresAt.slice(0, 10)}
                    </td>
                    <td className="py-2 px-2 text-end whitespace-nowrap space-x-1 rtl:space-x-reverse">
                      <button
                        type="button"
                        onClick={() => void handleCopy(c.id, c.code)}
                        className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                        title="Copy"
                      >
                        {copiedId === c.id ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          try {
                            await skinCodeApi.adminSendMail(c.id);
                            notify(isAr ? 'تم إرسال الكود في رسالة مستقلة.' : 'Sent as individual Partner Mail.');
                            await load();
                          } catch {
                            notify(isAr ? 'تعذر الإرسال.' : 'Mail failed.', 'err');
                          }
                        }}
                        className="p-1.5 rounded-lg bg-purple-600/30 hover:bg-purple-600/50 text-purple-200"
                        title={isAr ? 'إرسال بالبريد الداخلي' : 'Send to Partner Mail'}
                      >
                        <Mail className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          try {
                            await skinCodeApi.adminReissue(c.id, { sendToPartnerMail: true });
                            notify(isAr ? 'تم إصدار كود بديل وإلغاء القديم.' : 'Reissued replacement code.');
                            await load();
                          } catch {
                            notify(isAr ? 'تعذر إعادة الإصدار.' : 'Reissue failed.', 'err');
                          }
                        }}
                        className="p-1.5 rounded-lg bg-amber-500/25 hover:bg-amber-500/40 text-amber-200"
                        title={isAr ? 'إصدار بديل' : 'Reissue Replacement'}
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          try {
                            await skinCodeApi.adminToggle(c.id, !c.disabled);
                            notify(c.disabled ? (isAr ? 'تم تفعيل الكود.' : 'Code enabled.') : (isAr ? 'تم تعطيل الكود.' : 'Code disabled.'));
                            await load();
                          } catch {
                            notify(isAr ? 'تعذر التعديل.' : 'Update failed.', 'err');
                          }
                        }}
                        className={`p-1.5 rounded-lg ${
                          c.disabled
                            ? 'bg-emerald-500/25 hover:bg-emerald-500/40 text-emerald-200'
                            : 'bg-rose-500/25 hover:bg-rose-500/40 text-rose-200'
                        }`}
                        title={c.disabled ? (isAr ? 'تفعيل' : 'Enable') : (isAr ? 'تعطيل' : 'Disable')}
                      >
                        {c.disabled ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShieldBan className="w-3.5 h-3.5" />}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </AdminCard>

      {/* Redemptions Audit Log */}
      <AdminCard title={isAr ? 'سجل الاستردادات الناجحة' : 'Redemption Audit Log'}>
        {(data?.redemptions ?? []).length === 0 ? (
          <div className="text-slate-400">{isAr ? 'لا توجد عمليات استرداد مسجلة بعد.' : 'No redemptions recorded yet.'}</div>
        ) : (
          <div className="space-y-1.5 max-h-56 overflow-y-auto yos-scroll">
            {(data?.redemptions ?? []).map((r) => (
              <div
                key={r.id}
                className="p-2.5 rounded-xl bg-[#07090f] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]"
              >
                <div>
                  <span className="font-mono font-bold text-emerald-300">{r.code}</span> →{' '}
                  <span className="text-white font-bold">{r.displayName}</span> ·{' '}
                  <span className="text-purple-300">{r.skinId}</span>
                </div>
                <span className="font-mono text-slate-400">{r.redeemedAt.slice(0, 19).replace('T', ' ')}</span>
              </div>
            ))}
          </div>
        )}
      </AdminCard>
    </div>
  );
};
