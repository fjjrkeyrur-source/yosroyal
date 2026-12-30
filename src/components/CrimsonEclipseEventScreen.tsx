import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Crown,
  Flame,
  Gem,
  Loader2,
  ShieldCheck,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import type { Language, PlayerSave } from '../game/types';
import type { PlayerEconomySnapshot } from '../game/primeApi';

export interface CrimsonEclipseClaim {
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

interface CrimsonEclipseBurnLog {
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

interface CrimsonEclipseStatePayload {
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
  playerClaim: CrimsonEclipseClaim | null;
  recentClaims: CrimsonEclipseClaim[];
  burnFeed: CrimsonEclipseBurnLog[];
}

interface CrimsonEclipseEventScreenProps {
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
  onRichVipWon?: (claims: CrimsonEclipseClaim[]) => void;
  onToast: (msg: string) => void;
}

const CrimsonEditionCrest: React.FC<{
  serialFormatted: string;
  claimed: boolean;
  isAr: boolean;
  size?: 'md' | 'lg';
}> = ({ serialFormatted, claimed, isAr, size = 'md' }) => {
  const isLg = size === 'lg';
  return (
    <div
      className={`relative flex flex-col items-center select-none ${
        isLg ? 'scale-105 sm:scale-110' : ''
      }`}
    >
      {/* Bespoke Crimson Eclipse Crest SVG (One glowing crimson optic + swept silver crown + 4-point star) */}
      <div className="relative z-10 -mb-3">
        <svg
          width={isLg ? 124 : 100}
          height={isLg ? 102 : 82}
          viewBox="0 0 120 100"
          className="drop-shadow-[0_0_16px_rgba(239,68,68,0.7)]"
        >
          <polygon
            points="60,8 98,50 60,92 22,50"
            fill="#12080d"
            stroke="#ef4444"
            strokeWidth="3.2"
          />
          <polygon
            points="60,16 90,50 60,84 30,50"
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="1.5"
          />
          {/* Swept white anime hair silhouette */}
          <path
            d="M36 46 L44 20 L56 33 L64 16 L76 32 L85 24 L82 48 L60 40 L42 52 Z"
            fill="#f1f5f9"
          />
          {/* Obsidian stealth mask */}
          <ellipse cx="60" cy="56" rx="19" ry="17" fill="#0b090c" stroke="#ef4444" strokeWidth="1.8" />
          {/* Single glowing red eye */}
          <circle cx="68" cy="55" r="5.5" fill="#ff1e2d" />
          <circle cx="68" cy="55" r="2.2" fill="#ffe4e6" />
          {/* Red fringe streak */}
          <path d="M52 44 L61 62 L56 44 Z" fill="#ef4444" />
          {/* Silver 4-point star */}
          <polygon points="41,70 43,75 48,77 43,79 41,84 39,79 34,77 39,75" fill="#e2e8f0" />
        </svg>
      </div>

      {/* Sharp angled serial plate */}
      <div className="relative z-20 px-5 sm:px-6 py-1.5 bg-gradient-to-r from-[#2b0910] via-[#13080d] to-[#3a0b12] border-2 border-rose-400 shadow-[0_0_22px_rgba(239,68,68,0.55),inset_0_0_12px_rgba(249,115,22,0.45)] [clip-path:polygon(8%_0%,92%_0%,100%_50%,92%_100%,8%_100%,0%_50%)]">
        <div
          className={`font-num font-black tracking-[0.14em] text-transparent bg-clip-text bg-gradient-to-b from-white via-rose-100 to-amber-300 ${
            isLg ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-xl'
          }`}
        >
          {serialFormatted}
        </div>
      </div>

      <div
        className={`relative z-10 -mt-1 px-6 py-1 rounded-b-lg text-[11px] font-black tracking-wide border-x border-b ${
          claimed
            ? 'bg-gradient-to-r from-rose-500 via-red-500 to-amber-500 border-rose-200 text-[#0c0507] shadow-[0_6px_18px_rgba(239,68,68,0.45)]'
            : 'bg-white/10 border-white/25 text-rose-100'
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

export const CrimsonEclipseEventScreen: React.FC<CrimsonEclipseEventScreenProps> = ({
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
  const [data, setData] = useState<CrimsonEclipseStatePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [spinning, setSpinning] = useState(false);
  const [burning, setBurning] = useState(false);
  const [autoBurn, setAutoBurn] = useState(true);
  const [tab, setTab] = useState<'serials' | 'feed'>('serials');
  const [lastRewards, setLastRewards] = useState<
    Array<{ labelAr: string; labelEn: string; kind: 'grand' | 'tokens' | 'bonus' }>
  >([]);
  const [celebrationClaim, setCelebrationClaim] = useState<CrimsonEclipseClaim | null>(null);

  const loadEventState = useCallback(async () => {
    try {
      const qs = new URLSearchParams({
        playerId: save.id,
        ...(cloudEmail ? { email: cloudEmail } : {}),
        ...(isTrialAccount ? { isTrialAccount: '1' } : {}),
        ...(isTrialAccount && permanentAccountEmail ? { accountEmail: permanentAccountEmail } : {}),
      });
      const res = await fetch(`/api/crimson-eclipse/state?${qs.toString()}`);
      const json = (await res.json()) as CrimsonEclipseStatePayload;
      if (json.ok) {
        setData(json);
      }
    } catch {
      // ignore transient error
    } finally {
      setLoading(false);
    }
  }, [save.id, cloudEmail, isTrialAccount, permanentAccountEmail]);

  useEffect(() => {
    void loadEventState();
  }, [loadEventState]);

  const triggerRichBurn = useCallback(
    async (burst = 1, auto = false) => {
      if (burning && !auto) return;
      if (!auto) setBurning(true);
      try {
        const res = await fetch('/api/crimson-eclipse/rich-burn', {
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
          setData(json as CrimsonEclipseStatePayload);
          const wonList = Array.isArray(json.newRichClaims) ? (json.newRichClaims as CrimsonEclipseClaim[]) : [];
          if (wonList.length > 0) {
            onRichVipWon?.(wonList);
            const first = wonList[0];
            if (!auto) {
              onToast(
                isAr
                  ? `${first.ownerName} حصل على الكسوف القرمزي ${first.serialFormatted}!`
                  : `${first.ownerName} claimed Crimson Eclipse ${first.serialFormatted}!`,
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
    [burning, cloudEmail, isAr, isTrialAccount, onRichVipWon, onToast, permanentAccountEmail, save.id],
  );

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
      const res = await fetch('/api/crimson-eclipse/spin', {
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

      setData(json as CrimsonEclipseStatePayload);
      setLastRewards(Array.isArray(json.rewards) ? json.rewards.slice(0, 10) : []);

      if (json.newClaim) {
        const claim = json.newClaim as CrimsonEclipseClaim;
        onUnlockLocalSkin(data.skinId);
        setCelebrationClaim(claim);
        onToast(
          isAr
            ? `تهانينا! حصلت على الإصدار المرقم ${claim.serialFormatted}!`
            : `Congrats! You claimed Edition ${claim.serialFormatted}!`,
        );
      } else {
        onToast(
          isAr
            ? `حصلت على +${json.tokensGained ?? 0} شظية قرمزية!`
            : `Earned +${json.tokensGained ?? 0} Crimson Shards!`,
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
      const res = await fetch('/api/crimson-eclipse/exchange', {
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
        onToast(isAr ? 'الشظايا غير كافية للاستبدال' : 'Not enough shards yet');
        return;
      }
      if (!isTrialAccount && json.economySnapshot) {
        onEconomySnapshotUpdate(json.economySnapshot as PlayerEconomySnapshot);
      }
      setData(json as CrimsonEclipseStatePayload);
      if (json.newClaim) {
        const claim = json.newClaim as CrimsonEclipseClaim;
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
  const ownedInSave = save.ownedCosmetics.includes('skin_crimson_eclipse') || hasClaimed;
  const equipped = save.equipped.skinId === 'skin_crimson_eclipse';
  const activeBadgeSerial = data?.playerClaim?.serialFormatted ?? data?.nextSerialFormatted ?? 'NO.00001';
  const activeSerialNum = data?.playerClaim?.serial ?? data?.nextSerial ?? 1;
  const pityPct = data ? Math.min(100, Math.round((data.progress.pity / data.pityMax) * 100)) : 0;
  const tokensPct = data
    ? Math.min(100, Math.round((data.progress.tokens / data.tokensRequired) * 100))
    : 0;

  return (
    <div
      className="fixed inset-0 z-40 overflow-y-auto bg-[#090609] text-white"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div className="fixed inset-0 pointer-events-none bg-[radial-gradient(circle_at_20%_25%,rgba(220,38,38,0.34),transparent_48%),radial-gradient(circle_at_82%_20%,rgba(249,115,22,0.22),transparent_44%),linear-gradient(135deg,#070508_0%,#19080e_48%,#0a090d_100%)]" />

      <div className="relative z-10 max-w-6xl mx-auto px-3 sm:px-5 py-3 sm:py-5 pb-14">
        {/* Top Controls */}
        <div className="flex items-center justify-between gap-2 mb-4">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-black transition-colors"
          >
            <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
            <span>{isAr ? 'رجوع للوبي' : 'Back'}</span>
          </button>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#140b0e] border border-rose-400/45 text-xs font-black text-rose-100">
              <Gem className="w-4 h-4 text-rose-300" />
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
              <Flame className={`w-3.5 h-3.5 ${autoBurn ? 'text-amber-300' : 'text-slate-400'}`} />
              <span>{isAr ? 'الأغنياء يحرقون' : 'Rich Live Burn'}</span>
            </button>
          </div>
        </div>

        {/* Hero Showcase */}
        <div className="relative rounded-3xl overflow-hidden border border-rose-500/45 bg-[#12080c] shadow-[0_0_50px_rgba(220,38,38,0.28)] mb-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
            <div className="lg:col-span-5 relative h-[300px] sm:h-[370px] lg:h-[400px] overflow-hidden bg-[#0e070a]">
              <img
                src="/assets/aistudio/image_a2114b8f.png"
                alt="Crimson Eclipse Zero"
                className="w-full h-full object-contain object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#12080c] via-transparent to-transparent" />
              <div className="absolute bottom-3 start-4 flex flex-col gap-0.5">
                <span className="text-[11px] font-black tracking-wide text-rose-300">
                  {isAr ? 'ULTRA MYTHIC · إصدار مرقّم · جسم وايت' : 'ULTRA MYTHIC · NUMBERED · WHITE444 RIG'}
                </span>
                <div className="text-lg sm:text-xl font-black text-white">
                  {isAr ? 'الكسوف القرمزي الخارق' : 'CRIMSON ECLIPSE ZERO'}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 p-4 sm:p-6 flex flex-col items-center gap-4">
              <CrimsonEditionCrest
                serialFormatted={activeBadgeSerial}
                claimed={hasClaimed}
                isAr={isAr}
                size="md"
              />

              <div className="relative w-full max-w-xl px-5 py-3.5 text-center bg-gradient-to-r from-red-900/90 via-rose-800/90 to-orange-900/85 border-2 border-rose-300 shadow-[0_0_28px_rgba(239,68,68,0.45)] [clip-path:polygon(3%_0%,97%_0%,100%_28%,96%_100%,4%_100%,0%_72%)]">
                <div className="text-sm sm:text-lg font-black leading-snug text-white">
                  {hasClaimed
                    ? isAr
                      ? `تهانينا، حصلت على رمز الإصدار المرقم ${activeSerialNum} لـ الشرق الأوسط و أفريقيا!`
                      : `Congratulations! Claimed Edition #${activeSerialNum} for Middle East & Africa!`
                    : isAr
                      ? `نافس الأغنياء الآن واحجز رمز الإصدار المرقم ${activeSerialNum} لـ الشرق الأوسط و أفريقيا!`
                      : `Compete with VIP whales and claim Edition #${activeSerialNum} for Middle East & Africa!`}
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
                      className="flex-1 min-w-[140px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-rose-700 to-red-600 hover:brightness-110 disabled:opacity-50 border border-rose-300/60 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition-transform active:scale-95"
                    >
                      {spinning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4 text-amber-300" />}
                      <span>{isAr ? `سحب ×1 (${data?.spinCostSingle ?? 450} 💎)` : `1x Spin (${data?.spinCostSingle ?? 450} 💎)`}</span>
                    </button>
                    <button
                      type="button"
                      disabled={spinning || loading}
                      onClick={() => void handleSpin('ten')}
                      className="flex-1 min-w-[165px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 hover:brightness-110 disabled:opacity-50 border border-amber-200 text-[#120608] text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition-transform active:scale-95"
                    >
                      {spinning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Flame className="w-4 h-4" />}
                      <span>{isAr ? `حرق ×10 (${(data?.spinCostTen ?? 4000).toLocaleString()} 💎)` : `10x Burn (${(data?.spinCostTen ?? 4000).toLocaleString()} 💎)`}</span>
                    </button>
                    {data && data.progress.tokens >= data.tokensRequired && (
                      <button
                        type="button"
                        disabled={spinning}
                        onClick={() => void handleExchange()}
                        className="w-full py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#04150e] text-xs sm:text-sm font-black flex items-center justify-center gap-1.5"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>
                          {isAr
                            ? `استبدال فوري (${data.tokensRequired} شظية قرمزية)!`
                            : `Claim Now (${data.tokensRequired} Crimson Shards)!`}
                        </span>
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => onEquipSkin('skin_crimson_eclipse')}
                    className={`flex-1 min-w-[180px] py-2.5 px-5 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-transform active:scale-95 ${
                      equipped
                        ? 'bg-emerald-500/25 border border-emerald-400 text-emerald-200'
                        : 'bg-gradient-to-r from-rose-500 to-amber-500 hover:brightness-110 text-[#120608]'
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
                    onPreviewInLobby('skin_crimson_eclipse');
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

              {data && (
                <div className="w-full max-w-xl grid grid-cols-2 gap-3 text-[11px]">
                  <div className="rounded-xl bg-black/50 border border-white/10 p-2.5">
                    <div className="flex items-center justify-between mb-1 font-bold text-rose-200">
                      <span>{isAr ? 'ضمان السحب (Pity)' : 'Pity'}</span>
                      <span className="font-num">{data.progress.pity}/{data.pityMax}</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all"
                        style={{ width: `${pityPct}%` }}
                      />
                    </div>
                  </div>
                  <div className="rounded-xl bg-black/50 border border-white/10 p-2.5">
                    <div className="flex items-center justify-between mb-1 font-bold text-amber-200">
                      <span>{isAr ? 'شظايا الكسوف' : 'Crimson Shards'}</span>
                      <span className="font-num">{data.progress.tokens}/{data.tokensRequired}</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-red-500 to-yellow-400 transition-all"
                        style={{ width: `${tokensPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {lastRewards.length > 0 && (
                <div className="w-full max-w-xl flex flex-wrap items-center justify-center gap-2 text-xs text-rose-200 font-bold">
                  {lastRewards.map((r, i) => (
                    <span key={i}>
                      {i > 0 && <span className="mx-1 text-white/35">·</span>}
                      <span className={r.kind === 'grand' ? 'text-amber-300 font-black' : ''}>
                        {isAr ? r.labelAr : r.labelEn}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 mb-4">
          <div className="rounded-2xl bg-[#160a0f] border border-rose-500/35 p-3">
            <div className="text-[11px] text-rose-200/80 font-bold">{isAr ? 'الرقم التالي' : 'Next Serial'}</div>
            <div className="text-xl sm:text-2xl font-num font-black text-rose-300 mt-0.5">
              {data?.nextSerialFormatted ?? 'NO.00001'}
            </div>
          </div>
          <div className="rounded-2xl bg-[#160a0f] border border-red-500/35 p-3">
            <div className="text-[11px] text-red-200/80 font-bold">{isAr ? 'المطالبات الكلية' : 'Total Claims'}</div>
            <div className="text-xl sm:text-2xl font-num font-black text-white mt-0.5">
              {(data?.totalClaims ?? 0).toLocaleString()}
            </div>
          </div>
          <div className="rounded-2xl bg-[#160a0f] border border-amber-500/35 p-3">
            <div className="text-[11px] text-amber-200/80 font-bold">{isAr ? 'إجمالي الجواهر المحروقة' : 'Gems Burned'}</div>
            <div className="text-xl sm:text-2xl font-num font-black text-amber-300 mt-0.5">
              {(data?.totalGemsBurned ?? 0).toLocaleString()}
            </div>
          </div>
          <div className="rounded-2xl bg-[#160a0f] border border-orange-500/35 p-3">
            <div className="text-[11px] text-orange-200/80 font-bold">{isAr ? 'إجمالي السحبات' : 'Total Spins'}</div>
            <div className="text-xl sm:text-2xl font-num font-black text-orange-300 mt-0.5">
              {(data?.totalSpins ?? 0).toLocaleString()}
            </div>
          </div>
        </div>

        {/* Registry & Rich VIP Feed */}
        <div className="rounded-2xl bg-[#12080d] border border-white/15 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-white/[0.04] border-b border-white/10">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTab('serials')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black border transition-colors ${
                  tab === 'serials'
                    ? 'bg-rose-500/25 border-rose-300 text-rose-100'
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
                    ? 'لم يتم حجز الإصدار NO.00001 بعد! اسحب الآن أو شاهد الأغنياء يحرقون!'
                    : 'NO.00001 is still unclaimed!'}
                </div>
              ) : (
                data.recentClaims.map((claim) => {
                  const isMe = data.playerClaim?.serial === claim.serial;
                  return (
                    <div
                      key={claim.serial}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border ${
                        isMe
                          ? 'bg-rose-500/20 border-rose-300 text-white'
                          : claim.isRichVip
                            ? 'bg-amber-500/10 border-amber-400/35 text-amber-50'
                            : 'bg-white/5 border-white/10 text-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="px-2 py-1 rounded-lg bg-[#14080d] border border-rose-300/60 font-num text-xs font-black text-rose-200 shrink-0">
                          {claim.serialFormatted}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-xs font-black truncate">
                            {claim.isRichVip && <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                            <span className="truncate">{claim.ownerName}</span>
                            {isMe && (
                              <span className="text-[10px] font-black text-amber-300">
                                · {isAr ? 'أنت' : 'YOU'}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-300">
                            {claim.tierLabel} · {claim.spinsUsed} {isAr ? 'سحبة' : 'spins'}
                          </div>
                        </div>
                      </div>
                      <div className="text-xs font-num font-black text-amber-300 shrink-0">
                        💎 {claim.gemsSpent.toLocaleString()}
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
                      ? 'bg-gradient-to-r from-rose-500/20 to-amber-500/20 border-rose-300/60 text-white font-black'
                      : log.isRichVip
                        ? 'bg-amber-500/10 border-amber-400/25 text-amber-100'
                        : 'bg-white/5 border-white/10 text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {log.kind === 'claim' ? (
                      <Trophy className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                    ) : (
                      <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    )}
                    <span className="truncate">
                      {log.kind === 'claim'
                        ? isAr
                          ? `${log.actorName} حصل على الإصدار المرقم ${log.serialFormatted}!`
                          : `${log.actorName} claimed Edition ${log.serialFormatted}!`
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

      {/* Celebratory Modal (Solid backdrop, NO backdrop-blur) */}
      {celebrationClaim && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/92"
          onClick={() => setCelebrationClaim(null)}
        >
          <div
            className="relative w-full max-w-lg rounded-3xl p-6 sm:p-8 flex flex-col items-center gap-5 border-2 border-rose-300/80 bg-[radial-gradient(circle_at_50%_20%,rgba(220,38,38,0.48),rgba(14,7,10,0.98)_70%)] shadow-[0_0_80px_rgba(239,68,68,0.45)]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setCelebrationClaim(null)}
              className="absolute top-3 end-3 w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>

            <CrimsonEditionCrest
              serialFormatted={celebrationClaim.serialFormatted}
              claimed
              isAr={isAr}
              size="lg"
            />

            <div className="w-full px-5 py-4 text-center bg-gradient-to-r from-red-800 via-rose-700 to-orange-700 border-2 border-rose-300 [clip-path:polygon(3%_0%,97%_0%,100%_28%,96%_100%,4%_100%,0%_72%)]">
              <div className="text-base sm:text-xl font-black text-white leading-snug">
                {isAr
                  ? `تهانينا، حصلت على رمز الإصدار المرقم ${celebrationClaim.serial} لـ الشرق الأوسط و أفريقيا!`
                  : `Congratulations! You received Edition #${celebrationClaim.serial} for Middle East & Africa!`}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onEquipSkin('skin_crimson_eclipse');
                setCelebrationClaim(null);
                onBack();
              }}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 text-[#120608] font-black text-sm"
            >
              {isAr ? 'تجهيز السكن والدخول للوبي!' : 'Equip & Enter Lobby!'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
