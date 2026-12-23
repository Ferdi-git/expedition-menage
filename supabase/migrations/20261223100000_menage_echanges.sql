-- Échanger des cartes à deux : l'un propose, l'autre accepte ou non. Une à trois cartes de chaque côté, en double ou pas.
-- Rien ne bouge avant l'accord de l'autre. Un seul échange proposé à la fois par couple : le nouveau remplace l'ancien.

create table public.menage_echanges (
  id        uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.menage_couples on delete cascade,
  de        uuid not null references public.menage_membres on delete cascade,      -- qui propose
  donne     text[] not null check (cardinality(donne) between 1 and 3),            -- ses cartes à lui
  veut      text[] not null check (cardinality(veut) between 1 and 3),             -- celles de l'autre
  etat      text not null default 'propose' check (etat in ('propose', 'accepte', 'refuse', 'annule', 'perime')),
  cree      timestamptz not null default now(),
  fini      timestamptz
);
create unique index menage_echanges_un on public.menage_echanges (couple_id) where etat = 'propose';
create index menage_echanges_couple on public.menage_echanges (couple_id, cree);
create index menage_echanges_de on public.menage_echanges (de);
alter table public.menage_echanges enable row level security;
create policy lire on public.menage_echanges for select to authenticated using (couple_id = (select public.menage_mon_couple()));
revoke all on public.menage_echanges from anon, authenticated;
grant select on public.menage_echanges to authenticated;

-- Quelqu'un a-t-il toutes ces cartes ?
create function public.menage_a_tout(p_qui uuid, p_cartes text[]) returns boolean language sql stable set search_path = '' as $$
  select count(*) = cardinality(p_cartes) from public.menage_cartes where qui = p_qui and carte = any (p_cartes);
$$;

-- menage_joueur() prend le verrou du couple : un seul geste à la fois, donc personne ne donne deux fois la même carte.
create function public.menage_proposer(p_donne text[], p_veut text[]) returns uuid language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); autre uuid; i uuid;
begin
  select user_id into autre from public.menage_membres where couple_id = j.couple_id and user_id <> j.user_id;
  if autre is null then raise exception 'personne avec qui échanger' using errcode = 'P0001'; end if;
  if coalesce(cardinality(p_donne), 0) not between 1 and 3 or coalesce(cardinality(p_veut), 0) not between 1 and 3 then raise exception 'une à trois cartes' using errcode = 'P0001'; end if;
  if not public.menage_a_tout(j.user_id, p_donne) or not public.menage_a_tout(autre, p_veut) then raise exception 'carte absente' using errcode = 'P0004'; end if;
  update public.menage_echanges set etat = 'annule', fini = now() where couple_id = j.couple_id and etat = 'propose';
  insert into public.menage_echanges (couple_id, de, donne, veut) values (j.couple_id, j.user_id, p_donne, p_veut) returning id into i;
  return i;
end $$;

-- Fait passer un exemplaire de chaque carte. La date de la carte la suit : ce n'est pas une trouvaille.
create function public.menage_passer(p_cartes text[], p_de uuid, p_a uuid) returns void language plpgsql set search_path = '' as $$
declare x text; k public.menage_cartes;
begin
  foreach x in array p_cartes loop
    select * into strict k from public.menage_cartes where qui = p_de and carte = x;
    if k.n > 1 then update public.menage_cartes set n = n - 1 where qui = p_de and carte = x;
    else delete from public.menage_cartes where qui = p_de and carte = x; end if;
    insert into public.menage_cartes as c (couple_id, carte, qui, cree) values (k.couple_id, x, p_a, k.cree) on conflict (qui, carte) do update set n = c.n + 1;
    update public.menage_joueurs set voeu = null where user_id = p_a and voeu = split_part(x, '-', 1);
  end loop;
end $$;

-- Celui qui a proposé ne peut qu'annuler ; l'autre accepte ou refuse. Rend l'état final.
create function public.menage_repondre(p_id uuid, p_oui boolean) returns text language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); k public.menage_echanges; r text;
begin
  select * into k from public.menage_echanges where id = p_id and couple_id = j.couple_id;
  if not found then raise exception 'échange inconnu' using errcode = 'P0004'; end if;
  if k.etat <> 'propose' then return k.etat; end if;
  if k.de = j.user_id then
    if p_oui is not false then raise exception 'à l''autre de répondre' using errcode = '42501'; end if;
    r := 'annule';
  elsif p_oui is not true then r := 'refuse';
  elsif not exists (select 1 from public.menage_membres where user_id = k.de and couple_id = k.couple_id)
    or not public.menage_a_tout(k.de, k.donne) or not public.menage_a_tout(j.user_id, k.veut) then r := 'perime';
  else
    perform public.menage_passer(k.donne, k.de, j.user_id);
    perform public.menage_passer(k.veut, j.user_id, k.de);
    r := 'accepte';
  end if;
  update public.menage_echanges set etat = r, fini = now() where id = p_id;
  return r;
end $$;

revoke execute on function public.menage_a_tout(uuid, text[]), public.menage_passer(text[], uuid, uuid), public.menage_proposer(text[], text[]), public.menage_repondre(uuid, boolean) from public, anon, authenticated;
grant execute on function public.menage_proposer(text[], text[]), public.menage_repondre(uuid, boolean) to authenticated;
alter publication supabase_realtime add table public.menage_echanges;
