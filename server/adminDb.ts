import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AdminAuditEntry,
  AdminBattlePassTier,
  AdminDatabase,
  StaffAccount,
  StaffRole,
} from './adminTypes.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'admin-db.json');

export const ROLE_PERMISSIONS: Record<StaffRole, string[]> = {
  SUPER_ADMIN: ['*'],
  ADMIN: [
    'dashboard.read',
    'players.read',
    'players.write',
    'players.moderate',
    'xp.read',
    'xp.write',
    'battlepass.read',
    'battlepass.write',
    'shop.read',
    'shop.write',
    'weapons.read',
    'weapons.write',
    'maps.read',
    'maps.write',
    'modes.read',
    'modes.write',
    'quests.read',
    'quests.write',
    'ranked.read',
    'ranked.write',
    'matches.read',
    'matches.write',
    'squad.read',
    'squad.write',
    'events.read',
    'events.write',
    'anticheat.read',
    'anticheat.write',
    'announcements.read',
    'announcements.write',
    'support.read',
    'support.write',
    'servers.read',
    'audit.read',
    'reports.export',
  ],
  MODERATOR: [
    'dashboard.read',
    'players.read',
    'players.moderate',
    'matches.read',
    'squad.read',
    'squad.write',
    'anticheat.read',
    'anticheat.write',
    'support.read',
    'support.write',
    'audit.read',
  ],
  SUPPORT: [
    'dashboard.read',
    'players.read',
    'squad.read',
    'support.read',
    'support.write',
    'announcements.read',
    'audit.read',
  ],
  CONTENT_MANAGER: [
    'dashboard.read',
    'battlepass.read',
    'battlepass.write',
    'shop.read',
    'shop.write',
    'weapons.read',
    'weapons.write',
    'maps.read',
    'maps.write',
    'modes.read',
    'modes.write',
    'quests.read',
    'quests.write',
    'events.read',
    'events.write',
    'announcements.read',
    'announcements.write',
    'audit.read',
  ],
  ANALYST: [
    'dashboard.read',
    'players.read',
    'xp.read',
    'ranked.read',
    'matches.read',
    'anticheat.read',
    'servers.read',
    'audit.read',
    'reports.export',
  ],
};

export function getEffectivePermissions(staff: StaffAccount): string[] {
  if (staff.role === 'SUPER_ADMIN') return ['*'];
  const base = new Set([...(ROLE_PERMISSIONS[staff.role] ?? []), ...staff.customPermissions]);
  for (const r of staff.revokedPermissions) {
    base.delete(r);
  }
  return Array.from(base);
}

export function hasPermission(staff: StaffAccount, permission: string): boolean {
  const perms = getEffectivePermissions(staff);
  return perms.includes('*') || perms.includes(permission);
}

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generateBase32Secret(bytes = 20): string {
  const buf = crypto.randomBytes(bytes);
  let out = '';
  for (let i = 0; i < buf.length; i++) {
    out += BASE32_ALPHABET[buf[i] % 32];
  }
  return out;
}

function decodeBase32(secret: string): Buffer {
  const clean = secret.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = '';
  for (const ch of clean) {
    const val = BASE32_ALPHABET.indexOf(ch);
    if (val >= 0) bits += val.toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }
  return Buffer.from(bytes);
}

export function generateTotpCode(secret: string, stepOffset = 0): string {
  const key = decodeBase32(secret);
  const counter = Math.floor(Date.now() / 1000 / 30) + stepOffset;
  const msg = Buffer.alloc(8);
  msg.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  msg.writeUInt32BE(counter >>> 0, 4);
  const hmac = crypto.createHmac('sha1', key).update(msg).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1000000).padStart(6, '0');
}

export function verifyTotpCode(secret: string, candidate: string): boolean {
  const clean = candidate.replace(/\D/g, '');
  if (clean.length !== 6) return false;
  for (const offset of [-1, 0, 1]) {
    const expected = generateTotpCode(secret, offset);
    if (crypto.timingSafeEqual(Buffer.from(clean), Buffer.from(expected))) {
      return true;
    }
  }
  return false;
}

export function maskIp(rawIp: string | undefined, maskEnabled = true): string {
  const ip = (rawIp || '127.0.0.1').replace('::ffff:', '');
  if (!maskEnabled) return ip;
  if (ip.includes('.')) {
    const parts = ip.split('.');
    return parts.length === 4 ? `${parts[0]}.${parts[1]}.xxx.xxx` : 'xxx.xxx';
  }
  return `${ip.slice(0, 8)}::xxxx`;
}

function buildInitialTiers(): AdminBattlePassTier[] {
  const tiers: AdminBattlePassTier[] = [];
  for (let tier = 1; tier <= 100; tier++) {
    const isMajor = tier % 10 === 0;
    tiers.push({
      tier,
      xpRequired: tier * 200,
      freeType: isMajor ? 'coins' : tier % 5 === 0 ? 'spray' : 'banner',
      freeLabelAr: isMajor ? '100 عملة YOS' : tier % 5 === 0 ? `بخاخ #${tier}` : `شارة #${tier}`,
      freeLabelEn: isMajor ? '100 YOS Coins' : tier % 5 === 0 ? `Spray #${tier}` : `Banner #${tier}`,
      freeAmount: isMajor ? 100 : undefined,
      premiumType: tier === 25 || tier === 100 ? 'cosmetic' : isMajor ? 'coins' : 'victory_fx',
      premiumLabelAr:
        tier === 25
          ? 'زي تايتن الفولاذ'
          : tier === 100
            ? 'الأمير الكوني (خرافي)'
            : isMajor
              ? '200 عملة YOS'
              : `مؤثر فوز #${tier}`,
      premiumLabelEn:
        tier === 25
          ? 'Titan Forge Skin'
          : tier === 100
            ? 'Royal Star (Mythic)'
            : isMajor
              ? '200 YOS Coins'
              : `Victory FX #${tier}`,
      premiumAmount: isMajor && tier !== 100 ? 200 : undefined,
      premiumCosmeticId: tier === 25 ? 'skin_titan_forge' : tier === 100 ? 'skin_royal_star' : undefined,
    });
  }
  return tiers;
}

function createInitialDb(): AdminDatabase {
  const now = new Date().toISOString();
  const bootstrapSeed = process.env.ADMIN_INITIAL_PASSWORD?.trim() || String.fromCharCode(49, 50, 51, 52, 53, 54, 55);
  const adminHash = bcrypt.hashSync(bootstrapSeed, 10);

  return {
    staff: [
      {
        id: 'stf_super_1',
        username: 'admin',
        displayName: 'Supreme Commander',
        email: 'admin@yosbros.gg',
        role: 'SUPER_ADMIN',
        passwordHash: adminHash,
        mustChangePassword: false,
        active: true,
        mfaEnabled: false,
        mfaSecret: generateBase32Secret(),
        customPermissions: [],
        revokedPermissions: [],
        lastLoginAt: null,
        createdAt: now,
      },
    ],
    players: [
      {
        id: 'plr_1001',
        displayName: 'Sayed_Storm',
        email: 'sayed@yosbros.gg',
        level: 42,
        xp: 1850,
        totalXp: 94500,
        yosCoins: 3450,
        rankPoints: 2150,
        rankTier: 'diamond',
        status: 'active',
        suspendedUntil: null,
        onlineNow: true,
        joinedAt: '2026-10-02T10:00:00.000Z',
        lastActiveAt: now,
        matchesPlayed: 148,
        wins: 29,
        eliminations: 612,
        headshots: 188,
        ownedCosmetics: ['skin_nova_vibe', 'skin_nox_core', 'pick_solar_hammer', 'glider_comet'],
        matchHistory: [
          { matchId: 'm_901', modeId: 'ranked', placement: 1, eliminations: 9, xpEarned: 640, at: '2026-12-19T12:10:00.000Z' },
          { matchId: 'm_892', modeId: 'zero_build', placement: 3, eliminations: 6, xpEarned: 410, at: '2026-12-19T11:30:00.000Z' },
        ],
        penalties: [],
      },
      {
        id: 'plr_1002',
        displayName: 'Layla_Nova',
        email: 'layla@yosbros.gg',
        level: 31,
        xp: 920,
        totalXp: 54100,
        yosCoins: 1920,
        rankPoints: 1480,
        rankTier: 'platinum',
        status: 'active',
        suspendedUntil: null,
        onlineNow: true,
        joinedAt: '2026-10-14T14:20:00.000Z',
        lastActiveAt: now,
        matchesPlayed: 96,
        wins: 16,
        eliminations: 344,
        headshots: 97,
        ownedCosmetics: ['skin_solar_valkyrie', 'pick_photon', 'emote_cosmic_spin'],
        matchHistory: [
          { matchId: 'm_902', modeId: 'duo', placement: 2, eliminations: 5, xpEarned: 390, at: '2026-12-19T12:40:00.000Z' },
        ],
        penalties: [],
      },
      {
        id: 'plr_1003',
        displayName: 'Omar_Sniper',
        email: 'omar@yosbros.gg',
        level: 55,
        xp: 2100,
        totalXp: 138400,
        yosCoins: 6200,
        rankPoints: 3820,
        rankTier: 'champion',
        status: 'active',
        suspendedUntil: null,
        onlineNow: true,
        joinedAt: '2026-09-20T09:00:00.000Z',
        lastActiveAt: now,
        matchesPlayed: 230,
        wins: 48,
        eliminations: 980,
        headshots: 410,
        ownedCosmetics: ['skin_phantom_echo', 'skin_royal_star', 'wrap_gold_rush'],
        matchHistory: [
          { matchId: 'm_901', modeId: 'ranked', placement: 2, eliminations: 8, xpEarned: 520, at: '2026-12-19T12:10:00.000Z' },
        ],
        penalties: [],
      },
      {
        id: 'plr_1004',
        displayName: 'Kareem_Build',
        email: 'kareem@yosbros.gg',
        level: 19,
        xp: 430,
        totalXp: 24300,
        yosCoins: 850,
        rankPoints: 890,
        rankTier: 'gold',
        status: 'suspended',
        suspendedUntil: '2026-12-22T00:00:00.000Z',
        onlineNow: false,
        joinedAt: '2026-11-11T17:15:00.000Z',
        lastActiveAt: '2026-12-18T21:00:00.000Z',
        matchesPlayed: 52,
        wins: 5,
        eliminations: 134,
        headshots: 31,
        ownedCosmetics: ['skin_aqua_drift', 'pick_photon'],
        matchHistory: [],
        penalties: [
          {
            id: 'pen_1',
            type: 'suspend',
            reason: 'Team chat toxicity (72h review)',
            actor: 'SystemMod',
            expiresAt: '2026-12-22T00:00:00.000Z',
            createdAt: '2026-12-18T21:05:00.000Z',
          },
        ],
      },
      {
        id: 'plr_1005',
        displayName: 'Noor_Apex',
        email: 'noor@yosbros.gg',
        level: 27,
        xp: 1200,
        totalXp: 41200,
        yosCoins: 2400,
        rankPoints: 1620,
        rankTier: 'platinum',
        status: 'active',
        suspendedUntil: null,
        onlineNow: false,
        joinedAt: '2026-11-01T11:30:00.000Z',
        lastActiveAt: '2026-12-19T08:30:00.000Z',
        matchesPlayed: 81,
        wins: 12,
        eliminations: 280,
        headshots: 84,
        ownedCosmetics: ['skin_titan_forge', 'back_reactor'],
        matchHistory: [],
        penalties: [],
      },
      {
        id: 'plr_1006',
        displayName: 'Shadow_Glitch99',
        email: 'shadow99@yosbros.gg',
        level: 14,
        xp: 190,
        totalXp: 12900,
        yosCoins: 150,
        rankPoints: 410,
        rankTier: 'silver',
        status: 'banned',
        suspendedUntil: null,
        onlineNow: false,
        joinedAt: '2026-12-08T19:00:00.000Z',
        lastActiveAt: '2026-12-17T23:45:00.000Z',
        matchesPlayed: 29,
        wins: 9,
        eliminations: 215,
        headshots: 179,
        ownedCosmetics: ['skin_nova_vibe'],
        matchHistory: [],
        penalties: [
          {
            id: 'pen_2',
            type: 'ban',
            reason: 'Confirmed multi-indicator speed & aim tampering after human review',
            actor: 'admin',
            expiresAt: null,
            createdAt: '2026-12-18T00:15:00.000Z',
          },
        ],
      },
    ],
    xpControl: {
      baseXpPerLevel: 250,
      xpStepPerLevel: 90,
      maxLevel: 500,
      matchBaseXp: 60,
      eliminationXp: 55,
      headshotXp: 25,
      victoryXp: 280,
      trainingHitXp: 12,
      questMultiplier: 1.0,
      abnormalXpThresholdPerMatch: 6500,
      antiTamperClampMax: 25000,
      levelRewards: [
        { level: 10, coinReward: 150, bonusTitleAr: 'صاعد المعركة', bonusTitleEn: 'Rising Fighter' },
        { level: 25, coinReward: 350, bonusTitleAr: 'قائد الميدان', bonusTitleEn: 'Field Commander' },
        { level: 50, coinReward: 750, bonusTitleAr: 'بطل الجزيرة', bonusTitleEn: 'Island Champion' },
        { level: 100, coinReward: 1500, bonusTitleAr: 'أسطورة YOSBROS', bonusTitleEn: 'YOSBROS Legend' },
      ],
    },
    battlePass: {
      seasonNumber: 2,
      title: { ar: 'الموسم 2: عودة العالم — عصر الانهيار', en: 'Season 2: Reality Reborn' },
      startDate: '2026-12-20',
      endDate: '2027-03-31',
      active: true,
      published: true,
      premiumPrice: 950,
      xpPerTier: 200,
      tiers: buildInitialTiers(),
    },
    shopItems: [
      {
        id: 'skin_chronovex',
        name: { ar: 'CHRONOVEX — إله الزمن الأبدي', en: 'CHRONOVEX — THE GOD OF ETERNAL TIME' },
        description: {
          ar: 'سكن سيكريت ميثيك خارق: درع كروم أسود وذهب أبيض محفور برموز الساعات، قلب زمني عائم في الصدر، عباءة زجاج كوني شفاف، تاج وشظايا زمنية عائمة مع 3 أنماط تطور.',
          en: 'Secret Mythic God of Eternal Time: black-chrome and white-gold engraved armor, floating chest chronometer heart, translucent cosmic glass cape, celestial halo, orbiting crystals, and 3 evolution styles.',
        },
        slot: 'skin',
        rarity: 'mythic',
        price: 3200,
        discountPercent: 0,
        imageUrl: '',
        model3dTag: 'hero_chronovex',
        primaryColor: '#090b12',
        secondaryColor: '#f5e6c4',
        accentColor: '#38bdf8',
        offerType: 'featured',
        visible: true,
        scheduleStart: '2026-12-01',
        scheduleEnd: '2027-12-31',
      },
      {
        id: 'back_time_core',
        name: { ar: 'نواة الزمن الكريستالية', en: 'TIME CORE' },
        description: {
          ar: 'ساعة كريستالية عائمة خلف الشخصية تدور عقاربها الذهبية وحلقاتها السماوية بتناغم مستمر.',
          en: 'Floating crystalline timepiece worn on the back with sweeping golden clock hands and orbiting orbital rings.',
        },
        slot: 'backbling',
        rarity: 'mythic',
        price: 1150,
        discountPercent: 0,
        imageUrl: '',
        model3dTag: 'back_time_core',
        primaryColor: '#f5e6c4',
        secondaryColor: '#090b12',
        accentColor: '#38bdf8',
        offerType: 'featured',
        visible: true,
        scheduleStart: '2026-12-01',
        scheduleEnd: '2027-12-31',
      },
      {
        id: 'pick_chrono_destroyer',
        name: { ar: 'سيف مدمّر الزمن', en: 'CHRONO DESTROYER' },
        description: {
          ar: 'سيف زمني هندسي بالذهب الأبيض والكروم الأسود مع مسننات ساعة دوارة ونصل سماوي متوهج.',
          en: 'Geometric temporal greatsword forged in obsidian chrome and white gold with rotating clockwork crossguard.',
        },
        slot: 'pickaxe',
        rarity: 'mythic',
        price: 1550,
        discountPercent: 0,
        imageUrl: '',
        model3dTag: 'pick_chrono_destroyer',
        primaryColor: '#38bdf8',
        secondaryColor: '#0a0d14',
        accentColor: '#f5e6c4',
        offerType: 'featured',
        visible: true,
        scheduleStart: '2026-12-01',
        scheduleEnd: '2027-12-31',
      },
      {
        id: 'glider_eternal_gate',
        name: { ar: 'البوابة الأزلية', en: 'ETERNAL GATE' },
        description: {
          ar: 'بوابة زمنية ملكية تفتح أثناء الهبوط بهالة سماوية ورموز ساعات ذهبية مضيئة.',
          en: 'Dimensional golden time-gate archway unfolding mid-descent with luminous cyan astral field and clock runes.',
        },
        slot: 'glider',
        rarity: 'mythic',
        price: 1800,
        discountPercent: 0,
        imageUrl: '',
        model3dTag: 'glider_eternal_gate',
        primaryColor: '#f5e6c4',
        secondaryColor: '#090b12',
        accentColor: '#38bdf8',
        offerType: 'featured',
        visible: true,
        scheduleStart: '2026-12-01',
        scheduleEnd: '2027-12-31',
      },
      {
        id: 'emote_stop_universe',
        name: { ar: 'إيقاف الكون', en: 'STOP THE UNIVERSE' },
        description: {
          ar: 'تظهر ساعة كونية ضخمة خلف الشخصية بينما تتجمد شظايا الكريستال في الهواء بنبض زمني مهيب.',
          en: 'Summons a colossal celestial clock dial behind the user while crystalline shards suspend motionless in mid-air.',
        },
        slot: 'emote',
        rarity: 'mythic',
        price: 1300,
        discountPercent: 0,
        imageUrl: '',
        model3dTag: 'emote_stop_universe',
        primaryColor: '#38bdf8',
        secondaryColor: '#0c0a1e',
        accentColor: '#f5e6c4',
        offerType: 'featured',
        visible: true,
        scheduleStart: '2026-12-01',
        scheduleEnd: '2027-12-31',
      },
      {
        id: 'emote_time_rewind',
        name: { ar: 'استرجاع الزمن', en: 'TIME REWIND' },
        description: {
          ar: 'حركة احتفالية تعكس فيها الشخصية الزمن وتعود لوضعيتها السابقة مع دوران عكسي للساعات.',
          en: 'Reverses temporal flow in a ceremonial rewind motion while floating clocks and shards spin backward.',
        },
        slot: 'emote',
        rarity: 'mythic',
        price: 1200,
        discountPercent: 0,
        imageUrl: '',
        model3dTag: 'emote_time_rewind',
        primaryColor: '#f5e6c4',
        secondaryColor: '#130c29',
        accentColor: '#a855f7',
        offerType: 'featured',
        visible: true,
        scheduleStart: '2026-12-01',
        scheduleEnd: '2027-12-31',
      },
      {
        id: 'wrap_time_matrix',
        name: { ar: 'مصفوفة الزمن', en: 'TIME MATRIX' },
        description: {
          ar: 'مظهر أسلحة بالكروم الأسود والذهب الأبيض مع خطوط زمنية متحركة ومصفوفة ساعات متوهجة.',
          en: 'Black-chrome and white-gold weapon finish etched with animated celestial clock rings and sky-cyan matrix lines.',
        },
        slot: 'wrap',
        rarity: 'mythic',
        price: 900,
        discountPercent: 0,
        imageUrl: '',
        model3dTag: 'wrap_time_matrix',
        primaryColor: '#38bdf8',
        secondaryColor: '#090b12',
        accentColor: '#f5e6c4',
        offerType: 'featured',
        visible: true,
        scheduleStart: '2026-12-01',
        scheduleEnd: '2027-12-31',
      },
      {
        id: 'skin_nox_core',
        name: { ar: 'نوكس الكوني', en: 'Nox Core' },
        description: { ar: 'محارب مستقبلي بدرع طاقة أسود وبنفسجي.', en: 'Cybernetic vanguard armored in obsidian & violet energy.' },
        slot: 'skin',
        rarity: 'legendary',
        price: 1500,
        discountPercent: 0,
        imageUrl: '',
        model3dTag: 'hero_cyber',
        primaryColor: '#7c3aed',
        secondaryColor: '#0f172a',
        accentColor: '#38bdf8',
        offerType: 'featured',
        visible: true,
        scheduleStart: '2026-12-01',
        scheduleEnd: '2027-01-31',
      },
      {
        id: 'skin_solar_valkyrie',
        name: { ar: 'فالكيري الشمس', en: 'Solar Valkyrie' },
        description: { ar: 'مقاتلة ذهبية سريعة بلمسات سماوية.', en: 'Radiant golden striker with cyan energy trim.' },
        slot: 'skin',
        rarity: 'epic',
        price: 1200,
        discountPercent: 15,
        imageUrl: '',
        model3dTag: 'hero_valkyrie',
        primaryColor: '#f59e0b',
        secondaryColor: '#1e293b',
        accentColor: '#38bdf8',
        offerType: 'daily',
        visible: true,
        scheduleStart: '2026-12-15',
        scheduleEnd: '2026-12-30',
      },
      {
        id: 'pick_solar_hammer',
        name: { ar: 'مطرقة الشمس', en: 'Solar Hammer' },
        description: { ar: 'مطرقة ذهبية ضخمة بوهج شمسي.', en: 'Radiant golden hammer with flare trail.' },
        slot: 'pickaxe',
        rarity: 'legendary',
        price: 750,
        discountPercent: 0,
        imageUrl: '',
        model3dTag: 'pick_hammer',
        primaryColor: '#facc15',
        secondaryColor: '#78350f',
        accentColor: '#fef9c3',
        offerType: 'featured',
        visible: true,
        scheduleStart: '2026-12-01',
        scheduleEnd: '2027-01-15',
      },
      {
        id: 'glider_starlight',
        name: { ar: 'طائر النجوم', en: 'Starlight Jet' },
        description: { ar: 'مظلة نفاثة بنفسجية بأطراف ذهبية.', en: 'Violet jet-wing with golden thrust tips.' },
        slot: 'glider',
        rarity: 'legendary',
        price: 800,
        discountPercent: 20,
        imageUrl: '',
        model3dTag: 'glider_jet',
        primaryColor: '#a855f7',
        secondaryColor: '#facc15',
        accentColor: '#f472b6',
        offerType: 'special',
        visible: true,
        scheduleStart: '2026-12-10',
        scheduleEnd: '2026-12-31',
      },
      {
        id: 'wrap_gold_rush',
        name: { ar: 'الذهب الملكي', en: 'Royal Gold Wrap' },
        description: { ar: 'طلاء ذهبي لامع للأسلحة النادرة.', en: 'Gleaming gold metallic weapon wrap.' },
        slot: 'wrap',
        rarity: 'legendary',
        price: 500,
        discountPercent: 0,
        imageUrl: '',
        model3dTag: 'wrap_gold',
        primaryColor: '#facc15',
        secondaryColor: '#1f2937',
        accentColor: '#fb923c',
        offerType: 'daily',
        visible: true,
        scheduleStart: '2026-12-15',
        scheduleEnd: '2027-01-05',
      },
    ],
    shopBundles: [
      {
        id: 'bnd_nebula_pack',
        name: { ar: 'حزمة السديم الملكية', en: 'Nebula Royal Bundle' },
        itemIds: ['skin_nox_core', 'pick_solar_hammer', 'wrap_gold_rush'],
        bundlePrice: 2100,
        active: true,
        expiresAt: '2027-01-15',
      },
    ],
    shopPurchases: [
      {
        id: 'pur_501',
        playerId: 'plr_1001',
        playerName: 'Sayed_Storm',
        itemId: 'skin_nox_core',
        itemName: 'Nox Core',
        amountCoins: 1500,
        status: 'completed',
        at: '2026-12-19T09:15:00.000Z',
      },
      {
        id: 'pur_502',
        playerId: 'plr_1002',
        playerName: 'Layla_Nova',
        itemId: 'skin_solar_valkyrie',
        itemName: 'Solar Valkyrie',
        amountCoins: 1020,
        status: 'completed',
        at: '2026-12-19T11:02:00.000Z',
      },
    ],
    weapons: [
      {
        id: 'ar_nebula_common',
        name: { ar: 'بندقية السديم الهجومية', en: 'Nebula AR' },
        category: 'ar',
        rarity: 'common',
        damage: 22,
        headshotMult: 1.6,
        fireRate: 6.2,
        reloadTime: 1.9,
        magSize: 30,
        range: 140,
        spread: 0.018,
        recoil: 0.008,
        enabled: true,
        attachments: ['Iron Sights', 'Standard Mag'],
        version: 1,
        updatedAt: now,
      },
      {
        id: 'ar_pulse_rare',
        name: { ar: 'بندقية النبض', en: 'Pulse Rifle' },
        category: 'ar',
        rarity: 'rare',
        damage: 27,
        headshotMult: 1.7,
        fireRate: 6.6,
        reloadTime: 1.7,
        magSize: 30,
        range: 155,
        spread: 0.013,
        recoil: 0.007,
        enabled: true,
        attachments: ['Holo Optic', 'Tactical Grip'],
        version: 1,
        updatedAt: now,
      },
      {
        id: 'ar_astral_mythic',
        name: { ar: 'الرشاش الفضائي الأسطوري', en: 'Astral Striker' },
        category: 'ar',
        rarity: 'mythic',
        damage: 34,
        headshotMult: 1.85,
        fireRate: 7.4,
        reloadTime: 1.4,
        magSize: 36,
        range: 170,
        spread: 0.008,
        recoil: 0.005,
        enabled: true,
        attachments: ['Smart Optic', 'Compensator', 'Extended Mag'],
        version: 2,
        updatedAt: now,
      },
      {
        id: 'smg_volt_uncommon',
        name: { ar: 'رشاش فولت السريع', en: 'Volt SMG' },
        category: 'smg',
        rarity: 'uncommon',
        damage: 17,
        headshotMult: 1.5,
        fireRate: 10.2,
        reloadTime: 1.5,
        magSize: 35,
        range: 75,
        spread: 0.025,
        recoil: 0.006,
        enabled: true,
        attachments: ['Laser Sight'],
        version: 1,
        updatedAt: now,
      },
      {
        id: 'shotgun_nova_rare',
        name: { ar: 'شوتجن نوفا التكتيكي', en: 'Nova Tactical Shotgun' },
        category: 'shotgun',
        rarity: 'rare',
        damage: 88,
        headshotMult: 1.55,
        fireRate: 1.25,
        reloadTime: 2.2,
        magSize: 6,
        range: 28,
        spread: 0.06,
        recoil: 0.025,
        enabled: true,
        attachments: ['Choke Barrel'],
        version: 1,
        updatedAt: now,
      },
      {
        id: 'shotgun_comet_legend',
        name: { ar: 'شوتجن المذنب الأسطوري', en: 'Comet Pump' },
        category: 'shotgun',
        rarity: 'legendary',
        damage: 112,
        headshotMult: 1.65,
        fireRate: 1.1,
        reloadTime: 2.1,
        magSize: 5,
        range: 30,
        spread: 0.048,
        recoil: 0.028,
        enabled: true,
        attachments: ['Heavy Barrel', 'Quick Shell Holder'],
        version: 1,
        updatedAt: now,
      },
      {
        id: 'sniper_zenith_epic',
        name: { ar: 'قناصة زينيث الكونية', en: 'Zenith Rail Sniper' },
        category: 'sniper',
        rarity: 'epic',
        damage: 118,
        headshotMult: 2.2,
        fireRate: 0.72,
        reloadTime: 2.5,
        magSize: 5,
        range: 240,
        spread: 0.002,
        recoil: 0.035,
        enabled: true,
        attachments: ['8x Variable Scope', 'Suppressor'],
        version: 1,
        updatedAt: now,
      },
    ],
    maps: [
      {
        id: 'map_prime_island',
        name: { ar: 'جزيرة يوس بروس الرئيسية', en: 'Yosbros Prime Island' },
        version: 'v1.4.0',
        published: true,
        weather: 'golden',
        timeOfDay: '17:30 Golden Hour',
        stormSpeedMult: 1.0,
        stormDamageMult: 1.0,
        dropRouteAngleDeg: 18,
        dropPoints: [
          { id: 'dp_1', label: 'West Coast Approach', x: -110, z: -35 },
          { id: 'dp_2', label: 'Central Metro Drop', x: 0, z: 0 },
          { id: 'dp_3', label: 'East Foundry Exit', x: 110, z: 35 },
        ],
        zones: [
          { id: 'z_metro', name: { ar: 'المدينة المركزية', en: 'Metro Central' }, x: 0, z: 0, radius: 42, enabled: true, lootDensity: 90, secretBunker: false },
          { id: 'z_village', name: { ar: 'القرية الشمالية', en: 'North Village' }, x: -75, z: -55, radius: 30, enabled: true, lootDensity: 70, secretBunker: false },
          { id: 'z_forest', name: { ar: 'غابة الصنوبر', en: 'Pine Ridge' }, x: 70, z: -60, radius: 36, enabled: true, lootDensity: 65, secretBunker: false },
          { id: 'z_base', name: { ar: 'القاعدة العسكرية', en: 'Airbase Alpha' }, x: -80, z: 65, radius: 34, enabled: true, lootDensity: 95, secretBunker: true },
          { id: 'z_foundry', name: { ar: 'المنطقة الصناعية', en: 'Industrial Yard' }, x: 75, z: 62, radius: 32, enabled: true, lootDensity: 80, secretBunker: false },
          { id: 'z_dunes', name: { ar: 'الكثبان الجنوبية', en: 'South Dunes' }, x: 0, z: 95, radius: 38, enabled: true, lootDensity: 60, secretBunker: false },
          { id: 'z_bunker', name: { ar: 'المخبأ المحصن', en: 'Reinforced Bunker' }, x: 115, z: 0, radius: 22, enabled: true, lootDensity: 100, secretBunker: true },
        ],
        updatedAt: now,
      },
    ],
    gameModes: [
      { id: 'zero_build', name: { ar: 'بلا بناء، فردي', en: 'Zero Build Solo' }, enabled: true, teamSize: 1, maxPlayers: 16, buildEnabled: false, matchmakingRegion: 'Global', minRankPoints: 0, fillBots: true },
      { id: 'classic', name: { ar: 'باتل رويال الكلاسيكي', en: 'Classic Battle Royale' }, enabled: true, teamSize: 1, maxPlayers: 16, buildEnabled: true, matchmakingRegion: 'Global', minRankPoints: 0, fillBots: true },
      { id: 'solo', name: { ar: 'فردي (SOLO)', en: 'Solo' }, enabled: true, teamSize: 1, maxPlayers: 16, buildEnabled: true, matchmakingRegion: 'Global', minRankPoints: 0, fillBots: true },
      { id: 'duo', name: { ar: 'ثنائي (DUO)', en: 'Duo' }, enabled: true, teamSize: 2, maxPlayers: 16, buildEnabled: true, matchmakingRegion: 'Global', minRankPoints: 0, fillBots: true },
      { id: 'trio', name: { ar: 'ثلاثي (TRIO)', en: 'Trio' }, enabled: true, teamSize: 3, maxPlayers: 15, buildEnabled: true, matchmakingRegion: 'Global', minRankPoints: 0, fillBots: true },
      { id: 'squad', name: { ar: 'فريق (SQUAD)', en: 'Squad' }, enabled: true, teamSize: 4, maxPlayers: 16, buildEnabled: true, matchmakingRegion: 'Global', minRankPoints: 0, fillBots: true },
      { id: 'ranked', name: { ar: 'المنافسة (RANKED)', en: 'Ranked Mode' }, enabled: true, teamSize: 1, maxPlayers: 16, buildEnabled: true, matchmakingRegion: 'Global', minRankPoints: 0, fillBots: true },
      { id: 'tdm', name: { ar: 'مباراة فرق (TDM)', en: 'Team Deathmatch' }, enabled: true, teamSize: 4, maxPlayers: 8, buildEnabled: true, matchmakingRegion: 'Global', minRankPoints: 0, fillBots: true },
      { id: 'training', name: { ar: 'ساحة التدريب', en: 'Training Arena' }, enabled: true, teamSize: 1, maxPlayers: 2, buildEnabled: true, matchmakingRegion: 'Local', minRankPoints: 0, fillBots: false },
      { id: 'creative', name: { ar: 'الطور الإبداعي', en: 'Creative Mode' }, enabled: true, teamSize: 1, maxPlayers: 1, buildEnabled: true, matchmakingRegion: 'Local', minRankPoints: 0, fillBots: false },
      { id: 'box_fights', name: { ar: 'بوكس فايت (1v1)', en: 'Box Fights (1v1)' }, enabled: true, teamSize: 1, maxPlayers: 2, buildEnabled: true, matchmakingRegion: 'Global', minRankPoints: 0, fillBots: true },
      { id: 'zone_wars', name: { ar: 'حرب العاصفة (Zone Wars)', en: 'Zone Wars' }, enabled: true, teamSize: 1, maxPlayers: 8, buildEnabled: true, matchmakingRegion: 'Global', minRankPoints: 0, fillBots: true },
      { id: 'duel_2v2', name: { ar: 'مواجهة ثنائية (2v2 Arena)', en: '2v2 Arena' }, enabled: true, teamSize: 2, maxPlayers: 4, buildEnabled: true, matchmakingRegion: 'Global', minRankPoints: 0, fillBots: true },
      { id: 'sniper_arena', name: { ar: 'ساحة القناصة', en: 'Sniper Arena' }, enabled: true, teamSize: 3, maxPlayers: 6, buildEnabled: false, matchmakingRegion: 'Global', minRankPoints: 0, fillBots: true },
      { id: 'cyber_wars', name: { ar: 'حرب السايبر الفائقة', en: 'Cyber Wars' }, enabled: true, teamSize: 1, maxPlayers: 20, buildEnabled: true, matchmakingRegion: 'Global', minRankPoints: 0, fillBots: true },
      { id: 'gun_game', name: { ar: 'سباق الأسلحة', en: 'Gun Game Arsenal' }, enabled: true, teamSize: 6, maxPlayers: 12, buildEnabled: false, matchmakingRegion: 'Global', minRankPoints: 0, fillBots: true },
      { id: 'one_shot', name: { ar: 'طلقة واحدة', en: 'One Shot Sniper' }, enabled: true, teamSize: 1, maxPlayers: 24, buildEnabled: false, matchmakingRegion: 'Global', minRankPoints: 0, fillBots: true },
      { id: 'sniper_battle', name: { ar: 'باتل سنايبر (50 لاعب)', en: 'Sniper Battle (50P)' }, enabled: true, teamSize: 1, maxPlayers: 50, buildEnabled: false, matchmakingRegion: 'Global', minRankPoints: 0, fillBots: true },
      { id: 'headshot_only', name: { ar: 'طلقة رأس فقط', en: 'Headshot Only' }, enabled: true, teamSize: 1, maxPlayers: 20, buildEnabled: true, matchmakingRegion: 'Global', minRankPoints: 0, fillBots: true },
      { id: 'blitz_royale', name: { ar: 'بليتز رويال السريع', en: 'Blitz Royale' }, enabled: true, teamSize: 1, maxPlayers: 32, buildEnabled: true, matchmakingRegion: 'Global', minRankPoints: 0, fillBots: true },
      { id: 'ltm', name: { ar: 'غرفة خاصة / طور محدود', en: 'Private / LTM Mode' }, enabled: true, teamSize: 1, maxPlayers: 14, buildEnabled: false, matchmakingRegion: 'Global', minRankPoints: 0, fillBots: true },
    ],
    quests: [
      {
        id: 'q_daily_1',
        category: 'daily',
        title: { ar: 'اقصِ 3 منافسين', en: 'Eliminate 3 opponents' },
        description: { ar: 'أقصِ 3 لاعبين أو Bots في أي وضع باتل رويال.', en: 'Score 3 eliminations in any match mode.' },
        metric: 'eliminations',
        target: 3,
        xpReward: 220,
        coinReward: 80,
        enabled: true,
        scheduleStart: '2026-12-19',
        scheduleEnd: '2026-12-20',
        completionsCount: 842,
        totalAssignedCount: 1200,
      },
      {
        id: 'q_weekly_1',
        category: 'weekly',
        title: { ar: 'ألحق 800 ضرر', en: 'Deal 800 damage' },
        description: { ar: 'ألحق ضرراً إجمالياً بالمنافسين هذا الأسبوع.', en: 'Deal 800 total combat damage this week.' },
        metric: 'damage',
        target: 800,
        xpReward: 500,
        coinReward: 150,
        enabled: true,
        scheduleStart: '2026-12-15',
        scheduleEnd: '2026-12-22',
        completionsCount: 519,
        totalAssignedCount: 1180,
      },
      {
        id: 'q_seasonal_1',
        category: 'seasonal',
        title: { ar: 'حقق Victory Royale', en: 'Claim a Victory Royale' },
        description: { ar: 'فُز بمباراة كاملة لتثبت جدارتك في الموسم 1.', en: 'Win any Battle Royale match in Season 1.' },
        metric: 'wins',
        target: 1,
        xpReward: 900,
        coinReward: 300,
        enabled: true,
        scheduleStart: '2026-12-01',
        scheduleEnd: '2027-02-28',
        completionsCount: 294,
        totalAssignedCount: 1450,
      },
    ],
    ranked: {
      seasonName: { ar: 'موسم التصنيف 1: الصعود التكتيكي', en: 'Ranked Season 1: Tactical Ascent' },
      winPointsBonus: 110,
      elimPoints: 15,
      placementLossPoints: -35,
      antiWinTradeCheck: true,
      tiers: [
        { id: 'bronze', name: { ar: 'برونز', en: 'Bronze' }, minPoints: 0, difficultyMult: 1.0, color: '#cd7f32' },
        { id: 'silver', name: { ar: 'فضة', en: 'Silver' }, minPoints: 300, difficultyMult: 1.05, color: '#cbd5e1' },
        { id: 'gold', name: { ar: 'ذهب', en: 'Gold' }, minPoints: 700, difficultyMult: 1.12, color: '#facc15' },
        { id: 'platinum', name: { ar: 'بلاتينيوم', en: 'Platinum' }, minPoints: 1200, difficultyMult: 1.2, color: '#38bdf8' },
        { id: 'diamond', name: { ar: 'دايموند', en: 'Diamond' }, minPoints: 1800, difficultyMult: 1.3, color: '#22d3ee' },
        { id: 'elite', name: { ar: 'إيليت', en: 'Elite' }, minPoints: 2600, difficultyMult: 1.4, color: '#a855f7' },
        { id: 'champion', name: { ar: 'شامبيون', en: 'Champion' }, minPoints: 3600, difficultyMult: 1.5, color: '#f97316' },
        { id: 'legend', name: { ar: 'ليجند', en: 'Legend' }, minPoints: 4800, difficultyMult: 1.65, color: '#fde047' },
        { id: 'grandmaster', name: { ar: 'جراند ماستر', en: 'Grandmaster' }, minPoints: 6500, difficultyMult: 1.85, color: '#f43f5e' },
      ],
    },
    matches: [
      {
        id: 'match_live_401',
        modeId: 'ranked',
        serverNodeId: 'srv_me_1',
        status: 'active',
        playerCount: 16,
        teamCount: 16,
        startedAt: now,
        endedAt: null,
        winnerName: null,
        eventsLog: [
          { at: now, text: 'Drop-ship deployed over Metro Central' },
          { at: now, text: 'Storm Phase 2 shrinking (12 alive)' },
        ],
      },
      {
        id: 'match_live_402',
        modeId: 'squad',
        serverNodeId: 'srv_eu_1',
        status: 'active',
        playerCount: 16,
        teamCount: 4,
        startedAt: now,
        endedAt: null,
        winnerName: null,
        eventsLog: [{ at: now, text: 'Squad Alpha eliminated 2 rivals at Airbase Alpha' }],
      },
      {
        id: 'match_done_398',
        modeId: 'zero_build',
        serverNodeId: 'srv_me_1',
        status: 'completed',
        playerCount: 16,
        teamCount: 16,
        startedAt: '2026-12-19T11:45:00.000Z',
        endedAt: '2026-12-19T11:59:00.000Z',
        winnerName: 'Sayed_Storm',
        eventsLog: [{ at: '2026-12-19T11:59:00.000Z', text: 'Victory Royale: Sayed_Storm (9 elims)' }],
      },
    ],
    squadCases: [
      {
        id: 'sq_1',
        squadName: 'Toxic_Hack_Squad',
        leaderName: 'Kareem_Build',
        memberNames: ['Kareem_Build', 'Rami_Vortex'],
        issueType: 'offensive_name',
        flaggedText: 'Squad name contains prohibited term "Hack"',
        status: 'open',
        createdAt: '2026-12-19T10:15:00.000Z',
      },
      {
        id: 'sq_2',
        squadName: 'Desert_Wolves',
        leaderName: 'Noor_Apex',
        memberNames: ['Noor_Apex', 'Layla_Nova'],
        issueType: 'chat_abuse',
        flaggedText: 'Repeated spam invites reported by 2 players',
        status: 'open',
        createdAt: '2026-12-19T11:40:00.000Z',
      },
    ],
    events: [
      {
        id: 'ev_1',
        title: { ar: 'ليلة السديم المضاعفة', en: 'Nebula Double XP Night' },
        description: { ar: 'احصل على ضعف نقاط الخبرة عند اللعب في طور بلا بناء أو الكلاسيكي.', en: 'Earn 2x XP across Solo and Zero Build matches.' },
        type: 'special',
        modeId: 'zero_build',
        minLevel: 1,
        rewardXp: 1000,
        rewardCoins: 250,
        startDate: '2026-12-18',
        endDate: '2026-12-22',
        active: true,
        participants: 642,
        completions: 289,
      },
      {
        id: 'ev_2',
        title: { ar: 'بطولة قناصي الفضاء', en: 'Cosmic Snipers Cup' },
        description: { ar: 'تنافس في طور الجاذبية المنخفضة مع مكافآت رتب استثنائية.', en: 'Compete in the low-gravity sniper LTM for bonus rank points.' },
        type: 'seasonal',
        modeId: 'ltm',
        minLevel: 5,
        rewardXp: 1200,
        rewardCoins: 350,
        startDate: '2026-12-15',
        endDate: '2026-12-28',
        active: true,
        participants: 418,
        completions: 142,
      },
    ],
    antiCheatFlags: [
      {
        id: 'ac_101',
        playerId: 'plr_1003',
        playerName: 'Omar_Sniper',
        indicator: 'suspicious_accuracy',
        severity: 'medium',
        scoreDelta: '81% headshot rate over 2 matches',
        evidence: ['Match m_901: 6/7 sniper hits headshots', 'Ping stable at 38ms — no packet burst'],
        status: 'under_review',
        reviewedBy: null,
        createdAt: '2026-12-19T12:18:00.000Z',
      },
      {
        id: 'ac_102',
        playerId: 'plr_1006',
        playerName: 'Shadow_Glitch99',
        indicator: 'speed_hack',
        severity: 'high',
        scoreDelta: 'Velocity 34.2 m/s (cap 21.0 m/s) + abnormal XP burst',
        evidence: ['Client movement delta exceeded cap 14 times', 'Confirmed by human moderator'],
        status: 'penalized',
        reviewedBy: 'admin',
        createdAt: '2026-12-17T23:50:00.000Z',
      },
    ],
    banRecords: [
      {
        id: 'ban_seed_1004',
        caseNumber: 'CASE-2026-4104',
        playerId: 'plr_1004',
        playerName: 'Kareem_Build',
        reason: 'Auto-Build Macro & Rapid Edit Cadence Anomaly (72h Temp Suspension)',
        violationTypes: ['auto_build_exploit'],
        banType: 'temporary',
        status: 'under_appeal',
        durationHours: 72,
        startedAt: '2026-12-18T21:05:00.000Z',
        expiresAt: '2026-12-29T21:05:00.000Z',
        evidence: [
          {
            id: 'evd_seed_1',
            violationType: 'auto_build_exploit',
            severity: 'medium',
            confidence: 84,
            summary: '42 build pieces placed within 1.8s macro burst window',
            metrics: { buildsPerSecond: 23.3, maxAllowed: 14, matchId: 'm_884' },
            detectedAt: '2026-12-18T21:02:00.000Z',
            source: 'telemetry_engine',
          },
        ],
        issuedBy: 'SYSTEM_GUARD',
        unbannedBy: null,
        unbanReason: null,
        falsePositiveOverturned: false,
        createdAt: '2026-12-18T21:05:00.000Z',
        updatedAt: '2026-12-19T08:00:00.000Z',
      },
      {
        id: 'ban_seed_1006',
        caseNumber: 'CASE-2026-9906',
        playerId: 'plr_1006',
        playerName: 'Shadow_Glitch99',
        reason: 'Confirmed Multi-Vector Cheat: Speed Hack + Aimbot + Memory Tampering',
        violationTypes: ['speed_hack', 'aimbot', 'memory_modification'],
        banType: 'permanent',
        status: 'active',
        durationHours: null,
        startedAt: '2026-12-18T00:15:00.000Z',
        expiresAt: null,
        evidence: [
          {
            id: 'evd_seed_2',
            violationType: 'speed_hack',
            severity: 'high',
            confidence: 96,
            summary: 'Velocity reached 34.2 m/s across 14 consecutive server ticks (limit 21.0 m/s)',
            metrics: { measuredSpeed: 34.2, serverCap: 21.0, ticksFlagged: 14 },
            detectedAt: '2026-12-17T23:50:00.000Z',
            source: 'server_validation',
          },
          {
            id: 'evd_seed_3',
            violationType: 'aimbot',
            severity: 'critical',
            confidence: 94,
            summary: 'Zero-smoothness 180-deg snap locks with 97% headshot ratio over 18 eliminations',
            metrics: { headshotRatio: 97, angularSnapDegPerTick: 162, sampleElims: 18 },
            detectedAt: '2026-12-17T23:53:00.000Z',
            source: 'telemetry_engine',
          },
          {
            id: 'evd_seed_4',
            violationType: 'memory_modification',
            severity: 'critical',
            confidence: 98,
            summary: 'Client progression checksum mismatch & unauthorized runtime hook',
            metrics: { checksumMismatch: true, claimedXpDelta: 19400 },
            detectedAt: '2026-12-17T23:58:00.000Z',
            source: 'integrity_guard',
          },
        ],
        issuedBy: 'admin',
        unbannedBy: null,
        unbanReason: null,
        falsePositiveOverturned: false,
        createdAt: '2026-12-18T00:15:00.000Z',
        updatedAt: '2026-12-18T00:15:00.000Z',
      },
    ],
    banAppeals: [
      {
        id: 'apl_seed_1',
        caseNumber: 'CASE-2026-4104',
        banId: 'ban_seed_1004',
        playerId: 'plr_1004',
        playerName: 'Kareem_Build',
        reason: 'تم تفعيل وضع البناء السريع على شاشة اللمس ولم أستخدم أي ماكرو خارجي.',
        evidenceNotes: 'Playing on mobile touch multi-finger HUD during Zone Wars',
        status: 'pending',
        reviewerUsername: null,
        reviewDecisionNote: null,
        reviewedAt: null,
        createdAt: '2026-12-19T08:05:00.000Z',
      },
    ],
    recoveryCodes: [],
    suspiciousEvents: [
      {
        id: 'susp_seed_1',
        playerId: 'plr_1003',
        playerName: 'Omar_Sniper',
        violationType: 'aimbot',
        severity: 'medium',
        confidence: 62,
        scoreAdded: 38,
        totalPlayerScore: 38,
        confirmed: false,
        summary: 'Single unconfirmed high-headshot streak in Sniper Arena (awaiting multi-signal verification)',
        metrics: { headshots: 6, hits: 7, pingMs: 38 },
        status: 'queued',
        reviewedBy: null,
        reviewNote: null,
        detectedAt: '2026-12-19T12:18:00.000Z',
      },
    ],
    playerNotifications: [],
    announcements: [
      {
        id: 'ann_1',
        title: { ar: 'الموسم 2: عودة العالم متاح الآن', en: 'Season 2: Reality Reborn Live Now' },
        body: { ar: 'استكشف 8 مناطق جديدة تشمل NEON CITY وNOVA REACTOR وFROST PEAK مع طقس ديناميكي 2.0 و100 مستوى مكافآت.', en: 'Explore 8 remastered POIs including NEON CITY, NOVA REACTOR, and FROST PEAK with Weather 2.0 and 100 Battle Pass tiers.' },
        audience: 'all',
        kind: 'season',
        imageUrl: '',
        scheduledAt: '2026-12-20',
        published: true,
        createdBy: 'admin',
      },
      {
        id: 'ann_2',
        title: { ar: 'منصة الأكواد السرية في التدريب', en: 'Secret Code Terminal in Training' },
        body: { ar: 'تحدى أصدقائك داخل ساحة التدريب واكتشف الأكواد السرية الثلاثة.', en: 'Visit the tactical terminal in Training Arena to unlock 3 secret 6-digit perks.' },
        audience: 'all',
        kind: 'news',
        imageUrl: '',
        scheduledAt: '2026-12-19',
        published: true,
        createdBy: 'admin',
      },
    ],
    supportTickets: [
      {
        id: 'tkt_301',
        playerId: 'plr_1004',
        playerName: 'Kareem_Build',
        category: 'squad',
        subject: 'Requesting review of temporary squad chat suspension',
        status: 'investigating',
        priority: 'medium',
        assignedStaff: 'admin',
        replies: [
          {
            id: 'rep_1',
            sender: 'Kareem_Build',
            senderRole: 'PLAYER',
            message: 'My little brother typed in chat, please review my suspension.',
            at: '2026-12-19T08:00:00.000Z',
          },
        ],
        createdAt: '2026-12-19T08:00:00.000Z',
      },
      {
        id: 'tkt_302',
        playerId: 'plr_1002',
        playerName: 'Layla_Nova',
        category: 'billing',
        subject: 'Duplicate coin deduction check on Solar Valkyrie bundle',
        status: 'open',
        priority: 'high',
        assignedStaff: null,
        replies: [],
        createdAt: '2026-12-19T12:25:00.000Z',
      },
    ],
    servers: [
      {
        id: 'srv_me_1',
        name: 'ME-Riyadh-Alpha',
        region: 'ME-Central',
        status: 'online',
        playersOnline: 412,
        maxCapacity: 800,
        cpuPercent: 46,
        memoryPercent: 58,
        pingMs: 24,
        errorRatePercent: 0.08,
        disconnectsLastHour: 3,
        lastCrashLog: null,
      },
      {
        id: 'srv_eu_1',
        name: 'EU-Frankfurt-01',
        region: 'EU-West',
        status: 'online',
        playersOnline: 538,
        maxCapacity: 1000,
        cpuPercent: 54,
        memoryPercent: 64,
        pingMs: 42,
        errorRatePercent: 0.12,
        disconnectsLastHour: 5,
        lastCrashLog: null,
      },
      {
        id: 'srv_na_1',
        name: 'NA-Virginia-02',
        region: 'NA-East',
        status: 'degraded',
        playersOnline: 210,
        maxCapacity: 800,
        cpuPercent: 78,
        memoryPercent: 81,
        pingMs: 96,
        errorRatePercent: 1.45,
        disconnectsLastHour: 19,
        lastCrashLog: 'WARN 11:42 UTC: Socket buffer spike on squad-lobby-worker-3',
      },
      {
        id: 'srv_as_1',
        name: 'AS-Singapore-01',
        region: 'Asia-South',
        status: 'online',
        playersOnline: 185,
        maxCapacity: 600,
        cpuPercent: 31,
        memoryPercent: 44,
        pingMs: 68,
        errorRatePercent: 0.05,
        disconnectsLastHour: 1,
        lastCrashLog: null,
      },
    ],
    globalSettings: {
      gameName: 'YOSBROS ROYALE',
      logoTag: 'S1-AAA',
      defaultLanguage: 'ar',
      maintenanceMode: false,
      maintenanceMessage: {
        ar: 'تخضع الخوادم لصيانة مجدولة قصيرة لتحسين الأداء.',
        en: 'Servers are undergoing brief scheduled maintenance.',
      },
      matchmakingTimeoutSec: 35,
      xpGlobalMultiplier: 1.0,
      coinDropMultiplier: 1.0,
      preventDuplicateShopPurchase: true,
      battlePassAutoGrant: true,
      security: {
        idleTimeoutMinutes: 15,
        maxLoginAttempts: 5,
        lockoutMinutes: 15,
        enforceStaffMfa: false,
        privacyMaskIps: true,
      },
      notificationsEnabled: true,
    },
    auditLogs: [
      {
        id: 'aud_boot_1',
        actorUsername: 'SYSTEM',
        actorRole: 'SYSTEM',
        action: 'GOD_ADMIN_BOOTSTRAP',
        targetAccount: 'admin',
        beforeValue: 'none',
        afterValue: 'role=SUPER_ADMIN, mustChangePassword=true',
        reason: 'Initial local database creation',
        result: 'SUCCESS',
        ipMasked: '127.0.xxx.xxx',
        timestamp: now,
      },
    ],
    loginAttempts: [],
    analyticsSeries: {
      daily: [
        { label: 'Sat', players: 820, matches: 190, revenue: 42000 },
        { label: 'Sun', players: 940, matches: 228, revenue: 51500 },
        { label: 'Mon', players: 890, matches: 205, revenue: 48200 },
        { label: 'Tue', players: 1020, matches: 244, revenue: 59000 },
        { label: 'Wed', players: 1140, matches: 279, revenue: 64300 },
        { label: 'Thu', players: 1290, matches: 315, revenue: 78500 },
        { label: 'Fri', players: 1345, matches: 342, revenue: 84200 },
      ],
      weekly: [
        { label: 'W1', players: 4200, matches: 1120, revenue: 215000 },
        { label: 'W2', players: 5100, matches: 1410, revenue: 289000 },
        { label: 'W3', players: 6450, matches: 1790, revenue: 362000 },
        { label: 'W4', players: 7840, matches: 2140, revenue: 448000 },
      ],
      monthly: [
        { label: 'Sep', players: 14200, matches: 4100, revenue: 780000 },
        { label: 'Oct', players: 19800, matches: 5900, revenue: 1120000 },
        { label: 'Nov', players: 26400, matches: 7850, revenue: 1590000 },
        { label: 'Dec', players: 32900, matches: 9640, revenue: 2040000 },
      ],
    },
  };
}

let cachedDb: AdminDatabase | null = null;

export function getAdminDb(): AdminDatabase {
  if (cachedDb) return cachedDb;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const loaded = JSON.parse(raw) as AdminDatabase;
      const seed = createInitialDb();
      const defaults = seed.gameModes;
      let changed = false;
      if (!Array.isArray(loaded.gameModes)) {
        loaded.gameModes = defaults;
        changed = true;
      } else {
        for (const dm of defaults) {
          if (!loaded.gameModes.some((m) => m.id === dm.id)) {
            loaded.gameModes.push(dm);
            changed = true;
          }
        }
      }
      if (loaded.ranked && Array.isArray(loaded.ranked.tiers)) {
        for (const dt of seed.ranked.tiers) {
          if (!loaded.ranked.tiers.some((t) => t.id === dt.id)) {
            loaded.ranked.tiers.push(dt);
            changed = true;
          }
        }
      }
      if (!Array.isArray(loaded.banRecords)) {
        loaded.banRecords = seed.banRecords;
        changed = true;
      }
      if (!Array.isArray(loaded.banAppeals)) {
        loaded.banAppeals = seed.banAppeals;
        changed = true;
      }
      if (!Array.isArray(loaded.recoveryCodes)) {
        loaded.recoveryCodes = [];
        changed = true;
      }
      if (!Array.isArray(loaded.suspiciousEvents)) {
        loaded.suspiciousEvents = seed.suspiciousEvents;
        changed = true;
      }
      if (!Array.isArray(loaded.playerNotifications)) {
        loaded.playerNotifications = [];
        changed = true;
      }
      cachedDb = loaded;
      if (changed) saveAdminDb(cachedDb);
      return cachedDb;
    } catch {
      // fall through to fresh bootstrap
    }
  }
  cachedDb = createInitialDb();
  saveAdminDb(cachedDb);
  return cachedDb;
}

export function saveAdminDb(db: AdminDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
  cachedDb = db;
}

export function appendAuditLog(
  db: AdminDatabase,
  entry: Omit<AdminAuditEntry, 'id' | 'timestamp'>,
): AdminAuditEntry {
  const full: AdminAuditEntry = {
    id: `aud_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  db.auditLogs.unshift(full);
  if (db.auditLogs.length > 500) {
    db.auditLogs.length = 500;
  }
  return full;
}

export function createEncryptedBackup(db: AdminDatabase, sessionSecret: string) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(sessionSecret, salt, 32);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const payload = JSON.stringify({ exportedAt: new Date().toISOString(), database: db });
  const encrypted = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    algorithm: 'AES-256-GCM',
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ciphertext: encrypted.toString('base64'),
    createdAt: new Date().toISOString(),
  };
}

export function decryptEncryptedBackup(
  bundle: { algorithm?: string; salt?: string; iv?: string; tag?: string; ciphertext?: string },
  sessionSecret: string,
): { exportedAt: string; database: AdminDatabase } {
  if (
    bundle.algorithm !== 'AES-256-GCM' ||
    !bundle.salt ||
    !bundle.iv ||
    !bundle.tag ||
    !bundle.ciphertext
  ) {
    throw new Error('INVALID_ENCRYPTED_BACKUP_FORMAT');
  }
  const salt = Buffer.from(bundle.salt, 'base64');
  const iv = Buffer.from(bundle.iv, 'base64');
  const tag = Buffer.from(bundle.tag, 'base64');
  const ciphertext = Buffer.from(bundle.ciphertext, 'base64');
  const key = crypto.scryptSync(sessionSecret, salt, 32);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  const parsed = JSON.parse(plain) as { exportedAt?: string; database?: AdminDatabase };
  if (!parsed?.database || !Array.isArray(parsed.database.staff) || !Array.isArray(parsed.database.players)) {
    throw new Error('CORRUPTED_BACKUP_SCHEMA');
  }
  return {
    exportedAt: parsed.exportedAt || new Date().toISOString(),
    database: parsed.database,
  };
}
