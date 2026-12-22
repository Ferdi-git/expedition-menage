-- Vœu, paquet doré, collections et pioche merci. Rien n'est retiré de ce qui existait.

alter table public.menage_joueurs
  add column voeu   text references public.menage_animaux,     -- l'animal que je voudrais : il sort plus souvent
  add column pioche date;                                      -- dernière pioche merci
create index menage_joueurs_voeu on public.menage_joueurs (voeu);
create table public.menage_collections (
  id  text not null,
  cle text not null references public.menage_animaux,
  primary key (id, cle)
);
create index menage_collections_cle on public.menage_collections (cle);
alter table public.menage_collections enable row level security;
create policy lire on public.menage_collections for select to authenticated using (true);
revoke all on public.menage_collections from anon, authenticated;
grant select on public.menage_collections to authenticated;
insert into public.menage_collections (id, cle) values
  ('savane', 'lion'), ('savane', 'elephant'), ('savane', 'girafe'), ('savane', 'zebre'), ('savane', 'guepard'), ('savane', 'hippopotame'),
  ('ferme', 'vache'), ('ferme', 'cochon'), ('ferme', 'mouton'), ('ferme', 'chevre'), ('ferme', 'poule'), ('ferme', 'cheval'),
  ('foret', 'renard'), ('foret', 'cerf'), ('foret', 'ecureuil'), ('foret', 'herisson'), ('foret', 'blaireau'), ('foret', 'pie'),
  ('banquise', 'ourspolaire'), ('banquise', 'manchot'), ('banquise', 'phoque'), ('banquise', 'beluga'), ('banquise', 'renne'), ('banquise', 'orque'),
  ('jungle', 'tigre'), ('jungle', 'jaguar'), ('jungle', 'gorille'), ('jungle', 'toucan'), ('jungle', 'paresseux'), ('jungle', 'rainette'),
  ('australie', 'koala'), ('australie', 'kangourou'), ('australie', 'wombat'), ('australie', 'wallaby'), ('australie', 'quokka'), ('australie', 'kookaburra'),
  ('ocean', 'dauphin'), ('ocean', 'requin'), ('ocean', 'baleine'), ('ocean', 'pieuvre'), ('ocean', 'meduse'), ('ocean', 'tortuemer'),
  ('asie', 'panda'), ('asie', 'pandaroux'), ('asie', 'paon'), ('asie', 'orang'), ('asie', 'komodo'), ('asie', 'irbis'),
  ('jardin', 'coccinelle'), ('jardin', 'abeille'), ('jardin', 'escargot'), ('jardin', 'mesange'), ('jardin', 'rougegorge'), ('jardin', 'moineau'),
  ('nuit', 'loup'), ('nuit', 'hibou'), ('nuit', 'chauvesouris'), ('nuit', 'raton'), ('nuit', 'porcepic'), ('nuit', 'mygale'),
  ('chats', 'europeen'), ('chats', 'roux'), ('chats', 'noir'), ('chats', 'siamois'), ('chats', 'mainecoon'), ('chats', 'ragdoll'),
  ('chiens', 'golden'), ('chiens', 'labrador'), ('chiens', 'husky'), ('chiens', 'corgi'), ('chiens', 'shiba'), ('chiens', 'berger');

-- Range une carte dans l'album du couple. Un double donne des croquettes.
create function public.menage_ranger(j public.menage_joueurs, p_cle text, p_rang integer, p_brillante boolean) returns jsonb language plpgsql set search_path = '' as $$
declare x text := p_cle || case when p_brillante then '-b' else '-a' end; total integer; don integer;
begin
  insert into public.menage_cartes as c (couple_id, carte, qui) values (j.couple_id, x, j.user_id)
    on conflict (couple_id, carte) do update set n = c.n + 1 returning c.n into total;
  don := case when total = 1 then 0 else (array[1, 3, 6, 15, 40])[p_rang] * case when p_brillante then 3 else 1 end end;
  update public.menage_joueurs set croquettes = croquettes + don, voeu = nullif(voeu, p_cle) where user_id = j.user_id;
  return jsonb_build_object('carte', x, 'rang', p_rang, 'nouv', total = 1, 'don', don, 'n', total);
end $$;

-- Ouvre un paquet, ou un booster Holo. Mêmes chances que dans cartes.js. Un paquet sur 100 est doré : que des légendaires ou mieux.
create or replace function public.menage_ouvrir(p_holo boolean default false) returns jsonb language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); r integer; p double precision; a text; haut integer := 0; l jsonb := '[]'; dore boolean := random() < case when p_holo then 0.02 else 0.01 end; voeu text := j.voeu;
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
    if random() < 0.3 and exists (select 1 from public.menage_animaux where cle = voeu and rang = r) then a := voeu; end if;
    if a = voeu then voeu := null; end if;
    l := l || public.menage_ranger(j, a, r, random() < case when p_holo then 0.25 else 0.1 end);
  end loop;
  update public.menage_joueurs set ouverts = ouverts + case when p_holo then 0 else 1 end, holo = holo - case when p_holo then 1 else 0 end,
    sans = case when haut >= 4 then 0 else sans + 1 end, sansm = case when haut = 5 then 0 else sansm + 1 end where user_id = j.user_id;
  return l;
end $$;

-- Fait un vœu, le change, ou l'enlève (null).
create function public.menage_voeu(p_cle text) returns void language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur();
begin
  update public.menage_joueurs set voeu = p_cle where user_id = j.user_id;
end $$;

-- La pioche merci : une fois par jour, après avoir dit merci à l'autre. Cinq cartes, on en gagne une au hasard.
create function public.menage_pioche() returns jsonb language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); auj date := (now() at time zone 'Europe/Paris')::date; p double precision := random(); l jsonb; g jsonb;
begin
  if j.pioche = auj then raise exception 'déjà pris' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.menage_taches where couple_id = j.couple_id and qui <> j.user_id and (merci at time zone 'Europe/Paris')::date = auj) then raise exception 'pas encore' using errcode = 'P0001'; end if;
  select jsonb_agg(jsonb_build_object('carte', x.cle || case when random() < 0.1 then '-b' else '-a' end, 'rang', x.rang)) into l from (
    (select cle, rang from public.menage_animaux where rang = 1 order by random() limit 1) union all
    (select cle, rang from public.menage_animaux where rang = 2 order by random() limit 2) union all
    (select cle, rang from public.menage_animaux where rang = 3 order by random() limit case when p < 0.4 then 1 else 2 end) union all
    (select cle, rang from public.menage_animaux where p < 0.4 and rang = case when p < 0.05 then 5 else 4 end order by random() limit 1)) x;
  g := l -> floor(random() * 5)::integer;
  update public.menage_joueurs set pioche = auj where user_id = j.user_id;
  return jsonb_build_object('cartes', l, 'gagnee', public.menage_ranger(j, split_part(g ->> 'carte', '-', 1), (g ->> 'rang')::integer, g ->> 'carte' like '%-b'));
end $$;

-- Comme avant, avec les collections en plus (« c:savane »).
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

revoke execute on function public.menage_ranger(public.menage_joueurs, text, integer, boolean), public.menage_voeu(text), public.menage_pioche() from public, anon, authenticated;
grant execute on function public.menage_voeu(text), public.menage_pioche() to authenticated;
