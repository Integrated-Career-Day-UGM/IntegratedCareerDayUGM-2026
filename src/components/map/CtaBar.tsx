import { ArrowUpRight, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

interface CtaBarProps {
  /** External link — renders an <a>. Omit for a <button> wired to onClick. */
  href?: string;
  label: string;
  onClick?: () => void;
  /** Slab glyph; defaults to the outbound arrow. */
  icon?: LucideIcon;
  /** Hug the label instead of filling the row (registration pair). */
  fit?: boolean;
  /** Link target for href CTAs. Defaults to a new tab. */
  target?: '_blank' | '_self';
  /** Hover wipe colour; the slab itself stays white. */
  tone?: 'pink' | 'green';
}

const slabClass =
  'cta-bar group relative flex min-h-9 items-center gap-2 overflow-hidden bg-white pl-2 pr-3 text-black transition-transform duration-150 focus-visible:bg-[var(--accent-pink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black active:scale-[0.99]';

/**
 * White slab CTA shared by the booth and walk-in detail cards. Markup is
 * identical to the original inline BoothDetail CTA (same classes, same
 * cta-fill/cta-content structure) — extracting it changed nothing visually.
 */
export default function CtaBar({
  href,
  label,
  onClick,
  icon: Icon = ArrowUpRight,
  fit = false,
  target = '_blank',
  tone = 'pink',
}: CtaBarProps) {
  const classes = cn(slabClass, fit ? 'w-auto min-w-0' : 'w-full');

  const inner = (
    <>
      <span
        aria-hidden="true"
        className="cta-fill pointer-events-none absolute inset-0"
        style={{ backgroundColor: tone === 'green' ? '#38A88E' : 'var(--accent-pink)' }}
      />
      <Icon size={14} strokeWidth={2.4} className="cta-content relative z-10 shrink-0" />
      <span className="cta-content relative z-10 font-heading text-[13px] leading-none font-bold tracking-[-0.1px]">
        {label}
      </span>
    </>
  );
  if (href) {
    return (
      <a
        href={href}
        target={target}
        rel="noreferrer"
        onClick={onClick}
        className={classes}
      >
        {inner}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} className={classes}>
      {inner}
    </button>
  );
}
