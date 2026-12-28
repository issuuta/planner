// 인터넷이 없어도 열리도록 앱 파일과 글꼴만 담아 둔다. 구글과 주고받는 기록은 담지 않는다.
const V = 'planner-2.16.0', SHELL = ['./', 'index.html', 'config.js', 'brands.js', 'css/app.css', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'img/spread.webp', 'img/phone.webp', ...['app', 'brand', 'dates', 'google', 'model', 'org', 'store', 'syntax', 'views'].map(f => `js/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
// 열어 본 브랜드 주소와 로고는 새 버전으로 바뀔 때도 옮겨 담는다
const branded = u => { const p = new URL(u).href.slice(self.registration.scope.length); return /^(brands\/[\w.-]+|[a-z0-9-]+\/)$/.test(p); };
async function tidy() {
  const now = await caches.open(V);
  for (const k of await caches.keys()) if (k.startsWith('planner-') && k !== V && k !== 'planner-fonts') {
    const old = await caches.open(k); for (const q of await old.keys()) if (branded(q.url) && !await now.match(q.url)) await now.put(q.url, await old.match(q));
    await caches.delete(k);
  }
}
self.addEventListener('activate', e => e.waitUntil(tidy().then(() => self.clients.claim())));
self.addEventListener('message', e => { const l = (Array.isArray(e.data?.keep) ? e.data.keep : []).map(u => new URL(u, self.registration.scope).href).filter(u => u.startsWith(self.registration.scope) && branded(u)); if (l.length) e.waitUntil(caches.open(V).then(c => c.addAll(l)).catch(() => {})); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.host)) e.respondWith(caches.open('planner-fonts').then(async c => { const hit = await c.match(e.request); if (hit) return hit; const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r; }));
  else if (u.origin === location.origin && u.href.startsWith(self.registration.scope)) e.respondWith(fetch(e.request, e.request.mode === 'navigate' ? undefined : { cache: 'no-cache' }).then(r => { if (r.ok) { const copy = r.clone(); caches.open(V).then(c => c.put(e.request, copy)); } return r; }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? u.href === self.registration.scope ? caches.match('index.html') : Response.redirect(self.registration.scope) : Response.error())));
});
