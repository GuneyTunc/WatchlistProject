-- Newer Supabase projects no longer grant Data API roles access to tables created
-- in the public schema, so every table must be granted explicitly. RLS still decides
-- which rows each role can touch; these grants only make the tables reachable.
-- `anon` gets nothing: every app screen requires a signed-in user.

grant usage on schema public to authenticated, service_role;

-- Edge Functions (catalog cache writes, account deletion).
grant select, insert, update, delete on all tables in schema public to service_role;

-- Read-only for the app; rows are written by Edge Functions or triggers.
grant select on public.title_aliases, public.seasons, public.episodes, public.title_stats to authenticated;

-- Readable by all, writable only as RLS allows (own profile, own personal titles).
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.titles to authenticated;

-- The user's own data.
grant select, insert, update, delete on
  public.user_titles,
  public.diary_entries,
  public.lists,
  public.list_items,
  public.episode_progress
to authenticated;
