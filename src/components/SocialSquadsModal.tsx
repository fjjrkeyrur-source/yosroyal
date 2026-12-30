import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Coins,
  Crown,
  Dice5,
  Gem,
  Gift,
  HeartHandshake,
  Loader2,
  Play,
  RotateCcw,
  Send,
  Shirt,
  Shuffle,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { COSMETIC_MAP } from '../game/data';
import {
  POOR_COIN_GIFT_AMOUNT,
  POOR_SQUAD_GIFT_AMOUNTS,
  SOCIAL_SQUADS,
  buildRichFlexLine,
  pickNextRichSkin,
  type SocialSquadDef,
  type SocialSquadMemberDef,
  type SocialSquadTier,
} from '../game/socialSquadsData';
import type { Language, PlayerSave } from '../game/types';
import type { PlayerEconomySnapshot } from '../game/primeApi';

interface SocialChatLine {
  id: string;
  sender: string;
  senderId: string;
  text: string;
  isPlayer?: boolean;
  system?: boolean;
  accent?: 'amber' | 'emerald' | 'cyan' | 'rose';
}

interface TopupResultState {
  donorName: string;
  outcome: 'jackpot' | 'big' | 'small' | 'challenge' | 'decline';
  gemsAwarded: number;
  roll: number;
}

interface SocialSquadsModalProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  save: PlayerSave;
  yosGems: number;
  yosGemsInfinite: boolean;
  activeSocialSquadId: string | null;
  karmaBonus: number;
  onJoinSocialSquad: (squad: SocialSquadDef) => void;
  onRestoreOriginalSquad: () => void;
  hasOriginalSquadBackup: boolean;
  onDressMemberWithMySkin: (memberId: string, memberName: string) => void;
  onDressAllWithMySkin: (squad: SocialSquadDef) => void;
  autoFlexRich: boolean;
  onToggleAutoFlexRich: () => void;
  onRichMemberChangeSkin: (memberId: string, memberName: string, nextSkinId: string) => void;
  onRichAllChangeSkins: (squad: SocialSquadDef) => Record<string, string>;
  onCoinGiftToPoor: (memberName: string, amount: number) => boolean;
  onEconomySnapshotUpdate: (snap: PlayerEconomySnapshot) => void;
  isTrialAccount?: boolean;
  permanentAccountEmail?: string;
  permanentSyncToken?: string;
  onTrialGemsDelta?: (delta: number, authoritativeBalance?: number) => void;
  onKarmaGain: (amount: number) => void;
  onAppendSquadChat: (sender: string, text: string, memberId?: string, system?: boolean) => void;
  onStartMatch: () => void;
  onToast: (msg: string) => void;
}

function getSkinSwatch(skinId: string) {
  const item = COSMETIC_MAP[skinId];
  return {
    nameAr: item?.name.ar ?? skinId,
    nameEn: item?.name.en ?? skinId,
    bg: item
      ? `linear-gradient(135deg, ${item.primaryColor}, ${item.secondaryColor || item.accentColor})`
      : 'linear-gradient(135deg, #334155, #0f172a)',
    border: item?.accentColor ?? '#64748b',
  };
}

export const SocialSquadsModal: React.FC<SocialSquadsModalProps> = ({
  open,
  onClose,
  lang,
  save,
  yosGems,
  yosGemsInfinite,
  activeSocialSquadId,
  karmaBonus,
  onJoinSocialSquad,
  onRestoreOriginalSquad,
  hasOriginalSquadBackup,
  onDressMemberWithMySkin,
  onDressAllWithMySkin,
  autoFlexRich,
  onToggleAutoFlexRich,
  onRichMemberChangeSkin,
  onRichAllChangeSkins,
  onCoinGiftToPoor,
  onEconomySnapshotUpdate,
  isTrialAccount = false,
  permanentAccountEmail,
  permanentSyncToken,
  onTrialGemsDelta,
  onKarmaGain,
  onAppendSquadChat,
  onStartMatch,
  onToast,
}) => {
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<SocialSquadTier>('poor');
  const [selectedSquadId, setSelectedSquadId] = useState<string | null>(activeSocialSquadId);
  const [chatBySquad, setChatBySquad] = useState<Record<string, SocialChatLine[]>>({});
  const [draft, setDraft] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [giftingKey, setGiftingKey] = useState<string | null>(null);
  const [rollingDonorId, setRollingDonorId] = useState<string | null>(null);
  const [cooldowns, setCooldowns] = useState<Record<string, number>>({});
  const [lastTopup, setLastTopup] = useState<TopupResultState | null>(null);
  const [tickNow, setTickNow] = useState(() => Date.now());
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && activeSocialSquadId) {
      setSelectedSquadId(activeSocialSquadId);
      const found = SOCIAL_SQUADS.find((s) => s.id === activeSocialSquadId);
      if (found) setTab(found.tier);
    }
  }, [open, activeSocialSquadId]);

  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => setTickNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open]);

  const activeSquad = useMemo(
    () => SOCIAL_SQUADS.find((s) => s.id === selectedSquadId) ?? null,
    [selectedSquadId],
  );

  const squadList = useMemo(
    () => SOCIAL_SQUADS.filter((s) => s.tier === tab),
    [tab],
  );

  const activeMessages = activeSquad ? chatBySquad[activeSquad.id] ?? [] : [];

  useEffect(() => {
    if (open && activeSquad) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeMessages.length, open, activeSquad]);

  if (!open) return null;

  const pushMsg = (squadId: string, line: SocialChatLine) => {
    setChatBySquad((prev) => ({
      ...prev,
      [squadId]: [...(prev[squadId] ?? []).slice(-35), line],
    }));
  };

  const mySkinId = save.equipped.skinId;
  const mySkinSwatch = getSkinSwatch(mySkinId);

  const handleJoin = (squad: SocialSquadDef) => {
    onJoinSocialSquad(squad);
    setSelectedSquadId(squad.id);
    setLastTopup(null);
    if (!chatBySquad[squad.id] || chatBySquad[squad.id].length === 0) {
      const openingLines: SocialChatLine[] = squad.members.map((m, idx) => ({
        id: `open_${squad.id}_${m.id}_${idx}`,
        sender: m.name,
        senderId: m.id,
        text: isAr ? m.openingAr : m.openingEn,
        accent: squad.tier === 'rich' ? 'amber' : 'cyan',
      }));
      setChatBySquad((prev) => ({ ...prev, [squad.id]: openingLines }));
      // Mirror first message to main lobby squad chat
      const first = squad.members[0];
      if (first) {
        onAppendSquadChat(first.name, isAr ? first.openingAr : first.openingEn, first.id);
      }
    }
  };

  const getCurrentMemberSkin = (m: SocialSquadMemberDef): string => {
    const live = save.partyMembers.find((pm) => pm.id === m.id);
    return live?.skinId ?? m.skinId;
  };

  const handleDressOne = (squad: SocialSquadDef, member: SocialSquadMemberDef) => {
    onDressMemberWithMySkin(member.id, member.name);
    onKarmaGain(4);
    const thanks = isAr
      ? `وااااع يا ${save.displayName}!! لبّستني سكنك (${mySkinSwatch.nameAr})، والله طالع أسطوري!!`
      : `WHOA ${save.displayName}!! You dressed me in ${mySkinSwatch.nameEn}, I look legendary!!`;
    pushMsg(squad.id, {
      id: `dress_${Date.now()}_${member.id}`,
      sender: member.name,
      senderId: member.id,
      text: thanks,
      accent: 'emerald',
    });
    onAppendSquadChat(member.name, thanks, member.id);
  };

  const handleDressAll = (squad: SocialSquadDef) => {
    onDressAllWithMySkin(squad);
    onKarmaGain(10);
    const sysLine = isAr
      ? `تم تلبيس كامل السكواد بسكنك: ${mySkinSwatch.nameAr}`
      : `Dressed the whole squad in your skin: ${mySkinSwatch.nameEn}`;
    pushMsg(squad.id, {
      id: `dress_all_${Date.now()}`,
      sender: isAr ? 'النظام' : 'System',
      senderId: 'sys',
      text: sysLine,
      system: true,
      accent: 'emerald',
    });
    const cheer = isAr
      ? `السكواد كله صار فخم بفضل ${save.displayName}! يلا ندخل نجلد السيرفر!`
      : `The whole squad looks mythic thanks to ${save.displayName}! Let us queue right now!`;
    const lead = squad.members[0];
    if (lead) {
      pushMsg(squad.id, {
        id: `cheer_${Date.now()}`,
        sender: lead.name,
        senderId: lead.id,
        text: cheer,
        accent: 'emerald',
      });
      onAppendSquadChat(lead.name, cheer, lead.id);
    }
  };

  const handleRichFlexOne = (squad: SocialSquadDef, member: SocialSquadMemberDef) => {
    const currentSkin = getCurrentMemberSkin(member);
    const nextSkin = pickNextRichSkin(currentSkin);
    const sw = getSkinSwatch(nextSkin);
    onRichMemberChangeSkin(member.id, member.name, nextSkin);
    const line = buildRichFlexLine(isAr ? sw.nameAr : sw.nameEn, isAr);
    pushMsg(squad.id, {
      id: `flex_${Date.now()}_${member.id}`,
      sender: member.name,
      senderId: member.id,
      text: line,
      accent: 'amber',
    });
    onAppendSquadChat(member.name, line, member.id);
  };

  const handleRichFlexAll = (squad: SocialSquadDef) => {
    const nextMap = onRichAllChangeSkins(squad);
    const lead = squad.members[0];
    const leadSkinId = lead ? (nextMap[lead.id] ?? lead.skinId) : null;
    const leadSwatch = leadSkinId ? getSkinSwatch(leadSkinId) : null;
    pushMsg(squad.id, {
      id: `flex_all_sys_${Date.now()}`,
      sender: isAr ? 'استعراض' : 'Flex',
      senderId: 'sys',
      text: isAr
        ? 'الأغنياء بدّلوا سكناتهم إلى سكنات ميثيك نادرة!'
        : 'Rich squad swapped into fresh mythic skins!',
      system: true,
      accent: 'amber',
    });
    if (lead && leadSwatch) {
      const line = buildRichFlexLine(isAr ? leadSwatch.nameAr : leadSwatch.nameEn, isAr);
      pushMsg(squad.id, {
        id: `flex_all_msg_${Date.now()}`,
        sender: lead.name,
        senderId: lead.id,
        text: line,
        accent: 'amber',
      });
      onAppendSquadChat(lead.name, line, lead.id);
    }
  };

  const handleCoinGift = (squad: SocialSquadDef, member: SocialSquadMemberDef) => {
    const ok = onCoinGiftToPoor(member.name, POOR_COIN_GIFT_AMOUNT);
    if (!ok) return;
    onKarmaGain(2);
    const thanks = isAr
      ? `تسلم إيدك يا ملك على ${POOR_COIN_GIFT_AMOUNT} عملة! والله فرّحتني!`
      : `Thank you so much king for the ${POOR_COIN_GIFT_AMOUNT} coins gift!`;
    pushMsg(squad.id, {
      id: `coin_${Date.now()}_${member.id}`,
      sender: member.name,
      senderId: member.id,
      text: thanks,
      accent: 'emerald',
    });
    onAppendSquadChat(member.name, thanks, member.id);
  };

  const handleGemGift = async (squad: SocialSquadDef, member: SocialSquadMemberDef, amountGems: number) => {
    const key = `${member.id}_${amountGems}`;
    if (giftingKey) return;
    if (!yosGemsInfinite && yosGems < amountGems) {
      onToast(
        isAr
          ? `رصيد الجواهر غير كافٍ (${yosGems.toLocaleString()} / ${amountGems.toLocaleString()})`
          : `Not enough gems (${yosGems.toLocaleString()} / ${amountGems.toLocaleString()})`,
      );
      return;
    }
    setGiftingKey(key);
    try {
      const res = await fetch('/api/social-squads/gift', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: save.id,
          displayName: save.displayName,
          recipientName: member.name,
          squadId: squad.id,
          amountGems,
          isTrialAccount,
          ...(isTrialAccount && permanentAccountEmail ? { accountEmail: permanentAccountEmail } : {}),
          ...(isTrialAccount && permanentSyncToken ? { syncToken: permanentSyncToken } : {}),
          idempotencyKey: `soc_gift_${save.id}_${member.id}_${Date.now()}`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        onToast(
          data.error === 'INSUFFICIENT_GEMS'
            ? isAr
              ? 'رصيد الجواهر غير كافٍ لإرسال الهدية'
              : 'Insufficient gems balance'
            : isAr
              ? 'تعذر إرسال الهدية الآن'
              : 'Could not send gift right now',
        );
        return;
      }
      if (isTrialAccount) {
        onTrialGemsDelta?.(
          -amountGems,
          typeof data.trialGemsBalance === 'number' ? data.trialGemsBalance : undefined,
        );
      } else if (data.economySnapshot) {
        onEconomySnapshotUpdate(data.economySnapshot as PlayerEconomySnapshot);
      }
      const karmaGain = amountGems >= 1000 ? 8 : amountGems >= 500 ? 5 : 3;
      onKarmaGain(karmaGain);
      const sysText = isAr
        ? `أرسلت ${amountGems.toLocaleString()} جوهرة إلى ${member.name}`
        : `Sent ${amountGems.toLocaleString()} gems to ${member.name}`;
      pushMsg(squad.id, {
        id: `gift_sys_${Date.now()}`,
        sender: isAr ? 'هدية' : 'Gift',
        senderId: 'sys',
        text: sysText,
        system: true,
        accent: 'amber',
      });
      const reply = isAr
        ? `مستحيييل!! ${amountGems.toLocaleString()} جوهرة ليا أنا؟! والله أحلى لاعب في اللعبة يا ${save.displayName}!!`
        : `NO WAY!! ${amountGems.toLocaleString()} gems for me?! Best player ever ${save.displayName}!!`;
      pushMsg(squad.id, {
        id: `gift_ty_${Date.now()}`,
        sender: member.name,
        senderId: member.id,
        text: reply,
        accent: 'emerald',
      });
      onAppendSquadChat(member.name, reply, member.id);
      onToast(sysText);
    } catch {
      onToast(isAr ? 'تعذر الاتصال بالسيرفر' : 'Network error');
    } finally {
      setGiftingKey(null);
    }
  };

  const handleRequestTopup = async (squad: SocialSquadDef, member: SocialSquadMemberDef, customMessage?: string) => {
    if (rollingDonorId) return;
    const cdUntil = cooldowns[member.id] ?? 0;
    if (cdUntil > Date.now()) {
      const sec = Math.ceil((cdUntil - Date.now()) / 1000);
      onToast(isAr ? `انتظر ${sec} ثانية قبل الطلب من ${member.name} مجدداً` : `Wait ${sec}s to ask ${member.name} again`);
      return;
    }

    setRollingDonorId(member.id);
    const askText =
      customMessage ||
      (isAr ? `${member.name} يا غالي ممكن تشحنلي شحنة حلوة؟` : `Hey ${member.name}, any chance for a lucky top-up?`);
    pushMsg(squad.id, {
      id: `ask_${Date.now()}`,
      sender: save.displayName,
      senderId: 'self',
      text: askText,
      isPlayer: true,
      accent: 'cyan',
    });

    try {
      const res = await fetch('/api/social-squads/request-topup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: save.id,
          displayName: save.displayName,
          donorId: member.id,
          donorName: member.name,
          generosity: member.generosity ?? 'mid',
          karmaBonus,
          lang,
          message: askText,
          isTrialAccount,
          ...(isTrialAccount && permanentAccountEmail ? { accountEmail: permanentAccountEmail } : {}),
          ...(isTrialAccount && permanentSyncToken ? { syncToken: permanentSyncToken } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        if (data.cooldownUntil) {
          setCooldowns((prev) => ({ ...prev, [member.id]: Number(data.cooldownUntil) }));
        }
        onToast(
          data.error === 'COOLDOWN'
            ? isAr
              ? `جرّب بعد ${data.remainingSec ?? 30} ثانية أو مع عضو آخر`
              : `Try in ${data.remainingSec ?? 30}s or ask another VIP`
            : isAr
              ? 'تعذر طلب الشحنة الآن'
              : 'Top-up request failed',
        );
        return;
      }

      if (data.cooldownUntil) {
        setCooldowns((prev) => ({ ...prev, [member.id]: Number(data.cooldownUntil) }));
      }
      if (isTrialAccount) {
        const awarded = Number(data.gemsAwarded) || 0;
        if (awarded > 0 || typeof data.trialGemsBalance === 'number') {
          onTrialGemsDelta?.(
            awarded,
            typeof data.trialGemsBalance === 'number' ? data.trialGemsBalance : undefined,
          );
        }
      } else if (data.economySnapshot) {
        onEconomySnapshotUpdate(data.economySnapshot as PlayerEconomySnapshot);
      }

      const gemsAwarded = Number(data.gemsAwarded) || 0;
      const outcome = data.outcome as TopupResultState['outcome'];
      setLastTopup({
        donorName: member.name,
        outcome,
        gemsAwarded,
        roll: Number(data.roll) || 0,
      });

      const accent = gemsAwarded > 0 ? 'emerald' : outcome === 'challenge' ? 'amber' : 'rose';
      pushMsg(squad.id, {
        id: `vip_rep_${Date.now()}`,
        sender: member.name,
        senderId: member.id,
        text: String(data.reply || ''),
        accent,
      });
      onAppendSquadChat(member.name, String(data.reply || ''), member.id);

      if (gemsAwarded > 0) {
        pushMsg(squad.id, {
          id: `vip_sys_${Date.now()}`,
          sender: isAr ? 'شحنة' : 'Top-Up',
          senderId: 'sys',
          text: isAr
            ? `مبروك! تم إضافة +${gemsAwarded.toLocaleString()} جوهرة إلى رصيدك`
            : `Congrats! +${gemsAwarded.toLocaleString()} gems added to your wallet`,
          system: true,
          accent: 'emerald',
        });
        onToast(
          isAr
            ? `حظك ضرب! +${gemsAwarded.toLocaleString()} جوهرة من ${member.name}`
            : `Lucky hit! +${gemsAwarded.toLocaleString()} gems from ${member.name}`,
        );
      }
    } catch {
      onToast(isAr ? 'خطأ في الاتصال' : 'Connection error');
    } finally {
      setRollingDonorId(null);
    }
  };

  const handleSendChat = async (customText?: string) => {
    if (!activeSquad || chatSending) return;
    const text = (customText ?? draft).trim();
    if (!text) return;
    setDraft('');
    pushMsg(activeSquad.id, {
      id: `me_${Date.now()}`,
      sender: save.displayName,
      senderId: 'self',
      text,
      isPlayer: true,
      accent: 'cyan',
    });
    onAppendSquadChat(save.displayName, text, 'self');
    setChatSending(true);
    try {
      const targetMember =
        activeSquad.members[Math.floor(Math.random() * activeSquad.members.length)] ?? activeSquad.members[0];
      const dressedInMySkin = getCurrentMemberSkin(targetMember) === mySkinId;
      const res = await fetch('/api/social-squads/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tier: activeSquad.tier,
          memberName: targetMember.name,
          playerName: save.displayName,
          message: text,
          dressedInMySkin,
          lang,
        }),
      });
      const data = await res.json();
      if (res.ok && data.reply) {
        pushMsg(activeSquad.id, {
          id: `bot_${Date.now()}`,
          sender: targetMember.name,
          senderId: targetMember.id,
          text: String(data.reply),
          accent: activeSquad.tier === 'rich' ? 'amber' : 'cyan',
        });
        onAppendSquadChat(targetMember.name, String(data.reply), targetMember.id);
      }
    } catch {
      // ignore transient chat error
    } finally {
      setChatSending(false);
    }
  };

  const quickPrompts =
    activeSquad?.tier === 'rich'
      ? isAr
        ? ['سلام يا غالي ممكن شحنة؟', 'يلا ننزل قيم وأوريك لعبي!', 'أنا أساعد الفقراء دايماً!']
        : ['Hey rich king any top-up?', 'Let us queue and watch me carry!', 'I always help poor squads!']
      : isAr
        ? ['أبشر! بلبّسكم سكني الحين', 'تستاهلوا هدية يا أبطال', 'يلا نلعب قيم سوا!']
        : ['I will dress you in my skin!', 'You guys deserve a gift', 'Let us drop into a match!'];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-2 sm:p-4"
      dir={isAr ? 'rtl' : 'ltr'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] rounded-2xl bg-[#0d1320] border border-amber-400/40 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 bg-[#141c2f] border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            {activeSquad && (
              <button
                type="button"
                onClick={() => setSelectedSquadId(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0"
                title={isAr ? 'قائمة السكوادات' : 'All Squads'}
              >
                <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
              </button>
            )}
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center shrink-0">
              {tab === 'rich' ? (
                <Crown className="w-5 h-5 text-amber-300" />
              ) : (
                <HeartHandshake className="w-5 h-5 text-emerald-300" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-black text-white truncate">
                {activeSquad
                  ? isAr
                    ? activeSquad.nameAr
                    : activeSquad.nameEn
                  : isAr
                    ? 'سكوادات الفقراء والأغنياء'
                    : 'Poor & Rich Squads'}
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-300">
                <span className="inline-flex items-center gap-1 text-cyan-300 font-bold">
                  <Gem className="w-3 h-3" />
                  {yosGemsInfinite ? '∞' : yosGems.toLocaleString()}
                </span>
                <span className="text-slate-500">·</span>
                <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
                  <Coins className="w-3 h-3" />
                  {save.yosCoins.toLocaleString()}
                </span>
                <span className="text-slate-500">·</span>
                <span className="inline-flex items-center gap-1 text-emerald-300 font-bold">
                  <Sparkles className="w-3 h-3" />
                  {isAr ? `حظ الكرم +${karmaBonus}%` : `Luck +${karmaBonus}%`}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasOriginalSquadBackup && (
              <button
                type="button"
                onClick={() => {
                  onRestoreOriginalSquad();
                  setSelectedSquadId(null);
                }}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-700/80 hover:bg-slate-600 text-[11px] font-bold text-white"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{isAr ? 'ارجع لسكوادي' : 'My Squad'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tier Tabs (browse mode) */}
        {!activeSquad && (
          <div className="flex items-center gap-2 px-4 py-2.5 bg-[#0f1626] border-b border-white/10">
            <button
              type="button"
              onClick={() => setTab('poor')}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-xs sm:text-sm font-black border transition-colors ${
                tab === 'poor'
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Gift className="w-4 h-4" />
              <span>{isAr ? 'سكوادات فقراء (هدايا وتلبيس سكنك)' : 'Poor Squads (Gift & Dress)'}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('rich')}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-xs sm:text-sm font-black border transition-colors ${
                tab === 'rich'
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Crown className="w-4 h-4" />
              <span>{isAr ? 'سكوادات أغنياء (شحن حسب حظك)' : 'Rich Squads (Lucky Top-Up)'}</span>
            </button>
          </div>
        )}

        {/* BODY */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          {!activeSquad ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {squadList.map((sq) => {
                const isJoined = activeSocialSquadId === sq.id;
                return (
                  <div
                    key={sq.id}
                    className={`rounded-2xl p-3.5 border flex flex-col gap-3 transition-colors ${
                      sq.tier === 'rich'
                        ? 'bg-[#1a1829] border-amber-400/35 hover:border-amber-400/70'
                        : 'bg-[#111b2a] border-emerald-400/30 hover:border-emerald-400/65'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-black text-white">{isAr ? sq.nameAr : sq.nameEn}</div>
                        <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                          {isAr ? sq.taglineAr : sq.taglineEn}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-black border ${
                            sq.tier === 'rich'
                              ? 'bg-amber-500/20 text-amber-200 border-amber-400/40'
                              : 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                          }`}
                        >
                          {sq.tag}
                        </span>
                        {sq.tier === 'rich' && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-fuchsia-500/15 border border-fuchsia-400/35 text-[9px] font-bold text-fuchsia-200">
                            <Shuffle className="w-2.5 h-2.5" />
                            <span>{isAr ? 'يغيّرون سكناتهم' : 'Auto Flex'}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      {sq.members.map((m) => {
                        const liveSkin = getCurrentMemberSkin(m);
                        const sw = getSkinSwatch(liveSkin);
                        return (
                          <div
                            key={m.id}
                            className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-black/30 border border-white/5"
                          >
                            <div
                              className="w-7 h-7 rounded-lg border shrink-0 flex items-center justify-center text-[10px] font-black text-white"
                              style={{ background: sw.bg, borderColor: sw.border }}
                            >
                              {m.level}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-white truncate">{m.name}</div>
                              <div className="text-[10px] text-slate-400 truncate">
                                {isAr ? m.roleAr : m.roleEn} · 💎 {m.gemsDisplay}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleJoin(sq)}
                      className={`mt-auto w-full py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-transform active:scale-95 ${
                        sq.tier === 'rich'
                          ? 'bg-amber-400 hover:bg-amber-300 text-[#0b0e14]'
                          : 'bg-emerald-400 hover:bg-emerald-300 text-[#06150e]'
                      }`}
                    >
                      <Users className="w-4 h-4" />
                      <span>
                        {isJoined
                          ? isAr
                            ? 'فتح دردشة السكواد'
                            : 'Open Squad Room'
                          : isAr
                            ? 'دخول السكواد واللعب'
                            : 'Join Squad'}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              {/* Left: Squad Members & Actions */}
              <div className="lg:col-span-6 flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-slate-200">
                      {isAr ? 'أعضاء السكواد (في اللوبي والمباراة)' : 'Squad Members (Lobby & Match)'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeSquad.tier === 'poor' && (
                      <button
                        type="button"
                        onClick={() => handleDressAll(activeSquad)}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-500 hover:bg-violet-400 text-white text-[11px] font-black transition-transform active:scale-95"
                      >
                        <Shirt className="w-3.5 h-3.5" />
                        <span>{isAr ? 'لبّس الكل سكني' : 'Dress All'}</span>
                      </button>
                    )}
                    {activeSquad.tier === 'rich' && (
                      <>
                        <button
                          type="button"
                          onClick={onToggleAutoFlexRich}
                          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-black border transition-colors ${
                            autoFlexRich
                              ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200 hover:bg-emerald-500/30'
                              : 'bg-white/5 border-white/15 text-slate-300 hover:bg-white/10'
                          }`}
                          title={isAr ? 'تبديل السكنات تلقائياً في اللوبي' : 'Auto-swap skins in lobby'}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              autoFlexRich ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                            }`}
                          />
                          <span>{isAr ? 'تبديل تلقائي' : 'Auto'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRichFlexAll(activeSquad)}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-fuchsia-500 hover:bg-fuchsia-400 text-white text-[11px] font-black transition-transform active:scale-95"
                        >
                          <Shuffle className="w-3.5 h-3.5" />
                          <span>{isAr ? 'غيّر سكناتهم' : 'Swap Skins'}</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onStartMatch();
                      }}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0b0e14] text-[11px] font-black transition-transform active:scale-95"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{isAr ? 'العب معهم' : 'Play'}</span>
                    </button>
                  </div>
                </div>

                {/* Result Banner for Rich Squad Luck Roll */}
                {activeSquad.tier === 'rich' && lastTopup && (
                  <div
                    className={`rounded-xl px-3 py-2.5 border flex items-center justify-between gap-2 ${
                      lastTopup.gemsAwarded > 0
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                        : lastTopup.outcome === 'challenge'
                          ? 'bg-amber-500/15 border-amber-400/50 text-amber-100'
                          : 'bg-rose-500/15 border-rose-400/50 text-rose-100'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-black">
                      <Dice5 className="w-4 h-4 shrink-0" />
                      <span>
                        {lastTopup.gemsAwarded > 0
                          ? isAr
                            ? `${lastTopup.donorName} شحنلك +${lastTopup.gemsAwarded.toLocaleString()} جوهرة!`
                            : `${lastTopup.donorName} topped up +${lastTopup.gemsAwarded.toLocaleString()} gems!`
                          : lastTopup.outcome === 'challenge'
                            ? isAr
                              ? `${lastTopup.donorName}: العب قيم الأول بعدين الشحن!`
                              : `${lastTopup.donorName}: Play a match first!`
                            : isAr
                              ? `${lastTopup.donorName}: ما حالفك الحظ هالمرة!`
                              : `${lastTopup.donorName}: No luck this time!`}
                      </span>
                    </div>
                    <span className="text-[10px] font-num font-black opacity-85">
                      {lastTopup.roll}/99
                    </span>
                  </div>
                )}

                {activeSquad.members.map((m) => {
                  const liveSkinId = getCurrentMemberSkin(m);
                  const sw = getSkinSwatch(liveSkinId);
                  const wearingMine = liveSkinId === mySkinId;
                  const cdUntil = cooldowns[m.id] ?? 0;
                  const cdSec = cdUntil > tickNow ? Math.ceil((cdUntil - tickNow) / 1000) : 0;

                  return (
                    <div
                      key={m.id}
                      className={`rounded-xl p-3 border flex flex-col gap-2 ${
                        activeSquad.tier === 'rich'
                          ? 'bg-[#1a1829] border-amber-400/30'
                          : 'bg-[#111b2a] border-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-10 h-10 rounded-xl border-2 shrink-0 flex items-center justify-center text-xs font-black text-white shadow"
                          style={{ background: sw.bg, borderColor: sw.border }}
                        >
                          {m.level}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-black text-white truncate">{m.name}</span>
                            {wearingMine && activeSquad.tier === 'poor' && (
                              <span className="px-1.5 py-0.5 rounded bg-violet-500/25 border border-violet-400/50 text-[10px] font-black text-violet-200">
                                {isAr ? 'يلبس سكنك' : 'Your Skin'}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-300 truncate">
                            {isAr ? sw.nameAr : sw.nameEn} · 💎 {m.gemsDisplay}
                          </div>
                        </div>
                      </div>

                      {activeSquad.tier === 'poor' ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDressOne(activeSquad, m)}
                            disabled={wearingMine}
                            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-black border transition-colors ${
                              wearingMine
                                ? 'bg-violet-500/15 border-violet-400/30 text-violet-300 cursor-default'
                                : 'bg-violet-500 hover:bg-violet-400 border-violet-300 text-white'
                            }`}
                          >
                            <Shirt className="w-3.5 h-3.5" />
                            <span>
                              {wearingMine
                                ? isAr
                                  ? 'لابِس سكنك'
                                  : 'Wearing'
                                : isAr
                                  ? 'لبّسه سكني'
                                  : 'Dress My Skin'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCoinGift(activeSquad, m)}
                            className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-[11px] font-bold"
                          >
                            <Coins className="w-3 h-3" />
                            <span>{POOR_COIN_GIFT_AMOUNT}</span>
                          </button>
                          {POOR_SQUAD_GIFT_AMOUNTS.map((amt) => {
                            const busy = giftingKey === `${m.id}_${amt}`;
                            return (
                              <button
                                key={amt}
                                type="button"
                                disabled={Boolean(giftingKey)}
                                onClick={() => void handleGemGift(activeSquad, m, amt)}
                                className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-[11px] font-bold disabled:opacity-50"
                              >
                                {busy ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Gem className="w-3 h-3" />
                                )}
                                <span>{amt}</span>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={rollingDonorId === m.id || cdSec > 0}
                            onClick={() => void handleRequestTopup(activeSquad, m)}
                            className="flex-1 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-300 text-[#0b0e14] text-xs font-black flex items-center justify-center gap-1.5 transition-transform active:scale-95"
                          >
                            {rollingDonorId === m.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Dice5 className="w-4 h-4" />
                            )}
                            <span>
                              {cdSec > 0
                                ? isAr
                                  ? `انتظر ${cdSec}ث`
                                  : `Wait ${cdSec}s`
                                : isAr
                                  ? 'اطلب شحنة (حسب حظك)'
                                  : 'Request Top-Up (Luck)'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRichFlexOne(activeSquad, m)}
                            className="px-2.5 py-2 rounded-lg bg-fuchsia-500/20 hover:bg-fuchsia-500/35 border border-fuchsia-400/50 text-fuchsia-200 text-xs font-black flex items-center justify-center gap-1 shrink-0 transition-transform active:scale-95"
                            title={isAr ? 'غيّر سكنه إلى سكن نادر' : 'Switch to a rare skin'}
                          >
                            <Shuffle className="w-3.5 h-3.5" />
                            <span>{isAr ? 'غيّر سكنه' : 'Skin'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Right: Live Squad Chat */}
              <div className="lg:col-span-6 rounded-xl bg-[#090d16] border border-white/10 flex flex-col h-[340px] lg:h-[430px] overflow-hidden">
                <div className="px-3 py-2 bg-[#121929] border-b border-white/10 flex items-center justify-between text-xs font-black text-white">
                  <span>{isAr ? 'دردشة السكواد المباشرة' : 'Squad Chat'}</span>
                  <span className="text-[10px] text-slate-400">
                    {activeSquad.tier === 'rich'
                      ? isAr
                        ? 'اسألهم يشحنولك'
                        : 'Talk & ask for top-up'
                      : isAr
                        ? 'اهدِهم أو لبّسهم سكنك'
                        : 'Gift or dress them'}
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto p-2.5 flex flex-col gap-1.5">
                  {activeMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`rounded-xl px-2.5 py-1.5 border text-xs leading-relaxed ${
                        msg.system
                          ? 'bg-amber-500/10 border-amber-400/30 text-amber-200 text-center font-bold'
                          : msg.isPlayer
                            ? 'bg-cyan-500/15 border-cyan-400/35 text-cyan-50 ms-6'
                            : msg.accent === 'emerald'
                              ? 'bg-emerald-500/12 border-emerald-400/35 text-emerald-50 me-4'
                              : msg.accent === 'amber'
                                ? 'bg-amber-500/12 border-amber-400/35 text-amber-50 me-4'
                                : msg.accent === 'rose'
                                  ? 'bg-rose-500/12 border-rose-400/35 text-rose-50 me-4'
                                  : 'bg-slate-800/80 border-white/10 text-slate-100 me-4'
                      }`}
                    >
                      {!msg.system && (
                        <div className="text-[10px] font-black opacity-80 mb-0.5">{msg.sender}</div>
                      )}
                      <div>{msg.text}</div>
                    </div>
                  ))}
                  {chatSending && (
                    <div className="text-[11px] text-slate-400 px-2 flex items-center gap-1.5">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>{isAr ? 'يكتب...' : 'Typing...'}</span>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Quick prompts */}
                <div className="px-2 pt-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {quickPrompts.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => void handleSendChat(p)}
                      className="px-2 py-1 rounded-lg bg-white/8 hover:bg-white/15 border border-white/10 text-[10px] font-bold text-slate-200 whitespace-nowrap shrink-0"
                    >
                      {p}
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSendChat();
                  }}
                  className="p-2 flex items-center gap-1.5"
                >
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={
                      activeSquad.tier === 'rich'
                        ? isAr
                          ? 'تكلّم مع الأغنياء واطلب شحنة...'
                          : 'Chat with VIPs and ask for top-up...'
                        : isAr
                          ? 'رد على الفقراء...'
                          : 'Reply to the squad...'
                    }
                    className="flex-1 bg-[#141c2f] border border-white/15 rounded-lg px-2.5 py-2 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    disabled={chatSending || !draft.trim()}
                    className="px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-[#0b0e14] flex items-center justify-center"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
