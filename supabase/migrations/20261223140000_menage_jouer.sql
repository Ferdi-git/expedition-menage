-- Cartes cachées dans une tâche, fusion des doubles, bataille, cartes faites avec vos photos, et animaux de la nuit, du matin et de l'hiver.
-- Rien n'est retiré à personne.

-- ---------- Les moments ----------
-- À rareté égale, un animal du moment sort un peu plus : il compte pour 1,5 au lieu de 1. Les chances de chaque rareté ne bougent pas.
create table public.menage_moments (cle text primary key references public.menage_animaux, moment text not null check (moment in ('nuit', 'matin', 'hiver')));
alter table public.menage_moments enable row level security;
create policy lire on public.menage_moments for select to authenticated using (true);
revoke all on public.menage_moments from anon, authenticated;
grant select on public.menage_moments to authenticated;
insert into public.menage_moments (cle, moment) values
  ('husky', 'hiver'), ('macareux', 'hiver'), ('irbis', 'hiver'), ('porcepic', 'nuit'), ('mouffette', 'nuit'), ('opossum', 'nuit'),
  ('blaireau', 'nuit'), ('chardonneret', 'matin'), ('mesange', 'matin'), ('rougegorge', 'matin'), ('loriot', 'matin'), ('beluga', 'hiver'),
  ('elan', 'hiver'), ('renne', 'hiver'), ('furet', 'nuit'), ('chauvesouris', 'nuit'), ('pie', 'matin'), ('moineau', 'matin'),
  ('cardinal', 'matin'), ('canari', 'matin'), ('genette', 'nuit'), ('loup', 'nuit'), ('ourspolaire', 'hiver'), ('manchot', 'hiver'),
  ('lapin', 'matin'), ('renard', 'nuit'), ('hibou', 'nuit'), ('herisson', 'nuit'), ('ecureuil', 'matin'), ('cerf', 'matin'),
  ('phoque', 'hiver'), ('poule', 'matin'), ('raton', 'nuit'), ('lynx', 'nuit');

create function public.menage_moment(p_quand timestamptz) returns text[] language sql stable set search_path = '' as $$
  select array_remove(array[case when h >= 20 or h < 6 then 'nuit' when h < 10 then 'matin' end, case when m in (12, 1, 2) then 'hiver' end], null)
  from (select extract(hour from p_quand at time zone 'Europe/Paris') h, extract(month from p_quand at time zone 'Europe/Paris') m) x;
$$;
create function public.menage_tirer(p_rang integer) returns text language sql volatile set search_path = '' as $$
  select a.cle from public.menage_animaux a left join public.menage_moments m using (cle), (select public.menage_moment(now()) l) q
  where a.rang = p_rang order by power(random(), 1.0 / case when m.moment = any (q.l) then 1.5 else 1 end) desc limit 1;
$$;
-- Comme avant ; seul le tirage de l'animal change.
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
    a := public.menage_tirer(r);
    if random() < 0.3 and exists (select 1 from public.menage_animaux where cle = voeu and rang = r) then a := voeu; end if;
    if a = voeu then voeu := null; end if;
    l := l || public.menage_ranger(j, a, r, random() < case when p_holo then 0.25 else 0.1 end);
  end loop;
  update public.menage_joueurs set ouverts = ouverts + case when p_holo then 0 else 1 end, holo = holo - case when p_holo then 1 else 0 end,
    sans = case when haut >= 4 then 0 else sans + 1 end, sansm = case when haut >= 5 then 0 else sansm + 1 end where user_id = j.user_id;
  return l;
end $$;

-- ---------- La fusion ----------
-- Cinq doubles contre une carte un cran au-dessus de la plus commune des cinq. Il reste toujours au moins un exemplaire de chacune.
create function public.menage_fusion(p_cartes text[]) returns jsonb language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); k record; bas integer; a text;
begin
  if coalesce(cardinality(p_cartes), 0) <> 5 or array_position(p_cartes, null) is not null then raise exception 'cinq doubles' using errcode = 'P0001'; end if;
  select min(case when split_part(x, '-', 2) in ('a', 'b') then an.rang else public.menage_niveau(split_part(x, '-', 2)) end) into bas
    from unnest(p_cartes) x left join public.menage_animaux an on an.cle = split_part(x, '-', 1);
  for k in select x carte, count(*)::integer nb from unnest(p_cartes) x group by x loop
    update public.menage_cartes set n = n - k.nb where qui = j.user_id and carte = k.carte and n > k.nb;
    if not found then raise exception 'plus de double' using errcode = 'P0004'; end if;
  end loop;
  bas := least(bas + 1, 6);
  select an.cle into a from public.menage_animaux an where an.rang = bas
    order by exists (select 1 from public.menage_cartes c where c.qui = j.user_id and split_part(c.carte, '-', 1) = an.cle), random() limit 1;
  return public.menage_ranger(j, a, bas, random() < 0.15);
end $$;

-- ---------- La carte cachée ----------
-- On met une de ses cartes dans une tâche. L'autre la gagne en faisant cette tâche ; avant, il sait seulement qu'il y en a une.
create table public.menage_cachettes (
  id        uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.menage_couples on delete cascade,
  de        uuid not null references public.menage_membres on delete cascade,
  carte     text not null,
  tache     text not null check (char_length(btrim(tache)) between 1 and 40),
  mot       text not null default '' check (char_length(mot) <= 80),
  carte_cree timestamptz not null,                              -- la date de la carte la suit : ce n'est pas une trouvaille de paquet
  cree      timestamptz not null default now(),
  trouve    timestamptz
);
create index menage_cachettes_couple on public.menage_cachettes (couple_id, cree);
create index menage_cachettes_de on public.menage_cachettes (de);
alter table public.menage_cachettes enable row level security;
create policy lire on public.menage_cachettes for select to authenticated using (couple_id = (select public.menage_mon_couple()) and (de = (select auth.uid()) or trouve is not null));
revoke all on public.menage_cachettes from anon, authenticated;
grant select on public.menage_cachettes to authenticated;
alter table public.menage_joueurs add column surprises integer not null default 0;     -- cartes cachées pour moi, pas encore trouvées

-- « 🧹 Passer le balai » = « passer le balai », comme cle() dans regles.js.
create function public.menage_cle(t text) returns text language sql immutable set search_path = '' as $$
  select coalesce(nullif(btrim(regexp_replace(regexp_replace(lower(regexp_replace(normalize(t, NFD), '[\u0300-\u036f\ufe0f\u20e3]', '', 'g')), '^[^[:alnum:]]+', ''), '\s+', ' ', 'g')), ''), btrim(t));
$$;
create function public.menage_compter_surprises(p_couple uuid) returns void language sql set search_path = '' as $$
  update public.menage_joueurs j set surprises = x.n
    from (select m.user_id, (select count(*)::integer from public.menage_cachettes c where c.couple_id = p_couple and c.de <> m.user_id and c.trouve is null) n from public.menage_membres m where m.couple_id = p_couple) x
    where j.user_id = x.user_id and j.surprises <> x.n;
$$;
create function public.menage_cacher(p_carte text, p_tache text, p_mot text default '') returns uuid language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); k public.menage_cartes; autre uuid; i uuid;
begin
  select user_id into autre from public.menage_membres where couple_id = j.couple_id and user_id <> j.user_id;
  if autre is null then raise exception 'personne pour la trouver' using errcode = 'P0001'; end if;
  if (select count(*) from public.menage_cachettes where de = j.user_id and trouve is null) >= 3 then raise exception 'déjà trois cartes cachées' using errcode = 'P0001'; end if;
  select * into k from public.menage_cartes where qui = j.user_id and carte = p_carte for update;
  if not found then raise exception 'carte absente' using errcode = 'P0004'; end if;
  if k.n > 1 then update public.menage_cartes set n = n - 1 where qui = j.user_id and carte = p_carte;
  else delete from public.menage_cartes where qui = j.user_id and carte = p_carte; end if;
  insert into public.menage_cachettes (couple_id, de, carte, tache, mot, carte_cree) values (j.couple_id, j.user_id, p_carte, btrim(p_tache), btrim(coalesce(p_mot, '')), k.cree) returning id into i;
  insert into public.menage_joueurs (user_id, couple_id) values (autre, j.couple_id) on conflict (user_id) do nothing;
  perform public.menage_compter_surprises(j.couple_id);
  return i;
end $$;
-- Donne un exemplaire à quelqu'un, sans croquettes.
create function public.menage_donner(p_couple uuid, p_qui uuid, p_carte text, p_cree timestamptz) returns void language sql set search_path = '' as $$
  insert into public.menage_cartes as c (couple_id, carte, qui, cree) values (p_couple, p_carte, p_qui, p_cree) on conflict (qui, carte) do update set n = c.n + 1;
  update public.menage_joueurs set voeu = null where user_id = p_qui and voeu = split_part(p_carte, '-', 1);
$$;
create function public.menage_decacher(p_id uuid) returns boolean language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); k public.menage_cachettes;
begin
  delete from public.menage_cachettes where id = p_id and de = j.user_id and trouve is null returning * into k;
  if k.id is null then return false; end if;                    -- trouvée entre-temps
  perform public.menage_donner(k.couple_id, k.de, k.carte, k.carte_cree);
  perform public.menage_compter_surprises(k.couple_id);
  return true;
end $$;
create function public.menage_chercher_surprise() returns trigger language plpgsql security definer set search_path = '' as $$
declare k public.menage_cachettes;
begin
  update public.menage_cachettes set trouve = clock_timestamp() where id = (
    select id from public.menage_cachettes where couple_id = new.couple_id and de <> new.qui and trouve is null and public.menage_cle(tache) = public.menage_cle(new.tache)
    order by cree limit 1 for update skip locked) returning * into k;
  if k.id is not null then
    perform public.menage_donner(k.couple_id, new.qui, k.carte, k.carte_cree);
    perform public.menage_compter_surprises(k.couple_id);
  end if;
  return null;
exception when others then
  raise warning 'carte cachée : %', sqlerrm;                    -- une tâche faite est toujours notée, quoi qu'il arrive ici
  return null;
end $$;
create trigger chercher_surprise after insert on public.menage_taches for each row execute function public.menage_chercher_surprise();

-- ---------- Nos cartes ----------
-- La photo est à part : la liste reste légère, et la photo n'est lue qu'une fois par téléphone.
create table public.menage_souvenirs (
  id        uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.menage_couples on delete cascade,
  auteur    uuid not null references public.menage_membres on delete cascade,
  nom       text not null check (char_length(btrim(nom)) between 1 and 30),
  cree      timestamptz not null default now()
);
create index menage_souvenirs_couple on public.menage_souvenirs (couple_id, cree);
create index menage_souvenirs_auteur on public.menage_souvenirs (auteur);
create table public.menage_photos (
  id    uuid primary key references public.menage_souvenirs on delete cascade,
  photo text not null check (photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' and length(photo) < 400000)
);
alter table public.menage_souvenirs enable row level security;
alter table public.menage_photos enable row level security;
create policy lire on public.menage_souvenirs for select to authenticated using (couple_id = (select public.menage_mon_couple()));
create policy lire on public.menage_photos for select to authenticated using (exists (select 1 from public.menage_souvenirs s where s.id = menage_photos.id and s.couple_id = (select public.menage_mon_couple())));
revoke all on public.menage_souvenirs, public.menage_photos from anon, authenticated;
grant select on public.menage_souvenirs, public.menage_photos to authenticated;
create function public.menage_souvenir(p_nom text, p_photo text) returns uuid language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); i uuid;
begin
  if (select count(*) from public.menage_souvenirs where auteur = j.user_id and cree > now() - interval '1 day') >= 5
    or (select count(*) from public.menage_souvenirs where couple_id = j.couple_id) >= 200 then raise exception 'assez de cartes pour aujourd''hui' using errcode = 'P0001'; end if;
  insert into public.menage_souvenirs (couple_id, auteur, nom) values (j.couple_id, j.user_id, btrim(p_nom)) returning id into i;
  insert into public.menage_photos (id, photo) values (i, p_photo);
  return i;
end $$;
create function public.menage_effacer_souvenir(p_id uuid) returns void language sql security definer set search_path = '' as $$
  delete from public.menage_souvenirs where id = p_id and auteur = (select auth.uid());
$$;
-- Comme avant, avec les cartes faites avant de rejoindre l'autre.
create or replace function public.menage_suivre_couple() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.menage_joueurs set couple_id = new.couple_id where user_id = new.user_id;
  update public.menage_cartes set couple_id = new.couple_id where qui = new.user_id;
  update public.menage_souvenirs set couple_id = new.couple_id where auteur = new.user_id;
  return null;
end $$;

-- ---------- La bataille ----------
-- Trois manches, un animal différent sur chacune. Les règles sont tirées ici, avant que quiconque choisisse. Personne ne perd de carte.
create table public.menage_faits (                             -- ordres de grandeur pour un adulte, comme dans faits.js : kg, km/h, années
  cle text primary key references public.menage_animaux,
  poids double precision not null check (poids > 0), vitesse double precision not null check (vitesse > 0), vie double precision not null check (vie > 0)
);
alter table public.menage_faits enable row level security;
create policy lire on public.menage_faits for select to authenticated using (true);
revoke all on public.menage_faits from anon, authenticated;
grant select on public.menage_faits to authenticated;
insert into public.menage_faits (cle, poids, vitesse, vie) values
  ('europeen', 4.5, 48, 15), ('roux', 4.5, 48, 15), ('noir', 4.5, 48, 15), ('siamois', 4, 48, 16), ('mainecoon', 7, 45, 13),
  ('ragdoll', 7.5, 40, 14), ('golden', 30, 45, 12), ('labrador', 32, 45, 12), ('husky', 24, 45, 14), ('corgi', 12, 40, 13),
  ('shiba', 10, 40, 14), ('berger', 34, 48, 11), ('okapi', 250, 60, 25), ('tapir', 300, 45, 30), ('fourmilier', 35, 50, 16),
  ('quokka', 3.5, 30, 10), ('macareux', 0.45, 85, 30), ('becsabot', 5.5, 50, 35), ('casoar', 50, 50, 40), ('axolotl', 0.2, 10, 12),
  ('murene', 5, 15, 25), ('mandrill', 30, 40, 25), ('irbis', 45, 65, 16), ('pelican', 9, 55, 25), ('tatou', 5, 45, 13),
  ('porcepic', 18, 10, 20), ('mouffette', 3, 16, 6), ('picepeiche', 0.085, 25, 10), ('geaibleu', 0.085, 40, 10), ('scorpion', 0.02, 15, 8),
  ('wombat', 27, 40, 18), ('echidne', 4.5, 2.3, 45), ('opossum', 4, 6, 3), ('blaireau', 11, 30, 14), ('wallaby', 15, 48, 12),
  ('phacochere', 80, 50, 15), ('hyene', 60, 60, 20), ('koudou', 240, 70, 15), ('impala', 50, 80, 13), ('oryx', 210, 60, 20),
  ('marmotte', 5, 15, 15), ('chienprairie', 1, 55, 6), ('mangouste', 1.5, 32, 10), ('chacal', 10, 60, 10), ('coati', 5, 27, 12),
  ('serval', 13, 80, 12), ('caracal', 14, 80, 12), ('babouin', 25, 45, 30), ('gibbon', 6, 55, 30), ('ouistiti', 0.3, 38, 12),
  ('tamarin', 0.45, 35, 13), ('tamarinemp', 0.45, 38, 12), ('capucin', 3, 40, 25), ('martinpecheur', 0.04, 40, 7), ('cigogne', 3.5, 45, 30),
  ('heron', 1.7, 45, 20), ('spatule', 1.4, 40, 15), ('ibis', 1.5, 45, 20), ('calao', 3, 45, 35), ('kookaburra', 0.35, 32, 15),
  ('urubu', 1.6, 60, 16), ('condor', 12, 55, 50), ('cacatoes', 0.8, 65, 50), ('loriquet', 0.13, 55, 20), ('faisan', 1.2, 70, 5),
  ('emeu', 40, 50, 20), ('huppe', 0.065, 40, 8), ('jaseur', 0.032, 40, 7), ('chardonneret', 0.014, 60, 7), ('mesange', 0.011, 30, 5),
  ('rougegorge', 0.018, 30, 4), ('balbuzard', 1.6, 55, 20), ('fou', 3, 95, 25), ('cormoran', 2.5, 60, 15), ('avocette', 0.3, 45, 15),
  ('grebe', 1, 60, 12), ('loriot', 0.07, 40, 9), ('iguane', 4, 34, 15), ('komodo', 80, 20, 30), ('scinque', 0.02, 15, 8),
  ('salamandre', 0.12, 8, 14), ('triton', 0.01, 2, 12), ('dendrobate', 0.003, 5, 10), ('mante', 0.004, 10, 1), ('criquet', 0.002, 15, 0.5),
  ('cigale', 0.003, 24, 5), ('mygale', 0.08, 8, 20), ('atlas', 0.01, 12, 0.1), ('demoiselle', 0.0001, 10, 1), ('rascasse', 0.9, 8, 12),
  ('nudibranche', 0.05, 0.01, 1), ('seiche', 4, 20, 2), ('mantaray', 1500, 35, 45), ('oursin', 0.3, 0.01, 30), ('nautile', 1.2, 1, 20),
  ('beluga', 1300, 27, 40), ('lamantin', 500, 25, 50), ('otarie', 200, 40, 25), ('yak', 500, 40, 22), ('elan', 450, 56, 18),
  ('renne', 140, 75, 15), ('furet', 1.2, 25, 8), ('cochoninde', 1, 9, 6), ('daman', 3.5, 16, 10), ('etoile', 1, 0.06, 20),
  ('escargot', 0.02, 0.003, 7), ('libellule', 0.001, 50, 4), ('jaguar', 80, 80, 15), ('leopard', 60, 58, 15), ('tortuegeante', 200, 0.3, 120),
  ('alpaga', 65, 55, 18), ('orque', 4500, 55, 60), ('chauvesouris', 0.006, 28, 16), ('pie', 0.22, 45, 8), ('corneille', 0.5, 50, 13),
  ('canard', 1.1, 80, 10), ('abeille', 0.0001, 28, 0.15), ('pieride', 0.0001, 12, 0.1), ('idea', 0.0004, 8, 0.4), ('papitigre', 0.0005, 20, 0.1),
  ('dindon', 8, 88, 5), ('faucon', 0.9, 320, 15), ('moineau', 0.03, 40, 4), ('python', 1.5, 2, 20), ('crotale', 2, 5, 20),
  ('gruecour', 3.5, 55, 25), ('gruedem', 2.5, 65, 25), ('cardinal', 0.045, 40, 6), ('gnou', 200, 80, 20), ('elandcap', 600, 40, 20),
  ('coyote', 14, 65, 12), ('lynxroux', 10, 48, 11), ('ocelot', 12, 60, 13), ('puma', 65, 75, 12), ('tangara', 0.03, 35, 7),
  ('colin', 0.18, 60, 3), ('guepe', 0.0001, 22, 0.15), ('bourdon', 0.0003, 20, 0.3), ('canari', 0.02, 30, 10), ('genette', 2, 30, 13),
  ('courlis', 0.8, 60, 15), ('mandarin', 0.55, 70, 8), ('butor', 1.3, 45, 11), ('aigrette', 0.5, 40, 12), ('guepier', 0.055, 45, 6),
  ('baliste', 2.5, 10, 15), ('lion', 190, 80, 14), ('tigre', 200, 60, 15), ('panda', 100, 32, 20), ('elephant', 5500, 40, 65),
  ('girafe', 1000, 60, 25), ('dauphin', 250, 37, 40), ('cheval', 500, 70, 28), ('loup', 40, 60, 8), ('ourspolaire', 450, 40, 25),
  ('manchot', 30, 10, 20), ('koala', 9, 32, 13), ('lapin', 2, 45, 8), ('renard', 6, 50, 5), ('requin', 1100, 50, 70),
  ('aigle', 4.5, 160, 25), ('zebre', 300, 65, 25), ('gorille', 160, 40, 38), ('guepard', 50, 110, 11), ('hippopotame', 1500, 30, 45),
  ('rhinoceros', 2000, 50, 45), ('kangourou', 66, 70, 18), ('crocodile', 500, 17, 70), ('oursbrun', 300, 55, 25), ('hibou', 2.7, 65, 20),
  ('tortuemer', 150, 35, 65), ('baleine', 30000, 27, 80), ('herisson', 0.8, 9, 5), ('ecureuil', 0.33, 20, 6), ('cerf', 180, 65, 16),
  ('flamant', 3, 60, 40), ('ara', 1, 60, 55), ('paon', 5, 16, 18), ('pandaroux', 5, 38, 12), ('loutre', 9, 27, 11),
  ('phoque', 90, 35, 28), ('vache', 700, 40, 20), ('cochon', 200, 18, 17), ('chimpanze', 45, 40, 40), ('mouton', 80, 35, 11),
  ('chevre', 60, 30, 16), ('poule', 2.5, 14, 8), ('ane', 200, 50, 30), ('dromadaire', 500, 65, 40), ('lama', 150, 55, 20),
  ('raton', 8, 24, 4), ('suricate', 0.75, 32, 11), ('paresseux', 4.5, 0.25, 22), ('cameleon', 0.15, 0.3, 6), ('rainette', 0.01, 6, 5),
  ('monarque', 0.0005, 20, 0.6), ('coccinelle', 0.00003, 24, 1.5), ('meduse', 0.4, 2, 1), ('pieuvre', 7, 40, 2), ('hippocampe', 0.008, 0.01, 4),
  ('clown', 0.1, 3, 10), ('toucan', 0.6, 60, 18), ('cygne', 11, 80, 18), ('autruche', 110, 70, 40), ('colibri', 0.0035, 48, 4),
  ('lynx', 22, 70, 15), ('orang', 75, 6, 40), ('maki', 2.2, 28, 17), ('bison', 750, 55, 18), ('capybara', 50, 35, 9);

create table public.menage_duels (
  id        uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.menage_couples on delete cascade,
  regles    text[] not null,                                   -- « poids+ » le plus lourd, « poids- » le plus léger…
  etat      text not null default 'pret' check (etat in ('pret', 'attend', 'fini')),
  de        uuid references public.menage_membres on delete cascade,   -- qui a choisi en premier
  cles_de   text[],                                            -- les animaux ne se voient qu'à la fin
  cles_a    text[],
  prix      boolean not null default false,                    -- a-t-il rapporté des croquettes ?
  cree      timestamptz not null default now(),
  fini      timestamptz
);
create unique index menage_duels_un on public.menage_duels (couple_id) where etat <> 'fini';
create index menage_duels_couple on public.menage_duels (couple_id, cree);
create index menage_duels_de on public.menage_duels (de);
alter table public.menage_duels enable row level security;
create policy lire on public.menage_duels for select to authenticated using (couple_id = (select public.menage_mon_couple()));
revoke all on public.menage_duels from anon, authenticated;
grant select on public.menage_duels to authenticated;
create table public.menage_mises (duel uuid primary key references public.menage_duels on delete cascade, cles text[] not null);   -- le choix secret du premier : personne ne peut le lire
alter table public.menage_mises enable row level security;
revoke all on public.menage_mises from anon, authenticated;

-- Le duel en cours, ou un nouveau, avec neuf animaux de mon album au hasard (toujours les mêmes pour ce duel).
create function public.menage_duel() returns jsonb language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); d public.menage_duels; l text[];
begin
  if (select count(*) from public.menage_membres where couple_id = j.couple_id) < 2 then raise exception 'personne à défier' using errcode = 'P0001'; end if;
  select * into d from public.menage_duels where couple_id = j.couple_id and etat <> 'fini';
  if not found then
    insert into public.menage_duels (couple_id, regles) values (j.couple_id, (select array_agg(s || case when random() < 0.5 then '+' else '-' end order by random()) from unnest(array['poids', 'vitesse', 'vie']) s)) returning * into d;
  end if;
  select coalesce(array_agg(cle), '{}') into l from (select cle from (select distinct split_part(c.carte, '-', 1) cle from public.menage_cartes c where c.qui = j.user_id) x join public.menage_faits using (cle) order by md5(d.id::text || j.user_id::text || cle) limit 9) y;
  return jsonb_build_object('id', d.id, 'regles', d.regles, 'etat', d.etat, 'de', d.de, 'main', l);
end $$;

-- Mes trois animaux. Le premier à jouer attend l'autre ; le second fait tomber le résultat. Rend le duel.
create function public.menage_miser(p_id uuid, p_cles text[]) returns jsonb language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); d public.menage_duels; a text[]; e integer := 0; s text; x double precision; y double precision; paye boolean;
begin
  select * into d from public.menage_duels where id = p_id and couple_id = j.couple_id and etat <> 'fini';
  if not found or d.de = j.user_id then raise exception 'duel déjà joué' using errcode = 'P0001'; end if;
  if coalesce(cardinality(p_cles), 0) <> 3 or (select count(distinct k) from unnest(p_cles) k) <> 3 then raise exception 'trois animaux différents' using errcode = 'P0001'; end if;
  if (select count(*) from unnest(p_cles) k join public.menage_faits f on f.cle = k where exists (select 1 from public.menage_cartes c where c.qui = j.user_id and split_part(c.carte, '-', 1) = k)) <> 3 then raise exception 'animal absent' using errcode = 'P0004'; end if;
  if d.etat = 'pret' then
    insert into public.menage_mises (duel, cles) values (d.id, p_cles);
    update public.menage_duels set etat = 'attend', de = j.user_id where id = d.id returning * into d;
    return to_jsonb(d);
  end if;
  delete from public.menage_mises where duel = d.id returning cles into a;
  for i in 1..3 loop
    s := left(d.regles[i], -1);
    select case s when 'poids' then f.poids when 'vitesse' then f.vitesse else f.vie end into x from public.menage_faits f where f.cle = a[i];
    select case s when 'poids' then f.poids when 'vitesse' then f.vitesse else f.vie end into y from public.menage_faits f where f.cle = p_cles[i];
    e := e + sign(x - y)::integer * case when right(d.regles[i], 1) = '+' then 1 else -1 end;       -- plus de 0 : le premier mène
  end loop;
  paye := (select count(*) from public.menage_duels where couple_id = j.couple_id and prix and (fini at time zone 'Europe/Paris')::date = (now() at time zone 'Europe/Paris')::date) < 3;
  if paye then
    update public.menage_joueurs set croquettes = croquettes + case when e = 0 then 10 when (e > 0) = (user_id = d.de) then 15 else 8 end where user_id in (d.de, j.user_id);
  end if;
  update public.menage_duels set etat = 'fini', cles_de = a, cles_a = p_cles, prix = paye, fini = now() where id = d.id returning * into d;
  return to_jsonb(d);
end $$;

revoke execute on function public.menage_duel(), public.menage_miser(uuid, text[]), public.menage_moment(timestamptz), public.menage_tirer(integer), public.menage_fusion(text[]), public.menage_cle(text), public.menage_compter_surprises(uuid),
  public.menage_cacher(text, text, text), public.menage_donner(uuid, uuid, text, timestamptz), public.menage_decacher(uuid), public.menage_chercher_surprise(), public.menage_souvenir(text, text), public.menage_effacer_souvenir(uuid) from public, anon, authenticated;
grant execute on function public.menage_duel(), public.menage_miser(uuid, text[]), public.menage_fusion(text[]), public.menage_cacher(text, text, text), public.menage_decacher(uuid), public.menage_souvenir(text, text), public.menage_effacer_souvenir(uuid) to authenticated;
alter publication supabase_realtime add table public.menage_cachettes, public.menage_souvenirs, public.menage_duels;
