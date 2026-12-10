# Proje yönergeleri

Tasarım kaynağı [dorse-takip](docs/specs/2026-12-08-dorse-takip.md). Node.js 26 kullanın. Kurulum `npm ci`, tip denetimi `npm run typecheck`, test `npm test`. Ortak kural paketinde çalışma zamanı bağımlılığı ve sistem saati kullanımı yok. Geçiş beklentileri testteki bağımsız tablodan gelir.

## Yerel veritabanı

- Tam yığın ve anonim Auth için `npx supabase start`. Çalışan yığında yapılandırma değişikliğini `npx supabase stop` ve `npx supabase start` ile yükleyin.
- Yalnız PostgreSQL için `npx supabase db start`. Bekleyen migration'ları `npx supabase migration up` ile uygulayın.
- `npm run test:db` yerel PostgreSQL üzerinde rol, RLS, işlem ve iki bağlantılı yarış testlerini çalıştırır. Varsayılan CLI bağlantısı `127.0.0.1:54322`. Gerekirse yönetici bağlantısını `DORSE_TEST_DB_URL` ile yerel bir adrese yöneltin.
- `npm run db:types` çalışan Supabase yığınından `supabase/database.types.ts` dosyasını üretir.
- Web ortamı için `npm run web:setup` yerel Supabase durumundan bağlantı bilgilerini alır, `dorse_server` parolasını oluşturur ve `web/.env.local` ve `mobile/.env.local` dosyalarını yazar. Mobil dosyada yalnızca yerel adresler ve Supabase publishable anahtarı bulunur. Komut tekrarlandığında parola ve eşleştirme anahtarı yenilenir. Değişkenler `web/.env.example` dosyasında listelenir.
- Yerel web için `npm run dev` çalıştırın ve `http://127.0.0.1:3000` adresini açın. Üretim derlemesi için `npm run build` kullanın.
- Uçtan uca test için tam yerel yığın üzerinde `npx playwright install chromium`, `npm run build` ve `npm run test:e2e` çalıştırın. Test sunucusu 3104 numaralı portu kullanır.
- Web, okumaları Supabase oturumu ve RLS ile yapar. Yazmalar için doğrudan PostgreSQL bağlantısında yalnızca `dorse_server` fonksiyonları kullanılır.

`dorse_private.demo_ac` örnek siparişli 24 saatlik demoyu açar. Eşleştirme istendiğinde API sekiz Crockford karakteri üretir, sunucu anahtarıyla HMAC-SHA-256 hesaplar ve özeti aynı fonksiyona geçirir. `demo_eslestir` özeti tüketir. Müşteri sorgusunda API boşlukları ve ayraçları kaldırıp kodu büyük harfe çevirir, 14 karakterli girdide `TK` önekini ayırır ve 12 karakterin SHA-256 özetini `musteri_sorgula` fonksiyonuna iletir.

`siparis_ac` mevcut müşteri kimliğini veya yeni müşteri alanlarını alır. `komut_uygula` ortak `gecis` sonucunu, API'nin okuduğu açık iş kimliğini ve istemcinin beklediği sipariş sürümünü alır. Yeni yazma niyetine bir UUID verin ve aynı niyeti tekrar gönderirken UUID'yi koruyun. API, önceki sonucu almak için `komut_uygula` fonksiyonuna boş `p_gecis` ile başvurabilir. Demo yazmalarına beklenen demo neslini, kalıcı atölye yazmalarına SQL `NULL` verin.

## Mobil API

İstekler JSON POST kullanır. Expo, ayrı anonim Supabase oturumunun erişim belirtecini `Authorization: Bearer <token>` başlığında gönderir. Tarayıcı patron oturum çerezini kullanır.

| Yol | Gövde | Başarılı yanıt |
|---|---|---|
| `/api/eslestirme` | `kod`, `rol` (`usta` veya `kontrolcu`), usta için `uzmanlik` | `atolye_id`, `uye_id`, `demo_nesli` |
| `/api/komut` | `siparis_id`, `istek_id`, `surum`, `demo_nesli`, `tur` (`ise_basla` veya `isi_bitir`) | `siparis_id`, yeni `surum` |
| `/api/takip` | `kod` | `musteri_asama`, `kalite_duzeltmesi`, `hedef_teslim` |

Komut için 409 yanıtında kuyruğu veya siparişi yeniden okuyun. Eşleştirme yanıtı kaybolduğunda yeni kod istemeden önce RLS üzerinden kendi üyeliğinizi sorgulayın. İstek sınırı aşıldığında 429 ve `Retry-After` başlığı dönülür. Yerel web yalnızca loopback adresine bağlanır. Bir güvenilir ters vekil kullanıldığında `DORSE_TRUSTED_IP_HEADER` vekilin tek bir doğrulanmış istemci adresiyle doldurduğu başlığı belirtir. Doğrudan web portuna erişim vekille sınırlı olmalıdır.

## Yerel mobil uygulama

- Yerel Supabase çalışırken `npm run web:setup` komutunu bir kez çalıştırın. Android Studio AVD’yi başlatın ve `npm run mobile:android` komutunu kullanın. Komut web ve Metro’yu açar, kurulu Expo Go SDK 58’i emülatörde başlatır. Android emülatörü bilgisayara `10.0.2.2` üzerinden erişir. Aynı portta çalışan Dorse Takip web sunucusu Android modunda yeniden kullanılır.
- Aynı ağdaki Android telefonda `npm run mobile:lan -- <bilgisayarın yerel IPv4 adresi>` çalıştırın ve Expo Go ile Metro’nun QR kodunu okutun. Öncesinde varsa web geliştirme sunucusunu kapatın. Bu açık LAN seçimi web erişimini 3005 üzerinden iletir. Metro 8081’i, yerel Supabase API’si 54321’i kullanır. Doğrudan Next.js bağlantısı loopback’te kalır.
- Varsayılan portlar doluysa `DORSE_LOCAL_WEB_PORT` ve `DORSE_LOCAL_METRO_PORT` ile değiştirin. Expo Go’nun Android cihaz veya AVD’de kurulu olması gerekir.
- `npm test` mobil kuyruk, komut tekrarı ve hata eşlemelerini de sınar. `npm run typecheck` Expo çalışma alanını da denetler.

## İlerleme

- [x] 1. Java ve şemaları yayıma hazırlama
- [x] 2. İnce akış. Ortak kurallar, veritabanı, web siparişi, telefon eşleştirme ve API üzerinden Pres-Lazer → Kaynak akışı tamamlandı. Expo ekranları Android emülatöründe doğrulandı.
- [ ] 3. Tamir, kontrol ve teslimin ürün entegrasyonu ile raporlar. Bu geçişler ortak pakette sınandı.
- [ ] 4. Demo temizliği, site bağlantısı, video ve iki dakikalık senaryo doğrulaması
