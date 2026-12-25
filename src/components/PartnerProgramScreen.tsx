import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  Crown,
  ExternalLink,
  Gem,
  Gift,
  HelpCircle,
  History,
  Inbox,
  LayoutDashboard,
  Mail,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  Video,
} from 'lucide-react';
import { COSMETIC_MAP } from '../game/data';
import {
  partnerApi,
  PARTNER_LEVEL_META,
  type PartnerBadgePublic,
  type PartnerMePayload,
  type PartnerOverviewPayload,
  type PartnerPlatform,
  type PartnerType,
} from '../game/partnerApi';
import type { PlayerEconomySnapshot } from '../game/primeApi';
import { skinCodeApi, SkinCodeApiError } from '../game/skinCodeApi';
import { yoskiroApi, YoskiroApiError } from '../game/yoskiroApi';
import { vault50Api, Vault50ApiError } from '../game/vault50Api';
import type { PlayerSave } from '../game/types';
import { GoldenYBadge } from './GoldenYBadge';

type PartnerTab = 'website' | 'dashboard' | 'mail' | 'missions' | 'history';

interface PartnerProgramScreenProps {
  save: PlayerSave;
  me: PartnerMePayload | null;
  onMeUpdate: (next: PartnerMePayload) => void;
  onEconomyUpdate: (snap: PlayerEconomySnapshot) => void;
  onCosmeticsUnlocked: (ids: string[]) => void;
  onBadgesRefresh: () => void;
  onToast: (msg: string) => void;
}

const CREATOR_PLATFORMS: PartnerPlatform[] = ['YouTube', 'TikTok', 'Twitch', 'Facebook', 'Instagram'];
const DEV_PLATFORMS: PartnerPlatform[] = ['GitHub', 'Portfolio'];

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const PartnerProgramScreen: React.FC<PartnerProgramScreenProps> = ({
  save,
  me,
  onMeUpdate,
  onEconomyUpdate,
  onCosmeticsUnlocked,
  onBadgesRefresh,
  onToast,
}) => {
  const lang = save.settings.language;
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<PartnerTab>(me?.isPartner ? 'dashboard' : 'website');
  const [overview, setOverview] = useState<PartnerOverviewPayload | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [redeemInput, setRedeemInput] = useState('');

  // Application form
  const [appType, setAppType] = useState<PartnerType>('creator');
  const [appPlatform, setAppPlatform] = useState<PartnerPlatform>('YouTube');
  const [appUrl, setAppUrl] = useState('');
  const [appAudience, setAppAudience] = useState('');
  const [appProof, setAppProof] = useState('');
  const [appReason, setAppReason] = useState('');

  // Status checker
  const [statusQuery, setStatusQuery] = useState('');
  const [statusResult, setStatusResult] = useState<{
    applicationCode?: string;
    displayName?: string;
    status?: string;
    reviewNote?: string;
  } | null>(null);
  const [statusErr, setStatusErr] = useState('');

  // Mission submission modal-inline
  const [missionFilter, setMissionFilter] = useState<'all' | 'creator' | 'developer'>('all');
  const [activeMissionId, setActiveMissionId] = useState<string | null>(null);
  const [missionProofUrl, setMissionProofUrl] = useState('');
  const [missionNotes, setMissionNotes] = useState('');

  const refreshAll = useCallback(async () => {
    try {
      const [ov, mine] = await Promise.all([
        partnerApi.getOverview(),
        partnerApi.getMe(save.id),
      ]);
      setOverview(ov);
      onMeUpdate(mine);
    } catch {
      // silent retry on next tick
    }
  }, [save.id, onMeUpdate]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  // Live refresh during active partner sessions (every 15s for 2-min campaign mail & progress)
  useEffect(() => {
    if (!me?.isPartner) return;
    const id = window.setInterval(() => {
      partnerApi
        .getMe(save.id)
        .then(onMeUpdate)
        .catch(() => {});
    }, 15_000);
    return () => window.clearInterval(id);
  }, [me?.isPartner, save.id, onMeUpdate]);

  const partner = me?.partner ?? null;
  const activeCycle = me?.activeCycle ?? null;
  const role = me?.role ?? null;
  const settings = me?.settings ?? overview?.settings ?? null;

  const progressPct = useMemo(() => {
    if (!activeCycle || activeCycle.targetMs <= 0) return 0;
    return Math.min(100, Math.round((activeCycle.qualifiedMs / activeCycle.targetMs) * 1000) / 10);
  }, [activeCycle]);

  const unreadMail = (me?.messages ?? []).filter((m) => !m.readAt).length;
  const unreadNotifs = (me?.notifications ?? []).filter((n) => !n.read).length;

  const previewBadge: PartnerBadgePublic = partner
    ? {
        partnerId: partner.partnerId,
        playerId: partner.playerId,
        displayName: partner.displayName,
        badgeName: 'Y GOLD PARTNER',
        levelId: partner.levelId,
        partnerType: partner.partnerType,
        verified: partner.verified,
        grantedAt: partner.approvedAt,
        achievements: partner.achievements,
      }
    : {
        partnerId: 'YOS-PREVIEW',
        playerId: 'preview',
        displayName: 'YOSBROS PARTNER',
        badgeName: 'Y GOLD PARTNER',
        levelId: 'god',
        partnerType: 'creator',
        verified: true,
        grantedAt: new Date().toISOString(),
        achievements: [
          { ar: 'شارة الشراكة الذهبية الرسمية', en: 'Official Golden Partner Badge' },
          { ar: '100,000 جوهرة كل 3 ساعات نشاط', en: '100,000 GEMS every 3h qualified activity' },
        ],
      };

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      onToast(isAr ? `تم نسخ الكود: ${code}` : `Copied code: ${code}`);
      window.setTimeout(() => setCopiedCode((c) => (c === code ? null : c)), 1800);
    } catch {
      onToast(code);
    }
  };

  const handleRedeem = async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    setBusy(true);
    try {
      if (clean.startsWith('YVLT-')) {
        const res = await vault50Api.redeemCode(save.id, clean, save.displayName);
        onEconomyUpdate(res.economySnapshot);
        onCosmeticsUnlocked([res.unlockedCosmeticId]);
        setRedeemInput('');
        await refreshAll();
        onToast(res.message[lang]);
        return;
      }
      if (clean.startsWith('YKING-')) {
        const res = await yoskiroApi.redeemCode(save.id, clean, save.displayName);
        if (res.economySnapshot) onEconomyUpdate(res.economySnapshot);
        onCosmeticsUnlocked(res.unlockedCosmeticIds);
        setRedeemInput('');
        await refreshAll();
        onToast(res.message[lang]);
        return;
      }
      if (clean.startsWith('YMYTH-')) {
        const res = await skinCodeApi.redeem(save.id, clean, save.displayName);
        onEconomyUpdate(res.economySnapshot);
        onCosmeticsUnlocked([res.unlockedCosmeticId]);
        setRedeemInput('');
        await refreshAll();
        onToast(`${res.message[lang]} — ${res.skin.name[lang]}`);
        return;
      }
      const res = await partnerApi.redeemCode(save.id, clean);
      onEconomyUpdate(res.economySnapshot);
      onMeUpdate(res.me);
      if (res.unlockedCosmeticIds.length > 0) {
        onCosmeticsUnlocked(res.unlockedCosmeticIds);
      }
      setRedeemInput('');
      onToast(
        isAr
          ? `تم الاسترداد بنجاح! +${res.gemsCredited.toLocaleString()} جوهرة${res.unlockedCosmeticIds.length ? ' + عنصر حصري' : ''}`
          : `Redeemed! +${res.gemsCredited.toLocaleString()} GEMS${res.unlockedCosmeticIds.length ? ' + Exclusive Item' : ''}`,
      );
    } catch (err) {
      if (err instanceof Vault50ApiError) {
        onToast(err.localized[lang]);
        await refreshAll();
        return;
      }
      if (err instanceof YoskiroApiError) {
        onToast(err.localized[lang]);
        await refreshAll();
        return;
      }
      if (err instanceof SkinCodeApiError) {
        onToast(err.localized[lang]);
        await refreshAll();
        return;
      }
      const codeErr = err instanceof Error ? err.message : 'ERROR';
      if (codeErr === 'CODE_NOT_FOUND') {
        try {
          const res = await skinCodeApi.redeem(save.id, clean, save.displayName);
          onEconomyUpdate(res.economySnapshot);
          onCosmeticsUnlocked([res.unlockedCosmeticId]);
          setRedeemInput('');
          await refreshAll();
          onToast(`${res.message[lang]} — ${res.skin.name[lang]}`);
          return;
        } catch (err2) {
          if (err2 instanceof SkinCodeApiError) {
            onToast(err2.localized[lang]);
            return;
          }
        }
      }
      const msgMap: Record<string, { ar: string; en: string }> = {
        CODE_NOT_FOUND: { ar: 'الكود غير موجود.', en: 'Code not found.' },
        CODE_WRONG_OWNER: { ar: 'هذا الكود مخصص لحساب شريك آخر.', en: 'This code belongs to another partner account.' },
        CODE_ALREADY_REDEEMED: { ar: 'تم استخدام هذا الكود مسبقاً.', en: 'This code has already been redeemed.' },
        CODE_EXPIRED: { ar: 'انتهت صلاحية هذا الكود.', en: 'This code has expired.' },
        CODE_REVOKED: { ar: 'تم إلغاء هذا الكود.', en: 'This code was revoked.' },
        PARTNER_NOT_ACTIVE: { ar: 'يجب أن يكون حساب الشريك معتمداً ونشطاً.', en: 'Active approved partner account required.' },
      };
      onToast((msgMap[codeErr] ?? { ar: 'تعذر استرداد الكود.', en: 'Could not redeem code.' })[lang]);
    } finally {
      setBusy(false);
    }
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await partnerApi.apply({
        playerId: save.id,
        displayName: save.displayName,
        partnerType: appType,
        platform: appPlatform,
        channelUrl: appUrl,
        audienceOrProjects: appAudience,
        reason: appReason,
        ownershipProof: appProof,
      });
      onToast(
        isAr
          ? `تم إرسال طلبك بنجاح! رمز المتابعة: ${res.application.applicationCode}`
          : `Application submitted! Tracking ID: ${res.application.applicationCode}`,
      );
      setStatusQuery(res.application.applicationCode);
      setAppUrl('');
      setAppAudience('');
      setAppProof('');
      setAppReason('');
      await refreshAll();
    } catch (err) {
      const c = err instanceof Error ? err.message : 'ERROR';
      const msgs: Record<string, { ar: string; en: string }> = {
        ALREADY_PARTNER: { ar: 'أنت شريك معتمد بالفعل!', en: 'You are already an approved partner!' },
        PENDING_APPLICATION_EXISTS: { ar: 'لديك طلب قيد المراجعة بالفعل.', en: 'You already have a pending application.' },
        DUPLICATE_CHANNEL_URL: { ar: 'رابط القناة أو المشروع مستخدم في طلب سابق.', en: 'This channel/project URL is already registered.' },
        INVALID_APPLICATION_FIELDS: { ar: 'تأكد من رابط صحيح (https://) وكتابة سبب لا يقل عن 10 أحرف.', en: 'Provide a valid http/https URL and a reason (min 10 chars).' },
      };
      onToast((msgs[c] ?? { ar: 'تعذر إرسال الطلب.', en: 'Failed to submit application.' })[lang]);
    } finally {
      setBusy(false);
    }
  };

  const handleCheckStatus = async () => {
    if (!statusQuery.trim()) return;
    setStatusErr('');
    setStatusResult(null);
    try {
      const res = await partnerApi.checkStatus(statusQuery.trim());
      setStatusResult(res.application);
    } catch {
      setStatusErr(isAr ? 'لم يتم العثور على طلب بهذا الرمز.' : 'No application found for this query.');
    }
  };

  const handleSubmitMission = async (missionId: string) => {
    if (!missionProofUrl.trim()) {
      onToast(isAr ? 'أدخل رابط إثبات المهمة أولاً.' : 'Enter proof URL first.');
      return;
    }
    setBusy(true);
    try {
      const res = await partnerApi.submitMission({
        playerId: save.id,
        missionId,
        proofUrl: missionProofUrl.trim(),
        notes: missionNotes.trim(),
      });
      onMeUpdate(res.me);
      setActiveMissionId(null);
      setMissionProofUrl('');
      setMissionNotes('');
      onToast(isAr ? 'تم إرسال إثبات المهمة للمراجعة!' : 'Mission proof submitted for review!');
    } catch (err) {
      const c = err instanceof Error ? err.message : '';
      onToast(
        c === 'MISSION_ALREADY_SUBMITTED'
          ? isAr ? 'سبق إرسال هذه المهمة.' : 'Mission already submitted.'
          : isAr ? 'تأكد من إدخال رابط صحيح (https://).' : 'Please enter a valid http/https URL.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handlePingQualifiedActivity = async () => {
    if (!partner) return;
    setBusy(true);
    try {
      const res = await partnerApi.sendActivity({
        playerId: save.id,
        interacted: true,
        activityKind: partner.partnerType === 'developer' ? 'dev_work' : 'creator_work',
      });
      if (res.me) onMeUpdate(res.me);
      if (res.economySnapshot) onEconomyUpdate(res.economySnapshot);
      onBadgesRefresh();
      if (res.paidOut) {
        onToast(
          isAr
            ? `مبروك! وصلت ${(settings?.rewardAmount ?? 100000).toLocaleString()} YOS GEMS إلى محفظتك!`
            : `Congrats! ${(settings?.rewardAmount ?? 100000).toLocaleString()} YOS GEMS credited!`,
        );
      } else if (res.creditedMs > 0) {
        onToast(isAr ? 'تم تسجيل نشاطك المؤهل على الخادم.' : 'Qualified activity logged on server.');
      } else {
        onToast(isAr ? 'انتظر ثوانٍ قبل التسجيل التالي.' : 'Please wait a few seconds before next log.');
      }
    } catch {
      onToast(isAr ? 'يجب أن يكون الحساب شريكاً نشطاً.' : 'Active partner account required.');
    } finally {
      setBusy(false);
    }
  };

  const filteredMissions = (me?.missions ?? overview?.missions ?? []).filter((m) =>
    missionFilter === 'all' ? true : m.partnerType === missionFilter,
  );

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-20 pt-12 sm:pt-16 pb-2 sm:pb-6 px-2 sm:px-4 md:px-6 flex flex-col pointer-events-none"
    >
      <div className="pointer-events-auto flex-1 max-w-6xl w-full mx-auto rounded-2xl overflow-hidden bg-gradient-to-br from-[#0b0812]/97 via-[#09070d]/98 to-[#130b24]/97 border border-amber-400/40 shadow-[0_24px_80px_rgba(0,0,0,0.85)] flex flex-col">
        {/* Luxury Black / Gold / Purple Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-amber-400/25 bg-gradient-to-r from-amber-500/15 via-purple-700/15 to-black/40 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <GoldenYBadge badge={previewBadge} lang={lang} size="md" />
            <div className="min-w-0">
              <h1 className="font-display font-black text-base sm:text-xl text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-yellow-400 to-purple-300 truncate">
                YOSBROS ROYALE PARTNERS
              </h1>
              <p className="text-[10.5px] sm:text-xs text-amber-200/80 truncate">
                {isAr
                  ? 'برنامج صناع المحتوى والمطورين الرسمي — 100,000 جوهرة كل 3 ساعات نشاط مؤهل'
                  : 'Official Creator & Dev Partners — 100,000 YOS GEMS every 3h qualified activity'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {([
              { id: 'website', ar: 'الموقع الرسمي', en: 'Official Site', icon: Crown },
              { id: 'dashboard', ar: 'لوحة الشريك', en: 'Dashboard', icon: LayoutDashboard },
              { id: 'mail', ar: `البريد (${unreadMail})`, en: `Mail (${unreadMail})`, icon: Mail },
              { id: 'missions', ar: 'المهام', en: 'Missions', icon: Target },
              { id: 'history', ar: 'السجل', en: 'History', icon: History },
            ] as const).map((it) => {
              const Icon = it.icon;
              const active = tab === it.id;
              return (
                <button
                  key={it.id}
                  onClick={() => setTab(it.id)}
                  className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-[10.5px] sm:text-xs font-bold transition border ${
                    active
                      ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-[#0c0a09] border-amber-200 shadow'
                      : 'bg-white/5 hover:bg-white/10 text-amber-100/90 border-white/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{isAr ? it.ar : it.en}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Content Scroll Body */}
        <div className="flex-1 overflow-y-auto yos-scroll p-3 sm:p-6 space-y-5 text-xs sm:text-sm">
          {/* ==================== TAB 1: OFFICIAL PARTNER WEBSITE ==================== */}
          {tab === 'website' && (
            <div className="space-y-5">
              {/* Hero Banner */}
              <div className="p-5 sm:p-6 rounded-2xl border border-amber-400/40 bg-gradient-to-r from-[#1d1305] via-[#130b24] to-[#0a0810] flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="space-y-2 max-w-2xl">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] font-black tracking-wider">
                    <Sparkles className="w-3 h-3" />
                    YOS PARTNERS — CREATE. DEVELOP. INSPIRE. EARN.
                  </div>
                  <h2 className="font-black text-xl sm:text-2xl text-white leading-snug">
                    {isAr ? 'انضم إلى نخبة YOSBROS ROYALE الرسمية' : 'Join the Official YOSBROS ROYALE Elite'}
                  </h2>
                  <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                    {isAr
                      ? 'اكسب 100,000 YOS GEMS تلقائياً كل 3 ساعات من النشاط المؤهل والموثق على الخادم، مع شارة Y GOLD PARTNER وأكواد سكنات وأسلحة حصرية تصل لبريدك الخاص كل دقيقتين خلال الحملات النشطة.'
                      : 'Earn 100,000 YOS GEMS automatically every 3 hours of verified server-tracked activity, plus the official Y GOLD PARTNER badge and exclusive skin/weapon codes delivered every 2 minutes during active campaigns.'}
                  </p>
                </div>

                <div className="flex flex-col items-center gap-2 shrink-0 p-4 rounded-2xl bg-black/50 border border-amber-400/35 min-w-[190px]">
                  <GoldenYBadge badge={previewBadge} lang={lang} size="lg" />
                  <div className="text-amber-300 font-black text-xs tracking-wider">Y GOLD PARTNER</div>
                  <div className="text-[11px] text-purple-200 font-num font-bold">
                    {(settings?.rewardAmount ?? 100000).toLocaleString()} GEMS / {Math.round((settings?.rewardIntervalMs ?? 10800000) / 3600000)}h
                  </div>
                </div>
              </div>

              {/* Live Stats */}
              {overview && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    [isAr ? 'الشركاء المعتمدون' : 'Approved Partners', overview.stats.totalApprovedPartners, 'text-amber-300'],
                    [isAr ? 'صناع المحتوى' : 'Content Creators', overview.stats.creatorsCount, 'text-purple-300'],
                    [isAr ? 'مطورو اللعبة' : 'Game Developers', overview.stats.developersCount, 'text-cyan-300'],
                    [isAr ? 'جواهر موزّعة' : 'Gems Distributed', overview.stats.totalGemsDistributed.toLocaleString(), 'text-yellow-300'],
                  ].map(([lbl, val, cls]) => (
                    <div key={String(lbl)} className="p-3.5 rounded-xl bg-white/[0.04] border border-amber-400/20">
                      <div className="text-[10.5px] text-slate-400">{lbl}</div>
                      <div className={`font-num font-black text-lg sm:text-xl mt-0.5 ${cls}`}>{val}</div>
                    </div>
                  ))}
                </div>
              )}

              {/* Two Partnership Types */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-[#120d1f] border border-amber-400/30 space-y-2">
                  <div className="flex items-center gap-2 text-amber-300 font-black text-sm">
                    <Video className="w-5 h-5" />
                    YOS CONTENT CREATOR
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {isAr
                      ? 'لصناع المحتوى على YouTube وTikTok وTwitch وFacebook وInstagram وصناع الفيديوهات والبثوث والمراجعات والتحديات.'
                      : 'For creators on YouTube, TikTok, Twitch, Facebook, and Instagram producing videos, streams, reviews, and challenges.'}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-[#100d24] border border-purple-400/35 space-y-2">
                  <div className="flex items-center gap-2 text-purple-300 font-black text-sm">
                    <Code2 className="w-5 h-5" />
                    YOS GAME DEVELOPER
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {isAr
                      ? 'للمطورين المشاركين في تطوير اللعبة واختبار الأطوار وإنشاء الخرائط وتصميم الشخصيات وإصلاح الأخطاء وتحسين الأداء.'
                      : 'For developers building modes, testing releases, designing maps/characters, fixing bugs, and optimizing FPS.'}
                  </p>
                </div>
              </div>

              {/* 5 Partner Levels */}
              <div>
                <h3 className="font-black text-sm text-amber-200 mb-2.5 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-amber-400" />
                  {isAr ? 'رتب الشركاء الرسمية (5 مستويات)' : 'Official Partner Tiers (5 Levels)'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  {(overview?.roles ?? me?.roles ?? []).map((r) => {
                    const meta = PARTNER_LEVEL_META[r.id];
                    return (
                      <div key={r.id} className={`p-3 rounded-xl border ${meta.bg} ${meta.border} space-y-1.5`}>
                        <div className={`font-black text-xs ${meta.color}`}>{r.title[lang]}</div>
                        <div className="text-[10px] text-slate-200/90 leading-snug">{r.requirement[lang]}</div>
                        <div className="text-[10px] text-amber-100/80 pt-1 border-t border-white/10">
                          {r.minQualifiedHours}h · {r.minMissionsCompleted} {isAr ? 'مهام' : 'missions'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Application Form + Status Checker */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <form
                  onSubmit={handleApply}
                  className="lg:col-span-2 p-4 sm:p-5 rounded-2xl bg-[#0e0b16] border border-amber-400/35 space-y-3"
                >
                  <div className="font-black text-sm text-amber-300 flex items-center gap-2">
                    <Send className="w-4 h-4" />
                    {isAr ? 'نموذج التقديم الرسمي للشراكة' : 'Official Partner Application Form'}
                  </div>

                  {me?.isPartner ? (
                    <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center justify-between gap-2">
                      <span>
                        {isAr ? `حسابك معتمد بالفعل كـ ${partner?.partnerId}` : `Already approved as ${partner?.partnerId}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setTab('dashboard')}
                        className="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 font-black"
                      >
                        {isAr ? 'فتح لوحة الشريك' : 'Open Dashboard'}
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <label className="block text-slate-300 font-bold mb-1">
                            {isAr ? 'نوع الشراكة' : 'Partnership Type'}
                          </label>
                          <select
                            value={appType}
                            onChange={(e) => {
                              const next = e.target.value as PartnerType;
                              setAppType(next);
                              setAppPlatform(next === 'developer' ? 'GitHub' : 'YouTube');
                            }}
                            className="w-full px-3 py-2 rounded-xl bg-black/60 border border-white/15 text-white"
                          >
                            <option value="creator">{isAr ? 'صانع محتوى (YOS CONTENT CREATOR)' : 'YOS CONTENT CREATOR'}</option>
                            <option value="developer">{isAr ? 'مطور ألعاب (YOS GAME DEVELOPER)' : 'YOS GAME DEVELOPER'}</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-slate-300 font-bold mb-1">
                            {isAr ? 'المنصة' : 'Platform'}
                          </label>
                          <select
                            value={appPlatform}
                            onChange={(e) => setAppPlatform(e.target.value as PartnerPlatform)}
                            className="w-full px-3 py-2 rounded-xl bg-black/60 border border-white/15 text-white"
                          >
                            {(appType === 'developer' ? DEV_PLATFORMS : CREATOR_PLATFORMS).map((pl) => (
                              <option key={pl} value={pl}>{pl}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <input
                        required
                        type="url"
                        value={appUrl}
                        onChange={(e) => setAppUrl(e.target.value)}
                        placeholder={isAr ? 'رابط القناة أو المشروع (https://...)' : 'Channel or Project URL (https://...)'}
                        className="w-full px-3 py-2 rounded-xl bg-black/60 border border-white/15 text-white text-xs"
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          value={appAudience}
                          onChange={(e) => setAppAudience(e.target.value)}
                          placeholder={isAr ? 'عدد المتابعين أو المشاريع السابقة' : 'Audience size or past projects'}
                          className="w-full px-3 py-2 rounded-xl bg-black/60 border border-white/15 text-white text-xs"
                        />
                        <input
                          value={appProof}
                          onChange={(e) => setAppProof(e.target.value)}
                          placeholder={isAr ? 'إثبات الملكية (رمز/رابط وصف القناة)' : 'Ownership proof (bio tag / repo note)'}
                          className="w-full px-3 py-2 rounded-xl bg-black/60 border border-white/15 text-white text-xs"
                        />
                      </div>

                      <textarea
                        required
                        rows={2}
                        minLength={10}
                        value={appReason}
                        onChange={(e) => setAppReason(e.target.value)}
                        placeholder={isAr ? 'لماذا ترغب في الانضمام إلى برنامج شركاء YOS؟' : 'Why do you want to join the YOS Partner Program?'}
                        className="w-full px-3 py-2 rounded-xl bg-black/60 border border-white/15 text-white text-xs"
                      />

                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-500 to-purple-500 text-[#0c0a09] font-black text-xs sm:text-sm hover:brightness-110 disabled:opacity-50"
                      >
                        {busy ? '...' : isAr ? 'إرسال طلب الشراكة الرسمي' : 'Submit Partner Application'}
                      </button>
                    </>
                  )}
                </form>

                {/* Status Lookup & FAQ */}
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-[#0e0b16] border border-purple-400/30 space-y-2.5">
                    <div className="font-black text-xs text-purple-200 flex items-center gap-1.5">
                      <Search className="w-4 h-4 text-purple-400" />
                      {isAr ? 'التحقق من حالة الطلب' : 'Check Application Status'}
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        value={statusQuery}
                        onChange={(e) => setStatusQuery(e.target.value)}
                        placeholder={isAr ? 'رمز الطلب YAPP-...' : 'Tracking ID YAPP-...'}
                        className="flex-1 min-w-0 px-2.5 py-2 rounded-xl bg-black/60 border border-white/15 text-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleCheckStatus}
                        className="px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs"
                      >
                        {isAr ? 'فحص' : 'Check'}
                      </button>
                    </div>
                    {statusErr && <div className="text-[11px] text-rose-300">{statusErr}</div>}
                    {statusResult && (
                      <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-[11px] space-y-1">
                        <div className="font-bold text-white">{statusResult.displayName} ({statusResult.applicationCode})</div>
                        <div className="font-black uppercase text-amber-300">{statusResult.status}</div>
                        {statusResult.reviewNote && <div className="text-slate-300">{statusResult.reviewNote}</div>}
                      </div>
                    )}
                    {me?.application && !me.isPartner && (
                      <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-400/30 text-[11px] text-amber-100">
                        {isAr ? 'طلبك الحالي:' : 'Your application:'}{' '}
                        <span className="font-mono font-bold">{me.application.applicationCode}</span> ·{' '}
                        <span className="font-black uppercase">{me.application.status}</span>
                      </div>
                    )}
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0e0b16] border border-white/10 space-y-2 text-[11px]">
                    <div className="font-black text-amber-200 flex items-center gap-1.5">
                      <HelpCircle className="w-4 h-4 text-amber-400" />
                      {isAr ? 'الأسئلة الشائعة' : 'FAQ'}
                    </div>
                    <div>
                      <div className="font-bold text-white">{isAr ? 'هل يُحتسب ترك الحساب مفتوحاً دون نشاط؟' : 'Does idling count?'}</div>
                      <div className="text-slate-400">{isAr ? 'لا، يتحقق الخادم من النشاط المؤهل فقط ويمنع تكرار المكافأة لنفس الدورة.' : 'No — only verified interactive activity qualifies.'}</div>
                    </div>
                    <div>
                      <div className="font-bold text-white">{isAr ? 'هل يمكن لشخص آخر استخدام كودي؟' : 'Can someone else use my code?'}</div>
                      <div className="text-slate-400">{isAr ? 'لا، كل كود مرتبط بحسابك فقط وللاستخدام لمرة واحدة.' : 'No — every code is account-bound and single-use.'}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 2: CREATOR / DEV DASHBOARD ==================== */}
          {tab === 'dashboard' && (
            partner && activeCycle ? (
              <div className="space-y-4">
                {/* Partner Profile Card */}
                <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#1f1606] via-[#170b2b] to-[#0a0810] border border-amber-400/45 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <GoldenYBadge badge={previewBadge} lang={lang} size="lg" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-black text-lg text-white truncate">{partner.displayName}</span>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-black border ${PARTNER_LEVEL_META[partner.levelId].bg} ${PARTNER_LEVEL_META[partner.levelId].border} ${PARTNER_LEVEL_META[partner.levelId].color}`}>
                          {PARTNER_LEVEL_META[partner.levelId].label}
                        </span>
                      </div>
                      <div className="text-xs text-amber-200/80 font-mono mt-0.5">
                        Partner ID: {partner.partnerId} · {partner.partnerType === 'developer' ? 'DEVELOPER' : 'CREATOR'} · {partner.platform}
                      </div>
                      {role && (
                        <div className="text-[11px] text-purple-200 mt-1">{role.perks[0]?.[lang]}</div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={handlePingQualifiedActivity}
                      disabled={busy}
                      className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-[#0c0a09] font-black text-xs flex items-center gap-1.5 hover:brightness-110 disabled:opacity-50"
                    >
                      <Clock className="w-4 h-4" />
                      {isAr ? 'تسجيل نشاط مؤهل' : 'Log Qualified Activity'}
                    </button>
                    <button
                      onClick={refreshAll}
                      className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
                      title="Refresh"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 3-Hour Recurring Reward Progress */}
                <div className="p-4 sm:p-5 rounded-2xl bg-[#100c1b] border border-amber-400/40 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-black text-sm text-amber-300">
                      <Gem className="w-5 h-5 text-cyan-300" />
                      {isAr
                        ? `مكافأة الدورة #${activeCycle.cycleNumber}: ${activeCycle.rewardAmount.toLocaleString()} YOS GEMS`
                        : `Cycle #${activeCycle.cycleNumber} Reward: ${activeCycle.rewardAmount.toLocaleString()} YOS GEMS`}
                    </div>
                    <div className="text-xs font-mono text-purple-200">
                      {formatDuration(activeCycle.qualifiedMs)} / {formatDuration(activeCycle.targetMs)} ({progressPct}%)
                    </div>
                  </div>

                  <div className="h-3.5 rounded-full bg-black/70 border border-amber-400/30 overflow-hidden">
                    <div
                      className="h-full transition-all duration-500 bg-gradient-to-r from-amber-500 via-yellow-300 to-purple-500"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
                    <span>
                      {isAr
                        ? `الدفع التلقائي: ${settings?.autoReward ? 'مفعّل' : 'موقوف'} · التكرار: ${settings?.recurringReward ? 'مفعّل' : 'موقوف'}`
                        : `Auto Reward: ${settings?.autoReward ? 'ON' : 'OFF'} · Recurring: ${settings?.recurringReward ? 'ON' : 'OFF'}`}
                    </span>
                    <span className="text-amber-200 font-bold">
                      {isAr
                        ? `حملة الأكواد كل دقيقتين: ${settings?.campaignActive ? 'نشطة' : 'متوقفة'}`
                        : `2-Min Code Campaign: ${settings?.campaignActive ? 'ACTIVE' : 'PAUSED'}`}
                    </span>
                  </div>
                </div>

                {/* Partner Statistics KPIs */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    [isAr ? 'إجمالي الجواهر المكتسبة' : 'Total YOS GEMS Earned', partner.totalGemsEarned.toLocaleString(), 'text-yellow-300'],
                    [isAr ? 'دورات مكتملة' : 'Completed Cycles', partner.totalCyclesCompleted, 'text-amber-300'],
                    [isAr ? 'الأكواد المستلمة / المستردة' : 'Codes Rx / Redeemed', `${partner.codesReceivedCount} / ${partner.codesRedeemedCount}`, 'text-purple-300'],
                    [isAr ? 'مهام منجزة' : 'Missions Completed', partner.totalMissionsCompleted, 'text-emerald-300'],
                  ].map(([lbl, val, cls]) => (
                    <div key={String(lbl)} className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10">
                      <div className="text-[10.5px] text-slate-400">{lbl}</div>
                      <div className={`font-num font-black text-lg sm:text-xl mt-0.5 ${cls}`}>{val}</div>
                    </div>
                  ))}
                </div>

                {/* Notifications */}
                <div className="p-4 rounded-2xl bg-[#0e0b16] border border-purple-400/25 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="font-black text-xs text-purple-200 flex items-center gap-1.5">
                      <Bell className="w-4 h-4 text-amber-300" />
                      {isAr ? `الإشعارات (${unreadNotifs})` : `Notifications (${unreadNotifs})`}
                    </div>
                    {unreadNotifs > 0 && (
                      <button
                        onClick={async () => {
                          await partnerApi.readAllNotifications(save.id);
                          await refreshAll();
                        }}
                        className="text-[10.5px] font-bold text-amber-300 hover:underline"
                      >
                        {isAr ? 'تحديد الكل كمقروء' : 'Mark all read'}
                      </button>
                    )}
                  </div>
                  {(me?.notifications ?? []).length === 0 ? (
                    <div className="text-xs text-slate-400">{isAr ? 'لا توجد إشعارات بعد.' : 'No notifications yet.'}</div>
                  ) : (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto yos-scroll">
                      {(me?.notifications ?? []).slice(0, 12).map((n) => (
                        <div
                          key={n.id}
                          className={`p-2.5 rounded-xl border text-xs ${
                            n.read ? 'bg-black/30 border-white/10' : 'bg-amber-500/10 border-amber-400/35'
                          }`}
                        >
                          <div className="font-bold text-amber-200">{n.title[lang]}</div>
                          <div className="text-[11px] text-slate-300">{n.body[lang]}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-8 rounded-2xl bg-[#0e0b16] border border-amber-400/30 text-center space-y-3">
                <ShieldCheck className="w-10 h-10 text-amber-400 mx-auto" />
                <div className="font-black text-base text-white">
                  {isAr ? 'لوحة الشريك مخصصة للشركاء المعتمدين فقط' : 'Dashboard Reserved for Approved Partners'}
                </div>
                <p className="text-xs text-slate-300 max-w-md mx-auto">
                  {isAr
                    ? 'قدّم طلبك عبر الموقع الرسمي وانتظر اعتماد الإدارة لتفعيل الشارة الذهبية ومكافأة 100,000 جوهرة كل 3 ساعات.'
                    : 'Submit your application on the Official Site tab. Once approved by Admin, your Golden Y Badge and recurring 100k gem cycle unlock.'}
                </p>
                <button
                  onClick={() => setTab('website')}
                  className="px-5 py-2 rounded-xl bg-amber-400 text-[#0c0a09] font-black text-xs"
                >
                  {isAr ? 'التقديم الآن' : 'Apply Now'}
                </button>
              </div>
            )
          )}

          {/* ==================== TAB 3: YOS PARTNER MAIL ==================== */}
          {tab === 'mail' && (
            <div className="space-y-4">
              {/* Manual Redeem Bar */}
              <div className="p-3.5 rounded-2xl bg-[#110c1e] border border-amber-400/35 flex flex-wrap items-center gap-2">
                <Gift className="w-5 h-5 text-amber-400 shrink-0" />
                <input
                  value={redeemInput}
                  onChange={(e) => setRedeemInput(e.target.value)}
                  placeholder={isAr ? 'أدخل كود الشريك للاسترداد (مثال: YSKN-XXXX-...)' : 'Enter partner code to redeem (YSKN-...)'}
                  className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-black/60 border border-white/15 text-white font-mono text-xs uppercase"
                />
                <button
                  onClick={() => handleRedeem(redeemInput)}
                  disabled={busy || !redeemInput.trim()}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-[#0c0a09] font-black text-xs disabled:opacity-50"
                >
                  {isAr ? 'REDEEM CODE' : 'REDEEM CODE'}
                </button>
              </div>

              {partner ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-amber-200/80">
                    <span className="flex items-center gap-1.5 font-bold">
                      <Inbox className="w-4 h-4 text-amber-400" />
                      {isAr ? 'صندوق YOS PARTNER MAIL السري الخاص بك' : 'Your Private YOS PARTNER MAIL Inbox'}
                    </span>
                    <span className="font-mono text-[11px]">
                      {settings?.campaignActive
                        ? isAr ? 'حملة الإرسال كل دقيقتين: نشطة' : '2-Min Campaign: ACTIVE'
                        : isAr ? 'الحملة متوقفة حالياً' : 'Campaign Paused'}
                    </span>
                  </div>

                  {(me?.messages ?? []).length === 0 ? (
                    <div className="p-6 rounded-2xl bg-black/40 border border-white/10 text-center text-xs text-slate-400">
                      {isAr ? 'لا توجد رسائل بعد. ستصلك الأكواد الحصرية هنا كل دقيقتين خلال الحملات النشطة.' : 'No messages yet. Exclusive codes arrive here every 2 minutes during active campaigns.'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {(me?.messages ?? []).map((msg) => {
                        const codeRec = msg.codeId ? (me?.codes ?? []).find((c) => c.id === msg.codeId) : null;
                        const cosmetic = msg.cosmeticId ? COSMETIC_MAP[msg.cosmeticId] : null;
                        const isRedeemed = codeRec?.status === 'redeemed';
                        const isExpired = codeRec?.status === 'expired';
                        return (
                          <div
                            key={msg.id}
                            onClick={() => {
                              if (!msg.readAt) {
                                void partnerApi.markMessageRead(msg.id, save.id).then(() => refreshAll());
                              }
                            }}
                            className="p-4 rounded-2xl bg-[#100b1b] border space-y-2.5 flex flex-col justify-between"
                            style={{ borderColor: `${msg.accent}66` }}
                          >
                            <div className="space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <span
                                  className="px-2 py-0.5 rounded text-[9.5px] font-black tracking-wide text-black"
                                  style={{ backgroundColor: msg.accent }}
                                >
                                  {msg.messageType}
                                </span>
                                <span className="text-[10px] font-mono text-slate-400">
                                  {msg.sentAt.slice(11, 19)}
                                </span>
                              </div>

                              <div className="flex items-center gap-3">
                                <div
                                  className="w-12 h-12 rounded-xl border border-white/25 shrink-0 flex items-center justify-center"
                                  style={{
                                    background: cosmetic
                                      ? `linear-gradient(135deg, ${cosmetic.primaryColor}, ${cosmetic.accentColor})`
                                      : `linear-gradient(135deg, ${msg.accent}, #3b0764)`,
                                  }}
                                >
                                  <Gift className="w-5 h-5 text-white drop-shadow" />
                                </div>
                                <div className="min-w-0">
                                  <div className="font-black text-sm text-white truncate">{msg.subject[lang]}</div>
                                  <div className="text-[11px] text-slate-300 line-clamp-2">{msg.body[lang]}</div>
                                </div>
                              </div>

                              {msg.gemsAmount ? (
                                <div className="text-[11px] font-bold text-cyan-300 flex items-center gap-1">
                                  <Gem className="w-3.5 h-3.5" />+{msg.gemsAmount.toLocaleString()} YOS GEMS
                                </div>
                              ) : null}
                            </div>

                            {msg.code && (
                              <div className="pt-2 border-t border-white/10 space-y-2">
                                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-black/70 border border-white/15">
                                  <span className="font-mono font-black text-xs text-amber-300 tracking-wider truncate">
                                    {msg.code}
                                  </span>
                                  <span
                                    className={`text-[9.5px] font-black px-1.5 py-0.5 rounded uppercase ${
                                      isRedeemed
                                        ? 'bg-emerald-500/20 text-emerald-300'
                                        : isExpired
                                          ? 'bg-rose-500/20 text-rose-300'
                                          : 'bg-amber-500/20 text-amber-200'
                                    }`}
                                  >
                                    {codeRec?.status ?? 'active'}
                                  </span>
                                </div>

                                <div className="flex items-center justify-between text-[10px] text-slate-400">
                                  <span>{isAr ? 'الانتهاء:' : 'Expires:'} {msg.expiresAt?.slice(0, 16).replace('T', ' ') ?? '-'}</span>
                                </div>

                                <div className="grid grid-cols-2 gap-2">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      void handleCopy(msg.code!);
                                    }}
                                    className="py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold text-[11px] flex items-center justify-center gap-1"
                                  >
                                    {copiedCode === msg.code ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                                    COPY CODE
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy || isRedeemed || isExpired}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      void handleRedeem(msg.code!);
                                    }}
                                    className="py-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-500 text-[#0c0a09] font-black text-[11px] disabled:opacity-40"
                                  >
                                    {isRedeemed
                                      ? (isAr ? 'تم الاسترداد' : 'REDEEMED')
                                      : msg.code.startsWith('YMYTH-')
                                        ? 'REDEEM NOW'
                                        : 'REDEEM CODE'}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-6 rounded-2xl bg-black/40 border border-white/10 text-center text-xs text-slate-300">
                  {isAr ? 'صندوق YOS PARTNER MAIL متاح فقط للشركاء المعتمدين.' : 'Partner Mail is reserved for approved partners.'}
                </div>
              )}
            </div>
          )}

          {/* ==================== TAB 4: CREATOR & DEV MISSIONS ==================== */}
          {tab === 'missions' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'creator', 'developer'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setMissionFilter(f)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                      missionFilter === f
                        ? 'bg-purple-600 text-white border-purple-300'
                        : 'bg-white/5 text-slate-300 border-white/10'
                    }`}
                  >
                    {f === 'all'
                      ? isAr ? 'الكل (18)' : 'All (18)'
                      : f === 'creator'
                        ? isAr ? 'مهام صناع المحتوى (8)' : 'Creator Missions (8)'
                        : isAr ? 'مهام المطورين (10)' : 'Developer Missions (10)'}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredMissions.map((m) => {
                  const sub = (me?.submissions ?? []).find((s) => s.missionId === m.id);
                  const openForm = activeMissionId === m.id;
                  return (
                    <div key={m.id} className="p-4 rounded-2xl bg-[#100b1a] border border-white/10 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            {m.partnerType === 'developer' ? (
                              <Code2 className="w-4 h-4 text-purple-300" />
                            ) : (
                              <Video className="w-4 h-4 text-amber-300" />
                            )}
                            <span className="font-black text-sm text-white">{m.title[lang]}</span>
                          </div>
                          <p className="text-[11px] text-slate-300 mt-1">{m.description[lang]}</p>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-amber-200 font-num font-black text-[10.5px] shrink-0">
                          +{m.rewardGems.toLocaleString()} 💎
                        </span>
                      </div>

                      {sub && (
                        <div className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10">
                          <span className="flex items-center gap-1 text-slate-200">
                            <CheckCircle2 className="w-3.5 h-3.5 text-amber-300" />
                            {isAr ? 'آخر حالة:' : 'Status:'} <strong className="uppercase">{sub.status}</strong>
                          </span>
                          <a
                            href={sub.proofUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-purple-300 hover:underline flex items-center gap-0.5"
                          >
                            {isAr ? 'الرابط' : 'Proof'} <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      )}

                      {partner && !openForm && (
                        <button
                          onClick={() => setActiveMissionId(m.id)}
                          className="w-full py-1.5 rounded-xl bg-white/10 hover:bg-amber-400 hover:text-black text-white font-bold text-xs transition"
                        >
                          {isAr ? 'إرسال إثبات المهمة' : 'Submit Mission Proof'}
                        </button>
                      )}

                      {openForm && (
                        <div className="space-y-2 pt-2 border-t border-white/10">
                          <input
                            type="url"
                            value={missionProofUrl}
                            onChange={(e) => setMissionProofUrl(e.target.value)}
                            placeholder="https://..."
                            className="w-full px-3 py-1.5 rounded-lg bg-black/60 border border-white/15 text-white text-xs"
                          />
                          <input
                            value={missionNotes}
                            onChange={(e) => setMissionNotes(e.target.value)}
                            placeholder={isAr ? 'ملاحظات للمراجع...' : 'Notes for reviewer...'}
                            className="w-full px-3 py-1.5 rounded-lg bg-black/60 border border-white/15 text-white text-xs"
                          />
                          <div className="flex gap-2">
                            <button
                              disabled={busy}
                              onClick={() => handleSubmitMission(m.id)}
                              className="flex-1 py-1.5 rounded-lg bg-amber-400 text-black font-black text-xs"
                            >
                              {isAr ? 'إرسال' : 'Submit'}
                            </button>
                            <button
                              onClick={() => setActiveMissionId(null)}
                              className="px-3 py-1.5 rounded-lg bg-white/10 text-slate-200 text-xs"
                            >
                              {isAr ? 'إلغاء' : 'Cancel'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==================== TAB 5: REWARDS HISTORY ==================== */}
          {tab === 'history' && (
            <div className="space-y-3">
              <div className="font-black text-sm text-amber-200 flex items-center gap-2">
                <History className="w-4 h-4 text-amber-400" />
                {isAr ? 'سجل مكافآت ومعاملات الشراكة' : 'Partner Rewards & Transaction History'}
              </div>
              {(me?.rewardHistory ?? []).length === 0 ? (
                <div className="p-6 rounded-2xl bg-black/40 border border-white/10 text-center text-xs text-slate-400">
                  {isAr ? 'لا توجد معاملات مكافآت مسجلة بعد.' : 'No partner reward transactions yet.'}
                </div>
              ) : (
                <div className="rounded-2xl overflow-hidden border border-white/10">
                  <table className="w-full text-xs">
                    <thead className="bg-white/10 text-amber-200">
                      <tr>
                        <th className="py-2.5 px-3 text-start">{isAr ? 'المرجع' : 'Ref'}</th>
                        <th className="py-2.5 px-3 text-start">{isAr ? 'الوصف' : 'Description'}</th>
                        <th className="py-2.5 px-3 text-end">{isAr ? 'الجواهر' : 'GEMS'}</th>
                        <th className="py-2.5 px-3 text-end">{isAr ? 'الرصيد بعد' : 'Balance'}</th>
                        <th className="py-2.5 px-3 text-end">{isAr ? 'التاريخ' : 'Date'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 bg-black/35">
                      {(me?.rewardHistory ?? []).map((tx) => (
                        <tr key={tx.id}>
                          <td className="py-2 px-3 font-mono text-[10.5px] text-purple-300">{tx.walletTxRef}</td>
                          <td className="py-2 px-3 text-slate-200">{tx.note[lang]}</td>
                          <td className="py-2 px-3 text-end font-num font-black text-emerald-300">+{tx.amount.toLocaleString()}</td>
                          <td className="py-2 px-3 text-end font-num text-amber-200">{tx.balanceAfter.toLocaleString()}</td>
                          <td className="py-2 px-3 text-end font-mono text-[10px] text-slate-400">{tx.createdAt.slice(0, 16).replace('T', ' ')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
