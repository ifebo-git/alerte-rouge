export async function acquireScreenWakeLock(): Promise<WakeLockSentinel | null> {
  try {
    if ('wakeLock' in navigator && navigator.wakeLock?.request) {
      return await navigator.wakeLock.request('screen');
    }
  } catch {
    // WakeLock may fail in iframes or low-battery states
  }
  return null;
}

export async function releaseScreenWakeLock(sentinel: WakeLockSentinel | null): Promise<void> {
  try {
    if (sentinel && !sentinel.released) {
      await sentinel.release();
    }
  } catch {
    // Ignore
  }
}

export async function requestAppFullscreen(): Promise<boolean> {
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
      try {
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (orientation: string) => Promise<void>;
        };
        await orientation?.lock?.('portrait-primary');
      } catch {
        // Orientation lock unsupported on desktop or non-installed browsers
      }
      return true;
    }
  } catch {
    // Fullscreen can be blocked in embedded previews
  }
  return false;
}

export async function exitAppFullscreen(): Promise<void> {
  try {
    try {
      screen.orientation?.unlock?.();
    } catch {
      // Ignore
    }
    if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen();
    }
  } catch {
    // Ignore
  }
}
