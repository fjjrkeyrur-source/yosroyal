import * as THREE from 'three';
import { scheduleAfterDraw } from './threeUtils';

export type TargetFpsOption = 0 | 30 | 60 | 120 | 144 | 240;

export interface FrameScheduleHandle {
  rafId: number;
  timerId: number;
  channelToken: number;
}

export function createFrameScheduleHandle(): FrameScheduleHandle {
  return { rafId: 0, timerId: 0, channelToken: 0 };
}

export function cancelScheduledFrame(handle: FrameScheduleHandle): void {
  if (handle.rafId) {
    window.cancelAnimationFrame(handle.rafId);
    handle.rafId = 0;
  }
  if (handle.timerId) {
    window.clearTimeout(handle.timerId);
    handle.timerId = 0;
  }
  if (handle.channelToken) {
    _channelCallbacks.delete(handle.channelToken);
    handle.channelToken = 0;
  }
}

let _globalTargetFps: TargetFpsOption = 0;
let _lastEngineFrameMs = 0;
let _engineFrameCount = 0;
let _windowStartMs = 0;
let _latestMeasuredFps = 0;

export function setGlobalTargetFps(fps: TargetFpsOption): void {
  _globalTargetFps = fps;
}

export function getGlobalTargetFps(): TargetFpsOption {
  return _globalTargetFps;
}

export function recordRenderedFrame(now = performance.now()): void {
  _lastEngineFrameMs = now;
  if (_windowStartMs === 0) {
    _windowStartMs = now;
    _engineFrameCount = 1;
    return;
  }
  _engineFrameCount++;
  const elapsed = now - _windowStartMs;
  if (elapsed >= 250) {
    _latestMeasuredFps = Math.max(0, Math.round((_engineFrameCount * 1000) / elapsed));
    _engineFrameCount = 0;
    _windowStartMs = now;
  }
}

export function getMeasuredEngineFps(now = performance.now()): number | null {
  if (_lastEngineFrameMs === 0 || now - _lastEngineFrameMs > 450) {
    return null;
  }
  return _latestMeasuredFps;
}

// Reusable MessageChannel for zero-VSync macrotask yields when frame work >= target interval
let _sharedChannel: MessageChannel | null = null;
let _nextChannelToken = 1;
const _channelCallbacks = new Map<number, () => void>();

function ensureChannel(): MessageChannel | null {
  if (typeof MessageChannel === 'undefined') return null;
  if (!_sharedChannel) {
    _sharedChannel = new MessageChannel();
    _sharedChannel.port1.onmessage = (ev: MessageEvent<number>) => {
      const token = ev.data;
      const fn = _channelCallbacks.get(token);
      if (!fn) return;
      _channelCallbacks.delete(token);
      fn();
    };
  }
  return _sharedChannel;
}

/**
 * Schedules the next simulation + render tick.
 * - For software WebGL: uses GPU fence polling via scheduleAfterDraw so CPU WebGL never stalls.
 * - For 30 / 60 FPS caps or background tabs: uses VSync-aligned requestAnimationFrame.
 * - For Unlimited (0) or >= 120 FPS on GPU: steps outside the 60 Hz requestAnimationFrame
 *   VSync lock using MessageChannel + sub-frame timer pacing to achieve real 120-240+ FPS
 *   while still yielding macrotasks cleanly to DOM, audio, and input events.
 */
export function scheduleHighFpsFrame(opts: {
  handle: FrameScheduleHandle;
  targetFps: TargetFpsOption;
  isSoftwareGl: boolean;
  renderer: THREE.WebGLRenderer;
  frameStartMs: number;
  callback: () => void;
}): void {
  const { handle, targetFps, isSoftwareGl, renderer, frameStartMs, callback } = opts;
  cancelScheduledFrame(handle);

  if (isSoftwareGl) {
    scheduleAfterDraw(renderer, callback, (id) => {
      handle.timerId = id;
    });
    return;
  }

  const hidden = typeof document !== 'undefined' && document.hidden;
  if (hidden || targetFps === 30 || targetFps === 60) {
    handle.rafId = window.requestAnimationFrame(callback);
    return;
  }

  // Overdrive (>60 FPS): 0 = Unlimited (paced cleanly up to ~240 FPS), or 120 / 144 / 240
  const maxRate = targetFps === 120 || targetFps === 144 || targetFps === 240 ? targetFps : 240;
  const minIntervalMs = 1000 / maxRate;
  const workMs = performance.now() - frameStartMs;
  const remainingMs = minIntervalMs - workMs;

  if (remainingMs <= 0.45) {
    const ch = ensureChannel();
    if (ch) {
      const token = _nextChannelToken++;
      handle.channelToken = token;
      _channelCallbacks.set(token, callback);
      ch.port2.postMessage(token);
      return;
    }
    handle.timerId = window.setTimeout(callback, 0);
    return;
  }

  const delay = remainingMs >= 4.5 ? Math.floor(remainingMs - 1.5) : 0;
  handle.timerId = window.setTimeout(callback, delay);
}
