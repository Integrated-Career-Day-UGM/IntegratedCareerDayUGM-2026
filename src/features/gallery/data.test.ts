import { describe, expect, it } from 'vitest';
import { getGalleryDays } from './data';

/**
 * The tunnel reads these strings straight into <source srcSet>, and its plane
 * count comes from `images.length`. A malformed manifest would render fewer
 * planes rather than throw, so assert the shape.
 */
describe('gallery manifest', () => {
  const days = getGalleryDays();

  it('keeps both event days, each with photos', () => {
    expect(days.map((day) => day.id)).toEqual(['d1', 'd2']);
    for (const day of days) expect(day.images.length).toBeGreaterThan(0);
  });

  it('gives every photo both formats, two widths and an inline placeholder', () => {
    for (const day of days) {
      const dir = `/moments/day-${day.id.slice(1)}/`;
      for (const image of day.images) {
        expect(image.width).toBeGreaterThan(0);
        expect(image.height).toBeGreaterThan(0);
        expect(image.lqip.startsWith('data:image/webp;base64,')).toBe(true);
        expect(image.webp.startsWith(dir)).toBe(true);
        expect(image.avif.startsWith(dir)).toBe(true);

        // Descriptors must be the real rendered widths (a portrait 1600 variant
        // is 1067 wide), ascending, and end at the declared intrinsic width.
        for (const srcset of [image.webpSrcset, image.avifSrcset]) {
          const widths = srcset.split(', ').map((entry) => Number(entry.match(/ (\d+)w$/)?.[1]));
          expect(widths).toHaveLength(2);
          expect(widths[0]).toBeLessThan(widths[1]);
          expect(widths[1]).toBe(image.width);
        }
      }
    }
  });
});
