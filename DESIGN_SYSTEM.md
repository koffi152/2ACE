# Design System 2ACE — « Le Sceau et la Lagune »

## 1. Tokens de couleurs (`src/app/globals.css`)
- `--green-950` : `#0B2A1E` — Vert nuit (Hero, sidebar admin, footer, texte sur or pâle)
- `--green-900` : `#123D2B` — Vert profond (titres forts, surfaces sombres)
- `--green-700` : `#145B42` — Vert principal (boutons principaux, liens, éléments actifs)
- `--green-500` : `#1D7655` — Vert secondaire (survols, graphiques, progression)
- `--green-50`  : `#EAF2ED` — Vert clair (sections douces, sélection candidat)
- `--gold-500`  : `#D5A84B` — Or (filets, sceau, accents, chiffres clés sur fond sombre uniquement)
- `--gold-100`  : `#F6EBCF` — Or pâle (badges, compte à rebours)
- `--white`     : `#FFFFFF` — Fond dominant
- `--gray-50`   : `#F4F6F4` — Fonds alternés et champs
- `--ink`       : `#26332D` — Texte courant (contraste > 12:1 sur blanc)
- `--ink-muted` : `#5B6B62` — Textes secondaires
- `--danger`    : `#B42318` — Erreurs et actions destructrices
- `--warning`   : `#A15C07` — Alertes non bloquantes

**Règle WCAG AA** : jamais de texte or (`#D5A84B`) sur fond blanc.

## 2. Typographie (`src/app/layout.tsx`)
- Famille principale : **Plus Jakarta Sans** (`400`, `500`, `600`, `700`, `800`, `next/font/google`, `font-display: swap`).
- Chiffres tabulaires (`.tabular-stat`) : **Manrope** + `font-variant-numeric: tabular-nums` sur statistiques, comptes à rebours et résultats.
- Échelle fluide via `clamp()` : `.type-display`, `.type-h1`, `.type-h2`, `text-wrap: balance` sur les titres.

## 3. Rayons, bordures & élévations
- Rayons : `12px` (boutons, champs), `20px` (cartes), `24px` (grands panneaux), `full` (badges).
- Bordures teintées vert : `rgba(18, 61, 43, 0.10)` / `0.18`.
- Ombres vertes diffuses : `--shadow-sm`, `--shadow-md`, `--shadow-lg`.

## 4. Signature graphique & Icônes
- **Motif d'écailles guillochées** : `src/components/ui/ScalePattern.tsx` (opacité 5–8 %, modes `dark` et `light`).
- **Icônes** : exclusivement **Lucide React** (`strokeWidth={1.75}`, tailles `16/18/20px`, `currentColor`). Aucun émoji ni faux QR code.

## 5. Motion Design (`src/components/ui/MotionPrimitives.tsx`)
- Courbes : `EASE_OUT [0.16, 1, 0.3, 1]`, `EASE_IN_OUT [0.65, 0, 0.35, 1]`, `EASE_STANDARD [0.4, 0, 0.2, 1]`.
- Composants : `MotionRoot` (`reducedMotion="user"`), `PageTransition`, `FadeInSection`, `HoverCard`, `AnimatedNumber`, `ElectionCountdown`, `ConfirmationSeal` (cercle vert + coche tracée + filet or, sans confetti, déclenché uniquement après confirmation serveur), `ResultBar`.
