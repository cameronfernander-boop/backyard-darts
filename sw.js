const CACHE = 'byd-v4';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon.svg'];

self.addEventListener('install', e => {
  // fetch fresh copies (not from the phone's browser cache) when saving the offline files
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
  );
  self.clients.claim();
});

// The app page itself is always downloaded fresh when online (never from the phone's browser cache), so a new
// version shows up the next time the app opens. Other files: network first. Offline: the saved copy.
// Only our own files are saved. Firebase code and live database traffic go straight to the internet,
// because some older browsers (like Firefox on TV boxes) fail to load Firebase through a service worker.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  const page = e.request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');
  const get = page ? fetch(url.href, { cache: 'no-store', credentials: 'same-origin' }) : fetch(e.request);
  e.respondWith(
    get
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => {
            c.put(e.request, copy.clone());
            if (page && (url.pathname.endsWith('/') || url.pathname.endsWith('/index.html'))) c.put('./index.html', copy);
          });
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: page }).then(r => r || caches.match('./index.html')))
  );
});
