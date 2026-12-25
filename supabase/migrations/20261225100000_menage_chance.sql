-- Les animaux qui manquent sortent un peu plus, surtout les rares, et la chance monte quand on n'en a pas eu. Rien n'est retiré à personne.
-- « secs » : le nombre de paquets de suite sans aucune carte nouvelle.
alter table public.menage_joueurs add column if not exists secs integer not null default 0;

-- À rareté égale, un animal qui manque compte pour 1,5 (commun), 2 (rare), 3 (épique) ou 4 (au-delà), au lieu de 1 ; deux fois plus après un paquet
-- sans nouveauté, trois fois après deux... Un animal du moment compte toujours pour 1,5 fois plus. Les chances de chaque rareté ne bougent pas ici.
create or replace function public.menage_tirer(p_rang integer, p_qui uuid, p_secs integer) returns text language sql volatile set search_path = '' as $$
  select a.cle from public.menage_animaux a left join public.menage_moments m using (cle), (select public.menage_moment(now()) l) q
  where a.rang = p_rang order by power(random(), 1.0 / (case when m.moment = any (q.l) then 1.5 else 1 end
    * case when p_qui is null or exists (select 1 from public.menage_cartes c where c.qui = p_qui and c.carte in (a.cle || '-a', a.cle || '-b')) then 1
        else (array[1.5, 2, 3, 4, 4, 4])[p_rang] * (1 + p_secs) end)) desc limit 1;
$$;
revoke execute on function public.menage_tirer(integer, uuid, integer) from public, anon, authenticated;
create or replace function public.menage_tirer(p_rang integer) returns text language sql volatile set search_path = '' as $$ select public.menage_tirer(p_rang, null, 0) $$;

-- Comme avant, avec ces deux règles.
create or replace function public.menage_ouvrir(p_holo boolean default false) returns jsonb language plpgsql security definer set search_path = '' as $$
declare j public.menage_joueurs := public.menage_joueur(); r integer; p double precision; a text; haut integer := 0; l jsonb := '[]'; q double precision; t text; dore boolean := random() < case when p_holo then 0.02 else 0.01 end; voeu text := j.voeu; neuf boolean := false; k jsonb;
begin
  if p_holo then
    if j.holo <= 0 then raise exception 'plus de booster' using errcode = 'P0001'; end if;
  elsif (select count(*) from public.menage_taches where qui = j.user_id) + j.bonus - j.ouverts <= 0 then raise exception 'plus de paquet' using errcode = 'P0001'; end if;
  if exists (select 1 from public.menage_cartes where qui = j.user_id and split_part(carte, '-', 1) = voeu) then voeu := null; end if;
  for i in 1..3 loop
    p := random() * 100;
    r := case when dore then case when p < 15 then 5 else 4 end when p_holo then case when p < 0.5 then 6 when p < 3 then 5 when p < 13 then 4 when p < 40 then 3 else 2 end when p < 0.2 then 6 when p < 1 then 5 when p < 5 then 4 when p < 16 then 3 when p < 44 then 2 else 1 end;
    if i = 3 then
      -- La chance monte paquet après paquet, puis la carte est sûre : mythique après 40 paquets sans (sûre au 60e), légendaire après 8 (sûre au 15e).
      r := greatest(r, case when haut < 5 and (j.sansm >= 59 or random() < 0.04 * (j.sansm - 39)) then 5
        when haut < 4 and (j.sans >= 14 or random() < 0.08 * (j.sans - 7)) then 4 when p_holo then 3 else 2 end);
    end if;
    haut := greatest(haut, r);
    -- Une version rare prend parfois la place d'une carte commune, rare ou épique : jamais celle d'une plus belle carte.
    q := random() * case when p_holo then 50 else 100 end; t := null;
    if r < 4 then
      t := case when q < 0.2 then 'o' when q < 0.5 then 'r' when q < 1.15 then 't' when q < 1.8 then 'e' when q < 3 then 'p' when q < 4.6 then 'd' end;
    end if;
    if t in ('o', 'r') then
      select cle into a from public.menage_animaux where rang < 6 order by random() limit 1;
    elsif t is not null then
      select x.cle, x.v into a, t from public.menage_versions x where x.v = t or (t = 'p' and x.v in ('1', '2', '3'))
        order by power(random(), 1.0 / case when exists (select 1 from public.menage_cartes c where c.qui = j.user_id and c.carte = x.cle || '-' || x.v) then 1 else 3 end) desc limit 1;
    end if;
    if t is not null then
      k := public.menage_poser(j, a || '-' || t, public.menage_niveau(t), public.menage_don(t)); l := l || k; neuf := neuf or (k ->> 'nouv')::boolean; continue;
    end if;
    a := public.menage_tirer(r, j.user_id, j.secs);
    if random() < 0.3 and exists (select 1 from public.menage_animaux where cle = voeu and rang = r) then a := voeu; end if;
    if a = voeu then voeu := null; end if;
    k := public.menage_ranger(j, a, r, random() < case when p_holo then 0.25 else 0.1 end); l := l || k; neuf := neuf or (k ->> 'nouv')::boolean;
  end loop;
  update public.menage_joueurs set ouverts = ouverts + case when p_holo then 0 else 1 end, holo = holo - case when p_holo then 1 else 0 end,
    sans = case when haut >= 4 then 0 else sans + 1 end, sansm = case when haut >= 5 then 0 else sansm + 1 end, secs = case when neuf then 0 else secs + 1 end where user_id = j.user_id;
  return l;
end $$;
