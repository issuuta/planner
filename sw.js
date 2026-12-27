// 인터넷이 없어도 열리도록 앱 파일과 글꼴만 담아 둔다. 구글과 주고받는 기록은 담지 않는다.
const V = 'planner-2.4.3', SHELL = ['./', 'index.html', 'config.js', 'css/app.css', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'img/spread.webp', ...['app', 'dates', 'google', 'model', 'store', 'syntax', 'views'].map(f => `js/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('planner-') && x !== V && x !== 'planner-fonts').map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.host)) e.respondWith(caches.open('planner-fonts').then(async c => { const hit = await c.match(e.request); if (hit) return hit; const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r; }));
  else if (u.origin === location.origin && u.href.startsWith(self.registration.scope)) e.respondWith(fetch(e.request, e.request.mode === 'navigate' ? undefined : { cache: 'no-cache' }).then(r => { if (r.ok) { const copy = r.clone(); caches.open(V).then(c => c.put(e.request, copy)); } return r; }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
