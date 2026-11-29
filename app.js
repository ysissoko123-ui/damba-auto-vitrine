/* ============================================================
   Damba Auto SARL — logique du site vitrine.
   Aucun script en ligne, aucune ressource externe, aucun eval.
   Le rendu se fait par les API du DOM (textContent) : pas d'injection HTML.
   Les donnees sont chargees depuis data/*.js (fonctionne en ligne et hors ligne).
   ============================================================ */
(function () {
  "use strict";

  var CONFIG = {
    whatsapp: "22376743473",          // format international, sans + ni espace
    tel1: "+22320230810",             // +223 20 23 08 10
    tel2: "+22376743473"              // 76 74 34 73
  };

  var vehicules = window.DAMBA_VEHICULES || [];
  var locations = window.DAMBA_LOCATION || [];
  var etat = { q: "", marque: "", categorie: "", budget: "", energie: "" };

  function $(s, r) { return (r || document).querySelector(s); }
  function $all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }

  function fcfa(n) {
    if (n == null) return "Prix sur demande";
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " FCFA";
  }

  function waLink(msg) {
    return "https://wa.me/" + CONFIG.whatsapp + "?text=" + encodeURIComponent(msg);
  }

  function imgFor(type) { return "img/" + (type || "berline") + ".svg"; }

  /* ---------------- vehicules ---------------- */
  function vehiculeCard(v) {
    var card = el("article", "card");

    var thumb = el("div", "thumb");
    var img = el("img");
    img.src = imgFor(v.img);
    img.alt = v.marque + " " + v.modele + " " + v.annee;
    img.loading = "lazy";
    thumb.appendChild(img);

    var isVendu = v.statut === "Vendu";
    var badge = el("span", "badge " + (isVendu ? "vendu" : (v.nouveau ? "neuf" : "occasion")));
    badge.textContent = isVendu ? "Vendu" : (v.nouveau ? "Nouveau" : "Occasion");
    thumb.appendChild(badge);
    card.appendChild(thumb);

    var body = el("div", "body");
    body.appendChild(el("div", "cat", v.categorie || ""));
    body.appendChild(el("h3", null, v.marque + " " + v.modele));

    var specs = el("div", "specs");
    [v.annee, (v.km ? (v.km / 1000) + " 000 km" : null), v.energie, v.boite, v.etat]
      .filter(Boolean).forEach(function (t) { specs.appendChild(el("span", null, String(t))); });
    body.appendChild(specs);

    var price = el("div", "price");
    var val = el("div", "val");
    val.appendChild(document.createTextNode(fcfa(v.prix)));
    val.appendChild(el("small", null, v.prix == null ? "" : "prix indicatif · à confirmer"));
    price.appendChild(val);

    var msg = "Bonjour Damba Auto, je suis interesse par le " + v.marque + " " + v.modele +
      " (" + v.annee + "). Pouvez-vous m'envoyer plus d'informations ?";
    var a = el("a", "btn btn-or btn-sm", "Détails");
    a.href = waLink(msg);
    a.target = "_blank";
    a.rel = "noopener";
    price.appendChild(a);
    body.appendChild(price);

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
    if (etat.budget) {
      var parts = etat.budget.split("-");
      var lo = parseInt(parts[0], 10) * 1000000;
      var hi = parts[1] ? parseInt(parts[1], 10) * 1000000 : Infinity;
      if (v.prix == null || v.prix < lo || v.prix > hi) return false;
    }
    return true;
  }

  function renderVehicules() {
    var grid = $("#vehicule-grid");
    if (!grid) return;
    grid.textContent = "";
    var liste = vehicules.filter(passe);
    if (!liste.length) {
      grid.appendChild(el("div", "empty", "Aucun véhicule ne correspond à votre recherche. Appelez-nous ou écrivez-nous sur WhatsApp, nous trouvons le véhicule qu'il vous faut."));
    } else {
      liste.forEach(function (v) { grid.appendChild(vehiculeCard(v)); });
    }
    var c = $("#vehicule-count");
    if (c) c.textContent = liste.length + (liste.length > 1 ? " véhicules" : " véhicule");
  }

  function remplirFiltres() {
    function uniq(champ) {
      var vus = [];
      vehicules.forEach(function (v) { if (v[champ] && vus.indexOf(v[champ]) === -1) vus.push(v[champ]); });
      return vus.sort();
    }
    function opter(sel, valeurs, label) {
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

  /* ---------------- location ---------------- */
  function renderLocation() {
    var grid = $("#location-grid");
    if (!grid) return;
    locations.forEach(function (v) {
      var c = el("article", "loc");
      var thumb = el("div", "thumb");
      var img = el("img");
      img.src = imgFor(v.img); img.alt = v.marque + " " + v.modele; img.loading = "lazy";
      thumb.appendChild(img); c.appendChild(thumb);
      var body = el("div", "body");
      body.appendChild(el("h3", null, v.marque + " " + v.modele));
      body.appendChild(el("div", "u", v.usage || ""));
      body.appendChild(el("p", null, v.description || ""));
      var tag = el("span", "tag", v.avecChauffeur ? "Avec ou sans chauffeur" : "Sans chauffeur");
      body.appendChild(tag);
      var a = el("a", "btn btn-ghost btn-sm", "Demander un devis");
      a.href = waLink("Bonjour Damba Auto, je souhaite louer un " + v.marque + " " + v.modele + " (" + v.annee + ").");
      a.target = "_blank"; a.rel = "noopener";
      body.appendChild(a);
      c.appendChild(body);
      grid.appendChild(c);
    });
  }

  /* ---------------- interactions ---------------- */
  function wire() {
    remplirFiltres();
    renderVehicules();
    renderLocation();

    var map = { "#f-marque": "marque", "#f-categorie": "categorie", "#f-budget": "budget", "#f-energie": "energie" };
    Object.keys(map).forEach(function (sel) {
      var node = $(sel);
      if (node) node.addEventListener("change", function () { etat[map[sel]] = node.value; renderVehicules(); });
    });

    // recherche du hero
    var hf = $("#hero-form");
    if (hf) hf.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var q = $("#hero-q");
      etat.q = q ? q.value.trim() : "";
      var b = $("#hero-budget");
      etat.budget = b ? b.value : "";
      var fb = $("#f-budget"); if (fb) fb.value = etat.budget;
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

  if (document.readyState !== "loading") wire();
  else document.addEventListener("DOMContentLoaded", wire);
})();
