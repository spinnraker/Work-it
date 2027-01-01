// Offline support: serve the app shell from cache, refresh it in the background.
const CACHE = 'workit-1.52.0'; // keep in step with VERSION in src/engine/version.js
const FILES = [
  './',
  'index.html',
  'styles.css',
  'src/engine/b-days.js',
  'src/engine/body-fat.js',
  'src/engine/clean.js',
  'src/engine/cues.js',
  'src/engine/dates.js',
  'src/engine/express.js',
  'src/engine/flow.js',
  'src/engine/history.js',
  'src/engine/exercise-log.js',
  'src/engine/backup.js',
  'src/engine/index.js',
  'src/engine/library.js',
  'src/engine/muscles.js',
  'src/engine/plan.js',
  'src/engine/program.js',
  'src/engine/progression.js',
  'src/engine/reorder.js',
  'src/engine/regroup.js',
  'src/engine/rotation.js',
  'src/engine/routines.js',
  'src/engine/rowing.js',
  'src/engine/seeds.js',
  'src/engine/state.js',
  'src/engine/sync-merge.js',
  'src/engine/validate.js',
  'src/engine/version.js',
  'src/engine/week.js',
  'src/app/actions-app.js',
  'src/app/actions-exercises.js',
  'src/app/actions-program.js',
  'src/app/actions-routines.js',
  'src/app/actions-sync.js',
  'src/app/actions-week.js',
  'src/app/actions.js',
  'src/app/audio.js',
  'src/app/backup.js',
  'src/app/base.js',
  'src/app/drag.js',
  'src/app/events.js',
  'src/app/files.js',
  'src/app/helpers.js',
  'src/app/main.js',
  'src/app/run-view.js',
  'src/app/runner.js',
  'src/app/sheet-body-fat.js',
  'src/app/sheet-exercise.js',
  'src/app/sheet-library.js',
  'src/app/sheet-program.js',
  'src/app/sheet-progress.js',
  'src/app/sheet-routines.js',
  'src/app/sheet-settings.js',
  'src/app/sheet-sync.js',
  'src/app/sheet-week.js',
  'src/app/sheet-workout.js',
  'src/app/sheets.js',
  'src/app/store.js',
  'src/app/sync.js',
  'src/app/toast.js',
  'src/app/updates.js',
  'src/app/views.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  // Bypass the HTTP cache so a new version never installs stale files.
  const fresh = FILES.map((f) => new Request(f, { cache: 'reload' }));
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(fresh)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(e.request).then((hit) => {
        const fresh = fetch(e.request)
          .then((res) => {
            if (res.ok) cache.put(e.request, res.clone());
            return res;
          })
          .catch(() => hit);
        return hit || fresh;
      })
    )
  );
});
