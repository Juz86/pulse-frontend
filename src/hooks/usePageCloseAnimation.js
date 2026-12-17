import { useCallback, useEffect, useRef, useState } from 'react';

const EXIT_DURATION_MS = 200;
const RETURN_DURATION_MS = 320;

/**
 * Gives full-screen Pulse pages the same directional return transition.
 * The destination is mounted only after the visible page has left to the
 * right, then receives the shared "back from left" animation marker.
 */
export default function usePageCloseAnimation(onClose) {
  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef(null);
  const returnTimerRef = useRef(null);

  useEffect(() => () => {
    window.clearTimeout(closeTimerRef.current);
    window.clearTimeout(returnTimerRef.current);
  }, []);

  const closePage = useCallback(() => {
    if (!onClose || isClosing) return;
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      document.documentElement.classList.add('pulse-navigation-back-transition');
      onClose();
      returnTimerRef.current = window.setTimeout(() => {
        document.documentElement.classList.remove('pulse-navigation-back-transition');
      }, RETURN_DURATION_MS);
    }, EXIT_DURATION_MS);
  }, [isClosing, onClose]);

  return { isClosing, closePage };
}
