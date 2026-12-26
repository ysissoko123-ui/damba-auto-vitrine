/* ============================================================
   Damba Auto SARL — Worker Cloudflare.
   Rôle : faire passer les PHOTOS et les DONNÉES des véhicules
   (hébergées chez Supabase) par dambaauto.com LUI-MÊME (même origine),
   pour que tout s'affiche même si le réseau du visiteur n'atteint
   pas Supabase.

   Routes :
     /media?u=<URL Supabase encodée>  -> renvoie l'image
     /api?path=<chemin REST encodé>   -> renvoie les données JSON
   Tout le reste : fichiers statiques du site (comportement inchangé).

   Sécurité : seules les URLs du projet Supabase de Damba Auto sont
   acceptées (hôte fixe, chemins /rest/v1/... uniquement).
   ============================================================ */

const SUPABASE_HOST = "yavmrthktlizhjzhudxb.supabase.co";
// Clé « publishable » Supabase : PUBLIQUE (déjà exposée dans config.js du site).
const SUPABASE_KEY = "sb_publishable_eq_kJ0UyzgYDZ_UCjIfQlA_u9aNZ5dL";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/media") return proxyImage(url);
    if (url.pathname === "/api") return proxyApi(url);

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

async function proxyApi(url) {
  const path = url.searchParams.get("path");
  // On n'autorise QUE l'API REST du projet (jamais une autre destination).
  if (!path || path.charAt(0) !== "/" || path.indexOf("/rest/v1/") !== 0) {
    return new Response("Interdit", { status: 403 });
  }

  const upstream = await fetch("https://" + SUPABASE_HOST + path, {
    headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY },
  });

  const body = await upstream.arrayBuffer();
  return new Response(body, {
    status: upstream.status,
    headers: {
      "Content-Type": upstream.headers.get("Content-Type") || "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
