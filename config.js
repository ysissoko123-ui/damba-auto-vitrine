/* ============================================================
   Damba Auto — configuration publique.
   Valeurs PUBLIQUES (la clé "publishable"/"anon" de Supabase est
   faite pour être exposée dans le navigateur). Aucun secret ici.
   ============================================================ */

/* Routage des numéros de téléphone (regle metier Damba Auto) :
   - ADMINISTRATIF  -> ligne fixe du bureau concerne
       * vehicules (carte grise, douane, papiers, SAV) : bureau des vehicules
       * pieces detachees                              : bureau des pieces
   - COMMERCIAL     -> mobiles selon l'activite
       * vehicules legers (berline, SUV, pick-up, utilitaire) : 76 74 34 73
       * poids lourds (camion, engin)                          : 77 37 37 62 / 76 74 34 72
       * pieces detachees                                      : 66 00 46 01 / 76 00 46 01
   Les poids lourds partagent la MEME ligne fixe que les vehicules legers.
   E-MAIL : canal pour COMMANDER et NOUVEAUX PARTENARIATS (entreprises, ONG,
   institutions, importateurs, clients etrangers). */
window.DAMBA_CONTACTS = {
  email: "dambaautosarl@gmail.com",
  fixeVehicules: { tel: "+22320230810", label: "20 23 08 10",    bureau: "Bureau des vehicules" },
  fixePieces:    { tel: "+22320257573", label: "20 25 75 73",    bureau: "Bureau des pieces detachees" },
  leger:  { tel: "+22376743473", wa: "22376743473", label: "76 74 34 73",               libelle: "Vehicules legers" },
  lourd:  { tel: "+22377373762", wa: "22376743473", label: "77 37 37 62 / 76 74 34 73", libelle: "Poids lourds" },
  pieces: { tel: "+22376004601", wa: "22366004601", label: "66 00 46 01 / 76 00 46 01", libelle: "Pieces detachees" }
};

/* Cle PUBLIQUE Web3Forms (formulaire de devis -> e-mail dambaautosarl@gmail.com).
   Cette cle n'est PAS un secret : elle sert d'alias vers la boite e-mail.
   Laisser vide tant qu'elle n'est pas obtenue : le formulaire bascule alors
   automatiquement sur un lien e-mail (mailto). */
window.DAMBA_WEB3FORMS_KEY = "";

window.DAMBA_SUPABASE = {
  url: "https://yavmrthktlizhjzhudxb.supabase.co",
  anonKey: "sb_publishable_eq_kJ0UyzgYDZ_UCjIfQlA_u9aNZ5dL",
  bucket: "vehicules"
};

/* Bandeau publicitaire défilant : modifie librement cette liste.
   Chaque ligne = un message. Ajoute { text, href } pour un lien. */
window.DAMBA_TICKER = [
  "Véhicules neufs & d'occasion — prix rendu Bamako",
  "Import & dédouanement sur commande — Asie, Europe",
  "Pièces détachées d'origine & SAV — garages partenaires à Bamako",
  "Location avec chauffeur & longue durée pour les organisations",
  { text: "Entreprises, ONG, mines : devis écrit & facture — nous écrire", href: "mailto:dambaautosarl@gmail.com?subject=Demande%20de%20devis%20%E2%80%94%20Damba%20Auto" },
  "Parc Damba Auto — Daoudabougou, Avenue OUA (face Shell), Bamako"
];
