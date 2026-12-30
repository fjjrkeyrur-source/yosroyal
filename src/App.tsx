import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Bell, X } from 'lucide-react';
import { adminApi, antiCheatApi, type PlayerBanStatusPayload, type PublicGameConfig } from './admin/adminApi';
import { DEFAULT_DEV_PANEL_CONFIG, devPanelApi } from './admin/devPanelApi';
import { auth } from './firebase/firebase';
import {
  loadCloudSave,
  mergeCloudIntoLocal,
  saveCloudProgress,
  signInWithGooglePopup,
  signOutCloud,
} from './firebase/cloudSaveService';
import { LobbyOverlay } from './components/LobbyOverlay';
import { LobbyTopBar } from './components/LobbyTopBar';
import { MatchHud } from './components/MatchHud';
import { SquadChatPanel } from './components/SquadChatPanel';
import { SocialSquadsModal } from './components/SocialSquadsModal';
import { AccountShopModal, type PermanentLoginPayload } from './components/AccountShopModal';
import {
  ACCOUNT_SHOP_MAP,
  OG_TRIAL_ALL_COSMETIC_IDS,
  type AccountShopTierDef,
  type AccountTierId,
} from './game/accountShopData';
import { SOCIAL_SQUADS, pickNextRichSkin, type SocialSquadDef } from './game/socialSquadsData';
import { squadVoice } from './game/squadVoice';
import { PrimeAndGemsScreen } from './components/PrimeAndGemsScreen';
import { GiftCenterScreen } from './components/GiftCenterScreen';
import { TestLabScreen } from './components/TestLabScreen';
import { PartnerProgramScreen } from './components/PartnerProgramScreen';
import { SkinRedeemCenterScreen } from './components/SkinRedeemCenterScreen';
import { ForbiddenCollectionScreen } from './components/ForbiddenCollectionScreen';
import { ItachiCollectionScreen } from './components/ItachiCollectionScreen';
import { NarutoCollectionScreen } from './components/NarutoCollectionScreen';
import { HipHopCollectionScreen } from './components/HipHopCollectionScreen';
import { CosmicBunnyEventScreen } from './components/CosmicBunnyEventScreen';
import { CrimsonEclipseEventScreen } from './components/CrimsonEclipseEventScreen';
import { Vault50Screen } from './components/Vault50Screen';
import { LuckRoyaleScreen } from './components/LuckRoyaleScreen';
import { MagicCubeMainScreen } from './components/MagicCubeMainScreen';
import { YoskiroLobbyIntro } from './components/YoskiroLobbyIntro';
import { SecretRedPanel } from './components/SecretRedPanel';
import { ProBuilderPanel } from './components/ProBuilderPanel';
import { BanScreen } from './components/BanScreen';
import { primeApi, type PlayerEconomySnapshot } from './game/primeApi';
import { partnerApi, type PartnerBadgePublic, type PartnerMePayload } from './game/partnerApi';
import { clientAntiCheat } from './game/antiCheatClient';
import type { BanRecord } from '../server/adminTypes';
import {
  DEFAULT_AUTO_PUSH_TELEMETRY,
  loadProBuilderAdminPolicy,
  loadProBuilderConfig,
  loadProBuilderStats,
  saveProBuilderConfig,
  saveProBuilderStats,
  type AutoPushTelemetry,
  type ProBuilderAdminPolicy,
  type ProBuilderConfig,
  type ProBuilderStats,
} from './game/proBuilderTypes';
import { isFullscreenActive, subscribeFullscreenChange, toggleAppFullscreen } from './utils/fullscreen';
import { squadClient, type SquadClientState } from './game/squadClient';
import { GuildScreen } from './components/GuildScreen';
import { ProfileScreen } from './components/ProfileScreenFF';
import {
  AdminPanelScreen,
  EventsNewsScreen,
  RankedScreen,
  SettingsScreen,
  SquadFriendsScreen,
  TournamentsScreen,
} from './components/MetaScreens';
import { FpsCounter } from './components/FpsCounter';
import { ModePickerModal } from './components/ModePickerModal';
import { OnlineRoomsModal } from './components/OnlineRoomsModal';
import { BattlePassScreen, LockerScreen, QuestsScreen } from './components/ProgressionScreens';
import { yosAudio } from './game/audio';
import { BattleEngine } from './game/battleEngine';
import { StudioAnimMode } from './game/characterModel';
import { BATTLE_PASS_REWARDS, SEASON3_BATTLE_PASS_REWARDS, BOT_NAMES, COSMETIC_MAP, COSMETICS, GAME_MODES, GRANDMASTER_MIN_POINTS } from './game/data';
import type { SelfAdminAction } from './admin/GodAdminPortal';
import { LobbyStageController, StudioCameraFocus, StudioLightingPreset } from './game/lobbyScene';
import { setGlobalTargetFps } from './game/frameScheduler';
import { prewarmWorldTextures } from './game/threeUtils';
import {
  addPlayerReport,
  applyMatchOutcome,
  applyXpAndLevel,
  createInitialSave,
  ensureOwnerAccountCosmetics,
  ensureOwnerEliteParty,
  loadSave,
  mergeCoreFriends,
  OWNER_ACCOUNT_EMAIL,
  OWNER_ELITE_PARTY,
  persistSave,
  sanitizeChatText,
  setLoadoutClass,
  stripUnredeemedCodeSkins,
} from './game/saveStore';
import {
  CharacterCustomization,
  DevPanelConfig,
  FacialExpression,
  GameModeId,
  GameSettings,
  HudSnapshot,
  MatchResultSummary,
  PlayerClassId,
  PlayerSave,
  ScreenId,
  TrainingSubMode,
} from './game/types';

export default function App() {
  const [save, setSave] = useState<PlayerSave>(() => loadSave());
  const [screen, setScreen] = useState<ScreenId>('lobby');
  const [modePickerOpen, setModePickerOpen] = useState(false);
  const [onlineRoomsOpen, setOnlineRoomsOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [shopPreviewSkin, setShopPreviewSkin] = useState<string | null>(null);
  const [lobbyEmote, setLobbyEmote] = useState<string | null>(null);
  const [yoskiroIntroOpen, setYoskiroIntroOpen] = useState(false);
  const yoskiroIntroPlayedRef = useRef(false);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const hudRef = useRef<HudSnapshot | null>(null);
  hudRef.current = hud;
  const [squadChatOpen, setSquadChatOpen] = useState(false);
  const [socialSquadsOpen, setSocialSquadsOpen] = useState(false);
  const [activeSocialSquadId, setActiveSocialSquadId] = useState<string | null>(null);
  const [autoFlexRich, setAutoFlexRich] = useState(true);
  const [socialKarmaBonus, setSocialKarmaBonus] = useState<number>(() => {
    try {
      const raw = Number(localStorage.getItem('yos_social_karma_bonus') || '0');
      return Number.isFinite(raw) ? Math.min(18, Math.max(0, Math.floor(raw))) : 0;
    } catch {
      return 0;
    }
  });
  const originalPartyBackupRef = useRef<PlayerSave['partyMembers'] | null>(null);
  const [accountShopOpen, setAccountShopOpen] = useState(false);
  const [ownedAccountTiers, setOwnedAccountTiers] = useState<AccountTierId[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem('yos_owned_account_tiers') || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [activeAccountTier, setActiveAccountTier] = useState<AccountTierId | null>(null);
  const activeAccountTierRef = useRef<AccountTierId | null>(null);
  activeAccountTierRef.current = activeAccountTier;
  const [activePermanentAccount, setActivePermanentAccount] = useState<{
    email: string;
    tierId: AccountTierId;
    syncToken: string;
    trialGems: number;
  } | null>(null);
  const [trialGemsBalance, setTrialGemsBalance] = useState<number>(0);
  const trialGemsBalanceRef = useRef<number>(0);
  trialGemsBalanceRef.current = trialGemsBalance;
  const originalAccountBackupRef = useRef<{
    displayName: string;
    level: number;
    rankPoints: number;
    yosCoins: number;
    hasPremiumPass: boolean;
    hasSeason3PremiumPass: boolean;
    ownedCosmetics: string[];
    skinId: string;
    equipped?: PlayerSave['equipped'];
    partyMembers?: PlayerSave['partyMembers'];
    ownerSquadCustomized?: boolean;
    presets?: PlayerSave['presets'];
  } | null>((() => {
    try {
      const rawV3 = localStorage.getItem('yos_original_account_backup_v3');
      if (rawV3) {
        const parsed = JSON.parse(rawV3);
        if (parsed && typeof parsed === 'object') return parsed;
      }
      const rawV2 = localStorage.getItem('yos_original_account_backup_v2');
      if (rawV2) {
        const parsed = JSON.parse(rawV2);
        if (parsed && typeof parsed === 'object') return parsed;
      }
      return null;
    } catch {
      return null;
    }
  })());
  const [matchChatOpen, setMatchChatOpen] = useState(false);
  const [squadChatSending, setSquadChatSending] = useState(false);
  const [squadChatError, setSquadChatError] = useState<string | null>(null);
  const [matchSummary, setMatchSummary] = useState<MatchResultSummary | null>(null);
  const [matchNonce, setMatchNonce] = useState(0);
  const [liveConfig, setLiveConfig] = useState<PublicGameConfig | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudStatus, setCloudStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [lastCloudSaveAt, setLastCloudSaveAt] = useState<string | null>(null);
  const [studioFocus, setStudioFocus] = useState<StudioCameraFocus>('full');
  const [studioLight, setStudioLight] = useState<StudioLightingPreset>('rift');
  const [studioAnim, setStudioAnim] = useState<StudioAnimMode>('idle');
  const [studioExpression, setStudioExpression] = useState<FacialExpression>('neutral');
  const [squadState, setSquadState] = useState<SquadClientState>(() => squadClient.getState());
  const [devEligible, setDevEligible] = useState(false);
  const [devAuthed, setDevAuthed] = useState(false);
  const [devConfig, setDevConfig] = useState<DevPanelConfig>(() => ({ ...DEFAULT_DEV_PANEL_CONFIG }));
  const [proBuilderConfig, setProBuilderConfig] = useState<ProBuilderConfig>(() => loadProBuilderConfig());
  const [proBuilderPolicy, setProBuilderPolicy] = useState<ProBuilderAdminPolicy>(() => loadProBuilderAdminPolicy());
  const [proBuilderStats, setProBuilderStats] = useState<ProBuilderStats>(() => loadProBuilderStats());
  const [autoPushTelemetry, setAutoPushTelemetry] = useState<AutoPushTelemetry>(() => ({ ...DEFAULT_AUTO_PUSH_TELEMETRY }));
  const [isFullscreen, setIsFullscreen] = useState(() => isFullscreenActive());
  const [banStatus, setBanStatus] = useState<PlayerBanStatusPayload | null>(null);
  const [primeSnapshot, setPrimeSnapshot] = useState<PlayerEconomySnapshot | null>(null);
  const [partnerBadges, setPartnerBadges] = useState<PartnerBadgePublic[]>([]);
  const [partnerMe, setPartnerMe] = useState<PartnerMePayload | null>(null);
  const [gemPulse, setGemPulse] = useState(false);
  const partnerInteractedRef = useRef(false);
  const [matchLaunchOpts, setMatchLaunchOpts] = useState<{
    tournament: boolean;
    spectate: boolean;
    testWeaponId?: string;
  }>({
    tournament: false,
    spectate: false,
  });
  const matchLaunchOptsRef = useRef(matchLaunchOpts);
  matchLaunchOptsRef.current = matchLaunchOpts;
  const seenServerNotifIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let alive = true;
    const effectiveEmail = cloudUser?.email ?? save.cloudLinkedEmail;
    primeApi
      .getMe(save.id, save.displayName, effectiveEmail)
      .then((snap) => {
        if (!alive) return;
        setPrimeSnapshot(snap);
        if (activeAccountTierRef.current) return;
        if (snap.unlockedCosmetics.length > 0) {
          let receivedYoskiro = false;
          let receivedCrimsonFang = false;
          let receivedCosmicBunny = false;
          let receivedCrimsonEclipse = false;
          setSave((prev) => {
            const missing = snap.unlockedCosmetics.filter((id) => !prev.ownedCosmetics.includes(id));
            if (missing.length === 0) return prev;
            if (missing.includes('skin_yoskiro') || missing.includes('skin_yoskiro_queen')) {
              receivedYoskiro = true;
            }
            if (missing.includes('skin_crimson_fang')) {
              receivedCrimsonFang = true;
            }
            if (missing.includes('skin_cosmic_bunny_zero')) {
              receivedCosmicBunny = true;
            }
            if (missing.includes('skin_crimson_eclipse')) {
              receivedCrimsonEclipse = true;
            }
            const newNotifs = [...prev.notifications];
            if (receivedCrimsonEclipse) {
              newNotifs.unshift({
                id: `notif_crimson_eclipse_${Date.now()}`,
                text: {
                  ar: 'تمت إضافة سكن الكسوف القرمزي الخارق (NO.00001) إلى حسابك!',
                  en: 'CRIMSON ECLIPSE ZERO (NO.00001) has been added to your account!',
                },
                read: false,
                at: new Date().toISOString(),
              });
            }
            if (receivedCosmicBunny) {
              newNotifs.unshift({
                id: `notif_cosmic_bunny_${Date.now()}`,
                text: {
                  ar: 'تمت إضافة سكن أرنب الكوزموس الخارق (NO.00001) إلى حسابك!',
                  en: 'COSMIC BUNNY ZERO (NO.00001) has been added to your account!',
                },
                read: false,
                at: new Date().toISOString(),
              });
            }
            if (receivedCrimsonFang) {
              newNotifs.unshift({
                id: `notif_crimson_fang_${Date.now()}`,
                text: {
                  ar: 'تم فتح سكن CRIMSON FANG — الناب القرمزي في خزانتك!',
                  en: 'CRIMSON FANG has been unlocked in your Locker!',
                },
                read: false,
                at: new Date().toISOString(),
              });
            }
            if (receivedYoskiro) {
              newNotifs.unshift({
                id: `notif_yoskiro_${Date.now()}`,
                text: {
                  ar: '👑 تم إرسال مجموعة YOSKIRO — الملك المحظور إلى حسابك!',
                  en: '👑 YOSKIRO — THE FORBIDDEN KING Collection has been delivered to your account!',
                },
                read: false,
                at: new Date().toISOString(),
              });
            }
            return {
              ...prev,
              ownedCosmetics: [...prev.ownedCosmetics, ...missing],
              notifications: newNotifs.slice(0, 60),
            };
          });
          window.setTimeout(() => {
            if (!alive) return;
            if (receivedCrimsonEclipse) {
              setToast(
                saveRef.current.settings.language === 'ar'
                  ? 'تمت إضافة الكسوف القرمزي الخارق (NO.00001) إلى حسابك!'
                  : 'CRIMSON ECLIPSE ZERO (NO.00001) added to your account!',
              );
              window.setTimeout(() => setToast(null), 3800);
            } else if (receivedCosmicBunny) {
              setToast(
                saveRef.current.settings.language === 'ar'
                  ? 'تمت إضافة أرنب الكوزموس الخارق (NO.00001) إلى حسابك!'
                  : 'COSMIC BUNNY ZERO (NO.00001) added to your account!',
              );
              window.setTimeout(() => setToast(null), 3800);
            } else if (receivedCrimsonFang) {
              setToast(
                saveRef.current.settings.language === 'ar'
                  ? 'تم فتح سكن CRIMSON FANG — الناب القرمزي في خزانتك!'
                  : 'CRIMSON FANG has been unlocked in your Locker!',
              );
              window.setTimeout(() => setToast(null), 3600);
            } else if (receivedYoskiro) {
              setToast(
                saveRef.current.settings.language === 'ar'
                  ? '👑 وصلك سكن YOSKIRO — الملك المحظور في خزانتك!'
                  : '👑 You received YOSKIRO — THE FORBIDDEN KING in your Locker!',
              );
              window.setTimeout(() => setToast(null), 3600);
            }
          }, 0);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [save.id, cloudUser?.email, save.cloudLinkedEmail]);

  const handlePrimeSnapshotUpdate = useCallback(
    (next: PlayerEconomySnapshot, unlockedCosmeticIds?: string[], xpEarned?: number) => {
      setPrimeSnapshot((prev) => {
        if (prev && next.wallet.balance > prev.wallet.balance) {
          setGemPulse(true);
          window.setTimeout(() => setGemPulse(false), 900);
        }
        return next;
      });
      if (activeAccountTierRef.current) return;
      const toUnlock = Array.from(new Set([...(next.unlockedCosmetics || []), ...(unlockedCosmeticIds || [])]));
      if (toUnlock.length > 0 || (xpEarned && xpEarned > 0)) {
        setSave((prev) => {
          let updated = prev;
          const missing = toUnlock.filter((id) => !prev.ownedCosmetics.includes(id));
          if (missing.length > 0) {
            updated = { ...updated, ownedCosmetics: [...updated.ownedCosmetics, ...missing] };
          }
          if (xpEarned && xpEarned > 0) {
            updated = applyXpAndLevel(updated, xpEarned).save;
          }
          return updated;
        });
      }
    },
    [],
  );

  const handleUnlockCosmeticIds = useCallback((ids: string[]) => {
    if (!ids.length || activeAccountTierRef.current) return;
    setSave((prev) => {
      const missing = ids.filter((id) => !prev.ownedCosmetics.includes(id));
      if (missing.length === 0) return prev;
      return { ...prev, ownedCosmetics: [...prev.ownedCosmetics, ...missing] };
    });
  }, []);

  const refreshPartnerBadges = useCallback(() => {
    partnerApi
      .getBadges()
      .then((res) => setPartnerBadges(res.badges))
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshPartnerBadges();
    const id = window.setInterval(refreshPartnerBadges, 60_000);
    return () => window.clearInterval(id);
  }, [refreshPartnerBadges]);

  useEffect(() => {
    if (
      screen === 'lobby' &&
      (save.equipped.skinId === 'skin_yoskiro' || save.equipped.skinId === 'skin_yoskiro_queen') &&
      save.settings.yoskiroIntroEnabled !== false &&
      !yoskiroIntroPlayedRef.current
    ) {
      yoskiroIntroPlayedRef.current = true;
      setYoskiroIntroOpen(true);
    }
  }, [screen, save.equipped.skinId, save.settings.yoskiroIntroEnabled]);

  useEffect(() => {
    let alive = true;
    const effectiveEmail = cloudUser?.email ?? save.cloudLinkedEmail;
    partnerApi
      .getMe(save.id, effectiveEmail, save.displayName)
      .then((res) => {
        if (!alive) return;
        setPartnerMe(res);
        if (res.isPartner) refreshPartnerBadges();
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [save.id, cloudUser?.email, save.cloudLinkedEmail, save.displayName, refreshPartnerBadges]);

  // Track real user interactions for qualified server-side Partner activity (never counts idle tabs)
  useEffect(() => {
    if (!partnerMe?.isPartner || partnerMe.partner?.status !== 'active') return;
    const mark = () => {
      partnerInteractedRef.current = true;
    };
    window.addEventListener('pointerdown', mark, { passive: true });
    window.addEventListener('keydown', mark, { passive: true });
    window.addEventListener('touchstart', mark, { passive: true });
    const id = window.setInterval(() => {
      if (!partnerInteractedRef.current || document.hidden) return;
      partnerInteractedRef.current = false;
      const activityKind =
        screen === 'playing' ? 'match' : screen === 'lab' ? 'lab' : 'lobby_active';
      partnerApi
        .sendActivity({ playerId: save.id, interacted: true, activityKind })
        .then((res) => {
          if (res.me) setPartnerMe(res.me);
          if (res.economySnapshot) handlePrimeSnapshotUpdate(res.economySnapshot);
          if (res.paidOut) {
            showToast(
              save.settings.language === 'ar'
                ? 'تم إيداع 100,000 YOS GEMS في محفظتك!'
                : '100,000 YOS GEMS credited to your YOS Wallet!',
            );
          }
        })
        .catch(() => {});
    }, 45_000);
    return () => {
      window.removeEventListener('pointerdown', mark);
      window.removeEventListener('keydown', mark);
      window.removeEventListener('touchstart', mark);
      window.clearInterval(id);
    };
  }, [partnerMe?.isPartner, partnerMe?.partner?.status, save.id, save.settings.language, screen, handlePrimeSnapshotUpdate]);

  const selfPartnerBadge = partnerBadges.find((b) => b.playerId === save.id) ?? null;
  const isActivePartner = Boolean(
    selfPartnerBadge || (partnerMe?.isPartner && partnerMe.partner?.status === 'active' && partnerMe.partner?.verified),
  );

  useEffect(() => {
    if (screen === 'partners' && !isActivePartner) {
      setScreen('lobby');
    }
  }, [screen, isActivePartner]);

  useEffect(() => {
    return subscribeFullscreenChange((active) => {
      setIsFullscreen(active);
    });
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    const preferLandscape = typeof window !== 'undefined' && window.innerWidth < 1024;
    void toggleAppFullscreen(preferLandscape).then((active) => setIsFullscreen(active));
  }, []);

  const lobbyHostRef = useRef<HTMLDivElement>(null);
  const gameHostRef = useRef<HTMLDivElement>(null);
  const lobbyCtrlRef = useRef<LobbyStageController | null>(null);
  const battleEngineRef = useRef<BattleEngine | null>(null);
  const lastSyncedDigestRef = useRef<string>('');
  const syncInFlightRef = useRef<Promise<'loaded' | 'saved' | 'error'> | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;

  const lang = save.settings.language;

  const isProtectedOwner = Boolean(
    cloudUser?.emailVerified && cloudUser.email?.toLowerCase() === OWNER_ACCOUNT_EMAIL,
  );
  const isOwnerAccount = Boolean(
    (cloudUser?.email ?? save.cloudLinkedEmail ?? '').trim().toLowerCase() === OWNER_ACCOUNT_EMAIL,
  );
  const effectiveIsOwner = isOwnerAccount && !activeAccountTier;

  // Mask server-unlocked skins, membership & wallet balance for all screens while inside a Trial Account
  // (keep real `primeSnapshot` strictly for `AccountShopModal` purchases).
  const effectivePrimeSnapshot = useMemo<PlayerEconomySnapshot | null>(() => {
    if (!activeAccountTier) return primeSnapshot;
    const tierDef = ACCOUNT_SHOP_MAP[activeAccountTier];
    if (!primeSnapshot) return null;
    return {
      ...primeSnapshot,
      wallet: {
        ...primeSnapshot.wallet,
        balance: Math.max(0, Number.isFinite(trialGemsBalance) ? trialGemsBalance : tierDef.trialGems),
        infinite: false,
      },
      unlockedCosmetics: [],
      membership: null,
    };
  }, [activeAccountTier, trialGemsBalance, primeSnapshot]);

  const buildTrialStarterCosmetics = useCallback((tier: AccountShopTierDef) => {
    const base = tier.includeAllCosmetics ? OG_TRIAL_ALL_COSMETIC_IDS : tier.skinIds;
    return Array.from(
      new Set([
        ...base,
        'pants_default',
        'pick_photon',
        'glider_comet',
        'back_wings_mini',
        'emote_victory_wave',
        'wrap_neon_violet',
      ]),
    );
  }, []);

  const captureOriginalAccountBackup = useCallback(() => {
    if (originalAccountBackupRef.current) return;
    const cur = saveRef.current;
    const backup = {
      displayName: cur.displayName,
      level: cur.level,
      rankPoints: cur.rankPoints,
      yosCoins: cur.yosCoins,
      hasPremiumPass: cur.hasPremiumPass,
      hasSeason3PremiumPass: cur.hasSeason3PremiumPass,
      ownedCosmetics: [...cur.ownedCosmetics],
      skinId: cur.equipped.skinId,
      equipped: {
        ...cur.equipped,
        ...(cur.equipped.custom ? { custom: { ...cur.equipped.custom } } : {}),
      },
      partyMembers: cur.partyMembers.map((m) => ({ ...m })),
      ownerSquadCustomized: Boolean(cur.ownerSquadCustomized),
      presets: cur.presets.map((p) => ({
        ...p,
        ...(p.custom ? { custom: { ...p.custom } } : {}),
      })),
    };
    originalAccountBackupRef.current = backup;
    try {
      localStorage.setItem('yos_original_account_backup_v3', JSON.stringify(backup));
      localStorage.removeItem('yos_original_account_backup_v2');
    } catch {
      // ignore
    }
  }, []);

  const enterTrialAccount = useCallback(
    (tier: AccountShopTierDef) => {
      captureOriginalAccountBackup();
      activeAccountTierRef.current = tier.id;
      setActivePermanentAccount(null);
      setActiveAccountTier(tier.id);
      setTrialGemsBalance(tier.trialGems);
      setShopPreviewSkin(null);
      setActiveSocialSquadId(null);
      try {
        localStorage.setItem('yos_active_account_tier', tier.id);
      } catch {
        // ignore
      }
      const trialName = lang === 'ar' ? tier.displayNameTagAr : tier.displayNameTagEn;
      const trialCosmetics = buildTrialStarterCosmetics(tier);
      setSave((prev) => ({
        ...prev,
        displayName: trialName,
        level: tier.level,
        rankPoints: tier.rankPoints,
        yosCoins: tier.bonusCoins,
        hasPremiumPass: tier.hasPremiumPass,
        hasSeason3PremiumPass: tier.hasSeason3PremiumPass,
        ownerSquadCustomized: false,
        ownedCosmetics: trialCosmetics,
        presets: [],
        equipped: {
          skinId: tier.primarySkinId,
          pantsId: 'pants_default',
          pickaxeId: 'pick_photon',
          gliderId: 'glider_comet',
          backblingId: 'back_wings_mini',
          emoteId: 'emote_victory_wave',
          wrapId: 'wrap_neon_violet',
          classId: 'assault',
        },
        partyMembers: [
          {
            id: 'self',
            name: trialName,
            skinId: tier.primarySkinId,
            isLeader: true,
            isBot: false,
            ready: true,
          },
        ],
      }));
    },
    [buildTrialStarterCosmetics, captureOriginalAccountBackup, lang],
  );

  const enterPermanentAccount = useCallback(
    (payload: PermanentLoginPayload) => {
      captureOriginalAccountBackup();
      const tierDef = ACCOUNT_SHOP_MAP[payload.tierId] ?? ACCOUNT_SHOP_MAP.poor;
      activeAccountTierRef.current = payload.tierId;
      setActiveAccountTier(payload.tierId);
      setTrialGemsBalance(payload.account.trialGems);
      setActivePermanentAccount({
        email: payload.accountEmail,
        tierId: payload.tierId,
        syncToken: payload.syncToken,
        trialGems: payload.account.trialGems,
      });
      setShopPreviewSkin(null);
      setActiveSocialSquadId(null);
      try {
        localStorage.setItem('yos_active_account_tier', payload.tierId);
      } catch {
        // ignore
      }
      const acc = payload.account;
      const safeEquipped: PlayerSave['equipped'] = {
        skinId: acc.equipped?.skinId || tierDef.primarySkinId,
        pantsId: acc.equipped?.pantsId || 'pants_default',
        pickaxeId: acc.equipped?.pickaxeId || 'pick_photon',
        gliderId: acc.equipped?.gliderId || 'glider_comet',
        backblingId: acc.equipped?.backblingId || 'back_wings_mini',
        emoteId: acc.equipped?.emoteId || 'emote_victory_wave',
        wrapId: acc.equipped?.wrapId || 'wrap_neon_violet',
        classId: acc.equipped?.classId || 'assault',
        ...(acc.equipped?.custom ? { custom: { ...acc.equipped.custom } } : {}),
      };
      const safeParty: PlayerSave['partyMembers'] =
        Array.isArray(acc.partyMembers) && acc.partyMembers.length > 0
          ? acc.partyMembers.map((m) => ({ ...m }))
          : [
              {
                id: 'self',
                name: acc.displayName,
                skinId: safeEquipped.skinId,
                isLeader: true,
                isBot: false,
                ready: true,
              },
            ];
      setSave((prev) => ({
        ...prev,
        displayName: acc.displayName,
        level: acc.level,
        rankPoints: acc.rankPoints,
        yosCoins: acc.yosCoins,
        hasPremiumPass: acc.hasPremiumPass,
        hasSeason3PremiumPass: acc.hasSeason3PremiumPass,
        ownerSquadCustomized: false,
        ownedCosmetics: acc.ownedCosmetics.length > 0 ? [...acc.ownedCosmetics] : [...tierDef.skinIds],
        presets: [],
        equipped: safeEquipped,
        partyMembers: safeParty,
      }));
    },
    [captureOriginalAccountBackup],
  );

  // Sync progress back to server forever whenever inside a claimed permanent email account
  useEffect(() => {
    if (!activePermanentAccount) return;
    const timer = window.setTimeout(() => {
      const cur = saveRef.current;
      void fetch('/api/account-shop/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountEmail: activePermanentAccount.email,
          syncToken: activePermanentAccount.syncToken,
          account: {
            displayName: cur.displayName,
            level: cur.level,
            rankPoints: cur.rankPoints,
            yosCoins: cur.yosCoins,
            trialGems: activePermanentAccount.trialGems,
            hasPremiumPass: cur.hasPremiumPass,
            hasSeason3PremiumPass: cur.hasSeason3PremiumPass,
            ownedCosmetics: cur.ownedCosmetics,
            equipped: cur.equipped,
            partyMembers: cur.partyMembers,
          },
        }),
      }).catch(() => {});
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [activePermanentAccount, save]);

  const exitTrialAccountAndRestore = useCallback(
    (silent = false) => {
      const backup = originalAccountBackupRef.current;
      activeAccountTierRef.current = null;
      setActiveAccountTier(null);
      setActivePermanentAccount(null);
      setTrialGemsBalance(0);
      setShopPreviewSkin(null);
      originalAccountBackupRef.current = null;
      try {
        localStorage.removeItem('yos_active_account_tier');
        localStorage.removeItem('yos_original_account_backup_v3');
        localStorage.removeItem('yos_original_account_backup_v2');
      } catch {
        // ignore
      }
      if (backup) {
        const serverUnlocked = primeSnapshot?.unlockedCosmetics ?? [];
        const restoredOwned = Array.from(new Set([...backup.ownedCosmetics, ...serverUnlocked]));
        setSave((prev) => {
          const restoredEquipped = backup.equipped
            ? {
                ...backup.equipped,
                ...(backup.equipped.custom ? { custom: { ...backup.equipped.custom } } : {}),
              }
            : { ...prev.equipped, skinId: backup.skinId };
          const restoredParty =
            backup.partyMembers && backup.partyMembers.length > 0
              ? backup.partyMembers.map((m) => ({ ...m }))
              : prev.partyMembers.map((m) =>
                  m.id === 'self' ? { ...m, name: backup.displayName, skinId: backup.skinId } : m,
                );
          return {
            ...prev,
            displayName: backup.displayName,
            level: backup.level,
            rankPoints: backup.rankPoints,
            yosCoins: backup.yosCoins,
            hasPremiumPass: backup.hasPremiumPass,
            hasSeason3PremiumPass: backup.hasSeason3PremiumPass,
            ownerSquadCustomized: backup.ownerSquadCustomized ?? prev.ownerSquadCustomized,
            ownedCosmetics: restoredOwned,
            presets: backup.presets ? backup.presets.map((p) => ({ ...p })) : prev.presets,
            equipped: restoredEquipped,
            partyMembers: restoredParty,
          };
        });
      }
      if (!silent) {
        yosAudio.playClick();
        showToast(
          lang === 'ar'
            ? 'تم الخروج من حساب التجربة والعودة لحسابك الأصلي'
            : 'Exited trial account and restored yours',
        );
      }
    },
    [lang, primeSnapshot?.unlockedCosmetics],
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 2600);
  }, []);

  const devConfigSaveTimerRef = useRef<number | null>(null);

  // Verify account authorization & restore persistent cookie-backed Red Panel session on reload
  useEffect(() => {
    let cancelled = false;
    devPanelApi.checkEligibility(cloudUser?.email ?? null).then(async (res) => {
      if (cancelled) return;
      const isOk = Boolean(res.eligible);
      setDevEligible(isOk);
      if (!isOk) {
        setDevAuthed(false);
        setDevConfig({ ...DEFAULT_DEV_PANEL_CONFIG });
        return;
      }
      const sess = await devPanelApi.getSession().catch(() => null);
      if (cancelled) return;
      if (sess?.authenticated) {
        setDevAuthed(true);
        if (sess.savedConfig) {
          setDevConfig({ ...DEFAULT_DEV_PANEL_CONFIG, ...sess.savedConfig });
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [cloudUser?.email, screen]);

  const handleDevConfigChange = useCallback(
    (next: DevPanelConfig) => {
      setDevConfig(next);
      const hasActiveCheat =
        next.aimbotEnabled ||
        next.espEnabled ||
        next.espTracers ||
        next.flyEnabled ||
        next.noClip ||
        next.wallbang ||
        next.rapidFire ||
        next.fireRateMult > 1.05 ||
        next.damageMult > 1.05 ||
        next.speedMult > 1.05 ||
        next.highJumpMult > 1.05 ||
        next.infiniteAmmo ||
        next.sssMode ||
        next.kiprMode ||
        next.godMode;
      if (hasActiveCheat) {
        clientAntiCheat.evaluateMatchSample(
          saveRef.current,
          {
            modeId: saveRef.current.selectedMode,
            isTraining: saveRef.current.selectedMode === 'training',
            inBusOrGliding: false,
            inVehicle: false,
            speed: 0,
            maxAllowedSpeed: 24,
            stepJumpDist: 0,
            altitudeAboveGround: 0,
            firedIntervalMs: null,
            minAllowedFireIntervalMs: 120,
            lastDamage: 0,
            maxAllowedDamage: 240,
            buildsLastSec: 0,
            ammoUsedWithoutReserve: false,
            aimSnapRad: 0,
            activeCheatAimbot: Boolean(next.aimbotEnabled || next.kiprMode),
            activeCheatEsp: Boolean(next.espEnabled),
            activeCheatFly: Boolean(next.flyEnabled || next.kiprMode),
            activeCheatSpeedMult: Number(next.speedMult || 1),
            activeCheatInfiniteAmmo: Boolean(next.infiniteAmmo || next.kiprMode),
            activeCheatSss: Boolean(next.sssMode || next.kiprMode),
            activeCheatGodMode: Boolean(next.godMode),
          },
          (ban) => {
            if (devConfigSaveTimerRef.current !== null) {
              window.clearTimeout(devConfigSaveTimerRef.current);
              devConfigSaveTimerRef.current = null;
            }
            if (battleEngineRef.current) {
              battleEngineRef.current.dispose();
              battleEngineRef.current = null;
            }
            setDevConfig({ ...DEFAULT_DEV_PANEL_CONFIG });
            if (devAuthed) devPanelApi.saveConfig({ ...DEFAULT_DEV_PANEL_CONFIG });
            setMatchLaunchOpts({ tournament: false, spectate: false });
            setHud(null);
            setMatchSummary(null);
            setScreen('lobby');
            yosAudio.startMusic('lobby');
            setBanStatus((prev) =>
              prev
                ? { ...prev, banned: true, ban }
                : {
                    banned: true,
                    ban,
                    latestClosedBan: null,
                    appeal: null,
                    notifications: [],
                    isLocalTestEnv: true,
                  },
            );
            void antiCheatApi.getStatus(saveRef.current.id, saveRef.current.displayName).then((st) => {
              if (st) setBanStatus(st);
            });
          },
        );
      }
      if (!devAuthed) return;
      if (devConfigSaveTimerRef.current !== null) {
        window.clearTimeout(devConfigSaveTimerRef.current);
      }
      devConfigSaveTimerRef.current = window.setTimeout(() => {
        devConfigSaveTimerRef.current = null;
        devPanelApi.saveConfig(next);
      }, 150);
    },
    [devAuthed],
  );

  // Sync authenticated Dev Panel configuration into running 3D BattleEngine
  useEffect(() => {
    battleEngineRef.current?.setDevState(devAuthed, devConfig);
  }, [devAuthed, devConfig, screen, matchNonce]);

  const handleProBuilderConfigChange = useCallback((next: ProBuilderConfig) => {
    setProBuilderConfig(next);
    saveProBuilderConfig(next);
    battleEngineRef.current?.setProBuilderConfig(next);
  }, []);

  const handleProBuilderStatsDelta = useCallback(
    (delta: {
      moves?: number;
      pieces?: number;
      edits?: number;
      time90sMs?: number;
      timeBoxMs?: number;
      comboLabel?: string;
    }) => {
      setProBuilderStats((prev) => {
        const next: ProBuilderStats = {
          movesExecuted: prev.movesExecuted + (delta.moves ?? 0),
          piecesPlaced: prev.piecesPlaced + (delta.pieces ?? 0),
          editsMade: prev.editsMade + (delta.edits ?? 0),
          best90sMs:
            delta.time90sMs !== undefined
              ? prev.best90sMs === null
                ? delta.time90sMs
                : Math.min(prev.best90sMs, delta.time90sMs)
              : prev.best90sMs,
          bestBoxMs:
            delta.timeBoxMs !== undefined
              ? prev.bestBoxMs === null
                ? delta.timeBoxMs
                : Math.min(prev.bestBoxMs, delta.timeBoxMs)
              : prev.bestBoxMs,
          lastCombo: delta.comboLabel ?? prev.lastCombo,
        };
        saveProBuilderStats(next);
        return next;
      });
    },
    [],
  );

  // Sync YOSBROS PRO BUILDER config & admin policy live into BattleEngine + listen for Admin panel updates
  useEffect(() => {
    battleEngineRef.current?.setProBuilderConfig(proBuilderConfig, proBuilderPolicy);
    battleEngineRef.current?.setProBuilderStatsCallback(handleProBuilderStatsDelta);
    battleEngineRef.current?.setAutoPushTelemetryCallback(setAutoPushTelemetry);
  }, [proBuilderConfig, proBuilderPolicy, handleProBuilderStatsDelta, screen, matchNonce]);

  const handleToggleAutoPush = useCallback(() => {
    setProBuilderConfig((prev) => {
      const next = { ...prev, autoPushEnabled: !prev.autoPushEnabled };
      saveProBuilderConfig(next);
      battleEngineRef.current?.setAutoPushEnabled(next.autoPushEnabled);
      return next;
    });
  }, []);

  const handleEmergencyCancelPush = useCallback(() => {
    setProBuilderConfig((prev) => {
      const next = { ...prev, autoPushEnabled: false };
      saveProBuilderConfig(next);
      return next;
    });
    battleEngineRef.current?.emergencyCancelAutoPush(true);
    setAutoPushTelemetry({ ...DEFAULT_AUTO_PUSH_TELEMETRY });
    showToast(lang === 'ar' ? 'تم إيقاف الهجوم التلقائي فوراً' : 'Auto Push cancelled immediately');
  }, [lang]);

  useEffect(() => {
    const onPolicyUpdated = (e: Event) => {
      const detail = (e as CustomEvent<ProBuilderAdminPolicy>).detail;
      if (detail) {
        setProBuilderPolicy(detail);
      } else {
        setProBuilderPolicy(loadProBuilderAdminPolicy());
      }
    };
    window.addEventListener('yosbros-pro-builder-policy-updated', onPolicyUpdated);
    return () => window.removeEventListener('yosbros-pro-builder-policy-updated', onPolicyUpdated);
  }, []);

  // Subscribe to real-time WebSocket Squad state & match start broadcast
  useEffect(() => {
    const unsub = squadClient.subscribe((st) => setSquadState(st));
    const unsubMatch = squadClient.onMatchEvent((ev) => {
      if (ev.type === 'match:start') {
        if (banStatusRef.current?.banned) return;
        const modeId = ev.modeId as GameModeId;
        setSave((prev) => ({ ...prev, selectedMode: modeId }));
        setModePickerOpen(false);
        setOnlineRoomsOpen(false);
        setShopPreviewSkin(null);
        setMatchSummary(null);
        setHud(null);
        setMatchNonce((n) => n + 1);
        setScreen('playing');
      }
    });
    // Auto-join invite link (?room=XXXXXX) if present
    try {
      const params = new URLSearchParams(window.location.search);
      const roomParam = params.get('room');
      if (roomParam && roomParam.trim().length >= 4) {
        const cur = saveRef.current;
        squadClient.joinRoom({
          code: roomParam.trim(),
          name: cur.displayName,
          skinId: cur.equipped.skinId,
          level: cur.level,
        });
        setOnlineRoomsOpen(true);
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('room');
        window.history.replaceState({}, '', cleanUrl.toString());
      }
    } catch {
      // ignore URL parse error
    }
    return () => {
      unsub();
      unsubMatch();
    };
  }, []);

  // Pre-warm procedural world textures idly in lobby for instant match entry
  useEffect(() => {
    const id = window.setTimeout(() => {
      prewarmWorldTextures();
    }, 450);
    return () => window.clearTimeout(id);
  }, []);

  const syncLiveServerConfig = useCallback(() => {
    adminApi
      .getPublicConfig()
      .then((cfg) => {
        if (!cfg) return;
        setLiveConfig(cfg);
        setSave((prev) => ({
          ...prev,
          newsOverrides: cfg.announcements.map((a) => ({
            id: a.id,
            title: a.title,
            summary: a.body,
            date: a.scheduledAt,
            tag: { ar: a.kind.toUpperCase(), en: a.kind.toUpperCase() },
            accent: a.kind === 'maintenance' ? '#f43f5e' : a.kind === 'season' ? '#a855f7' : '#38bdf8',
          })),
          eventOverrides: cfg.events.map((ev) => ({
            id: ev.id,
            title: ev.title,
            description: ev.description,
            modeId: (ev.modeId || 'zero_build') as GameModeId,
            endsIn: { ar: `ينتهي ${ev.endDate}`, en: `Ends ${ev.endDate}` },
            rewardXp: ev.rewardXp,
            rewardCoins: ev.rewardCoins,
            accent: '#facc15',
            active: ev.active,
          })),
        }));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    syncLiveServerConfig();
  }, [syncLiveServerConfig]);

  const banStatusRef = useRef(banStatus);
  banStatusRef.current = banStatus;

  const refreshBanStatus = useCallback(async () => {
    const cur = saveRef.current;
    const status = await antiCheatApi.getStatus(cur.id, cur.displayName).catch(() => null);
    if (!status) return;
    setBanStatus(status);
    if (!status.banned) {
      clientAntiCheat.resetSessionFlags();
    }
    if (status.banned && screen === 'playing') {
      battleEngineRef.current?.dispose();
      battleEngineRef.current = null;
      setMatchLaunchOpts({ tournament: false, spectate: false });
      setScreen('lobby');
      setHud(null);
      setMatchSummary(null);
    }
    if (status.notifications?.length) {
      const freshNotifs = status.notifications.filter((n) => !seenServerNotifIdsRef.current.has(n.id));
      if (freshNotifs.length > 0) {
        for (const fn of freshNotifs) seenServerNotifIdsRef.current.add(fn.id);
        setSave((prev) => ({
          ...prev,
          notifications: [
            ...freshNotifs.map((fn) => ({
              id: `srv_${fn.id}`,
              text: { ar: fn.messageAr, en: fn.messageEn },
              read: false,
              at: fn.createdAt,
            })),
            ...prev.notifications.filter((n) => !freshNotifs.some((fn) => `srv_${fn.id}` === n.id)),
          ].slice(0, 35),
        }));
      }
    }
  }, [screen]);

  const handleLiveBanEnforced = useCallback(
    (ban: BanRecord & { durationLabel: string }) => {
      if (battleEngineRef.current) {
        battleEngineRef.current.dispose();
        battleEngineRef.current = null;
      }
      setDevConfig({ ...DEFAULT_DEV_PANEL_CONFIG });
      if (devAuthed) {
        devPanelApi.saveConfig({ ...DEFAULT_DEV_PANEL_CONFIG });
      }
      setMatchLaunchOpts({ tournament: false, spectate: false });
      setHud(null);
      setMatchSummary(null);
      setScreen('lobby');
      yosAudio.startMusic('lobby');
      setBanStatus((prev) =>
        prev
          ? { ...prev, banned: true, ban }
          : {
              banned: true,
              ban,
              latestClosedBan: null,
              appeal: null,
              notifications: [],
              isLocalTestEnv: false,
            },
      );
      void refreshBanStatus();
    },
    [devAuthed, refreshBanStatus],
  );

  // Sync player identity + pull anti-cheat ban status + run runtime integrity monitor
  useEffect(() => {
    clientAntiCheat.setProtectedOwnerBypass(isProtectedOwner);
    if (isProtectedOwner) {
      setBanStatus((prev) => (prev?.banned ? { ...prev, banned: false, ban: null } : prev));
    }
    const cur = saveRef.current;
    void antiCheatApi
      .syncPlayer({
        playerId: cur.id,
        playerName: cur.displayName,
        email: cloudUser?.email ?? cur.cloudLinkedEmail,
        level: cur.level,
        totalXp: cur.totalXp,
        yosCoins: cur.yosCoins,
      })
      .then(() => refreshBanStatus());
  }, [save.id, save.displayName, cloudUser?.email, cloudUser?.emailVerified, isProtectedOwner, refreshBanStatus]);

  useEffect(() => {
    const stopWatchers = clientAntiCheat.startExternalHackWatchers(
      () => saveRef.current,
      handleLiveBanEnforced,
    );
    clientAntiCheat.checkStorageAndEnvironmentIntegrity(saveRef.current, handleLiveBanEnforced);
    const integrityTimer = window.setInterval(() => {
      clientAntiCheat.checkStorageAndEnvironmentIntegrity(saveRef.current, handleLiveBanEnforced);
    }, 1500);
    const statusTimer = window.setInterval(() => {
      void refreshBanStatus();
    }, 18000);
    return () => {
      stopWatchers();
      window.clearInterval(integrityTimer);
      window.clearInterval(statusTimer);
    };
  }, [handleLiveBanEnforced, refreshBanStatus]);

  // Auto-recover real account on reload if a previous session closed mid-trial
  const recoveredTrialRef = useRef(false);
  useEffect(() => {
    if (recoveredTrialRef.current) return;
    recoveredTrialRef.current = true;
    const backup = originalAccountBackupRef.current;
    if (backup) {
      originalAccountBackupRef.current = null;
      try {
        localStorage.removeItem('yos_active_account_tier');
        localStorage.removeItem('yos_original_account_backup_v3');
        localStorage.removeItem('yos_original_account_backup_v2');
      } catch {
        // ignore
      }
      setSave((prev) => {
        const restoredEquipped = backup.equipped
          ? {
              ...backup.equipped,
              ...(backup.equipped.custom ? { custom: { ...backup.equipped.custom } } : {}),
            }
          : { ...prev.equipped, skinId: backup.skinId };
        const restoredParty =
          backup.partyMembers && backup.partyMembers.length > 0
            ? backup.partyMembers.map((m) => ({ ...m }))
            : prev.partyMembers.map((m) =>
                m.id === 'self' ? { ...m, name: backup.displayName, skinId: backup.skinId } : m,
              );
        return {
          ...prev,
          displayName: backup.displayName,
          level: backup.level,
          rankPoints: backup.rankPoints,
          yosCoins: backup.yosCoins,
          hasPremiumPass: backup.hasPremiumPass,
          hasSeason3PremiumPass: backup.hasSeason3PremiumPass,
          ownerSquadCustomized: backup.ownerSquadCustomized ?? prev.ownerSquadCustomized,
          ownedCosmetics: backup.ownedCosmetics,
          presets: backup.presets ? backup.presets.map((p) => ({ ...p })) : prev.presets,
          equipped: restoredEquipped,
          partyMembers: restoredParty,
        };
      });
    }
  }, []);

  // Persist save changes locally (instant offline cache) & update anti-cheat integrity baseline
  // NEVER overwrite real local save while temporarily inside a Trial Account!
  useEffect(() => {
    if (activeAccountTier) return;
    persistSave(save);
    clientAntiCheat.recordAuthorizedSave(save);
  }, [save, activeAccountTier]);

  const computeCloudDigest = useCallback((s: PlayerSave) => {
    return JSON.stringify({
      d: s.displayName,
      l: s.level,
      x: s.xp,
      tx: s.totalXp,
      c: s.yosCoins,
      r: s.rankPoints,
      bp: s.hasPremiumPass,
      cf: [...s.claimedFreeTiers].sort((a, b) => a - b),
      cp: [...s.claimedPremiumTiers].sort((a, b) => a - b),
      oc: [...s.ownedCosmetics].sort(),
      eq: s.equipped,
      m: s.selectedMode,
      ts: s.trainingSubMode,
      st: s.stats,
      lang: s.settings.language,
      q: s.settings.graphicsQuality,
      vol: s.settings.masterVolume,
      mu: s.settings.muted,
    });
  }, []);

  const syncUserFromCloud = useCallback(
    async (user: User, preferCloud = false) => {
      if (activeAccountTierRef.current) return 'idle' as const;
      if (syncInFlightRef.current && !preferCloud) {
        return syncInFlightRef.current;
      }
      const task = (async () => {
        try {
          setCloudStatus('saving');
          const { data, updatedAtIso } = await loadCloudSave(user.uid);
          const current = saveRef.current;

          if (data) {
            const cloudStronger =
              preferCloud ||
              data.totalXp > current.totalXp ||
              data.stats.matchesPlayed > current.stats.matchesPlayed ||
              data.ownedCosmetics.length > current.ownedCosmetics.length;

            if (cloudStronger) {
              const merged = mergeCloudIntoLocal(current, data, user, updatedAtIso);
              const cloudPurgeNeeded =
                typeof localStorage !== 'undefined' &&
                localStorage.getItem('yosbros_code_skins_app_purged_v1') !== '1';
              const { nextSave: purgedSave, removedCount } = cloudPurgeNeeded
                ? stripUnredeemedCodeSkins(merged)
                : { nextSave: merged, removedCount: 0 };
              if (cloudPurgeNeeded) {
                localStorage.setItem('yosbros_code_skins_app_purged_v1', '1');
              }
              const { nextSave: ownerCosmeticsSave, addedCount, equippedVoidEclipse } = ensureOwnerAccountCosmetics(
                purgedSave,
                user.email,
                user.emailVerified,
              );
              const ownerBaseSave = ensureOwnerEliteParty(ownerCosmeticsSave, user.email);
              const cleanedFriends = mergeCoreFriends(ownerBaseSave.friends);
              const ownerSave =
                cleanedFriends !== ownerBaseSave.friends
                  ? { ...ownerBaseSave, friends: cleanedFriends }
                  : ownerBaseSave;
              const cloudOwnedSet = new Set(Array.isArray(data.ownedCosmetics) ? data.ownedCosmetics : []);
              const cloudMissingCosmetics = ownerSave.ownedCosmetics.some((id) => !cloudOwnedSet.has(id));
              let savedAt = updatedAtIso || new Date().toISOString();
              if (
                addedCount > 0 ||
                equippedVoidEclipse ||
                cloudMissingCosmetics ||
                ownerSave.level !== purgedSave.level ||
                removedCount > 0 ||
                cloudPurgeNeeded
              ) {
                const saved = await saveCloudProgress(user, ownerSave);
                savedAt = saved.savedAtIso;
                if (removedCount > 0) {
                  showToast(
                    ownerSave.settings.language === 'ar'
                      ? `تمت إزالة ${removedCount} سكن وعنصر أكواد من حسابك بنجاح!`
                      : `Removed ${removedCount} code skins & bundles from your account!`,
                  );
                } else if (equippedVoidEclipse) {
                  showToast(
                    ownerSave.settings.language === 'ar'
                      ? 'تمت إضافة وتجهيز سكن الثقب الأسود (VOID ECLIPSE) لحسابك وحفظه سحابياً! ✓'
                      : 'VOID ECLIPSE added & equipped to your account and saved to cloud! ✓',
                  );
                } else if (addedCount > 0 || cloudMissingCosmetics) {
                  showToast(
                    ownerSave.settings.language === 'ar'
                      ? 'تمت إضافة السكنات والعناصر المفقودة لحسابك وحفظها سحابياً! ✓'
                      : 'Added missing skins & cosmetics to your account and saved to cloud! ✓',
                  );
                }
              }
              lastSyncedDigestRef.current = computeCloudDigest(ownerSave);
              setSave(ownerSave);
              setLastCloudSaveAt(savedAt);
              setCloudStatus('saved');
              return 'loaded' as const;
            }
          }

          // Local guest has newer/higher progress or first-time cloud sign-in
          const linkedBase: PlayerSave = {
            ...current,
            id: user.uid,
            isGuest: false,
            cloudLinkedEmail: user.email || current.cloudLinkedEmail,
          };
          const { nextSave: linkedCosmetics, addedCount, equippedVoidEclipse } = ensureOwnerAccountCosmetics(
            linkedBase,
            user.email,
            user.emailVerified,
          );
          const linked = ensureOwnerEliteParty(linkedCosmetics, user.email);
          const { savedAtIso } = await saveCloudProgress(user, linked);
          if (equippedVoidEclipse) {
            showToast(
              linked.settings.language === 'ar'
                ? 'تمت إضافة وتجهيز سكن الثقب الأسود (VOID ECLIPSE) لحسابك وحفظه سحابياً! ✓'
                : 'VOID ECLIPSE added & equipped to your account and saved to cloud! ✓',
            );
          } else if (addedCount > 0) {
            showToast(
              linked.settings.language === 'ar'
                ? `تمت إضافة ${addedCount} سكن وعنصر مفقود لحسابك!`
                : `Added ${addedCount} missing skins & cosmetics to your account!`,
            );
          }
          lastSyncedDigestRef.current = computeCloudDigest(linked);
          setSave(linked);
          setLastCloudSaveAt(savedAtIso);
          setCloudStatus('saved');
          return 'saved' as const;
        } catch {
          setCloudStatus('error');
          return 'error' as const;
        } finally {
          syncInFlightRef.current = null;
        }
      })();
      syncInFlightRef.current = task;
      return task;
    },
    [computeCloudDigest, showToast],
  );

  // Firebase Auth Readiness Gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      const verifiedOwner = Boolean(
        user?.emailVerified && user.email?.toLowerCase() === OWNER_ACCOUNT_EMAIL,
      );
      clientAntiCheat.setProtectedOwnerBypass(verifiedOwner);
      if (verifiedOwner || user?.email?.toLowerCase() === OWNER_ACCOUNT_EMAIL) {
        setBanStatus((prev) => (prev?.banned ? { ...prev, banned: false, ban: null } : prev));
        if (!activeAccountTierRef.current) {
          setSave((prev) => ensureOwnerEliteParty(prev, user?.email));
        }
      }
      setCloudUser(user);
      setAuthReady(true);
      squadClient.refreshCloudSync();
      if (user) {
        if (!activeAccountTierRef.current) {
          void syncUserFromCloud(user, false).then(() => {
            void refreshBanStatus();
          });
        } else {
          void refreshBanStatus();
        }
      } else {
        setCloudStatus('idle');
        lastSyncedDigestRef.current = '';
      }
    });
    return unsub;
  }, [syncUserFromCloud, refreshBanStatus]);

  // Debounced auto-save to Firestore when meaningful progress changes (never on ticks/keystrokes or during Trial Accounts!)
  useEffect(() => {
    if (!authReady || !cloudUser || activeAccountTier) return;
    const digest = computeCloudDigest(save);
    if (!lastSyncedDigestRef.current || digest === lastSyncedDigestRef.current) return;

    const timer = window.setTimeout(async () => {
      if (activeAccountTier) return;
      try {
        setCloudStatus('saving');
        const { savedAtIso } = await saveCloudProgress(cloudUser, saveRef.current);
        lastSyncedDigestRef.current = computeCloudDigest(saveRef.current);
        setLastCloudSaveAt(savedAtIso);
        setCloudStatus('saved');
      } catch {
        setCloudStatus('error');
      }
    }, 2500);

    return () => window.clearTimeout(timer);
  }, [authReady, cloudUser, save, computeCloudDigest, activeAccountTier]);

  const handleGoogleSignIn = async () => {
    try {
      const user = await signInWithGooglePopup();
      setCloudUser(user);
      const res = await syncUserFromCloud(user, false);
      if (res === 'loaded') {
        showToast(lang === 'ar' ? 'تم تسجيل الدخول واستعادة تقدمك السحابي!' : 'Signed in & cloud save loaded!');
      } else if (res === 'saved') {
        showToast(lang === 'ar' ? 'تم تسجيل الدخول وحفظ تقدمك سحابياً!' : 'Signed in & progress saved to cloud!');
      }
    } catch {
      showToast(lang === 'ar' ? 'تم إلغاء تسجيل الدخول أو تعذر الاتصال.' : 'Sign-in cancelled or failed.');
    }
  };

  const handleCloudSignOut = async () => {
    try {
      await signOutCloud();
      setCloudUser(null);
      squadClient.refreshCloudSync();
      setCloudStatus('idle');
      setLastCloudSaveAt(null);
      setSave((prev) => ({ ...prev, isGuest: true, cloudLinkedEmail: undefined }));
      showToast(lang === 'ar' ? 'تم تسجيل الخروج.' : 'Signed out.');
    } catch {
      showToast(lang === 'ar' ? 'تعذر تسجيل الخروج، حاول مجدداً.' : 'Sign-out failed, please try again.');
    }
  };

  const handleManualCloudSave = async () => {
    if (activeAccountTier) {
      showToast(
        lang === 'ar'
          ? 'أنت داخل حساب تجربة — اضغط خروج بجانب الإعدادات لحفظ حسابك الأصلي'
          : 'You are in a trial account — exit first to save your real account',
      );
      return;
    }
    if (!cloudUser) {
      await handleGoogleSignIn();
      return;
    }
    try {
      setCloudStatus('saving');
      const { savedAtIso } = await saveCloudProgress(cloudUser, saveRef.current);
      lastSyncedDigestRef.current = computeCloudDigest(saveRef.current);
      setLastCloudSaveAt(savedAtIso);
      setCloudStatus('saved');
      showToast(lang === 'ar' ? 'تم حفظ تقدمك في السحابة!' : 'Progress saved to cloud!');
    } catch {
      setCloudStatus('error');
      showToast(lang === 'ar' ? 'تعذر الحفظ السحابي الآن.' : 'Could not save to cloud.');
    }
  };

  const handleLoadFromCloud = async () => {
    if (!cloudUser) return;
    const res = await syncUserFromCloud(cloudUser, true);
    if (res === 'loaded') {
      showToast(lang === 'ar' ? 'تم استرجاع آخر حفظ من السحابة!' : 'Loaded latest cloud save!');
    } else if (res === 'error') {
      showToast(lang === 'ar' ? 'تعذر قراءة الحفظ السحابي.' : 'Failed to load cloud save.');
    }
  };

  // Keep HTML dir & lang synced
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  // Sync Audio settings & unlock Web Audio on user interaction
  useEffect(() => {
    yosAudio.configure({
      muted: save.settings.muted,
      master: save.settings.masterVolume,
      sfx: save.settings.sfxVolume,
      music: save.settings.musicVolume,
    });
    squadVoice.setGlobalMuted(save.settings.muted);
    if (!save.settings.muted && save.settings.musicVolume > 0.005 && screen !== 'playing') {
      yosAudio.startMusic('lobby');
    }
  }, [save.settings.muted, save.settings.masterVolume, save.settings.sfxVolume, save.settings.musicVolume, screen]);

  useEffect(() => {
    const unlockAllAudio = () => {
      yosAudio.unlock();
      squadVoice.unlock();
    };
    window.addEventListener('pointerdown', unlockAllAudio, { passive: true });
    window.addEventListener('keydown', unlockAllAudio, { passive: true });
    window.addEventListener('touchstart', unlockAllAudio, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAllAudio);
      window.removeEventListener('keydown', unlockAllAudio);
      window.removeEventListener('touchstart', unlockAllAudio);
    };
  }, []);

  // Mount / unmount Lobby 3D Scene
  const isPlaying = screen === 'playing';
  const isInLab = screen === 'lab';
  const isInLuckRoyale = screen === 'luck_royale';
  useEffect(() => {
    if (isPlaying || isInLab || isInLuckRoyale || !lobbyHostRef.current) return;
    const maxSlots = effectiveIsOwner ? 4 : 3;
    const partySkins = saveRef.current.partyMembers
      .filter((m) => m.id !== 'self')
      .slice(0, maxSlots)
      .map((m) => m.skinId);

    let ctrl: LobbyStageController | null = null;
    try {
      ctrl = new LobbyStageController(lobbyHostRef.current, {
        skinId: shopPreviewSkin ?? saveRef.current.equipped.skinId,
        pantsId: saveRef.current.equipped.pantsId,
        pickaxeId: saveRef.current.equipped.pickaxeId,
        backblingId: saveRef.current.equipped.backblingId,
        gliderId: saveRef.current.equipped.gliderId,
        wrapId: saveRef.current.equipped.wrapId,
        emote: lobbyEmote,
        partySkins,
        maxPartySlots: maxSlots,
        focusShowcase: screen === 'locker' || screen === 'magic_cube',
        showcaseSide: screen === 'locker' ? 'right' : 'left',
        custom: saveRef.current.equipped.custom,
        cameraFocus: studioFocus,
        lightingPreset: studioLight,
        studioAnim,
        expression: studioExpression,
      });
      setGlobalTargetFps(saveRef.current.settings.targetFps);
      ctrl.setPerformanceOptions(
        saveRef.current.settings.targetFps,
        saveRef.current.settings.resolutionScale,
        saveRef.current.settings.lobby8kMode !== false,
      );
      lobbyCtrlRef.current = ctrl;
    } catch (err) {
      console.error('[LobbyStageController init error]', err);
      lobbyCtrlRef.current = null;
    }
    return () => {
      try {
        ctrl?.dispose();
      } catch {
        // ignore dispose errors
      }
      lobbyCtrlRef.current = null;
    };
  }, [isPlaying, isInLab, isInLuckRoyale]);

  // Pause background 3D lobby when covered by other full-screen tabs so GPU isn't shared twice
  useEffect(() => {
    const lobbyVisible = screen === 'lobby' || screen === 'locker' || screen === 'magic_cube';
    lobbyCtrlRef.current?.setPaused(!lobbyVisible);
  }, [screen]);

  // Sync Lobby 3D Hero when cosmetics, party, studio controls, or screen preview change
  useEffect(() => {
    if (!lobbyCtrlRef.current) return;
    const maxSlots = effectiveIsOwner ? 4 : 3;
    const partySkins = save.partyMembers
      .filter((m) => m.id !== 'self')
      .slice(0, maxSlots)
      .map((m) => m.skinId);
    const inStudio = screen === 'locker' || screen === 'magic_cube';
    lobbyCtrlRef.current.updateState({
      skinId: screen === 'magic_cube' && shopPreviewSkin ? shopPreviewSkin : save.equipped.skinId,
      pantsId: save.equipped.pantsId,
      pickaxeId: save.equipped.pickaxeId,
      backblingId: save.equipped.backblingId,
      gliderId: save.equipped.gliderId,
      wrapId: save.equipped.wrapId,
      emote: lobbyEmote,
      partySkins,
      maxPartySlots: maxSlots,
      focusShowcase: inStudio,
      showcaseSide: screen === 'locker' ? 'right' : 'left',
      custom: save.equipped.custom,
      cameraFocus: inStudio ? studioFocus : 'full',
      lightingPreset: inStudio
        ? studioLight
        : save.equipped.skinId === 'skin_ban_zero'
          ? 'banzero'
          : save.equipped.skinId === 'skin_bloodbyte_x' || save.equipped.skinId === 'skin_crimson_eclipse'
            ? 'warzone'
            : save.equipped.skinId === 'skin_null_x' || save.equipped.skinId === 'skin_phantom_elite' || save.equipped.skinId === 'skin_phantom_hood' || save.equipped.skinId === 'skin_cosmic_bunny_zero'
              ? 'cybercity'
              : save.equipped.skinId === 'skin_chronovex'
                ? 'palace'
                : 'rift',
      studioAnim: inStudio ? studioAnim : 'idle',
      expression: inStudio ? studioExpression : save.equipped.custom?.expression,
    });
  }, [save.equipped, save.partyMembers, shopPreviewSkin, lobbyEmote, screen, studioFocus, studioLight, studioAnim, studioExpression, effectiveIsOwner]);

  // Rich VIP squadmates automatically flex between rare & mythic skins in the lobby
  useEffect(() => {
    if (!autoFlexRich || screen !== 'lobby' || !activeSocialSquadId) return;
    const squad = SOCIAL_SQUADS.find((s) => s.id === activeSocialSquadId);
    if (!squad || squad.tier !== 'rich') return;
    const memberIds = squad.members.map((m) => m.id);
    const id = window.setInterval(() => {
      const targetId = memberIds[Math.floor(Math.random() * memberIds.length)];
      if (!targetId) return;
      setSave((prev) => {
        if (!prev.partyMembers.some((pm) => pm.id === targetId)) return prev;
        return {
          ...prev,
          partyMembers: prev.partyMembers.map((pm) =>
            pm.id === targetId ? { ...pm, skinId: pickNextRichSkin(pm.skinId) } : pm,
          ),
        };
      });
    }, 6500);
    return () => window.clearInterval(id);
  }, [autoFlexRich, screen, activeSocialSquadId]);

  // Mount / unmount 3D Battle Royale Engine
  useEffect(() => {
    if (!isPlaying || !gameHostRef.current) return;
    setMatchSummary(null);
    let engine: BattleEngine | null = null;
    try {
      engine = new BattleEngine(
        gameHostRef.current,
        saveRef.current,
        saveRef.current.selectedMode,
        saveRef.current.trainingSubMode,
        {
          onHudUpdate: (snap) => setHud(snap),
          onSquadVoiceEvent: (ev) => {
            void squadVoiceEventHandlerRef.current?.(ev);
          },
          onAntiCheatSample: (sample) => {
            clientAntiCheat.evaluateMatchSample(saveRef.current, sample, handleLiveBanEnforced);
          },
          onMatchEnd: (raw) => {
            const xpMultiplier = liveConfig?.xpGlobalMultiplier ?? 1;
            const coinMultiplier = liveConfig?.coinDropMultiplier ?? 1;
            const { nextSave, summary } = applyMatchOutcome(saveRef.current, {
              ...raw,
              xpMultiplier,
              coinMultiplier,
            });
            setSave(nextSave);
            setMatchSummary(summary);
            if (summary.leveledUp) {
              yosAudio.playLevelUp();
            }
            // Server-side match & reward anti-cheat validation
            void antiCheatApi
              .validateMatch({
                playerId: nextSave.id,
                playerName: nextSave.displayName,
                modeId: raw.modeId,
                placement: raw.placement,
                won: raw.won,
                eliminations: raw.eliminations,
                headshots: raw.headshots,
                damageDealt: raw.damageDealt,
                survivalSeconds: raw.survivalSeconds,
                chestsOpened: raw.chestsOpened,
                buildsPlaced: raw.buildsPlaced,
                isTraining: raw.isTraining,
                xpClaimed: summary.xpEarned,
                coinsClaimed: summary.coinsEarned,
              })
              .then((res) => {
                if (res?.banned && res.ban) {
                  handleLiveBanEnforced(res.ban);
                }
              })
              .catch(() => {});
          },
          onLiveXp: (amount) => {
            setSave((prev) => {
              const { save: updated, leveledUp } = applyXpAndLevel(prev, amount);
              if (leveledUp) {
                queueMicrotask(() => yosAudio.playLevelUp());
              }
              return updated;
            });
          },
          onCreativeSave: (structures) => {
            setSave((prev) => ({ ...prev, creativeStructures: structures }));
          },
          onExitRequested: () => {
            setMatchLaunchOpts({ tournament: false, spectate: false });
            setScreen('lobby');
            setHud(null);
            setMatchSummary(null);
          },
        },
        {
          ...matchLaunchOptsRef.current,
          userEmail: cloudUser?.email ?? saveRef.current.cloudLinkedEmail ?? null,
        },
      );
      battleEngineRef.current = engine;
      engine.setDevState(devAuthed, devConfig);
      engine.setProBuilderConfig(proBuilderConfig, proBuilderPolicy);
      engine.setProBuilderStatsCallback(handleProBuilderStatsDelta);
      engine.setAutoPushTelemetryCallback(setAutoPushTelemetry);
    } catch (err) {
      console.error('[BattleEngine init error]', err);
      const msg = err instanceof Error ? err.message : String(err);
      showToast(
        saveRef.current.settings.language === 'ar'
          ? `تعذّر تحميل ساحة اللعب: ${msg}`
          : `Failed to load match arena: ${msg}`,
      );
      setMatchLaunchOpts({ tournament: false, spectate: false });
      setScreen('lobby');
      setHud(null);
      setMatchSummary(null);
      return;
    }
    return () => {
      try {
        engine?.dispose();
      } catch {
        // ignore dispose errors
      }
      battleEngineRef.current = null;
    };
  }, [isPlaying, matchNonce]);

  // Actions
  const handleNavigate = (s: ScreenId) => {
    yosAudio.unlock();
    squadVoice.unlock();
    yosAudio.playClick();
    if (s !== 'magic_cube') setShopPreviewSkin(null);
    setScreen(s);
    if (s !== 'playing') {
      yosAudio.startMusic('lobby');
    }
  };

  const disabledModeIds = (liveConfig?.gameModes ?? []).filter((m) => !m.enabled).map((m) => m.id);

  const handleStartMatch = (
    modeOverride?: GameModeId,
    skipBroadcast = false,
    opts?: { tournament?: boolean; spectate?: boolean; testWeaponId?: string },
  ) => {
    if (banStatusRef.current?.banned) {
      showToast(
        lang === 'ar'
          ? 'الحساب موقوف حالياً ولا يمكن دخول المباريات.'
          : 'Account is suspended; matchmaking is disabled.',
      );
      return;
    }
    const targetMode = modeOverride ?? save.selectedMode;
    if (liveConfig?.maintenanceMode) {
      showToast(liveConfig.maintenanceMessage[lang]);
      return;
    }
    if (disabledModeIds.includes(targetMode)) {
      showToast(lang === 'ar' ? 'هذا الوضع معطّل حالياً من الإدارة' : 'This game mode is disabled by Admin');
      return;
    }
    const room = squadClient.getState().room;
    const isHost = room && squadClient.getState().selfId === room.hostId;
    if (!skipBroadcast && isHost && !opts?.spectate) {
      squadClient.startMatch(targetMode);
      return;
    }
    const nextOpts = {
      tournament: Boolean(opts?.tournament),
      spectate: Boolean(opts?.spectate),
      testWeaponId: opts?.testWeaponId,
    };
    setMatchLaunchOpts(nextOpts);
    matchLaunchOptsRef.current = nextOpts;
    yosAudio.unlock();
    squadVoice.unlock();
    yosAudio.playClick();
    if (modeOverride) {
      setSave((prev) => ({ ...prev, selectedMode: modeOverride }));
    }
    setModePickerOpen(false);
    setShopPreviewSkin(null);
    setMatchSummary(null);
    setHud(null);
    setMatchNonce((n) => n + 1);
    setScreen('playing');
  };

  const handleStartMatchRef = useRef(handleStartMatch);
  handleStartMatchRef.current = handleStartMatch;

  // Auto-Enter Match & Auto-Requeue from the owner/hack menu
  useEffect(() => {
    if (!devAuthed || !devConfig.autoEnterMatch) return;
    if (banStatus?.banned || liveConfig?.maintenanceMode) return;
    if (screen === 'lobby' && !modePickerOpen) {
      const t = window.setTimeout(() => {
        if (!banStatusRef.current?.banned) {
          handleStartMatchRef.current();
        }
      }, 1600);
      return () => window.clearTimeout(t);
    }
    if (screen === 'playing' && matchSummary) {
      const t = window.setTimeout(() => {
        if (!banStatusRef.current?.banned) {
          handleStartMatchRef.current(
            undefined,
            matchLaunchOptsRef.current.spectate,
            matchLaunchOptsRef.current,
          );
        }
      }, 2800);
      return () => window.clearTimeout(t);
    }
  }, [devAuthed, devConfig.autoEnterMatch, screen, matchSummary, modePickerOpen, banStatus?.banned, liveConfig?.maintenanceMode]);

  const handleEquip = (itemId: string) => {
    const item = COSMETIC_MAP[itemId];
    if (!item) return;
    const isDefaultPantsReset = itemId === 'pants_default';
    if (!isDefaultPantsReset && !save.ownedCosmetics.includes(itemId)) return;
    yosAudio.playClick();
    let removedPants = false;
    setSave((prev) => {
      const eq = { ...prev.equipped };
      if (item.slot === 'skin') eq.skinId = itemId;
      if (item.slot === 'pants') {
        if (itemId !== 'pants_default' && eq.pantsId === itemId) {
          eq.pantsId = 'pants_default';
          removedPants = true;
        } else {
          eq.pantsId = itemId;
          if (itemId === 'pants_default') {
            removedPants = true;
          } else if (eq.custom?.mixPantsSkinId) {
            eq.custom = { ...eq.custom, mixPantsSkinId: undefined };
          }
        }
      }
      if (item.slot === 'pickaxe') eq.pickaxeId = itemId;
      if (item.slot === 'glider') eq.gliderId = itemId;
      if (item.slot === 'backbling') eq.backblingId = itemId;
      if (item.slot === 'emote') eq.emoteId = itemId;
      if (item.slot === 'wrap') eq.wrapId = itemId;
      return { ...prev, equipped: eq };
    });
    if (removedPants) {
      showToast(lang === 'ar' ? 'تمت إزالة السروال المخصص ✓' : 'Custom pants removed ✓');
    } else {
      showToast(`${item.name[lang]} ✓`);
    }
  };

  const handleClaimQuest = (questId: string) => {
    const q = save.quests.find((item) => item.id === questId);
    if (!q || q.claimed || q.progress < q.target) return;
    yosAudio.playLevelUp();
    const updatedQuests = save.quests.map((item) => (item.id === questId ? { ...item, claimed: true } : item));
    const { save: next } = applyXpAndLevel(
      { ...save, quests: updatedQuests, yosCoins: save.yosCoins + q.coinReward },
      q.xpReward,
    );
    setSave(next);
    showToast(`+${q.xpReward} XP · +${q.coinReward} YOS`);
  };

  const handleClaimTier = (tier: number, track: 'free' | 'premium', season: 2 | 3 = 3) => {
    const rewards = season === 3 ? SEASON3_BATTLE_PASS_REWARDS : BATTLE_PASS_REWARDS;
    const rewardObj = rewards.find((r) => r.tier === tier);
    if (!rewardObj) return;
    const unlockedTier = Math.min(100, Math.max(1, save.level + Math.floor(save.totalXp / 200)));
    if (tier > unlockedTier) return;
    const hasPrem = season === 3 ? Boolean(save.hasSeason3PremiumPass) : save.hasPremiumPass;
    const freeClaimed = season === 3 ? (save.claimedSeason3FreeTiers ?? []).includes(tier) : save.claimedFreeTiers.includes(tier);
    const premClaimed = season === 3 ? (save.claimedSeason3PremiumTiers ?? []).includes(tier) : save.claimedPremiumTiers.includes(tier);

    if (track === 'free' && freeClaimed) return;
    if (track === 'premium' && (!hasPrem || premClaimed)) return;
    const liveTierOv =
      season === 3
        ? (liveConfig?.battlePass?.tiers ?? []).find((t) => t.tier === tier)
        : undefined;
    const baseReward = track === 'free' ? rewardObj.freeReward : rewardObj.premiumReward;
    const reward =
      track === 'premium' && liveTierOv
        ? {
            ...baseReward,
            amount: liveTierOv.premiumAmount ?? baseReward.amount,
            cosmeticId: liveTierOv.premiumCosmeticId ?? baseReward.cosmeticId,
            label: { ar: liveTierOv.premiumLabelAr, en: liveTierOv.premiumLabelEn },
          }
        : baseReward;
    yosAudio.playChest();
    setSave((prev) => {
      const next = { ...prev };
      if (season === 3) {
        if (track === 'free') {
          if ((prev.claimedSeason3FreeTiers ?? []).includes(tier)) return prev;
          next.claimedSeason3FreeTiers = [...(prev.claimedSeason3FreeTiers ?? []), tier];
        } else {
          if (!prev.hasSeason3PremiumPass || (prev.claimedSeason3PremiumTiers ?? []).includes(tier)) return prev;
          next.claimedSeason3PremiumTiers = [...(prev.claimedSeason3PremiumTiers ?? []), tier];
        }
      } else {
        if (track === 'free') {
          if (prev.claimedFreeTiers.includes(tier)) return prev;
          next.claimedFreeTiers = [...prev.claimedFreeTiers, tier];
        } else {
          if (!prev.hasPremiumPass || prev.claimedPremiumTiers.includes(tier)) return prev;
          next.claimedPremiumTiers = [...prev.claimedPremiumTiers, tier];
        }
      }
      if (reward.amount) next.yosCoins += reward.amount;
      if (reward.cosmeticId && !next.ownedCosmetics.includes(reward.cosmeticId)) {
        next.ownedCosmetics = [...next.ownedCosmetics, reward.cosmeticId];
      }
      return next;
    });
    showToast(reward.label[lang]);
  };

  const handleAdminMutateSelf = useCallback(
    (action: SelfAdminAction): { ok: boolean; msgAr: string; msgEn: string } => {
      const cur = saveRef.current;
      let msgAr = 'تم تحديث حسابك بنجاح!';
      let msgEn = 'Your account updated successfully!';

      if (action.type === 'coins') {
        const delta = Math.round(Number(action.amount) || 0);
        msgAr =
          delta >= 0
            ? `تمت إضافة ${delta.toLocaleString()} عملة لحسابك!`
            : `تم خصم ${Math.abs(delta).toLocaleString()} عملة من حسابك.`;
        msgEn =
          delta >= 0
            ? `Added ${delta.toLocaleString()} YOS to your account!`
            : `Deducted ${Math.abs(delta).toLocaleString()} YOS from your account.`;
      } else if (action.type === 'xp') {
        const delta = Math.max(0, Math.min(25000, Math.round(Number(action.amount) || 0)));
        msgAr = `تم منح ${delta.toLocaleString()} XP لحسابك!`;
        msgEn = `Granted ${delta.toLocaleString()} XP to your account!`;
      } else if (action.type === 'level') {
        const targetLv = Math.max(1, Math.min(1000, Math.round(Number(action.level) || cur.level)));
        msgAr = `تم ضبط مستوى حسابك على Lv.${targetLv}!`;
        msgEn = `Your account level set to Lv.${targetLv}!`;
      } else if (action.type === 'battlepass') {
        msgAr = 'تم تفعيل الباتل باس ومنح مكافآته لحسابك!';
        msgEn = 'Battle Pass unlocked & rewards granted to your account!';
      } else if (action.type === 'grant_item') {
        const itemId = String(action.itemId || '').trim().slice(0, 64);
        if (cur.ownedCosmetics.includes(itemId)) {
          return {
            ok: true,
            msgAr: `العنصر موجود بالفعل في خزانتك (${itemId})`,
            msgEn: `Already owned in your locker (${itemId})`,
          };
        }
        msgAr = `تمت إضافة ${itemId} إلى خزانتك!`;
        msgEn = `Added ${itemId} to your locker!`;
      } else if (action.type === 'unlock_pack') {
        msgAr =
          action.pack === 'all_rewards'
            ? 'تم فتح الحزمة الكاملة لحسابك (+1,000 عملة، +10,000 XP، +كل العناصر)!'
            : 'تم فتح جميع العناصر المحددة في خزانتك!';
        msgEn =
          action.pack === 'all_rewards'
            ? 'Full bundle unlocked (+1,000 YOS, +10,000 XP, all items)!'
            : 'All selected items unlocked in your locker!';
      } else if (action.type === 'complete_quests') {
        msgAr = 'تم إكمال المهام وصرف مكافآتها لحسابك!';
        msgEn = 'Quests completed & rewards credited to your account!';
      } else if (action.type === 'rank') {
        const rp = Math.max(0, Math.min(1_000_000, Math.round(Number(action.rankPoints) || 0)));
        msgAr = `تم تحديث نقاط تصنيف حسابك إلى ${rp.toLocaleString()} RP!`;
        msgEn = `Your rank points updated to ${rp.toLocaleString()} RP!`;
      } else if (action.type === 'stats') {
        msgAr = 'تم تحديث إحصائيات حسابك!';
        msgEn = 'Your account stats updated!';
      } else if (action.type === 'gift') {
        const cAdd = Math.max(0, Math.round(action.coins || 0));
        const xAdd = Math.max(0, Math.min(25000, Math.round(action.xp || 0)));
        msgAr = `تم استلام الهدية في حسابك (+${cAdd.toLocaleString()} عملة، +${xAdd.toLocaleString()} XP)!`;
        msgEn = `Gift received on your account (+${cAdd.toLocaleString()} YOS, +${xAdd.toLocaleString()} XP)!`;
      }

      setSave((prev) => {
        if (action.type === 'coins') {
          const delta = Math.round(Number(action.amount) || 0);
          const nextCoins = Math.max(0, Math.min(100_000_000, prev.yosCoins + delta));
          return {
            ...prev,
            yosCoins: nextCoins,
            rewardLog: [
              {
                id: `rw_adm_c_${Date.now()}`,
                text: { ar: 'تعديل إداري للعملات (حسابك)', en: 'Admin coin grant (Your Account)' },
                xp: 0,
                coins: delta,
                at: new Date().toISOString(),
              },
              ...prev.rewardLog.slice(0, 29),
            ],
          };
        }
        if (action.type === 'xp') {
          const delta = Math.max(0, Math.min(25000, Math.round(Number(action.amount) || 0)));
          return applyXpAndLevel(prev, delta).save;
        }
        if (action.type === 'level') {
          const targetLv = Math.max(1, Math.min(1000, Math.round(Number(action.level) || prev.level)));
          const minXpForTier = Math.max(prev.totalXp, Math.max(0, targetLv - 1) * 200);
          return { ...prev, level: targetLv, xp: 0, totalXp: minXpForTier };
        }
        if (action.type === 'battlepass') {
          const tier = Math.max(1, Math.min(100, Math.round(Number(action.tier) || 100)));
          const next = { ...prev, hasPremiumPass: action.unlockPremium ? true : prev.hasPremiumPass };
          if (tier > next.level) next.level = tier;
          if (next.totalXp < tier * 200) next.totalXp = tier * 200;
          if (action.grantRewards) {
            const freeSet = new Set(next.claimedFreeTiers);
            const premSet = new Set(next.claimedPremiumTiers);
            const ownedSet = new Set(next.ownedCosmetics);
            let coinsAdd = 0;
            for (const r of BATTLE_PASS_REWARDS) {
              if (r.tier > tier) continue;
              if (!freeSet.has(r.tier)) {
                freeSet.add(r.tier);
                if (r.freeReward.amount) coinsAdd += r.freeReward.amount;
                if (r.freeReward.cosmeticId) ownedSet.add(r.freeReward.cosmeticId);
              }
              if (next.hasPremiumPass && !premSet.has(r.tier)) {
                premSet.add(r.tier);
                if (r.premiumReward.amount) coinsAdd += r.premiumReward.amount;
                if (r.premiumReward.cosmeticId) ownedSet.add(r.premiumReward.cosmeticId);
              }
            }
            next.claimedFreeTiers = Array.from(freeSet);
            next.claimedPremiumTiers = Array.from(premSet);
            next.ownedCosmetics = Array.from(ownedSet);
            next.yosCoins = Math.min(100_000_000, next.yosCoins + coinsAdd);
          }
          return next;
        }
        if (action.type === 'grant_item') {
          const itemId = String(action.itemId || '').trim().slice(0, 64);
          if (!itemId || prev.ownedCosmetics.includes(itemId)) return prev;
          return { ...prev, ownedCosmetics: [...prev.ownedCosmetics, itemId] };
        }
        if (action.type === 'unlock_pack') {
          const ownedSet = new Set(prev.ownedCosmetics);
          for (const c of COSMETICS) {
            const match =
              action.pack === 'all_rewards' ||
              (action.pack === 'skins' && c.slot === 'skin') ||
              (action.pack === 'emotes' && c.slot === 'emote') ||
              (action.pack === 'gear' && (c.slot === 'glider' || c.slot === 'pickaxe' || c.slot === 'backbling'));
            if (match) ownedSet.add(c.id);
          }
          if (action.pack === 'all_rewards') {
            return applyXpAndLevel(
              {
                ...prev,
                hasPremiumPass: true,
                level: Math.max(prev.level, 100),
                yosCoins: Math.min(100_000_000, prev.yosCoins + 1000),
                ownedCosmetics: Array.from(ownedSet),
              },
              10000,
            ).save;
          }
          return { ...prev, ownedCosmetics: Array.from(ownedSet) };
        }
        if (action.type === 'complete_quests') {
          let xpAdd = 0;
          let coinsAdd = 0;
          const nextQuests = prev.quests.map((q) => {
            if (q.claimed) return q;
            const hit = action.category === 'all' || q.category === action.category;
            if (!hit) return q;
            xpAdd += q.xpReward;
            coinsAdd += q.coinReward;
            return { ...q, progress: q.target, claimed: true };
          });
          return applyXpAndLevel(
            { ...prev, quests: nextQuests, yosCoins: Math.min(100_000_000, prev.yosCoins + coinsAdd) },
            xpAdd,
          ).save;
        }
        if (action.type === 'rank') {
          const rp = Math.max(0, Math.min(1_000_000, Math.round(Number(action.rankPoints) || 0)));
          const shouldSeed = rp >= GRANDMASTER_MIN_POINTS && !prev.grandmasterStarsSeeded;
          return {
            ...prev,
            rankPoints: rp,
            ...(shouldSeed
              ? {
                  grandmasterStars: Math.max(Math.floor(prev.grandmasterStars ?? 0), Math.floor(prev.stats.wins)),
                  grandmasterStarsSeeded: true,
                }
              : {}),
          };
        }
        if (action.type === 'stats') {
          return {
            ...prev,
            stats: {
              ...prev.stats,
              matchesPlayed: Math.max(0, Math.round(action.matchesPlayed || 0)),
              wins: Math.max(0, Math.round(action.wins || 0)),
              eliminations: Math.max(0, Math.round(action.eliminations || 0)),
              headshots: Math.max(0, Math.round(action.headshots || 0)),
            },
          };
        }
        if (action.type === 'gift') {
          const cAdd = Math.max(0, Math.round(action.coins || 0));
          const xAdd = Math.max(0, Math.min(25000, Math.round(action.xp || 0)));
          const owned = new Set(prev.ownedCosmetics);
          if (action.itemId?.trim()) owned.add(action.itemId.trim().slice(0, 64));
          return applyXpAndLevel(
            {
              ...prev,
              yosCoins: Math.min(100_000_000, prev.yosCoins + cAdd),
              ownedCosmetics: Array.from(owned),
              notifications: [
                {
                  id: `notif_gift_${Date.now()}`,
                  text: {
                    ar: `${action.title || 'هدية الإدارة'}: +${cAdd} عملة، +${xAdd} XP`,
                    en: `${action.title || 'Admin Gift'}: +${cAdd} YOS, +${xAdd} XP`,
                  },
                  read: false,
                  at: new Date().toISOString(),
                },
                ...prev.notifications.slice(0, 29),
              ],
            },
            xAdd,
          ).save;
        }
        return prev;
      });
      return { ok: true, msgAr, msgEn };
    },
    [],
  );

  const handleInvitePartyBot = () => {
    const maxSquadSize = effectiveIsOwner ? 5 : 4;
    if (save.partyMembers.length >= maxSquadSize) {
      showToast(lang === 'ar' ? `الفريق مكتمل (${maxSquadSize}/${maxSquadSize})` : `Squad is full (${maxSquadSize}/${maxSquadSize})`);
      return;
    }
    if (effectiveIsOwner) {
      const activeIds = new Set(save.partyMembers.map((m) => m.id));
      const missingElite = OWNER_ELITE_PARTY.find((m) => !activeIds.has(m.id));
      if (missingElite) {
        setSave((prev) => ({
          ...prev,
          ownerSquadCustomized: true,
          partyMembers: [
            ...prev.partyMembers,
            {
              id: missingElite.id,
              name: missingElite.name,
              skinId: missingElite.skinId,
              isLeader: false,
              isBot: true,
              ready: true,
            },
          ],
        }));
        yosAudio.playClick();
        return;
      }
    }
    const skinPool = ['skin_nox_core', 'skin_solar_valkyrie', 'skin_phantom_echo', 'skin_aqua_drift'];
    const idx = save.partyMembers.length;
    setSave((prev) => ({
      ...prev,
      partyMembers: [
        ...prev.partyMembers,
        {
          id: `bot_party_${Date.now()}`,
          name: BOT_NAMES[(idx + 2) % BOT_NAMES.length],
          skinId: skinPool[idx % skinPool.length],
          isLeader: false,
          isBot: true,
          ready: true,
        },
      ],
    }));
    yosAudio.playClick();
  };

  const handleUpdateSettings = (nextSettings: GameSettings) => {
    setSave((prev) => ({ ...prev, settings: nextSettings }));
    setGlobalTargetFps(nextSettings.targetFps);
    lobbyCtrlRef.current?.setPerformanceOptions(
      nextSettings.targetFps,
      nextSettings.resolutionScale,
      nextSettings.lobby8kMode !== false,
    );
    battleEngineRef.current?.updateSettings(nextSettings);
  };

  const handleTriggerLobbyEmote = () => {
    const em = save.equipped.emoteId;
    setLobbyEmote(em);
    if (em === 'emote_dragon_roar') {
      yosAudio.playDragonRoar();
    } else if (em === 'emote_flame_transform') {
      yosAudio.playFlameTransform();
    } else if (em === 'emote_stop_universe') {
      yosAudio.playChronoStop();
    } else if (em === 'emote_time_rewind') {
      yosAudio.playTimeRewind();
    } else if (em === 'emote_take_control') {
      yosAudio.playChronoStop();
    } else if (em === 'emote_total_domination') {
      yosAudio.playDragonRoar();
    } else if (em === 'emote_ghost_protocol' || em === 'emote_unbanned') {
      yosAudio.playPhantomProtocol();
    } else if (em === 'emote_cyber_arm_holo') {
      yosAudio.playCyberArmHolo();
    } else if (em === 'emote_yos_legend_dance') {
      yosAudio.playHipHopBeat();
    } else if (em === 'emote_the_king_pose') {
      yosAudio.playKingPoseDrop();
    } else {
      yosAudio.playClick();
    }
    window.setTimeout(() => setLobbyEmote(null), 2600);
  };

  const handleClearSquadChat = useCallback(() => {
    squadVoice.stopAll();
    setSquadChatError(null);
    setSave((prev) => ({
      ...prev,
      chatMessages: [],
    }));
  }, []);

  const squadVoiceEventHandlerRef = useRef<
    | ((ev: { kind: 'kill' | 'headshot' | 'died' | 'reboot_done'; actorId: string; actorName: string; detail: string }) => Promise<void>)
    | null
  >(null);
  squadVoiceEventHandlerRef.current = async (ev) => {
    if (squadClient.getState().room) return;
    const curSave = saveRef.current;
    if (!squadVoice.isEnabled() || curSave.settings.muted || squadVoice.isBusy()) return;
    const squadMembers = curSave.partyMembers.filter((m) => m.id !== 'self').slice(0, effectiveIsOwner ? 4 : 3);
    if (squadMembers.length === 0) return;
    const curHud = hudRef.current;
    try {
      const res = await fetch('/api/squad-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: `حدث داخل المباراة الآن: ${ev.detail}. علّق بجملة واحدة قصيرة عفوية تناسب اللحظة.`,
          playerName: curSave.displayName,
          lang: curSave.settings.language,
          members: squadMembers.map((m) => ({ id: m.id, name: m.name, skinId: m.skinId })),
          history: curSave.chatMessages
            .filter((m) => !m.system)
            .slice(-6)
            .map((m) => ({
              sender: m.sender,
              text: m.text,
              isPlayer: m.sender === curSave.displayName,
            })),
          matchContext: curHud
            ? {
                inMatch: true,
                phase: curHud.phase,
                modeId: curHud.modeId,
                hp: curHud.hp,
                maxHp: curHud.maxHp,
                shield: curHud.shield,
                aliveCount: curHud.aliveCount,
                eliminations: curHud.eliminations,
                headshots: curHud.headshots,
              }
            : { inMatch: true },
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        replies?: Array<{ memberId: string; sender: string; text: string }>;
      };
      if (!res.ok || !data.ok || !Array.isArray(data.replies) || data.replies.length === 0) return;
      const pick = data.replies.find((r) => r.memberId === ev.actorId) ?? data.replies[0];
      const msgId = `msg_${Date.now()}_ev_${pick.memberId}`;
      setSave((prev) => ({
        ...prev,
        chatMessages: [
          ...prev.chatMessages.slice(-34),
          {
            id: msgId,
            memberId: pick.memberId,
            sender: pick.sender,
            text: pick.text,
            at: new Date().toISOString(),
          },
        ],
      }));
      squadVoice.enqueue({
        messageId: msgId,
        memberId: pick.memberId,
        sender: pick.sender,
        text: pick.text,
      });
    } catch {
      // ignore transient background voice event error
    }
  };

  // Spontaneous live spoken banter in the Lobby (100% dynamic via /api/squad-chat + TTS)
  const lobbyBanterInFlightRef = useRef(false);
  const squadChatSendingRef = useRef(false);
  squadChatSendingRef.current = squadChatSending;

  useEffect(() => {
    if (screen !== 'lobby') return;
    let alive = true;
    let timerId: number | null = null;
    let turnCount = 0;

    const triggerLobbyBanter = async () => {
      if (!alive || lobbyBanterInFlightRef.current || squadChatSendingRef.current) return;
      if (document.hidden || squadClient.getState().room) return;
      const curSave = saveRef.current;
      if (!squadVoice.isEnabled() || curSave.settings.muted || squadVoice.isBusy()) return;
      const squadMembers = curSave.partyMembers.filter((m) => m.id !== 'self').slice(0, effectiveIsOwner ? 4 : 3);
      if (squadMembers.length === 0) return;

      lobbyBanterInFlightRef.current = true;
      turnCount++;
      try {
        const whiteMember = squadMembers.find((m) => m.id === 'owner_sq_white444' || m.name === 'وايت444');
        if (turnCount === 1 && whiteMember) {
          const introText =
            'السلام عليكم لي فان ديال صحراوي، مرحبا بيكم معاكم وايت 444، واليوم غنلعبو هاد القيم بلاي زوين مع خويا صحراوي';
          const msgId = `msg_${Date.now()}_lb_w444_orig`;
          setSave((prev) => ({
            ...prev,
            chatMessages: [
              ...prev.chatMessages.slice(-34),
              {
                id: msgId,
                memberId: whiteMember.id,
                sender: whiteMember.name,
                text: introText,
                at: new Date().toISOString(),
              },
            ],
          }));
          squadVoice.enqueue({
            messageId: msgId,
            memberId: whiteMember.id,
            sender: whiteMember.name,
            text: introText,
            audioUrl: '/assets/audio/white444_intro.mp3',
          });
          return;
        }
        const modePrompt =
          turnCount === 1
            ? `أنتم الآن واقفون في اللوبي مع القائد ${curSave.displayName} قبل بداية مباراة في طور (${curSave.selectedMode}). رحّبوا به أو دردشوا معه ومع بعضكم بعفوية قصيرة (1 أو 2 رسائل فقط).`
            : `دردشة عفوية جديدة في اللوبي مع ${curSave.displayName} أو بين أعضاء الفريق أنفسهم (1 أو 2 رسائل قصيرة ومضحكة أو حماسية، ولا تكرروا كلاماً سابقاً).`;

        const res = await fetch('/api/squad-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: modePrompt,
            playerName: curSave.displayName,
            lang: curSave.settings.language,
            members: squadMembers.map((m) => ({ id: m.id, name: m.name, skinId: m.skinId })),
            history: curSave.chatMessages
              .filter((m) => !m.system)
              .slice(-10)
              .map((m) => ({
                sender: m.sender,
                text: m.text,
                isPlayer: m.sender === curSave.displayName,
              })),
            matchContext: { inMatch: false },
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          replies?: Array<{ memberId: string; sender: string; text: string }>;
        };
        if (!alive || !res.ok || !data.ok || !Array.isArray(data.replies) || data.replies.length === 0) return;

        const chosen = data.replies.slice(0, 2);
        for (let i = 0; i < chosen.length; i++) {
          if (!alive) break;
          const r = chosen[i];
          const msgId = `msg_${Date.now()}_lb_${i}_${r.memberId}`;
          setSave((prev) => ({
            ...prev,
            chatMessages: [
              ...prev.chatMessages.slice(-34),
              {
                id: msgId,
                memberId: r.memberId,
                sender: r.sender,
                text: r.text,
                at: new Date().toISOString(),
              },
            ],
          }));
          squadVoice.enqueue({
            messageId: msgId,
            memberId: r.memberId,
            sender: r.sender,
            text: r.text,
          });
        }
      } catch {
        // ignore transient lobby banter network errors
      } finally {
        lobbyBanterInFlightRef.current = false;
      }
    };

    const scheduleNext = (delayMs: number) => {
      if (!alive) return;
      timerId = window.setTimeout(async () => {
        await triggerLobbyBanter();
        scheduleNext(45_000 + Math.floor(Math.random() * 15_000));
      }, delayMs);
    };

    scheduleNext(3_500);
    return () => {
      alive = false;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [screen]);

  const handleSendSquadChat = useCallback(
    async (text: string) => {
      squadVoice.unlock();
      const clean = sanitizeChatText(text);
      if (!clean) return;
      if (squadClient.getState().room) {
        squadClient.sendChat(clean);
        return;
      }

      const curSave = saveRef.current;
      const squadMembers = curSave.partyMembers.filter((m) => m.id !== 'self').slice(0, effectiveIsOwner ? 4 : 3);
      const historyPayload = curSave.chatMessages
        .filter((m) => !m.system)
        .slice(-8)
        .map((m) => ({
          sender: m.sender,
          text: m.text,
          isPlayer: m.sender === curSave.displayName,
        }));

      const userMsg = {
        id: `msg_${Date.now()}_u`,
        sender: curSave.displayName,
        text: clean,
        at: new Date().toISOString(),
      };
      setSquadChatError(null);
      setSave((prev) => ({
        ...prev,
        chatMessages: [...prev.chatMessages.slice(-34), userMsg],
      }));

      if (squadMembers.length === 0) {
        return;
      }

      setSquadChatSending(true);
      try {
        const curHud = hudRef.current;
        const matchContext =
          screen === 'playing' && curHud
            ? {
                inMatch: true,
                phase: curHud.phase,
                modeId: curHud.modeId,
                hp: curHud.hp,
                maxHp: curHud.maxHp,
                shield: curHud.shield,
                aliveCount: curHud.aliveCount,
                eliminations: curHud.eliminations,
                headshots: curHud.headshots,
              }
            : { inMatch: false };

        const res = await fetch('/api/squad-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: clean,
            playerName: curSave.displayName,
            lang: curSave.settings.language,
            members: squadMembers.map((m) => ({ id: m.id, name: m.name, skinId: m.skinId })),
            history: historyPayload,
            matchContext,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          replies?: Array<{ memberId: string; sender: string; text: string }>;
          error?: string;
          message?: string;
        };

        if (!res.ok || !data.ok || !Array.isArray(data.replies) || data.replies.length === 0) {
          setSquadChatError(
            data.message ||
              (curSave.settings.language === 'ar'
                ? 'تعذر الحصول على رد من الفريق الآن.'
                : 'Could not get a squad reply right now.'),
          );
          return;
        }

        const nowTs = Date.now();
        const newMsgs = data.replies.map((r, i) => ({
          id: `msg_${nowTs}_${i}_${r.memberId}`,
          memberId: r.memberId,
          sender: r.sender,
          text: r.text,
          at: new Date().toISOString(),
        }));
        setSave((prev) => ({
          ...prev,
          chatMessages: [...prev.chatMessages.slice(-34), ...newMsgs],
        }));
        for (const m of newMsgs) {
          squadVoice.enqueue({
            messageId: m.id,
            memberId: m.memberId,
            sender: m.sender,
            text: m.text,
          });
        }
      } catch {
        setSquadChatError(
          saveRef.current.settings.language === 'ar'
            ? 'حدث خطأ في الاتصال بالخادم.'
            : 'Network error while reaching squad chat.',
        );
      } finally {
        setSquadChatSending(false);
      }
    },
    [screen],
  );

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b0e14]">
      {/* Isolated 3D WebGL Canvas Hosts (never re-rendered by HUD ticks!) */}
      <div
        ref={lobbyHostRef}
        className={`fixed inset-0 z-0 ${isPlaying ? 'hidden' : 'block'}`}
      />
      <div
        ref={gameHostRef}
        className={`fixed inset-0 z-0 ${isPlaying ? 'block' : 'hidden'}`}
      />

      {/* Top Navigation Bar (outside active match) */}
      {!isPlaying && (
        <LobbyTopBar
          save={save}
          activeScreen={screen}
          cloudSignedIn={Boolean(cloudUser)}
          cloudEmail={cloudUser?.email}
          cloudStatus={cloudStatus}
          yosGems={effectivePrimeSnapshot?.wallet.balance ?? 0}
          yosGemsInfinite={Boolean(effectivePrimeSnapshot?.wallet.infinite)}
          primeTierId={effectivePrimeSnapshot?.membership?.status === 'active' ? effectivePrimeSnapshot.membership.tierId : null}
          partnerBadge={activeAccountTier ? null : selfPartnerBadge}
          showPartnersTab={isActivePartner && !activeAccountTier}
          pendingGiftsCount={activeAccountTier ? 0 : primeSnapshot?.pendingGiftsCount ?? 0}
          gemPulse={gemPulse}
          isFullscreen={isFullscreen}
          lobby8kMode={save.settings.lobby8kMode !== false}
          onToggle8kMode={() => {
            const next8k = save.settings.lobby8kMode === false;
            handleUpdateSettings({
              ...save.settings,
              lobby8kMode: next8k,
              graphicsQuality: next8k ? 'ultra' : 'high',
            });
            yosAudio.playClick();
            showToast(
              next8k
                ? lang === 'ar'
                  ? 'تم تفعيل جودة اللوبي وشاشة 8K الفائقة!'
                  : '8K Ultra-Sharp Lobby Display enabled!'
                : lang === 'ar'
                  ? 'تم التحويل إلى وضع العرض القياسي'
                  : 'Switched to standard display mode',
            );
          }}
          onToggleFullscreen={handleToggleFullscreen}
          onGoogleSignIn={handleGoogleSignIn}
          onSignOut={handleCloudSignOut}
          onSaveNow={handleManualCloudSave}
          onNavigate={handleNavigate}
          onToggleLang={() =>
            handleUpdateSettings({
              ...save.settings,
              language: lang === 'ar' ? 'en' : 'ar',
            })
          }
          onToggleMute={() =>
            handleUpdateSettings({
              ...save.settings,
              muted: !save.settings.muted,
            })
          }
          onOpenNotifications={() => {
            setNotifOpen(true);
            setSave((prev) => ({
              ...prev,
              notifications: prev.notifications.map((n) => ({ ...n, read: true })),
            }));
          }}
          onOpenOnlineRooms={() => setOnlineRoomsOpen(true)}
          onlineRoomsCount={squadState.publicRooms.length}
          onOpenAccountShop={() => setAccountShopOpen(true)}
          accountShopActive={accountShopOpen}
          activeTrialAccountLabel={
            activePermanentAccount
              ? activePermanentAccount.email
              : activeAccountTier
                ? lang === 'ar'
                  ? ACCOUNT_SHOP_MAP[activeAccountTier].nameAr
                  : ACCOUNT_SHOP_MAP[activeAccountTier].nameEn
                : null
          }
          onExitTrialAccount={() => exitTrialAccountAndRestore(false)}
        />
      )}

      {!isPlaying && (
        <AccountShopModal
          open={accountShopOpen}
          onClose={() => setAccountShopOpen(false)}
          lang={lang}
          save={save}
          yosGems={primeSnapshot?.wallet.balance ?? 0}
          yosGemsInfinite={Boolean(primeSnapshot?.wallet.infinite)}
          ownedTiers={ownedAccountTiers}
          activeTierId={activeAccountTier}
          activePermanentEmail={activePermanentAccount?.email ?? null}
          hasOriginalBackup={Boolean(originalAccountBackupRef.current)}
          onPurchaseSuccess={(tier: AccountShopTierDef, snapshot) => {
            if (snapshot) setPrimeSnapshot(snapshot);
            setOwnedAccountTiers((prev) => {
              const next = prev.includes(tier.id) ? prev : [...prev, tier.id];
              try {
                localStorage.setItem('yos_owned_account_tiers', JSON.stringify(next));
              } catch {
                // ignore
              }
              return next;
            });
            enterTrialAccount(tier);
            setAccountShopOpen(false);
            yosAudio.playClick();
            showToast(
              lang === 'ar'
                ? `دخلت حساب (${tier.nameAr})! اضغط أيقونة الحساب -> "احصل على إيميل للابد" لحفظه للأبد`
                : `Entered (${tier.nameEn})! Open Account -> "Claim Email Forever" to keep it`,
            );
          }}
          onActivateTier={(tier: AccountShopTierDef) => {
            enterTrialAccount(tier);
            setAccountShopOpen(false);
            yosAudio.playClick();
            showToast(
              lang === 'ar'
                ? `دخلت حساب تجربة (${tier.nameAr})! تم إخفاء سكناتك الأصلية — اضغط خروج بجانب الإعدادات للعودة`
                : `Entered trial (${tier.nameEn})! Original skins hidden — tap Exit beside Settings to return`,
            );
          }}
          onPermanentLoginSuccess={(payload) => {
            enterPermanentAccount(payload);
            yosAudio.playClick();
            showToast(
              lang === 'ar'
                ? `تم تسجيل الدخول إلى حسابك الدائم (${payload.accountEmail})!`
                : `Signed into permanent account (${payload.accountEmail})!`,
            );
          }}
          onRestoreOriginal={() => exitTrialAccountAndRestore(false)}
          onToast={showToast}
        />
      )}

      {/* Active Lobby / Menu Screens */}
      {screen === 'lobby' && (
        <LobbyOverlay
          save={save}
          liveSquadCode={squadState.room?.code ?? null}
          liveSquadCount={squadState.room?.players.length ?? 0}
          liveSquadMax={squadState.room?.maxPlayers ?? 4}
          maxPartySize={effectiveIsOwner ? 5 : 4}
          onlineRoomsCount={squadState.publicRooms.length}
          primeTierId={effectivePrimeSnapshot?.membership?.status === 'active' ? effectivePrimeSnapshot.membership.tierId : null}
          partnerBadge={activeAccountTier ? null : selfPartnerBadge}
          onStartMatch={() => handleStartMatch()}
          onOpenModePicker={() => setModePickerOpen(true)}
          onOpenOnlineRooms={() => setOnlineRoomsOpen(true)}
          onNavigate={handleNavigate}
          onRotateHero={(d) => lobbyCtrlRef.current?.rotateBy(d)}
          onTriggerEmote={handleTriggerLobbyEmote}
          onInvitePartyBot={handleInvitePartyBot}
          onRemovePartySlot={(id) =>
            setSave((prev) => ({
              ...prev,
              ownerSquadCustomized: effectiveIsOwner ? true : prev.ownerSquadCustomized,
              partyMembers: prev.partyMembers.filter((m) => m.id !== id),
            }))
          }
          onSelectClass={(cid: PlayerClassId) => {
            setSave((prev) => setLoadoutClass(prev, cid));
            showToast(lang === 'ar' ? 'تم تفعيل الشخصية!' : 'Active character equipped!');
          }}
          onLoadPreset={(presetId: string) => {
            setSave((prev) => {
              const p = prev.presets.find((x) => x.id === presetId);
              if (!p) return prev;
              return {
                ...prev,
                equipped: {
                  skinId: p.skinId,
                  pickaxeId: p.pickaxeId,
                  gliderId: p.gliderId,
                  backblingId: p.backblingId,
                  emoteId: p.emoteId,
                  wrapId: p.wrapId,
                  classId: p.classId,
                  custom: p.custom,
                },
              };
            });
            showToast(lang === 'ar' ? 'تم تحميل التشكيلة!' : 'Preset loaded!');
          }}
          onSavePreset={(name: string) => {
            setSave((prev) => ({
              ...prev,
              presets: [
                ...prev.presets.slice(-4),
                { id: `pr_${Date.now()}`, name, ...prev.equipped },
              ],
            }));
            showToast(lang === 'ar' ? 'تم حفظ التشكيلة في المكعب!' : 'Preset saved to cube!');
          }}
          chatOpen={squadChatOpen}
          onToggleChat={() => setSquadChatOpen((v) => !v)}
          onOpenSocialSquads={() => setSocialSquadsOpen(true)}
          activeSocialSquadTier={
            activeSocialSquadId
              ? SOCIAL_SQUADS.find((s) => s.id === activeSocialSquadId)?.tier ?? null
              : null
          }
        />
      )}

      {screen === 'lobby' && (
        <SocialSquadsModal
          open={socialSquadsOpen}
          onClose={() => setSocialSquadsOpen(false)}
          lang={lang}
          save={save}
          yosGems={effectivePrimeSnapshot?.wallet.balance ?? 0}
          yosGemsInfinite={Boolean(effectivePrimeSnapshot?.wallet.infinite)}
          activeSocialSquadId={activeSocialSquadId}
          karmaBonus={socialKarmaBonus}
          hasOriginalSquadBackup={Boolean(originalPartyBackupRef.current)}
          onJoinSocialSquad={(squad: SocialSquadDef) => {
            if (!originalPartyBackupRef.current) {
              originalPartyBackupRef.current = save.partyMembers.map((m) => ({ ...m }));
            }
            setActiveSocialSquadId(squad.id);
            const selfMember = save.partyMembers.find((m) => m.id === 'self') ?? {
              id: 'self',
              name: save.displayName,
              skinId: save.equipped.skinId,
              isLeader: true,
              isBot: false,
              ready: true,
            };
            const joinedMembers: PlayerSave['partyMembers'] = [
              { ...selfMember, skinId: save.equipped.skinId, isLeader: true },
              ...squad.members.map((m) => ({
                id: m.id,
                name: m.name,
                skinId: m.skinId,
                isLeader: false,
                isBot: true,
                ready: true,
              })),
            ];
            setSave((prev) => ({
              ...prev,
              ownerSquadCustomized: true,
              partyMembers: joinedMembers,
            }));
            yosAudio.playClick();
            showToast(
              lang === 'ar'
                ? `انضممت إلى ${squad.nameAr}!`
                : `Joined ${squad.nameEn}!`,
            );
          }}
          onRestoreOriginalSquad={() => {
            const backup = originalPartyBackupRef.current;
            if (!backup) return;
            originalPartyBackupRef.current = null;
            setActiveSocialSquadId(null);
            setSave((prev) => ({ ...prev, partyMembers: backup }));
            showToast(lang === 'ar' ? 'تمت العودة إلى سكوادك الأصلي' : 'Restored your original squad');
          }}
          onDressMemberWithMySkin={(memberId, memberName) => {
            const mySkin = saveRef.current.equipped.skinId;
            setSave((prev) => ({
              ...prev,
              partyMembers: prev.partyMembers.map((m) =>
                m.id === memberId ? { ...m, skinId: mySkin } : m,
              ),
            }));
            yosAudio.playClick();
            showToast(
              lang === 'ar'
                ? `لبّست ${memberName} سكنك بنجاح!`
                : `Dressed ${memberName} in your skin!`,
            );
          }}
          onDressAllWithMySkin={(squad: SocialSquadDef) => {
            const mySkin = saveRef.current.equipped.skinId;
            const ids = new Set(squad.members.map((m) => m.id));
            setSave((prev) => ({
              ...prev,
              partyMembers: prev.partyMembers.map((m) =>
                ids.has(m.id) ? { ...m, skinId: mySkin } : m,
              ),
            }));
            yosAudio.playClick();
            showToast(
              lang === 'ar'
                ? 'تم تلبيس السكواد كامل بسكنك!'
                : 'Dressed the entire squad in your skin!',
            );
          }}
          autoFlexRich={autoFlexRich}
          onToggleAutoFlexRich={() => {
            setAutoFlexRich((prev) => {
              const next = !prev;
              showToast(
                next
                  ? lang === 'ar'
                    ? 'تم تفعيل تبديل سكنات الأغنياء تلقائياً'
                    : 'Rich auto skin-flex enabled'
                  : lang === 'ar'
                    ? 'تم إيقاف التبديل التلقائي للأغنياء'
                    : 'Rich auto skin-flex paused',
              );
              return next;
            });
          }}
          onRichMemberChangeSkin={(memberId, memberName, nextSkinId) => {
            setSave((prev) => ({
              ...prev,
              partyMembers: prev.partyMembers.map((m) =>
                m.id === memberId ? { ...m, skinId: nextSkinId } : m,
              ),
            }));
            yosAudio.playClick();
            const item = COSMETIC_MAP[nextSkinId];
            const skinName = item ? (lang === 'ar' ? item.name.ar : item.name.en) : nextSkinId;
            showToast(
              lang === 'ar'
                ? `${memberName} بدّل إلى سكن ${skinName}!`
                : `${memberName} switched to ${skinName}!`,
            );
          }}
          onRichAllChangeSkins={(squad: SocialSquadDef) => {
            const nextMap: Record<string, string> = {};
            const currentById = new Map(saveRef.current.partyMembers.map((pm) => [pm.id, pm.skinId]));
            for (const m of squad.members) {
              nextMap[m.id] = pickNextRichSkin(currentById.get(m.id) ?? m.skinId);
            }
            setSave((prev) => ({
              ...prev,
              partyMembers: prev.partyMembers.map((m) =>
                nextMap[m.id] ? { ...m, skinId: nextMap[m.id] } : m,
              ),
            }));
            yosAudio.playClick();
            showToast(
              lang === 'ar'
                ? 'سكواد الأغنياء استعرض سكنات ميثيك جديدة!'
                : 'Rich squad swapped into fresh mythic skins!',
            );
            return nextMap;
          }}
          onCoinGiftToPoor={(memberName, amount) => {
            if (saveRef.current.yosCoins < amount) {
              showToast(
                lang === 'ar'
                  ? `عملاتك غير كافية (${saveRef.current.yosCoins} / ${amount})`
                  : `Not enough coins (${saveRef.current.yosCoins} / ${amount})`,
              );
              return false;
            }
            setSave((prev) => ({ ...prev, yosCoins: Math.max(0, prev.yosCoins - amount) }));
            yosAudio.playClick();
            showToast(
              lang === 'ar'
                ? `أهديت ${amount} عملة إلى ${memberName}!`
                : `Gifted ${amount} coins to ${memberName}!`,
            );
            return true;
          }}
          onEconomySnapshotUpdate={handlePrimeSnapshotUpdate}
          isTrialAccount={Boolean(activeAccountTier)}
          permanentAccountEmail={activePermanentAccount?.email}
          permanentSyncToken={activePermanentAccount?.syncToken}
          onTrialGemsDelta={(delta, authoritativeBalance) => {
            const next =
              typeof authoritativeBalance === 'number'
                ? Math.max(0, Math.floor(authoritativeBalance))
                : Math.max(0, trialGemsBalanceRef.current + Math.trunc(delta));
            trialGemsBalanceRef.current = next;
            setTrialGemsBalance(next);
            setActivePermanentAccount((acc) => (acc ? { ...acc, trialGems: next } : acc));
          }}
          onKarmaGain={(amount) => {
            setSocialKarmaBonus((prev) => {
              const next = Math.min(18, prev + amount);
              try {
                localStorage.setItem('yos_social_karma_bonus', String(next));
              } catch {
                // ignore storage errors
              }
              return next;
            });
          }}
          onAppendSquadChat={(sender, text, memberId, system) => {
            setSave((prev) => ({
              ...prev,
              chatMessages: [
                ...prev.chatMessages.slice(-49),
                {
                  id: `soc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  sender,
                  text,
                  at: new Date().toISOString(),
                  ...(memberId ? { memberId } : {}),
                  ...(system ? { system: true } : {}),
                },
              ],
            }));
          }}
          onStartMatch={handleStartMatch}
          onToast={showToast}
        />
      )}

      {screen === 'lobby' && (
        <SquadChatPanel
          variant="lobby"
          open={squadChatOpen}
          onToggleOpen={() => setSquadChatOpen((v) => !v)}
          lang={lang}
          playerName={save.displayName}
          partyMembers={save.partyMembers}
          messages={squadState.room ? squadState.room.chat : save.chatMessages}
          sending={squadChatSending}
          error={squadChatError}
          onSend={handleSendSquadChat}
          onClear={squadState.room ? undefined : handleClearSquadChat}
        />
      )}

      {screen === 'prime' && (
        <PrimeAndGemsScreen
          save={save}
          snapshot={effectivePrimeSnapshot}
          onSnapshotUpdate={handlePrimeSnapshotUpdate}
          onPreviewSkin={(skinId) => {
            setShopPreviewSkin(skinId);
            if (skinId) showToast(lang === 'ar' ? 'تم عرض السكن في المنصة' : 'Previewing skin on lobby stage');
          }}
          onToast={showToast}
        />
      )}

      {screen === 'gifts' && (
        <GiftCenterScreen
          save={save}
          userEmail={cloudUser?.email}
          snapshot={effectivePrimeSnapshot}
          onSnapshotUpdate={handlePrimeSnapshotUpdate}
          onToast={showToast}
        />
      )}

      {screen === 'partners' && isActivePartner && (
        <PartnerProgramScreen
          save={save}
          me={partnerMe}
          onMeUpdate={setPartnerMe}
          onEconomyUpdate={(snap) => handlePrimeSnapshotUpdate(snap)}
          onCosmeticsUnlocked={(ids) => {
            setSave((prev) => {
              const missing = ids.filter((id) => !prev.ownedCosmetics.includes(id));
              if (missing.length === 0) return prev;
              return { ...prev, ownedCosmetics: [...prev.ownedCosmetics, ...missing] };
            });
          }}
          onBadgesRefresh={refreshPartnerBadges}
          onToast={showToast}
        />
      )}

      {screen === 'redeem' && (
        <SkinRedeemCenterScreen
          save={save}
          onEconomyUpdate={(snap) => handlePrimeSnapshotUpdate(snap)}
          onCosmeticsUnlocked={(ids) => {
            setSave((prev) => {
              const missing = ids.filter((id) => !prev.ownedCosmetics.includes(id));
              if (missing.length === 0) return prev;
              return { ...prev, ownedCosmetics: [...prev.ownedCosmetics, ...missing] };
            });
          }}
          onEquipSkin={(skinId) => {
            setSave((prev) => ({
              ...prev,
              equipped: { ...prev.equipped, skinId },
            }));
          }}
          onToast={showToast}
        />
      )}

      {screen === 'itachi' && (
        <ItachiCollectionScreen
          lang={save.settings.language}
          save={save}
          onBack={() => setScreen('lobby')}
          onSelectForm={(form) => {
            setSave((prev) => ({
              ...prev,
              equipped: {
                ...prev.equipped,
                custom: { ...(prev.equipped.custom ?? {}), skinStyleVariant: form },
              },
            }));
          }}
          onEquipFullSet={(form) => {
            const setIds = [
              'skin_itachi',
              'back_crow_spirit',
              'pick_totsuka_blade',
              'glider_crow_storm',
              'emote_mangekyo_awakening',
              'emote_susanoo_awakening',
              'wrap_akatsuki_flame',
            ];
            setSave((prev) => ({
              ...prev,
              ownedCosmetics: Array.from(new Set([...prev.ownedCosmetics, ...setIds])),
              equipped: {
                ...prev.equipped,
                skinId: 'skin_itachi',
                backblingId: 'back_crow_spirit',
                pickaxeId: 'pick_totsuka_blade',
                gliderId: 'glider_crow_storm',
                emoteId: 'emote_susanoo_awakening',
                wrapId: 'wrap_akatsuki_flame',
                custom: { ...(prev.equipped.custom ?? {}), skinStyleVariant: form },
              },
            }));
            setScreen('lobby');
          }}
          onToast={showToast}
        />
      )}

      {screen === 'naruto' && (
        <NarutoCollectionScreen
          lang={save.settings.language}
          save={save}
          onBack={() => setScreen('lobby')}
          onSelectForm={(form) => {
            setSave((prev) => ({
              ...prev,
              equipped: {
                ...prev.equipped,
                custom: { ...(prev.equipped.custom ?? {}), skinStyleVariant: form },
              },
            }));
          }}
          onEquipFullSet={(form) => {
            const setIds = [
              'skin_naruto',
              'back_sage_scroll',
              'pick_truth_staff',
              'glider_kurama_wings',
              'emote_sage_awakening',
              'emote_kurama_link',
              'emote_baryon_awakening',
              'wrap_kurama_flare',
            ];
            setSave((prev) => ({
              ...prev,
              ownedCosmetics: Array.from(new Set([...prev.ownedCosmetics, ...setIds])),
              equipped: {
                ...prev.equipped,
                skinId: 'skin_naruto',
                backblingId: 'back_sage_scroll',
                pickaxeId: 'pick_truth_staff',
                gliderId: 'glider_kurama_wings',
                emoteId:
                  form === 'naruto_baryon'
                    ? 'emote_baryon_awakening'
                    : form === 'naruto_sage'
                      ? 'emote_sage_awakening'
                      : 'emote_kurama_link',
                wrapId: 'wrap_kurama_flare',
                custom: { ...(prev.equipped.custom ?? {}), skinStyleVariant: form },
              },
            }));
            setScreen('lobby');
          }}
          onToast={showToast}
        />
      )}

      {screen === 'yoskiro' && (
        <ForbiddenCollectionScreen
          save={save}
          isTrialAccount={Boolean(activeAccountTier)}
          onEconomyUpdate={(snap) => handlePrimeSnapshotUpdate(snap)}
          onCosmeticsUnlocked={(ids) => {
            setSave((prev) => {
              const missing = ids.filter((id) => !prev.ownedCosmetics.includes(id));
              if (missing.length === 0) return prev;
              return { ...prev, ownedCosmetics: [...prev.ownedCosmetics, ...missing] };
            });
          }}
          onSelectStyleVariant={(styleVariant) => {
            setSave((prev) => ({
              ...prev,
              equipped: {
                ...prev.equipped,
                custom: { ...(prev.equipped.custom ?? {}), skinStyleVariant: styleVariant },
              },
            }));
          }}
          onEquipYoskiro={(styleVariant, skinId) => {
            setSave((prev) => ({
              ...prev,
              equipped: {
                ...prev.equipped,
                skinId,
                custom: { ...(prev.equipped.custom ?? {}), skinStyleVariant: styleVariant },
              },
            }));
            if (save.settings.yoskiroIntroEnabled !== false) {
              setYoskiroIntroOpen(true);
            }
          }}
          onReplayIntro={() => setYoskiroIntroOpen(true)}
          onToast={showToast}
        />
      )}

      {screen === 'hiphop' && (
        <HipHopCollectionScreen
          save={save}
          isTrialAccount={Boolean(activeAccountTier)}
          onEconomyUpdate={(snap) => handlePrimeSnapshotUpdate(snap)}
          onCosmeticsUnlocked={(ids) => {
            setSave((prev) => {
              const missing = ids.filter((id) => !prev.ownedCosmetics.includes(id));
              if (missing.length === 0) return prev;
              return { ...prev, ownedCosmetics: [...prev.ownedCosmetics, ...missing] };
            });
          }}
          onSelectStyleVariant={(styleVariant) => {
            setSave((prev) => ({
              ...prev,
              equipped: {
                ...prev.equipped,
                custom: { ...(prev.equipped.custom ?? {}), skinStyleVariant: styleVariant },
              },
            }));
          }}
          onEquipHipHop={(styleVariant, equipFullSet = true) => {
            setSave((prev) => ({
              ...prev,
              equipped: {
                ...prev.equipped,
                skinId: 'skin_hiphop_legend',
                ...(equipFullSet
                  ? {
                      backblingId: prev.ownedCosmetics.includes('back_yos_street_pack')
                        ? 'back_yos_street_pack'
                        : prev.equipped.backblingId,
                      pickaxeId: prev.ownedCosmetics.includes('pick_yos_beatshot')
                        ? 'pick_yos_beatshot'
                        : prev.equipped.pickaxeId,
                      gliderId: prev.ownedCosmetics.includes('glider_hiphop_board')
                        ? 'glider_hiphop_board'
                        : prev.equipped.gliderId,
                      emoteId: prev.ownedCosmetics.includes('emote_yos_legend_dance')
                        ? 'emote_yos_legend_dance'
                        : prev.equipped.emoteId,
                      wrapId: prev.ownedCosmetics.includes('wrap_yos_street_style')
                        ? 'wrap_yos_street_style'
                        : prev.equipped.wrapId,
                    }
                  : {}),
                custom: { ...(prev.equipped.custom ?? {}), skinStyleVariant: styleVariant },
              },
            }));
          }}
          onToast={showToast}
        />
      )}

      {screen === 'cosmic_bunny' && (
        <CosmicBunnyEventScreen
          lang={lang}
          save={save}
          cloudEmail={cloudUser?.email ?? save.cloudLinkedEmail ?? null}
          yosGems={effectivePrimeSnapshot?.wallet.balance ?? 0}
          yosGemsInfinite={Boolean(effectivePrimeSnapshot?.wallet.infinite)}
          isTrialAccount={Boolean(activeAccountTier)}
          permanentAccountEmail={activePermanentAccount?.email}
          permanentSyncToken={activePermanentAccount?.syncToken}
          onBack={() => {
            setShopPreviewSkin(null);
            setScreen('lobby');
          }}
          onEquipSkin={(skinId) => {
            setShopPreviewSkin(null);
            setSave((prev) => ({
              ...prev,
              ownedCosmetics: prev.ownedCosmetics.includes(skinId)
                ? prev.ownedCosmetics
                : [...prev.ownedCosmetics, skinId],
              equipped: { ...prev.equipped, skinId },
            }));
            yosAudio.playClick();
            showToast(
              lang === 'ar'
                ? 'تم تجهيز أرنب الكوزموس الخارق!'
                : 'Equipped Cosmic Bunny Zero!',
            );
          }}
          onPreviewInLobby={(skinId) => {
            setShopPreviewSkin(skinId);
          }}
          onEconomySnapshotUpdate={handlePrimeSnapshotUpdate}
          onTrialGemsDelta={(delta, authoritativeBalance) => {
            const next =
              typeof authoritativeBalance === 'number'
                ? Math.max(0, Math.floor(authoritativeBalance))
                : Math.max(0, trialGemsBalanceRef.current + Math.trunc(delta));
            trialGemsBalanceRef.current = next;
            setTrialGemsBalance(next);
            setActivePermanentAccount((acc) => (acc ? { ...acc, trialGems: next } : acc));
          }}
          onUnlockLocalSkin={(skinId) => {
            setSave((prev) => ({
              ...prev,
              ownedCosmetics: prev.ownedCosmetics.includes(skinId)
                ? prev.ownedCosmetics
                : [...prev.ownedCosmetics, skinId],
            }));
          }}
          onRichVipWon={(claims) => {
            const ids = new Set(claims.map((c) => c.ownerId));
            setSave((prev) => {
              const matched = prev.partyMembers.some((pm) => ids.has(pm.id));
              const newMsgs = claims.map((c) => ({
                id: `cb_vip_${Date.now()}_${c.serial}`,
                sender: c.ownerName,
                memberId: c.ownerId,
                at: new Date().toISOString(),
                text:
                  lang === 'ar'
                    ? `حرقت الحدث وحصلت على أرنب الكوزموس رقم ${c.serialFormatted}!! 🔥👑`
                    : `Burned the event and claimed Cosmic Bunny ${c.serialFormatted}!! 🔥👑`,
              }));
              return {
                ...prev,
                partyMembers: matched
                  ? prev.partyMembers.map((pm) =>
                      ids.has(pm.id) ? { ...pm, skinId: 'skin_cosmic_bunny_zero' } : pm,
                    )
                  : prev.partyMembers,
                chatMessages: [...prev.chatMessages.slice(-46), ...newMsgs],
              };
            });
          }}
          onToast={showToast}
        />
      )}

      {screen === 'crimson_eclipse' && (
        <CrimsonEclipseEventScreen
          lang={lang}
          save={save}
          cloudEmail={cloudUser?.email ?? save.cloudLinkedEmail ?? null}
          yosGems={effectivePrimeSnapshot?.wallet.balance ?? 0}
          yosGemsInfinite={Boolean(effectivePrimeSnapshot?.wallet.infinite)}
          isTrialAccount={Boolean(activeAccountTier)}
          permanentAccountEmail={activePermanentAccount?.email}
          permanentSyncToken={activePermanentAccount?.syncToken}
          onBack={() => {
            setShopPreviewSkin(null);
            setScreen('lobby');
          }}
          onEquipSkin={(skinId) => {
            setShopPreviewSkin(null);
            setSave((prev) => ({
              ...prev,
              ownedCosmetics: prev.ownedCosmetics.includes(skinId)
                ? prev.ownedCosmetics
                : [...prev.ownedCosmetics, skinId],
              equipped: { ...prev.equipped, skinId },
            }));
            yosAudio.playClick();
            showToast(
              lang === 'ar'
                ? 'تم تجهيز الكسوف القرمزي الخارق!'
                : 'Equipped Crimson Eclipse Zero!',
            );
          }}
          onPreviewInLobby={(skinId) => {
            setShopPreviewSkin(skinId);
          }}
          onEconomySnapshotUpdate={handlePrimeSnapshotUpdate}
          onTrialGemsDelta={(delta, authoritativeBalance) => {
            const next =
              typeof authoritativeBalance === 'number'
                ? Math.max(0, Math.floor(authoritativeBalance))
                : Math.max(0, trialGemsBalanceRef.current + Math.trunc(delta));
            trialGemsBalanceRef.current = next;
            setTrialGemsBalance(next);
            setActivePermanentAccount((acc) => (acc ? { ...acc, trialGems: next } : acc));
          }}
          onUnlockLocalSkin={(skinId) => {
            setSave((prev) => ({
              ...prev,
              ownedCosmetics: prev.ownedCosmetics.includes(skinId)
                ? prev.ownedCosmetics
                : [...prev.ownedCosmetics, skinId],
            }));
          }}
          onRichVipWon={(claims) => {
            const ids = new Set(claims.map((c) => c.ownerId));
            setSave((prev) => {
              const matched = prev.partyMembers.some((pm) => ids.has(pm.id));
              const newMsgs = claims.map((c) => ({
                id: `ce_vip_${Date.now()}_${c.serial}`,
                sender: c.ownerName,
                memberId: c.ownerId,
                at: new Date().toISOString(),
                text:
                  lang === 'ar'
                    ? `حرقت الحدث وحصلت على الكسوف القرمزي رقم ${c.serialFormatted}!! 🔥👑`
                    : `Burned the event and claimed Crimson Eclipse ${c.serialFormatted}!! 🔥👑`,
              }));
              return {
                ...prev,
                partyMembers: matched
                  ? prev.partyMembers.map((pm) =>
                      ids.has(pm.id) ? { ...pm, skinId: 'skin_crimson_eclipse' } : pm,
                    )
                  : prev.partyMembers,
                chatMessages: [...prev.chatMessages.slice(-46), ...newMsgs],
              };
            });
          }}
          onToast={showToast}
        />
      )}

      {screen === 'vault50' && (
        <Vault50Screen
          save={save}
          isTrialAccount={Boolean(activeAccountTier)}
          onEconomyUpdate={(snap) => handlePrimeSnapshotUpdate(snap)}
          onCosmeticsUnlocked={(ids) => {
            setSave((prev) => {
              const missing = ids.filter((id) => !prev.ownedCosmetics.includes(id));
              if (missing.length === 0) return prev;
              return { ...prev, ownedCosmetics: [...prev.ownedCosmetics, ...missing] };
            });
          }}
          onEquipSkin={(skinId) => {
            setSave((prev) => ({
              ...prev,
              equipped: { ...prev.equipped, skinId },
            }));
          }}
          onToast={showToast}
        />
      )}

      {screen === 'luck_royale' && (
        <LuckRoyaleScreen
          save={save}
          cloudEmail={cloudUser?.email ?? null}
          yosGems={effectivePrimeSnapshot?.wallet.balance ?? 0}
          yosGemsInfinite={Boolean(effectivePrimeSnapshot?.wallet.infinite)}
          onEconomyUpdate={(snap) => handlePrimeSnapshotUpdate(snap)}
          onCosmeticsUnlocked={(ids) => {
            setSave((prev) => {
              const missing = ids.filter((id) => !prev.ownedCosmetics.includes(id));
              if (missing.length === 0) return prev;
              return { ...prev, ownedCosmetics: [...prev.ownedCosmetics, ...missing] };
            });
          }}
          onEquipCosmetic={(cosmeticId, slot) => {
            setSave((prev) => {
              const nextEq = { ...prev.equipped };
              if (slot === 'skin') nextEq.skinId = cosmeticId;
              else if (slot === 'emote') nextEq.emoteId = cosmeticId;
              else if (slot === 'glider') nextEq.gliderId = cosmeticId;
              else if (slot === 'pickaxe') nextEq.pickaxeId = cosmeticId;
              else if (slot === 'backbling') nextEq.backblingId = cosmeticId;
              else if (slot === 'wrap') nextEq.wrapId = cosmeticId;
              return { ...prev, equipped: nextEq };
            });
          }}
          onOpenGemsStore={() => setScreen('prime')}
          onBack={() => setScreen('lobby')}
          onToast={showToast}
        />
      )}

      {screen === 'lab' && (
        <TestLabScreen
          save={save}
          onEquipClass={(classId) => {
            setSave((prev) => ({
              ...prev,
              equipped: { ...prev.equipped, classId },
            }));
          }}
          onEquipSkin={(skinId) => {
            setSave((prev) => ({
              ...prev,
              equipped: { ...prev.equipped, skinId },
            }));
          }}
          onLaunchLiveTraining={({ testWeaponId, classId, skinId }) => {
            setSave((prev) => ({
              ...prev,
              selectedMode: 'training',
              equipped: {
                ...prev.equipped,
                classId,
                ...(skinId ? { skinId } : {}),
              },
            }));
            handleStartMatch('training', true, { testWeaponId });
          }}
          onToast={showToast}
        />
      )}

      {screen === 'battlepass' && (
        <BattlePassScreen
          save={save}
          liveConfig={liveConfig}
          onUnlockPremium={() => {
            if (save.yosCoins < 950) {
              showToast(lang === 'ar' ? 'تحتاج 950 عملة YOS' : 'Need 950 YOS Coins');
              return;
            }
            yosAudio.playLevelUp();
            setSave((prev) => ({ ...prev, yosCoins: prev.yosCoins - 950, hasPremiumPass: true }));
            showToast(lang === 'ar' ? 'تم تفعيل المسار المميز للسيزون 2!' : 'Season 2 Premium Pass unlocked!');
          }}
          onUnlockSeason3Premium={() => {
            if (save.yosCoins < 950) {
              showToast(lang === 'ar' ? 'تحتاج 950 عملة YOS' : 'Need 950 YOS Coins');
              return;
            }
            yosAudio.playLevelUp();
            setSave((prev) => ({ ...prev, yosCoins: prev.yosCoins - 950, hasSeason3PremiumPass: true }));
            showToast(lang === 'ar' ? '⏳ تم تفعيل تذكرة الموسم 3 المميزة (Time Collapse) بنجاح!' : '⏳ Season 3 Time Collapse Premium Pass unlocked!');
          }}
          onClaimTier={handleClaimTier}
        />
      )}

      {screen === 'magic_cube' && (
        <MagicCubeMainScreen
          save={save}
          cloudEmail={cloudUser?.email ?? null}
          onEconomyUpdate={(snap, unlocked) => handlePrimeSnapshotUpdate(snap, unlocked)}
          onCosmeticsUnlocked={handleUnlockCosmeticIds}
          onEquip={handleEquip}
          onPreviewSkin={setShopPreviewSkin}
          onOpenLuckRoyale={() => handleNavigate('luck_royale')}
          onToast={showToast}
          studio={{
            lang,
            cameraFocus: studioFocus,
            lightingPreset: studioLight,
            studioAnim,
            expression: studioExpression,
            onCameraFocus: setStudioFocus,
            onLightingPreset: setStudioLight,
            onStudioAnim: setStudioAnim,
            onExpression: setStudioExpression,
            onResetView: () => lobbyCtrlRef.current?.resetView(),
            onExportGLB: () => lobbyCtrlRef.current?.exportHeroGLB(`${shopPreviewSkin ?? save.equipped.skinId}.glb`),
          }}
        />
      )}

      {screen === 'locker' && (
        <LockerScreen
          save={save}
          onEquip={handleEquip}
          onSelectClass={(cid: PlayerClassId) => setSave((prev) => setLoadoutClass(prev, cid))}
          onUpdateCustom={(patch: Partial<CharacterCustomization>, reset?: boolean) => {
            setSave((prev) => ({
              ...prev,
              equipped: {
                ...prev.equipped,
                custom: reset ? undefined : { ...(prev.equipped.custom ?? {}), ...patch },
              },
            }));
          }}
          onSavePreset={(name) => {
            setSave((prev) => ({
              ...prev,
              presets: [
                ...prev.presets.slice(-4),
                { id: `pr_${Date.now()}`, name, ...prev.equipped },
              ],
            }));
            showToast(lang === 'ar' ? 'تم حفظ التشكيلة' : 'Preset saved');
          }}
          onLoadPreset={(presetId) => {
            const p = save.presets.find((item) => item.id === presetId);
            if (!p) return;
            setSave((prev) => ({
              ...prev,
              equipped: {
                skinId: p.skinId,
                pickaxeId: p.pickaxeId,
                gliderId: p.gliderId,
                backblingId: p.backblingId,
                emoteId: p.emoteId,
                wrapId: p.wrapId,
                classId: p.classId,
                custom: p.custom,
              },
            }));
            showToast(`${p.name} ✓`);
          }}
          yosGems={effectivePrimeSnapshot?.wallet.balance ?? 0}
          yosGemsInfinite={Boolean(effectivePrimeSnapshot?.wallet.infinite)}
          onOpenHipHopCollection={() => setScreen('hiphop')}
          onClose={() => setScreen('lobby')}
          onTriggerEmote={handleTriggerLobbyEmote}
          studio={{
            lang,
            cameraFocus: studioFocus,
            lightingPreset: studioLight,
            studioAnim,
            expression: studioExpression,
            onCameraFocus: setStudioFocus,
            onLightingPreset: setStudioLight,
            onStudioAnim: setStudioAnim,
            onExpression: (e) => {
              setStudioExpression(e);
              setSave((prev) => ({
                ...prev,
                equipped: {
                  ...prev.equipped,
                  custom: { ...(prev.equipped.custom ?? {}), expression: e },
                },
              }));
            },
            onResetView: () => lobbyCtrlRef.current?.resetView(),
            onExportGLB: () => lobbyCtrlRef.current?.exportHeroGLB(`${save.equipped.skinId}.glb`),
          }}
        />
      )}

      {screen === 'quests' && <QuestsScreen save={save} onClaimQuest={handleClaimQuest} />}

      {screen === 'ranked' && (
        <RankedScreen
          save={save}
          partnerBadges={partnerBadges}
          onPlayRanked={() => handleStartMatch('ranked')}
        />
      )}

      {screen === 'tournaments' && (
        <TournamentsScreen
          save={save}
          onPlayMode={(modeId) => handleStartMatch(modeId, true, { tournament: true, spectate: false })}
          onSpectateMode={(modeId) => handleStartMatch(modeId, true, { tournament: true, spectate: true })}
        />
      )}

      {screen === 'squad' && (
        <SquadFriendsScreen
          save={save}
          maxPartySize={effectiveIsOwner ? 5 : 4}
          squadState={squadState}
          partnerBadges={partnerBadges}
          inviteUrl={squadClient.getInviteUrl()}
          onInviteFriend={(fid) => {
            const f = save.friends.find((x) => x.id === fid);
            const maxSquadSize = effectiveIsOwner ? 5 : 4;
            if (!f || save.partyMembers.length >= maxSquadSize) return;
            if (save.partyMembers.some((m) => m.name === f.name)) return;
            setSave((prev) => ({
              ...prev,
              partyMembers: [
                ...prev.partyMembers,
                { id: f.id, name: f.name, skinId: f.skinId, isLeader: false, isBot: true, ready: true },
              ],
            }));
            showToast(lang === 'ar' ? `انضم ${f.name} إلى الفريق` : `${f.name} joined squad`);
          }}
          onAcceptRequest={(fid) =>
            setSave((prev) => ({
              ...prev,
              friends: prev.friends.map((f) => (f.id === fid ? { ...f, isRequest: false } : f)),
            }))
          }
          onBlockFriend={(fid) =>
            setSave((prev) => ({
              ...prev,
              friends: prev.friends.map((f) => (f.id === fid ? { ...f, isBlocked: !f.isBlocked } : f)),
            }))
          }
          onReportPlayer={(name) => {
            setSave((prev) => addPlayerReport(prev, name, lang === 'ar' ? 'بلاغ لاعب' : 'Player report'));
            adminApi.submitPublicReport(save.displayName, name, 'Squad player report').catch(() => {});
            showToast(lang === 'ar' ? 'تم إرسال البلاغ للمراجعة' : 'Report submitted');
          }}
          onPromoteLeader={(mid) =>
            setSave((prev) => ({
              ...prev,
              partyMembers: prev.partyMembers.map((m) => ({ ...m, isLeader: m.id === mid })),
            }))
          }
          onRemoveMember={(mid) =>
            setSave((prev) => ({
              ...prev,
              ownerSquadCustomized: effectiveIsOwner ? true : prev.ownerSquadCustomized,
              partyMembers: prev.partyMembers.filter((m) => m.id !== mid),
            }))
          }
          onCreateRoom={() => {
            const roomModes = [
              'duo',
              'trio',
              'squad',
              'duel_2v2',
              'tdm',
              'box_fights',
              'zone_wars',
              'sniper_arena',
              'cyber_wars',
              'gun_game',
              'one_shot',
              'sniper_battle',
              'headshot_only',
              'blitz_royale',
              'classic',
              'zero_build',
              'ranked',
              'ltm',
            ];
            squadClient.createRoom({
              name: save.displayName,
              skinId: save.equipped.skinId,
              level: save.level,
              modeId: roomModes.includes(save.selectedMode) ? save.selectedMode : 'squad',
            });
            showToast(lang === 'ar' ? 'تم إنشاء غرفة سكواد أونلاين!' : 'Live squad room created!');
          }}
          onJoinRoom={(code) => {
            squadClient.joinRoom({
              code,
              name: save.displayName,
              skinId: save.equipped.skinId,
              level: save.level,
            });
          }}
          onLeaveRoom={() => {
            squadClient.leaveRoom();
            showToast(lang === 'ar' ? 'غادرت غرفة السكواد' : 'Left squad room');
          }}
          onToggleReady={(ready) => {
            squadClient.setReady(ready, { name: save.displayName, skinId: save.equipped.skinId });
          }}
          onStartSquadMatch={(modeId) => {
            squadClient.startMatch(modeId);
          }}
          onSendChat={(text) => {
            void handleSendSquadChat(text);
          }}
          chatSending={squadChatSending}
          chatError={squadChatError}
          onOpenOnlineRooms={() => setOnlineRoomsOpen(true)}
        />
      )}

      {(screen === 'events' || screen === 'news') && (
        <EventsNewsScreen save={save} tab={screen} onLaunchMode={(m) => handleStartMatch(m)} />
      )}

      {screen === 'guild' && (
        <GuildScreen
          save={save}
          onUpdateGuild={(nextGuild, reward) => {
            setSave((prev) => {
              let updated: PlayerSave = { ...prev, guild: nextGuild };
              if (reward) {
                updated = applyXpAndLevel(updated, reward.xp).save;
                updated = {
                  ...updated,
                  yosCoins: updated.yosCoins + reward.coins,
                  rewardLog: [
                    {
                      id: `rw_guild_${Date.now()}`,
                      text: { ar: reward.label, en: reward.label },
                      xp: reward.xp,
                      coins: reward.coins,
                      at: new Date().toISOString(),
                    },
                    ...updated.rewardLog.slice(0, 49),
                  ],
                };
              }
              return updated;
            });
          }}
          onOpenSquad={() => handleNavigate('squad')}
          onLaunchGuildWar={() => handleStartMatch('clash_squad')}
          onToast={showToast}
        />
      )}

      {screen === 'profile' && (
        <ProfileScreen
          save={save}
          cloudUserEmail={cloudUser?.email ?? null}
          cloudPhotoUrl={cloudUser?.photoURL ?? null}
          cloudStatus={cloudStatus}
          lastCloudSaveAt={lastCloudSaveAt}
          onUpdateName={(name) => {
            setSave((prev) => ({
              ...prev,
              displayName: name,
              partyMembers: prev.partyMembers.map((m) => (m.id === 'self' ? { ...m, name } : m)),
            }));
            showToast(name);
          }}
          onGoogleSignIn={handleGoogleSignIn}
          onCloudSignOut={handleCloudSignOut}
          onManualCloudSave={handleManualCloudSave}
          onLoadFromCloud={handleLoadFromCloud}
          primeSnapshot={effectivePrimeSnapshot}
          partnerBadge={activeAccountTier ? null : selfPartnerBadge}
          onOpenPrime={() => handleNavigate('prime')}
          onOpenPartners={() => handleNavigate('partners')}
          onLikeProfile={() => {
            setSave((prev) => ({
              ...prev,
              profileLikes: (prev.profileLikes ?? 3691) + 1,
            }));
          }}
          onUpdateBio={(bio) => {
            setSave((prev) => ({ ...prev, profileBio: bio }));
          }}
          onUpdateShowcaseWeapons={(ids) => {
            setSave((prev) => ({ ...prev, showcaseWeaponIds: ids }));
          }}
          onOpenGuild={() => handleNavigate('guild')}
          onToast={showToast}
        />
      )}

      {screen === 'settings' && (
        <SettingsScreen
          settings={save.settings}
          onChange={handleUpdateSettings}
          onResetSave={() => {
            const fresh = createInitialSave();
            setSave(fresh);
            showToast(lang === 'ar' ? 'تمت إعادة الضبط' : 'Save reset');
          }}
          cloudUserEmail={cloudUser?.email}
          onGoogleSignIn={handleGoogleSignIn}
          onCloudSignOut={handleCloudSignOut}
          isLocalTestEnv={Boolean(banStatus?.isLocalTestEnv)}
          onTriggerLocalTestBan={async (banType) => {
            try {
              await antiCheatApi.triggerLocalTestBan(save.id, save.displayName, banType);
              await refreshBanStatus();
            } catch {
              showToast(lang === 'ar' ? 'متاح في بيئة الاختبار المحلية فقط' : 'Local test environment only');
            }
          }}
          save={save}
          onImportSave={(imported) => {
            setSave(imported);
            persistSave(imported);
            showToast(lang === 'ar' ? 'تم استيراد الحساب والبيانات بنجاح!' : 'Account imported successfully!');
          }}
          onToast={showToast}
        />
      )}

      {screen === 'admin' && (
        <AdminPanelScreen
          save={save}
          onMutateSelf={handleAdminMutateSelf}
          onExitToLobby={() => {
            void refreshBanStatus();
            handleNavigate('lobby');
          }}
          onLiveConfigMutated={() => {
            syncLiveServerConfig();
            void refreshBanStatus();
          }}
        />
      )}

      {yoskiroIntroOpen && (
        <YoskiroLobbyIntro
          lang={lang}
          isQueen={save.equipped.skinId === 'skin_yoskiro_queen'}
          onComplete={() => setYoskiroIntroOpen(false)}
        />
      )}

      {!isPlaying && liveConfig?.maintenanceMode && (
        <div className="fixed bottom-4 start-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl bg-rose-600/95 border border-rose-300/40 text-white text-xs font-black shadow-2xl">
          {liveConfig.maintenanceMessage[lang]}
        </div>
      )}

      {/* Mode Picker Modal */}
      {modePickerOpen && (
        <ModePickerModal
          save={save}
          disabledModeIds={disabledModeIds}
          onSelectMode={(m: GameModeId) => setSave((prev) => ({ ...prev, selectedMode: m }))}
          onSelectClass={(c: PlayerClassId) => setSave((prev) => setLoadoutClass(prev, c))}
          onSelectTrainingSub={(sub: TrainingSubMode) => setSave((prev) => ({ ...prev, trainingSubMode: sub }))}
          onImportCreative={(structures) => setSave((prev) => ({ ...prev, creativeStructures: structures }))}
          onClearCreative={() => setSave((prev) => ({ ...prev, creativeStructures: [] }))}
          onClose={() => setModePickerOpen(false)}
          onPlayNow={() => handleStartMatch()}
        />
      )}

      {/* Online Custom Rooms Browser & Waiting Room Modal */}
      {onlineRoomsOpen && (
        <OnlineRoomsModal
          save={save}
          squadState={squadState}
          onClose={() => setOnlineRoomsOpen(false)}
          onNotify={(msg) => showToast(msg)}
        />
      )}

      {/* Live Match HUD */}
      {isPlaying && hud && (
        <MatchHud
          hud={hud}
          lang={lang}
          playerName={save.displayName}
          leftHanded={save.settings.leftHandedHud}
          showHint={save.settings.showControlsHint}
          summary={matchSummary}
          muted={save.settings.muted}
          onToggleMute={() =>
            handleUpdateSettings({
              ...save.settings,
              muted: !save.settings.muted,
            })
          }
          onDrop={() => battleEngineRef.current?.dropFromBus()}
          onSkipWaiting={() => battleEngineRef.current?.skipWaitingYard()}
          onPause={() => battleEngineRef.current?.togglePause()}
          onResume={() => battleEngineRef.current?.togglePause()}
          onLeave={() => {
            setMatchLaunchOpts({ tournament: false, spectate: false });
            setScreen('lobby');
            setHud(null);
            setMatchSummary(null);
            yosAudio.startMusic('lobby');
          }}
          onPlayAgain={() => handleStartMatch(undefined, matchLaunchOpts.spectate, matchLaunchOpts)}
          onSpectate={() => battleEngineRef.current?.startSpectating()}
          onCycleSpectate={(dir) => battleEngineRef.current?.cycleSpectate(dir)}
          onSelectSlot={(s) => battleEngineRef.current?.selectSlot(s)}
          onSelectBuildPiece={(p) => battleEngineRef.current?.setBuildPiece(p)}
          onSelectBuildMat={(m) => battleEngineRef.current?.setBuildMaterial(m)}
          onToggleBuild={() => battleEngineRef.current?.setBuildMode(!hud.buildMode)}
          onToggleEdit={() => battleEngineRef.current?.toggleEditMode()}
          onRepairBuild={() => battleEngineRef.current?.repairNearestBuild()}
          onResetEdit={() => battleEngineRef.current?.resetNearestEdit()}
          onDeployGlooWall={() => battleEngineRef.current?.deployGlooWall()}
          onFinishTraining={() => battleEngineRef.current?.finishTrainingSession()}
          onMobileMove={(mx, my) => battleEngineRef.current?.setVirtualMove(mx, my)}
          onMobileRotateCamera={(dx, dy) => battleEngineRef.current?.rotateCameraDelta(dx, dy)}
          onMobileFreeLookDelta={(dx, dy) => battleEngineRef.current?.rotateFreeLookDelta(dx, dy)}
          onMobileFreeLookEnd={() => battleEngineRef.current?.setFreeLookActive(false)}
          onMobileFireHeld={(held) => battleEngineRef.current?.setMobileFireHeld(held)}
          onMobileFire={() => battleEngineRef.current?.mobileFire()}
          onMobileJump={() => battleEngineRef.current?.mobileJump()}
          onMobileInteract={() => battleEngineRef.current?.mobileInteract()}
          onMobileSprint={(active) => battleEngineRef.current?.setMobileSprint(active)}
          onMobileCrouch={() => battleEngineRef.current?.toggleMobileCrouch()}
          onMobileProne={() => battleEngineRef.current?.toggleMobileProne()}
          onMobileReload={() => battleEngineRef.current?.mobileReload()}
          onMobileAdsToggle={() => battleEngineRef.current?.toggleAimDownSights()}
          onMobilePing={() => battleEngineRef.current?.mobilePing()}
          onMobileEmote={() => battleEngineRef.current?.mobileEmote()}
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          onSubmitTrainingCode={(code) => battleEngineRef.current?.submitTrainingCode(code)}
          onCloseTrainingTerminal={() => battleEngineRef.current?.closeCodeTerminal()}
          devConfig={devAuthed ? devConfig : undefined}
        />
      )}

      {isPlaying && hud && (
        <SquadChatPanel
          variant="match"
          open={matchChatOpen}
          onToggleOpen={() => setMatchChatOpen((v) => !v)}
          lang={lang}
          playerName={save.displayName}
          partyMembers={save.partyMembers}
          messages={squadState.room ? squadState.room.chat : save.chatMessages}
          sending={squadChatSending}
          error={squadChatError}
          onSend={handleSendSquadChat}
          onClear={squadState.room ? undefined : handleClearSquadChat}
        />
      )}

      {/* Notifications Drawer */}
      {notifOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 flex justify-end p-4">
          <div className="w-full max-w-sm rounded-2xl yos-panel-strong flex flex-col overflow-hidden animate-pop-in">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-400/20">
              <div className="flex items-center gap-2 font-extrabold text-sm text-white">
                <Bell className="w-4 h-4 text-amber-400" />
                <span>{lang === 'ar' ? 'الإشعارات والمكافآت' : 'Notifications'}</span>
              </div>
              <button onClick={() => setNotifOpen(false)} className="p-1 text-white hover:bg-white/10 rounded">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto yos-scroll p-4 space-y-2.5">
              {save.notifications.map((n) => (
                <div key={n.id} className="p-3 rounded-xl bg-white/6 text-xs text-slate-200 leading-relaxed">
                  {n.text[lang]}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Unified Single Red Floating Button Hub (Pro Builder + Auto Push + Combos + Secret Dev Panel) */}
      <ProBuilderPanel
        lang={lang}
        isPlaying={isPlaying}
        currentModeId={save.selectedMode}
        buildAllowed={Boolean(GAME_MODES.find((m) => m.id === save.selectedMode)?.buildEnabled ?? true)}
        config={proBuilderConfig}
        policy={proBuilderPolicy}
        stats={proBuilderStats}
        onConfigChange={handleProBuilderConfigChange}
        onExecuteMove={(moveId) => {
          const ok = battleEngineRef.current?.executeProMove(moveId);
          if (!ok) {
            showToast(lang === 'ar' ? 'ادخل طوراً يدعم البناء أولاً' : 'Enter a build-enabled match first');
          }
        }}
        onExecuteCombo={(comboId) => {
          const ok = battleEngineRef.current?.executeProCombo(comboId);
          if (!ok) {
            showToast(
              lang === 'ar'
                ? 'ابدأ المباراة أولاً لتشغيل الكومبو'
                : 'Enter an active match first to run combos',
            );
          }
        }}
        onEditShape={(shape) => {
          const ok = battleEngineRef.current?.editNearestWithShape(shape);
          if (!ok) {
            showToast(lang === 'ar' ? 'اقترب من قطعة بناء لتعديلها' : 'Stand closer to a build piece');
          }
        }}
        onSmartDefense={() => {
          battleEngineRef.current?.triggerSmartDefenseNow();
        }}
        onPieceControl={() => {
          battleEngineRef.current?.triggerPieceControlNow();
        }}
        onRepairNearest={() => {
          battleEngineRef.current?.repairNearestBuild();
        }}
        onResetNearest={() => {
          battleEngineRef.current?.resetNearestEdit();
        }}
        autoPushTelemetry={autoPushTelemetry}
        onToggleAutoPush={handleToggleAutoPush}
        onEmergencyCancelPush={handleEmergencyCancelPush}
        showSecretTab={devEligible}
        secretDevNode={
          <SecretRedPanel
            embedded
            lang={lang}
            eligible={devEligible}
            isPlaying={isPlaying}
            currentModeId={save.selectedMode}
            devAllowedInCurrentMode={Boolean(hud?.devAllowedInCurrentMode ?? devAuthed)}
            cloudEmail={cloudUser?.email ?? null}
            authenticated={devAuthed}
            devConfig={devConfig}
            onAuthChange={setDevAuthed}
            onConfigChange={handleDevConfigChange}
            onSpawnTestBots={() => battleEngineRef.current?.spawnTestBots(3)}
            actions={{
              onFullHeal: () => {
                if (battleEngineRef.current?.devFullHeal()) {
                  showToast(lang === 'ar' ? 'تم شحن الدم والدرع بالكامل!' : 'Full HP & Shield restored!');
                }
              },
              onMaxMaterials: () => {
                if (battleEngineRef.current?.devMaxMaterials()) {
                  showToast(lang === 'ar' ? 'تمت تعبئة جميع الموارد (999)!' : 'Max materials granted (999)!');
                }
              },
              onGiveMythicLoadout: () => {
                if (battleEngineRef.current?.devGiveMythicLoadout()) {
                  showToast(lang === 'ar' ? 'تم تجهيز ترسانة الميثيك الكاملة!' : 'Full Mythic Arsenal equipped!');
                }
              },
              onGiveMythicWeapon: (weaponId) => {
                if (battleEngineRef.current?.devGiveMythicWeapon(weaponId)) {
                  const wName = weaponId.replace(/_mythic$/, '').replace(/_/g, ' ');
                  showToast(lang === 'ar' ? `تم استلام سلاح الميثيك!` : `Equipped mythic: ${wName}!`);
                }
              },
              onTeleportForward: () => {
                battleEngineRef.current?.devTeleportForward(25);
              },
              onTeleportToZone: () => {
                if (battleEngineRef.current?.devTeleportToZone()) {
                  showToast(lang === 'ar' ? 'تم الانتقال لقلب المنطقة الآمنة!' : 'Teleported to safe zone center!');
                }
              },
              onSpawnBots: (count) => {
                battleEngineRef.current?.spawnTestBots(count);
                showToast(lang === 'ar' ? `تم استدعاء ${count} بوتات!` : `Spawned ${count} test bots!`);
              },
              onClearTestBots: () => {
                const n = battleEngineRef.current?.devClearTestBots() ?? 0;
                showToast(lang === 'ar' ? `تم حذف ${n} بوت اختبار` : `Cleared ${n} test bots`);
              },
              onEliminateNearest: () => {
                const n = battleEngineRef.current?.devEliminateEnemies(false) ?? 0;
                if (n > 0) showToast(lang === 'ar' ? 'تم إقصاء أقرب عدو!' : 'Nearest enemy eliminated!');
              },
              onEliminateVisible: () => {
                const n = battleEngineRef.current?.devEliminateEnemies(true) ?? 0;
                if (n > 0) showToast(lang === 'ar' ? `تم تصفية ${n} أعداء!` : `Eliminated ${n} enemies!`);
              },
              onSetWeather: (preset) => {
                battleEngineRef.current?.devSetWeather(preset);
                showToast(lang === 'ar' ? `تم تغيير الطقس: ${preset}` : `Weather set: ${preset}`);
              },
            }}
          />
        }
      />

      {/* Fullscreen Black & Red Ban Screen Enforcement */}
      {banStatus?.banned && !isProtectedOwner && screen !== 'admin' && (
        <BanScreen
          status={banStatus}
          lang={lang}
          onToggleLang={() =>
            handleUpdateSettings({
              ...save.settings,
              language: lang === 'ar' ? 'en' : 'ar',
            })
          }
          onRefreshStatus={refreshBanStatus}
          onOpenAdminPortal={() => handleNavigate('admin')}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[60] px-5 py-2 rounded-xl bg-amber-400 text-[#0b0e14] font-black text-sm shadow-2xl animate-pop-in">
          {toast}
        </div>
      )}
      {/* Real Bottom-Right FPS Counter */}
      <FpsCounter />
    </div>
  );
}
