/**
 * Shared scroll helpers for pointer-based drag-and-drop so users can
 * freely scroll with the mousewheel (or near viewport edges) while
 * holding a grabbed block or shield section.
 */

export function normalizeWheelDeltaY(e: WheelEvent): number {
  if (e.deltaMode === 1) {
    // DOM_DELTA_LINE
    return e.deltaY * 24;
  }
  if (e.deltaMode === 2) {
    // DOM_DELTA_PAGE
    return e.deltaY * (typeof window !== 'undefined' ? window.innerHeight * 0.85 : 600);
  }
  return e.deltaY;
}

export function findScrollableContainer(el: HTMLElement | null): HTMLElement | Window {
  let cur: HTMLElement | null = el;
  while (cur && cur !== document.documentElement && cur !== document.body) {
    const style = window.getComputedStyle(cur);
    const overflowY = style.overflowY;
    if (
      (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') &&
      cur.scrollHeight > cur.clientHeight + 1
    ) {
      return cur;
    }
    cur = cur.parentElement;
  }
  return window;
}

export function scrollContainerBy(target: HTMLElement | Window, deltaY: number): void {
  if (!deltaY) return;
  if (target === window) {
    window.scrollBy({ top: deltaY, left: 0, behavior: 'instant' as ScrollBehavior });
  } else {
    (target as HTMLElement).scrollBy({
      top: deltaY,
      left: 0,
      behavior: 'instant' as ScrollBehavior,
    });
  }
}

export function computeEdgeAutoScrollDelta(
  clientY: number,
  startY: number,
  hasLeftStartBand: boolean
): number {
  if (typeof window === 'undefined') return 0;
  const edgeZone = 48;
  const vh = window.innerHeight;

  if (clientY < edgeZone && (hasLeftStartBand || clientY - startY < -10)) {
    const ratio = (edgeZone - Math.max(0, clientY)) / edgeZone;
    return -Math.round(4 + ratio * 14);
  }
  if (clientY > vh - edgeZone && (hasLeftStartBand || clientY - startY > 10)) {
    const ratio = (edgeZone - Math.max(0, vh - clientY)) / edgeZone;
    return Math.round(4 + ratio * 14);
  }
  return 0;
}
