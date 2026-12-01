# Son doğrulanmış otomatik koşum

2 Kasım 2026, Europe/Istanbul. Koşum kimliği UTC ile adlandırılır: `2026-11-01T23-49-59.794Z-c8b6bc01`.

- **73 Node testi geçti; 0 başarısız, 0 atlanan, 0 iptal, 0 TODO.** Bu sayı üst/alt testleri ve rapor bütünlüğü testlerini de içerir; 73 ayrı iş senaryosu anlamına gelmez.
- Katalog: **55 case**. **33 otomatik case PASSED**, **7 manuel case NOT_RUN**, **15 case BLOCKED**. Birden fazla case aynı geniş otomatik testin kanıtına eşlenebilir.
- Testler sırasında kaynak dosya hash'leri değişmedi. Node v24.14.0, Windows; kullanılan test dosyaları ve SHA-256 listesi koşum manifestinde bulunur.
- Yeni paket 15 otomatik case ve 17 veri/durum matrisi alt testi ekler. Yalnızca test altyapısı ve belgeler değiştirildi; fraud/model veya gerçek ödeme entegrasyonu kurulmadı.
- Geçici test veritabanları ve rastgele yerel portlar kullanıldı; mevcut mağazaya test müşterisi/yöneticisi/siparişi eklenmedi.
- Gerçek ödeme/webhook/iade, hukuki ve altyapı süreçleri ile 10 fraud case'i henüz ön koşullarını karşılamıyor. Başarılı otomatik koşum üretim onayı değildir.

Kanıt: [Koşum raporu](../../test-results/2026-11-01T23-49-59.794Z-c8b6bc01/REPORT.md), [case ve kaynak manifesti](../../test-results/2026-11-01T23-49-59.794Z-c8b6bc01/case-results.json), [JUnit XML](../../test-results/2026-11-01T23-49-59.794Z-c8b6bc01/junit.xml). Bu dosyalar yerel, Git dışında tutulan çıktılardır; başka makinede yeniden oluşturulmalıdır. Sonraki koşum `test-results/latest.json` dosyasına yansır; bu tarihli not kendiliğinden güncellenmez.

Çıktıda Node SQLite experimental uyarısı ve üç reporter'ın aynı test stream'ine bağlanmasıyla oluşan MaxListeners uyarısı gözlendi. Test sonucu/manifest eşlemesi tamamlandı; uyarılar gizlenmedi. İki kontrollü hata enjeksiyonu da beklenen genel API hata kayıtlarını üretti; bunlar ilgili testlerin başarısızlığı değildir.
