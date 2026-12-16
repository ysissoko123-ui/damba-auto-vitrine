/* ============================================================
   Damba Auto SARL — visionneuse photos des fiches vehicule (/v/...).
   Corrige le bug : les photos ne doivent PLUS ouvrir l'URL brute
   Supabase dans un nouvel onglet. Elles s'ouvrent dans une
   visionneuse plein ecran, sur place.
   Aucun script en ligne, aucun eval, aucune injection HTML.
   ============================================================ */
(function () {
  "use strict";

  var phs = Array.prototype.slice.call(document.querySelectorAll(".gallery .ph"));
  if (!phs.length) return;

  var photos = phs.map(function (b) { return b.getAttribute("data-full"); });
  var lb = null, idx = 0;

  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }

  function build() {
    lb = el("div", "vlb");
    lb.setAttribute("role", "dialog");
    lb.setAttribute("aria-modal", "true");
    var close = el("button", "vlb-close", "\u2715"); close.type = "button"; close.setAttribute("aria-label", "Fermer");
    var prev = el("button", "vlb-prev", "\u2039"); prev.type = "button"; prev.setAttribute("aria-label", "Photo precedente");
    var next = el("button", "vlb-next", "\u203a"); next.type = "button"; next.setAttribute("aria-label", "Photo suivante");
    var img = el("img", "vlb-img");
    var count = el("div", "vlb-count");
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

  function refresh() {
    lb.querySelector(".vlb-img").src = photos[idx];
    lb.querySelector(".vlb-count").textContent = (idx + 1) + " / " + photos.length;
    var single = photos.length < 2;
    lb.querySelector(".vlb-prev").hidden = single;
    lb.querySelector(".vlb-next").hidden = single;
  }
  function step(d) { idx = (idx + d + photos.length) % photos.length; refresh(); }
  function openLb(i) {
    if (!lb) build();
    idx = i || 0; refresh();
    lb.classList.add("open");
    document.documentElement.style.overflow = "hidden";
  }
  function closeLb() {
    if (lb) lb.classList.remove("open");
    document.documentElement.style.overflow = "";
  }

  phs.forEach(function (b, i) {
    b.addEventListener("click", function () { openLb(i); });
  });
})();
