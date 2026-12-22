-- Reprise depuis Nous Deux (même projet Supabase) : comptes, prénoms, photos, mots du titre et tâches. Nous Deux n'est pas modifié.
-- On peut la relancer : seules les tâches manquantes s'ajoutent.  select public.menage_reprendre();
create function public.menage_reprendre() returns integer language plpgsql set search_path = '' as $$
declare c uuid; n integer;
begin
  if (select count(*) from public.comptes) <> 2 then raise exception 'il faut exactement deux comptes'; end if;
  select m.couple_id into c from public.menage_membres m join public.comptes k on k.user_id = m.user_id limit 1;
  if c is null then
    insert into public.menage_couples (code) values (null) returning id into c;
    insert into public.menage_membres (user_id, couple_id, rang, prenom, photo, titre)
      select k.user_id, c, row_number() over (order by k.uid collate "C") - 1, coalesce(nullif(left(btrim(d.data ->> 'nom'), 30), ''), 'Moi'),
        case when d.data ->> 'photo' ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' then d.data ->> 'photo' end,
        case when d.data ->> 'titre' in ('Roi', 'Reine', 'As') then d.data ->> 'titre' end
      from public.comptes k left join public.documents d on d.col = 'membres' and d.id = k.uid;
  end if;
  insert into public.menage_taches (id, couple_id, tache, qui, jour, auteur, cree, merci)
    select md5(d.id)::uuid, c, left(d.data ->> 'tache', 40), q.user_id, (d.data ->> 'jour')::date, a.user_id,
      to_timestamp((d.data ->> 'cree')::numeric / 1000), to_timestamp((d.data ->> 'merci')::numeric / 1000)
    from public.documents d join public.comptes q on q.uid = d.data ->> 'qui' left join public.comptes a on a.uid = d.data ->> 'auteur'
    where d.col = 'reglages' and d.data ->> 'type' = 'menage'
    on conflict (id) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.menage_reprendre() from public, anon, authenticated;
