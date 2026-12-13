# Damba Auto SARL — site vitrine

Site vitrine premium de **Damba Auto SARL** (Bamako, Mali) : vente, location,
import et entretien de véhicules. Statique, sans dépendance, sans serveur.

## Ce que contient le site

- Hero plein écran avec la photo du showroom, titre et recherche rapide.
- Bandeau des 4 activités (vente, location, import/dédouanement, pièces & entretien).
- **Notre sélection** : grille de véhicules filtrable (marque, catégorie, énergie). **Aucun prix affiché** : chaque carte propose « Appeler le commercial » et WhatsApp.
- **Import sur commande** : 4 étapes, du choix à la plaque (note honnête sur fret/douane).
- **Location** : parc de véhicules, avec ou sans chauffeur.
- **Showroom**, **services**, **contact** (téléphones, e-mail, adresse, horaires).
- Bouton WhatsApp flottant et formulaire de contact qui ouvre WhatsApp (aucun serveur).

## Fichiers

```
index.html              page unique du site
styles.css              design system (noir profond, rouge et or de l'enseigne)
app.js                  filtres, cartes véhicules, location, menu, révélations
data/vehicules.js       véhicules (données embarquées : marche aussi hors ligne)
data/location.js        parc de location (données embarquées)
data/*.json             mêmes données au format JSON
img/showroom.png        photo du showroom Damba Auto
img/logo-rond.png       logo rond de l'enseigne
img/*.svg               illustrations de véhicules (SVG, générées par make_images.py)
icons/                  icônes PWA / favicon
manifest.webmanifest    manifeste PWA (site installable sur téléphone)
_headers                en-têtes de sécurité (Netlify / Cloudflare Pages)
robots.txt, sitemap.xml consignes moteurs de recherche
make_images.py          régénère les illustrations SVG
```

## Modifier le contenu

- **Véhicules** : éditer `data/vehicules.js` (et `data/vehicules.json`).
  Champs : `marque, modele, annee, categorie, km, energie, boite, etat,
  img (berline|suv|pickup|utilitaire|camion|engin), nouveau, statut`. Le champ `prix`
  a été retiré (aucun prix public).
- **Numéro du commercial** (bouton « Appeler ») : `app.js`, carte véhicule, `call.href`.
- **Location** : `data/location.js`. `prixJour: null` affiche « Tarif sur demande ».
- **Numéro WhatsApp** : `app.js`, bloc `CONFIG` (`whatsapp: '22376743473'`).
- **Couleurs** : variables `:root` en haut de `styles.css`.
- Après édition : `python make_images.py` si besoin, puis re-déployer.

## Tester en local

```
python -m http.server 8765
```
puis ouvrir `http://127.0.0.1:8765`.

## Sécurité

- Politique de contenu stricte (CSP) : aucune ressource externe, aucun script en ligne,
  pas d'`eval`, formulaire sans serveur.
- Rendu par les API du DOM (`textContent`) : pas d'injection HTML.
- En-têtes de sécurité (`_headers`) : `X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy`, `Permissions-Policy`, HSTS, CSP (sur Netlify / Cloudflare Pages).
- GitHub Pages ne lit pas `_headers` : la CSP y est assurée par la balise `meta` du HTML.

## À confirmer / compléter

- **Photos réelles** : le catalogue utilise des **illustrations SVG**. Déposer de vraies
  photos dans `img/` et les référencer par véhicule pour un rendu encore plus premium.
- **Prix** : les montants de la sélection sont **indicatifs** (à remplacer par le stock réel).
- **Domaine** : le site est publié sur un sous-domaine `github.io`. Un nom de domaine
  propre (`dambaauto.ml`, …) améliorerait le référencement local et l'image de marque.

---
Palette : noir `#0a0b0e` · rouge `#d81e27` · or `#e8aa16`.
Slogan : « Damba Auto, votre mobilité, notre priorité ! »
