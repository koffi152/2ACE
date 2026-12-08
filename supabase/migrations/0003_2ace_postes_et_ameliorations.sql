-- 2ACE — Migration 0003 : postes électoraux, photos candidats et statut 'programmee'.

-- 1. Table postes_electoraux
create table if not exists public.postes_electoraux (
  id uuid primary key default gen_random_uuid(),
  election_id uuid not null references public.elections(id) on delete cascade,
  titre text not null,
  description text,
  ordre_affichage integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_postes_election
  on public.postes_electoraux (election_id, ordre_affichage);

-- 2. Extensions candidats (photo + lien vers poste_electoral)
alter table public.candidats
  add column if not exists photo_url text,
  add column if not exists poste_id uuid references public.postes_electoraux(id) on delete set null;

create index if not exists idx_candidats_poste
  on public.candidats (poste_id);

-- 3. Autoriser aussi le statut 'programmee' sur elections
do $$
begin
  alter table public.elections drop constraint if exists elections_statut_check;
  alter table public.elections
    add constraint elections_statut_check
    check (statut in ('brouillon', 'preparation', 'programmee', 'ouverte', 'cloturee', 'publiee', 'annulee'));
end $$;

-- 4. RLS sur postes_electoraux
alter table public.postes_electoraux enable row level security;

drop policy if exists "public_read_postes" on public.postes_electoraux;
create policy "public_read_postes"
  on public.postes_electoraux for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.elections e
      where e.id = postes_electoraux.election_id
        and e.statut in ('ouverte', 'cloturee', 'publiee')
    )
  );

drop policy if exists "admins_manage_postes" on public.postes_electoraux;
create policy "admins_manage_postes"
  on public.postes_electoraux for all
  to authenticated
  using (public.est_administrateur())
  with check (public.est_administrateur());
