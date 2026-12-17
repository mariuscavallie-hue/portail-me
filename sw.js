/* Mon Stage en carte — application installable (PWA), gratuite, sans store.
   Ce fichier doit être publié à la racine du site, à côté de index.html
   (sur GitHub Pages : à la racine du dépôt, avec le dossier assets/).
   Cache d'abord, revalidation en arrière-plan (stale-while-revalidate,
   étapes 3-6 de l'audit) : la page et les fichiers du site s'ouvrent
   depuis le cache, sans retélécharger à chaque visite ; en arrière-plan,
   la version à jour est récupérée (cache HTTP contourné) et remplace
   l'ancienne dans le cache, donc la mise à jour — patch notes et
   numéro de version compris — est visible à la visite suivante au
   plus tard. Le nom du cache est versionné : à l'activation, les
   anciens caches sont supprimés, skipWaiting + clients.claim font
   prendre le relais tout de suite, un vieux cache ne bloque jamais
   sur une vieille version. Aucune donnée de compte n'est mise en
   cache ici : seuls les fichiers du site le sont. Les requêtes vers
   d'autres origines (carte, Google, Firebase…) partent en réseau
   direct, jamais en cache. */
var CACHE = "mon-stage-en-carte-v2";
var CORE = ["./", "./index.html", "./assets/manifest.webmanifest",
  "./assets/icon-192.png", "./assets/icon-512.png",
  "./assets/icon-maskable-512.png", "./assets/apple-touch-icon.png"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(CORE.map(function (u) {
      /* no-cache : les fichiers frais, pas ceux du cache HTTP. */
      return c.add(new Request(u, { cache: "no-cache" })).catch(function () {});
    }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; /* carte, Google, Firebase : réseau direct */
  if (req.mode === "navigate") {
    /* Page : cache d'abord, revalidation en arrière-plan. */
    var revalidate = fetch(new Request(req, { cache: "no-cache" }))
      .then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          return caches.open(CACHE).then(function (c) {
            return c.put("./index.html", copy);
          }).then(function () { return res; });
        }
        return res;
      })
      .catch(function () { return null; });
    e.waitUntil(revalidate);
    e.respondWith(caches.match("./index.html").then(function (cached) {
      if (cached) return cached;
      return revalidate.then(function (res) {
        return res || caches.match("./");
      });
    }));
    return;
  }
  /* Fichiers du site (logo, icônes, manifeste…) : même principe,
     cache d'abord, revalidation en arrière-plan. */
  var net = fetch(new Request(req, { cache: "no-cache" })).then(function (res) {
    if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
    return res;
  }).catch(function () { return null; });
  e.waitUntil(net);
  e.respondWith(caches.match(req).then(function (hit) {
    return hit || net.then(function (res) { return res || caches.match(req); });
  }));
});

/* Notification du téléphone (2.51) : un toucher dessus rouvre
   Mon Stage en carte (fenêtre existante si possible). */
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true })
    .then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if ("focus" in list[i]) return list[i].focus();
      }
      if (clients.openWindow) return clients.openWindow("./");
    }));
});
