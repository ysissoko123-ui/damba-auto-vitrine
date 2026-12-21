/* Bandeau publicitaire défilant — Damba Auto.
   Construit le ruban à partir de window.DAMBA_TICKER (config.js).
   Aucun innerHTML : construction DOM (compatible CSP stricte). */
(function () {
  "use strict";
  var track = document.getElementById("tk-track");
  if (!track) return;

  var raw = window.DAMBA_TICKER || [];
  var items = [];
  raw.forEach(function (x) {
    if (typeof x === "string") items.push({ text: x });
    else if (x && x.text) items.push(x);
  });
  if (!items.length) return;

  function makeItem(it) {
    var node = it.href ? document.createElement("a") : document.createElement("span");
    node.className = "tk-item";
    if (it.href) {
      node.setAttribute("href", it.href);
      if (/^https?:/i.test(it.href)) {
        node.setAttribute("target", "_blank");
        node.setAttribute("rel", "noopener");
      }
    }
    node.textContent = it.text;
    return node;
  }

  // Deux passages pour une boucle continue (translateX -50%).
  var frag = document.createDocumentFragment();
  for (var pass = 0; pass < 2; pass++) {
    items.forEach(function (it) { frag.appendChild(makeItem(it)); });
  }
  track.textContent = "";
  track.appendChild(frag);

  function size() {
    var half = track.scrollWidth / 2;
    if (half > 0) {
      var dur = Math.max(16, Math.round(half / 70));
      track.style.setProperty("--tk-dur", dur + "s");
      track.style.animationDuration = dur + "s";
    }
  }
  if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
    document.fonts.ready.then(size);
  }
  window.addEventListener("load", size);
  size();
})();
