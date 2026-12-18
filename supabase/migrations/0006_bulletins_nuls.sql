-- 2ACE — Migration 0006 : prise en charge des bulletins nuls.
-- Idempotente : peut être exécutée plusieurs fois sans risque, aucune donnée existante modifiée.

alter table public.bulletins
  add column if not exists est_nul boolean not null default false;

alter table public.resultats
  add column if not exists bulletins_nuls integer not null default 0
    check (bulletins_nuls >= 0);
