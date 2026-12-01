# Cozi Home — Katalog, stok ve sipariş yönetimi

React/Vite mağazası + Express API + SQLite veritabanı. Ürünler artık kod dizisinden değil veritabanından okunur; `/admin` üzerinden girilir. Mağaza TR / EN / DE destekler. Gerçek ödeme ve fraud karar servisi henüz eklenmedi.

## Başlatma

Node.js 24.14 veya üzeri:

```powershell
npm ci
npm run dev
```

Mağaza: http://127.0.0.1:3000/ · Yönetim: http://127.0.0.1:3000/admin

İlk yönetici hesabını oluştururken `storage/admin-setup-token.txt` dosyasındaki tek kullanımlık anahtarı ve kendi e-posta/parolanızı kullanın. Hazır yönetici parolası yoktur. Gemini anahtarı gerekmez.

Yönetim paneli parola girişinden sonra kimlik doğrulama uygulamasıyla TOTP kurulumu/doğrulaması ister. MFA tamamlanmadan yönetim işlemleri açılamaz. İlk kurulum ve giriş ön oturumu 5 dakika, doğrulanmış oturum 8 saattir. Yerel MFA şifreleme anahtarını `storage/mfa-encryption-key.txt` dosyasından ayrı güvenli yedekleyin; içeriğini paylaşmayın.

## Veri akışı

```text
Yönetim formu → API doğrulaması → SQLite
Görsel yükleme → storage/uploads/ → veritabanında dosya adresi
Mağaza → API → yalnızca yayındaki ürünler
Sipariş → sunucuda fiyat/stok kontrolü → kalıcı sipariş ve stok hareketi
```

Veritabanı `storage/ticket.sqlite`, fotoğraflar `storage/uploads/` içindedir. Klasör Git'e dahil edilmez. Sekiz Cozi Home ürünü ilk açılışta aktarılır; örnek mevcut varyant stokları 20, tükenmiş varyantlar 0 adettir. Paneldeki değişiklikler sonraki açılışlarda korunur.

Koleksiyon: seramik kupa, espresso fincan seti, kokulu mum, burgu mum seti, keten runner, çizgili masa örtüsü, waffle yatak örtüsü ve kırlent kılıfı. Ürün özellikleri ve fiyatlar prototip içindir. Görseller yerleşik ImageGen ile oluşturuldu; gerçek üretici fotoğrafları değildir. Kaynaklar ve kullanılan istemler: [Görsel manifesti](docs/COZI_ASSETS.json).

Eski örnek katalogdan geçiş gerekiyorsa önce `npm run backup`, ardından `node server/migrate-cozi.mjs` çalıştırın. Bu işlem eski örnekleri arşivler; hesapları, özel ürünleri ve siparişleri korur. Yeni kurulumda gerekmez.

Renkler aynı modelin fotoğraflarını kullanır. Kupa ve kavanoz mumun ikinci renkleri ilk fotoğraf düzenlenerek oluşturuldu. Eksik varyant görseli başka bir renk veya başka bir ürünle doldurulmaz. Tek renkli ürünlerde kapak görseli kullanılabilir. Fotoğraflar `server/seed/assets/` içinde paketlidir ve eksik olanlar başlangıçta `storage/uploads/` içine kopyalanır.

Ürünlerin üç dildeki içerikleri panelden girilir ve veritabanından gelir. Arayüz metinleri `src/i18n/messages.ts` dosyasındadır. Dil değişimi para birimini değiştirmez; tüm fiyatlar TRY'dir.

## Komutlar

```powershell
npm run lint
npm run build
npm test
npm run backup
```

Sunucu/geliştirme komutları Windows'ta klasör adındaki `&` karakterinden etkilenmeyecek biçimde Node üzerinden çalışır. Bağımlılık çakışmasına neden olan doğrudan esbuild bağımlılığı kaldırıldı; `package-lock.json` eklendi.

Üretim sunucusu yapılandırması: HTTPS `PUBLIC_ORIGIN`, geliştirme/testten ayrı kalıcı `DATA_DIRECTORY`, secret deposundan 32 bayt base64 `MFA_ENCRYPTION_KEY` ve yalnızca gerçek vekili kapsayan `TRUST_PROXY` gerekir. Vekil forwarding başlıklarını değiştirmeli; doğrudan Node erişimi kapalı olmalıdır. **Bu sürümde gerçek satış açılmaz; üretim modunda demo sipariş oluşturma 503 ile reddedilir.** Tam müşteri üyeliği, gerçek ödeme, hukuki/operasyonel kabul, e-posta, kargo ve fraud bağlantısı eksiktir.

Yeni misafir siparişleri sunucuda HttpOnly oturum çerezine bağlanır. Tarayıcıya erişim anahtarı yazılmaz. Eski anahtarlı sipariş erişimi kaldırılmıştır; eski kayıtlar yönetimde korunur. Misafir çıkışı erişimi kapatır, kayıtları silmez.

Bağlayıcı [geliştirme standardı](docs/WEB_SECURITY_STANDARD.md), [mimari/tehdit modeli](docs/SECURITY_ARCHITECTURE.md) ve madde bazlı [kabul raporu](docs/SECURITY_ACCEPTANCE.md) uygulanır. Kabul raporundaki kritik/yüksek engeller kapanmadan gerçek satış yayını yapılmaz.

Ürün girişi, tablolar, yedekleme ve test kapsamı: [Mağaza kullanım rehberi](docs/STORE_OPERATIONS.md).

Kaynak tasarım: [Google AI Studio](https://ai.studio/apps/defaca8e-d35e-4ddc-acab-174398ae1846).

## Test case ve koşum raporları

[Test planı](docs/testing/TEST_PLAN.md), [55 case içeren katalog](docs/testing/TEST_CASES.md) ve [son doğrulanmış sonuç](docs/testing/LATEST_RUN.md) hazırlanmıştır. Case'ler kimlik, öncelik, gereksinim, ön koşul, veri, adımlar, beklenen sonuç ve otomasyon/blokaj bilgisi taşır. Manuel yürütme ve hata kaydı şablonları da `docs/testing/` altındadır.

```powershell
npm run test:catalog
npm test
```

`npm test` her koşumu `test-results/<UTC-zamanı>-<id>/` altında JUnit, JSON, kaynak hash'leri ve okunabilir raporla saklar. Katalog tanımları değiştiyse ilk komut Markdown'u yeniler. Manuel/blokeli case'ler otomatik başarı olarak gösterilmez. Fraud senaryoları sonraki aşama için blokeli tasarımdır; model bağlantısı anlamına gelmez.
