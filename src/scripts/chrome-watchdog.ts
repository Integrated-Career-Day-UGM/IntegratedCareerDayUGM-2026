// Hydration-recovery watchdog (production only).
//
// The map chrome is client-only, so a failed island chunk — HTML from build A
// after build B shipped, or a dropped fetch of the shared React chunk on a
// flaky mobile connection — leaves the sidebar black forever: Astro catches the
// failed import and only logs it. Reload once so the document and its chunks
// come from the same build.
//
// Skipped on a local host: the Vite dep cache going stale makes every island
// fail there, and reloading every 20s would fight the person debugging it.
// (A runtime host check, not `import.meta.env.PROD`: the dev container exports
// NODE_ENV=development, so PROD is false even for a production build.)

const KEY = 'icd:chrome-reload-at';
const DELAY_MS = 8000;
const COOLDOWN_MS = 20000;
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '0.0.0.0'];

if (!LOCAL_HOSTS.includes(location.hostname) && location.pathname.startsWith('/map')) {
  window.addEventListener('load', () => {
    window.setTimeout(() => {
      const mobile = window.matchMedia('(max-width: 767px)').matches;
      const marker = mobile ? 'icdChromeMobile' : 'icdChromeDesk';
      if (document.documentElement.dataset[marker] === 'ready') return;

      let last = 0;
      try {
        last = Number(sessionStorage.getItem(KEY) || 0);
      } catch {
        last = Date.now();
      }
      // One reload per cooldown: a genuinely broken deploy must not loop.
      if (Date.now() - last < COOLDOWN_MS) return;

      try {
        sessionStorage.setItem(KEY, String(Date.now()));
      } catch {
        // Storage blocked (private mode): reload anyway, the cooldown is the
        // only loop guard and it is worth the risk.
      }
      location.reload();
    }, DELAY_MS);
  });
}
