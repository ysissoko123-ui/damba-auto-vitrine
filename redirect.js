/* Renvoi automatique : depuis les anciennes adresses (GitHub Pages, Vercel)
   vers l'adresse officielle, hebergee sur Cloudflare.
   Sans effet sur Cloudflare ni en local. */
(function () {
  try {
    var h = location.hostname;
    var anciens = [
      "ysissoko123-ui.github.io",
      "damba-auto-vitrine.vercel.app",
      "damba-auto.heartbreaking-foxtail.workers.dev"
    ];
    for (var i = 0; i < anciens.length; i++) {
      if (h === anciens[i]) {
        var p = location.pathname.replace(/^\/damba-auto-vitrine/, "");
        location.replace("https://damba-auto.damba-auto.workers.dev" + p + location.search + location.hash);
        return;
      }
    }
  } catch (e) {}
})();
