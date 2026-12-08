// Manea : rend l'appli installable et l'ouvre même avec un réseau faible.
// Les données (Supabase) ne sont jamais mises en cache ici : seulement les fichiers de l'appli.
const CACHE = "manea-v1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((c) => c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  // Réseau d'abord (toujours la dernière version), copie de secours si hors ligne.
  e.respondWith(
    fetch(req)
      .then((rep) => {
        if (rep.ok) { const copie = rep.clone(); caches.open(CACHE).then((c) => c.put(req, copie)); }
        return rep;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match("/"))),
  );
});
