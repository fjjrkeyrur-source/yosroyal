import React, { useState } from 'react';
import {
  Award,
  Backpack,
  Camera,
  Check,
  Coins,
  Crown,
  Download,
  Footprints,
  Gem,
  Glasses,
  Hand,
  Headphones,
  Layers,
  Lock,
  Palette,
  Play,
  RotateCcw,
  RotateCw,
  Save,
  Shield,
  Shirt,
  ShoppingBag,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Star,
  SunMedium,
  Swords,
  Trophy,
  User,
  Wind,
  X,
} from 'lucide-react';
import type { PublicGameConfig } from '../admin/adminApi';
import { StudioAnimMode } from '../game/characterModel';
import {
  BATTLE_PASS_REWARDS,
  SEASON3_BATTLE_PASS_REWARDS,
  COSMETICS,
  PLAYER_CLASSES,
  RARITY_COLORS,
} from '../game/data';
import { t } from '../game/i18n';
import { StudioCameraFocus, StudioLightingPreset } from '../game/lobbyScene';
import { formatYosGems } from '../game/primeApi';
import { PantsIcon } from './PantsIcon';
import {
  CharacterCustomization,
  CosmeticSlot,
  FacialExpression,
  GearStyleId,
  HairStyleId,
  MaskStyleId,
  PlayerClassId,
  PlayerSave,
  QuestCategory,
} from '../game/types';

export interface StudioControlsProps {
  lang: 'ar' | 'en';
  cameraFocus: StudioCameraFocus;
  lightingPreset: StudioLightingPreset;
  studioAnim: StudioAnimMode;
  expression: FacialExpression;
  onCameraFocus: (f: StudioCameraFocus) => void;
  onLightingPreset: (l: StudioLightingPreset) => void;
  onStudioAnim: (a: StudioAnimMode) => void;
  onExpression: (e: FacialExpression) => void;
  onResetView: () => void;
  onExportGLB?: () => void;
}

export const CharacterStudioBar: React.FC<StudioControlsProps> = ({
  lang,
  cameraFocus,
  lightingPreset,
  studioAnim,
  expression,
  onCameraFocus,
  onLightingPreset,
  onStudioAnim,
  onExpression,
  onResetView,
  onExportGLB,
}) => {
  const focusOpts: Array<[StudioCameraFocus, string]> = [
    ['full', lang === 'ar' ? 'كامل' : 'Full'],
    ['front', lang === 'ar' ? 'أمام' : 'Front'],
    ['side', lang === 'ar' ? 'جانب' : 'Side'],
    ['back', lang === 'ar' ? 'خلف' : 'Back'],
    ['turntable', lang === 'ar' ? 'دوران' : 'Turn'],
    ['upper', lang === 'ar' ? 'الدرع' : 'Armor'],
    ['face', lang === 'ar' ? 'الوجه' : 'Face'],
    ['boots', lang === 'ar' ? 'الأحذية' : 'Boots'],
  ];
  const lightOpts: Array<[StudioLightingPreset, string]> = [
    ['rift', lang === 'ar' ? 'شق كوني' : 'Rift'],
    ['hiphop', lang === 'ar' ? 'هيب هوب' : 'Hip Hop'],
    ['banzero', lang === 'ar' ? 'بان زيرو' : 'BAN ZERO'],
    ['warzone', lang === 'ar' ? 'ساحة الحرب' : 'Warzone'],
    ['cybercity', lang === 'ar' ? 'سايبر سيتي' : 'Cyber'],
    ['palace', lang === 'ar' ? 'قصر الزمن' : 'Palace'],
    ['white', lang === 'ar' ? 'أبيض 3D' : 'White'],
    ['studio', lang === 'ar' ? 'استوديو' : 'Studio'],
    ['sunset', lang === 'ar' ? 'غروب' : 'Sunset'],
    ['neon', lang === 'ar' ? 'نيون' : 'Neon'],
  ];
  const animOpts: Array<[StudioAnimMode, string]> = [
    ['idle', lang === 'ar' ? 'وقوف' : 'Idle'],
    ['walk', lang === 'ar' ? 'مشي' : 'Walk'],
    ['run', lang === 'ar' ? 'جري' : 'Run'],
    ['sprint', lang === 'ar' ? 'ركض' : 'Sprint'],
    ['jump', lang === 'ar' ? 'قفز' : 'Jump'],
    ['land', lang === 'ar' ? 'هبوط' : 'Land'],
    ['slide', lang === 'ar' ? 'انزلاق' : 'Slide'],
    ['crouch', lang === 'ar' ? 'انحناء' : 'Crouch'],
    ['aim', lang === 'ar' ? 'تصويب' : 'Aim'],
    ['reload', lang === 'ar' ? 'تعبئة' : 'Reload'],
    ['switch', lang === 'ar' ? 'تبديل' : 'Switch'],
    ['rewind', lang === 'ar' ? 'استرجاع' : 'Rewind'],
    ['victory', lang === 'ar' ? 'نصر' : 'Victory'],
    ['emote', lang === 'ar' ? 'رقصة' : 'Emote'],
  ];
  const exprOpts: Array<[FacialExpression, string]> = [
    ['neutral', lang === 'ar' ? 'عادي' : 'Neutral'],
    ['happy', lang === 'ar' ? 'ابتسامة' : 'Smile'],
    ['angry', lang === 'ar' ? 'غضب' : 'Angry'],
    ['surprised', lang === 'ar' ? 'دهشة' : 'Surprise'],
    ['focused', lang === 'ar' ? 'تركيز' : 'Focus'],
    ['sad', lang === 'ar' ? 'حزن' : 'Sad'],
  ];

  return (
    <div className="pointer-events-auto flex flex-col gap-2 w-60 rounded-2xl bg-[#0d111b]/95 border border-cyan-300/20 p-3 shadow-2xl self-end mb-2">
      <div className="flex items-center justify-between text-[11px] font-extrabold text-cyan-200">
        <span className="flex items-center gap-1.5">
          <Camera className="w-3.5 h-3.5" />
          {lang === 'ar' ? 'استوديو الشخصية 3D' : '3D Character Studio'}
        </span>
        <div className="flex items-center gap-1">
          {onExportGLB && (
            <button
              onClick={onExportGLB}
              className="px-1.5 py-0.5 rounded bg-purple-500/80 hover:bg-purple-400 text-white text-[10px] font-bold flex items-center gap-1"
              title={lang === 'ar' ? 'تصدير مجسم GLB ثلاثي الأبعاد' : 'Export 3D .GLB'}
            >
              <Download className="w-2.5 h-2.5" />
              GLB
            </button>
          )}
          <button
            onClick={onResetView}
            className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white text-[10px] flex items-center gap-1"
            title={lang === 'ar' ? 'إعادة الزاوية' : 'Reset view'}
          >
            <RotateCcw className="w-2.5 h-2.5" />
            360°
          </button>
        </div>
      </div>

      <div className="space-y-1">
        <div className="text-[10px] text-slate-300 flex items-center gap-1">
          <Camera className="w-3 h-3 text-cyan-300" />
          {lang === 'ar' ? 'الكاميرا (اسحب للتدوير)' : 'Camera (Drag to spin)'}
        </div>
        <div className="grid grid-cols-4 gap-1">
          {focusOpts.map(([id, label]) => (
            <button
              key={id}
              onClick={() => onCameraFocus(id)}
              className={`py-1 rounded-md text-[10px] font-bold ${
                cameraFocus === id ? 'bg-cyan-400 text-[#0c1120]' : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1">
        <div className="text-[10px] text-slate-300 flex items-center gap-1">
          <SunMedium className="w-3 h-3 text-amber-300" />
          {lang === 'ar' ? 'الإضاءة والخلفية' : 'Studio Lighting'}
        </div>
        <div className="grid grid-cols-5 gap-1">
          {lightOpts.map(([id, label]) => (
            <button
              key={id}
              onClick={() => onLightingPreset(id)}
              className={`py-1 rounded-md text-[9.5px] font-bold ${
                lightingPreset === id ? 'bg-amber-400 text-[#120e08]' : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1">
        <div className="text-[10px] text-slate-300 flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-purple-300" />
          {lang === 'ar' ? 'استعراض الحركة' : 'Animation Preview'}
        </div>
        <div className="grid grid-cols-3 gap-1">
          {animOpts.map(([id, label]) => (
            <button
              key={id}
              onClick={() => onStudioAnim(id)}
              className={`py-1 rounded-md text-[10px] font-bold ${
                studioAnim === id ? 'bg-purple-400 text-[#130524]' : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1">
        <div className="text-[10px] text-slate-300 flex items-center gap-1">
          <Smile className="w-3 h-3 text-rose-300" />
          {lang === 'ar' ? 'تعبيرات الوجه' : 'Facial Expression'}
        </div>
        <div className="grid grid-cols-3 gap-1">
          {exprOpts.map(([id, label]) => (
            <button
              key={id}
              onClick={() => onExpression(id)}
              className={`py-1 rounded-md text-[10px] font-bold ${
                expression === id ? 'bg-rose-400 text-[#1c0610]' : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export const BattlePassScreen: React.FC<{
  save: PlayerSave;
  liveConfig?: PublicGameConfig | null;
  onUnlockPremium: () => void;
  onUnlockSeason3Premium: () => void;
  onClaimTier: (tier: number, track: 'free' | 'premium', season?: 2 | 3) => void;
}> = ({ save, liveConfig, onUnlockPremium, onUnlockSeason3Premium, onClaimTier }) => {
  const lang = save.settings.language;
  const [seasonTab, setSeasonTab] = useState<3 | 2>(3);
  const [page, setPage] = useState(0);
  const perPage = 10;
  const unlockedTier = Math.min(100, Math.max(1, save.level + Math.floor(save.totalXp / 200)));
  const baseRewards = seasonTab === 3 ? SEASON3_BATTLE_PASS_REWARDS : BATTLE_PASS_REWARDS;
  const liveTierMap = new Map((liveConfig?.battlePass?.tiers ?? []).map((t) => [t.tier, t]));
  const rewardsList = baseRewards.map((r) => {
    if (seasonTab !== 3) return r;
    const ov = liveTierMap.get(r.tier);
    if (!ov) return r;
    return {
      ...r,
      premiumReward: {
        ...r.premiumReward,
        type: (ov.premiumType as typeof r.premiumReward.type) || r.premiumReward.type,
        amount: ov.premiumAmount ?? r.premiumReward.amount,
        cosmeticId: ov.premiumCosmeticId ?? r.premiumReward.cosmeticId,
        label: { ar: ov.premiumLabelAr, en: ov.premiumLabelEn },
      },
    };
  });
  const slice = rewardsList.slice(page * perPage, page * perPage + perPage);
  const hasPrem = seasonTab === 3 ? Boolean(save.hasSeason3PremiumPass) : save.hasPremiumPass;

  return (
    <div className="fixed inset-0 z-20 pt-12 sm:pt-16 pb-2 sm:pb-6 px-2 sm:px-4 md:px-8 flex flex-col pointer-events-none">
      <div className="pointer-events-auto flex-1 max-w-6xl w-full mx-auto rounded-2xl yos-panel-strong flex flex-col overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-purple-300/20">
          <div className="flex flex-col gap-1.5">
            {/* Season Selector Tabs */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => { setSeasonTab(3); setPage(0); }}
                className={`px-3 py-1 rounded-xl text-xs font-black transition-all ${
                  seasonTab === 3
                    ? 'bg-gradient-to-r from-purple-600 to-cyan-500 text-white shadow-lg'
                    : 'bg-white/10 text-purple-200 hover:bg-white/20'
                }`}
              >
                {lang === 'ar' ? '⏳ الموسم 3: انهيار الزمن (جديد)' : '⏳ Season 3: Time Collapse'}
              </button>
              <button
                onClick={() => { setSeasonTab(2); setPage(0); }}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                  seasonTab === 2
                    ? 'bg-amber-400 text-[#16072b]'
                    : 'bg-white/10 text-purple-200 hover:bg-white/20'
                }`}
              >
                {lang === 'ar' ? 'الموسم 2 (أرشيف)' : 'Season 2 (Archive)'}
              </button>
            </div>
            <h2 className="font-extrabold text-xl sm:text-2xl text-white">
              {seasonTab === 3
                ? (lang === 'ar' ? 'تذكرة معركة الموسم 3 — انهيار العوالم الزمنية (100 مستوى)' : 'Season 3 Battle Pass — Time Collapse (100 Tiers)')
                : (lang === 'ar' ? 'تذكرة المعركة — الموسم 2: عودة العالم (100 مستوى)' : 'Battle Pass — Season 2: Reality Reborn (100 Tiers)')}
            </h2>
            <p className="text-xs text-purple-200/80">
              {lang === 'ar' ? `المستوى المفتوح حالياً: ${unlockedTier} / 100` : `Unlocked Tier: ${unlockedTier} / 100`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {hasPrem ? (
              <span className="px-4 py-2 rounded-xl bg-emerald-500/25 border border-emerald-400/50 text-emerald-300 text-xs font-bold">
                {t(lang, 'premiumActive')}
              </span>
            ) : (
              <button
                onClick={seasonTab === 3 ? onUnlockSeason3Premium : onUnlockPremium}
                className="yos-btn-play px-4 py-2 rounded-xl text-xs font-black"
              >
                {t(lang, 'unlockPremium')} (950 YOS)
              </button>
            )}
          </div>
        </div>

        {/* Page Selector (1-100) */}
        <div className="flex items-center gap-1.5 px-6 py-2.5 border-b border-white/10 overflow-x-auto yos-scroll">
          {Array.from({ length: 10 }, (_, idx) => (
            <button
              key={idx}
              onClick={() => setPage(idx)}
              className={`px-3 py-1 rounded-lg text-xs font-num font-bold whitespace-nowrap ${
                page === idx ? 'bg-yellow-400 text-[#16072b]' : 'bg-white/10 text-purple-100 hover:bg-white/20'
              }`}
            >
              {idx * 10 + 1}–{idx * 10 + 10}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto yos-scroll p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {slice.map((r) => {
            const reached = unlockedTier >= r.tier;
            const freeClaimed = seasonTab === 3 ? (save.claimedSeason3FreeTiers ?? []).includes(r.tier) : save.claimedFreeTiers.includes(r.tier);
            const premClaimed = seasonTab === 3 ? (save.claimedSeason3PremiumTiers ?? []).includes(r.tier) : save.claimedPremiumTiers.includes(r.tier);
            return (
              <div
                key={r.tier}
                className={`rounded-xl p-3 border flex flex-col gap-2.5 ${
                  reached ? 'bg-[#2a0e54] border-cyan-300/45' : 'bg-[#190633] border-white/10 opacity-85'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-num font-black text-lg text-yellow-300">#{r.tier}</span>
                  {reached ? (
                    <span className="text-[10px] font-bold text-cyan-300">{lang === 'ar' ? 'متاح' : 'UNLOCKED'}</span>
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-purple-300/60" />
                  )}
                </div>

                {/* Free Track */}
                <div className="p-2 rounded-lg bg-white/6 flex flex-col gap-1.5">
                  <div className="text-[10px] text-purple-200/80">{lang === 'ar' ? 'مجاني' : 'FREE'}</div>
                  <div className="text-xs font-bold text-white leading-tight">{r.freeReward.label[lang]}</div>
                  <button
                    disabled={!reached || freeClaimed}
                    onClick={() => onClaimTier(r.tier, 'free', seasonTab)}
                    className={`mt-1 py-1 rounded-md text-[11px] font-bold ${
                      freeClaimed
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : reached
                          ? 'bg-cyan-400 text-[#120426] hover:bg-cyan-300'
                          : 'bg-white/10 text-white/40 cursor-not-allowed'
                    }`}
                  >
                    {freeClaimed ? t(lang, 'claimed') : t(lang, 'claim')}
                  </button>
                </div>

                {/* Premium Track */}
                <div className="p-2 rounded-lg bg-yellow-400/10 border border-yellow-400/25 flex flex-col gap-1.5">
                  <div className="text-[10px] text-yellow-300 font-bold">{lang === 'ar' ? 'مميز' : 'PREMIUM'}</div>
                  <div className="text-xs font-bold text-white leading-tight">{r.premiumReward.label[lang]}</div>
                  <button
                    disabled={!reached || !hasPrem || premClaimed}
                    onClick={() => onClaimTier(r.tier, 'premium', seasonTab)}
                    className={`mt-1 py-1 rounded-md text-[11px] font-bold ${
                      premClaimed
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : reached && hasPrem
                          ? 'bg-yellow-400 text-[#120426] hover:bg-yellow-300'
                          : 'bg-white/10 text-white/40 cursor-not-allowed'
                    }`}
                  >
                    {premClaimed ? t(lang, 'claimed') : t(lang, 'claim')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const ShopScreen: React.FC<{
  save: PlayerSave;
  liveConfig?: PublicGameConfig | null;
  onBuy: (itemId: string) => void;
  onEquip: (itemId: string) => void;
  onPreviewSkin: (skinId: string | null) => void;
  onUpdateCustom?: (patch: Partial<CharacterCustomization>, reset?: boolean) => void;
  studio?: StudioControlsProps;
}> = ({ save, liveConfig, onBuy, onEquip, onPreviewSkin, onUpdateCustom, studio }) => {
  const lang = save.settings.language;
  const [filter, setFilter] = useState<'all' | 'pants' | 'featured' | 'mythic' | 'daily' | 'limited' | 'exclusive' | 'history'>('all');
  const [selectedId, setSelectedId] = useState<string>('skin_itachi');
  const [mobileStudioOpen, setMobileStudioOpen] = useState(false);

  const liveMap = new Map((liveConfig?.shopItems ?? []).map((si) => [si.id, si]));
  const todayStr = new Date().toISOString().slice(0, 10);

  const items = COSMETICS.map((c) => {
    const ov = liveMap.get(c.id);
    if (!ov) return c;
    return {
      ...c,
      name: ov.name ?? c.name,
      description: ov.description ?? c.description,
      rarity: ov.rarity ?? c.rarity,
      price: typeof ov.price === 'number' ? ov.price : c.price,
      featured: ov.offerType === 'featured' ? true : c.featured,
      dailyOffer: ov.offerType === 'daily' ? true : c.dailyOffer,
      unreleased: !ov.visible,
    };
  }).filter((c) => {
    if (c.slot === 'skin' && c.rarity === 'rare') return false;
    const ov = liveMap.get(c.id);
    if (ov) {
      if (!ov.visible || c.price <= 0) return false;
      if (ov.scheduleStart && todayStr < ov.scheduleStart.slice(0, 10)) return false;
      if (ov.scheduleEnd && todayStr > ov.scheduleEnd.slice(0, 10)) return false;
    } else if (c.price === 0 || c.source === 'code_only' || c.unreleased) {
      return false;
    }
    if (filter === 'pants') return c.slot === 'pants';
    if (filter === 'featured') return c.featured;
    if (filter === 'mythic') return c.rarity === 'mythic';
    if (filter === 'daily') return c.dailyOffer;
    if (filter === 'limited') return c.limitedTime;
    if (filter === 'exclusive') return c.rarity === 'exclusive' || c.rarity === 'mythic';
    return true;
  });

  const selected = items.find((i) => i.id === selectedId) ?? items[0];
  const owned = selected ? save.ownedCosmetics.includes(selected.id) : false;

  return (
    <div className="fixed inset-0 z-20 pt-12 sm:pt-16 pb-2 sm:pb-6 px-2 sm:px-4 md:px-6 flex justify-between items-stretch gap-4 pointer-events-none">
      <div className="hidden lg:flex items-end">{studio && <CharacterStudioBar {...studio} />}</div>
      {studio && (
        <div className="lg:hidden fixed bottom-6 start-4 z-30 flex flex-col items-start gap-2 pointer-events-auto">
          {mobileStudioOpen && <CharacterStudioBar {...studio} />}
          <button
            onClick={() => setMobileStudioOpen((o) => !o)}
            className="px-3 py-2 rounded-xl bg-cyan-500/90 text-[#07121f] text-xs font-black shadow-xl flex items-center gap-1.5"
          >
            <Camera className="w-3.5 h-3.5" />
            {lang === 'ar' ? 'استوديو 3D' : '3D Studio'}
          </button>
        </div>
      )}
      <div className="pointer-events-auto w-full max-w-2xl ms-auto rounded-2xl yos-panel-strong flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-purple-300/20">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-yellow-300" />
            <h2 className="font-extrabold text-xl text-white">{t(lang, 'navShop')}</h2>
          </div>
          <div className="flex items-center gap-1.5 text-sm font-num font-bold text-yellow-300">
            <Coins className="w-4 h-4" />
            {save.yosCoins.toLocaleString()}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 px-5 py-2.5 border-b border-white/10">
          {(
            [
              ['all', lang === 'ar' ? 'الكل' : 'All'],
              ['pants', lang === 'ar' ? 'السراويل' : 'Pants'],
              ['mythic', lang === 'ar' ? 'المجموعة الأسطورية' : 'Mythic Collection'],
              ['featured', lang === 'ar' ? 'مميز' : 'Featured'],
              ['exclusive', lang === 'ar' ? 'حصري / خرافي' : 'Exclusive'],
              ['daily', lang === 'ar' ? 'يومي' : 'Daily'],
              ['limited', lang === 'ar' ? 'محدود' : 'Limited'],
              ['history', lang === 'ar' ? 'سجل المشتريات' : 'History'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setFilter(id)}
              className={`px-3 py-1 rounded-lg text-xs font-bold ${
                filter === id ? 'bg-yellow-400 text-[#16072b]' : 'bg-white/10 text-purple-100 hover:bg-white/20'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {filter === 'history' ? (
          <div className="flex-1 overflow-y-auto yos-scroll p-2.5 sm:p-5 space-y-2.5">
            {save.rewardLog.length === 0 ? (
              <div className="text-center text-sm text-purple-200/70 py-10">
                {lang === 'ar' ? 'لا توجد مشتريات أو مكافآت مسجلة بعد.' : 'No recorded purchases or rewards yet.'}
              </div>
            ) : (
              save.rewardLog.map((entry) => (
                <div
                  key={entry.id}
                  className="p-3 rounded-xl bg-[#200942] border border-purple-300/15 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-white">{entry.text[lang]}</div>
                    <div className="text-[10px] text-amber-300/90 font-num">
                      {entry.coins !== 0 ? `${entry.coins > 0 ? '+' : ''}${entry.coins} YOS` : ''}
                      {entry.coins !== 0 && entry.xp !== 0 ? ' · ' : ''}
                      {entry.xp !== 0 ? `${entry.xp > 0 ? '+' : ''}${entry.xp} XP` : ''}
                    </div>
                  </div>
                  <div className="text-[10px] font-num text-purple-200/60 shrink-0">
                    {new Date(entry.at).toLocaleDateString()}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
        <div className="flex-1 overflow-y-auto yos-scroll p-2.5 sm:p-5 grid grid-cols-2 sm:grid-cols-3 gap-3">
          {items.map((item) => {
            const rc = RARITY_COLORS[item.rarity];
            const isOwned = save.ownedCosmetics.includes(item.id);
            const active = selected?.id === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setSelectedId(item.id);
                  if (item.slot === 'skin') onPreviewSkin(item.id);
                }}
                className={`p-3 rounded-xl text-start border transition-all ${
                  active ? 'bg-[#3b1575] border-yellow-300' : 'bg-[#200942] border-white/10 hover:border-white/35'
                }`}
              >
                <div
                  className="h-20 rounded-lg mb-2 flex items-center justify-center border"
                  style={{
                    background:
                      item.slot === 'pants'
                        ? 'radial-gradient(circle at 50% 45%, #2a114d 0%, #10071f 75%)'
                        : `linear-gradient(135deg, ${item.primaryColor}, ${item.secondaryColor})`,
                    borderColor: rc.border,
                  }}
                >
                  {item.slot === 'pants' ? (
                    <PantsIcon pantsId={item.id} className="w-14 h-16 drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]" />
                  ) : (
                    <Sparkles className="w-7 h-7 text-white/90" />
                  )}
                </div>
                <div className="text-[10px] font-bold" style={{ color: rc.hex }}>
                  {lang === 'ar' ? rc.labelAr : rc.labelEn}
                </div>
                <div className="text-xs font-extrabold text-white truncate">{item.name[lang]}</div>
                <div className="text-xs font-num font-bold text-yellow-300 mt-1">
                  {isOwned ? t(lang, 'owned') : `${item.price} YOS`}
                </div>
              </button>
            );
          })}
        </div>
        )}

        {filter !== 'history' && selected && (
          <div className="p-4 border-t border-purple-300/20 bg-[#140529] space-y-2.5">
            {selected.id === 'skin_white444' && onUpdateCustom && (
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-red-400/25">
                <span className="text-[11px] font-black text-amber-200">
                  {lang === 'ar' ? 'ألوان وايت 444 الأربعة:' : 'WHITE444 — 4 Bunny Styles:'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'white444_crimson', ar: 'الأحمر الناري', en: 'Crimson', cls: 'from-red-600 to-orange-500 text-white border-orange-200' },
                      { id: 'white444_violet', ar: 'البنفسجي الرعدي', en: 'Violet', cls: 'from-purple-600 to-fuchsia-500 text-white border-purple-200' },
                      { id: 'white444_toxic', ar: 'الأصفر السام', en: 'Toxic', cls: 'from-lime-400 to-yellow-300 text-slate-950 border-lime-100' },
                      { id: 'white444_frost', ar: 'الأزرق الجليدي', en: 'Frost', cls: 'from-sky-400 to-cyan-300 text-slate-950 border-cyan-100' },
                    ] as const
                  ).map((st) => {
                    const variant = save.equipped.custom?.skinStyleVariant;
                    const activeStyle =
                      variant === st.id ||
                      (!String(variant ?? '').startsWith('white444_') && st.id === 'white444_crimson');
                    return (
                      <button
                        key={st.id}
                        onClick={() => onUpdateCustom({ skinStyleVariant: st.id })}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border transition-all ${
                          activeStyle
                            ? `bg-gradient-to-r ${st.cls} shadow`
                            : 'bg-white/10 text-slate-200 border-white/10 hover:bg-white/20'
                        }`}
                      >
                        {st[lang]}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {selected.id === 'skin_omega_void' && onUpdateCustom && (
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-cyan-400/15">
                <span className="text-[11px] font-black text-cyan-300">
                  {lang === 'ar' ? 'أنماط التطور الثلاثة:' : 'Evolution Styles:'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'void_emperor', ar: 'إمبراطور الفراغ', en: 'Void Emperor' },
                      { id: 'celestial_overlord', ar: 'السيد السماوي', en: 'Celestial Overlord' },
                      { id: 'chaos_destroyer', ar: 'مدمّر الفوضى', en: 'Chaos Destroyer' },
                    ] as const
                  ).map((st) => {
                    const variant = save.equipped.custom?.skinStyleVariant;
                    const activeStyle =
                      variant === st.id ||
                      (variant !== 'celestial_overlord' && variant !== 'chaos_destroyer' && st.id === 'void_emperor');
                    return (
                      <button
                        key={st.id}
                        onClick={() => onUpdateCustom({ skinStyleVariant: st.id })}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border transition-all ${
                          activeStyle
                            ? 'bg-cyan-400 text-[#07101f] border-cyan-200 shadow'
                            : 'bg-white/10 text-cyan-100 border-white/10 hover:bg-white/20'
                        }`}
                      >
                        {st[lang]}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {selected.id === 'skin_infernus_dragon' && onUpdateCustom && (
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-red-400/20">
                <span className="text-[11px] font-black text-amber-300">
                  {lang === 'ar' ? 'أنماط ملك التنانين الثلاثة:' : 'Dragon King Styles:'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'infernus_fire', ar: 'لهب إنفيرنوس', en: 'Infernus Fire' },
                      { id: 'frozen_dragon', ar: 'التنين المتجمد', en: 'Frozen Dragon' },
                      { id: 'golden_emperor', ar: 'الإمبراطور الذهبي', en: 'Golden Emperor' },
                    ] as const
                  ).map((st) => {
                    const variant = save.equipped.custom?.skinStyleVariant;
                    const activeStyle =
                      variant === st.id ||
                      (variant !== 'frozen_dragon' && variant !== 'golden_emperor' && st.id === 'infernus_fire');
                    return (
                      <button
                        key={st.id}
                        onClick={() => onUpdateCustom({ skinStyleVariant: st.id })}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border transition-all ${
                          activeStyle
                            ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white border-amber-300 shadow'
                            : 'bg-white/10 text-red-100 border-white/10 hover:bg-white/20'
                        }`}
                      >
                        {st[lang]}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {selected.id === 'skin_phantom_elite' && onUpdateCustom && (
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-purple-400/30">
                <span className="text-[11px] font-black text-slate-200">
                  {lang === 'ar' ? 'أنماط PHANTOM ELITE الحصرية الثلاثة:' : 'PHANTOM ELITE Exclusive Styles:'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'phantom_elite', ar: 'فانتوم إيليت', en: 'Phantom Elite' },
                      { id: 'phantom_shadow', ar: 'فانتوم الظل', en: 'Phantom Shadow' },
                      { id: 'phantom_royal', ar: 'فانتوم الملكي', en: 'Phantom Royal' },
                    ] as const
                  ).map((st) => {
                    const variant = save.equipped.custom?.skinStyleVariant;
                    const activeStyle =
                      variant === st.id ||
                      (variant !== 'phantom_shadow' && variant !== 'phantom_royal' && st.id === 'phantom_elite');
                    return (
                      <button
                        key={st.id}
                        onClick={() => onUpdateCustom({ skinStyleVariant: st.id })}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border transition-all ${
                          activeStyle
                            ? 'bg-gradient-to-r from-slate-200 via-purple-300 to-slate-100 text-slate-950 border-purple-300 shadow'
                            : 'bg-white/10 text-slate-200 border-white/15 hover:bg-white/20'
                        }`}
                      >
                        {st[lang]}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {selected.id === 'skin_bloodbyte_x' && onUpdateCustom && (
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-red-500/35">
                <span className="text-[11px] font-black text-red-200">
                  {lang === 'ar' ? 'أنماط BLOODBYTE X الأسطورية الثلاثة:' : 'BLOODBYTE X Legendary Styles:'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'bloodbyte_war', ar: 'وضع الحرب', en: 'War Mode' },
                      { id: 'bloodbyte_phantom', ar: 'وضع الظل', en: 'Shadow Mode' },
                      { id: 'bloodbyte_apocalypse', ar: 'وضع الإله', en: 'God Mode' },
                    ] as const
                  ).map((st) => {
                    const variant = save.equipped.custom?.skinStyleVariant;
                    const activeStyle =
                      variant === st.id ||
                      (variant !== 'bloodbyte_phantom' && variant !== 'bloodbyte_apocalypse' && st.id === 'bloodbyte_war');
                    return (
                      <button
                        key={st.id}
                        onClick={() => onUpdateCustom({ skinStyleVariant: st.id })}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border transition-all ${
                          activeStyle
                            ? 'bg-gradient-to-r from-red-600 via-orange-500 to-amber-400 text-slate-950 border-amber-200 shadow'
                            : 'bg-white/10 text-red-100 border-white/10 hover:bg-white/20'
                        }`}
                      >
                        {st[lang]}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {selected.id === 'skin_null_x' && onUpdateCustom && (
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-purple-500/30">
                <span className="text-[11px] font-black text-purple-200">
                  {lang === 'ar' ? 'أنماط NULL X الفائقة الثلاثة:' : 'NULL X Ultra Styles:'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'nullx_overlord', ar: 'سيد الظلام', en: 'Dark Overlord' },
                      { id: 'nullx_phantom', ar: 'شبح السايبر', en: 'Cyber Phantom' },
                      { id: 'nullx_godmode', ar: 'وضع الإله', en: 'God Mode' },
                    ] as const
                  ).map((st) => {
                    const variant = save.equipped.custom?.skinStyleVariant;
                    const activeStyle =
                      variant === st.id ||
                      (variant !== 'nullx_phantom' && variant !== 'nullx_godmode' && st.id === 'nullx_overlord');
                    return (
                      <button
                        key={st.id}
                        onClick={() => onUpdateCustom({ skinStyleVariant: st.id })}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border transition-all ${
                          activeStyle
                            ? 'bg-gradient-to-r from-purple-500 via-fuchsia-400 to-cyan-400 text-slate-950 border-cyan-100 shadow'
                            : 'bg-white/10 text-purple-100 border-white/10 hover:bg-white/20'
                        }`}
                      >
                        {st[lang]}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {selected.id === 'skin_ban_zero' && onUpdateCustom && (
              <div className="space-y-2 pb-2 border-b border-red-500/35">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-black text-red-300">
                    {lang === 'ar' ? 'أنماط BAN ZERO — الأسطورة غير المحظورة:' : 'BAN ZERO — Supreme Mythic Styles:'}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'banzero_original', ar: 'BAN ZERO — الأصلي', en: 'BAN ZERO — ORIGINAL' },
                        { id: 'banzero_godmode', ar: 'UNBANNED — وضع الإله', en: 'UNBANNED — GOD MODE' },
                        { id: 'banzero_shadow', ar: 'SHADOW APPEAL', en: 'SHADOW APPEAL' },
                      ] as const
                    ).map((st) => {
                      const variant = save.equipped.custom?.skinStyleVariant;
                      const activeStyle =
                        variant === st.id ||
                        (variant !== 'banzero_godmode' && variant !== 'banzero_shadow' && st.id === 'banzero_original');
                      return (
                        <button
                          key={st.id}
                          onClick={() => onUpdateCustom({ skinStyleVariant: st.id })}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border transition-all ${
                            activeStyle
                              ? 'bg-gradient-to-r from-red-600 via-purple-600 to-amber-400 text-white border-red-300 shadow'
                              : 'bg-white/10 text-red-100 border-white/10 hover:bg-white/20'
                          }`}
                        >
                          {st[lang]}
                        </button>
                      );
                    })}
                  </div>
                </div>
                {studio && (
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        ['ban_zero_idle', 'BAN ZERO IDLE'],
                        ['hacker_walk', 'HACKER WALK'],
                        ['glitch_run', 'GLITCH RUN'],
                        ['shadow_jump', 'SHADOW JUMP'],
                        ['system_error', 'SYSTEM ERROR'],
                        ['unbanned_victory', 'UNBANNED VICTORY'],
                        ['final_appeal', 'FINAL APPEAL'],
                      ] as Array<[StudioAnimMode, string]>
                    ).map(([animId, label]) => (
                      <button
                        key={animId}
                        onClick={() => studio.onStudioAnim(animId)}
                        className={`px-2 py-0.5 rounded text-[9.5px] font-bold border ${
                          studio.studioAnim === animId
                            ? 'bg-purple-500 text-white border-purple-200'
                            : 'bg-white/8 text-slate-200 border-white/10 hover:bg-white/20'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                    <button
                      onClick={() => studio.onCameraFocus('turntable')}
                      className="px-2 py-0.5 rounded text-[9.5px] font-bold bg-red-500/25 text-red-200 border border-red-400/35 hover:bg-red-500/40"
                    >
                      360°
                    </button>
                    <button
                      onClick={() => studio.onCameraFocus('face')}
                      className="px-2 py-0.5 rounded text-[9.5px] font-bold bg-red-500/25 text-red-200 border border-red-400/35 hover:bg-red-500/40"
                    >
                      {lang === 'ar' ? 'الخوذة' : 'Helmet'}
                    </button>
                    <button
                      onClick={() => studio.onCameraFocus('upper')}
                      className="px-2 py-0.5 rounded text-[9.5px] font-bold bg-red-500/25 text-red-200 border border-red-400/35 hover:bg-red-500/40"
                    >
                      {lang === 'ar' ? 'الدرع' : 'Armor'}
                    </button>
                  </div>
                )}
              </div>
            )}
            {selected.id === 'skin_chronovex' && onUpdateCustom && (
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-sky-400/20">
                <span className="text-[11px] font-black text-amber-200">
                  {lang === 'ar' ? 'أنماط إله الزمن الأبدي الثلاثة:' : 'Chronovex Eternal Time Styles:'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'time_emperor', ar: 'إمبراطور الزمن', en: 'Time Emperor' },
                      { id: 'frozen_time', ar: 'الزمن المتجمد', en: 'Frozen Time' },
                      { id: 'void_clock', ar: 'ساعة الفراغ', en: 'Void Clock' },
                    ] as const
                  ).map((st) => {
                    const variant = save.equipped.custom?.skinStyleVariant;
                    const activeStyle =
                      variant === st.id ||
                      (variant !== 'frozen_time' && variant !== 'void_clock' && st.id === 'time_emperor');
                    return (
                      <button
                        key={st.id}
                        onClick={() => onUpdateCustom({ skinStyleVariant: st.id })}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border transition-all ${
                          activeStyle
                            ? 'bg-gradient-to-r from-amber-300 via-sky-300 to-indigo-400 text-slate-950 border-amber-100 shadow'
                            : 'bg-white/10 text-sky-100 border-white/10 hover:bg-white/20'
                        }`}
                      >
                        {st[lang]}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {selected.id === 'skin_hiphop_legend' && onUpdateCustom && (
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-amber-400/25">
                <span className="text-[11px] font-black text-amber-300">
                  {lang === 'ar' ? 'الأشكال الأسطورية الخمسة (YOS HIP HOP LEGEND):' : '5 Legendary Hip Hop Styles:'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'hiphop_god', ar: 'GOD MODE', en: 'GOD MODE' },
                      { id: 'hiphop_ice', ar: 'ICE FLOW', en: 'ICE FLOW' },
                      { id: 'hiphop_fire', ar: 'FIRE BEAT', en: 'FIRE BEAT' },
                      { id: 'hiphop_toxic', ar: 'TOXIC VIBE', en: 'TOXIC VIBE' },
                      { id: 'hiphop_chrome', ar: 'CHROME SOUL', en: 'CHROME SOUL' },
                    ] as const
                  ).map((st) => {
                    const variant = save.equipped.custom?.skinStyleVariant;
                    const activeStyle =
                      variant === st.id ||
                      (!String(variant ?? '').startsWith('hiphop_') && st.id === 'hiphop_god');
                    return (
                      <button
                        key={st.id}
                        onClick={() => onUpdateCustom({ skinStyleVariant: st.id })}
                        className={`px-2 py-1 rounded-lg text-[10px] font-extrabold border transition-all ${
                          activeStyle
                            ? 'bg-gradient-to-r from-amber-400 to-purple-500 text-slate-950 border-amber-200 shadow'
                            : 'bg-white/10 text-amber-100 border-white/10 hover:bg-white/20'
                        }`}
                      >
                        {st[lang]}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="font-extrabold text-base text-white truncate">{selected.name[lang]}</div>
                <div className="text-xs text-purple-200/80 line-clamp-1">{selected.description[lang]}</div>
              </div>
              {owned ? (
                <button
                  onClick={() => onEquip(selected.id)}
                  className="px-5 py-2.5 rounded-xl bg-cyan-400 text-[#120426] text-xs font-black shrink-0"
                >
                  {t(lang, 'equip')}
                </button>
              ) : (
                <button
                  onClick={() => onBuy(selected.id)}
                  disabled={save.yosCoins < selected.price}
                  className={`px-5 py-2.5 rounded-xl text-xs font-black shrink-0 ${
                    save.yosCoins >= selected.price
                      ? 'yos-btn-play'
                      : 'bg-white/10 text-white/40 cursor-not-allowed'
                  }`}
                >
                  {t(lang, 'buy')} ({selected.price})
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

type VaultMainTab =
  | 'fashion'
  | 'pants'
  | 'emote'
  | 'pickaxe'
  | 'studio'
  | 'backbling'
  | 'glider'
  | 'wrap'
  | 'class'
  | 'presets';

type FashionSubTab = 'skins' | 'pants' | 'mix' | 'styles' | 'hair' | 'mask' | 'gloves' | 'boots' | 'colors';
type MixBodySlot = 'head' | 'top' | 'pants' | 'shoes';

export const LockerScreen: React.FC<{
  save: PlayerSave;
  onEquip: (itemId: string) => void;
  onSelectClass: (classId: PlayerClassId) => void;
  onUpdateCustom: (patch: Partial<CharacterCustomization>, reset?: boolean) => void;
  onSavePreset: (name: string) => void;
  onLoadPreset: (presetId: string) => void;
  onOpenHipHopCollection?: () => void;
  yosGems?: number;
  yosGemsInfinite?: boolean;
  onClose?: () => void;
  onTriggerEmote?: () => void;
  studio?: StudioControlsProps;
}> = ({
  save,
  onEquip,
  onSelectClass,
  onUpdateCustom,
  onSavePreset,
  onLoadPreset,
  onOpenHipHopCollection,
  yosGems = 0,
  yosGemsInfinite = false,
  onClose,
  onTriggerEmote,
  studio,
}) => {
  const lang = save.settings.language;
  const [mainTab, setMainTab] = useState<VaultMainTab>('fashion');
  const [fashionSub, setFashionSub] = useState<FashionSubTab>('skins');
  const [mixSlot, setMixSlot] = useState<MixBodySlot>('pants');
  const [presetName, setPresetName] = useState('');
  const [mobileShowStageControls, setMobileShowStageControls] = useState(false);
  const custom = save.equipped.custom ?? {};

  const ownedBySlot = {
    skin: COSMETICS.filter((c) => c.slot === 'skin' && save.ownedCosmetics.includes(c.id)),
    pants: COSMETICS.filter((c) => c.slot === 'pants' && save.ownedCosmetics.includes(c.id)),
    emote: COSMETICS.filter((c) => c.slot === 'emote' && save.ownedCosmetics.includes(c.id)),
    pickaxe: COSMETICS.filter((c) => c.slot === 'pickaxe' && save.ownedCosmetics.includes(c.id)),
    backbling: COSMETICS.filter((c) => c.slot === 'backbling' && save.ownedCosmetics.includes(c.id)),
    glider: COSMETICS.filter((c) => c.slot === 'glider' && save.ownedCosmetics.includes(c.id)),
    wrap: COSMETICS.filter((c) => c.slot === 'wrap' && save.ownedCosmetics.includes(c.id)),
  };

  const equippedMap: Record<CosmeticSlot, string> = {
    skin: save.equipped.skinId,
    pants: save.equipped.pantsId ?? 'pants_default',
    pickaxe: save.equipped.pickaxeId,
    glider: save.equipped.gliderId,
    backbling: save.equipped.backblingId,
    emote: save.equipped.emoteId,
    wrap: save.equipped.wrapId,
  };

  const mainCategories: Array<{ id: VaultMainTab; label: string }> = [
    { id: 'fashion', label: lang === 'ar' ? 'الموضة' : 'Fashion' },
    { id: 'pants', label: lang === 'ar' ? 'السراويل' : 'Pants' },
    { id: 'emote', label: lang === 'ar' ? 'رقصة' : 'Emotes' },
    { id: 'pickaxe', label: lang === 'ar' ? 'أداة التعدين' : 'Pickaxe' },
    { id: 'studio', label: lang === 'ar' ? 'الوضعية' : 'Pose & 3D' },
    { id: 'backbling', label: lang === 'ar' ? 'مجموعة' : 'Back Bling' },
    { id: 'glider', label: lang === 'ar' ? 'مظلة' : 'Glider' },
    { id: 'wrap', label: lang === 'ar' ? 'غلاف سلاح' : 'Wraps' },
    { id: 'class', label: lang === 'ar' ? 'المهارة' : 'Class' },
    { id: 'presets', label: lang === 'ar' ? 'التشكيلات' : 'Presets' },
  ];

  const hairOptions: Array<[HairStyleId, string, string]> = [
    ['default', lang === 'ar' ? 'الشعر الأصلي' : 'Default Hair', '#94a3b8'],
    ['short', lang === 'ar' ? 'شعر قصير' : 'Short Cut', '#38bdf8'],
    ['ponytail', lang === 'ar' ? 'ذيل حصان' : 'Ponytail', '#f472b6'],
    ['mohawk', lang === 'ar' ? 'موهوك قتالي' : 'Combat Mohawk', '#f59e0b'],
    ['long', lang === 'ar' ? 'شعر طويل' : 'Long Flow', '#a855f7'],
  ];
  const maskOptions: Array<[MaskStyleId, string, string]> = [
    ['default', lang === 'ar' ? 'القناع الأصلي' : 'Default Mask', '#94a3b8'],
    ['none', lang === 'ar' ? 'بدون قناع' : 'No Mask', '#64748b'],
    ['tactical', lang === 'ar' ? 'قناع تكتيكي' : 'Tactical Mask', '#f59e0b'],
    ['cyber', lang === 'ar' ? 'فيسور سايبر' : 'Cyber Visor', '#22d3ee'],
    ['ghost', lang === 'ar' ? 'قناع الشبح' : 'Ghost Skull', '#e2e8f0'],
  ];
  const gearOptions: Array<[GearStyleId, string, string]> = [
    ['default', lang === 'ar' ? 'النمط الأصلي' : 'Default', '#94a3b8'],
    ['armored', lang === 'ar' ? 'مدرّع ثقيل' : 'Armored', '#f59e0b'],
    ['stealth', lang === 'ar' ? 'خفي تكتيكي' : 'Stealth', '#22d3ee'],
  ];
  const colorSwatches = ['#18181b', '#e2e8f0', '#b45309', '#22d3ee', '#a855f7', '#f43f5e', '#facc15', '#4ade80'];

  const skinStyleCatalog: Record<
    string,
    { title: string; subtitle?: string; accent: string; styles: Array<{ id: string; ar: string; en: string }> }
  > = {
    skin_skeleton_god: {
      title: lang === 'ar' ? 'أنماط SKELETON GOD — الميثيكية' : 'SKELETON GOD — Mythic Styles',
      accent: '#a855f7',
      styles: [
        { id: 'dark_legend', ar: 'الأسطورة المظلمة', en: 'Dark Legend' },
        { id: 'purple_god', ar: 'إله البنفسج', en: 'Purple God' },
        { id: 'shadow_mythic', ar: 'ميثيك الظل', en: 'Shadow Mythic' },
      ],
    },
    skin_omega_void: {
      title: lang === 'ar' ? 'أنماط OMEGA VOID — البُعد الأخير' : 'OMEGA VOID — Evolution Styles',
      accent: '#22d3ee',
      styles: [
        { id: 'void_emperor', ar: 'إمبراطور الفراغ', en: 'Void Emperor' },
        { id: 'celestial_overlord', ar: 'السيد السماوي', en: 'Celestial Overlord' },
        { id: 'chaos_destroyer', ar: 'مدمّر الفوضى', en: 'Chaos Destroyer' },
      ],
    },
    skin_infernus_dragon: {
      title: lang === 'ar' ? 'أنماط INFERNUS — ملك التنانين الأبدي' : 'INFERNUS — Dragon King Styles',
      accent: '#f97316',
      styles: [
        { id: 'infernus_fire', ar: 'لهب إنفيرنوس', en: 'Infernus Fire' },
        { id: 'frozen_dragon', ar: 'التنين المتجمد', en: 'Frozen Dragon' },
        { id: 'golden_emperor', ar: 'الإمبراطور الذهبي', en: 'Golden Emperor' },
      ],
    },
    skin_phantom_elite: {
      title: lang === 'ar' ? 'أنماط PHANTOM ELITE — السيّد الصامت' : 'PHANTOM ELITE — Exclusive Styles',
      accent: '#c084fc',
      styles: [
        { id: 'phantom_elite', ar: 'فانتوم إيليت', en: 'Phantom Elite' },
        { id: 'phantom_shadow', ar: 'فانتوم الظل', en: 'Phantom Shadow' },
        { id: 'phantom_royal', ar: 'فانتوم الملكي', en: 'Phantom Royal' },
      ],
    },
    skin_bloodbyte_x: {
      title: lang === 'ar' ? 'أنماط BLOODBYTE X — ملك الحروب الرقمية' : 'BLOODBYTE X — Warlord Styles',
      accent: '#ef4444',
      styles: [
        { id: 'bloodbyte_war', ar: 'وضع الحرب', en: 'War Mode' },
        { id: 'bloodbyte_phantom', ar: 'وضع الظل', en: 'Shadow Mode' },
        { id: 'bloodbyte_apocalypse', ar: 'وضع الإله', en: 'God Mode' },
      ],
    },
    skin_null_x: {
      title: lang === 'ar' ? 'أنماط NULL X — الهكر الأعلى' : 'NULL X — Ultra Style Evolution',
      accent: '#d946ef',
      styles: [
        { id: 'nullx_overlord', ar: 'سيد الظلام', en: 'Dark Overlord' },
        { id: 'nullx_phantom', ar: 'شبح السايبر', en: 'Cyber Phantom' },
        { id: 'nullx_godmode', ar: 'وضع الإله', en: 'God Mode' },
      ],
    },
    skin_itachi: {
      title: lang === 'ar' ? 'إيتاتشي — تحوّل الأسود والأبيض' : 'ITACHI — BLACK & WHITE FORMS',
      accent: '#dc2626',
      styles: [
        { id: 'itachi_black', ar: 'إيتاتشي الأسود', en: 'BLACK ITACHI' },
        { id: 'itachi_white', ar: 'إيتاتشي الأبيض', en: 'WHITE ITACHI' },
      ],
    },
    skin_naruto: {
      title: lang === 'ar' ? 'ناروتو — التحولات الأربعة' : 'NARUTO — 4 TRANSFORMATIONS',
      accent: '#ef4444',
      styles: [
        { id: 'naruto_normal', ar: 'ناروتو العادي', en: 'NORMAL NARUTO' },
        { id: 'naruto_sage', ar: 'طور الناسك', en: 'SAGE MODE' },
        { id: 'naruto_kurama', ar: 'ارتباط مع كوراما', en: 'KURAMA LINK' },
        { id: 'naruto_baryon', ar: 'طور باريون', en: 'BARYON MODE' },
      ],
    },
    skin_white444: {
      title: lang === 'ar' ? 'وايت 444 — الأنماط الأربعة' : 'WHITE444 — 4 BUNNY STYLES',
      accent: '#ef4444',
      styles: [
        { id: 'white444_crimson', ar: 'الأحمر الناري', en: 'CRIMSON' },
        { id: 'white444_violet', ar: 'البنفسجي الرعدي', en: 'VIOLET' },
        { id: 'white444_toxic', ar: 'الأصفر السام', en: 'TOXIC VOLT' },
        { id: 'white444_frost', ar: 'الأزرق الجليدي', en: 'FROST BLUE' },
      ],
    },
    skin_motawwer_evo: {
      title: lang === 'ar' ? 'سكن مطور — الطوران (أزرق / قرمزي)' : 'Motawwer Evo — 2 Beast Forms',
      accent: '#38bdf8',
      styles: [
        { id: 'motawwer_blue', ar: 'الأزرق الكهربائي', en: 'CYBER BLUE' },
        { id: 'motawwer_crimson', ar: 'الأحمر القرمزي', en: 'CRIMSON DEMON' },
      ],
    },
    skin_ban_zero: {
      title: lang === 'ar' ? 'BAN ZERO — الأسطورة غير المحظورة' : 'BAN ZERO — THE UNBANNED LEGEND',
      accent: '#f43f5e',
      styles: [
        { id: 'banzero_original', ar: 'BAN ZERO — الأصلي', en: 'BAN ZERO — ORIGINAL' },
        { id: 'banzero_godmode', ar: 'UNBANNED — وضع الإله', en: 'UNBANNED — GOD MODE' },
        { id: 'banzero_shadow', ar: 'SHADOW APPEAL', en: 'SHADOW APPEAL' },
      ],
    },
    skin_chronovex: {
      title: lang === 'ar' ? 'أنماط CHRONOVEX — إله الزمن الأبدي' : 'CHRONOVEX — Eternal Time Styles',
      accent: '#38bdf8',
      styles: [
        { id: 'time_emperor', ar: 'إمبراطور الزمن', en: 'Time Emperor' },
        { id: 'frozen_time', ar: 'الزمن المتجمد', en: 'Frozen Time' },
        { id: 'void_clock', ar: 'ساعة الفراغ', en: 'Void Clock' },
      ],
    },
    skin_yoskiro: {
      title: lang === 'ar' ? 'YOSKIRO — الملك المحظور (4 أنماط)' : 'YOSKIRO — Forbidden King (4 Styles)',
      accent: '#fbbf24',
      styles: [
        { id: 'yoskiro_forbidden', ar: 'المحظور', en: 'Forbidden' },
        { id: 'yoskiro_zero', ar: 'الصفر المطلق', en: 'Absolute Zero' },
        { id: 'yoskiro_dark', ar: 'الصعود المظلم', en: 'Dark Ascension' },
        { id: 'yoskiro_emperor', ar: 'الإمبراطور الإلهي', en: 'God Emperor' },
      ],
    },
    skin_yoskiro_queen: {
      title: lang === 'ar' ? 'YOSKIRO — الملكة المحظورة (4 أنماط)' : 'YOSKIRO — Forbidden Queen (4 Styles)',
      accent: '#fbbf24',
      styles: [
        { id: 'yoskiro_forbidden', ar: 'المحظور', en: 'Forbidden' },
        { id: 'yoskiro_zero', ar: 'الصفر المطلق', en: 'Absolute Zero' },
        { id: 'yoskiro_dark', ar: 'الصعود المظلم', en: 'Dark Ascension' },
        { id: 'yoskiro_emperor', ar: 'الإمبراطور الإلهي', en: 'God Emperor' },
      ],
    },
    skin_hiphop_legend: {
      title: lang === 'ar' ? 'YOS HIP HOP LEGEND — الأشكال الخمسة' : 'YOS HIP HOP LEGEND — 5 Legendary Styles',
      accent: '#fbbf24',
      styles: [
        { id: 'hiphop_god', ar: 'GOD MODE', en: 'GOD MODE' },
        { id: 'hiphop_ice', ar: 'ICE FLOW', en: 'ICE FLOW' },
        { id: 'hiphop_fire', ar: 'FIRE BEAT', en: 'FIRE BEAT' },
        { id: 'hiphop_toxic', ar: 'TOXIC VIBE', en: 'TOXIC VIBE' },
        { id: 'hiphop_chrome', ar: 'CHROME SOUL', en: 'CHROME SOUL' },
      ],
    },
  };

  const activeSkinStyles = skinStyleCatalog[save.equipped.skinId] ?? null;

  const fashionSubRail: Array<{
    id: FashionSubTab;
    icon: React.FC<{ className?: string }>;
    count: number;
    label: string;
  }> = [
    { id: 'skins', icon: Shirt, count: ownedBySlot.skin.length, label: lang === 'ar' ? 'الأزياء' : 'Skins' },
    { id: 'pants', icon: Layers, count: ownedBySlot.pants.length, label: lang === 'ar' ? 'السراويل' : 'Pants' },
    { id: 'mix', icon: SlidersHorizontal, count: 4, label: lang === 'ar' ? 'خلط الملابس' : 'Mix Outfit' },
    { id: 'styles', icon: Crown, count: activeSkinStyles?.styles.length ?? 1, label: lang === 'ar' ? 'الأنماط' : 'Styles' },
    { id: 'hair', icon: User, count: hairOptions.length, label: lang === 'ar' ? 'الشعر' : 'Hair' },
    { id: 'mask', icon: Glasses, count: maskOptions.length, label: lang === 'ar' ? 'الأقنعة' : 'Mask' },
    { id: 'gloves', icon: Hand, count: gearOptions.length, label: lang === 'ar' ? 'القفازات' : 'Gloves' },
    { id: 'boots', icon: Footprints, count: gearOptions.length, label: lang === 'ar' ? 'الأحذية' : 'Boots' },
    { id: 'colors', icon: Palette, count: colorSwatches.length, label: lang === 'ar' ? 'الألوان' : 'Colors' },
  ];

  const activeSlotCosmeticId =
    mainTab === 'fashion'
      ? fashionSub === 'pants'
        ? save.equipped.pantsId ?? 'pants_default'
        : save.equipped.skinId
      : mainTab === 'pants'
        ? save.equipped.pantsId ?? 'pants_default'
        : mainTab === 'emote'
          ? save.equipped.emoteId
          : mainTab === 'pickaxe'
            ? save.equipped.pickaxeId
            : mainTab === 'backbling'
              ? save.equipped.backblingId
              : mainTab === 'glider'
                ? save.equipped.gliderId
                : mainTab === 'wrap'
                  ? save.equipped.wrapId
                  : save.equipped.skinId;
  const activePreviewItem = COSMETICS.find((c) => c.id === activeSlotCosmeticId) ?? COSMETICS[0];
  const activeClassObj = PLAYER_CLASSES.find((c) => c.id === save.equipped.classId) ?? PLAYER_CLASSES[0];
  const activeRarity = RARITY_COLORS[activePreviewItem.rarity];

  const slotIconFor = (slotId: CosmeticSlot) => {
    switch (slotId) {
      case 'skin':
        return Shirt;
      case 'pants':
        return Layers;
      case 'pickaxe':
        return Swords;
      case 'glider':
        return Wind;
      case 'backbling':
        return Backpack;
      case 'emote':
        return Sparkles;
      case 'wrap':
        return Shield;
    }
  };

  const renderSkinStyleEvolutionCard = () => {
    if (!activeSkinStyles) return null;
    const currentVar = custom.skinStyleVariant;
    const defaultId = activeSkinStyles.styles[0].id;
    const isDefaultImplicit = !activeSkinStyles.styles.some((s) => s.id === currentVar);

    return (
      <div
        className="mb-2.5 p-2.5 rounded-md border bg-[#0c111d]/95 space-y-2"
        style={{ borderColor: `${activeSkinStyles.accent}66` }}
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="text-[11px] font-extrabold text-amber-200 truncate">{activeSkinStyles.title}</div>
          {save.equipped.skinId === 'skin_ban_zero' && studio && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => studio.onCameraFocus('turntable')}
                className="px-1.5 py-0.5 rounded bg-rose-500/25 text-rose-200 border border-rose-400/40 text-[10px] font-bold"
              >
                360°
              </button>
              <button
                onClick={() => studio.onCameraFocus('face')}
                className="px-1.5 py-0.5 rounded bg-purple-500/25 text-purple-200 border border-purple-400/40 text-[10px] font-bold"
              >
                {lang === 'ar' ? 'الخوذة' : 'Helmet'}
              </button>
            </div>
          )}
        </div>
        <div
          className={`grid gap-1.5 ${
            activeSkinStyles.styles.length === 5
              ? 'grid-cols-2 sm:grid-cols-5'
              : activeSkinStyles.styles.length === 4
                ? 'grid-cols-2 sm:grid-cols-4'
                : 'grid-cols-3'
          }`}
        >
          {activeSkinStyles.styles.map((st) => {
            const activeStyle = currentVar === st.id || (isDefaultImplicit && st.id === defaultId);
            return (
              <button
                key={st.id}
                onClick={() => onUpdateCustom({ skinStyleVariant: st.id as CharacterCustomization['skinStyleVariant'] })}
                className={`py-1.5 px-2 rounded text-[10px] font-extrabold border text-center transition-colors ${
                  activeStyle
                    ? 'bg-gradient-to-r from-amber-400 to-amber-300 text-[#0b0e14] border-amber-100'
                    : 'bg-white/8 text-slate-200 border-white/12 hover:bg-white/15'
                }`}
              >
                {st[lang]}
              </button>
            );
          })}
        </div>
        {save.equipped.skinId === 'skin_hiphop_legend' && studio && (
          <div className="pt-1.5 border-t border-white/10 flex flex-wrap gap-1">
            {(
              [
                ['hiphop_idle', 'HIP HOP IDLE'],
                ['street_walk', 'STREET WALK'],
                ['legend_run', 'LEGEND RUN'],
                ['style_jump', 'STYLE JUMP'],
                ['clean_landing', 'CLEAN LANDING'],
                ['weapon_inspect', 'INSPECT'],
                ['yos_dance', 'YOS DANCE'],
                ['king_victory', 'KING VICTORY'],
                ['god_mode_transform', 'GOD MODE FX'],
                ['five_style_showcase', '5 STYLES'],
              ] as Array<[StudioAnimMode, string]>
            ).map(([animId, label]) => (
              <button
                key={animId}
                onClick={() => studio.onStudioAnim(animId)}
                className={`px-2 py-0.5 rounded text-[9.5px] font-bold border ${
                  studio.studioAnim === animId
                    ? 'bg-amber-400 text-[#090710] border-amber-200'
                    : 'bg-white/8 text-slate-200 border-white/10 hover:bg-white/15'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {save.equipped.skinId === 'skin_ban_zero' && studio && (
          <div className="pt-1.5 border-t border-white/10 flex flex-wrap gap-1">
            {(
              [
                ['ban_zero_idle', 'BAN ZERO IDLE'],
                ['hacker_walk', 'HACKER WALK'],
                ['glitch_run', 'GLITCH RUN'],
                ['shadow_jump', 'SHADOW JUMP'],
                ['system_error', 'SYSTEM ERROR'],
                ['unbanned_victory', 'UNBANNED VICTORY'],
                ['final_appeal', 'FINAL APPEAL'],
              ] as Array<[StudioAnimMode, string]>
            ).map(([animId, label]) => (
              <button
                key={animId}
                onClick={() => studio.onStudioAnim(animId)}
                className={`px-2 py-0.5 rounded text-[9.5px] font-bold border ${
                  studio.studioAnim === animId
                    ? 'bg-purple-500 text-white border-purple-200'
                    : 'bg-white/8 text-slate-200 border-white/10 hover:bg-white/15'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderCosmeticGrid = (slotId: CosmeticSlot) => {
    const items = ownedBySlot[slotId];
    const SlotIcon = slotIconFor(slotId);
    const hasCustomPants = slotId === 'pants' && equippedMap.pants !== 'pants_default';
    return (
      <div className="space-y-2">
        {hasCustomPants && (
          <button
            type="button"
            onClick={() => onEquip('pants_default')}
            className="w-full py-1.5 px-2.5 rounded-sm bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-[11px] font-extrabold text-rose-100 flex items-center justify-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {lang === 'ar' ? 'إزالة السروال المخصص (العودة للأصلي)' : 'Remove Custom Pants (Use Skin Default)'}
          </button>
        )}
        <div className="grid grid-cols-3 gap-2">
        {items.map((item) => {
          const eq = equippedMap[slotId] === item.id;
          const rc = RARITY_COLORS[item.rarity];
          return (
            <button
              key={item.id}
              onClick={() => {
                onEquip(item.id);
                if (slotId === 'emote') {
                  window.setTimeout(() => onTriggerEmote?.(), 40);
                }
              }}
              className={`group relative aspect-[1/1.08] rounded-sm bg-[#101521] border transition-all overflow-hidden flex flex-col justify-between p-1.5 text-start ${
                eq
                  ? 'border-amber-400 ring-1 ring-amber-300/80 bg-[#171d2c]'
                  : 'border-white/12 hover:border-white/35 hover:bg-[#141a28]'
              }`}
            >
              {/* Top row: Favorite/Equipped star & status */}
              <div className="relative z-10 flex items-center justify-between w-full">
                <Star
                  className={`w-3 h-3 ${eq ? 'text-amber-400 fill-amber-400' : 'text-slate-600 group-hover:text-slate-400'}`}
                />
                {eq && (
                  <span className="w-4 h-4 rounded-sm bg-amber-400 text-[#0b0e14] flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                )}
              </div>

              {/* Center stylized preview artwork */}
              <div className="relative flex-1 flex items-center justify-center my-0.5">
                {slotId === 'pants' ? (
                  <PantsIcon
                    pantsId={item.id}
                    className="w-14 h-16 sm:w-16 sm:h-[72px] drop-shadow-[0_4px_12px_rgba(0,0,0,0.85)]"
                  />
                ) : (
                  <div
                    className="w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center border border-white/15 shadow-inner"
                    style={{
                      background: `radial-gradient(circle at 32% 28%, ${item.primaryColor}, ${item.secondaryColor} 78%, #090d16)`,
                    }}
                  >
                    <SlotIcon className="w-6 h-6 sm:w-7 sm:h-7 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]" />
                  </div>
                )}
              </div>

              {/* Item Name */}
              <div
                className="relative z-10 text-[10px] sm:text-[11px] font-bold text-slate-100 truncate w-full text-center px-0.5 pb-1"
                dir={lang === 'ar' ? 'rtl' : 'ltr'}
              >
                {(item.id === 'skin_crimson_eclipse' || item.id === 'skin_cosmic_bunny_zero') && (
                  <span className="text-rose-300 font-num font-black me-1">NO.00001</span>
                )}
                {item.name[lang]}
              </div>

              {/* Bottom Signature Rarity Light Strip */}
              <div
                className="absolute inset-x-0 bottom-0 h-[3px]"
                style={{ backgroundColor: rc.hex, boxShadow: `0 -4px 14px ${rc.hex}99` }}
              />
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 h-8 opacity-20"
                style={{ background: `linear-gradient(to top, ${rc.hex}, transparent)` }}
              />
            </button>
          );
        })}
        </div>
      </div>
    );
  };

  const renderGridBody = () => {
    if (mainTab === 'fashion') {
      if (fashionSub === 'skins') {
        return (
          <>
            {onOpenHipHopCollection && (
              <button
                type="button"
                onClick={onOpenHipHopCollection}
                className="w-full mb-2.5 px-3 py-2 rounded-md bg-gradient-to-r from-[#1a102b] via-[#2b1445] to-[#1a102b] border border-amber-400/60 hover:border-amber-300 flex items-center justify-between gap-2 text-start shadow-md"
                dir={lang === 'ar' ? 'rtl' : 'ltr'}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Headphones className="w-4 h-4 text-amber-300 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-black text-amber-300 truncate">
                      THE YOS HIP HOP COLLECTION
                    </div>
                    <div className="text-[9.5px] text-purple-200 truncate">
                      {lang === 'ar'
                        ? 'معاينة 3D كاملة للـ 5 أنماط والحقيبة والميكروفون والمظلة والرقصات'
                        : 'Open 3D Vault Showcase · 5 Styles · Accessories · Redeem'}
                    </div>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-amber-400 text-[#090710] text-[9.5px] font-black shrink-0">
                  3D
                </span>
              </button>
            )}
            <button
              onClick={() => setFashionSub('mix')}
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
              className="w-full mb-2.5 px-3 py-2 rounded-lg bg-gradient-to-r from-cyan-950/90 via-slate-900 to-rose-950/85 border border-cyan-400/50 hover:border-cyan-300 flex items-center justify-between gap-2 transition-all shadow-md"
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-md bg-cyan-400/20 border border-cyan-400/40 flex items-center justify-center shrink-0">
                  <Layers className="w-4 h-4 text-cyan-300" />
                </div>
                <div className="min-w-0 text-start">
                  <div className="text-[11px] font-black text-cyan-200 truncate">
                    {lang === 'ar' ? 'خلط السكنات — سروال، تيشيرت، رأس، حذاء' : 'Mix & Match Outfit Parts'}
                  </div>
                  <div className="text-[9.5px] text-slate-300 truncate">
                    {lang === 'ar'
                      ? 'ادمج قطع أي سكن تملكه (مثلاً سروال هيب هوب مع تيشيرت الناب)'
                      : 'Combine head, top, pants & shoes from any skin you own'}
                  </div>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded bg-cyan-400 text-[#07131e] text-[9.5px] font-black shrink-0">
                {lang === 'ar' ? 'خلط' : 'MIX'}
              </span>
            </button>
            {renderSkinStyleEvolutionCard()}
            {renderCosmeticGrid('skin')}
          </>
        );
      }
      if (fashionSub === 'pants') {
        return renderCosmeticGrid('pants');
      }
      if (fashionSub === 'mix') {
        const slotMeta: Array<{
          id: MixBodySlot;
          labelAr: string;
          labelEn: string;
          field: keyof CharacterCustomization;
          current?: string;
        }> = [
          { id: 'head', labelAr: 'الرأس / القناع', labelEn: 'Head / Mask', field: 'mixHeadSkinId', current: custom.mixHeadSkinId },
          { id: 'top', labelAr: 'التيشيرت / السترة', labelEn: 'Top / Shirt', field: 'mixTopSkinId', current: custom.mixTopSkinId },
          { id: 'pants', labelAr: 'السروال', labelEn: 'Pants', field: 'mixPantsSkinId', current: custom.mixPantsSkinId },
          { id: 'shoes', labelAr: 'الحذاء', labelEn: 'Shoes', field: 'mixShoesSkinId', current: custom.mixShoesSkinId },
        ];
        const activeMeta = slotMeta.find((m) => m.id === mixSlot) ?? slotMeta[2];
        const hasCustomPantsEquipped = equippedMap.pants !== 'pants_default';
        const hasAnyMix = slotMeta.some((m) => Boolean(m.current)) || hasCustomPantsEquipped;
        const nameForSkin = (id?: string) => {
          const found = COSMETICS.find((c) => c.id === (id || save.equipped.skinId));
          return found ? found.name[lang] : id ?? save.equipped.skinId;
        };
        const labelForSlot = (slot: (typeof slotMeta)[number]) => {
          if (slot.id === 'pants' && hasCustomPantsEquipped) {
            return nameForSkin(equippedMap.pants);
          }
          return slot.current ? nameForSkin(slot.current) : lang === 'ar' ? 'الأساسي' : 'Base';
        };
        return (
          <div className="space-y-3" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
            <div className="p-2.5 rounded-md bg-[#0f1522] border border-cyan-400/30 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-cyan-300" />
                  <span className="text-xs font-black text-white">
                    {lang === 'ar' ? 'خلط الملابس 3D' : '3D Outfit Mixer'}
                  </span>
                </div>
                {hasAnyMix && (
                  <button
                    onClick={() => {
                      onUpdateCustom({
                        mixHeadSkinId: undefined,
                        mixTopSkinId: undefined,
                        mixPantsSkinId: undefined,
                        mixShoesSkinId: undefined,
                      });
                      if (hasCustomPantsEquipped) onEquip('pants_default');
                    }}
                    className="px-2 py-1 rounded bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-[10px] font-extrabold text-rose-200 flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    {lang === 'ar' ? 'إعادة للأساسي' : 'Reset Mix'}
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {slotMeta.map((slot) => {
                  const isActive = slot.id === mixSlot;
                  return (
                    <button
                      key={slot.id}
                      onClick={() => setMixSlot(slot.id)}
                      className={`p-1.5 rounded border text-start transition-colors ${
                        isActive
                          ? 'bg-cyan-500/25 border-cyan-300 text-white'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <div className="text-[10px] font-black">{lang === 'ar' ? slot.labelAr : slot.labelEn}</div>
                      <div className="text-[9px] text-amber-300/90 truncate mt-0.5">
                        {labelForSlot(slot)}
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="text-[10px] text-slate-300">
                {lang === 'ar'
                  ? `اختر سكن لتغيير (${activeMeta.labelAr}) فقط مع الحفاظ على باقي القطع:`
                  : `Pick a skin to apply only its (${activeMeta.labelEn}):`}
              </div>
            </div>

            {mixSlot === 'pants' && (
              <div className="space-y-1.5">
                <div className="text-[10.5px] font-extrabold text-amber-300">
                  {lang === 'ar' ? 'السراويل المضافة (أنجليك وكارجو)' : 'Custom Pants Collection'}
                </div>
                {renderCosmeticGrid('pants')}
                <div className="pt-1 text-[10px] text-slate-400">
                  {lang === 'ar' ? 'أو اختر سروالاً من سكناتك:' : 'Or borrow pants from your skins:'}
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => {
                  onUpdateCustom({ [activeMeta.field]: undefined });
                  if (mixSlot === 'pants' && hasCustomPantsEquipped) {
                    onEquip('pants_default');
                  }
                }}
                className={`relative aspect-[1/1.05] rounded-sm bg-[#101521] border overflow-hidden flex flex-col justify-between p-1.5 ${
                  !activeMeta.current && (mixSlot !== 'pants' || !hasCustomPantsEquipped)
                    ? 'border-cyan-400 ring-1 ring-cyan-300/80 bg-[#142033]'
                    : 'border-white/12 hover:border-white/35'
                }`}
              >
                <div className="flex items-center justify-end w-full">
                  {!activeMeta.current && (mixSlot !== 'pants' || !hasCustomPantsEquipped) && (
                    <span className="w-4 h-4 rounded-sm bg-cyan-400 text-[#07131e] flex items-center justify-center">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                  )}
                </div>
                <div className="flex-1 flex items-center justify-center">
                  <div className="w-11 h-11 rounded-full bg-white/10 border border-white/20 flex items-center justify-center">
                    <RotateCcw className="w-5 h-5 text-cyan-300" />
                  </div>
                </div>
                <div className="text-[10.5px] font-bold text-slate-100 truncate text-center pb-1">
                  {lang === 'ar' ? 'الأساسي' : 'Base Skin'}
                </div>
              </button>

              {ownedBySlot.skin.map((skinItem) => {
                const selected =
                  activeMeta.current === skinItem.id && (mixSlot !== 'pants' || !hasCustomPantsEquipped);
                const rar = RARITY_COLORS[skinItem.rarity];
                return (
                  <button
                    key={`mix_${mixSlot}_${skinItem.id}`}
                    onClick={() => {
                      onUpdateCustom({ [activeMeta.field]: skinItem.id });
                      if (mixSlot === 'pants' && hasCustomPantsEquipped) {
                        onEquip('pants_default');
                      }
                    }}
                    className={`relative aspect-[1/1.05] rounded-sm bg-[#101521] border overflow-hidden flex flex-col justify-between p-1.5 ${
                      selected ? 'border-amber-400 ring-1 ring-amber-300/80 bg-[#1b2235]' : 'border-white/12 hover:border-white/35'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: skinItem.primaryColor }}
                      />
                      {selected && (
                        <span className="w-4 h-4 rounded-sm bg-amber-400 text-[#0b0e14] flex items-center justify-center">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <div className="flex-1 flex items-center justify-center">
                      <div
                        className="w-12 h-12 rounded-full border border-white/20 shadow-inner"
                        style={{
                          background: `linear-gradient(135deg, ${skinItem.primaryColor} 35%, ${skinItem.secondaryColor} 70%, ${skinItem.accentColor} 100%)`,
                        }}
                      />
                    </div>
                    <div className="text-[10px] font-bold text-slate-100 truncate text-center pb-1">
                      {skinItem.name[lang]}
                    </div>
                    <div className="absolute inset-x-0 bottom-0 h-[3px]" style={{ backgroundColor: rar.hex }} />
                  </button>
                );
              })}
            </div>
          </div>
        );
      }
      if (fashionSub === 'styles') {
        return activeSkinStyles ? (
          renderSkinStyleEvolutionCard()
        ) : (
          <div
            className="p-4 rounded-md bg-[#101521] border border-white/10 text-center text-xs text-slate-300 space-y-2"
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
          >
            <Crown className="w-6 h-6 text-amber-400 mx-auto" />
            <div className="font-bold text-white">
              {lang === 'ar' ? 'هذا السكن يستخدم النمط الكلاسيكي الأصلي' : 'This skin uses its classic signature style'}
            </div>
            <div className="text-[11px] text-slate-400">
              {lang === 'ar'
                ? 'اختر سكنات ميثيك مثل YOSKIRO أو BAN ZERO أو CHRONOVEX أو OMEGA VOID لتبديل الأنماط الإلهية.'
                : 'Equip Mythic evolution skins like YOSKIRO, BAN ZERO, CHRONOVEX, or OMEGA VOID to swap styles.'}
            </div>
          </div>
        );
      }
      if (fashionSub === 'hair') {
        return (
          <div className="grid grid-cols-3 gap-2">
            {hairOptions.map(([id, label, accent]) => {
              const active = (custom.hairStyle ?? 'default') === id;
              return (
                <button
                  key={id}
                  onClick={() => onUpdateCustom({ hairStyle: id })}
                  className={`relative aspect-[1/1.08] rounded-sm bg-[#101521] border overflow-hidden flex flex-col justify-between p-1.5 ${
                    active ? 'border-amber-400 ring-1 ring-amber-300/80 bg-[#171d2c]' : 'border-white/12 hover:border-white/35'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <Star className={`w-3 h-3 ${active ? 'text-amber-400 fill-amber-400' : 'text-slate-600'}`} />
                    {active && (
                      <span className="w-4 h-4 rounded-sm bg-amber-400 text-[#0b0e14] flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                  </div>
                  <div className="flex-1 flex items-center justify-center">
                    <div
                      className="w-12 h-12 rounded-full flex items-center justify-center border border-white/15"
                      style={{ background: `radial-gradient(circle, ${accent}55, #090d16)` }}
                    >
                      <User className="w-6 h-6 text-white" />
                    </div>
                  </div>
                  <div className="text-[10.5px] font-bold text-slate-100 truncate text-center pb-1" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
                    {label}
                  </div>
                  <div className="absolute inset-x-0 bottom-0 h-[3px]" style={{ backgroundColor: accent }} />
                </button>
              );
            })}
          </div>
        );
      }
      if (fashionSub === 'mask') {
        return (
          <div className="grid grid-cols-3 gap-2">
            {maskOptions.map(([id, label, accent]) => {
              const active = (custom.maskStyle ?? 'default') === id;
              return (
                <button
                  key={id}
                  onClick={() => onUpdateCustom({ maskStyle: id })}
                  className={`relative aspect-[1/1.08] rounded-sm bg-[#101521] border overflow-hidden flex flex-col justify-between p-1.5 ${
                    active ? 'border-amber-400 ring-1 ring-amber-300/80 bg-[#171d2c]' : 'border-white/12 hover:border-white/35'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <Star className={`w-3 h-3 ${active ? 'text-amber-400 fill-amber-400' : 'text-slate-600'}`} />
                    {active && (
                      <span className="w-4 h-4 rounded-sm bg-amber-400 text-[#0b0e14] flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                  </div>
                  <div className="flex-1 flex items-center justify-center">
                    <div
                      className="w-12 h-12 rounded-full flex items-center justify-center border border-white/15"
                      style={{ background: `radial-gradient(circle, ${accent}55, #090d16)` }}
                    >
                      <Glasses className="w-6 h-6 text-white" />
                    </div>
                  </div>
                  <div className="text-[10.5px] font-bold text-slate-100 truncate text-center pb-1" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
                    {label}
                  </div>
                  <div className="absolute inset-x-0 bottom-0 h-[3px]" style={{ backgroundColor: accent }} />
                </button>
              );
            })}
          </div>
        );
      }
      if (fashionSub === 'gloves' || fashionSub === 'boots') {
        const isGloves = fashionSub === 'gloves';
        const Icon = isGloves ? Hand : Footprints;
        return (
          <div className="grid grid-cols-3 gap-2">
            {gearOptions.map(([id, label, accent]) => {
              const active = (isGloves ? custom.gloveStyle : custom.bootStyle ?? 'default') === id || ((isGloves ? custom.gloveStyle : custom.bootStyle) === undefined && id === 'default');
              return (
                <button
                  key={id}
                  onClick={() => onUpdateCustom(isGloves ? { gloveStyle: id } : { bootStyle: id })}
                  className={`relative aspect-[1/1.08] rounded-sm bg-[#101521] border overflow-hidden flex flex-col justify-between p-1.5 ${
                    active ? 'border-amber-400 ring-1 ring-amber-300/80 bg-[#171d2c]' : 'border-white/12 hover:border-white/35'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <Star className={`w-3 h-3 ${active ? 'text-amber-400 fill-amber-400' : 'text-slate-600'}`} />
                    {active && (
                      <span className="w-4 h-4 rounded-sm bg-amber-400 text-[#0b0e14] flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                  </div>
                  <div className="flex-1 flex items-center justify-center">
                    <div
                      className="w-12 h-12 rounded-full flex items-center justify-center border border-white/15"
                      style={{ background: `radial-gradient(circle, ${accent}55, #090d16)` }}
                    >
                      <Icon className="w-6 h-6 text-white" />
                    </div>
                  </div>
                  <div className="text-[10.5px] font-bold text-slate-100 truncate text-center pb-1" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
                    {label}
                  </div>
                  <div className="absolute inset-x-0 bottom-0 h-[3px]" style={{ backgroundColor: accent }} />
                </button>
              );
            })}
          </div>
        );
      }
      // colors
      return (
        <div className="space-y-4" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
          <div className="space-y-2">
            <div className="text-xs font-extrabold text-amber-300">{lang === 'ar' ? 'لون الشعر' : 'Hair Color'}</div>
            <div className="grid grid-cols-4 gap-2">
              {colorSwatches.map((hex) => {
                const active = custom.hairColor === hex;
                return (
                  <button
                    key={`hc_${hex}`}
                    onClick={() => onUpdateCustom({ hairColor: hex })}
                    className={`h-11 rounded-sm border flex items-center justify-center ${
                      active ? 'border-amber-300 ring-2 ring-amber-400' : 'border-white/20'
                    }`}
                    style={{ backgroundColor: hex }}
                  >
                    {active && <Check className="w-4 h-4 text-white drop-shadow" />}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="space-y-2">
            <div className="text-xs font-extrabold text-cyan-300">{lang === 'ar' ? 'لون الإضاءة والدرع' : 'Armor Accent Tint'}</div>
            <div className="grid grid-cols-4 gap-2">
              {colorSwatches.map((hex) => {
                const active = custom.accentOverride === hex;
                return (
                  <button
                    key={`ac_${hex}`}
                    onClick={() => onUpdateCustom({ accentOverride: hex })}
                    className={`h-11 rounded-sm border flex items-center justify-center ${
                      active ? 'border-amber-300 ring-2 ring-amber-400' : 'border-white/20'
                    }`}
                    style={{ backgroundColor: hex }}
                  >
                    {active && <Check className="w-4 h-4 text-white drop-shadow" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    if (
      mainTab === 'pants' ||
      mainTab === 'emote' ||
      mainTab === 'pickaxe' ||
      mainTab === 'backbling' ||
      mainTab === 'glider' ||
      mainTab === 'wrap'
    ) {
      return renderCosmeticGrid(mainTab);
    }

    if (mainTab === 'studio') {
      return (
        <div className="space-y-3" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
          {renderSkinStyleEvolutionCard()}
          {studio ? (
            <div className="flex justify-center">
              <CharacterStudioBar {...studio} />
            </div>
          ) : null}
        </div>
      );
    }

    if (mainTab === 'class') {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
          {PLAYER_CLASSES.map((c) => {
            const active = save.equipped.classId === c.id;
            const badgeText =
              c.gender === 'female'
                ? lang === 'ar'
                  ? 'بنت · نشيطة'
                  : 'Girl · Active'
                : c.gender === 'male'
                  ? lang === 'ar'
                    ? 'ولد · نشيط'
                    : 'Boy · Active'
                  : lang === 'ar'
                    ? 'كلاسيك'
                    : 'Classic';
            return (
              <button
                key={c.id}
                onClick={() => onSelectClass(c.id)}
                className={`relative p-3 rounded-sm border text-start transition-colors overflow-hidden ${
                  active ? 'bg-[#1a1f2e] border-amber-400 ring-1 ring-amber-300/70' : 'bg-[#101521] border-white/12 hover:border-white/30'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                    <span className="font-extrabold text-xs text-white truncate">{c.name[lang]}</span>
                    <span
                      className="text-[9px] font-black px-1.5 py-0.5 rounded shrink-0"
                      style={{ backgroundColor: `${c.color}28`, color: c.color }}
                    >
                      {badgeText}
                    </span>
                  </div>
                  {active && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
                </div>
                {c.activeSkillName && (
                  <div className="text-[10px] font-black text-amber-300/95 mb-0.5">
                    {c.activeSkillName[lang]} {c.cooldownSec ? `· ${c.cooldownSec}s` : ''}
                  </div>
                )}
                <div className="text-[10px] font-bold text-slate-300/90 mb-0.5">{c.role[lang]}</div>
                <p className="text-[11px] text-slate-300 leading-snug">{c.passive[lang]}</p>
                <div className="absolute inset-x-0 bottom-0 h-[3px]" style={{ backgroundColor: active ? c.color : '#334155' }} />
              </button>
            );
          })}
        </div>
      );
    }

    // presets
    return (
      <div className="space-y-3" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <div className="p-3 rounded-sm bg-[#101521] border border-white/12 space-y-2.5">
          <div className="text-xs font-extrabold text-amber-300">
            {lang === 'ar' ? 'حفظ تشكيلة التجهيز الحالية' : 'Save Current Loadout Preset'}
          </div>
          <div className="flex gap-2">
            <input
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder={lang === 'ar' ? 'اسم التشكيلة...' : 'Preset name...'}
              className="flex-1 px-3 py-1.5 rounded-sm bg-[#090d16] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
            />
            <button
              onClick={() => {
                onSavePreset(presetName.trim() || `Preset ${save.presets.length + 1}`);
                setPresetName('');
              }}
              className="flex items-center gap-1 px-3 py-1.5 rounded-sm bg-amber-400 text-[#0b0e14] text-xs font-extrabold shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              {lang === 'ar' ? 'حفظ' : 'Save'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {save.presets.map((p) => (
            <button
              key={p.id}
              onClick={() => onLoadPreset(p.id)}
              className="relative p-3 rounded-sm bg-[#101521] hover:bg-[#171d2c] border border-white/12 hover:border-amber-400/60 text-start overflow-hidden"
            >
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="font-bold text-xs text-white truncate">{p.name}</span>
              </div>
              <div className="absolute inset-x-0 bottom-0 h-[2px] bg-amber-400/70" />
            </button>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-x-0 top-10 sm:top-12 bottom-0 z-20 flex flex-col pointer-events-none select-none overflow-hidden"
      dir="ltr"
    >
      {/* Left atmospheric scrim keeping right-side 3D Hero completely clear */}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-full sm:w-[70%] bg-gradient-to-r from-[#060911]/94 via-[#090e18]/78 to-transparent" />

      {/* Vault Header Strip matching screenshot */}
      <div className="relative z-10 h-11 sm:h-12 px-3 sm:px-5 flex items-center justify-between bg-[#090d16]/82 border-b border-white/10 pointer-events-auto">
        {/* Left: Player Summary & Currency */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="flex items-center gap-2 px-2 py-1 rounded-sm bg-[#111726] border border-white/15">
            <div className="w-6 h-6 rounded-sm bg-gradient-to-br from-amber-400 to-rose-500 flex items-center justify-center text-[11px] font-black text-[#0b0e14]">
              {save.level}
            </div>
            <span className="text-xs font-extrabold text-white truncate max-w-[110px] sm:max-w-[160px]">
              {save.displayName}
            </span>
          </div>
          <div className="hidden xs:flex items-center gap-1 px-2 py-1 rounded-sm bg-[#111726] border border-amber-400/30 text-xs font-num font-bold text-amber-300">
            <Coins className="w-3.5 h-3.5 text-amber-400" />
            <span>{save.yosCoins.toLocaleString()}</span>
          </div>
          <div className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-sm bg-[#111726] border border-cyan-400/30 text-xs font-num font-bold text-cyan-300">
            <Gem className="w-3.5 h-3.5 text-cyan-300" />
            <span>{formatYosGems(yosGems, yosGemsInfinite)}</span>
          </div>
        </div>

        {/* Right: Vault Title & Close X */}
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="font-extrabold text-sm sm:text-base text-white tracking-wide">
            {lang === 'ar' ? 'الخزنة' : 'VAULT'}
          </span>
          {onClose && (
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-sm bg-white/8 hover:bg-rose-500/80 border border-white/15 text-white flex items-center justify-center transition-colors"
              aria-label={lang === 'ar' ? 'إغلاق الخزنة' : 'Close Vault'}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Split Body: Left 3-Zone Vault Panel | Right 3D Character Stage */}
      <div className="relative z-10 flex-1 flex items-stretch justify-between min-h-0">
        {/* LEFT VAULT WORKSPACE */}
        <div className="pointer-events-auto flex items-stretch w-full sm:w-[530px] md:w-[590px] lg:w-[630px] max-w-full h-full bg-[#080c15]/86 border-r border-white/12">
          {/* Column 1: Main Vertical Category Menu (Amber highlight for active tab) */}
          <nav
            className="w-[82px] sm:w-[122px] shrink-0 bg-[#0b0f1b]/95 border-r border-white/10 flex flex-col overflow-y-auto yos-scroll py-1.5 px-1 gap-1"
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
          >
            {mainCategories.map((cat) => {
              const active = mainTab === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setMainTab(cat.id)}
                  className={`w-full px-2 sm:px-3 py-2.5 sm:py-3 rounded-sm text-[11px] sm:text-xs font-extrabold transition-colors text-center whitespace-nowrap truncate ${
                    active
                      ? 'bg-gradient-to-r from-amber-500 to-amber-400 text-[#0b0e14] shadow-md'
                      : 'text-slate-300/90 hover:text-white hover:bg-white/8 border-b border-white/5'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </nav>

          {/* Column 2: Sub-Slot Vertical Icon Strip (shown in Fashion tab matching reference image) */}
          {mainTab === 'fashion' && (
            <div className="w-[50px] sm:w-[60px] shrink-0 bg-[#070a12]/90 border-r border-white/10 flex flex-col items-center gap-1.5 py-2 overflow-y-auto yos-scroll">
              {fashionSubRail.map((sub) => {
                const SubIcon = sub.icon;
                const active = fashionSub === sub.id;
                return (
                  <button
                    key={sub.id}
                    onClick={() => setFashionSub(sub.id)}
                    title={sub.label}
                    className={`relative w-10 h-10 sm:w-12 sm:h-12 rounded-sm border flex items-center justify-center transition-all shrink-0 ${
                      active
                        ? 'bg-amber-400/18 border-amber-400 text-amber-300 ring-1 ring-amber-300/60'
                        : 'bg-[#101624] border-white/15 text-white/85 hover:border-white/40'
                    }`}
                  >
                    <SubIcon className="w-5 h-5" />
                    <span className="absolute bottom-0.5 right-1 text-[9.5px] font-num font-extrabold text-slate-100 leading-none">
                      {sub.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Column 3: 3-Column Item Grid + Top Quick Strip */}
          <div className="flex-1 flex flex-col min-w-0 min-h-0 p-2 sm:p-3">
            {/* Compact Grid Top Action Strip */}
            <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-white/10" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-extrabold text-white truncate">
                  {mainTab === 'fashion'
                    ? fashionSubRail.find((s) => s.id === fashionSub)?.label
                    : mainCategories.find((c) => c.id === mainTab)?.label}
                </span>
                <span className="text-[11px] font-num text-amber-300">
                  {save.ownedCosmetics.length}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {mainTab === 'fashion' && (
                  <button
                    onClick={() => onUpdateCustom({}, true)}
                    className="px-2 py-1 rounded-sm bg-white/8 hover:bg-white/16 border border-white/15 text-[10px] font-bold text-slate-200 flex items-center gap-1"
                    title={lang === 'ar' ? 'إعادة التخصيص' : 'Reset'}
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span className="hidden sm:inline">{lang === 'ar' ? 'إعادة' : 'Reset'}</span>
                  </button>
                )}
                <button
                  onClick={() => setMainTab('presets')}
                  className="w-7 h-7 rounded-sm bg-[#121826] hover:bg-amber-400/20 border border-white/15 text-amber-300 flex items-center justify-center"
                  title={lang === 'ar' ? 'التشكيلات المحفوظة' : 'Presets'}
                >
                  <Layers className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Scrollable 3-column item grid */}
            <div className="flex-1 overflow-y-auto yos-scroll pr-1">{renderGridBody()}</div>
          </div>
        </div>

        {/* RIGHT STAGE: Unobstructed 3D Hero, Floating Action Circles, and Bottom-Left Golden Nameplate */}
        <div className="hidden sm:flex flex-1 relative flex-col justify-between p-4 lg:p-6 pointer-events-none">
          {/* Top-right subtle studio toggle */}
          <div className="flex justify-end pointer-events-auto">
            <button
              onClick={() => setMainTab(mainTab === 'studio' ? 'fashion' : 'studio')}
              className="px-3 py-1.5 rounded-sm bg-[#090d16]/78 hover:bg-[#121826] border border-white/15 text-[11px] font-bold text-slate-200 flex items-center gap-1.5"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-amber-300" />
              <span>{lang === 'ar' ? 'إعدادات الاستوديو' : '3D Studio'}</span>
            </button>
          </div>

          {/* Right-edge floating action circle buttons (Rotate / Camera / Play Emote) */}
          {studio && (
            <div className="self-end my-auto flex flex-col gap-2.5 pointer-events-auto">
              <button
                onClick={() => studio.onCameraFocus(studio.cameraFocus === 'turntable' ? 'full' : 'turntable')}
                className={`w-10 h-10 rounded-full border flex items-center justify-center transition-colors ${
                  studio.cameraFocus === 'turntable'
                    ? 'bg-amber-400 text-[#0b0e14] border-amber-200'
                    : 'bg-[#090d16]/78 text-white border-white/25 hover:border-amber-300'
                }`}
                title={lang === 'ar' ? 'تدوير تلقائي 360°' : 'Auto Rotate 360°'}
              >
                <RotateCw className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  const order: StudioCameraFocus[] = ['full', 'upper', 'face', 'boots'];
                  const next = order[(order.indexOf(studio.cameraFocus) + 1) % order.length];
                  studio.onCameraFocus(next);
                }}
                className="w-10 h-10 rounded-full bg-[#090d16]/78 border border-white/25 hover:border-amber-300 text-white flex items-center justify-center transition-colors"
                title={lang === 'ar' ? 'تغيير زاوية الكاميرا' : 'Cycle Camera Angle'}
              >
                <Camera className="w-4 h-4" />
              </button>
              {onTriggerEmote && (
                <button
                  onClick={onTriggerEmote}
                  className="w-10 h-10 rounded-full bg-[#090d16]/78 border border-white/25 hover:border-amber-300 text-amber-300 flex items-center justify-center transition-colors"
                  title={lang === 'ar' ? 'تشغيل الرقصة' : 'Play Emote'}
                >
                  <Play className="w-4 h-4 fill-current" />
                </button>
              )}
            </div>
          )}

          {/* Bottom-left of stage: Golden Nameplate Banner matching screenshot */}
          <div className="flex items-end justify-between gap-4">
            <div
              className="pointer-events-auto min-w-[230px] max-w-sm px-4 py-2 rounded-sm border border-amber-400/65 bg-gradient-to-r from-[#2c2008]/94 via-[#432f0b]/88 to-[#111520]/85 shadow-xl"
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-extrabold text-sm text-amber-200 truncate">{activePreviewItem.name[lang]}</span>
                <span className="text-[10px] font-bold shrink-0" style={{ color: activeRarity.hex }}>
                  {lang === 'ar' ? activeRarity.labelAr : activeRarity.labelEn}
                </span>
              </div>
              <div className="text-[10.5px] text-amber-100/80 flex items-center gap-2 mt-0.5">
                <span>{activeClassObj.name[lang]}</span>
                <span aria-hidden="true">·</span>
                <span className="font-num">{lang === 'ar' ? `المستوى ${save.level}` : `LV ${save.level}`}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Mobile Floating Studio Button (< sm) */}
        {studio && (
          <div className="sm:hidden fixed bottom-3 right-3 z-30 flex flex-col items-end gap-2 pointer-events-auto">
            {mobileShowStageControls && <CharacterStudioBar {...studio} />}
            <button
              onClick={() => setMobileShowStageControls((v) => !v)}
              className="w-10 h-10 rounded-full bg-amber-400 text-[#0b0e14] shadow-xl flex items-center justify-center border border-amber-200"
              aria-label="3D Studio"
            >
              <Camera className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export const QuestsScreen: React.FC<{
  save: PlayerSave;
  onClaimQuest: (questId: string) => void;
}> = ({ save, onClaimQuest }) => {
  const lang = save.settings.language;
  const [cat, setCat] = useState<'all' | QuestCategory>('all');
  const list = save.quests.filter((q) => cat === 'all' || q.category === cat);

  return (
    <div className="fixed inset-0 z-20 pt-12 sm:pt-16 pb-2 sm:pb-6 px-2 sm:px-4 md:px-8 flex flex-col pointer-events-none">
      <div className="pointer-events-auto flex-1 max-w-5xl w-full mx-auto rounded-2xl yos-panel-strong flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-purple-300/20 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-yellow-300" />
            <h2 className="font-extrabold text-xl text-white">{t(lang, 'navQuests')}</h2>
          </div>
          <span className="text-xs text-purple-200/80">
            {save.quests.filter((q) => q.claimed).length} / {save.quests.length}
          </span>
        </div>

        <div className="flex gap-1.5 px-6 py-2.5 border-b border-white/10 overflow-x-auto yos-scroll">
          {(
            [
              ['all', lang === 'ar' ? 'الكل' : 'All'],
              ['daily', lang === 'ar' ? 'يومية' : 'Daily'],
              ['weekly', lang === 'ar' ? 'أسبوعية' : 'Weekly'],
              ['seasonal', lang === 'ar' ? 'موسمية' : 'Seasonal'],
              ['event', lang === 'ar' ? 'أحداث' : 'Events'],
              ['training', lang === 'ar' ? 'التدريب' : 'Training'],
              ['squad', lang === 'ar' ? 'الفرق' : 'Squad'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setCat(id)}
              className={`px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap ${
                cat === id ? 'bg-yellow-400 text-[#16072b]' : 'bg-white/10 text-purple-100 hover:bg-white/20'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto yos-scroll p-6 grid grid-cols-1 md:grid-cols-2 gap-3">
          {list.map((q) => {
            const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
            const done = q.progress >= q.target;
            return (
              <div key={q.id} className="p-4 rounded-xl bg-[#220b45] border border-white/10 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-extrabold text-sm text-white">{q.title[lang]}</span>
                    <span className="text-[11px] font-num font-bold text-yellow-300">
                      +{q.xpReward} XP · +{q.coinReward} YOS
                    </span>
                  </div>
                  <p className="text-xs text-purple-200/80">{q.description[lang]}</p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex-1">
                    <div className="h-2 rounded-full bg-black/40 overflow-hidden">
                      <div
                        className={`h-full transition-all ${done ? 'bg-emerald-400' : 'bg-cyan-400'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="text-[10px] font-num text-purple-200 mt-1">
                      {q.progress} / {q.target}
                    </div>
                  </div>
                  <button
                    disabled={!done || q.claimed}
                    onClick={() => onClaimQuest(q.id)}
                    className={`px-4 py-1.5 rounded-lg text-xs font-bold shrink-0 ${
                      q.claimed
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : done
                          ? 'yos-btn-play'
                          : 'bg-white/10 text-white/40 cursor-not-allowed'
                    }`}
                  >
                    {q.claimed ? t(lang, 'claimed') : done ? t(lang, 'claim') : `${pct}%`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const EmptyIconFallback = Trophy;
