import React, { useState } from 'react';
import {
  Ban,
  Calendar,
  Check,
  Copy,
  Crown,
  Eye,
  Flag,
  Gem,
  Link2,
  LogOut,
  Newspaper,
  Play,
  Send,
  Star,
  Trophy,
  UserPlus,
  Users,
  Wifi,
} from 'lucide-react';
import { GodAdminPortal } from '../admin/GodAdminPortal';
import { buildDynamicLeaderboardRivals, getRankForPoints, RANK_TIERS, xpForLevel } from '../game/data';
import { t } from '../game/i18n';
import { formatYosGems, PRIME_TIER_STYLE, type PlayerEconomySnapshot } from '../game/primeApi';
import { squadClient, SquadClientState } from '../game/squadClient';
import type { PartnerBadgePublic } from '../game/partnerApi';
import { GoldenYBadge } from './GoldenYBadge';
import { RankBadge } from './RankBadge';
import { exportSaveToCode, importSaveFromCode } from '../game/saveStore';
import { GameModeId, GameSettings, PlayerSave } from '../game/types';

export const RankedScreen: React.FC<{
  save: PlayerSave;
  partnerBadges?: PartnerBadgePublic[];
  onPlayRanked: () => void;
}> = ({ save, partnerBadges = [], onPlayRanked }) => {
  const lang = save.settings.language;
  const currentRank = getRankForPoints(save.rankPoints);
  const currentIdx = RANK_TIERS.findIndex((rt) => rt.id === currentRank.id);
  const nextRank = currentIdx >= 0 && currentIdx < RANK_TIERS.length - 1 ? RANK_TIERS[currentIdx + 1] : null;
  const progressPct = nextRank
    ? Math.max(
        0,
        Math.min(100, Math.round(((save.rankPoints - currentRank.minPoints) / Math.max(1, nextRank.minPoints - currentRank.minPoints)) * 100)),
      )
    : 100;

  const rivals = buildDynamicLeaderboardRivals(save.stats.matchesPlayed);
  const rows = [
    ...rivals,
    {
      name: save.displayName,
      points: save.rankPoints,
      wins: save.stats.wins,
      elims: save.stats.eliminations,
      rank: currentRank.id,
      style: { ar: 'أنت', en: 'You' },
      isHumanLike: false,
      isSelf: true,
    },
  ].sort((a, b) => b.points - a.points);

  return (
    <div className="fixed inset-0 z-20 pt-12 sm:pt-16 pb-2 sm:pb-6 px-2 sm:px-4 md:px-8 flex flex-col pointer-events-none">
      <div className="pointer-events-auto flex-1 max-w-6xl w-full mx-auto rounded-2xl yos-panel-strong flex flex-col overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-purple-300/20">
          <div className="flex items-center gap-3">
            <RankBadge rank={currentRank.id} points={save.rankPoints} size={46} />
            <div>
              <h2 className="font-extrabold text-xl text-white flex flex-wrap items-center gap-1.5">
                <span>{t(lang, 'navRanked')} —</span>
                <span className="inline-flex items-center gap-1.5" style={{ color: currentRank.color }}>
                  <span>{currentRank.name[lang]}</span>
                  {currentRank.id === 'grandmaster' && (
                    <span className="inline-flex items-center gap-0.5 text-amber-300 font-num font-black text-base">
                      <Star className="w-4 h-4 fill-amber-400 text-amber-300 drop-shadow-[0_0_6px_rgba(251,191,36,0.85)]" />
                      <span>{save.grandmasterStars ?? 0}</span>
                    </span>
                  )}
                </span>
              </h2>
              <div className="text-xs font-num text-purple-200 flex items-center gap-2">
                <span>{save.rankPoints.toLocaleString()} RP</span>
                {nextRank ? (
                  <span className="text-slate-300">
                    · {lang === 'ar' ? `التالي: ${nextRank.name.ar} (${nextRank.minPoints} RP)` : `Next: ${nextRank.name.en} (${nextRank.minPoints} RP)`}
                  </span>
                ) : (
                  <span className="text-rose-300 font-bold inline-flex items-center gap-1">
                    <span>· {lang === 'ar' ? 'القمة القصوى: جراند ماستر' : 'Apex Tier: Grandmaster'}</span>
                    <span className="inline-flex items-center gap-0.5 text-amber-300">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-300" />
                      <span>{save.grandmasterStars ?? 0}</span>
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>
          <button onClick={onPlayRanked} className="yos-btn-play px-5 py-2 rounded-xl text-xs font-black">
            {lang === 'ar' ? 'ابدأ مباراة تنافسية' : 'Play Ranked'}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto yos-scroll p-2.5 sm:p-6 space-y-5">
          {/* Progress bar to next rank + Human-Like AI Tier summary */}
          <div className="rounded-xl border border-white/10 bg-[#180733]/90 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-200">
                {lang === 'ar'
                  ? 'تدرّج المنافسين: اللاعبون يتحركون ويبنون ويعالجون أنفسهم كالبشر حسب تصنيفك'
                  : 'Human-Like AI Progression: Opponents build, rotate, peek & heal dynamically with your rank'}
              </span>
              <span className="font-num font-black text-amber-300">{progressPct}%</span>
            </div>
            <div className="h-2.5 rounded-full bg-black/50 overflow-hidden border border-white/10">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${progressPct}%`,
                  background: `linear-gradient(90deg, ${currentRank.color}, ${nextRank?.color ?? '#f43f5e'})`,
                }}
              />
            </div>
          </div>

          {/* 9 Rank Tiers (Bronze -> Grandmaster) */}
          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
            {RANK_TIERS.map((tier) => {
              const active = tier.id === currentRank.id;
              const isGrandmaster = tier.id === 'grandmaster';
              return (
                <div
                  key={tier.id}
                  className={`p-2.5 rounded-xl text-center border transition-all ${
                    active
                      ? 'bg-[#3b1575] border-yellow-300 shadow-[0_0_16px_rgba(250,204,21,0.3)]'
                      : isGrandmaster
                        ? 'bg-gradient-to-b from-[#330b1c] to-[#1a0826] border-rose-400/50'
                        : 'bg-[#1d083b] border-white/10'
                  }`}
                >
                  <RankBadge rank={tier.id} size={42} className="mx-auto mb-1" />
                  <div className="font-extrabold text-xs inline-flex items-center justify-center gap-1" style={{ color: tier.color }}>
                    <span>{tier.name[lang]}</span>
                    {isGrandmaster && active && (
                      <span className="inline-flex items-center gap-0.5 text-amber-300 font-num font-black">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-300" />
                        <span>{save.grandmasterStars ?? 0}</span>
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] font-num text-purple-200/80 mt-0.5">{tier.minPoints}+ RP</div>
                </div>
              );
            })}
          </div>

          {/* Leaderboard */}
          <div>
            <h3 className="font-bold text-sm text-purple-100 mb-3">
              {lang === 'ar' ? 'لوحة المتصدرين وتقدم المنافسين' : 'Season Leaderboard & Rival Progression'}
            </h3>
            <div className="rounded-xl overflow-hidden border border-white/10">
              <table className="w-full text-xs">
                <thead className="bg-white/10 text-purple-200">
                  <tr>
                    <th className="py-2.5 px-3 text-start">#</th>
                    <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'اللاعب' : 'Player'}</th>
                    <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'الرتبة' : 'Rank'}</th>
                    <th className="py-2.5 px-3 text-start hidden sm:table-cell">{lang === 'ar' ? 'أسلوب اللعب' : 'Playstyle'}</th>
                    <th className="py-2.5 px-3 text-end">RP</th>
                    <th className="py-2.5 px-3 text-end">{lang === 'ar' ? 'انتصارات' : 'Wins'}</th>
                    <th className="py-2.5 px-3 text-end">{t(lang, 'elims')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {rows.map((r, i) => {
                    const tier = RANK_TIERS.find((rt) => rt.id === r.rank) ?? RANK_TIERS[0];
                    const isSelf = 'isSelf' in r && r.isSelf;
                    const rowStars =
                      r.rank === 'grandmaster'
                        ? isSelf
                          ? (save.grandmasterStars ?? 0)
                          : ('grandmasterStars' in r ? (r.grandmasterStars ?? 0) : 0)
                        : 0;
                    return (
                      <tr key={r.name} className={isSelf ? 'bg-cyan-500/15 font-bold' : 'hover:bg-white/5'}>
                        <td className="py-2.5 px-3 font-num">{i + 1}</td>
                        <td className="py-2.5 px-3 text-white">
                          <span className="inline-flex items-center gap-1.5">
                            <span>{r.name}</span>
                            {(() => {
                              const b = partnerBadges.find(
                                (x) =>
                                  (isSelf && x.playerId === save.id) ||
                                  x.displayName.toLowerCase() === r.name.toLowerCase(),
                              );
                              return b ? <GoldenYBadge badge={b} lang={lang} size="xs" /> : null;
                            })()}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-bold" style={{ color: tier.color }}>
                          <span className="inline-flex items-center gap-1.5">
                            <RankBadge rank={r.rank} points={r.points} size={22} />
                            <span>{tier.name[lang]}</span>
                            {r.rank === 'grandmaster' && (
                              <span className="inline-flex items-center gap-0.5 text-amber-300 font-num font-black">
                                <Star className="w-3 h-3 fill-amber-400 text-amber-300" />
                                <span>{rowStars}</span>
                              </span>
                            )}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 hidden sm:table-cell text-slate-300">
                          {r.style ? r.style[lang] : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-end font-num text-yellow-300">{r.points.toLocaleString()}</td>
                        <td className="py-2.5 px-3 text-end font-num">{r.wins}</td>
                        <td className="py-2.5 px-3 text-end font-num">{r.elims}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const SquadFriendsScreen: React.FC<{
  save: PlayerSave;
  maxPartySize?: number;
  squadState?: SquadClientState;
  partnerBadges?: PartnerBadgePublic[];
  inviteUrl?: string;
  onInviteFriend: (friendId: string) => void;
  onAcceptRequest: (friendId: string) => void;
  onBlockFriend: (friendId: string) => void;
  onReportPlayer: (name: string) => void;
  onPromoteLeader: (memberId: string) => void;
  onRemoveMember: (memberId: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom?: () => void;
  onToggleReady?: (ready: boolean) => void;
  onStartSquadMatch?: (modeId: GameModeId) => void;
  onSendChat: (text: string) => void;
  onOpenOnlineRooms?: () => void;
  chatSending?: boolean;
  chatError?: string | null;
}> = ({
  save,
  maxPartySize = 4,
  squadState,
  partnerBadges = [],
  inviteUrl,
  onInviteFriend,
  onAcceptRequest,
  onBlockFriend,
  onReportPlayer,
  onPromoteLeader,
  onRemoveMember,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onToggleReady,
  onStartSquadMatch,
  onSendChat,
  onOpenOnlineRooms,
  chatSending = false,
  chatError = null,
}) => {
  const lang = save.settings.language;
  const [roomInput, setRoomInput] = useState('');
  const [chatText, setChatText] = useState('');
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  const liveRoom = squadState?.room ?? null;
  const isHost = Boolean(liveRoom && squadState?.selfId && liveRoom.hostId === squadState.selfId);
  const selfLive = liveRoom?.players.find((p) => p.id === squadState?.selfId) ?? null;
  const squadMode: GameModeId = (
    liveRoom?.modeId === 'duo' ||
    liveRoom?.modeId === 'trio' ||
    liveRoom?.modeId === 'duel_2v2' ||
    liveRoom?.modeId === 'tdm' ||
    liveRoom?.modeId === 'creative'
      ? liveRoom.modeId
      : 'squad'
  ) as GameModeId;
  const activeChat = liveRoom ? liveRoom.chat : save.chatMessages;

  const copyText = async (txt: string, label: string) => {
    if (!txt) return;
    try {
      await navigator.clipboard.writeText(txt);
      setCopiedMsg(label);
      window.setTimeout(() => setCopiedMsg((prev) => (prev === label ? null : prev)), 1800);
    } catch {
      setCopiedMsg(label);
    }
  };

  return (
    <div className="fixed inset-0 z-20 pt-12 sm:pt-16 pb-2 sm:pb-6 px-2 sm:px-4 md:px-8 flex flex-col pointer-events-none">
      <div className="pointer-events-auto flex-1 max-w-6xl w-full mx-auto rounded-2xl yos-panel-strong flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-purple-300/20 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-cyan-300" />
            <h2 className="font-extrabold text-xl text-white">
              {t(lang, 'navSquad')} & {lang === 'ar' ? 'الأصدقاء' : 'Friends'}
            </h2>
          </div>
          <span className="flex items-center gap-1.5 text-xs text-cyan-200/90">
            <Wifi className={`w-3.5 h-3.5 ${squadState?.connected ? 'text-emerald-400' : 'text-amber-300'}`} />
            {liveRoom
              ? lang === 'ar'
                ? `غرفة أونلاين مباشرة (${liveRoom.players.length}/${liveRoom.maxPlayers ?? 4})`
                : `Live Online Room (${liveRoom.players.length}/${liveRoom.maxPlayers ?? 4})`
              : lang === 'ar'
              ? 'أنشئ غرفة أونلاين أو ادخل برمز للّعب مع صديق حقيقي'
              : 'Create or join a live room code to play with a real friend'}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto yos-scroll p-2.5 sm:p-6 grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Live Real Friend Squad + Local Party */}
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-gradient-to-br from-[#271052] to-[#1a0838] border border-cyan-400/35 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="font-black text-sm text-cyan-300 flex items-center gap-1.5">
                  <Wifi className="w-4 h-4" />
                  {lang === 'ar' ? 'سكواد أونلاين مع صديق حقيقي' : 'Real Online Friend Squad'}
                </div>
                {copiedMsg && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                    {copiedMsg}
                  </span>
                )}
              </div>

              {squadState?.lastError && (
                <div className="p-2 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-bold">
                  {squadState.lastError}
                </div>
              )}

              {!liveRoom ? (
                <>
                  <p className="text-[11px] text-purple-200/85 leading-relaxed">
                    {lang === 'ar'
                      ? 'أنشئ غرفة وأرسل الرمز أو رابط الدعوة لصديقك ليفتح اللعبة ويدخل معك في نفس المباراة الحية!'
                      : 'Create a room and share the code or invite link so your friend drops into the same live match with you!'}
                  </p>
                  {onOpenOnlineRooms && (
                    <button
                      onClick={onOpenOnlineRooms}
                      className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0b0e14] text-xs font-black transition"
                    >
                      {lang === 'ar'
                        ? `تصفح الرومات الأونلاين (${squadState?.publicRooms?.length ?? 0})`
                        : `Browse Online Rooms (${squadState?.publicRooms?.length ?? 0})`}
                    </button>
                  )}
                  <button
                    onClick={onCreateRoom}
                    className="w-full py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#120426] text-xs font-black transition"
                  >
                    {lang === 'ar' ? '+ إنشاء غرفة سكواد أونلاين' : '+ Create Live Squad Room'}
                  </button>
                  <div className="flex gap-2">
                    <input
                      value={roomInput}
                      onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                      placeholder={lang === 'ar' ? 'أدخل رمز الغرفة...' : 'Enter room code...'}
                      maxLength={8}
                      className="flex-1 px-3 py-2 rounded-lg bg-[#140529] border border-white/15 text-xs text-white font-num tracking-widest uppercase"
                    />
                    <button
                      onClick={() => {
                        if (roomInput.trim()) onJoinRoom(roomInput.trim());
                        setRoomInput('');
                      }}
                      className="px-3.5 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-xs font-black text-white"
                    >
                      {lang === 'ar' ? 'انضمام' : 'Join'}
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-black/35 border border-cyan-300/25">
                    <div>
                      <div className="text-[10px] text-purple-300">{lang === 'ar' ? 'رمز الغرفة' : 'ROOM CODE'}</div>
                      <div className="font-num font-black text-lg text-yellow-300 tracking-widest">{liveRoom.code}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => copyText(liveRoom.code, lang === 'ar' ? 'تم نسخ الرمز' : 'Code copied')}
                        className="p-2 rounded-lg bg-white/10 hover:bg-cyan-400 hover:text-[#120426] text-white transition"
                        title={lang === 'ar' ? 'نسخ الرمز' : 'Copy Code'}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {inviteUrl && (
                        <button
                          onClick={() => copyText(inviteUrl, lang === 'ar' ? 'تم نسخ الرابط!' : 'Invite link copied!')}
                          className="px-2.5 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#120426] text-[11px] font-black flex items-center gap-1 transition"
                          title={lang === 'ar' ? 'نسخ رابط الدعوة' : 'Copy Invite Link'}
                        >
                          <Link2 className="w-3.5 h-3.5" />
                          {lang === 'ar' ? 'رابط' : 'Invite'}
                        </button>
                      )}
                      {onLeaveRoom && (
                        <button
                          onClick={onLeaveRoom}
                          className="p-2 rounded-lg bg-rose-500/25 hover:bg-rose-500 text-rose-200 hover:text-white transition"
                          title={lang === 'ar' ? 'مغادرة الغرفة' : 'Leave Room'}
                        >
                          <LogOut className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {liveRoom.players.map((p) => (
                      <div key={p.id} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white/8">
                        <div className="flex items-center gap-2 min-w-0">
                          {p.isHost && <Crown className="w-3.5 h-3.5 text-yellow-300 shrink-0" />}
                          <span className="text-xs font-bold text-white truncate">
                            {p.name}
                            {p.id === squadState?.selfId ? (lang === 'ar' ? ' (أنت)' : ' (You)') : ''}
                          </span>
                          <span className="text-[10px] font-num text-purple-300">Lv.{p.level}</span>
                        </div>
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded ${
                            p.ready ? 'bg-emerald-500/25 text-emerald-300' : 'bg-amber-500/20 text-amber-200'
                          }`}
                        >
                          {p.ready ? (lang === 'ar' ? 'جاهز' : 'READY') : lang === 'ar' ? 'انتظار' : 'WAIT'}
                        </span>
                      </div>
                    ))}
                  </div>

                  {isHost ? (
                    <div className="space-y-2 pt-1">
                      <div className="flex flex-wrap gap-1.5">
                        {(['squad', 'clash_squad', 'duo', 'trio', 'duel_2v2', 'tdm', 'creative'] as GameModeId[]).map((mId) => {
                          const labels: Record<string, string> = {
                            squad: 'Squad',
                            clash_squad: 'Clash Squad',
                            duo: 'Duo',
                            trio: 'Trio',
                            duel_2v2: '2v2',
                            tdm: 'TDM',
                            creative: 'Creative',
                          };
                          const active = squadMode === mId;
                          return (
                            <button
                              key={mId}
                              onClick={() => squadClient.setMode(mId)}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition ${
                                active
                                  ? 'bg-cyan-400 text-[#120426]'
                                  : 'bg-white/10 hover:bg-white/20 text-purple-100'
                              }`}
                            >
                              {labels[mId]}
                            </button>
                          );
                        })}
                      </div>
                      <button
                        onClick={() => onStartSquadMatch?.(squadMode)}
                        className="w-full py-2.5 rounded-xl yos-btn-play text-xs font-black flex items-center justify-center gap-2"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        {lang === 'ar'
                          ? `ابدأ مباراة السكواد (${liveRoom.players.length}/${liveRoom.maxPlayers ?? 4})`
                          : `Start Squad Match (${liveRoom.players.length}/${liveRoom.maxPlayers ?? 4})`}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2 pt-1">
                      <div className="text-[11px] text-center text-cyan-200 font-bold">
                        {lang === 'ar' ? `الطور المختار: ${squadMode.toUpperCase()}` : `Selected Mode: ${squadMode.toUpperCase()}`}
                      </div>
                      <button
                        onClick={() => onToggleReady?.(!(selfLive?.ready ?? false))}
                        className={`w-full py-2.5 rounded-xl text-xs font-black transition ${
                          selfLive?.ready
                            ? 'bg-emerald-500 text-[#052e16]'
                            : 'bg-yellow-400 hover:bg-yellow-300 text-[#16072b]'
                        }`}
                      >
                        {selfLive?.ready
                          ? lang === 'ar'
                            ? '✓ جاهز — بانتظار القائد يبدأ'
                            : '✓ Ready — Waiting for Host'
                          : lang === 'ar'
                          ? 'اضغط هنا عندما تكون جاهزاً'
                          : 'Click to Ready Up'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Local Party Members */}
            <div className="p-4 rounded-xl bg-[#220b45] border border-white/10 space-y-2.5">
              <div className="font-bold text-sm text-white">
                {lang === 'ar' ? `الفريق المحلي / البوتات (${save.partyMembers.length}/${maxPartySize})` : `Local Party / Bots (${save.partyMembers.length}/${maxPartySize})`}
              </div>
              {save.partyMembers.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-white/5">
                  <div className="flex items-center gap-2 min-w-0">
                    {m.isLeader && <Crown className="w-4 h-4 text-yellow-300 shrink-0" />}
                    <span className={`text-xs font-bold truncate ${m.id === 'owner_sq_m10' ? 'text-amber-200' : 'text-white'}`}>{m.name}</span>
                    {m.id === 'owner_sq_simo' && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/40 text-[9px] font-black text-emerald-200 shrink-0">
                        {lang === 'ar' ? 'رفايف · آلة الإنعاش' : 'REVIVE'}
                      </span>
                    )}
                    {(m.id === 'owner_sq_abu_refai' || m.id === 'owner_sq_white444') && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-500/25 border border-rose-400/40 text-[9px] font-black text-rose-200 shrink-0">
                        {lang === 'ar' ? 'هجوم خارق' : 'ASSAULT'}
                      </span>
                    )}
                    {m.id === 'owner_sq_m10' && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/25 border border-amber-400/50 text-[9px] font-black text-amber-200 shrink-0">
                        {lang === 'ar' ? 'هجوم 60%' : 'ASSAULT 60%'}
                      </span>
                    )}
                  </div>
                  {m.id !== 'self' && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => onPromoteLeader(m.id)}
                        className="px-2 py-1 rounded bg-white/10 hover:bg-yellow-400 hover:text-[#16072b] text-[10px] font-bold"
                        title="Promote Leader"
                      >
                        <Crown className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => onRemoveMember(m.id)}
                        className="px-2 py-1 rounded bg-rose-500/20 text-rose-300 text-[10px] font-bold"
                      >
                        ×
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Friends List */}
          <div className="p-4 rounded-xl bg-[#220b45] border border-white/10 space-y-2.5">
            <div className="font-bold text-sm text-white mb-2">
              {lang === 'ar' ? 'قائمة الأصدقاء والطلبات' : 'Friends & Requests'}
            </div>
            {save.friends.map((f) => (
              <div key={f.id} className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-white/6">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                    <span className="truncate">{f.name}</span>
                    {(() => {
                      const b = partnerBadges.find(
                        (x) => x.playerId === f.id || x.displayName.toLowerCase() === f.name.toLowerCase(),
                      );
                      return b ? <GoldenYBadge badge={b} lang={lang} size="xs" /> : null;
                    })()}
                  </div>
                  <div className="text-[10px] text-purple-200/80">
                    Lv.{f.level} · {f.isBlocked ? (lang === 'ar' ? 'محظور' : 'Blocked') : f.status}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {f.isRequest ? (
                    <button
                      onClick={() => onAcceptRequest(f.id)}
                      className="px-2 py-1 rounded bg-emerald-500 text-[#052e16] text-[10px] font-bold"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  ) : !f.isBlocked ? (
                    <button
                      onClick={() => onInviteFriend(f.id)}
                      className="px-2 py-1 rounded bg-cyan-400 text-[#120426] text-[10px] font-bold"
                      title="Invite"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                    </button>
                  ) : null}
                  <button
                    onClick={() => onBlockFriend(f.id)}
                    className="p-1 rounded bg-white/10 hover:bg-rose-500/40 text-purple-200"
                    title="Block"
                  >
                    <Ban className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => onReportPlayer(f.name)}
                    className="p-1 rounded bg-white/10 hover:bg-amber-500/40 text-amber-300"
                    title="Report"
                  >
                    <Flag className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Safe Moderated Chat */}
          <div className="p-4 rounded-xl bg-[#220b45] border border-white/10 flex flex-col h-[380px] lg:h-auto">
            <div className="font-bold text-sm text-white mb-2">
              {lang === 'ar' ? 'دردشة الفريق الآمنة' : 'Moderated Squad Chat'}
            </div>
            <div className="flex-1 overflow-y-auto yos-scroll space-y-2 mb-3">
              {activeChat.map((m) => (
                <div key={m.id} className="p-2 rounded-lg bg-white/5 text-xs">
                  <span className={`inline-flex items-center gap-1 font-bold ${m.system ? 'text-yellow-300' : 'text-cyan-300'}`}>
                    {(() => {
                      const b = partnerBadges.find(
                        (x) => x.displayName.toLowerCase() === m.sender.toLowerCase(),
                      );
                      return b ? <GoldenYBadge badge={b} lang={lang} size="xs" /> : null;
                    })()}
                    <span>{m.sender}: </span>
                  </span>
                  <span className="text-purple-100">{m.text}</span>
                </div>
              ))}
              {chatSending && (
                <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-400/25 text-xs text-amber-200">
                  {lang === 'ar' ? 'الفريق يكتب رداً...' : 'Squad is replying...'}
                </div>
              )}
              {chatError && (
                <div className="p-2 rounded-lg bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200">
                  {chatError}
                </div>
              )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!chatText.trim() || chatSending) return;
                onSendChat(chatText);
                setChatText('');
              }}
              className="flex gap-2"
            >
              <input
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                disabled={chatSending}
                placeholder={lang === 'ar' ? 'كلّم فريقك بأي شيء...' : 'Send a message...'}
                className="flex-1 px-3 py-2 rounded-lg bg-[#140529] border border-white/15 text-xs text-white disabled:opacity-50"
              />
              <button type="submit" disabled={chatSending} className="p-2 rounded-lg bg-yellow-400 disabled:opacity-50 text-[#16072b]">
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export const EventsNewsScreen: React.FC<{
  save: PlayerSave;
  tab: 'events' | 'news';
  onLaunchMode: (modeId: GameModeId) => void;
}> = ({ save, tab, onLaunchMode }) => {
  const lang = save.settings.language;
  return (
    <div className="fixed inset-0 z-20 pt-12 sm:pt-16 pb-2 sm:pb-6 px-2 sm:px-4 md:px-8 flex flex-col pointer-events-none">
      <div className="pointer-events-auto flex-1 max-w-5xl w-full mx-auto rounded-2xl yos-panel-strong flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-purple-300/20 flex items-center gap-2">
          {tab === 'events' ? <Calendar className="w-5 h-5 text-yellow-300" /> : <Newspaper className="w-5 h-5 text-cyan-300" />}
          <h2 className="font-extrabold text-xl text-white">
            {tab === 'events' ? t(lang, 'navEvents') : t(lang, 'navNews')}
          </h2>
        </div>

        <div className="flex-1 overflow-y-auto yos-scroll p-2.5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          {tab === 'events'
            ? save.eventOverrides.map((ev) => (
                <div key={ev.id} className="p-5 rounded-xl bg-[#220b45] border border-white/15 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold mb-1" style={{ color: ev.accent }}>
                      {ev.endsIn[lang]}
                    </div>
                    <h3 className="font-extrabold text-lg text-white">{ev.title[lang]}</h3>
                    <p className="text-xs text-purple-200/85 mt-1 leading-relaxed">{ev.description[lang]}</p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                    <span className="text-xs font-num font-bold text-yellow-300">
                      +{ev.rewardXp} XP · +{ev.rewardCoins} YOS
                    </span>
                    <button
                      onClick={() => onLaunchMode(ev.modeId)}
                      className="yos-btn-play px-4 py-1.5 rounded-lg text-xs font-black"
                    >
                      {t(lang, 'playBtn')}
                    </button>
                  </div>
                </div>
              ))
            : save.newsOverrides.map((n) => (
                <div key={n.id} className="p-5 rounded-xl bg-[#220b45] border border-white/15 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span style={{ color: n.accent }}>{n.tag[lang]}</span>
                    <span className="font-num text-purple-200/75">{n.date}</span>
                  </div>
                  <h3 className="font-extrabold text-lg text-white">{n.title[lang]}</h3>
                  <p className="text-xs text-purple-200/85 leading-relaxed">{n.summary[lang]}</p>
                </div>
              ))}
        </div>
      </div>
    </div>
  );
};

export const TournamentsScreen: React.FC<{
  save: PlayerSave;
  onPlayMode: (modeId: GameModeId) => void;
  onSpectateMode?: (modeId: GameModeId) => void;
}> = ({ save, onPlayMode, onSpectateMode }) => {
  const lang = save.settings.language;
  const [selectedMatchId, setSelectedMatchId] = useState<string>('match_1');
  const [commentaryIdx, setCommentaryIdx] = useState(0);

  const tournaments = [
    {
      id: 'match_1',
      title: { ar: 'بطولة كلاش سكواد الكبرى (4v4) — النهائي', en: 'Clash Squad Pro 4v4 Grand Finals' },
      modeId: 'clash_squad' as GameModeId,
      mode: { ar: 'كلاش سكواد (Clash Squad 4v4)', en: 'Clash Squad (4v4)' },
      status: { ar: 'مباشر الآن 🔴', en: 'LIVE NOW 🔴' },
      viewers: '198,400',
      botA: 'CHRONO_SQUAD (فريق الأزرق)',
      botB: 'OMEGA_STRIKE (فريق الأحمر)',
      score: '3 - 2',
      accent: '#f97316',
    },
    {
      id: 'match_2',
      title: { ar: 'بطولة كأس العالم للروبوتات — النهائي الكبير', en: 'Robots World Cup Pro Grand Finals' },
      modeId: 'time_heist' as GameModeId,
      mode: { ar: 'طور الزمن الكوني (Time Heist)', en: 'Time Heist Pro Mode' },
      status: { ar: 'مباشر الآن 🔴', en: 'LIVE NOW 🔴' },
      viewers: '142,580',
      botA: 'CHRONO_GOD_PRO (بناء خارق)',
      botB: 'OMEGA_VOID_BOT (سرعة 200 هيرتز)',
      score: '14 - 12',
      accent: '#06b6d4',
    },
    {
      id: 'match_3',
      title: { ar: '🛑 بطولة طور لا تسرع (Chrono Tactical)', en: '🛑 Chrono Slow-Mo Tactical Cup' },
      modeId: 'chrono_tactical' as GameModeId,
      mode: { ar: 'طور لا تسرع (Chrono Tactical)', en: 'Chrono Slow-Mo Tactical' },
      status: { ar: 'مباشر الآن 🔴', en: 'LIVE NOW 🔴' },
      viewers: '118,200',
      botA: 'MATRIX_BOT_1 (زمن متباطئ)',
      botB: 'TACTICAL_TITAN (تصويب دقيق)',
      score: '9 - 8',
      accent: '#eab308',
    },
    {
      id: 'match_4',
      title: { ar: 'دوري أساطير البناء السريع', en: 'Speed Build Masters Cup #3' },
      modeId: 'box_fights' as GameModeId,
      mode: { ar: 'بوكس فايت احترافي', en: 'Pro Box Fights Arena' },
      status: { ar: 'مباشر الآن 🔴', en: 'LIVE NOW 🔴' },
      viewers: '89,400',
      botA: 'NINJA_BOT_99 (تعديل 0ms)',
      botB: 'FROZEN_TITAN (دفاع محصن)',
      score: '8 - 7',
      accent: '#f97316',
    },
  ];

  const arabicCommentaryFeed = [
    'يا سلام على سرعة البناء! الروبوت CHRONO_GOD_PRO يبني 3 طبقات High Ground في أقل من ثانية!',
    'في طور لا تسرع: التركيز والتصويب التكتيكي البطيء يصنع الفارق الحقيقي!',
    'تعديل خيالي للجدار (Edit) وباغت الخصم بطلقة شوتغن رأسية دقيقة للغاية!',
    'الروبوت OMEGA_VOID_BOT يفعل درع الكرونو الزمني لامتصاص الضرر والهجوم المضاد السريع!',
    'اشتباك ناري داخل معبد الزمن! تبادل تعديل الجدران ووضع السلالم باحترافية مرعبة!',
    'ما هذا اللعب الاسطوري؟ الروبوتات تلعب كأنها بمستوى بطولة عالمية حقيقية 200 هيرتز!',
  ];

  const activeMatch = tournaments.find((m) => m.id === selectedMatchId) ?? tournaments[0];

  return (
    <div className="fixed inset-0 z-20 pt-12 sm:pt-16 pb-2 sm:pb-6 px-2 sm:px-4 md:px-8 flex flex-col pointer-events-none">
      <div className="pointer-events-auto flex-1 max-w-6xl w-full mx-auto rounded-2xl yos-panel-strong flex flex-col overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 border-b border-purple-300/20 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-6 h-6 text-yellow-300 animate-pulse shrink-0" />
            <div>
              <h2 className="font-extrabold text-lg sm:text-xl text-white">
                {lang === 'ar' ? '🏆 بطولات الروبوتات المحترفين (صعب جداً)' : '🏆 Pro Bot Tournaments (Hard AI)'}
              </h2>
              <p className="text-xs text-purple-200/80">
                {lang === 'ar'
                  ? 'روبوتات محترفة بأسلحة أسطورية وبناء لا نهائي ∞ — شاهد البث المباشر 3D أو ادخل التحدي!'
                  : 'Pro bots with mythic weapons & infinite building ∞ — spectate live in 3D or play!'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onSpectateMode && (
              <button
                onClick={() => onSpectateMode(activeMatch.modeId)}
                className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-[#07121e] text-xs sm:text-sm font-black flex items-center gap-2 shadow-lg transition-colors"
              >
                <Eye className="w-4 h-4" />
                {lang === 'ar' ? '👁️ مشاهدة مباشرة (3D)' : '👁️ Spectate Live (3D)'}
              </button>
            )}
            <button
              onClick={() => onPlayMode(activeMatch.modeId)}
              className="yos-btn-play px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 shadow-xl"
            >
              <Play className="w-4 h-4 fill-current" />
              {lang === 'ar' ? '🎮 لعب ضد المحترفين' : '🎮 Play vs Pros'}
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto yos-scroll p-2.5 sm:p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-3">
            <div className="text-xs font-bold text-cyan-300 uppercase tracking-wider">
              {lang === 'ar' ? 'البطولات النشطة' : 'Active Tournaments'}
            </div>
            {tournaments.map((m) => (
              <button
                key={m.id}
                onClick={() => setSelectedMatchId(m.id)}
                className={`w-full text-start p-4 rounded-xl border transition-all flex flex-col gap-2 ${
                  selectedMatchId === m.id
                    ? 'bg-[#31104e] border-cyan-400 shadow-lg scale-[1.01]'
                    : 'bg-[#1b0838] border-white/10 hover:border-white/30'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-cyan-300">{m.mode[lang]}</span>
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-num font-extrabold animate-pulse">
                    {m.status[lang]}
                  </span>
                </div>
                <div className="font-extrabold text-sm text-white leading-snug">{m.title[lang]}</div>
                <div className="flex items-center justify-between text-[11px] text-purple-200/80 pt-1 border-t border-white/10">
                  <span className="font-bold text-yellow-300">{m.botA} vs {m.botB}</span>
                  <span className="flex items-center gap-1 font-num"><Eye className="w-3 h-3" /> {m.viewers}</span>
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-2 flex flex-col gap-4">
            <div className="relative rounded-2xl overflow-hidden bg-black border-2 border-cyan-400/40 shadow-2xl aspect-video flex flex-col items-center justify-center p-6">
              <div className="absolute inset-0 bg-gradient-to-br from-[#120524] via-[#0b1021] to-[#020617] opacity-95 flex flex-col items-center justify-center p-6 text-center">
                <div className="absolute top-4 left-4 flex items-center gap-2 px-3 py-1 rounded-full bg-rose-600/80 text-white text-xs font-bold animate-pulse">
                  <span>🔴 {lang === 'ar' ? 'بث مباشر عالي الدقة (200 Hz AI)' : 'LIVE 200 Hz AI Stream'}</span>
                </div>
                <div className="absolute top-4 right-4 flex items-center gap-2 px-3 py-1 rounded-full bg-black/60 border border-white/20 text-cyan-300 text-xs font-num font-bold">
                  <Eye className="w-3.5 h-3.5" /> {activeMatch.viewers} {lang === 'ar' ? 'مشاهد' : 'Viewers'}
                </div>

                <div className="max-w-md w-full space-y-4 my-auto">
                  <div className="inline-block px-3 py-1 rounded-lg bg-cyan-500/20 text-cyan-300 text-xs font-bold border border-cyan-400/40">
                    {activeMatch.title[lang]}
                  </div>

                  <div className="flex items-center justify-around gap-4 py-4 rounded-xl bg-white/8 border border-white/10">
                    <div className="text-center">
                      <div className="font-extrabold text-sm text-cyan-300">{activeMatch.botA}</div>
                      <div className="font-num font-black text-3xl text-white mt-1">14</div>
                    </div>
                    <div className="font-num font-black text-2xl text-yellow-400">VS</div>
                    <div className="text-center">
                      <div className="font-extrabold text-sm text-rose-300">{activeMatch.botB}</div>
                      <div className="font-num font-black text-3xl text-white mt-1">12</div>
                    </div>
                  </div>

                  <div className="text-xs font-bold text-amber-300">
                    🔥 {lang === 'ar' ? 'صعوبة: محترف جداً (بناء لا نهائي ∞ + دروع + هيدشوت)' : 'Difficulty: PRO HARD (∞ Infinite Build + Shields + Crits)'}
                  </div>
                  {onSpectateMode && (
                    <div className="pt-1 flex justify-center">
                      <button
                        onClick={() => onSpectateMode(activeMatch.modeId)}
                        className="px-5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#07121e] text-xs font-black flex items-center gap-2 shadow-xl transition-transform hover:scale-105"
                      >
                        <Eye className="w-4 h-4" />
                        {lang === 'ar' ? 'دخول وضع المشاهدة الحي 3D' : 'Enter Live 3D Spectate'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-xl p-4 bg-[#1e0a38] border border-cyan-400/30 flex flex-col gap-2.5 shadow-lg">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-extrabold text-yellow-300">
                  <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 animate-ping" />
                  {lang === 'ar' ? '🎙️ تعليق صوتي ومكتوب مباشر (باللغة العربية)' : '🎙️ Live Arabic Commentary'}
                </span>
                <span className="text-[10px] font-num text-purple-200/75">
                  {lang === 'ar' ? 'المعلق: كابتن يوسف (YosPro Caster)' : 'Caster: Captain Yos (YosPro Caster)'}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-black/40 border border-white/10 text-white text-sm font-semibold leading-relaxed">
                "{arabicCommentaryFeed[commentaryIdx % arabicCommentaryFeed.length]}"
              </div>
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setCommentaryIdx((i) => (i + 1) % arabicCommentaryFeed.length)}
                  className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-[#0b0e14] text-xs font-black transition-colors"
                >
                  {lang === 'ar' ? '💬 تعليق تالي حماسي' : '💬 Next Comment'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ProfileScreen: React.FC<{
  save: PlayerSave;
  cloudUserEmail: string | null;
  cloudPhotoUrl: string | null;
  cloudStatus: 'idle' | 'saving' | 'saved' | 'error';
  lastCloudSaveAt: string | null;
  onUpdateName: (name: string) => void;
  onGoogleSignIn: () => void;
  onCloudSignOut: () => void;
  onManualCloudSave: () => void;
  onLoadFromCloud: () => void;
  primeSnapshot?: PlayerEconomySnapshot | null;
  partnerBadge?: PartnerBadgePublic | null;
  onOpenPrime?: () => void;
  onOpenPartners?: () => void;
}> = ({
  save,
  cloudUserEmail,
  cloudPhotoUrl,
  cloudStatus,
  lastCloudSaveAt,
  onUpdateName,
  onGoogleSignIn,
  onCloudSignOut,
  onManualCloudSave,
  onLoadFromCloud,
  primeSnapshot = null,
  partnerBadge = null,
  onOpenPrime,
  onOpenPartners,
}) => {
  const lang = save.settings.language;
  const [nameInput, setNameInput] = useState(save.displayName);
  const rank = getRankForPoints(save.rankPoints);
  const accuracy =
    save.stats.shotsFired > 0 ? Math.round((save.stats.shotsHit / save.stats.shotsFired) * 100) : 0;
  const nextXp = xpForLevel(save.level);
  const activeTierId =
    primeSnapshot?.membership?.status === 'active' ? primeSnapshot.membership.tierId : null;
  const tierStyle = activeTierId ? PRIME_TIER_STYLE[activeTierId] : null;

  return (
    <div className="fixed inset-0 z-20 pt-12 sm:pt-16 pb-2 sm:pb-6 px-2 sm:px-4 md:px-8 flex flex-col pointer-events-none">
      <div
        className={`pointer-events-auto flex-1 max-w-5xl w-full mx-auto rounded-2xl yos-panel-strong flex flex-col overflow-hidden ${
          tierStyle ? `border-2 ${tierStyle.border}` : ''
        }`}
      >
        <div
          className={`px-6 py-4 border-b border-purple-300/20 flex flex-wrap items-center justify-between gap-2 ${
            tierStyle ? `bg-gradient-to-r ${tierStyle.glow}` : ''
          }`}
        >
          <div className="flex items-center gap-3">
            {cloudPhotoUrl && (
              <img
                src={cloudPhotoUrl}
                alt={save.displayName}
                className={`w-11 h-11 rounded-full object-cover ${
                  tierStyle ? `border-2 ${tierStyle.border}` : 'border border-sky-400/50'
                }`}
              />
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-extrabold text-xl text-white">{save.displayName}</h2>
                {partnerBadge && <GoldenYBadge badge={partnerBadge} lang={lang} size="sm" showLabel />}
                {activeTierId && tierStyle && (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black tracking-wide ${tierStyle.badgeBg} ${tierStyle.badgeText}`}
                  >
                    <Crown className="w-3 h-3" />
                    {tierStyle.label}
                  </span>
                )}
              </div>
              <p className="text-xs text-purple-200/80 flex flex-wrap items-center gap-1.5">
                <span>
                  {t(lang, 'level')} {save.level} · {save.xp}/{nextXp} XP ·
                </span>
                <RankBadge rank={rank.id} points={save.rankPoints} size={20} />
                <span style={{ color: rank.color }} className="font-bold">
                  {rank.name[lang]}
                </span>
                {rank.id === 'grandmaster' && (
                  <span className="inline-flex items-center gap-0.5 text-amber-300 font-num font-black">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-300" />
                    <span>{save.grandmasterStars ?? 0}</span>
                  </span>
                )}
                <span>({save.rankPoints} RP)</span>
                <span className="ms-2 font-mono text-[10px] text-slate-400">ID: {save.id}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {onOpenPartners && partnerBadge && (
              <button
                onClick={onOpenPartners}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gradient-to-r from-amber-500/20 to-purple-600/20 border border-amber-400/50 hover:border-amber-300 text-xs font-black text-amber-200"
              >
                {lang === 'ar' ? 'برنامج الشركاء' : 'Partners'}
              </button>
            )}
            {onOpenPrime && (
              <button
                onClick={onOpenPrime}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gradient-to-r from-[#1f103d] to-[#121f3d] border border-purple-400/50 hover:border-amber-300 text-xs font-black text-white"
              >
                <Gem className="w-3.5 h-3.5 text-cyan-300" />
                {formatYosGems(primeSnapshot?.wallet.balance ?? 0, primeSnapshot?.wallet.infinite)}
              </button>
            )}
            <span className="text-xs font-bold text-cyan-300">
              {cloudUserEmail ? save.displayName : t(lang, 'guestAccount')}
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto yos-scroll p-2.5 sm:p-6 space-y-6">
          {/* YOS PRIME Membership & Gems Status Card */}
          <div
            className={`p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r ${
              tierStyle
                ? `${tierStyle.glow} bg-[#120d1f] ${tierStyle.border}`
                : 'from-[#140e29] to-[#0e1424] border-amber-400/30'
            }`}
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-black text-amber-300">
                <Crown className="w-4 h-4" />
                {activeTierId && tierStyle
                  ? tierStyle.label
                  : lang === 'ar'
                    ? 'عضوية YOS PRIME غير مفعّلة'
                    : 'YOS PRIME Not Active'}
              </div>
              <div className="text-xs text-slate-200/85">
                {activeTierId && primeSnapshot?.membership
                  ? lang === 'ar'
                    ? `نشطة لمدة ${primeSnapshot.daysRemaining} يوم متبقي · تنتهي ${primeSnapshot.membership.expiresAt.slice(0, 10)}`
                    : `Active · ${primeSnapshot.daysRemaining} days left · Expires ${primeSnapshot.membership.expiresAt.slice(0, 10)}`
                  : lang === 'ar'
                    ? 'اشترك للحصول على سكنات حصرية، إطار ذهبي/كريستالي، وجواهر YOS GEMS شهرية.'
                    : 'Unlock exclusive skins, gilded frames, and monthly YOS GEMS stipends.'}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-purple-200 font-bold pt-0.5">
                <span className="flex items-center gap-1">
                  <Gem className="w-3.5 h-3.5 text-cyan-300" />
                  {formatYosGems(primeSnapshot?.wallet.balance ?? 0, primeSnapshot?.wallet.infinite)} YOS GEMS
                </span>
                <span>
                  {lang === 'ar' ? 'المشتريات/الجوائز:' : 'Unlocked:'}{' '}
                  {primeSnapshot?.unlockedCosmetics.length ?? 0}
                </span>
              </div>
            </div>
            {onOpenPrime && (
              <button
                onClick={onOpenPrime}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-slate-950 text-xs font-black shadow-lg hover:brightness-110"
              >
                {activeTierId
                  ? lang === 'ar'
                    ? 'إدارة PRIME والمحفظة'
                    : 'Manage PRIME & Wallet'
                  : lang === 'ar'
                    ? 'اشترك في PRIME'
                    : 'JOIN PRIME'}
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[#220b45] border border-white/10 space-y-2.5">
              <div className="text-xs font-bold text-purple-200">{lang === 'ar' ? 'تغيير اسم اللاعب' : 'Player Display Name'}</div>
              <div className="flex gap-2">
                <input
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="flex-1 px-3 py-1.5 rounded-lg bg-[#140529] border border-white/15 text-xs text-white"
                />
                <button
                  onClick={() => nameInput.trim() && onUpdateName(nameInput.trim().slice(0, 18))}
                  className="px-4 py-1.5 rounded-lg bg-cyan-400 text-[#120426] text-xs font-bold"
                >
                  {lang === 'ar' ? 'حفظ' : 'Save'}
                </button>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#220b45] border border-sky-400/25 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-purple-200">
                <span>{lang === 'ar' ? 'الحفظ السحابي وتسجيل الدخول' : 'Cloud Save & Account Login'}</span>
                {cloudUserEmail && (
                  <span className={cloudStatus === 'saved' ? 'text-emerald-300' : cloudStatus === 'error' ? 'text-rose-300' : 'text-sky-300'}>
                    {cloudStatus === 'saving'
                      ? lang === 'ar' ? 'جاري الحفظ...' : 'Saving...'
                      : cloudStatus === 'saved'
                        ? lang === 'ar' ? 'محفوظ سحابياً' : 'Synced'
                        : cloudStatus === 'error'
                          ? lang === 'ar' ? 'خطأ بالحفظ' : 'Save Error'
                          : lang === 'ar' ? 'متصل' : 'Connected'}
                  </span>
                )}
              </div>

              {cloudUserEmail ? (
                <div className="space-y-2">
                  <div className="text-[11px] text-slate-300 truncate">
                    {save.displayName} · {lang === 'ar' ? 'حساب سحابي مربوط' : 'Linked Cloud Account'}
                    {lastCloudSaveAt && (
                      <span className="ms-2 text-slate-400 font-mono">
                        ({lastCloudSaveAt.slice(11, 19)})
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      disabled={cloudStatus === 'saving'}
                      onClick={onManualCloudSave}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-[#0b131e] text-xs font-black disabled:opacity-50"
                    >
                      {lang === 'ar' ? 'حفظ الآن' : 'Save Now'}
                    </button>
                    <button
                      disabled={cloudStatus === 'saving'}
                      onClick={onLoadFromCloud}
                      className="px-3.5 py-1.5 rounded-lg bg-sky-500/25 border border-sky-400/40 text-sky-200 text-xs font-bold disabled:opacity-50"
                    >
                      {lang === 'ar' ? 'استرجاع من السحابة' : 'Load Cloud Save'}
                    </button>
                    <button
                      onClick={onCloudSignOut}
                      className="px-3.5 py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/35 text-rose-200 text-xs font-bold ms-auto"
                    >
                      {lang === 'ar' ? 'تسجيل خروج' : 'Sign Out'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-purple-100/80">
                    {lang === 'ar'
                      ? 'سجّل الدخول بحساب Google لحفظ مستواك وعملاتك وسكناتك تلقائيًا.'
                      : 'Sign in with Google to save level, coins, skins, and stats across devices.'}
                  </span>
                  <button
                    onClick={onGoogleSignIn}
                    className="px-4 py-2 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-[#120426] text-xs font-black shrink-0"
                  >
                    {lang === 'ar' ? 'تسجيل الدخول بـ Google' : 'Sign in with Google'}
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              [lang === 'ar' ? 'المباريات' : 'Matches', save.stats.matchesPlayed],
              [lang === 'ar' ? 'الانتصارات' : 'Wins', save.stats.wins],
              [t(lang, 'elims'), save.stats.eliminations],
              [t(lang, 'headshots'), save.stats.headshots],
              [lang === 'ar' ? 'دقة التصويب' : 'Accuracy', `${accuracy}%`],
              [lang === 'ar' ? 'مبانٍ' : 'Builds', save.stats.buildsPlaced],
              [lang === 'ar' ? 'تعديلات' : 'Edits', save.stats.editsMade],
              [lang === 'ar' ? 'أفضل نتيجة تدريب' : 'Best Training', save.stats.trainingBestScore],
            ].map(([label, val]) => (
              <div key={String(label)} className="p-3.5 rounded-xl bg-[#200942] border border-white/10">
                <div className="text-[11px] text-purple-200/80">{label}</div>
                <div className="font-num font-black text-xl text-white mt-0.5">{val}</div>
              </div>
            ))}
          </div>

          <div className="p-4 rounded-xl bg-[#200942] border border-white/10 space-y-2">
            <div className="font-bold text-sm text-white">{lang === 'ar' ? 'سجل المكافآت' : 'Reward History'}</div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto yos-scroll">
              {save.rewardLog.map((rw) => (
                <div key={rw.id} className="flex items-center justify-between text-xs py-1 border-b border-white/5">
                  <span className="text-purple-100">{rw.text[lang]}</span>
                  <span className="font-num font-bold text-yellow-300">
                    {rw.xp > 0 ? `+${rw.xp} XP ` : ''}
                    {rw.coins !== 0 ? `${rw.coins > 0 ? '+' : ''}${rw.coins} YOS` : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const SettingsScreen: React.FC<{
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onResetSave: () => void;
  cloudUserEmail?: string | null;
  onGoogleSignIn?: () => void;
  onCloudSignOut?: () => void;
  isLocalTestEnv?: boolean;
  onTriggerLocalTestBan?: (banType: 'temporary' | 'permanent') => void;
  save?: PlayerSave;
  onImportSave?: (imported: PlayerSave) => void;
  onToast?: (msg: string) => void;
}> = ({
  settings,
  onChange,
  onResetSave,
  cloudUserEmail,
  onGoogleSignIn,
  onCloudSignOut,
  isLocalTestEnv,
  onTriggerLocalTestBan,
  save,
  onImportSave,
  onToast,
}) => {
  const lang = settings.language;
  const set = <K extends keyof GameSettings>(k: K, v: GameSettings[K]) => onChange({ ...settings, [k]: v });
  const [importCodeInput, setImportCodeInput] = useState('');
  const [showImportBox, setShowImportBox] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  return (
    <div className="fixed inset-0 z-20 pt-12 sm:pt-16 pb-2 sm:pb-6 px-2 sm:px-4 md:px-8 flex flex-col pointer-events-none">
      <div className="pointer-events-auto flex-1 max-w-4xl w-full mx-auto rounded-2xl yos-panel-strong flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-purple-300/20">
          <h2 className="font-extrabold text-xl text-white">{t(lang, 'navSettings')}</h2>
        </div>

        <div className="flex-1 overflow-y-auto yos-scroll p-2.5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
          {/* Account & Sign Out Card */}
          <div className="md:col-span-2 p-4 rounded-xl bg-[#220b45] border border-purple-400/35 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-bold text-sm text-white">
                {lang === 'ar' ? 'الحساب والجلسة' : 'Account & Session'}
              </div>
              <div className="text-purple-200/85 mt-0.5 truncate">
                {cloudUserEmail
                  ? lang === 'ar'
                    ? `مسجّل الدخول حالياً: ${cloudUserEmail}`
                    : `Signed in as: ${cloudUserEmail}`
                  : lang === 'ar'
                    ? 'تلعب حالياً بحساب ضيف (محفوظ محلياً).'
                    : 'Playing as guest (saved locally).'}
              </div>
            </div>
            {cloudUserEmail ? (
              onCloudSignOut && (
                <button
                  onClick={onCloudSignOut}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/45 text-rose-200 font-bold transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'تسجيل خروج' : 'Sign Out'}</span>
                </button>
              )
            ) : (
              onGoogleSignIn && (
                <button
                  onClick={onGoogleSignIn}
                  className="px-4 py-2 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-[#120426] font-black transition-colors"
                >
                  {lang === 'ar' ? 'تسجيل الدخول بـ Google' : 'Sign in with Google'}
                </button>
              )
            )}
          </div>

          {/* Cross-Device / Desktop Account Sync Card */}
          {save && (
            <div className="md:col-span-2 p-4 rounded-xl bg-gradient-to-r from-amber-500/15 via-purple-500/15 to-sky-500/15 border border-amber-400/40 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-extrabold text-sm text-amber-300 flex items-center gap-1.5">
                    <Link2 className="w-4 h-4 text-amber-300" />
                    <span>
                      {lang === 'ar'
                        ? 'مزامنة ونقل الحساب بين المتصفح وتطبيق الكمبيوتر (EXE)'
                        : 'Sync Account between Web and Desktop App (EXE)'}
                    </span>
                  </div>
                  <div className="text-purple-200/90 text-[11px] mt-0.5">
                    {lang === 'ar'
                      ? 'انسخ كود حسابك من المتصفح والصقه في تطبيق الكمبيوتر لنقل كامل سكناتك وعملاتك ومستواك فوراً وبدون أي تسجيل دخول.'
                      : 'Copy account code from web and paste into desktop app to instantly restore your skins, coins, and progress.'}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const code = exportSaveToCode(save);
                      if (code) {
                        void navigator.clipboard?.writeText(code);
                        setCopiedCode(true);
                        onToast?.(
                          lang === 'ar'
                            ? 'تم نسخ كود الحساب للحافظة! الصقه في التطبيق'
                            : 'Account code copied to clipboard!',
                        );
                        window.setTimeout(() => setCopiedCode(false), 2500);
                      }
                    }}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-400 text-[#090710] font-black hover:bg-amber-300 transition-colors"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>
                      {copiedCode
                        ? lang === 'ar'
                          ? 'تم النسخ!'
                          : 'Copied!'
                        : lang === 'ar'
                          ? 'نسخ كود حسابي'
                          : 'Copy My Code'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowImportBox((v) => !v)}
                    className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold transition-colors"
                  >
                    {showImportBox
                      ? lang === 'ar'
                        ? 'إغلاق'
                        : 'Close'
                      : lang === 'ar'
                        ? 'استيراد حساب من كود'
                        : 'Import Account'}
                  </button>
                </div>
              </div>

              {showImportBox && (
                <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={importCodeInput}
                    onChange={(e) => setImportCodeInput(e.target.value)}
                    placeholder="YOS-SAVE-..."
                    className="flex-1 px-3 py-2 rounded-lg bg-[#140529] border border-amber-400/40 text-white font-mono text-[11px] outline-none focus:border-amber-300"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!importCodeInput.trim()) return;
                      const parsed = importSaveFromCode(importCodeInput.trim());
                      if (parsed && onImportSave) {
                        onImportSave(parsed);
                        setImportCodeInput('');
                        setShowImportBox(false);
                      } else {
                        onToast?.(
                          lang === 'ar'
                            ? 'الكود غير صحيح أو تالف.'
                            : 'Invalid or corrupt account code.',
                        );
                      }
                    }}
                    className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#07130b] font-black shrink-0 transition-colors"
                  >
                    {lang === 'ar' ? 'تطبيق واستعادة الحساب' : 'Apply & Restore'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Mouse Cursor Visibility Guarantee */}
          <div className="md:col-span-2 p-4 rounded-xl bg-cyan-500/12 border border-cyan-400/40 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-bold text-sm text-cyan-300">
                {lang === 'ar' ? 'إظهار مؤشر الماوس أثناء اللعب (لا يختفي الماوس)' : 'Always Keep Mouse Cursor Visible'}
              </div>
              <div className="text-purple-200/85 mt-0.5">
                {lang === 'ar'
                  ? 'مفعّل افتراضياً: يمكنك التصويب مباشرة بالمؤشر وتدوير الكاميرا بالزر الأيمن أو Q/E.'
                  : 'Default ON: aim freely with visible cursor and orbit using right-drag or Q/E.'}
              </div>
            </div>
            <button
              onClick={() => set('usePointerLock', !settings.usePointerLock)}
              className={`px-4 py-2 rounded-lg font-bold ${
                !settings.usePointerLock ? 'bg-cyan-400 text-[#120426]' : 'bg-white/15 text-white'
              }`}
            >
              {!settings.usePointerLock
                ? lang === 'ar'
                  ? 'ظاهر دائماً ✓'
                  : 'Always Visible ✓'
                : lang === 'ar'
                  ? 'وضع قفل المؤشر'
                  : 'Pointer Lock'}
            </button>
          </div>

          <div className="p-4 rounded-xl bg-[#220b45] border border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="font-bold text-sm text-white">{lang === 'ar' ? 'الرسومات وشاشة 8K' : 'Graphics & 8K Display'}</div>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...settings,
                    graphicsQuality: 'ultra',
                    resolutionScale: 1.5,
                    lobby8kMode: true,
                  })
                }
                className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-cyan-400 to-amber-300 text-[#090d16] text-[11px] font-black hover:brightness-110 transition-all"
              >
                {lang === 'ar' ? 'تفعيل دقة 8K القصوى' : 'Enable 8K Ultra'}
              </button>
            </div>
            <label className="flex items-center justify-between">
              <span>{lang === 'ar' ? 'جودة الرسومات' : 'Quality'}</span>
              <select
                value={settings.graphicsQuality}
                onChange={(e) => set('graphicsQuality', e.target.value as GameSettings['graphicsQuality'])}
                className="bg-[#140529] border border-white/20 rounded px-2 py-1 text-white"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="ultra">Ultra (8K AAA)</option>
                <option value="auto">Auto</option>
              </select>
            </label>
            <label className="flex items-center justify-between pt-1 border-t border-white/10">
              <div>
                <div className="text-white font-semibold">{lang === 'ar' ? 'لوبي وشاشة 8K فائقة الوضوح' : '8K Ultra-Sharp Lobby Display'}</div>
                <div className="text-[11px] text-slate-300">
                  {lang === 'ar'
                    ? 'وضوح 8K فائق للسكينات والظلال دون تشويش مع الحفاظ على السلاسة'
                    : 'Razor-sharp SSAA supersampling, 2048px soft shadows & zero blur downscaling'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.lobby8kMode !== false}
                onChange={(e) => set('lobby8kMode', e.target.checked)}
                className="w-4 h-4 accent-cyan-400"
              />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between">
                <span>{lang === 'ar' ? 'دقة العرض (حتى 200% 8K)' : 'Resolution Scale (up to 8K 200%)'}</span>
                <span className="font-num text-cyan-300 font-bold">
                  {Math.round(settings.resolutionScale * 100)}%
                  {settings.resolutionScale >= 1.75 ? ' · 8K' : settings.resolutionScale >= 1.35 ? ' · 4K' : ''}
                </span>
              </div>
              <input
                type="range"
                min={0.65}
                max={2}
                step={0.05}
                value={settings.resolutionScale}
                onChange={(e) => set('resolutionScale', parseFloat(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </label>
            <label className="flex items-center justify-between">
              <span>{lang === 'ar' ? 'معدل الإطارات' : 'Target FPS'}</span>
              <select
                value={settings.targetFps}
                onChange={(e) => set('targetFps', Number(e.target.value) as 0 | 30 | 60 | 120 | 144 | 240 | 400)}
                className="bg-[#140529] border border-white/20 rounded px-2 py-1 text-white"
              >
                <option value={0}>{lang === 'ar' ? 'مفتوح Overdrive (تجاوز 60 FPS حتى 400+)' : 'Unlimited Overdrive (>60 up to 400+ FPS)'}</option>
                <option value={400}>400 FPS</option>
                <option value={240}>240 FPS</option>
                <option value={144}>144 FPS</option>
                <option value={120}>120 FPS</option>
                <option value={60}>60 FPS</option>
                <option value={30}>30 FPS</option>
              </select>
            </label>
          </div>

          <div className="p-4 rounded-xl bg-[#220b45] border border-white/10 space-y-3">
            <div className="font-bold text-sm text-white">{lang === 'ar' ? 'الحساسية والتحكم' : 'Sensitivity & Controls'}</div>
            {(
              [
                ['cameraSensitivity', lang === 'ar' ? 'حساسية الكاميرا' : 'Camera Sensitivity'],
                ['aimSensitivity', lang === 'ar' ? 'حساسية التصويب' : 'Aim Sensitivity'],
                ['buildSensitivity', lang === 'ar' ? 'حساسية البناء' : 'Build Sensitivity'],
              ] as const
            ).map(([k, label]) => (
              <label key={k} className="block space-y-1">
                <div className="flex justify-between">
                  <span>{label}</span>
                  <span className="font-num">{settings[k].toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={2.5}
                  step={0.1}
                  value={settings[k]}
                  onChange={(e) => set(k, parseFloat(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </label>
            ))}
            <label className="flex items-center justify-between pt-2 border-t border-white/10">
              <span>{lang === 'ar' ? 'التصاق الإيم بالخصم عند الإطلاق (فري فاير)' : 'Sticky Aim Assist (Free Fire Style)'}</span>
              <input
                type="checkbox"
                checked={settings.aimAssist !== false}
                onChange={(e) => set('aimAssist', e.target.checked)}
                className="w-4 h-4 accent-cyan-400"
              />
            </label>
          </div>

          <div className="p-4 rounded-xl bg-[#220b45] border border-white/10 space-y-3">
            <div className="font-bold text-sm text-white">{lang === 'ar' ? 'الصوت' : 'Audio'}</div>
            {(
              [
                ['masterVolume', lang === 'ar' ? 'الصوت الرئيسي' : 'Master Volume'],
                ['sfxVolume', lang === 'ar' ? 'المؤثرات' : 'SFX Volume'],
                ['musicVolume', lang === 'ar' ? 'الموسيقى' : 'Music Volume'],
              ] as const
            ).map(([k, label]) => (
              <label key={k} className="block space-y-1">
                <div className="flex justify-between">
                  <span>{label}</span>
                  <span className="font-num">{Math.round(settings[k] * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings[k]}
                  onChange={(e) => set(k, parseFloat(e.target.value))}
                  className="w-full accent-pink-400"
                />
              </label>
            ))}
          </div>

          <div className="p-4 rounded-xl bg-[#220b45] border border-white/10 space-y-3">
            <div className="font-bold text-sm text-white">{lang === 'ar' ? 'اللغة وإمكانية الوصول' : 'Language & Accessibility'}</div>
            <label className="flex items-center justify-between">
              <span>{lang === 'ar' ? 'اللغة' : 'Language'}</span>
              <select
                value={settings.language}
                onChange={(e) => set('language', e.target.value as 'ar' | 'en')}
                className="bg-[#140529] border border-white/20 rounded px-2 py-1 text-white"
              >
                <option value="ar">العربية (RTL)</option>
                <option value="en">English (LTR)</option>
              </select>
            </label>
            <label className="flex items-center justify-between">
              <span>{lang === 'ar' ? 'وضع اليد اليسرى' : 'Left-Handed HUD'}</span>
              <input
                type="checkbox"
                checked={settings.leftHandedHud}
                onChange={(e) => set('leftHandedHud', e.target.checked)}
              />
            </label>
            <label className="flex items-center justify-between gap-2">
              <span className="text-amber-200 font-semibold">
                {lang === 'ar' ? 'مقدمة YOSKIRO السينمائية في اللوبي' : 'YOSKIRO Cinematic Lobby Intro'}
              </span>
              <input
                type="checkbox"
                checked={settings.yoskiroIntroEnabled !== false}
                onChange={(e) => set('yoskiroIntroEnabled', e.target.checked)}
              />
            </label>
            <label className="flex items-center justify-between">
              <span>{lang === 'ar' ? 'الخصوصية' : 'Privacy'}</span>
              <select
                value={settings.privacyMode}
                onChange={(e) => set('privacyMode', e.target.value as GameSettings['privacyMode'])}
                className="bg-[#140529] border border-white/20 rounded px-2 py-1 text-white"
              >
                <option value="public">Public</option>
                <option value="friends">Friends Only</option>
                <option value="private">Private</option>
              </select>
            </label>
            <button
              onClick={onResetSave}
              className="w-full py-2 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-300 font-bold hover:bg-rose-500/30"
            >
              {lang === 'ar' ? 'إعادة ضبط البيانات المحلية' : 'Reset Local Save'}
            </button>
          </div>

          {isLocalTestEnv && onTriggerLocalTestBan && (
            <div className="md:col-span-2 p-4 rounded-xl bg-red-950/35 border border-red-500/40 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-bold text-sm text-red-300">
                  {lang === 'ar'
                    ? 'بيئة الاختبار المحلية: محاكاة نظام الحظر والاسترداد (000)'
                    : 'Local Sandbox Only: Test Ban Screen & 000 Recovery'}
                </div>
                <div className="text-slate-300 mt-0.5">
                  {lang === 'ar'
                    ? 'هذا الخيار متاح محلياً فقط لتجربة شاشة الحظر، الاستئناف، وكود الاسترداد 000.'
                    : 'Available in local testing only to verify the Ban Screen, Appeal flow, and 000 recovery code.'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onTriggerLocalTestBan('temporary')}
                  className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold"
                >
                  {lang === 'ar' ? 'اختبار حظر مؤقت' : 'Test Temp Ban'}
                </button>
                <button
                  onClick={() => onTriggerLocalTestBan('permanent')}
                  className="px-3.5 py-2 rounded-lg bg-rose-800 hover:bg-rose-700 text-white font-bold"
                >
                  {lang === 'ar' ? 'اختبار حظر دائم' : 'Test Perm Ban'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const AdminPanelScreen: React.FC<{
  save: PlayerSave;
  onMutateSelf?: (action: import('../admin/GodAdminPortal').SelfAdminAction) => {
    ok: boolean;
    msgAr: string;
    msgEn: string;
  };
  onExitToLobby: () => void;
  onLiveConfigMutated: () => void;
}> = ({ save, onMutateSelf, onExitToLobby, onLiveConfigMutated }) => {
  return (
    <GodAdminPortal
      initialLang={save.settings.language}
      playerSave={save}
      onMutateSelf={onMutateSelf}
      onExitToLobby={onExitToLobby}
      onLiveConfigMutated={onLiveConfigMutated}
    />
  );
};
