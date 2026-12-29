// Client-side queued voice playback for live AI squad teammates via /api/squad-chat/tts
// Fixes Chromium silent speechSynthesis bugs, honors manual replay even if ambient audio is muted,
// and supports server 2.5 TTS fallback when no local Arabic OS voice is installed.

export interface SquadVoiceClip {
  messageId: string;
  memberId?: string;
  sender: string;
  text: string;
}

type VoiceListener = (state: { speakingMessageId: string | null; loadingMessageId: string | null }) => void;

const STORAGE_KEY = 'yosbros_squad_voice_enabled_v1';
const FETCH_TIMEOUT_MS = 28_000;
const PLAY_MAX_MS = 22_000;
const MAX_CACHE_ENTRIES = 48;
const MAX_QUEUE_LEN = 4;
const CLOUD_429_COOLDOWN_MS = 2 * 60 * 1000;

function base64ToBlobUrl(base64: string, mimeType: string): string | null {
  try {
    const bin = atob(base64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

function getSpeechTune(memberId?: string, sender?: string): { pitch: number; rate: number } {
  if (memberId === 'owner_sq_white444' || sender === 'وايت444') {
    return { pitch: 0.92, rate: 0.95 };
  }
  if (memberId === 'owner_sq_abu_refai' || sender === 'ابو رفاعي') {
    return { pitch: 0.80, rate: 0.93 };
  }
  if (memberId === 'owner_sq_simo' || sender === 'سيمو') {
    return { pitch: 1.03, rate: 0.98 };
  }
  return { pitch: 0.98, rate: 1.0 };
}

function findBestArabicVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;
  const prefs = ['ar-ma', 'ar-dz', 'ar-tn', 'ar-eg', 'ar-sa', 'ar-ae', 'ar'];
  for (const p of prefs) {
    const match = voices.find((v) => v.lang.toLowerCase().startsWith(p));
    if (match) return match;
  }
  return null;
}

function waitForVoices(maxWaitMs = 450): Promise<SpeechSynthesisVoice | null> {
  const immediate = findBestArabicVoice();
  if (immediate) return Promise.resolve(immediate);
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.speechSynthesis.removeEventListener('voiceschanged', onChanged);
      window.clearTimeout(timer);
      resolve(findBestArabicVoice());
    };
    const onChanged = () => finish();
    const timer = window.setTimeout(finish, maxWaitMs);
    window.speechSynthesis.addEventListener('voiceschanged', onChanged);
  });
}

class SquadVoiceManager {
  private queue: Array<SquadVoiceClip & { force?: boolean }> = [];
  private processing = false;
  private runId = 0;
  private currentAudio: HTMLAudioElement | null = null;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private cancelCurrentPlay: (() => void) | null = null;
  private speakingMessageId: string | null = null;
  private loadingMessageId: string | null = null;
  private listeners = new Set<VoiceListener>();
  private clipCache = new Map<string, string>();
  private inflightFetches = new Map<string, Promise<{ url: string | null; quotaHit: boolean; aborted: boolean }>>();
  private activeControllers = new Set<AbortController>();
  private enabled: boolean;
  private globalMuted = false;
  private lastFailedAt = new Map<string, number>();
  private cloudCooldownUntil = 0;

  constructor() {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      this.enabled = saved !== '0';
    } catch {
      this.enabled = true;
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
      }
    } catch {
      // ignore storage errors
    }
    if (!next) {
      this.stopAll();
    }
  }

  public setGlobalMuted(muted: boolean): void {
    this.globalMuted = muted;
    if (muted) {
      this.stopAll();
    }
  }

  public isBusy(): boolean {
    return this.processing || this.queue.length > 0 || Boolean(this.speakingMessageId);
  }

  public subscribe(fn: VoiceListener): () => void {
    this.listeners.add(fn);
    fn({ speakingMessageId: this.speakingMessageId, loadingMessageId: this.loadingMessageId });
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit(): void {
    const snap = { speakingMessageId: this.speakingMessageId, loadingMessageId: this.loadingMessageId };
    for (const fn of this.listeners) {
      fn(snap);
    }
  }

  private cacheSet(key: string, url: string): void {
    if (this.clipCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = this.clipCache.keys().next().value;
      if (oldestKey) {
        const oldUrl = this.clipCache.get(oldestKey);
        if (oldUrl && oldUrl.startsWith('blob:')) {
          try {
            URL.revokeObjectURL(oldUrl);
          } catch {
            // ignore
          }
        }
        this.clipCache.delete(oldestKey);
      }
    }
    this.clipCache.set(key, url);
  }

  public enqueue(clip: SquadVoiceClip, force = false): void {
    const cleanText = clip.text.trim();
    if (!cleanText) return;
    // Respect mute for automatic chatter/callouts, but let explicit manual Play clicks play!
    if (!force && (!this.enabled || this.globalMuted)) return;

    const cacheKey = `${clip.memberId || clip.sender}:${cleanText}`;
    if (force) {
      this.lastFailedAt.delete(cacheKey);
      this.cloudCooldownUntil = 0;
      this.stopAll();
    }

    if (this.speakingMessageId === clip.messageId || this.queue.some((c) => c.messageId === clip.messageId)) {
      return;
    }

    if (this.queue.length >= MAX_QUEUE_LEN) {
      this.queue.shift();
    }
    this.queue.push({ ...clip, text: cleanText, force });

    if (!this.processing) {
      void this.drain(this.runId);
    }
  }

  public stopAll(): void {
    this.runId += 1;
    this.queue = [];

    for (const controller of this.activeControllers) {
      try {
        controller.abort();
      } catch {
        // ignore
      }
    }
    this.activeControllers.clear();

    if (this.cancelCurrentPlay) {
      const cancel = this.cancelCurrentPlay;
      this.cancelCurrentPlay = null;
      cancel();
    }

    if (this.currentAudio) {
      try {
        this.currentAudio.onended = null;
        this.currentAudio.onerror = null;
        this.currentAudio.onabort = null;
        this.currentAudio.onloadedmetadata = null;
        this.currentAudio.pause();
        this.currentAudio.removeAttribute('src');
        this.currentAudio.load();
      } catch {
        // ignore
      }
      this.currentAudio = null;
    }

    this.currentUtterance = null;
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
        }
      }
    } catch {
      // ignore
    }

    this.processing = false;
    this.speakingMessageId = null;
    this.loadingMessageId = null;
    this.emit();
  }

  private fetchAudioUrl(
    clip: SquadVoiceClip,
    allowSlowBackup: boolean,
  ): Promise<{ url: string | null; quotaHit: boolean; aborted: boolean }> {
    const cacheKey = `${clip.memberId || clip.sender}:${clip.text}`;
    const hit = this.clipCache.get(cacheKey);
    if (hit) return Promise.resolve({ url: hit, quotaHit: false, aborted: false });

    if (!allowSlowBackup && Date.now() < this.cloudCooldownUntil) {
      return Promise.resolve({ url: null, quotaHit: true, aborted: false });
    }

    const lastFail = this.lastFailedAt.get(cacheKey);
    if (lastFail && Date.now() - lastFail < 5_000) {
      return Promise.resolve({ url: null, quotaHit: false, aborted: false });
    }

    const pending = this.inflightFetches.get(cacheKey);
    if (pending) return pending;

    const controller = new AbortController();
    this.activeControllers.add(controller);
    const timeoutId = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    const req = (async (): Promise<{ url: string | null; quotaHit: boolean; aborted: boolean }> => {
      try {
        const res = await fetch('/api/squad-chat/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            memberId: clip.memberId || '',
            sender: clip.sender,
            text: clip.text,
            allowSlowBackup,
          }),
          signal: controller.signal,
        });
        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          mimeType?: string;
          audioBase64?: string;
        };
        if (res.status === 429 || data.error === 'RESOURCE_EXHAUSTED') {
          this.cloudCooldownUntil = Date.now() + CLOUD_429_COOLDOWN_MS;
          return { url: null, quotaHit: true, aborted: false };
        }
        if (!res.ok || !data.ok || !data.audioBase64) {
          this.lastFailedAt.set(cacheKey, Date.now());
          return { url: null, quotaHit: false, aborted: false };
        }
        const blobUrl = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
        if (!blobUrl) {
          this.lastFailedAt.set(cacheKey, Date.now());
          return { url: null, quotaHit: false, aborted: false };
        }
        this.lastFailedAt.delete(cacheKey);
        this.cacheSet(cacheKey, blobUrl);
        return { url: blobUrl, quotaHit: false, aborted: false };
      } catch (err) {
        const isAbort = controller.signal.aborted || (err as { name?: string })?.name === 'AbortError';
        if (!isAbort) {
          this.lastFailedAt.set(cacheKey, Date.now());
        }
        return { url: null, quotaHit: false, aborted: isAbort };
      } finally {
        window.clearTimeout(timeoutId);
        this.activeControllers.delete(controller);
        this.inflightFetches.delete(cacheKey);
      }
    })();

    this.inflightFetches.set(cacheKey, req);
    return req;
  }

  private playUrl(url: string, messageId: string, myRunId: number, force = false): Promise<void> {
    return new Promise<void>((resolve) => {
      if (this.runId !== myRunId || (!force && this.globalMuted)) {
        resolve();
        return;
      }

      const audio = new Audio();
      audio.preload = 'auto';
      audio.volume = 1.0;
      audio.src = url;
      this.currentAudio = audio;

      let settled = false;
      let safetyTimer: number | null = null;
      let stallTimer: number | null = null;

      const clearTimers = () => {
        if (safetyTimer !== null) {
          window.clearTimeout(safetyTimer);
          safetyTimer = null;
        }
        if (stallTimer !== null) {
          window.clearTimeout(stallTimer);
          stallTimer = null;
        }
      };

      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimers();
        if (this.cancelCurrentPlay === finish) {
          this.cancelCurrentPlay = null;
        }
        audio.onended = null;
        audio.onerror = null;
        audio.onabort = null;
        audio.onloadedmetadata = null;
        audio.onstalled = null;
        audio.onwaiting = null;
        audio.onplaying = null;
        if (this.currentAudio === audio) {
          try {
            audio.pause();
          } catch {
            // ignore
          }
          this.currentAudio = null;
        }
        if (this.runId === myRunId) {
          this.speakingMessageId = null;
          this.emit();
        }
        resolve();
      };

      this.cancelCurrentPlay = finish;
      safetyTimer = window.setTimeout(finish, PLAY_MAX_MS);

      audio.onloadedmetadata = () => {
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          clearTimers();
          const maxMs = Math.min(PLAY_MAX_MS, Math.ceil(audio.duration * 1000) + 1800);
          safetyTimer = window.setTimeout(finish, maxMs);
        }
      };

      audio.onstalled = () => {
        if (stallTimer !== null) window.clearTimeout(stallTimer);
        stallTimer = window.setTimeout(finish, 3000);
      };

      audio.onwaiting = () => {
        if (stallTimer !== null) window.clearTimeout(stallTimer);
        stallTimer = window.setTimeout(finish, 4000);
      };

      audio.onplaying = () => {
        if (stallTimer !== null) {
          window.clearTimeout(stallTimer);
          stallTimer = null;
        }
      };

      audio.onended = finish;
      audio.onerror = finish;
      audio.onabort = finish;

      this.loadingMessageId = null;
      this.speakingMessageId = messageId;
      this.emit();

      audio.play().catch(finish);
    });
  }

  private async playSpeechFallback(
    clip: SquadVoiceClip,
    myRunId: number,
    arabicVoice: SpeechSynthesisVoice,
    force = false,
  ): Promise<void> {
    return new Promise<void>((resolve) => {
      if (
        this.runId !== myRunId ||
        (!force && this.globalMuted) ||
        typeof window === 'undefined' ||
        !('speechSynthesis' in window)
      ) {
        resolve();
        return;
      }

      let settled = false;
      let safetyTimer: number | null = null;
      let startTimer: number | null = null;

      const finish = () => {
        if (settled) return;
        settled = true;
        if (safetyTimer !== null) {
          window.clearTimeout(safetyTimer);
          safetyTimer = null;
        }
        if (startTimer !== null) {
          window.clearTimeout(startTimer);
          startTimer = null;
        }
        if (this.cancelCurrentPlay === finish) {
          this.cancelCurrentPlay = null;
        }
        this.currentUtterance = null;
        if (this.runId === myRunId) {
          this.speakingMessageId = null;
          this.emit();
        }
        resolve();
      };

      this.cancelCurrentPlay = finish;

      const beginSpeak = () => {
        if (settled || this.runId !== myRunId) return;
        try {
          const utter = new SpeechSynthesisUtterance(clip.text);
          utter.voice = arabicVoice;
          utter.lang = arabicVoice.lang || 'ar-SA';
          const tune = getSpeechTune(clip.memberId, clip.sender);
          utter.pitch = tune.pitch;
          utter.rate = tune.rate;
          utter.volume = 1.0;

          utter.onend = finish;
          utter.onerror = finish;

          // Hold strong ref so Chromium GC never cuts off speech mid-sentence
          this.currentUtterance = utter;

          safetyTimer = window.setTimeout(finish, 18_000);
          this.loadingMessageId = null;
          this.speakingMessageId = clip.messageId;
          this.emit();

          window.speechSynthesis.resume();
          window.speechSynthesis.speak(utter);
        } catch {
          finish();
        }
      };

      // Avoid Chromium silent-drop bug when cancel() and speak() happen on the same tick
      try {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
          startTimer = window.setTimeout(beginSpeak, 75);
        } else {
          beginSpeak();
        }
      } catch {
        finish();
      }
    });
  }

  private async drain(myRunId: number): Promise<void> {
    this.processing = true;
    try {
      while (this.runId === myRunId && this.queue.length > 0) {
        const clip = this.queue.shift()!;
        const isForce = Boolean(clip.force);
        if (!isForce && this.globalMuted) break;

        this.loadingMessageId = clip.messageId;
        this.speakingMessageId = null;
        this.emit();

        // Always try fast cloud cache/TTS first (server also has gemini-2.5-flash-preview-tts backup)
        const result = await this.fetchAudioUrl(clip, true);
        if (this.runId !== myRunId || (!isForce && this.globalMuted)) break;

        if (result.url) {
          await this.playUrl(result.url, clip.messageId, myRunId, isForce);
          continue;
        }

        if (result.aborted) break;

        // If cloud TTS completely unavailable, use a verified local Arabic OS voice if installed
        const arabicVoice = await waitForVoices();
        if (this.runId !== myRunId || (!isForce && this.globalMuted)) break;
        if (arabicVoice) {
          await this.playSpeechFallback(clip, myRunId, arabicVoice, isForce);
        } else {
          this.loadingMessageId = null;
          this.speakingMessageId = null;
          this.emit();
        }
      }
    } finally {
      if (this.runId === myRunId) {
        this.processing = false;
        this.loadingMessageId = null;
        this.speakingMessageId = null;
        this.emit();
      }
    }
  }
}

export const squadVoice = new SquadVoiceManager();
