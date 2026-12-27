/**
 * Multi-screen responsive profile helper for Watch, Mobile, Desktop, and TV.
 * Pure JS — safe in both browser and Node tests.
 */

export function getScreenProfile(width = 480, height = 854) {
  const w = Math.max(1, Number(width) || 480);
  const h = Math.max(1, Number(height) || 854);
  const minDim = Math.min(w, h);
  const maxDim = Math.max(w, h);
  const aspect = w / h;

  if (minDim <= 300) {
    return {
      kind: 'watch',
      showTouchControls: true,
      compactHud: true,
      showHints: false,
      fontScale: 0.9,
      controlHint: 'Tap',
    };
  }

  if (maxDim >= 1280 && aspect >= 1.55) {
    return {
      kind: 'tv',
      showTouchControls: false,
      compactHud: false,
      showHints: true,
      fontScale: 1.15,
      controlHint: 'Arrows / Gamepad • Space Jump • F Fire',
    };
  }

  if (w <= 640 || aspect < 0.85) {
    return {
      kind: 'mobile',
      showTouchControls: true,
      compactHud: false,
      showHints: false,
      fontScale: 1,
      controlHint: 'Touch / Keys',
    };
  }

  return {
    kind: 'desktop',
    showTouchControls: false,
    compactHud: false,
    showHints: true,
    fontScale: 1,
    controlHint: 'A/D Move • Space Jump • F Fire • P Pause',
  };
}

export function detectCurrentScreenProfile() {
  if (typeof window === 'undefined') {
    return getScreenProfile(480, 854);
  }
  const profile = getScreenProfile(window.innerWidth, window.innerHeight);
  const hasTouch =
    typeof navigator !== 'undefined' &&
    (navigator.maxTouchPoints > 0 || 'ontouchstart' in window);
  if (hasTouch && profile.kind === 'desktop') {
    return { ...profile, showTouchControls: true };
  }
  return profile;
}
