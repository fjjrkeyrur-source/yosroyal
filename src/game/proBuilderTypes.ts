export type ProBuilderMoveId =
  | '90s'
  | 'double_90s'
  | 'triple_90s'
  | 'protected_90s'
  | 'ramp_rush'
  | 'double_ramp_rush'
  | 'high_ground_retake'
  | 'side_jump'
  | 'thwifo_cone'
  | 'protected_cone_jump'
  | 'full_box'
  | 'double_edit'
  | 'triple_edit'
  | 'retake_combo'
  | 'mongraal_classic'
  | 'tunneling'
  | 'floor_cone_control';

export type ProBuilderComboId =
  | 'pro_90s'
  | 'high_ground'
  | 'box_fight'
  | 'retake'
  | 'tunnel'
  | 'double_edit'
  | 'triple_edit'
  | 'full_protection'
  | 'rapid_ramp'
  | 'god_builder';

export interface ProBuilderConfig {
  enabled: boolean;
  autoBuild: boolean;
  turboBuild: boolean;
  instantEdit: boolean;
  autoEdit: boolean;
  auto90s: boolean;
  autoRetakes: boolean;
  autoBox: boolean;
  autoTunnel: boolean;
  pieceControl: boolean;
  smartDefense: boolean;
  smartBuild: boolean;
  autoReset: boolean;
  buildAssist: boolean;
  buildSpeed: number; // 1 to 5
  editSpeed: number; // 1 to 5
  favoriteCombo: ProBuilderComboId;
  // Auto Enemy Push & High Ground settings
  autoPushEnabled: boolean;
  autoWalk: boolean;
  autoSprint: boolean;
  autoJump: boolean;
  autoHighGround: boolean;
  smartPathfinding: boolean;
  autoFullMatch: boolean;
  pushDistance: number; // 15 to 120m
  stopDistance: number; // 6 to 24m
  // ULTRA / GOD Auto-Play & Auto-Build upgrades
  godAutoMode: boolean;
  autoHeadshotAim: boolean;
  autoLoot: boolean;
  autoBreach: boolean;
  autoBoxHeal: boolean;
}

export type AutoPushModeStatus =
  | 'idle'
  | 'no_target'
  | 'showcase'
  | 'safe_approach'
  | 'zone_rotate'
  | 'tunneling'
  | 'detouring'
  | 'ramp_rush'
  | 'high_ground'
  | 'retaking'
  | 'piece_control'
  | 'breaching'
  | 'looting'
  | 'healing'
  | 'farming'
  | 'defending'
  | 'stopped_range';

export interface AutoPushTelemetry {
  active: boolean;
  status: AutoPushModeStatus;
  targetName: string | null;
  distance: number | null;
  heightDelta: number | null; // player.y - enemy.y
  enemyBoxed: boolean;
  pathBlocked: boolean;
  highGroundAchieved: boolean;
}

export const DEFAULT_AUTO_PUSH_TELEMETRY: AutoPushTelemetry = {
  active: false,
  status: 'idle',
  targetName: null,
  distance: null,
  heightDelta: null,
  enemyBoxed: false,
  pathBlocked: false,
  highGroundAchieved: false,
};

export interface ProBuilderAdminPolicy {
  globalEnabled: boolean;
  maxBuildSpeed: number; // 1 to 5
  maxEditSpeed: number; // 1 to 5
  allowCombosInPublic: boolean;
  trainingBoost: boolean;
}

export interface ProBuilderStats {
  movesExecuted: number;
  piecesPlaced: number;
  editsMade: number;
  best90sMs: number | null;
  bestBoxMs: number | null;
  lastCombo: string | null;
}

export const DEFAULT_PRO_BUILDER_CONFIG: ProBuilderConfig = {
  enabled: true,
  autoBuild: false,
  turboBuild: true,
  instantEdit: true,
  autoEdit: false,
  auto90s: false,
  autoRetakes: false,
  autoBox: false,
  autoTunnel: false,
  pieceControl: true,
  smartDefense: false,
  smartBuild: true,
  autoReset: false,
  buildAssist: true,
  buildSpeed: 4,
  editSpeed: 4,
  favoriteCombo: 'pro_90s',
  autoPushEnabled: false,
  autoWalk: true,
  autoSprint: true,
  autoJump: true,
  autoHighGround: true,
  smartPathfinding: true,
  autoFullMatch: true,
  pushDistance: 95,
  stopDistance: 11,
  godAutoMode: true,
  autoHeadshotAim: true,
  autoLoot: true,
  autoBreach: true,
  autoBoxHeal: true,
};

export const DEFAULT_PRO_BUILDER_ADMIN_POLICY: ProBuilderAdminPolicy = {
  globalEnabled: true,
  maxBuildSpeed: 5,
  maxEditSpeed: 5,
  allowCombosInPublic: true,
  trainingBoost: true,
};

export const DEFAULT_PRO_BUILDER_STATS: ProBuilderStats = {
  movesExecuted: 0,
  piecesPlaced: 0,
  editsMade: 0,
  best90sMs: null,
  bestBoxMs: null,
  lastCombo: null,
};

export interface ProBuilderMoveDef {
  id: ProBuilderMoveId;
  label: string;
  ar: string;
  en: string;
  pieces: number;
  category: 'height' | 'defense' | 'edit' | 'control';
}

export const PRO_BUILDER_MOVES: ProBuilderMoveDef[] = [
  { id: '90s', label: '90s', ar: '90 احترافية', en: 'Classic 90s', pieces: 4, category: 'height' },
  { id: 'double_90s', label: 'DOUBLE 90s', ar: '90 مزدوجة', en: 'Double 90s', pieces: 8, category: 'height' },
  { id: 'triple_90s', label: 'TRIPLE 90s', ar: '90 ثلاثية', en: 'Triple 90s', pieces: 12, category: 'height' },
  { id: 'protected_90s', label: 'PROTECTED 90s', ar: '90 محمية بسقف', en: 'Protected 90s', pieces: 6, category: 'height' },
  { id: 'ramp_rush', label: 'RAMP RUSH', ar: 'هجوم السلم', en: 'Ramp Rush', pieces: 6, category: 'height' },
  { id: 'double_ramp_rush', label: 'DOUBLE RAMP', ar: 'سلّم مزدوج معزّز', en: 'Double Ramp Rush', pieces: 8, category: 'height' },
  { id: 'high_ground_retake', label: 'HG RETAKE', ar: 'استعادة العلو', en: 'High Ground Retake', pieces: 7, category: 'height' },
  { id: 'side_jump', label: 'SIDE JUMP', ar: 'قفزة جانبية مع أرضية', en: 'Side Jump', pieces: 4, category: 'height' },
  { id: 'thwifo_cone', label: 'THWIFO CONE', ar: 'مخروط Thwifo', en: 'Thwifo Cone', pieces: 5, category: 'height' },
  { id: 'protected_cone_jump', label: 'CONE JUMP', ar: 'قفزة القمع المحمية', en: 'Protected Cone Jump', pieces: 5, category: 'height' },
  { id: 'full_box', label: 'FULL BOX', ar: 'صندوق حماية كامل', en: 'Full Box', pieces: 6, category: 'defense' },
  { id: 'tunneling', label: 'TUNNELING', ar: 'نفق حماية سريع', en: 'Tunneling', pieces: 8, category: 'defense' },
  { id: 'double_edit', label: 'DOUBLE EDIT', ar: 'تعديل مزدوج', en: 'Double Edit', pieces: 2, category: 'edit' },
  { id: 'triple_edit', label: 'TRIPLE EDIT', ar: 'تعديل ثلاثي', en: 'Triple Edit', pieces: 3, category: 'edit' },
  { id: 'retake_combo', label: 'RETAKE COMBO', ar: 'سلسلة Retake', en: 'Retake Combos', pieces: 8, category: 'control' },
  { id: 'mongraal_classic', label: 'MONGRAAL CLASSIC', ar: 'مونغرال كلاسيك', en: 'Mongraal Classic', pieces: 5, category: 'control' },
  { id: 'floor_cone_control', label: 'FLOOR + CONE', ar: 'سيطرة أرضية وقمع', en: 'Floor & Cone Control', pieces: 6, category: 'control' },
];

export interface ProBuilderComboDef {
  id: ProBuilderComboId;
  label: string;
  ar: string;
  en: string;
  moves: ProBuilderMoveId[];
  accent: string;
}

export const PRO_BUILDER_COMBOS: ProBuilderComboDef[] = [
  { id: 'pro_90s', label: 'PRO 90s COMBO', ar: 'كومبو 90 المحترفين', en: 'Protected + Double 90s', moves: ['protected_90s', 'double_90s'], accent: '#ef4444' },
  { id: 'high_ground', label: 'HIGH GROUND COMBO', ar: 'كومبو السيطرة على العلو', en: 'Ramp Rush + Retake', moves: ['ramp_rush', 'high_ground_retake'], accent: '#f97316' },
  { id: 'box_fight', label: 'BOX FIGHT COMBO', ar: 'كومبو البوكس فايت', en: 'Full Box + Mongraal', moves: ['full_box', 'mongraal_classic'], accent: '#f59e0b' },
  { id: 'retake', label: 'RETAKE COMBO', ar: 'كومبو الاستعادة', en: 'Thwifo Cone + Side Jump', moves: ['thwifo_cone', 'side_jump'], accent: '#eab308' },
  { id: 'tunnel', label: 'TUNNEL COMBO', ar: 'كومبو النفق الآمن', en: 'Double Tunnel Run', moves: ['tunneling', 'tunneling'], accent: '#22c55e' },
  { id: 'double_edit', label: 'DOUBLE EDIT COMBO', ar: 'كومبو التعديل المزدوج', en: 'Floor+Cone + Double Edit', moves: ['floor_cone_control', 'double_edit'], accent: '#06b6d4' },
  { id: 'triple_edit', label: 'TRIPLE EDIT COMBO', ar: 'كومبو التعديل الثلاثي', en: 'Ramp + Triple Edit', moves: ['ramp_rush', 'triple_edit'], accent: '#3b82f6' },
  { id: 'full_protection', label: 'FULL PROTECTION', ar: 'كومبو الحماية القصوى', en: 'Full Box + Floor/Cone', moves: ['full_box', 'floor_cone_control'], accent: '#8b5cf6' },
  { id: 'rapid_ramp', label: 'RAPID RAMP COMBO', ar: 'كومبو الصعود السريع', en: 'Double Ramp + Cone Jump', moves: ['double_ramp_rush', 'protected_cone_jump'], accent: '#ec4899' },
  { id: 'god_builder', label: 'GOD BUILDER COMBO', ar: 'كومبو البناء الخارق', en: '90s + Retake + Box + Edit', moves: ['90s', 'high_ground_retake', 'full_box', 'double_edit'], accent: '#f43f5e' },
];

const CFG_KEY = 'yosbros_pro_builder_cfg_v1';
const POLICY_KEY = 'yosbros_pro_builder_policy_v1';
const STATS_KEY = 'yosbros_pro_builder_stats_v1';

export function loadProBuilderConfig(): ProBuilderConfig {
  try {
    const raw = localStorage.getItem(CFG_KEY);
    if (!raw) return { ...DEFAULT_PRO_BUILDER_CONFIG };
    const parsed = JSON.parse(raw) as Partial<ProBuilderConfig>;
    return {
      ...DEFAULT_PRO_BUILDER_CONFIG,
      ...parsed,
      buildSpeed: Math.max(1, Math.min(5, Math.round(Number(parsed.buildSpeed ?? 4)))),
      editSpeed: Math.max(1, Math.min(5, Math.round(Number(parsed.editSpeed ?? 4)))),
      pushDistance: Math.max(15, Math.min(120, Math.round(Number(parsed.pushDistance ?? 75)))),
      stopDistance: Math.max(6, Math.min(24, Math.round(Number(parsed.stopDistance ?? 12)))),
    };
  } catch {
    return { ...DEFAULT_PRO_BUILDER_CONFIG };
  }
}

export function saveProBuilderConfig(cfg: ProBuilderConfig): void {
  try {
    localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

export function loadProBuilderAdminPolicy(): ProBuilderAdminPolicy {
  try {
    const raw = localStorage.getItem(POLICY_KEY);
    if (!raw) return { ...DEFAULT_PRO_BUILDER_ADMIN_POLICY };
    return { ...DEFAULT_PRO_BUILDER_ADMIN_POLICY, ...(JSON.parse(raw) as Partial<ProBuilderAdminPolicy>) };
  } catch {
    return { ...DEFAULT_PRO_BUILDER_ADMIN_POLICY };
  }
}

export function saveProBuilderAdminPolicy(policy: ProBuilderAdminPolicy): void {
  try {
    localStorage.setItem(POLICY_KEY, JSON.stringify(policy));
  } catch {
    // ignore storage errors
  }
}

export function loadProBuilderStats(): ProBuilderStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return { ...DEFAULT_PRO_BUILDER_STATS };
    return { ...DEFAULT_PRO_BUILDER_STATS, ...(JSON.parse(raw) as Partial<ProBuilderStats>) };
  } catch {
    return { ...DEFAULT_PRO_BUILDER_STATS };
  }
}

export function saveProBuilderStats(stats: ProBuilderStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage errors
  }
}
