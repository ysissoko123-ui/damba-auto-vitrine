#!/usr/bin/env python3
"""Genere une page statique par vehicule + le sitemap, depuis Supabase.

Usage :  python tools/generate_pages.py
Aucune dependance externe (urllib uniquement).
Regenere :  v/<slug>.html  et  sitemap.xml
"""
import json, os, re, sys, unicodedata, datetime, urllib.request, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.environ.get("SITE_URL", "https://dambaauto.com").rstrip("/")
# --- Routage des numeros (regle metier Damba Auto) ---
FIXE_VEH    = "+223" + "20230810"   # bureau des vehicules (administratif vehicules)
FIXE_PIECES = "+223" + "20257573"   # bureau des pieces detachees (administratif pieces)
LEGER  = {"phone": "+223" + "76743473", "wa": "22376743473", "label": "76 74 34 73"}
LOURD  = {"phone": "+223" + "77373762", "wa": "22376743473", "label": "77 37 37 62 / 76 74 34 73"}
PIECES = {"phone": "+223" + "76004601", "wa": "22366004601", "label": "66 00 46 01 / 76 00 46 01"}
EMAIL  = "dambaautosarl@gmail.com"


def groupe_of(v):
    if v.get("secteur") == "piece":
        return "pieces"
    c = " ".join(str(v.get(k) or "") for k in ("marque", "modele", "categorie"))
    if v.get("secteur") == "vehicule":
        if re.search(r"camion|engin|poids|bus|autocar|minibus|tracteur|benne|pelle|chargeuse|bulldozer|semi|tombereau|10 roues|6 roues|2 pont|remorque", c, re.I):
            return "lourd"
        return "leger"
    if re.search(r"pi[e\u00e8]ce|piece|filtre|batterie|pneu|plaquette|frein|amortisseur|alternateur|d[\u00e9]marreur|radiateur|phare|pare-chocs|r[\u00e9]troviseur|courroie|bougie|essuie", c, re.I):
        return "pieces"
    if re.search(r"camion|engin|poids|bus|autocar|minibus|tracteur|benne|pelle|chargeuse|bulldozer|semi|tombereau|10 roues|6 roues|2 pont|remorque", c, re.I):
        return "lourd"
    return "leger"


def read_cfg():
    t = open(os.path.join(ROOT, "config.js"), encoding="utf-8").read()
    url = re.search(r'url:\s*"([^"]+)"', t).group(1)
    key = re.search(r'anonKey:\s*"([^"]+)"', t).group(1)
    return url, key


def slugify(s):
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def slug_of(v):
    return "%s-%s-%s-%s" % (slugify(v["marque"]), slugify(v["modele"]),
                            v.get("annee") or "", str(v["id"])[:6])


def esc(s):
    return (str(s if s is not None else "").replace("&", "&amp;").replace("<", "&lt;")
            .replace(">", "&gt;").replace('"', "&quot;"))


def media(u):
    """Sert une image Supabase via dambaauto.com (meme origine) : /media?u=...
    Ainsi les photos s'affichent meme si le reseau du visiteur n'atteint pas Supabase."""
    if u and "supabase.co" in u:
        return "/media?u=" + urllib.parse.quote(u, safe="")
    return u


def fetch_vehicles(url, key):
    q = url + "/rest/v1/vehicules?select=*&order=ordre.asc,created_at.desc"
    req = urllib.request.Request(q, headers={"apikey": key, "Authorization": "Bearer " + key})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


TEMPLATE = """<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data: https://*.supabase.co; style-src 'self'; script-src 'self' https://static.cloudflareinsights.com; connect-src 'self' https://*.supabase.co https://cloudflareinsights.com; base-uri 'none'; form-action 'none'; object-src 'none'">
<meta name="theme-color" content="#f2f2f7" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0a0b0e" media="(prefers-color-scheme: dark)">
<meta name="color-scheme" content="light dark">
<title>{{TITLE}}</title>
<meta name="description" content="{{DESC}}">
<link rel="canonical" href="{{URL}}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Damba Auto SARL">
<meta property="og:title" content="{{TITLE}}">
<meta property="og:description" content="{{DESC}}">
<meta property="og:image" content="{{IMG}}">
<meta property="og:url" content="{{URL}}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../icons/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="../styles.css">
<link rel="stylesheet" href="../vehicule.css">
<script type="application/ld+json">{{JSONLD}}</script>
</head>
<body>
<header class="vh">
  <div class="wrap vh-in">
    <a class="vh-brand" href="../"><img src="../img/logo-officiel.png" alt="Damba Auto SARL"><span><b>DAMBA AUTO</b> SARL</span></a>
    <span class="vh-grow"></span>
    <a class="btn btn-ghost btn-sm" href="../#vehicules">← Catalogue</a>
  </div>
</header>
<main class="wrap">
  <p class="vh-cat">{{CATEGORIE}}</p>
  <h1>{{H1}}</h1>
  <p class="vh-statut">{{STATUT}}</p>

  <div class="gallery">{{GALLERY}}</div>

  <div class="vh-grid">
    <ul class="vh-specs">{{SPECS}}</ul>
    <div class="vh-cta">
      <p class="vh-desc">{{DESC_LONG}}</p>
      <a class="btn btn-or btn-lg" href="tel:{{PHONE}}">Appeler le commercial : {{COL}}</a>
      <a class="btn btn-ghost btn-lg" href="{{WA}}" target="_blank" rel="noopener">WhatsApp</a>
      <a class="btn btn-ghost btn-lg" href="tel:{{FIXE}}">Appeler le bureau : {{FIXELABEL}}</a>
      <a class="btn btn-ghost btn-lg" href="mailto:{{EMAIL}}?subject=Commande%20ou%20partenariat%20%E2%80%94%20Damba%20Auto">Commander ou devenir partenaire (e-mail)</a>
      <p class="vh-note">Prix et disponibilité communiqués par téléphone ou par e-mail. Parc Damba Auto — Bamako, Mali.</p>
    </div>
  </div>
</main>
<footer class="vh-foot wrap">
  <p>Damba Auto SARL — Vente, import et pièces de véhicules à Bamako, Mali. « Votre mobilité, notre priorité ! »</p>
</footer>
<script src="../vehicule.js"></script>
</body>
</html>
"""


def render(v):
    slug = slug_of(v)
    g = groupe_of(v)
    co = LOURD if g == "lourd" else (PIECES if g == "pieces" else LEGER)
    fixe = FIXE_PIECES if g == "pieces" else FIXE_VEH
    fixe_label = "20 25 75 73" if g == "pieces" else "20 23 08 10"
    url = "%s/v/%s" % (SITE, slug)
    nom = "%s %s" % (v["marque"], v["modele"])
    titre = "%s %s %s — Damba Auto Bamako" % (v["marque"], v["modele"], v.get("annee") or "")
    long_desc = v.get("description") or ("%s %s %s disponible chez Damba Auto SARL à Bamako."
                                         % (v["marque"], v["modele"], v.get("annee") or ""))
    meta_desc = long_desc[:300]

    photos = [p for p in (v.get("photos") or []) if p] or ["%s/img/%s.svg" % (SITE, v.get("img") or "berline")]
    gallery = "".join(
        '<button class="ph" type="button" data-full="%s" aria-label="Agrandir la photo %d"><img src="%s" alt="%s — photo %d" loading="lazy"></button>'
        % (esc(media(p)), i + 1, esc(media(p)), esc(nom), i + 1) for i, p in enumerate(photos))

    specs = []
    for lbl, val in [("Année", v.get("annee")), ("Kilométrage", ("%s km" % format(v["km"], ",").replace(",", " ")) if v.get("km") else None),
                     ("Énergie", v.get("energie")), ("Boîte", v.get("boite")), ("État", v.get("etat")), ("Catégorie", v.get("categorie"))]:
        if val:
            specs.append('<li><span>%s</span><b>%s</b></li>' % (esc(lbl), esc(val)))
    stock = "InStock" if (v.get("statut") or "Disponible") == "Disponible" else "SoldOut"
    jsonld = {
        "@context": "https://schema.org", "@type": "Car", "name": nom,
        "brand": {"@type": "Brand", "name": v["marque"]}, "model": v["modele"],
        "vehicleModelDate": v.get("annee"), "fuelType": v.get("energie"),
        "vehicleTransmission": v.get("boite"), "image": photos, "description": long_desc,
        "mileageFromOdometer": ({"@type": "QuantitativeValue", "value": v.get("km"), "unitCode": "KMT"} if v.get("km") else None),
        "offers": {"@type": "Offer", "availability": "https://schema.org/" + stock,
                   "seller": {"@type": "AutoDealer", "name": "Damba Auto SARL", "telephone": co["phone"],
                              "address": {"@type": "PostalAddress", "addressLocality": "Bamako", "addressCountry": "ML"}}},
    }
    wa = "https://wa.me/%s?text=%s" % (co["wa"], urllib.parse.quote(
        "Bonjour Damba Auto, je suis interesse par le %s %s. Pouvez-vous m'en dire plus ?" % (nom, v.get("annee") or "")))

    out = TEMPLATE
    for k, val in [("TITLE", esc(titre)), ("DESC", esc(meta_desc)), ("URL", esc(url)), ("IMG", esc(photos[0])),
                   ("CATEGORIE", esc(v.get("categorie") or "Véhicule")),
                   ("H1", esc("%s %s" % (nom, v.get("annee") or ""))), ("STATUT", esc(v.get("statut") or "Disponible")),
                   ("GALLERY", gallery), ("SPECS", "".join(specs)), ("DESC_LONG", esc(long_desc)),
                   ("PHONE", co["phone"]), ("WA", esc(wa)), ("COL", co["label"]),
                   ("FIXE", fixe), ("FIXELABEL", fixe_label), ("EMAIL", EMAIL),
                   ("JSONLD", json.dumps(jsonld, ensure_ascii=False))]:
        out = out.replace("{{%s}}" % k, val)
    return slug, out


def main():
    url, key = read_cfg()
    rows = fetch_vehicles(url, key)
    if not rows:
        print("Aucun vehicule renvoye par Supabase — rien genere."); return 1
    vdir = os.path.join(ROOT, "v")
    os.makedirs(vdir, exist_ok=True)
    urls = [(SITE + "/", "1.0")]
    for v in rows:
        slug, html = render(v)
        with open(os.path.join(vdir, slug + ".html"), "w", encoding="utf-8", newline="\n") as f:
            f.write(html)
        urls.append(("%s/v/%s" % (SITE, slug), "0.8"))
    for slug in ("vente-vehicules-bamako", "location-porte-vehicule-bamako",
                 "import-vehicules-mali", "pieces-detachees-entretien-bamako"):
        urls.append(("%s/services/%s" % (SITE, slug), "0.7"))
    today = datetime.date.today().isoformat()
    sm = ['<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for u, prio in urls:
        sm.append('  <url><loc>%s</loc><lastmod>%s</lastmod><changefreq>weekly</changefreq><priority>%s</priority></url>' % (u, today, prio))
    sm.append('</urlset>')
    with open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(sm) + "\n")
    print("OK : %d pages generees + sitemap (%d URLs)" % (len(rows), len(urls)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
