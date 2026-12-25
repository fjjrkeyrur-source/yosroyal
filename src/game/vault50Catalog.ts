import type { CosmeticItem, FacialExpression, HairStyleId, MaskStyleId } from './types';

export type Vault50Division = 'cosmic' | 'cyber' | 'elemental' | 'shadow' | 'mecha';

export type Vault50BackAddon =
  | 'wings_blade'
  | 'halo_rings'
  | 'crystal_fan'
  | 'twin_blades'
  | 'cape_royal'
  | 'floating_orbs'
  | 'mecha_fins';

export interface Vault50SkinDef {
  index: number; // 1..50
  codeLabel: string; // VAULT 01..VAULT 50
  id: string; // skin_vault_01..skin_vault_50
  division: Vault50Division;
  name: { ar: string; en: string };
  description: { ar: string; en: string };
  primary: string;
  secondary: string;
  accent: string;
  glow: string;
  capeColor: string;
  helmetColor: string;
  skinTone: string;
  hair: string;
  iris: string;
  headgear: 'none' | 'crown' | 'helmet' | 'visor' | 'hood' | 'horns';
  shoulderStyle: 'tactical' | 'heavy' | 'royal' | 'blade' | 'ice_spikes';
  maskDefault: MaskStyleId;
  hairDefault: HairStyleId;
  backAddon: Vault50BackAddon;
  hasChestCore: boolean;
  metalness: number;
  roughness: number;
  defaultExpression: FacialExpression;
  skinStyle: 'cyber' | 'nova' | 'ranger' | 'titan' | 'phantom' | 'solar' | 'aqua' | 'royal';
  gender: 'male' | 'female';
}

const FEMALE_VAULT_TITLES = new Set([
  'COMET VALKYRIE',
  'BYTE VALKYRIE',
  'NOIR VALKYRIE',
  'OBSIDIAN DUCHESS',
  'VALKYRIE MECHA',
]);

export const VAULT50_DIVISIONS: Array<{
  id: Vault50Division;
  ar: string;
  en: string;
  color: string;
}> = [
  { id: 'cosmic', ar: 'كوني وسماوي', en: 'Cosmic & Celestial', color: '#818cf8' },
  { id: 'cyber', ar: 'سايبر وكمّي', en: 'Cyber & Quantum', color: '#22d3ee' },
  { id: 'elemental', ar: 'عناصر وطاقة', en: 'Elemental & Primal', color: '#f97316' },
  { id: 'shadow', ar: 'ظل وملكي', en: 'Shadow & Royal', color: '#c084fc' },
  { id: 'mecha', ar: 'ميكا وأسطوري', en: 'Mecha & Mythic', color: '#facc15' },
];

type RawSeed = [
  string, // en name
  string, // ar name
  string, // ar desc
  string, // en desc
  Vault50Division,
  string, // primary
  string, // secondary
  string, // accent
  string, // glow
  Vault50SkinDef['headgear'],
  Vault50SkinDef['shoulderStyle'],
  Vault50BackAddon,
  Vault50SkinDef['skinStyle'],
];

const SEEDS: RawSeed[] = [
  // 01–10: COSMIC & CELESTIAL
  ['ASTRAL ARCHON', 'أركون النجوم', 'درع سماوي أسود وكحلي مرصّع بهالة كوكبية ذهبية.', 'Celestial obsidian plate crowned with golden orbital rings.', 'cosmic', '#0d1024', '#1e2952', '#facc15', '#818cf8', 'crown', 'royal', 'halo_rings', 'royal'],
  ['ECLIPSE SERAPH', 'ملاك الكسوف', 'أجنحة كسوف مضيئة بدرع أرجواني داكن وقلب شمسي.', 'Dark violet armor flanked by eclipsed blazing wings.', 'cosmic', '#13091f', '#2e1065', '#f59e0b', '#c084fc', 'crown', 'blade', 'wings_blade', 'royal'],
  ['NOVA SOVEREIGN', 'حاكم النوفا', 'فارس الانفجار النجمي بدرع أبيض سماوي ونواة سيان.', 'Pearl-chrome starforge suit powered by a cyan nova core.', 'cosmic', '#111827', '#334155', '#38bdf8', '#7dd3fc', 'helmet', 'royal', 'floating_orbs', 'nova'],
  ['QUASAR KNIGHT', 'فارس الكوازار', 'درع كوني ثقيل بطاقة فوشيا وزرقاء دوّارة.', 'Heavy cosmic knight radiating magenta-blue quasar flares.', 'cosmic', '#0f172a', '#3b0764', '#e879f9', '#38bdf8', 'helmet', 'heavy', 'crystal_fan', 'titan'],
  ['PULSAR PHANTOM', 'شبح النابض', 'مقاتل طيفي سريع بهالة نيون نيلية وشفرات طاقة.', 'Agile starlight phantom trailing twin pulsar blades.', 'cosmic', '#090b18', '#1e1b4b', '#6366f1', '#22d3ee', 'hood', 'tactical', 'twin_blades', 'phantom'],
  ['STARFORGE TITAN', 'عملاق مصهر النجوم', 'مدرع فلكي بنحاس أسود وحواف ذهبية منصهرة.', 'Molten-gold starforged juggernaut with heavy pauldrons.', 'cosmic', '#14110f', '#451a03', '#fbbf24', '#f97316', 'horns', 'heavy', 'mecha_fins', 'titan'],
  ['SOLSTICE EMPEROR', 'إمبراطور الانقلاب', 'درع عاجي وذهبي بعباءة فلكية متألقة.', 'Ivory and royal-gold emperor draped in a solstice cape.', 'cosmic', '#1e1b2e', '#78350f', '#fde047', '#f59e0b', 'crown', 'royal', 'cape_royal', 'solar'],
  ['NEBULA ORACLE', 'عرّاف السديم', 'قناع غامض بكرات طاقة سديمية زرقاء وبنفسجية.', 'Mystic masked oracle orbited by luminous nebula spheres.', 'cosmic', '#130b24', '#312e81', '#a855f7', '#38bdf8', 'visor', 'blade', 'floating_orbs', 'royal'],
  ['COMET VALKYRIE', 'فالكيري المذنب', 'مقاتلة سماوية بأجنحة شظايا جليدية وفضية.', 'Silver-azure sky valkyrie propelled by comet shard wings.', 'cosmic', '#0c192c', '#1e3a5f', '#7dd3fc', '#e0f2fe', 'helmet', 'blade', 'wings_blade', 'aqua'],
  ['GALAXY WARDEN', 'حارس المجرة', 'حامي البوابات الفضائية بدرع زمردي وكوني نادر.', 'Guardian of deep-space gates in emerald-cosmic chrome.', 'cosmic', '#061a1c', '#0f2e3a', '#2dd4bf', '#a855f7', 'crown', 'royal', 'halo_rings', 'nova'],

  // 11–20: CYBER & QUANTUM
  ['QUANTUM SPECTER', 'طيف الكم', 'خوذة كوانتية عاكسة مع هالات رقمية فيروزية.', 'Mirrored quantum stealth armor pulsing with cyan circuits.', 'cyber', '#08131d', '#0f293d', '#06b6d4', '#67e8f9', 'visor', 'tactical', 'halo_rings', 'cyber'],
  ['CIPHER WARLORD', 'أمير الشيفرة', 'درع كرومي أسود وخطوط خضراء مشفّرة بالكامل.', 'Obsidian-chrome warlord etched with encrypted matrix green.', 'cyber', '#07120e', '#0d261a', '#10b981', '#34d399', 'helmet', 'heavy', 'mecha_fins', 'cyber'],
  ['HEX OVERLORD', 'سيد الهيكس', 'محارب سيبراني بدرع سداسي أحمر وأسود فائق اللمعان.', 'Glossy crimson-black cyber overlord with hexagonal armor.', 'cyber', '#14080e', '#330f1e', '#f43f5e', '#fb7185', 'horns', 'blade', 'crystal_fan', 'cyber'],
  ['GLITCH SAMURAI', 'ساموراي الخلل', 'خوذة ساموراي مستقبلية بسيفين رقميين خلف الظهر.', 'Futuristic samurai wielding twin neon glitch katanas.', 'cyber', '#0c0b16', '#26143d', '#ec4899', '#22d3ee', 'helmet', 'blade', 'twin_blades', 'cyber'],
  ['NEURAL REAPER', 'حاصد الشبكة', 'معطف رقمي قاتم بخطوط نيون زرقاء كهربائية.', 'Dark neural operative framed by electric cobalt conduits.', 'cyber', '#070a14', '#162040', '#3b82f6', '#60a5fa', 'hood', 'tactical', 'cape_royal', 'phantom'],
  ['BYTE VALKYRIE', 'فالكيري البايت', 'أجنحة ليزرية بيضاء ووردية بتصميم تكتيكي فائق.', 'Sleek white-and-magenta cyber valkyrie with laser wings.', 'cyber', '#1b1429', '#3b1d52', '#f472b6', '#e0f2fe', 'visor', 'blade', 'wings_blade', 'nova'],
  ['SYNTH MONARCH', 'ملك السينث', 'درع بنفسجي معدني متوهج بألوان الثمانينات المستقبلية.', 'Retro-future synthwave monarch in chrome violet and amber.', 'cyber', '#180929', '#4c1d95', '#f59e0b', '#e879f9', 'crown', 'royal', 'floating_orbs', 'cyber'],
  ['LASER RONIN', 'رونين الليزر', 'مقاتل ليزر فضي وذهبي بشفرتين متقاطعتين.', 'Silver-and-gold laser ronin carrying crossed plasma blades.', 'cyber', '#111827', '#374151', '#facc15', '#38bdf8', 'helmet', 'blade', 'twin_blades', 'ranger'],
  ['PROTOCOL OMEGA', 'بروتوكول أوميغا', 'آلة قتال متقدمة بنواة طاقة حمراء وحواف تيتانيوم.', 'Titanium strike unit armed with an omega crimson core.', 'cyber', '#101216', '#272b33', '#ef4444', '#fca5a5', 'helmet', 'heavy', 'mecha_fins', 'titan'],
  ['VOLT SHOGUN', 'شوغون البرق', 'درع كربوني أسود مع صواعق كهربائية صفراء وسماوية.', 'Carbon-black shogun crackling with amber-cyan arc lightning.', 'cyber', '#0b0e14', '#1f2937', '#fde047', '#06b6d4', 'horns', 'royal', 'crystal_fan', 'cyber'],

  // 21–30: ELEMENTAL & PRIMAL
  ['MAGMA COLOSSUS', 'عملاق الحمم', 'درع بركاني متصدع ينبض بحمم منصهرة برتقالية.', 'Cracked obsidian colossus surging with molten magma veins.', 'elemental', '#180a06', '#431407', '#f97316', '#facc15', 'horns', 'heavy', 'crystal_fan', 'solar'],
  ['TSUNAMI EMPEROR', 'إمبراطور التسونامي', 'درع مائي زمردي وأزرق عميق بتاج أمواج مضيئة.', 'Deep-ocean sovereign armored in radiant tidal chrome.', 'elemental', '#061926', '#0c4a6e', '#0ea5e9', '#2dd4bf', 'crown', 'royal', 'halo_rings', 'aqua'],
  ['TEMPEST SHOGUN', 'شوغون العاصفة', 'مقاتل الرياح والرعد بأجنحة فولاذية سماوية.', 'Gale-force shogun commanding storm-charged blade wings.', 'elemental', '#0d1721', '#1e3a4c', '#38bdf8', '#cbd5e1', 'helmet', 'blade', 'wings_blade', 'ranger'],
  ['BLIZZARD KNIGHT', 'فارس العاصفة الثلجية', 'درع جليدي فضي بأشواك صقيع كريستالية حادة.', 'Armored winter knight lined with razor frost spikes.', 'elemental', '#0c1c2e', '#cbd5e1', '#7dd3fc', '#e0f2fe', 'helmet', 'ice_spikes', 'crystal_fan', 'aqua'],
  ['THUNDER SERAPH', 'ملاك الصاعقة', 'أجنحة برقية ذهبية فوق درع أزرق ليلكي فاخر.', 'Midnight-blue seraph bearing crackling golden thunder wings.', 'elemental', '#0c1026', '#1e3a8a', '#facc15', '#93c5fd', 'crown', 'royal', 'wings_blade', 'solar'],
  ['OBSIDIAN WYRM', 'تنين الأوبسيديان', 'حراشف سوداء قرمزية وقرون تنين ملكية فائقة.', 'Dragon-horned obsidian champion glowing with ember fire.', 'elemental', '#12080a', '#3b0d14', '#dc2626', '#fb923c', 'horns', 'heavy', 'mecha_fins', 'titan'],
  ['VENOM VANGUARD', 'طليعة السموم', 'درع أسود زمردي بطاقة حمضية خضراء متوهجة.', 'Bio-armored striker pulsing with luminous emerald venom.', 'elemental', '#09140b', '#14532d', '#84cc16', '#4ade80', 'visor', 'tactical', 'floating_orbs', 'ranger'],
  ['CRYSTAL PALADIN', 'فارس الكريستال', 'درع لؤلؤي وردي وزهري محاط ببلورات عائمة.', 'Pearl-rose paladin protected by hovering prismatic crystals.', 'elemental', '#1f1024', '#581c87', '#f472b6', '#c084fc', 'crown', 'ice_spikes', 'crystal_fan', 'royal'],
  ['SANDSTORM PHARAOH', 'فرعون العاصفة', 'درع ذهبي فرعوني مع عباءة رملية أسطورية.', 'Gilded desert pharaoh draped in a storm-gold royal cape.', 'elemental', '#1c1507', '#713f12', '#eab308', '#fde047', 'crown', 'royal', 'cape_royal', 'solar'],
  ['AURORA SENTINEL', 'حارس الشفق', 'درع ثلجي عاكس بألوان الشفق القطبي المتدرجة.', 'Glacial sentinel glowing with emerald-violet aurora energy.', 'elemental', '#081b21', '#134e4a', '#2dd4bf', '#a78bfa', 'helmet', 'ice_spikes', 'halo_rings', 'aqua'],

  // 31–40: SHADOW & ROYAL
  ['ECLIPSE MONARCH', 'عاهل الكسوف', 'تاج أسود مصقول مع عباءة ليلية وحواف ذهبية.', 'Obsidian monarch wearing a dark crown and gold-edged mantle.', 'shadow', '#08070c', '#1c1926', '#facc15', '#a855f7', 'crown', 'royal', 'cape_royal', 'royal'],
  ['PHANTOM SHOGUN', 'شوغون الأشباح', 'قناع شبحي وسيفان من طاقة الظل البنفسجية.', 'Spectral shogun armed with twin shadow-forged katanas.', 'shadow', '#0a0814', '#241438', '#a855f7', '#e9d5ff', 'helmet', 'blade', 'twin_blades', 'phantom'],
  ['RAVEN DUKE', 'دوق الغراب', 'أجنحة ريشية معدنية سوداء ولمسات فضية حادة.', 'Aristocratic shadow duke spreading steel-feathered wings.', 'shadow', '#09090f', '#1f2937', '#cbd5e1', '#818cf8', 'hood', 'royal', 'wings_blade', 'phantom'],
  ['ABYSSAL KNIGHT', 'فارس الهاوية', 'درع أسود عميق بعيون زرقاء سماوية باردة.', 'Deep-abyss knight etched with cold glacial blue runes.', 'shadow', '#05080f', '#172554', '#38bdf8', '#60a5fa', 'helmet', 'heavy', 'cape_royal', 'titan'],
  ['CRIMSON BARON', 'بارون القرمزي', 'معطف ملكي أسود وأحمر مرصّع بمجوهرات ذهبية.', 'Noble crimson baron in velvet-obsidian battle regalia.', 'shadow', '#14060a', '#4c0519', '#e11d48', '#facc15', 'crown', 'royal', 'cape_royal', 'royal'],
  ['NOIR VALKYRIE', 'فالكيري الظلام', 'درع ليلي فضي بأجنحة كريستالية قرمزية.', 'Noir sky valkyrie powered by sharp crimson crystal wings.', 'shadow', '#09080d', '#1f1620', '#fb7185', '#f1f5f9', 'visor', 'blade', 'wings_blade', 'phantom'],
  ['GILDED REAPER', 'الحاصد المذهّب', 'عباءة قاتمة بلمسات ذهبية خالصة وقرون مهيبة.', 'Reaper clad in obsidian-gold armor and floating orbs.', 'shadow', '#0b0a08', '#362b0b', '#fbbf24', '#fef08a', 'horns', 'royal', 'floating_orbs', 'royal'],
  ['SHADOW ARCHON', 'أركون الظلال', 'مقاتل الظل المطلق بحلقات طاقة بنفسجية مضيئة.', 'Shadow archon circled by glowing amethyst containment rings.', 'shadow', '#07060d', '#2e1065', '#9333ea', '#d946ef', 'hood', 'blade', 'halo_rings', 'phantom'],
  ['OBSIDIAN DUCHESS', 'دوقة الأوبسيديان', 'درع ملكي مصقول بالكروم الأسود والياقوت.', 'Regal duchess armored in mirrored black chrome and ruby.', 'shadow', '#0b0812', '#3f0e27', '#f43f5e', '#c084fc', 'crown', 'royal', 'crystal_fan', 'royal'],
  ['MIDNIGHT EMPEROR', 'إمبراطور منتصف الليل', 'تاج سماوي عريض وعباءة كونية سوداء مطرزة بالفضة.', 'Sovereign of midnight draped in silver-stitched shadow.', 'shadow', '#060711', '#1e293b', '#e2e8f0', '#6366f1', 'crown', 'royal', 'cape_royal', 'royal'],

  // 41–50: MECHA & MYTHIC
  ['TITAN VANGUARD', 'طليعة التيتان', 'مدرع ميكانيكي أزرق وأصفر بزعانف دفع نفاثة.', 'Heavy mech vanguard equipped with dual thruster fins.', 'mecha', '#0f172a', '#1d4ed8', '#facc15', '#38bdf8', 'helmet', 'heavy', 'mecha_fins', 'titan'],
  ['VALKYRIE MECHA', 'ميكا فالكيري', 'درع أبيض وأحمر أنيق بأجنحة نفاثة مستقبلية.', 'White-and-crimson aero-mech with supersonic wings.', 'mecha', '#1f2937', '#b91c1c', '#f8fafc', '#fb7185', 'visor', 'blade', 'wings_blade', 'nova'],
  ['AEGIS PRIME', 'إيجيس برايم', 'درع دفاعي ذهبي وفضي فائق الصلابة.', 'Unbreakable prime defender in brushed gold and steel.', 'mecha', '#181c24', '#475569', '#eab308', '#fef08a', 'helmet', 'heavy', 'halo_rings', 'titan'],
  ['HYPERION KNIGHT', 'فارس هايبريون', 'محارب أسطوري ذهبي ونيلي بنصلين مزدوجين.', 'Mythic gold-and-indigo knight wielding twin energy blades.', 'mecha', '#0f1224', '#3730a3', '#facc15', '#a5b4fc', 'crown', 'royal', 'twin_blades', 'solar'],
  ['IRON SERAPH', 'ملاك الحديد', 'ملاك ميكانيكي فضي وأزرق بأجنحة شفرات حادة.', 'Mechanical seraph spreading razor-edged titanium wings.', 'mecha', '#111827', '#4b5563', '#38bdf8', '#f8fafc', 'helmet', 'blade', 'wings_blade', 'cyber'],
  ['APEX DRAKE', 'تنين القمة', 'درع تنيني ذهبي وأخضر زمردي بقرون مدرّعة.', 'Apex dragon-mech forged in dark emerald and gold.', 'mecha', '#061a14', '#14532d', '#facc15', '#34d399', 'horns', 'heavy', 'mecha_fins', 'titan'],
  ['SOLARIS MECHA', 'ميكا سولاريس', 'درع شمسي نقي بألوان أبيض وذهبي وبرتقالي.', 'Radiant solar mech powered by miniature star spheres.', 'mecha', '#1f160a', '#92400e', '#fde047', '#fb923c', 'helmet', 'royal', 'floating_orbs', 'solar'],
  ['CHRONO KNIGHT', 'فارس الزمن الأسطوري', 'فارس ساعات نحاسي وأزرق بحلقات زمنية دوارة.', 'Bronze-and-cobalt time knight orbiting chrono rings.', 'mecha', '#0d1522', '#78350f', '#38bdf8', '#f59e0b', 'crown', 'royal', 'halo_rings', 'royal'],
  ['DRACO PALADIN', 'فارس الدراكو', 'مدرع ملكي أحمر وأسود بأجنحة لهب هندسية.', 'Royal draco paladin armed with geometric ember fins.', 'mecha', '#17080a', '#7f1d1d', '#ef4444', '#facc15', 'horns', 'heavy', 'crystal_fan', 'solar'],
  ['ZERO SOVEREIGN', 'حاكم الصفر المطلق', 'الأسطورة رقم 50: درع أبيض-أسود كرومي بتاج سماوي.', 'Vault #50 apex legend in mirror monochrome and cyan-gold.', 'mecha', '#07090f', '#e2e8f0', '#22d3ee', '#facc15', 'crown', 'royal', 'halo_rings', 'royal'],
];

function sanitizeHeadgear(raw: string): Vault50SkinDef['headgear'] {
  if (raw === 'crown' || raw === 'helmet' || raw === 'visor' || raw === 'hood' || raw === 'horns') {
    return raw;
  }
  return 'crown';
}

export const VAULT_50_SKINS: Vault50SkinDef[] = SEEDS.map((s, idx) => {
  const num = idx + 1;
  const pad = String(num).padStart(2, '0');
  const [enName, arName, arDesc, enDesc, division, primary, secondary, accent, glow, rawHead, shoulderStyle, backAddon, skinStyle] = s;
  const isFemale = FEMALE_VAULT_TITLES.has(enName);
  return {
    index: num,
    codeLabel: `VAULT ${pad}`,
    id: `skin_vault_${pad}`,
    division,
    name: {
      ar: `${arName} — ${enName}`,
      en: enName,
    },
    description: {
      ar: `${arDesc} (سكن حصري غير منزّل — للأكواد فقط).`,
      en: `${enDesc} (Unreleased — Code Only Exclusive).`,
    },
    primary,
    secondary,
    accent,
    glow,
    capeColor: secondary,
    helmetColor: primary,
    skinTone: '#11131d',
    hair: '#0b0f19',
    iris: glow,
    headgear: sanitizeHeadgear(String(rawHead)),
    shoulderStyle,
    maskDefault: 'cyber',
    hairDefault: rawHead === 'hood' ? 'hood' : 'short',
    backAddon,
    hasChestCore: true,
    metalness: division === 'mecha' || division === 'cyber' ? 0.94 : 0.88,
    roughness: division === 'shadow' ? 0.24 : 0.16,
    defaultExpression: 'focused',
    skinStyle,
    gender: isFemale ? 'female' : 'male',
  };
});

export const VAULT_50_MAP: Record<string, Vault50SkinDef> = Object.fromEntries(
  VAULT_50_SKINS.map((s) => [s.id, s]),
);

export const VAULT_50_COSMETICS: CosmeticItem[] = VAULT_50_SKINS.map((s) => ({
  id: s.id,
  name: s.name,
  description: s.description,
  slot: 'skin',
  rarity: 'legendary',
  price: 0,
  primaryColor: s.primary,
  secondaryColor: s.secondary,
  accentColor: s.accent,
  skinStyle: s.skinStyle,
  source: 'code_only',
  unreleased: true,
}));
