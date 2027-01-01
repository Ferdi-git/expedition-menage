-- « J'ai vu toutes les cartes de mon booster » : l'autre n'apprend une belle trouvaille qu'à ce moment-là.
-- Un booster est encore en train d'être ouvert tant que ouvert_le (rempli par menage_ouvrir) est après vu_le.
alter table public.menage_joueurs add column if not exists vu_le timestamptz;
update public.menage_joueurs set vu_le = ouvert_le where vu_le is null and ouvert_le is not null;   -- rien en attente au départ

create or replace function public.menage_vu() returns void language sql security definer set search_path = '' as $$
  update public.menage_joueurs set vu_le = now() where user_id = auth.uid();
$$;
revoke execute on function public.menage_vu() from public, anon;
grant execute on function public.menage_vu() to authenticated;
