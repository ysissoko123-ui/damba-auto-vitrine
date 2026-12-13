/* Renvoi automatique : depuis l'ancienne adresse GitHub Pages
   vers l'adresse officielle (Vercel). Sans effet sur Vercel. */
(function () {
  try {
    if (location.hostname === "ysissoko123-ui.github.io") {
      var p = location.pathname.replace(/^\/damba-auto-vitrine/, "");
      location.replace("https://damba-auto-vitrine.vercel.app" + p + location.search + location.hash);
    }
  } catch (e) {}
})();
