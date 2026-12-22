-- Les versions rares (alt art, bébé, arc-en-ciel, or, dessinée, panorama) et la rareté Fantastique. Aucune carte n'est retirée.
-- Une carte s'écrit « lion-t » : t alt art, e bébé, r arc-en-ciel, o or, d dessinée, 1 à 3 les morceaux d'un panorama. Mêmes chiffres que dans cartes.js.

alter table public.menage_cartes drop constraint menage_cartes_carte_check, add constraint menage_cartes_carte_check check (carte ~ '^[a-z]+-[abterod123]$');
alter table public.menage_animaux
  drop constraint menage_animaux_rang_check, add constraint menage_animaux_rang_check check (rang between 1 and 6),
  drop constraint menage_animaux_groupe_check, add constraint menage_animaux_groupe_check check (groupe in ('m', 'o', 'e', 'r', 'i', 'chat', 'chien', 'f'));
insert into public.menage_animaux (cle, groupe, rang) values ('licorne', 'f', 6), ('dragon', 'f', 6), ('griffon', 'f', 6), ('phenix', 'f', 6), ('pegase', 'f', 6);

create table public.menage_versions (                          -- celles qui ont leur propre photo ; l'arc-en-ciel et l'or existent pour tous
  cle text not null references public.menage_animaux,
  v   text not null check (v in ('t', 'e', 'd', '1', '2', '3')),
  primary key (cle, v)
);
alter table public.menage_versions enable row level security;
create policy lire on public.menage_versions for select to authenticated using (true);
revoke all on public.menage_versions from anon, authenticated;
grant select on public.menage_versions to authenticated;
insert into public.menage_versions (cle, v) values
  ('elephant', 't'), ('girafe', 't'), ('cerf', 't'), ('cheval', 't'), ('dauphin', 't'), ('baleine', 't'), ('aigle', 't'), ('corgi', 't'),
  ('noir', 't'), ('cygne', 't'), ('dromadaire', 't'), ('panda', 't'), ('vache', 't'), ('lion', 't'), ('europeen', 't'), ('renard', 't'),
  ('husky', 't'), ('loup', 't'), ('hibou', 't'), ('tortuemer', 't'), ('manchot', 't'), ('ourspolaire', 't'), ('tigre', 't'), ('flamant', 't'),
  ('lion', 'e'), ('elephant', 'e'), ('golden', 'e'), ('husky', 'e'), ('europeen', 'e'), ('roux', 'e'), ('canard', 'e'), ('cerf', 'e'),
  ('cheval', 'e'), ('renard', 'e'), ('cochon', 'e'), ('chevre', 'e'), ('poule', 'e'), ('mouton', 'e'), ('oursbrun', 'e'), ('koala', 'e'),
  ('ourspolaire', 'e'), ('elephant', '1'), ('elephant', '2'), ('elephant', '3'), ('zebre', '1'), ('zebre', '2'), ('zebre', '3'), ('flamant', '1'),
  ('flamant', '2'), ('flamant', '3'), ('cheval', '1'), ('cheval', '2'), ('cheval', '3'), ('dromadaire', '1'), ('dromadaire', '2'), ('dromadaire', '3'),
  ('renne', '1'), ('renne', '2'), ('renne', '3'), ('manchot', '1'), ('manchot', '2'), ('manchot', '3'), ('lion', 'd'), ('tigre', 'd'),
  ('elephant', 'd'), ('girafe', 'd'), ('renard', 'd'), ('loup', 'd'), ('zebre', 'd'), ('ourspolaire', 'd'), ('hippopotame', 'd'), ('rhinoceros', 'd'),
  ('kangourou', 'd'), ('gorille', 'd'), ('oursbrun', 'd'), ('dromadaire', 'd'), ('cerf', 'd'), ('lynx', 'd'), ('leopard', 'd'), ('jaguar', 'd'),
  ('raton', 'd'), ('loutre', 'd'), ('bison', 'd'), ('renne', 'd'), ('lama', 'd'), ('orang', 'd'), ('hibou', 'd'), ('aigle', 'd'),
  ('colibri', 'd'), ('toucan', 'd'), ('flamant', 'd'), ('paon', 'd'), ('casoar', 'd'), ('rougegorge', 'd'), ('becsabot', 'd'), ('cardinal', 'd'),
  ('martinpecheur', 'd'), ('otarie', 'd');

-- L'éclat d'une version rare, comme un rang, et les croquettes d'un double.
create function public.menage_niveau(v text) returns integer language sql immutable set search_path = '' as $$ select case when v in ('r', 'o') then 5 when v in ('t', 'e') then 4 else 3 end $$;
create function public.menage_don(v text) returns integer language sql immutable set search_path = '' as $$ select case v when 'o' then 100 when 'r' then 60 when 't' then 30 when 'e' then 30 when 'd' then 15 else 10 end $$;

-- Pose une carte dans mon album. Un double donne des croquettes.
create function public.menage_poser(j public.menage_joueurs, p_carte text, p_rang integer, p_don integer) returns jsonb language plpgsql set search_path = '' as $$
declare total integer; don integer;
begin
  insert into public.menage_cartes as c (couple_id, carte, qui) values (j.couple_id, p_carte, j.user_id)
    on conflict (qui, carte) do update set n = c.n + 1 returning c.n into total;
  don := case when total = 1 then 0 else p_don end;
  update public.menage_joueurs set croquettes = croquettes + don, voeu = nullif(voeu, split_part(p_carte, '-', 1)) where user_id = j.user_id;
  return jsonb_build_object('carte', p_carte, 'rang', p_rang, 'nouv', total = 1, 'don', don, 'n', total);
end $$;
create or replace function public.menage_ranger(j public.menage_joueurs, p_cle text, p_rang integer, p_brillante boolean) returns jsonb language sql set search_path = '' as $$
  select public.menage_poser(j, p_cle || case when p_brillante then '-b' else '-a' end, p_rang, (array[1, 3, 6, 15, 40, 100])[p_rang] * case when p_brillante then 3 else 1 end);
$$;
revoke execute on function public.menage_niveau(text), public.menage_don(text), public.menage_poser(public.menage_joueurs, text, integer, integer) from public, anon, authenticated;

-- Comme avant, avec les versions rares et les animaux fantastiques.
create or replace function public.menage_ouvrir(p_holo boolean default false) returns jsonb language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); r integer; p double precision; a text; haut integer := 0; l jsonb := '[]'; q double precision; t text; dore boolean := random() < case when p_holo then 0.02 else 0.01 end; voeu text := j.voeu;
begin
  if p_holo then
    if j.holo <= 0 then raise exception 'plus de booster' using errcode = 'P0001'; end if;
  elsif (select count(*) from public.menage_taches where qui = j.user_id) + j.bonus - j.ouverts <= 0 then raise exception 'plus de paquet' using errcode = 'P0001'; end if;
  if exists (select 1 from public.menage_cartes where qui = j.user_id and split_part(carte, '-', 1) = voeu) then voeu := null; end if;
  for i in 1..3 loop
    p := random() * 100;
    r := case when dore then case when p < 15 then 5 else 4 end when p_holo then case when p < 0.5 then 6 when p < 3 then 5 when p < 13 then 4 when p < 40 then 3 else 2 end when p < 0.2 then 6 when p < 1 then 5 when p < 5 then 4 when p < 16 then 3 when p < 44 then 2 else 1 end;
    if i = 3 then r := case when j.sansm >= 59 and haut < 5 then 5 when j.sans >= 14 and haut < 4 then greatest(r, 4) else greatest(r, case when p_holo then 3 else 2 end) end; end if;
    haut := greatest(haut, r);
    -- Une version rare prend parfois la place d'une carte commune, rare ou épique : jamais celle d'une plus belle carte.
    q := random() * case when p_holo then 50 else 100 end; t := null;
    if r < 4 then
      t := case when q < 0.2 then 'o' when q < 0.5 then 'r' when q < 1.15 then 't' when q < 1.8 then 'e' when q < 3 then 'p' when q < 4.6 then 'd' end;
    end if;
    if t in ('o', 'r') then
      select cle into a from public.menage_animaux where rang < 6 order by random() limit 1;
    elsif t is not null then
      select x.cle, x.v into a, t from public.menage_versions x where x.v = t or (t = 'p' and x.v in ('1', '2', '3')) order by random() limit 1;
    end if;
    if t is not null then l := l || public.menage_poser(j, a || '-' || t, public.menage_niveau(t), public.menage_don(t)); continue; end if;
    select cle into a from public.menage_animaux where rang = r order by random() limit 1;
    if random() < 0.3 and exists (select 1 from public.menage_animaux where cle = voeu and rang = r) then a := voeu; end if;
    if a = voeu then voeu := null; end if;
    l := l || public.menage_ranger(j, a, r, random() < case when p_holo then 0.25 else 0.1 end);
  end loop;
  update public.menage_joueurs set ouverts = ouverts + case when p_holo then 0 else 1 end, holo = holo - case when p_holo then 1 else 0 end,
    sans = case when haut >= 4 then 0 else sans + 1 end, sansm = case when haut >= 5 then 0 else sansm + 1 end where user_id = j.user_id;
  return l;
end $$;

create or replace function public.menage_choisir(p_carte text) returns void language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); prix integer; c text := split_part(p_carte, '-', 1); t text := split_part(p_carte, '-', 2);
begin
  if t in ('a', 'b') then select (array[15, 40, 90, 200, 500, 1500])[rang] * case when t = 'b' then 2 else 1 end into prix from public.menage_animaux where cle = c;
  else select case when v in ('t', 'e') then 300 when v = 'd' then 150 else 120 end into prix from public.menage_versions where cle = c and v = t; end if;
  if prix is null or p_carte <> c || '-' || t then raise exception 'carte inconnue' using errcode = 'P0002'; end if;
  if exists (select 1 from public.menage_cartes where qui = j.user_id and carte = p_carte) then return; end if;
  if j.croquettes < prix then raise exception 'pas assez de croquettes' using errcode = 'P0001'; end if;
  update public.menage_joueurs set croquettes = croquettes - prix where user_id = j.user_id;
  insert into public.menage_cartes (couple_id, carte, qui) values (j.couple_id, p_carte, j.user_id);
end $$;

-- Comme avant : toute version d'un animal compte pour les collections. « Tous les animaux » ne demande pas les fantastiques.
create or replace function public.menage_bonus(p_quoi text) returns integer language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); jour date := (now() at time zone 'Europe/Paris')::date; gain integer; sem date; ok boolean := false; q text := split_part(p_quoi, ':', 3);
begin
  if p_quoi = 'jour' then
    if j.cadeau = jour then raise exception 'déjà pris' using errcode = 'P0001'; end if;
    update public.menage_joueurs set cadeau = jour, holo = holo + 1 where user_id = j.user_id;
    return 1;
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
        bool_and(exists (select 1 from public.menage_cartes c where c.qui = j.user_id and split_part(c.carte, '-', 1) = k.cle))
      into gain, ok from public.menage_collections k where k.id = substr(p_quoi, 3);
  else
    select b.gain, (select count(distinct split_part(c.carte, '-', 1)) from public.menage_cartes c join public.menage_animaux a on a.cle = split_part(c.carte, '-', 1)
        where c.qui = j.user_id and (b.groupe is null or a.groupe = b.groupe)) >= coalesce(b.but, (select count(*) from public.menage_animaux where rang < 6))
      into gain, ok from (values ('a:vingt', null, 20, 1), ('a:oiseaux', 'o', 15, 1), ('a:mer', 'e', 10, 1), ('a:soixante', null, 60, 1), ('a:cent', null, 100, 2),
        ('a:chat', 'chat', 1, 1), ('a:chien', 'chien', 1, 1), ('a:tous', null, null, 5)) b (id, groupe, but, gain) where b.id = p_quoi;
  end if;
  if ok is not true then raise exception 'pas encore' using errcode = 'P0001'; end if;
  update public.menage_joueurs set pris = pris || p_quoi, bonus = bonus + case when p_quoi like 's:%' then gain else 0 end,
    holo = holo + case when p_quoi like 's:%' then 0 else gain end where user_id = j.user_id;
  return gain;
end $$;
