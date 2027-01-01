-- Remplir l'album prend du temps. Une récompense n'en entraîne plus une autre : les collections et les badges de l'album donnent des croquettes, plus des boosters.
-- Une tâche donne toujours un booster Holo. Personne ne perd une carte, un paquet ou une croquette.

-- Comme avant, mais un animal qui manque sort juste un peu plus souvent : 1,2 fois (1,5 dès légendaire), deux fois plus au maximum après des paquets sans nouveauté, 1,2 fois pour finir une page.
create or replace function public.menage_tirer(p_rang integer, p_qui uuid, p_secs integer) returns text language sql volatile set search_path = '' as $$
  with moi as materialized (select split_part(carte, '-', 1) cle, bool_or(split_part(carte, '-', 2) in ('a', 'b')) classique from public.menage_cartes where qui = p_qui group by 1),
    presque as materialized (select k.id from public.menage_collections k left join moi using (cle) group by k.id having count(*) filter (where moi.cle is null) between 1 and 2),
    j as materialized (select x.recents, (select count(*) from moi) < (select count(distinct split_part(c.carte, '-', 1)) from public.menage_cartes c where c.couple_id = x.couple_id and c.qui <> p_qui) derriere
      from public.menage_joueurs x where x.user_id = p_qui),
    q as materialized (select public.menage_moment(now()) l)
  select a.cle from public.menage_animaux a cross join q left join j on true left join public.menage_moments m on m.cle = a.cle left join moi on moi.cle = a.cle
  where a.rang = p_rang order by power(random(), 1.0 / (case when m.moment = any (q.l) then 1.5 else 1 end * case when a.cle = any (j.recents) then 0.4 else 1 end
    * case when p_qui is null or moi.classique then 1 else (array[1.2, 1.2, 1.2, 1.5, 1.5, 1.5])[p_rang] * (1 + 0.5 * least(p_secs, 2)) * case when j.derriere then 1.5 else 1 end
        * case when moi.cle is null and exists (select 1 from public.menage_collections k join presque using (id) where k.cle = a.cle) then 1.2 else 1 end end)) desc limit 1;
$$;

-- Comme avant, mais un Holo a moins de cartes au-dessus de Rare (sa dernière carte reste au moins épique), et le booster gratuit a deux cartes.
create or replace function public.menage_ouvrir(p_holo boolean default false) returns jsonb language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); r integer; p double precision; a text; haut integer := 0; l jsonb := '[]'; q double precision; t text; voeu text := j.voeu; neuf boolean := false; k jsonb;
  h boolean := true; dore boolean; coup double precision; vus text[] := '{}'; autre public.menage_joueurs; divin boolean; nb integer := 3;
begin
  if p_holo then
    if j.holo <= 0 then raise exception 'plus de booster' using errcode = 'P0001'; end if;
  elsif (select count(*) from public.menage_taches where qui = j.user_id) + j.bonus - j.ouverts <= 0 then
    if j.normaux <= 0 then raise exception 'plus de paquet' using errcode = 'P0001'; end if;
    -- Le gratuit entre dans le compte des paquets juste avant d'être ouvert : « ouverts » le reprend plus bas, comme les autres.
    h := false; update public.menage_joueurs set normaux = normaux - 1, bonus = bonus + 1 where user_id = j.user_id;
  end if;
  if exists (select 1 from public.menage_cartes where qui = j.user_id and split_part(carte, '-', 1) = voeu) then voeu := null; end if;
  select x.* into autre from public.menage_joueurs x join public.menage_membres m on m.user_id = x.user_id and m.couple_id = j.couple_id where x.user_id <> j.user_id limit 1;
  -- Le paquet divin : un paquet sur mille, trois fois plus (cinq au maximum) pour celui des deux qui en a eu moins.
  if exists (select 1 from public.menage_divins where couple_id = j.couple_id and ouvert is null) then
    divin := exists (select 1 from public.menage_divins where qui = j.user_id and ouvert is null and des <= now());
  else
    divin := public.menage_chance(0.001 * (1 + 2 * least(2, greatest(0, (select count(*) filter (where qui <> j.user_id) - count(*) filter (where qui = j.user_id) from public.menage_divins where couple_id = j.couple_id)))));
  end if;
  if divin then return public.menage_ouvrir_divin(j, p_holo); end if;
  -- Le paquet doré : un peu plus de chance à chaque paquet, et trois fois plus (cinq au maximum) pour celui des deux qui en a eu moins.
  dore := j.surs > 0 or public.menage_chance((case when h then 0.02 else 0.01 end + 0.0002 * j.sansd) * (1 + 2 * least(2, greatest(0, coalesce(autre.dores, 0) - j.dores))));
  -- Le paquet bébé : trois bébés d'un coup. Jamais à la place d'une carte promise.
  if not dore and j.sans < 14 and j.sansm < 59 and public.menage_chance(0.015) then return public.menage_ouvrir_bebes(j, p_holo); end if;
  -- Un coup de pouce sur la dernière carte : pour celui qui a eu moins de belles cartes que l'autre, et au retour après trois jours.
  coup := least(0.1, greatest(0, public.menage_veine(autre.user_id) - public.menage_veine(j.user_id))) + case when j.ouvert_le < now() - interval '3 days' then 0.25 else 0 end;
  -- Le gratuit n'a que deux cartes, sauf s'il est doré.
  if not h and not dore then nb := 2; end if;
  for i in 1..nb loop
    p := random() * 100;
    r := case when dore then case when p < 15 then 5 else 4 end when h then case when p < 0.3 then 6 when p < 1.5 then 5 when p < 6 then 4 when p < 24 then 3 else 2 end when p < 0.2 then 6 when p < 1 then 5 when p < 5 then 4 when p < 16 then 3 when p < 44 then 2 else 1 end;
    if i = nb then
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
    recents = (vus || recents)[1:9], ouvert_le = now(), surs = greatest(0, surs - 1), sansd = case when dore then 0 else sansd + 1 end, dores = dores + case when dore and j.surs = 0 then 1 else 0 end where user_id = j.user_id;
  return l;
end $$;

-- Comme avant, mais une quête donne un booster au lieu de deux, et l'album (« a: » et « c: ») donne des croquettes.
create or replace function public.menage_bonus(p_quoi text) returns integer language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); jour date := (now() at time zone 'Europe/Paris')::date; gain integer; sem date; ok boolean := false; q text := split_part(p_quoi, ':', 3);
begin
  if p_quoi = 'jour' then
    update public.menage_joueurs set cadeau = jour, cadeau_le = now(), normaux = normaux + 1
      where user_id = j.user_id and (cadeau_le is null or cadeau_le <= now() - interval '12 hours');
    if not found then raise exception 'déjà pris' using errcode = 'P0001'; end if;
    return 1;
  end if;
  if p_quoi = any (j.pris) then raise exception 'déjà pris' using errcode = 'P0001'; end if;
  if p_quoi ~ '^s:\d{4}-\d\d-\d\d:[a-z]+$' then
    sem := split_part(p_quoi, ':', 2)::date; gain := 1;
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
    select case when p_quoi in ('c:chats', 'c:chiens') then 100 else 30 end,
        bool_and(exists (select 1 from public.menage_cartes c where c.qui = j.user_id and split_part(c.carte, '-', 1) = k.cle))
      into gain, ok from public.menage_collections k where k.id = substr(p_quoi, 3);
  else
    select b.gain, (select count(distinct split_part(c.carte, '-', 1)) from public.menage_cartes c join public.menage_animaux a on a.cle = split_part(c.carte, '-', 1)
        where c.qui = j.user_id and (b.groupe is null or a.groupe = b.groupe)) >= coalesce(b.but, (select count(*) from public.menage_animaux where rang < 6))
      into gain, ok from (values ('a:vingt', null, 20, 30), ('a:oiseaux', 'o', 15, 30), ('a:mer', 'e', 10, 30), ('a:soixante', null, 60, 30), ('a:cent', null, 100, 60),
        ('a:chat', 'chat', 1, 30), ('a:chien', 'chien', 1, 30), ('a:tous', null, null, 300)) b (id, groupe, but, gain) where b.id = p_quoi;
  end if;
  if ok is not true then raise exception 'pas encore' using errcode = 'P0001'; end if;
  update public.menage_joueurs set pris = pris || p_quoi, bonus = bonus + case when p_quoi like 's:%' then gain else 0 end,
    holo = holo + case when p_quoi like 'm:%' then gain else 0 end,
    croquettes = croquettes + case when p_quoi ~ '^[ac]:' then gain else 0 end where user_id = j.user_id;
  return gain;
end $$;
