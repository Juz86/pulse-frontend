import { useEffect, useRef } from 'react';

const INTERACTIVE_TARGETS = 'button, a, input, textarea, select, [contenteditable="true"], [role="dialog"]';

// Pulse pages use their visible back button as the source of truth. This hook
// invokes that same callback for a deliberate left swipe without taking over
// taps, typing, vertical scrolling, or dialogs.
export default function useSwipeBack(targetRef, onBack, enabled = true) {
  const swipeStartRef = useRef(null);

  useEffect(() => {
    const target = targetRef?.current;
    if (!target || !enabled || typeof onBack !== 'function') return undefined;

    const onTouchStart = (event) => {
      const touchTarget = event.target;
      if (event.touches.length !== 1 || touchTarget?.closest?.(INTERACTIVE_TARGETS)) {
        swipeStartRef.current = null;
        return;
      }
      const touch = event.touches[0];
      swipeStartRef.current = { x: touch.clientX, y: touch.clientY };
    };
    const onTouchEnd = (event) => {
      const start = swipeStartRef.current;
      swipeStartRef.current = null;
      const touch = event.changedTouches[0];
      if (!start || !touch) return;

      const horizontalDistance = touch.clientX - start.x;
      const verticalDistance = touch.clientY - start.y;
      if (horizontalDistance <= -72 && Math.abs(horizontalDistance) > Math.abs(verticalDistance) * 1.4) {
        onBack();
      }
    };

    target.addEventListener('touchstart', onTouchStart, { passive: true });
    target.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      target.removeEventListener('touchstart', onTouchStart);
      target.removeEventListener('touchend', onTouchEnd);
    };
  }, [enabled, onBack, targetRef]);
}
