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

// Reusable MessageChannel for lightweight high-FPS pacing only when there is plenty of CPU headroom
let _sharedChannel: MessageChannel | null = null;
let _nextChannelToken = 1;
const _channelCallbacks = new Map<number, () => void>();
let _avgWorkMs = 4.0;
let _consecutiveOverBudget = 0;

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
 * Schedules the next simulation + render tick cleanly without lagging above 60 FPS.
 * - For software WebGL: uses GPU fence polling via scheduleAfterDraw so CPU WebGL never stalls.
 * - For 30 / 60 FPS caps or background tabs: uses VSync-aligned requestAnimationFrame.
 * - For Unlimited (0) or >= 120 FPS on GPU: paces smoothly above 60 Hz when frame work fits inside
 *   the budget with real idle breathing room for DOM, audio, and input events. If frame work exceeds
 *   the high-FPS budget (which previously caused MessageChannel busy-loop lag/stutter), it gracefully
 *   yields via requestAnimationFrame so gameplay stays silky smooth with zero input lag.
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

  const maxRate = targetFps === 120 || targetFps === 144 || targetFps === 240 ? targetFps : 165;
  const minIntervalMs = 1000 / maxRate;
  const workMs = Math.max(0.2, performance.now() - frameStartMs);
  _avgWorkMs = _avgWorkMs * 0.85 + Math.min(workMs, 40) * 0.15;
  const remainingMs = minIntervalMs - workMs;

  if (workMs > minIntervalMs * 0.8 || _avgWorkMs > minIntervalMs * 0.85) {
    _consecutiveOverBudget = Math.min(12, _consecutiveOverBudget + 1);
  } else {
    _consecutiveOverBudget = Math.max(0, _consecutiveOverBudget - 1);
  }

  // If the frame budget is saturated, yield cleanly to browser VSync rAF to eliminate stutter & input lag
  if (_consecutiveOverBudget >= 2 || remainingMs < 1.2) {
    handle.rafId = window.requestAnimationFrame(callback);
    return;
  }

  // Keep real breathing room (at least ~1.5ms–2ms) between frames so input, audio, and GC never choke
  if (remainingMs >= 3.5) {
    const delay = Math.max(1, Math.floor(remainingMs - 1.0));
    handle.timerId = window.setTimeout(callback, delay);
    return;
  }

  const ch = ensureChannel();
  if (ch && _avgWorkMs < minIntervalMs * 0.55) {
    const token = _nextChannelToken++;
    handle.channelToken = token;
    _channelCallbacks.set(token, callback);
    handle.timerId = window.setTimeout(() => {
      handle.timerId = 0;
      ch.port2.postMessage(token);
    }, 1);
    return;
  }

  handle.rafId = window.requestAnimationFrame(callback);
}
