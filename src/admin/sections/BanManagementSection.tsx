import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Check,
  Copy,
  FileSearch,
  Gavel,
  KeyRound,
  Plus,
  RefreshCw,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { adminApi, hasClientPerm, type SanitizedStaff } from '../adminApi';
import { AdminCard, StatusBadge, type AdminLang, type ConfirmRequest } from '../adminUi';
import type {
  AdminAuditEntry,
  BanAppealRecord,
  BanRecord,
  CheatViolationType,
  SuspiciousEventRecord,
} from '../../../server/adminTypes';

type BanSubTab = 'bans' | 'appeals' | 'suspicious' | 'recovery' | 'logs';

type DashboardData = Awaited<ReturnType<typeof adminApi.getBanDashboard>>;
type BanWithLabel = BanRecord & { durationLabel: string };

const ALL_VECTORS: CheatViolationType[] = [
  'aimbot',
  'wallhack',
  'player_esp',
  'speed_hack',
  'fly_hack',
  'no_clip',
  'teleport_hack',
  'damage_hack',
  'infinite_ammo',
  'rapid_fire',
  'auto_build_exploit',
  'xp_exploit',
  'currency_exploit',
  'memory_modification',
  'modified_game_files',
  'unauthorized_scripts',
];

export const BanManagementSection: React.FC<{
  lang: AdminLang;
  staff: SanitizedStaff;
  notify: (msg: string, tone?: 'ok' | 'err') => void;
  askConfirm: (req: ConfirmRequest) => void;
}> = ({ lang, staff, notify, askConfirm }) => {
  const canModerate = hasClientPerm(staff, 'players.moderate');

  const [tab, setTab] = useState<BanSubTab>('bans');
  const [searchQ, setSearchQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DashboardData | null>(null);
  const [selectedBanId, setSelectedBanId] = useState<string | null>(null);

  // Manual ban composer
  const [showNewBan, setShowNewBan] = useState(false);
  const [banPlayerId, setBanPlayerId] = useState('');
  const [banType, setBanType] = useState<'temporary' | 'permanent'>('temporary');
  const [banDurationHours, setBanDurationHours] = useState(72);
  const [banVectors, setBanVectors] = useState<CheatViolationType[]>(['aimbot']);
  const [banEvidenceSummary, setBanEvidenceSummary] = useState('');
  const [banReason, setBanReason] = useState('');
  const [extendHours, setExtendHours] = useState(48);

  // Recovery code generator
  const [recPlayerId, setRecPlayerId] = useState('');
  const [recCaseNumber, setRecCaseNumber] = useState('');
  const [recScope, setRecScope] = useState<'unban' | 'review_unlock'>('unban');
  const [recMaxUses, setRecMaxUses] = useState(1);
  const [recExpiresHours, setRecExpiresHours] = useState(24);
  const [recReason, setRecReason] = useState('');
  const [generatedPlaintext, setGeneratedPlaintext] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getBanDashboard(searchQ, statusFilter);
      setData(res);
      if (!selectedBanId && res.bans.length > 0) {
        setSelectedBanId(res.bans[0].id);
      }
      if (!recPlayerId && res.players.length > 0) {
        const bannedFirst = res.players.find((p) => p.status !== 'active') || res.players[0];
        setRecPlayerId(bannedFirst.id);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load Ban Management', 'err');
    } finally {
      setLoading(false);
    }
  }, [searchQ, statusFilter, notify, selectedBanId, recPlayerId]);

  useEffect(() => {
    load();
  }, [load]);

  const activeBansCount = (data?.bans ?? []).filter(
    (b) => b.status === 'active' || b.status === 'under_appeal',
  ).length;
  const pendingAppealsCount = (data?.appeals ?? []).filter((a) => a.status === 'pending').length;
  const openSuspiciousCount = (data?.suspiciousEvents ?? []).filter((s) => s.status === 'queued').length;
  const activeRecoveryCount = (data?.recoveryCodes ?? []).filter(
    (c) => !c.revoked && c.usesUsed < c.maxUses && new Date(c.expiresAt).getTime() > Date.now(),
  ).length;

  const selectedBan: BanWithLabel | null =
    data?.bans.find((b) => b.id === selectedBanId) ?? data?.bans[0] ?? null;

  const toggleBanVector = (vt: CheatViolationType) => {
    setBanVectors((prev) =>
      prev.includes(vt) ? (prev.length > 1 ? prev.filter((x) => x !== vt) : prev) : [...prev, vt],
    );
  };

  const handleIssueManualBan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canModerate) {
      notify(lang === 'ar' ? 'لا تملك صلاحية الحظر' : 'Missing players.moderate permission', 'err');
      return;
    }
    if (!banPlayerId.trim() || banReason.trim().length < 3) {
      notify(lang === 'ar' ? 'حدد اللاعب وسبب الحظر' : 'Player ID and reason required', 'err');
      return;
    }
    const targetPlayer = data?.players.find((p) => p.id === banPlayerId.trim());
    askConfirm({
      title: lang === 'ar' ? 'تأكيد إصدار حظر' : 'Confirm Ban Enforcement',
      description:
        lang === 'ar'
          ? `سيتم حظر الحساب ${banPlayerId} (${banType === 'permanent' ? 'دائم' : `${banDurationHours} ساعة`}).`
          : `Suspend ${banPlayerId} (${banType === 'permanent' ? 'Permanent' : `${banDurationHours}h`}).`,
      danger: true,
      onConfirm: async (confirmReason) => {
        await adminApi.issueBan({
          playerId: banPlayerId.trim(),
          playerName: targetPlayer?.displayName,
          banType,
          durationHours: banType === 'temporary' ? banDurationHours : undefined,
          violationTypes: banVectors,
          evidenceSummary: banEvidenceSummary.trim() || undefined,
          reason: `${banReason.trim()} — ${confirmReason}`,
        });
        setShowNewBan(false);
        setBanEvidenceSummary('');
        setBanReason('');
        notify(lang === 'ar' ? 'تم تسجيل الحظر بنجاح' : 'Ban enforced successfully');
        await load();
      },
    });
  };

  const handleUnban = (ban: BanWithLabel, falsePositive: boolean) => {
    askConfirm({
      title: falsePositive
        ? lang === 'ar'
          ? 'تبرئة لاعب بريء (False Positive)'
          : 'Overturn False Positive'
        : lang === 'ar'
          ? `رفع الحظر عن ${ban.playerName}`
          : `Unban ${ban.playerName}`,
      description: falsePositive
        ? lang === 'ar'
          ? `سيتم فك الحظر وتصفير مؤشر الاشتباه وإشعار اللاعب بتبرئة الحساب (${ban.caseNumber}).`
          : `Lift ban, clear player suspicion score, and notify player (${ban.caseNumber}).`
        : lang === 'ar'
          ? `رفع الحظر عن قضية ${ban.caseNumber}.`
          : `Unban case ${ban.caseNumber}.`,
      danger: false,
      onConfirm: async (reason) => {
        await adminApi.unbanRecord(ban.id, reason, falsePositive);
        notify(falsePositive ? 'Cleared as innocent' : 'Ban lifted');
        await load();
      },
    });
  };

  const handleModifyBan = (ban: BanWithLabel, action: 'extend' | 'make_permanent') => {
    askConfirm({
      title:
        action === 'make_permanent'
          ? lang === 'ar'
            ? 'تحويل إلى حظر دائم'
            : 'Convert to Permanent Ban'
          : lang === 'ar'
            ? `تمديد الحظر (+${extendHours} ساعة)`
            : `Extend Ban (+${extendHours}h)`,
      description: `${ban.playerName} (${ban.caseNumber})`,
      danger: true,
      onConfirm: async (reason) => {
        await adminApi.modifyBan(ban.id, action, reason, extendHours);
        notify(lang === 'ar' ? 'تم تحديث مدة الحظر' : 'Ban updated');
        await load();
      },
    });
  };

  const handleReviewAppeal = (appeal: BanAppealRecord, decision: 'accept' | 'reject', falsePositive = false) => {
    askConfirm({
      title:
        decision === 'accept'
          ? falsePositive
            ? lang === 'ar'
              ? 'قبول الاستئناف وتبرئة اللاعب'
              : 'Accept Appeal (Innocent / False Positive)'
            : lang === 'ar'
              ? 'قبول الاستئناف ورفع الحظر'
              : 'Accept Appeal & Unban'
          : lang === 'ar'
            ? 'رفض الاستئناف وتثبيت الحظر'
            : 'Reject Ban Appeal',
      description: `${appeal.playerName} — ${appeal.caseNumber}`,
      danger: decision === 'reject',
      onConfirm: async (reason) => {
        await adminApi.reviewBanAppeal(appeal.id, decision, reason, falsePositive);
        notify(decision === 'accept' ? 'Appeal accepted & unbanned' : 'Appeal rejected');
        await load();
      },
    });
  };

  const handleResolveSuspicious = (
    ev: SuspiciousEventRecord,
    decision: 'clear_innocent' | 'escalate_temp' | 'escalate_perm',
  ) => {
    askConfirm({
      title:
        decision === 'clear_innocent'
          ? lang === 'ar'
            ? 'تبرئة الاشتباه'
            : 'Clear Innocent Flag'
          : decision === 'escalate_temp'
            ? lang === 'ar'
              ? 'تصعيد إلى حظر مؤقت (72 ساعة)'
              : 'Escalate to 72h Suspension'
            : lang === 'ar'
              ? 'تصعيد إلى حظر دائم'
              : 'Escalate to Permanent Ban',
      description: `${ev.playerName} (${ev.violationType}) · Score ${ev.totalPlayerScore}`,
      danger: decision !== 'clear_innocent',
      onConfirm: async (reason) => {
        await adminApi.resolveSuspiciousEvent(ev.id, decision, reason, 72);
        notify(lang === 'ar' ? 'تم تنفيذ قرار المراجعة' : 'Suspicious event resolved');
        await load();
      },
    });
  };

  const handleCreateRecoveryCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canModerate) {
      notify(lang === 'ar' ? 'لا تملك صلاحية إصدار الأكواد' : 'Missing players.moderate permission', 'err');
      return;
    }
    if (!recPlayerId.trim() || recReason.trim().length < 3) {
      notify(lang === 'ar' ? 'اختر اللاعب واكتب السبب' : 'Select player and enter reason', 'err');
      return;
    }
    try {
      const res = await adminApi.issueRecoveryCode({
        playerId: recPlayerId.trim(),
        caseNumber: recCaseNumber.trim() || undefined,
        grantScope: recScope,
        maxUses: recMaxUses,
        expiresInHours: recExpiresHours,
        reason: recReason.trim(),
      });
      setGeneratedPlaintext(res.plaintextCode);
      setCopiedCode(false);
      setRecReason('');
      notify(lang === 'ar' ? 'تم إصدار كود الاسترداد المرتبط بالحساب' : 'Recovery code issued');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to issue code', 'err');
    }
  };

  const handleRevokeCode = async (codeId: string) => {
    askConfirm({
      title: lang === 'ar' ? 'إلغاء صلاحية كود الاسترداد' : 'Revoke Recovery Code',
      description: lang === 'ar' ? 'لن يتمكن اللاعب من استخدام هذا الكود بعد الإلغاء.' : 'Code will immediately stop working.',
      danger: true,
      onConfirm: async (reason) => {
        await adminApi.revokeRecoveryCode(codeId, reason);
        notify(lang === 'ar' ? 'تم إلغاء الكود' : 'Recovery code revoked');
        await load();
      },
    });
  };

  const banTone = (status: BanRecord['status']) => {
    if (status === 'active') return 'rose';
    if (status === 'under_appeal') return 'amber';
    if (status === 'overturned' || status === 'unbanned' || status === 'recovered') return 'emerald';
    return 'slate';
  };

  return (
    <div className="space-y-5">
      {/* Executive Ban Management KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl bg-[#0d111a] border border-red-500/25">
          <div className="text-[11px] text-slate-400">
            {lang === 'ar' ? 'حسابات محظورة حالياً' : 'Active Suspensions / Bans'}
          </div>
          <div className="font-mono font-black text-2xl text-red-400 tabular-nums mt-1">{activeBansCount}</div>
        </div>
        <div className="p-4 rounded-xl bg-[#0d111a] border border-amber-500/25">
          <div className="text-[11px] text-slate-400">
            {lang === 'ar' ? 'طلبات استئناف معلّقة' : 'Pending Appeals'}
          </div>
          <div className="font-mono font-black text-2xl text-amber-300 tabular-nums mt-1">{pendingAppealsCount}</div>
        </div>
        <div className="p-4 rounded-xl bg-[#0d111a] border border-purple-500/25">
          <div className="text-[11px] text-slate-400">
            {lang === 'ar' ? 'قائمة المراجعة والاشتباه' : 'Suspicious Review Queue'}
          </div>
          <div className="font-mono font-black text-2xl text-purple-300 tabular-nums mt-1">{openSuspiciousCount}</div>
        </div>
        <div className="p-4 rounded-xl bg-[#0d111a] border border-emerald-500/25">
          <div className="text-[11px] text-slate-400">
            {lang === 'ar' ? 'أكواد استرداد نشطة' : 'Active Recovery Codes'}
          </div>
          <div className="font-mono font-black text-2xl text-emerald-300 tabular-nums mt-1">{activeRecoveryCount}</div>
        </div>
      </div>

      {/* Sub-Navigation & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0d111a] p-3 rounded-xl border border-white/10">
        <div className="flex flex-wrap items-center gap-1 bg-[#07090f] p-1 rounded-lg border border-white/10 text-xs">
          {(
            [
              ['bans', lang === 'ar' ? 'الحظر والأدلة' : 'Banned Accounts', Ban],
              ['appeals', lang === 'ar' ? `الاستئناف (${pendingAppealsCount})` : `Appeals (${pendingAppealsCount})`, Scale],
              ['suspicious', lang === 'ar' ? `الاشتباه (${openSuspiciousCount})` : `Suspicious (${openSuspiciousCount})`, AlertTriangle],
              ['recovery', lang === 'ar' ? 'أكواد الاسترداد' : 'Recovery Codes', KeyRound],
              ['logs', lang === 'ar' ? 'سجل التدقيق' : 'Ban Logs', FileSearch],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-md font-bold flex items-center gap-1.5 transition ${
                tab === id ? 'bg-red-600 text-white shadow' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder={lang === 'ar' ? 'بحث ID / اسم / رقم قضية...' : 'Search ID / Name / Case #'}
              className="ps-8 pe-3 py-1.5 rounded-lg bg-[#07090f] border border-white/10 text-xs text-white w-52 focus:border-red-400 outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-[#07090f] border border-white/10 text-xs text-slate-200"
          >
            <option value="all">{lang === 'ar' ? 'كل الحالات' : 'All Statuses'}</option>
            <option value="active">{lang === 'ar' ? 'محظور نشط' : 'Active'}</option>
            <option value="under_appeal">{lang === 'ar' ? 'قيد الاستئناف' : 'Under Appeal'}</option>
            <option value="overturned">{lang === 'ar' ? 'تبرئة (خطأ)' : 'Overturned (Innocent)'}</option>
            <option value="unbanned">{lang === 'ar' ? 'مرفوع الحظر' : 'Unbanned'}</option>
            <option value="recovered">{lang === 'ar' ? 'استرداد بكود' : 'Recovered'}</option>
            <option value="expired">{lang === 'ar' ? 'منتهي' : 'Expired'}</option>
          </select>

          <button
            onClick={load}
            className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-bold text-slate-200 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
          </button>

          {canModerate && (
            <button
              onClick={() => setShowNewBan((v) => !v)}
              className="px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-black flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'حظر يدوي جديد' : 'Issue Ban'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Issue Manual Ban Form */}
      {showNewBan && canModerate && (
        <AdminCard title={lang === 'ar' ? 'إصدار قرار حظر يدوي موثّق' : 'Issue Manual Ban'}>
          <form onSubmit={handleIssueManualBan} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-slate-400 mb-1">Player ID</label>
                <input
                  list="ban-player-list"
                  value={banPlayerId}
                  onChange={(e) => setBanPlayerId(e.target.value)}
                  placeholder="plr_1001..."
                  className="w-full px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white font-mono"
                />
                <datalist id="ban-player-list">
                  {(data?.players ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.displayName} ({p.id})
                    </option>
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">{lang === 'ar' ? 'نوع العقوبة' : 'Ban Type'}</label>
                <select
                  value={banType}
                  onChange={(e) => setBanType(e.target.value as 'temporary' | 'permanent')}
                  className="w-full px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white"
                >
                  <option value="temporary">{lang === 'ar' ? 'مؤقت (Temporary)' : 'Temporary'}</option>
                  <option value="permanent">{lang === 'ar' ? 'دائم (Permanent)' : 'Permanent'}</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">
                  {lang === 'ar' ? 'المدة بالساعات' : 'Duration (Hours)'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={87600}
                  disabled={banType === 'permanent'}
                  value={banDurationHours}
                  onChange={(e) => setBanDurationHours(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white font-mono disabled:opacity-40"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">{lang === 'ar' ? 'سبب الحظر الظاهر للاعب' : 'Reason'}</label>
                <input
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  placeholder={lang === 'ar' ? 'تفاصيل المخالفة...' : 'Confirmed violation details...'}
                  className="w-full px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white"
                />
              </div>
            </div>

            <div>
              <div className="text-slate-400 mb-1.5">{lang === 'ar' ? 'أنواع الغش المكتشفة (16 فحصاً):' : 'Select Violation Types:'}</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {ALL_VECTORS.map((vt) => {
                  const selected = banVectors.includes(vt);
                  return (
                    <button
                      type="button"
                      key={vt}
                      onClick={() => toggleBanVector(vt)}
                      className={`px-2.5 py-1.5 rounded-lg text-start border transition ${
                        selected
                          ? 'bg-red-600/25 border-red-400 text-red-200 font-bold'
                          : 'bg-[#07090f] border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      {data?.cheatCatalog[vt]?.[lang] || vt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                value={banEvidenceSummary}
                onChange={(e) => setBanEvidenceSummary(e.target.value)}
                placeholder={lang === 'ar' ? 'ملخص الأدلة المسجلة (اختياري)...' : 'Forensic evidence summary (optional)...'}
                className="flex-1 min-w-[220px] px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white"
              />
              <button type="submit" className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-black">
                {lang === 'ar' ? 'تطبيق الحظر' : 'Enforce Ban'}
              </button>
              <button
                type="button"
                onClick={() => setShowNewBan(false)}
                className="px-4 py-2 rounded-lg bg-white/10 text-slate-200 font-bold"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          </form>
        </AdminCard>
      )}

      {/* TAB 1: BANNED ACCOUNTS & FORENSIC INSPECTOR */}
      {tab === 'bans' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <AdminCard title={lang === 'ar' ? 'سجل الحسابات الموقوفة والمحظورة' : 'Suspended & Banned Accounts'} className="xl:col-span-2">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-2 px-2 text-start">{lang === 'ar' ? 'رقم القضية' : 'Case #'}</th>
                    <th className="py-2 px-2 text-start">{lang === 'ar' ? 'اللاعب' : 'Player'}</th>
                    <th className="py-2 px-2 text-start">{lang === 'ar' ? 'المخالفات' : 'Violations'}</th>
                    <th className="py-2 px-2 text-start">{lang === 'ar' ? 'المدة' : 'Duration'}</th>
                    <th className="py-2 px-2 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                    <th className="py-2 px-2 text-end">{lang === 'ar' ? 'إدارة' : 'Inspect'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {(data?.bans ?? []).map((b) => (
                    <tr
                      key={b.id}
                      onClick={() => setSelectedBanId(b.id)}
                      className={`cursor-pointer transition ${
                        selectedBan?.id === b.id ? 'bg-red-950/25' : 'hover:bg-white/4'
                      }`}
                    >
                      <td className="py-2.5 px-2 font-mono text-red-300 font-bold tabular-nums">{b.caseNumber}</td>
                      <td className="py-2.5 px-2">
                        <div className="font-bold text-white">{b.playerName}</div>
                        <div className="text-[10px] font-mono text-slate-400">{b.playerId}</div>
                      </td>
                      <td className="py-2.5 px-2 text-slate-300 max-w-[180px] truncate">
                        {b.violationTypes.join(', ')}
                      </td>
                      <td className="py-2.5 px-2 text-slate-300 tabular-nums">{b.durationLabel}</td>
                      <td className="py-2.5 px-2">
                        <StatusBadge tone={banTone(b.status)} label={b.status.toUpperCase()} />
                      </td>
                      <td className="py-2.5 px-2 text-end">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedBanId(b.id);
                          }}
                          className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white font-bold"
                        >
                          {lang === 'ar' ? 'الأدلة' : 'Inspect'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {(!data || data.bans.length === 0) && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        {lang === 'ar' ? 'لا توجد حالات حظر مطابقة' : 'No matching ban records'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </AdminCard>

          {/* Forensic Evidence & Moderation Drawer */}
          <AdminCard title={lang === 'ar' ? 'فحص الأدلة وإجراءات الإدارة' : 'Forensic Evidence & Actions'}>
            {selectedBan ? (
              <div className="space-y-4 text-xs">
                <div className="p-3 rounded-xl bg-[#07090f] border border-red-500/25 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-black text-red-300">{selectedBan.caseNumber}</span>
                    <StatusBadge tone={banTone(selectedBan.status)} label={selectedBan.status.toUpperCase()} />
                  </div>
                  <div className="font-bold text-white text-sm">
                    {selectedBan.playerName} <span className="text-slate-400 font-mono text-xs">({selectedBan.playerId})</span>
                  </div>
                  <div className="text-slate-300">{selectedBan.reason}</div>
                  <div className="text-[11px] text-slate-400 tabular-nums pt-1 border-t border-white/10">
                    {lang === 'ar' ? 'البداية:' : 'Start:'} {selectedBan.startedAt.slice(0, 16).replace('T', ' ')} ·{' '}
                    {lang === 'ar' ? 'النهاية:' : 'Expiry:'}{' '}
                    {selectedBan.expiresAt ? selectedBan.expiresAt.slice(0, 16).replace('T', ' ') : 'Permanent'}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="font-bold text-slate-300">
                    {lang === 'ar' ? `الأدلة المسجلة (${selectedBan.evidence.length})` : `Recorded Evidence (${selectedBan.evidence.length})`}
                  </div>
                  <div className="max-h-60 overflow-y-auto yos-scroll space-y-2">
                    {selectedBan.evidence.map((ev) => (
                      <div key={ev.id} className="p-2.5 rounded-lg bg-[#07090f] border border-white/10 space-y-1">
                        <div className="flex items-center justify-between font-bold">
                          <span className="text-red-300">{data?.cheatCatalog[ev.violationType]?.[lang] || ev.violationType}</span>
                          <span className="font-mono text-amber-300 tabular-nums">{ev.confidence}%</span>
                        </div>
                        <div className="text-slate-300">{ev.summary}</div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          {ev.source} · {ev.detectedAt.slice(0, 19).replace('T', ' ')}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {canModerate && (selectedBan.status === 'active' || selectedBan.status === 'under_appeal') && (
                  <div className="space-y-2 pt-2 border-t border-white/10">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => handleUnban(selectedBan, false)}
                        className="py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black flex items-center justify-center gap-1.5"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? 'رفع الحظر' : 'Unban'}</span>
                      </button>

                      <button
                        onClick={() => handleUnban(selectedBan, true)}
                        className="py-2 px-3 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-black flex items-center justify-center gap-1.5"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? 'تبرئة (خطأ)' : 'Innocent Overturn'}</span>
                      </button>
                    </div>

                    {selectedBan.banType === 'temporary' && (
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          max={720}
                          value={extendHours}
                          onChange={(e) => setExtendHours(Number(e.target.value))}
                          className="w-20 px-2 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white font-mono"
                        />
                        <button
                          onClick={() => handleModifyBan(selectedBan, 'extend')}
                          className="flex-1 py-1.5 px-3 rounded-lg bg-amber-600/80 hover:bg-amber-600 text-white font-bold"
                        >
                          {lang === 'ar' ? `تمديد +${extendHours} س` : `Extend +${extendHours}h`}
                        </button>
                      </div>
                    )}

                    {selectedBan.banType !== 'permanent' && (
                      <button
                        onClick={() => handleModifyBan(selectedBan, 'make_permanent')}
                        className="w-full py-2 px-3 rounded-lg bg-rose-700 hover:bg-rose-600 text-white font-black flex items-center justify-center gap-1.5"
                      >
                        <Gavel className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? 'تحويل إلى حظر دائم' : 'Convert to Permanent'}</span>
                      </button>
                    )}
                  </div>
                )}

                {selectedBan.unbanReason && (
                  <div className="p-2.5 rounded-lg bg-emerald-950/30 border border-emerald-500/30 text-emerald-200 text-[11px]">
                    {lang === 'ar' ? 'سبب الرفع:' : 'Resolution:'} {selectedBan.unbanReason}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-xs text-slate-400 py-8 text-center">
                {lang === 'ar' ? 'اختر قضية لعرض الأدلة.' : 'Select a ban case to inspect evidence.'}
              </div>
            )}
          </AdminCard>
        </div>
      )}

      {/* TAB 2: APPEALS QUEUE */}
      {tab === 'appeals' && (
        <AdminCard title={lang === 'ar' ? 'طلبات استئناف الحظر ومراجعة التظلمات' : 'Ban Appeals Queue'}>
          <div className="space-y-3 text-xs">
            {(data?.appeals ?? []).map((ap) => (
              <div
                key={ap.id}
                className="p-4 rounded-xl bg-[#07090f] border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-red-300">{ap.caseNumber}</span>
                    <span className="text-white font-bold">{ap.playerName}</span>
                    <span className="font-mono text-slate-400">({ap.playerId})</span>
                    <StatusBadge
                      tone={ap.status === 'pending' ? 'amber' : ap.status === 'accepted' ? 'emerald' : 'rose'}
                      label={ap.status.toUpperCase()}
                    />
                  </div>
                  <p className="text-slate-200">{ap.reason}</p>
                  {ap.evidenceNotes && <p className="text-slate-400">Notes: {ap.evidenceNotes}</p>}
                  {ap.reviewDecisionNote && (
                    <p className="text-cyan-300">
                      {lang === 'ar' ? 'قرار المراجع:' : 'Reviewed:'} {ap.reviewDecisionNote} ({ap.reviewerUsername})
                    </p>
                  )}
                </div>

                {canModerate && ap.status === 'pending' && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleReviewAppeal(ap, 'accept', false)}
                      className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                    >
                      {lang === 'ar' ? 'قبول ورفع الحظر' : 'Accept & Unban'}
                    </button>
                    <button
                      onClick={() => handleReviewAppeal(ap, 'accept', true)}
                      className="px-3 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold"
                    >
                      {lang === 'ar' ? 'قبول (لاعب بريء)' : 'Accept (Innocent)'}
                    </button>
                    <button
                      onClick={() => handleReviewAppeal(ap, 'reject', false)}
                      className="px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold"
                    >
                      {lang === 'ar' ? 'رفض وتثبيت الحظر' : 'Reject Appeal'}
                    </button>
                  </div>
                )}
              </div>
            ))}
            {(!data || data.appeals.length === 0) && (
              <div className="py-8 text-center text-slate-400">
                {lang === 'ar' ? 'لا توجد طلبات استئناف حالياً' : 'No ban appeals found'}
              </div>
            )}
          </div>
        </AdminCard>
      )}

      {/* TAB 3: SUSPICIOUS EVENTS & 16-VECTOR ENGINE */}
      {tab === 'suspicious' && (
        <div className="space-y-5">
          <AdminCard title={lang === 'ar' ? 'قائمة المراجعة الذكية (لا حظر نهائي من إشارة واحدة)' : 'Suspicious Activity Queue (Multi-Signal Safeguard)'}>
            <div className="space-y-2.5 text-xs">
              {(data?.suspiciousEvents ?? []).map((ev) => (
                <div
                  key={ev.id}
                  className="p-3.5 rounded-xl bg-[#07090f] border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-white">{ev.playerName}</span>
                      <span className="font-mono text-slate-400">{ev.playerId}</span>
                      <span className="text-red-300 font-bold">
                        {data?.cheatCatalog[ev.violationType]?.[lang] || ev.violationType}
                      </span>
                      <span className="text-amber-300 font-mono tabular-nums">
                        +{ev.scoreAdded} (Total {ev.totalPlayerScore})
                      </span>
                      <StatusBadge
                        tone={ev.status === 'queued' ? 'amber' : ev.status === 'cleared_innocent' ? 'emerald' : 'rose'}
                        label={ev.status.toUpperCase()}
                      />
                    </div>
                    <div className="text-slate-300">{ev.summary}</div>
                    <div className="text-[10px] font-mono text-slate-500">
                      {ev.confirmed ? 'CONFIRMED' : 'SINGLE UNCONFIRMED SIGNAL'} · {ev.detectedAt.slice(0, 19).replace('T', ' ')}
                    </div>
                  </div>

                  {canModerate && ev.status === 'queued' && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleResolveSuspicious(ev, 'clear_innocent')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                      >
                        {lang === 'ar' ? 'تبرئة (بريء)' : 'Clear Innocent'}
                      </button>
                      <button
                        onClick={() => handleResolveSuspicious(ev, 'escalate_temp')}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold"
                      >
                        {lang === 'ar' ? 'إيقاف 72 ساعة' : 'Temp Ban (72h)'}
                      </button>
                      <button
                        onClick={() => handleResolveSuspicious(ev, 'escalate_perm')}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold"
                      >
                        {lang === 'ar' ? 'حظر دائم' : 'Perm Ban'}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </AdminCard>

          <AdminCard title={lang === 'ar' ? 'مصفوفة الحماية من 16 نوع غش نشطة' : '16 Active Anti-Cheat Detectors'}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              {ALL_VECTORS.map((vt) => {
                const meta = data?.cheatCatalog[vt];
                return (
                  <div key={vt} className="p-3 rounded-lg bg-[#07090f] border border-white/10 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white">{meta?.[lang] || vt}</span>
                      <ShieldAlert className="w-3.5 h-3.5 text-red-400 shrink-0" />
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                      Weight: {meta?.baseWeight ?? 50} · Severity: {meta?.defaultSeverity ?? 'high'}
                    </div>
                  </div>
                );
              })}
            </div>
          </AdminCard>
        </div>
      )}

      {/* TAB 4: SERVER-ISSUED RECOVERY CODES */}
      {tab === 'recovery' && (
        <div className="space-y-5">
          {canModerate && (
            <AdminCard title={lang === 'ar' ? 'إصدار كود استرداد مرتبط بحساب (نسخة الإنتاج)' : 'Issue Account-Bound Recovery Code'}>
              <form onSubmit={handleCreateRecoveryCode} className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-slate-400 mb-1">Player ID</label>
                  <input
                    list="recovery-player-list"
                    value={recPlayerId}
                    onChange={(e) => setRecPlayerId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white font-mono"
                  />
                  <datalist id="recovery-player-list">
                    {(data?.players ?? []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.displayName} ({p.status})
                      </option>
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">{lang === 'ar' ? 'رقم القضية (اختياري)' : 'Case # (Optional)'}</label>
                  <input
                    value={recCaseNumber}
                    onChange={(e) => setRecCaseNumber(e.target.value)}
                    placeholder="CASE-2026-..."
                    className="w-full px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">{lang === 'ar' ? 'صلاحية الكود' : 'Grant Scope'}</label>
                  <select
                    value={recScope}
                    onChange={(e) => setRecScope(e.target.value as 'unban' | 'review_unlock')}
                    className="w-full px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white"
                  >
                    <option value="unban">{lang === 'ar' ? 'رفع الحظر واسترداد الحساب' : 'Lift Ban & Recover Account'}</option>
                    <option value="review_unlock">{lang === 'ar' ? 'تحديد للمراجعة العاجلة فقط' : 'Flag Priority Review'}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">{lang === 'ar' ? 'الحد الأقصى للاستخدام' : 'Max Uses'}</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={recMaxUses}
                    onChange={(e) => setRecMaxUses(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">{lang === 'ar' ? 'صلاحية الكود (ساعات)' : 'Expires In (Hours)'}</label>
                  <input
                    type="number"
                    min={1}
                    max={720}
                    value={recExpiresHours}
                    onChange={(e) => setRecExpiresHours(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">{lang === 'ar' ? 'سبب الإصدار' : 'Audit Reason'}</label>
                  <input
                    value={recReason}
                    onChange={(e) => setRecReason(e.target.value)}
                    placeholder={lang === 'ar' ? 'مراجعة يدوية معتمدة...' : 'Approved manual recovery...'}
                    className="w-full px-3 py-2 rounded-lg bg-[#07090f] border border-white/15 text-white"
                  />
                </div>

                <div className="md:col-span-3 flex items-center justify-between gap-3 pt-1">
                  <span className="text-[11px] text-slate-400">
                    {lang === 'ar'
                      ? 'الكود يُحفظ مشفراً على الخادم، ومرتبطاً بحساب اللاعب المحدد فقط.'
                      : 'Codes are stored scrypt-hashed server-side, rate-limited, and bound to this Player ID.'}
                  </span>
                  <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black">
                    {lang === 'ar' ? 'إصدار كود الاسترداد' : 'Generate Recovery Code'}
                  </button>
                </div>
              </form>

              {generatedPlaintext && (
                <div className="mt-4 p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/40 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs">
                    <div className="font-bold text-emerald-300">
                      {lang === 'ar'
                        ? 'انسخ هذا الكود الآن (يُعرض مرة واحدة فقط):'
                        : 'Copy this one-time recovery code now (never shown again):'}
                    </div>
                    <div className="font-mono font-black text-lg text-white mt-0.5 tracking-wider">
                      {generatedPlaintext}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      navigator.clipboard?.writeText(generatedPlaintext).catch(() => {});
                      setCopiedCode(true);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-black flex items-center gap-1.5"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                  </button>
                </div>
              )}
            </AdminCard>
          )}

          <AdminCard title={lang === 'ar' ? 'الأكواد الصادرة والمراقبة' : 'Issued Recovery Codes'}>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-2 px-2 text-start">Code Preview</th>
                    <th className="py-2 px-2 text-start">{lang === 'ar' ? 'الحساب المرتبط' : 'Bound Account'}</th>
                    <th className="py-2 px-2 text-start">{lang === 'ar' ? 'الصلاحية' : 'Scope'}</th>
                    <th className="py-2 px-2 text-start">{lang === 'ar' ? 'الاستخدام' : 'Uses'}</th>
                    <th className="py-2 px-2 text-start">{lang === 'ar' ? 'الانتهاء' : 'Expires'}</th>
                    <th className="py-2 px-2 text-end">{lang === 'ar' ? 'إجراء' : 'Action'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {(data?.recoveryCodes ?? []).map((c) => {
                    const expired = new Date(c.expiresAt).getTime() <= Date.now();
                    return (
                      <tr key={c.id}>
                        <td className="py-2 px-2 font-mono text-emerald-300 font-bold">{c.codePreview}</td>
                        <td className="py-2 px-2">
                          <div className="text-white font-semibold">{c.boundPlayerName}</div>
                          <div className="text-[10px] font-mono text-slate-400">{c.boundPlayerId}</div>
                        </td>
                        <td className="py-2 px-2 text-slate-300">{c.grantScope}</td>
                        <td className="py-2 px-2 font-mono tabular-nums text-slate-300">
                          {c.usesUsed}/{c.maxUses}
                        </td>
                        <td className="py-2 px-2 font-mono tabular-nums text-slate-400">
                          {c.expiresAt.slice(0, 16).replace('T', ' ')}
                        </td>
                        <td className="py-2 px-2 text-end">
                          {c.revoked ? (
                            <StatusBadge tone="rose" label="REVOKED" />
                          ) : expired || c.usesUsed >= c.maxUses ? (
                            <StatusBadge tone="slate" label="USED / EXPIRED" />
                          ) : (
                            canModerate && (
                              <button
                                onClick={() => handleRevokeCode(c.id)}
                                className="px-2.5 py-1 rounded bg-rose-600/80 hover:bg-rose-600 text-white font-bold"
                              >
                                {lang === 'ar' ? 'إلغاء' : 'Revoke'}
                              </button>
                            )
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {(!data || data.recoveryCodes.length === 0) && (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-400">
                        {lang === 'ar' ? 'لم تصدر أكواد استرداد بعد' : 'No recovery codes issued yet'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </AdminCard>
        </div>
      )}

      {/* TAB 5: BAN AUDIT LOGS */}
      {tab === 'logs' && (
        <AdminCard title={lang === 'ar' ? 'سجل التدقيق الأمني للحظر والاسترداد' : 'Ban & Security Audit Logs'}>
          <div className="space-y-1.5 text-xs">
            {(data?.banAuditLogs ?? []).map((entry: AdminAuditEntry) => (
              <div
                key={entry.id}
                className="p-3 rounded-lg bg-[#07090f] border border-white/10 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <span className="font-mono font-bold text-red-300">[{entry.action}]</span>{' '}
                  <span className="text-white font-semibold">{entry.actorUsername}</span> →{' '}
                  <span className="text-blue-300 font-mono">{entry.targetAccount}</span>{' '}
                  <span className="text-slate-400">({entry.reason})</span>
                </div>
                <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                  {entry.timestamp.slice(0, 19).replace('T', ' ')}
                </span>
              </div>
            ))}
          </div>
        </AdminCard>
      )}
    </div>
  );
};
