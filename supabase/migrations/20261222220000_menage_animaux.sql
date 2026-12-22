-- Les cartes d'animaux. Chaque tâche faite donne un paquet de 3 cartes ; l'album est commun au couple.
-- C'est la base qui tire les cartes, pas le téléphone. Rien n'est retiré de ce qui existait.

create table public.menage_animaux (
  cle     text primary key,
  groupe  text not null check (groupe in ('m', 'o', 'e', 'r', 'i', 'chat', 'chien')),
  rang    smallint not null check (rang between 1 and 5)      -- 1 = peu connu, donc commun ; 5 = chats et chiens
);
create table public.menage_cartes (
  couple_id uuid not null references public.menage_couples on delete cascade,
  carte     text not null check (carte ~ '^[a-z]+-[ab]$'),    -- « lion-a », ou « lion-b » pour la version brillante
  n         integer not null default 1 check (n > 0),
  qui       uuid references public.menage_membres on delete set null,     -- qui l'a trouvée en premier
  cree      timestamptz not null default now(),
  primary key (couple_id, carte)
);
create index menage_cartes_qui on public.menage_cartes (qui);
create table public.menage_joueurs (
  user_id    uuid primary key references public.menage_membres on delete cascade,
  couple_id  uuid not null references public.menage_couples on delete cascade,
  ouverts    integer not null default 0,
  bonus      integer not null default 3,                      -- paquets offerts, en plus d'un par tâche
  holo       integer not null default 0 check (holo >= 0),    -- boosters Holo à ouvrir (cadeau du jour, badges)
  croquettes integer not null default 0 check (croquettes >= 0),
  sans       integer not null default 0,                      -- paquets d'affilée sans légendaire
  sansm      integer not null default 0,                      -- paquets d'affilée sans mythique
  cadeau     date,                                            -- dernier cadeau du jour pris
  pris       text[] not null default '{}'                     -- bonus déjà pris
);
create index menage_joueurs_couple on public.menage_joueurs (couple_id);

alter table public.menage_animaux enable row level security;
alter table public.menage_cartes enable row level security;
alter table public.menage_joueurs enable row level security;
create policy lire on public.menage_animaux for select to authenticated using (true);
create policy lire on public.menage_cartes for select to authenticated using (couple_id = (select public.menage_mon_couple()));
create policy lire on public.menage_joueurs for select to authenticated using (couple_id = (select public.menage_mon_couple()));
revoke all on public.menage_animaux, public.menage_cartes, public.menage_joueurs from anon, authenticated;
grant select on public.menage_animaux, public.menage_cartes, public.menage_joueurs to authenticated;

-- Ma ligne de joueur, créée au premier passage. Un seul geste à la fois par couple.
create function public.menage_joueur() returns public.menage_joueurs language plpgsql set search_path = '' as $$
declare c uuid := public.menage_mon_couple(); j public.menage_joueurs;
begin
  if c is null then raise exception 'non connecté' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('menage-cartes' || c));
  insert into public.menage_joueurs (user_id, couple_id) values (auth.uid(), c) on conflict (user_id) do nothing;
  select * into j from public.menage_joueurs where user_id = auth.uid();
  return j;
end $$;

-- Ouvre un paquet, ou un booster Holo. Mêmes chances que dans cartes.js.
create function public.menage_ouvrir(p_holo boolean default false) returns jsonb language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); r integer; p double precision; a text; x text; nouv boolean; don integer; gagne integer := 0; haut integer := 0; l jsonb := '[]';
begin
  if p_holo then
    if j.holo <= 0 then raise exception 'plus de booster' using errcode = 'P0001'; end if;
  elsif (select count(*) from public.menage_taches where qui = j.user_id) + j.bonus - j.ouverts <= 0 then raise exception 'plus de paquet' using errcode = 'P0001'; end if;
  for i in 1..3 loop
    p := random() * 100;
    r := case when p_holo then case when p < 3 then 5 when p < 13 then 4 when p < 40 then 3 else 2 end when p < 1 then 5 when p < 5 then 4 when p < 16 then 3 when p < 44 then 2 else 1 end;
    if i = 3 then r := case when j.sansm >= 59 and haut < 5 then 5 when j.sans >= 14 and haut < 4 then greatest(r, 4) else greatest(r, case when p_holo then 3 else 2 end) end; end if;
    haut := greatest(haut, r);
    select cle into a from public.menage_animaux where rang = r order by random() limit 1;
    x := a || case when random() < case when p_holo then 0.25 else 0.1 end then '-b' else '-a' end;
    insert into public.menage_cartes as c (couple_id, carte, qui) values (j.couple_id, x, j.user_id)
      on conflict (couple_id, carte) do update set n = c.n + 1 returning c.n = 1 into nouv;
    don := case when nouv then 0 else (array[1, 3, 6, 15, 40])[r] * case when x like '%-b' then 3 else 1 end end;
    gagne := gagne + don;
    l := l || jsonb_build_object('carte', x, 'rang', r, 'nouv', nouv, 'don', don);
  end loop;
  update public.menage_joueurs set ouverts = ouverts + case when p_holo then 0 else 1 end, holo = holo - case when p_holo then 1 else 0 end, croquettes = croquettes + gagne,
    sans = case when haut >= 4 then 0 else sans + 1 end, sansm = case when haut = 5 then 0 else sansm + 1 end where user_id = j.user_id;
  return l;
end $$;

-- Choisit une carte qui manque, contre des croquettes.
create function public.menage_choisir(p_carte text) returns void language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); prix integer;
begin
  select (array[15, 40, 90, 200, 500])[rang] * case when p_carte like '%-b' then 2 else 1 end into prix from public.menage_animaux where p_carte in (cle || '-a', cle || '-b');
  if not found then raise exception 'carte inconnue' using errcode = 'P0002'; end if;
  if exists (select 1 from public.menage_cartes where couple_id = j.couple_id and carte = p_carte) then return; end if;
  if j.croquettes < prix then raise exception 'pas assez de croquettes' using errcode = 'P0001'; end if;
  update public.menage_joueurs set croquettes = croquettes - prix where user_id = j.user_id;
  insert into public.menage_cartes (couple_id, carte, qui) values (j.couple_id, p_carte, j.user_id);
end $$;

-- Prend un bonus : 'jour' (le cadeau du jour), 's:2026-12-21:mercis' (une quête de la semaine), 'a:oiseaux' ou 'm:dix' (un badge).
-- Chacun prend le sien, une seule fois. Le cadeau et les badges donnent des boosters Holo, les quêtes des paquets. Rend le nombre gagné. Mêmes buts que dans regles.js et cartes.js.
create function public.menage_bonus(p_quoi text) returns integer language plpgsql security definer set search_path = '' as $$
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

-- Rejoindre l'autre après avoir commencé tout seul : mes cartes et mes paquets me suivent aussi.
create function public.menage_suivre_couple() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.menage_joueurs set couple_id = new.couple_id where user_id = new.user_id;
  insert into public.menage_cartes as c (couple_id, carte, n, qui, cree) select new.couple_id, carte, n, qui, cree from public.menage_cartes where couple_id = old.couple_id
    on conflict (couple_id, carte) do update set n = c.n + excluded.n;
  return null;
end $$;
create trigger suivre_couple after update of couple_id on public.menage_membres for each row when (old.couple_id <> new.couple_id) execute function public.menage_suivre_couple();

revoke execute on function public.menage_joueur(), public.menage_ouvrir(boolean), public.menage_choisir(text), public.menage_bonus(text), public.menage_suivre_couple() from public, anon, authenticated;
grant execute on function public.menage_ouvrir(boolean), public.menage_choisir(text), public.menage_bonus(text) to authenticated;
alter publication supabase_realtime add table public.menage_cartes, public.menage_joueurs;

insert into public.menage_animaux (cle, groupe, rang) values
  ('europeen', 'chat', 5), ('roux', 'chat', 5), ('noir', 'chat', 5), ('siamois', 'chat', 5), ('mainecoon', 'chat', 5),
  ('ragdoll', 'chat', 5), ('golden', 'chien', 5), ('labrador', 'chien', 5), ('husky', 'chien', 5), ('corgi', 'chien', 5),
  ('shiba', 'chien', 5), ('berger', 'chien', 5), ('okapi', 'm', 1), ('tapir', 'm', 1), ('fourmilier', 'm', 1),
  ('quokka', 'm', 1), ('macareux', 'o', 2), ('becsabot', 'o', 1), ('casoar', 'o', 1), ('axolotl', 'r', 2),
  ('murene', 'e', 1), ('mandrill', 'm', 2), ('irbis', 'm', 3), ('pelican', 'o', 2), ('tatou', 'm', 2),
  ('porcepic', 'm', 2), ('mouffette', 'm', 2), ('picepeiche', 'o', 1), ('geaibleu', 'o', 1), ('scorpion', 'i', 2),
  ('wombat', 'm', 1), ('echidne', 'm', 1), ('opossum', 'm', 1), ('blaireau', 'm', 2), ('wallaby', 'm', 1),
  ('phacochere', 'm', 2), ('hyene', 'm', 2), ('koudou', 'm', 1), ('impala', 'm', 1), ('oryx', 'm', 1),
  ('marmotte', 'm', 2), ('chienprairie', 'm', 1), ('mangouste', 'm', 1), ('chacal', 'm', 1), ('coati', 'm', 1),
  ('serval', 'm', 1), ('caracal', 'm', 1), ('babouin', 'm', 2), ('gibbon', 'm', 1), ('ouistiti', 'm', 2),
  ('tamarin', 'm', 1), ('tamarinemp', 'm', 1), ('capucin', 'm', 2), ('martinpecheur', 'o', 2), ('cigogne', 'o', 2),
  ('heron', 'o', 1), ('spatule', 'o', 1), ('ibis', 'o', 1), ('calao', 'o', 1), ('kookaburra', 'o', 1),
  ('urubu', 'o', 1), ('condor', 'o', 2), ('cacatoes', 'o', 2), ('loriquet', 'o', 1), ('faisan', 'o', 1),
  ('emeu', 'o', 1), ('huppe', 'o', 1), ('jaseur', 'o', 1), ('chardonneret', 'o', 1), ('mesange', 'o', 2),
  ('rougegorge', 'o', 2), ('balbuzard', 'o', 1), ('fou', 'o', 1), ('cormoran', 'o', 1), ('avocette', 'o', 1),
  ('grebe', 'o', 1), ('loriot', 'o', 1), ('iguane', 'r', 2), ('komodo', 'r', 3), ('scinque', 'r', 1),
  ('salamandre', 'r', 1), ('triton', 'r', 1), ('dendrobate', 'r', 2), ('mante', 'i', 2), ('criquet', 'i', 1),
  ('cigale', 'i', 2), ('mygale', 'i', 2), ('atlas', 'i', 1), ('demoiselle', 'i', 1), ('rascasse', 'e', 1),
  ('nudibranche', 'e', 1), ('seiche', 'e', 1), ('mantaray', 'e', 2), ('oursin', 'e', 1), ('nautile', 'e', 1),
  ('beluga', 'e', 2), ('lamantin', 'e', 2), ('otarie', 'e', 2), ('yak', 'm', 1), ('elan', 'm', 2),
  ('renne', 'm', 3), ('furet', 'm', 2), ('cochoninde', 'm', 3), ('daman', 'm', 1), ('etoile', 'e', 2),
  ('escargot', 'i', 3), ('libellule', 'i', 2), ('jaguar', 'm', 3), ('leopard', 'm', 3), ('tortuegeante', 'r', 3),
  ('alpaga', 'm', 2), ('orque', 'e', 3), ('chauvesouris', 'm', 3), ('pie', 'o', 2), ('corneille', 'o', 2),
  ('canard', 'o', 3), ('abeille', 'i', 3), ('pieride', 'i', 1), ('idea', 'i', 1), ('papitigre', 'i', 1),
  ('dindon', 'o', 2), ('faucon', 'o', 2), ('moineau', 'o', 2), ('python', 'r', 2), ('crotale', 'r', 2),
  ('gruecour', 'o', 1), ('gruedem', 'o', 1), ('cardinal', 'o', 2), ('gnou', 'm', 2), ('elandcap', 'm', 1),
  ('coyote', 'm', 2), ('lynxroux', 'm', 1), ('ocelot', 'm', 1), ('puma', 'm', 3), ('tangara', 'o', 1),
  ('colin', 'o', 1), ('guepe', 'i', 2), ('bourdon', 'i', 2), ('canari', 'o', 3), ('genette', 'm', 1),
  ('courlis', 'o', 1), ('mandarin', 'o', 2), ('butor', 'o', 1), ('aigrette', 'o', 1), ('guepier', 'o', 1),
  ('baliste', 'e', 1), ('lion', 'm', 4), ('tigre', 'm', 4), ('panda', 'm', 4), ('elephant', 'm', 4),
  ('girafe', 'm', 4), ('dauphin', 'e', 4), ('cheval', 'm', 4), ('loup', 'm', 4), ('ourspolaire', 'm', 4),
  ('manchot', 'o', 4), ('koala', 'm', 4), ('lapin', 'm', 4), ('renard', 'm', 4), ('requin', 'e', 4),
  ('aigle', 'o', 4), ('zebre', 'm', 3), ('gorille', 'm', 3), ('guepard', 'm', 3), ('hippopotame', 'm', 3),
  ('rhinoceros', 'm', 3), ('kangourou', 'm', 3), ('crocodile', 'r', 3), ('oursbrun', 'm', 3), ('hibou', 'o', 3),
  ('tortuemer', 'r', 3), ('baleine', 'e', 3), ('herisson', 'm', 3), ('ecureuil', 'm', 3), ('cerf', 'm', 3),
  ('flamant', 'o', 3), ('ara', 'o', 3), ('paon', 'o', 3), ('pandaroux', 'm', 3), ('loutre', 'm', 3),
  ('phoque', 'e', 3), ('vache', 'm', 3), ('cochon', 'm', 3), ('chimpanze', 'm', 3), ('mouton', 'm', 3),
  ('chevre', 'm', 3), ('poule', 'o', 3), ('ane', 'm', 3), ('dromadaire', 'm', 3), ('lama', 'm', 3),
  ('raton', 'm', 3), ('suricate', 'm', 2), ('paresseux', 'm', 3), ('cameleon', 'r', 3), ('rainette', 'r', 2),
  ('monarque', 'i', 2), ('coccinelle', 'i', 3), ('meduse', 'e', 2), ('pieuvre', 'e', 3), ('hippocampe', 'e', 2),
  ('clown', 'e', 3), ('toucan', 'o', 2), ('cygne', 'o', 3), ('autruche', 'o', 3), ('colibri', 'o', 2),
  ('lynx', 'm', 2), ('orang', 'm', 3), ('maki', 'm', 2), ('bison', 'm', 2), ('capybara', 'm', 2);
