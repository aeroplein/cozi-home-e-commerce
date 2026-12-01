# Mağaza test planı

Sürüm 1 · 2 Kasım 2026 · Kapsam: yerel Cozi Home prototipi. Test tasarımı ve yerel çalıştırma kanıtıdır; üretim veya mevzuat uygunluğu onayı değildir.

## Kaynaklar ve izlenebilirlik

- Gereksinimler: [WEB_SECURITY_STANDARD.md](../WEB_SECURITY_STANDARD.md).
- Riskler ve mimari: [SECURITY_ARCHITECTURE.md](../SECURITY_ARCHITECTURE.md).
- Açık kabul engelleri: [SECURITY_ACCEPTANCE.md](../SECURITY_ACCEPTANCE.md).
- Case'lerin tek kaynağı: `tests/cases.json`; okunabilir [TEST_CASES.md](TEST_CASES.md) bu dosyadan üretilir.
- Her case: kalıcı kimlik, öncelik, gereksinim, ön koşul, test verisi, adımlar, beklenen sonuç/değişmezler ve otomasyon eşlemesi veya blokaj içerir.
- Mevcut geniş otomatik testler birden fazla case'i kapsayabilir. Bu eşlemeler ayrı test çalışmış gibi sayılmaz. Case sayısı, assertion sayısı ve Node'un üst/alt test sayısı birbirinden farklıdır.

## Risk ve test tasarımı

P0 sipariş/ödeme/veri/yetki bütünlüğü; P1 temel katalog, kullanılabilirlik ve operasyon; P2 düşük etkili sunum. Bir P0 hatası, P0 test atlaması veya kanıtsız P0 kabulü sürüm onayını durdurur. P1/P2 sorunlar da kullanıcıdaki etkisine göre yükseltilebilir.

Tasarım teknikleri: sınır değerler (adet 0/1/99/100 ve 5 MiB dosya sınırı), eşdeğer sınıflar (tam sayı/string/null), rol-karar matrisi, sipariş durum-geçiş matrisi, tekrar gönderme ve eşzamanlılık, kontrollü hata enjeksiyonu, önce/sonra değişmezleri ve bağımsız referans vektörleri. Testler yalnızca HTTP koduna bakmaz: başarısız yazımlarda sipariş, ödeme, stok, ürün version ve audit kayıtlarının korunması da kontrol edilir.

## Ortam ve veriler

Otomatik testler Node 24.14+ üzerinde SQLite ve Express'i geçici işletim sistemi dizininde, `127.0.0.1` üzerinde rastgele portlarla açar. Mevcut `storage/ticket.sqlite` ve kullanıcının 3000 portundaki mağazası test hedefi değildir. Başlangıç ürünleri fixture'a aktarılır; ad/e-posta/adres/parola/TOTP anahtarları kurgu veya test için rastgele üretilmiştir. Gerçek kart veya müşteri verisi kullanılmaz.

Her fixture ayrı veritabanı/oturum kullanır. Sunucu kapanışı ve veritabanı kapatıldıktan sonra yalnızca izinli geçici dizin öneki doğrulanarak temizlik yapılır. Hata enjeksiyonu yapan SQLite tetikleyicileri yalnızca bu dizinlerde oluşturulur. Üretimde MFA/rol/ödeme korumaları gevşetilmez.

Manuel değişiklik testleri de ayrı DATA_DIRECTORY ve test portuyla yürütülmelidir. Gerçek mağazada yönetici, müşteri veya sipariş oluşturulmaz. Yeniden kullanılmış çerez ve kurulum anahtarları testler arasında taşınmaz. TOTP tekrar testleri kullanılan zaman adımını kaydeder; duvar saati sınırına göre yanlış pozitif/negatif beklenmez.

## Çalıştırma

```powershell
npm run test:catalog
npm test
```

İlk komut kataloğu doğrular ve Markdown'u üretir. Yalnızca tanım kontrolü için `npm run test:catalog:check` kullanılır. `npm test` ve `npm run test:report` aynı tam otomatik regresyonu çalıştırır. Ek paket veya test kartı gerekmez. Sandbox yerel bağlantıyı engelliyorsa gerekli ağ izniyle çalıştırın; izin sorunu ürün hatası veya başarılı test olarak kaydedilmez.

Her koşum `test-results/<UTC-zamanı>-<benzersiz-id>/` üretir:

| Dosya | Amaç |
| --- | --- |
| `REPORT.md` | İnsan tarafından okunabilir otomatik sonuç ve case durumları |
| `case-results.json` | Başlangıç/bitiş, Node/OS, tam komut, kaynak SHA-256 değerleri, case sonuçları |
| `events.jsonl` | Node test olaylarından yalnızca dosya/isim/sonuç/süre metadatası |
| `junit.xml` | CI araçları için test sonucu |
| `output.log` | Kurgu testlerin standart çıktısı ve hata ayrıntıları |
| `case-catalog.json` | O koşumda kullanılan tanımların değişmez kopyası |

`test-results/latest.json` son koşuma işaret eder; önceki raporlar üzerine yazılmaz. Dizin Git dışında tutulur. Kaynak dosyalar koşum sırasında değişirse sonuç INCONCLUSIVE olur. Hash'ler kaynakla bağı kurar; kriptografik imza veya bağımsız tasdik değildir.

Raporlayıcı her otomatik case için doğru dosyadan beklenen test olaylarının tamamını arar. Eşleşme yoksa NOT_RUN; atlanan/tekrarlı/eksik eşleşmede INCONCLUSIVE; başarısız testte FAILED yazar. Manuel ve blokeli case'ler otomatik testler geçti diye PASSED yapılmaz. Test raporlarının dürüstlüğü de eksik/skip/tekrarlı olay, boş koşum, değişmiş kaynak ve eksik artefact testleriyle sınanır.

## Kapsam katmanları

| Katman | Mevcut kapsam | Sınır |
| --- | --- | --- |
| Birim | Fiyat/kargo/sepet/i18n, parola ve TOTP, rapor bütünlüğü | Tarayıcı etkileşimi değildir |
| API + SQLite entegrasyonu | Katalog, stok, sahiplik, MFA, roller, iptal, tekrar, rollback, audit, yükleme, restore | Tek Node süreci ve yerel SQLite; dağıtık yük testi değildir |
| React statik render | Üç dilde temel ekranlar ve varyant görselleri | E2E, ekran okuyucu veya WCAG uygunluğu kanıtı değildir |
| Manuel tarayıcı | Mobil, klavye, dil, MFA UI, belirsiz ağ sonucu, XSS ve erişilebilirlik case'leri tanımlı | Yeni koşum için ayrı yürütme kaydı gerekir; geçmiş gözlemler otomatik olarak taşınmaz |
| Sağlayıcı/altyapı | Ödeme, 3DS, iade, dış yedek/alarmlar | Entegrasyon olmadığı için BLOCKED |
| Fraud | Olay export, zaman, para birimi, model/eşik sürümü, fallback, leakage, etiket, metrik, cold start, dil/konum | Sonraki aşama; model kurulmadı ve kabul sınırları uydurulmadı |

Kapsamdan bilinçli olarak ayrı tutulanlar: canlı para hareketi, gerçek kişisel veri, hukuki uzman incelemesi, bağımsız sızma testi, üretim trafik yükü, Core Web Vitals gerçek kullanıcı p75 ve henüz uygulanmamış müşteri/parola kurtarma/kupon özellikleri. Bunlar ilgili gereksinimden feragat anlamına gelmez; [kabul raporundaki](../SECURITY_ACCEPTANCE.md) engeller devam eder.

## Giriş, çıkış ve hata yönetimi

Giriş: tanımlar doğrulanmış, kaynak sürümü/hash kaydedilmiş, fixture verisi hazır ve gerekli entegrasyonlar mevcut olmalı. Otomatik testlerin tamamı, katalog eşlemeleri ve kaynak tutarlılığı sağlanırsa yalnızca **otomatik kontrol koşumu** başarılıdır.

Sürüm çıkışı için ayrıca uygulanabilir manuel P0/P1 case'leri kanıtlı geçmeli; başarısız/atlanan/blokeli kabul maddeleri açık kalmamalı; güvenlik, performans, erişilebilirlik, hukuki ve ödeme gereksinimleri karşılanmalıdır. Başarılı bir `npm test` bu onayı tek başına vermez.

Manuel yürütmede [EXECUTION_TEMPLATE.md](EXECUTION_TEMPLATE.md), hata için [BUG_REPORT_TEMPLATE.md](BUG_REPORT_TEMPLATE.md) kullanılır. Önce hatayı tekrar üretin, beklenen/gerçek sonucu ayırın, hassas verisiz kanıt ekleyin. Düzeltmeden sonra aynı case'i ve etkilenen komşu akışları yeniden çalıştırın; eski kanıtı silmeden yeni koşumla ilişkilendirin. Rastgele tekrarlarla ilk hatayı gizlemeyin; flaky test ayrı hatadır.

CI, `npm test` sonrasında sonuç dosyalarını başarısızlık halinde de 14 gün saklayacak şekilde yapılandırılmıştır. Uzak workflow bu çalışmada koşturulmadı; dal koruması ve yayın kapısı ayrıca doğrulanmalıdır. Başvuru: [Node test reporter arayüzü](https://nodejs.org/download/release/v24.14.0/docs/api/test.html#custom-reporters), [GitHub artefact yükleme](https://github.com/actions/upload-artifact).
