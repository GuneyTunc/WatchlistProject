# Gereksinimler ve Sistem Tasarımı

## 1. Amaç

Dijitalde izlenen her tür yapımı (film, dizi, mini dizi, belgesel, tiyatro kaydı, özel yapım) tek yerde bulmak, puanlamak, günlüğe yazmak ve listelemek. Letterboxd gibi uygulamalarda yaşanan "aradığımı bulamıyorum" sorunu nedeniyle **arama, ürünün merkezidir**.

## 2. Fonksiyonel gereksinimler

| Kod | Gereksinim | Durum |
|---|---|---|
| FR1 | E-posta/şifre ile kayıt, giriş, şifre sıfırlama, kullanıcı adı, hesap silme | MVP |
| FR2 | Arama: Türkçe/orijinal/alternatif ad, yazım hatası toleransı, kişi araması, IMDb/TMDB linki ile bulma, filtreler, son aramalar, sonsuz kaydırma | MVP |
| FR3 | Yapım detayı: afiş, özet, oyuncu/ekip, süre, türler, TMDB + IMDb puanı, TR platformları, uygulama ortalaması | MVP |
| FR4 | Günlük: 0.5–5 yıldız, yorum, spoiler, izlenme tarihi, tekrar izleme; yapım başına çoklu kayıt | MVP |
| FR5 | Listeler: otomatik İzlenecekler, özel açık/gizli listeler, sıralama, not | MVP |
| FR6 | Dizi takibi: bölüm ve sezon işaretleme, ilerleme, sıradaki bölüm | MVP |
| FR7 | Kişisel kayıt: katalogda olmayan yapımlar yalnızca sahibine görünür | MVP |
| FR8 | Profil istatistikleri: yapım/bölüm/saat, puan dağılımı, yıllara ve kategoriye göre | MVP |
| FR9 | Sosyal: takip, akış, beğeni, herkese açık yorumlar | Sonraki faz |
| FR10 | Herkese açık katkı + moderasyon (kişisel kayıtların kataloğa önerilmesi) | Sonraki faz |

## 3. Fonksiyonel olmayan gereksinimler

- **Performans:** ilk arama sayfası < 800 ms, önbellekten < 300 ms; listeler FlashList ile sanallaştırılır, görseller `expo-image` disk önbelleğinde.
- **Ölçeklenebilirlik:** istemci dış API'lere doğrudan gitmez. Edge Function'lar TMDB/OMDb sonuçlarını paylaşılan `titles` kataloğuna yazar; dış API çağrıları kullanıcı sayısıyla doğrusal artmaz. Detay 7 gün, IMDb puanı 7 gün (OMDb ücretsiz kota 1000/gün) önbellekte kalır.
- **Güvenlik:** API anahtarları yalnızca Supabase secrets'ta. Tüm tablolarda RLS; istemcide yalnızca publishable key. Kişisel kayıtlar sahibinden başkasına görünmez ve başkasının listesine/günlüğüne eklenemez.
- **Çevrimdışı:** React Query önbelleği AsyncStorage'a kalıcı yazılır (24 saat); bağlantı yokken son veriler gösterilir.
- **Yerelleştirme:** TR (varsayılan) + EN arayüz. Katalog içeriği TR, yoksa EN özet.
- **Erişilebilirlik:** ekran okuyucu etiketleri, ayarlanabilir yıldız puanı (artır/azalt), dinamik yazı boyutu sınırı, açık/koyu tema.
- **Yayın uyumu:** TMDB atfı (Ayarlar → Hakkında), hesap silme, gizlilik politikası (yayın öncesi), TMDB/OMDb ticari kullanım koşulları yayın öncesi kontrol edilecek.

## 4. Mimari

```
Expo uygulaması ── supabase-js (publishable key + kullanıcı JWT) ──► Supabase
                                                                    ├─ Postgres + RLS
                                                                    └─ Edge Functions ──► TMDB / OMDb
```

### Arama akışı (`catalog-search`)

1. Girdi IMDb kimliği/linki veya TMDB linkiyse doğrudan o yapım bulunur.
2. Sorgu boşsa: filtre varsa TMDB `discover`, yoksa haftalık trendler.
3. Sorgu varsa paralel olarak:
   - TMDB `search/multi` (sonuç azsa aksansız ikinci deneme: "kurulus" → "Kuruluş"),
   - yerel katalog: `titles` + `title_aliases` üzerinde trigram benzerliği (eşik 0.35, yazım hatası toleransı) — kullanıcının kişisel kayıtları da dahil.
4. Sonuçlar tekilleştirilir ve "metin benzerliği + popülerlik" skoruyla sıralanır; yeni TMDB sonuçları kataloğa eklenir.

### Veri modeli (özet)

`profiles`, `titles` (TMDB önbelleği + kişisel kayıtlar), `title_aliases`, `seasons`, `episodes`, `user_titles` (kullanıcı-yapım özeti), `diary_entries`, `lists`, `list_items`, `episode_progress`, `title_stats`. Ayrıntı: `supabase/migrations/`.

Tetikleyiciler: kayıtta profil + İzlenecekler listesi; günlük kaydı `user_titles` ve `title_stats`'ı günceller; bölüm işaretlemek diziyi "izleniyor" yapar. İzlenecekler listesi silinemez.

### Büyüme yolu

- Arama yükü artarsa yerel katman Meilisearch/Typesense'e taşınır; Edge Function arayüzü değişmez.
- Sosyal özellikler için `follows`, `review_likes` tabloları ve açık yorum politikaları eklenir.
- EAS Build/Update ile mağaza dağıtımı, Sentry ile hata takibi.
