/* ============================================================
   Damba Auto SARL — invitation intelligente à installer la PWA.
   ------------------------------------------------------------
   Objectifs (Phase 9) :
   - proposer l'installation SANS harceler (jamais à chaque visite) ;
   - Android/Chrome : utiliser le mecanisme natif (beforeinstallprompt) ;
   - iPhone/Safari : guider visuellement (Partager -> Sur l'ecran d'accueil) ;
   - ne JAMAIS afficher un bouton Installer qui ne fonctionne pas ;
   - ne jamais declencher la demande native sans un clic de l'utilisateur ;
   - mesurer les installations (evenements, sans cookie).
   Fichier externe (CSP script-src 'self'), aucun eval, aucun inline.
   ============================================================ */
(function () {
  "use strict";

  var LS_KEY = "damba-install";
  var COOLDOWN_JOURS = 45;          // apres un refus : on ne redemande pas avant
  var DELAI_ENGAGEMENT_MS = 25000;  // 1re visite : on attend un peu d'engagement

  /* ---------- detection ---------- */
  var nav = window.navigator;
  var ua = nav.userAgent || "";
  var standalone = isStandalone();
  var isIOS = /iphone|ipad|ipod/i.test(ua) ||
              (nav.platform === "MacIntel" && nav.maxTouchPoints > 1);
  var isAndroid = /android/i.test(ua);
  // Navigateurs integres (Facebook, Instagram, WhatsApp...) : "Sur l'ecran
  // d'accueil" n'y est pas propose par iOS -> on n'y montre pas le guide.
  var isInApp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|WhatsApp|Twitter/i.test(ua);

  var deferredPrompt = null;   // evenement beforeinstallprompt capture
  var installedParEvenement = false;
  var carteAffichee = false;

  function isStandalone() {
    try {
      return window.matchMedia("(display-mode: standalone)").matches ||
             window.matchMedia("(display-mode: fullscreen)").matches ||
             nav.standalone === true;
    } catch (e) { return nav.standalone === true; }
  }

  /* ---------- etat persistant (localStorage, PAS un cookie) ---------- */
  function lireEtat() {
    try { return JSON.parse(localStorage.getItem(LS_KEY)) || {}; }
    catch (e) { return {}; }
  }
  function ecrireEtat(st) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(st)); } catch (e) {}
  }
  var etat = lireEtat();

  /* ---------- mesure (sans cookie) ---------- */
  // Brancher un point de collecte via window.DAMBA_INSTALL_BEACON (URL) :
  // envoi best-effort, jamais bloquant, aucune donnee personnelle.
  function mesure(nom, info) {
    try {
      if (window.DAMBA_DEBUG) console.debug("[install]", nom, info || {});
      var url = window.DAMBA_INSTALL_BEACON;
      if (!url) return;
      var corps = JSON.stringify({
        e: nom,
        t: Date.now(),
        lang: document.documentElement.lang || "fr",
        sa: standalone ? 1 : 0,
        ios: isIOS ? 1 : 0,
        andr: isAndroid ? 1 : 0
      });
      if (nav.sendBeacon) nav.sendBeacon(url, corps);
      else if (window.fetch) fetch(url, { method: "POST", body: corps, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(function () {});
    } catch (e) {}
  }

  /* ---------- comptage des visites (pour choisir le bon moment) ---------- */
  if (!standalone) {
    etat.visites = (etat.visites || 0) + 1;
    ecrireEtat(etat);
  } else {
    // Ouverture depuis l'ecran d'accueil : c'est notre seule mesure
    // d'installation fiable sur iOS (appinstalled n'y existe pas).
    if (!etat.ouiStandalone) {
      etat.ouiStandalone = true;
      ecrireEtat(etat);
      mesure("pwa_opened", { premiere: true });
    } else {
      mesure("pwa_opened");
    }
  }

  /* ---------- cooldown apres refus ---------- */
  function dansLeCooldown() {
    if (!etat.refusLe) return false;
    var jours = (Date.now() - etat.refusLe) / 86400000;
    return jours < COOLDOWN_JOURS;
  }

  /* ---------- textes (suivent la langue de la page) ---------- */
  var TEXTES = {
    fr: {
      titre: "Installez Damba Auto",
      texte: "Retrouvez nos véhicules en un instant, même hors connexion.",
      installer: "Installer",
      plus_tard: "Continuer sur le site",
      ios_titre: "Ajoutez Damba Auto à votre écran d'accueil",
      ios_intro: "Depuis Safari, en quelques secondes :",
      ios_s1: "Appuyez sur <b>Partager</b> (le carré avec la flèche)",
      ios_s2: "Choisissez « Sur l'écran d'accueil »",
      ios_s3: "Appuyez sur « Ajouter »",
      ios_ok: "J'ai compris",
      menu: "Installer l'application",
      inapp: "Pour installer Damba Auto, ouvrez ce site dans Safari, puis Partager → Sur l'écran d'accueil."
    },
    en: {
      titre: "Install Damba Auto",
      texte: "Find our vehicles in a second, even offline.",
      installer: "Install",
      plus_tard: "Continue on the site",
      ios_titre: "Add Damba Auto to your Home Screen",
      ios_intro: "From Safari, in a few seconds:",
      ios_s1: "Tap <b>Share</b> (the square with the arrow)",
      ios_s2: "Choose “Add to Home Screen”",
      ios_s3: "Tap “Add”",
      ios_ok: "Got it",
      menu: "Install the app",
      inapp: "To install Damba Auto, open this site in Safari, then Share → Add to Home Screen."
    },
    zh: {
      titre: "安装 Damba Auto",
      texte: "随时随地查看我们的车辆，离线也可访问。",
      installer: "安装",
      plus_tard: "继续浏览网站",
      ios_titre: "将 Damba Auto 添加到主屏幕",
      ios_intro: "在 Safari 中，只需几步：",
      ios_s1: "点击<b>分享</b>（带箭头的方框）",
      ios_s2: "选择“添加到主屏幕”",
      ios_s3: "点击“添加”",
      ios_ok: "知道了",
      menu: "安装应用",
      inapp: "要安装 Damba Auto，请在 Safari 中打开本网站，然后 分享 → 添加到主屏幕。"
    }
  };
  function t() {
    var l = (document.documentElement.lang || "fr").slice(0, 2).toLowerCase();
    return TEXTES[l] || TEXTES.fr;
  }

  /* ---------- element visuel ---------- */
  var el = null;
  function construire(mode) {
    var x = t();
    el = document.createElement("div");
    el.className = "da-install";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-live", "polite");
    el.setAttribute("aria-label", x.titre);

    // NB securite : les seuls innerHTML de ce fichier n'inserent que des
    // CONSTANTES ecrites ici (aucune donnee utilisateur, aucun parametre
    // d'URL). Il n'y a donc pas de surface XSS.
    var fermer = document.createElement("button");
    fermer.type = "button";
    fermer.className = "da-install-close";
    fermer.setAttribute("aria-label", "Fermer");
    fermer.innerHTML = "&times;";
    fermer.addEventListener("click", function () { refuser(); });
    el.appendChild(fermer);

    var top = document.createElement("div");
    top.className = "da-install-top";
    var img = document.createElement("img");
    img.className = "da-install-icon";
    img.src = url("icons/app-icon-192-v2.png");
    img.alt = "";
    img.width = 46; img.height = 46;
    top.appendChild(img);
    var boxTxt = document.createElement("div");
    var h = document.createElement("p");
    h.className = "da-install-title";
    h.textContent = mode === "ios" ? x.ios_titre : x.titre;
    boxTxt.appendChild(h);
    var p = document.createElement("p");
    p.className = "da-install-sub";
    p.textContent = mode === "ios" ? x.ios_intro : x.texte;
    boxTxt.appendChild(p);
    top.appendChild(boxTxt);
    el.appendChild(top);

    // Glyphe « Partager » d'Apple (constante interne, sans donnee externe).
    var SHARE_SVG = '<span class="da-share" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/></svg></span>';
    if (mode === "ios") {
      var ol = document.createElement("ul");
      ol.className = "da-steps";
      [x.ios_s1, x.ios_s2, x.ios_s3].forEach(function (txt, i) {
        var li = document.createElement("li");
        // Etape 1 : on remplace le mot « Partager » par le vrai glyphe iOS.
        li.innerHTML = (i === 0) ? txt.replace(/Partager|Share|分享/, SHARE_SVG) : txt;
        ol.appendChild(li);
      });
      el.appendChild(ol);
      var act1 = document.createElement("div");
      act1.className = "da-install-actions";
      var okBtn = document.createElement("button");
      okBtn.type = "button";
      okBtn.className = "da-btn da-btn-primary";
      okBtn.textContent = x.ios_ok;
      okBtn.addEventListener("click", function () { refuser(); });
      act1.appendChild(okBtn);
      el.appendChild(act1);
    } else {
      var act = document.createElement("div");
      act.className = "da-install-actions";
      var bInstaller = document.createElement("button");
      bInstaller.type = "button";
      bInstaller.className = "da-btn da-btn-primary";
      bInstaller.textContent = x.installer;
      bInstaller.addEventListener("click", installer);
      var bPlusTard = document.createElement("button");
      bPlusTard.type = "button";
      bPlusTard.className = "da-btn da-btn-ghost";
      bPlusTard.textContent = x.plus_tard;
      bPlusTard.addEventListener("click", function () { refuser(); });
      act.appendChild(bInstaller);
      act.appendChild(bPlusTard);
      el.appendChild(act);
    }
    document.body.appendChild(el);
  }

  // Chemin des ressources relatif a la page (racine ou sous-dossier /en/, /v/...).
  function url(rel) {
    var base = document.body && document.body.getAttribute("data-root");
    if (!base) {
      // Deduit depuis l'emplacement du script install.js.
      var s = document.querySelector('script[src$="install.js"]');
      if (s) base = s.getAttribute("src").replace(/install\.js$/, "");
    }
    return (base || "") + rel;
  }

  function afficher(mode) {
    if (standalone || installedParEvenement || carteAffichee) return;
    if (dansLeCooldown()) return;
    carteAffichee = true;
    if (!el) construire(mode);
    // On force un reflow puis on ajoute la classe : l'ouverture est garantie meme
    // si requestAnimationFrame est bride (onglet en arriere-plan, navigateur
    // automatise, economie d'energie). Le reflow permet a la transition de jouer.
    if (el.parentNode) { void el.offsetWidth; }
    el.classList.add("da-open");
    mesure("install_invite_shown", { mode: mode });
  }
  function cacher() {
    if (el) el.classList.remove("da-open");
  }
  function refuser() {
    etat.refusLe = Date.now();
    ecrireEtat(etat);
    cacher();
    mesure("install_dismissed");
  }

  function installer() {
    mesure("install_clicked");
    var p = deferredPrompt;
    if (!p) { /* pas de mecanisme natif : on guide, sans faux bouton */ afficher("ios"); return; }
    deferredPrompt = null;
    try {
      p.prompt();
      p.userChoice.then(function (choix) {
        if (choix && choix.outcome === "accepted") {
          installedParEvenement = true;
          etat.installe = true; ecrireEtat(etat);
          mesure("install_accepted");
          cacher();
        } else {
          mesure("install_dismissed");
          refuser();
        }
      }).catch(function () { mesure("install_error"); });
    } catch (e) { mesure("install_error"); }
  }

  /* ---------- branchements navigateur ---------- */
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredPrompt = e;
    // Le mecanisme natif est disponible : on peut proposer l'installation.
    proposerSelonLeMoment();
  });

  window.addEventListener("appinstalled", function () {
    installedParEvenement = true;
    etat.installe = true; ecrireEtat(etat);
    cacher();
    mesure("app_installed");
  });

  /* ---------- choisir le bon moment (jamais a la 1re seconde) ---------- */
  function proposerSelonLeMoment() {
    if (standalone || installedParEvenement || carteAffichee || dansLeCooldown()) return;
    var visites = etat.visites || 1;

    if (isIOS) {
      if (!isInApp && visites >= 2) afficher("ios");
      return;
    }
    // Android / Chrome (et desktop Chromium) : il faut le prompt natif capture.
    if (deferredPrompt) {
      if (visites >= 2) afficher("prompt");
      else declencherApresEngagement("prompt");
    }
    // Navigateur sans mecanisme d'installation -> aucun bouton (regle du brief).
  }

  var dejaPropose = false;
  function declencherApresEngagement(mode) {
    if (dejaPropose) return;
    function go() {
      if (dejaPropose) return;
      dejaPropose = true;
      function engage() {
        if ((window.scrollY || 0) > 400 || (etat.visites || 1) >= 2) afficher(mode);
        else window.addEventListener("scroll", once, { once: true, passive: true });
      }
      function once() { if ((window.scrollY || 0) > 400) afficher(mode); }
      window.setTimeout(engage, 0);
    }
    window.setTimeout(go, DELAI_ENGAGEMENT_MS);
  }

  /* ---------- entree permanente dans le menu (retrouver l'installation) ---------- */
  function ajouterAuMenu() {
    if (standalone) return;
    var navEl = document.getElementById("nav");
    if (!navEl) return;
    if (navEl.querySelector(".da-menu-install")) return;
    var a = document.createElement("a");
    a.className = "da-menu-install";
    a.href = "#";
    a.setAttribute("role", "button");
    a.textContent = t().menu;
    a.addEventListener("click", function (ev) {
      ev.preventDefault();
      if (navEl.classList.contains("open")) navEl.classList.remove("open");
      if (deferredPrompt) installer();
      else if (isIOS && !isInApp) { etat.refusLe = 0; ecrireEtat(etat); afficher("ios"); }
      else if (isIOS && isInApp) { alert(t().inapp); }
      else { /* ni prompt ni iOS : on explique sans faux bouton */ }
    });
    navEl.appendChild(a);
  }

  /* ---------- demarrage ---------- */
  function demarrer() {
    if (standalone) return;                 // deja installee : on ne propose rien
    ajouterAuMenu();
    // On laisse le navigateur annoncer (beforeinstallprompt) puis on decide.
    window.setTimeout(proposerSelonLeMoment, 1200);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", demarrer);
  } else {
    demarrer();
  }
})();
