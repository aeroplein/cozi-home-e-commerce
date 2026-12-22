# Cozi Home mağaza yönetimi

Bu projede ürünler artık React kodundan okunmaz. Yönetim ekranı sunucuya istek gönderir; sunucu veriyi doğrular ve SQLite veritabanına kaydeder. Müşteri mağazası yalnızca yayınlanmış ürünleri API'den alır. Görseller dosya olarak saklanır; veritabanında dosya adresi tutulur.

## İlk çalıştırma

Node.js 24.14 veya üzeri gerekir.

```powershell
npm ci
npm run dev
```

- Mağaza: http://127.0.0.1:3000/
- Yönetim: http://127.0.0.1:3000/admin
- İlk yönetici kurulum anahtarı: `storage/admin-setup-token.txt`

Yönetim sayfasında anahtarı girip kendi e-posta ve en az 12 karakterli parolanızla hesap oluşturun. Hazır yönetici parolası yoktur. Anahtar ilk hesap oluşturulduktan sonra tekrar kullanılamaz ve üretilmiş anahtar dosyası kaldırılır. Yeni parolalar salt içeren Argon2id özetiyle tutulur; eski scrypt özetleri başarılı girişte güncellenir. Parola girişinden sonra 5 dakika içinde kimlik doğrulama uygulamanızdan TOTP kodunu girin. İlk girişte uygulamayı kurulum anahtarıyla bağlamanız gerekir. MFA tamamlanmadan panel yetkisi verilmez; aynı kod tekrar kullanılamaz. Doğrulanmış oturum HttpOnly/SameSite=Strict çereziyle yönetilir ve sekiz saat sonra sona erer. Üretimde Secure zorunludur. Sunucu kurulum anahtarını, parolayı veya TOTP sırrını terminale yazdırmaz.

MFA şifreleme anahtarı yerelde `storage/mfa-encryption-key.txt`, üretimde secret deposundan verilen `MFA_ENCRYPTION_KEY` değeridir. Bu anahtarı ayrı güvenli yedekleyin; veritabanıyla aynı açık yedekte tutmayın. Cihaz/anahtar kaybı için üretime uygun kimlik doğrulamalı kurtarma akışı henüz yoktur.

Roller her istekte veritabanından okunur. `owner` tüm mevcut işlemlere; `catalog` ürün/kategori/yüklemeye; `fulfillment` sipariş okuma ve sevkiyat/teslim durumlarına erişebilir. İptal yalnızca owner içindir. `viewer` yönetim verisine erişemez. İlk/eski tam yetkili hesaplar owner olur. Personel oluşturma ve rol atama arayüzü henüz yoktur.

Varsayılan sunucu yalnızca bu bilgisayardaki 127.0.0.1 adresinde dinler. Gemini anahtarı gerekmez. Ortam değişkenleri `.env.example` içinde açıklanmıştır.

## Ürün nasıl girilir?

1. **Ürünler → Yeni Ürün** seçin.
2. TR, EN ve DE sekmelerinden ürün adını, kısa/tam açıklamayı, ölçüleri, malzemeyi, menşei ve bakım bilgisini girin. Boş açıklamalar Türkçe içeriğe döner. Yayınlamak için üç dilde ürün adı zorunludur.
3. Kategoriyi ve benzersiz ürün bağlantısını girin. Örnek bağlantı: `kanvas-omuz-cantasi`.
4. Satış fiyatını TL cinsinden yazın. `990,50 TL` veritabanında `99050` kuruş olarak saklanır. İndirim öncesi fiyat isteğe bağlıdır.
5. Kapak/ikinci/kullanım görsellerini yükleyin veya HTTPS adresi girin. Dosyalar PNG, JPEG veya WebP olmalı ve en fazla 5 MB olabilir. Sunucu içerik imzasını da kontrol eder. Dosya adları rastgele oluşturulur; kullanıcının dosya adı depolama yolu olarak kullanılmaz.
6. Her renk varyantına ayrı SKU, renk kodu ve stok adedi verin. Örneğin `TK-CANTA-BORDO` ve `TK-CANTA-KUM`. Varyant adlarını da üç dilde girin. Varyanta özel görsel eklenebilir.
7. Durumu **Taslak** olarak kaydedin; hazır olduğunda **Yayında** yapın. Yayın için kapak görseli ve üç dilde varyant adı gerekir.
8. Satıştan kaldırmak için **Arşivde** seçin. Ürün geçmiş siparişlerden silinmez.

Stok adedi sıfır olan varyant alınamaz. SKU ve ürün bağlantısı çakışmaları sunucuda engellenir. Düzenleme sırasında başka bir sipariş stok değiştirmişse eski form stokları ezmez; panel güncel kaydı açmanızı ister.

Yeni/düzenlenen kategoriler mağazanın kategori listelerine gelir. Kategori bağlantısı oluşturulduktan sonra sabittir; adı, açıklaması ve görseli düzenlenebilir.

## Neler nerede saklanır?

| Veri | Konum / tablo |
|---|---|
| Veritabanı | `storage/cozi-home.sqlite` (eski `ticket.sqlite` ilk açılışta kopyalanır; önce eski sunucuyu kapatın) |
| Kategoriler ve çevirileri | `categories`, `category_texts` |
| Ürün, fiyat ve yayın durumu | `products` |
| Ürünün TR/EN/DE metinleri | `product_texts` |
| Varyant, SKU ve adet | `variants`, `variant_texts` |
| Ürün görsel adresleri | `product_images` |
| Yüklenen fotoğraf dosyaları | `storage/uploads/` |
| Yükleme kaydı | `uploads` |
| Stok giriş/çıkış kayıtları | `stock_movements` |
| Sipariş ve kalemleri | `orders`, `order_items` |
| Demo ödeme denemeleri | `payment_attempts` |
| Yönetici ve oturumlar | `admins`, `admin_sessions` |
| Rol ve şifreli MFA / oturum doğrulaması | `admin_security`, `session_security` |
| Misafir oturumu ve sipariş sahipliği | `guest_sessions`, `order_owners` |
| Denetim kayıtları | `audit_events` |

Sekiz Cozi Home ürünü yalnızca ilk veritabanı oluşturulurken `server/seed/catalog.json` dosyasından aktarılır. Sonraki açılışlarda paneldeki değişiklikler korunur; başlangıç dosyasını değiştirmek mevcut veritabanını değiştirmez. Başlangıçtaki mevcut varyantlara **örnek olarak 20 adet**, tükenmiş varyantlara 0 adet verilmiştir. Bunlar gerçek depo sayımı değildir; panelden düzenleyin.

Eski katalogdan geçiş için önce `npm run backup`, sonra `node server/migrate-cozi.mjs` kullanılır. Eski örnekler arşivlenir, özel ürünler ve siparişler korunur. Fotoğrafların kaynakları ve istemleri `docs/COZI_ASSETS.json` içindedir. Prototip görselleri ImageGen ile oluşturulmuştur. Yeni gerçek ürünler eklenirken ürünün ve her renginin kendi fotoğrafını yükleyin; farklı bir modeli renk varyantı olarak kullanmayın.

`storage/` Git'e dahil edilmez. Uygulama kapatılıp yeniden açıldığında ürün ve siparişler kalır. Sunucuyu başka bir bilgisayara taşırken bu kalıcı veri alanının da taşınması gerekir.

## Sipariş ve stok nasıl işler?

Tarayıcı ürün/varyant kimliği, adet ve kullanıcının gördüğü birim fiyatı gönderir. Sunucu yayın durumunu, varyant eşleşmesini, fiyatı ve stoğu yeniden kontrol eder. Güncel fiyat farklıysa sipariş reddedilir ve kullanıcının yeni tutarı görmesi istenir. Tarayıcıdaki fiyat, sipariş tutarının kaynağı değildir.

Sipariş, sipariş kalemleri, stok düşümü ve demo ödeme kaydı aynı veritabanı işlemi içinde oluşturulur. Bir kalem başarısız olursa diğer kalemlerden de stok düşmez. Aynı istek anahtarını taşıyan tekrar deneme ikinci sipariş oluşturmaz. Ağ sonucu belirsizse ödeme ekranındaki yeniden kontrol işlemi aynı isteği tekrar kullanır.

Sipariş kalemi satın alma anındaki ad, çeviri, varyant ve fiyatı saklar. Ürün sonradan düzenlense bile eski fiş değişmez.

Yönetimde sipariş durumları:

```text
Hazırlanıyor → Kargoda → Teslim edildi
      └────→ İptal edildi (stok bir kez geri eklenir)
```

Kart seçeneği yalnızca başarılı ödeme simülasyonu kaydeder. Kapıda ödeme kaydı teslimatta ödeme bekliyor olarak tutulur. Gerçek banka/kredi kartı işlemi, tahsilat, iade veya e-fatura oluşturulmaz.

Müşteri sipariş detayına yalnızca siparişin bağlı olduğu 7 günlük HttpOnly misafir oturumuyla ulaşır. Erişim anahtarları tarayıcı depolarına veya API yanıtına yazılmaz. Çerezi kaybetmek, süresinin dolması ya da **Bu tarayıcıdaki sipariş erişimini kapat** işlemi önceki kayıtlara erişimi kapatır; kayıtları silmez. Eski sürümün bearer anahtarları artık kabul edilmez; eski siparişler yönetimde korunur. Bu akış tam müşteri üyeliği/parola yönetimi değildir.

## Yedekleme

```powershell
npm run backup
```

Bu komut SQLite'ın tutarlı yedek API'sini kullanır; veritabanını ve değişmez adlarla saklanan yüklenmiş görselleri `storage/backups/<tarih>/` altına kopyalar. Yedekler müşteri bilgileri ve yönetici parola özetlerini içerir; erişimlerini kısıtlayın. Başlangıç kurulum anahtarı kopyalanmaz.

Geri dönüşü önce yeni bir dizine yapın:

```powershell
node server/restore.mjs "storage/backups/<seçilen-yedek>" "storage-restored-new"
```

Hedef önceden var olmamalıdır. Komut SQLite integrity/foreign-key ve görsel sayısı/tür kontrollerinden sonra veritabanı ve uploads dosyalarını birlikte kopyalar; mevcut mağazanın üzerine yazmaz. Denetim, sipariş, stok ve görsellerin geçici dizine dönüşü otomatik testte doğrulanır. Ardından sunucuyu kapatıp DATA_DIRECTORY değerini doğrulanan dizine yönlendirin. MFA şifreleme anahtarını ayrı güvenli yedeğinden sağlayın; yeni anahtar üretmek eski sırları çözmez. Çalışan WAL veritabanının yalnızca ana dosyasını dosya yöneticisiyle kopyalamayın. Düzenli zamanlama, şifreli dış yedek ve kurtarma hedefleri henüz kurulmadı.

## Kontroller

```powershell
npm run lint
npm run build
npm test
```

Otomatik kontroller yönetici yetkisi, ürün ekleme/yayınlama/arşivleme, benzersiz SKU, eşzamanlı değişiklik kontrolü, kalıcı kayıt, sunucuda fiyat/stok doğrulaması, tekrar sipariş engeli, stok geri ekleme, görsel yükleme ve üç dilde ekran üretimini kapsar.

Tarayıcıda ayrı bir geçici test veritabanıyla ürün oluşturma, taslak kaydetme, yayınlama, yenilemeden sonra kayıt, mağazada arama, demo sipariş ve yönetimde stok düşümü doğrulandı. Ayrıca 390 px mobil genişlikte sipariş fişi ve ürün düzenleme ekranı incelendi. Gerçek veritabanına test yöneticisi veya test siparişi eklenmedi.

![Test ortamında ürün düzenleme](screenshots/product-management.jpg)

## Canlı ortama geçiş sınırı

Bu sürüm gerçek bir katalog ve sipariş veri akışını yerelde çalıştırır. Canlı satış için ödeme sağlayıcısı ve ödeme bildirimleri, müşteri hesapları, e-posta, kargo entegrasyonu, operasyonel izleme ve dağıtım yapılandırması ayrıca tamamlanmalıdır. Fraud karar mekanizması bu aşamaya eklenmedi.

Üretim sunucusu için `npm run build` sonrasında HTTPS `PUBLIC_ORIGIN`, ayrı ve kalıcı `DATA_DIRECTORY`, secret deposundan 32 bayt base64 `MFA_ENCRYPTION_KEY` ve uygun `TRUST_PROXY` tanımlanır. HTTPS sonlandıran vekil forwarding başlıklarını temizlemeli ve Node sürecine doğrudan dış bağlantı engellenmelidir. Yönetim ve misafir çerezleri Secure olur; HTTP GET HTTPS'ye yönlenir, güvensiz yazma isteği reddedilir. Demo sipariş üretimde kapalıdır. Bu yapılandırma gerçek satış kabulü değildir; [kabul raporundaki](SECURITY_ACCEPTANCE.md) engeller geçerlidir. SQLite arayüzü Node 24'te experimental, yerleşik Argon2 API'si release-candidate durumundadır.

Teknik başvuru: [Node.js SQLite arayüzü](https://nodejs.org/api/sqlite.html), [Express API](https://expressjs.com/en/4x/api/).
