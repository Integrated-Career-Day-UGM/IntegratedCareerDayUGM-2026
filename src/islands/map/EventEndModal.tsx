import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { flushSync } from 'react-dom';
import { X } from 'lucide-react';
import { booths, companies, ui } from '../../lib/data';
import { useMapStore } from '../../stores/mapStore';
import { DEV_TOOLS } from '../../lib/dev-tools';
import CompanyBentoGrid from '../../components/map/CompanyBentoGrid';
import PosterGalleryModal from '../../components/map/PosterGalleryModal';
import type { Company } from '../../types/map';
import CtaBar from '../../components/map/CtaBar';
import NumberTicker from '../../components/ui/number-ticker';

const PRIEGO = "'Priego-Bold', 'Priego', sans-serif";
const DEFAULT_DELAY = 400;
/** Enter: expo-out. Exit: ease-in and shorter — functional, no bounce. */
const EASE_IN: [number, number, number, number] = [0.4, 0, 1, 1];
const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

/**
 * Post-event notice on the map. It always opens on a page load (no storage
 * gate) a short beat after the intro, and leads straight into the poster grid
 * from the info tab so the openings stay reachable after the event.
 *
 * Chrome mirrors PosterGalleryModal on purpose: click-outside closes, Escape
 * closes, body scroll locks, same stroke and a smaller radius.
 */
export default function EventEndModal() {
  const [open, setOpen] = useState(false);
  const [posters, setPosters] = useState(false);
  const [galleryCompany, setGalleryCompany] = useState<Company | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [delay, setDelay] = useState(DEFAULT_DELAY);
  const reduce = useReducedMotion();
  const total = ui.info.attendance?.overall.total ?? 0;

  useEffect(() => {
    let timer = 0;
    const show = () => {
      timer = window.setTimeout(() => setOpen(true), delay);
    };
    const win = window as Window & { __icdSplashDone?: boolean };
    if (win.__icdSplashDone) show();
    else window.addEventListener('icd:splash-done', show, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('icd:splash-done', show);
    };
  }, [delay]);

  // Tell the chrome the modal owns the screen: the tooltip tour waits for it.
  const announced = useRef(false);
  useEffect(() => {
    const root = document.documentElement;
    if (open) {
      root.dataset.icdModal = '1';
      announced.current = true;
      window.dispatchEvent(new Event('icd:modal-open'));
    } else {
      delete root.dataset.icdModal;
      if (announced.current) window.dispatchEvent(new Event('icd:modal-closed'));
    }
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  /**
   * The grid cell morphs into the poster gallery: both cards share the
   * `icd-modal` view-transition name, so the container grows from the modal's
   * box into the gallery's. flushSync keeps React's commit inside the
   * transition callback, or the browser snapshots the old tree twice.
   */
  const openCompany = (company: Company) => {
    type VTDocument = Document & { startViewTransition?: (callback: () => void) => unknown };
    const doc = document as VTDocument;
    const card = cardRef.current;
    if (!doc.startViewTransition || reduce) {
      setGalleryCompany(company);
      return;
    }
    if (card) card.style.viewTransitionName = 'icd-modal';
    doc.startViewTransition(() => {
      flushSync(() => setGalleryCompany(company));
      if (card) card.style.viewTransitionName = '';
    });
  };

  return (
    <>
      <AnimatePresence>
        {open && (
        <motion.div
          key="icd-end-modal"
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 p-2 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="icd-end-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.14, ease: EASE_IN } }}
          transition={{ duration: reduce ? 0 : 0.16, ease: EASE_IN }}
          onClick={() => setOpen(false)}
        >
          <motion.div
            ref={cardRef}
            initial={{ y: reduce ? 0 : 28, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{
              y: reduce ? 0 : 18,
              opacity: 0,
              transition: { duration: reduce ? 0 : 0.14, ease: EASE_IN },
            }}
            transition={{ duration: reduce ? 0 : 0.26, ease: EASE_OUT }}
            className="relative max-h-[calc(100dvh-1rem)] w-full max-w-[560px] overflow-y-auto rounded-[10px] border-2 border-[#3d3d45] bg-[#141416] p-5 text-white"
            style={{
              fontFamily: PRIEGO,
              fontWeight: 700,
              // Opaque, many-stop ramp: banding is invisible without alpha.
              background:
                'linear-gradient(135deg, #1d2b26 0%, #1b2722 10%, #19231f 20%, #17201c 30%, #161d19 40%, #151a17 50%, #141816 60%, #141715 70%, #141614 80%, #141416 90%, #141416 100%)',
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup"
              className="absolute right-3 top-3 z-20 flex size-11 items-center justify-center rounded-[10px] border border-white/15 bg-black/75 text-white transition-colors hover:bg-[#26262b]"
            >
              <X size={18} strokeWidth={2.2} />
            </button>

            {posters ? (
              <div>
                <div className="mb-4 mt-1 flex items-center gap-3 pr-14">
                  <button
                    type="button"
                    onClick={() => setPosters(false)}
                    className="shrink-0 rounded-[6px] border border-line px-3 py-2 text-[11px] leading-none text-[#a1a1aa] transition-colors hover:border-[#4a4a52] hover:text-white"
                  >
                    Kembali
                  </button>
                  <h2 className="truncate text-[15px] text-white">Poster lowongan</h2>
                </div>
                <CompanyBentoGrid companies={companies} stagger onOpenCompany={openCompany} />
              </div>
            ) : (
              <div className="flex flex-col items-center px-1 pb-1 pt-3 text-center">
                <img
                  src="/empty/sparky-sad.svg"
                  alt=""
                  width={124}
                  height={119}
                  className="mb-4 h-[104px] w-auto"
                  draggable={false}
                />
                <p
                  id="icd-end-title"
                  className="text-[0.625rem] font-semibold uppercase tracking-[0.24em] text-[#38A88E]"
                >
                  Sampai jumpa
                </p>
                <p className="mt-2 max-w-[30ch] text-[1.25rem] leading-[1.12] font-extrabold uppercase tracking-[0.01em] text-white">
                  Integrated Career Day
                  <br />
                  will return in 2027
                </p>
                <p className="mt-5 text-[14px] leading-snug text-white/60">Terima kasih</p>
                <p className="mt-1 flex items-baseline justify-center gap-1.5">
                  <NumberTicker
                    value={total}
                    className="font-heading text-[26px] font-bold text-white"
                  />
                  <span className="font-heading text-[14px] font-semibold text-white/80">
                    pengunjung
                  </span>
                </p>
                <div className="mt-5 flex w-full max-w-[320px] flex-col gap-2 px-1">
                  <CtaBar
                    label="Poster perusahaan"
                    tone="green"
                    onClick={() => setPosters(true)}
                  />
                  <CtaBar href="/gallery" target="_self" tone="green" label="Dokumentasi Event" />
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
        )}
      </AnimatePresence>

      {galleryCompany && (
        <PosterGalleryModal
          items={galleryCompany.posters ?? []}
          company={galleryCompany}
          index={0}
          transitionName="icd-modal"
          onOpenBooth={() => {
            const booth = booths.find((item) => item.companyId === galleryCompany.id);
            setGalleryCompany(null);
            if (booth) useMapStore.getState().selectBooth(booth.id);
          }}
          onClose={() => setGalleryCompany(null)}
        />
      )}
      {DEV_TOOLS && (
        <div className="fixed bottom-3 left-3 z-[220] w-[212px] rounded-[8px] border border-line bg-[#101014]/95 p-2.5 text-[11px] text-white shadow-surface-3">
          <div className="mb-1.5 font-semibold text-[#a1a1aa]">End modal timing</div>
          <input
            type="range"
            min={0}
            max={3000}
            step={100}
            value={delay}
            onChange={(event) => setDelay(Number(event.target.value))}
            className="w-full accent-[var(--accent-pink)]"
            aria-label="Delay sebelum modal muncul (ms)"
          />
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="tabular-nums text-[#d4d4d8]">{delay} ms</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="rounded border border-line px-1.5 py-0.5 transition-colors hover:text-white"
              >
                Buka
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded border border-line px-1.5 py-0.5 transition-colors hover:text-white"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
