# Dorse Üretim Takip

Nova Treyler demo tasarımı ve web ile mobilin ortak kullanacağı saf TypeScript kuralları. [Onaylı tasarım](docs/specs/2026-12-08-dorse-takip.md) · [Ekran taslakları](docs/mockups/index.html)

Node.js 26 ile çalıştırın.

```sh
npm ci
npm run typecheck
npm test
```

`@dorse-takip/kurallar` paketi TypeScript kaynaklarını dışa açar.

- `gecis(siparis, acikIs, uye, olay)` güncel sipariş alanlarını ve uygulanacak iş/hata kayıtlarını veya ret gerekçesini verir. Olayın zamanı çağırandan gelir. Teslim komutu ayrıca atölyenin yerel takvim tarihini taşır. Başlatma komutu iş, tamir ve kontrol için ortaktır.
- `yeniSiparis(taslak, acilisTarihi)` seçilmiş veya yeni müşteri kimliğini ve sipariş alanlarını doğrular, ilk üretim durumunu döndürür. Takvim tarihleri `YYYY-MM-DD` biçimindedir. Sipariş kimliği, takip kodu ve kayıt işlemi çağıran katmana aittir.
- `musteriTakibi(siparis)` müşteriye açık aşamayı, kalite düzeltmesi bilgisini ve hedef teslim tarihini döndürür.
- `atolye` marka, istasyon, pano, opsiyon ve şablon ayarlarını içerir.

Sunucu, doğrulanmış üyeyi ve güncel sipariş verisini sağlar. Kabul edilen komutun işlem geçmişi ve dönen kayıtlar sunucunun işlem sınırında kaydedilir.
