/* ============================================================
   Damba Auto SARL - service worker (PWA).
   Role : rendre le site installable sur l'ecran d'accueil et
   disponible hors ligne pour les pages deja visitees.

   Strategie :
   - pages (navigation) : reseau d'abord -> cache -> page hors ligne.
   - code (HTML / CSS / JS / manifeste) : cache d'abord (RAPIDE, important
     sur les reseaux maliens) + revalidation en arriere-plan ; si la version
     servie par le serveur differe de celle du cache, on PREVIENT la page
     qui affiche « Nouvelle version disponible » et se recharge.
   - photos / icones / polices : cache d'abord, rafraichi en arriere-plan.
   - donnees Supabase (autre domaine) : jamais mises en cache.
   Aucun script en ligne, aucun eval.
   ============================================================ */
"use strict";

var VERSION = "v26";
var SHELL_CACHE = "damba-shell-" + VERSION;
var RUNTIME_CACHE = "damba-runtime-" + VERSION;

// Coquille du site : ce qui doit exister pour demarrer hors ligne.
var SHELL_FILES = [
  "./",
  "./index.html",
  "./styles.css",
  "./install.css",
  "./service.css",
  "./vehicule.css",
  "./config.js",
  "./data/vehicules.js",
  "./app.js",
  "./install.js",
  "./billboard.js",
  "./maj.js",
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

// URL ABSOLUE de la coquille : un chemin relatif peut mal se resoudre depuis
// une page de sous-dossier (/v/, /en/) et faire croire a tort que le cache est vide.
var INDEX_URL = new URL("./index.html", self.location.href).href;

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

// Cherche une ressource : le cache RUNTIME (le plus frais) d'abord, puis le
// cache SHELL (precharge a l'installation). Sans cette priorite, la copie
// figee du cache SHELL gagnait toujours et le site ne se mettait jamais a jour.
function chercher(req) {
  return caches.open(RUNTIME_CACHE)
    .then(function (c) { return c.match(req); })
    .then(function (hit) { return hit || caches.match(req); })
    .catch(function () { return caches.match(req); });
}

// Empreinte d'une reponse : sert a detecter qu'un fichier a change sur le
// serveur sans qu'on ait touche a VERSION (deploiement automatique).
function marqueur(res) {
  return res.headers.get("etag") || res.headers.get("last-modified") || "";
}

// Previent toutes les fenetres ouvertes qu'une nouvelle version est servie.
function prevenirMiseAJour() {
  return self.clients.matchAll({ type: "window" }).then(function (liste) {
    liste.forEach(function (c) { c.postMessage({ type: "damba-maj" }); });
  }).catch(function () {});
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
        return chercher(req).then(function (hit) {
          if (hit) return hit;
          return chercher(INDEX_URL).then(function (idx) {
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

  // Ressources du site : le CODE d'abord frais, les MEDIAS depuis le cache.
  var MEDIA = /\.(png|jpe?g|webp|avif|gif|svg|ico|mp3|m4a|woff2?|ttf)$/i;

  if (MEDIA.test(url.pathname)) {
    // Photos, icones, polices : cache d'abord, rafraichi en arriere-plan.
    event.respondWith(
      chercher(req).then(function (hit) {
        var reseau = fetch(req).then(function (res) {
          if (res && res.status === 200 && res.type === "basic") {
            var copie = res.clone();
            caches.open(RUNTIME_CACHE).then(function (c) { c.put(req, copie); });
          }
          return res;
        }).catch(function () { return hit; });
        return hit || reseau;
      })
    );
    return;
  }

  // HTML, CSS, JS, manifeste : cache d'abord (rapide) + revalidation en
  // arriere-plan. Si le serveur sert une version differente de celle du
  // cache, on previent la page : elle recharge et affiche le nouveau code.
  event.respondWith(
    chercher(req).then(function (hit) {
      var reseau = fetch(req).then(function (res) {
        if (res && res.status === 200 && res.type === "basic") {
          var copie = res.clone();
          caches.open(RUNTIME_CACHE).then(function (c) { c.put(req, copie); });
          if (hit && marqueur(res) && marqueur(hit) && marqueur(res) !== marqueur(hit)) {
            prevenirMiseAJour();
          }
        }
        return res;
      }).catch(function () { return hit; });
      return hit || reseau;
    })
  );
});
