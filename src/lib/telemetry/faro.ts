import { LogLevel, getWebInstrumentations, initializeFaro } from '@grafana/faro-web-sdk';

/**
 * Grafana Faro — map page only (imported from src/pages/map.astro).
 *
 * `PUBLIC_FARO_URL` is the write-only ingest endpoint copied from Grafana
 * Cloud -> Frontend -> Frontend Apps -> Web SDK Configuration. Its token is
 * public by design (like any browser telemetry DSN) and must be in the client
 * bundle. That is NOT `FARO_API_KEY`, which is a build-time secret used only by
 * the source-map uploader in astro.config.mjs.
 *
 * OFF unless `PUBLIC_FARO_ENABLED=true` at build time, so local dev and preview
 * deploys never pollute production telemetry. Unset = the import is dead code
 * and Rollup drops the SDK from the bundle.
 *
 * `name` must match the uploader's `appName` or uploaded source maps won't be
 * associated with this app's stack traces.
 */
const FARO_URL = import.meta.env.PUBLIC_FARO_URL;

if (
  import.meta.env.PUBLIC_FARO_ENABLED === 'true' &&
  FARO_URL &&
  typeof window !== 'undefined'
) {
  initializeFaro({
    url: FARO_URL,
    app: { name: 'icd-fe-metric', version: '0.1.0', environment: import.meta.env.MODE },
    instrumentations: getWebInstrumentations({ captureConsole: true }),
    // console.error already carries the [maplibre] / [matching] failures.
    // Drop log/info so debug chatter never reaches Grafana.
    consoleInstrumentation: { disabledLevels: [LogLevel.LOG, LogLevel.INFO, LogLevel.DEBUG] },
  });
}
