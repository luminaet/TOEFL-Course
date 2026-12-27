/* Lumina service worker.
   - Halaman, skrip, dan data: jaringan dulu (isi selalu terbaru), cadangan dari cache saat offline.
   - Gambar, ikon, font sendiri: cache dulu lalu diperbarui di latar belakang.
   - Apps Script, font Google, CDN: tidak disentuh (tetap lewat browser).
   Naikkan nomor VER bila ingin memaksa semua perangkat membuang cache lama. */
const VER = "lumina-pwa-v2";
const CORE = ["./", "./index.html", "./offline.html", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png"];
const NET_TIMEOUT = 6000;

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(VER)
      .then((c) => Promise.all(CORE.map((u) => c.add(new Request(u, { cache: "reload" })).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.indexOf("lumina-pwa-") === 0 && k !== VER).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (e) => { if (e.data === "SKIP_WAITING") self.skipWaiting(); });

function timeout(p, ms) {
  return new Promise((ok, no) => { const t = setTimeout(() => no(new Error("timeout")), ms); p.then((r) => { clearTimeout(t); ok(r); }, (x) => { clearTimeout(t); no(x); }); });
}
function keep(req, res) {
  if (res && res.ok && res.type === "basic") { const c = res.clone(); caches.open(VER).then((ca) => ca.put(req, c)).catch(() => {}); }
  return res;
}
const fromCache = (req) => caches.match(req, { ignoreSearch: true });

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || req.headers.has("range")) return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === "navigate") {
    e.respondWith(
      timeout(fetch(req), NET_TIMEOUT).then((r) => keep(req, r))
        .catch(() => fromCache(req).then((c) => c || caches.match(/(^|\/)(index\.html)?$/.test(url.pathname) ? "./index.html" : "./offline.html").then((i) => i || caches.match("./offline.html"))))
    );
    return;
  }
  if (/\.(png|jpe?g|gif|webp|svg|ico|woff2?|ttf)$/i.test(url.pathname)) {
    /* tampilkan cache dulu, tetapi selalu perbarui di latar belakang (ikon/logo yang diganti ikut berubah) */
    e.respondWith(
      fromCache(req).then((c) => {
        const net = fetch(req).then((r) => keep(req, r)).catch(() => c);
        if (c) e.waitUntil(net.catch(() => {}));
        return c || net;
      })
    );
    return;
  }
  e.respondWith(
    timeout(fetch(req), NET_TIMEOUT).then((r) => keep(req, r)).catch(() => fromCache(req).then((c) => c || Response.error()))
  );
});
