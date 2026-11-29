import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Star } from 'lucide-react';

/**
 * Job Matcher entry point. Decoupled from the map: it only broadcasts the
 * open event. Magic offset-path border + a yellow ball around the white star,
 * with a desktop hover shimmer.
 *
 * A one-shot hint bubble opens for 2s after mount (so the entry point is
 * discoverable) and closes on the first pointer/key/wheel interaction.
 */
export default function MatchingTrigger() {
  const [hint, setHint] = useState(true);

  useEffect(() => {
    if (!hint) return;
    const timer = window.setTimeout(() => setHint(false), 2000);
    const hide = () => setHint(false);
    window.addEventListener('pointerdown', hide);
    window.addEventListener('keydown', hide);
    window.addEventListener('wheel', hide, { passive: true });
    window.addEventListener('touchstart', hide, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', hide);
      window.removeEventListener('keydown', hide);
      window.removeEventListener('wheel', hide);
      window.removeEventListener('touchstart', hide);
    };
  }, [hint]);

  const open = () => {
    window.dispatchEvent(new CustomEvent('icd:open-matching'));
  };

  return (
    <div className="relative inline-flex h-full">
      <button
        type="button"
        onClick={open}
        className="group relative inline-flex h-full min-h-9 items-center gap-2 rounded-full border border-[#34343a] bg-[#1c1c20] py-1 pl-1 pr-3 font-heading text-[0.75rem] font-bold text-white transition-colors hover:border-[#4a4a52] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-pink)] lg:min-h-10 lg:pr-4"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-px rounded-[inherit] border-2 border-transparent [mask-clip:padding-box,border-box] [mask-composite:intersect] [mask-image:linear-gradient(transparent,transparent),linear-gradient(#000,#000)]"
        >
          <motion.span
            className="absolute aspect-square bg-linear-to-r from-transparent via-[#f5c518] to-[#f5c518]"
            animate={{ offsetDistance: ['0%', '100%'] }}
            style={{ width: 20, offsetPath: 'rect(0 auto auto 0 round 20px)' }}
            transition={{ repeat: Number.POSITIVE_INFINITY, duration: 5, ease: 'linear' }}
          />
        </span>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-full"
        >
          <span className="matching-shimmer absolute inset-y-0 left-0 w-1/3 bg-linear-to-r from-transparent via-white/20 to-transparent" />
        </span>
        <span className="relative flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#f5c518]">
          <Star size={14} strokeWidth={0} fill="currentColor" className="text-white" />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-white/70 to-transparent transition-transform duration-500 ease-out group-hover:translate-x-full"
          />
        </span>
        <span className="inline">Job Matcher</span>
      </button>

      {hint && (
        <span className="info-enter pointer-events-none absolute top-full left-0 z-30 mt-2 origin-top-left rounded-[2px] border border-line bg-[#141416] px-2 py-1 font-heading text-[0.625rem] font-bold uppercase tracking-[0.08em] whitespace-nowrap text-white shadow-surface-3 max-md:scale-[0.9]">
          Coba AI Job Matcher
        </span>
      )}
    </div>
  );
}
