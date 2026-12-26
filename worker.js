/* ============================================================
   Damba Auto SARL — Worker Cloudflare.
   Rôle : servir les photos des véhicules (hébergées chez Supabase)
   depuis dambaauto.com LUI-MÊME (même origine), pour qu'elles
   s'affichent même si le réseau du visiteur n'atteint pas Supabase.

   Route : /media?u=<URL Supabase encodée>  ->  renvoie l'image.
   Tout le reste : fichiers statiques du site (comportement inchangé).

   Sécurité : seules les URLs du projet Supabase de Damba Auto (https)
   sont acceptées. Aucune autre destination n'est proxifiée.
   ============================================================ */

const SUPABASE_HOST = "yavmrthktlizhjzhudxb.supabase.co";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/media") {
      return proxyImage(url);
    }

    // Tout le reste : fichiers statiques du site (comportement inchangé).
    return env.ASSETS.fetch(request);
  },
};

async function proxyImage(url) {
  const raw = url.searchParams.get("u");
  if (!raw) return new Response("Parametre manquant", { status: 400 });

  let target;
  try {
    target = new URL(raw);
  } catch (e) {
    return new Response("URL invalide", { status: 400 });
  }

  // On ne proxifie QUE le stockage du projet Supabase de Damba Auto.
  if (target.protocol !== "https:" || target.hostname !== SUPABASE_HOST) {
    return new Response("Interdit", { status: 403 });
  }

  const upstream = await fetch(target.toString(), {
    method: "GET",
    cf: { cacheEverything: true, cacheTtl: 604800 }, // cache 7 jours au bord
  });

  if (!upstream.ok) {
    return new Response("Image indisponible", { status: 502 });
  }

  const headers = new Headers();
  headers.set("Content-Type", upstream.headers.get("Content-Type") || "image/jpeg");
  headers.set("Cache-Control", "public, max-age=604800, immutable");
  headers.set("X-Content-Type-Options", "nosniff");
  return new Response(upstream.body, { status: 200, headers });
}
