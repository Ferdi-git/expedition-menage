-- Le message du soir : une notification par jour au plus, à l'heure choisie sur chaque téléphone.
-- Un téléphone par ligne. Personne ne lit ni n'écrit ces tables directement : tout passe par menage_soir_regler.
create table public.menage_soir (
  endpoint text primary key check (length(endpoint) < 1000 and endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/'),
  user_id uuid not null references auth.users on delete cascade,
  cle text not null check (cle ~ '^[A-Za-z0-9_-]{80,100}$'), auth text not null check (auth ~ '^[A-Za-z0-9_-]{16,40}$'),
  heure smallint not null check (heure between 17 and 23), zone text not null, envoye date
);
create index on public.menage_soir (user_id);
alter table public.menage_soir enable row level security;
-- Une seule ligne : les clés d'envoi (créées par la fonction menage-soir) et le mot de passe entre l'horloge et elle.
create table public.menage_soir_cles (seule boolean primary key default true check (seule), publique text, privee jsonb, secret text not null default encode(extensions.gen_random_bytes(32), 'hex'));
alter table public.menage_soir_cles enable row level security;
insert into public.menage_soir_cles default values;
revoke all on public.menage_soir, public.menage_soir_cles from public, anon, authenticated;
grant select, insert, update, delete on public.menage_soir, public.menage_soir_cles to service_role;

-- p_heure vide : ce téléphone ne veut plus de message.
create function public.menage_soir_regler(p_endpoint text, p_heure integer, p_zone text default null, p_cle text default null, p_auth text default null) returns void language plpgsql security definer set search_path = '' as $$
declare moi uuid := auth.uid();
begin
  if moi is null then raise exception 'non connecté' using errcode = '42501'; end if;
  if p_heure is null then delete from public.menage_soir where endpoint = p_endpoint and user_id = moi; return; end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_zone) then p_zone := 'Europe/Paris'; end if;
  -- le même téléphone peut changer de compte : la clé de réception prouve que c'est bien lui
  delete from public.menage_soir where endpoint = p_endpoint and (user_id = moi or (cle = p_cle and auth = p_auth));
  insert into public.menage_soir (endpoint, user_id, cle, auth, heure, zone, envoye) values (p_endpoint, moi, p_cle, p_auth, p_heure, p_zone, null);
  delete from public.menage_soir where user_id = moi and endpoint not in (select endpoint from public.menage_soir where user_id = moi order by endpoint = p_endpoint desc limit 5);
end $$;

-- Ceux à prévenir maintenant, notés comme prévenus du même coup. Avec le nombre de paquets à ouvrir.
create function public.menage_soir_qui(p_quand timestamptz default now()) returns table (endpoint text, cle text, auth text, paquets integer) language sql security definer set search_path = '' as $$
  with a as (
    update public.menage_soir s set envoye = (p_quand at time zone s.zone)::date
    where extract(hour from p_quand at time zone s.zone) = s.heure and s.envoye is distinct from (p_quand at time zone s.zone)::date
    returning s.endpoint, s.cle, s.auth, s.user_id)
  select a.endpoint, a.cle, a.auth, greatest(0, (select count(*) from public.menage_taches t where t.qui = a.user_id)::integer + coalesce(j.bonus, 3) - coalesce(j.ouverts, 0)) + coalesce(j.holo, 0)
  from a left join public.menage_joueurs j on j.user_id = a.user_id;
$$;
revoke execute on function public.menage_soir_regler(text, integer, text, text, text), public.menage_soir_qui(timestamptz) from public, anon, authenticated;
grant execute on function public.menage_soir_regler(text, integer, text, text, text) to authenticated;
grant execute on function public.menage_soir_qui(timestamptz) to service_role;

-- L'horloge : au début de chaque heure. (Absente de la base d'essai.)
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') and exists (select 1 from pg_extension where extname = 'pg_net') then
    create extension if not exists pg_cron;
    perform cron.schedule('menage-soir', '0 * * * *', $c$ select net.http_post(url := 'https://hnjrhlxzijhdilonhplb.supabase.co/functions/v1/menage-soir', headers := jsonb_build_object('Content-Type', 'application/json', 'x-soir', (select secret from public.menage_soir_cles)), timeout_milliseconds := 20000) where exists (select 1 from public.menage_soir) $c$);
  end if;
end $$;
