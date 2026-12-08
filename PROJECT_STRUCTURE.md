# Structure du projet AAC-ESATIC

- `src/app/` : routes Next.js App Router :
  - `page.tsx` : page d'accueil publique institutionnelle.
  - `admin/` : tableau de bord, authentification (`/admin/login`), gestion des membres (`/admin/membres`), gestion des élections et QR Codes (`/admin/elections`, `/admin/elections/[id]`), journal d'audit (`/admin/audit`).
  - `vote/` : accès électeur (`/vote`) et parcours de vote anonyme par QR Code (`/vote/[token]`).
  - `resultats/` : résultats officiels publiés et procès-verbaux imprimables en PDF (`/resultats`, `/resultats/[id]`).
  - `api/` : routes backend sécurisées (auth, admin CRUD, émission/révocation QR, protocole de vote anonyme en 3 étapes `/api/vote/verify`, `/api/vote/sign`, `/api/vote/cast`, dépouillement et résultats).
- `src/components/` : composants réutilisables (`ui/`, `shared/`, `admin/`, `voting/`).
- `src/lib/` :
  - `supabase/` : clients navigateur, serveur SSR et serveur `service_role`.
  - `auth/` : gardes d'authentification et de rôles administrateurs.
  - `crypto/` : protocole de signatures aveugles Chaum RSA-2048 (serveur & navigateur) et rate limiting.
  - `qr/` : génération des QR Codes individuels.
- `src/services/` : logique métier (membres & CSV, élections, audit).
- `src/types/` : types TypeScript alignés sur le schéma PostgreSQL.
- `supabase/migrations/` : migrations SQL versionnées (`0001_initial_schema.sql`, `0002_complete_voting_schema.sql`).
- `scripts/test-blind-signature.mjs` : test automatisé du protocole de signature aveugle RSA-2048.
- `public/logo-aac-esatic.png` : logo officiel de l'association.
