# Damba Auto — Audit PWA (iOS & Android) et fiabilité

> Phase 9. Document technique de référence : problèmes détectés, corrections,
> risques restants, procédures et checklist avant mise en production.
> Dernière mise à jour : 2026-12-23.

## 1. Résumé

La PWA existait déjà (manifest, service worker, icônes, balises iOS). Il
manquait surtout **l'invitation à installer** et **la mesure des installations**.
Cette phase les ajoute et corrige un bug du repli hors-ligne, sans toucher au
design ni à l'identité visuelle (sobre, inspirée d'iOS, **identique** sur iPhone
et Android).

## 2. Problèmes détectés et corrigés

| # | Problème | Gravité | Correction |
|---|----------|---------|------------|
| 1 | Aucune invitation à installer (`beforeinstallprompt` absent) | Élevée | `install.js` : carte native Android + guide iOS |
| 2 | Aucun guide iPhone (Partager → Sur l'écran d'accueil) | Élevée | Feuille iOS avec étapes illustrées (`install.js` + `install.css`) |
| 3 | Aucun suivi des installations | Moyenne | Événements sans cookie (`appinstalled`, `navigator.standalone`, refus…) exposés via un beacon optionnel |
| 4 | Repli hors-ligne avec URL **relative** (`caches.match("./index.html")`) pouvant échouer depuis une page de sous-dossier | Moyenne | URL **absolue** (`INDEX_URL = new URL("./index.html", self.location.href)`) |
| 5 | Manifest sans `screenshots`, `shortcuts`, `display_override` | Faible | Ajoutés (fenêtre d'installation Android plus riche, appuis longs) |
| 6 | Nouveaux fichiers non précachés / cache figé | Moyenne | `install.js`/`install.css` ajoutés à la coquille + `VERSION` incrémentée (`v25` → `v26`) |

## 3. Ce qui était déjà correct (vérifié, conservé)

- Manifest valide : `name`, `short_name`, `id`, `start_url`, `scope`,
  `display: standalone`, icônes 192/512 + `maskable`, `theme_color`,
  `background_color`, `lang`.
- Service worker robuste : précache de la coquille, caches versionnés, purge des
  anciens, `skipWaiting` + `clients.claim`, navigation **réseau d'abord**, médias
  **cache d'abord**, détection de nouvelle version par `ETag`/`Last-Modified`,
  page de secours hors-ligne avec le numéro de téléphone, tiers (Supabase)
  jamais mis en cache.
- Balises iOS présentes : `apple-mobile-web-app-capable`, `-status-bar-style`,
  `-title`, `apple-touch-icon`, `manifest`.
- `viewport-fit=cover` + safe-areas `env(safe-area-inset-*)`.
- HTTPS (Cloudflare Pages) ; redirection des anciens domaines (`redirect.js`).
- PWA marquée `Cache-Control: no-cache` pour `sw.js` (`_headers`).

## 4. Stratégie d'invitation (anti-harcèlement)

Règles appliquées, conformes au brief (§6) :

- **Jamais** d'invitation à la 1re seconde : 2e visite, ou après ~25 s **et** un
  défilement réel sur la première visite.
- **Jamais** si l'application est déjà installée (`display-mode: standalone` ou
  `navigator.standalone`).
- **Jamais** de bouton « Installer » mort : il n'apparaît que si le navigateur a
  fourni le mécanisme natif.
- La demande native ne se déclenche **que** sur un clic de l'utilisateur.
- Un **refus** est respecté : plus de proposition pendant 45 jours.
- Une entrée permanente « Installer l'application » reste dans le menu.
- Navigateurs intégrés (Facebook, Instagram, WhatsApp) : pas de guide iOS (il n'y
  fonctionne pas) → message invitant à ouvrir dans Safari.

## 5. Compatibilité des navigateurs

| Environnement | Installation | Comportement |
|---|---|---|
| Chrome / Edge / Samsung / Opera (Android & desktop) | Bandeau natif (via `beforeinstallprompt`) + carte Damba | OK |
| Safari iOS/iPadOS | **Manuelle uniquement** (Partager → Sur l'écran d'accueil) | Guide pas-à-pas |
| Firefox (Android/desktop) | Pas d'installation PWA | Aucune invitation (pas de faux bouton) |
| Navigateurs intégrés (FB/IG/WhatsApp) | Non | Message « ouvrir dans Safari » |

## 6. Limites propres à iOS

- Installation **manuelle** : aucun équivalent de `beforeinstallprompt`.
- `appinstalled` **n'existe pas** : on mesure l'installation par la 1re ouverture
  en mode `standalone` (`navigator.standalone === true`).
- Web Push depuis iOS **16.4** seulement ; **pas** de Background Sync ; accès
  caméra partiellement bridé.
- Depuis **iOS 26**, tout site ajouté à l'écran d'accueil s'ouvre en web app
  (option « Ouvrir comme web app » activée par défaut).

## 7. Limites propres à Android

- PWA supportée par Chromium ; `appinstalled` fiable.
- Le bandeau natif dépend des critères d'installabilité (manifest + SW + HTTPS).

## 8. Risques restants (à connaître, non résolus ici)

1. **Manifest monolingue** : un manifest ne porte qu'une `lang` (ici `fr`). Pour
   un vrai multilingue (fr/en/zh), prévoir un manifest par langue ou des `shortcuts`
   traduits — à traiter avec le chantier multilingue.
2. **Mesure des installations** : `install.js` envoie les événements seulement si
   `window.DAMBA_INSTALL_BEACON` est défini (URL de collecte). Sinon les
   événements restent en console (`window.DAMBA_DEBUG = true`). **Aucun traceur
   n'est actif aujourd'hui** → aucune bannière cookies nécessaire. Pour activer :
   voir §10.
3. **Web Push** non implémenté (aucun back-end de notifications côté Damba). À
   ajouter seulement quand un canal de notification existera.
4. Partie admin / données live (Supabase) **indisponible hors connexion** (normal).
5. Captures du manifest en **français** uniquement pour l'instant.

## 9. Procédures

### Mise à jour (déploiement d'une nouvelle version)
1. À **chaque** mise en ligne touchant un fichier précaché (HTML/CSS/JS/icônes),
   **incrémenter `VERSION` dans `sw.js`** (`v26` → `v27`…). `activate` supprime
   alors les anciens caches et `install` re-télécharge tout (`cache: "reload"`).
2. Pousser sur `main` → déploiement Cloudflare automatique (workflow
   `deploy-cloudflare.yml`).
3. La détection `ETag`/`Last-Modified` prévient aussi la page (« Nouvelle
   version disponible ») sans changer `VERSION`.

### Dépannage
- **L'invitation ne s'affiche pas** : normal si déjà installée, refusée (< 45 j),
  en Firefox, ou sans `beforeinstallprompt`. Vérifier `localStorage["damba-install"]`.
- **Ancienne version affichée** : `VERSION` du `sw.js` non incrémentée, ou
  `sw.js` mis en cache (vérifier `_headers`).
- **Pas d'installabilité** : ouvrir DevTools → Application → Manifest ;
  l'API CDP `Page.getInstallabilityErrors` doit renvoyer `[]`.
- **Écran blanc au démarrage (iOS)** : vérifier que `index.html` se charge bien
  depuis le cache/ réseau ; la page de secours ne concerne que le hors-ligne.

## 10. Mesurer les installations (optionnel, sans cookie)

`install.js` émet : `install_invite_shown`, `install_clicked`,
`install_accepted`, `install_dismissed`, `app_installed`, `pwa_opened`,
`install_error`.

**Décision (2026-12-23)** : les visites suffisent, les événements d'installation
ne sont **pas** collectés pour l'instant. La mesure retenue est **Cloudflare Web
Analytics** (sans cookie). Pour qu'elle fonctionne avec la CSP stricte, la CSP a
été ouverte au **minimum** :
- `script-src` += `https://static.cloudflareinsights.com`
- `connect-src` += `https://cloudflareinsights.com`

Appliqué dans `_headers` (= toutes les pages) et dans la balise meta CSP de toutes
les pages (`index.html`, `admin.html`, `bannieres.html`, `services/*`, `v/*`) et
des **générateurs** (`tools/generate_pages.py`, `tools/generate_services.py`)
pour que la régénération conserve la règle. ⚠️ Ne pas oublier ces deux domaines si
la CSP est retouchée plus tard.

Pour l'activer : Cloudflare → `dambaauto.com` → Web Analytics → activer (injection
automatique du mouchard). Aucun cookie, **aucune bannière** nécessaire.

Si un jour on veut collecter les événements d'installation : définir
`window.DAMBA_INSTALL_BEACON = "<URL>"` dans `config.js` (URL compatible CSP ;
Supabase autorisé).

## 11. Tests réalisés (ce qui a réellement été vérifié)

Environnement : navigateur piloté par CDP, site servi en **local**
(`python -m http.server`), **pas** un appareil physique.

- ✅ `Page.getAppManifest` : URL non vide, `errors: []`.
- ✅ `Page.getInstallabilityErrors` : `[]` → **installable**.
- ✅ Service worker : `controller = sw.js`, `scope = /`.
- ✅ **Hors-ligne réel** (`Network.emulateNetworkConditions offline=true`) :
  titre + barre + **6 véhicules** rendus sans connexion.
- ✅ Carte Android (2e visite) : s'affiche, boutons « Installer »/« Continuer ».
- ✅ Guide iOS (simulation de l'userAgent iOS) : feuille 1-2-3 + glyphe de
  partage + « J'ai compris ».
- ✅ `node --check sw.js` et `install.js` ; `manifest.webmanifest` JSON valide.

**Non testé** (à faire sur de vrais appareils — je ne prétends pas le contraire) :
iPhone/Safari physique, PWA installée sur écran d'accueil iOS/Android réel,
redémarrage du téléphone, connexion 2G réelle, Playwright/Lighthouse en CI,
BrowserStack.

## 12. Checklist avant chaque mise en production

- [ ] `VERSION` du `sw.js` incrémentée si un fichier précaché a changé.
- [ ] `node --check sw.js install.js app.js` sans erreur.
- [ ] `manifest.webmanifest` JSON valide ; icônes 192/512/maskable présentes.
- [ ] `Page.getInstallabilityErrors` renvoie `[]`.
- [ ] Test hors-ligne : contenu rendu après coupure réseau simulée.
- [ ] L'invitation d'installation apparaît (2e visite) et le refus est mémorisé.
- [ ] Aucun fichier sensible (factures, données perso) mis en cache.
- [ ] Test réel sur **un iPhone** et **un Android** avant annonce publique.
- [ ] `sw.js` en `Cache-Control: no-cache` (`_headers`).

## 13. Fichiers concernés

- `install.js` (nouveau) — invitation, guide iOS, mesure.
- `install.css` (nouveau) — style de la carte et de la feuille, thème clair/sombre.
- `sw.js` — coquille enrichie, `VERSION v26`, repli hors-ligne en URL absolue.
- `manifest.webmanifest` — captures, raccourcis, `display_override`, `dir`,
  `orientation`, `categories`.
- `index.html` — chargement de `install.css` et `install.js`.
- `img/pwa-shot-mobile.jpg`, `img/pwa-shot-wide.jpg` (nouveaux) — captures du manifest.
