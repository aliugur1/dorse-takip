# Dorse Üretim Takip

Nova Treyler örneğinde bir dorse siparişinin Pres-Lazer’den teslimata kadar nasıl ilerlediğini izleyin. Patron web panosundan sipariş açar, personel telefondan istasyon işlerini yürütür. Müşteri takip koduyla üretimin hangi aşamada olduğunu görür.

## Mimari

```text
Patron ve müşteri (Next.js web) ─┐
Personel (Expo / Android) ───────┴─→ Next.js API → özel SQL fonksiyonları → PostgreSQL
Patron ve personel → Supabase Auth → üyeliğe göre okuma (RLS) → PostgreSQL
Mobil ve API → packages/kurallar → sipariş ve üretim geçiş kuralları
```

## Yerel kurulum

Node.js 26 ve çalışan Docker gerekir. Depo kökünde çalıştırın.

```sh
npm ci
npx supabase start
npm run web:setup
npm run dev
```

Bilgisayarda `http://127.0.0.1:3000` adresini açın. Android telefonu bağlamak için geliştirme sunucusunu kapatın. Telefonu aynı ağa alın, `npm run mobile:lan -- <bilgisayarın yerel IPv4 adresi>` komutunu çalıştırın ve QR kodunu Expo Go SDK 58 ile okutun. Bu komut web sunucusunu da başlatır. Android Studio emülatörü için `npm run mobile:android` kullanabilirsiniz.

## İki dakikalık demo

1. Gizli bir tarayıcı penceresinde **Demoyu aç** düğmesine basın. Panoda bir örnek sipariş görünür.
2. **Yeni sipariş** ekranında örnek müşteriyi ve **Standart Damperli** şablonunu seçin. **Siparişi aç** düğmesine basın, sipariş numarasını not edin ve takip kodunu kopyalayın.
3. Panoda **Telefonu bağla** düğmesine basın. Sekiz karakterli kodu telefona girin, **Pres-Lazer ustası** rolünü seçip **Bağlan** düğmesine dokunun.
4. Telefonda yeni siparişi numarasından bulun. **İşe başla**, ardından **İşi bitir** düğmesine dokunun. Sipariş Kaynak kuyruğuna geçer.
5. Ayrı bir tarayıcı penceresinde `/takip` sayfasını açın. Takip kodunu girip **Sorgula** düğmesine basın. Müşteri **Kaynakta** aşamasını görür.
6. Patron panosunda **Demoyu sıfırla** düğmesine basıp işlemi onaylayın. Yeni örnek sipariş görünür. Önceki takip kodunu tekrar sorguladığınızda sipariş bulunamaz.

**Demo videoları** — [web, 36 sn](docs/demo/web-demo.mp4) · [telefon, 51 sn](docs/demo/phone-demo.mp4). Ekran görüntüleri [docs/demo/screens](docs/demo/screens) klasöründe. **Android APK** — yakında.

## Güvenlik ve demo sınırları

Her demo 24 saat geçerlidir. Tarayıcı ve telefon ayrı anonim oturumlar kullanır. Beş dakikalık eşleştirme kodu tek kullanımlıktır. Sıfırlama bağlı üyeleri ve bitiş zamanını korur. Süre dolunca erişim kapanır. Sonraki demo açılışları süresi dolan atölyeleri ve en az 24 saatlik üyesiz anonim hesapları gruplar halinde temizler.

Takip kodları yalnızca özet olarak saklanır. Demo açma, eşleştirme ve müşteri sorgusunda paylaşılan istek sınırları uygulanır. Yayına geçmeden önce anonim giriş için CAPTCHA’yı etkinleştirin ve doğrulama belirtecini istemciden Supabase Auth’a iletin.

## Gerçek atölyeye uyarlama

Marka, renk, istasyon etiketleri, pano sırası, hedef süreler ve dorse seçenekleri [atölye yapılandırmasında](packages/kurallar/atolye.config.ts) tanımlıdır. Üretim geçişleri ortak kural paketindedir. Gerçek kurulum kendi veritabanını ve ticari kullanıma uygun barındırmayı kullanır, demo girişi kapatılır. Planlanan sicil girişinde sunucu sicil numarasını önceden açılmış personel hesabıyla eşler, parolayı Supabase Auth doğrular.

Test ve emülatör komutları için [yerel geliştirme kılavuzu](CLAUDE.md).
