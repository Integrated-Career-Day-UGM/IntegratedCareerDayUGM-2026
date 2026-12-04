'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { cn } from '../../lib/utils/cn';
import type { GalleryDay, GalleryImage } from './data';
import AsciiCloud from './AsciiCloud';
import SpeedLines from './SpeedLines';
import './moments.css';

type TabId = GalleryDay['id'] | 'recap';

const TABS: { id: TabId; label: string }[] = [
  { id: 'd1', label: 'Hari 1' },
  { id: 'd2', label: 'Hari 2' },
  { id: 'recap', label: 'Rekap' },
];

/** Wheel/touch travel needed for a full fly-through. */
const ZOOM_SPEED = 0.00085;

/**
 * Plane layout. The first five reproduce the Figma collage (percent of the
 * 1440x990 frame); the rest continue the corridor deeper in Z so twenty
 * skeletons fly past without the user scrolling.
 */
const COLLAGE = [
  { x: 0, y: 24.6, w: 29.3, z: 0, ar: 423 / 282, rot: 0 },
  { x: 41.2, y: 31.8, w: 8.8, z: -140, ar: 127 / 85, rot: 0 },
  { x: 58, y: 63, w: 32.7, z: -60, ar: 471 / 314, rot: 0 },
  { x: 13.3, y: 65, w: 25.9, z: -200, ar: 374 / 249, rot: 0 },
  { x: 74.4, y: 23.6, w: 35.3, z: -120, ar: 508 / 339, rot: 0 },
];

const DEEP_SPOTS = [
  { x: 7, y: 8, w: 22 },
  { x: 70, y: 66, w: 24 },
  { x: 30, y: 12, w: 20 },
  { x: 57, y: 10, w: 26 },
  { x: 12, y: 55, w: 22 },
  { x: 64, y: 20, w: 18 },
  { x: 34, y: 58, w: 24 },
  { x: 8, y: 32, w: 20 },
];

/**
 * Plane for a photo index: the first five reproduce the Figma collage, the rest
 * continue the corridor deeper in Z. Generated per day so the tunnel always has
 * exactly as many planes as the day has photos.
 */
function planeFor(index: number) {
  if (index < COLLAGE.length) return COLLAGE[index];
  const deep = index - COLLAGE.length;
  return {
    ...DEEP_SPOTS[deep % DEEP_SPOTS.length],
    z: -450 - deep * 280,
    ar: 3 / 2,
    rot: deep % 2 ? 1.5 : -1.5,
  };
}

/**
 * Planes are revealed five at a time. Each batch starts invisible and fades in
 * once the camera has travelled far enough that it enters from deep in the
 * corridor, so the page mounts with the five collage cards only.
 */
const BATCH_SIZE = 5;
const BATCH_START = [-0.05, 0.03, 0.28, 0.53, 0.78];

/** Beat between the button leaving and the scene dropping back in, in ms. */
const REWIND_HOLD_MS = 200;

/** Batches past the hand-tuned five keep stepping deeper into the run. */
const batchStart = (index: number) => {
  const batch = Math.floor(index / BATCH_SIZE);
  if (batch < BATCH_START.length) return BATCH_START[batch];
  return Math.min(0.94, BATCH_START[BATCH_START.length - 1] + (batch - 4) * 0.16);
};

/**
 * The last planes of the corridor are held open: without this they fade out
 * just before p = 1 and the tunnel ends on an empty screen. Everything else
 * keeps the depth-based fade (not capped at 1, so deep planes survive p = 1).
 */
const LAST_PLANES_HELD = 5;
const HELD_FADE_OUT = 1.25;

const fadeOutAt = (index: number, total: number) =>
  index >= total - LAST_PLANES_HELD
    ? HELD_FADE_OUT
    : Math.max(0, (900 - planeFor(index).z) / 5600);

/** Same opacity the CSS computes, so hit-testing can follow what is on screen. */
const planeOpacity = (index: number, p: number, total: number) =>
  Math.min(
    Math.min(1, Math.max(0, (p - batchStart(index)) * 40)),
    Math.min(1, Math.max(0, (fadeOutAt(index, total) - p) * 8)),
  );

/** At most this many planes accept a click, so tiny far cards never steal it. */
const MAX_CLICKABLE = 4;

function pickInteractive(p: number, total: number): number[] {
  const ranked: { index: number; vis: number }[] = [];
  for (let index = 0; index < total; index += 1) {
    const vis = planeOpacity(index, p, total);
    if (vis > 0.15) ranked.push({ index, vis });
  }
  ranked.sort((a, b) => b.vis - a.vis);
  const picked = ranked.slice(0, MAX_CLICKABLE).map((entry) => entry.index);

  // The corridor's last planes can be dim while the end card is up; keep them
  // clickable instead of letting them fade out from under the cursor.
  if (p > 0.86) {
    for (const index of [total - 1, total - 2]) {
      if (index >= 0 && !picked.includes(index) && picked.length < MAX_CLICKABLE) picked.push(index);
    }
  }

  return picked.sort((a, b) => a - b);
}

/** Planes that can be on screen right now, plus a little lead-in/out margin. */
const WINDOW_MARGIN = 0.08;
const WINDOW_MAX = 14;

type PlaneWindow = { first: number; last: number };

type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void) => { finished: Promise<void> };
};

/**
 * A hidden tab never runs the transition's update callback, which would leave
 * the lightbox state unapplied — so only use the API when it can actually run.
 */
const canViewTransition = (doc: ViewTransitionDocument) =>
  typeof doc.startViewTransition === 'function' &&
  document.visibilityState === 'visible' &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function planeWindow(p: number, total: number): PlaneWindow {
  let first = 0;
  while (first < total && batchStart(first) > p + WINDOW_MARGIN) first += 1;
  while (first < total && fadeOutAt(first, total) < p - WINDOW_MARGIN) first += 1;

  let last = total - 1;
  while (last > first && fadeOutAt(last, total) < p - WINDOW_MARGIN) last -= 1;
  while (last > first && batchStart(last) > p + WINDOW_MARGIN) last -= 1;

  // Decoded bitmaps are megabytes each; never keep more than a screenful alive.
  last = Math.min(last, first + WINDOW_MAX - 1);
  return { first: Math.min(first, last), last };
}

/** Back to the map. Lives inside the title block (desktop) and the recap panel. */
function BackLink() {
  return (
    <a className="moments-back" href="/map" aria-label="Kembali ke peta">
      Back
    </a>
  );
}

/** Tunnel plane widths: mobile widens planes to 88%, desktop caps near 40%. */
const SHOT_SIZES = '(max-width: 767px) 88vw, 40vw';

/** Days without photos keep the old skeleton corridor (Sparky empty state). */
const EMPTY_SHOTS: (GalleryImage | null)[] = Array.from({ length: 20 }, () => null);

function MomentShot({
  plane,
  index,
  image,
  active = true,
  interactive = false,
  held = false,
  onOpen,
}: {
  plane: ReturnType<typeof planeFor>;
  index: number;
  image?: GalleryImage;
  active?: boolean;
  interactive?: boolean;
  /** Last planes of the corridor: they stay visible at the very end. */
  held?: boolean;
  onOpen?: (image: GalleryImage, el: HTMLElement) => void;
}) {
  // The camera plane sits at z = 1200px; start fading a card out once it is
  // ~900px out so near planes never balloon across the whole viewport.
  // Held planes never fade out; the rest keep the depth-based ramp.
  const fadeOut = held ? HELD_FADE_OUT : Math.max(0, (900 - plane.z) / 5600);
  const shotRef = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  // Server-rendered markup + cached file: the browser can finish the image
  // before hydration attaches onLoad, so the event never fires and the photo
  // stays at opacity 0 behind the blur placeholder forever.
  useEffect(() => {
    if (imgRef.current?.complete) setLoaded(true);
  }, []);
  // Dropping the <img> for planes outside the camera window releases the decoded
  // bitmap (megabytes each); the inline LQIP keeps the frame looking filled.
  // Reset the fade so a plane that comes back in fades up again.
  useEffect(() => {
    if (active) {
      if (imgRef.current?.complete) setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [active]);
  // Sparky is the empty state: no photo for this day, or the photo failed.
  // Planes outside the camera window keep the cheap LQIP, not Sparky.
  const hasImage = Boolean(image) && !failed;
  const showPhoto = hasImage && active;

  // Hover tilt: pointer position mapped to ±20deg. Capped by construction.
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse') return;
    const rect = event.currentTarget.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    event.currentTarget.style.setProperty('--tilt-x', `${(-ny * 20).toFixed(1)}deg`);
    event.currentTarget.style.setProperty('--tilt-y', `${(nx * 20).toFixed(1)}deg`);
  };

  const resetTilt = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.style.setProperty('--tilt-x', '0deg');
    event.currentTarget.style.setProperty('--tilt-y', '0deg');
  };

  return (
    <div
      ref={shotRef}
      className={`moments-shot${interactive ? " is-interactive" : ""}`}
      data-moment-order={index}
      onClick={
        interactive && image && onOpen
          ? (event) => onOpen(image, event.currentTarget)
          : undefined
      }
      onPointerMove={interactive ? onPointerMove : undefined}
      onPointerLeave={interactive ? resetTilt : undefined}
      style={
        {
          '--x': `${plane.x}%`,
          '--y': `${plane.y}%`,
          '--w': `${plane.w}%`,
          '--z': `${plane.z}px`,
          '--rot': `${plane.rot}deg`,
          '--in': `${batchStart(index)}`,
          '--out': `${fadeOut}`,
          aspectRatio: plane.ar,
        } as CSSProperties
      }
    >
      {/* Blur-up plate: the inline 24px WebP paints instantly, the real photo
          fades over it. Without a photo this is the Sparky skeleton. */}
      <div
        className={`moments-shot-skeleton${hasImage ? '' : ' skeleton-shimmer'}`}
        style={hasImage ? { backgroundImage: `url("${image?.lqip}")` } : undefined}
        aria-hidden="true"
      >
        {!hasImage && (
          <img
            src="/empty/sparky-empty.svg"
            alt=""
            draggable={false}
            className="moments-shot-empty"
          />
        )}
      </div>

      {showPhoto && image && (
        <picture>
          <source type="image/avif" srcSet={image.avifSrcset} sizes={SHOT_SIZES} />
          <source type="image/webp" srcSet={image.webpSrcset} sizes={SHOT_SIZES} />
          <img
            src={image.webp}
            alt=""
            width={image.width}
            height={image.height}
            sizes={SHOT_SIZES}
            loading={index < 4 ? 'eager' : 'lazy'}
            fetchPriority={index === 0 ? 'high' : undefined}
            decoding="async"
            draggable={false}
            ref={imgRef}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            className={`moments-shot-photo${loaded ? ' is-loaded' : ''}`}
          />
        </picture>
      )}
    </div>
  );
}

function RecapPanel({ videoIds }: { videoIds: string[] }) {
  const [index, setIndex] = useState(0);
  const videoId = videoIds[index];

  return (
    <section className="moments-recap" id="moments-top" role="tabpanel" aria-label="Rekap acara">
      <div className="moments-recap-inner">
        <p className="moments-recap-eyebrow">Integrated Career Day 2026</p>
        <h1 className="moments-recap-title" aria-label="Rekap">
          <span className="moments-outline" aria-hidden="true">
            Rekap
          </span>
          <span className="moments-fill" aria-hidden="true">
            Rekap
          </span>
        </h1>
        <BackLink />
        <div className={cn('moments-recap-frames reveal-items', !videoId && 'is-placeholder')}>
          {videoId ? (
            <div className="moments-recap-frame">
              <iframe
                key={videoId}
                src={`https://www.youtube-nocookie.com/embed/${videoId}?rel=0`}
                title="Video rekap Integrated Career Day 2026"
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
          ) : (
            [0, 1].map((slot) => (
              <div
                key={slot}
                className="moments-recap-frame moments-recap-placeholder skeleton-shimmer"
              >
                <span>Video rekap {slot + 1}</span>
              </div>
            ))
          )}
        </div>

        {videoIds.length > 1 && (
          <div className="moments-recap-controls">
            <button
              type="button"
              onClick={() => setIndex((current) => Math.max(0, current - 1))}
              disabled={index === 0}
              aria-label="Video sebelumnya"
            >
              &larr; Sebelumnya
            </button>
            <span>
              {index + 1} / {videoIds.length}
            </span>
            <button
              type="button"
              onClick={() => setIndex((current) => Math.min(videoIds.length - 1, current + 1))}
              disabled={index === videoIds.length - 1}
              aria-label="Video berikutnya"
            >
              Berikutnya &rarr;
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

export default function MomentsGallery({
  days,
  recapVideoIds,
}: {
  days: GalleryDay[];
  recapVideoIds: string[];
}) {
  const [tab, setTab] = useState<TabId>('d1');

  // /gallery?day=2 opens on day 2 (static output, so read the query here).
  useEffect(() => {
    const day = new URLSearchParams(window.location.search).get('day');
    if (day === '1' || day === '2') setTab(`d${day}` as TabId);
  }, []);
  const [run, setRun] = useState(0);
  const [burst, setBurst] = useState(0);
  const [ended, setEnded] = useState(false);
  // Which planes keep their <img> mounted. Starts at the first screenful so the
  // server render and the first client paint agree.
  const [shotWindow, setShotWindow] = useState<PlaneWindow>({ first: 0, last: 9 });
  // Which planes accept a click right now (max four, nearest first).
  const [interactive, setInteractive] = useState<number[]>([]);
  // Tab switches lock the switchers for the 200ms beat so clicks can't stack.
  const [switching, setSwitching] = useState(false);
  const [lightbox, setLightbox] = useState<{ image: GalleryImage; index: number } | null>(null);
  const lightboxImgRef = useRef<HTMLImageElement>(null);
  // The wheel handler lives outside React state; this keeps it inert while the
  // focused photo is open so the corridor never moves behind the overlay.
  const lightboxOpenRef = useRef(false);
  // Guards the rewind choreography against double clicks while it plays.
  const rewindingRef = useRef(false);
  const tabsRef = useRef<HTMLElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const day = days.find((item) => item.id === tab) ?? days[0];
  const total = day.images.length || EMPTY_SHOTS.length;

  /**
   * Focused photo via the View Transitions API: the clicked plane and the
   * lightbox image share `view-transition-name: moment-photo`, so the browser
   * morphs one into the other.
   *
   * The state change is wrapped in a guard + timeout: a backgrounded or
   * occluded tab can leave the transition's update callback unrun forever, and
   * the overlay must still open (or close) in that case.
   */
  const startTransition = (doc: ViewTransitionDocument, apply: () => void) => {
    let applied = false;
    const run = () => {
      if (applied) return;
      applied = true;
      apply();
    };
    const transition = doc.startViewTransition?.(run);
    window.setTimeout(run, 200);
    transition?.finished.finally(run);
  };

  /**
   * Only one element may own `view-transition-name: moment-photo` when a
   * transition starts, or the browser aborts it. A stale name on a plane (from
   * an interrupted close) would do exactly that, so clear them first.
   */
  const clearShotNames = () => {
    document.querySelectorAll<HTMLImageElement>('[data-moment-order] img').forEach((img) => {
      if (img.style.viewTransitionName) img.style.viewTransitionName = '';
    });
  };

  const openShot = (image: GalleryImage, el: HTMLElement) => {
    lightboxOpenRef.current = true;
    const doc = document as ViewTransitionDocument;
    const photo = el.querySelector('img');
    clearShotNames();
    const apply = () => {
      if (photo) photo.style.viewTransitionName = '';
      setLightbox({ image, index: image.order - 1 });
    };
    if (!photo || !canViewTransition(doc)) {
      apply();
      return;
    }
    photo.style.viewTransitionName = 'moment-photo';
    startTransition(doc, apply);
  };

  const closeShot = useCallback(() => {
    lightboxOpenRef.current = false;
    if (!lightbox) return;
    const doc = document as ViewTransitionDocument;
    clearShotNames();
    const source = document.querySelector<HTMLImageElement>(
      `[data-moment-order="${lightbox.index}"] img`,
    );
    const overlay = lightboxImgRef.current;
    if (overlay) overlay.style.viewTransitionName = 'none';
    if (!source || !canViewTransition(doc)) {
      setLightbox(null);
      return;
    }
    startTransition(doc, () => {
      // The old snapshot still has the lightbox name; give it to the plane.
      source.style.viewTransitionName = 'moment-photo';
      setLightbox(null);
    });
  }, [lightbox]);

  useEffect(() => {
    if (!lightbox) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeShot();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox, closeShot]);
  // Wheel/touch input drives the camera instead of page scroll. Progress is
  // eased toward a target, so the zoom keeps gliding after the gesture ends.
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return undefined;
    const copy = copyRef.current;
    const clampProgress = (value: number) => Math.min(1, Math.max(0, value));
    const state = { target: 0, current: 0 };
    let raf = 0;
    let shown = false;

    viewport.style.setProperty('--p', '0');
    if (copy) copy.inert = false;
    setEnded(false);
    setShotWindow({ first: 0, last: Math.min(9, total - 1) });

    const paint = () => {
      viewport.style.setProperty('--p', state.current.toFixed(4));
      if (copy) copy.inert = state.current > 0.18;
      const next = planeWindow(state.current, total);
      setShotWindow((prev) =>
        prev.first === next.first && prev.last === next.last ? prev : next,
      );
      const nextInteractive = pickInteractive(state.current, total);
      setInteractive((prev) =>
        prev.length === nextInteractive.length && prev.every((v, i) => v === nextInteractive[i])
          ? prev
          : nextInteractive,
      );
      if (state.current > 0.995 && !shown) {
        shown = true;
        setEnded(true);
      } else if (state.target < 0.98 && shown) {
        shown = false;
        setEnded(false);
      }
    };

    const tick = () => {
      raf = 0;
      state.current += (state.target - state.current) * 0.14;
      if (Math.abs(state.target - state.current) < 0.0005) state.current = state.target;
      paint();
      if (Math.abs(state.target - state.current) > 0.0005) raf = requestAnimationFrame(tick);
    };

    const wake = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const onWheel = (event: WheelEvent) => {
      if (lightboxOpenRef.current) return;
      event.preventDefault();
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
      state.target = clampProgress(state.target + event.deltaY * scale * ZOOM_SPEED);
      wake();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const down = event.key === 'ArrowDown' || event.key === 'PageDown' || event.key === ' ';
      const up = event.key === 'ArrowUp' || event.key === 'PageUp';
      if (!down && !up) return;
      if (
        event.target instanceof HTMLElement &&
        event.target.closest('button, a, input, textarea, select')
      ) {
        return;
      }
      event.preventDefault();
      state.target = clampProgress(state.target + (down ? 0.1 : -0.1));
      wake();
    };

    let touchY = 0;
    const onTouchStart = (event: TouchEvent) => {
      touchY = event.touches[0]?.clientY ?? 0;
    };
    const onTouchMove = (event: TouchEvent) => {
      if (lightboxOpenRef.current) return;
      const y = event.touches[0]?.clientY ?? touchY;
      const delta = touchY - y;
      touchY = y;
      if (!delta) return;
      if (event.cancelable) event.preventDefault();
      state.target = clampProgress(state.target + delta * 0.0026);
      wake();
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });

    // First paint outside a gesture: sets --p, the image window and the
    // clickable planes before anything moves.
    paint();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
    };
  }, [tab, run, total]);

  // The active pill glides between tabs. Measuring the active label keeps the
  // natural widths; the springy CSS transition lives in moments.css.
  useEffect(() => {
    const nav = tabsRef.current;
    const pill = pillRef.current;
    if (!nav || !pill) return undefined;
    const place = () => {
      const active = nav.querySelector<HTMLElement>('.moments-tab[aria-selected="true"]');
      if (!active) return;
      pill.style.width = `${active.offsetWidth}px`;
      pill.style.transform = `translateX(${active.offsetLeft}px)`;
      pill.style.opacity = '1';
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [tab]);

  /**
   * Title + planes descend into place. Planes are grouped by depth: the near
   * ones fall furthest and settle first, the deepest trail behind, which reads
   * as one parallax descent instead of every card moving in lockstep.
   */
  const dropIn = () => {
    const copy = copyRef.current;
    copy?.animate(
      [
        { translate: '0 -10vh', opacity: 0 },
        { translate: '0 0', opacity: 1 },
      ] as Keyframe[],
      { duration: 620, easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)', fill: 'backwards' },
    );

    // Recap has no tunnel planes: one panel drops as a single block.
    document.querySelector('.moments-recap')?.animate(
      [
        { translate: '0 -8vh', opacity: 0 },
        { translate: '0 0', opacity: 1 },
      ] as Keyframe[],
      { duration: 520, easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)', fill: 'backwards' },
    );

    for (const shot of document.querySelectorAll<HTMLElement>('.moments-shot')) {
      const z = Math.abs(Number.parseFloat(shot.style.getPropertyValue('--z')) || 0);
      const depth = Math.min(1, z / 6000);
      const factor = 1 - depth * 0.75;
      shot.animate(
        [{ translate: `0 ${(-26 * factor).toFixed(1)}vh` }, { translate: '0 0' }] as Keyframe[],
        {
          duration: 520 + depth * 380,
          delay: depth * 120,
          easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)',
          fill: 'backwards',
        },
      );
    }
  };

  /** Content leaves downward while the speed lines take over. */
  const leaveDown = () =>
    [
      ...document.querySelectorAll('.moments-copy'),
      ...document.querySelectorAll('.moments-shot'),
      ...document.querySelectorAll('.moments-recap'),
    ].map((element) =>
      element.animate(
        [{ translate: '0 0' }, { translate: '0 34vh' }] as Keyframe[],
        { duration: REWIND_HOLD_MS, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' },
      ),
    );

  /**
   * Day/recap switch uses the same beat as the rewind: current content falls
   * out, one 200ms lines-only beat, then the new content drops in by depth.
   */
  const switchTab = (next: TabId) => {
    if (next === tab || rewindingRef.current) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setTab(next);
      return;
    }

    rewindingRef.current = true;
    setSwitching(true);
    const leaving = leaveDown();
    setBurst((current) => current + 1);

    window.setTimeout(() => {
      setTab(next);
      // Release the guard here: the enter animation must never be the only
      // thing that clears it, or a paused frame leaves the tabs dead.
      rewindingRef.current = false;
      setSwitching(false);
      window.setTimeout(() => {
        // The nodes survive the switch; drop the exit fill before entering.
        leaving.forEach((animation) => animation.cancel());
        dropIn();
      }, 0);
    }, REWIND_HOLD_MS);
  };

  const restart = () => {
    if (rewindingRef.current) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const button = document.querySelector<HTMLElement>('.moments-top-link--end');

    if (reduce) {
      setEnded(false);
      setRun((current) => current + 1);
      return;
    }

    rewindingRef.current = true;

    // 1. The button leaves downward.
    button?.animate(
      [
        { translate: '0 0', opacity: 1 },
        { translate: '0 160%', opacity: 0 },
      ] as Keyframe[],
      { duration: 180, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' },
    );

    // 2. For REWIND_HOLD_MS only the vertical speed lines are on screen.
    setBurst((current) => current + 1);

    // 3. Then the corridor jumps back to the top and everything drops in.
    window.setTimeout(() => {
      setEnded(false);
      setRun((current) => current + 1);
      dropIn();
      rewindingRef.current = false;
    }, REWIND_HOLD_MS);
  };

  return (
    <>
      <nav className="moments-tabs" role="tablist" aria-label="Pilih galeri" ref={tabsRef}>
        <span className="moments-tab-pill" aria-hidden="true" ref={pillRef} />
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            className="moments-tab"
            aria-selected={tab === item.id}
            disabled={switching}
            onClick={() => switchTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* One persistent backdrop shared by the tunnel and the recap. Keeping it
          outside the tab conditional means switching only animates content —
          the canvas is never torn down and rebuilt by the virtual DOM. */}
      <div className="moments-backdrop" aria-hidden="true">
        <AsciiCloud className="moments-ascii" />
      </div>

      {tab === 'recap' ? (
        <RecapPanel videoIds={recapVideoIds} />
      ) : (
        <div className="moments-stage" id="moments-top">
          <div
            className="moments-viewport"
            role="tabpanel"
            aria-label={`Galeri hari ${day.label} November 2026`}
            ref={viewportRef}
          >
            {/* Vertical speed lines, only for the "Balik ke atas" burst. */}
            <SpeedLines burstKey={burst} />

            {/* Manga speed-lines: they bloom once the camera is moving and fade
                before the corridor ends, sitting behind every photo plane. */}
            <div className="moments-manga" aria-hidden="true" />

            <div className="moments-tunnel" aria-hidden="true">
              {(day.images.length ? day.images : EMPTY_SHOTS).map((image, index) => (
                <MomentShot
                  key={`${day.id}-${index}`}
                  plane={planeFor(index)}
                  index={index}
                  image={image ?? undefined}
                  active={index >= shotWindow.first && index <= shotWindow.last}
                  interactive={interactive.includes(index)}
                  held={index >= total - LAST_PLANES_HELD}
                  onOpen={openShot}
                />
              ))}
            </div>

            <div className="moments-copy" ref={copyRef}>
              <p className="moments-eyebrow">
                Integrated
                <br />
                Career Day 2026
              </p>
              <div className="moments-lockup">
                <div className="moments-title-block">
                  <h1 className="moments-title" aria-label="Moments">
                    <span className="moments-outline" aria-hidden="true">
                      Moments
                    </span>
                    <span className="moments-fill" aria-hidden="true">
                      Moments
                    </span>
                  </h1>
                  <p className="moments-coming">Coming soon</p>
                  <BackLink />
                </div>

                <div className="moments-date" role="group" aria-label="Pilih tanggal">
                  <span className="moments-date-month" aria-hidden="true">
                    Nov
                  </span>
                  <div className="moments-date-plate">
                    {days.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={cn('moments-date-num', tab === item.id && 'is-active')}
                        aria-pressed={tab === item.id}
                        aria-label={`Hari ${item.label} November 2026`}
                        disabled={switching}
                        onClick={() => switchTab(item.id)}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {ended && (
              <button
                type="button"
                className="moments-top-link moments-top-link--end"
                onClick={restart}
              >
                Balik ke atas
              </button>
            )}
          </div>
        </div>
      )}

      {lightbox && (
        <div
          className="moments-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`Foto momen ${lightbox.index + 1}`}
          onClick={closeShot}
        >
          <img
            ref={lightboxImgRef}
            src={lightbox.image.webp}
            alt=""
            width={lightbox.image.width}
            height={lightbox.image.height}
            onClick={(event) => event.stopPropagation()}
          />
          <button
            type="button"
            className="moments-lightbox-close"
            onClick={closeShot}
            aria-label="Tutup foto"
            autoFocus
          >
            &times;
          </button>
        </div>
      )}
    </>
  );
}
