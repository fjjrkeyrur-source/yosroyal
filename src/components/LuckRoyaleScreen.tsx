import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Box,
  Calendar,
  FastForward,
  Gem,
  Gift,
  HelpCircle,
  ShoppingBag,
  Sparkles,
  Ticket,
  User,
  Zap,
} from 'lucide-react';
import neonBgImg from '../assets/images/yos_luck_bg_neon_1798288714403.jpg';
import { yosAudio } from '../game/audio';
import { COSMETIC_MAP } from '../game/data';
import {
  luckyRoyaleApi,
  LuckRoyaleApiError,
  RARITY_META,
  type ExchangeCatalogItem,
  type LuckCatalogPayload,
  type LuckHistoryEntry,
  type LuckMission,
  type LuckPlayerProfile,
  type LuckSpinResponse,
  type MagicCubeCatalogItem,
} from '../game/luckyRoyaleApi';
import { formatYosGems, type PlayerEconomySnapshot } from '../game/primeApi';
import type { Language, PlayerSave } from '../game/types';
import { LuckHeroShowcase3D } from './LuckHeroShowcase3D';
import { LuckyWheel3D, type SpinCommand } from './LuckyWheel3D';
import {
  CongratulationsModal,
  CubeFragmentIcon,
  DailyFreeView,
  EvoVaultView,
  ExchangeStoreView,
  LuckProfileView,
  MagicCubeIcon,
  MagicCubeStoreView,
  OddsTableModal,
  PurchaseConfirmModal,
  SpecialEventsView,
  TokenIcon,
} from './LuckRoyaleSubViews';

interface LuckRoyaleScreenProps {
  save: PlayerSave;
  cloudEmail?: string | null;
  yosGems: number;
  yosGemsInfinite?: boolean;
  onEconomyUpdate: (snap: PlayerEconomySnapshot) => void;
  onCosmeticsUnlocked: (ids: string[]) => void;
  onEquipCosmetic: (cosmeticId: string, slot: 'skin' | 'emote' | 'glider' | 'pickaxe' | 'backbling' | 'wrap') => void;
  onOpenGemsStore: () => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}

type ActiveTab = 'wheel' | 'magic_cube' | 'evo' | 'exchange' | 'events' | 'daily' | 'profile';

export const LuckRoyaleScreen: React.FC<LuckRoyaleScreenProps> = ({
  save,
  cloudEmail,
  yosGems,
  yosGemsInfinite = false,
  onEconomyUpdate,
  onCosmeticsUnlocked,
  onEquipCosmetic,
  onOpenGemsStore,
  onBack,
  onToast,
}) => {
  const lang: Language = save.settings.language;
  const isAr = lang === 'ar';

  const [catalog, setCatalog] = useState<LuckCatalogPayload | null>(null);
  const [profile, setProfile] = useState<LuckPlayerProfile | null>(null);
  const [missions, setMissions] = useState<LuckMission[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [tab, setTab] = useState<ActiveTab>('wheel');
  const [activeWheelId, setActiveWheelId] = useState('wheel_legendary');
  const [selectedHeroIdx, setSelectedHeroIdx] = useState(0);
  const [heroPreset, setHeroPreset] = useState<'full' | 'close' | 'back'>('full');
  const [heroAnim, setHeroAnim] = useState<'idle' | 'emote' | 'victory'>('idle');
  const [skipAnim, setSkipAnim] = useState(false);
  const [lowFx, setLowFx] = useState(false);
  const [dontConfirmSpin, setDontConfirmSpin] = useState(false);

  const [pendingConfirm, setPendingConfirm] = useState<'single' | 'ten_plus_one' | null>(null);
  const [showOdds, setShowOdds] = useState(false);
  const [busySpin, setBusySpin] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const [spinCommand, setSpinCommand] = useState<SpinCommand | null>(null);
  const spinNonceRef = useRef(1);
  const pendingRevealRef = useRef<LuckSpinResponse | null>(null);
  const [congratsData, setCongratsData] = useState<LuckSpinResponse | null>(null);

  const loadAll = useCallback(async () => {
    try {
      setLoadError(null);
      const [cat, me] = await Promise.all([
        luckyRoyaleApi.getCatalog(),
        luckyRoyaleApi.getMe(save.id, save.displayName, cloudEmail ?? save.cloudLinkedEmail),
      ]);
      setCatalog(cat);
      setProfile(me.profile);
      setMissions(me.missions);
      if (cat.wheels.length > 0 && !cat.wheels.some((w) => w.id === activeWheelId)) {
        setActiveWheelId(cat.wheels[0].id);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'LOAD_FAILED');
    } finally {
      setLoading(false);
    }
  }, [save.id, save.displayName, cloudEmail, save.cloudLinkedEmail, activeWheelId]);

  useEffect(() => {
    yosAudio.playWheelOpen();
    loadAll();
  }, [loadAll]);

  const activeWheel = useMemo(
    () => catalog?.wheels.find((w) => w.id === activeWheelId) || catalog?.wheels[0] || null,
    [catalog, activeWheelId],
  );

  const featuredSkinIds = activeWheel?.featuredSkinIds?.length
    ? activeWheel.featuredSkinIds
    : ['skin_chronovex', 'skin_infernus_dragon', 'skin_skeleton_god'];
  const activeHeroSkinId = featuredSkinIds[selectedHeroIdx % featuredSkinIds.length] || 'skin_chronovex';
  const activeHeroCosmetic = COSMETIC_MAP[activeHeroSkinId];

  const pityCount = activeWheel && profile ? profile.pityCounters[activeWheel.id] ?? 0 : 0;

  const finalizeSpinReveal = useCallback(
    (res: LuckSpinResponse) => {
      pendingRevealRef.current = null;
      setBusySpin(false);
      setProfile(res.profile);
      setMissions(res.missions);
      onEconomyUpdate(res.economySnapshot);
      if (res.unlockedCosmeticIds.length > 0) {
        onCosmeticsUnlocked(res.unlockedCosmeticIds);
      }
      const hasMythic = res.results.some((r) =>
        ['mythic', 'ultra_mythic', 'evo'].includes(r.rarity),
      );
      if (hasMythic) yosAudio.playWheelMythicReveal();
      else yosAudio.playWheelWin(res.results.some((r) => r.rarity === 'legendary'));
      if (res.results.some((r) => r.wasDuplicate)) {
        window.setTimeout(() => yosAudio.playTokenConvert(), 400);
      }
      setCongratsData(res);
    },
    [onEconomyUpdate, onCosmeticsUnlocked],
  );

  const executeSpin = useCallback(
    async (mode: 'single' | 'ten_plus_one' | 'free', useTicket = false) => {
      if (!activeWheel || busySpin) return;
      setPendingConfirm(null);
      setCongratsData(null);
      setBusySpin(true);
      try {
        const res = await luckyRoyaleApi.spin({
          playerId: save.id,
          displayName: save.displayName,
          email: cloudEmail ?? save.cloudLinkedEmail,
          wheelId: activeWheel.id,
          mode,
          useTicket,
          ownedCosmetics: save.ownedCosmetics,
          idempotencyKey: `lr_${save.id}_${activeWheel.id}_${mode}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        });

        pendingRevealRef.current = res;
        // Land wheel on the best reward sector from the server response
        const bestEntry = [...res.results].sort((a, b) => {
          const ord = { common: 1, uncommon: 2, rare: 3, epic: 4, legendary: 5, mythic: 6, evo: 7, ultra_mythic: 8 };
          return (ord[b.rarity] || 0) - (ord[a.rarity] || 0);
        })[0];
        const targetSector = Math.max(0, Math.min(activeWheel.rewards.length - 1, bestEntry?.sectorIndex ?? 0));

        if (skipAnim) {
          finalizeSpinReveal(res);
          return;
        }

        spinNonceRef.current += 1;
        setSpinCommand({
          nonce: spinNonceRef.current,
          targetSectorIndex: targetSector,
          durationMs: mode === 'ten_plus_one' ? 2800 : 3800,
          fastSkip: false,
        });
      } catch (err) {
        setBusySpin(false);
        const code = err instanceof LuckRoyaleApiError ? err.code : 'SPIN_FAILED';
        if (code === 'INSUFFICIENT_YOS_GEMS') {
          onToast(isAr ? 'رصيد YOS GEMS غير كافٍ — اشحن جواهرك الآن!' : 'Insufficient YOS GEMS — top up in PRIME store!');
        } else if (code === 'NO_FREE_SPIN_AVAILABLE') {
          onToast(isAr ? 'لا توجد سحبة مجانية أو تذكرة متاحة حالياً.' : 'No free spin or ticket available right now.');
        } else if (code === 'SPIN_IN_PROGRESS') {
          onToast(isAr ? 'يرجى انتظار اكتمال السحبة الحالية...' : 'Please wait for the active spin to finish.');
        } else {
          onToast(isAr ? `تعذّر السحب (${code})` : `Spin failed (${code})`);
        }
      }
    },
    [activeWheel, busySpin, save, cloudEmail, skipAnim, finalizeSpinReveal, isAr, onToast],
  );

  const handleRequestSpin = (mode: 'single' | 'ten_plus_one') => {
    if (!activeWheel || busySpin) return;
    if (dontConfirmSpin) {
      executeSpin(mode);
    } else {
      setPendingConfirm(mode);
    }
  };

  const handleSkipNow = () => {
    if (!pendingRevealRef.current) return;
    finalizeSpinReveal(pendingRevealRef.current);
  };

  const handleBuyTicket = async () => {
    if (!activeWheel || busyAction) return;
    setBusyAction('ticket');
    try {
      const res = await luckyRoyaleApi.buyTickets({
        playerId: save.id,
        displayName: save.displayName,
        email: cloudEmail ?? save.cloudLinkedEmail,
        wheelId: activeWheel.id,
        quantity: 1,
        idempotencyKey: `tkt_${save.id}_${Date.now()}`,
      });
      setProfile(res.profile);
      onEconomyUpdate(res.economySnapshot);
      onToast(isAr ? `تم شراء تذكرة سحب (-${res.totalGems} جواهر)!` : `Bought 1 Spin Ticket (-${res.totalGems} Gems)!`);
    } catch (err) {
      const code = err instanceof LuckRoyaleApiError ? err.code : 'ERROR';
      onToast(
        code === 'INSUFFICIENT_YOS_GEMS'
          ? isAr ? 'رصيد YOS GEMS غير كافٍ.' : 'Insufficient YOS GEMS.'
          : isAr ? 'تعذّر شراء التذكرة.' : 'Failed to buy ticket.',
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleExchange = async (item: ExchangeCatalogItem) => {
    if (busyAction) return;
    setBusyAction(item.id);
    try {
      const res = await luckyRoyaleApi.exchange({
        playerId: save.id,
        displayName: save.displayName,
        email: cloudEmail ?? save.cloudLinkedEmail,
        itemId: item.id,
        idempotencyKey: `ex_${save.id}_${item.id}_${Date.now()}`,
      });
      setProfile(res.profile);
      onEconomyUpdate(res.economySnapshot);
      if (res.unlockedCosmeticIds.length > 0) onCosmeticsUnlocked(res.unlockedCosmeticIds);
      yosAudio.playWheelWin(true);
      onToast(isAr ? `تم استبدال: ${item.name.ar}!` : `Exchanged: ${item.name.en}!`);
    } catch (err) {
      const code = err instanceof LuckRoyaleApiError ? err.code : 'ERROR';
      onToast(
        code === 'INSUFFICIENT_YOS_TOKENS'
          ? isAr ? 'رموز YOS غير كافية.' : 'Not enough YOS Tokens.'
          : code === 'ALREADY_OWNED'
            ? isAr ? 'أنت تمتلك هذا العنصر بالفعل.' : 'You already own this item.'
            : isAr ? `فشل الاستبدال (${code})` : `Exchange failed (${code})`,
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleCraftMagicCube = async (count: number) => {
    if (busyAction) return;
    setBusyAction('mc_craft');
    try {
      const res = await luckyRoyaleApi.craftMagicCube({
        playerId: save.id,
        count,
        idempotencyKey: `mcc_${save.id}_${count}_${Date.now()}`,
      });
      setProfile(res.profile);
      yosAudio.playWheelMythicReveal();
      onToast(
        isAr
          ? `تم دمج ${res.craftedCount * 100} جزء بنجاح ← +${res.craftedCount} ماجيك كيوب!`
          : `Crafted +${res.craftedCount} Magic Cube (-${res.craftedCount * 100} Fragments)!`,
      );
    } catch (err) {
      const code = err instanceof LuckRoyaleApiError ? err.code : 'ERROR';
      onToast(
        code === 'INSUFFICIENT_CUBE_FRAGMENTS'
          ? isAr
            ? 'تحتاج إلى 100 جزء مكعب لصنع 1 ماجيك كيوب.'
            : 'Need 100 Cube Fragments to craft 1 Magic Cube.'
          : isAr
            ? `تعذّر الدمج (${code})`
            : `Craft failed (${code})`,
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleRedeemMagicCube = async (item: MagicCubeCatalogItem) => {
    if (busyAction) return;
    setBusyAction(item.id);
    try {
      const res = await luckyRoyaleApi.exchangeMagicCube({
        playerId: save.id,
        displayName: save.displayName,
        email: cloudEmail ?? save.cloudLinkedEmail,
        itemId: item.id,
        ownedCosmetics: save.ownedCosmetics,
        idempotencyKey: `mc_${save.id}_${item.id}_${Date.now()}`,
      });
      setProfile(res.profile);
      onEconomyUpdate(res.economySnapshot);
      if (res.unlockedCosmeticIds.length > 0) onCosmeticsUnlocked(res.unlockedCosmeticIds);
      yosAudio.playWheelMythicReveal();
      onToast(isAr ? `تم استبدال: ${item.name.ar} بـ 1 ماجيك كيوب!` : `Unlocked ${item.name.en} with 1 Magic Cube!`);
    } catch (err) {
      const code = err instanceof LuckRoyaleApiError ? err.code : 'ERROR';
      onToast(
        code === 'INSUFFICIENT_MAGIC_CUBES'
          ? isAr
            ? 'لا تملك ماجيك كيوب كافٍ — اجمع 100 جزء أو اسحب من دايموند رويال!'
            : 'Not enough Magic Cubes — craft 100 fragments or spin Diamond Royale!'
          : code === 'ALREADY_OWNED'
            ? isAr
              ? 'أنت تمتلك هذا السكن بالفعل.'
              : 'You already own this bundle.'
            : isAr
              ? `فشل الاستبدال (${code})`
              : `Exchange failed (${code})`,
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpgradeEvo = async (evoId: string) => {
    if (busyAction) return;
    setBusyAction(evoId);
    try {
      const res = await luckyRoyaleApi.upgradeEvo(save.id, evoId);
      setProfile(res.profile);
      yosAudio.playWheelMythicReveal();
      onToast(isAr ? `تمت الترقية إلى المستوى ${res.newLevel}!` : `Upgraded to EVO Level ${res.newLevel}!`);
    } catch (err) {
      const code = err instanceof LuckRoyaleApiError ? err.code : 'ERROR';
      onToast(
        code === 'INSUFFICIENT_EVO_MATERIALS'
          ? isAr ? 'بلورات EVO غير كافية.' : 'Insufficient EVO Crystals.'
          : code === 'INSUFFICIENT_YOS_TOKENS'
            ? isAr ? 'رموز YOS غير كافية.' : 'Insufficient YOS Tokens.'
            : isAr ? `تعذّرت الترقية (${code})` : `Upgrade failed (${code})`,
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleClaimDaily = async (kind: 'login' | 'weekly' | 'mission', missionId?: string) => {
    const key = missionId || kind;
    if (busyAction) return;
    setBusyAction(key);
    try {
      const res = await luckyRoyaleApi.claimDaily({ playerId: save.id, kind, missionId });
      setProfile(res.profile);
      setMissions(res.missions);
      yosAudio.playWheelWin(false);
      onToast(
        isAr
          ? `تم الاستلام! +${res.tokensAdded} رمز · +${res.ticketsAdded} تذكرة · +${res.evoAdded} EVO`
          : `Claimed! +${res.tokensAdded} Tokens · +${res.ticketsAdded} Tickets · +${res.evoAdded} EVO`,
      );
    } catch {
      onToast(isAr ? 'تم الاستلام مسبقاً أو المهمة غير مكتملة.' : 'Already claimed or incomplete.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleShare = (entry: LuckHistoryEntry) => {
    const text = isAr
      ? `حصلت على ${entry.rewardName.ar} (${RARITY_META[entry.rarity].ar}) في YOS LUCK ROYALE!`
      : `Just won ${entry.rewardName.en} (${RARITY_META[entry.rarity].en}) in YOS LUCK ROYALE!`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    onToast(isAr ? 'تم نسخ نتيجة فوزك للمشاركة!' : 'Win copied to clipboard for sharing!');
  };

  if (loading) {
    return (
      <div className="fixed inset-0 z-40 bg-[#050a08] flex flex-col items-center justify-center gap-4 text-emerald-300">
        <Zap className="w-10 h-10 animate-pulse" />
        <div className="font-display font-black text-xl tracking-widest">YOS LUCK ROYALE</div>
      </div>
    );
  }

  if (loadError || !catalog || !profile || !activeWheel) {
    return (
      <div className="fixed inset-0 z-40 bg-[#050a08] flex flex-col items-center justify-center gap-4 p-6 text-center">
        <div className="text-rose-400 font-black text-lg">{isAr ? 'تعذّر تحميل YOS LUCK ROYALE' : 'Failed to load YOS Luck Royale'}</div>
        <div className="text-xs text-slate-400">{loadError}</div>
        <div className="flex gap-3">
          <button onClick={loadAll} className="px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-sm">
            {isAr ? 'إعادة المحاولة' : 'Retry'}
          </button>
          <button onClick={onBack} className="px-5 py-2.5 rounded-xl bg-white/10 text-white font-bold text-sm">
            {isAr ? 'رجوع' : 'Back'}
          </button>
        </div>
      </div>
    );
  }

  const canFreeSpin = activeWheel.allowFreeSpin && (profile.dailyFreeSpinAvailable || profile.freeTickets > 0);

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-[#040907] text-white"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Dramatic Neon-Green Lightning & Hourglass X-Beam Arena Backdrop */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <img
          src={neonBgImg}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-55"
        />
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(circle at 64% 48%, ${activeWheel.accentColor}44 0%, rgba(5,18,10,0.68) 46%, rgba(3,8,6,0.92) 100%)`,
          }}
        />
        {/* Iconic Glowing Hourglass / X-Beam Behind Featured Characters */}
        <svg
          viewBox="0 0 1200 700"
          className="absolute inset-0 w-full h-full opacity-75 mix-blend-screen"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="yosXBeam" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#a3e635" stopOpacity="0.1" />
              <stop offset="48%" stopColor={activeWheel.accentColor || '#4ade80'} stopOpacity="0.95" />
              <stop offset="100%" stopColor="#bef264" stopOpacity="0.15" />
            </linearGradient>
          </defs>
          <polygon points="560,0 710,0 820,340 670,340" fill="url(#yosXBeam)" opacity="0.52" />
          <polygon points="910,0 760,0 670,340 820,340" fill="url(#yosXBeam)" opacity="0.52" />
          <polygon points="670,340 820,340 940,700 780,700" fill="url(#yosXBeam)" opacity="0.38" />
          <polygon points="670,340 820,340 600,700 470,700" fill="url(#yosXBeam)" opacity="0.38" />
          {!lowFx && (
            <>
              <path
                d="M460,0 L425,185 L490,215 L395,430 L445,445 L350,700"
                stroke="#bef264"
                strokeWidth="3.5"
                fill="none"
                style={{ filter: 'drop-shadow(0 0 16px #84cc16)' }}
              />
              <path
                d="M900,0 L850,150 L915,185 L815,355 L875,390 L795,700"
                stroke="#4ade80"
                strokeWidth="2.8"
                fill="none"
                style={{ filter: 'drop-shadow(0 0 14px #22c55e)' }}
              />
            </>
          )}
        </svg>
      </div>

      {/* TOP BAR */}
      <header className="relative z-20 flex items-center justify-between gap-2 px-3 sm:px-5 py-2.5 bg-black/75 border-b border-emerald-400/25 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={onBack}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white shrink-0"
            title={isAr ? 'عودة للوبي' : 'Back to Lobby'}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display font-black text-sm sm:text-lg tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-emerald-300 via-lime-200 to-amber-300 truncate">
              YOS LUCK ROYALE
            </h1>
            <div className="text-[10px] text-emerald-300/80 truncate hidden sm:block">
              {activeWheel.title[lang]}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="hidden lg:flex items-center gap-1 bg-black/50 p-1 rounded-xl border border-white/10">
          {[
            { id: 'wheel', ar: 'العجلة', en: 'Wheel', icon: Zap },
            { id: 'magic_cube', ar: 'ماجيك كيوب', en: 'Magic Cube', icon: Box },
            { id: 'evo', ar: 'خزنة EVO', en: 'EVO Vault', icon: Sparkles },
            { id: 'exchange', ar: 'الاستبدال', en: 'Exchange', icon: ShoppingBag },
            { id: 'events', ar: 'الفعاليات', en: 'Events', icon: Calendar },
            { id: 'daily', ar: 'المجاني', en: 'Daily Free', icon: Gift },
            { id: 'profile', ar: 'الإحصائيات', en: 'Profile', icon: User },
          ].map(({ id, ar, en, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id as ActiveTab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                tab === id
                  ? id === 'magic_cube'
                    ? 'bg-sky-400 text-slate-950 font-black'
                    : 'bg-emerald-500 text-slate-950 font-black'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{isAr ? ar : en}</span>
            </button>
          ))}
        </nav>

        {/* Currency & Utilities */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            onClick={() => setTab('magic_cube')}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sky-500/15 border border-sky-400/50 hover:bg-sky-500/25 text-xs font-num font-black text-sky-200"
            title={isAr ? 'متجر الماجيك كيوب وأجزاء المكعب' : 'Magic Cube Store & Fragments'}
          >
            <MagicCubeIcon className="w-4 h-4" />
            <span>{profile.magicCubes ?? 0}</span>
            <span className="text-sky-400/50">|</span>
            <CubeFragmentIcon className="w-3.5 h-3.5" />
            <span className="text-[11px] text-sky-300">{profile.cubeFragments ?? 0}/100</span>
          </button>

          <button
            onClick={() => setTab('exchange')}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/45 hover:bg-amber-500/25 text-xs font-num font-black text-amber-200"
            title={isAr ? 'مركز الاستبدال' : 'Exchange Center'}
          >
            <TokenIcon className="w-4 h-4" />
            <span>{profile.exchangeTokens}</span>
          </button>

          <button
            onClick={handleBuyTicket}
            disabled={busyAction === 'ticket'}
            className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 hover:bg-emerald-500/25 text-xs font-num font-bold text-emerald-200"
            title={isAr ? `شراء تذكرة (${activeWheel.ticketPriceGems} جوهرة)` : `Buy Ticket (${activeWheel.ticketPriceGems} Gems)`}
          >
            <Ticket className="w-3.5 h-3.5" />
            <span>{profile.freeTickets}</span>
          </button>

          <button
            onClick={onOpenGemsStore}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sky-500/15 border border-cyan-400/45 hover:bg-sky-500/25 text-xs font-num font-black text-cyan-200"
          >
            <Gem className="w-3.5 h-3.5 text-cyan-300" />
            <span>{formatYosGems(yosGems, yosGemsInfinite)}</span>
          </button>

          <button
            onClick={() => setShowOdds(true)}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-amber-300"
            title={isAr ? 'الاحتمالات' : 'Probabilities'}
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            onClick={() => setLowFx((v) => !v)}
            className={`hidden md:block px-2 py-1.5 rounded-xl text-[10px] font-black border ${
              lowFx ? 'bg-slate-800 border-slate-500 text-slate-300' : 'bg-emerald-500/20 border-emerald-400/45 text-emerald-300'
            }`}
            title="FX Quality"
          >
            {lowFx ? 'LOW FX' : 'ULTRA FX'}
          </button>
        </div>
      </header>

      {/* Mobile Tab Bar */}
      <div className="lg:hidden relative z-20 flex items-center gap-1 px-2 py-1.5 bg-black/80 border-b border-white/10 overflow-x-auto yos-scroll shrink-0">
        {[
          { id: 'wheel', ar: 'العجلة', en: 'Wheel' },
          { id: 'magic_cube', ar: 'ماجيك كيوب', en: 'Magic Cube' },
          { id: 'evo', ar: 'EVO', en: 'EVO' },
          { id: 'exchange', ar: 'الاستبدال', en: 'Exchange' },
          { id: 'events', ar: 'الفعاليات', en: 'Events' },
          { id: 'daily', ar: 'المجاني', en: 'Daily' },
          { id: 'profile', ar: 'إحصائيات', en: 'Stats' },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id as ActiveTab)}
            className={`px-3 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 ${
              tab === item.id
                ? item.id === 'magic_cube'
                  ? 'bg-sky-400 text-slate-950 font-black'
                  : 'bg-emerald-500 text-slate-950 font-black'
                : 'bg-white/10 text-slate-200'
            }`}
          >
            {isAr ? item.ar : item.en}
          </button>
        ))}
      </div>

      {/* MAIN BODY */}
      <div className="relative z-10 flex-1 flex min-h-0 overflow-hidden">
        {/* LEFT SIDEBAR: 8 LUCK ROYALE CATEGORIES (visible on Wheel tab) */}
        {tab === 'wheel' && (
          <aside className="hidden md:flex flex-col w-44 xl:w-48 shrink-0 p-2 gap-1.5 overflow-y-auto yos-scroll bg-black/60 border-e border-lime-400/20">
            {catalog.wheels.map((w) => {
              const active = w.id === activeWheel.id;
              return (
                <button
                  key={w.id}
                  onClick={() => {
                    if (busySpin) return;
                    setActiveWheelId(w.id);
                    setSelectedHeroIdx(0);
                    yosAudio.playWheelTick(0.4);
                  }}
                  className={`p-2.5 rounded-xl text-start border transition-all flex items-center gap-2.5 ${
                    active
                      ? 'bg-gradient-to-r from-emerald-500/30 to-amber-500/15 border-emerald-400 shadow-[0_0_20px_rgba(34,197,94,0.28)]'
                      : 'bg-[#09120f]/80 border-white/10 hover:border-emerald-400/40'
                  }`}
                >
                  <span
                    className="w-2.5 h-8 rounded-full shrink-0"
                    style={{ background: active ? w.accentColor : `${w.accentColor}66` }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className={`text-[11px] font-black truncate ${active ? 'text-white' : 'text-slate-300'}`}>
                      {w.title[lang]}
                    </div>
                    <div className="text-[10px] font-num text-emerald-300/80 flex items-center gap-1">
                      <Gem className="w-2.5 h-2.5" />
                      <span>{w.effectiveSinglePriceGems}</span>
                      {w.discountPercent > 0 && <span className="text-amber-300">-{w.discountPercent}%</span>}
                    </div>
                  </div>
                </button>
              );
            })}
          </aside>
        )}

        {/* CONTENT VIEWPORT */}
        <main className="flex-1 min-w-0 overflow-y-auto yos-scroll p-3 sm:p-5">
          {tab === 'wheel' && (
            <div className="h-full flex flex-col justify-between gap-3">
              {/* Mobile Wheel Category Chips */}
              <div className="md:hidden flex gap-1.5 overflow-x-auto yos-scroll pb-1">
                {catalog.wheels.map((w) => (
                  <button
                    key={w.id}
                    onClick={() => {
                      if (!busySpin) {
                        setActiveWheelId(w.id);
                        setSelectedHeroIdx(0);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-black whitespace-nowrap shrink-0 border ${
                      w.id === activeWheel.id
                        ? 'bg-emerald-500/30 border-emerald-400 text-white'
                        : 'bg-black/50 border-white/15 text-slate-300'
                    }`}
                  >
                    {w.title[lang]}
                  </button>
                ))}
              </div>

              {/* REFERENCE-STYLE FULL STAGE: WHEEL + TRAPEZOID BUTTONS | OPEN 3D HERO | EXCHANGE STRIP */}
              <div className="flex-1 flex flex-col lg:flex-row items-stretch justify-between gap-3 lg:gap-4 min-h-0">
                {/* LEFT STAGE: GIANT BOLD TITLE + RING WHEEL + TRAPEZOID SPIN BUTTONS */}
                <div className="lg:w-[46%] xl:w-[43%] flex flex-col items-center justify-center gap-2 shrink-0">
                  {/* Giant Bold Tilted Neon Title (Matches reference "BEN10 WHEEL" header!) */}
                  <div className="w-full flex items-center justify-between gap-2 px-1">
                    <div className="min-w-0">
                      <h2
                        className="text-2xl sm:text-3xl xl:text-4xl font-display font-black italic uppercase tracking-tight leading-none text-transparent bg-clip-text bg-gradient-to-b from-lime-200 via-lime-400 to-emerald-500 drop-shadow-[0_3px_0_rgba(0,0,0,0.95)] truncate"
                      >
                        {activeWheel.title[lang]}
                      </h2>
                      <div className="text-[10px] sm:text-[11px] font-black tracking-widest text-lime-200/90 mt-0.5 truncate">
                        {activeWheel.subtitle[lang]}
                      </div>
                    </div>

                    {activeWheel.pityGuaranteedAt > 0 && (
                      <div className="shrink-0 px-2.5 py-1 rounded-lg bg-black/75 border border-lime-400/50 text-end">
                        <div className="text-[9px] font-black text-lime-300 leading-none">
                          {isAr
                            ? RARITY_META[activeWheel.pityTargetRarity].ar
                            : RARITY_META[activeWheel.pityTargetRarity].en}
                        </div>
                        <div className="text-[11px] font-num font-black text-white leading-tight">
                          {pityCount}/{activeWheel.pityGuaranteedAt}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 3D Wheel Canvas (Frameless floating directly over lightning!) */}
                  <div className="w-[310px] h-[310px] sm:w-[395px] sm:h-[395px] xl:w-[435px] xl:h-[435px] relative">
                    <LuckyWheel3D
                      rewards={activeWheel.rewards}
                      accentColor={activeWheel.accentColor}
                      secondaryColor={activeWheel.secondaryColor}
                      wheelCategory={activeWheel.category}
                      themeStyle={activeWheel.themeStyle}
                      lang={lang}
                      spinCommand={spinCommand}
                      lowFx={lowFx}
                      onWheelClick={() => {
                        if (!busySpin) handleRequestSpin('single');
                      }}
                      onSpinComplete={() => {
                        if (pendingRevealRef.current) {
                          finalizeSpinReveal(pendingRevealRef.current);
                        }
                      }}
                    />
                    {busySpin && pendingRevealRef.current && (
                      <button
                        onClick={handleSkipNow}
                        className="absolute bottom-2 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-xl bg-black/85 border border-lime-400/70 text-lime-300 text-xs font-black flex items-center gap-1.5"
                      >
                        <FastForward className="w-3.5 h-3.5" />
                        <span>{isAr ? 'اضغط للتخطي' : 'Tap to Skip'}</span>
                      </button>
                    )}
                  </div>

                  {/* SIGNATURE ANGLED TRAPEZOID SPIN BUTTONS (Exact match to reference!) */}
                  <div className="flex items-center justify-center gap-3 w-full max-w-[430px] px-1">
                    <button
                      disabled={busySpin}
                      onClick={() => handleRequestSpin('single')}
                      style={{ transform: 'skewX(-12deg)' }}
                      className="flex-1 py-2.5 px-4 border-2 border-cyan-100/90 bg-gradient-to-b from-sky-200 via-sky-400 to-blue-600 hover:brightness-110 disabled:opacity-60 text-slate-950 font-black shadow-[0_6px_26px_rgba(56,189,248,0.5)] transition-transform active:scale-95"
                    >
                      <div style={{ transform: 'skewX(12deg)' }} className="flex flex-col items-center leading-tight">
                        <span className="text-sm sm:text-base tracking-wide">1 SPIN</span>
                        <span className="text-xs font-num font-black inline-flex items-center gap-1 text-slate-900">
                          <Gem className="w-3 h-3 text-cyan-950" />
                          {activeWheel.effectiveSinglePriceGems}
                        </span>
                      </div>
                    </button>

                    <button
                      disabled={busySpin}
                      onClick={() => handleRequestSpin('ten_plus_one')}
                      style={{ transform: 'skewX(-12deg)' }}
                      className="flex-[1.15] py-2.5 px-4 border-2 border-lime-100/95 bg-gradient-to-b from-lime-200 via-lime-400 to-yellow-500 hover:brightness-110 disabled:opacity-60 text-slate-950 font-black shadow-[0_6px_28px_rgba(163,230,53,0.55)] transition-transform active:scale-95"
                    >
                      <div style={{ transform: 'skewX(12deg)' }} className="flex flex-col items-center leading-tight">
                        <span className="text-sm sm:text-base tracking-wide">10+1 SPINS</span>
                        <span className="text-xs font-num font-black inline-flex items-center gap-1 text-slate-900">
                          <Gem className="w-3 h-3 text-lime-950" />
                          {activeWheel.effectiveTenPlusOnePriceGems}
                        </span>
                      </div>
                    </button>
                  </div>

                  {/* Secondary utility controls cleanly tucked under buttons */}
                  <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] text-lime-100/90 font-num">
                    {canFreeSpin && (
                      <button
                        disabled={busySpin}
                        onClick={() => executeSpin('free', !profile.dailyFreeSpinAvailable)}
                        className="px-3 py-1 rounded-md bg-emerald-500/90 hover:bg-emerald-400 text-slate-950 font-black text-[10px] tracking-wide"
                      >
                        {profile.dailyFreeSpinAvailable
                          ? isAr ? 'سحب مجاني' : 'FREE SPIN'
                          : `${profile.freeTickets} ${isAr ? 'تذكرة' : 'TICKET'}`}
                      </button>
                    )}
                    <button
                      onClick={() => setSkipAnim((v) => !v)}
                      className={`px-2.5 py-1 rounded-md border text-[10px] font-black flex items-center gap-1 ${
                        skipAnim
                          ? 'bg-lime-400/25 border-lime-300 text-lime-200'
                          : 'bg-black/60 border-white/20 text-slate-300'
                      }`}
                    >
                      <FastForward className="w-3 h-3" />
                      <span>{isAr ? 'تخطي' : 'SKIP'}</span>
                    </button>
                    <button
                      onClick={() => setShowOdds(true)}
                      className="text-[10px] font-bold text-amber-300 hover:underline"
                    >
                      {isAr ? 'الاحتمالات' : 'Odds'}
                    </button>
                    <span aria-hidden="true">·</span>
                    <button onClick={() => setTab('profile')} className="text-[10px] font-bold text-emerald-300 hover:underline">
                      {isAr ? `السحبات: ${profile.totalSpins}` : `Spins: ${profile.totalSpins}`}
                    </button>
                  </div>
                </div>

                {/* CENTER-RIGHT: OPEN UNBOXED 3D HERO STAGE + FLOATING COLLAB/SKIN BADGE */}
                <div className="flex-1 relative min-h-[380px] lg:min-h-0 flex items-end justify-center overflow-visible">
                  {/* Open unboxed 3D Hero Showcase standing directly on the X-beam stage */}
                  <div className="w-full h-[380px] sm:h-[440px] lg:h-[520px] xl:h-[580px]">
                    <LuckHeroShowcase3D
                      skinId={activeHeroSkinId}
                      accentColor={activeWheel.accentColor}
                      animMode={heroAnim}
                      cameraPreset={heroPreset}
                      lowFx={lowFx}
                    />
                  </div>

                  {/* Floating Featured/Collab Info Tag (Matches reference lower-left of characters!) */}
                  <div className="absolute bottom-6 start-1 sm:start-3 z-10 max-w-[230px] pointer-events-auto space-y-1.5">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-black tracking-wider text-amber-300 drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{isAr ? 'حصري >>' : 'FEATURED >>'}</span>
                    </div>

                    {/* Inline clickable hero switcher matching "Loop  Heatblast  Alien X" */}
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-bold drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
                      {featuredSkinIds.map((sid, idx) => {
                        const cos = COSMETIC_MAP[sid];
                        const isSel = idx === selectedHeroIdx % featuredSkinIds.length;
                        return (
                          <button
                            key={sid}
                            onClick={() => setSelectedHeroIdx(idx)}
                            className={`transition-colors ${
                              isSel ? 'text-white underline decoration-lime-400 underline-offset-4 font-black' : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {cos?.name[lang] || sid}
                          </button>
                        );
                      })}
                    </div>

                    {/* Signature Red-Accented Name Banner */}
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-gradient-to-r from-red-600/95 via-red-700/80 to-transparent border-s-2 border-amber-300">
                      <Zap className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                      <span className="text-xs font-black text-white truncate">
                        {activeHeroCosmetic?.name[lang] || activeHeroSkinId}
                      </span>
                    </div>

                    {/* 3 sleek circular camera/emote emblem triggers */}
                    <div className="flex items-center gap-1.5 pt-0.5">
                      {(['full', 'close', 'back'] as const).map((preset) => (
                        <button
                          key={preset}
                          onClick={() => setHeroPreset(preset)}
                          className={`w-8 h-8 rounded-full border text-[9px] font-black transition-all ${
                            heroPreset === preset
                              ? 'bg-lime-400 text-slate-950 border-white shadow-[0_0_12px_rgba(163,230,53,0.7)]'
                              : 'bg-black/65 text-slate-200 border-white/30 hover:border-lime-300'
                          }`}
                        >
                          {preset === 'full' ? '360' : preset === 'close' ? 'HD' : 'BK'}
                        </button>
                      ))}
                      <button
                        onClick={() => setHeroAnim((a) => (a === 'emote' ? 'idle' : 'emote'))}
                        className="w-8 h-8 rounded-full bg-amber-500/30 border border-amber-300 text-amber-200 text-[9px] font-black hover:bg-amber-400 hover:text-slate-950 transition-colors"
                        title={isAr ? 'رقصة' : 'Emote'}
                      >
                        ★
                      </button>
                    </div>
                  </div>
                </div>

                {/* FAR-RIGHT: VERTICAL EXCHANGE STRIP (Exact match to reference right rail!) */}
                <div className="lg:w-[104px] xl:w-[116px] shrink-0 flex lg:flex-col items-center lg:items-end justify-between lg:justify-start gap-2.5 pt-1">
                  {/* Angled Cyan-White Exchange Button */}
                  <button
                    onClick={() => setTab('exchange')}
                    style={{ transform: 'skewX(-10deg)' }}
                    className="px-3.5 lg:w-full py-2 bg-gradient-to-b from-white via-cyan-100 to-sky-300 hover:brightness-110 border-2 border-white text-slate-950 font-black text-xs shadow-[0_4px_18px_rgba(125,211,252,0.5)] shrink-0"
                  >
                    <span style={{ transform: 'skewX(10deg)' }} className="block text-center">
                      {isAr ? 'الاستبدال' : 'Exchange'}
                    </span>
                  </button>

                  {/* Magic Cube Shortcut Button */}
                  <button
                    onClick={() => setTab('magic_cube')}
                    className="px-2.5 lg:w-full py-1.5 rounded-lg bg-[#081b2e]/90 hover:bg-[#0d2740] border border-sky-400/60 text-sky-200 font-black text-[11px] flex items-center justify-center gap-1.5 shrink-0"
                    title={isAr ? 'متجر الماجيك كيوب' : 'Magic Cube Store'}
                  >
                    <MagicCubeIcon className="w-4 h-4" />
                    <span className="font-num">{profile.magicCubes ?? 0}</span>
                  </button>

                  {/* Token Balance Readout */}
                  <div className="flex items-center gap-1.5 text-sm font-num font-black text-lime-200 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                    <TokenIcon className="w-5 h-5" />
                    <span>{profile.exchangeTokens}</span>
                  </div>

                  {/* Top 3 Exchange Preview Cards */}
                  <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-visible">
                    {catalog.exchangeCatalog.slice(0, 3).map((item) => {
                      const rm = RARITY_META[item.rarity] || RARITY_META.epic;
                      return (
                        <button
                          key={item.id}
                          onClick={() => setTab('exchange')}
                          className="w-[68px] h-[68px] lg:w-[88px] lg:h-[88px] shrink-0 rounded-lg bg-gradient-to-b from-slate-800/85 to-black/95 border-2 relative overflow-hidden group hover:scale-105 transition-transform"
                          style={{ borderColor: rm.color }}
                          title={`${item.name[lang]} (${item.tokenPrice})`}
                        >
                          <div
                            className="absolute inset-0 opacity-30"
                            style={{ background: `radial-gradient(circle, ${rm.color}, transparent 70%)` }}
                          />
                          <div className="relative h-full flex flex-col items-center justify-center p-1">
                            <span className="text-[10px] font-black text-white text-center leading-tight line-clamp-2 drop-shadow">
                              {item.name[lang]}
                            </span>
                          </div>
                          <div className="absolute bottom-0 inset-x-0 bg-black/85 py-0.5 px-1 flex items-center justify-center gap-1 text-[10px] font-num font-black text-lime-300">
                            <TokenIcon className="w-3 h-3" />
                            <span>{item.tokenPrice}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Bottom Right Glowing Mythic/Spins Badge */}
                  <button
                    onClick={() => setTab('profile')}
                    className="hidden lg:flex flex-col items-center justify-center mt-auto pt-2 text-rose-300 hover:scale-105 transition-transform"
                    title={isAr ? 'إحصائيات الحظ' : 'Luck Stats'}
                  >
                    <div className="w-10 h-10 rounded-full bg-rose-500/25 border border-rose-300/70 flex items-center justify-center shadow-[0_0_16px_rgba(244,63,94,0.5)]">
                      <Sparkles className="w-4 h-4 text-rose-200" />
                    </div>
                    <span className="text-[11px] font-num font-black text-white mt-0.5">
                      {profile.mythicItemsWon > 0 ? `${profile.mythicItemsWon} M` : profile.totalSpins}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'magic_cube' && (
            <MagicCubeStoreView
              lang={lang}
              catalog={catalog.magicCubeCatalog || []}
              profile={profile}
              ownedCosmetics={save.ownedCosmetics}
              busyId={busyAction}
              onCraftCube={handleCraftMagicCube}
              onRedeemCube={handleRedeemMagicCube}
              onEquipSkin={(cosmeticId) => {
                onEquipCosmetic(cosmeticId, 'skin');
                onToast(isAr ? 'تم تجهيز السكن بنجاح!' : 'Skin equipped!');
              }}
              onOpenDiamondWheel={() => {
                const diamond = catalog.wheels.find((w) => w.id === 'wheel_diamond' || w.category === 'diamond_royale');
                if (diamond) setActiveWheelId(diamond.id);
                setTab('wheel');
              }}
            />
          )}

          {tab === 'evo' && (
            <EvoVaultView
              lang={lang}
              evoItems={catalog.evoItems}
              profile={profile}
              busyId={busyAction}
              lowFx={lowFx}
              onUpgrade={handleUpgradeEvo}
            />
          )}

          {tab === 'exchange' && (
            <ExchangeStoreView
              lang={lang}
              catalog={catalog.exchangeCatalog}
              profile={profile}
              ownedCosmetics={save.ownedCosmetics}
              busyId={busyAction}
              onExchange={handleExchange}
            />
          )}

          {tab === 'events' && (
            <SpecialEventsView
              lang={lang}
              events={catalog.events}
              onOpenWheel={(wheelId) => {
                setActiveWheelId(wheelId);
                setTab('wheel');
              }}
            />
          )}

          {tab === 'daily' && (
            <DailyFreeView
              lang={lang}
              profile={profile}
              missions={missions}
              busyKey={busyAction}
              onClaimDaily={handleClaimDaily}
              onGoFreeSpin={() => setTab('wheel')}
            />
          )}

          {tab === 'profile' && <LuckProfileView lang={lang} profile={profile} />}
        </main>
      </div>

      {/* Modals */}
      {pendingConfirm && (
        <PurchaseConfirmModal
          lang={lang}
          mode={pendingConfirm}
          priceGems={pendingConfirm === 'ten_plus_one' ? activeWheel.effectiveTenPlusOnePriceGems : activeWheel.effectiveSinglePriceGems}
          wheelTitle={activeWheel.title[lang]}
          onCancel={() => setPendingConfirm(null)}
          onConfirm={(dontAsk) => {
            if (dontAsk) setDontConfirmSpin(true);
            executeSpin(pendingConfirm);
          }}
        />
      )}

      {showOdds && (
        <OddsTableModal
          lang={lang}
          wheel={activeWheel}
          duplicateTokenValues={catalog.duplicateTokenValues}
          onClose={() => setShowOdds(false)}
        />
      )}

      {congratsData && (
        <CongratulationsModal
          lang={lang}
          results={congratsData.results}
          totalTokensEarned={congratsData.totalTokensEarned}
          singlePriceGems={activeWheel.effectiveSinglePriceGems}
          tenPriceGems={activeWheel.effectiveTenPlusOnePriceGems}
          wheelMode={congratsData.spin.mode}
          onConfirm={() => setCongratsData(null)}
          onEquip={(cosId, slot) => {
            if (['skin', 'emote', 'glider', 'pickaxe', 'backbling', 'wrap'].includes(slot)) {
              onEquipCosmetic(cosId, slot as 'skin' | 'emote' | 'glider' | 'pickaxe' | 'backbling' | 'wrap');
              onToast(isAr ? 'تم تجهيز العنصر في خزانتك!' : 'Equipped to your locker!');
            }
            setCongratsData(null);
          }}
          onShare={handleShare}
          onNextSpin={(nextMode) => {
            setCongratsData(null);
            executeSpin(nextMode);
          }}
        />
      )}
    </div>
  );
};
