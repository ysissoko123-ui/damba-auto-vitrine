#!/usr/bin/env python3
"""Genere les pages de services (contenu statique) de Damba Auto.

Usage :  python tools/generate_services.py
Ecrit :  services/*.html   (+ met a jour sitemap.xml)
"""
import os, sys, json, datetime, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.environ.get("SITE_URL", "https://dambaauto.com").rstrip("/")
# --- Routage des numeros (regle metier Damba Auto) ---
FIXE_VEH    = "+223" + "20230810"   # bureau des vehicules
FIXE_PIECES = "+223" + "20257573"   # bureau des pieces detachees
LEGER  = {"phone": "+223" + "76743473", "wa": "22376743473", "label": "76 74 34 73"}
PIECES = {"phone": "+223" + "76004601", "wa": "22366004601", "label": "66 00 46 01 / 76 00 46 01"}
EMAIL  = "dambaautosarl@gmail.com"

# Quel bureau/numero commercial pour chaque service.
GROUPES = {
    "vente-vehicules-bamako": "vehicules",
    "location-vehicules-bamako": "vehicules",
    "import-vehicules-mali": "vehicules",
    "pieces-detachees-entretien-bamako": "pieces",
}

SERVICES = [
 {
  "slug": "vente-vehicules-bamako",
  "eyebrow": "Vente",
  "h1": "Vente de véhicules neufs et d'occasion à Bamako",
  "title": "Vente de véhicules neufs et d'occasion à Bamako — Damba Auto",
  "desc": "Damba Auto SARL vend des véhicules neufs et d'occasion à Bamako : berlines, SUV 4x4, pick-up, utilitaires, camions et engins. Sélection adaptée aux routes du Mali.",
  "service": "Vente de véhicules",
  "wa": "Bonjour Damba Auto, je souhaite acheter un véhicule. Pouvez-vous me conseiller ?",
  "lead": "Berlines, SUV 4x4, pick-up, utilitaires, camions et engins : chez Damba Auto SARL, chaque véhicule est choisi pour tenir sur les routes du Mali et pour l'usage réel de son propriétaire.",
  "sections": [
    ("Tous les types de véhicules",
     "<ul>"
     "<li><strong>Berlines</strong> — économiques et confortables, idéales en ville.</li>"
     "<li><strong>SUV et 4x4</strong> — pour la route comme pour la piste, en famille ou en mission.</li>"
     "<li><strong>Pick-up</strong> — la référence des chantiers et du transport de charge.</li>"
     "<li><strong>Utilitaires et fourgons</strong> — pour les livraisons et les petits volumes.</li>"
     "<li><strong>Camions et engins</strong> — bennes et porteurs pour les travaux.</li>"
     "</ul>"),
    ("Neuf ou occasion : un choix accompagné",
     "<p>Nous vous aidons à choisir selon votre <strong>usage</strong>, votre <strong>budget</strong> et la "
     "<strong>réalité de la circulation à Bamako</strong>. Nous vous expliquons clairement l'état du véhicule, "
     "son kilométrage, son énergie et son entretien — sans mauvaise surprise.</p>"),
    ("Comment se passe un achat chez Damba Auto",
     "<ol><li>Vous nous dites ce que vous cherchez (usage, marque, budget).</li>"
     "<li>Nous vous proposons les véhicules disponibles et vous les faites voir au parc.</li>"
     "<li>Nous vous accompagnons pour les documents et les démarches.</li>"
     "<li>Vous repartez avec votre véhicule — et un interlocuteur pour l'entretien.</li></ol>"),
    ("Pourquoi choisir Damba Auto",
     "<ul><li>Un <strong>seul interlocuteur</strong>, du premier appel à l'entretien.</li>"
     "<li>Vente, <strong>location longue durée (LLD)</strong>, <strong>import</strong> et <strong>pièces</strong> au même endroit.</li>"
     "<li>Un parc à Bamako (Daoudabougou) et un réseau de garages partenaires.</li>"
     "<li>Entreprises, ONG et institutions : <strong>devis écrit, facture et documents administratifs</strong>.</li></ul>"),
  ],
  "links": [("location-vehicules-bamako", "Location longue durée (LLD) à Bamako"),
            ("import-vehicules-mali", "Import et dédouanement"),
            ("pieces-detachees-entretien-bamako", "Pièces et entretien")],
 },
 {
  "slug": "location-vehicules-bamako",
  "eyebrow": "Location longue durée (LLD)",
  "h1": "Location longue durée (LLD) de véhicules à Bamako",
  "title": "Location longue durée (LLD) de véhicules à Bamako — Damba Auto",
  "desc": "Location longue durée (LLD) de véhicules à Bamako par Damba Auto SARL : berlines, SUV 4x4, pick-up et utilitaires pour vos équipes, vos projets et vos sites — avec ou sans chauffeur, entretien et suivi inclus.",
  "service": "Location longue durée (LLD)",
  "wa": "Bonjour Damba Auto, je souhaite une location longue durée (LLD) de véhicule(s). Pouvez-vous me donner vos conditions ?",
  "lead": "Vous voulez équiper vos équipes et vos projets sur la durée ? Damba Auto SARL propose la <strong>location longue durée (LLD)</strong> de berlines, SUV 4x4, pick-up et utilitaires — <strong>avec ou sans chauffeur</strong>, entretien et suivi inclus, pour un budget maîtrisé.",
  "sections": [
    ("Nos formules de location longue durée",
     "<ul><li><strong>Véhicule de fonction</strong> — pour un cadre, un dirigeant ou un expatrié.</li>"
     "<li><strong>Pool / flotte d'entreprise</strong> — plusieurs véhicules pour vos équipes.</li>"
     "<li><strong>Projets et sites</strong> — mines, usines, ONG et chantiers, sur la durée du projet.</li>"
     "<li><strong>Véhicule avec chauffeur</strong> — si vous le souhaitez.</li></ul>"
     "<p>Berlines, SUV et 4x4, pick-up et utilitaires : nous adaptons la formule à votre usage et à votre durée.</p>"),
    ("Ce qui est inclus",
     "<ul><li>Entretien et suivi mécanique pendant toute la location.</li>"
     "<li>Un <strong>seul interlocuteur</strong> et un contrat clair.</li>"
     "<li>Devis écrit, facture et documents administratifs pour les entreprises, ONG et institutions.</li></ul>"),
    ("Comment démarrer",
     "<ol><li>Écrivez-nous par e-mail à <strong>dambaautosarl@gmail.com</strong>, ou appelez le commercial au <strong>76 74 34 73</strong>.</li>"
     "<li>Indiquez le <strong>nombre de véhicules</strong>, l'<strong>usage</strong> et la <strong>durée</strong> souhaitée.</li>"
     "<li>Nous vous envoyons une <strong>proposition et un devis écrits</strong>.</li></ol>"
     "<p class=\"svc-note\">Durée, kilométrage et conditions précisés dans le devis, selon le véhicule et l'usage.</p>"),
  ],
  "links": [("vente-vehicules-bamako", "Vente de véhicules à Bamako"),
            ("import-vehicules-mali", "Import et dédouanement"),
            ("pieces-detachees-entretien-bamako", "Pièces et entretien")],
 },
 {
  "slug": "import-vehicules-mali",
  "eyebrow": "Import",
  "h1": "Import et dédouanement de véhicules au Mali",
  "title": "Import et dédouanement de véhicules au Mali — Damba Auto",
  "desc": "Damba Auto importe votre véhicule sur commande (Asie, Europe) et gère le transport et le dédouanement jusqu'à la carte grise et la plaque, avec un prix rendu Bamako clair.",
  "service": "Import et dédouanement de véhicules",
  "wa": "Bonjour Damba Auto, je souhaite importer un véhicule. Pouvez-vous m'expliquer la procédure et le prix rendu Bamako ?",
  "lead": "Vous cherchez un modèle précis, introuvable localement ? Damba Auto SARL l'importe pour vous et s'occupe de tout : du choix du véhicule jusqu'à la <strong>carte grise et la plaque</strong>.",
  "sections": [
    ("4 étapes, du choix à la plaque",
     "<ol><li><strong>Vous choisissez</strong> — modèle, année, budget, énergie. Nous vous conseillons selon votre usage.</li>"
     "<li><strong>Devis rendu Bamako</strong> — prix du véhicule + fret + douane + taxes : un montant clair, tout compris jusqu'à Bamako.</li>"
     "<li><strong>Transport et dédouanement</strong> — nous suivons l'acheminement et les formalités.</li>"
     "<li><strong>Immatriculation</strong> — jusqu'à la carte grise et la pose de la plaque.</li></ol>"),
    ("Un prix rendu Bamako, sans surprise",
     "<p>Le prix rendu Bamako est établi <strong>au cas par cas</strong>, une fois le modèle et l'année confirmés : "
     "c'est la seule façon d'être honnête, car le fret et la douane varient selon le véhicule et la période. "
     "Nous vous donnons un montant global, pas une estimation floue.</p>"),
    ("Depuis l'Asie et l'Europe",
     "<p>Nous commandons en Asie et en Europe selon le modèle recherché, et nous vous accompagnons dans le choix "
     "du véhicule et des options. Vous importez pour vous, pour votre entreprise, votre ONG ou votre activité de "
     "négoce ? Nous commandons au volume et vous recevez un <strong>devis écrit</strong> (véhicule + fret + douane + taxes). "
     "Contactez-nous avec le modèle souhaité et nous revenons vers vous avec une proposition.</p>"),
  ],
  "links": [("vente-vehicules-bamako", "Vente de véhicules à Bamako"),
            ("location-vehicules-bamako", "Location longue durée (LLD) à Bamako"),
            ("pieces-detachees-entretien-bamako", "Pièces et entretien")],
 },
 {
  "slug": "pieces-detachees-entretien-bamako",
  "eyebrow": "Pièces & entretien",
  "h1": "Pièces détachées et entretien automobile à Bamako",
  "title": "Pièces détachées et entretien automobile à Bamako — Damba Auto",
  "desc": "Damba Auto SARL fournit des pièces détachées d'origine et assure le suivi mécanique de votre véhicule via son réseau de garages partenaires à Bamako.",
  "service": "Pièces détachées et entretien automobile",
  "wa": "Bonjour Damba Auto, j'ai besoin de pièces / d'un entretien pour mon véhicule. Pouvez-vous m'aider ?",
  "lead": "Un véhicule acheté chez Damba Auto reste suivi : <strong>pièces détachées d'origine</strong> et <strong>entretien</strong> dans notre réseau de garages partenaires à Bamako.",
  "sections": [
    ("Pièces détachées d'origine",
     "<p>Nous recherchons la pièce adaptée à votre marque et votre modèle, avec un conseil sur la qualité et le budget. "
     "Cela vaut aussi pour les véhicules que vous n'avez pas achetés chez nous.</p>"),
    ("Entretien et suivi mécanique",
     "<ul><li>Entretien courant et suivi du kilométrage.</li>"
     "<li>Diagnostic et réparation via nos <strong>garages partenaires</strong>.</li>"
     "<li>Le même interlocuteur que celui qui vous a vendu le véhicule.</li></ul>"),
    ("Pourquoi c'est important",
     "<p>Sur les routes du Mali, un entretien suivi fait toute la différence sur la durée de vie d'un véhicule. "
     "C'est aussi pour cela que nos clients reviennent : on ne vend pas un véhicule, on accompagne un client.</p>"),
  ],
  "links": [("vente-vehicules-bamako", "Vente de véhicules à Bamako"),
            ("location-vehicules-bamako", "Location longue durée (LLD) à Bamako"),
            ("import-vehicules-mali", "Import et dédouanement")],
 },
]

TPL = """<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data: https://*.supabase.co; style-src 'self'; script-src 'self'; connect-src 'self' https://*.supabase.co; base-uri 'none'; form-action 'none'; object-src 'none'">
<meta name="theme-color" content="#0a0b0e">
<meta name="color-scheme" content="dark">
<title>{{TITLE}}</title>
<meta name="description" content="{{DESC}}">
<link rel="canonical" href="{{URL}}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Damba Auto SARL">
<meta property="og:title" content="{{TITLE}}">
<meta property="og:description" content="{{DESC}}">
<meta property="og:url" content="{{URL}}">
<link rel="icon" href="../icons/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="../styles.css">
<link rel="stylesheet" href="../vehicule.css">
<link rel="stylesheet" href="../service.css">
<script type="application/ld+json">{{JSONLD}}</script>
</head>
<body class="svc">
<header class="vh">
  <div class="wrap vh-in">
    <a class="vh-brand" href="../index.html"><img src="../img/logo-rond.png" alt="Damba Auto SARL"><span><b>DAMBA AUTO</b> SARL</span></a>
    <span class="vh-grow"></span>
    <a class="btn btn-ghost btn-sm" href="../index.html#vehicules">← Catalogue</a>
  </div>
</header>
<main class="wrap">
  <p class="vh-cat">{{EYEBROW}}</p>
  <h1>{{H1}}</h1>
  <p class="vh-lead">{{LEAD}}</p>
{{BODY}}
  <div class="svc-cta">
    <a class="btn btn-or btn-lg" href="tel:{{PHONE}}">Appeler le commercial : {{COL}}</a>
    <a class="btn btn-ghost btn-lg" href="{{WA}}" target="_blank" rel="noopener">WhatsApp</a>
    <a class="btn btn-ghost btn-lg" href="tel:{{FIXE}}">Appeler le bureau : {{FIXELABEL}}</a>
    <a class="btn btn-ghost btn-lg" href="mailto:{{EMAIL}}?subject=Commande%20ou%20partenariat%20%E2%80%94%20Damba%20Auto">Commander ou devenir partenaire (e-mail)</a>
  </div>
  <p class="svc-note">Parc Damba Auto — Avenue OUA, Daoudabougou (en face de la station Shell), Bamako, Mali. Lun–Ven 8h–18h · Sam 9h–14h.</p>
  <nav class="svc-links">{{LINKS}}</nav>
</main>
<footer class="vh-foot wrap">
  <p>Damba Auto SARL — Vente, location longue durée (LLD) et import de véhicules à Bamako, Mali. « Votre mobilité, notre priorité ! »</p>
</footer>
</body>
</html>
"""


def build(s):
    url = "%s/services/%s.html" % (SITE, s["slug"])
    g = GROUPES.get(s["slug"], "vehicules")
    co = PIECES if g == "pieces" else LEGER
    fixe = FIXE_PIECES if g == "pieces" else FIXE_VEH
    fixe_label = "20 25 75 73" if g == "pieces" else "20 23 08 10"
    body = "\n".join('  <section><h2>%s</h2>%s</section>' % (h, c) for h, c in s["sections"])
    links = " · ".join('<a href="%s.html">%s</a>' % (sl, lbl) for sl, lbl in s["links"])
    links += ' · <a href="../index.html#vehicules">Notre sélection de véhicules</a>'
    jsonld = {
        "@context": "https://schema.org", "@type": "Service", "name": s["h1"],
        "serviceType": s["service"], "description": s["desc"], "url": url,
        "areaServed": {"@type": "City", "name": "Bamako"}, "availableChannel": "tel:" + co["phone"],
        "provider": {"@type": "AutoDealer", "name": "Damba Auto SARL", "telephone": co["phone"],
                     "address": {"@type": "PostalAddress", "streetAddress": "Avenue OUA, Daoudabougou",
                                 "addressLocality": "Bamako", "addressCountry": "ML"}},
    }
    wa = "https://wa.me/%s?text=%s" % (co["wa"], urllib.parse.quote(s["wa"]))
    out = TPL
    for k, v in [("TITLE", s["title"]), ("DESC", s["desc"]), ("URL", url), ("EYEBROW", s["eyebrow"]),
                 ("H1", s["h1"]), ("LEAD", s["lead"]), ("BODY", body), ("PHONE", co["phone"]), ("WA", wa),
                 ("COL", co["label"]), ("FIXE", fixe), ("FIXELABEL", fixe_label), ("EMAIL", EMAIL),
                 ("LINKS", links), ("JSONLD", json.dumps(jsonld, ensure_ascii=False))]:
        out = out.replace("{{%s}}" % k, v)
    return out


def update_sitemap():
    p = os.path.join(ROOT, "sitemap.xml")
    urls = ["%s/services/%s.html" % (SITE, s["slug"]) for s in SERVICES]
    if os.path.exists(p):
        txt = open(p, encoding="utf-8").read()
    else:
        txt = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n</urlset>\n'
    today = datetime.date.today().isoformat()
    add = ""
    for u in urls:
        if u not in txt:
            add += '  <url><loc>%s</loc><lastmod>%s</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>\n' % (u, today)
    if add:
        txt = txt.replace("</urlset>", add + "</urlset>")
        open(p, "w", encoding="utf-8", newline="\n").write(txt)
    return len(urls)


def main():
    d = os.path.join(ROOT, "services")
    os.makedirs(d, exist_ok=True)
    for s in SERVICES:
        open(os.path.join(d, s["slug"] + ".html"), "w", encoding="utf-8", newline="\n").write(build(s))
    n = update_sitemap()
    print("OK : %d pages de services + %d URLs ajoutees au sitemap" % (len(SERVICES), n))
    return 0


if __name__ == "__main__":
    sys.exit(main())
