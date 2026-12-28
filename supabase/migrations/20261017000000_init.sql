-- Initial schema: catalog cache, user data, search, RLS, triggers.

create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

-- ---------------------------------------------------------------------------
-- Text normalization (immutable so it can back generated columns and indexes)
-- ---------------------------------------------------------------------------

create or replace function public.norm_text(t text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  -- Turkish dotted/dotless i are folded first; lower() alone maps 'İ' to 'i̇'.
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary,
                                   translate(coalesce(t, ''), 'İıIŞşĞğÇçÖöÜü', 'iiiSsGgCcOoUu')));
$$;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_.]{3,30}$'),
  display_name text,
  avatar_url text,
  locale text not null default 'tr',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Catalog (cache of TMDB + user-created personal titles)
-- ---------------------------------------------------------------------------

create table public.titles (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('tmdb', 'custom')),
  tmdb_type text check (tmdb_type in ('movie', 'tv')),
  tmdb_id integer,
  imdb_id text,
  kind text not null default 'movie'
    check (kind in ('movie', 'series', 'miniseries', 'documentary', 'theatre', 'special', 'other')),
  title text not null,
  original_title text,
  overview text,
  year smallint,
  release_date date,
  runtime smallint,                -- minutes; for series the typical episode length
  poster_path text,                -- TMDB path (e.g. /abc.jpg) or absolute URL for custom titles
  backdrop_path text,
  genre_ids integer[] not null default '{}',
  origin_countries text[] not null default '{}',
  original_language text,
  tmdb_rating numeric(3, 1),
  tmdb_vote_count integer,
  imdb_rating numeric(3, 1),
  imdb_votes integer,
  popularity real not null default 0,
  number_of_seasons smallint,
  number_of_episodes smallint,
  status text,                     -- TMDB production status (Ended, Returning Series, ...)
  credits jsonb,                   -- {cast:[{id,name,character,profile_path}], crew:[{id,name,job}]}
  providers jsonb,                 -- TMDB watch/providers for the TR region
  owner_id uuid references public.profiles (id) on delete cascade,
  detail_fetched_at timestamptz,
  imdb_fetched_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search_text text generated always as
    (public.norm_text(title || ' ' || coalesce(original_title, ''))) stored,
  constraint titles_tmdb_unique unique (source, tmdb_type, tmdb_id),
  constraint titles_source_shape check (
    (source = 'tmdb' and tmdb_type is not null and tmdb_id is not null and owner_id is null)
    or (source = 'custom' and owner_id is not null and tmdb_id is null)
  )
);

create index titles_search_trgm on public.titles using gin (search_text extensions.gin_trgm_ops);
create index titles_imdb_id on public.titles (imdb_id) where imdb_id is not null;
create index titles_owner on public.titles (owner_id) where owner_id is not null;

create table public.title_aliases (
  title_id uuid not null references public.titles (id) on delete cascade,
  alias text not null,
  lang text,
  alias_norm text generated always as (public.norm_text(alias)) stored,
  primary key (title_id, alias)
);

create index title_aliases_trgm on public.title_aliases using gin (alias_norm extensions.gin_trgm_ops);

create table public.seasons (
  title_id uuid not null references public.titles (id) on delete cascade,
  season_number smallint not null,
  name text,
  episode_count smallint not null default 0,
  air_date date,
  poster_path text,
  primary key (title_id, season_number)
);

create table public.episodes (
  id uuid primary key default gen_random_uuid(),
  title_id uuid not null references public.titles (id) on delete cascade,
  season_number smallint not null,
  episode_number smallint not null,
  name text,
  overview text,
  air_date date,
  runtime smallint,
  still_path text,
  unique (title_id, season_number, episode_number)
);

-- ---------------------------------------------------------------------------
-- User data
-- ---------------------------------------------------------------------------

create table public.user_titles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  title_id uuid not null references public.titles (id) on delete cascade,
  status text check (status in ('watching', 'completed', 'paused', 'dropped')),
  rating numeric(2, 1) check (rating between 0.5 and 5 and rating * 2 = floor(rating * 2)),
  liked boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, title_id)
);

create index user_titles_title on public.user_titles (title_id);

create table public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title_id uuid not null references public.titles (id) on delete cascade,
  watched_on date not null default current_date,
  rating numeric(2, 1) check (rating between 0.5 and 5 and rating * 2 = floor(rating * 2)),
  review text check (char_length(review) <= 5000),
  contains_spoilers boolean not null default false,
  is_rewatch boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index diary_user_date on public.diary_entries (user_id, watched_on desc, created_at desc);
create index diary_title on public.diary_entries (title_id);

create table public.lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  description text check (char_length(description) <= 1000),
  is_public boolean not null default false,
  is_watchlist boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index lists_one_watchlist on public.lists (user_id) where is_watchlist;
create index lists_user on public.lists (user_id, created_at desc);

create table public.list_items (
  list_id uuid not null references public.lists (id) on delete cascade,
  title_id uuid not null references public.titles (id) on delete cascade,
  position double precision not null default extract(epoch from now()),
  note text check (char_length(note) <= 500),
  added_at timestamptz not null default now(),
  primary key (list_id, title_id)
);

create index list_items_order on public.list_items (list_id, position);
create index list_items_title on public.list_items (title_id);

create table public.episode_progress (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  episode_id uuid not null references public.episodes (id) on delete cascade,
  title_id uuid not null references public.titles (id) on delete cascade,
  watched_at timestamptz not null default now(),
  primary key (user_id, episode_id)
);

create index episode_progress_title on public.episode_progress (user_id, title_id);

create table public.title_stats (
  title_id uuid primary key references public.titles (id) on delete cascade,
  avg_rating numeric(3, 2),
  rating_count integer not null default 0,
  log_count integer not null default 0
);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger titles_touch before update on public.titles
  for each row execute function public.touch_updated_at();
create trigger diary_touch before update on public.diary_entries
  for each row execute function public.touch_updated_at();
create trigger lists_touch before update on public.lists
  for each row execute function public.touch_updated_at();
create trigger user_titles_touch before update on public.user_titles
  for each row execute function public.touch_updated_at();

-- New auth user -> profile + default watchlist.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  wanted text := lower(coalesce(new.raw_user_meta_data ->> 'username', ''));
  uname text;
begin
  if wanted ~ '^[a-z0-9_.]{3,30}$'
     and not exists (select 1 from public.profiles where username = wanted) then
    uname := wanted;
  else
    uname := 'user_' || substr(replace(new.id::text, '-', ''), 1, 10);
  end if;

  insert into public.profiles (id, username, display_name, locale)
  values (new.id, uname,
          nullif(new.raw_user_meta_data ->> 'display_name', ''),
          coalesce(nullif(new.raw_user_meta_data ->> 'locale', ''), 'tr'));

  insert into public.lists (user_id, name, is_watchlist)
  values (new.id, 'watchlist', true);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- The watchlist cannot be deleted while its owner exists (cascades still work).
create or replace function public.protect_watchlist()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.is_watchlist and exists (select 1 from public.profiles where id = old.user_id) then
    raise exception 'watchlist cannot be deleted';
  end if;
  return old;
end $$;

create trigger lists_protect_watchlist before delete on public.lists
  for each row execute function public.protect_watchlist();

create or replace function public.prevent_watchlist_flag_change()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.is_watchlist is distinct from old.is_watchlist then
    raise exception 'is_watchlist is immutable';
  end if;
  return new;
end $$;

create trigger lists_watchlist_immutable before update on public.lists
  for each row execute function public.prevent_watchlist_flag_change();

-- Recompute aggregate stats for one title.
create or replace function public.refresh_title_stats(p_title_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.title_stats (title_id, avg_rating, rating_count, log_count)
  select p_title_id,
         (select round(avg(rating), 2) from public.user_titles where title_id = p_title_id and rating is not null),
         (select count(*) from public.user_titles where title_id = p_title_id and rating is not null),
         (select count(*) from public.diary_entries where title_id = p_title_id)
  on conflict (title_id) do update
    set avg_rating = excluded.avg_rating,
        rating_count = excluded.rating_count,
        log_count = excluded.log_count;
$$;

-- A diary entry updates the user's per-title summary (latest rating wins).
create or replace function public.on_diary_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.diary_entries;
begin
  if tg_op = 'DELETE' then
    r := old;
  else
    r := new;
  end if;

  if tg_op in ('INSERT', 'UPDATE') then
    insert into public.user_titles (user_id, title_id, status, rating)
    values (r.user_id, r.title_id, 'completed', r.rating)
    on conflict (user_id, title_id) do update
      set status = coalesce(public.user_titles.status, 'completed'),
          rating = coalesce(excluded.rating, public.user_titles.rating);
  end if;

  perform public.refresh_title_stats(r.title_id);
  return null;
end $$;

create trigger diary_after_change after insert or update or delete on public.diary_entries
  for each row execute function public.on_diary_change();

create or replace function public.on_user_title_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.refresh_title_stats(coalesce(new.title_id, old.title_id));
  return null;
end $$;

create trigger user_titles_after_change after insert or update of rating or delete on public.user_titles
  for each row execute function public.on_user_title_change();

-- Marking an episode starts tracking the series.
create or replace function public.on_episode_progress()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.user_titles (user_id, title_id, status)
  values (new.user_id, new.title_id, 'watching')
  on conflict (user_id, title_id) do update
    set status = coalesce(public.user_titles.status, 'watching');
  return null;
end $$;

create trigger episode_progress_after_insert after insert on public.episode_progress
  for each row execute function public.on_episode_progress();

-- episode_progress.title_id must match the episode's series.
create or replace function public.check_episode_title()
returns trigger language plpgsql set search_path = '' as $$
begin
  select e.title_id into new.title_id from public.episodes e where e.id = new.episode_id;
  return new;
end $$;

create trigger episode_progress_title before insert on public.episode_progress
  for each row execute function public.check_episode_title();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.titles enable row level security;
alter table public.title_aliases enable row level security;
alter table public.seasons enable row level security;
alter table public.episodes enable row level security;
alter table public.user_titles enable row level security;
alter table public.diary_entries enable row level security;
alter table public.lists enable row level security;
alter table public.list_items enable row level security;
alter table public.episode_progress enable row level security;
alter table public.title_stats enable row level security;

create policy profiles_read on public.profiles for select using (true);
create policy profiles_update_own on public.profiles for update
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- TMDB rows are public; custom rows only for their owner. TMDB rows are written by Edge Functions (service role).
create policy titles_read on public.titles for select
  using (source = 'tmdb' or owner_id = (select auth.uid()));
create policy titles_insert_custom on public.titles for insert
  with check (source = 'custom' and owner_id = (select auth.uid()));
create policy titles_update_custom on public.titles for update
  using (source = 'custom' and owner_id = (select auth.uid()))
  with check (source = 'custom' and owner_id = (select auth.uid()));
create policy titles_delete_custom on public.titles for delete
  using (source = 'custom' and owner_id = (select auth.uid()));

create policy aliases_read on public.title_aliases for select using (true);
create policy seasons_read on public.seasons for select using (true);
create policy episodes_read on public.episodes for select using (true);
create policy stats_read on public.title_stats for select using (true);

-- "exists (select ... from titles ...)" runs under RLS, so users cannot attach other people's custom titles.
create policy user_titles_own on public.user_titles for all
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid())
              and exists (select 1 from public.titles t where t.id = title_id));

create policy diary_own on public.diary_entries for all
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid())
              and exists (select 1 from public.titles t where t.id = title_id));

create policy lists_read on public.lists for select
  using (is_public or user_id = (select auth.uid()));
create policy lists_insert_own on public.lists for insert
  with check (user_id = (select auth.uid()) and not is_watchlist);
create policy lists_update_own on public.lists for update
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy lists_delete_own on public.lists for delete
  using (user_id = (select auth.uid()));

create policy list_items_read on public.list_items for select
  using (exists (select 1 from public.lists l where l.id = list_id));
create policy list_items_write on public.list_items for all
  using (exists (select 1 from public.lists l where l.id = list_id and l.user_id = (select auth.uid())))
  with check (exists (select 1 from public.lists l where l.id = list_id and l.user_id = (select auth.uid()))
              and exists (select 1 from public.titles t where t.id = title_id));

create policy episode_progress_own on public.episode_progress for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------

-- Fuzzy search over the local catalog (titles + alternative titles). Runs with the
-- caller's rights, so a user's personal titles are included and others' are not.
create or replace function public.search_local_titles(q text, max_results integer default 20)
returns table (id uuid, score real)
language sql
stable
set search_path = ''
-- Default 0.6 rejects common typos ("inseption" vs "inception").
set pg_trgm.word_similarity_threshold = 0.35
as $$
  with nq as (select public.norm_text(q) as v),
  hits as (
    select t.id, extensions.word_similarity((select v from nq), t.search_text) as s
    from public.titles t
    where (select v from nq) operator(extensions.<%) t.search_text
    union all
    select a.title_id, extensions.word_similarity((select v from nq), a.alias_norm)
    from public.title_aliases a
    where (select v from nq) operator(extensions.<%) a.alias_norm
  )
  select h.id, max(h.s)::real as score
  from hits h
  join public.titles t on t.id = h.id      -- re-applies RLS to alias hits
  group by h.id
  order by max(h.s) desc, max(t.popularity) desc
  limit max_results;
$$;

-- Series the user is watching with the next unwatched aired episode.
create or replace function public.continue_watching()
returns table (
  title_id uuid,
  episode_id uuid,
  season_number smallint,
  episode_number smallint,
  episode_name text,
  watched_count bigint,
  total_count bigint
)
language sql
stable
set search_path = ''
as $$
  select ut.title_id,
         nxt.id, nxt.season_number, nxt.episode_number, nxt.name,
         (select count(*) from public.episode_progress p
           where p.user_id = ut.user_id and p.title_id = ut.title_id),
         (select count(*) from public.episodes e
           where e.title_id = ut.title_id and e.season_number > 0)
  from public.user_titles ut
  left join lateral (
    select e.id, e.season_number, e.episode_number, e.name
    from public.episodes e
    where e.title_id = ut.title_id
      and e.season_number > 0
      and (e.air_date is null or e.air_date <= current_date)
      and not exists (select 1 from public.episode_progress p
                       where p.user_id = ut.user_id and p.episode_id = e.id)
    order by e.season_number, e.episode_number
    limit 1
  ) nxt on true
  where ut.user_id = (select auth.uid()) and ut.status = 'watching'
  order by ut.updated_at desc;
$$;

-- Mark/unmark a whole season in one call.
create or replace function public.set_season_watched(p_title_id uuid, p_season smallint, p_watched boolean)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_watched then
    insert into public.episode_progress (user_id, episode_id, title_id)
    select (select auth.uid()), e.id, e.title_id
    from public.episodes e
    where e.title_id = p_title_id and e.season_number = p_season
      and (e.air_date is null or e.air_date <= current_date)
    on conflict do nothing;
  else
    delete from public.episode_progress p
    using public.episodes e
    where p.episode_id = e.id and p.user_id = (select auth.uid())
      and e.title_id = p_title_id and e.season_number = p_season;
  end if;
end $$;

-- Profile statistics for the current user.
create or replace function public.my_stats()
returns jsonb
language sql
stable
set search_path = ''
as $$
  with me as (select (select auth.uid()) as uid),
  logged as (
    select d.*, t.runtime, t.kind
    from public.diary_entries d join public.titles t on t.id = d.title_id
    where d.user_id = (select uid from me)
  ),
  ep as (
    select coalesce(e.runtime, t.runtime, 0) as minutes
    from public.episode_progress p
    join public.episodes e on e.id = p.episode_id
    join public.titles t on t.id = e.title_id
    where p.user_id = (select uid from me)
  )
  select jsonb_build_object(
    'titles_logged', (select count(distinct title_id) from logged),
    'diary_count', (select count(*) from logged),
    'episodes_watched', (select count(*) from ep),
    'minutes_watched',
      coalesce((select sum(runtime) from logged where kind not in ('series', 'miniseries')), 0)
      + coalesce((select sum(minutes) from ep), 0),
    'ratings', coalesce((
      select jsonb_object_agg(rating::text, n) from (
        select rating, count(*) as n from public.user_titles
        where user_id = (select uid from me) and rating is not null group by rating) r), '{}'::jsonb),
    'by_year', coalesce((
      select jsonb_object_agg(y::text, n) from (
        select extract(year from watched_on)::int as y, count(*) as n
        from logged group by 1) yy), '{}'::jsonb),
    'by_kind', coalesce((
      select jsonb_object_agg(kind, n) from (
        select kind, count(distinct title_id) as n from logged group by kind) k), '{}'::jsonb)
  );
$$;

grant execute on function public.search_local_titles(text, integer) to authenticated;
grant execute on function public.continue_watching() to authenticated;
grant execute on function public.set_season_watched(uuid, smallint, boolean) to authenticated;
grant execute on function public.my_stats() to authenticated;
revoke execute on function public.refresh_title_stats(uuid) from public, anon, authenticated;
