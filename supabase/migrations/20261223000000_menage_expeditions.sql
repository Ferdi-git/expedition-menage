-- Expéditions, route à deux, vœu garanti, légendaire au choix et semaine de cadeaux. Rien n'est retiré de ce qui existait.

alter table public.menage_joueurs
  add column promis  smallint not null default 0,              -- le vœu a raté pour ce rang : il est sûr la prochaine fois
  add column choix   integer not null default 0,               -- paquets ouverts depuis le dernier légendaire au choix
  add column jours   integer not null default 0,               -- cadeaux du jour déjà pris
  add column etapes  integer not null default 0,               -- étapes de la route dont le cadeau est pris
  add column departs integer not null default 0;               -- expéditions déjà parties (une tâche = un départ, plus un offert)
create table public.menage_expeditions (
  user_id   uuid primary key references public.menage_membres on delete cascade,
  couple_id uuid not null references public.menage_couples on delete cascade,
  lieu      text not null check (lieu in ('foret', 'ocean', 'savane')),
  animaux   text[] not null,
  depart    timestamptz not null default now(),
  retour    timestamptz not null
);
create index menage_expeditions_couple on public.menage_expeditions (couple_id);
alter table public.menage_expeditions enable row level security;
create policy lire on public.menage_expeditions for select to authenticated using (couple_id = (select public.menage_mon_couple()));
revoke all on public.menage_expeditions from anon, authenticated;
grant select on public.menage_expeditions to authenticated;
alter publication supabase_realtime add table public.menage_expeditions;

-- Ouvre un paquet, comme avant, avec le vœu garanti et le compteur du légendaire au choix.
create or replace function public.menage_ouvrir(p_holo boolean default false) returns jsonb language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); r integer; p double precision; a text; haut integer := 0; l jsonb := '[]'; dore boolean := random() < case when p_holo then 0.02 else 0.01 end; voeu text := j.voeu; garanti integer := j.promis;
begin
  if p_holo then
    if j.holo <= 0 then raise exception 'plus de booster' using errcode = 'P0001'; end if;
  elsif (select count(*) from public.menage_taches where qui = j.user_id) + j.bonus - j.ouverts <= 0 then raise exception 'plus de paquet' using errcode = 'P0001'; end if;
  if exists (select 1 from public.menage_cartes where couple_id = j.couple_id and carte in (voeu || '-a', voeu || '-b')) then voeu := null; end if;
  for i in 1..3 loop
    p := random() * 100;
    r := case when dore then case when p < 15 then 5 else 4 end when p_holo then case when p < 3 then 5 when p < 13 then 4 when p < 40 then 3 else 2 end when p < 1 then 5 when p < 5 then 4 when p < 16 then 3 when p < 44 then 2 else 1 end;
    if i = 3 then r := case when j.sansm >= 59 and haut < 5 then 5 when j.sans >= 14 and haut < 4 then greatest(r, 4) else greatest(r, case when p_holo then 3 else 2 end) end; end if;
    haut := greatest(haut, r);
    select cle into a from public.menage_animaux where rang = r order by random() limit 1;
    -- Le vœu : une chance sur deux quand une carte de son rang sort. S'il rate, il est sûr la fois d'après.
    if exists (select 1 from public.menage_animaux where cle = voeu and rang = r) then
      if garanti = r or random() < 0.5 then a := voeu; end if;
      garanti := case when a = voeu then 0 else r end;
    end if;
    if a = voeu then voeu := null; end if;
    l := l || public.menage_ranger(j, a, r, random() < case when p_holo then 0.25 else 0.1 end);
  end loop;
  update public.menage_joueurs set promis = garanti, choix = choix + 1, ouverts = ouverts + case when p_holo then 0 else 1 end, holo = holo - case when p_holo then 1 else 0 end,
    sans = case when haut >= 4 then 0 else sans + 1 end, sansm = case when haut = 5 then 0 else sansm + 1 end where user_id = j.user_id;
  return l;
end $$;

-- Comme avant, avec la semaine de cadeaux.
create or replace function public.menage_bonus(p_quoi text) returns integer language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); jour date := (now() at time zone 'Europe/Paris')::date; gain integer; sem date; ok boolean := false; q text := split_part(p_quoi, ':', 3);
begin
  if p_quoi = 'jour' then
    if j.cadeau = jour then raise exception 'déjà pris' using errcode = 'P0001'; end if;
    gain := (array[1, 1, 2, 1, 1, 1, 3])[j.jours % 7 + 1];                          -- 7 cadeaux, sans devoir venir tous les jours
    update public.menage_joueurs set cadeau = jour, jours = jours + 1, holo = holo + gain where user_id = j.user_id;
    return gain;
  end if;
  if p_quoi = any (j.pris) then raise exception 'déjà pris' using errcode = 'P0001'; end if;
  if p_quoi ~ '^s:\d{4}-\d\d-\d\d:[a-z]+$' then
    sem := split_part(p_quoi, ':', 2)::date; gain := 2;
    if sem <> date_trunc('week', sem)::date or sem < date_trunc('week', jour)::date - 7 then raise exception 'semaine passée' using errcode = '22023'; end if;
    select case q when 'dix' then count(*) >= 10 when 'jours' then count(distinct t.jour) >= 5 when 'mercis' then count(merci) >= 3
      when 'chacun' then count(distinct qui) = 2 and least(count(*) filter (where qui = j.user_id), count(*) filter (where qui <> j.user_id)) >= 3 else false end
      into ok from public.menage_taches t where couple_id = j.couple_id and t.jour >= sem and t.jour < sem + 7;
  elsif p_quoi like 'm:%' then
    select b.gain, case p_quoi
        when 'm:touche' then (select count(distinct t.tache) from public.menage_taches t where t.qui = j.user_id)
        when 'm:mercis' then (select count(t.merci) from public.menage_taches t where t.qui = j.user_id)
        when 'm:serie' then (select max(n) from (select count(*) n from (select d.jour - (row_number() over (order by d.jour))::integer debut
            from (select distinct t.jour from public.menage_taches t where t.couple_id = j.couple_id) d) x group by x.debut) y)
        else (select count(*) from public.menage_taches t where t.qui = j.user_id) end >= b.but
      into gain, ok from (values ('m:premiere', 1, 1), ('m:dix', 10, 1), ('m:cinquante', 50, 1), ('m:cent', 100, 2), ('m:touche', 7, 1), ('m:serie', 7, 1), ('m:mercis', 10, 1)) b (id, but, gain) where b.id = p_quoi;
  elsif p_quoi like 'c:%' then
    select case when p_quoi in ('c:chats', 'c:chiens') then 5 else 2 end,
        bool_and(exists (select 1 from public.menage_cartes c where c.couple_id = j.couple_id and c.carte in (k.cle || '-a', k.cle || '-b')))
      into gain, ok from public.menage_collections k where k.id = substr(p_quoi, 3);
  else
    select b.gain, (select count(distinct split_part(c.carte, '-', 1)) from public.menage_cartes c join public.menage_animaux a on a.cle = split_part(c.carte, '-', 1)
        where c.couple_id = j.couple_id and (b.groupe is null or a.groupe = b.groupe)) >= coalesce(b.but, (select count(*) from public.menage_animaux))
      into gain, ok from (values ('a:vingt', null, 20, 1), ('a:oiseaux', 'o', 15, 1), ('a:mer', 'e', 10, 1), ('a:soixante', null, 60, 1), ('a:cent', null, 100, 2),
        ('a:chat', 'chat', 1, 1), ('a:chien', 'chien', 1, 1), ('a:tous', null, null, 5)) b (id, groupe, but, gain) where b.id = p_quoi;
  end if;
  if ok is not true then raise exception 'pas encore' using errcode = 'P0001'; end if;
  update public.menage_joueurs set pris = pris || p_quoi, bonus = bonus + case when p_quoi like 's:%' then gain else 0 end,
    holo = holo + case when p_quoi like 's:%' then 0 else gain end where user_id = j.user_id;
  return gain;
end $$;

-- Tous les 40 paquets ouverts, on choisit un légendaire.
create function public.menage_elire(p_cle text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur();
begin
  if j.choix < 40 then raise exception 'pas encore' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.menage_animaux where cle = p_cle and rang = 4) then raise exception 'pas un légendaire' using errcode = '22023'; end if;
  update public.menage_joueurs set choix = choix - 40 where user_id = j.user_id;
  return public.menage_ranger(j, p_cle, 4, false);
end $$;

-- La route à deux : une étape toutes les 5 tâches du couple. Chacun prend son cadeau : un paquet, ou 2 boosters Holo toutes les 5 étapes.
create function public.menage_etape() returns integer language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); e integer := j.etapes + 1;
begin
  if (select count(*) from public.menage_taches where couple_id = j.couple_id) < e * 5 then raise exception 'pas encore' using errcode = 'P0001'; end if;
  update public.menage_joueurs set etapes = e, bonus = bonus + case when e % 5 = 0 then 0 else 1 end, holo = holo + case when e % 5 = 0 then 2 else 0 end where user_id = j.user_id;
  return e;
end $$;

-- Trois animaux de l'album partent en expédition. Mêmes lieux que dans cartes.js.
create function public.menage_partir(p_lieu text, p_animaux text[]) returns void language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); heures integer := case p_lieu when 'foret' then 2 when 'ocean' then 8 when 'savane' then 20 end;
begin
  if heures is null then raise exception 'lieu inconnu' using errcode = '22023'; end if;
  if exists (select 1 from public.menage_expeditions where user_id = j.user_id) then raise exception 'déjà en route' using errcode = 'P0001'; end if;
  if (select count(*) from public.menage_taches where qui = j.user_id) + 1 - j.departs <= 0 then raise exception 'plus de départ' using errcode = 'P0001'; end if;
  if cardinality(p_animaux) <> 3 or (select count(distinct a) from unnest(p_animaux) a
      where exists (select 1 from public.menage_cartes c where c.couple_id = j.couple_id and c.carte in (a || '-a', a || '-b'))
        and not exists (select 1 from public.menage_expeditions x where x.couple_id = j.couple_id and a = any (x.animaux))) <> 3 then
    raise exception 'il faut trois animaux libres' using errcode = 'P0001'; end if;
  insert into public.menage_expeditions (user_id, couple_id, lieu, animaux, retour) values (j.user_id, j.couple_id, p_lieu, p_animaux, now() + make_interval(hours => heures));
  update public.menage_joueurs set departs = departs + 1 where user_id = j.user_id;
end $$;

-- Le retour : des croquettes selon le lieu, la rareté et le groupe des animaux, et parfois un booster Holo.
create function public.menage_rentrer() returns jsonb language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); x public.menage_expeditions; gain integer; trouve boolean;
begin
  delete from public.menage_expeditions where user_id = j.user_id and retour <= now() returning * into x;
  if x.user_id is null then raise exception 'pas encore' using errcode = 'P0001'; end if;
  select round(case x.lieu when 'foret' then 8 when 'ocean' then 20 else 40 end * (1 + 0.1 * sum(a.rang) + 0.2 * count(*) filter (where
      case x.lieu when 'foret' then a.groupe = 'o' when 'ocean' then a.groupe = 'e' else a.groupe in ('m', 'chat', 'chien') end)))
    into gain from public.menage_animaux a where a.cle = any (x.animaux);
  trouve := random() < case x.lieu when 'foret' then 0.05 when 'ocean' then 0.15 else 0.35 end;
  update public.menage_joueurs set croquettes = croquettes + gain, holo = holo + trouve::integer where user_id = j.user_id;
  return jsonb_build_object('croquettes', gain, 'holo', trouve);
end $$;

-- En rejoignant l'autre, mes animaux en route me suivent.
create or replace function public.menage_suivre_couple() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.menage_joueurs set couple_id = new.couple_id where user_id = new.user_id;
  update public.menage_expeditions set couple_id = new.couple_id where user_id = new.user_id;
  insert into public.menage_cartes as c (couple_id, carte, n, qui, cree) select new.couple_id, carte, n, qui, cree from public.menage_cartes where couple_id = old.couple_id
    on conflict (couple_id, carte) do update set n = c.n + excluded.n;
  return null;
end $$;

revoke execute on function public.menage_elire(text), public.menage_etape(), public.menage_partir(text, text[]), public.menage_rentrer() from public, anon, authenticated;
grant execute on function public.menage_elire(text), public.menage_etape(), public.menage_partir(text, text[]), public.menage_rentrer() to authenticated;
