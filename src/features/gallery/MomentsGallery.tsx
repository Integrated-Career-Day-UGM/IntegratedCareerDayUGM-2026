'use client';

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { cn } from '../../lib/utils/cn';
import type { GalleryDay } from './data';
import AsciiCloud from './AsciiCloud';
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

const PLANES = [
  ...COLLAGE,
  ...Array.from({ length: 15 }, (_, index) => ({
    ...DEEP_SPOTS[index % DEEP_SPOTS.length],
    z: -450 - index * 280,
    ar: 3 / 2,
    rot: index % 2 ? 1.5 : -1.5,
  })),
];

/**
 * Planes are revealed five at a time. Each batch starts invisible and fades in
 * once the camera has travelled far enough that it enters from deep in the
 * corridor, so the page mounts with the five collage cards only.
 */
const BATCH_SIZE = 5;
const BATCH_START = [-0.05, 0.03, 0.28, 0.53];

/** Back to the map. Lives inside the title block (desktop) and the recap panel. */
function BackLink() {
  return (
    <a className="moments-back" href="/map" aria-label="Kembali ke peta">
      Back
    </a>
  );
}

function MomentShot({ plane, index }: { plane: (typeof PLANES)[number]; index: number }) {
  // The camera plane sits at z = 1200px; start fading a card out once it is
  // ~900px out so near planes never balloon across the whole viewport.
  const fadeOutAt = Math.min(1, (900 - plane.z) / 5600);
  return (
    <div
      className="moments-shot"
      style={
        {
          '--x': `${plane.x}%`,
          '--y': `${plane.y}%`,
          '--w': `${plane.w}%`,
          '--z': `${plane.z}px`,
          '--rot': `${plane.rot}deg`,
          '--in': `${BATCH_START[Math.floor(index / BATCH_SIZE)] ?? 1}`,
          '--out': `${fadeOutAt}`,
          aspectRatio: plane.ar,
        } as CSSProperties
      }
    >
      {/* Photos are wired to R2 but paused for now: the shared Sparky empty art
          stands in for every frame. */}
      <div className="moments-shot-skeleton skeleton-shimmer" aria-hidden="true">
        <img
          src="/empty/sparky-empty.svg"
          alt=""
          draggable={false}
          className="moments-shot-empty"
        />
      </div>
    </div>
  );
}

function RecapPanel({ videoIds }: { videoIds: string[] }) {
  const [index, setIndex] = useState(0);
  const videoId = videoIds[index];

  return (
    <section className="moments-recap" id="moments-top" role="tabpanel" aria-label="Rekap acara">
      <div className="moments-recap-bg" aria-hidden="true">
        <AsciiCloud />
      </div>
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
  const [run, setRun] = useState(0);
  const [ended, setEnded] = useState(false);
  const tabsRef = useRef<HTMLElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const day = days.find((item) => item.id === tab) ?? days[0];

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

    const paint = () => {
      viewport.style.setProperty('--p', state.current.toFixed(4));
      if (copy) copy.inert = state.current > 0.18;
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

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
    };
  }, [tab, run]);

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

  const restart = () => {
    setEnded(false);
    setRun((current) => current + 1);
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
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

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
            <div className="moments-sky" aria-hidden="true">
              <AsciiCloud className="moments-ascii" />
            </div>

            <div className="moments-tunnel" aria-hidden="true">
              {day.images.map((_, index) => (
                <MomentShot
                  key={`${day.id}-${index}`}
                  plane={PLANES[index % PLANES.length]}
                  index={index}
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
                        onClick={() => setTab(item.id)}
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
    </>
  );
}
