/* Service worker: cangkang aplikasi tersimpan (buka instan, tetap terbuka saat offline).
   Permintaan ke Google Apps Script TIDAK pernah di-cache. */
const CACHE = 'arisan-v3';
const ASET = ['./', './index.html', './css/style.css', './js/config.js', './js/util.js', './js/api.js', './js/audio.js', './js/menang.js', './js/wheel.js', './js/admin.js', './js/member.js', './js/app.js', './manifest.json', './icon.svg', './icon-192.png', './icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASET)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || /script\.google(usercontent)?\.com$/.test(u.hostname) || u.hostname === 'accounts.google.com') return;
  // stale-while-revalidate: tampil dari cache dulu, perbarui di belakang layar
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(r, { ignoreSearch: true });
    const net = fetch(r).then((res) => { if (res && res.ok && (u.origin === location.origin || u.hostname.indexOf('fonts.g') === 0)) c.put(r, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
});
