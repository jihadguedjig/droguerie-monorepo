# UX refactor — Caisse + Gestion (Droguerie)

## Phase 1 — Audit (constat)

1. **Une seule zone `/dashboard`** : la caisse était mélangée à une liste type ERP (colonnes statut/type/N°, petits boutons), ce qui ressemble à un back-office, pas à une caisse tactile.
2. **Parcours vente lent** : autocomplétion + champs prix/quantité + « créer brouillon » puis « valider » — trop d’étapes pour un flux scan/clic → encaissement.
3. **Barre latérale template** : « Quick Create », démo GitHub, groupe « Dashboard studio » — bruit pour un utilisateur magasin.
4. **Libellés techniques** : `POS_TICKET`, `DRAFT`, actions cachées derrière des icônes petites — peu lisibles pour une caissière peu digitalisée.
5. **Pas de séparation rôle** : un caissier pouvait théoriquement atterrir sur tout le dashboard comme un admin.
6. **Accueil `/`** : renvoyait directement vers l’ERP au lieu du login, peu cohérent pour une caisse dédiée.

## Phase 2 — Architecture des routes

| Zone | Route | Public |
|------|--------|--------|
| Caisse (POS) | `/pos` | Caissiers + équipe autorisée |
| Gestion | `/dashboard/erp/*` (et sous-pages existantes) | Hors caissier (sauf contournement volontaire) |
| Auth | `/auth/v1/login` | Tous |

**Redirections**

- Après login : `CASHIER` → `/pos` ; autres rôles → `next` sûr ou `/dashboard/erp`.
- Accès `/dashboard/*` avec rôle `CASHIER` → redirection `/pos`.

## Phase 3 — Composants POS (cible)

- `pos-shell.tsx` : en-tête (utilisateur, horloge, lien Gestion si non-caissier), sans sidebar ERP.
- `pos-register.tsx` : recherche/code-barres, onglets catégories, grille produits, panneau panier, paiements, valider + impression.
- Réutilisation : `useBootstrapCompanyId`, `apiFetchJson`, `estimateLineGrandTotal`, `printSaleDocument`.

**Futures extractions** (optionnel) : `PosProductCard`, `PosCategoryTabs`, `PosPaymentBar`, `PosCartLine`.

## Phase 4 — Admin

- Sidebar regroupée : groupe **Vente** (lien Caisse `/pos`) + **Droguerie** (modules métier), sans groupe démo.
- Page **Documents de vente** : liste + impression ; formulaire « une ligne » masqué (vente quotidienne sur `/pos`).

## Phase 5 — Rôles

- `CASHIER` : uniquement `/pos` (dashboard bloqué).
- `MANAGER` : `/pos` + sous-ensemble gestion (voir carte ci-dessous) ; URLs hors périmètre → redirection `/dashboard/erp`.
- `ADMIN` : `/pos` + navigation gestion complète.

### Audit caisse (caissière peu digitalisée) — points corrigés ou ciblés

1. Hiérarchie : actions secondaires regroupées en bandeau, titres de section **Code-barres**, **Rayons**, **Produits**, **Ticket**, **Total à payer**, **Paiement**.
2. Total : bloc dédié, très grande typo, libellé **Total à payer** (plus de « TTC » au comptoir).
3. Paiement : boutons pleine largeur sur mobile, état sélectionné avec **anneau** et contraste fort.
4. Validation : bouton **Valider et imprimer le ticket** en bas de colonne droite, taille dominante.
5. Panier vide : pictogramme + **4 étapes** en langage magasin.
6. Rayons : libellé de section + boutons plus hauts ; titre **Tous les articles**.
7. Cartes produit : libellé **Prix** + montant en évidence.
8. Pause : **Confirmation** avant suppression d’une pause (AlertDialog).
9. En-tête caisse : **Retour magasin** ; rôle affiché en français (Caissier, Gérant, etc.).

### Carte navigation par rôle (implémentation)

| Rôle | Caisse | Gestion |
|------|--------|---------|
| **CASHIER** | Encaissement `/pos` uniquement | Aucun lien dashboard |
| **MANAGER** | Encaissement `/pos` | Magasin, Produits, Stock, Clients, Crédit clients, Fournisseurs, Achats, Ventes, Journée & totaux (+ sous-routes `documents`, etc.) |
| **ADMIN** | Encaissement `/pos` | Comme gérant + **Crédit fournisseurs**, **Chèques** |
