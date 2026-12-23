# Güvenlik uygulaması ve kabul durumu

İnceleme: 1–2 Kasım 2026, Europe/Istanbul. Kapsam: yerel Cozi Home / TICKET mağazası. **Gerçek satış için kabul verilmedi.** Kullanıcının kaynak standardı [WEB_SECURITY_STANDARD.md](WEB_SECURITY_STANDARD.md), mimari ve tehdit modeli [SECURITY_ARCHITECTURE.md](SECURITY_ARCHITECTURE.md) içindedir. Spark fraud deneyi değiştirilmedi.

Durumlar: **Doğrulandı** belirtilen yerel kontrolün test edildiğini; **Kısmi** kontrolün bir bölümünün eksik veya dış ortamda doğrulanmamış olduğunu; **Eksik** uygulanmadığını; **Uygulanamaz** bu sürümde ilgili özellik bulunmadığını belirtir. Doğrulama bir güvenlik sertifikası değildir.

## Uygulanan değişiklikler

- Yeni parolalar Argon2id (19 MiB, 2 geçiş, paralellik 1) kullanır. Eski scrypt özetleri başarılı parola girişinde güncellenir. Yönetim için parola tek başına yetmez: 5 dakikalık ön oturumdan sonra TOTP doğrulanır; çerez yenilenir ve 8 saatlik yetkili oturum açılır. Aynı zaman adımındaki TOTP tekrar kullanılamaz. MFA sırları hesap kimliğine bağlı AES-256-GCM ile şifrelenir.
- `owner`, `catalog`, `fulfillment`, `viewer` yetkileri her istekte sunucudan okunur. Katalog personeli sipariş okuyamaz; sevkiyat personeli ürün/fiyat değiştiremez veya sipariş iptal edemez. Personel oluşturma/rol atama arayüzü ve MFA kurtarma akışı bu sürümde yoktur.
- Misafir siparişleri 7 günlük HttpOnly/SameSite=Strict çereze bağlanır. Üretimde Secure zorunludur. API sipariş erişim anahtarı döndürmez; eski bearer erişimi kabul edilmez. İdempotency anahtarı başka misafir oturumundan kullanılırsa kayıt dönmez. Misafir çıkışı sunucudaki erişimi sonlandırır; sipariş kaydını silmez.
- HTTPS yönlendirmesi, güvensiz yazma isteği reddi, güvenilen vekil ayarı, HSTS/CSP ve diğer başlıklar eklendi. Üretim CSP'si inline betik ve eval izni vermez; React/Motion stilleri nedeniyle inline stil izni vardır. Google Fonts bağlantıları kaldırıldı. Geliştirmede Vite için inline betik izni ayrıdır. Bu prototip indekslenmez.
- Yönetim değişiklikleri veritabanı işlemiyle birlikte denetim tablosuna yazılır. Fiyat/stok/yayın değişimlerinde önceki ve sonraki değerler kaydedilir. Uygulama üzerinden denetim satırlarının güncellenmesi/silinmesi engellenir. Kişisel bilgiler, parola ve MFA sırları denetim metadata'sına konmaz; beklenmeyen hata logu yalnızca olay türü ve istek kimliği içerir.
- Üretimde demo sipariş API'si 503 döndürür. Gerçek ödeme entegrasyonu olmadan sipariş kabulü açılmaz. Bülten kaydı taklidi, otomatik sözleşme kabulü ve doğrulanmamış teslimat/iade vaatleri kaldırıldı; demo adres defteri gerçek müşteri adresleri gibi gösterilmez.
- Form hata ilişkileri, görünür odak, azaltılmış hareket ve modal odak yönetimi eklendi. `/prototype-information` veri kullanımını ve eksik süreçleri açıklar; hukuki uygunluk metni değildir. Sayfa şu an Türkçedir; diğer dil bağlantıları bunu belirtir.

## Doğrulama kayıtları

| Kontrol | Kanıt / sınır |
| --- | --- |
| Otomatik uygulama testleri | 2 Kasım 2026 genişletilmiş koşumu: **73 Node testi geçti, 0 başarısız, 0 atlanan**. Sayı üst/alt ve rapor bütünlüğü testlerini içerir. [Test kataloğundaki](testing/TEST_CASES.md) 55 case'in 33'ü otomatik kanıta bağlı PASSED, 7'si manuel NOT_RUN, 15'i BLOCKED. `npm test` JUnit/JSON ve kaynak hash'li rapor üretir. [Koşum kanıtı ve kapsam sınırları](testing/LATEST_RUN.md). |
| TypeScript / derleme | `node node_modules/typescript/bin/tsc --noEmit`: başarılı. Vite production derlemesi: başarılı. Ana JS 371,22 kB / gzip 109,74 kB; ayrı admin JS 29,11 kB / gzip 8,31 kB. Bunlar gerçek kullanıcı performans ölçümü değildir. |
| Parola / TOTP | Argon2id doğrulama ve farklı salt; eski scrypt doğrulaması; TOTP için bağımsız RFC 6238 SHA-1 test vektörleri; API'de yanlış/tekrar kod ve süre sonu. |
| Yedek / geri dönüş | Geçici veritabanı ve görseller yedeklenir; yeni dizine `server/restore.mjs` ile geri getirilir. Sipariş fişi, stok, ödeme kaydı, denetim satırı ve görsel eşleşmesi kontrol edilir. Var olan dizinin üzerine yazılmaz. Gerçek mağaza verisi kullanılmaz. |
| Bağımlılıklar | 1 Kasım 2026 tarihli `npm audit --json`: **0 bilinen açık**, toplam 271 bağımlılık kaydı. Bu sonuç yeni açıkların veya uygulama hatalarının bulunmadığını kanıtlamaz. |
| Tarayıcı / mobil | Geçici `storage/security-preview-20261101` verisiyle 390 × 844 görünüm: sepete ekleme → eksik form hatası/ilk alana odak → kurgu bilgilerle demo sipariş → yenileme → sipariş geçmişi → misafir çıkışı → boş geçmiş doğrulandı. Aramada Shift+Tab son öğeye döndü; Escape kapattı ve odak açan düğmeye döndü. Mobil yatay taşma gözlenmedi. Yönetici MFA ekranının tüm kullanıcı etkileşimleri, ekran okuyucu ve tüm kırılımlar ayrıca doğrulanmalı. |
| CI, secret scan, SAST | `.github/workflows/ci.yml` test/derleme/audit ve test kanıtı saklama; `security.yml` Gitleaks ve CodeQL işleri içerir. Güncellenen workflow'ların uzak koşumu ve korumalı dal ayarı doğrulanmadı. Render servislerinde gözlenen On Commit ayarı CI sonuçlarını beklemez. Organizasyon hesabında Gitleaks lisans sırrı, özel depoda CodeQL kullanım hakkı gerekebilir. İşlerin yazılması geçtikleri anlamına gelmez. |
| Performans / erişilebilirlik | Nihai derleme boyutları yerel derlemede ölçülür. Lighthouse, axe, ekran okuyucu kabulü ve gerçek kullanıcı p75 LCP/INP/CLS ölçümleri yapılmadı. WCAG 2.2 AA uygunluğu onaylanmadı. |

## Gereksinim eşlemesi

Kimlikler kaynak standardın bölüm ve madde sırasını izler. Her satırın kapsamı kaynak metindeki tam gereksinimdir; aşağıdaki kısa ad onu daraltmaz.

| Kimlik | Öncelik | Gereksinim | Durum | Sahip / kanıt veya gerekli sonraki adım |
| --- | --- | --- | --- | --- |
| 1.1 | Kritik | HTTPS/TLS ve yönlendirme | Kısmi | `server/security.mjs`; HTTP GET 308 / yazma 400 testleri. Gerçek sertifika, vekil ve ağ izolasyonu kurulmadı. Yerel HTTP yalnızca geliştirme içindir. |
| 1.2 | Yüksek | Güvenlik başlıkları | Doğrulandı | API üzerinden CSP/HSTS/nosniff/no-store testleri; tüm sayfalara middleware uygulanır. Dağıtım kenarının başlıkları ayrıca kontrol edilmeli. |
| 1.3 | Kritik | Sunucu doğrulamaları | Doğrulandı | `app.mjs`, `validation.mjs`, `store.mjs`; fiyat, stok, oturum, rol testleri. |
| 1.4 | Yüksek | OWASP standartları | Kısmi | Tehdit modeli ve bu eşleme var; tam ASVS 5.0.0 değerlendirmesi yok. |
| 1.5 | Kritik | Injection/XSS/CSRF/SSRF/BOLA | Kısmi | Parametreli sorgu, React metin çıktısı, Origin/Fetch-Metadata, JSON ve sahiplik kontrolleri. Sunucuda kullanıcı URL'sine HTTP çağrısı yok; genel sızma testi yapılmadı. |
| 1.6 | Yüksek | Sorgu, giriş ve çıktı güvenliği | Kısmi | Parametreli sorgular ve elle tanımlı giriş doğrulaması mevcut; tüm API'ler için ayrı biçimsel şema ve kapsamlı fuzz testi eksik. |
| 1.7 | Kritik | Kaynak/ön yüzde sır saklamama | Kısmi | HttpOnly çerez, API token kaldırma, Vite özel dosya engelleri. Gitleaks yapılandırıldı; geçmiş ve derleme üzerinde bağımsız tarama çalışmadı. |
| 1.8 | Yüksek | Ortamların ayrılması | Kısmi | Testler geçici dizinde; üretimde açık DATA_DIRECTORY zorunlu. Ayrı altyapı/hesap/secrets dağıtımı yapılmadı. |
| 2.1 | Kritik | Güçlü parola özeti | Doğrulandı | `security.mjs`; Argon2id ve legacy scrypt doğrulama testleri. |
| 2.2 | Kritik | Güvenli oturum çerezleri | Doğrulandı | HttpOnly/Strict; üretimde zorunlu Secure; süre sonu ve çıkış testleri. |
| 2.3 | Yüksek | Hız sınırı / kötüye kullanım | Kısmi | Parola/MFA/kurulum/yükleme/sipariş/yönetim sınırları; 429 testi. Tek süreç belleği; dağıtık sınır ve bot koruması eksik. |
| 2.4 | Yüksek | Parola sıfırlama | Uygulanamaz | Parola sıfırlama özelliği yok. Eklenecekse kısa ömürlü, tek kullanımlı hashli token ve genel yanıt zorunlu. İşletmeci kurtarma akışı üretim engelidir. |
| 2.5 | Kritik | Müşteri verisi sahipliği | Doğrulandı | Misafir çerezi/süre sonu/başka sipariş kimliği/başka idempotency anahtarı testleri. Ayrı profil-belge servisi yok. |
| 2.6 | Kritik | Yönetici/personel MFA ve roller | Kısmi | TOTP ve dört rol API testleri geçti; hesap ekleme, rol yönetim arayüzü, kurtarma ve operasyonel anahtar yönetimi eksik. |
| 2.7 | Normal | Müşteri oturum kapatma/passkey | Kısmi | Misafir çıkışı ve eski çerez reddi test edildi; müşteri parola/passkey/MFA hesabı yok. |
| 3.1 | Yüksek | Veri minimizasyonu | Kısmi | Bülten toplanmaz; siparişte sınırlı alanlar; yalnızca kurgu veri uyarısı. Gerçek işletme için alan bazlı amaç/gereklilik incelemesi eksik. |
| 3.2 | Kritik | Aydınlatma/rıza/başvuru | Eksik | Prototip veri bilgisi hukuki metin değildir. Veri sorumlusu ve başvuru kanalı belirlenmeli. |
| 3.3 | Yüksek | Zorunlu olmayan çerez tercihi | Uygulanamaz | Analitik/reklam çerezi yok; yalnızca gerekli oturum/sepet/dil. Böyle hizmet eklenirse yükleme öncesi eşit kabul/red tercih akışı gerekir. |
| 3.4 | Kritik | Aktarım/depolama şifrelemesi | Kısmi | Argon2id ve MFA AES-GCM var; üretim TLS/diski/yedeği/anahtar rotasyonu doğrulanmadı. Sipariş kişisel verileri SQLite içinde açık metindir; gerçek veri girmeyin. |
| 3.5 | Kritik | Hassas veri loglamama | Kısmi | API hata logları gövde/hata metni içermez; denetim metadata'sı sınırlı. Ters vekil/APM logları ve bağımsız secret taraması doğrulanmadı. |
| 3.6 | Kritik | Düzeltme/silme/saklama/imha | Eksik | Süre, hak talepleri, otomatik imha ve yedeklerden silme politikası gerekli. Çerez çıkışı veri silmez. |
| 3.7 | Kritik | Paylaşım/yurt dışı aktarım | Kısmi | Google Fonts kaldırıldı; üçüncü taraf HTTPS ürün görseli adreslerine izin sürer. Hosting, e-posta, ödeme ve görsel sağlayıcıları için değerlendirme eksik. |
| 4.1 | Kritik | PCI uyumlu ödeme sağlayıcısı | Eksik | Sağlayıcı yok; demo checkout üretimde kapalı. Sağlayıcı barındırmalı ödeme tercih edilmeli. |
| 4.2 | Kritik | Kart/CVV saklamama | Kısmi | Kart alanı ve tahsilat entegrasyonu yok; whitelist dışında müşteri alanları saklanmaz. Sağlayıcı bağlandığında yeniden test gerekli. |
| 4.3 | Kritik | Sunucuda fiyat/vergi/kargo | Kısmi | Fiyat/kargo/toplam sunucuda, gönderilen indirim/vergi/toplam yok sayılır; manipülasyon testi var. Gerçek vergi sınıfları ve kampanya motoru yok. |
| 4.4 | Kritik | Sunucuda ödeme doğrulaması | Eksik | İmzalı sağlayıcı bildirimi ve sunucu doğrulaması uygulanmadı; demo başarı gerçek tahsilat değildir. |
| 4.5 | Kritik | İmzalı/idempotent ödeme bildirimi | Kısmi | Sipariş tekrar gönderimi oturuma bağlı ve tek kayıtlıdır. Gerçek webhook imzası, replay penceresi ve çift tahsilat testi eksik. |
| 4.6 | Kritik | Eşzamanlı stok/kupon/kampanya | Kısmi | SQLite transaction ve son stok yarışı testi var; kupon/kampanya özelliği yok. |
| 4.7 | Kritik | Tüm ödeme/sipariş durumları | Kısmi | Hazırlanıyor/kargoda/teslim/iptal; iptalde stok tek kez geri gelir ve demo ödeme iptal olur. Başarısız/bekleyen/iade ödeme yaşam döngüsü eksik. |
| 4.8 | Kritik | Yetkili ve denetimli iptal/iade | Kısmi | İptal owner yetkisi, stok hareketi ve audit ile testli. Gerçek iade/finansal mutabakat yok. |
| 4.9 | Yüksek | 3DS/SCA/fraud | Eksik | Gerçek sağlayıcı ve canlı karar servisi yok; Spark deneyi canlı fraud hizmeti sayılmaz. |
| 5.1 | Kritik | İşletme/destek bilgileri | Eksik | İşletme kimliği ve gerçek destek kanalları verilmedi; uydurulmadı. |
| 5.2 | Yüksek | Doğru ürün/görsel/stok | Kısmi | Katalog/stok API testli; fiyat ve görseller prototip. Gerçek üretici görseli ve teknik doğrulama gerekli. |
| 5.3 | Kritik | Açık toplam maliyet | Kısmi | Demo özeti ve sunucu toplamı testli. Gerçek vergi ve teslimat tarifesi onayı eksik. |
| 5.4 | Kritik | Sözleşme/cayma/istisnalar | Eksik | Otomatik sözleşme kabulü ve koşulsuz iade vaatleri kaldırıldı. Gerçek iş modeline ait onaylı metinler yok. |
| 5.5 | Yüksek | Özet/sipariş no/teyit | Kısmi | Mobil demo özeti, numara ve fiş doğrulandı. Gerçek kalıcı iletişim/e-posta teyidi yok. |
| 5.6 | Yüksek | Takip/destek/şikâyet/iade | Kısmi | Misafir demo takibi testli; destek ve iade başvuru süreci yok. |
| 5.7 | Yüksek | Aldatıcı arayüz kullanmama | Kısmi | Bülten taklidi/teslimat/sözleşme vaatleri düzeltildi; prototip açık. Gerçek fiyat-indirim geçmişi ve tüm pazarlama içeriği incelemesi eksik. |
| 5.8 | Normal | Misafir/adres/ödeme hatası UX | Kısmi | Misafir akışı ve form bilgilerini koruma mevcut. Tam ödeme hata senaryoları ve adres düzenleme akışı eksik. |
| 6.1 | Yüksek | Mobil/tablet/masaüstü | Kısmi | 390 px demo satın alma testli; tüm cihaz/kırılım matrisi çalıştırılmadı. |
| 6.2 | Normal | Menü/arama/filtre/sepet | Kısmi | Üç dilde statik ekran testleri ve tarayıcı arama/sepet kontrolü; kapsamlı kullanılabilirlik incelemesi eksik. |
| 6.3 | Yüksek | Form etiketleri ve hata koruma | Kısmi | Checkout aria-invalid/describedby; mobil ilk hataya odak ve düzeltme testli. Tüm admin formları ayrıca incelenmeli. |
| 6.4 | Yüksek | WCAG 2.2 AA | Kısmi | Modal odak tuzağı/Escape/dönüş ve CSS odak var. Tam klavye, kontrast, hedef boyutu, ekran okuyucu ve axe kabulü yok. |
| 6.5 | Yüksek | İşlem durumlarının açıklığı | Kısmi | Katalog ve sipariş geçmişi hataları; boş sonuçlar; demo başarı. Gerçek başarısız ödeme ve iade durumları eksik. |
| 6.6 | Normal | Optimize görsel ve sade UX | Kısmi | Görsel boyutları/alternatifler mevcut; yeniden boyutlama, modern format ve performans ölçümü gerekli. |
| 7.1 | Yüksek | Performans/önbellek/CDN | Kısmi | Admin kodu ayrı yüklenir; API no-store, görsel cache var. Görsel optimizasyonu/CDN ve saha ölçümü eksik. |
| 7.2 | Normal | Core Web Vitals p75 hedefleri | Eksik | LCP ≤2,5s / INP ≤200ms / CLS ≤0,1 gerçek kullanıcı ölçümü yok; derleme süresi bunların yerine geçmez. |
| 7.3 | Normal | SEO URL/meta/canonical/sitemap | Kısmi | Başlık/meta ve noindex/robots var. Prototip için indeksleme kapalı; ürün URL'leri, canonical, sitemap ve Product verisi gerçek yayından önce gerekli. |
| 7.4 | Yüksek | Güvenli 404/500 | Kısmi | API hataları genel; üretim için güvenli HTML 404/500 eklendi. Gerçek ters vekil/CDN hata sayfaları doğrulanmadı. |
| 7.5 | Yüksek | Yedek/izleme/olay müdahalesi | Kısmi | Yerel yedek ve ayrı dizine geri dönüş testli. Otomatik zamanlama, dış yedek, alarm ve müdahale provası eksik. |
| 8.1 | Kritik | Yönetim ayrımı/roller | Kısmi | Mevcut ürün/sipariş API'leri rol testli. Kullanıcı, kampanya ve gerçek iade yönetimi yok. |
| 8.2 | Yüksek | Güvenli denetim kaydı | Kısmi | İşlemle atomik, actor/zaman/hedef ve fiyat/stok değerleri; append-only testleri. Bağımsız dış denetim deposu ve metin alanlarının değişim özeti eksik. |
| 8.3 | Yüksek | Giriş/dosya güvenliği | Kısmi | Boyut/tür/imza, rastgele ad, yetki, no SVG ve depolama engeli testleri. Tam görsel çözümleme/yeniden kodlama/piksel sınırı eksik. |
| 8.4 | Normal | Anomali uyarıları | Eksik | Merkezi alarm ve olay izleme yok. |
| 9.1 | Yüksek | Bileşen bakımı/tarama | Kısmi | Yerel audit 0; kilit dosyası ve Dependabot ayarı var. Uzak düzenli tarama ve bakım sorumlusu doğrulanmadı. |
| 9.2 | Kritik | Birim/entegrasyon/E2E/saldırgan test | Kısmi | Otomatik API ve birim; sınırlı manuel mobil E2E var. Gerçek sağlayıcı ödeme/iade E2E yok. |
| 9.3 | Yüksek | CI/CD secret/SAST/dağıtım | Kısmi | GitHub workflow hazır; çalıştırılmadı. Korumalı dal, zorunlu işler ve kontrollü dağıtım ortamı eksik. |
| 9.4 | Kritik | Üretimde demo/sır/test verisi olmaması | Kısmi | Demo sipariş üretimde kapalı; ayrı DATA_DIRECTORY zorunlu. Dağıtım verisi ve debug yapılandırması bağımsız incelenmedi. |
| 9.5 | Yüksek | Düzenli yedek ve geri dönüş | Kısmi | Geri dönüş testi var; yedek takvimi, şifreli dış kopya ve RPO/RTO işletmeci tarafından tanımlanmalı. |
| 9.6 | Kritik | Güvenlik/sızma/yayın engeli | Kısmi | Kaynak incelemesi ve negatif API testleri yapıldı; bağımsız sızma testi yok. Gerçek satış yayını engelli. |
| 9.7 | Yüksek | Güncelleme sonrası tekrar kontrolleri | Kısmi | Bu değişiklikte test/derleme ve mobil kontrol yapıldı; otomatik erişilebilirlik/performans regresyonu eksik. |
| 10.1 | Kritik | KVKK/6563/6502 değerlendirmesi | Eksik | İşletme ve iş modeli bilinmeden uygunluk onayı verilemez; güncel madde bazlı hukuki inceleme yapılmadı. |
| 10.2 | Kritik | Mesafeli satış/cayma incelemesi | Eksik | Yetkin hukuki inceleme ve ürün bazlı istisna değerlendirmesi gerekli. |
| 10.3 | Kritik | ETBİS/İYS uygulanabilirliği | Eksik | İşletme ve faaliyet bilgileriyle güncel resmî kaynaklardan değerlendirme gerekli; kayıt yapılmadı. |
| 10.4 | Kritik | Vergi/e-belge/muhasebe/saklama | Eksik | Gerçek vergi ve muhasebe entegrasyonu/süreleri yok. |
| 10.5 | Kritik | Doğrulanmış hukuki metinler | Eksik | Rastgele şablon hukuki metin eklenmedi; prototip sayfası uygunluk iddiası taşımaz. |

## Zorunlu kabul senaryoları

| Kaynak sıra | Sonuç | Kanıt / engel |
| --- | --- | --- |
| 11.1 Başka müşteriye erişim | Yerel misafir siparişleri için geçti | İkinci oturum, kimlik değiştirme, eski bearer ve idempotency anahtarı ile veri alınamadı. |
| 11.2 Tarayıcı fiyat/indirim/vergi | Demo için geçti | Sahte birim fiyat reddedilir; gönderilen toplam/indirim/vergi sunucu tutarını değiştirmez. Gerçek tahsilat testi bekliyor. |
| 11.3 Aynı ödeme bildirimi | Eksik | Sipariş tekrar testi geçti; sağlayıcı bildirimi ve tahsilat yok. Bu kabul testi tamamlandı sayılmaz. |
| 11.4 MFA/personel yetkisi | Yerel API için geçti | Parola-only oturum tüm hassas yollarda reddedilir; roller ve TOTP tekrar/süre sonu testli. |
| 11.5 Sır/kart/log/tarayıcı | Kısmi | API token kaldırıldı, çerezler HttpOnly, log kısıtlı. Uzak secret scan, tüm geçmiş/derleme taraması ve altyapı log incelemesi eksik. |
| 11.6 Mobil/başarısız ödeme/iade/takip | Kısmi | Mobil demo satın alma/takip/çıkış geçti; başarısız ödeme ve iade talebi yok. |
| 11.7 Çerez/bilgilendirme/sözleşme/fiyat | Kısmi | Gerekli çerez ve prototip açıklaması var. Gerçek sözleşme, veri sorumlusu ve kargo/vergi bilgileri bekliyor. |
| 11.8 Tarama/geri dönüş/WCAG/performans raporu | Kısmi | Audit ve yerel geri dönüş testli; SAST/secret CI, bağımsız tarama, WCAG ve p75 ölçümü eksik. |

## Yayın engelleri ve güvenli devam yolu

**Kritik:** gerçek ödeme sağlayıcısı, imzalı/idempotent webhook, başarısız/bekleyen/iptal/iade yaşam döngüsü; işletme kimliği, hukuki metin ve veri sahibi süreçleri; gerçek vergi ve veri saklama/imha politikası. Bunlar sağlanana kadar kurgu verili yerel prototip olarak kullanın.

**Yüksek:** TLS/vekil/firewall/disk ve ayrı secret yönetimi; MFA cihaz kaybı kurtarma ve hesap yetki yönetimi; görsel çözümleme; bağımsız sızma testi; CI işlerinin gerçekten geçmesi ve dal koruması; şifreli dış yedek, zamanlama, alarm ve olay müdahale provası. Kaynağı değiştiren veya SQLite dosyasını yöneten işletmeci audit tetikleyicilerini kaldırabilir; bağımsız kayıt gerekir.

**Normal:** tüm cihaz/klavye/ekran okuyucu ve WCAG incelemesi; optimize görseller; gerçek kullanıcı Core Web Vitals; ürün URL'leri/SEO; sayfa içeriğinin tam dil kapsamı. Erişilebilirlikte kritik bir kullanım engeli bulunursa önceliği yükseltin.

Kaynak standardın 12. bölümündeki 10 uygulama talimatı: mimari/tehdit modeli ve gereksinimler belgelerde; öncelik/katman/testler tabloda; tamamlanan/eksik/uygulanamaz ayrımı açık. Site e-ticaret içerdiği için gerçek ödeme gereksinimleri genel web sitesi istisnasıyla kapatılmadı. Görsel değişiklikler işlev/güvenlik kabulünün yerine kullanılmadı; bütün kabul maddeleri geçmediği için tamamlandı/yayın onayı verilmedi.

## İşletim ve geçiş etkileri

Eski yönetici oturumları yeniden giriş ister; mevcut hesabın MFA kaydı yoksa panel TOTP kurulumunu zorunlu kılar. Eski tam yetkili yöneticiler `owner` olarak eşlenir; gerçek personel hesapları üretim öncesi incelenmelidir. Eski siparişler silinmez, fakat eski tarayıcı erişim anahtarlarıyla görüntülenmez; yönetimde kalırlar. Yeni siparişler mevcut misafir çerezine bağlanır. Çerez kaybında veya çıkışta erişim kapanır. Gerçek mağaza verisi üzerinde migration/üretim kurulumu bu çalışma kapsamında çalıştırılmadı; önce yedek alın.

Yereldeki `storage/mfa-encryption-key.txt` veya üretimdeki `MFA_ENCRYPTION_KEY`, veritabanı yedeğinin içinde değildir. Onu ayrı ve erişimi kısıtlı güvenli yedekte saklayın. Anahtarı kaybetmek MFA sırlarının çözülememesi anlamına gelir; MFA atlatma mekanizması eklenmemelidir. Sırlar ve yedekler Windows'ta NTFS erişim izinleriyle de korunmalıdır; POSIX dosya modu bunu tek başına sağlamaz.

## Teknik başvurular

- [OWASP parola saklama rehberi](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html): seçilen Argon2id alt sınırı.
- [Node.js 24.14 crypto](https://nodejs.org/download/release/v24.14.0/docs/api/crypto.html): yerleşik Argon2 API'si bu sürümde release-candidate; SQLite arayüzü experimental. Üretim teknoloji kararı ayrıca değerlendirilmeli.
- [OWASP ASVS 5.0.0](https://asvs.owasp.org/): başvuru sürümü; tam uygunluk denetimi yapılmadı.
- [GitHub CodeQL yapılandırması](https://docs.github.com/en/code-security/reference/code-scanning/workflow-configuration-options), [checkout](https://github.com/actions/checkout), [setup-node](https://github.com/actions/setup-node), [Gitleaks Action](https://github.com/gitleaks/gitleaks-action): CI yapılandırmasının kaynakları. Action etiketleri değişebilir; üretim öncesi gözden geçirilmiş commit SHA'larına sabitleme önerilir.
- [KVKK resmî başvuru noktası](https://www.kvkk.gov.tr/): hukuki değerlendirme için başlangıç; bu bağlantı tek başına mevzuat uygunluğu veya belirli bir kayıt yükümlülüğü sonucu değildir.
