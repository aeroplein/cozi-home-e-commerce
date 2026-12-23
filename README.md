# Cozi Home

**Ev ve yaşam ürünleri için çok dilli, tam yığın bir e-ticaret prototipi.**

Cozi Home; ürün keşfinden sepet ve demo sipariş akışına, katalog ve stok yönetiminden sipariş takibine uzanan bir mağaza deneyimidir. React arayüzü, Express API'si ve kalıcı veri katmanı birlikte çalışır. Proje, gerçek satışa hazır bir mağaza değil, ürün ve mühendislik kararlarını göstermek için geliştirilmiş bir prototiptir.

[Demo adresi](https://cozi-home-e-commerce.onrender.com/) · [Özellikler](#özellikler) · [Teknolojiler](#teknolojiler) · [Mimari](#mimari-ve-veri-akışı) · [Kurulum](#yerel-kurulum) · [Test ve kalite](#test-ve-kalite) · [Dokümantasyon](#dokümantasyon)

> **İki parçalı sistem:** Fraud detection tarafı ayrı bir projedir: **[Cozi Fraud Detection](https://github.com/aeroplein/cozi-fraud-detection)** (PySpark). Bu depo onu `fraud_detection_pipeline/` klasöründe git submodule olarak kullanır. İndirirken `git clone --recurse-submodules` kullanın; mevcut bir kopyada `git submodule update --init` çalıştırın.

> **Proje durumu:** Gerçek ödeme, fraud karar servisi, tam müşteri üyeliği, e-posta ve kargo entegrasyonları henüz yoktur. Üretim modunda demo sipariş oluşturma sunucu tarafından `503` ile reddedilir. Gerçek müşteri bilgileri kullanmayın.

## Demo ve ekran görüntüleri

**Render servis adresi:** [cozi-home-e-commerce.onrender.com](https://cozi-home-e-commerce.onrender.com/) — projeye bağlı ana servis adresidir. Bu README hazırlanırken dışarıdan erişilebilirliği doğrulanamadı; yayın durumu ve içeriği değişebilir.

Ekran görüntüleri eklenecek. Aşağıdaki alanlara kişisel bilgi ve yönetici sırları içermeyen görüntüler yerleştirilebilir:

| Görünüm | Görsel alanı |
| --- | --- |
| Mağaza ana sayfası | Ekran görüntüsü eklenecek |
| Ürün detayları ve renk seçenekleri | Ekran görüntüsü eklenecek |
| Sepet ve demo sipariş | Ekran görüntüsü eklenecek |
| Yönetim paneli | Ekran görüntüsü eklenecek |

Görselleri örneğin `docs/screenshots/` içine ekledikten sonra ilgili hücreye dosyanın Markdown görsel bağlantısını yerleştirebilirsiniz. Depodaki mevcut görseller korunur.

## Özellikler

**Mağaza**

- Veritabanından gelen yayındaki ürünler, kategoriler, arama ve varyant seçenekleri.
- Türkçe, İngilizce ve Almanca arayüz ve ürün içerikleri; tüm fiyatlar TRY cinsindedir.
- Sepet, sunucuda fiyat ve stok doğrulaması, demo sipariş ve misafir sipariş görüntüleme akışı.
- Ürün ve renk varyantlarına bağlı görseller; eksik varyant görseli başka bir ürün veya renkle tamamlanmaz.

**Yönetim**

- Ürün, kategori, üç dilde içerik, görsel, varyant, SKU, fiyat ve stok yönetimi; taslak, yayında ve arşiv durumları.
- Sipariş durumlarının yönetimi, stok hareketleri ve denetim kayıtları.
- İlk yönetici için tek kullanımlık kurulum anahtarı; parola ve TOTP ile çok faktörlü doğrulama; API tarafında rol kontrolleri.

Başlangıç kataloğu sekiz örnek ev ve yaşam ürünü içerir. Başlangıç stokları ve fiyatlar prototip verisidir; görseller ImageGen ile üretilmiştir. Kaynaklar ve istemler [görsel manifestinde](docs/COZI_ASSETS.json) bulunur.

## Teknolojiler

| Katman | Teknoloji | Kullanım |
| --- | --- | --- |
| Arayüz | React 19, TypeScript | Mağaza ve yönetim ekranları |
| Geliştirme ve derleme | Vite 8, Node.js 24.14+ | Geliştirme ortamı ve istemci derlemesi |
| Tasarım | Tailwind CSS 4, CSS, Lucide React, Motion | Stil, simgeler ve hareket |
| API | Express 4, Node.js | Doğrulama, yetkilendirme, katalog ve sipariş işlemleri |
| Veri | SQLite, Node SQLite API | Yerel kalıcı veri ve işlemler |
| Bulut seçenekleri | libSQL / Turso, Supabase Storage | Yapılandırılabilir veritabanı ve katalog görsel depolama; [geçiş rehberi](docs/RENDER_TURSO_MIGRATION.md) |
| Test ve kalite | Node test runner, TypeScript, tsx | Otomatik testler, tip kontrolü ve koşum raporları |
| Dağıtım | Render | Projeye bağlı web servisi; dağıtım ve altyapı doğrulaması ayrıca gereklidir |

Node'un SQLite arayüzü experimental durumundadır; üretim teknoloji kararı ve diğer açık maddeler [kabul raporunda](docs/SECURITY_ACCEPTANCE.md) izlenir. Gemini API anahtarı uygulamayı çalıştırmak için gerekli değildir.

## Mimari ve veri akışı

```text
React mağaza / yönetim paneli
             │
             ▼
       Express API
   doğrulama · oturum · yetki
       ┌─────┴─────┐
       ▼           ▼
  SQLite /      Görsel depolama
  Turso         yerel / Supabase
```

- **Katalog:** Yönetim formu → API doğrulaması → veritabanı → mağazada yayındaki ürünler.
- **Görsel:** Yükleme → yapılandırılmış depolama → veritabanında görsel adresi.
- **Demo sipariş:** Sunucu fiyatı ve stoğu yeniden kontrol eder; sipariş ve stok güncellemesi veritabanı işlemi içinde kaydedilir. Tekrar gönderimler idempotency anahtarıyla ele alınır.
- **Misafir erişimi:** Siparişler sunucuda HttpOnly misafir oturumuna bağlanır. Çıkış, erişimi kapatır; kayıtları silmez.

Yerel varsayılanda veritabanı `storage/cozi-home.sqlite`, yüklemeler `storage/uploads/` altındadır. Eski `storage/ticket.sqlite` varsa ilk açılışta (veya ilk yedekte) yeni ada kopyalanır ve eski dosya yerinde kalır; bu adımdan önce eski sunucuyu kapatın, aksi halde eski sunucunun sonradan yazdığı kayıtlar yeni veritabanına geçmez. `storage/` Git'e dahil edilmez. İlk veritabanı oluşturulduğunda örnek katalog yüklenir; sonraki panel değişiklikleri korunur. Bulut yapılandırması ve aktarım adımları için [Render / Turso rehberine](docs/RENDER_TURSO_MIGRATION.md) bakın.

## Yerel kurulum

**Gereksinim:** Node.js 24.14 veya üzeri ve npm.

```powershell
git clone --recurse-submodules https://github.com/aeroplein/cozi-home-e-commerce.git
cd cozi-home-e-commerce
npm ci
npm run dev
```

Yerel ortam ve adresler için [mağaza kullanım rehberine](docs/STORE_OPERATIONS.md), yapılandırma seçenekleri için [.env.example](.env.example) dosyasına bakın. Varsayılan yerel kurulum için Gemini anahtarı gerekmez.

### İlk yönetici kurulumu

1. Yerel sunucuyu başlatın ve `/admin` sayfasını açın.
2. `storage/admin-setup-token.txt` dosyasındaki tek kullanımlık anahtarla kendi e-posta ve en az 12 karakterli parolanızı kullanarak hesap oluşturun. Hazır parola yoktur.
3. Kimlik doğrulama uygulamasında TOTP kurulumunu tamamlayın. MFA doğrulanmadan yönetim işlemleri açılmaz.

Kurulum ve giriş ön oturumu 5 dakika, doğrulanmış yönetici oturumu 8 saattir. Yerel MFA şifreleme anahtarını `storage/mfa-encryption-key.txt` dosyasından veritabanı yedeğinden ayrı, güvenli biçimde yedekleyin; anahtarları paylaşmayın. Hesap kurtarma akışı ve personel rol atama arayüzü henüz tamamlanmamıştır. Ayrıntılar: [Mağaza kullanım rehberi](docs/STORE_OPERATIONS.md).

## Test ve kalite

```powershell
npm run lint                # TypeScript kontrolü
npm run build               # üretim derlemesi
npm test                    # otomatik testler ve koşum raporu
npm run test:catalog:check  # case kataloğunun güncelliğini kontrol et
npm run backup              # yerel verilerin yedeği
```

Test kataloğu 55 case içerir; otomatik, manuel ve blokeli senaryolar ayrı değerlendirilir. `npm test`, her koşumu `test-results/<UTC-zamanı>-<id>/` altında JUnit, JSON, kaynak hash'leri ve okunabilir raporla saklar. Katalog tanımları değiştirildiğinde `npm run test:catalog` Markdown kataloğunu yeniler.

[Test planı](docs/testing/TEST_PLAN.md) · [Test case kataloğu](docs/testing/TEST_CASES.md) · [Son belgelenmiş koşum](docs/testing/LATEST_RUN.md) · [Manuel yürütme şablonu](docs/testing/EXECUTION_TEMPLATE.md) · [Hata raporu şablonu](docs/testing/BUG_REPORT_TEMPLATE.md)

Belgelenmiş sonuçlar belirli bir koşuma aittir; manuel ve blokeli testler otomatik başarı sayılmaz. Testlerin geçmesi tek başına üretim güvenliği, erişilebilirlik uygunluğu veya gerçek satış onayı değildir.

### CI/CD ve pull request kontrolleri

GitHub Actions yapılandırmasında pull request'ler için ayrı **Tests and case catalog**, **Typecheck and build**, **Dependency audit**, **secrets** ve **codeql** işleri tanımlıdır. Aynı işler `main` ve `migrate-database` dallarına push edildiğinde de çalışacak şekilde ayarlanmıştır. Test kanıtları üretildiyse 14 gün boyunca Actions artefact olarak saklanır.

Dağıtımı Render üstlenir. Şu an servislerin otomatik dağıtımı CI sonucunu beklemeyen **On Commit** ayarındadır; bu nedenle kontrollü CD kapısı henüz tamamlanmış değildir. CI ve güvenlik işlerinin GitHub'da gerçekten çalıştığı doğrulandıktan sonra Render'da **After CI Checks Pass** seçilmeli ve GitHub dal korumasında ilgili işler zorunlu tutulmalıdır. Render `skipped` ve `neutral` sonuçlarını da geçer kabul ettiğinden, zorunlu kontrollerin gerçekten çalıştığı ayrıca doğrulanmalıdır. Bu ayarlar ve testler doğrulanmadan CD güvence altında gösterilmez.

## Güvenlik ve kapsam

Parolalar Argon2id ile özetlenir; yönetim işlemleri TOTP doğrulaması ve sunucu tarafı yetki kontrolleri gerektirir. Oturumlar HttpOnly çerezlerle yönetilir. Fiyat, stok ve sipariş sahipliği sunucuda kontrol edilir. Bu kontrollerin sınırları ve kanıtları [tehdit modeli](docs/SECURITY_ARCHITECTURE.md) ve [kabul raporunda](docs/SECURITY_ACCEPTANCE.md) açıklanır.

Gerçek yayından önce ödeme sağlayıcısı ve ödeme doğrulaması, hukuki ve operasyonel süreçler, güvenli altyapı, kurtarma ve izleme gibi kritik açıklar tamamlanmalıdır. Üretim yapılandırması HTTPS `PUBLIC_ORIGIN`, ayrı kalıcı `DATA_DIRECTORY`, secret deposundan 32 bayt base64 `MFA_ENCRYPTION_KEY` ve doğrulanmış vekil ayarları gerektirir; ayrıntılar için ilgili belgelere bakın.

`fraud_detection_pipeline/` ([ayrı depo](https://github.com/aeroplein/cozi-fraud-detection)), sentetik veriyle çalışan bir Spark batch deneyidir; mağazaya bağlı canlı bir fraud karar servisi değildir.

## Proje yapısı

```text
src/                    React mağazası, yönetim, i18n ve arayüz yardımcıları
server/                 Express API, veri katmanı, güvenlik, seed ve testler
shared/                 İstemci ve sunucunun paylaştığı kod
docs/                   Mimari, operasyon, güvenlik ve test belgeleri
scripts/                Test kataloğu ve koşum raporlama araçları
fraud_detection_pipeline/  Submodule: sentetik veriyle Spark deneyi
storage/                Yerel çalışma zamanı verisi; Git dışında
```

## Dokümantasyon

| Belge | İçerik |
| --- | --- |
| [Mağaza kullanım rehberi](docs/STORE_OPERATIONS.md) | Ürün girişi, siparişler, veri tabloları, yedekleme ve kurtarma |
| [Geliştirme standardı](docs/WEB_SECURITY_STANDARD.md) | Projenin bağlayıcı web ve e-ticaret gereksinimleri |
| [Mimari ve tehdit modeli](docs/SECURITY_ARCHITECTURE.md) | Güven sınırları, tehditler ve kontroller |
| [Güvenlik kabul raporu](docs/SECURITY_ACCEPTANCE.md) | Doğrulanan, kısmi ve eksik maddeler |
| [Render / Turso geçiş rehberi](docs/RENDER_TURSO_MIGRATION.md) | Bulut ortamı, katalog aktarımı ve geri dönüş adımları |
| [Görsel manifesti](docs/COZI_ASSETS.json) | Prototip ürün görsellerinin kaynakları ve istemleri |

Eski örnek katalogdan geçiş gerekiyorsa önce `npm run backup`, ardından `node server/migrate-cozi.mjs` çalıştırın. Yeni kurulumda bu işlem gerekmez. Kaynak tasarım: [Google AI Studio](https://ai.studio/apps/defaca8e-d35e-4ddc-acab-174398ae1846).
### Demo ödeme ve Spark

Demo ödeme akışı varsayılan olarak kapalıdır. Etkinleştirildiğinde sepeti kullanarak sentetik bir işlem oluşturur. Ayrı Spark işi risk skorunu hazırlar. Kurulum ve yayın sırası için [fraud demo rehberine](docs/DEMO_FRAUD.md) bakın.
