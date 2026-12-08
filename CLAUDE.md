# Proje yönergeleri

Tasarım kaynağı [dorse-takip](docs/specs/2026-12-08-dorse-takip.md). Node.js 26 kullanın. Kurulum `npm ci`, tip denetimi `npm run typecheck`, test `npm test`. Ortak kural paketinde çalışma zamanı bağımlılığı ve sistem saati kullanımı yok. Geçiş beklentileri testteki bağımsız tablodan gelir.

## Yerel veritabanı

- Tam yığın ve anonim Auth için `npx supabase start`. Çalışan yığında yapılandırma değişikliğini `npx supabase stop` ve `npx supabase start` ile yükleyin.
- Yalnız PostgreSQL için `npx supabase db start`. Bekleyen migration'ları `npx supabase migration up` ile uygulayın.
- `npm run test:db` yerel PostgreSQL üzerinde rol, RLS, işlem ve iki bağlantılı yarış testlerini çalıştırır. Varsayılan CLI bağlantısı `127.0.0.1:54322`. Gerekirse yönetici bağlantısını `DORSE_TEST_DB_URL` ile yerel bir adrese yöneltin.
- `npm run db:types` çalışan Supabase yığınından `supabase/database.types.ts` dosyasını üretir.
- Next.js doğrudan PostgreSQL'e `dorse_server` ile bağlanır. Yerelde yönetici `psql` oturumunda `\password dorse_server` ile parola atayın ve bağlantı bilgisini sunucu ortamında saklayın. Fonksiyonlara doğrulanmış Supabase oturumunun `user_id` değerini verin.

`dorse_private.demo_ac` örnek siparişli 24 saatlik demoyu açar. Eşleştirme istendiğinde API sekiz Crockford karakteri üretir, sunucu anahtarıyla HMAC-SHA-256 hesaplar ve özeti aynı fonksiyona geçirir. `demo_eslestir` özeti tüketir. Müşteri sorgusunda API boşlukları ve ayraçları kaldırıp kodu büyük harfe çevirir, 14 karakterli girdide `TK` önekini ayırır ve 12 karakterin SHA-256 özetini `musteri_sorgula` fonksiyonuna iletir.

`siparis_ac` mevcut müşteri kimliğini veya yeni müşteri alanlarını alır. `komut_uygula` ortak `gecis` sonucunu, API'nin okuduğu açık iş kimliğini ve istemcinin beklediği sipariş sürümünü alır. Yeni yazma niyetine bir UUID verin ve aynı niyeti tekrar gönderirken UUID'yi koruyun. API, önceki sonucu almak için `komut_uygula` fonksiyonuna boş `p_gecis` ile başvurabilir. Demo yazmalarına beklenen demo neslini, kalıcı atölye yazmalarına SQL `NULL` verin.

## İlerleme

- [x] 1. Java ve şemaları yayıma hazırlama
- [ ] 2. İnce akış. Ortak kurallar ve veritabanı migration'ları hazır. Web siparişi, telefon eşleştirme ve uçtan uca Pres-Lazer → Kaynak akışı sırada.
- [ ] 3. Tamir, kontrol ve teslimin ürün entegrasyonu ile raporlar. Bu geçişler ortak pakette sınandı.
- [ ] 4. Demo temizliği, site bağlantısı, video ve iki dakikalık senaryo doğrulaması
