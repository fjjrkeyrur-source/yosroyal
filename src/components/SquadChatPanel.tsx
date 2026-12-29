import React, { useEffect, useRef, useState } from 'react';
import { Loader2, MessageSquare, Send, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import type { Language, PlayerSave } from '../game/types';
import { squadVoice } from '../game/squadVoice';

type ChatMessage = PlayerSave['chatMessages'][number];

interface SquadChatPanelProps {
  variant: 'lobby' | 'match';
  open: boolean;
  onToggleOpen: () => void;
  lang: Language;
  playerName: string;
  partyMembers: PlayerSave['partyMembers'];
  messages: ChatMessage[];
  sending: boolean;
  error: string | null;
  onSend: (text: string) => void;
  onClear?: () => void;
}

function getSpeakerStyle(msg: ChatMessage, playerName: string) {
  if (msg.system) {
    return {
      card: 'bg-amber-500/10 border-amber-400/25',
      name: 'text-amber-300',
      badge: null as string | null,
      badgeCls: '',
      dot: 'bg-amber-400',
    };
  }
  if (msg.memberId === 'owner_sq_simo' || msg.sender === 'سيمو') {
    return {
      card: 'bg-emerald-500/10 border-emerald-400/30',
      name: 'text-emerald-300',
      badge: 'رفايف',
      badgeCls: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30',
      dot: 'bg-emerald-400',
    };
  }
  if (msg.memberId === 'owner_sq_abu_refai' || msg.sender === 'ابو رفاعي') {
    return {
      card: 'bg-violet-500/12 border-violet-400/35',
      name: 'text-amber-300',
      badge: 'X',
      badgeCls: 'bg-amber-500/20 text-amber-200 border-amber-400/35',
      dot: 'bg-amber-400',
    };
  }
  if (msg.memberId === 'owner_sq_white444' || msg.sender === 'وايت444') {
    return {
      card: 'bg-rose-500/12 border-rose-400/35',
      name: 'text-rose-300',
      badge: '80% HS',
      badgeCls: 'bg-rose-500/20 text-rose-200 border-rose-400/35',
      dot: 'bg-rose-400',
    };
  }
  if (msg.memberId === 'owner_sq_m10' || msg.sender?.toUpperCase() === 'M10') {
    return {
      card: 'bg-amber-500/12 border-amber-400/45',
      name: 'text-amber-200',
      badge: 'هجوم 60%',
      badgeCls: 'bg-amber-500/25 text-amber-200 border-amber-400/45',
      dot: 'bg-amber-400',
    };
  }
  if (msg.sender === playerName) {
    return {
      card: 'bg-cyan-500/12 border-cyan-400/30 ms-4',
      name: 'text-cyan-300',
      badge: null as string | null,
      badgeCls: '',
      dot: 'bg-cyan-400',
    };
  }
  return {
    card: 'bg-sky-500/10 border-sky-400/25',
    name: 'text-sky-300',
    badge: null as string | null,
    badgeCls: '',
    dot: 'bg-sky-400',
  };
}

export const SquadChatPanel: React.FC<SquadChatPanelProps> = ({
  variant,
  open,
  onToggleOpen,
  lang,
  playerName,
  partyMembers,
  messages,
  sending,
  error,
  onSend,
  onClear,
}) => {
  const [draft, setDraft] = useState('');
  const [voiceOn, setVoiceOn] = useState(() => squadVoice.isEnabled());
  const [voiceState, setVoiceState] = useState<{ speakingMessageId: string | null; loadingMessageId: string | null }>({
    speakingMessageId: null,
    loadingMessageId: null,
  });
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const squadBots = partyMembers.filter((m) => m.id !== 'self');
  const hasWhite444 = squadBots.some((m) => m.id === 'owner_sq_white444' || m.name === 'وايت444');

  useEffect(() => squadVoice.subscribe(setVoiceState), []);

  const toggleVoice = () => {
    const next = !voiceOn;
    setVoiceOn(next);
    squadVoice.setEnabled(next);
  };

  useEffect(() => {
    if (!open) return;
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending, open]);

  useEffect(() => {
    if (open) {
      const t = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(t);
    }
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    squadVoice.unlock();
    const trimmed = draft.trim();
    if (!trimmed || sending) return;
    onSend(trimmed);
    setDraft('');
  };

  if (variant === 'match' && !open) {
    return (
      <button
        type="button"
        onClick={onToggleOpen}
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        className="pointer-events-auto fixed bottom-28 left-3 sm:left-4 z-40 flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-[#0d1118]/85 hover:bg-[#151c29]/95 border border-amber-400/45 shadow-lg text-white text-xs font-bold backdrop-blur-md transition-all"
        title={lang === 'ar' ? 'شات الفريق' : 'Squad Chat'}
      >
        <MessageSquare className="w-4 h-4 text-amber-400" />
        <span className="hidden sm:inline">{lang === 'ar' ? 'شات الفريق' : 'Chat'}</span>
      </button>
    );
  }

  if (!open) return null;

  const containerCls =
    variant === 'lobby'
      ? 'pointer-events-auto fixed bottom-14 sm:bottom-20 right-2 sm:right-6 z-40 w-[calc(100vw-1rem)] max-w-[360px] h-[360px] sm:h-[420px]'
      : 'pointer-events-auto fixed bottom-24 left-2 sm:left-4 z-40 w-[calc(100vw-1rem)] max-w-[330px] h-[280px] sm:h-[310px]';

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className={`${containerCls} flex flex-col rounded-2xl bg-[#0b0f18]/92 backdrop-blur-md border border-amber-400/40 shadow-2xl overflow-hidden`}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
          inputRef.current?.blur();
          onToggleOpen();
        }
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-gradient-to-r from-[#181f30] via-[#121726] to-[#0f1320] border-b border-white/10">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquare className="w-4 h-4 text-amber-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-black text-white leading-tight truncate">
              {lang === 'ar' ? 'شات الفريق المباشر' : 'Live Squad Chat'}
            </div>
            <div className="text-[10px] text-slate-300 truncate">
              {squadBots.length > 0
                ? squadBots.map((m) => m.name).join(' · ')
                : lang === 'ar'
                  ? 'لا يوجد أعضاء في الفريق'
                  : 'No squad members'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={toggleVoice}
            className={`p-1.5 rounded-lg transition-colors ${
              voiceOn
                ? 'text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25'
                : 'text-slate-400 hover:text-white hover:bg-white/10'
            }`}
            title={
              voiceOn
                ? lang === 'ar'
                  ? 'كتم أصوات الفريق'
                  : 'Mute squad voices'
                : lang === 'ar'
                  ? 'تشغيل أصوات الفريق'
                  : 'Unmute squad voices'
            }
          >
            {voiceOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
          {onClear && messages.length > 1 && (
            <button
              type="button"
              onClick={onClear}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-white/5 transition-colors"
              title={lang === 'ar' ? 'مسح المحادثة' : 'Clear chat'}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleOpen}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            title={lang === 'ar' ? 'إغلاق' : 'Close'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {hasWhite444 && (
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-rose-500/10 border-b border-rose-400/20">
          <span className="text-[10px] font-bold text-rose-200 truncate">
            {lang === 'ar' ? 'تسجيل وايت444 الأصلي' : 'White444 Original Clip'}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                squadVoice.unlock();
                squadVoice.enqueue(
                  {
                    messageId: 'w444_orig_intro',
                    memberId: 'owner_sq_white444',
                    sender: 'وايت444',
                    text: 'السلام عليكم لي فان ديال صحراوي، مرحبا بيكم معاكم وايت 444، واليوم غنلعبو هاد القيم بلاي زوين مع خويا صحراوي',
                    audioUrl: '/assets/audio/white444_intro.mp3',
                  },
                  true,
                );
              }}
              className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/40 text-[10px] font-black text-white transition-colors"
            >
              <Volume2 className={`w-3 h-3 ${voiceState.speakingMessageId === 'w444_orig_intro' ? 'animate-pulse text-emerald-300' : ''}`} />
              <span>{lang === 'ar' ? 'تشغيل' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                squadVoice.unlock();
                squadVoice.enqueue(
                  {
                    messageId: 'w444_orig_tag',
                    memberId: 'owner_sq_white444',
                    sender: 'وايت444',
                    text: 'مرحبا بيكم معاكم وايت 444',
                    audioUrl: '/assets/audio/white444_tag.mp3',
                  },
                  true,
                );
              }}
              className="px-1.5 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-[9.5px] font-bold text-slate-100 transition-colors"
            >
              {lang === 'ar' ? 'قصير' : 'Short'}
            </button>
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto yos-scroll px-2.5 py-2 space-y-2">
        {messages.length === 0 && (
          <div className="h-full flex items-center justify-center text-center text-[11px] text-slate-400 px-4">
            {lang === 'ar'
              ? 'اكتب أي شيء وسيتكلم معك أعضاء فريقك حسب كلامك مباشرة.'
              : 'Say anything and your squad will reply naturally based on what you say.'}
          </div>
        )}
        {messages.map((m) => {
          const st = getSpeakerStyle(m, playerName);
          const isSquadVoiceMsg = !m.system && m.sender !== playerName;
          const isSpeaking = voiceState.speakingMessageId === m.id;
          const isLoadingAudio = voiceState.loadingMessageId === m.id;
          return (
            <div
              key={m.id}
              className={`rounded-xl border px-2.5 py-1.5 text-xs leading-relaxed transition-all ${st.card} ${
                isSpeaking ? 'ring-1 ring-emerald-400/80 shadow-[0_0_12px_rgba(52,211,153,0.28)]' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 mb-0.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${st.dot} ${isSpeaking ? 'animate-pulse' : ''}`} />
                  <span className={`font-extrabold text-[11px] truncate ${st.name}`}>{m.sender}</span>
                  {st.badge && (
                    <span className={`text-[9px] font-black px-1 py-0.2 rounded border shrink-0 ${st.badgeCls}`}>
                      {st.badge}
                    </span>
                  )}
                </div>
                {isSquadVoiceMsg && (
                  <button
                    type="button"
                    onClick={() => {
                      squadVoice.unlock();
                      const exactIntroUrl =
                        (m.memberId === 'owner_sq_white444' || m.sender === 'وايت444') &&
                        m.text.includes('لي فان ديال صحراوي')
                          ? '/assets/audio/white444_intro.mp3'
                          : (m.memberId === 'owner_sq_white444' || m.sender === 'وايت444') &&
                              m.text.includes('مرحبا بيكم معاكم وايت')
                            ? '/assets/audio/white444_tag.mp3'
                            : undefined;
                      squadVoice.enqueue(
                        {
                          messageId: m.id,
                          memberId: m.memberId,
                          sender: m.sender,
                          text: m.text,
                          audioUrl: exactIntroUrl,
                        },
                        true,
                      );
                    }}
                    className={`p-1 rounded-md transition-colors shrink-0 ${
                      isSpeaking
                        ? 'text-emerald-300 bg-emerald-500/20'
                        : 'text-slate-400 hover:text-amber-300 hover:bg-white/10'
                    }`}
                    title={lang === 'ar' ? 'تشغيل الصوت' : 'Play voice'}
                  >
                    {isLoadingAudio ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Volume2 className={`w-3 h-3 ${isSpeaking ? 'animate-pulse' : ''}`} />
                    )}
                  </button>
                )}
              </div>
              <div className="text-slate-100 break-words whitespace-pre-wrap">{m.text}</div>
            </div>
          );
        })}

        {sending && (
          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 text-[11px] text-amber-200">
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>
              {lang === 'ar'
                ? `${squadBots.length > 0 ? squadBots.map((m) => m.name).join('، ') : 'الفريق'} يردون الآن...`
                : 'Squad is typing...'}
            </span>
          </div>
        )}

        {error && (
          <div className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 border border-rose-400/40 text-[11px] text-rose-200">
            {error}
          </div>
        )}
        <div ref={listEndRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-1.5 p-2 bg-[#090d14]/95 border-t border-white/10"
      >
        <input
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={sending || squadBots.length === 0}
          maxLength={400}
          placeholder={
            squadBots.length === 0
              ? lang === 'ar'
                ? 'أضف عضواً للفريق أولاً...'
                : 'Add a squad member first...'
              : lang === 'ar'
                ? 'كلّم فريقك بأي شيء...'
                : 'Talk to your squad...'
          }
          className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#131926] border border-white/15 focus:border-amber-400/70 focus:outline-none text-xs text-white placeholder:text-slate-400 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim() || squadBots.length === 0}
          className="p-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-[#120b00] transition-colors shrink-0"
          title={lang === 'ar' ? 'إرسال' : 'Send'}
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
