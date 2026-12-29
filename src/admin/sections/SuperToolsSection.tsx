import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  BellRing,
  CalendarPlus,
  CheckCircle2,
  Coins,
  Crosshair,
  Crown,
  DatabaseBackup,
  Eye,
  Gift,
  History,
  Lock,
  Megaphone,
  PackagePlus,
  Power,
  RefreshCw,
  Search,
  ShieldAlert,
  ShoppingBag,
  Smile,
  Sparkles,
  StopCircle,
  Swords,
  Ticket,
  TrendingUp,
  Trophy,
  Upload,
  UserCheck,
  UserX,
  Wind,
  Zap,
} from 'lucide-react';
import type {
  AdminAuditEntry,
  AdminMapConfig,
  AdminMatchRecord,
  AdminPlayerRecord,
  AdminWeaponConfig,
  BattlePassSeasonConfig,
} from '../../../server/adminTypes';
import type { PlayerSave } from '../../game/types';
import { adminApi, hasClientPerm, type SanitizedStaff } from '../adminApi';
import { AdminCard, StatusBadge, type AdminLang, type ConfirmRequest } from '../adminUi';
import {
  loadProBuilderAdminPolicy,
  saveProBuilderAdminPolicy,
  type ProBuilderAdminPolicy,
} from '../../game/proBuilderTypes';

export type SelfAdminAction =
  | { type: 'coins'; amount: number }
  | { type: 'xp'; amount: number }
  | { type: 'level'; level: number }
  | { type: 'battlepass'; unlockPremium: boolean; tier: number; grantRewards: boolean }
  | { type: 'grant_item'; itemId: string }
  | { type: 'unlock_pack'; pack: 'skins' | 'emotes' | 'gear' | 'all_rewards' }
  | { type: 'complete_quests'; category: 'daily' | 'weekly' | 'all' }
  | { type: 'rank'; rankPoints: number }
  | { type: 'stats'; matchesPlayed: number; wins: number; eliminations: number; headshots: number }
  | { type: 'gift'; coins: number; xp: number; itemId?: string; title?: string };

interface SuperToolsProps {
  lang: AdminLang;
  staff: SanitizedStaff;
  playerSave?: PlayerSave;
  onMutateSelf?: (action: SelfAdminAction) => { ok: boolean; msgAr: string; msgEn: string };
  notify: (msg: string, tone?: 'ok' | 'err') => void;
  askConfirm: (req: ConfirmRequest) => void;
}

const SKIN_CATALOG = [
  { id: 'skin_sahrawi_legend', ar: 'الصحراوي الأسطوري — قناع الأوني المشتعل', en: 'SAHRAWI LEGEND — FLAME ONI' },
  { id: 'skin_jallad', ar: 'جلاد', en: 'Jallad' },
  { id: 'skin_brazili', ar: 'برازيلي', en: 'Brazili' },
  { id: 'skin_qatilo', ar: 'قاتلو', en: 'Qatilo' },
  { id: 'skin_motawwer_evo', ar: 'سكن مطور (طوران)', en: 'Motawwer Evo (2 Styles)' },
  { id: 'skin_criminal_red', ar: 'كرمنال الأحمر', en: 'Red Criminal' },
  { id: 'skin_abu_refai', ar: 'ابو رفاعي X — أقوى سكن في التاريخ', en: 'ABU REFAI X — Strongest in History' },
  { id: 'skin_void_eclipse', ar: 'الثقب الأسود — VOID ECLIPSE', en: 'VOID ECLIPSE — BLACK HOLE' },
  { id: 'skin_m10_imperial', ar: 'M10 — الإمبراطور الأسطوري', en: 'M10 — IMPERIAL LEGEND' },
  { id: 'skin_s10_flame', ar: 'إس 10 اللهب — S10', en: 'S10 Flame' },
  { id: 'skin_cyber_angel', ar: 'سايبر نيون الملائكي', en: 'Cyber Neon Angel' },
  { id: 'skin_f_captain', ar: 'كابتن F الأزرق', en: 'Blue Captain F' },
  { id: 'skin_sv_flame', ar: 'هودي اللهب SV', en: 'SV Flame Hoodie' },
  { id: 'skin_brazil_samurai', ar: 'البرازيل 10 — الساموراي', en: 'Brazil 10 Samurai' },
  { id: 'skin_white444', ar: 'وايت 444 — الأرنب الأسطوري (4 ألوان)', en: 'WHITE444 — BUNNY WARRIOR (4 Styles)' },
  { id: 'skin_crown_sovereign', ar: 'الملك المتوّج — CROWN SOVEREIGN (ميثيك جديد)', en: 'CROWN SOVEREIGN (New Mythic)' },
  { id: 'skin_neon_samurai', ar: 'الساموراي الرقمي X — NEON SAMURAI (ميثيك جديد)', en: 'NEON SAMURAI X (New Mythic)' },
  { id: 'skin_galaxy_emperor', ar: 'إمبراطور المجرة — GALAXY EMPEROR (ميثيك جديد)', en: 'GALAXY EMPEROR (New Mythic)' },
  { id: 'skin_ban_zero', ar: 'BAN ZERO — الأسطورة غير المحظورة (سيكريت ميثيك)', en: 'BAN ZERO — THE UNBANNED LEGEND (Supreme Mythic)' },
  { id: 'skin_phantom_hood', ar: 'PHANTOM HOODED WARRIOR — محارب الغطاء الأسود (ألترا 3D)', en: 'PHANTOM HOODED WARRIOR — Ultra 3D Reference' },
  { id: 'skin_phantom_elite', ar: 'PHANTOM ELITE — السيّد الصامت (سيكريت ميثيك)', en: 'PHANTOM ELITE — THE SILENT OVERLORD (Secret Mythic)' },
  { id: 'skin_bloodbyte_x', ar: 'BLOODBYTE X — ملك الحروب الرقمية (ألترا سيكريت ميثيك)', en: 'BLOODBYTE X — THE SUPREME WAR HACKER (Ultra Secret Mythic)' },
  { id: 'skin_null_x', ar: 'NULL X — الهكر الأعلى (ألترا سيكريت ميثيك)', en: 'NULL X — THE SUPREME HACKER (Ultra Secret Mythic)' },
  { id: 'skin_chronovex', ar: 'CHRONOVEX — إله الزمن الأبدي (سيكريت ميثيك)', en: 'CHRONOVEX — THE GOD OF ETERNAL TIME (Secret Mythic)' },
  { id: 'skin_infernus_dragon', ar: 'INFERNUS — ملك التنانين الأبدي (ميثيك)', en: 'INFERNUS — THE ETERNAL DRAGON KING (Mythic)' },
  { id: 'skin_omega_void', ar: 'OMEGA VOID — إله البعد الأخير (سيكريت ميثيك)', en: 'OMEGA VOID — THE LAST DIMENSION (Secret Mythic)' },
  { id: 'skin_skeleton_god', ar: 'إله الهياكل — الأسطورة المظلمة (ميثيك)', en: 'SKELETON GOD — THE DARK LEGEND (Mythic)' },
  { id: 'skin_nova_vibe', ar: 'نوفا فاب', en: 'Nova Vibe' },
  { id: 'skin_nox_core', ar: 'نوكس الكوني', en: 'Nox Core' },
  { id: 'skin_solar_valkyrie', ar: 'فالكيري الشمس', en: 'Solar Valkyrie' },
  { id: 'skin_phantom_echo', ar: 'الشبح الصدى', en: 'Phantom Echo' },
  { id: 'skin_aqua_drift', ar: 'أكوا درفت', en: 'Aqua Drift' },
  { id: 'skin_titan_forge', ar: 'تايتن الفولاذ', en: 'Titan Forge' },
  { id: 'skin_royal_star', ar: 'الأمير الكوني (خرافي)', en: 'Royal Star (Mythic)' },
  { id: 'skin_nova_commander', ar: 'قائد وحدة نوفا (S2)', en: 'NOVA Commander (S2)' },
  { id: 'skin_storm_explorer', ar: 'مستكشف العاصفة (S2)', en: 'Storm Explorer (S2)' },
  { id: 'skin_frost_guardian', ar: 'حارس الجليد (S2)', en: 'Frost Guardian (S2)' },
  { id: 'skin_future_engineer', ar: 'مهندس المستقبل (S2)', en: 'Future Engineer (S2)' },
  { id: 'skin_shadow_warrior', ar: 'محارب الظل (S2)', en: 'Shadow Warrior (S2)' },
  { id: 'skin_elite_sniper', ar: 'قناص النخبة (S2)', en: 'Elite Sniper (S2)' },
  { id: 'skin_cyber_phantom', ar: 'سايبر فانتوم (حصري S2)', en: 'CYBER PHANTOM (Exclusive)' },
  { id: 'skin_royal_legend', ar: 'الأسطورة الملكية (حصري S2)', en: 'ROYAL LEGEND (Exclusive)' },
  { id: 'skin_reality_mythic', ar: 'سيد الانهيار (خرافي S2)', en: 'Reality Sovereign (S2 Mythic)' },
];

const EMOTE_CATALOG = [
  { id: 'emote_unbanned', ar: 'إلغاء الحظر — UNBANNED (BAN ZERO ميثيك)', en: 'UNBANNED (BAN ZERO Supreme Mythic)' },
  { id: 'emote_cyber_arm_holo', ar: 'استعراض الذراع الآلية (PHANTOM HOOD ميثيك)', en: 'Cyber Arm Holo-Inspect (PHANTOM HOOD Mythic)' },
  { id: 'emote_ghost_protocol', ar: 'بروتوكول الشبح (PHANTOM ELITE ميثيك)', en: 'Ghost Protocol (PHANTOM ELITE Mythic)' },
  { id: 'emote_total_domination', ar: 'الهيمنة الكاملة (BLOODBYTE X ميثيك)', en: 'Total Domination (BLOODBYTE X Mythic)' },
  { id: 'emote_take_control', ar: 'السيطرة على النظام (NULL X ميثيك)', en: 'Take Control (NULL X Mythic)' },
  { id: 'emote_stop_universe', ar: 'إيقاف الكون (ميثيك)', en: 'Stop the Universe (Mythic)' },
  { id: 'emote_time_rewind', ar: 'استرجاع الزمن (ميثيك)', en: 'Time Rewind (Mythic)' },
  { id: 'emote_dragon_roar', ar: 'زئير التنين الملكي (ميثيك)', en: 'Dragon Roar (Mythic)' },
  { id: 'emote_flame_transform', ar: 'تحول اللهب الأبدي (ميثيك)', en: 'Flame Transformation (Mythic)' },
  { id: 'emote_universe_collapse', ar: 'انهيار الكون (ميثيك)', en: 'Universe Collapse (Mythic)' },
  { id: 'emote_bone_transform', ar: 'تفكك العظام السحري (ميثيك)', en: 'Bone Disassembly (Mythic)' },
  { id: 'emote_victory_wave', ar: 'تحية النصر', en: 'Victory Wave' },
  { id: 'emote_cosmic_spin', ar: 'الدوران الكوني', en: 'Cosmic Spin' },
  { id: 'emote_crown_drop', ar: 'إسقاط التاج', en: 'Crown Drop' },
  { id: 'emote_reality_surge', ar: 'انفجار الواقع (S2)', en: 'Reality Surge (S2)' },
];

const MOBILITY_GEAR_CATALOG = [
  { id: 'glider_digital_reaper', type: 'glider' as const, ar: 'الحاصد الرقمي — DIGITAL REAPER (BAN ZERO ميثيك)', en: 'DIGITAL REAPER (BAN ZERO Mythic)' },
  { id: 'glider_shadow_violet', type: 'glider' as const, ar: 'مظلة الشبح البنفسجية (PHANTOM HOOD)', en: 'Shadow Violet Canopy (PHANTOM HOOD)' },
  { id: 'glider_night_veil', type: 'glider' as const, ar: 'حجاب الليل التكتيكي (PHANTOM ELITE ميثيك)', en: 'Night Veil (PHANTOM ELITE Mythic)' },
  { id: 'glider_apocalyptic_wings', type: 'glider' as const, ar: 'الأجنحة الميكانيكية المدمّرة (BLOODBYTE X ميثيك)', en: 'Apocalyptic Wings (BLOODBYTE X Mythic)' },
  { id: 'glider_digital_wings', type: 'glider' as const, ar: 'الأجنحة الرقمية (NULL X ميثيك)', en: 'Digital Wings (NULL X Mythic)' },
  { id: 'glider_eternal_gate', type: 'glider' as const, ar: 'البوابة الأزلية (ميثيك)', en: 'Eternal Gate (Mythic)' },
  { id: 'glider_infernus_wyvern', type: 'glider' as const, ar: 'أجنحة ملك التنانين (ميثيك)', en: 'Eternal Wyvern Wings (Mythic)' },
  { id: 'glider_dark_wings', type: 'glider' as const, ar: 'أجنحة الظلام العظمية (ميثيك)', en: 'Dark Wings (Mythic)' },
  { id: 'glider_comet', type: 'glider' as const, ar: 'مظلة المذنب', en: 'Comet Glider' },
  { id: 'glider_starlight', type: 'glider' as const, ar: 'طائر النجوم', en: 'Starlight Jet' },
  { id: 'glider_nova_wing', type: 'glider' as const, ar: 'جناح نوفا النفاث (S2)', en: 'NOVA Rift Wing (S2)' },
  { id: 'pick_ban_hammer', type: 'pickaxe' as const, ar: 'مطرقة البان — BAN HAMMER (BAN ZERO ميثيك)', en: 'BAN HAMMER (BAN ZERO Mythic)' },
  { id: 'pick_cyber_violet_blade', type: 'pickaxe' as const, ar: 'شفرة إلكترونية بنفسجية (PHANTOM HOOD)', en: 'Cyber Violet Blade (PHANTOM HOOD)' },
  { id: 'pick_silent_edge', type: 'pickaxe' as const, ar: 'النصل الصامت (PHANTOM ELITE ميثيك)', en: 'Silent Edge (PHANTOM ELITE Mythic)' },
  { id: 'pick_blood_reaper', type: 'pickaxe' as const, ar: 'حاصد الدماء (BLOODBYTE X ميثيك)', en: 'Blood Reaper (BLOODBYTE X Mythic)' },
  { id: 'pick_system_breaker', type: 'pickaxe' as const, ar: 'كاسر النظام (NULL X ميثيك)', en: 'System Breaker (NULL X Mythic)' },
  { id: 'pick_chrono_destroyer', type: 'pickaxe' as const, ar: 'سيف مدمّر الزمن (ميثيك)', en: 'Chrono Destroyer (Mythic)' },
  { id: 'pick_dragon_fang', type: 'pickaxe' as const, ar: 'ناب التنين المشتعل (ميثيك)', en: 'Infernus Dragonfang (Mythic)' },
  { id: 'pick_skeleton_reaper', type: 'pickaxe' as const, ar: 'فأس حاصد العظام (ميثيك)', en: 'Skeleton Reaper (Mythic)' },
  { id: 'pick_photon', type: 'pickaxe' as const, ar: 'فأس الفوتون', en: 'Photon Pickaxe' },
  { id: 'pick_plasma_scythe', type: 'pickaxe' as const, ar: 'منجل البلازما', en: 'Plasma Scythe' },
  { id: 'pick_solar_hammer', type: 'pickaxe' as const, ar: 'مطرقة الشمس', en: 'Solar Hammer' },
  { id: 'pick_rift_blade', type: 'pickaxe' as const, ar: 'نصل الشق الكوني (S2)', en: 'Rift Edge Blade (S2)' },
  { id: 'back_ban_core', type: 'backbling' as const, ar: 'نواة البان — BAN CORE (BAN ZERO ميثيك)', en: 'BAN CORE (BAN ZERO Mythic)' },
  { id: 'back_hacker_pack', type: 'backbling' as const, ar: 'حقيبة هاكر سوداء صغيرة (PHANTOM HOOD)', en: 'Shadow Hacker Pack (PHANTOM HOOD)' },
  { id: 'back_phantom_core', type: 'backbling' as const, ar: 'نواة الشبح (PHANTOM ELITE ميثيك)', en: 'Phantom Core (PHANTOM ELITE Mythic)' },
  { id: 'back_war_core', type: 'backbling' as const, ar: 'نواة الحرب (BLOODBYTE X ميثيك)', en: 'War Core (BLOODBYTE X Mythic)' },
  { id: 'back_cyber_core', type: 'backbling' as const, ar: 'نواة السايبر (NULL X ميثيك)', en: 'Cyber Core (NULL X Mythic)' },
  { id: 'back_time_core', type: 'backbling' as const, ar: 'نواة الزمن الكريستالية (ميثيك)', en: 'Time Core (Mythic)' },
  { id: 'back_infernus_wings', type: 'backbling' as const, ar: 'أجنحة التنين الأبدي (ميثيك)', en: 'Eternal Dragon Wings (Mythic)' },
  { id: 'back_skeleton_skull', type: 'backbling' as const, ar: 'جمجمة الطيف العائمة (ميثيك)', en: 'Spectral Skull Core (Mythic)' },
  { id: 'back_wings_mini', type: 'backbling' as const, ar: 'أجنحة الطاقة المصغرة', en: 'Mini Energy Wings' },
  { id: 'back_reactor', type: 'backbling' as const, ar: 'مفاعل الظهر الكوني', en: 'Cosmic Reactor' },
  { id: 'back_rift_core', type: 'backbling' as const, ar: 'قلب الانهيار (S2)', en: 'Reality Rift Core (S2)' },
];

const WRAP_CATALOG = [
  { id: 'wrap_zero_matrix', ar: 'مصفوفة الصفر — ZERO MATRIX (BAN ZERO ميثيك)', en: 'ZERO MATRIX (BAN ZERO Mythic)' },
  { id: 'wrap_matte_violet', ar: 'الأسود المطفي البنفسجي (PHANTOM HOOD)', en: 'Matte Shadow Violet (PHANTOM HOOD)' },
  { id: 'wrap_shadow_matrix', ar: 'مصفوفة الظل (PHANTOM ELITE ميثيك)', en: 'Shadow Matrix (PHANTOM ELITE Mythic)' },
  { id: 'wrap_bloodbyte_matrix', ar: 'مصفوفة BLOODBYTE (ميثيك)', en: 'Bloodbyte Matrix (Mythic)' },
  { id: 'wrap_black_matrix', ar: 'المصفوفة السوداء (NULL X ميثيك)', en: 'Black Matrix (NULL X Mythic)' },
  { id: 'wrap_time_matrix', ar: 'مصفوفة الزمن (ميثيك)', en: 'Time Matrix (Mythic)' },
  { id: 'wrap_dragon_magma', ar: 'حراشف التنين المنصهرة (ميثيك)', en: 'Dragon Magma (Mythic)' },
  { id: 'wrap_void_matrix', ar: 'مصفوفة الفراغ (ميثيك)', en: 'Void Matrix (Mythic)' },
  { id: 'wrap_neon_violet', ar: 'طلاء نيون بنفسجي', en: 'Neon Violet Wrap' },
  { id: 'wrap_gold_rush', ar: 'الذهب الملكي', en: 'Royal Gold Wrap' },
  { id: 'wrap_reality_fracture', ar: 'تصدع الواقع (S2)', en: 'Reality Fracture (S2)' },
];

const RANK_TIERS = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'elite', 'champion', 'legend', 'grandmaster'];

type CategoryFilter = 'all' | 'economy' | 'locker' | 'competition' | 'world';

export const SuperToolsSection: React.FC<SuperToolsProps> = ({
  lang,
  staff,
  playerSave,
  onMutateSelf,
  notify,
  askConfirm,
}) => {
  const [, setPlayers] = useState<AdminPlayerRecord[]>([]);
  const [weapons, setWeapons] = useState<AdminWeaponConfig[]>([]);
  const [maps, setMaps] = useState<AdminMapConfig[]>([]);
  const [matches, setMatches] = useState<AdminMatchRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditEntry[]>([]);
  const [battlePass, setBattlePass] = useState<BattlePassSeasonConfig | null>(null);
  const [maintenanceMode, setMaintenanceMode] = useState(false);

  const [category, setCategory] = useState<CategoryFilter>('all');

  const [sharedReason, setSharedReason] = useState('');
  const [logQuery, setLogQuery] = useState('');
  const [previewKey, setPreviewKey] = useState<string>('coins_1000');
  const [quickBusy, setQuickBusy] = useState(false);

  // Tool 1: Coins
  const [coinAmount, setCoinAmount] = useState(1000);
  // Tool 2: XP
  const [xpAmount, setXpAmount] = useState(2500);
  // Tool 3: Level
  const [levelVal, setLevelVal] = useState(100);
  // Tool 4: Battle Pass
  const [bpUnlockPremium, setBpUnlockPremium] = useState(true);
  const [bpTier, setBpTier] = useState(100);
  const [bpGrantRewards, setBpGrantRewards] = useState(true);
  // Tool 5: Skins
  const [skinId, setSkinId] = useState(SKIN_CATALOG[6].id);
  // Tool 6: Weapons & Wraps
  const [weaponId, setWeaponId] = useState('ar_astral_mythic');
  const [wrapId, setWrapId] = useState(WRAP_CATALOG[1].id);
  // Tool 7: Emotes
  const [emoteId, setEmoteId] = useState(EMOTE_CATALOG[2].id);
  // Tool 8: Gliders / Pickaxes / Back Bling
  const [gearIdx, setGearIdx] = useState(1);
  // Tool 9: Custom Locker Item
  const [customItemId, setCustomItemId] = useState('cosmetic_vip_crown');
  // Tool 10: Complete Quests
  const [questCat, setQuestCat] = useState<'daily' | 'weekly' | 'all'>('daily');
  // Tool 11: Rank
  const [rankTier, setRankTier] = useState('legend');
  const [rankPoints, setRankPoints] = useState(5000);
  // Tool 12: Account Moderation
  const [suspendHours, setSuspendHours] = useState(72);
  // Tool 13: Stats
  const [statMatches, setStatMatches] = useState(100);
  const [statWins, setStatWins] = useState(25);
  const [statElims, setStatElims] = useState(500);
  const [statHs, setStatHs] = useState(180);
  // Tool 14: Gift Distribution (Self Account Only)
  const [giftTitle, setGiftTitle] = useState(lang === 'ar' ? 'هدية الإدارة لحسابك' : 'Admin Self Gift');
  const [giftCoins, setGiftCoins] = useState(500);
  const [giftXp, setGiftXp] = useState(1000);
  const [giftItemId, setGiftItemId] = useState('');
  // Tool 15: Quick Shop Offer
  const [shopNameAr, setShopNameAr] = useState('');
  const [shopNameEn, setShopNameEn] = useState('');
  const [shopPrice, setShopPrice] = useState(1200);
  const [shopDiscount, setShopDiscount] = useState(20);
  const [shopRarity, setShopRarity] = useState<'rare' | 'epic' | 'legendary' | 'mythic'>('legendary');
  // Tool 16: Season Control
  const [extendDays, setExtendDays] = useState(14);
  const [newSeasonAr, setNewSeasonAr] = useState('');
  const [newSeasonEn, setNewSeasonEn] = useState('');
  // Tool 17: Private Match
  const [roomCode, setRoomCode] = useState('');
  const [matchModeId, setMatchModeId] = useState('ltm');
  const [matchMaxPlayers, setMatchMaxPlayers] = useState(16);
  const [matchBuildEnabled, setMatchBuildEnabled] = useState(true);
  const [matchStormMult, setMatchStormMult] = useState(1.2);
  // Tool 18: Broadcast
  const [bcastTitleAr, setBcastTitleAr] = useState('');
  const [bcastTitleEn, setBcastTitleEn] = useState('');
  const [bcastBodyAr, setBcastBodyAr] = useState('');
  const [bcastBodyEn, setBcastBodyEn] = useState('');
  // Tool 19: Maintenance
  const [maintMsgAr, setMaintMsgAr] = useState('تخضع الخوادم لصيانة سريعة لتحسين التجربة.');
  const [maintMsgEn, setMaintMsgEn] = useState('Servers are undergoing brief maintenance.');
  // Tool 20: Restore file
  const [restoreJson, setRestoreJson] = useState<{
    algorithm: string;
    salt: string;
    iv: string;
    tag: string;
    ciphertext: string;
  } | null>(null);
  const [restoreFilename, setRestoreFilename] = useState('');
  const [pbPolicy, setPbPolicy] = useState<ProBuilderAdminPolicy>(() => loadProBuilderAdminPolicy());

  const updatePbPolicy = (patch: Partial<ProBuilderAdminPolicy>) => {
    setPbPolicy((prev) => {
      const next = { ...prev, ...patch };
      saveProBuilderAdminPolicy(next);
      window.dispatchEvent(new CustomEvent('yosbros-pro-builder-policy-updated', { detail: next }));
      return next;
    });
    notify(lang === 'ar' ? 'تم تحديث سياسة Pro Builder' : 'Pro Builder policy updated');
  };

  const isSuper = staff.role === 'SUPER_ADMIN';
  const canPlayers = hasClientPerm(staff, 'players.write');
  const canModerate = hasClientPerm(staff, 'players.moderate');
  const canXp = hasClientPerm(staff, 'xp.write');
  const canBp = hasClientPerm(staff, 'battlepass.write');
  const canShop = hasClientPerm(staff, 'shop.write');
  const canQuests = hasClientPerm(staff, 'quests.write');
  const canRanked = hasClientPerm(staff, 'ranked.write');
  const canMatches = hasClientPerm(staff, 'matches.write');
  const canAnn = hasClientPerm(staff, 'announcements.write');
  const canAudit = hasClientPerm(staff, 'audit.read');

  const refreshLogs = async () => {
    if (!canAudit) return;
    try {
      const logRes = await adminApi.getAuditLogs(logQuery);
      setAuditLogs(logRes.auditLogs.slice(0, 40));
    } catch {
      // Ignore if audit log permission restricted
    }
  };

  const loadContext = async () => {
    try {
      const [pRes, wRes, mRes, bpRes, cfgRes, matchRes] = await Promise.all([
        adminApi.getPlayers(),
        adminApi.getWeapons(),
        adminApi.getMaps(),
        adminApi.getBattlePass(),
        adminApi.getPublicConfig(),
        adminApi.getMatches().catch(() => ({ matches: [] as AdminMatchRecord[] })),
      ]);
      setPlayers(pRes.players);
      setWeapons(wRes.weapons);
      setMaps(mRes.maps);
      setMatches(matchRes.matches);
      setBattlePass(bpRes.battlePass);
      if (cfgRes) setMaintenanceMode(cfgRes.maintenanceMode);
      await refreshLogs();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed loading Super Tools data', 'err');
    }
  };

  useEffect(() => {
    loadContext();
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      refreshLogs();
    }, 220);
    return () => window.clearTimeout(t);
  }, [logQuery]);

  useEffect(() => {
    if (!playerSave) return;
    setStatMatches(playerSave.stats.matchesPlayed);
    setStatWins(playerSave.stats.wins);
    setStatElims(playerSave.stats.eliminations);
    setStatHs(playerSave.stats.headshots);
    setRankPoints(playerSave.rankPoints);
    setLevelVal(Math.min(1000, playerSave.level + 5));
  }, [playerSave?.id]);

  const reasonOrDefault = (fallback: string) =>
    sharedReason.trim().length >= 3 ? sharedReason.trim() : fallback;

  const runSelf = (action: SelfAdminAction) => {
    if (!onMutateSelf) {
      notify(lang === 'ar' ? 'تعذر تحديث حسابك الحالي' : 'Unable to update your account', 'err');
      return;
    }
    const res = onMutateSelf(action);
    notify(lang === 'ar' ? res.msgAr : res.msgEn, res.ok ? 'ok' : 'err');
  };

  const showCat = (cat: Exclude<CategoryFilter, 'all'>) => category === 'all' || category === cat;

  const selfCoins = playerSave?.yosCoins ?? 0;
  const selfXp = playerSave?.totalXp ?? 0;
  const selfLevel = playerSave?.level ?? 1;
  const selfBpTier = Math.min(100, Math.max(1, selfLevel + Math.floor(selfXp / 200)));

  const quickDefs = [
    {
      key: 'coins_1000',
      label: 'GIVE 1000 COINS',
      ar: 'منح +1,000 عملة لحسابك',
      en: '+1,000 Y-Coins (Your Account)',
      previewAr: `العملات: ${selfCoins.toLocaleString()} ← ${(selfCoins + 1000).toLocaleString()}`,
      previewEn: `Coins: ${selfCoins.toLocaleString()} → ${(selfCoins + 1000).toLocaleString()}`,
      tone: 'from-amber-500 to-orange-500 text-slate-950',
      allowed: Boolean(onMutateSelf),
    },
    {
      key: 'xp_10000',
      label: 'GIVE 10000 XP',
      ar: 'منح +10,000 خبرة لحسابك',
      en: '+10,000 XP (Your Account)',
      previewAr: `XP: ${selfXp.toLocaleString()} ← ${(selfXp + 10000).toLocaleString()}`,
      previewEn: `XP: ${selfXp.toLocaleString()} → ${(selfXp + 10000).toLocaleString()}`,
      tone: 'from-purple-600 to-fuchsia-600 text-white',
      allowed: Boolean(onMutateSelf),
    },
    {
      key: 'max_level',
      label: 'MAX LEVEL',
      ar: 'أقصى مستوى (Lv.1000)',
      en: 'Set Max Level (1000)',
      previewAr: `المستوى: Lv.${selfLevel} ← Lv.1000`,
      previewEn: `Level: Lv.${selfLevel} → Lv.1000`,
      tone: 'from-blue-600 to-cyan-500 text-white',
      allowed: Boolean(onMutateSelf),
    },
    {
      key: 'unlock_skins',
      label: 'UNLOCK ALL SKINS',
      ar: 'فتح جميع السكنات لحسابك',
      en: 'Unlock All Skins',
      previewAr: `إضافة جميع السكنات إلى خزانتك`,
      previewEn: `Adds all skins to your locker`,
      tone: 'from-violet-600 to-indigo-600 text-white',
      allowed: Boolean(onMutateSelf),
    },
    {
      key: 'unlock_emotes',
      label: 'UNLOCK ALL EMOTES',
      ar: 'فتح جميع الرقصات لحسابك',
      en: 'Unlock All Emotes',
      previewAr: `إضافة جميع الرقصات إلى خزانتك`,
      previewEn: `Adds all emotes to your locker`,
      tone: 'from-pink-600 to-rose-500 text-white',
      allowed: Boolean(onMutateSelf),
    },
    {
      key: 'unlock_bp',
      label: 'UNLOCK BATTLE PASS',
      ar: 'فتح الباتل باس الكامل لحسابك',
      en: 'Unlock Premium BP + T100',
      previewAr: `تفعيل Premium Pass والوصول لـ Tier 100 مع جميع المكافآت`,
      previewEn: `Enable Premium Pass, Tier 100, and all rewards`,
      tone: 'from-emerald-500 to-teal-500 text-slate-950',
      allowed: Boolean(onMutateSelf),
    },
    {
      key: 'all_rewards',
      label: 'GIVE ALL REWARDS',
      ar: 'منح جميع المكافآت لحسابك',
      en: 'Grant Full Bundle',
      previewAr: 'فتح جميع السكنات والرقصات والمعدات والباتل باس + 1,000 عملة + 10,000 XP',
      previewEn: 'Unlocks all skins, emotes, gear, BP + 1,000 YOS + 10,000 XP',
      tone: 'from-yellow-400 via-amber-500 to-purple-600 text-slate-950',
      allowed: Boolean(onMutateSelf),
    },
  ] as const;

  const activePreview = quickDefs.find((d) => d.key === previewKey) || quickDefs[0];

  const runQuickCommand = (cmdKey: string) => {
    setQuickBusy(true);
    try {
      if (cmdKey === 'coins_1000') {
        runSelf({ type: 'coins', amount: 1000 });
      } else if (cmdKey === 'xp_10000') {
        runSelf({ type: 'xp', amount: 10000 });
      } else if (cmdKey === 'max_level') {
        runSelf({ type: 'level', level: 1000 });
      } else if (cmdKey === 'unlock_skins') {
        runSelf({ type: 'unlock_pack', pack: 'skins' });
      } else if (cmdKey === 'unlock_emotes') {
        runSelf({ type: 'unlock_pack', pack: 'emotes' });
      } else if (cmdKey === 'unlock_bp') {
        runSelf({ type: 'battlepass', unlockPremium: true, tier: 100, grantRewards: true });
      } else if (cmdKey === 'all_rewards') {
        runSelf({ type: 'unlock_pack', pack: 'all_rewards' });
      }
    } finally {
      setQuickBusy(false);
    }
  };

  const handleRestoreFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed?.algorithm !== 'AES-256-GCM' || !parsed?.ciphertext) {
          notify(lang === 'ar' ? 'ملف النسخة الاحتياطية غير صالح' : 'Invalid encrypted backup file', 'err');
          return;
        }
        setRestoreJson(parsed);
        setRestoreFilename(file.name);
        notify(lang === 'ar' ? `تم تحميل الملف: ${file.name}` : `Loaded backup: ${file.name}`);
      } catch {
        notify(lang === 'ar' ? 'تعذر قراءة ملف JSON' : 'Could not parse JSON file', 'err');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5 text-xs">
      {/* HERO TARGET SELECTOR BAR */}
      <div className="rounded-2xl bg-gradient-to-r from-[#1a0e36] via-[#0d1222] to-[#0c1d36] border border-purple-400/40 p-5 shadow-[0_14px_45px_rgba(88,28,135,0.28)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-purple-500 via-fuchsia-500 to-blue-500 flex items-center justify-center shadow-lg">
              <Zap className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="font-black text-base text-white tracking-wide flex items-center gap-2">
                <span>{lang === 'ar' ? 'أدوات فائقة — SUPER TOOLS' : 'SUPER TOOLS — EXTRA SUPER POWERS'}</span>
                <StatusBadge tone="purple" label="20 LIVE TOOLS" />
              </h2>
              <p className="text-[11px] text-purple-200/80">
                {lang === 'ar'
                  ? 'جميع الأدوات متصلة فعلياً بالخادم وقاعدة البيانات وتُوثق في سجل التدقيق غير القابل للتعديل.'
                  : 'All 20 powers execute directly on the server database with immutable Audit Log recording.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 bg-[#07090f]/80 p-1 rounded-xl border border-white/10">
            {(
              [
                ['all', lang === 'ar' ? 'الكل (20)' : 'All (20)'],
                ['economy', lang === 'ar' ? 'العملات والـ XP' : 'Economy & XP'],
                ['locker', lang === 'ar' ? 'الخزانة والعناصر' : 'Locker & Items'],
                ['competition', lang === 'ar' ? 'الرتب والحسابات' : 'Rank & Accounts'],
                ['world', lang === 'ar' ? 'السيرفر والمواسم' : 'World & Ops'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setCategory(id)}
                className={`px-3 py-1.5 rounded-lg font-bold transition ${
                  category === id ? 'bg-purple-600 text-white' : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Your Account Only — Live Snapshot (No username/player selector) */}
        <div className="flex flex-wrap items-center gap-3 px-4 py-3 rounded-xl bg-[#07090f]/80 border border-emerald-400/30 text-[11px]">
          <StatusBadge tone="emerald" label={lang === 'ar' ? 'حسابك الشخصي فقط' : 'YOUR ACCOUNT ONLY'} />
          <span className="text-amber-300 font-num font-bold">{selfCoins.toLocaleString()} YOS</span>
          <span className="text-purple-300 font-num font-bold">
            Lv.{selfLevel} ({selfXp.toLocaleString()} XP)
          </span>
          <span className="text-blue-300 font-bold uppercase">
            {(playerSave?.rankPoints ?? 0).toLocaleString()} RP
          </span>
          <span className="text-emerald-300 font-bold">
            BP: {playerSave?.hasPremiumPass ? 'VIP' : 'Free'} · T{selfBpTier}
          </span>
          <span className="text-slate-200">
            {lang === 'ar' ? 'العناصر المملوكة:' : 'Owned Items:'} {playerSave?.ownedCosmetics.length ?? 0}
          </span>
        </div>

        {/* 7 QUICK COMMAND BUTTONS + LIVE PRE-EXECUTION PREVIEW */}
        <div className="rounded-xl bg-[#07090f]/80 border border-purple-400/25 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-black text-white text-xs">
              <Zap className="w-4 h-4 text-amber-300" />
              <span>{lang === 'ar' ? 'أوامر سريعة فورية لحسابك' : 'Instant Quick Commands (Your Account)'}</span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-purple-200">
              <Eye className="w-3.5 h-3.5 text-cyan-300" />
              <span className="font-bold">{lang === 'ar' ? 'معاينة:' : 'Preview:'}</span>
              <span className="text-white">
                {lang === 'ar' ? activePreview.previewAr : activePreview.previewEn}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2">
            {quickDefs.map((cmd) => (
              <button
                key={cmd.key}
                disabled={quickBusy || !cmd.allowed}
                onMouseEnter={() => setPreviewKey(cmd.key)}
                onFocus={() => setPreviewKey(cmd.key)}
                onClick={() => runQuickCommand(cmd.key)}
                className={`px-2.5 py-2.5 rounded-xl bg-gradient-to-r ${cmd.tone} font-black text-[10px] tracking-wide shadow-lg hover:brightness-110 active:scale-[0.98] transition disabled:opacity-40`}
                title={lang === 'ar' ? cmd.ar : cmd.en}
              >
                {cmd.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* GRID OF ALL 20 SUPER TOOLS */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {/* 1. ADD / DEDUCT COINS */}
        {showCat('economy') && (
          <AdminCard
            title={`1. ${lang === 'ar' ? 'إضافة / خصم العملات (Y-Coins / V-Bucks)' : 'Add / Deduct Y-Coins'}`}
            right={<Coins className="w-4 h-4 text-amber-300" />}
          >
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="number"
                  value={coinAmount}
                  onChange={(e) => setCoinAmount(Number(e.target.value))}
                  className="flex-1 px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white font-num"
                />
                {[500, 2000, 10000].map((v) => (
                  <button
                    key={v}
                    onClick={() => setCoinAmount(v)}
                    className="px-2.5 py-2 rounded-lg bg-white/8 hover:bg-white/15 font-num font-bold text-[11px]"
                  >
                    +{v}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  disabled={!onMutateSelf}
                  onClick={() => runSelf({ type: 'coins', amount: Math.abs(coinAmount) })}
                  className="flex-1 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black disabled:opacity-40"
                >
                  + {lang === 'ar' ? 'إضافة عملات لحسابك' : 'Add to My Account'}
                </button>
                <button
                  disabled={!onMutateSelf}
                  onClick={() => runSelf({ type: 'coins', amount: -Math.abs(coinAmount) })}
                  className="px-4 py-2 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-white font-bold disabled:opacity-40"
                >
                  − {lang === 'ar' ? 'خصم' : 'Deduct'}
                </button>
              </div>
            </div>
          </AdminCard>
        )}

        {/* 2. GRANT XP */}
        {showCat('economy') && (
          <AdminCard
            title={`2. ${lang === 'ar' ? 'إضافة XP مباشرة' : 'Direct XP Grant'}`}
            right={<Sparkles className="w-4 h-4 text-purple-300" />}
          >
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="number"
                  value={xpAmount}
                  onChange={(e) => setXpAmount(Number(e.target.value))}
                  className="flex-1 px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white font-num"
                />
                {[1000, 10000, 50000].map((v) => (
                  <button
                    key={v}
                    onClick={() => setXpAmount(v)}
                    className="px-2 py-2 rounded-lg bg-white/8 hover:bg-white/15 font-num font-bold text-[11px]"
                  >
                    +{v >= 1000 ? `${v / 1000}K` : v}
                  </button>
                ))}
              </div>
              <button
                disabled={!onMutateSelf}
                onClick={() => runSelf({ type: 'xp', amount: Math.abs(xpAmount) })}
                className="w-full py-2 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white font-black disabled:opacity-40"
              >
                {lang === 'ar' ? 'تطبيق XP لحسابك الآن' : 'Apply XP to My Account'}
              </button>
            </div>
          </AdminCard>
        )}

        {/* 3. SET EXACT LEVEL */}
        {showCat('economy') && (
          <AdminCard
            title={`3. ${lang === 'ar' ? 'رفع / تحديد المستوى' : 'Set Exact Player Level'}`}
            right={<TrendingUp className="w-4 h-4 text-blue-300" />}
          >
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={levelVal}
                  onChange={(e) => setLevelVal(Number(e.target.value))}
                  className="flex-1 px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white font-num"
                />
                {[50, 100, 250].map((lv) => (
                  <button
                    key={lv}
                    onClick={() => setLevelVal(lv)}
                    className="px-2.5 py-2 rounded-lg bg-white/8 hover:bg-white/15 font-num font-bold text-[11px]"
                  >
                    Lv.{lv}
                  </button>
                ))}
              </div>
              <button
                disabled={!onMutateSelf}
                onClick={() => runSelf({ type: 'level', level: levelVal })}
                className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black disabled:opacity-40"
              >
                {lang === 'ar' ? 'رفع مستوى حسابك فوراً' : 'Set My Level Now'}
              </button>
            </div>
          </AdminCard>
        )}

        {/* 4. BATTLE PASS */}
        {showCat('economy') && (
          <AdminCard
            title={`4. ${lang === 'ar' ? 'فتح الباتل باس ومكافآته' : 'Battle Pass Unlock & Tiers'}`}
            right={<Ticket className="w-4 h-4 text-emerald-300" />}
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-slate-200 font-bold">
                  <input type="checkbox" checked={bpUnlockPremium} onChange={(e) => setBpUnlockPremium(e.target.checked)} />
                  {lang === 'ar' ? 'فتح Premium Pass' : 'Unlock Premium Pass'}
                </label>
                <label className="flex items-center gap-2 text-amber-200 font-bold">
                  <input type="checkbox" checked={bpGrantRewards} onChange={(e) => setBpGrantRewards(e.target.checked)} />
                  {lang === 'ar' ? 'منح المكافآت' : 'Auto Rewards'}
                </label>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-400">{lang === 'ar' ? 'المستوى (Tier):' : 'Tier:'}</span>
                <input
                  type="number"
                  min={1}
                  max={battlePass?.tiers.length || 100}
                  value={bpTier}
                  onChange={(e) => setBpTier(Number(e.target.value))}
                  className="flex-1 px-3 py-1.5 rounded-xl bg-[#07090f] border border-white/15 text-white font-num"
                />
              </div>
              <button
                disabled={!onMutateSelf}
                onClick={() =>
                  runSelf({
                    type: 'battlepass',
                    unlockPremium: bpUnlockPremium,
                    tier: bpTier,
                    grantRewards: bpGrantRewards,
                  })
                }
                className="w-full py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black disabled:opacity-40"
              >
                {lang === 'ar' ? 'تفعيل ومنح مستويات الباتل باس لحسابك' : 'Unlock & Grant Tiers'}
              </button>
            </div>
          </AdminCard>
        )}

        {/* 5. GRANT SKINS */}
        {showCat('locker') && (
          <AdminCard
            title={`5. ${lang === 'ar' ? 'إضافة سكنات وشخصيات' : 'Grant Skins & Characters'}`}
            right={<Crown className="w-4 h-4 text-purple-300" />}
          >
            <div className="space-y-3">
              <select
                value={skinId}
                onChange={(e) => setSkinId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
              >
                {SKIN_CATALOG.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s[lang]} ({s.id})
                  </option>
                ))}
              </select>
              <button
                disabled={!onMutateSelf}
                onClick={() => runSelf({ type: 'grant_item', itemId: skinId })}
                className="w-full py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-black disabled:opacity-40"
              >
                {lang === 'ar' ? 'منح السكن لخزانتك' : 'Grant Skin to My Locker'}
              </button>
            </div>
          </AdminCard>
        )}

        {/* 6. GRANT WEAPONS & WRAPS */}
        {showCat('locker') && (
          <AdminCard
            title={`6. ${lang === 'ar' ? 'إضافة أسلحة ومظاهرها' : 'Grant Weapons & Wraps'}`}
            right={<Crosshair className="w-4 h-4 text-cyan-300" />}
          >
            <div className="space-y-2.5">
              <div className="flex gap-2">
                <select
                  value={weaponId}
                  onChange={(e) => setWeaponId(e.target.value)}
                  className="flex-1 px-2.5 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
                >
                  {weapons.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name[lang]} ({w.rarity})
                    </option>
                  ))}
                </select>
                <button
                  disabled={!onMutateSelf}
                  onClick={() => runSelf({ type: 'grant_item', itemId: weaponId })}
                  className="px-3 py-2 rounded-xl bg-cyan-500 text-slate-950 font-black disabled:opacity-40"
                >
                  {lang === 'ar' ? 'سلاح' : 'Weapon'}
                </button>
              </div>
              <div className="flex gap-2">
                <select
                  value={wrapId}
                  onChange={(e) => setWrapId(e.target.value)}
                  className="flex-1 px-2.5 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
                >
                  {WRAP_CATALOG.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w[lang]}
                    </option>
                  ))}
                </select>
                <button
                  disabled={!onMutateSelf}
                  onClick={() => runSelf({ type: 'grant_item', itemId: wrapId })}
                  className="px-3 py-2 rounded-xl bg-amber-500 text-slate-950 font-black disabled:opacity-40"
                >
                  {lang === 'ar' ? 'مظهر' : 'Wrap'}
                </button>
              </div>
            </div>
          </AdminCard>
        )}

        {/* 7. GRANT EMOTES */}
        {showCat('locker') && (
          <AdminCard
            title={`7. ${lang === 'ar' ? 'إضافة رقصات واحتفالات' : 'Grant Emotes & Celebrations'}`}
            right={<Smile className="w-4 h-4 text-pink-300" />}
          >
            <div className="space-y-3">
              <select
                value={emoteId}
                onChange={(e) => setEmoteId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
              >
                {EMOTE_CATALOG.map((em) => (
                  <option key={em.id} value={em.id}>
                    {em[lang]} ({em.id})
                  </option>
                ))}
              </select>
              <button
                disabled={!onMutateSelf}
                onClick={() => runSelf({ type: 'grant_item', itemId: emoteId })}
                className="w-full py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-black disabled:opacity-40"
              >
                {lang === 'ar' ? 'منح الرقصة لحسابك' : 'Grant Emote to My Locker'}
              </button>
            </div>
          </AdminCard>
        )}

        {/* 8. GRANT GLIDERS / PICKAXES / BACKBLINGS */}
        {showCat('locker') && (
          <AdminCard
            title={`8. ${lang === 'ar' ? 'إضافة مظلات وفؤوس وشنط' : 'Gliders, Pickaxes & Back Bling'}`}
            right={<Wind className="w-4 h-4 text-sky-300" />}
          >
            <div className="space-y-3">
              <select
                value={gearIdx}
                onChange={(e) => setGearIdx(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
              >
                {MOBILITY_GEAR_CATALOG.map((g, idx) => (
                  <option key={g.id} value={idx}>
                    [{g.type.toUpperCase()}] {g[lang]}
                  </option>
                ))}
              </select>
              <button
                disabled={!onMutateSelf}
                onClick={() => {
                  const item = MOBILITY_GEAR_CATALOG[gearIdx];
                  if (item) runSelf({ type: 'grant_item', itemId: item.id });
                }}
                className="w-full py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black disabled:opacity-40"
              >
                {lang === 'ar' ? 'منح لخزانتك' : 'Grant to My Locker'}
              </button>
            </div>
          </AdminCard>
        )}

        {/* 9. GRANT ANY CUSTOM LOCKER ITEM */}
        {showCat('locker') && (
          <AdminCard
            title={`9. ${lang === 'ar' ? 'إضافة أي عنصر مخصص للخزانة' : 'Grant Custom Locker Item'}`}
            right={<PackagePlus className="w-4 h-4 text-indigo-300" />}
          >
            <div className="space-y-3">
              <input
                value={customItemId}
                onChange={(e) => setCustomItemId(e.target.value)}
                placeholder="item_custom_id"
                className="w-full px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white font-mono"
              />
              <button
                disabled={!onMutateSelf}
                onClick={() => {
                  if (!customItemId.trim()) return;
                  runSelf({ type: 'grant_item', itemId: customItemId.trim() });
                }}
                className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black disabled:opacity-40"
              >
                {lang === 'ar' ? 'إضافة لخزانتك' : 'Add to My Locker'}
              </button>
            </div>
          </AdminCard>
        )}

        {/* 10. COMPLETE QUESTS */}
        {showCat('competition') && (
          <AdminCard
            title={`10. ${lang === 'ar' ? 'إكمال المهام اليومية والأسبوعية' : 'Complete Daily / Weekly Quests'}`}
            right={<CheckCircle2 className="w-4 h-4 text-emerald-300" />}
          >
            <div className="space-y-3">
              <select
                value={questCat}
                onChange={(e) => setQuestCat(e.target.value as typeof questCat)}
                className="w-full px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
              >
                <option value="daily">{lang === 'ar' ? 'المهام اليومية' : 'Daily Quests'}</option>
                <option value="weekly">{lang === 'ar' ? 'المهام الأسبوعية' : 'Weekly Quests'}</option>
                <option value="all">{lang === 'ar' ? 'جميع المهام المفعلة' : 'All Active Quests'}</option>
              </select>
              <button
                disabled={!onMutateSelf}
                onClick={() => runSelf({ type: 'complete_quests', category: questCat })}
                className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black disabled:opacity-40"
              >
                {lang === 'ar' ? 'إكمال وصرف المكافآت لحسابك' : 'Complete & Credit My Account'}
              </button>
            </div>
          </AdminCard>
        )}

        {/* 11. RANK CONTROL */}
        {showCat('competition') && (
          <AdminCard
            title={`11. ${lang === 'ar' ? 'تغيير رتبة اللاعب ونقاطه' : 'Set Rank Tier & Points'}`}
            right={<Trophy className="w-4 h-4 text-yellow-300" />}
          >
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={rankTier}
                  onChange={(e) => setRankTier(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white uppercase"
                >
                  {RANK_TIERS.map((rt) => (
                    <option key={rt} value={rt}>
                      {rt}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  value={rankPoints}
                  onChange={(e) => setRankPoints(Number(e.target.value))}
                  className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white font-num"
                />
              </div>
              <button
                disabled={!onMutateSelf}
                onClick={() => runSelf({ type: 'rank', rankPoints })}
                className="w-full py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-black disabled:opacity-40"
              >
                {lang === 'ar' ? 'تحديث نقاط تصنيف حسابك' : 'Update My Rank Points'}
              </button>
            </div>
          </AdminCard>
        )}

        {/* 12. ACCOUNT PROTECTION NOTE (Self-account only — no other-player ban/target) */}
        {showCat('competition') && (
          <AdminCard
            title={`12. ${lang === 'ar' ? 'حماية الحساب الشخصي' : 'Personal Account Mode'}`}
            right={<ShieldAlert className="w-4 h-4 text-emerald-400" />}
          >
            <p className="text-[11px] text-slate-300 leading-relaxed">
              {lang === 'ar'
                ? 'تم ضبط الأدوات لإضافة العملات والعناصر والمكافآت مباشرة إلى حسابك الشخصي فقط بدون اختيار أسماء مستخدمين آخرين.'
                : 'Super Tools are locked to grant coins, items, and rewards directly to your own account without selecting other usernames.'}
            </p>
          </AdminCard>
        )}

        {/* 13. EDIT PLAYER STATS */}
        {showCat('competition') && (
          <AdminCard
            title={`13. ${lang === 'ar' ? 'تعديل الإحصائيات' : 'Modify Player Statistics'}`}
            right={<BarChart3 className="w-4 h-4 text-blue-300" />}
          >
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-0.5">
                  <span className="text-[10px] text-slate-400">{lang === 'ar' ? 'المباريات' : 'Matches'}</span>
                  <input type="number" value={statMatches} onChange={(e) => setStatMatches(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white font-num" />
                </label>
                <label className="space-y-0.5">
                  <span className="text-[10px] text-slate-400">{lang === 'ar' ? 'الانتصارات' : 'Wins'}</span>
                  <input type="number" value={statWins} onChange={(e) => setStatWins(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white font-num" />
                </label>
                <label className="space-y-0.5">
                  <span className="text-[10px] text-slate-400">{lang === 'ar' ? 'الإقصاءات' : 'Eliminations'}</span>
                  <input type="number" value={statElims} onChange={(e) => setStatElims(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white font-num" />
                </label>
                <label className="space-y-0.5">
                  <span className="text-[10px] text-slate-400">{lang === 'ar' ? 'إصابات الرأس' : 'Headshots'}</span>
                  <input type="number" value={statHs} onChange={(e) => setStatHs(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white font-num" />
                </label>
              </div>
              <button
                disabled={!onMutateSelf}
                onClick={() =>
                  runSelf({
                    type: 'stats',
                    matchesPlayed: statMatches,
                    wins: statWins,
                    eliminations: statElims,
                    headshots: statHs,
                  })
                }
                className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black disabled:opacity-40"
              >
                {lang === 'ar' ? 'حفظ إحصائيات حسابك' : 'Save My Stats'}
              </button>
            </div>
          </AdminCard>
        )}

        {/* 14. GIFT TO YOUR ACCOUNT ONLY */}
        {showCat('economy') && (
          <AdminCard
            title={`14. ${lang === 'ar' ? 'إرسال هدية إلى حسابك' : 'Send Gift to My Account'}`}
            right={<Gift className="w-4 h-4 text-amber-300" />}
          >
            <div className="space-y-2">
              <input value={giftTitle} onChange={(e) => setGiftTitle(e.target.value)} placeholder="Gift Title" className="w-full px-2.5 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white" />
              <div className="grid grid-cols-3 gap-2">
                <input type="number" value={giftCoins} onChange={(e) => setGiftCoins(Number(e.target.value))} placeholder="YOS" className="px-2 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white font-num" />
                <input type="number" value={giftXp} onChange={(e) => setGiftXp(Number(e.target.value))} placeholder="XP" className="px-2 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white font-num" />
                <input value={giftItemId} onChange={(e) => setGiftItemId(e.target.value)} placeholder="item_id (opt)" className="px-2 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white font-mono text-[11px]" />
              </div>
              <button
                disabled={!onMutateSelf}
                onClick={() =>
                  runSelf({
                    type: 'gift',
                    coins: giftCoins,
                    xp: giftXp,
                    itemId: giftItemId.trim() || undefined,
                    title: giftTitle,
                  })
                }
                className="w-full py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black disabled:opacity-40"
              >
                {lang === 'ar' ? 'إرسال الهدية لحسابك' : 'Send Gift to My Account'}
              </button>
            </div>
          </AdminCard>
        )}

        {/* 15. QUICK SHOP OFFER */}
        {showCat('world') && (
          <AdminCard
            title={`15. ${lang === 'ar' ? 'إضافة عرض سريع للمتجر' : 'Quick Shop Item & Offer'}`}
            right={<ShoppingBag className="w-4 h-4 text-purple-300" />}
          >
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <input value={shopNameAr} onChange={(e) => setShopNameAr(e.target.value)} placeholder="الاسم..." className="px-2.5 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white" />
                <input value={shopNameEn} onChange={(e) => setShopNameEn(e.target.value)} placeholder="Item Name..." className="px-2.5 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input type="number" value={shopPrice} onChange={(e) => setShopPrice(Number(e.target.value))} placeholder="YOS" className="px-2 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white font-num" />
                <input type="number" value={shopDiscount} onChange={(e) => setShopDiscount(Number(e.target.value))} placeholder="% Off" className="px-2 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white font-num" />
                <select value={shopRarity} onChange={(e) => setShopRarity(e.target.value as typeof shopRarity)} className="px-2 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white">
                  <option value="rare">Rare</option>
                  <option value="epic">Epic</option>
                  <option value="legendary">Legendary</option>
                  <option value="mythic">Mythic</option>
                </select>
              </div>
              <button
                disabled={!canShop}
                onClick={async () => {
                  if (!shopNameAr.trim() && !shopNameEn.trim()) {
                    notify(lang === 'ar' ? 'أدخل اسم العرض' : 'Enter offer name', 'err');
                    return;
                  }
                  try {
                    await adminApi.createShopItem({
                      name: { ar: shopNameAr || shopNameEn, en: shopNameEn || shopNameAr },
                      price: shopPrice,
                      discountPercent: shopDiscount,
                      rarity: shopRarity,
                      offerType: 'special',
                      visible: true,
                    });
                    setShopNameAr('');
                    setShopNameEn('');
                    notify(lang === 'ar' ? 'تم نشر العرض بالمتجر' : 'Shop offer published');
                  } catch (e) {
                    notify(e instanceof Error ? e.message : 'Failed', 'err');
                  }
                }}
                className="w-full py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-black disabled:opacity-40"
              >
                {lang === 'ar' ? 'نشر عرض خاص' : 'Publish Offer'}
              </button>
            </div>
          </AdminCard>
        )}

        {/* 16. SEASON CONTROL */}
        {showCat('world') && (
          <AdminCard
            title={`16. ${lang === 'ar' ? `إدارة المواسم (الموسم ${battlePass?.seasonNumber ?? 1})` : `Season Manager (S${battlePass?.seasonNumber ?? 1})`}`}
            subtitle={battlePass ? `${battlePass.startDate} → ${battlePass.endDate}` : ''}
            right={<CalendarPlus className="w-4 h-4 text-cyan-300" />}
          >
            <div className="space-y-2.5">
              <div className="flex gap-2">
                <input type="number" min={1} max={180} value={extendDays} onChange={(e) => setExtendDays(Number(e.target.value))} className="w-24 px-2.5 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white font-num" />
                <button
                  disabled={!canBp}
                  onClick={() =>
                    askConfirm({
                      title: lang === 'ar' ? `تمديد الموسم ${extendDays} يوماً` : `Extend Season by ${extendDays} Days`,
                      description: `Season ${battlePass?.seasonNumber ?? 1}`,
                      requireReason: true,
                      onConfirm: async (reason) => {
                        const r = await adminApi.superSeason({
                          action: 'extend',
                          extendDays,
                          reason,
                          confirmAction: true,
                        });
                        setBattlePass(r.battlePass);
                        notify(lang === 'ar' ? `تم التمديد حتى ${r.battlePass.endDate}` : `Extended to ${r.battlePass.endDate}`);
                      },
                    })
                  }
                  className="flex-1 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-black"
                >
                  {lang === 'ar' ? 'تمديد الموسم' : 'Extend Days'}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input value={newSeasonAr} onChange={(e) => setNewSeasonAr(e.target.value)} placeholder="اسم الموسم الجديد..." className="px-2 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white" />
                <input value={newSeasonEn} onChange={(e) => setNewSeasonEn(e.target.value)} placeholder="New Season Title..." className="px-2 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white" />
              </div>
              <button
                disabled={!canBp}
                onClick={() =>
                  askConfirm({
                    title: lang === 'ar' ? 'إطلاق موسم جديد بالكامل' : 'Launch Brand New Season',
                    description: lang === 'ar' ? 'سيتم زيادة رقم الموسم وتصفير مستوى الباتل باس للاعبين.' : 'Increments season number and resets Battle Pass tier to 1.',
                    requireReason: true,
                    danger: true,
                    onConfirm: async (reason) => {
                      const r = await adminApi.superSeason({
                        action: 'new_season',
                        titleAr: newSeasonAr || undefined,
                        titleEn: newSeasonEn || undefined,
                        reason,
                        confirmAction: true,
                      });
                      setBattlePass(r.battlePass);
                      notify(lang === 'ar' ? `بدأ الموسم ${r.battlePass.seasonNumber}!` : `Season ${r.battlePass.seasonNumber} launched!`);
                    },
                  })
                }
                className="w-full py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-purple-600 text-white font-black disabled:opacity-40"
              >
                {lang === 'ar' ? 'بدء موسم جديد' : 'Start New Season'}
              </button>
            </div>
          </AdminCard>
        )}

        {/* 17. CREATE PRIVATE MATCH */}
        {showCat('world') && (
          <AdminCard
            title={`17. ${lang === 'ar' ? 'إنشاء مباراة خاصة (Custom Room)' : 'Create Private Match Room'}`}
            right={<Swords className="w-4 h-4 text-purple-300" />}
          >
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <input value={roomCode} onChange={(e) => setRoomCode(e.target.value.toUpperCase())} placeholder="ROOM-CODE (auto)" className="px-2.5 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white font-mono" />
                <select value={matchModeId} onChange={(e) => setMatchModeId(e.target.value)} className="px-2 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white">
                  <option value="ltm">Private / LTM</option>
                  <option value="solo">Solo</option>
                  <option value="duo">Duo</option>
                  <option value="squad">Squad</option>
                  <option value="zero_build">Zero Build</option>
                  <option value="ranked">Ranked</option>
                  <option value="tdm">TDM</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <input type="number" min={2} max={100} value={matchMaxPlayers} onChange={(e) => setMatchMaxPlayers(Number(e.target.value))} className="w-20 px-2 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white font-num" />
                <input type="number" step="0.1" min={0.5} max={4} value={matchStormMult} onChange={(e) => setMatchStormMult(Number(e.target.value))} className="w-20 px-2 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white font-num" title="Storm Speed ×" />
                <label className="flex items-center gap-1.5 text-slate-300 ms-auto">
                  <input type="checkbox" checked={matchBuildEnabled} onChange={(e) => setMatchBuildEnabled(e.target.checked)} />
                  {lang === 'ar' ? 'بناء' : 'Build'}
                </label>
              </div>
              <button
                disabled={!canMatches}
                onClick={async () => {
                  try {
                    const r = await adminApi.superCreatePrivateMatch({
                      roomCode: roomCode || undefined,
                      modeId: matchModeId,
                      maxPlayers: matchMaxPlayers,
                      buildEnabled: matchBuildEnabled,
                      mapId: maps[0]?.id,
                      stormSpeedMult: matchStormMult,
                      reason: reasonOrDefault('Created private custom room'),
                    });
                    setMatches((prev) => [r.match, ...prev]);
                    setRoomCode('');
                    refreshLogs();
                    notify(
                      lang === 'ar'
                        ? `تم إنشاء الغرفة الخاصة: ${r.match.matchSettings?.roomCode}`
                        : `Private Room Ready: ${r.match.matchSettings?.roomCode}`,
                    );
                  } catch (e) {
                    notify(e instanceof Error ? e.message : 'Failed', 'err');
                  }
                }}
                className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black disabled:opacity-40"
              >
                {lang === 'ar' ? 'إنشاء الغرفة الخاصة' : 'Create Room'}
              </button>

              {matches.length > 0 && (
                <div className="max-h-28 overflow-y-auto yos-scroll space-y-1 pt-1">
                  {matches.slice(0, 4).map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#07090f] border border-white/10 text-[10px]"
                    >
                      <span className="truncate text-slate-200 font-mono">
                        {m.matchSettings?.roomCode || m.id.slice(0, 8)} · {m.modeId} · {m.status}
                      </span>
                      {m.status === 'active' && canMatches && (
                        <button
                          onClick={() =>
                            askConfirm({
                              title: lang === 'ar' ? 'إنهاء المباراة' : 'Force End Match',
                              description: m.matchSettings?.roomCode || m.id,
                              requireReason: true,
                              danger: true,
                              onConfirm: async (reason) => {
                                const r = await adminApi.matchAction(m.id, 'force_end', reason);
                                setMatches((prev) => prev.map((x) => (x.id === r.match.id ? r.match : x)));
                                refreshLogs();
                                notify(lang === 'ar' ? 'تم إنهاء المباراة' : 'Match ended');
                              },
                            })
                          }
                          className="text-rose-300 hover:text-rose-200 flex items-center gap-0.5 shrink-0 font-bold"
                        >
                          <StopCircle className="w-3 h-3" />
                          {lang === 'ar' ? 'إنهاء' : 'End'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </AdminCard>
        )}

        {/* 18. INSTANT GLOBAL BROADCAST */}
        {showCat('world') && (
          <AdminCard
            title={`18. ${lang === 'ar' ? 'إرسال إعلان فوري للجميع' : 'Global Instant Broadcast'}`}
            right={<Megaphone className="w-4 h-4 text-amber-300" />}
          >
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <input value={bcastTitleAr} onChange={(e) => setBcastTitleAr(e.target.value)} placeholder="العنوان بالعربية..." className="px-2.5 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white" />
                <input value={bcastTitleEn} onChange={(e) => setBcastTitleEn(e.target.value)} placeholder="Headline (EN)..." className="px-2.5 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white" />
              </div>
              <input value={bcastBodyAr} onChange={(e) => setBcastBodyAr(e.target.value)} placeholder="نص الرسالة لجميع اللاعبين..." className="w-full px-2.5 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white" />
              <input value={bcastBodyEn} onChange={(e) => setBcastBodyEn(e.target.value)} placeholder="Broadcast body (EN)..." className="w-full px-2.5 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white" />
              <button
                disabled={!canAnn}
                onClick={async () => {
                  try {
                    await adminApi.superBroadcast({
                      titleAr: bcastTitleAr,
                      titleEn: bcastTitleEn,
                      bodyAr: bcastBodyAr,
                      bodyEn: bcastBodyEn,
                      reason: reasonOrDefault('Global instant broadcast'),
                    });
                    setBcastTitleAr('');
                    setBcastTitleEn('');
                    setBcastBodyAr('');
                    setBcastBodyEn('');
                    notify(lang === 'ar' ? 'تم إرسال الإعلان الفوري للجميع!' : 'Broadcast pushed live to all players!');
                  } catch (e) {
                    notify(e instanceof Error ? e.message : 'Failed', 'err');
                  }
                }}
                className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black flex items-center justify-center gap-1.5 disabled:opacity-40"
              >
                <BellRing className="w-4 h-4" />
                {lang === 'ar' ? 'بث الآن للجميع' : 'Broadcast Now'}
              </button>
            </div>
          </AdminCard>
        )}

        {/* 19. MAINTENANCE MODE SWITCH */}
        {showCat('world') && (
          <AdminCard
            title={`19. ${lang === 'ar' ? 'وضع الصيانة الفوري' : 'Global Maintenance Switch'}`}
            right={
              <StatusBadge
                tone={maintenanceMode ? 'rose' : 'emerald'}
                label={maintenanceMode ? 'MAINTENANCE ON' : 'SERVERS LIVE'}
              />
            }
          >
            <div className="space-y-2.5">
              <input value={maintMsgAr} onChange={(e) => setMaintMsgAr(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white" />
              <input value={maintMsgEn} onChange={(e) => setMaintMsgEn(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg bg-[#07090f] border border-white/15 text-white" />
              <button
                disabled={!isSuper}
                onClick={() =>
                  askConfirm({
                    title: maintenanceMode
                      ? lang === 'ar' ? 'إنهاء وضع الصيانة وتشغيل اللعبة' : 'Disable Maintenance Mode'
                      : lang === 'ar' ? 'تفعيل وضع الصيانة وإيقاف دخول المباريات' : 'Enable Maintenance Mode',
                    description: maintenanceMode ? maintMsgEn : `${maintMsgAr} / ${maintMsgEn}`,
                    requireReason: true,
                    danger: !maintenanceMode,
                    onConfirm: async (reason) => {
                      const r = await adminApi.superMaintenance({
                        enabled: !maintenanceMode,
                        messageAr: maintMsgAr,
                        messageEn: maintMsgEn,
                        reason,
                        confirmAction: true,
                      });
                      setMaintenanceMode(r.maintenanceMode);
                      notify(
                        r.maintenanceMode
                          ? lang === 'ar' ? 'تم تفعيل وضع الصيانة' : 'Maintenance ON'
                          : lang === 'ar' ? 'تم إعادة تشغيل اللعبة' : 'Game LIVE',
                      );
                    },
                  })
                }
                className={`w-full py-2 rounded-xl font-black flex items-center justify-center gap-1.5 disabled:opacity-40 ${
                  maintenanceMode ? 'bg-emerald-500 text-slate-950' : 'bg-rose-600 text-white'
                }`}
              >
                <Power className="w-4 h-4" />
                {maintenanceMode
                  ? lang === 'ar' ? 'إيقاف الصيانة (إعادة للعمل)' : 'Turn OFF Maintenance'
                  : lang === 'ar' ? 'تشغيل وضع الصيانة' : 'Turn ON Maintenance'}
              </button>
            </div>
          </AdminCard>
        )}

        {/* 20. BACKUP & RESTORE */}
        {showCat('world') && (
          <AdminCard
            title={`20. ${lang === 'ar' ? 'النسخ الاحتياطي والاستعادة المشفرة' : 'Encrypted Backup & Restore'}`}
            subtitle="AES-256-GCM"
            right={<DatabaseBackup className="w-4 h-4 text-emerald-300" />}
          >
            <div className="space-y-2.5">
              <button
                disabled={!isSuper}
                onClick={async () => {
                  try {
                    const enc = await adminApi.downloadEncryptedBackup();
                    const blob = new Blob([JSON.stringify(enc, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `yosbros-backup-aes256gcm-${new Date().toISOString().slice(0, 10)}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                    notify(lang === 'ar' ? 'تم حفظ النسخة الاحتياطية المشفرة' : 'Encrypted backup saved');
                  } catch (e) {
                    notify(e instanceof Error ? e.message : 'Backup failed', 'err');
                  }
                }}
                className="w-full py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 font-bold hover:bg-emerald-500/30 disabled:opacity-40"
              >
                {lang === 'ar' ? 'حفظ نسخة احتياطية الآن' : 'Save Encrypted Snapshot'}
              </button>

              <label className="w-full py-2 px-3 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 font-bold flex items-center justify-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4 text-blue-300" />
                <span className="truncate">
                  {restoreFilename || (lang === 'ar' ? 'اختيار ملف نسخة احتياطية (.json)' : 'Choose Backup File (.json)')}
                </span>
                <input
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => handleRestoreFile(e.target.files?.[0])}
                />
              </label>

              <button
                disabled={!isSuper || !restoreJson}
                onClick={() => {
                  if (!restoreJson) return;
                  askConfirm({
                    title: lang === 'ar' ? 'استعادة قاعدة البيانات بالكامل' : 'Restore Database Snapshot',
                    description:
                      lang === 'ar'
                        ? 'سيتم استبدال البيانات الحالية بمحتوى النسخة الاحتياطية مع الاحتفاظ بسجل التدقيق.'
                        : 'Replaces current database with snapshot contents while preserving immutable audit logs.',
                    requireReason: true,
                    requirePassword: true,
                    danger: true,
                    onConfirm: async (reason, pwd) => {
                      const r = await adminApi.restoreEncryptedBackup(restoreJson, reason, pwd);
                      setRestoreJson(null);
                      setRestoreFilename('');
                      await loadContext();
                      notify(
                        lang === 'ar'
                          ? `تمت الاستعادة بنجاح (${r.playersCount} لاعب)`
                          : `Restored snapshot (${r.playersCount} players)`,
                      );
                    },
                  });
                }}
                className="w-full py-2 rounded-xl bg-rose-600/85 hover:bg-rose-600 text-white font-black flex items-center justify-center gap-1.5 disabled:opacity-40"
              >
                <Lock className="w-3.5 h-3.5" />
                {lang === 'ar' ? 'استعادة البيانات (Super Admin)' : 'Restore Snapshot'}
              </button>
            </div>
          </AdminCard>
        )}
      </div>

      {/* LIVE OPERATIONS AUDIT LOG */}
      {canAudit && (
        <AdminCard
          title={lang === 'ar' ? 'سجل جميع عمليات أدوات التحكم (مباشر من قاعدة البيانات)' : 'Live Super Tools Operation Log'}
          subtitle={lang === 'ar' ? 'يُسجل المدير واللاعب والسبب والقيمة السابقة والجديدة' : 'Tracks actor, target, reason, before & after values'}
          right={
            <div className="flex items-center gap-2">
              <div className="relative">
                <input
                  value={logQuery}
                  onChange={(e) => setLogQuery(e.target.value)}
                  placeholder={lang === 'ar' ? 'فلترة السجل...' : 'Filter logs...'}
                  className="px-2.5 py-1 rounded-lg bg-[#07090f] border border-white/15 text-white text-[11px] w-36"
                />
              </div>
              <button
                onClick={refreshLogs}
                className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-slate-200"
                title={lang === 'ar' ? 'تحديث' : 'Refresh'}
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          }
        >
          <div className="overflow-x-auto max-h-72 overflow-y-auto yos-scroll">
            <table className="w-full text-[11px] text-start border-collapse">
              <thead className="sticky top-0 bg-[#0d111a] text-slate-400 border-b border-white/10">
                <tr>
                  <th className="py-2 px-2 text-start">{lang === 'ar' ? 'المدير' : 'Admin'}</th>
                  <th className="py-2 px-2 text-start">{lang === 'ar' ? 'العملية' : 'Action'}</th>
                  <th className="py-2 px-2 text-start">{lang === 'ar' ? 'الهدف' : 'Target'}</th>
                  <th className="py-2 px-2 text-start">{lang === 'ar' ? 'السابق ← الجديد' : 'Before → After'}</th>
                  <th className="py-2 px-2 text-start">{lang === 'ar' ? 'السبب' : 'Reason'}</th>
                  <th className="py-2 px-2 text-start">{lang === 'ar' ? 'الوقت' : 'Time'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-white/5">
                    <td className="py-1.5 px-2 font-bold text-purple-300 whitespace-nowrap">{log.actorUsername}</td>
                    <td className="py-1.5 px-2 font-mono text-cyan-300 whitespace-nowrap">{log.action}</td>
                    <td className="py-1.5 px-2 text-white whitespace-nowrap">{log.targetAccount}</td>
                    <td className="py-1.5 px-2 font-mono text-[10px] text-slate-300">
                      <span className="text-rose-300">{log.beforeValue}</span> →{' '}
                      <span className="text-emerald-300">{log.afterValue}</span>
                    </td>
                    <td className="py-1.5 px-2 text-slate-300">{log.reason}</td>
                    <td className="py-1.5 px-2 font-mono text-[10px] text-slate-400 whitespace-nowrap">
                      {log.timestamp.slice(0, 19).replace('T', ' ')}
                    </td>
                  </tr>
                ))}
                {auditLogs.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-400">
                      <History className="w-4 h-4 mx-auto mb-1 opacity-60" />
                      {lang === 'ar' ? 'لا توجد عمليات مسجلة مطابقة' : 'No matching audit entries'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </AdminCard>
      )}

      {showCat('world') && (
        <AdminCard
          title={lang === 'ar' ? 'YOSBROS PRO BUILDER — تحكم الإدارة' : 'YOSBROS PRO BUILDER — Admin Control'}
          subtitle={
            lang === 'ar'
              ? 'تشغيل/إيقاف النظام عالمياً، ضبط سقف سرعة البناء والتعديل، والسماح بالكومبو في المباريات العامة'
              : 'Global ON/OFF toggle, max build/edit speed caps, public combo allowance, and training boost'
          }
          className="border-red-500/40"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <button
              type="button"
              onClick={() => updatePbPolicy({ globalEnabled: !pbPolicy.globalEnabled })}
              className={`px-3 py-2.5 rounded-xl border flex items-center justify-between font-bold ${
                pbPolicy.globalEnabled
                  ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                  : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
              }`}
            >
              <span>{lang === 'ar' ? 'تشغيل النظام بالكامل' : 'Global Pro Builder'}</span>
              <span className="font-black">{pbPolicy.globalEnabled ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => updatePbPolicy({ allowCombosInPublic: !pbPolicy.allowCombosInPublic })}
              className={`px-3 py-2.5 rounded-xl border flex items-center justify-between font-bold ${
                pbPolicy.allowCombosInPublic
                  ? 'bg-cyan-500/20 border-cyan-400/45 text-cyan-200'
                  : 'bg-white/5 border-white/15 text-slate-300'
              }`}
            >
              <span>{lang === 'ar' ? 'السماح بالكومبو في العام' : 'Allow Combos in Public'}</span>
              <span className="font-black">{pbPolicy.allowCombosInPublic ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => updatePbPolicy({ trainingBoost: !pbPolicy.trainingBoost })}
              className={`px-3 py-2.5 rounded-xl border flex items-center justify-between font-bold ${
                pbPolicy.trainingBoost
                  ? 'bg-amber-500/20 border-amber-400/45 text-amber-200'
                  : 'bg-white/5 border-white/15 text-slate-300'
              }`}
            >
              <span>{lang === 'ar' ? 'تعزيز السرعة في التدريب' : 'Training Speed Boost'}</span>
              <span className="font-black">{pbPolicy.trainingBoost ? 'ON' : 'OFF'}</span>
            </button>

            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 space-y-2">
              <label className="block space-y-1">
                <div className="flex justify-between text-[11px] font-bold">
                  <span className="text-red-200">{lang === 'ar' ? 'سقف سرعة البناء' : 'Max Build Speed'}</span>
                  <span className="font-num text-amber-300">{pbPolicy.maxBuildSpeed} / 5</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={pbPolicy.maxBuildSpeed}
                  onChange={(e) => updatePbPolicy({ maxBuildSpeed: Number(e.target.value) })}
                  className="w-full accent-red-500"
                />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-[11px] font-bold">
                  <span className="text-cyan-200">{lang === 'ar' ? 'سقف سرعة التعديل' : 'Max Edit Speed'}</span>
                  <span className="font-num text-cyan-300">{pbPolicy.maxEditSpeed} / 5</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={pbPolicy.maxEditSpeed}
                  onChange={(e) => updatePbPolicy({ maxEditSpeed: Number(e.target.value) })}
                  className="w-full accent-cyan-400"
                />
              </label>
            </div>
          </div>
        </AdminCard>
      )}

      {!isSuper && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/25 text-amber-200 flex items-center gap-2 text-[11px]">
          <Award className="w-4 h-4 shrink-0" />
          <span>
            {lang === 'ar'
              ? 'بعض الأدوات الحساسة (وضع الصيانة والاستعادة) متاحة لحساب SUPER_ADMIN فقط.'
              : 'Critical infrastructure actions (Maintenance & Restore) require SUPER_ADMIN role.'}
          </span>
        </div>
      )}
    </div>
  );
};
