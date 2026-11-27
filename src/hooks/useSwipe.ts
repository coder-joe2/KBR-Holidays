import { useEffect, useRef } from 'react';
import type { TouchEvent } from 'react';

interface SwipeOptions {
  /** Minimum horizontal distance in pixels before a swipe is recognized. */
  threshold?: number;
  /** Set to false to temporarily disable swipe handling. */
  enabled?: boolean;
}

/**
 * Lightweight horizontal swipe detector for touch devices.
 *
 * Attach the returned handlers to the element that should accept swipes and
 * add `touch-pan-y` so vertical page scrolling still works. `didSwipe()` can
 * be used in a click handler to ignore the click that follows a swipe.
 */
export function useSwipe(
  onSwipeLeft: () => void,
  onSwipeRight: () => void,
  { threshold = 48, enabled = true }: SwipeOptions = {}
) {
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const swipedRef = useRef(false);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const onTouchStart = (event: TouchEvent<HTMLElement>) => {
    if (!enabled) return;

    swipedRef.current = false;
    const touch = event.touches[0];
    if (touch) {
      startRef.current = { x: touch.clientX, y: touch.clientY };
    }
  };

  const onTouchEnd = (event: TouchEvent<HTMLElement>) => {
    const start = startRef.current;
    startRef.current = null;

    if (!enabled || !start) return;

    const touch = event.changedTouches[0];
    if (!touch) return;

    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;

    // Ignore vertical gestures and very short horizontal movements.
    if (Math.abs(deltaX) < threshold || Math.abs(deltaX) <= Math.abs(deltaY)) {
      return;
    }

    // Suppress the synthetic click that follows a swipe.
    swipedRef.current = true;
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => {
      swipedRef.current = false;
    }, 400);

    if (deltaX < 0) {
      onSwipeLeft();
    } else {
      onSwipeRight();
    }
  };

  const onTouchCancel = () => {
    startRef.current = null;
  };

  return {
    onTouchStart,
    onTouchEnd,
    onTouchCancel,
    didSwipe: () => swipedRef.current,
  };
}
