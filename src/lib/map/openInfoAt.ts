import { useMapStore } from '../../stores/mapStore';

/**
 * The map page mounts the desktop sidebar AND the mobile tray at all widths
 * (one of them CSS-hidden). Both render EventInfo, so the anchor id exists
 * twice and `getElementById` returns the hidden desktop copy — scrolling that
 * container looks like "nothing happened" on mobile. Pick the visible one.
 */
function findAnchor(id: string): HTMLElement | null {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(`[id="${id}"]`));
  return nodes.find((el) => el.getClientRects().length > 0) ?? null;
}

/** Nearest ancestor that actually scrolls, not just any overflow container. */
function scrollableAncestor(el: HTMLElement): HTMLElement | null {
  let node = el.parentElement;
  while (node) {
    const { overflowY } = window.getComputedStyle(node);
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      node.scrollHeight > node.clientHeight + 2
    ) {
      return node;
    }
    node = node.parentElement;
  }
  return null;
}

function scrollTo(el: HTMLElement, behavior: ScrollBehavior) {
  const scroller = scrollableAncestor(el);
  if (!scroller) {
    el.scrollIntoView({ behavior, block: 'start' });
    return;
  }
  const top =
    el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
  scroller.scrollTo({ top: Math.max(top - 8, 0), behavior });
}

/**
 * Open the Information tab (desktop sidebar / mobile tray) at a section.
 *
 * Two phases, because the tray needs to be on the Info page first:
 *   1. force list mode + switch the tab (detail mode would never render it);
 *   2. wait for the tab switch and the tray's height animation to settle, then
 *      scroll down to the section.
 * The tab/mode change also resets the tray's scroll to top, so scrolling in the
 * same tick would be undone.
 */
export function openInfoAt(id: string) {
  const store = useMapStore.getState();
  store.setSidebarMode('list');
  store.setSidebarTab('info');

  const startedAt = Date.now();

  const scrollDown = () => {
    const el = findAnchor(id);
    if (!el) {
      if (Date.now() - startedAt < 1600) window.setTimeout(scrollDown, 50);
      return;
    }
    scrollTo(el, 'smooth');
    // The tray can finish its height animation after the scroll starts, which
    // clamps the target; land again without animation once everything is still.
    window.setTimeout(() => {
      const settled = findAnchor(id);
      if (settled) scrollTo(settled, 'auto');
    }, 700);
  };

  // 420ms: past the tab-switch reset and the 300ms tray height animation.
  window.setTimeout(scrollDown, 420);
}

