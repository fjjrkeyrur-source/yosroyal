import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Crown,
  Flame,
  Gem,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import type { Language, PlayerSave } from '../game/types';
import type { PlayerEconomySnapshot } from '../game/primeApi';

export interface CosmicBunnyClaim {
  serial: number;
  serialFormatted: string;
  ownerId: string;
  ownerName: string;
  isRichVip: boolean;
  tierLabel: string;
  gemsSpent: number;
  spinsUsed: number;
  claimedAt: string;
}

interface CosmicBunnyBurnLog {
  id: string;
  actorId: string;
  actorName: string;
  isRichVip: boolean;
  kind: 'spin' | 'claim';
  spinsCount: number;
  gemsSpent: number;
  serial?: number;
  serialFormatted?: string;
  at: string;
}

interface CosmicBunnyStatePayload {
  ok: boolean;
  skinId: string;
  nextSerial: number;
  nextSerialFormatted: string;
  totalClaims: number;
  totalSpins: number;
  totalGemsBurned: number;
  spinCostSingle: number;
  spinCostTen: number;
  pityMax: number;
  tokensRequired: number;
  progress: {
    spins: number;
    gemsSpent: number;
    tokens: number;
    pity: number;
    claimedSerial: number | null;
  };
  playerClaim: CosmicBunnyClaim | null;
  recentClaims: CosmicBunnyClaim[];
  burnFeed: CosmicBunnyBurnLog[];
}

interface CosmicBunnyEventScreenProps {
  lang: Language;
  save: PlayerSave;
  cloudEmail?: string | null;
  yosGems: number;
  yosGemsInfinite: boolean;
  isTrialAccount?: boolean;
  permanentAccountEmail?: string;
  permanentSyncToken?: string;
  onBack: () => void;
  onEquipSkin: (skinId: string) => void;
  onPreviewInLobby: (skinId: string) => void;
  onEconomySnapshotUpdate: (snap: PlayerEconomySnapshot) => void;
  onTrialGemsDelta?: (delta: number, authoritativeBalance?: number) => void;
  onUnlockLocalSkin: (skinId: string) => void;
  onRichVipWon?: (claims: CosmicBunnyClaim[]) => void;
  onToast: (msg: string) => void;
}

/** Crisp Neon Diamond First-Edition Crest matching the user's reference image */
const FirstEditionBadge: React.FC<{
  serialFormatted: string;
  claimed: boolean;
  isAr: boolean;
  size?: 'md' | 'lg';
}> = ({ serialFormatted, claimed, isAr, size = 'md' }) => {
  const isLg = size === 'lg';
  return (
    <div
      className={`relative flex flex-col items-center select-none ${
        isLg ? 'scale-105 sm:scale-115' : ''
      }`}
    >
      {/* Ambient cyan-violet back glow */}
      <div className="absolute -inset-4 rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.45)_0%,rgba(147,51,234,0.35)_45%,transparent_72%)] blur-xl pointer-events-none" />

      {/* Bunny Crest SVG */}
      <div className="relative z-10 -mb-4">
        <svg
          width={isLg ? 128 : 104}
          height={isLg ? 104 : 84}
          viewBox="0 0 120 100"
          className="drop-shadow-[0_0_16px_rgba(56,189,248,0.75)]"
        >
          {/* Diamond frame behind bunny */}
          <polygon
            points="60,12 96,52 60,92 24,52"
            fill="#1e1038"
            stroke="#38bdf8"
            strokeWidth="3.5"
          />
          <polygon
            points="60,19 89,52 60,85 31,52"
            fill="none"
            stroke="#a855f7"
            strokeWidth="1.8"
          />
          {/* Blue flame tuft behind ears */}
          <path
            d="M54 32 Q60 6 69 24 Q66 30 62 34 Z"
            fill="#38bdf8"
            opacity="0.9"
          />
          {/* Ears */}
          <path
            d="M46 46 L34 10 L53 36 Z"
            fill="#0b0816"
            stroke="#c4b5fd"
            strokeWidth="2"
          />
          <path
            d="M44 40 L38 18 L50 36 Z"
            fill="#7c3aed"
          />
          <path
            d="M74 46 L86 10 L67 36 Z"
            fill="#0b0816"
            stroke="#c4b5fd"
            strokeWidth="2"
          />
          <path
            d="M76 40 L82 18 L70 36 Z"
            fill="#7c3aed"
          />
          {/* Bunny head */}
          <ellipse
            cx="60"
            cy="55"
            rx="21"
            ry="18"
            fill="#0d0a1a"
            stroke="#38bdf8"
            strokeWidth="2"
          />
          {/* Glowing angry cyan eyes */}
          <path d="M44 51 L56 55 L46 58 Z" fill="#7dd3fc" />
          <path d="M76 51 L64 55 L74 58 Z" fill="#7dd3fc" />
          {/* Nose */}
          <polygon points="57,61 63,61 60,64" fill="#38bdf8" />
          {/* Scarf base */}
          <path
            d="M42 70 Q60 77 78 70 L74 79 Q60 85 46 79 Z"
            fill="#7c3aed"
            stroke="#38bdf8"
            strokeWidth="1.5"
          />
        </svg>
      </div>

      {/* Sharp angled serial number plate */}
      <div className="relative z-20 px-5 sm:px-6 py-1.5 bg-gradient-to-r from-[#2e1065] via-[#0c1a40] to-[#3b0764] border-2 border-cyan-300 shadow-[0_0_22px_rgba(56,189,248,0.65),inset_0_0_12px_rgba(168,85,247,0.55)] [clip-path:polygon(8%_0%,92%_0%,100%_50%,92%_100%,8%_100%,0%_50%)]">
        <div
          className={`font-num font-black tracking-[0.14em] text-transparent bg-clip-text bg-gradient-to-b from-white via-cyan-100 to-purple-300 drop-shadow-[0_2px_6px_rgba(56,189,248,0.9)] ${
            isLg ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-xl'
          }`}
        >
          {serialFormatted}
        </div>
      </div>

      {/* Claimed status stamp */}
      <div
        className={`relative z-10 -mt-1 px-6 py-1 rounded-b-lg text-[11px] font-black tracking-wide border-x border-b ${
          claimed
            ? 'bg-gradient-to-r from-cyan-400/90 via-indigo-400/90 to-fuchsia-400/90 border-cyan-200 text-[#090516] shadow-[0_6px_18px_rgba(56,189,248,0.5)]'
            : 'bg-white/10 border-white/25 text-cyan-100'
        }`}
      >
        {claimed
          ? isAr
            ? 'تمت المطالبة'
            : 'CLAIMED'
          : isAr
            ? 'الإصدار التالي المتاح'
            : 'NEXT EDITION'}
      </div>
    </div>
  );
};

export const CosmicBunnyEventScreen: React.FC<CosmicBunnyEventScreenProps> = ({
  lang,
  save,
  cloudEmail = null,
  yosGems,
  yosGemsInfinite,
  isTrialAccount = false,
  permanentAccountEmail,
  permanentSyncToken,
  onBack,
  onEquipSkin,
  onPreviewInLobby,
  onEconomySnapshotUpdate,
  onTrialGemsDelta,
  onUnlockLocalSkin,
  onRichVipWon,
  onToast,
}) => {
  const isAr = lang === 'ar';
  const [data, setData] = useState<CosmicBunnyStatePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [spinning, setSpinning] = useState(false);
  const [burning, setBurning] = useState(false);
  const [autoBurn, setAutoBurn] = useState(true);
  const [tab, setTab] = useState<'serials' | 'feed'>('serials');
  const [lastRewards, setLastRewards] = useState<
    Array<{ labelAr: string; labelEn: string; kind: 'grand' | 'tokens' | 'bonus' }>
  >([]);
  const [celebrationClaim, setCelebrationClaim] = useState<CosmicBunnyClaim | null>(null);

  const loadEventState = useCallback(async () => {
    try {
      const qs = new URLSearchParams({
        playerId: save.id,
        ...(cloudEmail ? { email: cloudEmail } : {}),
        ...(isTrialAccount ? { isTrialAccount: '1' } : {}),
        ...(isTrialAccount && permanentAccountEmail ? { accountEmail: permanentAccountEmail } : {}),
      });
      const res = await fetch(`/api/cosmic-bunny/state?${qs.toString()}`);
      const json = (await res.json()) as CosmicBunnyStatePayload;
      if (json.ok) {
        setData(json);
      }
    } catch {
      // ignore transient error
    } finally {
      setLoading(false);
    }
  }, [save.id, isTrialAccount, permanentAccountEmail]);

  useEffect(() => {
    void loadEventState();
  }, [loadEventState]);

  const triggerRichBurn = useCallback(
    async (burst = 1, auto = false) => {
      if (burning && !auto) return;
      if (!auto) setBurning(true);
      try {
        const res = await fetch('/api/cosmic-bunny/rich-burn', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerId: save.id,
            ...(cloudEmail ? { email: cloudEmail } : {}),
            isTrialAccount,
            ...(isTrialAccount && permanentAccountEmail ? { accountEmail: permanentAccountEmail } : {}),
            burst,
            auto,
          }),
        });
        const json = await res.json();
        if (json.ok) {
          setData(json as CosmicBunnyStatePayload);
          const wonList = Array.isArray(json.newRichClaims) ? (json.newRichClaims as CosmicBunnyClaim[]) : [];
          if (wonList.length > 0) {
            onRichVipWon?.(wonList);
            const first = wonList[0];
            if (!auto) {
              onToast(
                isAr
                  ? `👑 ${first.ownerName} حصل على الإصدار الأولي ${first.serialFormatted}!`
                  : `👑 ${first.ownerName} claimed First Edition ${first.serialFormatted}!`,
              );
            }
          }
        }
      } catch {
        // ignore
      } finally {
        if (!auto) setBurning(false);
      }
    },
    [burning, isAr, isTrialAccount, onRichVipWon, onToast, permanentAccountEmail, save.id],
  );

  // Automatic live Rich VIP burning while event screen is open
  useEffect(() => {
    if (!autoBurn) return;
    const id = window.setInterval(() => {
      void triggerRichBurn(1, true);
    }, 6500);
    return () => window.clearInterval(id);
  }, [autoBurn, triggerRichBurn]);

  const handleSpin = async (mode: 'single' | 'ten') => {
    if (spinning || !data) return;
    const cost = mode === 'ten' ? data.spinCostTen : data.spinCostSingle;
    if (!yosGemsInfinite && yosGems < cost) {
      onToast(
        isAr
          ? `رصيد الجواهر غير كافٍ (${yosGems.toLocaleString()} / ${cost.toLocaleString()})`
          : `Not enough gems (${yosGems.toLocaleString()} / ${cost.toLocaleString()})`,
      );
      return;
    }

    setSpinning(true);
    try {
      const res = await fetch('/api/cosmic-bunny/spin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: save.id,
          displayName: save.displayName,
          ...(cloudEmail ? { email: cloudEmail } : {}),
          mode,
          isTrialAccount,
          ...(isTrialAccount && permanentAccountEmail ? { accountEmail: permanentAccountEmail } : {}),
          ...(isTrialAccount && permanentSyncToken ? { syncToken: permanentSyncToken } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        onToast(
          json.error === 'INSUFFICIENT_GEMS'
            ? isAr
              ? 'رصيد الجواهر غير كافٍ'
              : 'Insufficient gems'
            : isAr
              ? 'تعذر تنفيذ السحب الآن'
              : 'Spin failed',
        );
        return;
      }

      if (isTrialAccount) {
        onTrialGemsDelta?.(
          -cost,
          typeof json.trialGemsBalance === 'number' ? json.trialGemsBalance : undefined,
        );
      } else if (json.economySnapshot) {
        onEconomySnapshotUpdate(json.economySnapshot as PlayerEconomySnapshot);
      }

      setData(json as CosmicBunnyStatePayload);
      setLastRewards(Array.isArray(json.rewards) ? json.rewards.slice(0, 10) : []);

      if (json.newClaim) {
        const claim = json.newClaim as CosmicBunnyClaim;
        onUnlockLocalSkin(data.skinId);
        setCelebrationClaim(claim);
        onToast(
          isAr
            ? `تهانينا! حصلت على الإصدار الأولي ${claim.serialFormatted}!`
            : `Congrats! You claimed First Edition ${claim.serialFormatted}!`,
        );
      } else {
        onToast(
          isAr
            ? `حصلت على +${json.tokensGained ?? 0} رمز كوزموس!`
            : `Earned +${json.tokensGained ?? 0} Cosmic Tokens!`,
        );
      }
    } catch {
      onToast(isAr ? 'خطأ في الاتصال' : 'Network error');
    } finally {
      setSpinning(false);
    }
  };

  const handleExchange = async () => {
    if (spinning || !data) return;
    setSpinning(true);
    try {
      const res = await fetch('/api/cosmic-bunny/exchange', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: save.id,
          displayName: save.displayName,
          ...(cloudEmail ? { email: cloudEmail } : {}),
          isTrialAccount,
          ...(isTrialAccount && permanentAccountEmail ? { accountEmail: permanentAccountEmail } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        onToast(isAr ? 'رموزك غير كافية للاستبدال' : 'Not enough tokens yet');
        return;
      }
      if (!isTrialAccount && json.economySnapshot) {
        onEconomySnapshotUpdate(json.economySnapshot as PlayerEconomySnapshot);
      }
      setData(json as CosmicBunnyStatePayload);
      if (json.newClaim) {
        const claim = json.newClaim as CosmicBunnyClaim;
        onUnlockLocalSkin(data.skinId);
        setCelebrationClaim(claim);
      }
    } catch {
      onToast(isAr ? 'خطأ في الاتصال' : 'Network error');
    } finally {
      setSpinning(false);
    }
  };

  const hasClaimed = Boolean(data?.playerClaim);
  const ownedInSave = save.ownedCosmetics.includes('skin_cosmic_bunny_zero') || hasClaimed;
  const equipped = save.equipped.skinId === 'skin_cosmic_bunny_zero';
  const activeBadgeSerial = data?.playerClaim?.serialFormatted ?? data?.nextSerialFormatted ?? 'NO.00001';
  const activeSerialNum = data?.playerClaim?.serial ?? data?.nextSerial ?? 1;
  const pityPct = data ? Math.min(100, Math.round((data.progress.pity / data.pityMax) * 100)) : 0;
  const tokensPct = data
    ? Math.min(100, Math.round((data.progress.tokens / data.tokensRequired) * 100))
    : 0;

  return (
    <div
      className="fixed inset-0 z-40 overflow-y-auto bg-[#0b0618] text-white"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Cosmic Nebula Starfield Backdrop */}
      <div className="fixed inset-0 pointer-events-none bg-[radial-gradient(circle_at_22%_30%,rgba(124,58,237,0.42),transparent_46%),radial-gradient(circle_at_80%_25%,rgba(56,189,248,0.28),transparent_42%),radial-gradient(circle_at_55%_80%,rgba(168,85,247,0.32),transparent_52%),linear-gradient(135deg,#070312_0%,#14082c_45%,#080d22_100%)]" />
      <div
        className="fixed inset-0 pointer-events-none opacity-45"
        style={{
          backgroundImage:
            'radial-gradient(1.5px 1.5px at 20px 30px, #fff, transparent), radial-gradient(2px 2px at 110px 75px, #7dd3fc, transparent), radial-gradient(1.5px 1.5px at 210px 140px, #e9d5ff, transparent), radial-gradient(1.2px 1.2px at 65px 180px, #fff, transparent)',
          backgroundSize: '260px 220px',
        }}
      />

      <div className="relative z-10 max-w-6xl mx-auto px-3 sm:px-5 py-3 sm:py-5 pb-14">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-2 mb-4">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-black transition-colors"
          >
            <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
            <span>{isAr ? 'رجوع للوبي' : 'Back'}</span>
          </button>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/50 border border-cyan-400/45 text-xs font-black text-cyan-100">
              <Gem className="w-4 h-4 text-cyan-300" />
              <span className="font-num">{yosGemsInfinite ? '∞' : yosGems.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={() => setAutoBurn((v) => !v)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-black transition-colors ${
                autoBurn
                  ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                  : 'bg-white/5 border-white/15 text-slate-300'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  autoBurn ? 'bg-amber-400 animate-pulse' : 'bg-slate-500'
                }`}
              />
              <span>{isAr ? 'الأغنياء يحرقون' : 'Rich Live Burn'}</span>
            </button>
          </div>
        </div>

        {/* Hero Showcase matching attached Cosmic Bunny screenshot */}
        <div className="relative rounded-3xl overflow-hidden border border-cyan-400/45 bg-gradient-to-br from-[#170933]/90 via-[#0d0820]/90 to-[#0d1936]/90 shadow-[0_0_50px_rgba(124,58,237,0.35)] mb-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
            {/* Artwork frame (cropped cleanly to hide bottom-right keyboard) */}
            <div className="lg:col-span-5 relative h-[280px] sm:h-[360px] lg:h-[390px] overflow-hidden bg-[#120729]">
              <img
                src="/assets/aistudio/image_af8e89a5.png"
                alt="Cosmic Bunny First Edition"
                className="w-full h-full object-cover object-[0%_8%] scale-[1.22] origin-top-left"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#120729] via-transparent to-transparent" />
              <div className="absolute inset-y-0 end-0 w-20 bg-gradient-to-l from-[#120729] to-transparent rtl:bg-gradient-to-r" />
              <div className="absolute bottom-3 start-3 flex flex-col gap-1">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-500/25 border border-cyan-300/60 text-[10px] font-black text-cyan-100 w-fit">
                  <Sparkles className="w-3 h-3" />
                  <span>{isAr ? 'ULTRA MYTHIC · إصدار مرقّم' : 'ULTRA MYTHIC · NUMBERED'}</span>
                </span>
                <div className="text-lg sm:text-xl font-black text-white drop-shadow-[0_2px_10px_rgba(168,85,247,0.9)]">
                  {isAr ? 'أرنب الكوزموس الخارق' : 'COSMIC BUNNY ZERO'}
                </div>
              </div>
            </div>

            {/* Badge + Electric Lightning Congrats Banner + Actions */}
            <div className="lg:col-span-7 p-4 sm:p-6 flex flex-col items-center gap-4">
              <FirstEditionBadge
                serialFormatted={activeBadgeSerial}
                claimed={hasClaimed}
                isAr={isAr}
                size="md"
              />

              {/* Jagged electric congratulations banner */}
              <div className="relative w-full max-w-xl px-5 py-3.5 text-center bg-gradient-to-r from-purple-700/85 via-violet-600/85 to-indigo-700/85 border-2 border-cyan-300 shadow-[0_0_28px_rgba(56,189,248,0.5),inset_0_0_20px_rgba(168,85,247,0.65)] [clip-path:polygon(3%_0%,97%_0%,100%_28%,96%_100%,4%_100%,0%_72%)]">
                <div className="text-sm sm:text-lg font-black leading-snug text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
                  {hasClaimed
                    ? isAr
                      ? `تهانينا، لقد حصلت على رمز الإصدار الأولي ${activeSerialNum} لـ الشرق الأوسط و أفريقيا!`
                      : `Congratulations! You claimed First Edition #${activeSerialNum} for Middle East & Africa!`
                    : isAr
                      ? `نافس الأغنياء الآن واحجز رمز الإصدار الأولي رقم ${activeSerialNum} لـ الشرق الأوسط و أفريقيا!`
                      : `Compete with VIP whales and claim First Edition #${activeSerialNum} for Middle East & Africa!`}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="w-full max-w-xl flex flex-wrap items-center justify-center gap-2">
                {!hasClaimed ? (
                  <>
                    <button
                      type="button"
                      disabled={spinning || loading}
                      onClick={() => void handleSpin('single')}
                      className="flex-1 min-w-[140px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-110 disabled:opacity-50 border border-violet-300/60 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 shadow-[0_0_16px_rgba(139,92,246,0.45)] transition-transform active:scale-95"
                    >
                      {spinning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4 text-cyan-300" />}
                      <span>{isAr ? `سحب ×1 (${data?.spinCostSingle ?? 450} 💎)` : `1x Spin (${data?.spinCostSingle ?? 450} 💎)`}</span>
                    </button>
                    <button
                      type="button"
                      disabled={spinning || loading}
                      onClick={() => void handleSpin('ten')}
                      className="flex-1 min-w-[165px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-purple-500 hover:brightness-110 disabled:opacity-50 border border-cyan-200 text-[#080514] text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 shadow-[0_0_22px_rgba(56,189,248,0.55)] transition-transform active:scale-95"
                    >
                      {spinning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Flame className="w-4 h-4" />}
                      <span>{isAr ? `حرق ×10 (${(data?.spinCostTen ?? 4000).toLocaleString()} 💎)` : `10x Burn (${(data?.spinCostTen ?? 4000).toLocaleString()} 💎)`}</span>
                    </button>
                    {data && data.progress.tokens >= data.tokensRequired && (
                      <button
                        type="button"
                        disabled={spinning}
                        onClick={() => void handleExchange()}
                        className="w-full py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#04150e] text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 shadow-[0_0_18px_rgba(16,185,129,0.55)]"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>
                          {isAr
                            ? `استبدال فوري بالرمز (${data.tokensRequired} رمز كوزموس)!`
                            : `Claim Now (${data.tokensRequired} Cosmic Tokens)!`}
                        </span>
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => onEquipSkin('skin_cosmic_bunny_zero')}
                    className={`flex-1 min-w-[180px] py-2.5 px-5 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-transform active:scale-95 ${
                      equipped
                        ? 'bg-emerald-500/25 border border-emerald-400 text-emerald-200'
                        : 'bg-gradient-to-r from-cyan-400 to-purple-500 hover:brightness-110 text-[#090516] shadow-[0_0_20px_rgba(56,189,248,0.55)]'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {equipped
                        ? isAr
                          ? 'مجهّز في اللوبي'
                          : 'Equipped in Lobby'
                        : isAr
                          ? 'تجهيز السكن الآن'
                          : 'Equip Skin Now'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onPreviewInLobby('skin_cosmic_bunny_zero');
                    onBack();
                  }}
                  className="py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-black transition-colors"
                >
                  {ownedInSave
                    ? isAr
                      ? 'عرض 3D في اللوبي'
                      : 'View 3D in Lobby'
                    : isAr
                      ? 'معاينة 3D'
                      : '3D Preview'}
                </button>
              </div>

              {/* Pity + Tokens Bars */}
              {data && (
                <div className="w-full max-w-xl grid grid-cols-2 gap-3 text-[11px]">
                  <div className="rounded-xl bg-black/40 border border-white/10 p-2.5">
                    <div className="flex items-center justify-between mb-1 font-bold text-cyan-200">
                      <span>{isAr ? 'ضمان السحب (Pity)' : 'Pity'}</span>
                      <span className="font-num">{data.progress.pity}/{data.pityMax}</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-cyan-400 to-purple-500 transition-all"
                        style={{ width: `${pityPct}%` }}
                      />
                    </div>
                  </div>
                  <div className="rounded-xl bg-black/40 border border-white/10 p-2.5">
                    <div className="flex items-center justify-between mb-1 font-bold text-purple-200">
                      <span>{isAr ? 'رموز الكوزموس' : 'Cosmic Tokens'}</span>
                      <span className="font-num">{data.progress.tokens}/{data.tokensRequired}</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-fuchsia-400 to-amber-400 transition-all"
                        style={{ width: `${tokensPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Last Spin Rewards Strip */}
              {lastRewards.length > 0 && (
                <div className="w-full max-w-xl flex flex-wrap items-center justify-center gap-1.5">
                  {lastRewards.map((r, i) => (
                    <span
                      key={i}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-black border ${
                        r.kind === 'grand'
                          ? 'bg-cyan-400/25 border-cyan-300 text-cyan-100'
                          : 'bg-purple-500/20 border-purple-400/40 text-purple-100'
                      }`}
                    >
                      {isAr ? r.labelAr : r.labelEn}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Live Global Counter Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 mb-4">
          <div className="rounded-2xl bg-[#130a2b]/85 border border-cyan-400/35 p-3">
            <div className="text-[11px] text-cyan-200/80 font-bold">{isAr ? 'الرقم التالي' : 'Next Serial'}</div>
            <div className="text-xl sm:text-2xl font-num font-black text-cyan-300 mt-0.5">
              {data?.nextSerialFormatted ?? 'NO.00001'}
            </div>
          </div>
          <div className="rounded-2xl bg-[#130a2b]/85 border border-purple-400/35 p-3">
            <div className="text-[11px] text-purple-200/80 font-bold">{isAr ? 'المطالبات الكلية' : 'Total Claims'}</div>
            <div className="text-xl sm:text-2xl font-num font-black text-white mt-0.5">
              {(data?.totalClaims ?? 0).toLocaleString()}
            </div>
          </div>
          <div className="rounded-2xl bg-[#130a2b]/85 border border-amber-400/35 p-3">
            <div className="text-[11px] text-amber-200/80 font-bold">{isAr ? 'إجمالي الجواهر المحروقة' : 'Gems Burned'}</div>
            <div className="text-xl sm:text-2xl font-num font-black text-amber-300 mt-0.5">
              {(data?.totalGemsBurned ?? 0).toLocaleString()}
            </div>
          </div>
          <div className="rounded-2xl bg-[#130a2b]/85 border border-fuchsia-400/35 p-3">
            <div className="text-[11px] text-fuchsia-200/80 font-bold">{isAr ? 'إجمالي السحبات' : 'Total Spins'}</div>
            <div className="text-xl sm:text-2xl font-num font-black text-fuchsia-300 mt-0.5">
              {(data?.totalSpins ?? 0).toLocaleString()}
            </div>
          </div>
        </div>

        {/* Rich VIP Burn Controls + Registry / Live Feed */}
        <div className="rounded-2xl bg-[#0f0921]/90 border border-white/15 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-white/[0.04] border-b border-white/10">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTab('serials')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black border transition-colors ${
                  tab === 'serials'
                    ? 'bg-cyan-400/20 border-cyan-300 text-cyan-100'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>{isAr ? 'سجل الإصدارات (NO.00001+)' : 'Edition Registry'}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('feed')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black border transition-colors ${
                  tab === 'feed'
                    ? 'bg-amber-400/20 border-amber-300 text-amber-100'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                <span>{isAr ? 'حرق الأغنياء المباشر' : 'Live Rich Burn'}</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={burning}
                onClick={() => void triggerRichBurn(1, false)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/60 text-amber-200 text-[11px] font-black transition-transform active:scale-95 disabled:opacity-50"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>{isAr ? 'حرق أغنياء الآن' : 'VIP Burn Now'}</span>
              </button>
              <button
                type="button"
                disabled={burning}
                onClick={() => void triggerRichBurn(5, false)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-500/25 hover:bg-rose-500/40 border border-rose-400/60 text-rose-100 text-[11px] font-black transition-transform active:scale-95 disabled:opacity-50"
              >
                {burning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Flame className="w-3.5 h-3.5" />}
                <span>{isAr ? 'حرق جماعي ×5' : 'Burn ×5'}</span>
              </button>
            </div>
          </div>

          <div className="p-3 sm:p-4 max-h-[340px] overflow-y-auto flex flex-col gap-2">
            {loading ? (
              <div className="py-10 flex items-center justify-center gap-2 text-slate-300 text-xs">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{isAr ? 'جاري تحميل العداد المباشر...' : 'Loading live counter...'}</span>
              </div>
            ) : tab === 'serials' ? (
              !data || data.recentClaims.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-300">
                  {isAr
                    ? 'لم يتم حجز الإصدار NO.00001 بعد! اسحب الآن أو انتظر الأغنياء يحرقون!'
                    : 'NO.00001 is still unclaimed! Spin now or watch the VIP whales burn!'}
                </div>
              ) : (
                data.recentClaims.map((claim) => {
                  const isMe = data.playerClaim?.serial === claim.serial;
                  return (
                    <div
                      key={claim.serial}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border ${
                        isMe
                          ? 'bg-cyan-500/20 border-cyan-300 text-white'
                          : claim.isRichVip
                            ? 'bg-amber-500/10 border-amber-400/35 text-amber-50'
                            : 'bg-white/5 border-white/10 text-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="px-2 py-1 rounded-lg bg-[#0d0820] border border-cyan-300/60 font-num text-xs font-black text-cyan-200 shrink-0">
                          {claim.serialFormatted}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-xs font-black truncate">
                            {claim.isRichVip && <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                            <span className="truncate">{claim.ownerName}</span>
                            {isMe && (
                              <span className="px-1.5 py-0.5 rounded bg-cyan-400 text-[#090516] text-[9px] font-black">
                                {isAr ? 'أنت' : 'YOU'}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-300">
                            {claim.tierLabel} · {claim.spinsUsed} {isAr ? 'سحبة' : 'spins'}
                          </div>
                        </div>
                      </div>
                      <div className="text-end shrink-0">
                        <div className="text-xs font-num font-black text-amber-300">
                          💎 {claim.gemsSpent.toLocaleString()}
                        </div>
                      </div>
                    </div>
                  );
                })
              )
            ) : !data || data.burnFeed.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-300">
                {isAr ? 'لا توجد عمليات حرق بعد — اضغط "حرق أغنياء الآن"!' : 'No burns yet — tap VIP Burn Now!'}
              </div>
            ) : (
              data.burnFeed.map((log) => (
                <div
                  key={log.id}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${
                    log.kind === 'claim'
                      ? 'bg-gradient-to-r from-cyan-500/20 to-purple-500/20 border-cyan-300/60 text-white font-black'
                      : log.isRichVip
                        ? 'bg-amber-500/10 border-amber-400/25 text-amber-100'
                        : 'bg-white/5 border-white/10 text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {log.kind === 'claim' ? (
                      <Trophy className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                    ) : (
                      <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    )}
                    <span className="truncate">
                      {log.kind === 'claim'
                        ? isAr
                          ? `${log.actorName} حصل على الإصدار الأولي ${log.serialFormatted}!`
                          : `${log.actorName} claimed First Edition ${log.serialFormatted}!`
                        : isAr
                          ? `${log.actorName} حرق ${log.spinsCount} سحبات`
                          : `${log.actorName} burned ${log.spinsCount} spins`}
                    </span>
                  </div>
                  <span className="font-num text-[11px] font-black text-amber-300 shrink-0">
                    💎 {log.gemsSpent.toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Fullscreen Celebratory Claim Overlay matching the reference screenshot */}
      {celebrationClaim && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90"
          onClick={() => setCelebrationClaim(null)}
        >
          <div
            className="relative w-full max-w-lg rounded-3xl p-6 sm:p-8 flex flex-col items-center gap-5 border-2 border-cyan-300/80 bg-[radial-gradient(circle_at_50%_20%,rgba(124,58,237,0.55),rgba(11,6,24,0.96)_70%)] shadow-[0_0_80px_rgba(56,189,248,0.55)]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setCelebrationClaim(null)}
              className="absolute top-3 end-3 w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>

            <FirstEditionBadge
              serialFormatted={celebrationClaim.serialFormatted}
              claimed
              isAr={isAr}
              size="lg"
            />

            <div className="w-full px-5 py-4 text-center bg-gradient-to-r from-purple-700 via-violet-600 to-indigo-700 border-2 border-cyan-300 shadow-[0_0_30px_rgba(56,189,248,0.6)] [clip-path:polygon(3%_0%,97%_0%,100%_28%,96%_100%,4%_100%,0%_72%)]">
              <div className="text-base sm:text-xl font-black text-white leading-snug">
                {isAr
                  ? `تهانينا، لقد حصلت على رمز الإصدار الأولي ${celebrationClaim.serial} لـ الشرق الأوسط و أفريقيا!`
                  : `Congratulations! You received First Edition #${celebrationClaim.serial} for Middle East & Africa!`}
              </div>
            </div>

            <div className="flex items-center gap-2 w-full">
              <button
                type="button"
                onClick={() => {
                  onEquipSkin('skin_cosmic_bunny_zero');
                  setCelebrationClaim(null);
                  onBack();
                }}
                className="flex-1 py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-purple-500 text-[#090516] font-black text-sm shadow-[0_0_20px_rgba(56,189,248,0.5)]"
              >
                {isAr ? 'تجهيز السكن والدخول للوبي!' : 'Equip & Enter Lobby!'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
