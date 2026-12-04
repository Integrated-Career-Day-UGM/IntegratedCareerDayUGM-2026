# Gallery (Moments) photos

The `/gallery` tunnel is served entirely from the site origin — no bucket. Only
compressed derivatives are committed; camera originals stay outside the repo.

## What lives in the repo

```
public/moments/day-1/<order>-<hash8>-1600.{avif,webp}
public/moments/day-1/<order>-<hash8>-800.{avif,webp}
src/data/ugm-icd-2026/moments.json
```

- `order` is the natural sort position of the source file (`01`, `02`, …).
- `hash8` is the first 8 chars of the MD5 of the encoded bytes, so filenames are
  content-addressed. `vercel.json` marks `/moments/*` as immutable for a year.
- `moments.json` carries the variants, intrinsic width/height, and a 24px inline
  WebP (`lqip`) used as the blur-up plate.
- Day 2 has no photos yet: `getGalleryDays()` returns an empty list and the
  component renders the Sparky skeleton corridor instead.

## Regenerating

Originals are large (hundreds of MB), so copy the shoot into the repo's
gitignored `.tmp/` first (the dev container only sees the repo):

```powershell
robocopy "E:\GRINDING\Integrated Career Day\mementos\day1" ".tmp\mementos-src\day1" /E
```

Then, inside the container:

```powershell
docker compose -f docker-compose.dev.yaml exec -T app bash -c `
  "MOMENTS_SOURCE_DIR=.tmp/mementos-src bun scripts/import-moments.mjs"
```

Output settings (`scripts/import-moments.mjs`):

| Variant | Format | Quality | Long edge |
|---|---|---|---|
| large | AVIF | 55 | 1600 px |
| large | WebP | 80 | 1600 px |
| small | AVIF | 60 | 800 px |
| small | WebP | 82 | 800 px |

Current set: 52 photos (24 on day 1, 28 on day 2) → 208 files, ~18 MB. Never
upscaled; EXIF is stripped and orientation applied.

The day folder is deleted and rebuilt on each run, so removed photos leave no
orphans. `moments.json` is rewritten in the same pass.

## How the page uses it

`MomentsGallery` renders a `<picture>` per plane: AVIF source, WebP source, then
an `<img>` with explicit `width`/`height`, `sizes="(max-width: 767px) 88vw, 40vw"`,
`loading="lazy"` for planes past the first four and `fetchpriority="high"` on the
first. The inline LQIP paints immediately and the photo fades in on decode.

If a photo is missing or fails to load, that plane falls back to the Sparky
empty art — the same state used for a day without photos.
