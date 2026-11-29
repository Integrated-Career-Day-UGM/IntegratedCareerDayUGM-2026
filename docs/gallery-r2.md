# Gallery (Moments) images on Cloudflare R2

The gallery page (`/gallery`) reads twenty photos per day from a public R2 base URL.
Nothing is uploaded to Vercel. Until the bucket is filled the page shows skeleton
placeholders (the image elements are intentionally paused).

## Bucket layout

```
moments/day-1/01.webp
moments/day-1/02.webp
...
moments/day-1/10.webp
moments/day-2/01.webp
...
moments/day-2/10.webp
```

- One folder per event day, files named `01`–`20` (zero-padded).
- Keep the count at twenty per day; `src/features/gallery/data.ts` generates
  exactly twenty URLs per day.
- Export WebP, long edge ~1600px, quality ~80. The tunnel displays them at
  roughly 400–500px, so larger files only cost bandwidth.
- Rounded corners and shadows are CSS; upload plain rectangular photos.

## Upload

Reuse the `r2-icd` rclone remote from [r2-sync.md](./r2-sync.md) and point it at
the gallery prefix (the bucket may be the same posters bucket):

```powershell
rclone copy ".\gallery-source\day-1" r2-icd:icd-posters/moments/day-1 `
  --progress --transfers 8 --s3-no-check-bucket `
  --header-upload "Cache-Control:public, max-age=31536000, immutable"

rclone copy ".\gallery-source\day-2" r2-icd:icd-posters/moments/day-2 `
  --progress --transfers 8 --s3-no-check-bucket `
  --header-upload "Cache-Control:public, max-age=31536000, immutable"
```

## Wire it up

Set `R2_PUBLIC_BASE_URL` (already in `.env.example`) to the public bucket
subdomain, e.g.:

```
R2_PUBLIC_BASE_URL=https://posters.icdugm26.app
```

The page only needs the base URL; it appends `moments/day-1/01.webp`, etc. If the
value is unset, the URLs resolve against the site origin (`/moments/day-1/01.webp`),
which stays skeleton until real files exist.

`PUBLIC_FEATURED_VIDEO_ID` is the YouTube ID for the Rekap tab. Separate multiple
IDs with commas to turn on the prev/next carousel. Leave it empty until the recap
is published; the tab then shows two skeleton cards.
