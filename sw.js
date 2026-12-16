/* Mon Stage en carte — application installable (PWA).
   Réseau d'abord pour les pages et ressources statiques : les mises à
   jour sont visibles dès qu'elles sont publiées ; le cache sert de
   secours hors-ligne. Les requêtes API et les données de compte ne sont
   jamais mises en cache par ce service worker. */
var CACHE_PREFIX = "mon-stage-en-carte-";
var CACHE = CACHE_PREFIX + "v2";
var CORE = [
  "./",
  "./index.html",
  "./assets/manifest.webmanifest",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon-maskable-512.png",
  "./assets/apple-touch-icon.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(CORE.map(function (url) {
        return cache.add(url).catch(function () {
          // Une ressource indisponible ne doit pas bloquer l'installation.
        });
      }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        // CacheStorage est partagé par toute l'origine : ne supprimer
        // que les anciennes versions appartenant à cette application.
        if (key.indexOf(CACHE_PREFIX) === 0 && key !== CACHE) {
          return caches.delete(key);
        }
        return Promise.resolve(false);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;

  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Ne jamais mettre en cache les appels fetch/XHR : ils peuvent contenir
  // des données propres à un compte ou des réponses qui doivent être fraîches.
  var isNavigation = request.mode === "navigate";
  var cacheableDestination = [
    "document", "script", "style", "image", "font", "manifest",
    "worker", "sharedworker"
  ].indexOf(request.destination) !== -1;

  if (!isNavigation && !cacheableDestination) return;

  event.respondWith(
    fetch(request).then(function (response) {
      if (response && response.ok && response.type === "basic") {
        var copy = response.clone();
        event.waitUntil(
          caches.open(CACHE).then(function (cache) {
            return cache.put(request, copy);
          }).catch(function () {
            // Le chargement réseau reste prioritaire si le cache échoue.
          })
        );
      }
      return response;
    }).catch(function () {
      return caches.match(request).then(function (cached) {
        if (cached) return cached;
        if (isNavigation) {
          return caches.match("./index.html").then(function (index) {
            return index || caches.match("./");
          });
        }
        return Response.error();
      });
    })
  );
});
