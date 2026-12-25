-- Neuf réglages de chance, et l'équilibre entre les deux. Personne ne perd rien : chaque règle ajoute de la chance.
alter table public.menage_joueurs
  add column if not exists recents text[] not null default '{}',       -- les neuf derniers animaux sortis
  add column if not exists ouvert_le timestamptz,                       -- dernier paquet ouvert
  add column if not exists sansd integer not null default 0,            -- paquets depuis le dernier doré
  add column if not exists dores integer not null default 0,            -- paquets dorés trouvés
  add column if not exists surs integer not null default 0,             -- paquets dorés déjà gagnés, à ouvrir
  add column if not exists surprise integer not null default 6;         -- le paquet normal qui sera un Holo
alter table public.menage_couples add column if not exists chance_le date;                     -- dernier jour où le « jour de chance » a été tiré
alter table public.menage_echanges add column if not exists brille text[] not null default '{}';   -- cartes devenues brillantes en passant

create or replace function public.menage_chance(p double precision) returns boolean language sql volatile set search_path = '' as $$ select random() < p $$;
-- La part de belles cartes d'un album : 1 pour un légendaire, 3 pour un mythique, 6 pour un fantastique.
create or replace function public.menage_veine(p_qui uuid) returns double precision language sql stable set search_path = '' as $$
  select coalesce(sum(c.n * case a.rang when 4 then 1 when 5 then 3 when 6 then 6 else 0 end) / greatest(10, sum(c.n)), 0)::double precision
  from public.menage_cartes c join public.menage_animaux a on a.cle = split_part(c.carte, '-', 1) where c.qui = p_qui and split_part(c.carte, '-', 2) in ('a', 'b');
$$;

-- À rareté égale. Un animal qui manque compte pour 1,5 (commun), 2 (rare), 3 (épique) ou 4 (au-delà), et plus encore après des paquets sans nouveauté ;
-- deux fois plus s'il ne manque qu'un ou deux animaux à une de ses pages ; 1,5 fois plus pour celui des deux qui a le moins d'animaux.
-- Un animal du moment compte 1,5 fois plus, un animal sorti dans les trois derniers paquets 0,4 fois.
create or replace function public.menage_tirer(p_rang integer, p_qui uuid, p_secs integer) returns text language sql volatile set search_path = '' as $$
  with moi as materialized (select split_part(carte, '-', 1) cle, bool_or(split_part(carte, '-', 2) in ('a', 'b')) classique from public.menage_cartes where qui = p_qui group by 1),
    presque as materialized (select k.id from public.menage_collections k left join moi using (cle) group by k.id having count(*) filter (where moi.cle is null) between 1 and 2),
    j as materialized (select x.recents, (select count(*) from moi) < (select count(distinct split_part(c.carte, '-', 1)) from public.menage_cartes c where c.couple_id = x.couple_id and c.qui <> p_qui) derriere
      from public.menage_joueurs x where x.user_id = p_qui),
    q as materialized (select public.menage_moment(now()) l)
  select a.cle from public.menage_animaux a cross join q left join j on true left join public.menage_moments m on m.cle = a.cle left join moi on moi.cle = a.cle
  where a.rang = p_rang order by power(random(), 1.0 / (case when m.moment = any (q.l) then 1.5 else 1 end * case when a.cle = any (j.recents) then 0.4 else 1 end
    * case when p_qui is null or moi.classique then 1 else (array[1.5, 2, 3, 4, 4, 4])[p_rang] * (1 + p_secs) * case when j.derriere then 1.5 else 1 end
        * case when moi.cle is null and exists (select 1 from public.menage_collections k join presque using (id) where k.cle = a.cle) then 2 else 1 end end)) desc limit 1;
$$;

-- Comme avant, avec ces règles.
create or replace function public.menage_ouvrir(p_holo boolean default false) returns jsonb language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); r integer; p double precision; a text; haut integer := 0; l jsonb := '[]'; q double precision; t text; voeu text := j.voeu; neuf boolean := false; k jsonb;
  -- De temps en temps, un paquet normal se révèle être un Holo.
  h boolean := p_holo or j.ouverts >= j.surprise; dore boolean; coup double precision; vus text[] := '{}'; autre public.menage_joueurs;
begin
  if p_holo then
    if j.holo <= 0 then raise exception 'plus de booster' using errcode = 'P0001'; end if;
  elsif (select count(*) from public.menage_taches where qui = j.user_id) + j.bonus - j.ouverts <= 0 then raise exception 'plus de paquet' using errcode = 'P0001'; end if;
  if exists (select 1 from public.menage_cartes where qui = j.user_id and split_part(carte, '-', 1) = voeu) then voeu := null; end if;
  select x.* into autre from public.menage_joueurs x join public.menage_membres m on m.user_id = x.user_id and m.couple_id = j.couple_id where x.user_id <> j.user_id limit 1;
  -- Le paquet doré : un peu plus de chance à chaque paquet, et trois fois plus (cinq au maximum) pour celui des deux qui en a eu moins.
  dore := j.surs > 0 or public.menage_chance((case when h then 0.02 else 0.01 end + 0.0002 * j.sansd) * (1 + 2 * least(2, greatest(0, coalesce(autre.dores, 0) - j.dores))));
  -- Un coup de pouce sur la dernière carte : pour celui qui a eu moins de belles cartes que l'autre, et au retour après trois jours.
  coup := least(0.1, greatest(0, public.menage_veine(autre.user_id) - public.menage_veine(j.user_id))) + case when j.ouvert_le < now() - interval '3 days' then 0.25 else 0 end;
  for i in 1..3 loop
    p := random() * 100;
    r := case when dore then case when p < 15 then 5 else 4 end when h then case when p < 0.5 then 6 when p < 3 then 5 when p < 13 then 4 when p < 40 then 3 else 2 end when p < 0.2 then 6 when p < 1 then 5 when p < 5 then 4 when p < 16 then 3 when p < 44 then 2 else 1 end;
    if i = 3 then
      -- La chance monte paquet après paquet, puis la carte est sûre : mythique après 40 paquets sans (sûre au 60e), légendaire après 8 (sûre au 15e).
      r := greatest(r, case when haut < 5 and (j.sansm >= 59 or random() < 0.04 * (j.sansm - 39)) then 5
        when haut < 4 and (j.sans >= 14 or random() < greatest(0, 0.08 * (j.sans - 7)) + coup) then 4 when h then 3 else 2 end);
    end if;
    haut := greatest(haut, r);
    -- Une version rare prend parfois la place d'une carte commune, rare ou épique : jamais celle d'une plus belle carte.
    q := random() * case when h then 50 else 100 end; t := null;
    if r < 4 then
      t := case when q < 0.2 then 'o' when q < 0.5 then 'r' when q < 1.15 then 't' when q < 1.8 then 'e' when q < 3 then 'p' when q < 4.6 then 'd' end;
    end if;
    if t in ('o', 'r') then
      select cle into a from public.menage_animaux where rang < 6 and cle <> all (vus) order by random() limit 1;
    elsif t is not null then
      select x.cle, x.v into a, t from public.menage_versions x where (x.v = t or (t = 'p' and x.v in ('1', '2', '3'))) and x.cle <> all (vus)
        order by power(random(), 1.0 / case when exists (select 1 from public.menage_cartes c where c.qui = j.user_id and c.carte = x.cle || '-' || x.v) then 1 else 3 end) desc limit 1;
    end if;
    if t is not null then
      vus := vus || a; k := public.menage_poser(j, a || '-' || t, public.menage_niveau(t), public.menage_don(t)); l := l || k; neuf := neuf or (k ->> 'nouv')::boolean; continue;
    end if;
    -- Jamais deux fois le même animal dans un paquet.
    loop a := public.menage_tirer(r, j.user_id, j.secs); exit when a <> all (vus); end loop;
    if random() < 0.3 and exists (select 1 from public.menage_animaux where cle = voeu and rang = r and cle <> all (vus)) then a := voeu; end if;
    if a = voeu then voeu := null; end if;
    vus := vus || a;
    k := public.menage_ranger(j, a, r, random() < case when h then 0.25 else 0.1 end); l := l || k; neuf := neuf or (k ->> 'nouv')::boolean;
  end loop;
  update public.menage_joueurs set ouverts = ouverts + case when p_holo then 0 else 1 end, holo = holo - case when p_holo then 1 else 0 end,
    sans = case when haut >= 4 then 0 else sans + 1 end, sansm = case when haut >= 5 then 0 else sansm + 1 end, secs = case when neuf then 0 else secs + 1 end,
    recents = (vus || recents)[1:9], ouvert_le = now(), surs = greatest(0, surs - 1), sansd = case when dore then 0 else sansd + 1 end, dores = dores + case when dore and j.surs = 0 then 1 else 0 end,
    surprise = case when h and not p_holo then ouverts + 6 + floor(random() * 12)::integer else surprise end where user_id = j.user_id;
  return l;
end $$;

-- Comme avant, mais les animaux proposés sont plus souvent ceux qui manquent.
create or replace function public.menage_pioche() returns jsonb language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); auj date := (now() at time zone 'Europe/Paris')::date; p double precision := random(); l jsonb := '[]'; g jsonb; r integer; a text; vus text[] := '{}';
begin
  if j.pioche = auj then raise exception 'déjà pris' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.menage_taches where couple_id = j.couple_id and qui <> j.user_id and (merci at time zone 'Europe/Paris')::date = auj) then raise exception 'pas encore' using errcode = 'P0001'; end if;
  foreach r in array array[1, 2, 2, 3, case when p < 0.05 then 5 when p < 0.4 then 4 else 3 end] loop
    loop a := public.menage_tirer(r, j.user_id, 0); exit when a <> all (vus); end loop;
    vus := vus || a; l := l || jsonb_build_object('carte', a || case when random() < 0.1 then '-b' else '-a' end, 'rang', r);
  end loop;
  g := l -> floor(random() * 5)::integer;
  update public.menage_joueurs set pioche = auj where user_id = j.user_id;
  return jsonb_build_object('cartes', l, 'gagnee', public.menage_ranger(j, split_part(g ->> 'carte', '-', 1), (g ->> 'rang')::integer, g ->> 'carte' like '%-b'));
end $$;

-- Une carte échangée sur dix devient brillante chez celui qui la reçoit. Rend la liste de celles-là.
create or replace function public.menage_briller(p_cartes text[], p_qui uuid) returns text[] language plpgsql set search_path = '' as $$
declare x text; k public.menage_cartes; b text[] := '{}';
begin
  foreach x in array p_cartes loop
    if x not like '%-a' or not public.menage_chance(0.1) then continue; end if;
    select * into strict k from public.menage_cartes where qui = p_qui and carte = x;
    if k.n > 1 then update public.menage_cartes set n = n - 1 where qui = p_qui and carte = x; else delete from public.menage_cartes where qui = p_qui and carte = x; end if;
    insert into public.menage_cartes as c (couple_id, carte, qui, cree) values (k.couple_id, split_part(x, '-', 1) || '-b', p_qui, k.cree) on conflict (qui, carte) do update set n = c.n + 1;
    b := b || x;
  end loop;
  return b;
end $$;
create or replace function public.menage_repondre(p_id uuid, p_oui boolean) returns text language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); k public.menage_echanges; r text; b text[] := '{}';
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
    b := public.menage_briller(k.donne, j.user_id) || public.menage_briller(k.veut, k.de);
    r := 'accepte';
  end if;
  update public.menage_echanges set etat = r, fini = now(), brille = b where id = p_id;
  return r;
end $$;

-- Le jour de chance : quand les deux ont fait une tâche le même jour, une chance sur dix, tirée une seule fois par jour, d'un paquet doré chacun.
create or replace function public.menage_jour_de_chance() returns trigger language plpgsql security definer set search_path = '' as $$
declare auj date := (now() at time zone 'Europe/Paris')::date;
begin
  if new.jour <> auj or (select count(distinct qui) from public.menage_taches where couple_id = new.couple_id and jour = auj) < 2 then return null; end if;
  update public.menage_couples set chance_le = auj where id = new.couple_id and chance_le is distinct from auj;
  if found and public.menage_chance(0.1) then
    insert into public.menage_joueurs (user_id, couple_id, surs) select user_id, couple_id, 1 from public.menage_membres where couple_id = new.couple_id
      on conflict (user_id) do update set surs = public.menage_joueurs.surs + 1;
  end if;
  return null;
exception when others then
  raise warning 'jour de chance : %', sqlerrm;                  -- une tâche faite est toujours notée, quoi qu'il arrive ici
  return null;
end $$;
create or replace trigger jour_de_chance after insert on public.menage_taches for each row execute function public.menage_jour_de_chance();
revoke execute on function public.menage_chance(double precision), public.menage_veine(uuid), public.menage_briller(text[], uuid), public.menage_jour_de_chance() from public, anon, authenticated;
