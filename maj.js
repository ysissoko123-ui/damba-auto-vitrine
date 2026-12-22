/* ============================================================
   Damba Auto — mise à jour automatique de l'application (PWA).
   ------------------------------------------------------------
   Pourquoi ce fichier : une PWA installée ne se recharge PAS
   toute seule. Elle est « réveillée » depuis la mémoire, sans
   navigation, donc le service worker ne vérifie jamais s'il
   existe une nouvelle version — et les fichiers restaient
   servis depuis le cache.

   Ce script :
     1. enregistre le service worker ;
     2. force une vérification de version au démarrage, à chaque
        retour au premier plan et toutes les 30 min ;
     3. recharge l'application automatiquement quand la nouvelle
        version est prête (sans rien demander si la fenêtre vient
        d'être ouverte ou était en arrière-plan) ;
     4. sinon affiche un bandeau « Nouvelle version disponible »
        avec un bouton Recharger.
   ============================================================ */
(function () {
  "use strict";

  if (!("serviceWorker" in navigator)) return;
  var https = location.protocol === "https:";
  var local = location.hostname === "localhost" || location.hostname === "127.0.0.1";
  if (!https && !local) return;

  var CLE = "damba-maj-recharge";
  var ouvertLe = Date.now();
  var reg = null;
  var dejaControle = !!navigator.serviceWorker.controller;
  var enCours = false;
  var aRecharger = false;
  var dernierControle = 0;

  /* ---------- bandeau discret ---------- */
  function bandeau() {
    if (document.getElementById("maj")) return;
    var bar = document.createElement("div");
    bar.id = "maj";
    bar.className = "maj";
    bar.setAttribute("role", "status");

    var txt = document.createElement("span");
    txt.textContent = "Nouvelle version disponible";
    bar.appendChild(txt);

    var b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-or btn-sm";
    b.textContent = "Recharger";
    b.addEventListener("click", function () { enCours = true; location.reload(); });
    bar.appendChild(b);

    document.body.appendChild(bar);
  }

  /* ---------- rechargement ---------- */
  function recharger() {
    if (enCours) return;
    enCours = true;
    try { sessionStorage.setItem(CLE, "1"); } catch (e) {}
    location.reload();
  }

  /* Une nouvelle version est prête : on l'applique. */
  function nouvelleVersion() {
    if (enCours) return;

    // La fenêtre vient d'être ouverte, ou elle était en arrière-plan :
    // l'utilisateur ne travaille sur rien, on recharge sans le déranger.
    var frais = Date.now() - ouvertLe < 10000;
    var cache = false;
    try { cache = sessionStorage.getItem(CLE) === "1"; } catch (e) {}

    if ((frais || aRecharger || document.visibilityState === "hidden") && !cache) {
      recharger();
      return;
    }
    bandeau();
  }

  /* ---------- vérification de version ---------- */
  function verifier(force) {
    if (!reg) return;
    var t = Date.now();
    if (!force && t - dernierControle < 60000) return;   // pas plus d'une fois par minute
    dernierControle = t;
    reg.update().catch(function () {});
  }

  /* ---------- cycle de vie du service worker ---------- */
  navigator.serviceWorker.addEventListener("controllerchange", function () {
    if (!dejaControle) { dejaControle = true; return; }   // toute première installation
    nouvelleVersion();
  });

  // Le service worker a detecte qu'un fichier a change sur le serveur.
  navigator.serviceWorker.addEventListener("message", function (e) {
    if (e && e.data && e.data.type === "damba-maj") nouvelleVersion();
  });

  window.addEventListener("load", function () {
    navigator.serviceWorker.register("sw.js").then(function (r) {
      reg = r;
      verifier(true);
      if (r.waiting && navigator.serviceWorker.controller) nouvelleVersion();
    }).catch(function () {});
  });

  // Retour au premier plan (c'est LE cas d'une PWA installée) : on vérifie.
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState !== "visible") return;
    if (aRecharger) { aRecharger = false; recharger(); return; }
    verifier(false);
    if (reg && reg.waiting && navigator.serviceWorker.controller) nouvelleVersion();
  });

  // Filet de sécurité pendant une longue session ouverte.
  window.setInterval(function () { verifier(false); }, 30 * 60 * 1000);

  // Le drapeau anti-boucle ne sert que quelques secondes.
  window.setTimeout(function () {
    try { sessionStorage.removeItem(CLE); } catch (e) {}
  }, 20000);
})();
