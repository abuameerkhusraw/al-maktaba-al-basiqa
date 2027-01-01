// Al-Maktaba al-Basiqa service worker: lets the site be installed as an app and open without internet.
// Network first for everything on this site, so a new build or the new weekly catalogue is used at once;
// the saved copy is used only when the network fails. Books themselves (archive.org etc.) are not cached.
const CACHE = "basiqa-v12";
const SHELL = ["./", "index.html", "app.js", "comments.js", "ulama.js", "upload.js", "reader.html", "style.css", "icons/favicon-64.png", "icons/logo-128.png", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "data/meta.json", "data/books-ur-top.json", "data/books-ar-top.json",
  "data/books-en-top.json", "data/books-hi-top.json"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true })
    .then(r => r || (req.mode === "navigate" ? caches.match("index.html", { ignoreSearch: true }) : Response.error()))));
});
