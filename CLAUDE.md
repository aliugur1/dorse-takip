# Proje yönergeleri

Tasarım kaynağı [dorse-takip](docs/specs/2026-12-08-dorse-takip.md). Node.js 26 kullanın. Kurulum `npm ci`, tip denetimi `npm run typecheck`, test `npm test`. Ortak kural paketinde çalışma zamanı bağımlılığı ve sistem saati kullanımı yok. Geçiş beklentileri testteki bağımsız tablodan gelir.

## İlerleme

- [x] 1. Java ve şemaları yayıma hazırlama
- [ ] 2. İnce akış. Ortak kurallar hazır. Veritabanı, web siparişi, telefon eşleştirme ve uçtan uca Pres-Lazer → Kaynak akışı sırada.
- [ ] 3. Tamir, kontrol ve teslimin ürün entegrasyonu ile raporlar. Bu geçişler ortak pakette sınandı.
- [ ] 4. Demo temizliği, site bağlantısı, video ve iki dakikalık senaryo doğrulaması
