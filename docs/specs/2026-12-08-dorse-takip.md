# Dorse Üretim Takip tasarım dokümanı

Tarih 2026-12-08 · Durum onaylandı · [Ekran taslakları](../mockups/index.html)

**[K]** Kullanıcı kararı · **[Ö]** Tasarım önerisi

## 1. Amaç

- **[K]** Portfolyo ve demo. İsteyen atölyeye az değişiklikle uyarlanabilsin.
- **[K]** Patron ve müşteri web’de, usta ve kontrolcü kendi rolüyle mobilde.
- **[K]** Teslim edilmiş Java ödevi ve şemaları ayrı repoda.
- **Başarı ölçütü.** Mobil uygulama hazırken ziyaretçi iki dakikada patron olarak sipariş açar, telefonu demoya bağlayıp Pres-Lazer işini başlatır ve bitirir, müşteri olarak Kaynak aşamasını görür.

İlk sürümün kapsamı üretim takibi ve raporlama. Gerçek SMS/e-posta, muhasebe, stok, vardiya, çevrimdışı çalışma, görsel süreç editörü ve tek kurulumda birden çok gerçek firma kapsam dışı.

## 2. Repolar

| Repo | İçerik |
|---|---|
| `dorse-takip-java` | `src/`, `test/`, `desen-oncesi/`, drawio ve PNG şemaları, Bridge `puml`, README |
| `dorse-takip` | `web/` (Next.js ve sunucu API’si), `mobile/` (Expo), `packages/kurallar/` (ortak TS), `supabase/migrations/` |
| `trailer-sitesi` | Statik siteden takip uygulamasına “Sipariş Takip” bağlantısı |

Java reposuna docx, pdf, pptx, zip, xlsx ve öğrenci numarası girmez. README, kaynaklar ve şema dışa aktarımları yayımdan önce kontrol edilir.

**[Ö]** Maven + JUnit 5. `DurumGecisDogrulama` 99 durum–olay çiftini çalıştırıp sonuçları yazdırıyor. Beklenen hedef durum, ret ve yan etkiler ayrı ayrı doğrulansın. Mevcut sürücü bazı olaylardan önce işi otomatik açıyor ve üretim servisinin yetki denetiminden geçmiyor. Yeni vakalar, başlatılmamış işi bitirme ve yanlış rolü ayrıca sınasın. Şema ile kaynak farklıysa Java davranışı esas alınır.

## 3. Roller

| Rol | Yer | Görür | Yapar |
|---|---|---|---|
| Patron | Web | Kendi atölyesindeki sipariş, müşteri, iş ve hata kayıtları | Sipariş açar, teslime hazır siparişi teslim eder, rapor alır, takip kodunu yeniler |
| Müşteri | Web, girişsiz | Koduna ait müşteriye açık aşama, varsa kalite düzeltmesi durumu ve hedef teslim tarihi | Kodla sorgular |
| Usta (Pres-Lazer, Kaynak, Kumlama, Boya, Montaj) | Mobil | Uzmanlığına atanmış bekleyen ve süren işler | İşe başlar, kendi açık işini bitirir |
| Kaynak ustası | Mobil | Kaynak ve Kaynak Tamiri | Kaynak işine ek olarak tamiri başlatır ve bitirir |
| Boyacı | Mobil | Boya | Açık boya işi yokken kaynak hatası bildirir |
| Kalite kontrolcü | Mobil | Son Kontrol | Kontrole başlar, kendi açık kontrolünün sonucunu girer |

Patronun üretim istasyonlarında işlem yetkisi yoktur. Personel yetkisi doğrulanmış oturuma bağlı üyelikten alınır. İstasyon ile uzmanlık ayrı kavramlardır. Kaynak Tamiri istasyonunun uzmanlığı Kaynak’tır.

## 4. Üretim akışı ve sipariş kuralları

| Durum | Yetkili | Olay ve koşul | Sonraki durum | Kayıt |
|---|---|---|---|---|
| Sipariş Alındı | Pres-Lazer ustası | İşe başla | Pres-Lazerde | Pres-Lazer işini aç |
| Pres-Lazerde, Kaynakta, Kumlamada, Boyada, Kaynak Tamirinde, Montajda, Son Kontrolde | İlgili usta veya kontrolcü | İşe / tamire / kontrole başla, açık iş yok | Aynı durum | O istasyonun işini aç |
| Pres-Lazerde | Pres-Lazer ustası | İşi bitir | Kaynakta | İşi kapat |
| Kaynakta | Kaynak ustası | İşi bitir | Kumlamada | İşi kapat |
| Kumlamada | Kumlama ustası | İşi bitir | Boyada | İşi kapat |
| Boyada | Boyacı | İşi bitir, montaj işi var | Montajda | İşi kapat |
| Boyada | Boyacı | İşi bitir, montaj işi yok | Son Kontrolde | İşi kapat |
| Boyada | Boyacı | Kaynak hatası bildir, açık boya işi yok | Kaynak Tamirinde | Açıklamalı kaynak hatası kaydet |
| Kaynak Tamirinde | Kaynak ustası | Tamiri bitir | Boyada | Tamir işini kapat |
| Montajda | Montaj ustası | İşi bitir | Son Kontrolde | İşi kapat, montaj işi işaretini kaldır |
| Son Kontrolde | Kontrolcü | Sonuç: hata yok | Teslime Hazır | Kontrolü kapat |
| Son Kontrolde | Kontrolcü | Sonuç: kaynak hatası | Kaynak Tamirinde | Kontrolü kapat, hatayı kaydet |
| Son Kontrolde | Kontrolcü | Sonuç: boya hatası | Boyada | Kontrolü kapat, hatayı kaydet |
| Son Kontrolde | Kontrolcü | Sonuç: montaj hatası | Montajda | Kontrolü kapat, hatayı kaydet, montaj işini yeniden işaretle |
| Teslime Hazır | Patron | Teslim et | Teslim Edildi | Teslim tarihini kaydet, siparişi kapat |

- Yeni sipariş `Sipariş Alındı` durumunda, montaj işi işaretli ve açık iş kaydı olmadan doğar. İlk Pres-Lazer başlangıcı durum değiştirir. Diğer başlangıçlar yalnızca iş kaydı açar. Her siparişin en çok bir açık işi olabilir. Bitirme, tamiri bitirme ve kontrol sonucu için açık iş gerekir. Tablodaki olaylar dışındaki üretim işlemleri reddedilir. Teslim Edildi son durumdur.
- **[Ö]** Java normal bitirmede işi başlatanı denetliyor. Üründe bu kural tamir ve kontrolde de geçerli. Java boş hata açıklamasını kabul ediyor. Üründe hata bildiriminde ve hatalı kontrol sonucunda boşlukları temizledikten sonra açıklama zorunlu. Hatasız kontrolde hata kaydı açılmaz.
- Java’daki müşteri bildirimlerinin karşılığı takip ekranındaki aşama güncellemesidir. İstasyon bildirimlerinin karşılığı ilgili iş kuyruğuna düşen sipariştir. Kabul edilen her komut olay geçmişine eklenir.
- Hedef süreler takvim günü cinsinden. Pres-Lazer 2, Kaynak 7, Kumlama 1, Boya 1, Montaj 2, Son Kontrol 1, Kaynak Tamiri 1.

| Tip | Dingil | Kasa boyu (m), sınırlar dahil | Tipe özel opsiyonlar |
|---|---|---|---|
| Damperli | 2–3 | 7–10 | Hidrolik silindir (zorunlu), Hardox kasa |
| Lowbed | 3–4 | 10–14 | Araç rampası, genişletilebilir tabla |
| Tenteli | 2–3 | 12–13,6 | Yan branda |

- Stepne ve takım dolabı her tipe uygun. Müşteri seçimi, tip, tam sayı dingil, aralıkta sonlu kasa boyu ve boş olmayan renk zorunlu. Sunucu aynı kontrolleri uygular. Kimlik ve takip kodu sunucuda atanır.
- Java’daki Director şablonları yeni sipariş formunda alanları doldurur. Standart Damperli kırmızı, 3 dingil, 9,5 m, silindir ve Hardox. Standart Lowbed sarı, 4 dingil, 12 m ve araç rampası. Standart Tenteli mavi, 3 dingil, 13,6 m ve yan branda. Özel seçimde alanlar elle girilir. Şablonla doldurulan formdan çıkan sipariş de aynı doğrulamadan geçer.
- Patron var olan müşteriyi seçebilir veya aynı formda ad ve isteğe bağlı telefon/e-posta ile yeni müşteri açabilir. Yeni müşteri ve sipariş birlikte kaydedilir. **[Ö]** Hedef teslim tarihi isteğe bağlı bir ürün alanıdır. Girildiyse sipariş tarihinden önce olamaz.

## 5. Mimari

- `packages/kurallar` içinde saf TypeScript kuralları yer alır. `gecis(siparis, acikIs, uye, olay)` yeni durum ve yazılacak kayıtları veya ret nedenini döndürür. Mobil aynı kurallarla uygun düğmeleri gösterir. Yetkili sonucu Next.js API üretir.
- Web ve Expo aynı komut API’sini kullanır. API oturumu doğrular, üyeyi ve güncel sipariş/iş verisini sunucudan okur. Sunucuya özel Postgres fonksiyonu tek işlemde atölye, aktif üye/rol, sipariş sürümü ve açık iş kimliğini kilit altında tekrar doğrular. Yalnızca API’nin ürettiği kayıtları uygular ve sipariş sürümünü artırır. Demo işlemleri önce atölyeyi, sonra üyeyi, sonra siparişi kilitler. Bu sıra rol değişimi ve sıfırlama sırasında da korunur. Demo komutları beklenen demo neslini de taşır. Sürüm veya nesil uyuşmazlığında istemci güncel ayrıntıyı ya da kuyruğu yeniden yükler.
- Her yazma niyeti için istemci bir UUID üretir ve bağlantı hatasındaki tekrarında aynı `istek_id` değerini gönderir. Atölye ve istek kimliği bileşimi tekildir. Sürüm kontrolünden önce, kilit altında önceki komut aranır. Aynı üye ve aynı içerik için kayıt yeniden uygulanmadan işlem sonucu dönülür. Aynı kimliğin farklı üye veya içerikle kullanımı reddedilir. Ham takip kodu yalnızca ilk başarılı yanıttadır. Yanıt kaybolursa sipariş detayı gösterilir ve patron kodu yenileyebilir.
- **[Ö]** Atölye yapılandırması `packages/kurallar/atolye.config.ts` üzerinden yapılır. Marka, renk, istasyon etiketleri, pano sırası, hedef süre, tipler ve opsiyonlar buradadır. Kimlikler sabittir. Üretim geçişleri kodda, çalışan atamaları veritabanındadır.

### Veri

| Tablo | Ana alanlar ve kısıtlar |
|---|---|
| `atolye` | id (PK), demo_bitis (gerçek atölyede boş), demo_nesli (varsayılan 0) |
| `uye` | id (PK), atolye_id, user_id (Supabase Auth), ad, rol, uzmanlik, aktif, sicil_no (gerçek kullanım). user_id tekil, dolu sicil_no atölye içinde tekil. Uzmanlık yalnızca usta rolünde zorunlu |
| `musteri` | id (PK), atolye_id, ad, telefon, eposta |
| `siparis` | id (PK), atolye_id, no (atölye içinde tekil), musteri_id, tip, dingil, boy, renk, opsiyonlar, durum, istasyon, bekleyen_uzmanlik, montaj_isi_var, musteri_asama, surum, acilis_tarihi, hedef_teslim, teslim_tarihi |
| `is_kaydi` | id (PK), atolye_id, siparis_id, istasyon, uye_id, baslangic, bitis. Sipariş başına `bitis IS NULL` koşuluyla tekil |
| `hata_kaydi` | id (PK), atolye_id, siparis_id, tur, hedef_istasyon, aciklama, bildiren_id, tarih |
| `olay` | id (PK), atolye_id, siparis_id, uye_id, istek_id, istek_ozeti, tur, zaman, sonuc_surumu. `(atolye_id, istek_id)` tekil |
| `takip_anahtari` (özel şema) | atolye_id, siparis_id (tekil), takip_ozeti (genel tekil) |
| `demo_eslesme` (özel şema) | atolye_id (tekil aktif kod), kod_ozeti (tekil), demo_nesli, bitis |

Sipariş, müşteri, üye ve alt kayıt ilişkileri atölye kimliğini de içeren yabancı anahtarlarla sınırlandırılır. Sipariş numarası veritabanında yarışa dayanıklı biçimde üretilir. Durum, istasyon ve bekleyen uzmanlık komutla birlikte güncellenir. Teslime Hazır ve Teslim Edildi durumlarında istasyon ve bekleyen uzmanlık boş kalır. Kontrolcü erişimi Son Kontrol istasyonuna göre verilir.

### Güvenlik

- Supabase’in herkese açık API şemasında RLS ve açıkça verilmiş okuma izinleri kullanılır. `anon` için tablo erişimi yok. `authenticated` üyesi için `auth.uid()`, aktif üyelik, aynı atölye ve dolmamış demo süresi kontrol edilir. Demo üyeliği anonim Auth hesabına, gerçek üyelik kalıcı hesaba aittir. Üyeliği veri sahibi sunucu yönetir. Üye kendi atölyesinin demo bitiş zamanını ve neslini okuyabilir.
- Patron kendi atölyesinin müşteri, sipariş, iş, hata ve olay kayıtlarını okur. Personel kendi üyeliğini, mevcut kuyruğundaki siparişleri, o siparişlerin mevcut istasyonundaki açık işi ve istasyonuna yöneltilmiş hata kayıtlarını okur. Alt kayıt politikası da güncel sipariş erişimini denetler. Başka istasyona geçen iş mobil kuyruktan düşer. Personelin müşteri tablosu, olay tablosu ve gizli özetlere erişimi yok. [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)
- İstemci rollerine tablo yazma veya sunucu fonksiyonlarını çağırma yetkisi verilmez. Fonksiyonlar özel şemadadır. `PUBLIC`, `anon` ve `authenticated` için `EXECUTE` kapatılır. Next.js sınırlı sunucu veritabanı rolüyle yalnızca gereken fonksiyonları çağırır. Fonksiyon yetkili çalışıyorsa sabit `search_path` ve şema nitelikli tablo adları kullanılır. İstemciden gelen üye, rol veya atölye alanı yetki kaynağı olarak kullanılmaz.
- **[Ö]** Takip kodu 12 kriptografik rastgele Crockford Base32 karakteridir (60 bit); sorgu sınırı zorunludur. `TK-` öneki ve gruplar kopyalamayı kolaylaştırır. Sorguda harf boyutu, boşluk ve ayraçlar normalleştirilir. Yalnızca özet saklanır. Kod POST gövdesinde alınır, URL’ye ve loglara yazılmaz. İstekler IP başına ve toplam paylaşılan sayaçla sınırlanır, yanıt `no-store` döner. Bulunamayan, iptal edilen ve süresi dolmuş kodlar aynı mesajı verir. Sorgu yalnızca müşteriye açık aşama, düzeltme bilgisi ve hedef teslim döndürür.
- Patron ilk kayıtta veya yenileme sonrası kodu kopyalar. Yenileme eski kodu tek işlemde iptal eder. Siparişin üretim durumu teslimden sonra da takip edilebilir. Demo siparişi için süre sonu erişimi kapatır.

## 6. Ekranlar ve raporlar

- **[K]** Seçilen tasarım Yön A’nın istasyon panosunu, açık müşteri takibini ve mobil iş ekranlarını kullanır. Pano sütunlarının üstünde istasyon gecikme uyarısı, sipariş kartlarında hedef teslim tarihi gösterilir. Hedef tarih isteğe bağlıdır.

- Patron web’de giriş/demo açılışı, üretim panosu, yeni sipariş, kopyalanabilir takip kodu ve sipariş detayı. Kaynak Tamiri işleri panoda Kaynak sütununda “Tamir” etiketiyle görünür. Teslim ve takip kodu yenileme onay ister.
- Sipariş detayında her istasyon ziyareti için başlangıç, bitiş ve süre gösterilir. İstasyon gecikme raporunda aynı istasyona dönüşlerin süreleri toplanıp hedefle karşılaştırılır. Panodaki istasyon uyarısı mevcut açık işin süresini kullanır. Süren iş bugüne kadar, kapanan iş bitişe kadar hesaplanır. Süre Java’daki gibi atölye yerel tarihleri arasındaki takvim günü farkıdır. İlk kurulum saat dilimi `Europe/Istanbul`. CSV ve yazdırma görünümü sipariş detayından açılır. Teslim gecikmesi, hedef tarih ile gerçek teslim tarihi veya teslim edilmemişse bugün üzerinden ayrı gösterilir.
- Müşteri zaman çizelgesi `musteri_asama` alanındaki en ileri normal aşamayı gösterir. Her geçişte bu alan ancak normal aşama ilerlerse güncellenir. Kaynak Tamiri veya daha önceki normal aşamaya dönüş sırasında “Kalite düzeltmesi yapılıyor” gösterilir. İç hata tipi ve açıklaması müşteri ekranına çıkmaz.
- Mobilde gerçek giriş veya demo eşleştirme, rol seçimi, iş listesi, bekleyen ve süren iş, kaynak tamiri, başlamadan boya hatası, kontrolü başlatma ve kontrol sonucu. Kontrolcü sonucu seçip varsa açıklama girer, ardından kaydetmeyi onaylar. Başka kullanıcının başlattığı işte bitirme düğmesi gösterilmez.
- Açık zemin, koyu mürekkep, sarı vurgu. Archivo, Manrope, JetBrains Mono. Mobilde işlem düğmeleri en az 56 px. Hata bildirme, kontrol sonucunu kaydetme ve demoyu sıfırlama için işlem öncesi onay.

## 7. Demo ve telefon eşleştirme

1. **Demoyu aç.** Tarayıcı Supabase anonim oturumu açar. Sunucu o ziyaretçiye özel, örnek verili ve 24 saat geçerli bir atölye ile patron üyeliği oluşturur. Yenilemede aynı tarayıcı oturumu kullanılır. Müşteri görünümü ayrı bir giriş istemeden normal takip koduyla açılır.
2. **Telefonu bağla.** Patron düğmeye basınca sunucu sekiz rastgele Crockford Base32 karakterinden oluşan, beş dakika geçerli tek kullanımlık bir kod verir. Yeni kod isteği eskisini iptal eder. Özet sunucu anahtarıyla üretilir. Kod URL’ye konmaz. Eşleştirme için IP, anonim kullanıcı ve uygulama geneli deneme sınırı uygulanır. Geçersiz, kullanılmış ve süresi dolmuş kodda web’den yenisi istenir.
3. **Mobil rolü seç.** Expo tarayıcıdan ayrı bir anonim oturum açar. Kullanıcı kodu ve beş usta uzmanlığından birini ya da kalite kontrolcüyü seçer. Sunucu aynı işlemde kodu tüketir ve yalnızca bu demo atölyesinde mobil üyelik açar. Kod patron yetkisi vermez. Başarılı girişten sonra oturum Expo’da güvenli depoda tutulur. Bağlı üye aynı demoda izinli bir mobil role geçebilir. Rol değişimi sunucuda üyeliği günceller. Bir anonim Auth hesabı tek demo üyeliği taşır. Başka bir demoya bağlanmak için mobil oturum kapatılıp yeni anonim oturum açılır. Eşleştirme yanıtı kaybolursa uygulama kodu tekrar istemeden önce mevcut üyeliğini sorgular.
4. **Demoyu sıfırla.** Yalnızca demo patronu tetikleyebilir. Onaydan sonra tek işlemde o atölyenin örnek verisi yeni kimlik ve takip kodlarıyla kurulur, nesil artırılır ve bekleyen eşleştirme kodu iptal edilir. Aktif üyelikler ve demo bitiş tarihi korunur. Mobil eski sipariş ekranını kapatıp kuyruğu yeniler. Eski kod ve komutlar yeni veriyi etkilemez.
5. **Süre sonu.** API ve RLS süre dolduğu anda erişimi kapatır. Sonraki demo açılışında süresi dolmuş demo verisi ve artık üyeliği bulunmayan eski demo Auth hesapları toplu temizlenir. Supabase anonim hesapları kendiliğinden silmez. Anonim girişte CAPTCHA, paylaşılan istek sınırı ve dinamik, önbelleksiz patron sayfası kullanılır. [Supabase anonim giriş](https://supabase.com/docs/guides/auth/auth-anonymous)

Örnek tarihleri bugün üzerinden üretin. Bir haftalık düşük etkinlikten sonra Supabase Free duraklayabilir. Canlı demo kapalıyken kayıtlı demo videosu erişilebilir kalır. Vercel Hobby kişisel ve ticari olmayan portfolyo içindir. Gerçek atölye kendi veritabanı ve ticari kullanıma uygun barındırmayla kurulur. Demo kapalıdır. Önceden tanımlı personel sicil no ve parola ile giriş yapar. Sunucu sicil numarasını önceden açılmış Supabase Auth hesabına eşler. Parolayı Supabase Auth doğrular. [Supabase Free](https://supabase.com/kb/faqs/platform/free-project-pausing) · [Vercel koşulları](https://vercel.com/legal/terms)

## 8. Test

- Kurallar. Java davranışıyla ortak geçiş matrisi, açık ve kapalı iş koşulları, yetki ve sipariş kuralları. Ürüne özgü farklar için ayrı beklentiler.
- Veritabanı. Atölyeler arası yabancı anahtar ve RLS retleri, yanlış istasyon/rol, müşteri bilgisi ve gizli özet okuma reddi, doğrudan yazma/fonksiyon çağrısı reddi, süresi dolmuş demo. Eşzamanlı başlatma, aynı komutun tekrarı ve eski sürüm.
- Web. Playwright ile sipariş açma, kodla takip, kod yenileme ve teslim. Gerçek telefonda eşleştirme, tekrar kullanılan kodun reddi, başla/bitir, müşteriye yansıması ve sıfırlama sonrası kuyruk yenileme.

## 9. Sıra

1. Java ve şemaları yayıma hazırlama. `./mvnw -B verify` ile doğrulama ve kişisel veri kontrolü.
2. İnce akış. Kurallar ve veritabanı, patron siparişi, telefon eşleştirme, Pres-Lazer başla/bitir, müşterinin Kaynak aşamasını görmesi.
3. Tamir, kontrol, teslim ve raporlar. Durum matrisiyle doğrulama.
4. Demo temizliği, site bağlantısı ve README videosu. Gizli pencerede iki dakikalık senaryoyu doğrulama.

Web önce Vercel preview’da. Prod yayını kullanıcı onayından sonra.

## 10. Kapanan kararlar

- **[K] Mobil demo.** İlk demo kayıtlı video ve Android APK ile dağıtılır.
- **[K] Örnek veriler.** Java örneklerinde, ekran taslaklarında ve demo atölyesinde kurgusal kişi ve iletişim bilgileri kullanılır.
- **[K] Açık işi devretme.** İlk sürümde patron yarım işi serbest bırakamaz. Üretim işlemleri mevcut rol ve iş sahipliği kurallarına göre yürütülür.
