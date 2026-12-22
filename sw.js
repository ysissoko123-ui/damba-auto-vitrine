/* ============================================================
   Damba Auto SARL - service worker (PWA).
   Role : rendre le site installable sur l'ecran d'accueil et
   disponible hors ligne pour les pages deja visitees.

   Strategie :
   - pages (navigation) : reseau d'abord -> cache -> page hors ligne.
     Le contenu reste a jour des qu'il y a de la connexion.
   - ressources statiques du site : cache d'abord, revalidation en fond.
   - donnees Supabase (autre domaine) : jamais mises en cache.
   Aucun script en ligne, aucun eval.
   ============================================================ */
"use strict";

var VERSION = "v18";
var SHELL_CACHE = "damba-shell-" + VERSION;
var RUNTIME_CACHE = "damba-runtime-" + VERSION;

// Coquille du site : ce qui doit exister pour demarrer hors ligne.
var SHELL_FILES = [
  "./",
  "./index.html",
  "./styles.css",
  "./service.css",
  "./vehicule.css",
  "./config.js",
  "./data/vehicules.js",
  "./app.js",
  "./billboard.js",
  "./vehicule.js",
  "./manifest.webmanifest",
  "./icons/app-icon-192-v2.png",
  "./icons/app-icon-512-v2.png",
  "./icons/app-icon-maskable-512-v2.png",
  "./icons/apple-touch-icon-180-v2.png",
  "./icons/favicon.svg"
];

// Page de secours si une page n'a jamais ete visitee et qu'il n'y a pas de reseau.
var OFFLINE_HTML =
  '<!doctype html><html lang="fr"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1">' +
  '<meta name="theme-color" content="#0a0b0e">' +
  '<title>Hors ligne - Damba Auto SARL</title>' +
  "<style>body{margin:0;background:#0a0b0e;color:#f2f2f2;font:16px/1.5 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;" +
  "display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px;text-align:center}" +
  "h1{font-size:20px;margin:0 0 8px}p{margin:0 0 20px;color:#a9a9a9}" +
  "a{display:inline-block;background:#e8aa16;color:#14100a;text-decoration:none;padding:12px 18px;border-radius:14px;font-weight:600}</style>" +
  '</head><body><div><h1>Pas de connexion</h1>' +
  "<p>Cette page n'a pas encore ete enregistree. Damba Auto reste joignable.</p>" +
  '<a href="tel:+22320230810">Appeler 20 23 08 10</a></div></body></html>';

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(function (cache) {
      // Fichier par fichier : si un fichier manque, l'installation continue.
      return Promise.all(
        SHELL_FILES.map(function (url) {
          return cache.add(new Request(url, { cache: "reload" })).catch(function () {});
        })
      );
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (key) {
          if (key !== SHELL_CACHE && key !== RUNTIME_CACHE) return caches.delete(key);
        })
      );
    }).then(function () { return self.clients.claim(); })
  );
});

// L'application peut demander l'activation immediate d'une nouvelle version.
self.addEventListener("message", function (event) {
  if (event.data === "skip-waiting") self.skipWaiting();
});

function isSameOrigin(url) {
  return new URL(url, self.location.href).origin === self.location.origin;
}

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;

  var url = new URL(req.url);

  // Autres domaines (Supabase, WhatsApp, tel:, mailto:) : on ne touche a rien.
  if (!isSameOrigin(req.url)) return;
  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  // Pages : reseau d'abord, cache ensuite, page hors ligne en dernier recours.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(SHELL_CACHE).then(function (c) { c.put(req, copy); });
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) {
          if (hit) return hit;
          return caches.match("./index.html").then(function (idx) {
            if (idx) return idx;
            return new Response(OFFLINE_HTML, {
              headers: { "Content-Type": "text/html; charset=utf-8" }
            });
          });
        });
      })
    );
    return;
  }

  // Ressources du site : cache d'abord, mise a jour en arriere-plan.
  event.respondWith(
    caches.match(req).then(function (hit) {
      var network = fetch(req).then(function (res) {
        if (res && res.status === 200 && res.type === "basic") {
          var copy = res.clone();
          caches.open(RUNTIME_CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || network;
    })
  );
});
