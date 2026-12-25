import { useEffect, useRef } from 'react';

const LONG_PRESS_DELAY_MS = 420;

export default function useMessageBubbleInteractions(onShowContextMenu, onOpenReactionPicker) {
  const longPressTimer = useRef(null);
  const longPressFired = useRef(false);
  useEffect(() => () => clearTimeout(longPressTimer.current), []);

  function clearLongPressTimer() {
    clearTimeout(longPressTimer.current);
    longPressTimer.current = null;
  }

  function handleTouchStart(event) {
    clearLongPressTimer();
    longPressFired.current = false;
    if (event.touches.length !== 1 || event.target.closest('button, a, input, textarea, select')) return;
    const touch = event.touches[0];
    const anchorRect = event.currentTarget.querySelector('.msg-bubble')?.getBoundingClientRect()
      || event.currentTarget.getBoundingClientRect();
    const { clientX, clientY } = touch;
    longPressTimer.current = setTimeout(() => {
      longPressFired.current = true;
      onShowContextMenu?.({ clientX, clientY, anchorRect });
    }, LONG_PRESS_DELAY_MS);
  }

  function handleTouchEnd(event) {
    clearLongPressTimer();
    if (longPressFired.current) event.preventDefault();
  }

  function handleTouchMove() {
    clearLongPressTimer();
  }

  function handleTouchCancel() {
    clearLongPressTimer();
  }

  function handleContextMenu(event) {
    event.preventDefault();
    onShowContextMenu(event);
  }

  function handleActionCardKeyDown(event, action) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      action();
    }
  }

  return {
    handleTouchStart,
    handleTouchEnd,
    handleTouchMove,
    handleTouchCancel,
    handleContextMenu,
    handleActionCardKeyDown,
  };
}
