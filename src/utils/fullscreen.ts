interface WebkitDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface WebkitElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const d = document as WebkitDocument;
  return Boolean(d.fullscreenElement || d.webkitFullscreenElement);
}

export function canUseFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement as WebkitElement;
  return Boolean(el.requestFullscreen || el.webkitRequestFullscreen);
}

export async function toggleAppFullscreen(preferLandscape = false): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const d = document as WebkitDocument;
  const el = document.documentElement as WebkitElement;

  try {
    if (isFullscreenActive()) {
      if (d.exitFullscreen) {
        await d.exitFullscreen();
      } else if (d.webkitExitFullscreen) {
        await d.webkitExitFullscreen();
      }
      return false;
    }

    if (el.requestFullscreen) {
      await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
    } else if (el.webkitRequestFullscreen) {
      await el.webkitRequestFullscreen();
    } else {
      return false;
    }

    if (preferLandscape && typeof screen !== 'undefined' && screen.orientation && 'lock' in screen.orientation) {
      try {
        await (screen.orientation as ScreenOrientation & { lock: (mode: string) => Promise<void> }).lock('landscape');
      } catch {
        // Orientation lock is optional and restricted on some browsers
      }
    }
    return true;
  } catch {
    return isFullscreenActive();
  }
}

export function subscribeFullscreenChange(cb: (active: boolean) => void): () => void {
  if (typeof document === 'undefined') return () => {};
  const handler = () => cb(isFullscreenActive());
  document.addEventListener('fullscreenchange', handler);
  document.addEventListener('webkitfullscreenchange', handler);
  return () => {
    document.removeEventListener('fullscreenchange', handler);
    document.removeEventListener('webkitfullscreenchange', handler);
  };
}
