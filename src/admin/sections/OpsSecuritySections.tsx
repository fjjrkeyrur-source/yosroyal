import React, { useEffect, useState } from 'react';
import {
  Activity,
  BellRing,
  Calendar,
  CheckCircle,
  FileLock2,
  KeyRound,
  LifeBuoy,
  Lock,
  Power,
  Send,
  Server,
  ShieldAlert,
  ShieldCheck,
  Swords,
  UserCog,
  Users,
} from 'lucide-react';
import type {
  AdminAnnouncement,
  AdminAuditEntry,
  AdminEventConfig,
  AdminMatchRecord,
  AntiCheatFlag,
  GlobalSettingsConfig,
  LoginAttemptRecord,
  ServerNode,
  SquadModerationCase,
  StaffRole,
  SupportTicket,
} from '../../../server/adminTypes';
import { adminApi, hasClientPerm, type SanitizedStaff } from '../adminApi';
import { AdminCard, StatusBadge, type AdminLang, type ConfirmRequest } from '../adminUi';

interface SectionCommonProps {
  lang: AdminLang;
  staff: SanitizedStaff;
  notify: (msg: string, tone?: 'ok' | 'err') => void;
  askConfirm: (req: ConfirmRequest) => void;
  onStaffUpdated?: (next: SanitizedStaff) => void;
}

/* ============================================================================
 * 12. MATCH CONTROL SECTION
 * ============================================================================ */
export const MatchesSection: React.FC<SectionCommonProps> = ({ lang, staff, notify, askConfirm }) => {
  const [matches, setMatches] = useState<AdminMatchRecord[]>([]);
  const [winnerDraft, setWinnerDraft] = useState<Record<string, string>>({});
  const canWrite = hasClientPerm(staff, 'matches.write');

  useEffect(() => {
    adminApi
      .getMatches()
      .then((r) => setMatches(r.matches))
      .catch((err) => notify(err instanceof Error ? err.message : 'Failed loading matches', 'err'));
  }, []);

  return (
    <AdminCard
      title={lang === 'ar' ? 'إدارة ومراقبة المباريات الحية' : 'Live Match Control & Override'}
      subtitle={lang === 'ar' ? 'النتائج التنافسية محمية وتطلب سبباً موثقاً وتأكيداً إضافياً' : 'Competitive result overrides strictly require reason + extra confirmation'}
    >
      <div className="space-y-3 text-xs">
        {matches.map((m) => (
          <div key={m.id} className="p-4 rounded-xl bg-[#07090f] border border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Swords className="w-4 h-4 text-purple-300" />
                <span className="font-mono font-bold text-white">{m.id}</span>
                <StatusBadge
                  tone={m.status === 'active' ? 'emerald' : m.status === 'completed' ? 'blue' : 'rose'}
                  label={m.status.toUpperCase()}
                />
                <span className="text-slate-400">
                  {m.modeId} · Node {m.serverNodeId} · {m.playerCount} Players / {m.teamCount} Teams
                </span>
              </div>
              {m.winnerName && (
                <span className="font-bold text-amber-300">
                  {lang === 'ar' ? 'الفائز:' : 'Winner:'} {m.winnerName}
                </span>
              )}
            </div>

            <div className="p-2.5 rounded-lg bg-[#0d111a] border border-white/8 space-y-1 max-h-24 overflow-y-auto yos-scroll">
              {m.eventsLog.map((ev, i) => (
                <div key={i} className="text-[11px] text-slate-300">
                  <span className="font-mono text-slate-500">{ev.at.slice(11, 19)}</span> — {ev.text}
                </div>
              ))}
            </div>

            {canWrite && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {m.status === 'active' && (
                  <button
                    onClick={() =>
                      askConfirm({
                        title: lang === 'ar' ? 'إنهاء/إلغاء المباراة المتعطلة' : 'Force-End / Cancel Match',
                        description: `${m.id} (${m.modeId})`,
                        requireReason: true,
                        danger: true,
                        onConfirm: async (reason) => {
                          const r = await adminApi.matchAction(m.id, 'force_end', reason);
                          setMatches((prev) => prev.map((x) => (x.id === m.id ? r.match : x)));
                          notify(lang === 'ar' ? 'تم إنهاء المباراة' : 'Match cancelled');
                        },
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-white font-bold"
                  >
                    {lang === 'ar' ? 'إنهاء / إلغاء إجباري' : 'Force End Match'}
                  </button>
                )}

                <input
                  value={winnerDraft[m.id] ?? ''}
                  onChange={(e) => setWinnerDraft({ ...winnerDraft, [m.id]: e.target.value })}
                  placeholder={lang === 'ar' ? 'اسم الفائز لتعديل النتيجة...' : 'Verified winner name...'}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 text-white"
                />
                <button
                  onClick={() => {
                    const winner = (winnerDraft[m.id] ?? '').trim();
                    if (!winner) {
                      notify(lang === 'ar' ? 'أدخل اسم الفائز المعتمد' : 'Enter winner name', 'err');
                      return;
                    }
                    askConfirm({
                      title: lang === 'ar' ? 'تعديل نتيجة مباراة تنافسية (حساس)' : 'Competitive Result Override',
                      description: `${m.id} -> Winner: ${winner}`,
                      requireReason: true,
                      danger: true,
                      onConfirm: async (reason) => {
                        const r = await adminApi.matchAction(m.id, 'override_result', reason, winner);
                        setMatches((prev) => prev.map((x) => (x.id === m.id ? r.match : x)));
                        notify(lang === 'ar' ? 'تم توثيق النتيجة' : 'Result overridden & audited');
                      },
                    });
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/35 text-amber-200 font-bold"
                >
                  {lang === 'ar' ? 'تعديل النتيجة (مع سبب)' : 'Override Result'}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </AdminCard>
  );
};

/* ============================================================================
 * 13. SQUAD & SOCIAL MODERATION
 * ============================================================================ */
export const SquadsSocialSection: React.FC<SectionCommonProps> = ({ lang, staff, notify }) => {
  const [cases, setCases] = useState<SquadModerationCase[]>([]);
  const [renameInputs, setRenameInputs] = useState<Record<string, string>>({});
  const canWrite = hasClientPerm(staff, 'squad.write');

  useEffect(() => {
    adminApi
      .getSquads()
      .then((r) => setCases(r.squadCases))
      .catch((err) => notify(err instanceof Error ? err.message : 'Failed loading squad cases', 'err'));
  }, []);

  return (
    <AdminCard
      title={lang === 'ar' ? 'إدارة الفرق والدردشة والتجمعات' : 'Squad & Social Moderation'}
      subtitle={lang === 'ar' ? 'معالجة بلاغات الأسماء المخالفة وإساءة الدردشة والسبام' : 'Rename offensive squads & resolve chat/invite reports'}
    >
      <div className="space-y-3 text-xs">
        {cases.map((c) => (
          <div key={c.id} className="p-4 rounded-xl bg-[#07090f] border border-white/10 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-300" />
                <span className="font-bold text-white">{c.squadName}</span>
                <StatusBadge
                  tone={c.status === 'open' ? 'amber' : 'emerald'}
                  label={c.status.toUpperCase()}
                />
                <span className="text-slate-400">
                  Leader: {c.leaderName} · Members: {c.memberNames.join(', ')}
                </span>
              </div>
              <span className="text-[11px] font-mono text-slate-400">{c.issueType}</span>
            </div>
            <p className="text-slate-300">{c.flaggedText}</p>
            {canWrite && c.status === 'open' && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={renameInputs[c.id] ?? ''}
                  onChange={(e) => setRenameInputs({ ...renameInputs, [c.id]: e.target.value })}
                  placeholder={lang === 'ar' ? 'اسم فريق بديل آمن...' : 'Clean squad replacement name...'}
                  className="px-3 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 text-white"
                />
                <button
                  onClick={async () => {
                    const r = await adminApi.resolveSquadCase(
                      c.id,
                      renameInputs[c.id] ? 'Renamed offensive squad name' : 'Moderated & resolved squad case',
                      renameInputs[c.id]?.trim() || undefined,
                    );
                    setCases((prev) => prev.map((x) => (x.id === c.id ? r.squadCase : x)));
                    notify(lang === 'ar' ? 'تمت معالجة الحالة' : 'Squad case updated');
                  }}
                  className="px-4 py-1.5 rounded-lg bg-purple-600 text-white font-bold"
                >
                  {renameInputs[c.id]?.trim()
                    ? lang === 'ar'
                      ? 'إعادة تسمية وحل'
                      : 'Rename & Resolve'
                    : lang === 'ar'
                      ? 'إغلاق كمحلول'
                      : 'Resolve Case'}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </AdminCard>
  );
};

/* ============================================================================
 * 14. EVENTS MANAGEMENT
 * ============================================================================ */
export const EventsSection: React.FC<SectionCommonProps> = ({ lang, staff, notify }) => {
  const [events, setEvents] = useState<AdminEventConfig[]>([]);
  const [titleAr, setTitleAr] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [rewardXp, setRewardXp] = useState(1000);
  const [rewardCoins, setRewardCoins] = useState(250);
  const canWrite = hasClientPerm(staff, 'events.write');

  useEffect(() => {
    adminApi
      .getEvents()
      .then((r) => setEvents(r.events))
      .catch((err) => notify(err instanceof Error ? err.message : 'Failed loading events', 'err'));
  }, []);

  return (
    <div className="space-y-5">
      {canWrite && (
        <AdminCard title={lang === 'ar' ? 'إنشاء فعالية أو تحدي محدود' : 'Schedule Live Event / Tournament'}>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 text-xs">
            <input
              value={titleAr}
              onChange={(e) => setTitleAr(e.target.value)}
              placeholder="اسم الفعالية..."
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
            />
            <input
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              placeholder="Event Title (EN)..."
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
            />
            <input
              type="number"
              value={rewardXp}
              onChange={(e) => setRewardXp(Number(e.target.value))}
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white font-num"
            />
            <input
              type="number"
              value={rewardCoins}
              onChange={(e) => setRewardCoins(Number(e.target.value))}
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white font-num"
            />
            <button
              onClick={async () => {
                if (!titleAr.trim() && !titleEn.trim()) return;
                const r = await adminApi.createEvent({
                  title: { ar: titleAr || titleEn, en: titleEn || titleAr },
                  rewardXp,
                  rewardCoins,
                });
                setEvents((prev) => [r.event, ...prev]);
                setTitleAr('');
                setTitleEn('');
                notify(lang === 'ar' ? 'تمت جدولة الفعالية' : 'Event created');
              }}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-black"
            >
              + {lang === 'ar' ? 'نشر الفعالية' : 'Launch Event'}
            </button>
          </div>
        </AdminCard>
      )}

      <AdminCard title={lang === 'ar' ? 'الفعاليات النشطة والمجدولة' : 'Active & Scheduled Events'}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {events.map((ev) => (
            <div key={ev.id} className="p-4 rounded-xl bg-[#07090f] border border-white/10 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-amber-300" />
                  <span className="font-bold text-white">{ev.title[lang]}</span>
                </div>
                <StatusBadge tone={ev.active ? 'emerald' : 'slate'} label={ev.active ? 'LIVE' : 'PAUSED'} />
              </div>
              <p className="text-slate-400">{ev.description[lang]}</p>
              <div className="flex items-center justify-between pt-2 border-t border-white/8">
                <span className="font-num text-amber-300">
                  +{ev.rewardXp} XP · +{ev.rewardCoins} YOS · {ev.participants} players
                </span>
                {canWrite && (
                  <button
                    onClick={async () => {
                      const r = await adminApi.updateEvent(ev.id, { active: !ev.active });
                      setEvents((prev) => prev.map((x) => (x.id === ev.id ? r.event : x)));
                    }}
                    className="px-3 py-1 rounded-lg bg-white/10 text-white font-bold"
                  >
                    {ev.active ? (lang === 'ar' ? 'إيقاف' : 'Pause') : lang === 'ar' ? 'تفعيل' : 'Activate'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </AdminCard>
    </div>
  );
};

/* ============================================================================
 * 15. ANTI-CHEAT MONITOR (HUMAN REVIEW REQUIRED)
 * ============================================================================ */
export const AntiCheatSection: React.FC<SectionCommonProps> = ({ lang, staff, notify, askConfirm }) => {
  const [flags, setFlags] = useState<AntiCheatFlag[]>([]);
  const [humanChecked, setHumanChecked] = useState<Record<string, boolean>>({});
  const canWrite = hasClientPerm(staff, 'anticheat.write');

  useEffect(() => {
    adminApi
      .getAntiCheat()
      .then((r) => setFlags(r.flags))
      .catch((err) => notify(err instanceof Error ? err.message : 'Failed loading anti-cheat flags', 'err'));
  }, []);

  return (
    <AdminCard
      title={lang === 'ar' ? 'نظام مكافحة الغش (Anti-Cheat)' : 'Anti-Cheat & Telemetry Integrity'}
      subtitle={
        lang === 'ar'
          ? 'سياسة الأمان: لا حظر تلقائي دائم من مؤشر واحد — يتطلب مراجعة بشرية موثقة.'
          : 'Safety Policy: No automatic permanent ban from a single indicator — requires human review.'
      }
    >
      <div className="space-y-3 text-xs">
        {flags.map((f) => (
          <div key={f.id} className="p-4 rounded-xl bg-[#07090f] border border-white/10 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-400" />
                <span className="font-bold text-white">{f.playerName}</span>
                <StatusBadge
                  tone={f.severity === 'high' ? 'rose' : f.severity === 'medium' ? 'amber' : 'blue'}
                  label={`${f.indicator} (${f.severity})`}
                />
                <StatusBadge
                  tone={f.status === 'cleared' ? 'emerald' : f.status === 'penalized' ? 'rose' : 'amber'}
                  label={f.status.toUpperCase()}
                />
              </div>
              <span className="text-[11px] text-slate-400">{f.scoreDelta}</span>
            </div>
            <ul className="list-disc list-inside text-slate-300 space-y-0.5">
              {f.evidence.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
            {canWrite && f.status === 'under_review' && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/8">
                <label className="flex items-center gap-2 text-amber-200 font-bold">
                  <input
                    type="checkbox"
                    checked={Boolean(humanChecked[f.id])}
                    onChange={(e) => setHumanChecked({ ...humanChecked, [f.id]: e.target.checked })}
                  />
                  {lang === 'ar'
                    ? 'أؤكد مراجعة الأدلة بشرياً قبل اتخاذ قرار العقوبة'
                    : 'Confirm human review of multi-signal evidence'}
                </label>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      askConfirm({
                        title: lang === 'ar' ? 'تبرئة اللاعب من الاشتباه' : 'Clear False Positive',
                        description: f.playerName,
                        requireReason: true,
                        onConfirm: async (reason) => {
                          const r = await adminApi.reviewAntiCheat(f.id, 'clear', reason, true);
                          setFlags((prev) => prev.map((x) => (x.id === f.id ? r.flag : x)));
                          notify(lang === 'ar' ? 'تمت تبرئة اللاعب' : 'Flag cleared');
                        },
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 font-bold"
                  >
                    {lang === 'ar' ? 'تبرئة' : 'Clear Flag'}
                  </button>
                  <button
                    onClick={() => {
                      if (!humanChecked[f.id]) {
                        notify(
                          lang === 'ar'
                            ? 'يجب تأكيد المراجعة البشرية أولاً لمنع الحظر الخاطئ'
                            : 'Check the human-review confirmation first',
                          'err',
                        );
                        return;
                      }
                      askConfirm({
                        title: lang === 'ar' ? 'تعليق الحساب بعد المراجعة البشرية' : 'Penalize After Human Review',
                        description: `${f.playerName} — ${f.indicator}`,
                        requireReason: true,
                        danger: true,
                        onConfirm: async (reason) => {
                          const r = await adminApi.reviewAntiCheat(f.id, 'penalize', reason, true);
                          setFlags((prev) => prev.map((x) => (x.id === f.id ? r.flag : x)));
                          notify(lang === 'ar' ? 'تم تطبيق العقوبة وتوثيقها' : 'Penalty applied & logged');
                        },
                      });
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold"
                  >
                    {lang === 'ar' ? 'تطبيق العقوبة (7 أيام)' : 'Suspend (7 Days)'}
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </AdminCard>
  );
};

/* ============================================================================
 * 16. ANNOUNCEMENTS & NEWS
 * ============================================================================ */
export const AnnouncementsSection: React.FC<SectionCommonProps> = ({ lang, staff, notify }) => {
  const [items, setItems] = useState<AdminAnnouncement[]>([]);
  const [titleAr, setTitleAr] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [bodyAr, setBodyAr] = useState('');
  const [bodyEn, setBodyEn] = useState('');
  const [kind, setKind] = useState<AdminAnnouncement['kind']>('news');
  const [audience, setAudience] = useState<AdminAnnouncement['audience']>('all');
  const canWrite = hasClientPerm(staff, 'announcements.write');

  useEffect(() => {
    adminApi
      .getAnnouncements()
      .then((r) => setItems(r.announcements))
      .catch((err) => notify(err instanceof Error ? err.message : 'Failed loading announcements', 'err'));
  }, []);

  return (
    <div className="space-y-5">
      {canWrite && (
        <AdminCard title={lang === 'ar' ? 'نشر إعلان أو خبر داخل اللعبة' : 'Broadcast Announcement / In-Game News'}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <input
              value={titleAr}
              onChange={(e) => setTitleAr(e.target.value)}
              placeholder="العنوان بالعربية..."
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
            />
            <input
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              placeholder="Headline (EN)..."
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
            />
            <input
              value={bodyAr}
              onChange={(e) => setBodyAr(e.target.value)}
              placeholder="تفاصيل الخبر بالعربية..."
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
            />
            <input
              value={bodyEn}
              onChange={(e) => setBodyEn(e.target.value)}
              placeholder="Summary (EN)..."
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
            />
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as AdminAnnouncement['kind'])}
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
            >
              <option value="news">News</option>
              <option value="broadcast">Live Broadcast</option>
              <option value="maintenance">Maintenance Notice</option>
              <option value="season">Season Launch</option>
              <option value="event">Event Notice</option>
            </select>
            <div className="flex gap-2">
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value as AdminAnnouncement['audience'])}
                className="flex-1 px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
              >
                <option value="all">All Players</option>
                <option value="ranked">Ranked Players</option>
                <option value="new_players">New Players</option>
                <option value="vip">Battle Pass VIP</option>
              </select>
              <button
                onClick={async () => {
                  if (!titleAr.trim() && !titleEn.trim()) return;
                  const r = await adminApi.createAnnouncement({
                    title: { ar: titleAr || titleEn, en: titleEn || titleAr },
                    body: { ar: bodyAr || titleAr || titleEn, en: bodyEn || titleEn || titleAr },
                    kind,
                    audience,
                    published: true,
                  });
                  setItems((prev) => [r.announcement, ...prev]);
                  setTitleAr('');
                  setTitleEn('');
                  setBodyAr('');
                  setBodyEn('');
                  notify(lang === 'ar' ? 'تم نشر الإعلان للاعبين' : 'Announcement published live');
                }}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-black flex items-center gap-1"
              >
                <BellRing className="w-4 h-4" />
                {lang === 'ar' ? 'نشر الآن' : 'Publish'}
              </button>
            </div>
          </div>
        </AdminCard>
      )}

      <AdminCard title={lang === 'ar' ? 'أرشيف الأخبار والبثوث' : 'Published & Scheduled Announcements'}>
        <div className="space-y-2.5 text-xs">
          {items.map((a) => (
            <div key={a.id} className="p-3.5 rounded-xl bg-[#07090f] border border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white">{a.title[lang]}</span>
                  <StatusBadge tone="purple" label={a.kind.toUpperCase()} />
                  <StatusBadge tone="blue" label={a.audience.toUpperCase()} />
                </div>
                <div className="text-slate-400 mt-0.5">{a.body[lang]}</div>
              </div>
              {canWrite && (
                <button
                  onClick={async () => {
                    const r = await adminApi.updateAnnouncement(a.id, { published: !a.published });
                    setItems((prev) => prev.map((x) => (x.id === a.id ? r.announcement : x)));
                  }}
                  className={`px-3 py-1 rounded-lg font-bold ${
                    a.published ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-600/30 text-slate-300'
                  }`}
                >
                  {a.published ? 'PUBLISHED' : 'HIDDEN'}
                </button>
              )}
            </div>
          ))}
        </div>
      </AdminCard>
    </div>
  );
};

/* ============================================================================
 * 17. SUPPORT & REPORTS
 * ============================================================================ */
export const SupportSection: React.FC<SectionCommonProps> = ({ lang, staff, notify }) => {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const canWrite = hasClientPerm(staff, 'support.write');

  useEffect(() => {
    adminApi
      .getSupport()
      .then((r) => setTickets(r.tickets))
      .catch((err) => notify(err instanceof Error ? err.message : 'Failed loading tickets', 'err'));
  }, []);

  return (
    <AdminCard title={lang === 'ar' ? 'تذاكر الدعم وبلاغات اللاعبين' : 'Player Support Tickets & Reports'}>
      <div className="space-y-3 text-xs">
        {tickets.map((t) => (
          <div key={t.id} className="p-4 rounded-xl bg-[#07090f] border border-white/10 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <LifeBuoy className="w-4 h-4 text-blue-300" />
                <span className="font-bold text-white">{t.subject}</span>
                <StatusBadge tone="purple" label={t.category.toUpperCase()} />
                <StatusBadge
                  tone={t.status === 'resolved' ? 'emerald' : t.status === 'escalated' ? 'rose' : 'amber'}
                  label={t.status.toUpperCase()}
                />
              </div>
              <span className="text-slate-400">
                {t.playerName} · Assigned: {t.assignedStaff || 'Unassigned'}
              </span>
            </div>

            {t.replies.length > 0 && (
              <div className="space-y-1 p-2.5 rounded-lg bg-[#0d111a] border border-white/5">
                {t.replies.map((rep) => (
                  <div key={rep.id} className="text-[11px]">
                    <span className="font-bold text-purple-300">
                      {rep.sender} ({rep.senderRole}):{' '}
                    </span>
                    <span className="text-slate-200">{rep.message}</span>
                  </div>
                ))}
              </div>
            )}

            {canWrite && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={replyText[t.id] ?? ''}
                  onChange={(e) => setReplyText({ ...replyText, [t.id]: e.target.value })}
                  placeholder={lang === 'ar' ? 'اكتب رداً رسمياً للاعب...' : 'Write staff reply...'}
                  className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 text-white"
                />
                <button
                  onClick={async () => {
                    const msg = (replyText[t.id] ?? '').trim();
                    if (!msg) return;
                    const r = await adminApi.replyTicket(t.id, msg);
                    setTickets((prev) => prev.map((x) => (x.id === t.id ? r.ticket : x)));
                    setReplyText({ ...replyText, [t.id]: '' });
                  }}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-bold flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                  {lang === 'ar' ? 'رد' : 'Reply'}
                </button>
                <select
                  value={t.status}
                  onChange={async (e) => {
                    const r = await adminApi.updateTicketStatus(
                      t.id,
                      e.target.value as SupportTicket['status'],
                      staff.username,
                    );
                    setTickets((prev) => prev.map((x) => (x.id === t.id ? r.ticket : x)));
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 text-white"
                >
                  <option value="open">Open</option>
                  <option value="investigating">Investigating</option>
                  <option value="escalated">Escalated</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
            )}
          </div>
        ))}
      </div>
    </AdminCard>
  );
};

/* ============================================================================
 * 18. SERVER MANAGEMENT (SUPER_ADMIN PROTECTED)
 * ============================================================================ */
export const ServersSection: React.FC<SectionCommonProps> = ({ lang, staff, notify, askConfirm }) => {
  const [servers, setServers] = useState<ServerNode[]>([]);
  const [newName, setNewName] = useState('');
  const [newRegion, setNewRegion] = useState<ServerNode['region']>('ME-Central');
  const isSuper = staff.role === 'SUPER_ADMIN';

  useEffect(() => {
    adminApi
      .getServers()
      .then((r) => setServers(r.servers))
      .catch((err) => notify(err instanceof Error ? err.message : 'Failed loading servers', 'err'));
  }, []);

  return (
    <div className="space-y-5">
      {isSuper && (
        <AdminCard
          title={lang === 'ar' ? 'إضافة خادم إقليمي جديد' : 'Provision Regional Server Node'}
          subtitle={lang === 'ar' ? 'متاح لصلاحية Super Admin فقط' : 'Restricted to SUPER_ADMIN privilege'}
        >
          <div className="flex flex-wrap gap-2 text-xs">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="ME-Dubai-02..."
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
            />
            <select
              value={newRegion}
              onChange={(e) => setNewRegion(e.target.value as ServerNode['region'])}
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
            >
              <option value="ME-Central">ME-Central</option>
              <option value="EU-West">EU-West</option>
              <option value="NA-East">NA-East</option>
              <option value="Asia-South">Asia-South</option>
            </select>
            <button
              onClick={async () => {
                if (!newName.trim()) return;
                const r = await adminApi.createServer(newName.trim(), newRegion, 800, 'Scale regional capacity');
                setServers((prev) => [...prev, r.server]);
                setNewName('');
                notify(lang === 'ar' ? 'تمت إضافة الخادم' : 'Server node added');
              }}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-black"
            >
              + {lang === 'ar' ? 'تشغيل عقدة جديدة' : 'Add Node'}
            </button>
          </div>
        </AdminCard>
      )}

      <AdminCard title={lang === 'ar' ? 'حالة الخوادم والأعطال' : 'Server Fleet Health & Maintenance'}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {servers.map((s) => (
            <div key={s.id} className="p-4 rounded-xl bg-[#07090f] border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Server className="w-4 h-4 text-blue-400" />
                  <div>
                    <div className="font-bold text-white">{s.name}</div>
                    <div className="text-[10px] text-slate-400">{s.region}</div>
                  </div>
                </div>
                <StatusBadge
                  tone={s.status === 'online' ? 'emerald' : s.status === 'degraded' ? 'amber' : 'rose'}
                  label={s.status.toUpperCase()}
                />
              </div>

              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="p-2 rounded-lg bg-white/5">
                  <div className="text-[10px] text-slate-400">Players</div>
                  <div className="font-num font-bold text-white">
                    {s.playersOnline}/{s.maxCapacity}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-white/5">
                  <div className="text-[10px] text-slate-400">CPU</div>
                  <div className="font-num font-bold text-purple-300">{s.cpuPercent}%</div>
                </div>
                <div className="p-2 rounded-lg bg-white/5">
                  <div className="text-[10px] text-slate-400">Ping</div>
                  <div className="font-num font-bold text-blue-300">{s.pingMs}ms</div>
                </div>
                <div className="p-2 rounded-lg bg-white/5">
                  <div className="text-[10px] text-slate-400">Errors</div>
                  <div className="font-num font-bold text-amber-300">{s.errorRatePercent}%</div>
                </div>
              </div>

              {s.lastCrashLog && (
                <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/25 font-mono text-[10px] text-rose-200">
                  {s.lastCrashLog}
                </div>
              )}

              {isSuper && (
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() =>
                      askConfirm({
                        title: lang === 'ar' ? `إعادة تشغيل الخادم ${s.name}` : `Restart Server ${s.name}`,
                        description:
                          lang === 'ar'
                            ? 'يتطلب إعادة إدخال كلمة مرور Super Admin + سبب التوثيق.'
                            : 'Critical infrastructure operation — requires Super Admin password confirmation.',
                        requireReason: true,
                        requirePassword: true,
                        danger: true,
                        onConfirm: async (reason, pwd) => {
                          const r = await adminApi.serverAction(s.id, 'restart', reason, pwd);
                          setServers((prev) => prev.map((x) => (x.id === s.id ? r.server : x)));
                          notify(lang === 'ar' ? 'تمت إعادة تشغيل الخادم' : 'Server restarted');
                        },
                      })
                    }
                    className="flex-1 py-1.5 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-white font-bold flex items-center justify-center gap-1"
                  >
                    <Power className="w-3.5 h-3.5" />
                    {lang === 'ar' ? 'إعادة تشغيل' : 'Restart'}
                  </button>
                  <button
                    onClick={() =>
                      askConfirm({
                        title: lang === 'ar' ? 'تبديل وضع الصيانة للعقدة' : 'Toggle Node Maintenance',
                        description: s.name,
                        requireReason: true,
                        requirePassword: true,
                        danger: true,
                        onConfirm: async (reason, pwd) => {
                          const r = await adminApi.serverAction(s.id, 'maintenance', reason, pwd);
                          setServers((prev) => prev.map((x) => (x.id === s.id ? r.server : x)));
                          notify(lang === 'ar' ? 'تم تحديث وضع الصيانة' : 'Maintenance toggled');
                        },
                      })
                    }
                    className="flex-1 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/35 text-amber-200 font-bold"
                  >
                    {s.status === 'maintenance'
                      ? lang === 'ar'
                        ? 'إعادة للعمل'
                        : 'Bring Online'
                      : lang === 'ar'
                        ? 'وضع الصيانة'
                        : 'Maintenance'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </AdminCard>
    </div>
  );
};

/* ============================================================================
 * 19. STAFF, RBAC & PERSONAL MFA SETUP
 * ============================================================================ */
export const StaffRbacSection: React.FC<SectionCommonProps> = ({ lang, staff, notify, onStaffUpdated }) => {
  const [list, setList] = useState<SanitizedStaff[]>([]);
  const [roleMatrix, setRoleMatrix] = useState<Record<string, string[]>>({});
  const [newUser, setNewUser] = useState('');
  const [newDisplay, setNewDisplay] = useState('');
  const [newRole, setNewRole] = useState<StaffRole>('MODERATOR');
  const [newPass, setNewPass] = useState('');

  // Personal 2FA setup state
  const [mfaPreview, setMfaPreview] = useState<{ secret: string; otpauthUrl: string; currentCodeHint?: string } | null>(null);
  const [mfaCodeInput, setMfaCodeInput] = useState('');
  const [mfaDisablePwd, setMfaDisablePwd] = useState('');

  const canManageStaff = hasClientPerm(staff, 'staff.manage') && staff.role === 'SUPER_ADMIN';

  useEffect(() => {
    if (canManageStaff) {
      adminApi
        .getStaff()
        .then((r) => {
          setList(r.staff);
          setRoleMatrix(r.roleMatrix);
        })
        .catch(() => {});
    }
  }, [canManageStaff]);

  return (
    <div className="space-y-5">
      {/* Personal TOTP MFA Setup Card */}
      <AdminCard
        title={lang === 'ar' ? 'التحقق الثنائي لحسابك (TOTP MFA)' : 'Your Two-Factor Authentication (2FA)'}
        subtitle={lang === 'ar' ? 'حماية إضافية برمز متغير كل 30 ثانية متوافق مع تطبيقات Authenticator' : 'RFC 6238 6-digit authenticator protection'}
        right={
          <StatusBadge
            tone={staff.mfaEnabled ? 'emerald' : 'amber'}
            label={staff.mfaEnabled ? 'MFA ENABLED' : 'MFA OFF'}
          />
        }
      >
        <div className="text-xs space-y-3">
          {!staff.mfaEnabled ? (
            <>
              {!mfaPreview ? (
                <button
                  onClick={async () => {
                    const r = await adminApi.mfaSetup({ action: 'preview' });
                    if (r.secret && r.otpauthUrl) {
                      setMfaPreview({ secret: r.secret, otpauthUrl: r.otpauthUrl, currentCodeHint: r.currentCodeHint });
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-bold flex items-center gap-1.5"
                >
                  <KeyRound className="w-4 h-4" />
                  {lang === 'ar' ? 'إعداد وتفعيل التحقق الثنائي' : 'Configure & Enable 2FA'}
                </button>
              ) : (
                <div className="p-4 rounded-xl bg-[#07090f] border border-purple-500/30 space-y-2.5">
                  <div>
                    <span className="text-slate-400">Secret Key (Base32): </span>
                    <span className="font-mono font-bold text-purple-300 select-all">{mfaPreview.secret}</span>
                  </div>
                  {mfaPreview.currentCodeHint && (
                    <div className="text-[11px] text-amber-300">
                      {lang === 'ar' ? 'الرمز الحالي للتحقق الفوري:' : 'Live TOTP verification code:'}{' '}
                      <span className="font-mono font-black">{mfaPreview.currentCodeHint}</span>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={mfaCodeInput}
                      onChange={(e) => setMfaCodeInput(e.target.value)}
                      placeholder="6-digit code..."
                      className="px-3 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 text-white font-mono"
                    />
                    <button
                      onClick={async () => {
                        try {
                          const r = await adminApi.mfaSetup({ action: 'enable', code: mfaCodeInput });
                          if (r.staff && onStaffUpdated) onStaffUpdated(r.staff);
                          setMfaPreview(null);
                          setMfaCodeInput('');
                          notify(lang === 'ar' ? 'تم تفعيل 2FA بنجاح' : '2FA enabled');
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Invalid code', 'err');
                        }
                      }}
                      className="px-4 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-black"
                    >
                      {lang === 'ar' ? 'تأكيد وتفعيل' : 'Verify & Enable'}
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="password"
                value={mfaDisablePwd}
                onChange={(e) => setMfaDisablePwd(e.target.value)}
                placeholder={lang === 'ar' ? 'كلمة مرورك لتعطيل 2FA...' : 'Current password to disable 2FA...'}
                className="px-3 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white"
              />
              <button
                onClick={async () => {
                  try {
                    const r = await adminApi.mfaSetup({ action: 'disable', currentPassword: mfaDisablePwd });
                    if (r.staff && onStaffUpdated) onStaffUpdated(r.staff);
                    setMfaDisablePwd('');
                    notify(lang === 'ar' ? 'تم تعطيل 2FA' : '2FA disabled');
                  } catch (err) {
                    notify(err instanceof Error ? err.message : 'Password invalid', 'err');
                  }
                }}
                className="px-4 py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/35 text-rose-200 font-bold"
              >
                {lang === 'ar' ? 'تعطيل 2FA' : 'Disable 2FA'}
              </button>
            </div>
          )}
        </div>
      </AdminCard>

      {canManageStaff && (
        <>
          <AdminCard title={lang === 'ar' ? 'إضافة مشرف أو موظف جديد (RBAC)' : 'Create Staff Account (RBAC)'}>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 text-xs">
              <input
                value={newUser}
                onChange={(e) => setNewUser(e.target.value)}
                placeholder="username..."
                className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
              />
              <input
                value={newDisplay}
                onChange={(e) => setNewDisplay(e.target.value)}
                placeholder="Display Name..."
                className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
              />
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as StaffRole)}
                className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
              >
                <option value="ADMIN">ADMIN</option>
                <option value="MODERATOR">MODERATOR</option>
                <option value="SUPPORT">SUPPORT</option>
                <option value="CONTENT_MANAGER">CONTENT_MANAGER</option>
                <option value="ANALYST">ANALYST</option>
              </select>
              <input
                type="password"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="Temp Password (min 8)..."
                className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
              />
              <button
                onClick={async () => {
                  try {
                    const r = await adminApi.createStaff({
                      username: newUser,
                      displayName: newDisplay || newUser,
                      email: `${newUser}@yosbros.gg`,
                      role: newRole,
                      password: newPass,
                      mfaEnabled: false,
                      reason: 'Provisioned new staff member',
                    });
                    setList((prev) => [...prev, r.staff]);
                    setNewUser('');
                    setNewDisplay('');
                    setNewPass('');
                    notify(lang === 'ar' ? 'تم إنشاء حساب الموظف' : 'Staff account created');
                  } catch (err) {
                    notify(err instanceof Error ? err.message : 'Failed creating staff', 'err');
                  }
                }}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-black"
              >
                + {lang === 'ar' ? 'إضافة موظف' : 'Create Staff'}
              </button>
            </div>
          </AdminCard>

          <AdminCard title={lang === 'ar' ? 'فريق الإدارة ومصفوفة الصلاحيات' : 'Staff Accounts & Role Permissions'}>
            <div className="space-y-3 text-xs">
              {list.map((s) => (
                <div key={s.id} className="p-3.5 rounded-xl bg-[#07090f] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <UserCog className="w-4 h-4 text-purple-300" />
                      <span className="font-bold text-white">
                        {s.displayName} (@{s.username})
                      </span>
                      <StatusBadge tone="purple" label={s.role} />
                      <StatusBadge tone={s.active ? 'emerald' : 'rose'} label={s.active ? 'ACTIVE' : 'DISABLED'} />
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1">
                      Permissions: {(roleMatrix[s.role] || s.effectivePermissions).slice(0, 6).join(', ')}
                      {(roleMatrix[s.role]?.length || 0) > 6 ? '...' : ''}
                    </div>
                  </div>
                  {s.username !== 'admin' && (
                    <div className="flex items-center gap-2">
                      <select
                        value={s.role}
                        onChange={async (e) => {
                          const r = await adminApi.updateStaff(s.id, {
                            role: e.target.value as StaffRole,
                            reason: 'Role adjustment by Super Admin',
                          });
                          setList((prev) => prev.map((x) => (x.id === s.id ? r.staff : x)));
                          notify(lang === 'ar' ? 'تم تحديث الصلاحية' : 'Role updated');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#0d111a] border border-white/15 text-white"
                      >
                        <option value="ADMIN">ADMIN</option>
                        <option value="MODERATOR">MODERATOR</option>
                        <option value="SUPPORT">SUPPORT</option>
                        <option value="CONTENT_MANAGER">CONTENT_MANAGER</option>
                        <option value="ANALYST">ANALYST</option>
                      </select>
                      <button
                        onClick={async () => {
                          const r = await adminApi.updateStaff(s.id, {
                            active: !s.active,
                            reason: s.active ? 'Disabled staff account' : 'Reactivated staff account',
                          });
                          setList((prev) => prev.map((x) => (x.id === s.id ? r.staff : x)));
                        }}
                        className="px-3 py-1 rounded-lg bg-white/10 text-white font-bold"
                      >
                        {s.active ? (lang === 'ar' ? 'تعطيل' : 'Disable') : lang === 'ar' ? 'تفعيل' : 'Enable'}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </AdminCard>
        </>
      )}
    </div>
  );
};

/* ============================================================================
 * 20. GLOBAL SETTINGS, PASSWORD CHANGE & ENCRYPTED BACKUP
 * ============================================================================ */
export const GlobalSettingsSection: React.FC<SectionCommonProps> = ({ lang, staff, notify, onStaffUpdated }) => {
  const [settings, setSettings] = useState<GlobalSettingsConfig | null>(null);
  const [reason, setReason] = useState('');
  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const isSuper = staff.role === 'SUPER_ADMIN';

  useEffect(() => {
    if (isSuper) {
      adminApi
        .getSettings()
        .then((r) => setSettings(r.settings))
        .catch(() => {});
    }
  }, [isSuper]);

  return (
    <div className="space-y-5">
      <AdminCard
        title={lang === 'ar' ? 'تغيير كلمة مرور المدير' : 'Update Your Admin Password'}
        subtitle={lang === 'ar' ? 'تحفظ مشفرة بخوارزمية bcrypt ولا تخزن كنص صريح أبداً' : 'Stored securely with bcrypt hashing'}
      >
        <div className="flex flex-wrap gap-2.5 text-xs">
          <input
            type="password"
            value={curPwd}
            onChange={(e) => setCurPwd(e.target.value)}
            placeholder={lang === 'ar' ? 'كلمة المرور الحالية...' : 'Current password...'}
            className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
          />
          <input
            type="password"
            value={newPwd}
            onChange={(e) => setNewPwd(e.target.value)}
            placeholder={lang === 'ar' ? 'كلمة المرور الجديدة (8+ أحرف وأرقام)...' : 'New password (8+ alphanumeric)...'}
            className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
          />
          <button
            onClick={async () => {
              try {
                const r = await adminApi.changePassword(curPwd, newPwd);
                if (onStaffUpdated) onStaffUpdated(r.staff);
                setCurPwd('');
                setNewPwd('');
                notify(lang === 'ar' ? 'تم تحديث كلمة المرور بنجاح' : 'Password updated');
              } catch (err) {
                notify(err instanceof Error ? err.message : 'Password change failed', 'err');
              }
            }}
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-black flex items-center gap-1.5"
          >
            <Lock className="w-3.5 h-3.5" />
            {lang === 'ar' ? 'تغيير كلمة المرور' : 'Update Password'}
          </button>
        </div>
      </AdminCard>

      {isSuper && settings && (
        <AdminCard
          title={lang === 'ar' ? 'الإعدادات العامة والنسخ الاحتياطي المشفر' : 'Global Settings & Encrypted Backup'}
          right={
            <button
              onClick={async () => {
                try {
                  const enc = await adminApi.downloadEncryptedBackup();
                  const blob = new Blob([JSON.stringify(enc, null, 2)], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `yosbros-backup-aes256gcm-${new Date().toISOString().slice(0, 10)}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                  notify(lang === 'ar' ? 'تم تحميل النسخة الاحتياطية المشفرة AES-256-GCM' : 'Encrypted backup downloaded');
                } catch (err) {
                  notify(err instanceof Error ? err.message : 'Backup failed', 'err');
                }
              }}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 text-xs font-bold flex items-center gap-1.5"
            >
              <FileLock2 className="w-4 h-4" />
              {lang === 'ar' ? 'نسخة احتياطية مشفرة' : 'Encrypted Backup (AES-256)'}
            </button>
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <label className="p-3 rounded-xl bg-[#07090f] border border-white/10 space-y-1">
              <span className="text-slate-400">{lang === 'ar' ? 'اسم اللعبة' : 'Game Name'}</span>
              <input
                value={settings.gameName}
                onChange={(e) => setSettings({ ...settings, gameName: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded bg-[#0d111a] border border-white/15 text-white"
              />
            </label>
            <label className="p-3 rounded-xl bg-[#07090f] border border-white/10 space-y-1">
              <span className="text-slate-400">{lang === 'ar' ? 'مضاعف XP العام' : 'Global XP Multiplier'}</span>
              <input
                type="number"
                step="0.1"
                value={settings.xpGlobalMultiplier}
                onChange={(e) => setSettings({ ...settings, xpGlobalMultiplier: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 rounded bg-[#0d111a] border border-white/15 text-white font-num"
              />
            </label>
            <label className="p-3 rounded-xl bg-[#07090f] border border-white/10 space-y-1">
              <span className="text-slate-400">{lang === 'ar' ? 'مهلة الخمول (دقائق)' : 'Idle Timeout (min)'}</span>
              <input
                type="number"
                value={settings.security.idleTimeoutMinutes}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    security: { ...settings.security, idleTimeoutMinutes: Math.max(2, Number(e.target.value)) },
                  })
                }
                className="w-full px-2.5 py-1.5 rounded bg-[#0d111a] border border-white/15 text-white font-num"
              />
            </label>
            <div className="md:col-span-3 p-3 rounded-xl bg-[#07090f] border border-white/10 flex flex-wrap items-center justify-between gap-4">
              <label className="flex items-center gap-2 font-bold text-rose-300">
                <input
                  type="checkbox"
                  checked={settings.maintenanceMode}
                  onChange={(e) => setSettings({ ...settings, maintenanceMode: e.target.checked })}
                />
                {lang === 'ar' ? 'تفعيل وضع الصيانة العام' : 'Global Maintenance Mode'}
              </label>
              <label className="flex items-center gap-2 text-slate-300">
                <input
                  type="checkbox"
                  checked={settings.preventDuplicateShopPurchase}
                  onChange={(e) => setSettings({ ...settings, preventDuplicateShopPurchase: e.target.checked })}
                />
                {lang === 'ar' ? 'منع تكرار الشراء بالمتجر' : 'Prevent Duplicate Shop Purchase'}
              </label>
              <label className="flex items-center gap-2 text-slate-300">
                <input
                  type="checkbox"
                  checked={settings.security.privacyMaskIps}
                  onChange={(e) =>
                    setSettings({ ...settings, security: { ...settings.security, privacyMaskIps: e.target.checked } })
                  }
                />
                {lang === 'ar' ? 'إخفاء IP جزئياً في السجلات' : 'Mask IP Addresses'}
              </label>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-end gap-2 text-xs">
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={lang === 'ar' ? 'سبب حفظ الإعدادات...' : 'Audit reason...'}
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
            />
            <button
              onClick={async () => {
                if (reason.trim().length < 3) {
                  notify(lang === 'ar' ? 'أدخل سبب التعديل' : 'Reason required', 'err');
                  return;
                }
                const r = await adminApi.updateSettings(settings, reason);
                setSettings(r.settings);
                setReason('');
                notify(lang === 'ar' ? 'تم حفظ الإعدادات العامة' : 'Global settings saved');
              }}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-black"
            >
              {lang === 'ar' ? 'حفظ الإعدادات' : 'Save Settings'}
            </button>
          </div>
        </AdminCard>
      )}
    </div>
  );
};

/* ============================================================================
 * 21. IMMUTABLE AUDIT LOGS & LOGIN SECURITY FEED
 * ============================================================================ */
export const AuditLogsSection: React.FC<SectionCommonProps> = ({ lang, notify }) => {
  const [logs, setLogs] = useState<AdminAuditEntry[]>([]);
  const [attempts, setAttempts] = useState<LoginAttemptRecord[]>([]);
  const [q, setQ] = useState('');

  const load = async (query = q) => {
    try {
      const r = await adminApi.getAuditLogs(query);
      setLogs(r.auditLogs);
      setAttempts(r.loginAttempts);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed loading audit logs', 'err');
    }
  };

  useEffect(() => {
    load('');
  }, []);

  return (
    <div className="space-y-5">
      <AdminCard
        title={lang === 'ar' ? 'سجلات التدقيق غير القابلة للتعديل (Immutable Audit Logs)' : 'Immutable Audit Trail'}
        subtitle={lang === 'ar' ? 'حماية خادمية تمنع التعديل أو الحذف (PUT/PATCH/DELETE = 403 Forbidden)' : 'Append-only log — modification/deletion blocked with HTTP 403'}
        right={
          <div className="flex items-center gap-2 text-xs">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={lang === 'ar' ? 'بحث بالمنفذ، العملية، الهدف...' : 'Filter actor, action, target...'}
              className="px-3 py-1.5 rounded-xl bg-[#07090f] border border-white/15 text-white"
            />
            <button
              onClick={() => load(q)}
              className="px-3.5 py-1.5 rounded-xl bg-purple-600 text-white font-bold"
            >
              {lang === 'ar' ? 'بحث' : 'Search'}
            </button>
          </div>
        }
      >
        <div className="overflow-x-auto rounded-xl border border-white/10 max-h-[420px] overflow-y-auto yos-scroll">
          <table className="w-full text-[11px]">
            <thead className="bg-white/5 text-slate-300 sticky top-0">
              <tr>
                <th className="py-2 px-3 text-start">Time</th>
                <th className="py-2 px-3 text-start">Actor (Role)</th>
                <th className="py-2 px-3 text-start">Action</th>
                <th className="py-2 px-3 text-start">Target</th>
                <th className="py-2 px-3 text-start">Before → After</th>
                <th className="py-2 px-3 text-start">Reason</th>
                <th className="py-2 px-3 text-start">IP</th>
                <th className="py-2 px-3 text-start">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {logs.map((l) => (
                <tr key={l.id} className="hover:bg-white/5">
                  <td className="py-2 px-3 font-mono text-slate-400 whitespace-nowrap">
                    {l.timestamp.slice(0, 19).replace('T', ' ')}
                  </td>
                  <td className="py-2 px-3 font-bold text-white whitespace-nowrap">
                    {l.actorUsername} <span className="text-purple-300">({l.actorRole})</span>
                  </td>
                  <td className="py-2 px-3 font-mono text-blue-300">{l.action}</td>
                  <td className="py-2 px-3 text-slate-200">{l.targetAccount}</td>
                  <td className="py-2 px-3 text-slate-400 max-w-[200px] truncate">
                    {l.beforeValue} → {l.afterValue}
                  </td>
                  <td className="py-2 px-3 text-slate-300 max-w-[180px] truncate">{l.reason}</td>
                  <td className="py-2 px-3 font-mono text-slate-400">{l.ipMasked}</td>
                  <td className="py-2 px-3">
                    <StatusBadge
                      tone={l.result === 'SUCCESS' ? 'emerald' : 'rose'}
                      label={l.result}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AdminCard>

      <AdminCard title={lang === 'ar' ? 'سجل محاولات الدخول' : 'Authentication Attempt Log'}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
          {attempts.map((a) => (
            <div key={a.id} className="p-2.5 rounded-xl bg-[#07090f] border border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {a.success ? (
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5 text-rose-400" />
                )}
                <span className="font-bold text-white">{a.username}</span>
                <span className="text-slate-400">{a.reason}</span>
              </div>
              <span className="font-mono text-slate-400">{a.ipMasked}</span>
            </div>
          ))}
        </div>
      </AdminCard>
    </div>
  );
};
