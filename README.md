# Watchlist

Film, dizi, mini dizi, belgesel ve tiyatro gibi yapımları **bulmak, puanlamak, günlüğe yazmak ve listelemek** için React Native (Expo) uygulaması. Mobil Uygulama Geliştirme dersi projesi; ileride mağazada yayımlanacak şekilde ölçeklenebilir tasarlandı.

Gereksinimler ve mimari kararlar: [docs/GEREKSINIMLER.md](docs/GEREKSINIMLER.md)

## Özellikler (MVP)

- **Gelişmiş arama:** Türkçe/orijinal/alternatif adlarla, yazım hatasına toleranslı (pg_trgm), kişi araması, IMDb/TMDB linki veya `tt…` kimliği yapıştırarak doğrudan bulma, filtreler (kategori, tür, yıl, orijinal dil, TR yayın platformu, süre), son aramalar, sonsuz kaydırma.
- **Yapım detayı:** IMDb + TMDB + uygulama puanı, oyuncu/ekip, Türkiye'de nerede izlenir.
- **Günlük:** 0.5–5 yıldız, yorum, spoiler işareti, izlenme tarihi, tekrar izleme.
- **Listeler:** otomatik "İzlenecekler", özel açık/gizli listeler, sıralama.
- **Dizi takibi:** bölüm/sezon işaretleme, ilerleme, "İzlemeye devam et".
- **Kişisel kayıt:** katalogda olmayan yapımlar (tiyatro vb.) yalnızca sana görünür şekilde eklenir.
- **Profil:** istatistikler; ayarlarda dil (TR/EN), tema, hesap silme.

## Teknoloji

Expo SDK 58 · Expo Router · TypeScript · TanStack Query (kalıcı önbellek) · Zustand · i18next · Supabase (Postgres, Auth, RLS, Edge Functions) · TMDB · OMDb

```
src/app/            ekranlar (Expo Router)
src/api/            veri erişimi ve React Query hook'ları
src/components/     ortak UI bileşenleri
src/features/       saf yardımcılar (doğrulama, tarih)
src/i18n/           tr/en çeviriler
supabase/migrations şema, indeksler, RLS, tetikleyiciler, RPC'ler
supabase/functions  catalog-search, title-detail, delete-account (Deno)
__tests__/          Jest testleri
```

## Veritabanı

Veritabanının tamamı `supabase/` klasöründe düz SQL olarak durur; dosyalar herhangi bir metin düzenleyicide okunabilir.

| Dosya | İçerik |
|---|---|
| `supabase/migrations/20261017000000_init.sql` | 11 tablo, indeksler, RLS politikaları, tetikleyiciler ve RPC fonksiyonları (arama, istatistik, dizi ilerlemesi) |
| `supabase/migrations/20261212000000_api_grants.sql` | Uygulamanın (Data API) tablolara erişim yetkileri |
| `supabase/seed.sql` | Örnek veri: demo kullanıcı, 7 film/dizi (Türkçe ve alternatif adlarıyla), bölümler, günlük kayıtları, listeler, bölüm ilerlemesi ve bir kişisel tiyatro kaydı |

Tablolar: `profiles`, `titles`, `title_aliases`, `seasons`, `episodes`, `title_stats` (katalog) ve `user_titles`, `diary_entries`, `lists`, `list_items`, `episode_progress` (kullanıcı verisi).

Veritabanını örnek veriyle birlikte tablolar hâlinde görmek için ([Docker](https://www.docker.com/products/docker-desktop/) gerekir):

```bash
npx supabase start
```
```bash
npx supabase db reset
```

Ardından Supabase Studio'yu `http://127.0.0.1:54323` adresinde açıp **Table Editor**'den tablolara bakabilirsin. Örnek veri bir demo hesabı da oluşturur: `demo@watchlist.local` / `watchlist123`. `seed.sql` yalnızca yerel veritabanı içindir; `db push` onu bulut projesine göndermez.

## Kurulum

1. **Node.js LTS** ve telefona **Expo Go** kur.
2. Bağımlılıklar:
   ```bash
   npm install
   ```
3. API anahtarları al: [TMDB](https://www.themoviedb.org/settings/api) (zorunlu), [OMDb](https://www.omdbapi.com/apikey.aspx) (isteğe bağlı, IMDb puanı için).
4. [Supabase](https://supabase.com) projesi aç, ardından CLI ile bağla ve şemayı yükle:
   ```bash
   npx supabase login
   ```
   ```bash
   npx supabase link --project-ref <PROJE_REF>
   ```
   ```bash
   npx supabase db push
   ```
   ```bash
   npx supabase secrets set TMDB_API_KEY=<anahtar> OMDB_API_KEY=<anahtar>
   ```
   ```bash
   npx supabase functions deploy
   ```
5. `.env.example` dosyasını `.env.local` olarak kopyala; Supabase panelindeki URL ve publishable key'i yaz.
6. Çalıştır ve QR kodu Expo Go ile okut:
   ```bash
   npx expo start
   ```

> Geliştirme sırasında e-posta doğrulamasını kapatmak için Supabase panelinde Authentication → Providers → Email → "Confirm email" seçeneğini kapatabilirsin.

## Kontroller

```bash
npm run typecheck
```
```bash
npm run lint
```
```bash
npm test
```

## Atıf

Bu ürün TMDB API'sini kullanır ancak TMDB tarafından onaylanmamış veya sertifikalandırılmamıştır. IMDb puanları OMDb API üzerinden alınır.
