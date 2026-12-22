-- Expédition Ménage. Tables à part, toutes préfixées « menage_ » : rien n'est changé dans le reste du projet.
-- Règle d'or : on ne lit et n'écrit que dans SON couple. C'est la base qui l'applique, pas l'app.

create table public.menage_couples (
  id    uuid primary key default gen_random_uuid(),
  code  text unique,                              -- code d'invitation ; vidé quand le couple est complet
  cree  timestamptz not null default now()
);
create table public.menage_membres (
  user_id   uuid primary key references auth.users on delete cascade,
  couple_id uuid not null references public.menage_couples on delete cascade,
  rang      smallint not null check (rang in (0, 1)),   -- 0 = bleu, 1 = rose. Deux places, pas une de plus.
  prenom    text not null check (char_length(btrim(prenom)) between 1 and 30),
  photo     text check (photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' and length(photo) < 200000),
  titre     text check (titre in ('Roi', 'Reine', 'As')),
  equipe    jsonb not null default '{}' check (jsonb_typeof(equipe) = 'object'),
  merci_vu  timestamptz,                          -- dernier merci déjà fêté
  unique (couple_id, rang)
);
create table public.menage_taches (
  id        uuid primary key,                     -- choisi par le téléphone : renvoyer deux fois la même tâche ne la double pas
  couple_id uuid not null references public.menage_couples on delete cascade,
  tache     text not null check (char_length(btrim(tache)) between 1 and 40),
  qui       uuid not null references public.menage_membres on delete cascade,
  jour      date not null,
  auteur    uuid references public.menage_membres on delete set null,
  cree      timestamptz not null default now(),
  merci     timestamptz
);
create index menage_taches_couple on public.menage_taches (couple_id, jour);
create index menage_taches_qui on public.menage_taches (qui);
create index menage_taches_auteur on public.menage_taches (auteur);
create table public.menage_catalogue (article text primary key, prix integer not null check (prix > 0));
create table public.menage_achats (
  user_id   uuid not null references public.menage_membres on delete cascade,
  couple_id uuid not null references public.menage_couples on delete cascade,
  article   text not null references public.menage_catalogue,
  prix      integer not null,
  cree      timestamptz not null default now(),
  primary key (user_id, article)
);
create index menage_achats_couple on public.menage_achats (couple_id);
create index menage_achats_article on public.menage_achats (article);

-- Mon couple (ou rien). « security definer » : sinon la règle de menage_membres s'appellerait elle-même.
create function public.menage_mon_couple() returns uuid language sql stable security definer set search_path = '' as
$$ select couple_id from public.menage_membres where user_id = (select auth.uid()) $$;

-- ---------- Règles d'accès ----------
alter table public.menage_couples enable row level security;
alter table public.menage_membres enable row level security;
alter table public.menage_taches enable row level security;
alter table public.menage_catalogue enable row level security;
alter table public.menage_achats enable row level security;
create policy lire on public.menage_couples for select to authenticated using (id = (select public.menage_mon_couple()));
create policy lire on public.menage_membres for select to authenticated using (couple_id = (select public.menage_mon_couple()));
create policy modifier on public.menage_membres for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy lire on public.menage_taches for select to authenticated using (couple_id = (select public.menage_mon_couple()));
create policy creer on public.menage_taches for insert to authenticated with check (couple_id = (select public.menage_mon_couple()));
create policy modifier on public.menage_taches for update to authenticated using (couple_id = (select public.menage_mon_couple())) with check (couple_id = (select public.menage_mon_couple()));
create policy supprimer on public.menage_taches for delete to authenticated using (couple_id = (select public.menage_mon_couple()));
create policy lire on public.menage_achats for select to authenticated using (couple_id = (select public.menage_mon_couple()));
create policy lire on public.menage_catalogue for select to authenticated using (true);

revoke all on public.menage_couples, public.menage_membres, public.menage_taches, public.menage_catalogue, public.menage_achats from anon, authenticated;
grant select on public.menage_couples, public.menage_membres, public.menage_taches, public.menage_catalogue, public.menage_achats to authenticated;
grant update (prenom, photo, titre, equipe, merci_vu) on public.menage_membres to authenticated;
grant insert (id, tache, qui, jour), update (tache, qui, jour, merci), delete on public.menage_taches to authenticated;

-- ---------- Vérifications ----------
create function public.menage_verifier_tache() returns trigger language plpgsql set search_path = '' as $$
declare moi uuid := auth.uid();
begin
  if moi is not null and tg_op = 'INSERT' then
    -- L'heure est celle du serveur : une tâche notée sans réseau est bien « nouvelle » pour l'autre quand elle arrive.
    new.couple_id := public.menage_mon_couple(); new.auteur := moi; new.cree := clock_timestamp(); new.merci := null;
  end if;
  new.tache := btrim(new.tache);
  if not exists (select 1 from public.menage_membres m where m.user_id = new.qui and m.couple_id = new.couple_id) then
    raise exception 'personne inconnue' using errcode = '42501';
  end if;
  if moi is null then return new; end if;
  if new.jour > (now() at time zone 'Pacific/Kiritimati')::date then raise exception 'jour futur' using errcode = '22023'; end if;
  if tg_op = 'UPDATE' then
    if new.qui <> old.qui then new.merci := null;      -- le merci était pour l'autre
    elsif new.merci is distinct from old.merci then
      if new.qui = moi then raise exception 'on ne se remercie pas soi-même' using errcode = '42501'; end if;
      if new.merci is not null then new.merci := clock_timestamp(); end if;
    end if;
  end if;
  return new;
end $$;
create trigger verifier before insert or update on public.menage_taches for each row execute function public.menage_verifier_tache();

-- On ne porte que ce qu'on a acheté.
create function public.menage_verifier_membre() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.equipe is distinct from old.equipe and exists (
    select 1 from jsonb_each_text(new.equipe) e where e.value not like e.key || '-%'
      or not exists (select 1 from public.menage_achats a where a.user_id = new.user_id and a.article = e.value)) then
    raise exception 'article non acheté' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger verifier before update on public.menage_membres for each row execute function public.menage_verifier_membre();

-- ---------- Relier deux personnes ----------
create function public.menage_nouveau_code() returns text language sql volatile set search_path = '' as $$
  -- 8 signes, sans ceux qui se confondent (0 O 1 I L).
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + get_byte(b, i) % 31, 1), '') from (select extensions.gen_random_bytes(8) b) x, generate_series(0, 7) i $$;

create function public.menage_creer_couple(p_prenom text) returns uuid language plpgsql security definer set search_path = '' as $$
declare moi uuid := auth.uid(); c uuid;
begin
  if moi is null then raise exception 'non connecté' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('menage' || moi));
  select couple_id into c from public.menage_membres where user_id = moi;
  if found then return c; end if;
  insert into public.menage_couples (code) values (public.menage_nouveau_code()) returning id into c;
  insert into public.menage_membres (user_id, couple_id, rang, prenom) values (moi, c, 0, btrim(p_prenom));
  return c;
end $$;

create function public.menage_rejoindre(p_code text, p_prenom text) returns uuid language plpgsql security definer set search_path = '' as $$
declare moi uuid := auth.uid(); c uuid; ancien uuid;
begin
  if moi is null then raise exception 'non connecté' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('menage' || moi));
  select id into c from public.menage_couples where code = upper(regexp_replace(p_code, '[^A-Za-z0-9]', '', 'g')) for update;
  if not found then raise exception 'code inconnu' using errcode = 'P0002'; end if;
  select couple_id into ancien from public.menage_membres where user_id = moi;
  if ancien = c then raise exception 'c''est ton propre code' using errcode = '22023'; end if;
  if ancien is null then
    insert into public.menage_membres (user_id, couple_id, rang, prenom) values (moi, c, 1, btrim(p_prenom));
  else
    -- J'avais commencé tout seul : je rejoins l'autre avec mes tâches.
    if (select count(*) from public.menage_membres where couple_id = ancien) > 1 then raise exception 'déjà en couple' using errcode = '42501'; end if;
    update public.menage_membres set couple_id = c, rang = 1 where user_id = moi;
    update public.menage_taches set couple_id = c where couple_id = ancien;
    update public.menage_achats set couple_id = c where couple_id = ancien;
    delete from public.menage_couples where id = ancien;
  end if;
  update public.menage_couples set code = null where id = c;
  return c;
end $$;

-- ---------- L'or ----------
-- Mêmes calculs que dans regles.js.
create function public.menage_coffre(p_user uuid, p_jour date) returns integer language plpgsql immutable set search_path = '' as $$
declare t text := p_user::text || to_char(p_jour, 'YYYY-MM-DD'); h integer := 0; p integer;
begin
  for i in 1..length(t) loop h := (h * 31 + ascii(substr(t, i, 1))) % 1000003; end loop;
  p := h % 100;
  return case when p < 45 then 5 when p < 75 then 10 when p < 92 then 20 when p < 99 then 40 else 100 end;
end $$;

create function public.menage_or(p_user uuid) returns integer language sql stable set search_path = '' as $$
  with t as (select x.* from public.menage_taches x join public.menage_membres m on m.couple_id = x.couple_id where m.user_id = p_user),
  mien as (select * from t where qui = p_user),
  n as (select count(*)::integer n from mien),
  par_qui as (select date_trunc('week', jour)::date sem, qui, count(*) n from t group by 1, 2),
  chacun as (select sem from par_qui where n >= 3 group by sem having count(*) = 2),
  sem as (select date_trunc('week', jour)::date sem, (count(*) >= 10)::int + (count(distinct jour) >= 5)::int + (count(merci) >= 3)::int k from t group by 1),
  q as (select sem.k + (chacun.sem is not null)::int k from sem left join chacun using (sem))
  select ((select n * 10 + (floor((-1 + sqrt(9 + 8 * n)) / 2)::integer - 1) * 20 from n)
    + (select coalesce(sum(public.menage_coffre(p_user, jour)), 0) from (select distinct jour from mien) j)
    + (select coalesce(sum(k * 30 + case when k = 4 then 50 else 0 end), 0) from q)
    - (select coalesce(sum(prix), 0) from public.menage_achats where user_id = p_user))::integer $$;

create function public.menage_acheter(p_article text) returns void language plpgsql security definer set search_path = '' as $$
declare moi uuid := auth.uid(); c uuid := public.menage_mon_couple(); p integer;
begin
  if c is null then raise exception 'non connecté' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('menage' || moi));
  if exists (select 1 from public.menage_achats where user_id = moi and article = p_article) then return; end if;
  select prix into p from public.menage_catalogue where article = p_article;
  if not found then raise exception 'article inconnu' using errcode = 'P0002'; end if;
  if public.menage_or(moi) < p then raise exception 'pas assez d''or' using errcode = 'P0001'; end if;
  insert into public.menage_achats (user_id, couple_id, article, prix) values (moi, c, p_article, p);
end $$;

revoke execute on function public.menage_mon_couple(), public.menage_verifier_tache(), public.menage_verifier_membre(), public.menage_nouveau_code(),
  public.menage_creer_couple(text), public.menage_rejoindre(text, text), public.menage_coffre(uuid, date), public.menage_or(uuid), public.menage_acheter(text) from public, anon, authenticated;
grant execute on function public.menage_mon_couple(), public.menage_creer_couple(text), public.menage_rejoindre(text, text), public.menage_acheter(text) to authenticated;

-- Prévient l'autre téléphone tout de suite (avec les mêmes droits de lecture).
alter publication supabase_realtime add table public.menage_membres, public.menage_taches, public.menage_achats;
