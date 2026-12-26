/* ============================================================
   Damba Auto SARL — logique du site vitrine.
   Aucun script en ligne, aucune ressource externe, aucun eval.
   Le rendu se fait par les API du DOM (textContent) : pas d'injection HTML.
   Donnees : Supabase si configure (config.js), sinon data/*.js (secours).
   Contact : routage des numeros par activite (window.DAMBA_CONTACTS).
   ============================================================ */
(function () {
  "use strict";

  var C = window.DAMBA_CONTACTS || {
    email: "dambaautosarl@gmail.com",
    fixeVehicules: { tel: "+22320230810", label: "20 23 08 10", bureau: "Bureau des vehicules" },
    fixePieces:    { tel: "+22320257573", label: "20 25 75 73", bureau: "Bureau des pieces detachees" },
    leger:  { tel: "+22376743473", wa: "22376743473", label: "76 74 34 73" },
    lourd:  { tel: "+22377373762", wa: "22376743473", label: "77 37 37 62 / 76 74 34 73" },
    pieces: { tel: "+22376004601", wa: "22366004601", label: "66 00 46 01 / 76 00 46 01" }
  };
  var SB = window.DAMBA_SUPABASE || {};
  var MAXPH = 10;

  var vehicules = [];
  var dataSource = "ok";   // "ok" = Supabase | "cache" = derniere liste connue | "error" = indisponible
  var LS_CATALOGUE = "damba_catalogue_v1";
  var PLAFOND = 6;         // vehicules affiches au depart
  var PLAFOND_P = 6;       // pieces affichees au depart
  var etat = { q: "", marque: "", categorie: "", energie: "", montre: PLAFOND, montreP: PLAFOND_P };

  function $(s, r) { return (r || document).querySelector(s); }
  function $all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }

  /* ---------------- routage des numeros ---------------- */
  // Un article appartient a UN groupe : "leger", "lourd" ou "pieces".
  function groupeDe(v) {
    // Le champ "secteur" (piece/vehicule) prime quand il est renseigne.
    // Sinon on lit marque + modele + categorie : un "BUS" ou un "TRACTEUR" peut
    // etre classe "Utilitaire" en base tout en etant un poids lourd.
    if (v && v.secteur === "piece") return "pieces";
    var c = String((v && v.marque) || "") + " " + String((v && v.modele) || "") + " " + String((v && v.categorie) || "");
    if (v && v.secteur === "vehicule") {
      if (/camion|engin|poids|bus|autocar|minibus|tracteur|benne|pelle|chargeuse|bulldozer|semi|tombereau|10 roues|6 roues|2 pont|remorque/i.test(c)) return "lourd";
      return "leger";
    }
    if (/pi[e\u00e8]ce|piece|filtre|batterie|pneu|plaquette|frein|amortisseur|alternateur|d[\u00e9]marreur|radiateur|phare|pare-chocs|r[\u00e9]troviseur|courroie|bougie|essuie/i.test(c)) return "pieces";
    if (/camion|engin|poids|bus|autocar|minibus|tracteur|benne|pelle|chargeuse|bulldozer|semi|tombereau|10 roues|6 roues|2 pont|remorque/i.test(c)) return "lourd";
    return "leger";
  }
  function commercialOf(g) { return g === "lourd" ? C.lourd : g === "pieces" ? C.pieces : C.leger; }
  function fixeOf(g) { return g === "pieces" ? C.fixePieces : C.fixeVehicules; }

  function waLink(wa, msg) {
    return "https://wa.me/" + wa + "?text=" + encodeURIComponent(msg);
  }

  function imgFor(type) { return "img/" + (type || "berline") + ".svg"; }

  // Les photos viennent de Supabase. On les sert via dambaauto.com (meme origine)
  // pour qu'elles s'affichent meme si le reseau du visiteur n'atteint pas Supabase.
  function proxyImg(u) {
    if (!u) return u;
    return /supabase\.co/i.test(u) ? "/media?u=" + encodeURIComponent(u) : u;
  }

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

  // Derniere liste connue (Supabase), gardee sur l'appareil : elle permet de montrer
  // les VRAIS vehicules (avec leurs photos) meme si Supabase est momentanement
  // injoignable. On n'affiche JAMAIS de vehicules de demonstration a la place.
  function lireCache() {
    try {
      var raw = window.localStorage.getItem(LS_CATALOGUE);
      if (!raw) return [];
      var a = JSON.parse(raw);
      return (a && a.length) ? a : [];
    } catch (e) { return []; }
  }
  function ecrireCache(rows) {
    try { window.localStorage.setItem(LS_CATALOGUE, JSON.stringify(rows)); } catch (e) {}
  }

  // Trois tentatives espacees : un simple hoquet de reseau ne doit pas vider le catalogue.
  function chargerCatalogue(q, essais) {
    essais = essais || 3;
    return fetch(q, { headers: { apikey: SB.anonKey, Authorization: "Bearer " + SB.anonKey } })
      .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); })
      .catch(function (err) {
        if (essais > 1) {
          return new Promise(function (res) { setTimeout(res, 900); })
            .then(function () { return chargerCatalogue(q, essais - 1); });
        }
        throw err;
      });
  }

  // Chargement via dambaauto.com (meme origine) : fonctionne meme si le reseau
  // du visiteur n'atteint pas Supabase. Trois tentatives espacees.
  function chargerProxy(path, essais) {
    essais = essais || 3;
    return fetch("/api?path=" + encodeURIComponent(path))
      .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); })
      .catch(function (err) {
        if (essais > 1) {
          return new Promise(function (res) { setTimeout(res, 900); })
            .then(function () { return chargerProxy(path, essais - 1); });
        }
        throw err;
      });
  }

  function loadVehicules() {
    if (!sbReady()) {
      var c0 = lireCache();
      return Promise.resolve({ list: c0, source: c0.length ? "cache" : "error" });
    }
    var path = "/rest/v1/vehicules?select=*&order=ordre.asc,created_at.desc";
    // 1) via dambaauto.com (meme origine), 2) en direct vers Supabase.
    return chargerProxy(path)
      .catch(function () { return chargerCatalogue(SB.url + path); })
      .then(function (rows) {
        if (rows && rows.length) { ecrireCache(rows); return { list: rows, source: "ok" }; }
        var c = lireCache();
        return { list: c, source: c.length ? "cache" : "error" };
      })
      .catch(function () {
        var c = lireCache();
        return { list: c, source: c.length ? "cache" : "error" };
      });
  }

  /* ---------------- visionneuse plein ecran ---------------- */
  var lb = null, lbPhotos = [], lbIdx = 0;
  function ensureLightbox() {
    if (lb) return;
    lb = el("div", "lb");
    lb.setAttribute("role", "dialog");
    lb.setAttribute("aria-modal", "true");
    var close = el("button", "lb-close", "\u2715"); close.type = "button"; close.setAttribute("aria-label", "Fermer");
    var prev = el("button", "lb-prev", "\u2039"); prev.type = "button"; prev.setAttribute("aria-label", "Photo precedente");
    var next = el("button", "lb-next", "\u203a"); next.type = "button"; next.setAttribute("aria-label", "Photo suivante");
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
    img.src = proxyImg(lbPhotos[lbIdx]);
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

  /* ---------------- carte (vehicule ou piece) ---------------- */
  function cardOf(v) {
    var g = groupeDe(v);
    var co = commercialOf(g);
    var card = el("article", "card");

    var photos = photosOf(v);
    var thumb = el("div", "thumb");
    var img = el("img");
    img.src = photos.length ? proxyImg(photos[0]) : imgFor(v.img);
    img.alt = v.marque + " " + v.modele + " " + (v.annee || "");
    img.loading = "lazy";
    // Si une vraie photo ne se charge pas (reseau), on retombe sur le dessin : jamais d'image cassee.
    img.addEventListener("error", function () {
      if (img.dataset.fb) return;
      img.dataset.fb = "1";
      img.src = imgFor(v.img);
    });
    thumb.appendChild(img);

    var isVendu = v.statut === "Vendu";
    var badge = el("span", "badge " + (isVendu ? "vendu" : (v.nouveau ? "neuf" : "occasion")));
    badge.textContent = isVendu ? "Vendu" : (v.nouveau ? "Nouveau" : "Occasion");
    thumb.appendChild(badge);

    if (photos.length) {
      thumb.classList.add("zoom");
      if (photos.length > 1) thumb.appendChild(el("span", "pc", "\u25a7 " + photos.length));
      thumb.addEventListener("click", function () { openLb(photos, 0); });
    }
    card.appendChild(thumb);

    var body = el("div", "body");
    body.appendChild(el("div", "cat", v.categorie || ""));
    var h3 = el("h3");
    var tlink = el("a", null, v.marque + " " + v.modele);
    tlink.href = "v/" + slugOf(v);
    h3.appendChild(tlink);
    body.appendChild(h3);

    var specs = el("div", "specs");
    [v.annee, (v.km ? (v.km / 1000) + " 000 km" : null), v.energie, v.boite, v.etat]
      .filter(Boolean).forEach(function (t) { specs.appendChild(el("span", null, String(t))); });
    body.appendChild(specs);

    var actions = el("div", "price");
    var call = el("a", "btn btn-or btn-sm", "Appeler le commercial");
    call.href = "tel:" + co.tel;
    actions.appendChild(call);

    var fixe = fixeOf(g);
    var bureau = el("a", "btn btn-ghost btn-sm", "Appeler le bureau");
    bureau.href = "tel:" + fixe.tel;
    if (fixe.bureau) bureau.title = fixe.bureau + " — " + fixe.label;
    actions.appendChild(bureau);

    var msg = "Bonjour Damba Auto, je suis interesse par le " + v.marque + " " + v.modele +
      " (" + (v.annee || "") + "). Pouvez-vous m'envoyer plus d'informations ?";
    var a = el("a", "btn btn-ghost btn-sm", "WhatsApp");
    a.href = waLink(co.wa, msg);
    a.target = "_blank";
    a.rel = "noopener";
    actions.appendChild(a);
    body.appendChild(actions);

    card.appendChild(body);
    return card;
  }

  /* ---------------- filtres / rendu vehicules ---------------- */
  // Catalogue injoignable ET aucune copie locale : message honnete + bouton Reessayer.
  // On n'affiche jamais de vehicules fictifs a la place des vrais.
  function blocIndisponible() {
    var box = el("div", "empty");
    box.appendChild(el("p", null, "Le catalogue n'a pas pu se charger (connexion instable). Vos vehicules et leurs photos s'afficheront des que la connexion revient."));
    var b = el("button", "btn btn-or btn-sm", "Reessayer");
    b.type = "button";
    b.addEventListener("click", function () { rechargerCatalogue(b); });
    box.appendChild(b);
    return box;
  }

  function rechargerCatalogue(btn) {
    if (btn) { btn.disabled = true; btn.textContent = "Chargement..."; }
    loadVehicules().then(function (res) {
      vehicules = res.list; dataSource = res.source;
      ["#f-marque", "#f-categorie", "#f-energie"].forEach(function (s) {
        var n = $(s); if (!n) return;
        while (n.options.length > 1) n.remove(1);
        n.value = "";
      });
      etat.q = ""; etat.marque = ""; etat.categorie = ""; etat.energie = "";
      etat.montre = PLAFOND; etat.montreP = PLAFOND_P;
      remplirFiltres(); renderVehicules(); renderPieces();
    });
  }

  function vehiculesOnly() { return vehicules.filter(function (v) { return groupeDe(v) !== "pieces"; }); }
  function piecesOnly() { return vehicules.filter(function (v) { return groupeDe(v) === "pieces"; }); }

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
    var liste = vehiculesOnly().filter(passe);
    var montre = Math.min(etat.montre, liste.length);
    if (!liste.length) {
      if (!vehicules.length && dataSource === "error") grid.appendChild(blocIndisponible());
      else grid.appendChild(el("div", "empty", "Aucun vehicule ne correspond a votre recherche. Appelez-nous ou ecrivez-nous sur WhatsApp, nous trouvons le vehicule qu'il vous faut."));
    } else {
      liste.slice(0, montre).forEach(function (v) { grid.appendChild(cardOf(v)); });
    }
    var c = $("#vehicule-count");
    if (c) c.textContent = liste.length + (liste.length > 1 ? " resultats" : " resultat") + (dataSource === "cache" ? " (hors ligne)" : "");
    var wrap = $("#voir-plus-wrap");
    var btn = $("#voir-plus");
    if (wrap && btn) {
      if (liste.length > montre) { btn.textContent = "Voir les autres (" + (liste.length - montre) + ")"; wrap.hidden = false; }
      else wrap.hidden = true;
    }
  }

  function renderPieces() {
    var grid = $("#pieces-grid");
    if (!grid) return;
    grid.textContent = "";
    var liste = piecesOnly();
    var wrap = $("#pieces-plus-wrap");
    var empty = $("#pieces-empty");
    if (!liste.length) {
      if (empty) empty.hidden = false;
      if (wrap) wrap.hidden = true;
      return;
    }
    if (empty) empty.hidden = true;
    var montre = Math.min(etat.montreP, liste.length);
    liste.slice(0, montre).forEach(function (v) { grid.appendChild(cardOf(v)); });
    var plus = $("#pieces-plus");
    if (wrap && plus) {
      if (liste.length > montre) { plus.textContent = "Voir toutes les pieces (" + (liste.length - montre) + ")"; wrap.hidden = false; }
      else wrap.hidden = true;
    }
  }

  function uniq(list, champ) {
    var vus = [];
    list.forEach(function (v) { if (v[champ] && vus.indexOf(v[champ]) === -1) vus.push(v[champ]); });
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

  function remplirFiltres() {
    var v = vehiculesOnly();
    opter($("#f-marque"), uniq(v, "marque"));
    opter($("#f-categorie"), uniq(v, "categorie"));
    opter($("#f-energie"), uniq(v, "energie"));
  }

  /* ---------------- interactions ---------------- */
  function wire() {
    remplirFiltres();
    renderVehicules();
    renderPieces();

    var map = { "#f-marque": "marque", "#f-categorie": "categorie", "#f-energie": "energie" };
    Object.keys(map).forEach(function (sel) {
      var node = $(sel);
      if (node) node.addEventListener("change", function () { etat[map[sel]] = node.value; etat.montre = PLAFOND; renderVehicules(); });
    });

    var vp = $("#voir-plus");
    if (vp) vp.addEventListener("click", function () { etat.montre = vehiculesOnly().length + 1; renderVehicules(); });
    var pp = $("#pieces-plus");
    if (pp) pp.addEventListener("click", function () { etat.montreP = piecesOnly().length + 1; renderPieces(); });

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

    var burger = $("#burger"), nav = $("#nav");
    if (burger && nav) burger.addEventListener("click", function () { nav.classList.toggle("open"); });
    $all("#nav a").forEach(function (a) {
      a.addEventListener("click", function () { if (nav) nav.classList.remove("open"); });
    });

    /* --- tab bar iOS : masquage au défilement + onglet actif --- */
    var tabbar = $("#tabbar");
    if (tabbar) {
      var lastY = window.pageYOffset || 0, ticking = false;
      function onScroll() {
        var y = window.pageYOffset || 0;
        if (Math.abs(y - lastY) > 6) {
          if (y > 160 && y > lastY) tabbar.classList.add("hide");
          else tabbar.classList.remove("hide");
          lastY = y;
        }
        ticking = false;
      }
      window.addEventListener("scroll", function () {
        if (!ticking) { ticking = true; window.requestAnimationFrame(onScroll); }
      }, { passive: true });

      var liens = $all("#tabbar a");
      var cibles = liens.map(function (a) {
        var h = a.getAttribute("href") || "";
        return h.charAt(0) === "#" ? document.querySelector(h) : null;
      });
      if ("IntersectionObserver" in window) {
        var ioTab = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) {
            if (!en.isIntersecting) return;
            var i = cibles.indexOf(en.target);
            if (i < 0) return;
            liens.forEach(function (a, k) { a.classList.toggle("on", k === i); });
          });
        }, { rootMargin: "-45% 0px -50% 0px" });
        cibles.forEach(function (n) { if (n) ioTab.observe(n); });
      }
    }

    var form = $("#contact-form");
    function formData() {
      return {
        nom: ($("#c-nom") || {}).value || "",
        tel: ($("#c-tel") || {}).value || "",
        email: ($("#c-email") || {}).value || "",
        besoin: ($("#c-besoin") || {}).value || ""
      };
    }
    function corpsMessage(d) {
      return "Bonjour Damba Auto,\nNom : " + d.nom + "\nTelephone : " + d.tel +
        (d.email ? "\nEmail : " + d.email : "") + "\nBesoin : " + d.besoin;
    }
    function mailtoDevis() {
      var d = formData();
      return "mailto:" + (C.email || "dambaautosarl@gmail.com") +
        "?subject=" + encodeURIComponent("Demande de devis \u2014 Damba Auto") +
        "&body=" + encodeURIComponent(corpsMessage(d));
    }
    function setHint(txt, etat) {
      var h = $("#form-hint");
      if (!h) return;
      h.textContent = txt;
      h.className = "hint" + (etat ? " " + etat : "");
    }
    if (form) form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var d = formData();
      if (!d.nom || !d.besoin) { alert("Indiquez au moins votre nom et votre besoin."); return; }
      var key = (window.DAMBA_WEB3FORMS_KEY || "").trim();
      if (!key) { window.location.href = mailtoDevis(); return; }
      var btn = form.querySelector('button[type="submit"]');
      var libelle = btn ? btn.textContent : "";
      if (btn) { btn.disabled = true; btn.textContent = "Envoi en cours\u2026"; }
      setHint("Envoi en cours\u2026", "");
      fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({
          access_key: key,
          subject: "Nouvelle demande de devis \u2014 Damba Auto",
          from_name: "Site Damba Auto (dambaauto.com)",
          name: d.nom,
          email: d.email,
          telephone: d.tel,
          message: d.besoin
        })
      }).then(function (r) { return r.json(); }).then(function (res) {
        if (res && res.success) {
          form.reset();
          setHint("Merci ! Votre demande est bien envoy\u00e9e \u00e0 Damba Auto. Le bureau vous r\u00e9pond par e-mail.", "ok");
        } else {
          setHint("L'envoi a \u00e9chou\u00e9. \u00c9crivez-nous \u00e0 " + (C.email || "dambaautosarl@gmail.com") + ".", "err");
        }
      }).catch(function () {
        setHint("L'envoi a \u00e9chou\u00e9. \u00c9crivez-nous \u00e0 " + (C.email || "dambaautosarl@gmail.com") + ".", "err");
      }).then(function () {
        if (btn) { btn.disabled = false; btn.textContent = libelle; }
      });
    });

    var y = $("#year"); if (y) y.textContent = new Date().getFullYear();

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
    loadVehicules().then(function (res) { vehicules = res.list; dataSource = res.source; wire(); });
  }

  /* L'enregistrement du service worker et la mise a jour automatique
     sont geres par maj.js (charge avant app.js). */

  if (document.readyState !== "loading") boot();
  else document.addEventListener("DOMContentLoaded", boot);
})();
