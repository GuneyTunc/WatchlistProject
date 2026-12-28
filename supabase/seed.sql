-- Sample data for a local database. `npx supabase db reset` runs it after the migrations.
-- Do not run it on a production project: it creates a demo account with a known password.
--
-- Demo account: demo@watchlist.local / watchlist123

-- ---------------------------------------------------------------------------
-- Demo user (handle_new_user creates the profile "demo" and its watchlist)
-- ---------------------------------------------------------------------------

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
) values (
  '00000000-0000-0000-0000-000000000000', 'd0000000-0000-4000-8000-000000000001',
  'authenticated', 'authenticated', 'demo@watchlist.local',
  extensions.crypt('watchlist123', extensions.gen_salt('bf')), now(),
  '{"provider": "email", "providers": ["email"]}',
  '{"username": "demo", "display_name": "Demo Kullanıcı"}',
  now(), now(), '', '', '', ''
);

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
values (
  gen_random_uuid(), 'd0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'email',
  '{"sub": "d0000000-0000-4000-8000-000000000001", "email": "demo@watchlist.local", "email_verified": true}',
  now(), now(), now()
);

-- ---------------------------------------------------------------------------
-- Catalog. Real TMDB ids, so opening a title fetches its full detail and poster from TMDB.
-- ---------------------------------------------------------------------------

insert into public.titles
  (id, source, tmdb_type, tmdb_id, imdb_id, kind, title, original_title, overview, year, runtime,
   genre_ids, origin_countries, original_language, tmdb_rating, popularity, number_of_seasons, number_of_episodes, status)
values
  ('10000000-0000-4000-8000-000000000001', 'tmdb', 'movie', 27205, 'tt1375666', 'movie',
   'Başlangıç', 'Inception', 'Rüyalara girip fikir çalan bir ekip, bu kez bir fikri bir zihne yerleştirmeye çalışır.',
   2010, 148, '{28,878,12}', '{US,GB}', 'en', 8.4, 80, null, null, 'Released'),
  ('10000000-0000-4000-8000-000000000002', 'tmdb', 'movie', 278, 'tt0111161', 'movie',
   'Esaretin Bedeli', 'The Shawshank Redemption', 'Haksız yere ömür boyu hapse mahkûm edilen bir bankacı, cezaevinde umudunu korumaya çalışır.',
   1994, 142, '{18,80}', '{US}', 'en', 8.7, 70, null, null, 'Released'),
  ('10000000-0000-4000-8000-000000000003', 'tmdb', 'movie', 157336, 'tt0816692', 'movie',
   'Yıldızlararası', 'Interstellar', 'Yaşanmaz hâle gelen Dünya''dan insanlığa yeni bir yuva bulmak için bir solucan deliğinden geçen kaşifler.',
   2014, 169, '{12,18,878}', '{US,GB}', 'en', 8.5, 75, null, null, 'Released'),
  ('10000000-0000-4000-8000-000000000004', 'tmdb', 'movie', 155, 'tt0468569', 'movie',
   'Kara Şövalye', 'The Dark Knight', 'Batman, Gotham''ı kaosa sürüklemek isteyen Joker''le karşı karşıya gelir.',
   2008, 152, '{18,28,80,53}', '{US,GB}', 'en', 8.5, 70, null, null, 'Released'),
  ('10000000-0000-4000-8000-000000000005', 'tmdb', 'tv', 1396, 'tt0903747', 'series',
   'Breaking Bad', 'Breaking Bad', 'Kanser teşhisi konan bir kimya öğretmeni, ailesinin geleceğini güvenceye almak için uyuşturucu üretmeye başlar.',
   2008, 47, '{18,80}', '{US}', 'en', 8.9, 90, 5, 62, 'Ended'),
  ('10000000-0000-4000-8000-000000000006', 'tmdb', 'tv', 1399, 'tt0944947', 'series',
   'Game of Thrones', 'Game of Thrones', 'Yedi Krallık''ın tahtı için soylu aileler arasında süren güç mücadelesi.',
   2011, 60, '{10765,18,10759}', '{US}', 'en', 8.5, 95, 8, 73, 'Ended'),
  ('10000000-0000-4000-8000-000000000007', 'tmdb', 'tv', 87108, 'tt7366338', 'miniseries',
   'Çernobil', 'Chernobyl', '1986''daki Çernobil nükleer felaketini ve sonrasında hayatını ortaya koyan insanları anlatan mini dizi.',
   2019, 65, '{18}', '{US,GB}', 'en', 8.7, 40, 1, 5, 'Ended');

-- Alternative names: lets the local trigram search find e.g. "taht oyunlari" or "inception".
insert into public.title_aliases (title_id, alias, lang) values
  ('10000000-0000-4000-8000-000000000001', 'Inception', 'en'),
  ('10000000-0000-4000-8000-000000000002', 'Shawshank Redemption', 'en'),
  ('10000000-0000-4000-8000-000000000004', 'Batman: Kara Şövalye', 'tr'),
  ('10000000-0000-4000-8000-000000000006', 'Taht Oyunları', 'tr'),
  ('10000000-0000-4000-8000-000000000007', 'Chernobyl', 'en');

insert into public.seasons (title_id, season_number, name, episode_count, air_date) values
  ('10000000-0000-4000-8000-000000000005', 1, '1. Sezon', 7, '2008-01-20'),
  ('10000000-0000-4000-8000-000000000007', 1, '1. Sezon', 5, '2019-05-06');

insert into public.episodes (title_id, season_number, episode_number, name, air_date, runtime) values
  ('10000000-0000-4000-8000-000000000005', 1, 1, 'Pilot', '2008-01-20', 58),
  ('10000000-0000-4000-8000-000000000005', 1, 2, 'Cat''s in the Bag...', '2008-01-27', 48),
  ('10000000-0000-4000-8000-000000000005', 1, 3, '...And the Bag''s in the River', '2008-02-10', 48),
  ('10000000-0000-4000-8000-000000000005', 1, 4, 'Cancer Man', '2008-02-17', 48),
  ('10000000-0000-4000-8000-000000000005', 1, 5, 'Gray Matter', '2008-02-24', 48),
  ('10000000-0000-4000-8000-000000000005', 1, 6, 'Crazy Handful of Nothin''', '2008-03-02', 48),
  ('10000000-0000-4000-8000-000000000005', 1, 7, 'A No-Rough-Stuff-Type Deal', '2008-03-09', 48),
  ('10000000-0000-4000-8000-000000000007', 1, 1, '1:23:45', '2019-05-06', 60),
  ('10000000-0000-4000-8000-000000000007', 1, 2, 'Please Remain Calm', '2019-05-13', 65),
  ('10000000-0000-4000-8000-000000000007', 1, 3, 'Open Wide, O Earth', '2019-05-20', 65),
  ('10000000-0000-4000-8000-000000000007', 1, 4, 'The Happiness of All Mankind', '2019-05-27', 66),
  ('10000000-0000-4000-8000-000000000007', 1, 5, 'Vichnaya Pamyat', '2019-06-03', 72);

-- A personal title (theatre recording) visible only to the demo user.
insert into public.titles (id, source, kind, title, overview, year, runtime, owner_id) values
  ('10000000-0000-4000-8000-000000000008', 'custom', 'theatre', 'Hamlet (sahne kaydı)',
   'Bir tiyatro oyununun kaydı; katalogda bulunmadığı için kişisel kayıt olarak eklendi.',
   2023, 150, 'd0000000-0000-4000-8000-000000000001');

-- ---------------------------------------------------------------------------
-- Demo user's data. Triggers fill user_titles (status, rating) and title_stats.
-- ---------------------------------------------------------------------------

insert into public.diary_entries (user_id, title_id, watched_on, rating, review, contains_spoilers, is_rewatch) values
  ('d0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', current_date - 3, 4.5,
   'Rüya içinde rüya fikri hâlâ çok etkileyici.', false, false),
  ('d0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', current_date - 20, 5,
   'Finaldeki kaçış sahnesi unutulmaz.', true, false),
  ('d0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004', '2025-11-02', 4, null, false, false),
  ('d0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004', current_date - 1, 4.5,
   'İkinci izleyişte Joker daha da iyi geldi.', false, true),
  ('d0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000007', current_date - 10, 5, null, false, false),
  ('d0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000008', '2025-04-12', 3.5,
   'Sahne kaydı olarak izledim.', false, false);

-- Episodes watched: all of Chernobyl, first three of Breaking Bad (so it shows in "Continue watching").
insert into public.episode_progress (user_id, episode_id, title_id)
select 'd0000000-0000-4000-8000-000000000001', e.id, e.title_id
from public.episodes e
where e.title_id = '10000000-0000-4000-8000-000000000007'
   or (e.title_id = '10000000-0000-4000-8000-000000000005' and e.episode_number <= 3);

-- Watchlist (created by the signup trigger) and one custom list.
insert into public.list_items (list_id, title_id, position)
select l.id, t.title_id, t.pos
from public.lists l,
     (values ('10000000-0000-4000-8000-000000000003'::uuid, 1.0),
             ('10000000-0000-4000-8000-000000000006'::uuid, 2.0)) as t(title_id, pos)
where l.user_id = 'd0000000-0000-4000-8000-000000000001' and l.is_watchlist;

insert into public.lists (id, user_id, name, description, is_public) values
  ('20000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001',
   'Christopher Nolan filmleri', 'İzlediğim ve izleyeceğim Nolan filmleri', true);

insert into public.list_items (list_id, title_id, position, note) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 1, null),
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004', 2, 'Üçlemenin en iyisi'),
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 3, null);
