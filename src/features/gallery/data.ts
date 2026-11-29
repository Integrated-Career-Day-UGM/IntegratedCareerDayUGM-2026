// Gallery (Moments) content. Images are decoupled from the app: when
// R2_PUBLIC_BASE_URL is set the page points at the bucket, otherwise it uses
// the same keys on the site origin. See docs/gallery-r2.md for the layout.
// The page currently renders skeletons only; photos render once R2 is filled.

export type GalleryImage = {
  src: string;
  alt: string;
};

export type GalleryDay = {
  id: 'd1' | 'd2';
  /** Day-of-month shown in the Nov date switch. */
  label: string;
  date: string;
  images: GalleryImage[];
};

const IMAGES_PER_DAY = 20;

const dayKey = (day: 'd1' | 'd2', index: number) =>
  `moments/${day === 'd1' ? 'day-1' : 'day-2'}/${String(index + 1).padStart(2, '0')}.webp`;

export function getGalleryDays(baseUrl?: string): GalleryDay[] {
  const base = baseUrl?.replace(/\/+$/, '');

  const build = (id: 'd1' | 'd2', label: string, date: string): GalleryDay => ({
    id,
    label,
    date,
    images: Array.from({ length: IMAGES_PER_DAY }, (_, index) => ({
      src: base ? `${base}/${dayKey(id, index)}` : `/${dayKey(id, index)}`,
      alt: `Momen Integrated Career Day 2026 hari ${label}, foto ${index + 1}`,
    })),
  });

  return [build('d1', '28', '2026-11-28'), build('d2', '29', '2026-11-29')];
}
