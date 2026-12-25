// オフラインでも使えるようにするサービスワーカー。
// ネットワークを優先し（問題を追加・修正したらすぐ反映される）、つながらないときは保存しておいたファイルを返す。
// ブラウザのHTTPキャッシュに古い js が残っていても使わないよう、毎回サーバーに新しいかを確かめる（no-cache）。
const CACHE = "seibutsu-kiso-jikken-v90";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req, { cache: "no-cache" })
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req)),
  );
});
