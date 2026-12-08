-- AAC-ESATIC — schéma initial de gestion.
-- Important : ce schéma ne met PAS encore en œuvre le vote anonyme.
-- Ne pas y enregistrer de vrais bulletins avant validation du protocole cryptographique.

create extension if not exists pgcrypto;

create table if not exists public.administrateurs (
  id uuid primary key references auth.users(id) on delete cascade,
  nom_complet text not null,
  role text not null default 'gestionnaire'
    check (role in ('super_admin', 'gestionnaire')),
  created_at timestamptz not null default now()
);

create table if not exists public.membres (
  id uuid primary key default gen_random_uuid(),
  reference_membre text unique,
  nom text not null,
  prenoms text not null,
  email text,
  telephone text,
  actif boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.elections (
  id uuid primary key default gen_random_uuid(),
  titre text not null,
  description text,
  statut text not null default 'brouillon'
    check (statut in ('brouillon', 'preparation', 'ouverte', 'cloturee', 'publiee', 'annulee')),
  date_ouverture timestamptz,
  date_cloture timestamptz,
  created_by uuid references public.administrateurs(id),
  created_at timestamptz not null default now(),
  constraint dates_election_valides check (
    date_ouverture is null or date_cloture is null or date_cloture > date_ouverture
  )
);

create table if not exists public.candidats (
  id uuid primary key default gen_random_uuid(),
  election_id uuid not null references public.elections(id) on delete cascade,
  nom text not null,
  prenoms text not null,
  presentation text,
  ordre_affichage integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.autorisations_vote (
  id uuid primary key default gen_random_uuid(),
  election_id uuid not null references public.elections(id) on delete cascade,
  membre_id uuid not null references public.membres(id) on delete cascade,
  droit_emis boolean not null default false,
  droit_emis_at timestamptz,
  statut_participation text not null default 'non_emis'
    check (statut_participation in ('non_emis', 'emis', 'utilise', 'revoque')),
  created_at timestamptz not null default now(),
  unique (election_id, membre_id)
);

-- RLS activée par défaut : aucune lecture publique n'est accordée.
alter table public.administrateurs enable row level security;
alter table public.membres enable row level security;
alter table public.elections enable row level security;
alter table public.candidats enable row level security;
alter table public.autorisations_vote enable row level security;

-- Les politiques d'accès seront ajoutées après création et validation
-- du rôle administrateur. Ne jamais exposer la clé service_role au navigateur.
