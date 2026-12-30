import { COSMETICS } from './data';

export type AccountTierId = 'poor' | 'medium' | 'super' | 'legendary' | 'og';

export interface AccountShopTierDef {
  id: AccountTierId;
  nameAr: string;
  nameEn: string;
  badgeAr: string;
  badgeEn: string;
  taglineAr: string;
  taglineEn: string;
  priceGems: number;
  trialGems: number;
  level: number;
  rankPoints: number;
  bonusCoins: number;
  primarySkinId: string;
  skinIds: string[];
  includeAllCosmetics?: boolean;
  hasPremiumPass: boolean;
  hasSeason3PremiumPass: boolean;
  displayNameTagAr: string;
  displayNameTagEn: string;
  accentHex: string;
  cardBg: string;
  borderCls: string;
  btnCls: string;
  badgeCls: string;
}

// Keep a tiny handful of secret/owner-only items out so OG genuinely holds "almost all" skins.
export const OG_EXCLUDED_COSMETIC_IDS = new Set<string>([
  'skin_ban_zero',
  'skin_yoskiro_queen',
  'skin_prime_god',
  'skin_cosmic_bunny_zero',
  'skin_crimson_eclipse',
]);

export const OG_TRIAL_SKIN_IDS: string[] = COSMETICS.filter(
  (c) => c.slot === 'skin' && !OG_EXCLUDED_COSMETIC_IDS.has(c.id),
).map((c) => c.id);

export const OG_TRIAL_ALL_COSMETIC_IDS: string[] = COSMETICS.filter(
  (c) => !OG_EXCLUDED_COSMETIC_IDS.has(c.id),
).map((c) => c.id);

export const ACCOUNT_SHOP_TIERS: AccountShopTierDef[] = [
  {
    id: 'poor',
    nameAr: 'حساب فقير',
    nameEn: 'Poor Account',
    badgeAr: 'مبتدئ',
    badgeEn: 'STARTER',
    taglineAr: 'حساب بسيط بسكنات بداية — ممتاز للتحديات أو اللعب كـ نوب مع السكوادات!',
    taglineEn: 'Simple starter account — great for noob challenges with squads!',
    priceGems: 150,
    trialGems: 20,
    level: 8,
    rankPoints: 250,
    bonusCoins: 500,
    primarySkinId: 'skin_aqua_drift',
    skinIds: ['skin_aqua_drift', 'skin_storm_explorer'],
    hasPremiumPass: false,
    hasSeason3PremiumPass: false,
    displayNameTagAr: 'نوب_بسيط',
    displayNameTagEn: 'Rookie_Kid',
    accentHex: '#94a3b8',
    cardBg: 'bg-[#121923]',
    borderCls: 'border-slate-500/45',
    btnCls: 'bg-slate-200 hover:bg-white text-[#0b0e14]',
    badgeCls: 'bg-slate-500/25 text-slate-200 border-slate-400/40',
  },
  {
    id: 'medium',
    nameAr: 'حساب متوسط',
    nameEn: 'Medium Account',
    badgeAr: 'جيد',
    badgeEn: 'PRO',
    taglineAr: 'حساب متوازن بمستوى 35 وسكنات نادرة حلوة وعملات إضافية.',
    taglineEn: 'Balanced Level 35 account with rare skins and bonus coins.',
    priceGems: 750,
    trialGems: 1200,
    level: 35,
    rankPoints: 1600,
    bonusCoins: 3500,
    primarySkinId: 'skin_solar_valkyrie',
    skinIds: ['skin_phantom_echo', 'skin_solar_valkyrie', 'skin_frost_guardian'],
    hasPremiumPass: false,
    hasSeason3PremiumPass: false,
    displayNameTagAr: 'لاعب_متوسط',
    displayNameTagEn: 'Mid_Striker',
    accentHex: '#38bdf8',
    cardBg: 'bg-[#0e1b2d]',
    borderCls: 'border-sky-400/50',
    btnCls: 'bg-sky-400 hover:bg-sky-300 text-[#041422]',
    badgeCls: 'bg-sky-500/20 text-sky-200 border-sky-400/45',
  },
  {
    id: 'super',
    nameAr: 'حساب خارق',
    nameEn: 'Super Account',
    badgeAr: 'خارق',
    badgeEn: 'ELITE',
    taglineAr: 'مستوى 65، تذكرة موسم مفعّلة، و4 سكنات خارقة مع 12,000 عملة!',
    taglineEn: 'Level 65, Premium Battle Pass, 4 elite skins & 12,000 coins!',
    priceGems: 2500,
    trialGems: 15000,
    level: 65,
    rankPoints: 3200,
    bonusCoins: 12000,
    primarySkinId: 'skin_criminal_red',
    skinIds: ['skin_nox_core', 'skin_titan_forge', 'skin_nova_commander', 'skin_criminal_red'],
    hasPremiumPass: true,
    hasSeason3PremiumPass: false,
    displayNameTagAr: 'خارق_الرانكد',
    displayNameTagEn: 'Elite_Beast',
    accentHex: '#a855f7',
    cardBg: 'bg-[#1a122e]',
    borderCls: 'border-purple-400/55',
    btnCls: 'bg-purple-400 hover:bg-purple-300 text-[#12061f]',
    badgeCls: 'bg-purple-500/25 text-purple-200 border-purple-400/50',
  },
  {
    id: 'legendary',
    nameAr: 'حساب أسطوري',
    nameEn: 'Legendary Account',
    badgeAr: 'أسطوري VIP',
    badgeEn: 'MYTHIC',
    taglineAr: 'مستوى 99 غراند ماستر، جميع التذاكر المميزة، وأندر 5 سكنات أسطورية مع 50,000 عملة!',
    taglineEn: 'Level 99 Grandmaster, all Premium Passes, 5 mythic skins & 50,000 coins!',
    priceGems: 8000,
    trialGems: 250000,
    level: 99,
    rankPoints: 5500,
    bonusCoins: 50000,
    primarySkinId: 'skin_white444',
    skinIds: [
      'skin_white444',
      'skin_m10_imperial',
      'skin_chronovex',
      'skin_sahrawi_legend',
      'skin_crimson_fang',
    ],
    hasPremiumPass: true,
    hasSeason3PremiumPass: true,
    displayNameTagAr: 'أسطورة_VIP',
    displayNameTagEn: 'Mythic_Legend',
    accentHex: '#fbbf24',
    cardBg: 'bg-[#21190c]',
    borderCls: 'border-amber-400/70',
    btnCls: 'bg-amber-400 hover:bg-amber-300 text-[#171103]',
    badgeCls: 'bg-amber-500/25 text-amber-200 border-amber-400/55',
  },
  {
    id: 'og',
    nameAr: 'حساب أوجي',
    nameEn: 'OG Account',
    badgeAr: 'أوجي نادر',
    badgeEn: 'OG ULTRA',
    taglineAr: 'أندر حساب في اللعبة! 5 ملايين جوهرة وتقريباً جميع السكنات والعناصر — بسعر خيالي للنخبة فقط!',
    taglineEn: 'Rarest account ever! 5M gems & almost every skin and cosmetic — extreme elite price!',
    priceGems: 150000,
    trialGems: 5000000,
    level: 100,
    rankPoints: 9999,
    bonusCoins: 500000,
    primarySkinId: 'skin_hiphop_legend',
    skinIds: OG_TRIAL_SKIN_IDS,
    includeAllCosmetics: true,
    hasPremiumPass: true,
    hasSeason3PremiumPass: true,
    displayNameTagAr: 'أوجي_الأسطورة',
    displayNameTagEn: 'OG_Immortal',
    accentHex: '#f43f5e',
    cardBg: 'bg-gradient-to-b from-[#2b0b18] via-[#1b0a14] to-[#1d1406]',
    borderCls: 'border-rose-400/80',
    btnCls: 'bg-gradient-to-r from-rose-500 via-amber-400 to-rose-500 hover:brightness-110 text-[#1a050d]',
    badgeCls: 'bg-rose-500/25 text-rose-200 border-rose-400/60',
  },
];

export const ACCOUNT_SHOP_MAP: Record<AccountTierId, AccountShopTierDef> = {
  poor: ACCOUNT_SHOP_TIERS[0],
  medium: ACCOUNT_SHOP_TIERS[1],
  super: ACCOUNT_SHOP_TIERS[2],
  legendary: ACCOUNT_SHOP_TIERS[3],
  og: ACCOUNT_SHOP_TIERS[4],
};
