export type SocialSquadTier = 'poor' | 'rich';

export interface SocialSquadMemberDef {
  id: string;
  name: string;
  level: number;
  skinId: string;
  gemsDisplay: string;
  roleAr: string;
  roleEn: string;
  openingAr: string;
  openingEn: string;
  generosity?: 'high' | 'mid' | 'low';
}

export interface SocialSquadDef {
  id: string;
  tier: SocialSquadTier;
  nameAr: string;
  nameEn: string;
  tag: string;
  taglineAr: string;
  taglineEn: string;
  members: SocialSquadMemberDef[];
}

export const SOCIAL_SQUADS: SocialSquadDef[] = [
  // ================= POOR SQUADS =================
  {
    id: 'poor_darb',
    tier: 'poor',
    nameAr: 'سكواد أولاد الدرب',
    nameEn: 'Street Rookies',
    tag: 'NOOB',
    taglineAr: 'ما عندهم سكنات ولا جواهر — يفرحوا بأي هدية أو لو لبّستهم سكنك!',
    taglineEn: 'No skins or gems — they hype up over any gift or wearing your skin!',
    members: [
      {
        id: 'soc_poor_1',
        name: 'نوب_الدرب',
        level: 7,
        skinId: 'skin_aqua_drift',
        gemsDisplay: '0',
        roleAr: 'مبتدئ',
        roleEn: 'Rookie',
        openingAr: 'سلام خويا! والله ما عندي لا جواهر لا سكن… تقدر تشحنلي ولا تلبّسني سكنك الفخم؟',
        openingEn: 'Hey bro! I have 0 gems and no cool skin… could you gift me or lend me your skin?',
      },
      {
        id: 'soc_poor_2',
        name: 'ولد_الحي',
        level: 11,
        skinId: 'skin_storm_explorer',
        gemsDisplay: '5',
        roleAr: 'دعم',
        roleEn: 'Support',
        openingAr: 'والله سكنك خطير يا ملك! بليز هدية صغيرة أو 100 جوهرة نفرح بيها',
        openingEn: 'Your skin is insane bro! Please drop a small gift or 100 gems for me',
      },
      {
        id: 'soc_poor_3',
        name: 'سليم_فري',
        level: 9,
        skinId: 'skin_nova_vibe',
        gemsDisplay: '0',
        roleAr: 'مساعد',
        roleEn: 'Scout',
        openingAr: 'عندي حساب ضعيف بزاف خويا، إذا لبّستني سكنك والله أحميك طول القيم!',
        openingEn: 'My account is super basic bro, if you dress me in your skin I will guard you all match!',
      },
    ],
  },
  {
    id: 'poor_newbies',
    tier: 'poor',
    nameAr: 'سكواد بدون شحن',
    nameEn: 'Zero Top-Up Squad',
    tag: 'FREE',
    taglineAr: 'أصحاب بسطاء يلعبون بالمتاح ويبغون أحد يشحنلهم أو يعيرهم سكنه الأسطوري.',
    taglineEn: 'Friendly F2P friends hoping someone tops them up or shares a mythic skin.',
    members: [
      {
        id: 'soc_poor_4',
        name: 'بلال_الفقير',
        level: 6,
        skinId: 'skin_nova_vibe',
        gemsDisplay: '0',
        roleAr: 'قناص مبتدئ',
        roleEn: 'New Sniper',
        openingAr: 'أخوي الغالي، عمر ما شحنت فحسابي… تبعثلي هدية أو تشحنلي ولو شوية؟',
        openingEn: 'Bro I have never topped up before… could you send a gift or a few gems?',
      },
      {
        id: 'soc_poor_5',
        name: 'حمو_لايت',
        level: 14,
        skinId: 'skin_aqua_drift',
        gemsDisplay: '12',
        roleAr: 'هجوم',
        roleEn: 'Rusher',
        openingAr: 'أمانة يا كينج لبّسني سكنك خلّي الناس تخاف مني فاللوبي ههه!',
        openingEn: 'Please king dress me in your skin so players fear me in the lobby haha!',
      },
      {
        id: 'soc_poor_6',
        name: 'يونس_جديد',
        level: 5,
        skinId: 'skin_storm_explorer',
        gemsDisplay: '0',
        roleAr: 'لاعب جديد',
        roleEn: 'Newcomer',
        openingAr: 'السلام عليكم، عاد بديت اللعبة أمس، تقدر تعاوني بهدية؟',
        openingEn: 'Hi bro, I started playing yesterday, can you help me with a gift?',
      },
    ],
  },
  {
    id: 'poor_dreamers',
    tier: 'poor',
    nameAr: 'سكواد حلم الميثيك',
    nameEn: 'Mythic Dreamers',
    tag: 'HOPE',
    taglineAr: 'يحلمون يلبسوا سكن فخم مثل سكنك ويدخلوا الرانكد بحماس.',
    taglineEn: 'Dreaming of wearing a flashy skin like yours into ranked matches.',
    members: [
      {
        id: 'soc_poor_7',
        name: 'كريم_الصابر',
        level: 18,
        skinId: 'skin_aqua_drift',
        gemsDisplay: '3',
        roleAr: 'كابتن مبتدئ',
        roleEn: 'Rookie IGL',
        openingAr: 'خويا سكنك نااار! ممكن تلبّس السكواد كامل سكنك وندخل نجلد؟',
        openingEn: 'Bro your skin is fire! Can you dress the whole squad in your skin and rush?',
      },
      {
        id: 'soc_poor_8',
        name: 'مهدي_بسيط',
        level: 12,
        skinId: 'skin_nova_vibe',
        gemsDisplay: '0',
        roleAr: 'دفاع',
        roleEn: 'Anchor',
        openingAr: 'نفسي فهدية صغيرة يا بطل، حتى 100 جوهرة تفرحني اليوم!',
        openingEn: 'I would love even a tiny gift hero, even 100 gems would make my day!',
      },
      {
        id: 'soc_poor_9',
        name: 'طارق_الساحل',
        level: 10,
        skinId: 'skin_storm_explorer',
        gemsDisplay: '8',
        roleAr: 'مهاجم',
        roleEn: 'Flanker',
        openingAr: 'وعد عليك لو شحنتلي أكون أول واحد ينعشك في كل قيم!',
        openingEn: 'Promise if you top me up I will revive you first every single game!',
      },
    ],
  },

  // ================= RICH SQUADS =================
  {
    id: 'rich_royals',
    tier: 'rich',
    nameAr: 'سكواد ملوك الجواهر',
    nameEn: 'Gem Royals VIP',
    tag: 'VIP',
    taglineAr: 'حسابات مشحونة بالملايين — تكلّم معهم واطلب شحنة، حظك يحدد المبلغ!',
    taglineEn: 'Million-gem accounts — chat with them and roll your luck for a real top-up!',
    members: [
      {
        id: 'soc_rich_1',
        name: 'شيخ_الجواهر',
        level: 96,
        skinId: 'skin_chronovex',
        gemsDisplay: '950K',
        roleAr: 'ممول VIP',
        roleEn: 'VIP Sponsor',
        generosity: 'high',
        openingAr: 'أهلاً بك يا بطل! اليوم مزاجي رايق، سولف معنا ويمكن أشحنلك شحنة دسمة حسب حظك.',
        openingEn: 'Welcome champ! Feeling generous today — talk with us and you might score a big top-up.',
      },
      {
        id: 'soc_rich_2',
        name: 'سلطان_الميثيك',
        level: 91,
        skinId: 'skin_m10_imperial',
        gemsDisplay: '420K',
        roleAr: 'تاجر التوبات',
        roleEn: 'Top-Up King',
        generosity: 'mid',
        openingAr: 'السكواد هذا كله أساطير، عندك كلام مقنع ولعب حلو؟ نشوف حظك فالشحن!',
        openingEn: 'All legends here — got good vibes and skill? Let us test your top-up luck!',
      },
      {
        id: 'soc_rich_3',
        name: 'فيصل_البليونير',
        level: 88,
        skinId: 'skin_crimson_fang',
        gemsDisplay: '610K',
        roleAr: 'هجوم VIP',
        roleEn: 'VIP Rusher',
        generosity: 'mid',
        openingAr: 'يلا يا خويا، إذا كنت راعي فزعة وأسلوبك حلو ما نبخل عليك بالجواهر.',
        openingEn: 'Come on bro, if you bring good energy we never hold back on gems.',
      },
    ],
  },
  {
    id: 'rich_legends',
    tier: 'rich',
    nameAr: 'سكواد البليونيرات',
    nameEn: 'Billionaire Clan',
    tag: 'PRO',
    taglineAr: 'أغنى كلان في السيرفر — يحبون اللاعبين المحترمين ويوزعون شحنات عشوائية!',
    taglineEn: 'Richest clan on the server — love generous players and drop random top-ups!',
    members: [
      {
        id: 'soc_rich_4',
        name: 'امبراطور_السكواد',
        level: 99,
        skinId: 'skin_white444',
        gemsDisplay: '1.2M',
        roleAr: 'الزعيم',
        roleEn: 'Clan Boss',
        generosity: 'high',
        openingAr: 'منوّر اللوبي يا غالي! جرب حظك معاي، لو كنت محظوظ تشوف الجواهر تنزل فحسابك الحين.',
        openingEn: 'Welcome to the lobby! Try your luck with me — if lucky, gems hit your wallet right now.',
      },
      {
        id: 'soc_rich_5',
        name: 'ريان_الذهبي',
        level: 84,
        skinId: 'skin_sahrawi_legend',
        gemsDisplay: '310K',
        roleAr: 'أسطورة',
        roleEn: 'Legend',
        generosity: 'mid',
        openingAr: 'اليوم سوّينا تحدي شحنات للمحظوظين… اطلب وجرب حظك أو خلّنا ننزل قيم!',
        openingEn: 'Today we are running lucky top-up drops… ask to roll or jump into a match!',
      },
      {
        id: 'soc_rich_6',
        name: 'حمزة_الروم',
        level: 82,
        skinId: 'skin_criminal_red',
        gemsDisplay: '275K',
        roleAr: 'صاحب الرومات',
        roleEn: 'Room Host',
        generosity: 'low',
        openingAr: 'أنا صعب شوي في الشحن، بس لو الحظ وياك أعطيك اللي يرضيك ههه.',
        openingEn: 'I am picky with top-ups, but if luck smiles on you I will surprise you haha.',
      },
    ],
  },
  {
    id: 'rich_streamers',
    tier: 'rich',
    nameAr: 'سكواد ستريمرز VIP',
    nameEn: 'Creator Giveaways',
    tag: 'LIVE',
    taglineAr: 'يوزعون هدايا وشحنات على الهواء — الحظ والكرم يرفعان فرصتك!',
    taglineEn: 'Live giveaway squad — good luck and helping poor players boosts your odds!',
    members: [
      {
        id: 'soc_rich_7',
        name: 'تاجر_التوبات',
        level: 94,
        skinId: 'skin_void_eclipse',
        gemsDisplay: '880K',
        roleAr: 'موزع هدايا',
        roleEn: 'Giveaway Host',
        generosity: 'high',
        openingAr: 'هلا بالمتابع الجديد! نحن نوزع شحنات مباشرة — اطلب شحنتك وشوف كم يطلعلك!',
        openingEn: 'Yo welcome! We are dropping live top-ups — roll for your gift right now!',
      },
      {
        id: 'soc_rich_8',
        name: 'ملك_الباص',
        level: 87,
        skinId: 'skin_itachi',
        gemsDisplay: '540K',
        roleAr: 'كابتن ميثيك',
        roleEn: 'Mythic Captain',
        generosity: 'mid',
        openingAr: 'اللي يساعد الفقراء ويلبسهم سكنه يستاهل شحنة محترمة من عندنا!',
        openingEn: 'Players who help poor rookies deserve a massive top-up from us!',
      },
      {
        id: 'soc_rich_9',
        name: 'أنس_الكينج',
        level: 80,
        skinId: 'skin_nox_core',
        gemsDisplay: '195K',
        roleAr: 'قناص VIP',
        roleEn: 'VIP Sniper',
        generosity: 'mid',
        openingAr: 'يلا بينا على الساحة أو اطلب حظك في الشحن قبل ما ننزل من الطيارة!',
        openingEn: 'Let us drop in or roll your luck for a top-up before boarding the plane!',
      },
    ],
  },
];

export const POOR_SQUAD_GIFT_AMOUNTS = [100, 500, 1000] as const;
export const POOR_COIN_GIFT_AMOUNT = 250;

export const RICH_FLEX_SKINS: readonly string[] = [
  'skin_crimson_eclipse',
  'skin_cosmic_bunny_zero',
  'skin_hiphop_legend',
  'skin_chronovex',
  'skin_m10_imperial',
  'skin_crimson_fang',
  'skin_white444',
  'skin_sahrawi_legend',
  'skin_criminal_red',
  'skin_void_eclipse',
  'skin_itachi',
  'skin_naruto',
  'skin_galaxy_emperor',
  'skin_abu_refai',
  'skin_jallad',
  'skin_brazili',
  'skin_s10_flame',
  'skin_cyber_angel',
  'skin_royal_legend',
  'skin_omega_void',
  'skin_crown_sovereign',
  'skin_neon_samurai',
  'skin_infernus_dragon',
  'skin_skeleton_god',
];

export function pickNextRichSkin(
  currentSkinId: string,
  pool: readonly string[] = RICH_FLEX_SKINS,
): string {
  const candidates = pool.filter((id) => id !== currentSkinId);
  if (candidates.length === 0) return currentSkinId;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export function buildRichFlexLine(skinName: string, isAr: boolean): string {
  const linesAr = [
    `شوف سكن (${skinName})! عندي الخزنة كاملة 🔥`,
    `غيّرت لسكن (${skinName}) — أي سكن ثاني يعجبك؟ 💎`,
    `دبّر بالك! لبستلك (${skinName}) النادر على الهواء 👑`,
    `هاه، شرايك في (${skinName})؟ عندي منه ومن اللي أغلى منه 😎`,
  ];
  const linesEn = [
    `Check out (${skinName})! I own the whole vault 🔥`,
    `Switched to (${skinName}) — want to see a rarer one? 💎`,
    `Watch this! Flexing (${skinName}) live in the lobby 👑`,
    `How do you like (${skinName})? I have dozens even rarer 😎`,
  ];
  const list = isAr ? linesAr : linesEn;
  return list[Math.floor(Math.random() * list.length)];
}

