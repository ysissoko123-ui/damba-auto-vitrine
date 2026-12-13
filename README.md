# Damba Auto SARL — site vitrine

Site vitrine premium de **Damba Auto SARL** (Bamako, Mali) : vente, location,
import et entretien de véhicules. Statique (GitHub Pages) + catalogue piloté
par **Supabase** pour une publication depuis un back-office, sans fichiers à
manipuler.

## Ce que contient le site

- Hero plein écran avec la photo du showroom, titre et recherche rapide.
- Bandeau des 4 activités (vente, location, import/dédouanement, pièces & entretien).
- **Notre sélection** : grille de véhicules filtrable (marque, catégorie, énergie).
  **Aucun prix affiché** : chaque carte propose « Appeler le commercial » et WhatsApp.
- Chaque véhicule peut avoir **jusqu'à 10 photos** (galerie plein écran au clic).
- **Import sur commande**, **Location**, **Showroom**, **services**, **contact**.
- Bouton WhatsApp flottant et formulaire de contact qui ouvre WhatsApp.

## Back-office (publier soi-même)

- Page : `admin.html` (lien discret « Back-office » dans le pied de page).
- Connexion **email + mot de passe** (compte créé dans Supabase → Authentication).
- Ajouter / modifier / supprimer un véhicule, jusqu'à 7 photos (glisser-déposer
  ou appareil photo), statut Disponible/Réservé/Vendu. Publication **immédiate**.
- Aucune dépendance : le back-office parle à Supabase en REST (pas de SDK).

## Fichiers

```
index.html              page unique du site
styles.css              design system (noir profond, rouge et or de l'enseigne)
app.js                  filtres, cartes, galerie photos, location, révélations
config.js               URL + clé publique (anon) Supabase  ← à remplir
admin.html/.css/.js     back-office
supabase/schema.sql     création de la base + stockage + catalogue de départ
.github/workflows/      garde en éveil Supabase (ping quotidien)
data/vehicules.js       catalogue de secours (si Supabase indisponible)
data/location.js        parc de location
img/, icons/            images et icônes
_headers, robots.txt, sitemap.xml, manifest.webmanifest, make_images.py
```

## Mise en route Supabase (une seule fois)

1. Créer un projet sur https://supabase.com (région Europe/Frankfurt).
2. **SQL Editor → New query** : coller tout `supabase/schema.sql` → **Run**.
3. **Authentication → Users → Add user** : créer le compte admin (email + mot de passe).
4. **Project Settings → API** : copier *Project URL* et la clé *anon public*,
   les coller dans `config.js`.
5. (Option) `gh secret set SUPABASE_URL` et `SUPABASE_ANON_KEY` pour la garde en éveil.

## Champs d'un véhicule

`marque, modele, annee, categorie, km, energie, boite, etat, nouveau, statut,
description, img (berline|suv|pickup|utilitaire|camion|engin), photos (0-7), ordre`.

## Sécurité

- CSP stricte (aucune ressource externe sauf l'API Supabase du projet).
- Rendu DOM par `textContent` : pas d'injection HTML.
- RLS Supabase : lecture publique, écriture réservée aux utilisateurs connectés.
- En-têtes de sécurité (`_headers`, non lus par GitHub Pages).

## Tester en local

```
python -m http.server 8765
```
puis ouvrir `http://127.0.0.1:8765` (site) et `http://127.0.0.1:8765/admin.html`.

---
Palette : noir `#0a0b0e` · rouge `#d81e27` · or `#e8aa16`.
Slogan : « Damba Auto, votre mobilité, notre priorité ! »
