# Publication automatique (depuis le PC)

Le site dambaauto.com est régénéré et publié automatiquement depuis ce PC
par la tâche planifiée Windows **DambaAuto-Publication** (toutes les 2 heures).

- Script : `C:\Users\damba\hermes\publier.cmd` → `C:\Users\damba\hermes\publier.sh`
- Journal : `C:\Users\damba\hermes\publication.log`
- Ce qu'il fait : régénère les fiches véhicules/pièces + sitemap depuis Supabase,
  commit + push GitHub, puis déploie sur Cloudflare (`wrangler deploy`).

Ce fichier sert de témoin de test ; il n'est PAS publié sur le site (ignoré via .assetsignore).
