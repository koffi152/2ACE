-- 2ACE — Migration 0005 : autoriser la suppression administrative d'une élection terminée/brouillon/annulée
-- tout en conservant l'immutabilité stricte des bulletins en dehors de cette procédure contrôlée.

create or replace function public.interdire_modification_immuable()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE' and current_setting('app.allow_election_cleanup', true) = 'on' then
    return old;
  end if;
  raise exception 'Opération interdite : les enregistrements de la table % sont immuables.', tg_table_name;
end;
$$;

create or replace function public.supprimer_election_terminee(p_election_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_statut text;
begin
  select statut into v_statut
  from public.elections
  where id = p_election_id;

  if v_statut is null then
    raise exception 'Élection introuvable.';
  end if;

  if v_statut not in ('brouillon', 'cloturee', 'publiee', 'annulee') then
    raise exception 'Seule une élection en brouillon, clôturée, publiée ou annulée peut être supprimée.';
  end if;

  perform set_config('app.allow_election_cleanup', 'on', true);

  delete from public.choix_bulletins where election_id = p_election_id;
  delete from public.bulletins where election_id = p_election_id;
  delete from public.elections where id = p_election_id;
end;
$$;

revoke all on function public.supprimer_election_terminee(uuid) from public, anon, authenticated;
grant execute on function public.supprimer_election_terminee(uuid) to service_role;
