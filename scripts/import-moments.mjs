import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import sharp from 'sharp';

/**
 * Compress the Moments tunnel photos into repo-served derivatives.
 *
 * Originals stay outside the repo (hundreds of MB); only the WebP/AVIF set and
 * the manifest are committed, so the gallery needs no bucket and no runtime
 * image service.
 *
 * Usage:
 *   MOMENTS_SOURCE_DIR=.tmp/mementos-src node scripts/import-moments.mjs
 *
 * Output:
 *   public/moments/day-1/<order>-<hash8>-<width>.{avif,webp}
 *   src/data/ugm-icd-2026/moments.json
 */
const SOURCE_DIR = process.env.MOMENTS_SOURCE_DIR ?? '../../mementos';
const OUT_ROOT = 'public/moments';
const MANIFEST = 'src/data/ugm-icd-2026/moments.json';

// The tunnel's biggest plane is ~35% of the viewport and scales up to ~1.5x in
// perspective, so 1600px covers a 2x display without shipping camera originals.
const WIDTHS = [1600, 800];
const QUALITY = { avif: 55, webp: 80 };
const LQIP_WIDTH = 24;
const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.tif', '.tiff']);

// Folder names from the shoot map to the gallery day ids used by the site.
const DAYS = { day1: 'd1', day2: 'd2' };

const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true });
const hash8 = (buffer) => createHash('md5').update(buffer).digest('hex').slice(0, 8);

async function main() {
  if (!existsSync(SOURCE_DIR)) {
    console.error(`[moments] Source directory not found: ${SOURCE_DIR}`);
    process.exit(1);
  }

  const manifest = { generatedAt: new Date().toISOString(), days: {} };
  let totalBytes = 0;
  let totalFiles = 0;

  for (const [folder, dayId] of Object.entries(DAYS)) {
    const dir = join(SOURCE_DIR, folder);
    if (!existsSync(dir)) continue;

    const outDir = join(OUT_ROOT, `day-${dayId.slice(1)}`);
    // Rebuild day folders so removed photos don't leave orphan files.
    await rm(outDir, { recursive: true, force: true });
    await mkdir(outDir, { recursive: true });

    const files = (await readdir(dir))
      .filter((file) => IMAGE_EXTENSIONS.has(extname(file).toLowerCase()))
      .sort(natural);

    const images = [];
    let order = 0;

    for (const file of files) {
      order += 1;
      const base = String(order).padStart(2, '0');
      const source = join(dir, file);
      const image = sharp(source).rotate();
      const meta = await image.metadata();
      const width = meta.width ?? 0;
      const height = meta.height ?? 0;
      if (!width || !height) {
        console.warn(`[moments] skip (no dimensions): ${file}`);
        continue;
      }

      const entry = { order, width: 0, height: 0, lqip: '', variants: [] };

      for (const target of WIDTHS) {
        // Long edge, never upscaled. Computed from the metadata because
        // `metadata()` on a resize pipeline still reports the input size.
        const scale = Math.min(1, target / Math.max(width, height));
        const outWidth = Math.round(width * scale);
        const outHeight = Math.round(height * scale);
        const resized = image.clone().resize({ width: outWidth, withoutEnlargement: true });

        for (const format of ['avif', 'webp']) {
          const buffer = await resized
            .clone()
            .toFormat(format, { quality: QUALITY[format], effort: format === 'avif' ? 4 : 5 })
            .toBuffer();
          const name = `${base}-${hash8(buffer)}-${target}.${format}`;
          await writeFile(join(outDir, name), buffer);
          totalBytes += buffer.length;
          totalFiles += 1;
          if (target === WIDTHS[0]) {
            entry.width = outWidth;
            entry.height = outHeight;
          }
          entry.variants.push({
            format,
            width: outWidth,
            path: `/moments/day-${dayId.slice(1)}/${name}`,
          });
        }
      }

      const lqip = await image
        .clone()
        .resize({ width: LQIP_WIDTH })
        .webp({ quality: 40 })
        .toBuffer();
      entry.lqip = `data:image/webp;base64,${lqip.toString('base64')}`;

      images.push(entry);
      console.log(`  ${base} ${file} -> ${entry.width}x${entry.height}`);
    }

    manifest.days[dayId] = { images };
  }

  await writeFile(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);

  const mb = (bytes) => (bytes / 1024 / 1024).toFixed(2);
  console.log('');
  console.log(`[moments] ${totalFiles} files, ${mb(totalBytes)} MB total`);
  for (const [dayId, day] of Object.entries(manifest.days)) {
    console.log(`[moments] ${dayId}: ${day.images.length} photos`);
  }
  console.log(`[moments] Manifest → ${MANIFEST}`);
}

main().catch((err) => {
  console.error('[moments] Error:', err);
  process.exit(1);
});
