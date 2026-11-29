/**
 * Product analytics is intentionally inert.
 *
 * The in-house "one big table" pipeline (browser → HTTP→Kafka proxy → table)
 * never shipped and has no server to talk to, so the browser must make ZERO
 * network requests for it. `track()` stays as a typed no-op so every call site
 * keeps compiling and the module tree-shakes to nothing.
 *
 * Real frontend telemetry now goes through Grafana Faro — see
 * `src/lib/telemetry/faro.ts`.
 */
export type AnalyticsEventType =
  | 'bookmark.add'
  | 'bookmark.remove'
  | 'bookmark.view'
  | 'booth.select'
  | 'walkin.room.select'
  | 'search.query'
  | 'sidebar.tab.switch'
  | 'area.switch'
  | 'day.switch'
  | 'share.send'
  | 'item.click'
  | 'facility.click'
  | 'cta.click'
  | 'gik.mode'
  | 'page.view'
  | 'matching.completed';

export type AnalyticsPayload = Record<string, unknown>;

export function track(
  _eventType: AnalyticsEventType,
  _payload: AnalyticsPayload = {},
): void {
  // no-op on purpose: no queue writes, no sendBeacon, no fetch.
}

export function trackPageView(): void {
  // no-op on purpose: Faro captures page views.
}
