/* ============================================================
   Damba Auto SARL — logique du site vitrine.
   Aucun script en ligne, aucune ressource externe, aucun eval.
   Le rendu se fait par les API du DOM (textContent) : pas d'injection HTML.
   Donnees : Supabase si configure (config.js), sinon data/*.js (secours).
   ============================================================ */
(function () {
  "use strict";

  var CONFIG = {
    whatsapp: "22376743473",          // format international, sans + ni espace
    tel1: "+22320230810",             // +223 20 23 08 10
    tel2: "+22376743473"              // 76 74 34 73
  };
  var SB = window.DAMBA_SUPABASE || {};
  var MAXPH = 10;

  var vehicules = window.DAMBA_VEHICULES || [];
  var PLAFOND = 6; // nombre de véhicules affichés au départ
  var etat = { q: "", marque: "", categorie: "", energie: "", montre: PLAFOND };

  function $(s, r) { return (r || document).querySelector(s); }
  function $all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }

  function waLink(msg) {
    return "https://wa.me/" + CONFIG.whatsapp + "?text=" + encodeURIComponent(msg);
  }

  function imgFor(type) { return "img/" + (type || "berline") + ".svg"; }

  function photosOf(v) {
    return (v && Array.isArray(v.photos)) ? v.photos.filter(Boolean).slice(0, MAXPH) : [];
  }

  function slugify(s) {
    return String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }
  function slugOf(v) {
    return slugify(v.marque) + "-" + slugify(v.modele) + "-" + (v.annee || "") + "-" + String(v.id || "").slice(0, 6);
  }

  /* ---------------- donnees ---------------- */
  function sbReady() {
    return SB.url && SB.anonKey &&
      SB.url.indexOf("supabase.co") !== -1 && SB.anonKey.indexOf("VOTRE") !== 0;
  }

  function loadVehicules() {
    if (!sbReady()) return Promise.resolve(vehicules);
    var q = SB.url + "/rest/v1/vehicules?select=*&order=ordre.asc,created_at.desc";
    return fetch(q, { headers: { apikey: SB.anonKey, Authorization: "Bearer " + SB.anonKey } })
      .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); })
      .then(function (rows) { return (rows && rows.length) ? rows : vehicules; })
      .catch(function () { return vehicules; });
  }

  /* ---------------- visionneuse plein écran ---------------- */
  var lb = null, lbPhotos = [], lbIdx = 0;
  function ensureLightbox() {
    if (lb) return;
    lb = el("div", "lb");
    lb.setAttribute("role", "dialog");
    lb.setAttribute("aria-modal", "true");
    var close = el("button", "lb-close", "✕"); close.type = "button"; close.setAttribute("aria-label", "Fermer");
    var prev = el("button", "lb-prev", "‹"); prev.type = "button"; prev.setAttribute("aria-label", "Photo précédente");
    var next = el("button", "lb-next", "›"); next.type = "button"; next.setAttribute("aria-label", "Photo suivante");
    var img = el("img", "lb-img");
    var count = el("div", "lb-count");
    lb.appendChild(close); lb.appendChild(prev); lb.appendChild(img); lb.appendChild(next); lb.appendChild(count);
    document.body.appendChild(lb);
    close.addEventListener("click", closeLb);
    lb.addEventListener("click", function (e) { if (e.target === lb) closeLb(); });
    prev.addEventListener("click", function (e) { e.stopPropagation(); step(-1); });
    next.addEventListener("click", function (e) { e.stopPropagation(); step(1); });
    document.addEventListener("keydown", function (e) {
      if (!lb.classList.contains("open")) return;
      if (e.key === "Escape") closeLb();
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
    });
    var x0 = null;
    lb.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener("touchend", function (e) {
      if (x0 == null) return;
      var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
    });
  }
  function refreshLb() {
    var img = $(".lb-img", lb);
    img.src = lbPhotos[lbIdx];
    $(".lb-count", lb).textContent = (lbIdx + 1) + " / " + lbPhotos.length;
    var single = lbPhotos.length < 2;
    $(".lb-prev", lb).hidden = single;
    $(".lb-next", lb).hidden = single;
  }
  function step(d) { lbIdx = (lbIdx + d + lbPhotos.length) % lbPhotos.length; refreshLb(); }
  function openLb(photos, i) {
    ensureLightbox();
    lbPhotos = photos; lbIdx = i || 0;
    refreshLb();
    lb.classList.add("open");
    document.documentElement.style.overflow = "hidden";
  }
  function closeLb() {
    if (lb) lb.classList.remove("open");
    document.documentElement.style.overflow = "";
  }

  /* ---------------- vehicules ---------------- */
  function vehiculeCard(v) {
    var card = el("article", "card");

    var photos = photosOf(v);
    var thumb = el("div", "thumb");
    var img = el("img");
    img.src = photos.length ? photos[0] : imgFor(v.img);
    img.alt = v.marque + " " + v.modele + " " + v.annee;
    img.loading = "lazy";
    thumb.appendChild(img);

    var isVendu = v.statut === "Vendu";
    var badge = el("span", "badge " + (isVendu ? "vendu" : (v.nouveau ? "neuf" : "occasion")));
    badge.textContent = isVendu ? "Vendu" : (v.nouveau ? "Nouveau" : "Occasion");
    thumb.appendChild(badge);

    if (photos.length) {
      thumb.classList.add("zoom");
      if (photos.length > 1) thumb.appendChild(el("span", "pc", "◧ " + photos.length));
      thumb.addEventListener("click", function () { openLb(photos, 0); });
    }
    card.appendChild(thumb);

    var body = el("div", "body");
    body.appendChild(el("div", "cat", v.categorie || ""));
    var h3 = el("h3");
    var tlink = el("a", null, v.marque + " " + v.modele);
    tlink.href = "v/" + slugOf(v) + ".html";
    h3.appendChild(tlink);
    body.appendChild(h3);

    var specs = el("div", "specs");
    [v.annee, (v.km ? (v.km / 1000) + " 000 km" : null), v.energie, v.boite, v.etat]
      .filter(Boolean).forEach(function (t) { specs.appendChild(el("span", null, String(t))); });
    body.appendChild(specs);

    var actions = el("div", "price");
    var call = el("a", "btn btn-or btn-sm", "Appeler le commercial");
    call.href = "tel:+22376743473";
    actions.appendChild(call);

    var msg = "Bonjour Damba Auto, je suis interesse par le " + v.marque + " " + v.modele +
      " (" + v.annee + "). Pouvez-vous m'envoyer plus d'informations ?";
    var a = el("a", "btn btn-ghost btn-sm", "WhatsApp");
    a.href = waLink(msg);
    a.target = "_blank";
    a.rel = "noopener";
    actions.appendChild(a);
    body.appendChild(actions);

    card.appendChild(body);
    return card;
  }

  function passe(v) {
    if (etat.q) {
      var s = (v.marque + " " + v.modele + " " + v.categorie).toLowerCase();
      if (s.indexOf(etat.q.toLowerCase()) === -1) return false;
    }
    if (etat.marque && v.marque !== etat.marque) return false;
    if (etat.categorie && v.categorie !== etat.categorie) return false;
    if (etat.energie && v.energie !== etat.energie) return false;
    return true;
  }

  function renderVehicules() {
    var grid = $("#vehicule-grid");
    if (!grid) return;
    grid.textContent = "";
    var liste = vehicules.filter(passe);
    var montre = Math.min(etat.montre, liste.length);
    if (!liste.length) {
      grid.appendChild(el("div", "empty", "Aucun véhicule ne correspond à votre recherche. Appelez-nous ou écrivez-nous sur WhatsApp, nous trouvons le véhicule qu'il vous faut."));
    } else {
      liste.slice(0, montre).forEach(function (v) { grid.appendChild(vehiculeCard(v)); });
    }
    var c = $("#vehicule-count");
    if (c) c.textContent = liste.length + (liste.length > 1 ? " résultats" : " résultat");
    // bouton "Voir les autres"
    var wrap = $("#voir-plus-wrap");
    var btn = $("#voir-plus");
    if (wrap && btn) {
      if (liste.length > montre) {
        btn.textContent = "Voir les autres (" + (liste.length - montre) + ")";
        wrap.hidden = false;
      } else {
        wrap.hidden = true;
      }
    }
  }

  function remplirFiltres() {
    function uniq(champ) {
      var vus = [];
      vehicules.forEach(function (v) { if (v[champ] && vus.indexOf(v[champ]) === -1) vus.push(v[champ]); });
      return vus.sort();
    }
    function opter(sel, valeurs) {
      if (!sel) return;
      valeurs.forEach(function (val) {
        var o = document.createElement("option");
        o.value = val; o.textContent = val;
        sel.appendChild(o);
      });
    }
    opter($("#f-marque"), uniq("marque"));
    opter($("#f-categorie"), uniq("categorie"));
    opter($("#f-energie"), uniq("energie"));
  }

  /* ---------------- interactions ---------------- */
  function wire() {
    remplirFiltres();
    renderVehicules();

    var map = { "#f-marque": "marque", "#f-categorie": "categorie", "#f-energie": "energie" };
    Object.keys(map).forEach(function (sel) {
      var node = $(sel);
      if (node) node.addEventListener("change", function () { etat[map[sel]] = node.value; etat.montre = PLAFOND; renderVehicules(); });
    });

    // bouton "Voir les autres" : affiche tout le reste du catalogue
    var vp = $("#voir-plus");
    if (vp) vp.addEventListener("click", function () {
      etat.montre = vehicules.length + 1;
      renderVehicules();
    });

    // recherche du hero
    var hf = $("#hero-form");
    if (hf) hf.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var q = $("#hero-q");
      etat.q = q ? q.value.trim() : "";
      etat.montre = PLAFOND;
      renderVehicules();
      var cible = $("#vehicules");
      if (cible) cible.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    // menu mobile
    var burger = $("#burger"), nav = $("#nav");
    if (burger && nav) burger.addEventListener("click", function () { nav.classList.toggle("open"); });
    $all("#nav a").forEach(function (a) {
      a.addEventListener("click", function () { if (nav) nav.classList.remove("open"); });
    });

    // formulaire de contact -> message WhatsApp pre-rempli (aucun serveur requis)
    var form = $("#contact-form");
    if (form) form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var nom = ($("#c-nom") || {}).value || "";
      var tel = ($("#c-tel") || {}).value || "";
      var besoin = ($("#c-besoin") || {}).value || "";
      var msg = "Bonjour Damba Auto,\nNom : " + nom + "\nTéléphone : " + tel + "\nBesoin : " + besoin;
      window.open(waLink(msg), "_blank", "noopener");
    });

    // annee dans le pied de page
    var y = $("#year"); if (y) y.textContent = new Date().getFullYear();

    // apparition au scroll
    var reveals = $all(".reveal");
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
      reveals.forEach(function (n) { io.observe(n); });
    } else {
      reveals.forEach(function (n) { n.classList.add("in"); });
    }
  }

  function boot() {
    loadVehicules().then(function (list) { vehicules = list; wire(); });
  }

  // PWA : enregistre le service worker (installation sur l'ecran d'accueil + hors ligne).
  function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    var https = location.protocol === "https:";
    var local = location.hostname === "localhost" || location.hostname === "127.0.0.1";
    if (!https && !local) return;
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }

  registerServiceWorker();
  if (document.readyState !== "loading") boot();
  else document.addEventListener("DOMContentLoaded", boot);
})();
