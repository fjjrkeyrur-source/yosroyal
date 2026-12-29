import type { DevPanelConfig } from '../game/types';

export const DEFAULT_DEV_PANEL_CONFIG: DevPanelConfig = {
  espEnabled: false,
  espBoxes: true,
  espBoxStyle: 'corners',
  espNames: true,
  espDistance: true,
  espHealth: true,
  espShield: true,
  espSkeleton: true,
  espTracers: false,
  espMaxRange: 180,
  lootEsp: true,
  itemInfo: true,
  botColor: '#ef4444',
  targetColor: '#facc15',
  lootColor: '#22d3ee',
  aimbotEnabled: false,
  aimbotFov: 120,
  aimbotShowFov: true,
  aimbotSmooth: 0.65,
  aimbotBone: 'head',
  aimbotAutoFire: false,
  sssMode: false,
  kiprMode: false,
  rapidFire: false,
  fireRateMult: 1.0,
  damageMult: 1.0,
  noRecoil: false,
  wallbang: false,
  flyEnabled: false,
  noClip: false,
  speedMult: 1.0,
  highJumpMult: 1.0,
  godMode: false,
  infiniteAmmo: false,
  infMats: false,
  instantShieldRegen: false,
  autoEnterMatch: false,
  autoPlayEnabled: false,
};

let memoryDevToken: string | null = null;

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'YOSBROS-DEV-PANEL',
    ...extra,
  };
  if (memoryDevToken) {
    headers.Authorization = `Bearer ${memoryDevToken}`;
  }
  return headers;
}

export function hasDevSessionToken(): boolean {
  return Boolean(memoryDevToken);
}

export function clearDevSessionToken(): void {
  memoryDevToken = null;
}

export interface DevEligibilityPayload {
  eligible: boolean;
  reason: string;
  mustChangePassword: boolean;
}

export interface DevLoginPayload {
  token: string;
  authorizedBy: string;
  mustChangePassword: boolean;
  allowedEmails: string[];
  savedConfig?: Partial<DevPanelConfig> | null;
}

export interface DevSessionPayload {
  authenticated: boolean;
  authorizedBy: string;
  mustChangePassword: boolean;
  allowedEmails: string[];
  savedConfig?: Partial<DevPanelConfig> | null;
}

export const devPanelApi = {
  async checkEligibility(email?: string | null): Promise<DevEligibilityPayload> {
    const qs = email ? `?email=${encodeURIComponent(email)}` : '';
    const res = await fetch(`/api/dev-panel/eligibility${qs}`, { credentials: 'include' });
    if (!res.ok) return { eligible: false, reason: 'error', mustChangePassword: false };
    return (await res.json()) as DevEligibilityPayload;
  },

  async login(password: string, email?: string | null): Promise<DevLoginPayload> {
    const res = await fetch('/api/dev-panel/login', {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ password, email: email || undefined }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'LOGIN_FAILED');
    }
    memoryDevToken = data.token;
    return data as DevLoginPayload;
  },

  async getSession(): Promise<DevSessionPayload | null> {
    const res = await fetch('/api/dev-panel/session', {
      credentials: 'include',
      headers: authHeaders(),
    });
    if (!res.ok) {
      memoryDevToken = null;
      return null;
    }
    return (await res.json()) as DevSessionPayload;
  },

  async saveConfig(config: DevPanelConfig): Promise<void> {
    await fetch('/api/dev-panel/config', {
      method: 'PUT',
      credentials: 'include',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ config }),
    }).catch(() => {});
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<{ ok: boolean; mustChangePassword: boolean }> {
    const res = await fetch('/api/dev-panel/change-password', {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'CHANGE_PASSWORD_FAILED');
    }
    return data;
  },

  async updateAllowedEmails(action: 'add' | 'remove', email: string): Promise<{ ok: boolean; allowedEmails: string[] }> {
    const res = await fetch('/api/dev-panel/allowed-emails', {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ action, email }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'EMAIL_UPDATE_FAILED');
    }
    return data;
  },

  async logout(): Promise<void> {
    memoryDevToken = null;
    await fetch('/api/dev-panel/logout', {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(),
    }).catch(() => {});
  },
};
