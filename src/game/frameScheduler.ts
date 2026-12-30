import * as THREE from 'three';
import { scheduleAfterDraw } from './threeUtils';

export type TargetFpsOption = 0 | 30 | 60 | 120 | 144 | 240 | 400;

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
let _smoothedFrameGapMs = 6.0;

export function setGlobalTargetFps(fps: TargetFpsOption): void {
  _globalTargetFps = fps;
}

export function getGlobalTargetFps(): TargetFpsOption {
  return _globalTargetFps;
}

export function recordRenderedFrame(now = performance.now()): void {
  if (_lastEngineFrameMs > 0) {
    const gap = Math.min(80, Math.max(0.5, now - _lastEngineFrameMs));
    _smoothedFrameGapMs = _smoothedFrameGapMs * 0.88 + gap * 0.12;
  }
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

export function getSmoothedFrameGapMs(): number {
  return _smoothedFrameGapMs;
}

// Event-loop macrotask queue (allows input, DOM, and React commits between frames without 4ms setTimeout clamping)
let _sharedChannel: MessageChannel | null = null;
let _nextChannelToken = 1;
const _channelCallbacks = new Map<
  number,
  {
    fn: () => void;
    handle: FrameScheduleHandle;
  }
>();

interface FenceRing {
  slots: [WebGLSync | null, WebGLSync | null];
  cursor: number;
  stallTicks: number;
}

// Double-buffered WebGL2 fence ring: allows normal 2-frame CPU/GPU pipelining while never piling > 2 frames onto GPU
const _rendererFences = new WeakMap<THREE.WebGLRenderer, FenceRing>();

function ensureChannel(): MessageChannel | null {
  if (typeof MessageChannel === 'undefined') return null;
  if (!_sharedChannel) {
    _sharedChannel = new MessageChannel();
    _sharedChannel.port1.onmessage = (ev: MessageEvent<number>) => {
      const token = ev.data;
      const entry = _channelCallbacks.get(token);
      if (!entry) return;
      _channelCallbacks.delete(token);
      if (entry.handle.channelToken === token) {
        entry.handle.channelToken = 0;
      }
      entry.fn();
    };
  }
  return _sharedChannel;
}

export function postChannelTask(fn: () => void): number {
  const ch = ensureChannel();
  if (!ch) return 0;
  const token = _nextChannelToken++;
  const dummyHandle: FrameScheduleHandle = { rafId: 0, timerId: 0, channelToken: token };
  _channelCallbacks.set(token, { fn, handle: dummyHandle });
  ch.port2.postMessage(token);
  return token;
}

export function cancelChannelTask(token: number): void {
  if (token) _channelCallbacks.delete(token);
}

function getOrCreateRing(renderer: THREE.WebGLRenderer): FenceRing {
  let ring = _rendererFences.get(renderer);
  if (!ring) {
    ring = { slots: [null, null], cursor: 0, stallTicks: 0 };
    _rendererFences.set(renderer, ring);
  }
  return ring;
}

function isPipelineReadyAndPlaceFence(renderer: THREE.WebGLRenderer): { ready: boolean; stallTicks: number } {
  const gl = renderer.getContext() as WebGL2RenderingContext | null;
  if (!gl || typeof gl.fenceSync !== 'function') {
    return { ready: true, stallTicks: 0 };
  }
  const ring = getOrCreateRing(renderer);
  const oldestSync = ring.slots[ring.cursor];
  if (oldestSync) {
    const status = gl.getSyncParameter(oldestSync, gl.SYNC_STATUS);
    if (status === gl.UNSIGNALED) {
      ring.stallTicks++;
      return { ready: false, stallTicks: ring.stallTicks };
    }
    gl.deleteSync(oldestSync);
    ring.slots[ring.cursor] = null;
  }
  ring.stallTicks = 0;
  const nextSync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (nextSync) {
    gl.flush();
    ring.slots[ring.cursor] = nextSync;
    ring.cursor = ring.cursor === 0 ? 1 : 0;
  }
  return { ready: true, stallTicks: 0 };
}

function isOldestFenceSignaled(renderer: THREE.WebGLRenderer): boolean {
  const gl = renderer.getContext() as WebGL2RenderingContext | null;
  if (!gl || typeof gl.fenceSync !== 'function') return true;
  const ring = _rendererFences.get(renderer);
  if (!ring) return true;
  const oldestSync = ring.slots[ring.cursor];
  if (!oldestSync) return true;
  const status = gl.getSyncParameter(oldestSync, gl.SYNC_STATUS);
  if (status === gl.UNSIGNALED) {
    ring.stallTicks++;
    return false;
  }
  gl.deleteSync(oldestSync);
  ring.slots[ring.cursor] = null;
  ring.stallTicks = 0;
  const nextSync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (nextSync) {
    gl.flush();
    ring.slots[ring.cursor] = nextSync;
    ring.cursor = ring.cursor === 0 ? 1 : 0;
  }
  return true;
}

function enqueueChannel(
  ch: MessageChannel,
  handle: FrameScheduleHandle,
  fn: () => void,
): void {
  const token = _nextChannelToken++;
  handle.channelToken = token;
  _channelCallbacks.set(token, { fn, handle });
  ch.port2.postMessage(token);
}

/**
 * Schedules the next simulation + render tick up to 400+ FPS on PC without GPU queue stalls or setTimeout clamping:
 * - Software WebGL: uses scheduleAfterDraw so CPU WebGL never freezes the page.
 * - 30 / 60 FPS caps or hidden tabs: uses VSync-aligned requestAnimationFrame.
 * - Unlimited (0 -> 412 FPS) or 120 / 144 / 240 / 400 FPS on GPU:
 *   Uses a double-buffered WebGL2 fence ring (max 2 frames in flight) so fast GPUs pipeline cleanly at 400+ FPS
 *   while overloaded GPUs never accumulate command queue lag.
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

  const maxRate =
    targetFps === 120 || targetFps === 144 || targetFps === 240 || targetFps === 400
      ? targetFps
      : 412;
  const dueMs = frameStartMs + 1000 / maxRate;
  const ch = ensureChannel();

  const waitAndDispatch = (needsFenceWait: boolean) => {
    const now = performance.now();
    const remainingMs = dueMs - now;

    if (needsFenceWait) {
      if (!isOldestFenceSignaled(renderer)) {
        const ring = _rendererFences.get(renderer);
        const stalls = ring ? ring.stallTicks : 1;
        if (!ch || stalls >= 6) {
          if (_smoothedFrameGapMs > 24 && stalls >= 12) {
            handle.rafId = window.requestAnimationFrame(callback);
          } else {
            handle.timerId = window.setTimeout(callback, 1);
          }
          return;
        }
        enqueueChannel(ch, handle, () => waitAndDispatch(true));
        return;
      }
    }

    if (remainingMs >= 5.2) {
      handle.timerId = window.setTimeout(() => {
        handle.timerId = 0;
        waitAndDispatch(false);
      }, Math.max(1, Math.floor(remainingMs - 2.0)));
      return;
    }

    if (remainingMs > 0.35 && ch) {
      enqueueChannel(ch, handle, () => waitAndDispatch(false));
      return;
    }

    if (remainingMs > 0.35 && !ch) {
      handle.rafId = window.requestAnimationFrame(callback);
      return;
    }

    callback();
  };

  const { ready, stallTicks } = isPipelineReadyAndPlaceFence(renderer);
  const now = performance.now();
  const remainingMs = dueMs - now;

  if (!ready) {
    if (!ch || stallTicks >= 6) {
      if (_smoothedFrameGapMs > 24 && stallTicks >= 12) {
        handle.rafId = window.requestAnimationFrame(callback);
      } else {
        handle.timerId = window.setTimeout(callback, 1);
      }
      return;
    }
    enqueueChannel(ch, handle, () => waitAndDispatch(true));
    return;
  }

  if (!ch) {
    if (remainingMs >= 2) {
      handle.timerId = window.setTimeout(callback, Math.floor(remainingMs));
    } else {
      handle.rafId = window.requestAnimationFrame(callback);
    }
    return;
  }

  if (remainingMs >= 5.2) {
    handle.timerId = window.setTimeout(() => {
      handle.timerId = 0;
      waitAndDispatch(false);
    }, Math.max(1, Math.floor(remainingMs - 2.0)));
    return;
  }

  enqueueChannel(ch, handle, () => {
    if (performance.now() < dueMs - 0.35) {
      waitAndDispatch(false);
    } else {
      callback();
    }
  });
}
