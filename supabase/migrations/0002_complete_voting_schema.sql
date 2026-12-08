-- AAC-ESATIC — Migration 0002 : schéma complet du scrutin associatif sécurisé.
-- Séparation cryptographique entre émargement (participations) et urne (bulletins).

-- 1. Extensions des tables initiales
alter table public.administrateurs
  add column if not exists email text unique,
  add column if not exists actif boolean not null default true;

alter table public.elections
  add column if not exists type_scrutin text not null default 'uninominal'
    check (type_scrutin in ('uninominal', 'plurinominal', 'referendum')),
  add column if not exists max_choix integer not null default 1
    check (max_choix >= 1),
  add column if not exists vote_blanc_autorise boolean not null default true,
  add column if not exists cle_publique_n text,
  add column if not exists cle_publique_e text,
  add column if not exists cle_privee_chiffree text,
  add column if not exists cloturee_at timestamptz,
  add column if not exists publiee_at timestamptz,
  add column if not exists motif_reouverture text;

alter table public.candidats
  add column if not exists poste text;

-- 2. Table credentials_emis (droits de vote individuels / QR Codes)
-- Le jeton brut n'est JAMAIS stocké en base : seul son condensat SHA-256 (token_hash) est conservé.
create table if not exists public.credentials_emis (
  id uuid primary key default gen_random_uuid(),
  election_id uuid not null references public.elections(id) on delete cascade,
  autorisation_id uuid not null references public.autorisations_vote(id) on delete cascade,
  token_hash text not null unique,
  code_court text not null,
  statut text not null default 'actif'
    check (statut in ('actif', 'utilise', 'revoque', 'expire')),
  emis_at timestamptz not null default now(),
  expire_at timestamptz,
  utilise_at timestamptz,
  revoque_at timestamptz,
  motif_revocation text,
  remplace_par uuid references public.credentials_emis(id) on delete set null
);

-- Un seul droit de vote actif à la fois par autorisation (empêche la double émission)
create unique index if not exists idx_credentials_un_seul_actif
  on public.credentials_emis (autorisation_id)
  where statut = 'actif';

create index if not exists idx_credentials_election on public.credentials_emis (election_id);
create index if not exists idx_credentials_autorisation on public.credentials_emis (autorisation_id);

-- 3. Table participations (registre d'émargement — AUCUN lien vers l'urne)
create table if not exists public.participations (
  id uuid primary key default gen_random_uuid(),
  election_id uuid not null references public.elections(id) on delete cascade,
  membre_id uuid not null references public.membres(id) on delete cascade,
  credential_id uuid not null references public.credentials_emis(id) on delete restrict,
  participe_at timestamptz not null default now(),
  unique (election_id, membre_id)
);

create index if not exists idx_participations_election on public.participations (election_id);

-- 4. Table bulletins (urne anonyme — AUCUNE référence vers membre, credential ou participation)
create table if not exists public.bulletins (
  id uuid primary key default gen_random_uuid(),
  election_id uuid not null references public.elections(id) on delete cascade,
  nullifier_hash text not null,
  est_blanc boolean not null default false,
  signature_validee boolean not null default true,
  created_at timestamptz not null default now(),
  unique (election_id, nullifier_hash)
);

create index if not exists idx_bulletins_election on public.bulletins (election_id);

-- 5. Table choix_bulletins (choix exprimés sur un bulletin anonyme)
create table if not exists public.choix_bulletins (
  id uuid primary key default gen_random_uuid(),
  bulletin_id uuid not null references public.bulletins(id) on delete restrict,
  election_id uuid not null references public.elections(id) on delete restrict,
  candidat_id uuid not null references public.candidats(id) on delete restrict,
  unique (bulletin_id, candidat_id)
);

create index if not exists idx_choix_bulletins_election on public.choix_bulletins (election_id);
create index if not exists idx_choix_bulletins_candidat on public.choix_bulletins (candidat_id);

-- 6. Table resultats (dépouillement officiel reproductible)
create table if not exists public.resultats (
  id uuid primary key default gen_random_uuid(),
  election_id uuid not null unique references public.elections(id) on delete cascade,
  total_autorises integer not null default 0,
  total_participants integer not null default 0,
  taux_participation numeric(5, 2) not null default 0,
  total_bulletins integer not null default 0,
  suffrages_exprimes integer not null default 0,
  bulletins_blancs integer not null default 0,
  details_candidats jsonb not null default '[]'::jsonb,
  hash_integrite text not null,
  calcule_par uuid references public.administrateurs(id) on delete set null,
  calcule_at timestamptz not null default now(),
  publie boolean not null default false,
  publie_at timestamptz
);

-- 7. Table journaux_audit (traçabilité administrative — jamais de choix de vote ni de nullifier)
create table if not exists public.journaux_audit (
  id uuid primary key default gen_random_uuid(),
  acteur_id uuid references public.administrateurs(id) on delete set null,
  acteur_email text,
  action text not null,
  entite text not null,
  entite_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_journaux_audit_created on public.journaux_audit (created_at desc);
create index if not exists idx_membres_email on public.membres (lower(email));
create index if not exists idx_membres_actif on public.membres (actif);
create index if not exists idx_candidats_election on public.candidats (election_id, ordre_affichage);
create index if not exists idx_autorisations_election on public.autorisations_vote (election_id);

-- 8. Triggers d'immutabilité (bulletins, choix_bulletins et journaux_audit ne peuvent être ni modifiés ni supprimés)
create or replace function public.interdire_modification_immuable()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Opération interdite : les enregistrements de la table % sont immuables.', tg_table_name;
end;
$$;

drop trigger if exists trg_bulletins_immuables on public.bulletins;
create trigger trg_bulletins_immuables
  before update or delete on public.bulletins
  for each row execute function public.interdire_modification_immuable();

drop trigger if exists trg_choix_bulletins_immuables on public.choix_bulletins;
create trigger trg_choix_bulletins_immuables
  before update or delete on public.choix_bulletins
  for each row execute function public.interdire_modification_immuable();

drop trigger if exists trg_journaux_audit_immuables on public.journaux_audit;
create trigger trg_journaux_audit_immuables
  before update or delete on public.journaux_audit
  for each row execute function public.interdire_modification_immuable();

-- 9. Protection au niveau colonne : la clé privée chiffrée n'est jamais lisible par anon ou authenticated
revoke select (cle_privee_chiffree) on public.elections from anon, authenticated;

-- 10. Fonctions utilitaires RLS
create or replace function public.est_administrateur()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.administrateurs
    where id = auth.uid()
      and actif = true
  );
$$;

create or replace function public.est_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.administrateurs
    where id = auth.uid()
      and actif = true
      and role = 'super_admin'
  );
$$;

-- 11. Activation RLS sur toutes les nouvelles tables
alter table public.credentials_emis enable row level security;
alter table public.participations enable row level security;
alter table public.bulletins enable row level security;
alter table public.choix_bulletins enable row level security;
alter table public.resultats enable row level security;
alter table public.journaux_audit enable row level security;

-- 12. Politiques RLS
-- administrateurs
drop policy if exists "admins_select_self_or_admin" on public.administrateurs;
create policy "admins_select_self_or_admin"
  on public.administrateurs for select
  to authenticated
  using (id = auth.uid() or public.est_administrateur());

drop policy if exists "super_admin_manage_admins" on public.administrateurs;
create policy "super_admin_manage_admins"
  on public.administrateurs for all
  to authenticated
  using (public.est_super_admin())
  with check (public.est_super_admin());

-- membres : accès strictement réservé aux administrateurs actifs
drop policy if exists "admins_manage_membres" on public.membres;
create policy "admins_manage_membres"
  on public.membres for all
  to authenticated
  using (public.est_administrateur())
  with check (public.est_administrateur());

-- elections : lecture publique limitée aux scrutins ouverts/clôturés/publiés ; gestion réservée aux admins
drop policy if exists "public_read_active_elections" on public.elections;
create policy "public_read_active_elections"
  on public.elections for select
  to anon, authenticated
  using (statut in ('ouverte', 'cloturee', 'publiee'));

drop policy if exists "admins_manage_elections" on public.elections;
create policy "admins_manage_elections"
  on public.elections for all
  to authenticated
  using (public.est_administrateur())
  with check (public.est_administrateur());

-- candidats : lecture publique sur scrutins ouverts/clôturés/publiés ; gestion réservée aux admins
drop policy if exists "public_read_candidats" on public.candidats;
create policy "public_read_candidats"
  on public.candidats for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.elections e
      where e.id = candidats.election_id
        and e.statut in ('ouverte', 'cloturee', 'publiee')
    )
  );

drop policy if exists "admins_manage_candidats" on public.candidats;
create policy "admins_manage_candidats"
  on public.candidats for all
  to authenticated
  using (public.est_administrateur())
  with check (public.est_administrateur());

-- autorisations_vote : admins uniquement
drop policy if exists "admins_manage_autorisations" on public.autorisations_vote;
create policy "admins_manage_autorisations"
  on public.autorisations_vote for all
  to authenticated
  using (public.est_administrateur())
  with check (public.est_administrateur());

-- credentials_emis : lecture admins uniquement (création/révocation via backend service_role)
drop policy if exists "admins_read_credentials" on public.credentials_emis;
create policy "admins_read_credentials"
  on public.credentials_emis for select
  to authenticated
  using (public.est_administrateur());

-- participations : lecture admins uniquement (écriture via backend service_role)
drop policy if exists "admins_read_participations" on public.participations;
create policy "admins_read_participations"
  on public.participations for select
  to authenticated
  using (public.est_administrateur());

-- bulletins & choix_bulletins : AUCUN accès direct client/admin (uniquement backend service_role)
-- (RLS activée sans politique = refus par défaut pour anon et authenticated)

-- resultats : lecture publique uniquement si publié ; lecture complète pour les admins
drop policy if exists "public_read_published_resultats" on public.resultats;
create policy "public_read_published_resultats"
  on public.resultats for select
  to anon, authenticated
  using (publie = true);

drop policy if exists "admins_read_resultats" on public.resultats;
create policy "admins_read_resultats"
  on public.resultats for select
  to authenticated
  using (public.est_administrateur());

-- journaux_audit : lecture admins uniquement (insertion via backend service_role)
drop policy if exists "admins_read_audit" on public.journaux_audit;
create policy "admins_read_audit"
  on public.journaux_audit for select
  to authenticated
  using (public.est_administrateur());
