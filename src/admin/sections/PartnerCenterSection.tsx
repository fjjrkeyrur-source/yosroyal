import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Download,
  Gem,
  Gift,
  Mail,
  RefreshCw,
  Send,
  Settings,
  ShieldCheck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import {
  partnerApi,
  PARTNER_LEVEL_META,
  type AdminPartnerOverviewPayload,
  type PartnerLevelId,
  type PartnerPlatform,
  type PartnerType,
} from '../../game/partnerApi';
import type { SanitizedStaff } from '../adminApi';
import { AdminCard, StatusBadge, type AdminLang, type ConfirmRequest } from '../adminUi';

interface PartnerCenterSectionProps {
  lang: AdminLang;
  staff: SanitizedStaff;
  notify: (msg: string, tone?: 'ok' | 'err') => void;
  askConfirm: (req: ConfirmRequest) => void;
}

export const PartnerCenterSection: React.FC<PartnerCenterSectionProps> = ({ lang, notify, askConfirm }) => {
  const isAr = lang === 'ar';
  const [data, setData] = useState<AdminPartnerOverviewPayload | null>(null);
  const [busy, setBusy] = useState(false);

  // Settings form
  const [rewardAmount, setRewardAmount] = useState(100000);
  const [rewardIntervalMin, setRewardIntervalMin] = useState(180);
  const [autoReward, setAutoReward] = useState(true);
  const [recurringReward, setRecurringReward] = useState(true);
  const [campaignActive, setCampaignActive] = useState(true);
  const [codeIntervalSec, setCodeIntervalSec] = useState(120);
  const [codeExpiryMin, setCodeExpiryMin] = useState(1440);

  // Direct enroll partner form
  const [enrollPlayerId, setEnrollPlayerId] = useState('');
  const [enrollName, setEnrollName] = useState('');
  const [enrollType, setEnrollType] = useState<PartnerType>('creator');
  const [enrollLevel, setEnrollLevel] = useState<PartnerLevelId>('partner');
  const [enrollPlatform, setEnrollPlatform] = useState<PartnerPlatform>('YouTube');
  const [enrollUrl, setEnrollUrl] = useState('https://youtube.com/@yosbros');

  // Code generator / bulk send form
  const [codeTarget, setCodeTarget] = useState('all');
  const [codeCosmetic, setCodeCosmetic] = useState('skin_crown_sovereign');
  const [codeGems, setCodeGems] = useState(2500);
  const [codeType, setCodeType] = useState('MYTHIC SKIN CODE');
  const [codeExpMin, setCodeExpMin] = useState(1440);

  // Direct mail form
  const [mailTarget, setMailTarget] = useState('all');
  const [mailSubjectAr, setMailSubjectAr] = useState('');
  const [mailBodyAr, setMailBodyAr] = useState('');

  const load = useCallback(async () => {
    try {
      const ov = await partnerApi.adminOverview();
      setData(ov);
      setRewardAmount(ov.settings.rewardAmount);
      setRewardIntervalMin(Math.round(ov.settings.rewardIntervalMs / 60000));
      setAutoReward(ov.settings.autoReward);
      setRecurringReward(ov.settings.recurringReward);
      setCampaignActive(ov.settings.campaignActive);
      setCodeIntervalSec(Math.round(ov.settings.codeIntervalMs / 1000));
      setCodeExpiryMin(ov.settings.codeExpiryMinutes);
    } catch {
      notify(isAr ? 'تعذر تحميل بيانات مركز الشركاء.' : 'Failed to load Partner Center.', 'err');
    }
  }, [isAr, notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveSettings = async () => {
    setBusy(true);
    try {
      await partnerApi.adminUpdateSettings({
        rewardAmount,
        rewardIntervalMinutes: rewardIntervalMin,
        autoReward,
        recurringReward,
        campaignActive,
        codeIntervalSeconds: codeIntervalSec,
        codeExpiryMinutes: codeExpiryMin,
        reason: 'Admin Partner Center configuration update',
      });
      notify(isAr ? 'تم حفظ إعدادات برنامج الشركاء بنجاح.' : 'Partner settings saved.');
      await load();
    } catch {
      notify(isAr ? 'فشل حفظ الإعدادات.' : 'Failed to save settings.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollPlayerId.trim()) return;
    setBusy(true);
    try {
      await partnerApi.adminEnrollPartner({
        playerId: enrollPlayerId.trim(),
        displayName: enrollName.trim() || enrollPlayerId.trim(),
        partnerType: enrollType,
        levelId: enrollLevel,
        platform: enrollPlatform,
        channelUrl: enrollUrl.trim(),
      });
      notify(isAr ? 'تم اعتماد الشريك ومنح شارة Y GOLD PARTNER!' : 'Partner enrolled & Golden Y badge granted!');
      setEnrollPlayerId('');
      setEnrollName('');
      await load();
    } catch {
      notify(isAr ? 'تعذر اعتماد الشريك.' : 'Failed to enroll partner.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleSendCodes = async () => {
    setBusy(true);
    try {
      const res = await partnerApi.adminSendCodes({
        target: codeTarget,
        cosmeticId: codeCosmetic || undefined,
        gemsAmount: codeGems,
        expiryMinutes: codeExpMin,
        messageType: codeType,
      });
      notify(isAr ? `تم توليد وإرسال ${res.sentCount} كود فريد!` : `Generated & sent ${res.sentCount} unique code(s)!`);
      await load();
    } catch {
      notify(isAr ? 'تأكد من وجود شركاء نشطين ومكافأة صالحة.' : 'Ensure eligible active partners & non-empty reward.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleSendMail = async () => {
    if (!mailSubjectAr.trim()) return;
    setBusy(true);
    try {
      const res = await partnerApi.adminSendMail({
        target: mailTarget,
        subjectAr: mailSubjectAr.trim(),
        subjectEn: mailSubjectAr.trim(),
        bodyAr: mailBodyAr.trim() || mailSubjectAr.trim(),
        bodyEn: mailBodyAr.trim() || mailSubjectAr.trim(),
      });
      notify(isAr ? `تم إرسال الرسالة إلى ${res.sentCount} شريك.` : `Mail sent to ${res.sentCount} partner(s).`);
      setMailSubjectAr('');
      setMailBodyAr('');
      await load();
    } catch {
      notify(isAr ? 'فشل إرسال الرسالة.' : 'Failed to send mail.', 'err');
    } finally {
      setBusy(false);
    }
  };

  if (!data) {
    return (
      <div className="p-8 text-center text-xs text-slate-400 animate-pulse">
        {isAr ? 'جارٍ تحميل مركز شركاء YOS...' : 'Loading YOS Partner Center...'}
      </div>
    );
  }

  return (
    <div className="space-y-5 text-xs">
      {/* Header Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2.5">
        {[
          [isAr ? 'الشركاء' : 'Partners', data.stats.totalPartners, 'text-amber-300'],
          [isAr ? 'النشطون' : 'Active', data.stats.activePartners, 'text-emerald-300'],
          [isAr ? 'طلبات معلقة' : 'Pending Apps', data.stats.pendingApplications, 'text-yellow-300'],
          [isAr ? 'مهام بانتظار المراجعة' : 'Mission Queue', data.stats.pendingSubmissions, 'text-purple-300'],
          [isAr ? 'جواهر مدفوعة' : 'Gems Paid', data.stats.totalGemsPaid.toLocaleString(), 'text-cyan-300'],
          [isAr ? 'أكواد صادرة' : 'Codes Issued', data.stats.totalCodesIssued, 'text-amber-200'],
          [isAr ? 'أكواد مستردة' : 'Codes Used', data.stats.totalCodesRedeemed, 'text-emerald-200'],
          [isAr ? 'حسابات مشبوهة' : 'Flags', data.stats.suspiciousCount, data.stats.suspiciousCount > 0 ? 'text-rose-400' : 'text-slate-300'],
        ].map(([lbl, val, cls]) => (
          <div key={String(lbl)} className="p-3 rounded-xl bg-[#0d111a] border border-amber-400/20">
            <div className="text-[10px] text-slate-400">{lbl}</div>
            <div className={`font-num font-black text-lg mt-0.5 ${cls}`}>{val}</div>
          </div>
        ))}
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-black text-amber-300">
          <Award className="w-4 h-4" />
          <span>{isAr ? 'YOS GOD ADMIN — مركز إدارة الشركاء الرسمي' : 'YOS GOD ADMIN — Official Partner Center'}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={load}
            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {isAr ? 'تحديث' : 'Refresh'}
          </button>
          <a
            href="/api/admin/partners/export?format=csv"
            target="_blank"
            rel="noreferrer"
            className="px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 font-bold flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" />
            {isAr ? 'تصدير CSV' : 'Export CSV'}
          </a>
        </div>
      </div>

      {/* Settings: 100,000 GEMS / 3 Hours / 2-Min Mailer */}
      <AdminCard
        title={isAr ? 'إعدادات المكافأة المتكررة وحملة الأكواد كل دقيقتين' : 'Recurring Reward & 2-Min Campaign Settings'}
        right={
          <StatusBadge
            tone={campaignActive ? 'emerald' : 'rose'}
            label={campaignActive ? 'CAMPAIGN ON' : 'CAMPAIGN OFF'}
          />
        }
      >
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-[10px] text-slate-400 mb-1">Reward Amount (GEMS)</label>
            <input
              type="number"
              value={rewardAmount}
              onChange={(e) => setRewardAmount(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-[10px] text-slate-400 mb-1">Reward Interval (Minutes)</label>
            <input
              type="number"
              value={rewardIntervalMin}
              onChange={(e) => setRewardIntervalMin(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-[10px] text-slate-400 mb-1">Code Interval (Seconds)</label>
            <input
              type="number"
              value={codeIntervalSec}
              onChange={(e) => setCodeIntervalSec(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-[10px] text-slate-400 mb-1">Code Expiry (Minutes)</label>
            <input
              type="number"
              value={codeExpiryMin}
              onChange={(e) => setCodeExpiryMin(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white font-mono"
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-4 text-xs text-slate-200">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={autoReward} onChange={(e) => setAutoReward(e.target.checked)} />
              Auto Reward
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={recurringReward} onChange={(e) => setRecurringReward(e.target.checked)} />
              Recurring Reward
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={campaignActive} onChange={(e) => setCampaignActive(e.target.checked)} />
              2-Min Campaign Mailer
            </label>
          </div>
          <button
            disabled={busy}
            onClick={handleSaveSettings}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-black font-black flex items-center gap-1.5"
          >
            <Settings className="w-3.5 h-3.5" />
            {isAr ? 'حفظ الإعدادات' : 'Save Settings'}
          </button>
        </div>
      </AdminCard>

      {/* Enroll Partner Directly + Code Generator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <AdminCard title={isAr ? 'اعتماد شريك مباشر + منح Y GOLD BADGE' : 'Direct Enroll & Grant Golden Y Badge'}>
          <form onSubmit={handleEnroll} className="space-y-2.5">
            {data.knownPlayers.length > 0 && (
              <select
                value=""
                onChange={(e) => {
                  const found = data.knownPlayers.find((p) => p.playerId === e.target.value);
                  if (found) {
                    setEnrollPlayerId(found.playerId);
                    setEnrollName(found.displayName);
                  }
                }}
                className="w-full px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-slate-200"
              >
                <option value="">{isAr ? '-- اختيار لاعب مسجّل --' : '-- Pick registered player --'}</option>
                {data.knownPlayers.map((p) => (
                  <option key={p.playerId} value={p.playerId}>
                    {p.displayName} ({p.playerId.slice(0, 12)}…)
                  </option>
                ))}
              </select>
            )}
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={enrollPlayerId}
                onChange={(e) => setEnrollPlayerId(e.target.value)}
                placeholder="Player ID"
                className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white font-mono"
              />
              <input
                value={enrollName}
                onChange={(e) => setEnrollName(e.target.value)}
                placeholder={isAr ? 'اسم العرض' : 'Display Name'}
                className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={enrollType}
                onChange={(e) => setEnrollType(e.target.value as PartnerType)}
                className="px-2 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
              >
                <option value="creator">Creator</option>
                <option value="developer">Developer</option>
              </select>
              <select
                value={enrollLevel}
                onChange={(e) => setEnrollLevel(e.target.value as PartnerLevelId)}
                className="px-2 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
              >
                {data.roles.map((r) => (
                  <option key={r.id} value={r.id}>{r.id.toUpperCase()}</option>
                ))}
              </select>
              <select
                value={enrollPlatform}
                onChange={(e) => setEnrollPlatform(e.target.value as PartnerPlatform)}
                className="px-2 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
              >
                {(['YouTube', 'TikTok', 'Twitch', 'Facebook', 'Instagram', 'GitHub', 'Portfolio'] as PartnerPlatform[]).map((pl) => (
                  <option key={pl} value={pl}>{pl}</option>
                ))}
              </select>
            </div>
            <input
              value={enrollUrl}
              onChange={(e) => setEnrollUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 rounded-xl bg-gradient-to-r from-amber-400 to-purple-500 text-black font-black flex items-center justify-center gap-1.5"
            >
              <UserPlus className="w-4 h-4" />
              {isAr ? 'اعتماد ومنح الشارة الذهبية' : 'Enroll & Grant Golden Y Badge'}
            </button>
          </form>
        </AdminCard>

        <AdminCard title={isAr ? 'مولّد وإرسال الأكواد الجماعية / الفردية' : 'Generate & Send Unique Codes'}>
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <select
                value={codeTarget}
                onChange={(e) => setCodeTarget(e.target.value)}
                className="px-2.5 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
              >
                <option value="all">{isAr ? 'جميع الشركاء النشطين' : 'All Active Partners'}</option>
                {data.partners.map((p) => (
                  <option key={p.partnerId} value={p.partnerId}>{p.displayName} ({p.partnerId})</option>
                ))}
              </select>
              <select
                value={codeType}
                onChange={(e) => setCodeType(e.target.value)}
                className="px-2.5 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
              >
                {[
                  'MYTHIC SKIN CODE',
                  'EXCLUSIVE WEAPON SKIN CODE',
                  'YOS BONUS CODE',
                  'PARTNER REWARD',
                  'SECRET COSMETIC CODE',
                  'SEASON SPECIAL CODE',
                  'LEGENDARY ITEM CODE',
                  'PRIME GIFT CODE',
                ].map((mt) => (
                  <option key={mt} value={mt}>{mt}</option>
                ))}
              </select>
            </div>

            <select
              value={codeCosmetic}
              onChange={(e) => setCodeCosmetic(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
            >
              <option value="">{isAr ? 'بدون عنصر (جواهر فقط)' : 'No cosmetic (gems only)'}</option>
              {data.rewardPool.map((item) => (
                <option key={item.cosmeticId} value={item.cosmeticId}>
                  {item.name[lang]} ({item.rarity})
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={codeGems}
                onChange={(e) => setCodeGems(Number(e.target.value))}
                placeholder="Bonus Gems"
                className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white font-mono"
              />
              <input
                type="number"
                value={codeExpMin}
                onChange={(e) => setCodeExpMin(Number(e.target.value))}
                placeholder="Expiry (min)"
                className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white font-mono"
              />
            </div>

            <button
              disabled={busy}
              onClick={handleSendCodes}
              className="w-full py-2 rounded-xl bg-gradient-to-r from-purple-600 to-amber-500 text-white font-black flex items-center justify-center gap-1.5"
            >
              <Gift className="w-4 h-4" />
              {isAr ? 'توليد وإرسال عبر YOS PARTNER MAIL' : 'Generate & Send via Partner Mail'}
            </button>
          </div>
        </AdminCard>
      </div>

      {/* Partners Management Table */}
      <AdminCard title={isAr ? `جميع الشركاء المعتمدين (${data.partners.length})` : `Approved Partners (${data.partners.length})`}>
        {data.partners.length === 0 ? (
          <div className="text-slate-400 py-4 text-center">{isAr ? 'لا يوجد شركاء معتمدون بعد.' : 'No partners enrolled yet.'}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead className="bg-white/5 text-amber-200">
                <tr>
                  <th className="py-2 px-2 text-start">ID</th>
                  <th className="py-2 px-2 text-start">{isAr ? 'الشريك' : 'Partner'}</th>
                  <th className="py-2 px-2 text-start">{isAr ? 'النوع' : 'Type'}</th>
                  <th className="py-2 px-2 text-start">{isAr ? 'الرتبة' : 'Level'}</th>
                  <th className="py-2 px-2 text-end">{isAr ? 'ساعات' : 'Hours'}</th>
                  <th className="py-2 px-2 text-end">{isAr ? 'جواهر' : 'Gems'}</th>
                  <th className="py-2 px-2 text-center">{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="py-2 px-2 text-end">{isAr ? 'إجراءات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {data.partners.map((p) => {
                  const meta = PARTNER_LEVEL_META[p.levelId];
                  return (
                    <tr key={p.partnerId}>
                      <td className="py-2 px-2 font-mono text-purple-300">{p.partnerId}</td>
                      <td className="py-2 px-2 font-bold text-white">
                        {p.displayName}
                        {p.suspiciousFlags.length > 0 && (
                          <span className="ms-1.5 inline-flex items-center gap-0.5 text-rose-400 text-[10px]" title={p.suspiciousFlags.join(', ')}>
                            <AlertTriangle className="w-3 h-3" /> {p.suspiciousFlags.length}
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-2 uppercase text-slate-300">{p.partnerType}</td>
                      <td className="py-2 px-2">
                        <select
                          value={p.levelId}
                          onChange={async (e) => {
                            await partnerApi.adminUpdatePartner(p.partnerId, { levelId: e.target.value as PartnerLevelId });
                            notify(isAr ? 'تم تحديث رتبة الشريك.' : 'Partner level updated.');
                            await load();
                          }}
                          className={`px-1.5 py-1 rounded bg-[#07090f] border text-[10px] font-bold ${meta.border} ${meta.color}`}
                        >
                          {data.roles.map((r) => (
                            <option key={r.id} value={r.id}>{r.id.toUpperCase()}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 px-2 text-end font-mono">{(p.totalQualifiedMs / 3600000).toFixed(2)}h</td>
                      <td className="py-2 px-2 text-end font-mono text-yellow-300">{p.totalGemsEarned.toLocaleString()}</td>
                      <td className="py-2 px-2 text-center">
                        <StatusBadge
                          tone={p.status === 'active' ? 'emerald' : p.status === 'suspended' ? 'amber' : 'rose'}
                          label={p.status.toUpperCase()}
                        />
                      </td>
                      <td className="py-2 px-2 text-end space-x-1 rtl:space-x-reverse whitespace-nowrap">
                        <button
                          onClick={async () => {
                            await partnerApi.adminUpdatePartner(p.partnerId, { goldenBadgeGranted: !p.goldenBadgeGranted });
                            notify(p.goldenBadgeGranted ? 'Golden Y Badge revoked' : 'Golden Y Badge granted');
                            await load();
                          }}
                          className={`px-2 py-1 rounded text-[10px] font-bold ${
                            p.goldenBadgeGranted ? 'bg-amber-400 text-black' : 'bg-white/10 text-slate-300'
                          }`}
                          title="Toggle Golden Y Badge"
                        >
                          Y
                        </button>
                        <button
                          onClick={() =>
                            askConfirm({
                              title: isAr ? 'صرف مكافأة الدورة الحالية' : 'Complete & Pay Cycle',
                              description: `${p.displayName} → +${data.settings.rewardAmount.toLocaleString()} YOS GEMS`,
                              confirmLabel: isAr ? 'صرف الآن' : 'Pay Now',
                              onConfirm: async () => {
                                await partnerApi.adminGrantReward(p.partnerId, { mode: 'complete_cycle' });
                                notify(isAr ? 'تم صرف مكافأة الدورة إلى المحفظة.' : 'Cycle reward credited to wallet.');
                                await load();
                              },
                            })
                          }
                          className="px-2 py-1 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[10px] font-bold"
                        >
                          <Gem className="w-3 h-3 inline" /> Pay
                        </button>
                        <button
                          onClick={async () => {
                            const next = p.status === 'active' ? 'suspended' : 'active';
                            await partnerApi.adminUpdatePartner(p.partnerId, { status: next });
                            notify(`Partner ${next}`);
                            await load();
                          }}
                          className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-slate-200 text-[10px] font-bold"
                        >
                          {p.status === 'active' ? (isAr ? 'إيقاف' : 'Suspend') : (isAr ? 'تفعيل' : 'Activate')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>

      {/* Applications Queue + Mission Submissions Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <AdminCard title={isAr ? `طلبات الشراكة (${data.applications.filter((a) => a.status === 'pending').length} معلق)` : 'Applications Queue'}>
          <div className="space-y-2 max-h-64 overflow-y-auto yos-scroll">
            {data.applications.length === 0 ? (
              <div className="text-slate-400 py-3 text-center">{isAr ? 'لا توجد طلبات حالياً.' : 'No applications yet.'}</div>
            ) : (
              data.applications.map((a) => (
                <div key={a.id} className="p-3 rounded-xl bg-[#07090f] border border-white/10 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white">{a.displayName} ({a.partnerType}/{a.platform})</span>
                    <StatusBadge
                      tone={a.status === 'approved' ? 'emerald' : a.status === 'rejected' ? 'rose' : 'amber'}
                      label={a.status.toUpperCase()}
                    />
                  </div>
                  <div className="text-[10.5px] text-purple-300 truncate">{a.channelUrl}</div>
                  <div className="text-[10.5px] text-slate-300">{a.reason}</div>
                  {a.status === 'pending' && (
                    <div className="flex gap-2 pt-1">
                      <button
                        onClick={async () => {
                          await partnerApi.adminReviewApplication(a.id, 'approve', 'Approved by Admin');
                          notify(isAr ? 'تم قبول الشريك ومنح الشارة الذهبية!' : 'Application approved!');
                          await load();
                        }}
                        className="flex-1 py-1 rounded-lg bg-emerald-500 text-slate-950 font-black flex items-center justify-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> {isAr ? 'قبول' : 'Approve'}
                      </button>
                      <button
                        onClick={async () => {
                          await partnerApi.adminReviewApplication(a.id, 'reject', 'Does not meet requirements yet');
                          notify(isAr ? 'تم رفض الطلب.' : 'Application rejected.');
                          await load();
                        }}
                        className="flex-1 py-1 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 font-bold flex items-center justify-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" /> {isAr ? 'رفض' : 'Reject'}
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </AdminCard>

        <AdminCard title={isAr ? 'مراجعة مهام الشركاء' : 'Mission Submissions Review'}>
          <div className="space-y-2 max-h-64 overflow-y-auto yos-scroll">
            {data.submissions.length === 0 ? (
              <div className="text-slate-400 py-3 text-center">{isAr ? 'لا توجد إرسالات مهام بعد.' : 'No mission submissions yet.'}</div>
            ) : (
              data.submissions.map((s) => (
                <div key={s.id} className="p-3 rounded-xl bg-[#07090f] border border-white/10 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white">{s.displayName} · {s.missionId}</span>
                    <StatusBadge
                      tone={s.status === 'approved' ? 'emerald' : s.status === 'rejected' ? 'rose' : 'amber'}
                      label={s.status.toUpperCase()}
                    />
                  </div>
                  <a href={s.proofUrl} target="_blank" rel="noreferrer" className="text-[10.5px] text-cyan-300 underline block truncate">
                    {s.proofUrl}
                  </a>
                  {s.status === 'pending' && (
                    <div className="flex gap-2 pt-1">
                      <button
                        onClick={async () => {
                          await partnerApi.adminReviewSubmission(s.id, 'approve', 'Verified & paid');
                          notify(isAr ? 'تم قبول المهمة وصرف المكافأة!' : 'Mission approved & paid!');
                          await load();
                        }}
                        className="flex-1 py-1 rounded-lg bg-emerald-500 text-slate-950 font-black"
                      >
                        {isAr ? 'قبول وصرف المكافأة' : 'Approve & Pay'}
                      </button>
                      <button
                        onClick={async () => {
                          await partnerApi.adminReviewSubmission(s.id, 'reject', 'Proof insufficient');
                          notify(isAr ? 'تم رفض المهمة.' : 'Mission rejected.');
                          await load();
                        }}
                        className="px-3 py-1 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 font-bold"
                      >
                        {isAr ? 'رفض' : 'Reject'}
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </AdminCard>
      </div>

      {/* Send Partner Announcement Mail */}
      <AdminCard title={isAr ? 'إرسال رسالة خاصة عبر YOS PARTNER MAIL' : 'Send Partner Mail Message'}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <select
            value={mailTarget}
            onChange={(e) => setMailTarget(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
          >
            <option value="all">{isAr ? 'كل الشركاء' : 'All Partners'}</option>
            {data.partners.map((p) => (
              <option key={p.partnerId} value={p.partnerId}>{p.displayName}</option>
            ))}
          </select>
          <input
            value={mailSubjectAr}
            onChange={(e) => setMailSubjectAr(e.target.value)}
            placeholder={isAr ? 'عنوان الرسالة...' : 'Subject...'}
            className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
          />
          <button
            disabled={busy || !mailSubjectAr.trim()}
            onClick={handleSendMail}
            className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold flex items-center justify-center gap-1.5"
          >
            <Mail className="w-4 h-4" />
            <Send className="w-3.5 h-3.5" />
            {isAr ? 'إرسال الرسالة' : 'Send Mail'}
          </button>
        </div>
        <textarea
          rows={2}
          value={mailBodyAr}
          onChange={(e) => setMailBodyAr(e.target.value)}
          placeholder={isAr ? 'نص الرسالة للشركاء...' : 'Message body...'}
          className="w-full mt-2 px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
        />
      </AdminCard>

      {/* Audit & Rewards Summary */}
      <AdminCard title={isAr ? 'سجل الأمان والتدقيق للشركاء' : 'Partner Security & Audit Log'}>
        <div className="space-y-1.5 max-h-48 overflow-y-auto yos-scroll font-mono text-[10.5px]">
          {data.auditLogs.slice(0, 30).map((log) => (
            <div key={log.id} className="p-2 rounded-lg bg-[#07090f] border border-white/5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-3 h-3 text-amber-400 shrink-0" />
                <span className="text-amber-300 font-bold">[{log.action}]</span>
                <span className="text-white">{log.actor}</span> →{' '}
                <span className="text-purple-300">{log.target}</span>
                <span className="text-slate-400 truncate max-w-xs">{log.detail}</span>
              </div>
              <span className="text-slate-500">{log.createdAt.slice(0, 19).replace('T', ' ')}</span>
            </div>
          ))}
        </div>
      </AdminCard>
    </div>
  );
};
