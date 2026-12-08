# 2ACE — Plateforme de gestion des scrutins

Application web institutionnelle de gestion des élections de la **2ACE — Association des Anciens Caïmans de l'ESATIC**.

## Fonctionnalités implémentées

- **Accueil public (`/`)** : présentation institutionnelle, logo officiel, état en direct des scrutins ouverts, accès au vote et aux résultats publiés.
- **Authentification administrateur (`/admin/login`)** : connexion email/mot de passe via Supabase Auth, protection middleware + vérification de la table `public.administrateurs` (`super_admin` / `gestionnaire`), déconnexion et journalisation.
- **Tableau de bord (`/admin`)** : KPIs en temps réel (membres, élections, droits émis, participations, taux de participation) et graphiques Recharts.
- **Gestion des membres (`/admin/membres`)** : ajout, modification, désactivation/réactivation, recherche, filtre par statut, import CSV avec contrôle des doublons (référence et email).
- **Gestion des élections & candidats (`/admin/elections`, `/admin/elections/[id]`)** : création/édition, types de scrutin (uninominal, plurinominal, référendum), bulletin blanc configurable, ajout/suppression de candidats, sélection des électeurs autorisés, cycle de vie complet (`brouillon → preparation → ouverte → cloturee → publiee`), réouverture tracée réservée au `super_admin`.
- **Droits de vote & QR Codes** : émission anti-double-émission (seul le SHA-256 du jeton est stocké), téléchargement PNG individuel, copie de lien, impression/export PDF par lot, révocation et remplacement avant utilisation.
- **Scrutin anonyme par signature aveugle RSA-2048 (`/vote`, `/vote/[token]`)** :
  - Séparation cryptographique entre l'émargement (`/api/vote/sign` → `participations`) et l'urne (`/api/vote/cast` → `bulletins` + `choix_bulletins`).
  - L'aveuglement et la levée d'aveuglement se font localement dans le navigateur de l'électeur.
  - Protection anti-double vote atomique (`credentials_emis` + contrainte unique `nullifier_hash`).
  - Tables `bulletins`, `choix_bulletins` et `journaux_audit` protégées par triggers d'immutabilité PostgreSQL.
- **Dépouillement officiel & Procès-Verbal (`/resultats`, `/resultats/[id]`)** : calcul reproductible scellé par empreinte SHA-256, graphiques, tableau récapitulatif, historique administratif et export PDF (impression dédiée).

## Installation et configuration

### 1. Installer les dépendances

```powershell
npm install
```

### 2. Configurer `.env.local`

Copiez `.env.example` vers `.env.local` :

```powershell
Copy-Item .env.example .env.local
```

Renseignez les variables suivantes dans `.env.local` :

- `NEXT_PUBLIC_SUPABASE_URL` : URL de votre projet Supabase.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` : clé publique (`anon` / `publishable`).
- `NEXT_PUBLIC_APP_URL` : URL de l'application (`http://localhost:3000` en local, ou votre domaine Vercel en production).
- `SUPABASE_SERVICE_ROLE_KEY` : clé secrète `service_role` (utilisée **uniquement** côté serveur, jamais exposée au navigateur).
- `VOTING_CRYPTO_SECRET` : secret aléatoire d'au moins 32 caractères (pour chiffrer en AES-256-GCM les clés privées RSA des scrutins).

### 3. Exécuter les migrations SQL dans Supabase

Dans **Supabase → SQL Editor**, exécutez dans l'ordre :

1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_complete_voting_schema.sql`
3. `supabase/migrations/0003_2ace_postes_et_ameliorations.sql`

### 4. Créer le premier compte Super-Administrateur

1. Dans **Supabase → Authentication → Users**, créez un utilisateur (email + mot de passe) et copiez son `User UID`.
2. Dans **SQL Editor**, exécutez :

```sql
insert into public.administrateurs (id, nom_complet, email, role, actif)
values ('VOTRE-USER-UID', 'Nom du Super Admin', 'admin@aac-esatic.org', 'super_admin', true);
```

## Commandes utiles

```powershell
npm run dev                         # Serveur de développement (http://localhost:3000)
npm run lint                        # Vérification ESLint
npx tsc --noEmit                    # Vérification TypeScript
node scripts/test-blind-signature.mjs  # Test du protocole de signature aveugle RSA-2048
npm run build                       # Compilation production Next.js
```

## Remarque sur l'audit de sécurité

Bien que la plateforme implémente un protocole cryptographique de signatures aveugles Chaum RSA-2048, des triggers d'immutabilité PostgreSQL et des politiques RLS strictes, toute utilisation pour une élection officielle à fort enjeu doit faire l'objet d'une revue indépendante, de tests de charge et d'une procédure de secours définie par le bureau de l'association.
