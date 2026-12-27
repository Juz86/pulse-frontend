import { useEffect, useState } from 'react';

export function isPhoneDisplay(screen, hasCoarsePointer) {
  const width = Number(screen?.width);
  const height = Number(screen?.height);
  return Boolean(hasCoarsePointer && width > 0 && height > 0 && Math.min(width, height) < 600);
}

function readPhoneDisplay() {
  if (typeof window === 'undefined') return false;
  return isPhoneDisplay(window.screen, window.matchMedia?.('(any-pointer: coarse)').matches || window.navigator.maxTouchPoints > 0);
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
