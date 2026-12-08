-- 2ACE — Migration 0007 : gestion des égalités électorales, second tour et décision exceptionnelle.

-- 1. Relation premier tour / second tour sur elections
alter table public.elections
  add column if not exists election_parent_id uuid references public.elections(id) on delete set null,
  add column if not exists tour integer not null default 1 check (tour in (1, 2));

-- Un seul second tour possible par élection de premier tour
create unique index if not exists idx_elections_un_seul_second_tour
  on public.elections (election_parent_id)
  where election_parent_id is not null;

create index if not exists idx_elections_parent
  on public.elections (election_parent_id);

-- 2. Statut d'égalité et décision exceptionnelle sur resultats
alter table public.resultats
  add column if not exists statut_resultat text not null default 'proclame'
    check (statut_resultat in ('proclame', 'egalite_detectee', 'egalite_persistante', 'departage_exceptionnel')),
  add column if not exists candidats_egalite_ids jsonb not null default '[]'::jsonb,
  add column if not exists decision_exceptionnelle text,
  add column if not exists decision_enregistree_par uuid references public.administrateurs(id) on delete set null,
  add column if not exists decision_enregistree_at timestamptz;
