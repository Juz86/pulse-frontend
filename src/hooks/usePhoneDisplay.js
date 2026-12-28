import { useEffect, useState } from 'react';

export function isPhoneDisplay(screen, hasCoarsePointer) {
  const width = Number(screen?.width);
  const height = Number(screen?.height);
  return Boolean(hasCoarsePointer && width > 0 && height > 0 && Math.min(width, height) < 600);
}

export function isTabletLandscape(screen, hasCoarsePointer) {
  const width = Number(screen?.width);
  const height = Number(screen?.height);
  if (!hasCoarsePointer || !width || !height || Math.min(width, height) < 600) return false;
  const orientation = screen.orientation?.type;
  return orientation ? orientation.startsWith('landscape') : width > height;
}

function readPhoneDisplay() {
  if (typeof window === 'undefined') return false;
  return isPhoneDisplay(window.screen, window.matchMedia?.('(any-pointer: coarse)').matches || window.navigator.maxTouchPoints > 0);
}

function readTabletLandscape() {
  return typeof window !== 'undefined' && isTabletLandscape(
    window.screen,
    window.matchMedia?.('(any-pointer: coarse)').matches || window.navigator.maxTouchPoints > 0,
  );
}

/** Screen dimensions stay stable while the keyboard changes the viewport. */
export default function usePhoneDisplay() {
  const [isPhone, setIsPhone] = useState(readPhoneDisplay);
  useEffect(() => {
    const pointer = window.matchMedia?.('(any-pointer: coarse)');
    const update = () => setIsPhone(readPhoneDisplay());
    update();
    pointer?.addEventListener?.('change', update);
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      pointer?.removeEventListener?.('change', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);
  return isPhone;
}

export function useTabletLandscape() {
  const [isLandscapeTablet, setIsLandscapeTablet] = useState(readTabletLandscape);
  useEffect(() => {
    const update = () => setIsLandscapeTablet(readTabletLandscape());
    const orientation = window.screen.orientation;
    const pointer = window.matchMedia?.('(any-pointer: coarse)');
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    orientation?.addEventListener?.('change', update);
    pointer?.addEventListener?.('change', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      orientation?.removeEventListener?.('change', update);
      pointer?.removeEventListener?.('change', update);
    };
  }, []);
  return isLandscapeTablet;
}
