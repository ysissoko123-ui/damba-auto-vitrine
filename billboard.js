/* ============================================================
   Damba Auto SARL — Panneau publicitaire défilant (billboard).
   ------------------------------------------------------------
   Source des contenus, dans l'ordre :
     1. table Supabase « bannieres » (actif = true, tri par « ordre »)
     2. window.DAMBA_BANNIERES (config.js) — secours hors ligne
     3. window.DAMBA_TICKER (config.js)    — secours texte seul
     4. la première diapositive écrite en dur dans index.html
   Aucune injection HTML : construction par les API du DOM.
   Aucune ressource externe, aucun eval (CSP script-src 'self').
   ============================================================ */
(function () {
  "use strict";

  var view = document.getElementById("bb-view");
  var dotsBox = document.getElementById("bb-dots");
  if (!view || !dotsBox) return;

  var SB = window.DAMBA_SUPABASE || {};
  var DELAY = 6000;              // 6 s entre deux diapositives
  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- utilitaires ---------- */
  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }
  function safeUrl(u) {
    if (!u) return "";
    u = String(u).trim();
    if (/^https?:\/\//i.test(u)) return u;
    if (/^(img|icons)\//.test(u)) return u;          // chemin local du site
    return "";
  }
  function isHttp(u) { return /^https?:\/\//i.test(u || ""); }

  // Photos Supabase servies via dambaauto.com (meme origine).
  function proxyImg(u) {
    if (!u) return u;
    return /supabase\.co/i.test(u) ? "/media?u=" + encodeURIComponent(u) : u;
  }

  /* ---------- normalisation des données ---------- */
  function normalize(list) {
    var out = [];
    var today = new Date().toISOString().slice(0, 10);
    (list || []).forEach(function (x) {
      if (!x) return;
      if (typeof x === "string") { if (x.trim()) out.push({ texte: x }); return; }
      if (x.actif === false) return;
      if (x.date_debut && String(x.date_debut).slice(0, 10) > today) return;
      if (x.date_fin && String(x.date_fin).slice(0, 10) < today) return;
      var o = {
        titre: x.titre || x.title || "",
        texte: x.texte || x.text || "",
        image: x.image_url || x.image || "",
        lien: x.lien || x.href || "",
        tag: x.tag || x.libelle || ""
      };
      if (o.titre || o.texte || o.image) out.push(o);
    });
    return out;
  }

  /* ---------- construction d'une diapositive ---------- */
  function slideOf(item, index) {
    var s = el("article", "bb-slide");
    if (index === 0) s.classList.add("on");

    var img = safeUrl(item.image);
    if (img) {
      var im = el("img");
      im.src = proxyImg(img);
      im.alt = item.titre || "Damba Auto";
      if (index > 0) im.loading = "lazy";
      if (index === 0) im.setAttribute("fetchpriority", "high");
      s.appendChild(im);
      /* un emblème/logo se présente entier, pas recadré */
      if (/logo|embleme|emblem|icon/i.test(img)) s.classList.add("logo");
    } else {
      s.classList.add("noimg");
    }

    if (item.titre || item.texte || item.tag || item.lien) {
      var box = el("div", "bb-txt");
      if (item.tag) box.appendChild(el("span", "bb-tag", item.tag));
      if (item.titre) box.appendChild(el("h2", null, item.titre));
      if (item.texte) box.appendChild(el("p", null, item.texte));
      var href = safeUrl(item.lien) || item.lien || "";
      if (href) {
        var a = el("a", "btn btn-or", "En savoir plus");
        a.href = href;
        if (isHttp(href)) { a.target = "_blank"; a.rel = "noopener"; }
        box.appendChild(a);
      }
      s.appendChild(box);
    }
    return s;
  }

  /* ---------- état ---------- */
  var slides = [], idx = 0, timer = null, paused = false;

  function show(i) {
    if (!slides.length) return;
    idx = (i + slides.length) % slides.length;
    slides.forEach(function (s, k) { s.classList.toggle("on", k === idx); });
    Array.prototype.forEach.call(dotsBox.children, function (d, k) {
      d.classList.toggle("on", k === idx);
      d.setAttribute("aria-current", k === idx ? "true" : "false");
    });
    var c = document.getElementById("bb-count");
    if (c) c.textContent = (idx + 1) + " / " + slides.length;
  }
  function next() { show(idx + 1); }
  function prev() { show(idx - 1); }

  function play() {
    stop();
    if (REDUCED || slides.length < 2 || paused) return;
    timer = window.setInterval(next, DELAY);
  }
  function stop() { if (timer) { window.clearInterval(timer); timer = null; } }

  function build(items) {
    if (!items.length) return false;          // on garde la diapositive statique

    // purge : on retire la diapositive écrite en dur
    view.textContent = "";
    dotsBox.textContent = "";

    slides = items.map(function (it, i) { return slideOf(it, i); });
    slides.forEach(function (s) { view.appendChild(s); });

    if (slides.length > 1) {
      items.forEach(function (it, i) {
        var d = el("button", "bb-dot" + (i === 0 ? " on" : ""));
        d.type = "button";
        d.setAttribute("aria-label", "Annonce " + (i + 1));
        d.addEventListener("click", function () { show(i); play(); });
        dotsBox.appendChild(d);
      });

      var counter = el("span", "bb-count", "1 / " + slides.length);
      counter.id = "bb-count";
      view.appendChild(counter);

      var bPrev = el("button", "bb-nav bb-prev", "\u2039");
      bPrev.type = "button"; bPrev.setAttribute("aria-label", "Annonce précédente");
      bPrev.addEventListener("click", function () { prev(); play(); });
      var bNext = el("button", "bb-nav bb-next", "\u203a");
      bNext.type = "button"; bNext.setAttribute("aria-label", "Annonce suivante");
      bNext.addEventListener("click", function () { next(); play(); });
      view.appendChild(bPrev);
      view.appendChild(bNext);
    } else {
      dotsBox.hidden = true;
    }

    // pause au survol / au focus clavier
    view.addEventListener("mouseenter", function () { paused = true; stop(); });
    view.addEventListener("mouseleave", function () { paused = false; play(); });
    view.addEventListener("focusin", function () { paused = true; stop(); });
    view.addEventListener("focusout", function () { paused = false; play(); });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stop(); else play();
    });

    // balayage tactile
    var x0 = null, y0 = null;
    view.addEventListener("touchstart", function (e) {
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
    }, { passive: true });
    view.addEventListener("touchend", function (e) {
      if (x0 == null) return;
      var dx = e.changedTouches[0].clientX - x0;
      var dy = e.changedTouches[0].clientY - y0;
      x0 = y0 = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) { dx < 0 ? next() : prev(); play(); }
    }, { passive: true });

    // flèches du clavier
    view.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { prev(); play(); }
      else if (e.key === "ArrowRight") { next(); play(); }
    });

    play();
    return true;
  }

  /* ---------- chargement ---------- */
  function sbReady() {
    return SB.url && SB.anonKey && SB.url.indexOf("supabase.co") !== -1;
  }
  function fromSupabase() {
    if (!sbReady()) return Promise.reject(new Error("no-supabase"));
    var path = "/rest/v1/bannieres?select=*&actif=eq.true&order=ordre.asc,created_at.desc";
    // 1) via dambaauto.com (meme origine), 2) en direct vers Supabase.
    return fetch("/api?path=" + encodeURIComponent(path))
      .catch(function () { return fetch(SB.url + path, { headers: { apikey: SB.anonKey, Authorization: "Bearer " + SB.anonKey } }); })
      .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); })
      .then(function (rows) { return normalize(rows); });
  }

  function boot() {
    fromSupabase()
      .then(function (items) { if (!build(items)) local(); })
      .catch(function () { local(); });
  }
  function local() {
    var items = normalize(window.DAMBA_BANNIERES || []);
    if (items.length) { build(items); return; }
    build(normalize(window.DAMBA_TICKER || []));
  }

  if (document.readyState !== "loading") boot();
  else document.addEventListener("DOMContentLoaded", boot);
})();
