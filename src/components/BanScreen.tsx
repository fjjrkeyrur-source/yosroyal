import React, { useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  FileWarning,
  Globe,
  KeyRound,
  LifeBuoy,
  RefreshCw,
  Scale,
  Send,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import warningEmblemUrl from '../assets/images/ban_warning_emblem_1798028304886.jpg';
import { antiCheatApi, AdminApiError, type PlayerBanStatusPayload } from '../admin/adminApi';
import type { CheatViolationType } from '../../server/adminTypes';

const VIOLATION_LABELS: Record<CheatViolationType, { ar: string; en: string }> = {
  aimbot: { ar: 'تصويب آلي (Aimbot)', en: 'Aimbot' },
  wallhack: { ar: 'رؤية/اختراق الجدران (Wallhack)', en: 'Wallhack' },
  player_esp: { ar: 'كشف مواقع اللاعبين (Player ESP)', en: 'Player ESP' },
  speed_hack: { ar: 'تسريع الحركة (Speed Hack)', en: 'Speed Hack' },
  fly_hack: { ar: 'الطيران غير المشروع (Fly Hack)', en: 'Fly Hack' },
  no_clip: { ar: 'اختراق الأجسام (No Clip)', en: 'No Clip' },
  teleport_hack: { ar: 'الانتقال اللحظي (Teleport Hack)', en: 'Teleport Hack' },
  damage_hack: { ar: 'تعديل الضرر (Damage Hack)', en: 'Damage Hack' },
  infinite_ammo: { ar: 'ذخيرة لا نهائية (Infinite Ammo)', en: 'Infinite Ammo' },
  rapid_fire: { ar: 'إطلاق نار خارق (Rapid Fire)', en: 'Rapid Fire' },
  auto_build_exploit: { ar: 'استغلال البناء التلقائي (Auto Build)', en: 'Auto Build Exploit' },
  xp_exploit: { ar: 'تلاعب بنقاط XP (XP Exploit)', en: 'XP Exploit' },
  currency_exploit: { ar: 'تلاعب بالعملات (Currency Exploit)', en: 'Currency Exploit' },
  memory_modification: { ar: 'تعديل الذاكرة (Memory Modification)', en: 'Memory Modification' },
  modified_game_files: { ar: 'ملفات لعبة معدلة (Modified Game Files)', en: 'Modified Game Files' },
  unauthorized_scripts: { ar: 'سكربتات غير مصرح بها (Unauthorized Scripts)', en: 'Unauthorized Scripts' },
};

function formatDateTime(iso: string | null, lang: 'ar' | 'en'): string {
  if (!iso) return lang === 'ar' ? 'دائم (لا ينتهي)' : 'Permanent (No Expiry)';
  try {
    return new Date(iso).toLocaleString(lang === 'ar' ? 'ar-SA' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso.slice(0, 19).replace('T', ' ');
  }
}

export const BanScreen: React.FC<{
  status: PlayerBanStatusPayload;
  lang: 'ar' | 'en';
  onToggleLang: () => void;
  onRefreshStatus: () => Promise<void>;
  onOpenAdminPortal: () => void;
}> = ({ status, lang, onToggleLang, onRefreshStatus, onOpenAdminPortal }) => {
  const ban = status.ban;
  const appeal = status.appeal;

  const [imgError, setImgError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Panels: none | appeal | support
  const [activePanel, setActivePanel] = useState<'none' | 'appeal' | 'support'>('none');

  // Appeal state
  const [appealReason, setAppealReason] = useState('');
  const [appealNotes, setAppealNotes] = useState('');
  const [appealBusy, setAppealBusy] = useState(false);
  const [appealMsg, setAppealMsg] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  // Support state
  const [supportMsgText, setSupportMsgText] = useState('');
  const [supportBusy, setSupportBusy] = useState(false);
  const [supportResult, setSupportResult] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  // Recovery code state
  const [recoveryCode, setRecoveryCode] = useState('');
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [recoveryResult, setRecoveryResult] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  if (!ban) return null;

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshStatus();
    } finally {
      setRefreshing(false);
    }
  };

  const handleSubmitAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (appealReason.trim().length < 8) {
      setAppealMsg({
        text: lang === 'ar' ? 'يرجى كتابة سبب الاستئناف (8 أحرف على الأقل).' : 'Please enter at least 8 characters explaining your appeal.',
        tone: 'err',
      });
      return;
    }
    setAppealBusy(true);
    setAppealMsg(null);
    try {
      await antiCheatApi.submitAppeal({
        playerId: ban.playerId,
        caseNumber: ban.caseNumber,
        reason: appealReason.trim(),
        evidenceNotes: appealNotes.trim(),
      });
      setAppealReason('');
      setAppealNotes('');
      setAppealMsg({
        text:
          lang === 'ar'
            ? `تم إرسال طلب الاستئناف لقضية ${ban.caseNumber} بنجاح وهو قيد المراجعة الإدارية.`
            : `Appeal submitted for ${ban.caseNumber} and queued for admin review.`,
        tone: 'ok',
      });
      await onRefreshStatus();
    } catch (err) {
      const msg =
        err instanceof AdminApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر إرسال الاستئناف حالياً.'
            : 'Unable to submit appeal.';
      setAppealMsg({ text: msg, tone: 'err' });
    } finally {
      setAppealBusy(false);
    }
  };

  const handleSubmitSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (supportMsgText.trim().length < 6) {
      setSupportResult({
        text: lang === 'ar' ? 'اكتب رسالتك لفريق الدعم أولاً.' : 'Please write a message for support.',
        tone: 'err',
      });
      return;
    }
    setSupportBusy(true);
    setSupportResult(null);
    try {
      const res = await antiCheatApi.submitBanSupport({
        playerId: ban.playerId,
        playerName: ban.playerName,
        caseNumber: ban.caseNumber,
        message: supportMsgText.trim(),
      });
      setSupportMsgText('');
      setSupportResult({
        text:
          lang === 'ar'
            ? `تم فتح تذكرة الدعم (${res.ticketId}) وربطها بالقضية ${ban.caseNumber}.`
            : `Support ticket (${res.ticketId}) created and linked to ${ban.caseNumber}.`,
        tone: 'ok',
      });
    } catch (err) {
      setSupportResult({
        text: err instanceof Error ? err.message : lang === 'ar' ? 'فشل إرسال التذكرة.' : 'Support request failed.',
        tone: 'err',
      });
    } finally {
      setSupportBusy(false);
    }
  };

  const handleRedeemRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryCode.trim()) return;
    setRecoveryBusy(true);
    setRecoveryResult(null);
    try {
      const res = await antiCheatApi.redeemRecoveryCode(ban.playerId, recoveryCode.trim());
      setRecoveryResult({
        text: lang === 'ar' ? res.messageAr : res.messageEn,
        tone: 'ok',
      });
      setRecoveryCode('');
      await onRefreshStatus();
    } catch (err) {
      if (err instanceof AdminApiError) {
        let friendly = err.message;
        if (err.message.includes('TEST_CODE_DISABLED_IN_PRODUCTION')) {
          friendly =
            lang === 'ar'
              ? 'كود الاختبار 000 مفعّل في بيئة الاختبار المحلية فقط ومعطل في النسخة المنشورة.'
              : 'Test code 000 is enabled in local testing only and disabled in published builds.';
        } else if (err.message.includes('TOO_MANY_RECOVERY_ATTEMPTS')) {
          const sec = err.retryAfterSec || 300;
          friendly =
            lang === 'ar'
              ? `محاولات تخمين متكررة. تم قفل التحقق مؤقتاً لمدة ${sec} ثانية.`
              : `Too many failed attempts. Verification temporarily locked for ${sec}s.`;
        } else if (
          err.message.includes('INVALID_OR_EXPIRED_RECOVERY_CODE') ||
          err.message.includes('INVALID_OR_UNBOUND_RECOVERY_CODE')
        ) {
          const left = err.remainingAttempts;
          friendly =
            lang === 'ar'
              ? `كود الاسترداد غير صالح أو غير مرتبط بهذا الحساب.${typeof left === 'number' ? ` المتبقي: ${left} محاولات` : ''}`
              : `Invalid or unbound recovery code.${typeof left === 'number' ? ` Remaining attempts: ${left}` : ''}`;
        } else if (err.message.includes('RECOVERY_CODE_EXPIRED')) {
          friendly = lang === 'ar' ? 'انتهت صلاحية كود الاسترداد.' : 'Recovery code has expired.';
        } else if (err.message.includes('RECOVERY_CODE_EXHAUSTED')) {
          friendly = lang === 'ar' ? 'تم استهلاك الحد الأقصى لاستخدامات هذا الكود.' : 'Recovery code usage limit reached.';
        }
        setRecoveryResult({ text: friendly, tone: 'err' });
      } else {
        setRecoveryResult({
          text: lang === 'ar' ? 'فشل التحقق من كود الاسترداد.' : 'Recovery verification failed.',
          tone: 'err',
        });
      }
    } finally {
      setRecoveryBusy(false);
    }
  };

  const recentNotifs = status.notifications.slice(0, 3);
  const canSubmitNewAppeal = !appeal || appeal.status === 'rejected';

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-[120] bg-[#050508] text-slate-100 overflow-y-auto yos-scroll"
    >
      {/* Atmospheric Black & Red Enforcement Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top,rgba(185,28,28,0.28),transparent_58%),linear-gradient(180deg,#090507_0%,#050508_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-1 bg-gradient-to-r from-red-900 via-red-500 to-red-900"
      />

      <div className="relative z-10 min-h-screen max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 flex flex-col justify-between gap-6">
        {/* Top Utility Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-red-500/20 pb-4">
          <div className="flex items-center gap-2.5 text-xs font-semibold text-red-400">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{lang === 'ar' ? 'نظام حماية YOSBROS ROYALE' : 'YOSBROS ROYALE Security Enforcement'}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{lang === 'ar' ? 'تحديث الحالة' : 'Refresh Status'}</span>
            </button>

            <button
              onClick={onToggleLang}
              className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition"
            >
              <Globe className="w-3.5 h-3.5 text-red-400" />
              <span>{lang === 'ar' ? 'EN' : 'AR'}</span>
            </button>
          </div>
        </div>

        {/* Main Black & Red Suspension Panel */}
        <div className="rounded-2xl bg-[#0b090d]/95 border border-red-600/45 shadow-[0_24px_80px_rgba(127,29,29,0.28)] overflow-hidden">
          {/* Header Banner */}
          <div className="p-6 sm:p-8 bg-gradient-to-b from-red-950/55 via-red-950/20 to-transparent border-b border-red-600/25 flex flex-col sm:flex-row items-center gap-6">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-black border border-red-500/50 overflow-hidden shrink-0 flex items-center justify-center shadow-[0_0_32px_rgba(220,38,38,0.3)]">
              {!imgError ? (
                <img
                  src={warningEmblemUrl}
                  alt="Account Suspended Warning"
                  className="w-full h-full object-cover"
                  onError={() => setImgError(true)}
                />
              ) : (
                <AlertTriangle className="w-14 h-14 text-red-500" />
              )}
            </div>

            <div className="flex-1 text-center sm:text-start space-y-2">
              <div className="text-xs font-bold tracking-wider text-red-400 uppercase">
                {ban.banType === 'permanent'
                  ? lang === 'ar'
                    ? 'حظر دائم عن اللعب'
                    : 'Permanent Account Suspension'
                  : lang === 'ar'
                    ? 'إيقاف مؤقت للحساب'
                    : 'Temporary Account Suspension'}
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                YOSBROS ROYALE — ACCOUNT SUSPENDED
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
                {lang === 'ar'
                  ? 'تم تعليق وصول هذا الحساب إلى المباريات واللعب التنافسي بواسطة نظام مكافحة الغش أو مراجعة الإدارة.'
                  : 'Access to matches and competitive play for this account has been suspended by anti-cheat enforcement or administrative review.'}
              </p>
            </div>
          </div>

          {/* Structured Telemetry Grid */}
          <div className="p-6 sm:p-8 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-black/60 border border-red-500/20">
                <div className="text-[11px] font-semibold text-slate-400">
                  {lang === 'ar' ? 'اسم اللاعب' : 'Player Name'}
                </div>
                <div className="mt-1 text-base font-bold text-white truncate">{ban.playerName}</div>
              </div>

              <div className="p-4 rounded-xl bg-black/60 border border-red-500/20">
                <div className="text-[11px] font-semibold text-slate-400">Player ID</div>
                <div className="mt-1 text-base font-mono font-bold text-red-200 tabular-nums truncate">
                  {ban.playerId}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-black/60 border border-red-500/20">
                <div className="text-[11px] font-semibold text-slate-400">
                  {lang === 'ar' ? 'رقم القضية' : 'Case Number'}
                </div>
                <div className="mt-1 text-base font-mono font-bold text-red-400 tabular-nums">
                  {ban.caseNumber}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-black/60 border border-red-500/20">
                <div className="text-[11px] font-semibold text-slate-400">
                  {lang === 'ar' ? 'مدة الحظر' : 'Ban Duration'}
                </div>
                <div className="mt-1 text-sm font-bold text-white flex items-center gap-2 tabular-nums">
                  <CalendarClock className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{ban.durationLabel}</span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-black/60 border border-red-500/20">
                <div className="text-[11px] font-semibold text-slate-400">
                  {lang === 'ar' ? 'تاريخ بداية الحظر' : 'Ban Start Date'}
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-200 tabular-nums">
                  {formatDateTime(ban.startedAt, lang)}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-black/60 border border-red-500/20">
                <div className="text-[11px] font-semibold text-slate-400">
                  {lang === 'ar' ? 'تاريخ انتهاء الحظر' : 'Ban Expiry Date'}
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-200 tabular-nums">
                  {formatDateTime(ban.expiresAt, lang)}
                </div>
              </div>
            </div>

            {/* Reason & Detected Violation Details */}
            <div className="p-5 rounded-xl bg-red-950/20 border border-red-600/30 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-red-300">
                  <FileWarning className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'سبب الحظر والتفاصيل المسجلة' : 'Suspension Reason & Recorded Violations'}</span>
                </div>
                <div className="text-xs text-slate-400 tabular-nums">
                  {lang === 'ar' ? `عدد الأدلة المسجلة: ${ban.evidence.length}` : `Logged evidence items: ${ban.evidence.length}`}
                </div>
              </div>

              <p className="text-sm font-semibold text-white leading-relaxed">{ban.reason}</p>

              <div className="pt-2 border-t border-red-500/20 text-xs text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-semibold text-red-300">
                  {lang === 'ar' ? 'نوع المخالفة:' : 'Violations:'}
                </span>
                {ban.violationTypes.map((vt, idx) => (
                  <React.Fragment key={vt}>
                    {idx > 0 && <span aria-hidden="true" className="text-red-500/60">·</span>}
                    <span className="text-slate-100">{VIOLATION_LABELS[vt]?.[lang] || vt}</span>
                  </React.Fragment>
                ))}
              </div>
            </div>

            {/* Appeal Status Banner & Notifications */}
            {appeal && (
              <div
                className={`p-4 rounded-xl border text-xs space-y-1.5 ${
                  appeal.status === 'accepted'
                    ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                    : appeal.status === 'rejected'
                      ? 'bg-rose-950/30 border-rose-500/40 text-rose-200'
                      : 'bg-amber-950/30 border-amber-500/40 text-amber-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                  <span className="flex items-center gap-1.5">
                    <Scale className="w-4 h-4" />
                    {lang === 'ar' ? 'حالة طلب الاستئناف (Appeal)' : 'Ban Appeal Status'}
                  </span>
                  <span className="uppercase font-mono">{appeal.status}</span>
                </div>
                <div className="text-slate-200">{appeal.reason}</div>
                {appeal.reviewDecisionNote && (
                  <div className="pt-1 border-t border-white/10 text-slate-300">
                    <span className="font-bold">
                      {lang === 'ar' ? 'قرار المراجع: ' : 'Admin Review Note: '}
                    </span>
                    {appeal.reviewDecisionNote}
                  </div>
                )}
              </div>
            )}

            {recentNotifs.length > 0 && (
              <div className="p-4 rounded-xl bg-black/50 border border-white/10 space-y-2">
                <div className="text-xs font-bold text-slate-300">
                  {lang === 'ar' ? 'إشعارات المراجعة والأمان' : 'Security & Review Notifications'}
                </div>
                <div className="space-y-1.5">
                  {recentNotifs.map((n) => (
                    <div key={n.id} className="text-xs text-slate-300 flex items-start justify-between gap-3">
                      <span>{lang === 'ar' ? n.messageAr : n.messageEn}</span>
                      <span className="text-[11px] text-slate-500 font-mono shrink-0 tabular-nums">
                        {n.createdAt.slice(0, 10)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Primary Actions: CONTACT SUPPORT & APPEAL BAN */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => setActivePanel(activePanel === 'support' ? 'none' : 'support')}
                className={`px-5 py-3 rounded-xl font-black text-xs sm:text-sm flex items-center gap-2 border transition ${
                  activePanel === 'support'
                    ? 'bg-red-600 text-white border-red-400'
                    : 'bg-white/6 hover:bg-white/12 text-white border-white/15'
                }`}
              >
                <LifeBuoy className="w-4 h-4 text-red-400" />
                <span>CONTACT SUPPORT</span>
              </button>

              <button
                onClick={() => setActivePanel(activePanel === 'appeal' ? 'none' : 'appeal')}
                className={`px-5 py-3 rounded-xl font-black text-xs sm:text-sm flex items-center gap-2 border transition ${
                  activePanel === 'appeal'
                    ? 'bg-red-600 text-white border-red-400'
                    : 'bg-gradient-to-r from-red-700 to-red-600 hover:from-red-600 hover:to-red-500 text-white border-red-400/50 shadow-lg'
                }`}
              >
                <Scale className="w-4 h-4" />
                <span>APPEAL BAN</span>
              </button>
            </div>

            {/* Expandable Appeal Ban Drawer */}
            {activePanel === 'appeal' && (
              <form
                onSubmit={handleSubmitAppeal}
                className="p-5 rounded-xl bg-black/75 border border-red-500/35 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">
                    {lang === 'ar'
                      ? `تقديم طلب مراجعة ورفع الحظر (${ban.caseNumber})`
                      : `Submit Ban Appeal (${ban.caseNumber})`}
                  </h3>
                  {!canSubmitNewAppeal && (
                    <span className="text-xs text-amber-300 font-semibold">
                      {lang === 'ar' ? 'يوجد طلب قيد المراجعة حالياً' : 'Appeal already pending review'}
                    </span>
                  )}
                </div>

                {appealMsg && (
                  <div
                    className={`p-3 rounded-lg text-xs font-semibold border ${
                      appealMsg.tone === 'ok'
                        ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                        : 'bg-rose-950/50 border-rose-500/40 text-rose-200'
                    }`}
                  >
                    {appealMsg.text}
                  </div>
                )}

                <textarea
                  value={appealReason}
                  onChange={(e) => setAppealReason(e.target.value)}
                  disabled={!canSubmitNewAppeal || appealBusy}
                  rows={3}
                  placeholder={
                    lang === 'ar'
                      ? 'اشرح لماذا تعتقد أن هذا الحظر تم بالخطأ أو أضف تفاصيل المباراة...'
                      : 'Explain why you believe this suspension was a false positive or describe what happened...'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0b0a10] border border-white/15 text-xs text-white focus:border-red-500 outline-none disabled:opacity-50"
                />

                <input
                  type="text"
                  value={appealNotes}
                  onChange={(e) => setAppealNotes(e.target.value)}
                  disabled={!canSubmitNewAppeal || appealBusy}
                  placeholder={
                    lang === 'ar'
                      ? 'ملاحظات أو أدلة إضافية (اختياري): مثل سرعة الاتصال أو اسم الوضع...'
                      : 'Optional notes / context (connection spike, mode name, match time)...'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0b0a10] border border-white/15 text-xs text-white focus:border-red-500 outline-none disabled:opacity-50"
                />

                <button
                  type="submit"
                  disabled={!canSubmitNewAppeal || appealBusy}
                  className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black flex items-center gap-2 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {appealBusy
                      ? lang === 'ar'
                        ? 'جارٍ الإرسال...'
                        : 'Submitting...'
                      : lang === 'ar'
                        ? 'إرسال طلب الاستئناف'
                        : 'Submit Appeal'}
                  </span>
                </button>
              </form>
            )}

            {/* Expandable Contact Support Drawer */}
            {activePanel === 'support' && (
              <form
                onSubmit={handleSubmitSupport}
                className="p-5 rounded-xl bg-black/75 border border-white/15 space-y-3"
              >
                <h3 className="text-sm font-bold text-white">
                  {lang === 'ar'
                    ? `تواصل مع الدعم الفني (${ban.caseNumber})`
                    : `Contact Player Support (${ban.caseNumber})`}
                </h3>

                {supportResult && (
                  <div
                    className={`p-3 rounded-lg text-xs font-semibold border ${
                      supportResult.tone === 'ok'
                        ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                        : 'bg-rose-950/50 border-rose-500/40 text-rose-200'
                    }`}
                  >
                    {supportResult.text}
                  </div>
                )}

                <textarea
                  value={supportMsgText}
                  onChange={(e) => setSupportMsgText(e.target.value)}
                  disabled={supportBusy}
                  rows={3}
                  placeholder={
                    lang === 'ar'
                      ? 'اكتب استفسارك لفريق الدعم وسيتم ربط التذكرة برقم القضية وحسابك تلقائياً...'
                      : 'Write your message for Player Support. It will automatically link to your Case # and Player ID...'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0b0a10] border border-white/15 text-xs text-white focus:border-red-500 outline-none"
                />

                <button
                  type="submit"
                  disabled={supportBusy}
                  className="px-4 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-black flex items-center gap-2 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {supportBusy
                      ? lang === 'ar'
                        ? 'جارٍ الإرسال...'
                        : 'Sending...'
                      : lang === 'ar'
                        ? 'إرسال التذكرة'
                        : 'Send Support Ticket'}
                  </span>
                </button>
              </form>
            )}

            {/* BAN RECOVERY CODE Panel */}
            <div className="p-5 rounded-xl bg-black/70 border border-red-500/30 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-black text-red-300 tracking-wide">
                  <KeyRound className="w-4 h-4 text-red-400" />
                  <span>BAN RECOVERY CODE</span>
                </div>
                <span className="text-[11px] text-slate-400">
                  {status.isLocalTestEnv
                    ? lang === 'ar'
                      ? 'بيئة اختبار محلية: الكود التجريبي 000 متاح للمراجعة فقط هنا'
                      : 'Local Test Sandbox: test code 000 allowed here only'
                    : lang === 'ar'
                      ? 'بيئة منشورة: يُقبل فقط كود استرداد معتمد صادر من الإدارة لهذا الحساب'
                      : 'Production: server-issued account-bound admin recovery codes only'}
                </span>
              </div>

              <form onSubmit={handleRedeemRecovery} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value)}
                  placeholder={
                    status.isLocalTestEnv
                      ? lang === 'ar'
                        ? 'أدخل كود الاسترداد أو كود الاختبار المحلي (000)...'
                        : 'Enter recovery code or local test code (000)...'
                      : lang === 'ar'
                        ? 'أدخل كود الاسترداد الصادر من الإدارة...'
                        : 'Enter admin-issued Ban Recovery Code...'
                  }
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[#09080d] border border-red-500/30 text-sm font-mono text-white placeholder:text-slate-500 focus:border-red-400 outline-none"
                />
                <button
                  type="submit"
                  disabled={recoveryBusy || !recoveryCode.trim()}
                  className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black flex items-center justify-center gap-2 disabled:opacity-50 shrink-0"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {recoveryBusy
                      ? lang === 'ar'
                        ? 'جارٍ التحقق...'
                        : 'Verifying...'
                      : lang === 'ar'
                        ? 'تحقق واسترداد'
                        : 'Verify Code'}
                  </span>
                </button>
              </form>

              {recoveryResult && (
                <div
                  className={`p-3 rounded-lg text-xs font-semibold flex items-center gap-2 border ${
                    recoveryResult.tone === 'ok'
                      ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                      : 'bg-rose-950/50 border-rose-500/40 text-rose-200'
                  }`}
                >
                  {recoveryResult.tone === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                  )}
                  <span>{recoveryResult.text}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Quiet Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-500 px-1">
          <span>
            {lang === 'ar'
              ? 'لا يسمح النظام بالدخول إلى المباريات أثناء وجود حظر نشط على الحساب.'
              : 'Matchmaking remains locked while an active suspension applies to this account.'}
          </span>
          <button
            onClick={onOpenAdminPortal}
            className="text-slate-400 hover:text-white underline underline-offset-4 transition"
          >
            {lang === 'ar' ? 'بوابة مراجعة المشرفين' : 'Staff Admin Portal'}
          </button>
        </div>
      </div>
    </div>
  );
};
