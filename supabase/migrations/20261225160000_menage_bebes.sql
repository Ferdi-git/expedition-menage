-- Le paquet bébé : trois bébés animaux différents, d'abord ceux qui manquent.
create or replace function public.menage_ouvrir_bebes(j public.menage_joueurs, p_holo boolean) returns jsonb language plpgsql set search_path = '' as $$
declare vus text[]; x text; k jsonb; l jsonb := '[]'; neuf boolean := false;
begin
  select array_agg(cle) into vus from (select v.cle from public.menage_versions v where v.v = 'e'
    order by power(random(), 1.0 / case when exists (select 1 from public.menage_cartes c where c.qui = j.user_id and c.carte = v.cle || '-e') then 1 else 3 end) desc limit 3) b;
  foreach x in array vus loop
    k := public.menage_poser(j, x || '-e', public.menage_niveau('e'), public.menage_don('e')) || '{"sorte": "bebe"}'; l := l || k; neuf := neuf or (k ->> 'nouv')::boolean;
  end loop;
  -- Un bébé ne compte ni comme un légendaire ni comme un mythique : la chance continue de monter.
  update public.menage_joueurs set ouverts = ouverts + case when p_holo then 0 else 1 end, holo = holo - case when p_holo then 1 else 0 end, sans = sans + 1, sansm = sansm + 1, sansd = sansd + 1, secs = case when neuf then 0 else secs + 1 end,
    recents = (vus || recents)[1:9], ouvert_le = now(), surprise = case when not p_holo and ouverts >= surprise then ouverts + 6 + floor(random() * 12)::integer else surprise end where user_id = j.user_id;
  return l;
end $$;
revoke execute on function public.menage_ouvrir_bebes(public.menage_joueurs, boolean) from public, anon, authenticated;

-- Comme avant, avec le paquet bébé.
create or replace function public.menage_ouvrir(p_holo boolean default false) returns jsonb language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); r integer; p double precision; a text; haut integer := 0; l jsonb := '[]'; q double precision; t text; voeu text := j.voeu; neuf boolean := false; k jsonb;
  -- De temps en temps, un paquet normal se révèle être un Holo.
  h boolean := p_holo or j.ouverts >= j.surprise; dore boolean; coup double precision; vus text[] := '{}'; autre public.menage_joueurs; divin boolean;
begin
  if p_holo then
    if j.holo <= 0 then raise exception 'plus de booster' using errcode = 'P0001'; end if;
  elsif (select count(*) from public.menage_taches where qui = j.user_id) + j.bonus - j.ouverts <= 0 then raise exception 'plus de paquet' using errcode = 'P0001'; end if;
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
