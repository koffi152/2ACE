-- 2ACE — Migration 0004 : vérification OTP à 6 chiffres par email pour accès au vote.
-- Table strictement réservée au backend (RLS activée sans politique publique).

create table if not exists public.otp_verifications (
  id uuid primary key default gen_random_uuid(),
  election_id uuid not null references public.elections(id) on delete cascade,
  membre_id uuid not null references public.membres(id) on delete cascade,
  autorisation_id uuid not null references public.autorisations_vote(id) on delete cascade,
  code_hash text not null,
  tentatives integer not null default 0,
  expire_at timestamptz not null,
  consomme boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_otp_lookup
  on public.otp_verifications (election_id, membre_id, consomme, expire_at desc);

alter table public.otp_verifications enable row level security;
