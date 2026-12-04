# Integrated Career Day 2026

[![CI](https://img.shields.io/github/actions/workflow/status/Integrated-Career-Day-UGM/IntegratedCareerDayUGM-2026/ci.yml?style=flat-square&label=ci)](https://github.com/Integrated-Career-Day-UGM/IntegratedCareerDayUGM-2026/actions/workflows/ci.yml)
[![Last commit](https://img.shields.io/github/last-commit/Integrated-Career-Day-UGM/IntegratedCareerDayUGM-2026?style=flat-square)](https://github.com/Integrated-Career-Day-UGM/IntegratedCareerDayUGM-2026/commits)
[![Release](https://img.shields.io/github/v/release/Integrated-Career-Day-UGM/IntegratedCareerDayUGM-2026?style=flat-square&label=release)](https://github.com/Integrated-Career-Day-UGM/IntegratedCareerDayUGM-2026/releases)

![Astro](https://img.shields.io/badge/Astro-5-BC52EE?style=flat-square&logo=astro&logoColor=white)
![React](https://img.shields.io/badge/React-Islands-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Zustand](https://img.shields.io/badge/Zustand-433E38?style=flat-square)
![Motion](https://img.shields.io/badge/Motion-005ff9?style=flat-square)
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=flat-square&logo=vitest&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-2EAD33?style=flat-square&logo=playwright&logoColor=white)
![ESLint](https://img.shields.io/badge/ESLint-4B32C3?style=flat-square&logo=eslint&logoColor=white)
![Bun](https://img.shields.io/badge/Bun-000000?style=flat-square&logo=bun&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)

Static, read-only site for **UGM Integrated Career Days** at GIK UGM: an interactive
venue map, day schedules, walk-in interviews, company openings, poster galleries, and
a "Moments" photo tunnel. Everything is generated from YAML/JSON in the repo — no
backend, no runtime database.

---

## Quick start

Requires Docker and Node 22 (`.nvmrc`). Bun is the only package manager (`bun.lock`).

```bash
git clone https://github.com/Integrated-Career-Day-UGM/IntegratedCareerDayUGM-2026.git
cd IntegratedCareerDayUGM-2026
cp .env.example .env          # PUBLIC_APP_URL is the only required value
docker compose -f docker-compose.dev.yaml up   # http://localhost:4321
```

Everything runs **inside the container** (see `AGENTS.md`); the host only gets source
edits.

```bash
docker compose -f docker-compose.dev.yaml exec app bun run typecheck
docker compose -f docker-compose.dev.yaml exec app bun run lint
docker compose -f docker-compose.dev.yaml exec app bun run test
docker compose -f docker-compose.dev.yaml exec app bun run build
```

| Script | Purpose |
| --- | --- |
| `dev` | Astro dev server (clears the Vite dep cache first) |
| `build` | `sync:data` → `astro build` → strip dev-only bundles |
| `sync:data` | Regenerate runtime JSON from `LO_data/*.yaml` |
| `import:moments` | Compress gallery photos into `public/moments/` |
| `compress:posters` | Compress company posters into `public/posters/companies/` |
| `r2:prepare` | Hash + stage full-size originals for R2 upload |
| `sync:posters` | Fill `posterUrl` from local poster files |
| `typecheck` / `lint` / `check` | `tsc` / ESLint / `astro check` |
| `test` / `test:e2e` | Vitest / Playwright |

---

## Project structure

```text
.
├─ src/
│  ├─ pages/                 # routing only: map, gallery, index, 404, 500, robots
│  ├─ layouts/               # BaseLayout (head, fonts, meta)
│  ├─ views/landing/         # landing composition (scaffolded)
│  ├─ features/
│  │  ├─ gallery/            # Moments tunnel (photos, speed lines, lightbox)
│  │  └─ {sponsors,schedule,registration,faq,companies,...}
│  ├─ islands/
│  │  ├─ map/                # MapSidebar, MobileBottomSheet, MapLibreMap, BoothDetail,
│  │  │                      # TrackSwitcher, RegisterLinks, EventEndModal, AlurDaftarModal
│  │  └─ matching/           # Job Matcher
│  ├─ components/
│  │  ├─ map/                # poster folders, gallery modal, CTA bar, KPI tiles
│  │  └─ ui/                 # primitives (tooltip, tabs, number ticker, …)
│  ├─ data/ugm-icd-2026/
│  │  ├─ LO_data/*.yaml      # SOURCE: booths, openings, sessions, walk-in
│  │  └─ *.json              # GENERATED: companies, career-fair, sessions, moments…
│  ├─ lib/                   # data access, telemetry, map helpers
│  ├─ stores/                # Zustand (mapStore, persisted bookmarks)
│  └─ styles/                # tokens + global CSS
├─ public/                   # fonts, map art, posters, moments, empty states
├─ scripts/                  # data sync + image pipelines (bun/node)
├─ docs/                     # product, R2 sync, gallery, ADRs
├─ docker-compose.dev.yaml   # dev container
└─ astro.config.mjs · tsconfig.json · vitest.config.ts · playwright.config.ts
```

---

## Ingestion pipeline

Content is authored as YAML, compiled to JSON at build time, then read statically by
the islands. Images follow the same rule: pre-compressed into `public/`, originals
stay outside the repo.

```mermaid
flowchart LR
  subgraph Content
    Y["LO_data/*.yaml<br/>booths · openings · sessions · walk-in"]
    S["bun run sync:data"]
    J["companies.json · career-fair.json<br/>walk-in-sessions.json · stage-sessions.json"]
    Y --> S --> J
  end

  subgraph Display assets
    P["company poster files"]
    IP["compress:posters"]
    W["public/posters/companies/*.webp<br/>+ company-posters.json"]
    P --> IP --> W

    M["mementos/day1 · day2"]
    IM["import:moments"]
    G["public/moments/day-*/*.avif|webp<br/>+ moments.json"]
    M --> IM --> G
  end

  subgraph Originals["Originals (downloads)"]
    R2P["prepare-r2-posters"]
    T[".tmp/r2-staging/orig/#lt;companyId#gt;"]
    R["Cloudflare R2<br/>posters.icdugm26.app"]
    R2P --> T --> R
  end

  J --> D["src/lib/data.ts"]
  W --> D
  G --> GD["gallery page"]
  D --> UI["map · info · openings · KPI"]
```

- **Source of truth** for schedule/companies is `src/data/ugm-icd-2026/LO_data/`.
  Run `sync:data` after editing; `build` runs it automatically.
- **Posters**: compressed WebP/AVIF are committed under `public/` and served by
  Vercel. Full-resolution originals are served from R2 (content-addressed keys).
- **Gallery**: 52 photos → 208 AVIF/WebP files (~18 MB), committed; no bucket.

---

## Job Matcher pipeline

A 12-question quiz ("Coba AI Job Matcher") ranks the 96 listed roles **in the browser**.
The corpus and the scorer are dynamically imported, so the map never pays for them.

```mermaid
flowchart LR
  Q["12 questions<br/>profile + interests"] --> A["Answers"]
  A --> C["buildCandidate()<br/>axes: tech · data · biz · ops · people · create"]
  C --> S["recommend(answers, corpus)<br/>eligibility .35 · major .25 · interest .25 · fit .15"]
  S --> P["penalties + blocking rules<br/>campus · level · stage · location · type"]
  P --> D["data-quality factor<br/>poster 1.0 · web 0.9 · inferred 0.6"]
  D --> R["top 3 roles + confidence<br/>data .30 · coverage .20 · margin .30 · clarity .20"]
```

- **Corpus** — `src/data/icd-matching.json`: 12 questions, 14 majors with a related-major
  map, 96 roles, and every weight in `params`.
- **Scoring** — `src/lib/matching/scorer.ts`: weighted aspects, gap penalties, hard
  blocking rules, then a high/medium/low confidence per card.
- **Lazy** — `loadCorpus()` / `loadScorer()` import only when the modal opens.
- **Deterministic** — same answers give the same ranking; no network call, no model.
- **Analytics sidecar** — the event hook exists but is inert (see planned items).

---

## Analytics pipeline (planned, not implemented)

The design for turning Job Matcher completions into a public dashboard. **None of this
ships today** — `src/lib/analytics.ts` is a typed no-op and the only live telemetry is
Grafana Faro on `/map`. Full spec: [`docs/jobmatcher-pipeline-de.md`](docs/jobmatcher-pipeline-de.md).

```mermaid
flowchart LR
  subgraph Browser
    M["MatchingModal<br/>quiz finished"] --> S["sidecar<br/>non-PII payload · FNV-1a event_id<br/>40 plays cap · ?mode=booth bypass"]
    S --> T["analytics transport<br/>sendBeacon / fetch keepalive<br/>offline queue"]
  end

  subgraph Edge
    W["Cloudflare Worker /ingest<br/>CORS allowlist · size guard<br/>field whitelist + type check<br/>flatten to one row"]
  end

  subgraph Lake
    R2["R2 raw<br/>jobfair/raw/client_date=YYYY-MM-DD/#lt;event_id#gt;.json"]
    D["MotherDuck (DuckDB)<br/>read_json_auto from R2<br/>view mart_jobfair: dedupe event_id<br/>cap 40 plays/player · cleanse"]
  end

  subgraph BI
    P["Preset / Superset<br/>public dashboard · TTL 30–60s"]
  end

  T --> W --> R2 --> D --> P
```

- **Zero PII** — no names, emails, phone numbers, or raw IPs; identity is a random
  `player_id` plus a deterministic `event_id` (`sessionId_answerFingerprint`).
- **Retry-safe** — the R2 object key is derived from `event_id`, so a retry overwrites
  instead of duplicating.
- **One Big Table** — MotherDuck exposes a single `mart_jobfair` view (dedupe + play cap
  + cleansing) rather than a star schema, which suits DuckDB's columnar engine on the
  free tier.
- **Cost** — Worker + R2 + MotherDuck free tiers; no queue, no scheduler, no Terraform.

To activate it later: set the Worker URL in `PUBLIC_ANALYTICS_ENDPOINT`, implement the
sidecar, and re-enable the transport that is currently stubbed out.

---

## Uploading to R2

Originals are hashed into `.tmp/r2-staging/orig/<companyId>/` by `r2:prepare`, then
copied with rclone. Bucket rules already set cache headers and download disposition,
so no per-upload flags are needed.

```powershell
# 1. bring the originals inside the repo so the container can read them
robocopy "E:\…\posters" ".tmp\poster-src" /E

# 2. hash + stage (writes content-addressed keys to .tmp/r2-staging)
docker compose -f docker-compose.dev.yaml exec app sh -c `
  "POSTER_SOURCE_DIR=.tmp/poster-src R2_STAGING_DIR=.tmp/r2-staging bun run r2:prepare"

# 3. upload only new prefixes
rclone copy ".tmp\r2-staging\orig" "r2:icd-posters/orig" --progress
```

Only **new prefixes** need uploading; identical keys are skipped. Never use
`rclone sync` (it can delete bucket objects). Full runbook: [`docs/r2-sync.md`](docs/r2-sync.md).

---

## Not implemented but planned

- **Automated R2 upload** — `r2:prepare` stages files, but the rclone copy is manual.
- **Content editing UI / CMS** — YAML edits + `sync:data` only.
- **Server API layer** — site is static (`output: 'static'`); no endpoints or auth.
- **Analytics → DuckDB → dashboard** — the Worker/R2/MotherDuck/Preset chain described
  above; today the transport is a no-op and only Grafana Faro (map page) sends telemetry.
- **E2E in CI** — Playwright runs locally; CI stops at typecheck/lint/build.
- **Live attendance feed** — visitor counts are static values edited by hand.

---

## Notes

- `.env` is git-ignored; only `PUBLIC_*` variables reach the browser.
- Source maps are disabled; builds strip dev-only islands (`strip-dev-assets.mjs`).
- Process rules for AI agents live outside this README (`AGENTS.md`, `.agents/`) so the
  repo front page stays about the code.
