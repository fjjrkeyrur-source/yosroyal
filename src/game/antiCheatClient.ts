import type { BanRecord, CheatViolationType } from '../../server/adminTypes';
import { antiCheatApi } from '../admin/adminApi';
import type { PlayerSave } from './types';

export interface ClientCheatSignal {
  violationType: CheatViolationType;
  confidence: number;
  confirmed: boolean;
  summary: string;
  metrics?: Record<string, string | number | boolean>;
  source: 'telemetry_engine' | 'integrity_guard';
}

export interface MatchTelemetrySample {
  modeId: string;
  isTraining: boolean;
  inBusOrGliding: boolean;
  inVehicle: boolean;
  speed: number;
  maxAllowedSpeed: number;
  stepJumpDist: number;
  altitudeAboveGround: number;
  firedIntervalMs: number | null;
  minAllowedFireIntervalMs: number;
  lastDamage: number;
  maxAllowedDamage: number;
  buildsLastSec: number;
  ammoUsedWithoutReserve: boolean;
  aimSnapRad: number;
  activeCheatAimbot: boolean;
  activeCheatEsp: boolean;
  activeCheatFly: boolean;
  activeCheatSpeedMult: number;
  activeCheatInfiniteAmmo: boolean;
  activeCheatSss: boolean;
  activeCheatGodMode: boolean;
}

const SAVE_STORAGE_KEY = 'yos_royale_save_v1';

const FORBIDDEN_GLOBALS = [
  '__YOS_AIMBOT__',
  '__YOS_WALLHACK__',
  '__YOS_SPEEDHACK__',
  '__YOS_CHEAT__',
  '__YOS_ESP__',
  '__YOS_FLY__',
  '__YOS_TELEPORT__',
  '__YOS_DAMAGE__',
  '__YOS_GODMODE__',
  '__YOS_AUTOBUILD__',
  '__CHEAT_ENGINE__',
  '__GAME_HACK__',
  '__EXTERNAL_HACK__',
  '__INJECTOR__',
  'CheatEngine',
  'cheatEngine',
  'Frida',
  'Interceptor',
  'NativePointer',
  'GM_info',
  'GM_xmlhttpRequest',
  'GM_setValue',
  'unsafeWindow',
];

const CHEAT_SRC_PATTERNS = [
  'chrome-extension://',
  'moz-extension://',
  'safari-extension://',
  'tampermonkey',
  'violentmonkey',
  'greasyfork',
  'cheat',
  'hack',
  'inject',
  'aimbot',
  'wallhack',
  'speedhack',
  'trainer',
  'triggerbot',
];

const CHEAT_INLINE_PATTERN =
  /\b(__YOS_AIMBOT__|__YOS_WALLHACK__|__YOS_SPEEDHACK__|__CHEAT_ENGINE__|aimbotEnabled|wallhack|speedMult|godMode|sssMode|triggerbot|cheatEngine)\b/i;

const CHEAT_OVERLAY_PATTERN =
  /\b(aimbot|wallhack|esp box|speed hack|fly hack|cheat menu|god mode|no recoil|triggerbot|hack injector|external cheat)\b/i;

export class ClientAntiCheatMonitor {
  private lastExpectedSaveFingerprint: string | null = null;
  private lastWallMs = Date.now();
  private lastPerfMs = performance.now();
  private consecutiveClockAnomalies = 0;
  private pendingSignals: ClientCheatSignal[] = [];
  private lastDispatchAt = 0;
  private inFlight = false;
  private flaggedSessionEvents = new Set<string>();
  private watchersStarted = false;
  private mutationObserver: MutationObserver | null = null;
  private syntheticInputTimestamps: number[] = [];
  private watcherCleanup: (() => void) | null = null;
  private protectedOwnerBypass = false;

  public setProtectedOwnerBypass(enabled: boolean): void {
    this.protectedOwnerBypass = enabled;
    if (enabled) {
      this.pendingSignals = [];
      this.flaggedSessionEvents.clear();
      this.consecutiveClockAnomalies = 0;
      this.syntheticInputTimestamps = [];
    }
  }

  private computeFingerprint(save: PlayerSave): string {
    return [
      save.id,
      save.level,
      save.xp,
      save.totalXp,
      save.yosCoins,
      save.rankPoints,
      save.ownedCosmetics.length,
      save.hasPremiumPass ? 1 : 0,
      save.hasSeason3PremiumPass ? 1 : 0,
    ].join('|');
  }

  public recordAuthorizedSave(save: PlayerSave): void {
    this.lastExpectedSaveFingerprint = this.computeFingerprint(save);
  }

  public resetSessionFlags(): void {
    this.flaggedSessionEvents.clear();
    this.consecutiveClockAnomalies = 0;
    this.syntheticInputTimestamps = [];
  }

  public startExternalHackWatchers(
    getSave: () => PlayerSave,
    onBanDetected?: (ban: BanRecord & { durationLabel: string }) => void,
  ): () => void {
    if (this.watchersStarted && this.watcherCleanup) {
      return this.watcherCleanup;
    }
    this.watchersStarted = true;

    const triggerCheck = () => {
      if (this.protectedOwnerBypass) return;
      this.checkStorageAndEnvironmentIntegrity(getSave(), onBanDetected);
    };

    // 1. Real-time DOM MutationObserver for injected external scripts & cheat overlays
    if (typeof MutationObserver !== 'undefined' && document.documentElement) {
      this.mutationObserver = new MutationObserver((mutations) => {
        if (this.protectedOwnerBypass) return;
        let detected = false;
        for (const m of mutations) {
          for (const node of Array.from(m.addedNodes)) {
            if (!(node instanceof HTMLElement)) continue;
            if (node.tagName === 'SCRIPT') {
              const scriptEl = node as HTMLScriptElement;
              const src = (scriptEl.src || '').toLowerCase();
              const isForeign =
                src.length > 0 &&
                !src.startsWith(window.location.origin.toLowerCase()) &&
                !src.startsWith('/');
              if (isForeign && CHEAT_SRC_PATTERNS.some((p) => src.includes(p))) {
                this.enqueueUnique(`dom_script_${src}`, {
                  violationType: 'unauthorized_scripts',
                  confidence: 97,
                  confirmed: true,
                  summary: 'External cheat script dynamically injected into DOM',
                  metrics: { src: src.slice(0, 140) },
                  source: 'integrity_guard',
                });
                detected = true;
              } else if (!src && scriptEl.textContent && CHEAT_INLINE_PATTERN.test(scriptEl.textContent)) {
                this.enqueueUnique('dom_inline_cheat_script', {
                  violationType: 'unauthorized_scripts',
                  confidence: 96,
                  confirmed: true,
                  summary: 'Unauthorized inline cheat injection script detected',
                  source: 'integrity_guard',
                });
                detected = true;
              }
            } else if (!node.closest('#root')) {
              const txt = (node.textContent || '').slice(0, 400);
              const styleZ = Number(window.getComputedStyle(node).zIndex || 0);
              if ((styleZ >= 999 || node.tagName === 'IFRAME') && CHEAT_OVERLAY_PATTERN.test(txt)) {
                this.enqueueUnique('dom_cheat_overlay', {
                  violationType: 'unauthorized_scripts',
                  confidence: 95,
                  confirmed: true,
                  summary: 'External cheat menu overlay injected outside game root',
                  metrics: { tag: node.tagName, zIndex: styleZ },
                  source: 'integrity_guard',
                });
                detected = true;
              }
            }
          }
        }
        if (detected) {
          void this.flush(getSave(), onBanDetected);
        }
      });
      this.mutationObserver.observe(document.documentElement, { childList: true, subtree: true });
    }

    // 2. Capture synthetic untrusted inputs (external autoclickers, extension bots, macro injectors)
    const onInputEvent = (ev: Event) => {
      if (this.protectedOwnerBypass) return;
      if (ev.isTrusted) return;
      const now = Date.now();
      this.syntheticInputTimestamps.push(now);
      const cutoff = now - 2500;
      while (this.syntheticInputTimestamps.length > 0 && this.syntheticInputTimestamps[0] < cutoff) {
        this.syntheticInputTimestamps.shift();
      }
      if (this.syntheticInputTimestamps.length >= 10) {
        this.enqueueUnique('synthetic_external_macro', {
          violationType: 'unauthorized_scripts',
          confidence: 95,
          confirmed: true,
          summary: `External automation script dispatching synthetic inputs (${this.syntheticInputTimestamps.length}/2.5s)`,
          metrics: { syntheticBurst: this.syntheticInputTimestamps.length },
          source: 'integrity_guard',
        });
        void this.flush(getSave(), onBanDetected);
      }
    };

    const onStorageEvent = (ev: StorageEvent) => {
      if (ev.key === SAVE_STORAGE_KEY) {
        triggerCheck();
      }
    };

    window.addEventListener('mousedown', onInputEvent, true);
    window.addEventListener('pointerdown', onInputEvent, true);
    window.addEventListener('keydown', onInputEvent, true);
    window.addEventListener('storage', onStorageEvent);

    const cleanup = () => {
      this.watchersStarted = false;
      this.mutationObserver?.disconnect();
      this.mutationObserver = null;
      window.removeEventListener('mousedown', onInputEvent, true);
      window.removeEventListener('pointerdown', onInputEvent, true);
      window.removeEventListener('keydown', onInputEvent, true);
      window.removeEventListener('storage', onStorageEvent);
      this.watcherCleanup = null;
    };
    this.watcherCleanup = cleanup;
    return cleanup;
  }

  private checkNativeApiIntegrity(): void {
    const nativeTargets: Array<{ name: string; fn: unknown }> = [
      { name: 'Date.now', fn: Date.now },
      { name: 'performance.now', fn: performance.now },
      { name: 'Math.random', fn: Math.random },
      { name: 'requestAnimationFrame', fn: window.requestAnimationFrame },
    ];
    for (const target of nativeTargets) {
      if (typeof target.fn !== 'function') continue;
      try {
        const serialized = Function.prototype.toString.call(target.fn);
        if (!serialized.includes('[native code]')) {
          this.enqueueUnique(`native_hook_${target.name}`, {
            violationType: 'memory_modification',
            confidence: 96,
            confirmed: true,
            summary: `External hook detected on native runtime API: ${target.name}`,
            metrics: { hookedApi: target.name },
            source: 'integrity_guard',
          });
        }
      } catch {
        this.enqueueUnique(`native_tamper_${target.name}`, {
          violationType: 'memory_modification',
          confidence: 92,
          confirmed: true,
          summary: `Native API prototype tamper detected: ${target.name}`,
          metrics: { hookedApi: target.name },
          source: 'integrity_guard',
        });
      }
    }
  }

  public checkStorageAndEnvironmentIntegrity(
    currentSave: PlayerSave,
    onBanDetected?: (ban: BanRecord & { durationLabel: string }) => void,
  ): void {
    if (this.protectedOwnerBypass) return;
    // 1. Check external localStorage tampering (XP / Currency / Level / Rank / Cosmetics / Pass)
    try {
      const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
      if (raw && this.lastExpectedSaveFingerprint) {
        const parsed = JSON.parse(raw) as Partial<PlayerSave>;
        const parts = this.lastExpectedSaveFingerprint.split('|');
        const expectedLevel = Number(parts[1]);
        const expectedTotalXp = Number(parts[3]);
        const expectedCoins = Number(parts[4]);
        const expectedRank = Number(parts[5]);
        const expectedCosmeticsLen = Number(parts[6]);
        const expectedPrem = Number(parts[7]);
        const expectedS3Prem = Number(parts[8]);

        const actualLevel = Number(parsed.level ?? expectedLevel);
        const actualTotalXp = Number(parsed.totalXp ?? expectedTotalXp);
        const actualCoins = Number(parsed.yosCoins ?? expectedCoins);
        const actualRank = Number(parsed.rankPoints ?? expectedRank);
        const actualCosmeticsLen = Array.isArray(parsed.ownedCosmetics)
          ? parsed.ownedCosmetics.length
          : expectedCosmeticsLen;
        const actualPrem = parsed.hasPremiumPass ? 1 : 0;
        const actualS3Prem = parsed.hasSeason3PremiumPass ? 1 : 0;

        if (Number.isFinite(actualTotalXp) && actualTotalXp - expectedTotalXp > 600) {
          this.enqueueUnique('xp_exploit', {
            violationType: 'xp_exploit',
            confidence: 95,
            confirmed: true,
            summary: `Unauthorized external storage XP jump detected (+${actualTotalXp - expectedTotalXp} XP)`,
            metrics: { expectedTotalXp, actualTotalXp },
            source: 'integrity_guard',
          });
        }

        if (Number.isFinite(actualCoins) && actualCoins - expectedCoins > 250) {
          this.enqueueUnique('currency_exploit', {
            violationType: 'currency_exploit',
            confidence: 95,
            confirmed: true,
            summary: `Unauthorized external storage currency injection (+${actualCoins - expectedCoins} YOS)`,
            metrics: { expectedCoins, actualCoins },
            source: 'integrity_guard',
          });
        }

        if (
          (Number.isFinite(actualLevel) && actualLevel - expectedLevel > 5) ||
          (Number.isFinite(actualRank) && actualRank - expectedRank > 450) ||
          actualCosmeticsLen - expectedCosmeticsLen > 3 ||
          (actualPrem > expectedPrem) ||
          (actualS3Prem > expectedS3Prem)
        ) {
          this.enqueueUnique('external_save_memory_tamper', {
            violationType: 'memory_modification',
            confidence: 96,
            confirmed: true,
            summary: 'Unauthorized external save/cosmetic/rank state tampering detected',
            metrics: {
              levelJump: actualLevel - expectedLevel,
              rankJump: actualRank - expectedRank,
              cosmeticJump: actualCosmeticsLen - expectedCosmeticsLen,
            },
            source: 'integrity_guard',
          });
        }
      }
    } catch {
      this.enqueueUnique('modified_game_files_storage', {
        violationType: 'modified_game_files',
        confidence: 94,
        confirmed: true,
        summary: 'Corrupted or externally tampered save JSON payload detected',
        source: 'integrity_guard',
      });
    }

    // 2. Check clock drift (Cheat Engine Speedhack time-dilation check)
    const nowWall = Date.now();
    const nowPerf = performance.now();
    const wallDelta = nowWall - this.lastWallMs;
    const perfDelta = nowPerf - this.lastPerfMs;
    this.lastWallMs = nowWall;
    this.lastPerfMs = nowPerf;
    if (wallDelta > 1500 && perfDelta > 1500) {
      const ratio = perfDelta / wallDelta;
      if (ratio > 2.4 || ratio < 0.35) {
        this.consecutiveClockAnomalies += 1;
        const extreme = ratio > 3.8 || ratio < 0.2 || this.consecutiveClockAnomalies >= 2;
        this.enqueueUnique(extreme ? 'speed_hack_clock_confirmed' : 'speed_hack_clock', {
          violationType: 'speed_hack',
          confidence: extreme ? 95 : 80,
          confirmed: extreme,
          summary: `External speedhack / clock dilation detected (ratio=${ratio.toFixed(2)}x, streak=${this.consecutiveClockAnomalies})`,
          metrics: { wallDelta, perfDelta, ratio: Number(ratio.toFixed(2)), streak: this.consecutiveClockAnomalies },
          source: 'integrity_guard',
        });
      } else {
        this.consecutiveClockAnomalies = 0;
      }
    }

    // 3. Check native runtime API hooks (Date.now, performance.now, Math.random, RAF)
    this.checkNativeApiIntegrity();

    // 4. Check injected external scripts, userscript extensions & memory cheat globals
    try {
      const scripts = Array.from(document.querySelectorAll('script[src]'));
      for (const s of scripts) {
        const src = (s as HTMLScriptElement).src || '';
        if (!src) continue;
        const lower = src.toLowerCase();
        const foreignOrExt =
          lower.startsWith('chrome-extension://') ||
          lower.startsWith('moz-extension://') ||
          lower.startsWith('safari-extension://') ||
          (src.startsWith('http') && !src.startsWith(window.location.origin));
        if (foreignOrExt && CHEAT_SRC_PATTERNS.some((p) => lower.includes(p))) {
          this.enqueueUnique(`script_${src}`, {
            violationType: 'unauthorized_scripts',
            confidence: 97,
            confirmed: true,
            summary: 'Unauthorized third-party cheat or userscript injected into DOM',
            metrics: { src: src.slice(0, 140) },
            source: 'integrity_guard',
          });
        }
      }

      const win = window as unknown as Record<string, unknown>;
      for (const key of FORBIDDEN_GLOBALS) {
        if (win[key] !== undefined) {
          this.enqueueUnique(`mem_${key}`, {
            violationType: 'memory_modification',
            confidence: 97,
            confirmed: true,
            summary: `External memory/cheat hook global detected: ${key}`,
            metrics: { globalKey: key },
            source: 'integrity_guard',
          });
        }
      }
    } catch {
      // Ignore DOM scan errors
    }

    void this.flush(currentSave, onBanDetected);
  }

  public evaluateMatchSample(
    save: PlayerSave,
    sample: MatchTelemetrySample,
    onBanDetected?: (ban: BanRecord & { durationLabel: string }) => void,
  ): void {
    if (this.protectedOwnerBypass) return;
    // Inspect all active hack toggles and physical/combat anomalies
    if (sample.activeCheatAimbot) {
      this.enqueueUnique('match_aimbot_active', {
        violationType: 'aimbot',
        confidence: 96,
        confirmed: true,
        summary: `Active Aimbot lock module detected in match (${sample.modeId})`,
        metrics: { modeId: sample.modeId },
        source: 'telemetry_engine',
      });
    }

    if (sample.activeCheatEsp) {
      this.enqueueUnique('match_esp_active', {
        violationType: 'player_esp',
        confidence: 95,
        confirmed: true,
        summary: `Active Player ESP overlay detected in match (${sample.modeId})`,
        metrics: { modeId: sample.modeId },
        source: 'telemetry_engine',
      });
      this.enqueueUnique('match_wallhack_active', {
        violationType: 'wallhack',
        confidence: 92,
        confirmed: true,
        summary: `Wallhack bounding-box visibility active through geometry (${sample.modeId})`,
        metrics: { modeId: sample.modeId },
        source: 'telemetry_engine',
      });
    }

    if (sample.activeCheatFly) {
      this.enqueueUnique('match_fly_active', {
        violationType: 'fly_hack',
        confidence: 95,
        confirmed: true,
        summary: `Unauthorized Fly Hack module activated (${sample.modeId})`,
        metrics: { modeId: sample.modeId, altitude: Number(sample.altitudeAboveGround.toFixed(1)) },
        source: 'telemetry_engine',
      });
    }

    if (sample.activeCheatSpeedMult > 1.05) {
      this.enqueueUnique('match_speed_mult_active', {
        violationType: 'speed_hack',
        confidence: 94,
        confirmed: true,
        summary: `Movement speed multiplier override (${sample.activeCheatSpeedMult.toFixed(2)}x) detected`,
        metrics: { mult: Number(sample.activeCheatSpeedMult.toFixed(2)), modeId: sample.modeId },
        source: 'telemetry_engine',
      });
    }

    if (sample.activeCheatInfiniteAmmo) {
      this.enqueueUnique('match_inf_ammo_active', {
        violationType: 'infinite_ammo',
        confidence: 94,
        confirmed: true,
        summary: `Infinite Ammo bypass active in match (${sample.modeId})`,
        metrics: { modeId: sample.modeId },
        source: 'telemetry_engine',
      });
    }

    if (sample.activeCheatSss || sample.activeCheatGodMode) {
      this.enqueueUnique('match_sss_god_active', {
        violationType: 'damage_hack',
        confidence: 96,
        confirmed: true,
        summary: `Illegal combat override (${sample.activeCheatSss ? 'Instant Headshot' : 'God Mode'}) detected in ${sample.modeId}`,
        metrics: { sss: sample.activeCheatSss, godMode: sample.activeCheatGodMode },
        source: 'telemetry_engine',
      });
    }

    // Physical Speed Hack Check (independent of cheat flags)
    if (!sample.inVehicle && !sample.inBusOrGliding && sample.speed > sample.maxAllowedSpeed * 1.42 + 3.5) {
      this.enqueueSignal({
        violationType: 'speed_hack',
        confidence: 90,
        confirmed: sample.speed > sample.maxAllowedSpeed * 1.7,
        summary: `Abnormal movement speed (${sample.speed.toFixed(1)} vs cap ${sample.maxAllowedSpeed.toFixed(1)})`,
        metrics: { speed: Number(sample.speed.toFixed(2)), cap: Number(sample.maxAllowedSpeed.toFixed(2)) },
        source: 'telemetry_engine',
      });
    }

    // Teleport Hack
    if (!sample.inBusOrGliding && sample.stepJumpDist > 26) {
      this.enqueueSignal({
        violationType: 'teleport_hack',
        confidence: 92,
        confirmed: sample.stepJumpDist > 38,
        summary: `Sudden non-shuttle spatial jump (${sample.stepJumpDist.toFixed(1)}m in one frame)`,
        metrics: { jumpMeters: Number(sample.stepJumpDist.toFixed(2)) },
        source: 'telemetry_engine',
      });
    }

    // Physical Fly Hack & No Clip
    if (!sample.inBusOrGliding && sample.altitudeAboveGround > 19) {
      this.enqueueSignal({
        violationType: 'fly_hack',
        confidence: 88,
        confirmed: sample.altitudeAboveGround > 26,
        summary: `Sustained unsupported airborne altitude (+${sample.altitudeAboveGround.toFixed(1)}m)`,
        metrics: { altitude: Number(sample.altitudeAboveGround.toFixed(1)) },
        source: 'telemetry_engine',
      });
    }
    if (!sample.inBusOrGliding && sample.altitudeAboveGround < -4.2) {
      this.enqueueSignal({
        violationType: 'no_clip',
        confidence: 88,
        confirmed: sample.altitudeAboveGround < -6.5,
        summary: `Terrain/geometry clipping below floor (${sample.altitudeAboveGround.toFixed(1)}m)`,
        metrics: { depth: Number(sample.altitudeAboveGround.toFixed(2)) },
        source: 'telemetry_engine',
      });
    }

    // Rapid Fire & Infinite Ammo & Damage Hack
    if (
      sample.firedIntervalMs !== null &&
      sample.minAllowedFireIntervalMs > 30 &&
      sample.firedIntervalMs < sample.minAllowedFireIntervalMs * 0.42
    ) {
      this.enqueueSignal({
        violationType: 'rapid_fire',
        confidence: 90,
        confirmed: sample.firedIntervalMs < sample.minAllowedFireIntervalMs * 0.3,
        summary: `Shot interval ${sample.firedIntervalMs.toFixed(0)}ms violates weapon fire-rate cap`,
        metrics: { intervalMs: Math.round(sample.firedIntervalMs), minMs: Math.round(sample.minAllowedFireIntervalMs) },
        source: 'telemetry_engine',
      });
    }

    if (!sample.isTraining && sample.ammoUsedWithoutReserve) {
      this.enqueueSignal({
        violationType: 'infinite_ammo',
        confidence: 93,
        confirmed: true,
        summary: 'Shot discharged with depleted magazine and reserve ammo',
        metrics: { modeId: sample.modeId },
        source: 'telemetry_engine',
      });
    }

    if (sample.lastDamage > 0 && sample.lastDamage > sample.maxAllowedDamage * 1.45) {
      this.enqueueSignal({
        violationType: 'damage_hack',
        confidence: 94,
        confirmed: true,
        summary: `Hit damage ${sample.lastDamage} exceeded weapon ceiling (${sample.maxAllowedDamage})`,
        metrics: { damage: sample.lastDamage, maxAllowed: sample.maxAllowedDamage },
        source: 'telemetry_engine',
      });
    }

    // Auto Build Exploit
    if (sample.buildsLastSec > 18) {
      this.enqueueSignal({
        violationType: 'auto_build_exploit',
        confidence: 84,
        confirmed: sample.buildsLastSec > 26,
        summary: `Abnormal structure placement burst (${sample.buildsLastSec}/sec)`,
        metrics: { buildsPerSec: sample.buildsLastSec },
        source: 'telemetry_engine',
      });
    }

    // Sudden unconfirmed aim snap (1 unconfirmed snap alone stays in review queue; never permabans)
    if (sample.aimSnapRad > 2.45) {
      const webdriverBoost = typeof navigator !== 'undefined' && navigator.webdriver ? 10 : 0;
      this.enqueueSignal({
        violationType: 'aimbot',
        confidence: 76 + webdriverBoost,
        confirmed: false,
        summary: `Instant camera snap (${sample.aimSnapRad.toFixed(2)} rad) flagged for review`,
        metrics: { snapRad: Number(sample.aimSnapRad.toFixed(3)) },
        source: 'telemetry_engine',
      });
    }

    void this.flush(save, onBanDetected, {
      modeId: sample.modeId,
      speedMps: Number(sample.speed.toFixed(2)),
      altitude: Number(sample.altitudeAboveGround.toFixed(2)),
      buildsPerSec: sample.buildsLastSec,
    });
  }

  private enqueueUnique(dedupeKey: string, sig: ClientCheatSignal) {
    if (this.flaggedSessionEvents.has(dedupeKey)) return;
    this.flaggedSessionEvents.add(dedupeKey);
    this.pendingSignals.push(sig);
  }

  private enqueueSignal(sig: ClientCheatSignal) {
    if (this.pendingSignals.length >= 16) return;
    this.pendingSignals.push(sig);
  }

  public async flush(
    save: PlayerSave,
    onBanDetected?: (ban: BanRecord & { durationLabel: string }) => void,
    snapshot?: Record<string, unknown>,
  ): Promise<void> {
    if (this.protectedOwnerBypass) {
      this.pendingSignals = [];
      return;
    }
    if (this.inFlight || this.pendingSignals.length === 0) return;
    const hasConfirmed = this.pendingSignals.some((s) => s.confirmed);
    const now = Date.now();
    if (!hasConfirmed && now - this.lastDispatchAt < 1400) return;

    this.inFlight = true;
    this.lastDispatchAt = now;
    const batch = this.pendingSignals.splice(0, 8);
    try {
      const res = await antiCheatApi.sendTelemetry({
        playerId: save.id,
        playerName: save.displayName,
        email: save.cloudLinkedEmail,
        signals: batch,
        snapshot,
      });
      if (res?.banned && res.ban && onBanDetected) {
        onBanDetected(res.ban);
      }
    } catch {
      // Requeue critical confirmed signals cleanly on transient failure
      for (const s of batch) {
        if (s.confirmed && this.pendingSignals.length < 16) {
          this.pendingSignals.push(s);
        }
      }
    } finally {
      this.inFlight = false;
    }
  }
}

export const clientAntiCheat = new ClientAntiCheatMonitor();
