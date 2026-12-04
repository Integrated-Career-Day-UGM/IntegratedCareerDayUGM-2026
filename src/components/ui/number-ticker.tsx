import { useEffect, useRef, useState } from 'react';
import { useInView, useReducedMotion } from 'motion/react';
import { cn } from '../../lib/utils/cn';

/**
 * Counts up to `value` the first time it scrolls into view. Tabular figures so
 * the digits never shift the layout, and the final value is used as-is when
 * motion is reduced or the element never enters the viewport.
 */
export default function NumberTicker({
  value,
  duration = 1.2,
  locales = 'id-ID',
  prefix = '',
  suffix = '',
  className,
}: {
  value: number;
  duration?: number;
  locales?: string;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (!inView) return undefined;
    if (reduce) {
      setShown(value);
      return undefined;
    }
    let raf = 0;
    const started = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / (duration * 1000));
      const eased = 1 - (1 - t) ** 3;
      setShown(Math.round(value * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, value, duration, reduce]);

  return (
    <span ref={ref} className={cn('tabular-nums', className)}>
      {prefix}
      {new Intl.NumberFormat(locales).format(shown)}
      {suffix}
    </span>
  );
}
