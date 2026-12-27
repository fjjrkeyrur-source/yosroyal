import React, { useCallback, useEffect, useState } from 'react';
import { Camera, Check, RefreshCw, Sparkles } from 'lucide-react';
import { COSMETIC_MAP } from '../game/data';
import { yosAudio } from '../game/audio';
import {
  luckyRoyaleApi,
  RARITY_META,
  type LuckPlayerProfile,
  type MagicCubeCatalogItem,
} from '../game/luckyRoyaleApi';
import type { PlayerEconomySnapshot } from '../game/primeApi';
import type { PlayerSave } from '../game/types';
import { CubeFragmentIcon, MagicCubeIcon } from './LuckRoyaleSubViews';
import { CharacterStudioBar, type StudioControlsProps } from './ProgressionScreens';

function getSlotSymbol(slot: MagicCubeCatalogItem['slot']): string {
  switch (slot) {
    case 'skin':
      return '♛';
    case 'emote':
      return '✦';
    case 'glider':
      return '◈';
    case 'pickaxe':
      return '⚔';
    case 'backbling':
      return '❖';
    case 'wrap':
      return '◆';
    default:
      return '⬢';
  }
}

export const MagicCubeMainScreen: React.FC<{
  save: PlayerSave;
  cloudEmail?: string | null;
  onEconomyUpdate: (snap: PlayerEconomySnapshot, unlockedCosmetics?: string[]) => void;
  onCosmeticsUnlocked: (cosmeticIds: string[]) => void;
  onEquip: (cosmeticId: string) => void;
  onPreviewSkin: (skinId: string | null) => void;
  onOpenLuckRoyale: () => void;
  onToast: (msg: string) => void;
  studio?: StudioControlsProps;
}> = ({
  save,
  cloudEmail,
  onEconomyUpdate,
  onCosmeticsUnlocked,
  onEquip,
  onPreviewSkin,
  onOpenLuckRoyale,
  onToast,
  studio,
}) => {
  const lang = save.settings.language;
  const isAr = lang === 'ar';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<MagicCubeCatalogItem[]>([]);
  const [profile, setProfile] = useState<LuckPlayerProfile | null>(null);
  const [filter, setFilter] = useState<'all' | 'available' | 'owned'>('all');
  const [selectedId, setSelectedId] = useState<string>('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [mobileStudioOpen, setMobileStudioOpen] = useState(false);
  const [activeMainTab, setActiveMainTab] = useState<'store' | 'formations'>('store');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [catRes, meRes] = await Promise.all([
        luckyRoyaleApi.getCatalog(),
        luckyRoyaleApi.getMe(save.id, save.displayName, cloudEmail ?? save.cloudLinkedEmail),
      ]);
      const items = catRes.magicCubeCatalog ?? [];
      setCatalog(items);
      setProfile(meRes.profile);
      if (meRes.profile.inventory.cosmeticIds.length > 0) {
        onCosmeticsUnlocked(meRes.profile.inventory.cosmeticIds);
      }
      if (items.length > 0) {
        setSelectedId((prev) => (prev && items.some((x) => x.id === prev) ? prev : items[0].id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'FAILED_TO_LOAD');
    } finally {
      setLoading(false);
    }
  }, [save.id, save.displayName, save.cloudLinkedEmail, cloudEmail, onCosmeticsUnlocked]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const ownedSet = new Set([
    ...save.ownedCosmetics,
    ...(profile?.inventory.cosmeticIds ?? []),
  ]);

  const filtered = catalog.filter((item) => {
    const owned = ownedSet.has(item.cosmeticId);
    if (filter === 'available') return !owned;
    if (filter === 'owned') return owned;
    return true;
  });

  const selected =
    filtered.find((x) => x.id === selectedId) ??
    catalog.find((x) => x.id === selectedId) ??
    filtered[0] ??
    catalog[0] ??
    null;

  useEffect(() => {
    if (!selected) return;
    const c = COSMETIC_MAP[selected.cosmeticId];
    if (c?.slot === 'skin' || selected.slot === 'skin') {
      onPreviewSkin(selected.cosmeticId);
    }
  }, [selected?.id, selected?.cosmeticId, selected?.slot, onPreviewSkin]);

  const magicCubes = profile?.magicCubes ?? 0;
  const cubeFragments = profile?.cubeFragments ?? 0;
  const craftableCount = Math.floor(cubeFragments / 100);
  const progressIntoCurrent = Math.min(100, cubeFragments >= 100 ? 100 : cubeFragments);
  const neededToNext = Math.max(
    0,
    100 - (cubeFragments % 100 === 0 && cubeFragments > 0 ? 100 : cubeFragments % 100),
  );

  const handleCraftCube = async (count: number) => {
    if (busyId || craftableCount < 1) return;
    setBusyId('mc_craft');
    try {
      const res = await luckyRoyaleApi.craftMagicCube({
        playerId: save.id,
        count,
        idempotencyKey: `mc_main_craft_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      });
      setProfile(res.profile);
      yosAudio.playLevelUp();
      onToast(
        isAr
          ? `تم دمج ${res.craftedCount * 100} جزء بنجاح وحصلت على +${res.craftedCount} ماجيك كيوب!`
          : `Crafted +${res.craftedCount} Magic Cube(s)!`,
      );
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      onToast(
        code === 'NOT_ENOUGH_CUBE_FRAGMENTS'
          ? isAr
            ? 'تحتاج إلى 100 جزء مكعب لدمج ماجيك كيوب واحد'
            : 'Need 100 Cube Fragments to craft 1 Magic Cube'
          : isAr
            ? 'تعذّر دمج الأجزاء حالياً'
            : 'Failed to craft Magic Cube',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleRedeem = async (item: MagicCubeCatalogItem) => {
    if (busyId) return;
    if (ownedSet.has(item.cosmeticId)) {
      onEquip(item.cosmeticId);
      return;
    }
    if (magicCubes < Math.max(1, item.cubeCost)) {
      onToast(
        isAr
          ? `تحتاج إلى ${Math.max(1, item.cubeCost)} ماجيك كيوب للاستبدال`
          : `Need ${Math.max(1, item.cubeCost)} Magic Cube(s) to redeem`,
      );
      return;
    }
    setBusyId(item.id);
    try {
      const res = await luckyRoyaleApi.exchangeMagicCube({
        playerId: save.id,
        displayName: save.displayName,
        email: cloudEmail ?? save.cloudLinkedEmail,
        itemId: item.id,
        ownedCosmetics: Array.from(ownedSet),
        idempotencyKey: `mc_main_ex_${item.id}_${Date.now()}`,
      });
      setProfile(res.profile);
      if (res.unlockedCosmeticIds?.length) {
        onCosmeticsUnlocked(res.unlockedCosmeticIds);
      }
      if (res.economySnapshot) {
        onEconomyUpdate(res.economySnapshot, res.unlockedCosmeticIds);
      }
      yosAudio.playChest();
      onToast(
        isAr
          ? `تم استبدال ${res.item.name.ar} بنجاح بالماجيك كيوب!`
          : `Redeemed ${res.item.name.en} with Magic Cube!`,
      );
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      onToast(
        code === 'INSUFFICIENT_MAGIC_CUBES'
          ? isAr
            ? 'لا تملك ماجيك كيوب كافٍ — اجمع 100 جزء أو اسحب من دايموند رويال'
            : 'Not enough Magic Cubes'
          : isAr
            ? 'تعذّر إتمام الاستبدال'
            : 'Redemption failed',
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-20 pt-12 sm:pt-16 pb-2 sm:pb-6 px-2 sm:px-4 md:px-6 flex justify-between items-stretch gap-4 pointer-events-none">
      {/* Left 3D Character Studio Bar */}
      <div className="hidden lg:flex items-end">{studio && <CharacterStudioBar {...studio} />}</div>
      {studio && (
        <div className="lg:hidden fixed bottom-6 start-4 z-30 flex flex-col items-start gap-2 pointer-events-auto">
          {mobileStudioOpen && <CharacterStudioBar {...studio} />}
          <button
            onClick={() => setMobileStudioOpen((o) => !o)}
            className="px-3 py-2 rounded-xl bg-sky-500/90 text-[#07121f] text-xs font-black shadow-xl flex items-center gap-1.5 whitespace-nowrap"
          >
            <Camera className="w-3.5 h-3.5" />
            {isAr ? 'استوديو 3D' : '3D Studio'}
          </button>
        </div>
      )}

      {/* Right Magic Cube Store Panel */}
      <div className="pointer-events-auto w-full max-w-2xl ms-auto rounded-2xl border border-sky-400/35 bg-[#07111e]/94 backdrop-blur-md shadow-[0_0_60px_rgba(14,165,233,0.18)] flex flex-col overflow-hidden">
        {/* Top Store Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-sky-400/25 bg-gradient-to-r from-[#0b1c30] to-[#07111e]">
          <div className="flex items-center gap-2.5">
            <MagicCubeIcon className="w-7 h-7" />
            <div>
              <h2 className="font-extrabold text-lg sm:text-xl text-white leading-tight">
                {isAr ? 'متجر ماجيك كيوب' : 'Magic Cube Store'}
              </h2>
              <div className="text-[11px] text-sky-300/90">
                {isAr ? 'استبدل المكعب السحري بحزم حصرية فوراً' : 'Exchange Magic Cubes for exclusive bundles'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-sm font-num font-black text-white tabular-nums">
              <MagicCubeIcon className="w-5 h-5" />
              <span>{magicCubes}</span>
            </div>
            <span className="text-slate-600" aria-hidden="true">|</span>
            <div className="flex items-center gap-1.5 text-xs font-num font-bold text-sky-200 tabular-nums">
              <CubeFragmentIcon className="w-4 h-4" />
              <span>{cubeFragments}</span>
            </div>
            <button
              onClick={onOpenLuckRoyale}
              className="px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/45 text-sky-200 text-xs font-bold whitespace-nowrap transition-colors"
            >
              {isAr ? 'دايموند رويال' : 'Diamond Royale'}
            </button>
          </div>
        </div>

        {/* Main Tab Switcher */}
        <div className="flex items-center border-b border-sky-400/25 bg-[#050d17] px-5 py-2 gap-2">
          <button
            onClick={() => setActiveMainTab('store')}
            className={`px-4 py-1.5 rounded-lg text-xs font-black transition-colors flex items-center gap-1.5 ${
              activeMainTab === 'store'
                ? 'bg-sky-500 text-slate-950 shadow-lg'
                : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <MagicCubeIcon className="w-4 h-4" />
            <span>{isAr ? 'متجر الحزم والكيوب' : 'Cube & Bundle Store'}</span>
          </button>
          <button
            onClick={() => setActiveMainTab('formations')}
            className={`px-4 py-1.5 rounded-lg text-xs font-black transition-colors flex items-center gap-1.5 ${
              activeMainTab === 'formations'
                ? 'bg-sky-500 text-slate-950 shadow-lg'
                : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <span>⚡</span>
            <span>{isAr ? 'التشكيلات النشطة (Formations & Skills)' : 'Active Formations'}</span>
          </button>
        </div>

        {activeMainTab === 'formations' ? (
          <div className="flex-1 overflow-y-auto yos-scroll p-4 sm:p-5 space-y-3">
            <div className="text-xs text-sky-300 font-bold mb-2">
              {isAr ? 'اختر تشكيلتك النشطة ومهارات الشخصيات الأسطورية (ميشا، مكسيم، كرمنال، إيتاتشي)' : 'Select your active character formation and Free Fire skills'}
            </div>
            {[
              {
                id: 'form_misha',
                name: { ar: 'تشكيل 1: ميشا (ملكة السباق والهروب)', en: 'Formation 1: Misha Racer' },
                skinId: 'skin_misha_ff',
                skill: { ar: '+35% سرعة السيارات وتخفيف الضرر عند القيادة', en: '+35% Vehicle Speed & Driving Damage Reduction' },
                perk: { ar: 'دعم القيادة الفائق', en: 'Supercharged Driving' },
                color: '#f97316',
              },
              {
                id: 'form_maxim',
                name: { ar: 'تشكيل 2: مكسيم (الشره العلاجي وإنعاش الرفقاء)', en: 'Formation 2: Maxim Glutton' },
                skinId: 'skin_maxim_ff',
                skill: { ar: 'سرعة علاج 50% وإنعاش فوري للرفقاء +40%', en: '50% Faster Medkits & +40% Rapid Teammate Revive' },
                perk: { ar: 'إنعاش فوري وعلاج سريع', en: 'Rapid Revive & Heal' },
                color: '#22c55e',
              },
              {
                id: 'form_criminal',
                name: { ar: 'تشكيل 3: كرمنال الأحمر (الهجوم الأسطوري)', en: 'Formation 3: Red Criminal' },
                skinId: 'skin_criminal_red',
                skill: { ar: 'قوة هجومية قصوى ودروع طاقة أسطورية', en: 'Ultimate Assault Power & Energy Shields' },
                perk: { ar: 'هجوم خاطف ومدمّر', en: 'Heist Assault' },
                color: '#dc2626',
              },
              {
                id: 'form_itachi',
                name: { ar: 'تشكيل 4: إيتاتشي (إله الشارينغان والسوسانو)', en: 'Formation 4: Itachi Sharingan' },
                skinId: 'skin_itachi',
                skill: { ar: 'استدعاء السوسانو وعيون الشارينغان المراوغة', en: 'Susanoo Awakening & Mangekyo Evasion' },
                perk: { ar: 'شارينغان وسوسانو', en: 'Sharingan & Susanoo' },
                color: '#a855f7',
              },
            ].map((form) => {
              const isEquipped = save.equipped.skinId === form.skinId;
              return (
                <div
                  key={form.id}
                  className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
                    isEquipped
                      ? 'bg-[#0f283d] border-sky-400 shadow-[0_0_25px_rgba(56,189,248,0.25)]'
                      : 'bg-[#081322] border-white/10 hover:border-sky-400/40'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: form.color }} />
                      <h3 className="font-extrabold text-sm sm:text-base text-white">{form.name[isAr ? 'ar' : 'en']}</h3>
                      {isEquipped && (
                        <span className="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/50 text-sky-300 text-[10px] font-black">
                          {isAr ? 'نشط حالياً' : 'ACTIVE'}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-300 font-medium">{form.skill[isAr ? 'ar' : 'en']}</div>
                    <div className="text-[11px] text-sky-400/90 font-bold">⭐ {form.perk[isAr ? 'ar' : 'en']}</div>
                  </div>

                  <button
                    disabled={isEquipped}
                    onClick={() => {
                      onEquip(form.skinId);
                      onPreviewSkin(form.skinId);
                      yosAudio.playClick();
                      onToast(isAr ? `تم تفعيل تشكيل ${form.name.ar} بنجاح!` : `Activated formation successfully!`);
                    }}
                    className={`px-4 py-2 rounded-xl text-xs font-black whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                      isEquipped
                        ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 cursor-default'
                        : 'bg-gradient-to-r from-sky-500 to-cyan-400 hover:brightness-110 text-slate-950 shadow-lg'
                    }`}
                  >
                    {isEquipped ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>{isAr ? 'التشكيل مفعل' : 'Equipped'}</span>
                      </>
                    ) : (
                      <span>{isAr ? 'تفعيل التشكيل' : 'Equip Formation'}</span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <>
            {/* 100-Fragment -> 1 Magic Cube Crafter Bar */}
            <div className="px-5 py-3 border-b border-white/10 bg-[#050d17] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <CubeFragmentIcon className="w-5 h-5" />
                  <span className="font-bold text-sky-100">
                    {isAr ? 'أجزاء المكعب' : 'Cube Fragments'}
                  </span>
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span className="text-slate-300">
                    {craftableCount > 0
                      ? isAr
                        ? `جاهز لدمج ${craftableCount} مكعب`
                        : `Ready to craft ${craftableCount} Cube(s)`
                      : isAr
                        ? `متبقي ${neededToNext} جزء لصنع مكعب`
                        : `${neededToNext} left for next Cube`}
                  </span>
                </div>
                <div className="font-num font-black text-sky-300 tabular-nums">
                  {cubeFragments} / 100
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="flex-1 h-2 rounded-full bg-slate-900 border border-sky-400/20 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-sky-500 via-cyan-300 to-blue-400 transition-all duration-300"
                    style={{ width: `${progressIntoCurrent}%` }}
                  />
                </div>
                <button
                  disabled={craftableCount < 1 || busyId === 'mc_craft'}
                  onClick={() => handleCraftCube(1)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-black whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors ${
                    craftableCount >= 1
                      ? 'bg-gradient-to-r from-sky-400 to-cyan-300 hover:brightness-110 text-slate-950'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <MagicCubeIcon className="w-3.5 h-3.5" />
                  <span>
                    {busyId === 'mc_craft'
                      ? '...'
                      : isAr
                        ? 'دمج 100 ← 1 كيوب'
                        : 'Craft 1 (100)'}
                  </span>
                </button>
                {craftableCount >= 2 && (
                  <button
                    disabled={busyId === 'mc_craft'}
                    onClick={() => handleCraftCube(craftableCount)}
                    className="px-2.5 py-1.5 rounded-lg bg-sky-500/25 border border-sky-400/50 hover:bg-sky-500/35 text-sky-200 text-[11px] font-black whitespace-nowrap shrink-0"
                  >
                    ×{craftableCount}
                  </button>
                )}
              </div>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 border-b border-white/10">
              <div className="flex items-center gap-1.5">
                {(
                  [
                    ['all', isAr ? 'الكل' : 'All'],
                    ['available', isAr ? 'غير مملوك' : 'Unowned'],
                    ['owned', isAr ? 'المملوكة' : 'Owned'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setFilter(id)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                      filter === id
                        ? 'bg-sky-400 text-slate-950 font-black'
                        : 'bg-white/10 text-slate-200 hover:bg-white/15'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className="text-xs font-num text-slate-400 tabular-nums">
                {isAr ? `${filtered.length} حزمة` : `${filtered.length} bundles`}
              </span>
            </div>
          </>
        )}

        {/* Content Body */}
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 p-10 text-sky-200 text-sm">
            <Sparkles className="w-7 h-7 animate-spin text-sky-400" />
            <span>{isAr ? 'جاري تحميل متجر ماجيك كيوب...' : 'Loading Magic Cube Store...'}</span>
          </div>
        ) : error ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 p-10 text-center">
            <div className="text-sm font-bold text-rose-300">
              {isAr ? 'تعذّر تحميل بيانات متجر ماجيك كيوب' : 'Failed to load Magic Cube Store'}
            </div>
            <button
              onClick={() => void loadData()}
              className="px-4 py-2 rounded-xl bg-sky-500 text-slate-950 font-black text-xs flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{isAr ? 'إعادة المحاولة' : 'Retry'}</span>
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex-1 flex items-center justify-center p-10 text-sm text-slate-400">
            {isAr ? 'لا توجد حزم في هذا القسم حالياً.' : 'No bundles match this filter.'}
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto yos-scroll p-3 sm:p-5 grid grid-cols-2 sm:grid-cols-3 gap-3 content-start">
            {filtered.map((item) => {
              const rm = RARITY_META[item.rarity] || RARITY_META.mythic;
              const isOwned = ownedSet.has(item.cosmeticId);
              const isEquipped = save.equipped.skinId === item.cosmeticId;
              const active = selected?.id === item.id;
              const cosmetic = COSMETIC_MAP[item.cosmeticId];
              const primary = cosmetic?.primaryColor || item.accentColor || '#0ea5e9';
              const secondary = cosmetic?.secondaryColor || '#0b1628';

              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setSelectedId(item.id);
                    const c = COSMETIC_MAP[item.cosmeticId];
                    if (c?.slot === 'skin' || item.slot === 'skin') {
                      onPreviewSkin(item.cosmeticId);
                    }
                  }}
                  className={`p-3 rounded-xl text-start border transition-all flex flex-col justify-between ${
                    active
                      ? 'bg-[#0e223a] border-sky-300 shadow-[0_0_20px_rgba(56,189,248,0.28)]'
                      : 'bg-[#0a1524] border-white/10 hover:border-sky-400/45'
                  }`}
                >
                  <div>
                    <div
                      className="h-24 rounded-lg mb-2 flex flex-col items-center justify-center border relative overflow-hidden"
                      style={{
                        background: `radial-gradient(circle at 50% 35%, ${primary}55, ${secondary}dd 78%, #040912 100%)`,
                        borderColor: isOwned ? '#22c55e88' : `${item.accentColor || '#38bdf8'}55`,
                      }}
                    >
                      <span
                        className="text-4xl drop-shadow-[0_4px_12px_rgba(0,0,0,0.85)]"
                        style={{ color: rm.color }}
                      >
                        {getSlotSymbol(item.slot)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1 text-[10px] font-bold">
                      <span style={{ color: rm.color }}>{rm[lang]}</span>
                      {item.featuredTag && (
                        <span className="text-sky-300 truncate">{item.featuredTag[lang]}</span>
                      )}
                    </div>
                    <div className="text-xs font-extrabold text-white truncate mt-0.5">
                      {item.name[lang]}
                    </div>
                  </div>

                  <div className="mt-2 flex items-center gap-1.5 text-xs font-num font-black tabular-nums">
                    {isEquipped ? (
                      <span className="text-emerald-300">{isAr ? 'مُجهَّز' : 'Equipped'}</span>
                    ) : isOwned ? (
                      <span className="text-emerald-400">{isAr ? 'مملوك' : 'Owned'}</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-sky-200">
                        <MagicCubeIcon className="w-3.5 h-3.5" />
                        <span>{Math.max(1, item.cubeCost)}</span>
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Selected Bundle Action Footer */}
        {selected && !loading && !error && (
          <div className="p-4 border-t border-sky-400/25 bg-[#050d17] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-black text-white truncate">{selected.name[lang]}</div>
              <div className="text-xs text-slate-300 line-clamp-1">{selected.description[lang]}</div>
            </div>

            {ownedSet.has(selected.cosmeticId) ? (
              <button
                onClick={() => onEquip(selected.cosmeticId)}
                className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
              >
                <Check className="w-4 h-4" />
                <span>
                  {save.equipped.skinId === selected.cosmeticId
                    ? isAr
                      ? 'مُجهَّز حالياً'
                      : 'Currently Equipped'
                    : isAr
                      ? 'تجهيز الآن'
                      : 'Equip Now'}
                </span>
              </button>
            ) : (
              <button
                disabled={busyId === selected.id}
                onClick={() => void handleRedeem(selected)}
                className={`px-5 py-2.5 rounded-xl font-black text-xs flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-all ${
                  magicCubes >= Math.max(1, selected.cubeCost)
                    ? 'bg-gradient-to-r from-sky-400 via-cyan-300 to-blue-400 hover:brightness-110 text-slate-950 shadow-[0_6px_22px_rgba(56,189,248,0.35)]'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                <MagicCubeIcon className="w-4 h-4" />
                <span>
                  {busyId === selected.id
                    ? '...'
                    : magicCubes >= Math.max(1, selected.cubeCost)
                      ? isAr
                        ? `استبدال (${Math.max(1, selected.cubeCost)} ماجيك كيوب)`
                        : `Exchange (${Math.max(1, selected.cubeCost)} Cube)`
                      : isAr
                        ? `يتطلب ${Math.max(1, selected.cubeCost)} ماجيك كيوب`
                        : `Needs ${Math.max(1, selected.cubeCost)} Cube`}
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
