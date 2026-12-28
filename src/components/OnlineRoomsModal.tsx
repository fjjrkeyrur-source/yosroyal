import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Eye,
  EyeOff,
  Globe,
  Link2,
  Lock,
  LogOut,
  MessageSquare,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  Shield,
  Unlock,
  UserMinus,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { COSMETIC_MAP, GAME_MODES } from '../game/data';
import {
  squadClient,
  type PublicRoomSummary,
  type SquadClientState,
} from '../game/squadClient';
import type { GameModeId, PlayerSave } from '../game/types';

interface OnlineRoomsModalProps {
  save: PlayerSave;
  squadState: SquadClientState;
  onClose: () => void;
  onNotify: (message: string) => void;
}

const ROOM_MODE_IDS: GameModeId[] = [
  'squad',
  'clash_squad',
  'duo',
  'trio',
  'solo',
  'duel_2v2',
  'tdm',
  'box_fights',
  'zone_wars',
  'sniper_arena',
  'cyber_wars',
  'gun_game',
  'one_shot',
  'headshot_only',
  'blitz_royale',
  'classic',
  'zero_build',
  'creative',
  'training',
];

const PLAYER_COUNT_OPTIONS = [2, 4, 8, 12, 16, 24];

export const OnlineRoomsModal: React.FC<OnlineRoomsModalProps> = ({
  save,
  squadState,
  onClose,
  onNotify,
}) => {
  const lang = save.settings.language;
  const isAr = lang === 'ar';
  const liveRoom = squadState.room;
  const selfId = squadState.selfId;
  const isHost = Boolean(liveRoom && selfId && liveRoom.hostId === selfId);
  const selfPlayer = liveRoom?.players.find((p) => p.id === selfId);

  const [tab, setTab] = useState<'browse' | 'create'>('browse');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'open' | 'unlocked'>('all');
  const [codeInput, setCodeInput] = useState('');
  const [passwordModalRoom, setPasswordModalRoom] = useState<{ code: string; title?: string } | null>(null);
  const [passwordAttempt, setPasswordAttempt] = useState('');

  // Create room form state
  const [roomTitle, setRoomTitle] = useState('');
  const [createMode, setCreateMode] = useState<GameModeId>(
    ROOM_MODE_IDS.includes(save.selectedMode) ? save.selectedMode : 'squad',
  );
  const [createMaxPlayers, setCreateMaxPlayers] = useState<number>(4);
  const [createPublic, setCreatePublic] = useState(true);
  const [createPassword, setCreatePassword] = useState('');
  const [showCreatePass, setShowCreatePass] = useState(false);

  // Active room chat & host settings
  const [chatText, setChatText] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editPass, setEditPass] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    squadClient.setBrowserActive(true);
    return () => {
      squadClient.setBrowserActive(false);
    };
  }, []);

  useEffect(() => {
    if (liveRoom) {
      setEditTitle(liveRoom.title ?? '');
    }
  }, [liveRoom?.code, liveRoom?.title]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [liveRoom?.chat.length]);

  useEffect(() => {
    if (
      (squadState.lastErrorCode === 'PASSWORD_REQUIRED' || squadState.lastErrorCode === 'WRONG_PASSWORD') &&
      squadState.lastErrorRoomCode
    ) {
      const target = squadState.publicRooms.find((r) => r.code === squadState.lastErrorRoomCode);
      setPasswordModalRoom({
        code: squadState.lastErrorRoomCode,
        title: target?.title,
      });
    }
  }, [squadState.lastErrorCode, squadState.lastErrorRoomCode, squadState.publicRooms]);

  const modeLabel = (modeId: string) => {
    const found = GAME_MODES.find((m) => m.id === modeId);
    if (found) return found.name[lang];
    return modeId.replace(/_/g, ' ').toUpperCase();
  };

  const localizedError = useMemo(() => {
    if (!squadState.lastErrorCode) return squadState.lastError;
    switch (squadState.lastErrorCode) {
      case 'ROOM_NOT_FOUND':
        return isAr
          ? 'رمز الغرفة غير موجود. تأكد من صحة الرمز أو أن الروم ما زال مفتوحاً.'
          : 'Room code not found. Verify the code or make sure the room is still open.';
      case 'ROOM_NOT_FOUND_SIGN_IN':
      case 'NOT_SIGNED_IN':
        return isAr
          ? 'الغرفة غير موجودة على هذا الرابط. سجّل الدخول بحساب Google لمزامنة الرومات بين الروابط المختلفة.'
          : 'Room not found on this link. Sign in with Google to sync rooms across links.';
      case 'CLOUD_JOIN_ERROR':
        return isAr
          ? 'تعذر الانضمام إلى الغرفة السحابية، حاول مجدداً.'
          : 'Unable to join cloud room, please try again.';
      case 'ROOM_FULL':
        return isAr ? 'الروم ممتلئ بالكامل' : 'Room is full';
      case 'PASSWORD_REQUIRED':
        return isAr ? 'هذا الروم محمي بكلمة مرور' : 'Password required for this room';
      case 'WRONG_PASSWORD':
        return isAr ? 'كلمة المرور غير صحيحة' : 'Incorrect room password';
      case 'CONNECTION_ERROR':
      case 'WS_UNAVAILABLE':
        return isAr ? 'تعذر الاتصال بسيرفر الرومات' : 'Unable to connect to room server';
      default:
        return squadState.lastError;
    }
  }, [squadState.lastErrorCode, squadState.lastError, isAr]);

  const filteredRooms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return squadState.publicRooms.filter((r) => {
      if (filter === 'open' && (r.inMatch || r.playerCount >= r.maxPlayers)) return false;
      if (filter === 'unlocked' && r.hasPassword) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        r.hostName.toLowerCase().includes(q) ||
        modeLabel(r.modeId).toLowerCase().includes(q)
      );
    });
  }, [squadState.publicRooms, search, filter, lang]);

  const copyText = (text: string, msg: string) => {
    if (!navigator.clipboard?.writeText) {
      onNotify(text);
      return;
    }
    navigator.clipboard
      .writeText(text)
      .then(() => onNotify(msg))
      .catch(() => onNotify(text));
  };

  const handleJoinRoomClick = (room: PublicRoomSummary) => {
    if (room.playerCount >= room.maxPlayers) {
      onNotify(isAr ? 'الروم ممتلئ' : 'Room is full');
      return;
    }
    if (room.hasPassword) {
      setPasswordAttempt('');
      squadClient.clearError();
      setPasswordModalRoom({ code: room.code, title: room.title });
      return;
    }
    squadClient.joinRoom({
      code: room.code,
      name: save.displayName,
      skinId: save.equipped.skinId,
      level: save.level,
    });
  };

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = codeInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleaned.length < 4) return;
    squadClient.joinRoom({
      code: cleaned,
      name: save.displayName,
      skinId: save.equipped.skinId,
      level: save.level,
    });
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordModalRoom) return;
    squadClient.joinRoom({
      code: passwordModalRoom.code,
      name: save.displayName,
      skinId: save.equipped.skinId,
      level: save.level,
      password: passwordAttempt,
    });
    setPasswordAttempt('');
  };

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    squadClient.createRoom({
      name: save.displayName,
      skinId: save.equipped.skinId,
      level: save.level,
      modeId: createMode,
      title: roomTitle.trim() || (isAr ? `روم ${save.displayName}` : `${save.displayName}'s Room`),
      isPublic: createPublic,
      password: createPassword.trim() || undefined,
      maxPlayers: createMaxPlayers,
    });
    setCreatePassword('');
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = chatText.trim();
    if (!clean) return;
    squadClient.sendChat(clean);
    setChatText('');
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveRoom || !isHost) return;
    const patch: {
      title?: string;
      password?: string | null;
    } = {};
    if (editTitle.trim() && editTitle.trim() !== liveRoom.title) {
      patch.title = editTitle.trim();
    }
    if (editPass.trim()) {
      patch.password = editPass.trim();
    }
    if (Object.keys(patch).length > 0) {
      squadClient.updateRoomSettings(patch);
      onNotify(isAr ? 'تم تحديث إعدادات الروم' : 'Room settings updated');
    }
    setEditPass('');
    setSettingsOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/78 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      dir={isAr ? 'rtl' : 'ltr'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] rounded-2xl bg-[#0c111d] border border-cyan-400/40 shadow-[0_24px_80px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 bg-gradient-to-r from-[#0e1b33] via-[#13192a] to-[#0c111d] border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5 text-cyan-300" />
            </div>
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-black text-white truncate">
                {isAr ? 'الرومات الأونلاين المخصصة' : 'Online Custom Rooms'}
              </div>
              <div className="flex items-center gap-2.5 text-[11px] font-bold">
                <span
                  className={`inline-flex items-center gap-1 ${
                    squadState.connected ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {squadState.connected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                  {squadState.connected
                    ? isAr
                      ? 'متصل مباشر'
                      : 'Live Connected'
                    : isAr
                      ? 'جاري الاتصال...'
                      : 'Connecting...'}
                </span>
                <span className="text-slate-400 font-num">
                  {squadState.onlineCount} {isAr ? 'متصل' : 'online'} · {squadState.publicRooms.length}{' '}
                  {isAr ? 'روم عام' : 'public rooms'}
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 transition"
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Notices */}
        {squadClient.isOwnerOnlyDevPreview() && (
          <div className="mx-4 mt-3 px-3 py-2 rounded-xl bg-sky-500/15 border border-sky-400/40 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-100 font-bold">
            <span>
              {isAr
                ? 'أنت الآن على رابط التطوير الخاص (يفتح بحسابك فقط). للدخول بحساب آخر أو دعوة صديق استخدم رابط المشاركة.'
                : 'You are on the private dev link (owner account only). Use the shared link for other accounts or friends.'}
            </span>
            <button
              type="button"
              onClick={() =>
                copyText(
                  squadClient.getInviteUrl() || `${squadClient.getSharedAppOrigin()}/`,
                  isAr ? 'تم نسخ رابط المشاركة الذي يفتح بحساب آخر!' : 'Copied shareable link!',
                )
              }
              className="px-2.5 py-1 rounded-lg bg-sky-400 hover:bg-sky-300 text-[#08121f] text-[11px] font-black shrink-0 transition"
            >
              {isAr ? 'نسخ رابط المشاركة' : 'Copy Shared Link'}
            </button>
          </div>
        )}

        {squadState.kickedNotice && (
          <div className="mx-4 mt-3 px-3 py-2 rounded-xl bg-rose-500/18 border border-rose-400/45 flex items-center justify-between gap-2 text-xs text-rose-100 font-bold">
            <span>
              {isAr
                ? `تم طردك من الروم (${squadState.kickedNotice.code}) بواسطة ${squadState.kickedNotice.by}`
                : `You were kicked from room ${squadState.kickedNotice.code} by ${squadState.kickedNotice.by}`}
            </span>
            <button
              onClick={() => squadClient.clearKickedNotice()}
              className="text-rose-200 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {localizedError && (
          <div className="mx-4 mt-3 px-3 py-2 rounded-xl bg-amber-500/18 border border-amber-400/45 flex items-center justify-between gap-2 text-xs text-amber-100 font-bold">
            <span>{localizedError}</span>
            <button onClick={() => squadClient.clearError()} className="text-amber-200 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Body */}
        {!liveRoom ? (
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* Tabs */}
            <div className="px-4 pt-3 pb-2 flex items-center gap-2 border-b border-white/10">
              <button
                onClick={() => setTab('browse')}
                className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition ${
                  tab === 'browse'
                    ? 'bg-cyan-400 text-[#09121e]'
                    : 'bg-white/6 hover:bg-white/12 text-slate-200'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                {isAr ? `تصفح الرومات (${squadState.publicRooms.length})` : `Browse Rooms (${squadState.publicRooms.length})`}
              </button>
              <button
                onClick={() => setTab('create')}
                className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition ${
                  tab === 'create'
                    ? 'bg-amber-400 text-[#0b0e14]'
                    : 'bg-white/6 hover:bg-white/12 text-slate-200'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                {isAr ? 'إنشاء روم جديد' : 'Create Room'}
              </button>
            </div>

            {tab === 'browse' ? (
              <div className="flex-1 overflow-y-auto yos-scroll p-4 space-y-3">
                {/* Search + Join by Code */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
                  <div className="md:col-span-7 relative">
                    <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={isAr ? 'ابحث باسم الروم أو القائد أو الطور أو الرمز...' : 'Search room name, host, mode, or code...'}
                      className="w-full ps-9 pe-3 py-2.5 rounded-xl bg-[#111827] border border-white/12 focus:border-cyan-400/60 outline-none text-xs text-white"
                    />
                  </div>
                  <form onSubmit={handleJoinByCode} className="md:col-span-5 flex gap-1.5">
                    <input
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                      placeholder={isAr ? 'رمز الروم (مثال: ABC123)' : 'Room code (e.g. ABC123)'}
                      maxLength={8}
                      className="flex-1 px-3 py-2.5 rounded-xl bg-[#111827] border border-white/12 focus:border-amber-400/60 outline-none text-xs text-white font-num tracking-widest uppercase"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0b0e14] text-xs font-black shrink-0 transition"
                    >
                      {isAr ? 'دخول' : 'Join'}
                    </button>
                  </form>
                </div>

                {/* Filters */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        { id: 'all', ar: 'الكل', en: 'All' },
                        { id: 'open', ar: 'متاحة للانضمام', en: 'Open Slots' },
                        { id: 'unlocked', ar: 'بدون كلمة مرور', en: 'Unlocked' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        onClick={() => setFilter(f.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                          filter === f.id
                            ? 'bg-cyan-500/25 border border-cyan-400/60 text-cyan-200'
                            : 'bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {isAr ? f.ar : f.en}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => squadClient.requestRoomList()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] font-bold text-slate-200 transition"
                  >
                    <RefreshCw className="w-3 h-3" />
                    {isAr ? 'تحديث' : 'Refresh'}
                  </button>
                </div>

                {/* Live Public Rooms List */}
                {filteredRooms.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-8 text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-400/25 flex items-center justify-center mx-auto">
                      <Globe className="w-6 h-6 text-cyan-300" />
                    </div>
                    <div className="text-sm font-black text-white">
                      {isAr ? 'لا توجد رومات عامة مفتوحة حالياً' : 'No live public rooms right now'}
                    </div>
                    <p className="text-xs text-slate-400 max-w-md mx-auto">
                      {isAr
                        ? 'أنشئ أول روم أونلاين وشارك الرمز أو الرابط مع أصحابك، أو انضم برمز روم خاص.'
                        : 'Create the first live room and share the code or link with friends, or join a private room by code.'}
                    </p>
                    <button
                      onClick={() => setTab('create')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0b0e14] text-xs font-black transition"
                    >
                      <Plus className="w-4 h-4" />
                      {isAr ? 'إنشاء أول روم' : 'Create First Room'}
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {filteredRooms.map((room) => {
                      const isFull = room.playerCount >= room.maxPlayers;
                      return (
                        <div
                          key={room.code}
                          className="rounded-xl bg-[#121a2b] border border-white/10 hover:border-cyan-400/45 p-3 flex flex-col gap-2.5 transition"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                {room.hasPassword && <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                                <span className="text-sm font-black text-white truncate">{room.title}</span>
                              </div>
                              <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                                <span className="inline-flex items-center gap-1 truncate">
                                  <Crown className="w-3 h-3 text-amber-400" />
                                  {room.hostName}
                                </span>
                                <span className="font-num text-cyan-300 font-bold tracking-wider">{room.code}</span>
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-black shrink-0 ${
                                room.inMatch
                                  ? 'bg-rose-500/20 text-rose-200 border border-rose-400/35'
                                  : isFull
                                    ? 'bg-amber-500/20 text-amber-200 border border-amber-400/35'
                                    : 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35'
                              }`}
                            >
                              {room.inMatch
                                ? isAr
                                  ? 'داخل مباراة'
                                  : 'IN MATCH'
                                : isFull
                                  ? isAr
                                    ? 'ممتلئ'
                                    : 'FULL'
                                  : isAr
                                    ? 'انتظار'
                                    : 'OPEN'}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/8">
                            <div className="flex items-center gap-2 text-[11px] font-bold">
                              <span className="px-2 py-0.5 rounded bg-white/8 text-slate-200">
                                {modeLabel(room.modeId)}
                              </span>
                              <span className="inline-flex items-center gap-1 font-num text-cyan-200">
                                <Users className="w-3.5 h-3.5" />
                                {room.playerCount}/{room.maxPlayers}
                              </span>
                            </div>
                            <button
                              disabled={isFull}
                              onClick={() => handleJoinRoomClick(room)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-black transition ${
                                isFull
                                  ? 'bg-white/10 text-slate-500 cursor-not-allowed'
                                  : 'bg-cyan-400 hover:bg-cyan-300 text-[#09121e]'
                              }`}
                            >
                              {room.hasPassword
                                ? isAr
                                  ? 'دخول بكلمة مرور'
                                  : 'Unlock & Join'
                                : isAr
                                  ? 'انضمام'
                                  : 'Join'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              /* Create Room Form */
              <form onSubmit={handleCreateRoom} className="flex-1 overflow-y-auto yos-scroll p-4 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">
                      {isAr ? 'اسم الروم' : 'Room Title'}
                    </label>
                    <input
                      value={roomTitle}
                      onChange={(e) => setRoomTitle(e.target.value)}
                      maxLength={40}
                      placeholder={isAr ? `روم ${save.displayName}` : `${save.displayName}'s Room`}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#111827] border border-white/12 focus:border-amber-400/60 outline-none text-xs text-white"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">
                      {isAr ? 'الخصوصية' : 'Visibility'}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setCreatePublic(true)}
                        className={`py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 border transition ${
                          createPublic
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                            : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <Globe className="w-3.5 h-3.5" />
                        {isAr ? 'عام (يظهر للجميع)' : 'Public'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCreatePublic(false)}
                        className={`py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 border transition ${
                          !createPublic
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <Shield className="w-3.5 h-3.5" />
                        {isAr ? 'خاص (بالرمز فقط)' : 'Private'}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">
                      {isAr ? 'أقصى عدد لاعبين' : 'Max Players'}
                    </label>
                    <div className="grid grid-cols-6 gap-1.5">
                      {PLAYER_COUNT_OPTIONS.map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => setCreateMaxPlayers(count)}
                          className={`py-2 rounded-lg font-num text-xs font-black border transition ${
                            createMaxPlayers === count
                              ? 'bg-amber-400 border-amber-300 text-[#0b0e14]'
                              : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/12'
                          }`}
                        >
                          {count}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">
                      {isAr ? 'كلمة مرور (اختياري)' : 'Password (Optional)'}
                    </label>
                    <div className="relative">
                      <input
                        type={showCreatePass ? 'text' : 'password'}
                        value={createPassword}
                        onChange={(e) => setCreatePassword(e.target.value)}
                        maxLength={24}
                        placeholder={isAr ? 'اتركها فارغة لروم بدون قفل' : 'Leave empty for open room'}
                        className="w-full pe-10 ps-3 py-2.5 rounded-xl bg-[#111827] border border-white/12 focus:border-cyan-400/60 outline-none text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCreatePass((v) => !v)}
                        className="absolute top-1/2 -translate-y-1/2 end-2.5 text-slate-400 hover:text-white"
                      >
                        {showCreatePass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">
                    {isAr ? 'اختر الطور' : 'Select Mode'}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5">
                    {ROOM_MODE_IDS.map((mId) => (
                      <button
                        key={mId}
                        type="button"
                        onClick={() => setCreateMode(mId)}
                        className={`px-2.5 py-2 rounded-lg text-[11px] font-bold border text-start truncate transition ${
                          createMode === mId
                            ? 'bg-cyan-400/20 border-cyan-400 text-cyan-200'
                            : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {modeLabel(mId)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl yos-btn-play text-sm font-black flex items-center justify-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    {isAr ? 'إنشاء الروم الأونلاين الآن' : 'Create Live Room Now'}
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          /* Active Room Waiting Screen */
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* Room Info Strip */}
            <div className="px-4 py-3 bg-[#101828] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm sm:text-base font-black text-white truncate">
                    {liveRoom.title || (isAr ? `روم ${liveRoom.code}` : `Room ${liveRoom.code}`)}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 font-num text-xs font-black tracking-widest">
                    {liveRoom.code}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white/8 text-[10px] font-bold text-slate-200">
                    {modeLabel(liveRoom.modeId)}
                  </span>
                  {liveRoom.isPublic === false ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/18 text-amber-200 text-[10px] font-bold">
                      <Shield className="w-3 h-3" />
                      {isAr ? 'خاص' : 'Private'}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/18 text-emerald-200 text-[10px] font-bold">
                      <Globe className="w-3 h-3" />
                      {isAr ? 'عام' : 'Public'}
                    </span>
                  )}
                  {liveRoom.hasPassword && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/18 text-rose-200 text-[10px] font-bold">
                      <Lock className="w-3 h-3" />
                      {isAr ? 'محمي' : 'Locked'}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => copyText(liveRoom.code, isAr ? 'تم نسخ رمز الروم' : 'Room code copied')}
                  className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-cyan-400 hover:text-[#09121e] text-white text-[11px] font-bold flex items-center gap-1 transition"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {isAr ? 'الرمز' : 'Code'}
                </button>
                <button
                  onClick={() =>
                    copyText(
                      squadClient.getInviteUrl(liveRoom.code),
                      isAr ? 'تم نسخ رابط الدعوة!' : 'Invite link copied!',
                    )
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#09121e] text-[11px] font-black flex items-center gap-1 transition"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  {isAr ? 'دعوة' : 'Invite'}
                </button>
                {isHost && (
                  <button
                    onClick={() => setSettingsOpen((v) => !v)}
                    className={`p-1.5 rounded-lg transition ${
                      settingsOpen
                        ? 'bg-amber-400 text-[#0b0e14]'
                        : 'bg-white/10 hover:bg-white/20 text-white'
                    }`}
                    title={isAr ? 'إعدادات الروم' : 'Room Settings'}
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={() => {
                    squadClient.leaveRoom();
                    onNotify(isAr ? 'غادرت الروم' : 'Left room');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500 text-rose-200 hover:text-white text-[11px] font-bold flex items-center gap-1 transition"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  {isAr ? 'خروج' : 'Leave'}
                </button>
              </div>
            </div>

            {/* Collapsible Host Settings Panel */}
            {isHost && settingsOpen && (
              <form
                onSubmit={handleSaveSettings}
                className="px-4 py-3 bg-[#151e31] border-b border-amber-400/25 flex flex-wrap items-end gap-2.5"
              >
                <div className="flex-1 min-w-[160px] space-y-1">
                  <label className="text-[10px] font-bold text-slate-300">{isAr ? 'تعديل الاسم' : 'Rename Room'}</label>
                  <input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    maxLength={40}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d1322] border border-white/15 text-xs text-white"
                  />
                </div>
                <div className="flex-1 min-w-[160px] space-y-1">
                  <label className="text-[10px] font-bold text-slate-300">
                    {isAr ? 'كلمة مرور جديدة' : 'Set New Password'}
                  </label>
                  <input
                    type="password"
                    value={editPass}
                    onChange={(e) => setEditPass(e.target.value)}
                    maxLength={24}
                    placeholder={liveRoom.hasPassword ? (isAr ? '••••••' : 'Locked') : isAr ? 'اختياري' : 'Optional'}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d1322] border border-white/15 text-xs text-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => squadClient.updateRoomSettings({ isPublic: liveRoom.isPublic === false })}
                  className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white flex items-center gap-1"
                >
                  {liveRoom.isPublic === false ? <Globe className="w-3.5 h-3.5" /> : <Shield className="w-3.5 h-3.5" />}
                  {liveRoom.isPublic === false ? (isAr ? 'اجعله عام' : 'Make Public') : isAr ? 'اجعله خاص' : 'Make Private'}
                </button>
                {liveRoom.hasPassword && (
                  <button
                    type="button"
                    onClick={() => {
                      squadClient.updateRoomSettings({ password: null });
                      onNotify(isAr ? 'تم إزالة كلمة المرور' : 'Password removed');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/40 text-[11px] font-bold text-rose-200 flex items-center gap-1"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    {isAr ? 'إزالة القفل' : 'Remove Lock'}
                  </button>
                )}
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0b0e14] text-xs font-black"
                >
                  {isAr ? 'حفظ' : 'Save'}
                </button>
              </form>
            )}

            {/* Main Grid: Players + Chat */}
            <div className="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-0 overflow-hidden">
              {/* Players Column */}
              <div className="md:col-span-7 overflow-y-auto yos-scroll p-4 space-y-3 border-b md:border-b-0 md:border-e border-white/10">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-black text-white flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-cyan-300" />
                    {isAr
                      ? `اللاعبون (${liveRoom.players.length}/${liveRoom.maxPlayers ?? 4})`
                      : `Players (${liveRoom.players.length}/${liveRoom.maxPlayers ?? 4})`}
                  </div>
                  {isHost && (
                    <select
                      value={liveRoom.maxPlayers ?? 4}
                      onChange={(e) => squadClient.updateRoomSettings({ maxPlayers: Number(e.target.value) })}
                      className="px-2 py-1 rounded-lg bg-[#111827] border border-white/15 text-[11px] font-bold text-white font-num"
                    >
                      {PLAYER_COUNT_OPTIONS.filter((n) => n >= liveRoom.players.length).map((n) => (
                        <option key={n} value={n}>
                          Max {n}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {liveRoom.players.map((p) => {
                    const skin = COSMETIC_MAP[p.skinId] ?? COSMETIC_MAP.skin_nova_vibe;
                    const isSelf = p.id === selfId;
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border ${
                          isSelf
                            ? 'bg-cyan-500/12 border-cyan-400/45'
                            : 'bg-[#121a2b] border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className="w-8 h-8 rounded-lg border border-white/25 shrink-0"
                            style={{
                              background: `linear-gradient(135deg, ${skin.primaryColor}, ${skin.accentColor})`,
                            }}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 text-xs font-black text-white truncate">
                              {p.isHost && <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                              <span className="truncate">
                                {p.name}
                                {isSelf ? (isAr ? ' (أنت)' : ' (You)') : ''}
                              </span>
                            </div>
                            <div className="text-[10px] font-num text-slate-400">Lv.{p.level}</div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded ${
                              p.ready
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-amber-500/20 text-amber-200'
                            }`}
                          >
                            {p.ready ? (isAr ? 'جاهز' : 'READY') : isAr ? 'انتظار' : 'WAIT'}
                          </span>
                          {isHost && !isSelf && (
                            <button
                              onClick={() => squadClient.kickPlayer(p.id)}
                              className="p-1 rounded-md bg-rose-500/15 hover:bg-rose-500 text-rose-300 hover:text-white transition"
                              title={isAr ? 'طرد اللاعب' : 'Kick player'}
                            >
                              <UserMinus className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Host Mode Picker */}
                {isHost && (
                  <div className="pt-2 space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-300">
                      {isAr ? 'طور المباراة' : 'Match Mode'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {ROOM_MODE_IDS.slice(0, 14).map((mId) => (
                        <button
                          key={mId}
                          onClick={() => squadClient.setMode(mId)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition ${
                            liveRoom.modeId === mId
                              ? 'bg-cyan-400 text-[#09121e]'
                              : 'bg-white/8 hover:bg-white/15 text-slate-200'
                          }`}
                        >
                          {modeLabel(mId)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Live Room Chat Column */}
              <div className="md:col-span-5 flex flex-col min-h-[220px] bg-[#0a0f1a]">
                <div className="px-3 py-2 border-b border-white/10 text-xs font-black text-white flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-amber-300" />
                  {isAr ? 'دردشة الروم المباشرة' : 'Live Room Chat'}
                </div>
                <div className="flex-1 overflow-y-auto yos-scroll p-3 space-y-1.5 text-xs">
                  {liveRoom.chat.map((msg) => (
                    <div
                      key={msg.id}
                      className={
                        msg.system
                          ? 'text-[11px] text-cyan-300/85 italic px-2 py-0.5'
                          : 'rounded-lg bg-white/6 px-2.5 py-1.5'
                      }
                    >
                      {!msg.system && (
                        <span className="font-black text-amber-300 me-1.5">{msg.sender}:</span>
                      )}
                      <span className="text-slate-100 break-words">{msg.text}</span>
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>
                <form onSubmit={handleSendChat} className="p-2.5 border-t border-white/10 flex gap-1.5">
                  <input
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    maxLength={180}
                    placeholder={isAr ? 'اكتب رسالة...' : 'Type a message...'}
                    className="flex-1 px-3 py-2 rounded-lg bg-[#111827] border border-white/12 text-xs text-white outline-none focus:border-cyan-400/60"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#09121e] transition"
                    aria-label={isAr ? 'إرسال' : 'Send'}
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>
            </div>

            {/* Bottom Action Bar */}
            <div className="px-4 py-3 bg-[#101828] border-t border-white/10">
              {isHost ? (
                <button
                  onClick={() => {
                    squadClient.startMatch(liveRoom.modeId);
                    onClose();
                  }}
                  className="w-full py-3 rounded-xl yos-btn-play text-sm font-black flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {isAr
                    ? `ابدأ المباراة الآن (${liveRoom.players.length}/${liveRoom.maxPlayers ?? 4}) · ${modeLabel(liveRoom.modeId)}`
                    : `Start Match Now (${liveRoom.players.length}/${liveRoom.maxPlayers ?? 4}) · ${modeLabel(liveRoom.modeId)}`}
                </button>
              ) : (
                <button
                  onClick={() =>
                    squadClient.setReady(!(selfPlayer?.ready ?? false), {
                      name: save.displayName,
                      skinId: save.equipped.skinId,
                    })
                  }
                  className={`w-full py-3 rounded-xl text-sm font-black flex items-center justify-center gap-2 transition ${
                    selfPlayer?.ready
                      ? 'bg-emerald-500 text-[#052e16]'
                      : 'bg-amber-400 hover:bg-amber-300 text-[#0b0e14]'
                  }`}
                >
                  {selfPlayer?.ready ? (
                    <>
                      <Check className="w-4 h-4" />
                      {isAr ? 'جاهز — بانتظار القائد يبدأ المباراة' : 'Ready — Waiting for Host'}
                    </>
                  ) : isAr ? (
                    'اضغط هنا عندما تكون جاهزاً'
                  ) : (
                    'Click When Ready'
                  )}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Password Prompt Modal */}
      {passwordModalRoom && (
        <div
          className="fixed inset-0 z-60 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setPasswordModalRoom(null)}
        >
          <form
            onSubmit={handlePasswordSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#111827] border border-amber-400/50 p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-black text-white">
                <Lock className="w-4 h-4 text-amber-300" />
                {isAr ? 'أدخل كلمة مرور الروم' : 'Enter Room Password'}
              </div>
              <button
                type="button"
                onClick={() => setPasswordModalRoom(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-slate-300">
              {passwordModalRoom.title ? `${passwordModalRoom.title} · ` : ''}
              <span className="font-num text-cyan-300 font-bold">{passwordModalRoom.code}</span>
            </div>
            <input
              type="password"
              autoFocus
              value={passwordAttempt}
              onChange={(e) => setPasswordAttempt(e.target.value)}
              placeholder={isAr ? 'كلمة المرور...' : 'Password...'}
              className="w-full px-3 py-2.5 rounded-xl bg-[#0c111d] border border-white/15 focus:border-amber-400 outline-none text-xs text-white"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPasswordModalRoom(null)}
                className="flex-1 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-slate-200"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0b0e14] text-xs font-black"
              >
                {isAr ? 'دخول الروم' : 'Join Room'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
